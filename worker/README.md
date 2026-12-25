# Indeks Flamboyan Desk — Cloudflare Worker

Backend API Desk untuk **Indeks Flamboyan** berbasis **Cloudflare Workers**, **Cloudflare D1 (SQLite)**, dan **Workers AI**.

> Status: **Siap di repo (belum deploy)**. Semua secret wajib dipasang melalui Cloudflare Secrets, **jangan pernah** menanam token/kunci di kode atau repo.

## Arsitektur

- **Worker**: `sayur-online-desk` (`worker/src/index.ts`, TypeScript tanpa dependency baru).
- **Database**: Cloudflare D1 (`DB`) dengan skema di `worker/migrations/0001_init.sql`.
  - Tabel: `customers`, `otp_codes`, `sessions`, `products`, `price_records`, `orders`, `order_items`, `receipts`.
- **Otak AI**: binding Workers AI (`env.AI`) dengan model dari var `AI_MODEL` (default `@cf/meta/llama-3.1-8b-instruct`). Bila binding/model gagal, otomatis fallback ke mesin aturan lokal. AI dilarang mengubah nama barang, jumlah, satuan, atau harga.
- **Konfigurasi**: `worker/wrangler.toml` (hanya berisi vars non-rahasia dan placeholder `GANTI_DENGAN_DATABASE_ID_D1`).

## Daftar Secret (jangan ditanam di kode)

Pasang lewat dashboard Cloudflare Workers → Settings → Variables and Secrets, atau via CLI:

- `ADMIN_TOKEN` — bearer token untuk endpoint admin `/desk/*`.
- `WHATSAPP_TOKEN` — access token WhatsApp Cloud API.
- `WHATSAPP_PHONE_NUMBER_ID` — ID nomor telepon pengirim WhatsApp Business.
- `WHATSAPP_VERIFY_TOKEN` — token verifikasi webhook Meta (`GET /webhooks/whatsapp`).
- `SESSION_SECRET` — salt/secret untuk hashing OTP dan token sesi.

## Daftar Endpoint

| Method & Path | Akses | Fungsi |
| --- | --- | --- |
| `GET /health` | Publik | Cek kesehatan worker, D1, dan status binding AI |
| `POST /auth/whatsapp/request-otp` | Publik | Normalisasi `+62`, simpan hash OTP 5 menit + rate limit, kirim template WA |
| `POST /auth/whatsapp/verify-otp` | Publik | Verifikasi hash/kedaluwarsa/percobaan OTP, buat customer, kembalikan session token |
| `POST /orders` | Sesi pelanggan | Validasi item, hitung ulang total server, cocokkan `price_records`, proses AI, simpan batch D1, terbitkan struk |
| `GET /me/orders` | Sesi pelanggan | Riwayat order & struk milik pelanggan sendiri |
| `GET /receipts/:receipt_no` | Token struk / sesi pemilik | Struk online JSON dengan nomor WA tersamar |
| `GET /desk/orders` | Bearer `ADMIN_TOKEN` | Daftar antrean order Desk |
| `PATCH /desk/orders/:id` | Bearer `ADMIN_TOKEN` | Ubah status/catatan order |
| `POST /desk/prices` | Bearer `ADMIN_TOKEN` | Input/update harga harian penjual (`price_records`) |
| `GET /webhooks/whatsapp` | Meta verify token | Verifikasi webhook WhatsApp Cloud API |
| `POST /webhooks/whatsapp` | Webhook Meta | Terima chat WA, jawab harga dari D1 / proses pesanan dengan AI/fallback |

## Langkah Setup & Deploy (via GitHub auto-deploy)

1. **Buat database D1** di dashboard Cloudflare atau via CLI:
   ```bash
   wrangler d1 create sayur-online
   ```
   Salin `database_id` yang muncul lalu ganti placeholder `GANTI_DENGAN_DATABASE_ID_D1` di `worker/wrangler.toml`.
2. **Jalankan migrasi D1**:
   ```bash
   wrangler d1 migrations apply sayur-online --remote
   ```
3. **Pasang semua Secret** (nama secret lihat daftar di atas):
   ```bash
   wrangler secret put ADMIN_TOKEN
   wrangler secret put WHATSAPP_TOKEN
   wrangler secret put WHATSAPP_PHONE_NUMBER_ID
   wrangler secret put WHATSAPP_VERIFY_TOKEN
   wrangler secret put SESSION_SECRET
   ```
4. **Hubungkan GitHub auto-deploy** di dashboard Cloudflare Workers (root directory `worker/`), bukan upload file potongan. Pastikan `ALLOWED_ORIGIN` diset ke domain frontend produksi.
5. **Koneksi Frontend**: buat file `.env` lokal di root proyek (tanpa nilai rahasia):
   ```env
   VITE_DESK_API_URL=https://sayur-online-desk.<subdomain>.workers.dev
   ```

## Batas Gratis yang Perlu Dicek Ulang Saat Deploy

- Kuota request harian & CPU time Cloudflare Workers Free.
- Kuota read/write/storage Cloudflare D1 Free.
- Kuota neuron harian Workers AI Free.
- Batas percakapan/template gratis WhatsApp Cloud API dari Meta.

## Checklist Sebelum Live

- [ ] Nomor WhatsApp Business resmi sudah aktif dan terverifikasi.
- [ ] Template pesan **authentication** OTP (`OTP_TEMPLATE_NAME`) sudah disetujui Meta.
- [ ] Secret `ADMIN_TOKEN`, `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_VERIFY_TOKEN`, dan `SESSION_SECRET` sudah terpasang.
- [ ] `ALLOW_DEV_OTP` dipastikan `"false"` di produksi.
- [ ] `ALLOWED_ORIGIN` sudah diset ke domain frontend asli.
- [ ] Gateway pembayaran asli sudah dipilih dan dihubungkan.
- [ ] Data produk dan harga harian asli sudah diinput ke D1 (`products` & `price_records`).
