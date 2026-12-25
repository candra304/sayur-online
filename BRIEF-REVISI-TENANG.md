# REVISI UI — bubble tenang + ikon login/keranjang hijau (preview v7, belum deploy)
Perintah user 2026-12-25 15.07 WIB: "Efek bubble nya kembali ke awal yg ngambang tenang, emoji 3d nya untuk login dan keranjang jelas warna hijau sesuai web".
Edit proyek yang ada. JANGAN npm install, JANGAN build, JANGAN deploy, JANGAN push — mandor build & verifikasi. Effort low, baca seperlunya: src/Bubble.tsx, src/index.css, src/App.tsx (header), src/ui.tsx, src/AuthPanels.tsx (judul login). Jangan baca gambar/node_modules/dist/worker.
Pertahankan SEMUA fitur v6 + backend Cloudflare. Dilarang menghidupkan Admin/Beli Sekarang/menu bawah.

## 1. Bubble kembali ngambang tenang seperti awal
- Gerak jauh lebih pelan dan lembut dari sekarang: amplitudo kecil (sekitar 1-2px, bukan 2,5-5px), durasi panjang (sekitar 16-24 detik per siklus, bervariasi halus per bubble), arah dominan naik-turun perlahan seperti mengambang di air, geser samping sangat sedikit. Hilangkan kesan zigzag/bergetar/ramai.
- Keyframes sederhana dan mulus (ease-in-out), tanpa lompatan posisi. Packing saat filter/resize tetap halus, tidak menyentak.
- prefers-reduced-motion tetap dihormati (gerak mati).

## 2. Emoji/ikon 3D login dan keranjang jelas hijau sesuai web
- Tombol Masuk di header: tambah ikon 3D hijau jelas di samping tulisan Masuk (pakai aset yang ada yang sudah hijau, contoh aman.png perisai hijau, atau olah warna aset yang ada; jangan ikon biru/pucat). Ukuran cukup besar terbaca di HP (sekitar 24-28px), area sentuh >=40px, header tidak tumpang tindih di 412px, search tidak tertutup.
- Ikon keranjang header: yang sekarang biru pucat, ubah jadi hijau jelas sesuai palet Lime Fresh (#84CC16/#4D7C0F) — boleh filter hue/saturasi CSS pada aset keranjang.png atau aset hijau yang ada, asal bentuk keranjang tetap terbaca jelas sebagai keranjang, ukuran diperbesar (sekitar 28-32px), badge jumlah tetap terbaca.
- Ikon keranjang di panel keranjang dan ikon login di pop Masuk WhatsApp samakan hijau jelasnya, konsisten.
- Kontras jelas di latar putih, tidak pucat/tersamar.

## Lain
- README sesuaikan singkat: bubble ngambang tenang, ikon login/keranjang hijau.
- Selesai: laporkan file berubah + total baris + parameter gerak akhir (amplitudo/durasi). Jangan build.
