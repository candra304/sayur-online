# BRIEF V15 — Background tidak pudar + tombol Masuk/keranjang lebih jelas (Antigravity produksi, Muse mandor)

User 16:39 WIB: v14 sudah bagus, JANGAN PERNAH diubah-ubah lagi. Tampilan v14 TERKUNCI.
Hanya DUA hal yang boleh disentuh:

1. Background dikasih agar tidak terlihat pudar.
   - Background sekarang sage sangat pucat (#EBF3DD di body/App/header) terlihat pudar di HP.
   - Buat background terasa hadir: sage sedikit lebih pekat/jenuh (mis. kisaran #D9EBC0–#E2F0CB) atau gradasi sage halus yang sama keluarganya. Tetap cerah, tetap keluarga warna yang sama, foto item tetap menonjol.
   - Terapkan konsisten di body (src/index.css) dan root/header (src/App.tsx) agar tidak belang.
   - JANGAN ubah warna bubble, chip, tombol lain, panel, teks.

2. Pojok kanan atas: tombol akun "Masuk" dan keranjang digedekkan dikit biar jelas.
   - Sedikit lebih besar saja: tinggi tombol ±40px -> ±46px, ikon Masuk 24 -> 28, ikon keranjang 28 -> 32, teks 11px -> 12px, padding menyesuaikan.
   - Header harus tetap muat di 412px tanpa overflow; judul boleh truncate seperti sekarang.
   - Fungsi klik, badge jumlah keranjang, label tetap persis.

DILARANG mengubah apa pun lain: gerak bubble (src/Bubble.tsx jangan disentuh sama sekali), UI lain, font, layout, data, keranjang dempet, ikon lain, fungsi. Jangan deploy/push.
Selesai: laporkan baris yang diubah, singkat.
