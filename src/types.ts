/** Kategori komoditas: sayuran, lauk, seafood, bumbu dapur, atau bahan pokok. */
export type Category = "sayuran" | "lauk" | "seafood" | "bumbu" | "pokok";

/** Satuan harga dan jumlah pembelian item. */
export type Unit = "ons" | "pcs" | "buah" | "pack" | "ikat" | "liter";

/** Satu entri komoditas beserta harga hari ini dan harga kemarin (Rp per unit). */
export interface Vegetable {
  id: string;
  name: string;
  /** URL gambar item. String kosong berarti fallback gradasi status + inisial. */
  image: string;
  /** Harga hari ini, Rp per satuan. */
  price: number;
  /** Harga kemarin, Rp per satuan. Dipakai untuk menghitung persen perubahan. */
  prevPrice: number;
  /** Satuan item: ons, pcs, buah, pack, ikat, atau liter. */
  unit: Unit;
  /** Kategori item untuk filter Semua/Sayuran/Lauk/Seafood/Bumbu Dapur/Bahan Pokok. */
  category: Category;
  /** Satuan alternatif opsional (mis. timbang ons atau satuan asli pcs/buah/pack/ikat). */
  altUnit?: Unit;
  /** Harga hari ini untuk satuan alternatif, Rp per altUnit. */
  altPrice?: number;
  /** Harga kemarin untuk satuan alternatif, Rp per altUnit. */
  altPrevPrice?: number;
}

/** Arah perubahan harga dibanding kemarin. */
export type ChangeStatus = "naik" | "turun" | "stabil";

/** Komoditas lengkap dengan nilai turunan untuk tampilan. */
export interface VegetableView extends Vegetable {
  /** Selisih harga hari ini dikurangi kemarin, Rp. */
  diff: number;
  /** Persen perubahan relatif harga kemarin. */
  percent: number;
  status: ChangeStatus;
}

/** Baris keranjang belanja: satu komoditas + jumlah sesuai unit + teks request. */
export interface CartItem {
  /** Kunci unik baris (komoditas + request berbeda jadi baris berbeda). */
  key: string;
  itemId: string;
  name: string;
  image: string;
  category: Category;
  unit: Unit;
  /** Harga satuan saat item dimasukkan, Rp. */
  price: number;
  /** Jumlah dalam satuan item (integer, minimal 1). */
  qty: number;
  /** Permintaan khusus pembeli, contoh "ayam fillet tanpa kulit". */
  request: string;
}

/** Metode pembayaran pilihan di checkout (masih preview). */
export type PaymentMethod = "qris" | "ewallet" | "transfer";

/** Filter kategori di header. */
export type CategoryFilter = "semua" | Category;

/** Filter status perubahan harga. */
export type StatusFilter = "semua" | ChangeStatus;

/** Mode tampilan utama. */
export type ViewMode = "bubble" | "list";

/** Status hasil pemrosesan request item oleh AI/aturan lokal. */
export type AiRequestStatus = "Siap diproses" | "Perlu konfirmasi admin";

/** Hasil pemrosesan request per baris order (siap masuk database). */
export interface ProcessedRequest {
  request_asli: string;
  instruksi: string;
  status: AiRequestStatus;
  catatan: string;
}

/** Peran pengguna untuk izin edit harga/item. Default pelanggan tidak bisa edit. */
export type UserRole = "admin" | "editor" | "pelanggan";

/** Sesi login WhatsApp tersimpan di localStorage. */
export interface AuthSession {
  waNumber: string;
  maskedWa: string;
  token?: string;
  mode: "preview" | "live";
  loggedInAt: string;
  /** Peran user: admin, editor (berizin), atau pelanggan (default). */
  role?: UserRole;
  /** Izin edit harga/item; default false untuk sesi preview/login WA biasa. */
  canEdit?: boolean;
}

/** Status pengiriman order ke database Desk. */
export type DeskSyncStatus =
  | "Antrean Desk (simulasi preview — belum masuk database asli)"
  | "Menunggu terkirim ke Desk"
  | "Terkirim ke Desk";

/** Satu baris item pada payload order & struk. */
export interface OrderItemPayload {
  item_id: string;
  nama: string;
  qty: number;
  unit: Unit;
  harga: number;
  request_asli: string;
  instruksi_ai: string;
  status_ai: AiRequestStatus;
  catatan_ai?: string;
}

/** Payload order lengkap untuk antrean Desk / API POST /orders. */
export interface OrderPayload {
  order_id: string;
  customer_wa: string;
  items: OrderItemPayload[];
  payment_method: PaymentMethod;
  total: number;
  nominal_unik?: number;
  receipt_no: string;
  created_at: string;
  status: string;
}

/** Data struk online yang disimpan di riwayat akun. */
export interface ReceiptRecord {
  order_id: string;
  receipt_no: string;
  created_at: string;
  customer_wa: string;
  masked_wa: string;
  payment_method: PaymentMethod;
  total: number;
  nominal_unik?: number;
  items: OrderItemPayload[];
  payment_status: string;
  desk_status: DeskSyncStatus;
}
