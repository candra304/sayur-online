# REVISI V2 — Indeks Flamboyan (preview, belum deploy)
Edit proyek yang ada (src/App.tsx, src/data.ts, src/types.ts, src/index.css, README bila perlu). JANGAN npm install, JANGAN build, JANGAN deploy — mandor build & verifikasi. Hemat: tulis file seperlunya, jangan baca gambar.

## Warna & latar (rombak total dari dark)
- Latar PUTIH, palet Lime Fresh Glass user: #ECFCCB #BEF264 #A3E635 #84CC16 #4D7C0F. Energik, cerah, mencolok.
- Crypto Bubbles hanya referensi ikon/tata letak bubble; warna pakai palet di atas. Menu/panel gaya dashboard glass lime: panel kaca putih/lime muda transparan, blur, radius besar, aksen lime.
- Tidak ada sisa dark #0A1018.

## Bubble
- Tampilan PENUH layar: area bubble memenuhi hampir seluruh tinggi, hanya sedikit space atas (header+filter ringkas) dan bawah (nav ringkas).
- Bubble MENGAMBANG TANPA HENTI: gerak melayang halus terus-menerus (force simulation alphaTarget kecil / gaya acak lembut + collide), smooth 60fps, tidak mengganggu baca, hormati prefers-reduced-motion. Drag tetap bisa.
- Gambar item FULL lingkaran tetap semua komoditas.
- Teks di bubble: nama, harga, perubahan persen + nominal singkat format k: contoh ▲ +11,8% (+8k), ▼ -10% (-2k), — 0% (0). Saturasi font dinaikkan: teks sangat jelas, kontras tinggi, text-shadow/overlay cukup, tidak tersamar gambar/latar. Ring status: naik hijau lime tua #4D7C0F/#65A30D, turun merah jenuh, stabil abu.
- Ukuran bubble dari harga ternormalisasi seperti sebelumnya.

## Kategori
- Kategori: Semua | Sayuran | Lauk | Bumbu Dapur. Filter status Naik/Turun/Stabil + search tetap ada, ringkas.
- Data: 14 sayuran lama = kategori sayuran. Tambah lauk: Ayam Fillet 55000/52000 /images/ayam-fillet.jpg, Ikan Tongkol 40000/45000 /images/ikan-tongkol.jpg, Telur Ayam 28000/26000 /images/telur-ayam.jpg, Daging Sapi 170000/165000 /images/daging-sapi.jpg, Udang 90000/95000 /images/udang.jpg. Bumbu dapur: Kunyit 20000/18000 /images/kunyit.jpg, Jahe 30000/30000 /images/jahe.jpg, Lengkuas 15000/17000 /images/lengkuas.jpg, Serai 10000/9000 /images/serai.jpg, Kemiri 45000/42000 /images/kemiri.jpg. Semua simulasi, tandai.
- Bawang merah/putih/cabai tetap sayuran. Tambah field category di types+data+admin (pilihan kategori saat tambah item). Kunci localStorage naikkan ke flamboyan-index-v2 agar data baru tampil.

## Pop detail + beli + keranjang + checkout (preview)
- Klik bubble/baris: pop MEMENUHI LAYAR (full-screen overlay), halaman belakang BLUR (backdrop-blur kuat). Isi: gambar besar item, nama, harga, kemarin, selisih nominal k + persen, status, kategori, sumber simulasi.
- Di dalam pop ada pilihan: jumlah (kg, +/-), tombol "Tambah ke Keranjang", tombol "Beli Sekarang", dan kolom "Request" (teks bebas, contoh: ayam fillet tanpa kulit, ikan dibersihkan) yang ikut masuk keranjang.
- Keranjang: ikon + badge jumlah di header/nav, panel daftar item (nama, qty, request, subtotal), ubah qty, hapus, total.
- Checkout: pilihan pembayaran QRIS | E-Wallet | Transfer Bank, tombol "Bayar" -> layar sukses preview bertuliskan jelas "Preview — pembayaran belum tersambung, tidak ada transaksi asli". JANGAN sambung payment gateway asli, jangan minta data kartu/akun.
- Keranjang tersimpan localStorage.

## Lain
- Admin input harga manual tetap berfungsi (termasuk kategori + gambar URL).
- List view tetap, ikut palet baru + nominal k.
- Bahasa Indonesia, tanpa emoji ikon UI, mobile-first 412px, tanpa overflow horizontal.
- Selesai: laporkan file berubah + total baris. Jangan build.
