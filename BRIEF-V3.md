# REVISI V3 — Indeks Flamboyan (preview, belum deploy)
Edit proyek yang ada. JANGAN npm install, JANGAN build, JANGAN deploy — mandor build & verifikasi. Hemat kredit: baca seperlunya, jangan baca gambar/node_modules. Palet Lime Fresh Glass + latar putih v2 dipertahankan.

## Ikon UI aset 3D user (sudah dipotong mandor di public/icons/)
- Pakai ikon 3D ini untuk ICON UI saja, JANGAN untuk item barang (item tetap foto full lingkaran /images/*.jpg).
- Tersedia: logo-pasar.png, logo-keranjang-daun.png, kalender.png, cari.png, refresh.png, info.png, aman.png, pengaturan.png, naik.png, turun.png, stabil.png, tag-rp.png, keranjang.png, toko.png, daftar.png, grafik.png, lonceng.png, hati.png.
- Terapkan minimal: logo header = logo-pasar.png (atau logo-keranjang-daun), tombol cari = cari.png, keranjang nav/header = keranjang.png, filter/status naik/turun/stabil = naik/turun/stabil.png, nav bawah Home=toko.png Index=grafik.png Jastip=keranjang.png Daftar=daftar.png, tanggal=kalender.png, refresh=refresh.png bila ada tombolnya.
- Ikon tampil dalam wadah kaca putih/lime radius besar overflow-hidden agar latar potongannya menyatu; ukuran 24-40px, tidak gepeng (object-cover/object-contain konsisten).
- Ganti ikon SVG/emoji UI lama dengan ikon 3D ini di tempat yang setara. Ikon pensil edit boleh SVG kecil (tidak ada di aset).

## Hapus
- Admin dihapus total: tombol/menu/panel Admin hilang, file src/Admin.tsx boleh dihapus, tidak ada sisa import/state admin. User setting nanti lewat API Desk.
- Tombol "Beli Sekarang" dihapus (cukup Tambah ke Keranjang).
- "Harga kemarin" di pop item dihapus. Kalimat/label kategori pada item terpilih (pop) dihapus. "Sumber data" dihapus.
- Semua pop/dialog custom menyesuaikan web (glass lime, radius, blur), JANGAN pop/alert/confirm default browser di mana pun.

## Pop item (klik bubble/baris)
- Semua layout pop tampil penuh di HP 412px dan TIDAK ketutup keyboard: pop full-screen/sheet dengan area isi bisa scroll (overflow-y auto, max-height 100dvh), kolom Request tidak autofocus, saat keyboard muncul isi tetap bisa digulir dan tombol Tambah ke Keranjang tetap terjangkau (sticky di bawah pop / visualViewport-safe, padding-bottom cukup). Belakang blur tetap.
- Isi pop: gambar besar, nama, harga + satuan, perubahan persen + nominal k, jumlah stepper sesuai satuan, Request, Tambah ke Keranjang. Tanpa harga kemarin/kategori/sumber/Beli Sekarang.

## Satuan & data
- Tambah field `unit` di types+data+keranjang: "ons" | "pcs" | "buah" | "pack" | "ikat" | "liter" seperlunya.
- Timbangan = ons: lauk (ayam fillet, ikan, daging, udang), bumbu dapur, bawang merah/putih, cabai, beras/gula/tepung/garam. Harga seed dibagi 10 dari harga per kg lama (contoh Ayam Fillet Rp5.500/ons), prevPrice ikut dibagi 10.
- Sayur/buah menyesuaikan pcs/buah/pack/ikat: brokoli pcs, labu siam buah, terong buah, timun buah, sawi putih pcs, kangkung ikat, bayam ikat, tomat pack, kentang pack, wortel pack, telur ayam pcs (harga per pcs masuk akal, contoh Rp2.800/pcs). Harga seed sesuaikan per satuan itu (simulasi).
- Tampilan harga di bubble/list/pop/keranjang selalu "RpX.XXX/ons" dst sesuai unit. Stepper jumlah dalam unit itu (ons boleh kelipatan 1, mulai 1; pcs/buah/pack/ikat mulai 1). Subtotal = harga satuan x jumlah.
- Kategori jadi: Semua | Sayuran | Lauk | Bumbu Dapur | Bahan Pokok. Tambah bahan pokok simulasi: Beras 1500/1400 ons /images/beras.jpg, Gula Pasir 2100/1900 ons /images/gula-pasir.jpg, Minyak Goreng 18000/17500 liter /images/minyak-goreng.jpg, Tepung Terigu 1200/1200 ons /images/tepung-terigu.jpg, Garam 800/900 ons /images/garam.jpg.
- Naikkan kunci localStorage data ke flamboyan-index-v3 dan keranjang ke kunci v3 agar satuan/kategori baru tampil dan keranjang lama tidak bentrok.
- Ingat posisi produk: lauk pauk margin terbesar, sayur/cabai pintu traffic, lauk + paket masak mesin margin. Jangan fokus sayur saja di urutan/tampilan awal: bubble awal campur semua kategori, lauk tampil menonjol (ukuran bubble tetap dari harga ternormalisasi per satuan tampil; pastikan lauk tidak tenggelam kecil — normalisasi boleh per kategori agar bubble lauk/pokok tetap terbaca).

## Checkout + pensil edit
- Di keranjang/checkout, tiap item ada ikon pensil kecil di pojok gambar item; ketuk = edit manual baris itu (jumlah + request) lewat pop custom glass (bukan default), simpan/batal, total ikut berubah.
- Checkout QRIS/E-Wallet/Transfer + layar sukses preview tetap seperti v2.

## Motion (maksimal 7, BUKAN wajib semua)
- User: jangan pakai motion jika tidak dibutuhkan. Pakai hanya yang benar-benar perlu dan halus, dari daftar: Floating Bubble, Aurora Flow, Liquid Glass Shine, Spring Animation, Smooth Bubble Packing, Animated Price Counter, Morphing Navigation Pill.
- Wajib halus: Floating Bubble mengambang pelan TANPA bergetar (hilangkan gaya acak/jitter; gerak sinusoidal lambat amplitudo kecil atau force alpha sangat kecil + collide), Smooth Bubble Packing saat filter/resize.
- Spring hanya untuk pop/sheet masuk bila sudah ada; Morphing Navigation Pill untuk nav bawah bila mudah. Aurora Flow/Liquid Glass Shine/Animated Price Counter hanya bila ringan dan tidak mengganggu baca — boleh dilewati. Sebutkan di laporan motion apa saja yang dipakai.
- Hormati prefers-reduced-motion. 60fps, tanpa re-render per frame berlebihan.

## Lain
- Bahasa Indonesia, mobile-first 412px, tanpa overflow horizontal, font jenuh jelas seperti v2, nominal perubahan k tetap.
- README sesuaikan singkat (tanpa Admin, satuan, kategori, ikon 3D).
- Selesai: laporkan file berubah, total baris, motion yang dipakai. Jangan build.
