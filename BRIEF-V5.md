# REVISI V5 — Indeks Flamboyan (preview, belum deploy)
Edit proyek yang ada. JANGAN npm install, JANGAN build, JANGAN deploy — mandor build & verifikasi. Effort low, hemat kuota: baca seperlunya (src/App.tsx, src/data.ts, src/types.ts, src/Bubble.tsx, src/index.css), jangan baca gambar/node_modules/dist. Palet Lime Fresh Glass + latar putih + ikon UI 3D v4 dipertahankan. Gambar seafood baru sudah disiapkan mandor di public/images/: cumi.jpg, kepiting.jpg, kerang.jpg, ikan-kakap.jpg.

## 1. Kategori Seafood baru
- Tambah kategori "seafood" label "Seafood" di types/data (Category, CATEGORY_LABELS, VALID_CATEGORIES, dsb).
- Pindahkan Ikan Tongkol dan Udang dari lauk ke seafood (jangan dobel). Lauk tersisa Ayam Fillet, Telur Ayam, Daging Sapi.
- Tambah item simulasi seafood satuan ons bergambar full lingkaran: Cumi (/images/cumi.jpg), Kepiting (/images/kepiting.jpg), Kerang (/images/kerang.jpg), Ikan Kakap (/images/ikan-kakap.jpg). Harga simulasi per ons wajar: Cumi 8000/8500, Kepiting 15000/14000, Kerang 3500/3500, Ikan Kakap 9000/8200 (hari ini/kemarin).
- Total item jadi 33. Boost ukuran bubble seafood setara lauk (menonjol) di Bubble.tsx.
- Naikkan kunci localStorage ke v5 agar data kategori baru termuat.

## 2. Menu kategori satu tombol dropdown
- Hilangkan deretan chip kategori. Ganti SATU tombol/tulisan "Kategori" (tampilkan kategori aktif, contoh "Kategori: Seafood" atau label aktif + chevron).
- Diklik: dropdown turun dengan efek halus (slide/fade spring ringan, glass lime, shadow) berisi pilihan: Semua, Sayuran, Lauk, Seafood, Bumbu Dapur, Bahan Pokok. Pilihan aktif ditandai jelas.
- Klik pilihan: filter berubah, dropdown menutup halus. Klik di luar / Escape menutup. Dropdown tidak menutupi search secara permanen, z-index di atas bubble, tidak overflow horizontal di 412px.
- Filter status Naik/Turun/Stabil dan search tetap berfungsi seperti v4.

## 3. Tombol search jangan menutup icon sebelahnya
- Kecilkan/geser search bar agar icon di sebelahnya (keranjang/dll) tetap terlihat penuh dan bisa diklik. Di 412px tidak ada tumpang tindih: search flex-1 min-w-0, icon shrink-0 dengan area sentuh >=40px.

## Lain
- Bahasa Indonesia, mobile-first 412px, bubble mengambang halus tanpa bergetar, motion hanya yang perlu.
- README sesuaikan singkat (33 item, kategori Seafood, dropdown kategori).
- Selesai: laporkan file berubah + total baris. Jangan build.
