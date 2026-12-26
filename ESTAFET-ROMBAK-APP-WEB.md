# Estafet rombak app web Sayur Online

Tujuan: kerja yang sudah jalan tidak sia-sia. Siapa pun yang melanjutkan
(Hermes+Astra, agent lain, atau Muse mandor) mulai dari file ini, bukan
dari nol, dan tidak membaca ulang seluruh repo.

## Keadaan terakhir — 2026-12-26 21.05 WIB, user bilang Gas, lanjut estafet
- User menghentikan Hermes 20.49 WIB karena boros token, lalu memerintahkan
  lanjut 21.05 WIB dari checkpoint ini. Lanjutan dikerjakan mandor tanpa
  panggilan Sol/Astra baru (nol token ModelUXAI untuk putaran ini).
- Build bukti mandor 21.05 WIB: `npm run build` lulus sekali jalan,
  dist 3.960.741 byte, JS utama gzip 72,18 KB, chunk QR lazy gzip
  7,69 KB. Tes pembaca troli node 3/3 lulus.
- Review Ponytail selesai: diff +136/-349 baris (checkout simulasi lama
  dihapus), `qrcode-generator` dipertahankan karena encoder QR bukan
  beberapa baris dan dimuat lazy; tidak ada yang dipangkas lagi tanpa
  mengubah keputusan desain Astra. Risiko sisa: alur bayar QRIS ujung ke
  ujung dan tampilan di HP user belum terverifikasi, mode default katalog
  sekarang list (bubble tetap ada).
- Kemajuan ±85% menuju link live, basis bobot tahap: brief+edit UI 30,
  QRIS+troli 30, build lulus 15, review Ponytail 10,
  push/deploy+dokumentasi 10, verifikasi live 5. Berikutnya push main +
  dokumentasi audit-agent satu perintah, lalu verifikasi live.

## Sudah dikerjakan Hermes+Astra (belum terverifikasi build)
- Edit: `src/App.tsx`, `src/Panels.tsx`, `src/AuthPanels.tsx`,
  `src/index.css`, `src/types.ts`, `src/v6.ts`
  (diff 8 file, +136/-349 baris termasuk package).
- Baru: `src/QrisCheckout.tsx` (99 baris, layar checkout QRIS),
  `src/qris.ts` (50 baris), `src/landingTrolley.ts` (73 baris, pembaca
  troli dari landing), `functions/api/pesanan-qris.js` (26 baris, proxy
  same-origin ke endpoint live
  https://sayur-online-flamboyan.pages.dev/api/pesanan-qris).
- Dependency baru: `qrcode-generator` di package.json. Review Ponytail
  wajib menilai: pertahankan hanya bila benar perlu dan ringan.
- Brief lengkap: `BRIEF-ROMBAK-JUAL-BAYAR.md` di repo ini, termasuk
  koreksi Ponytail di bagian akhir.

## Belum dikerjakan / belum terbukti
1. `npm run build` belum lulus (belum dijalankan sesudah edit terakhir).
2. Review Ponytail atas diff belum dilakukan. Brief awal lupa menyebut
   Ponytail; itu penyebab boros menurut user.
3. Alur bayar QRIS dari app web belum teruji ujung ke ujung. Endpoint
   pembayaran di landing sudah live dan pernah simulasi lunas, tetapi
   proxy dan layar checkout baru ini belum terbukti. Jangan bayar asli
   tanpa perintah user.
4. Push/deploy dan dokumentasi deploy belum. Verifikasi HP user belum.

## Aturan estafet (wajib untuk pelanjut)
- Hanya jalan lagi atas perintah user. Perintah user 2026-12-26 20.50 WIB:
  nanti pakai Astra yang lain, Muse tinggal melanjutkan dari checkpoint
  ini. API key Astra baru sudah disimpan user lewat halaman aman pukul
  20.57 WIB menggantikan key lama di konektor ModelUXAI; tes kecil atas
  perintah user pukul 20.58 WIB gagal 401 "kunci API tidak valid atau
  tidak aktif". Key dimasukkan ulang user pukul 21.01 WIB; tes kecil
  berikutnya lolos autentikasi tetapi gagal 404 "model gpt-6.2-astra
  tidak tersedia". Daftar model key ini dicek lewat API pukul 21.05 WIB:
  hanya `gpt-6.2-sol`. Tes kecil gpt-6.2-sol berhasil balas SIAP
  (15 token input + 6 output), dan default helper ModelUXAI diganti ke
  gpt-6.2-sol. Jadi Astra lain yang dipakai melanjutkan adalah
  gpt-6.2-sol. Sebelum mulai, tanya batas tokennya
  untuk putaran itu; berhenti di batasnya dan update file ini. Sesi
  Hermes+Astra yang dihentikan 20.49 WIB tidak dihidupkan lagi.
- Skill Ponytail full wajib disebut di prompt Hermes/agent berikutnya,
  bukan hanya di brief: perubahan terkecil yang lengkap, pakai yang
  sudah ada dulu, jangan tambah dependency untuk beberapa baris, hapus
  yang tak perlu, tanpa abstraksi untuk nanti.
- Baca file ini + brief saja dulu. Jangan scan repo penuh, jangan rombak
  ulang, jangan sentuh `apk-notif-gopay/` dan `.github/` (tugas APK
  terpisah di GitHub), jangan sentuh aset untracked lama di `public/`.
- Satu pemilik tugas, satu Hermes. Desain keputusan Astra/Hermes,
  Muse mandor saja, tidak desain sendiri.
- Urutan lanjut paling kecil: (1) cek `git status` cocok daftar di atas,
  (2) `npm run build`, (3) perbaiki error build saja, (4) review
  Ponytail diff, (5) merge ke main + push satu perintah satu kartu izin
  sekalian dokumentasi deploy audit-agent, (6) verifikasi URL live,
  (7) kirim link live buat cek HP user.
- Tiap tahap selesai atau user bilang stop: update bagian Keadaan
  terakhir file ini (waktu, persen basis bobot di atas, file berubah,
  bukti build/deploy) sebelum lapor. Checkpoint ini yang diteruskan ke
  pelanjut berikutnya, bukan ingatan chat.
