import type { AuthSession } from "./types";
import { getDeskApiUrl } from "./v6";

export const ACCOUNT_PROFILE_KEY = "sayur-online-account-profile-v1";

export interface AccountProfile {
  waNumber: string;
  displayName: string;
  photoDataUrl: string;
  /** Hash password lokal mode simulasi; password asli tidak pernah disimpan. */
  passwordHash?: string;
  passwordSalt?: string;
  passwordUpdatedAt?: string;
  updatedAt: string;
}

type ProfileMap = Record<string, AccountProfile>;

function loadMap(): ProfileMap {
  try {
    const raw = window.localStorage.getItem(ACCOUNT_PROFILE_KEY);
    const parsed = raw ? (JSON.parse(raw) as ProfileMap) : {};
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function saveMap(map: ProfileMap): void {
  window.localStorage.setItem(ACCOUNT_PROFILE_KEY, JSON.stringify(map));
}

export function loadAccountProfile(waNumber: string): AccountProfile {
  const found = loadMap()[waNumber];
  if (found && found.waNumber === waNumber) {
    return {
      waNumber,
      displayName: typeof found.displayName === "string" ? found.displayName : "",
      photoDataUrl: typeof found.photoDataUrl === "string" ? found.photoDataUrl : "",
      passwordHash: found.passwordHash,
      passwordSalt: found.passwordSalt,
      passwordUpdatedAt: found.passwordUpdatedAt,
      updatedAt: found.updatedAt || new Date().toISOString(),
    };
  }
  return {
    waNumber,
    displayName: "",
    photoDataUrl: "",
    updatedAt: new Date().toISOString(),
  };
}

function persist(profile: AccountProfile): AccountProfile {
  const map = loadMap();
  map[profile.waNumber] = profile;
  saveMap(map);
  return profile;
}

function isLiveDesk(session: AuthSession): boolean {
  return session.mode === "live" && Boolean(session.token) && Boolean(getDeskApiUrl());
}

async function deskRequest(
  session: AuthSession,
  path: string,
  init: RequestInit
): Promise<void> {
  const res = await fetch(`${getDeskApiUrl()}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${session.token}`,
      ...(init.headers || {}),
    },
  });
  if (!res.ok) {
    throw new Error("Server Desk menolak perubahan akun. Coba lagi.");
  }
}

/**
 * Simpan nama/foto profil.
 * Live: PATCH {VITE_DESK_API_URL}/account/profile.
 * Preview: lokal per nomor WA, berlabel simulasi di UI.
 */
export async function updateAccountProfile(
  session: AuthSession,
  patch: { displayName?: string; photoDataUrl?: string }
): Promise<AccountProfile> {
  const current = loadAccountProfile(session.waNumber);
  const next: AccountProfile = {
    ...current,
    displayName:
      patch.displayName !== undefined
        ? patch.displayName.trim().slice(0, 40)
        : current.displayName,
    photoDataUrl:
      patch.photoDataUrl !== undefined ? patch.photoDataUrl : current.photoDataUrl,
    updatedAt: new Date().toISOString(),
  };

  if (isLiveDesk(session)) {
    await deskRequest(session, "/account/profile", {
      method: "PATCH",
      body: JSON.stringify({
        display_name: next.displayName,
        photo_data_url: next.photoDataUrl,
      }),
    });
  }
  return persist(next);
}

function randomSalt(): string {
  const bytes = new Uint8Array(16);
  window.crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

async function hashPassword(
  waNumber: string,
  salt: string,
  password: string
): Promise<string> {
  const data = new TextEncoder().encode(`${salt}:${waNumber}:${password}`);
  const digest = await window.crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest), (b) =>
    b.toString(16).padStart(2, "0")
  ).join("");
}

/**
 * Ganti password akun.
 * Live: POST {VITE_DESK_API_URL}/account/change-password.
 * Preview: hanya hash bersalt yang disimpan lokal, bukan password asli.
 */
export async function changeAccountPassword(
  session: AuthSession,
  currentPassword: string,
  newPassword: string
): Promise<AccountProfile> {
  if (newPassword.length < 8) {
    throw new Error("Password baru minimal 8 karakter.");
  }
  const current = loadAccountProfile(session.waNumber);

  if (isLiveDesk(session)) {
    await deskRequest(session, "/account/change-password", {
      method: "POST",
      body: JSON.stringify({
        current_password: currentPassword,
        new_password: newPassword,
      }),
    });
    return persist({
      ...current,
      passwordUpdatedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
  }

  if (current.passwordHash && current.passwordSalt) {
    const candidate = await hashPassword(
      session.waNumber,
      current.passwordSalt,
      currentPassword
    );
    if (candidate !== current.passwordHash) {
      throw new Error("Password saat ini salah.");
    }
  }

  const salt = randomSalt();
  return persist({
    ...current,
    passwordSalt: salt,
    passwordHash: await hashPassword(session.waNumber, salt, newPassword),
    passwordUpdatedAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  });
}

/**
 * Import foto profil dari galeri: potong tengah persegi dan kecilkan ke
 * 384x384 JPEG agar ringan di localStorage dan tidak membebani muat awal.
 */
export async function importProfilePhoto(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) {
    throw new Error("File harus berupa gambar.");
  }
  if (file.size > 12 * 1024 * 1024) {
    throw new Error("Foto terlalu besar. Maksimal 12 MB.");
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("Foto tidak bisa dibaca."));
      img.src = objectUrl;
    });
    const side = Math.min(image.naturalWidth, image.naturalHeight);
    if (!side) throw new Error("Foto tidak bisa dibaca.");
    const canvas = document.createElement("canvas");
    canvas.width = 384;
    canvas.height = 384;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Foto tidak bisa diproses di perangkat ini.");
    ctx.drawImage(
      image,
      (image.naturalWidth - side) / 2,
      (image.naturalHeight - side) / 2,
      side,
      side,
      0,
      0,
      384,
      384
    );
    return canvas.toDataURL("image/jpeg", 0.85);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
