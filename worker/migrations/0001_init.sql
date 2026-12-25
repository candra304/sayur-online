-- ============================================================================
-- Migrasi 0001: Skema Cloudflare D1 (SQLite) Indeks Flamboyan Desk V7
-- ============================================================================
-- Aktifkan foreign key pada setiap koneksi SQLite/D1.
PRAGMA foreign_keys = ON;

-- 1. Pelanggan terverifikasi nomor WhatsApp (format +62...).
CREATE TABLE IF NOT EXISTS customers (
  id TEXT PRIMARY KEY,
  wa_number TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 2. Kode OTP WhatsApp (disimpan dalam bentuk hash SHA-256, masa berlaku 5 menit).
CREATE TABLE IF NOT EXISTS otp_codes (
  id TEXT PRIMARY KEY,
  wa_number TEXT NOT NULL,
  code_hash TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  used_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS otp_codes_wa_created_idx
  ON otp_codes (wa_number, created_at DESC);

-- 3. Sesi login pelanggan (hanya hash token yang disimpan, token asli hanya tampil sekali).
CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  customer_id TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  revoked_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (customer_id) REFERENCES customers (id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS sessions_customer_idx
  ON sessions (customer_id, created_at DESC);

-- 4. Master produk/komoditas pasar.
CREATE TABLE IF NOT EXISTS products (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('sayuran', 'lauk', 'seafood', 'bumbu', 'pokok')),
  unit TEXT NOT NULL CHECK (unit IN ('ons', 'pcs', 'buah', 'pack', 'ikat', 'liter')),
  image_url TEXT NOT NULL DEFAULT '',
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 5. Catatan harga harian per produk dari penjual / Desk.
CREATE TABLE IF NOT EXISTS price_records (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL,
  price INTEGER NOT NULL CHECK (price >= 0),
  recorded_on TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'desk',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (product_id, recorded_on),
  FOREIGN KEY (product_id) REFERENCES products (id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS price_records_product_date_idx
  ON price_records (product_id, recorded_on DESC);

-- 6. Pesanan utama dari aplikasi / chat WhatsApp.
-- Status order: pending | confirmed | processing | ready | completed | cancelled | needs_review
CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  order_code TEXT NOT NULL UNIQUE,
  customer_id TEXT NOT NULL,
  customer_wa TEXT NOT NULL,
  payment_method TEXT NOT NULL CHECK (payment_method IN ('qris', 'ewallet', 'transfer')),
  total INTEGER NOT NULL CHECK (total >= 0),
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'confirmed', 'processing', 'ready', 'completed', 'cancelled', 'needs_review')),
  price_warning INTEGER NOT NULL DEFAULT 0,
  source TEXT NOT NULL DEFAULT 'web',
  note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (customer_id) REFERENCES customers (id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS orders_customer_created_idx
  ON orders (customer_id, created_at DESC);

CREATE INDEX IF NOT EXISTS orders_status_created_idx
  ON orders (status, created_at DESC);

-- 7. Detail item per pesanan, termasuk request asli pelanggan dan hasil AI.
CREATE TABLE IF NOT EXISTS order_items (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL,
  item_id TEXT NOT NULL,
  nama TEXT NOT NULL,
  qty REAL NOT NULL CHECK (qty > 0),
  unit TEXT NOT NULL,
  harga INTEGER NOT NULL CHECK (harga >= 0),
  request_asli TEXT NOT NULL DEFAULT '',
  instruksi_ai TEXT NOT NULL DEFAULT '',
  status_ai TEXT NOT NULL DEFAULT 'Siap diproses'
    CHECK (status_ai IN ('Siap diproses', 'Perlu konfirmasi admin')),
  catatan_ai TEXT NOT NULL DEFAULT '',
  FOREIGN KEY (order_id) REFERENCES orders (id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS order_items_order_idx
  ON order_items (order_id);

-- 8. Struk online; public_token_hash dipakai agar akses struk publik tetap aman.
CREATE TABLE IF NOT EXISTS receipts (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL UNIQUE,
  receipt_no TEXT NOT NULL UNIQUE,
  public_token_hash TEXT NOT NULL,
  issued_at TEXT NOT NULL DEFAULT (datetime('now')),
  snapshot_json TEXT NOT NULL DEFAULT '{}',
  FOREIGN KEY (order_id) REFERENCES orders (id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS receipts_receipt_no_idx
  ON receipts (receipt_no);
