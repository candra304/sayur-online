> **Aturan user 25 Des 2026 16:39 WIB: tampilan v14 TERKUNCI.** Sudah bagus, jangan pernah diubah-ubah lagi tanpa perintah user. v15 hanya background tidak pudar + tombol Masuk/keranjang sedikit lebih besar.

# Indeks Flamboyan (preview V6)

Indeks harga harian Pasar Flamboyan, Pontianak dengan tema **Lime Fresh Glass**
(latar gradasi sage/lime lembut `#EFF8DF → #E6F2CF → #DBECC0`, panel kaca putih transparan) dan ikon UI 3D di `public/icons/`.
Tiap komoditas tampil sebagai bubble foto lingkaran penuh (ring lime tua
`#4D7C0F` = naik, merah = turun, abu = stabil).

Status: **preview V6**. Semua harga simulasi (33 item) dalam 5 kategori:
**Sayuran | Lauk | Seafood | Bumbu Dapur | Bahan Pokok**. Satuan sesuai jenis barang
(`ons`, `pcs`, `buah`, `pack`, `ikat`, `liter`), harga tampil sebagai
`RpX.XXX/satuan`.

## Fitur V6

- **Login Nomor WhatsApp**: tombol **Masuk** di header membuka pop custom glass
  2 langkah (normalisasi `08...`/`628...`/`+628...` ke `+62`, verifikasi OTP 6 digit).
  Checkout mewajibkan login (keranjang tidak hilang). Sesi & riwayat struk tersimpan
  di localStorage (`flamboyan-session-v6`, `flamboyan-receipts-v6`).
- **AI Proses Request Order**: setiap request per item diproses otomatis menjadi
  instruksi kerja rapi `{ request_asli, instruksi, status, catatan }` dengan status
  `Siap diproses` atau `Perlu konfirmasi admin`. Tidak pernah mengubah nama, jumlah,
  satuan, atau harga barang.
- **Struk Online**: sesudah tombol Bayar (simulasi), tampil struk dengan nomor unik
  (`FLM-YYYYMMDD-XXXX`), tanggal/jam, WA tersamar, daftar item + hasil AI, metode
  pembayaran, total, status `LUNAS (simulasi preview)`, tombol **Kirim ke WA**,
  **Cetak/Unduh** (`window.print`), dan **Selesai**.
- **Antrean Database Desk**: payload order lengkap dikirim ke `POST {VITE_DESK_API_URL}/orders`
  bila env terisi; jika tidak atau offline, tetap tersimpan di antrean lokal
  `flamboyan-desk-queue-v6`. Backend Desk memakai **Cloudflare Workers + D1 + Workers AI**
  (lihat `worker/` dan `worker/README.md`). Folder `supabase/` sudah **tidak dipakai lagi**
  (disimpan sebagai arsip).
- **Migrasi Keranjang**: `flamboyan-index-v6` & `flamboyan-cart-v6` (otomatis
  memigrasikan isi `flamboyan-cart-v5` bila ada).

## Alur V6

`Login WA` → `Pilih item & keranjang` → `Checkout (AI proses request)` → `Bayar (simulasi)` → `Struk online` → `Antrean / Database Desk`

## Batas Preview vs Produksi Asli

| Fitur | Preview (tanpa `VITE_DESK_API_URL`) | Produksi (API Desk tersambung) |
| --- | --- | --- |
| OTP WhatsApp | Kode simulasi tampil di layar (`123456`) | WhatsApp Cloud API (template authentication) dari backend Desk |
| Proses Request AI | Mesin aturan lokal (`Diproses AI — simulasi preview`) | Backend Desk memanggil model AI |
| Pembayaran | Simulasi (`LUNAS (simulasi preview)`) | Payment gateway asli |
| Database Desk | Antrean localStorage | `POST /orders` ke Cloudflare Worker Desk + D1 (SQLite) |

- Menu bawah dihapus, diganti toggle kaca 3D simple **Bubble | List**.
- Akses keranjang tetap ada di header.
- Format selisih harga penuh tanpa `k`: nominal Rp dulu, persen terakhir
  (`+Rp1.000 (+9,1%)`, `-Rp5.000 (-5,3%)`, stabil `Rp0 (0%)`).
- Font label item di bubble/list/pop diseimbangkan agar terbaca di HP 412px.
- Efek klik sentuh pada bubble & baris list: scale down + glow lime +
  **Liquid Glass Shine** sweep sebelum pop terbuka.
- Timbangan ketik manual di `QtyStepper` (pop item & edit keranjang): angka > 0,
  desimal didukung untuk `ons` & `liter`, tanpa autofocus.
- Ikon pensil di pojok kanan atas gambar item pada pop detail untuk langsung
  fokus ke input jumlah manual.
- Penyimpanan localStorage dinaikkan ke `flamboyan-index-v4` dan keranjang
  `flamboyan-cart-v4`.
- Efek bubble: simulasi fisika D3 dengan kemudi halus per node (sudut berputar perlahan dengan fase sinusoidal + perubahan sudut acak yang dihaluskan, gaya dorong konstan kecil ~1–4 px/detik tanpa getar); bisa digeser dan mendorong bubble lain (`prefers-reduced-motion` menjalankan packing sinkron tanpa animasi).
- Tampilan bubble cerah & teks kontras tinggi: foto item dicerahkan (`brightness(1.08) saturate(1.25) contrast(1.05)`), tint status tipis hanya di tepi ring, scrim gelap lembut lokal di tengah-bawah belakang teks (`0.42 → 0`), sementara nama dan persen putih tebal besar dengan stroke gelap tetap dipertahankan (bubble kecil hanya nama + persen; bubble sedang/besar menampilkan nama + harga + selisih/persen).
- Motion halus (`prefers-reduced-motion` dihormati):
  - **Spring Animation** (pop/sheet masuk).
  - **Liquid Glass Shine** (efek klik bubble/list).
- Ikon 3D **Masuk** (`aman.png`) dan **Keranjang** (`keranjang.png`) disesuaikan ke warna **hijau tegas** sesuai palet Lime Fresh agar kontras dan terbaca jelas di HP.

## Struktur

- `src/App.tsx` — header ikon 3D, filter kategori/status/cari, kanvas/list,
  toggle 3D Bubble | List, state keranjang & overlay.
- `src/Bubble.tsx` — simulasi fisika D3 hidup (collide, center, forceX, forceY, alphaDecay) dengan drag interaktif + efek tap.
- `src/Panels.tsx` — pop detail sticky bawah + ikon pensil edit jumlah,
  keranjang + pop edit pensil, checkout preview, layar sukses preview.
- `src/ui.tsx` — `Icon3D`, `PencilIcon`, `ItemThumb`, `QtyStepper` (ketik
  manual), chip & gaya status.
- `src/data.ts` — 33 data simulasi dengan satuan & 5 kategori (termasuk Seafood), formatter
  `RpX.XXX/unit` & nominal Rp penuh, localStorage v5.
- `src/types.ts` — tipe `Category`, `Unit`, `Vegetable`, `CartItem`, dll.

## Keputusan Sumber Harga (Belum Tersambung Asli)

- Harga fluktuatif (sayur, lauk, seafood): diambil lewat WA penjual.
- Harga stabil (non-lauk/sayur): diambil lewat endpoint.
- Satu pintu input di Desk; pembayaran terintegrasi dengan Desk.
- Aturan izin edit Desk/API: edit harga/item hanya oleh `admin` dan user berizin (`editor` dengan `canEdit: true`).
- Penjual WA hanya mengirim harga masuk antrean persetujuan admin.
- Pelanggan biasa tidak bisa edit (sesi preview/login WA biasa = `pelanggan`, `canEdit: false`; ikon pensil disembunyikan, jumlah & request tetap diatur lewat stepper dan kolom request biasa).
- Status saat ini masih simulasi/preview (belum tersambung asli).

## Stack

React + TypeScript + Vite + Tailwind CSS v4 + D3 (force simulation).

## Jalan lokal

```bash
npm install
npm run dev
```

Build produksi: `npm run build` (hasil di `dist/`). Deploy hanya atas
perintah pemilik.
