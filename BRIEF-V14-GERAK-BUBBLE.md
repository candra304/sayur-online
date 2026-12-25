# BRIEF V14 — Kembalikan gerak bubble saja (Antigravity produksi, Muse mandor)

User 16:34 WIB marah: bubble tidak gerak lagi di v13. "Jangan ubah apa yang ga diperintahkan."

Tugas SEMPIT: hanya `src/Bubble.tsx`, hanya gerak bubble.
- Bubble harus mengambang halus, arah random, TANPA HENTI, terlihat jelas bergerak pelan di HP, tidak bergetar/jitter, tidak kejut.
- Penyebab dugaan: gaya wander diskalakan alpha simulasi D3 (alphaTarget 0.03) sehingga dorongan efektif nyaris nol dan bubble terlihat diam. Perbaiki agar gerak nyata terus-menerus (mis. dorongan tidak ikut mengecil oleh alpha, atau alphaTarget cukup), tetap transform-only, tanpa re-render React per frame.
- Pertahankan: packing tidak tumpang tindih, clamp dalam area, drag + klik buka detail, efek klik lembut.
- JANGAN ubah file lain, UI, warna, font, data, keranjang dempet v13, ikon. Jangan deploy/push.
- Selesai: laporkan baris yang diubah, singkat.
