# Brief rombak app web Sayur Online — fokus penjualan + pembayaran

Perintah user 2026-12-26 malam: edit app web biar fokus penjualan dan
pembayaran, rombak UI pakai Astra (otak) + Hermes (tangan) biar lebih
hidup dan interaktif. Muse mandor saja, tidak desain sendiri.

## Basis
- Repo ini, branch `preview/ui-astra` (UI Astra sebelumnya). Hasil akhir
  nanti di-merge mandor ke `main` untuk deploy live
  https://sayur-online.pages.dev
- Fungsi wajib dipertahankan: katalog, bubble, mode daftar, pencarian,
  filter kategori/status, detail item, keranjang (tambah/edit/hapus,
  localStorage), login/akun, struk, kirim pesanan ke Desk (v6.ts).
- Jangan sentuh folder `apk-notif-gopay/` dan `.github/`.
- Bahasa tampilan Bahasa Indonesia. Tanpa emoji sebagai ikon. Tanpa
  mengarang harga, stok, promo, ongkir, jam operasional, testimoni.
- Mobile-first 390px, tidak overflow horizontal, hormati
  prefers-reduced-motion, ringan (jangan tambah aset berat).

## Rombak UI (keputusan desain: Astra)
- Fokus penjualan: pembeli cepat menemukan barang, cepat masuk
  keranjang, cepat bayar. Hierarki jelas: cari -> kategori -> barang ->
  keranjang -> bayar.
- Lebih hidup dan interaktif: micro-interaction tambah keranjang,
  badge keranjang berdenyut saat berubah, transisi panel halus,
  kartu/baris responsif sentuhan, status harga naik/turun/stabil jelas,
  bar keranjang bawah selalu terlihat saat ada isi dengan total +
  tombol Bayar.
- Identitas visual tetap Sayur Online (hijau daun, lime, krem), logo
  yang ada dipakai, jangan buat logo baru.

## Pembayaran QRIS nominal unik (endpoint SUDAH live, jangan karang)
Endpoint live di landing: `https://sayur-online-flamboyan.pages.dev/api/pesanan-qris`
- `POST {total}` -> `{ok, kode, total, nominal_unik, payload_qris, ...}`
  total bilangan bulat Rp1.000-Rp10.000.000. nominal_unik = total + 1..999.
- `GET ?kode=SO-...` -> `{ok, kode, total, nominal_unik, status, struk}`
  status berubah jadi lunas saat notifikasi GoPay Merchant cocok.
- Endpoint itu TIDAK mengirim header CORS, jadi dari origin app web
  fetch langsung akan gagal. Solusi: tambah Pages Function proxy
  same-origin di repo ini `functions/api/pesanan-qris.js` yang
  meneruskan POST dan GET ke endpoint landing di atas, lalu frontend
  fetch `/api/pesanan-qris` saja.
- Checkout: QRIS metode utama/aktif. E-wallet dan transfer bank lama
  yang cuma simulasi: nonaktifkan dengan label jujur "belum tersedia"
  atau hilangkan; jangan ada lagi label "simulasi preview" untuk QRIS.
- Alur bayar: tekan Bayar -> POST total keranjang -> tampilkan QR
  (gambar dari `payload_qris`, digambar lokal di browser; vendor
  encoder QR kecil atau dependency ringan, JANGAN pakai layanan QR
  eksternal) + nominal_unik besar + instruksi "Bayar persis nominal
  ini" + kode pesanan + status menunggu.
- Polling `GET ?kode=` tiap ±3 detik sampai status lunas, lalu layar
  sukses + struk (pakai ReceiptScreen yang ada), keranjang dikosongkan,
  pesanan dikirim ke Desk seperti alur lama. Ada tombol cek status
  manual dan tombol batal/tutup. Timeout polling wajar (mis. 15 menit)
  dengan pesan jujur.
- Total di bawah Rp1.000: pesan jujur minimum pembayaran QRIS Rp1.000.
- Gagal jaringan/endpoint: pesan error jujur + tombol coba lagi,
  keranjang tidak dikosongkan.
- Jangan klaim "otomatis penuh" di teks UI; status lunas terdeteksi
  dari notifikasi pembayaran masuk.

## Troli dari landing (pending lama, sekalian)
Landing mengirim pesanan lewat query `?troli=<base64url JSON
[{id,nama,jumlah,satuan}]>&sumber=landing` dan postMessage
`{type:"sayur-online:troli", items:[...]}`. Tambah pembaca di app:
item yang id-nya cocok katalog masuk keranjang (harga dari katalog
app, bukan dari landing), badge/total sinkron. Item tak dikenal
diabaikan diam-diam. Bersihkan query sesudah dibaca agar refresh
tidak dobel.

## Verifikasi sebelum selesai
- `npm run build` lulus.
- Laporkan file yang diubah, ukuran dist sebelum/sesudah bila bisa,
  dan cara alur bayar bekerja. Jangan push/deploy; itu tugas mandor.

## Koreksi user 2026-12-26 20.47 WIB — skill Ponytail wajib
Skill Ponytail (~/workspace/custom-skills/ponytail/SKILL.md) tetap dipakai
untuk pengerjaan Sayur Online, hemat token. Brief awal lupa menyebutnya.
Hermes yang sudah jalan tidak di-restart. Sesudah Hermes selesai, sebelum
lapor/push/deploy, mandor menerapkan review Ponytail full atas diff:
perubahan terkecil yang lengkap, pakai yang sudah ada dulu, jangan tambah
dependency untuk beberapa baris, hapus yang tak perlu, tanpa abstraksi
untuk nanti. Laporkan apa yang dipangkas/dilewati dan risiko tersisa.
