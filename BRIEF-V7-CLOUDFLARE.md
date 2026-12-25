# V7 — Backend Cloudflare Indeks Flamboyan (belum deploy)
Keputusan user 2026-12-25: database Desk pakai **Cloudflare**, bukan Supabase.
JANGAN deploy, JANGAN push, JANGAN panggil konektor/API Cloudflare, JANGAN npm install. Mandor build & verifikasi lokal. Effort low, baca seperlunya: BRIEF-V6.md, README.md, src/v6.ts, src/types.ts, supabase/schema.sql. Jangan baca gambar/node_modules/dist. UI preview v6 jangan diubah tampilannya; hanya sesuaikan label/teks yang menyebut Supabase/Desk simulasi bila perlu jadi Cloudflare.

## Arsitektur yang disiapkan di repo proyek
- `worker/` = Cloudflare Worker API Desk (TypeScript tanpa dependency baru; deklarasikan tipe binding seperlunya di kode).
- Database **Cloudflare D1** (SQLite): `worker/migrations/0001_init.sql`.
- Otak AI request/chat: binding **Workers AI** (`env.AI`) bila tersedia, model dari env `AI_MODEL` dengan default wajar; bila binding/model gagal, fallback mesin aturan lokal yang sama seperti preview. AI dilarang mengubah barang/jumlah/harga.
- `worker/wrangler.toml`: nama worker `indeks-flamboyan-desk`, binding D1 `DB` (database_name `indeks-flamboyan`, database_id placeholder jelas `GANTI_DENGAN_DATABASE_ID_D1`), binding AI, vars non-rahasia saja. Secret hanya disebut namanya di README: `ADMIN_TOKEN`, `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_VERIFY_TOKEN`, `SESSION_SECRET`. Jangan tanam nilai secret/token apa pun.
- Folder `supabase/` tandai tidak dipakai lagi di README (jangan hapus file).

## Skema D1 (SQLite)
Tabel: `customers` (wa_number unik), `otp_codes` (hash kode, kedaluwarsa, percobaan), `sessions` (hash token, kedaluwarsa), `products`, `price_records` (harga per tanggal dari penjual/Desk), `orders`, `order_items` (request_asli, instruksi_ai, status_ai), `receipts` (receipt_no unik, token publik hash). Indeks seperlunya, foreign key, status order jelas. Komentar Bahasa Indonesia.

## Endpoint Worker
- `GET /health`
- `POST /auth/whatsapp/request-otp` — normalisasi nomor +62, simpan hash OTP 5 menit + rate limit sederhana, kirim template authentication via WhatsApp Cloud API memakai secret; mode dev hanya bila var `ALLOW_DEV_OTP=true` boleh mengembalikan kode simulasi, default mati.
- `POST /auth/whatsapp/verify-otp` — cek hash/kedaluwarsa/percobaan, buat customer bila baru, kembalikan session token sekali tampil (yang disimpan hash-nya).
- `POST /orders` (wajib sesi) — validasi item, hitung ulang total di server dari harga yang dikirim + cocokkan ke price_records terbaru bila ada (tolak/tandai bila beda jauh, jangan percaya total klien), proses request tiap item via Workers AI/fallback, simpan order+items+receipt ke D1 dalam batch, kembalikan nomor struk + link struk.
- `GET /me/orders` (wajib sesi) — riwayat + struk milik pelanggan itu saja.
- `GET /receipts/:receipt_no` — struk online JSON; wajib token struk atau sesi pemilik, jangan bocorkan nomor WA penuh (samarkan).
- `GET /desk/orders` + `PATCH /desk/orders/:id` + `POST /desk/prices` — khusus admin Desk, header `Authorization: Bearer ADMIN_TOKEN` dibandingkan aman; untuk kelola order dan input harga penjual.
- `GET/POST /webhooks/whatsapp` — verifikasi webhook Meta (verify token dari secret) dan terima chat pelanggan: jawab harga dari D1 + proses pesanan sederhana memakai AI/fallback, balas via WhatsApp Cloud API secret. Bila secret belum ada, terima dan catat saja tanpa mengaku terkirim. Jangan simpan isi chat mentah berlebihan; simpan ringkasan order bila terbentuk.
- CORS hanya untuk origin dari var `ALLOWED_ORIGIN` (default localhost preview), JSON error Bahasa Indonesia, tidak membocorkan stack/secret.

## Frontend
- Klien API yang ada (`VITE_DESK_API_URL`) diarahkan ke Worker ini; README jelaskan contoh `.env` lokal tanpa nilai rahasia.
- Label preview tetap jujur: tanpa API URL = simulasi lokal, belum masuk D1 asli.

## Dokumentasi & verifikasi
- `worker/README.md`: arsitektur, cara buat D1 + jalankan migrasi + pasang secret + deploy lewat GitHub auto-deploy (sesuai aturan user, bukan upload potongan), daftar endpoint, batas gratis yang harus dicek ulang saat deploy, dan checklist sebelum live (nomor WA bisnis resmi, template OTP disetujui Meta, gateway pembayaran, harga asli).
- README utama perbarui: Cloudflare Workers + D1 + Workers AI, Supabase tidak dipakai.
- Selesai: laporkan file berubah + total baris. Jangan build (mandor yang build/typecheck).
