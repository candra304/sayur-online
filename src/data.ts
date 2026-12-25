import type {
  CartItem,
  Category,
  ChangeStatus,
  Unit,
  Vegetable,
  VegetableView,
} from "./types";

/** Kunci penyimpanan localStorage untuk versi preview V6 (harga + satuan + kategori). */
export const STORAGE_KEY = "flamboyan-index-v6";

/** Kunci penyimpanan localStorage untuk keranjang preview V6. */
export const CART_KEY = "flamboyan-cart-v6";

/** Kunci keranjang lama V5 untuk migrasi otomatis ke V6. */
const LEGACY_CART_KEY_V5 = "flamboyan-cart-v5";

/** Label kategori untuk dropdown filter dan list. */
export const CATEGORY_LABELS: Record<Category, string> = {
  sayuran: "Sayuran",
  lauk: "Lauk",
  seafood: "Seafood",
  bumbu: "Bumbu Dapur",
  pokok: "Bahan Pokok",
};

const VALID_UNITS: Unit[] = ["ons", "pcs", "buah", "pack", "ikat", "liter"];
const VALID_CATEGORIES: Category[] = [
  "sayuran",
  "lauk",
  "seafood",
  "bumbu",
  "pokok",
];

/** Data awal simulasi V5: kategori, nama, harga hari ini/kemarin per satuan, gambar. */
export const SEED_VEGETABLES: Vegetable[] = [
  // Lauk (timbangan ons dibagi 10 dari kg lama, telur ayam per pcs)
  { id: "ayam-fillet", name: "Ayam Fillet", category: "lauk", unit: "ons", price: 5500, prevPrice: 5200, image: "/images/ayam-fillet.jpg" },
  { id: "telur-ayam", name: "Telur Ayam", category: "lauk", unit: "pcs", price: 2800, prevPrice: 2600, image: "/images/telur-ayam.jpg" },
  { id: "daging-sapi", name: "Daging Sapi", category: "lauk", unit: "ons", price: 17000, prevPrice: 16500, image: "/images/daging-sapi.jpg" },
  // Seafood (ons)
  { id: "ikan-tongkol", name: "Ikan Tongkol", category: "seafood", unit: "ons", price: 4000, prevPrice: 4500, image: "/images/ikan-tongkol.jpg" },
  { id: "udang", name: "Udang", category: "seafood", unit: "ons", price: 9000, prevPrice: 9500, image: "/images/udang.jpg" },
  { id: "cumi", name: "Cumi", category: "seafood", unit: "ons", price: 8000, prevPrice: 8500, image: "/images/cumi.jpg" },
  { id: "kepiting", name: "Kepiting", category: "seafood", unit: "ons", price: 15000, prevPrice: 14000, image: "/images/kepiting.jpg" },
  { id: "kerang", name: "Kerang", category: "seafood", unit: "ons", price: 3500, prevPrice: 3500, image: "/images/kerang.jpg" },
  { id: "ikan-kakap", name: "Ikan Kakap", category: "seafood", unit: "ons", price: 9000, prevPrice: 8200, image: "/images/ikan-kakap.jpg" },
  // Sayuran & cabai/bawang
  { id: "bawang-merah", name: "Bawang Merah", category: "sayuran", unit: "ons", price: 5000, prevPrice: 4600, image: "/images/bawang-merah.jpg" },
  { id: "bawang-putih", name: "Bawang Putih", category: "sayuran", unit: "ons", price: 3400, prevPrice: 3400, image: "/images/bawang-putih.jpg" },
  { id: "cabai-rawit-merah", name: "Cabai Rawit Merah", category: "sayuran", unit: "ons", price: 5000, prevPrice: 4200, image: "/images/cabai-rawit-merah.jpg" },
  { id: "cabai-merah-besar", name: "Cabai Merah Besar", category: "sayuran", unit: "ons", price: 4600, prevPrice: 5000, image: "/images/cabai-merah-besar.jpg" },
  { id: "wortel", name: "Wortel", category: "sayuran", unit: "pack", price: 12000, prevPrice: 11000, altUnit: "ons", altPrice: 2400, altPrevPrice: 2200, image: "/images/wortel.jpg" },
  { id: "timun", name: "Timun", category: "sayuran", unit: "buah", price: 4000, prevPrice: 3500, altUnit: "ons", altPrice: 2000, altPrevPrice: 1800, image: "/images/timun.jpg" },
  { id: "brokoli", name: "Brokoli", category: "sayuran", unit: "pcs", price: 15000, prevPrice: 16000, altUnit: "ons", altPrice: 4000, altPrevPrice: 4300, image: "/images/brokoli.jpg" },
  { id: "tomat", name: "Tomat", category: "sayuran", unit: "pack", price: 12000, prevPrice: 11000, altUnit: "ons", altPrice: 2400, altPrevPrice: 2200, image: "/images/tomat.jpg" },
  { id: "kentang", name: "Kentang", category: "sayuran", unit: "pack", price: 14000, prevPrice: 14000, altUnit: "ons", altPrice: 2800, altPrevPrice: 2800, image: "/images/kentang.jpg" },
  { id: "labu-siam", name: "Labu Siam", category: "sayuran", unit: "buah", price: 6000, prevPrice: 4500, altUnit: "ons", altPrice: 1500, altPrevPrice: 1200, image: "/images/labu-siam.jpg" },
  { id: "kangkung", name: "Kangkung", category: "sayuran", unit: "ikat", price: 5000, prevPrice: 4500, altUnit: "ons", altPrice: 2000, altPrevPrice: 1800, image: "/images/kangkung.jpg" },
  { id: "bayam", name: "Bayam", category: "sayuran", unit: "ikat", price: 5000, prevPrice: 4500, altUnit: "ons", altPrice: 2000, altPrevPrice: 1800, image: "/images/bayam.jpg" },
  { id: "sawi-putih", name: "Sawi Putih", category: "sayuran", unit: "pcs", price: 10000, prevPrice: 11000, altUnit: "ons", altPrice: 1500, altPrevPrice: 1700, image: "/images/sawi-putih.jpg" },
  { id: "terong-ungu", name: "Terong Ungu", category: "sayuran", unit: "ons", price: 2000, prevPrice: 1800, altUnit: "buah", altPrice: 5000, altPrevPrice: 4500, image: "/images/terong-ungu.jpg" },
  // Bumbu dapur (ons)
  { id: "kunyit", name: "Kunyit", category: "bumbu", unit: "ons", price: 2000, prevPrice: 1800, image: "/images/kunyit.jpg" },
  { id: "jahe", name: "Jahe", category: "bumbu", unit: "ons", price: 3000, prevPrice: 3000, image: "/images/jahe.jpg" },
  { id: "lengkuas", name: "Lengkuas", category: "bumbu", unit: "ons", price: 1500, prevPrice: 1700, image: "/images/lengkuas.jpg" },
  { id: "serai", name: "Serai", category: "bumbu", unit: "ons", price: 1000, prevPrice: 900, image: "/images/serai.jpg" },
  { id: "kemiri", name: "Kemiri", category: "bumbu", unit: "ons", price: 4500, prevPrice: 4200, image: "/images/kemiri.jpg" },
  // Bahan pokok
  { id: "beras", name: "Beras", category: "pokok", unit: "ons", price: 1500, prevPrice: 1400, image: "/images/beras.jpg" },
  { id: "gula-pasir", name: "Gula Pasir", category: "pokok", unit: "ons", price: 2100, prevPrice: 1900, image: "/images/gula-pasir.jpg" },
  { id: "minyak-goreng", name: "Minyak Goreng", category: "pokok", unit: "liter", price: 18000, prevPrice: 17500, image: "/images/minyak-goreng.jpg" },
  { id: "tepung-terigu", name: "Tepung Terigu", category: "pokok", unit: "ons", price: 1200, prevPrice: 1200, image: "/images/tepung-terigu.jpg" },
  { id: "garam", name: "Garam", category: "pokok", unit: "ons", price: 800, prevPrice: 900, image: "/images/garam.jpg" },
];

/** Selisih harga hari ini terhadap kemarin, dalam Rp. */
export function diffOf(v: Vegetable): number {
  return v.price - v.prevPrice;
}

/** Persen perubahan harga relatif harga kemarin. */
export function percentOf(v: Vegetable): number {
  if (v.prevPrice <= 0) return 0;
  return ((v.price - v.prevPrice) / v.prevPrice) * 100;
}

/** Status arah perubahan: naik, turun, atau stabil. */
export function statusOf(v: Vegetable): ChangeStatus {
  const diff = diffOf(v);
  if (diff > 0) return "naik";
  if (diff < 0) return "turun";
  return "stabil";
}

/** Menambahkan nilai turunan (diff, percent, status) ke daftar item. */
export function toViews(vegetables: Vegetable[]): VegetableView[] {
  return vegetables.map((v) => ({
    ...v,
    diff: diffOf(v),
    percent: percentOf(v),
    status: statusOf(v),
  }));
}

/** Format rupiah tanpa simbol, contoh 5500 -> "5.500". */
export function formatRupiah(value: number): string {
  return new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 }).format(
    Math.round(value)
  );
}

/** Format harga lengkap dengan satuan, contoh "Rp5.500/ons". */
export function formatPriceUnit(value: number, unit: Unit): string {
  return `Rp${formatRupiah(value)}/${unit}`;
}

/** Format persen bertanda koma desimal; stabil diringkas jadi "0%". */
export function formatPercent(percent: number): string {
  if (percent === 0) return "0%";
  const sign = percent > 0 ? "+" : "";
  const text = new Intl.NumberFormat("id-ID", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(percent);
  return `${sign}${text}%`;
}

/** Nominal selisih Rupiah penuh bertanda, contoh "+Rp1.000", "-Rp5.000", "Rp0". */
export function formatNominalRp(value: number): string {
  if (value === 0) return "Rp0";
  const sign = value > 0 ? "+" : "-";
  return `${sign}Rp${formatRupiah(Math.abs(value))}`;
}

/** Teks perubahan lengkap, contoh "+Rp1.000 (+9,1%)", "-Rp5.000 (-5,3%)", "Rp0 (0%)". */
export function formatChange(view: VegetableView): string {
  return `${formatNominalRp(view.diff)} (${formatPercent(view.percent)})`;
}

/** Membaca data harga tersimpan; jatuh kembali ke data awal bila rusak. */
export function loadState(): Vegetable[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return SEED_VEGETABLES.map((v) => ({ ...v }));
    const parsed = JSON.parse(raw) as { vegetables?: unknown };
    if (
      parsed &&
      Array.isArray(parsed.vegetables) &&
      parsed.vegetables.length > 0 &&
      parsed.vegetables.every(isItem)
    ) {
      return parsed.vegetables.map(normalizeItem);
    }
  } catch {
    // Data tersimpan tidak bisa dipakai; kembali ke data awal.
  }
  return SEED_VEGETABLES.map((v) => ({ ...v }));
}

/** Menyimpan daftar harga ke localStorage. */
export function saveState(vegetables: Vegetable[]): void {
  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ vegetables } satisfies { vegetables: Vegetable[] })
    );
  } catch {
    // Penyimpanan gagal; tampilan tetap jalan di memori.
  }
}

/** Membaca keranjang tersimpan; migrasi otomatis dari V5 bila V6 masih kosong. */
export function loadCart(): CartItem[] {
  try {
    const raw =
      window.localStorage.getItem(CART_KEY) ??
      window.localStorage.getItem(LEGACY_CART_KEY_V5);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as { cart?: unknown };
    if (parsed && Array.isArray(parsed.cart)) {
      const normalized = parsed.cart.filter(isCartItem).map((item) => ({
        ...item,
        unit: VALID_UNITS.includes(item.unit) ? item.unit : "ons",
      }));
      if (!window.localStorage.getItem(CART_KEY) && normalized.length > 0) {
        saveCart(normalized);
      }
      return normalized;
    }
  } catch {
    // Abaikan keranjang rusak.
  }
  return [];
}

/** Menyimpan keranjang ke localStorage. */
export function saveCart(cart: CartItem[]): void {
  try {
    window.localStorage.setItem(CART_KEY, JSON.stringify({ cart }));
  } catch {
    // Penyimpanan gagal; keranjang tetap jalan di memori.
  }
}

function normalizeItem(value: Vegetable): Vegetable {
  const seed = SEED_VEGETABLES.find((s) => s.id === value.id);
  const altUnit =
    value.altUnit && VALID_UNITS.includes(value.altUnit)
      ? value.altUnit
      : seed?.altUnit;
  const altPrice =
    typeof value.altPrice === "number" && Number.isFinite(value.altPrice) && value.altPrice >= 0
      ? value.altPrice
      : seed?.altPrice;
  const altPrevPrice =
    typeof value.altPrevPrice === "number" && Number.isFinite(value.altPrevPrice) && value.altPrevPrice >= 0
      ? value.altPrevPrice
      : seed?.altPrevPrice;
  return {
    id: value.id,
    name: value.name,
    image: typeof value.image === "string" ? value.image : "",
    price: value.price,
    prevPrice: value.prevPrice,
    unit: VALID_UNITS.includes(value.unit) ? value.unit : "ons",
    category: VALID_CATEGORIES.includes(value.category)
      ? value.category
      : "sayuran",
    ...(altUnit && altPrice !== undefined
      ? { altUnit, altPrice, altPrevPrice: altPrevPrice ?? altPrice }
      : {}),
  };
}

function isItem(value: unknown): value is Vegetable {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.id === "string" &&
    typeof v.name === "string" &&
    v.name.length > 0 &&
    typeof v.price === "number" &&
    Number.isFinite(v.price) &&
    v.price >= 0 &&
    typeof v.prevPrice === "number" &&
    Number.isFinite(v.prevPrice) &&
    v.prevPrice >= 0 &&
    (typeof v.image === "string" || v.image === undefined)
  );
}

function isCartItem(value: unknown): value is CartItem {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.key === "string" &&
    typeof v.itemId === "string" &&
    typeof v.name === "string" &&
    typeof v.price === "number" &&
    Number.isFinite(v.price) &&
    v.price >= 0 &&
    typeof v.qty === "number" &&
    Number.isFinite(v.qty) &&
    v.qty > 0 &&
    (typeof v.request === "string" || v.request === undefined)
  );
}
