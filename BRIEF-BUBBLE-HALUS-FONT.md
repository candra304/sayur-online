# REVISI — gerak halus random tanpa getar + font bubble jelas ala Crypto Bubbles (preview v10, belum deploy)
Perintah user 2026-12-25 15.33 WIB + screenshot cryptobubbles.net (referensi: ~/workspace/user/files/1000642657_4_ogpu.jpg): "Jgn getar tapi bergerak halus random, dan ini ada contoh tampilan font warna nya di item, jadi keliatan jelas walaupun buuble nya kecil".

JANGAN npm install, JANGAN build, JANGAN deploy, JANGAN push — mandor build & ukur. Effort low, baca src/Bubble.tsx + src/ui.tsx (STATUS) seperlunya. Pertahankan semua fitur, ikon hijau, ukuran bubble, foto item full lingkaran, latar putih web (JANGAN ubah web jadi gelap seperti screenshot; yang ditiru hanya font/warna teks di dalam bubble dan rasa geraknya).

## 1. Gerak halus random, jangan getar, tanpa henti
- Masalah v9: wander menambah kecepatan acak tiap tick, arah berubah kasar sehingga terasa getar.
- Ganti dengan kemudi halus: tiap node punya sudut arah sendiri yang berputar PERLAHAN (fase sinusoidal per node + perubahan sudut acak sangat kecil yang dihaluskan), gaya dorong kecil konstan searah sudut itu. Arah berubah mulus seperti melayang, bukan sentakan acak per frame.
- Fisika awal dipertahankan: collide radius+6 iterations 3, center 0.12, forceX 0.04, forceY 0.05, drag alphaTarget 0.25 lalu kembali rendah, jepit kanvas, tab tersembunyi jeda, reduced-motion diam.
- Target rasa: terus bergerak tanpa henti sekitar 1-4 px/detik, jalur melengkung halus, tidak bergetar, tidak loncat, tidak tumpang tindih, tidak kepotong tepi.

## 2. Font di item jelas seperti contoh, walau bubble kecil
Contoh cryptobubbles: nama PUTIH tebal BESAR di tengah, persen putih di bawahnya, latar bubble berwarna status gelap berpendar (hijau naik, merah turun) sehingga teks kontras tinggi dan terbaca walau bubble kecil.
- Kurangi baris teks di bubble. Bubble kecil: HANYA nama + persen, dua-duanya besar. Bubble sedang/besar: nama + harga + selisih/persen (format nominal Rp dulu, persen terakhir tetap).
- Nama: putih, sangat tebal, jauh lebih besar dari sekarang (skala mengikuti radius dan panjang nama; nama panjang boleh 2 baris), huruf jelas, stroke/bayangan gelap kuat di belakang teks.
- Persen: putih tebal besar di bawah nama seperti contoh, bukan kecil berwarna pucat. Warna status ditunjukkan oleh tint/pendar bubble + ring: naik hijau, turun merah, stabil abu.
- Tambahkan tint radial status gelap di atas foto (tengah/bawah lebih gelap berwarna status, tepi/atas foto tetap terlihat) supaya teks putih selalu kontras di foto apa pun. Foto item tetap full lingkaran dan tetap dikenali.
- Harga pada bubble sedang/besar tetap terbaca; jangan sampai teks keluar lingkaran atau menabrak ring.
- List view dan pop detail tidak diubah tampilannya.

## Lain
- README sesuaikan singkat.
- Selesai: laporkan file berubah + parameter gerak + ukuran font akhir. Jangan build.
