# REVISI — bubble fisika awal + mengambang tanpa henti (preview v9, belum deploy)
Perintah user 2026-12-25 15.26 WIB sesudah cek v8 di HP: "Udah betul tapi ngambang nya tampa henti".
Artinya: efek fisika D3 versi pertama di v8 SUDAH BETUL, jangan diubah karakternya. Tambahkan saja gerak mengambang yang tidak pernah berhenti total sesudah packing tenang. Bukan CSS float, bukan gerak baru.

JANGAN npm install, JANGAN build, JANGAN deploy, JANGAN push — mandor build & verifikasi gerak. Effort low, baca hanya src/Bubble.tsx + src/index.css seperlunya. Pertahankan semua fitur/ikon hijau/ukuran bubble.

## Yang dipertahankan persis dari v8
- Simulasi D3 hidup: collide radius+6 iterations 3, center 0.12, forceX 0.04, forceY 0.05, posisi awal acak 0,2 sisi terkecil, drag fx/fy + alphaTarget 0.25 lalu kembali, ketuk buka detail, jepit kanvas, cleanup, reduced-motion diam.

## Tambahan mengambang tanpa henti
- Sesudah packing awal, simulasi tidak boleh mati total: pakai alphaTarget rendah menetap (acuan terbukti v2: 0.03) dan gaya wander lembut per node, disetel supaya hasilnya TENANG: bubble terus bergeser pelan seperti mengambang, saling dorong halus, tidak bergetar, tidak loncat, tidak ramai, tidak tumpang tindih, tidak kepotong tepi.
- Acuan v2 yang pernah dipakai untuk "tanpa henti": wander menambah kecepatan acak (Math.random()-0.5)*0.35 per tick, velocityDecay 0.32, alphaDecay 0.002, alpha awal 0.05. Karena gaya center v8 lebih kuat dari v2, setel wander/velocityDecay seperlunya di sekitar acuan itu sampai target rasa di bawah tercapai; laporkan parameter akhir persisnya.
- Target rasa terukur: sesudah 10 detik, bubble masih bergerak terus dengan perpindahan rata-rata sekitar 1-4 px per detik, halus, arah berubah perlahan. Bukan diam, bukan bergetar cepat.
- Saat drag: alphaTarget naik 0.25 seperti sekarang; sesudah lepas kembali ke alphaTarget rendah menetap (bukan 0), supaya mengambang lanjut.
- Tab tersembunyi: boleh jeda simulasi demi baterai, lanjut lagi saat terlihat. Reduced-motion: tetap diam total sesudah packing sinkron.
- README sesuaikan satu baris: bubble fisika awal mengambang tanpa henti.
- Selesai: laporkan file berubah + parameter akhir. Jangan build.
