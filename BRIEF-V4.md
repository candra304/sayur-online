# REVISI V4 — Indeks Flamboyan (preview, belum deploy)
Edit proyek yang ada. JANGAN npm install, JANGAN build, JANGAN deploy — mandor build & verifikasi. Effort low, hemat kuota: baca seperlunya (src/App.tsx, src/Bubble.tsx, src/Panels.tsx, src/ui.tsx, src/index.css, src/data.ts seperlunya), jangan baca gambar/node_modules/dist. Palet Lime Fresh Glass + latar putih v3 dipertahankan, ikon UI 3D v3 dipertahankan kecuali yang dihapus di bawah.

## 1. Hapus menu bawah, ganti toggle Bubble/List
- Hilangkan SEMUA icon menu navigasi bawah (Home/Index/Jastip/Daftar + Morphing Navigation Pill bila ada).
- Ganti dengan toggle simple 3D saja: Bubble | List. Toggle bergaya kaca lime 3D (shadow lembut, pill aktif menonjol), posisi ringkas (atas area konten atau melayang bawah tengah, pilih yang tidak menutupi bubble), ketuk berpindah mode bubble/list seperti fungsi toggle yang sudah ada. Tidak ada menu lain di bawah.
- Akses keranjang tetap harus ada (ikon keranjang di header bila belum ada).

## 2. Format selisih harga: nominal Rp dulu, persen terakhir, tanpa format k
- Di semua tempat (bubble, list, pop item, keranjang bila tampil): format `+Rp1.000 (+9,1%)` / `-Rp5.000 (-5,3%)` / stabil `Rp0 (0%)`.
- Hilangkan format k (1k/4k/-5k) di mana pun. Nominal = selisih harga satuan tampil (per ons/pcs/dst) diformat Rupiah penuh dengan titik ribuan.
- Di bubble kecil yang sempit: tetap tampilkan nominal Rp + persen; boleh dua baris kecil agar muat, jangan potong angka.

## 3. Ukuran font item penjelas seimbang
- Font penjelas di item (nama, harga, selisih/persen di bubble & list & pop) jangan terlalu kecil, jangan terlalu besar: skala mengikuti ukuran bubble (clamp wajar), terbaca di HP 412px, tidak meluber keluar lingkaran. Nama boleh 2 baris ellipsis bila perlu, harga + selisih tetap utuh.

## 4. Efek klik kartu/bubble terbaik sesuai tema
- Saat bubble/baris list diklik/diketuk: beri efek klik terasa — scale down halus + ring/glow lime + shine kaca menyapu (Liquid Glass Shine) lalu pop terbuka. Di list: baris menekan (scale/background lime) sesaat.
- Efek harus terlihat di HP (sentuh), bukan hover saja. Durasi singkat ±150-250ms, spring halus, hormati prefers-reduced-motion. Jangan bergetar, jangan mengganggu floating bubble.

## 5. Timbangan manual type
- Di pop item, jumlah bisa diketik manual (input angka) selain tombol -/+. Ketik jumlah ons/pcs/dst langsung, subtotal ikut berubah. Validasi: angka > 0, boleh desimal untuk ons (contoh 2,5), pcs/buah/pack/ikat/liter bilangan bulat (liter boleh desimal). Input kosong/invalid jangan merusak subtotal (kembali ke nilai valid terakhir saat blur).
- Input jumlah tidak autofocus; pop tetap tidak ketutup keyboard (isi scroll, tombol Tambah ke Keranjang sticky terjangkau) seperti v3.
- Pensil edit di keranjang juga sediakan ketik manual yang sama bila mudah.

## 6. Ikon edit di gambar item pop
- Tambahkan ikon pensil kecil di pojok kanan atas gambar item pada pop item (posisi seperti kotak oranye screenshot user: kanan gambar lingkaran besar). Ketuk pensil = edit manual item itu di tempat (jumlah + request fokus/scroll ke kolomnya, atau pop edit custom glass kecil) — pilih yang paling rapi, tanpa pop default browser.
- Pensil di keranjang v3 tetap ada.

## Lain
- Bahasa Indonesia, mobile-first 412px, tanpa overflow horizontal, bubble mengambang halus tanpa bergetar, motion hanya yang perlu (maksimal 7 daftar v3, bukan wajib semua; efek klik di atas boleh memakai Liquid Glass Shine + Spring).
- Data/kategori/satuan v3 dipertahankan (Sayuran|Lauk|Bumbu Dapur|Bahan Pokok, ons/pcs/buah/pack/ikat/liter, 29 item simulasi). Naikkan kunci localStorage ke v4 bila format keranjang berubah.
- README sesuaikan singkat.
- Selesai: laporkan file berubah, total baris, motion yang dipakai. Jangan build.
