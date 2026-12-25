# REVISI — foto item cerah, font tetap jelas (preview v11, belum deploy)
Perintah user 2026-12-25 15.42 WIB sesudah cek v10 di HP: "Malah pudar gambar item nya cerah lu".
Masalah v10: tint radial status gelap opacity 0,8→0,48→0,18 menutup seluruh foto, gambar item jadi pudar/gelap. Perbaiki: foto item CERAH dan berwarna segar seperti sebelum v10, font tetap jelas seperti v10.

JANGAN npm install, JANGAN build, JANGAN deploy, JANGAN push — mandor build & verifikasi. Effort low, baca src/Bubble.tsx seperlunya. Gerak halus random v10 JANGAN diubah sama sekali. Semua fitur/ikon/ukuran bubble tetap.

## Perbaikan
- Foto item dibuat cerah: filter pada gambar, acuan brightness sekitar 1,08, saturate sekitar 1,25, contrast sekitar 1,05, setel seperlunya supaya warna segar tidak pudar dan tidak terbakar.
- Tint status seluruh bubble diturunkan drastis atau dihilangkan. Kontras teks dijaga LOKAL saja: scrim gelap lembut hanya di area belakang teks (tengah-bawah bubble, memudar ke tepi), bukan menutup foto. Warna status tetap jelas dari ring + persen/nama, tint status tipis boleh di tepi ring saja.
- Font dipertahankan persis v10: nama putih tebal besar, persen putih besar, bubble kecil hanya nama+persen, stroke gelap kuat. Teks harus tetap terbaca jelas di foto cerah, termasuk foto terang (bawang putih, garam, tepung).
- Target rasa: sekilas foto item segar cerah seperti v9, teks sejelas v10.
- README sesuaikan singkat. Selesai laporkan file berubah + nilai filter/opacity akhir. Jangan build.

## Tambahan user 15.42 WIB — background layar diredupkan sedikit, tetap cerah
"Harus cerah bila perlu background layar di redupkan tapi tetap cerah".
- Background layar yang sekarang putih (#ffffff, root bg-white) diredupkan SEDIKIT menjadi gradasi sage/lime lembut yang TETAP terang/cerah, contoh arah: atas #F2F8E4 / #ECFCCB ke bawah #DCECC2 / #D9EBC0. Bukan gelap, bukan abu kusam, bukan hijau pekat.
- Tujuan: bubble dan foto item yang cerah makin menonjol/kontras di atas background.
- Header, kartu kontrol, chip, search, toggle tetap terbaca jelas (boleh tetap kaca putih transparan di atas gradasi).
- List view tetap terbaca. Gerak dan font tidak diubah. README sesuaikan singkat, laporkan nilai background akhir. Jangan build.
