import type {
  AiRequestStatus,
  AuthSession,
  CartItem,
  DeskSyncStatus,
  OrderItemPayload,
  OrderPayload,
  PaymentMethod,
  ProcessedRequest,
  ReceiptRecord,
} from "./types";

export const SESSION_KEY = "flamboyan-session-v6";
export const RECEIPTS_KEY = "flamboyan-receipts-v6";
export const DESK_QUEUE_KEY = "flamboyan-desk-queue-v6";

export const PREVIEW_OTP_CODE = "123456";

/** Base URL API Desk dari env Vite; kosong berarti mode preview lokal. */
export function getDeskApiUrl(): string {
  const url = import.meta.env.VITE_DESK_API_URL as string | undefined;
  return url ? url.trim().replace(/\/+$/, "") : "";
}

/**
 * Normalisasi nomor WA Indonesia ke format E.164 `+62...`.
 * Menerima input `08...`, `628...`, atau `+628...`. Mengembalikan null jika tidak valid.
 */
export function normalizeIndonesianWa(raw: string): string | null {
  const cleaned = raw.replace(/[\s\-().]/g, "");
  if (!cleaned) return null;
  let digits = cleaned;
  if (digits.startsWith("+62")) {
    digits = "62" + digits.slice(3);
  } else if (digits.startsWith("0")) {
    digits = "62" + digits.slice(1);
  }
  if (!/^628\d{7,12}$/.test(digits)) return null;
  return `+${digits}`;
}

/** Sensor nomor WA untuk tampilan UI/struk, contoh `+62 812••••7890`. */
export function maskWaNumber(wa: string): string {
  const digits = wa.replace(/\D/g, "");
  if (digits.length < 8) return wa;
  const cc = digits.startsWith("62") ? "+62 " : "+";
  const local = digits.startsWith("62") ? digits.slice(2) : digits;
  const head = local.slice(0, 3);
  const tail = local.slice(-4);
  return `${cc}${head}••••${tail}`;
}

const OTP_PREVIEW_FALLBACK_KEY = "flamboyan-otp-preview-fallback";

function previewOtpResult() {
  try {
    window.sessionStorage.setItem(OTP_PREVIEW_FALLBACK_KEY, "1");
  } catch {
    // Abaikan error storage.
  }
  return {
    ok: true,
    mode: "preview" as const,
    previewCode: PREVIEW_OTP_CODE,
    message: `Mode preview — OTP WA asli belum aktif, pakai kode ini untuk tes: ${PREVIEW_OTP_CODE}`,
  };
}

/** Langkah 1 login WA: kirim OTP ke backend Desk bila env tersedia, selain itu simulasi preview. */
export async function requestWhatsappOtp(
  waNumber: string
): Promise<{ ok: boolean; mode: "preview" | "live"; message: string; previewCode?: string }> {
  const apiUrl = getDeskApiUrl();
  if (!apiUrl) {
    return previewOtpResult();
  }
  try {
    const res = await fetch(`${apiUrl}/auth/whatsapp/request-otp`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ wa_number: waNumber }),
    });
    if (res.status === 503) {
      // Backend live tetapi pengiriman OTP WA belum dikonfigurasi:
      // jangan kunci pelanggan, turun ke mode preview berlabel jujur.
      return previewOtpResult();
    }
    if (!res.ok) {
      return {
        ok: false,
        mode: "live",
        message: "Gagal meminta kode OTP dari server Desk. Coba lagi.",
      };
    }
    try {
      window.sessionStorage.removeItem(OTP_PREVIEW_FALLBACK_KEY);
    } catch {
      // Abaikan error storage.
    }
    return {
      ok: true,
      mode: "live",
      message: "Kode OTP telah diminta ke nomor WhatsApp Anda.",
    };
  } catch {
    return {
      ok: false,
      mode: "live",
      message: "Server Desk tidak dapat dijangkau. Periksa koneksi Anda.",
    };
  }
}

/** Langkah 2 login WA: verifikasi OTP 6 digit. */
export async function verifyWhatsappOtp(
  waNumber: string,
  code: string
): Promise<{ ok: boolean; session?: AuthSession; message: string }> {
  const cleaned = code.trim();
  if (!/^\d{6}$/.test(cleaned)) {
    return { ok: false, message: "Masukkan 6 digit angka kode OTP." };
  }
  const apiUrl = getDeskApiUrl();
  let previewFallback = false;
  try {
    previewFallback =
      window.sessionStorage.getItem(OTP_PREVIEW_FALLBACK_KEY) === "1";
  } catch {
    previewFallback = false;
  }
  if (!apiUrl || previewFallback) {
    if (cleaned !== PREVIEW_OTP_CODE) {
      return {
        ok: false,
        message: `Kode OTP salah. Pada mode preview, gunakan kode ${PREVIEW_OTP_CODE}.`,
      };
    }
    return {
      ok: true,
      message: "Login simulasi berhasil.",
      session: {
        waNumber,
        maskedWa: maskWaNumber(waNumber),
        mode: "preview",
        loggedInAt: new Date().toISOString(),
        role: "pelanggan",
        canEdit: false,
      },
    };
  }
  try {
    const res = await fetch(`${apiUrl}/auth/whatsapp/verify-otp`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ wa_number: waNumber, code: cleaned }),
    });
    if (!res.ok) {
      return { ok: false, message: "Kode OTP salah atau sudah kedaluwarsa." };
    }
    const data = (await res.json()) as { token?: string };
    return {
      ok: true,
      message: "Login berhasil.",
      session: {
        waNumber,
        maskedWa: maskWaNumber(waNumber),
        token: data.token,
        mode: "live",
        loggedInAt: new Date().toISOString(),
        role: "pelanggan",
        canEdit: false,
      },
    };
  } catch {
    return {
      ok: false,
      message: "Gagal menghubungi server Desk saat verifikasi OTP.",
    };
  }
}

const RISKY_PATTERNS: { pattern: RegExp; note: string }[] = [
  { pattern: /\b(gratis|free|bonus|minta lebih)\b/i, note: "Permintaan item gratis/bonus." },
  { pattern: /\b(utang|hutang|kasbon|bon|bayar nanti|nyicil)\b/i, note: "Permintaan pembayaran tempo/utang." },
  { pattern: /\b(harga khusus|diskon|nego|murah|kurangin|potong harga)\b/i, note: "Permintaan perubahan harga." },
  { pattern: /\b(ganti|tukar)\b/i, note: "Permintaan penggantian barang." },
  { pattern: /\b(secukupnya|seadanya|kira-kira|bebas)\b/i, note: "Jumlah/kriteria kurang spesifik." },
];

const COMMON_RULES: { pattern: RegExp; label: string }[] = [
  { pattern: /potong\s+dadu/i, label: "Potong dadu" },
  { pattern: /potong\s+tipis|iris\s+tipis/i, label: "Iris tipis" },
  { pattern: /potong\s+kecil/i, label: "Potong kecil" },
  { pattern: /potong\s+besar/i, label: "Potong besar" },
  { pattern: /potong/i, label: "Potong sesuai permintaan" },
  { pattern: /tanpa\s+kulit|kupas\s+kulit|kupas/i, label: "Tanpa kulit / dikupas" },
  { pattern: /tanpa\s+tulang|fillet/i, label: "Tanpa tulang (fillet)" },
  { pattern: /tanpa\s+biji/i, label: "Buang biji" },
  { pattern: /bersihkan|cuci|bersih/i, label: "Bersihkan & cuci" },
  { pattern: /pisah|bungkus\s+pisah/i, label: "Pisahkan kemasan" },
  { pattern: /jangan\s+pedas|tidak\s+pedas|tanpa\s+pedas/i, label: "Tidak pedas" },
  { pattern: /pedas/i, label: "Pedas" },
  { pattern: /segar|fresh/i, label: "Pilih yang segar" },
  { pattern: /matang/i, label: "Pilih yang matang" },
  { pattern: /muda/i, label: "Pilih yang muda" },
  { pattern: /besar/i, label: "Pilih ukuran besar" },
  { pattern: /kecil/i, label: "Pilih ukuran kecil" },
];

/**
 * Mesin aturan lokal (simulasi AI) untuk merapikan request pelanggan per item.
 * DILARANG mengubah nama barang, jumlah, satuan, atau harga.
 */
export function processOrderRequest(request: string): ProcessedRequest {
  const asli = request.trim();
  if (!asli) {
    return {
      request_asli: "",
      instruksi: "Standar (tanpa request khusus)",
      status: "Siap diproses",
      catatan: "",
    };
  }

  for (const risky of RISKY_PATTERNS) {
    if (risky.pattern.test(asli)) {
      return {
        request_asli: asli,
        instruksi: asli,
        status: "Perlu konfirmasi admin",
        catatan: risky.note,
      };
    }
  }

  const matched: string[] = [];
  for (const rule of COMMON_RULES) {
    if (rule.pattern.test(asli)) {
      // Hindari duplikasi label umum bila label lebih spesifik sudah cocok.
      if (rule.label === "Potong sesuai permintaan" && matched.some((m) => m.startsWith("Potong") || m.startsWith("Iris"))) {
        continue;
      }
      if (!matched.includes(rule.label)) {
        matched.push(rule.label);
      }
    }
  }

  const instruksi =
    matched.length > 0
      ? matched.join(" • ")
      : asli.charAt(0).toUpperCase() + asli.slice(1);

  const status: AiRequestStatus = "Siap diproses";
  return {
    request_asli: asli,
    instruksi,
    status,
    catatan: matched.length > 0 ? "Instruksi terstruktur otomatis." : "Catatan khusus diteruskan ke penjual.",
  };
}

/** Mengubah baris keranjang menjadi payload item dengan hasil proses AI. */
export function buildOrderItems(cart: CartItem[]): OrderItemPayload[] {
  return cart.map((item) => {
    const ai = processOrderRequest(item.request);
    return {
      item_id: item.itemId,
      nama: item.name,
      qty: item.qty,
      unit: item.unit,
      harga: item.price,
      request_asli: ai.request_asli,
      instruksi_ai: ai.instruksi,
      status_ai: ai.status,
      catatan_ai: ai.catatan,
    };
  });
}

/** Membuat nomor struk unik, contoh `FLM-20261225-A3F9`. */
export function generateReceiptNo(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `FLM-${y}${m}${d}-${rand}`;
}

export function paymentMethodLabel(method: PaymentMethod): string {
  if (method === "qris") return "QRIS";
  if (method === "ewallet") return "E-Wallet";
  return "Transfer Bank";
}

/** Kirim order ke backend Desk bila `VITE_DESK_API_URL` terisi; gagal/offline tetap antre lokal. */
export async function submitOrderToDesk(
  order: OrderPayload,
  token?: string
): Promise<DeskSyncStatus> {
  const apiUrl = getDeskApiUrl();
  if (!apiUrl) {
    return "Antrean Desk (simulasi preview — belum masuk database asli)";
  }
  try {
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (token) headers.Authorization = `Bearer ${token}`;
    const res = await fetch(`${apiUrl}/orders`, {
      method: "POST",
      headers,
      body: JSON.stringify(order),
      signal: AbortSignal.timeout(12_000),
    });
    if (res.ok) return "Terkirim ke Desk";
    return "Menunggu terkirim ke Desk";
  } catch {
    return "Menunggu terkirim ke Desk";
  }
}

/** Cek apakah sesi punya izin edit harga/item (hanya admin atau editor berizin). */
export function canSessionEdit(session: AuthSession | null | undefined): boolean {
  if (!session) return false;
  return session.role === "admin" || (session.role === "editor" && session.canEdit === true);
}

export function loadSession(): AuthSession | null {
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthSession;
    if (parsed && typeof parsed.waNumber === "string" && parsed.waNumber.startsWith("+62")) {
      return parsed;
    }
  } catch {
    // Abaikan sesi rusak.
  }
  return null;
}

export function saveSession(session: AuthSession | null): void {
  try {
    if (!session) {
      window.localStorage.removeItem(SESSION_KEY);
    } else {
      window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    }
  } catch {
    // Abaikan error storage.
  }
}

export function loadReceiptsForWa(waNumber: string): ReceiptRecord[] {
  try {
    const raw = window.localStorage.getItem(RECEIPTS_KEY);
    if (!raw) return [];
    const map = JSON.parse(raw) as Record<string, ReceiptRecord[]>;
    const list = map?.[waNumber];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function saveReceiptForWa(waNumber: string, receipt: ReceiptRecord): void {
  try {
    const raw = window.localStorage.getItem(RECEIPTS_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, ReceiptRecord[]>) : {};
    const prev = Array.isArray(map[waNumber]) ? map[waNumber] : [];
    map[waNumber] = [receipt, ...prev].slice(0, 50);
    window.localStorage.setItem(RECEIPTS_KEY, JSON.stringify(map));
  } catch {
    // Abaikan error storage.
  }
}

export function enqueueDeskOrder(order: OrderPayload, deskStatus: DeskSyncStatus): void {
  try {
    const raw = window.localStorage.getItem(DESK_QUEUE_KEY);
    const list = raw ? (JSON.parse(raw) as unknown[]) : [];
    list.unshift({ ...order, desk_status: deskStatus });
    window.localStorage.setItem(DESK_QUEUE_KEY, JSON.stringify(list.slice(0, 100)));
  } catch {
    // Abaikan error storage.
  }
}
