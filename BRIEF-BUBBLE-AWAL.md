# REVISI — kembalikan efek bubble ke versi pertama kali (preview v8, belum deploy)
Perintah user 2026-12-25 15.16 WIB: "Kenapa efek bubble nya jadi jelek kembali kan ke awal pertama kali".
Penyebab terverifikasi mandor dari file preview pertama (indeks-flamboyan-preview.html, 12.19 WIB): efek awal BUKAN CSS float. Efek awal adalah simulasi fisika D3 HIDUP: bubble saling dorong, berkemas, lalu tenang; bisa digeser dan mendorong bubble lain. Revisi v7 keliru menafsirkan "tenang" sebagai melemahkan CSS float sampai hampir diam. Kembalikan efek awal persis, jangan tafsir ulang.

JANGAN npm install, JANGAN build, JANGAN deploy, JANGAN push — mandor build & verifikasi. Effort low, baca hanya src/Bubble.tsx + src/index.css. Pertahankan semua fitur lain: ikon login/keranjang hijau v7, 33 item, kategori, login WA, AI request, struk, backend Cloudflare. Ukuran/radius bubble per kategori yang sekarang dipertahankan, yang dikembalikan hanya EFEK GERAKNYA.

## Efek awal pertama kali yang wajib dipulihkan persis
- Hapus gerak CSS `bubble-float` dari bubble (kelas + floatStyle + keyframes bila tidak dipakai lagi) dan hapus transisi `bubble-pack` pada posisi bubble karena melawan tick simulasi.
- Simulasi D3 berjalan HIDUP (jangan `.stop()` + tick sinkron 90x): `forceSimulation(nodes)` dengan parameter persis versi pertama:
  - collide: radius + 6, iterations 3
  - center: strength 0.12
  - forceX ke tengah: strength 0.04
  - forceY ke tengah: strength 0.05
  - alphaDecay 0.02
  - tanpa velocityDecay khusus (bawaan D3 seperti versi pertama), tanpa wander/acak tambahan, tanpa alphaTarget menetap.
- `sim.on("tick", ...)`: jepit posisi node di dalam kanvas lalu render ulang (setTick), seperti versi pertama.
- Posisi awal node baru seperti versi pertama: sudut acak, jarak 0,2 x sisi terkecil dari tengah; node yang sudah ada mempertahankan posisinya saat filter/resize.
- Drag seperti versi pertama: pointer down menetapkan fx/fy dan `sim.alphaTarget(0.25).restart()`; pointer move menggeser fx/fy terjepit kanvas; lepas drag fx/fy null dan `sim.alphaTarget(0)`. Ketuk tanpa geser tetap membuka detail dengan efek klik yang ada.
- Cleanup: tick null + sim.stop() saat unmount/ganti item.
- prefers-reduced-motion: jalankan packing sampai tenang tanpa animasi terlihat (tick sinkron) dan tanpa gerak sesudahnya.

## Lain
- README sesuaikan: efek bubble simulasi fisika D3 hidup seperti versi pertama.
- Selesai: laporkan file berubah + parameter akhir. Jangan build.
