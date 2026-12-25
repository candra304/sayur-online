# BRIEF V13 — Keranjang dempet (Antigravity produksi, Muse mandor)

User 16:27 WIB, screenshot keranjang: "Untuk bagian liat cek out ini baris list nya dempet aja agar terlihat banyak".

Tugas: rapatkan baris list keranjang di `src/Panels.tsx` (komponen `CartPanel`) saja.
- Padding/margin/tinggi baris lebih rapat: `space-y-3` -> rapat, padding kartu `p-3` -> lebih kecil, radius lebih kecil.
- Gambar item lebih kecil: thumb `h-12 w-12` -> sekitar `h-9 w-9`/`h-10 w-10`.
- Tombol -/+ (QtyStepper compact) dan Hapus tetap mudah diklik (target sentuh cukup, jangan kekecilan).
- Total + Checkout tetap sticky di bawah panel, header keranjang rapat.
- Target: di HP 412px terlihat jauh lebih banyak item sekaligus tanpa scroll (sekarang 4 item memenuhi layar).
- Jangan ubah fungsi lain: qty, edit pensil admin, request, hapus, checkout, data, file lain. Jangan deploy/push.

Selesai: laporkan file diubah + ringkasan singkat.
