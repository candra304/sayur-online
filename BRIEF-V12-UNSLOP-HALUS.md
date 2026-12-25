# BRIEF V12 — Unslop UI + kehalusan gerak (Antigravity produksi, Muse mandor)

Keluhan user: respon tidak halus, kejut efek pindah dan klik. User: "Pake anti graviti, dan perbaikan ui yg slop pake anti gravity".

## Audit slop (unslop redline, Muse)
- Glow/drop-shadow berwarna di mana-mana: `drop-shadow-[0_6px_12px_rgba(77,124,15,0.22)]` tiap bubble, `.tap-bubble.is-tapped` filter drop-shadow lime 0.85 + transition filter.
- Backdrop-blur bertumpuk: header, chip, dropdown, list, semua pop/sheet (blur-xl/2xl/md) di atas kanvas yang bergerak = repaint mahal di HP.
- Gradasi lime di chrome: toggle pill, tombol, background; glass di semua permukaan.
- Font weight 800/900 di mana-mana, teks kecil tracking rapat.
- Radius pill untuk hampir semua kontrol.
- Shine sweep + spring + glow sekaligus saat klik = efek bertumpuk, terasa kejut.

## Penyebab kejut (terbukti di kode)
1. `src/Bubble.tsx`: sim D3 `on("tick")` memanggil `setTick` → React re-render SEMUA bubble (SVG + image + teks) tiap frame ±60fps. Ini penyebab utama.
2. Transition `filter` + drop-shadow besar tiap bubble saat tap.
3. Backdrop-blur di atas kanvas bergerak.
4. Pop masuk scale 0.96 + overshoot, dropdown scale, toggle pill spring bouncy (cubic-bezier 1.35).

## Tugas Antigravity (file boleh diubah: src/Bubble.tsx, src/index.css, src/App.tsx, src/Panels.tsx, src/AuthPanels.tsx, src/ui.tsx)
Jangan ubah fungsi/data: kategori termasuk Seafood, toggle Bubble/List, login WA, keranjang, checkout, pensil edit, satuan ons/pcs, bubble foto full lingkaran cerah, background sage terang, bubble mengambang halus random tanpa henti tidak bergetar.

1. KEHALUSAN (prioritas):
   - Tick simulasi TIDAK boleh re-render React. Simpan ref elemen tiap bubble, update `style.transform = translate3d(...)` langsung di tick. React render hanya saat items/size/state berubah.
   - Drag juga update transform langsung, tanpa setTick per pointermove.
   - Gerak hanya transform + opacity. Hapus transition filter, drop-shadow animasi, shine sweep bila memberatkan; efek klik = scale down kecil (0.96) spring lembut 180-220ms satu easing konsisten, tanpa glow.
   - Kurangi backdrop-blur: pop/sheet pakai permukaan putih solid/nyaris solid, blur hanya overlay tipis bila perlu dan tidak di atas kanvas bergerak penuh. Header solid sage/putih.
   - Transisi pindah Bubble/List, kategori, pop: fade+geser kecil transform/opacity, tanpa lompat layout, tanpa overshoot besar.
   - `contain: layout paint` / `will-change: transform` seperlunya hanya elemen bergerak; gambar bubble decoding async.
2. UNSLOP (polish, bukan rombak identitas Lime Fresh user):
   - Chrome tenang: satu aksen lime #84CC16 untuk aksi utama/terpilih, permukaan putih/sage datar, border hairline, shadow netral kecil, tanpa glow berwarna, tanpa gradasi hue di chrome.
   - Spacing kelipatan 4, radius konsisten (kontrol 10-12, panel 16, pill hanya toggle/chip), font weight turunkan: judul 600-700, isi 400-500, angka tabular.
   - Warna status naik/turun/stabil tetap jelas; foto item tetap momen warna utama.
3. Catat di README.md keputusan sumber harga user: fluktuatif sayur/lauk/seafood lewat WA penjual, stabil non-lauk/sayur pakai endpoint, satu input Desk, pembayaran terintegrasi Desk. Belum sambung asli.

Selesai: laporkan file diubah + ringkasan, singkat. Jangan deploy, jangan push, jangan ubah data.ts/types.ts kecuali perlu tipe ref.
