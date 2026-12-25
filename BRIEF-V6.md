# REVISI V6 — Indeks Flamboyan (preview, belum deploy)
Edit proyek yang ada. JANGAN npm install, JANGAN build, JANGAN deploy — mandor build & verifikasi. Effort low, hemat kuota: baca seperlunya (src/App.tsx, src/Panels.tsx, src/data.ts, src/types.ts, src/ui.tsx, src/index.css, supabase/schema.sql), jangan baca gambar/node_modules/dist. Pertahankan SEMUA v5: Lime Fresh Glass latar putih, ikon UI 3D, 33 item 5 kategori termasuk Seafood, dropdown kategori satu tombol, toggle 3D Bubble/List, search tidak menutup icon, pop custom tidak ketutup keyboard, format Rp penuh persen terakhir, timbangan ketik manual, pensil edit. DILARANG menghidupkan lagi: Admin, Beli Sekarang, harga kemarin, kategori di item terpilih, sumber data, menu icon bawah.

Konteks jujur: ini PREVIEW. Login OTP WA, AI, pembayaran, dan database Desk BELUM tersambung asli. UI wajib melabeli simulasi dengan jelas, jangan mengaku terkirim/terbayar/tercatat asli. Siapkan jalur API-nya supaya tinggal disambung.

## 1. Login pakai nomor WA
- Tombol "Masuk" di header, tidak menumpuk search/icon keranjang di 412px (area sentuh >=40px, tidak overflow horizontal).
- Klik: pop custom glass lime sesuai tema (bukan default browser), langkah 1 input nomor WA Indonesia (terima 08..., 628..., +628...; normalisasi ke +62; validasi jelas), tombol "Kirim kode WA".
- Langkah 2 input kode 6 digit. Preview: kode simulasi ditampilkan di layar dengan label jelas "Mode preview — kode belum dikirim ke WA asli, pakai kode ini untuk tes: 123456". Kode salah = pesan error jelas, bisa ganti nomor/kirim ulang (simulasi).
- Berhasil: sesi tersimpan localStorage, header berubah jadi akun (nomor tersamar contoh +62 812••••7890), klik akun membuka pop akun: nomor, riwayat pesanan/struk milik nomor itu, tombol Keluar.
- Checkout WAJIB login: kalau belum login dan klik Checkout, arahkan ke pop login dulu, sesudah login lanjut ke checkout (keranjang tidak hilang).
- Jalur asli disiapkan di kode: client API Desk dengan env `VITE_DESK_API_URL`; endpoint `POST /auth/whatsapp/request-otp` dan `POST /auth/whatsapp/verify-otp`. Tanpa env itu, mode preview lokal. Jangan tanam token/kunci apa pun.

## 2. Request order diproses otomatis (AI)
- Setiap request per item di keranjang/checkout diproses otomatis jadi instruksi kerja rapi untuk penjual/dapur. Preview memakai mesin aturan lokal (label "Diproses AI — simulasi preview"), produksi nanti API Desk yang memanggil model AI.
- Hasil proses per item tampil di checkout sebelum bayar dan di struk: request asli pelanggan + hasil ringkas (contoh "potong dadu, tanpa kulit" -> "Potong dadu • Tanpa kulit") + status: "Siap diproses" untuk request umum (potong, kupas, bersihkan, pisah, pilih segar/matang, jangan pedas, dll), "Perlu konfirmasi admin" untuk request ambigu/berisiko (harga khusus, gratis, utang, ganti barang lain, jumlah tidak jelas).
- AI/aturan DILARANG mengubah nama barang, jumlah, satuan, atau harga. Harga/total tetap dari data.
- Struktur hasil siap database: `{ request_asli, instruksi, status, catatan }` per baris order.

## 3. Struk online
- Sesudah tombol Bayar (simulasi), tampil struk online menggantikan layar sukses polos: nama Indeks Flamboyan, nomor struk unik (contoh FLM-20261225-XXXX), tanggal/jam, nomor WA pelanggan tersamar, daftar item (nama, qty+satuan, harga satuan, subtotal, request + hasil proses AI), metode pembayaran, total, status "LUNAS (simulasi preview)".
- Tombol: "Kirim ke WA" (link wa.me ke nomor pelanggan dengan teks struk ringkas), "Cetak/Unduh" (window.print dengan CSS print struk saja), "Selesai".
- Struk tersimpan di riwayat akun (localStorage per nomor WA) dan bisa dibuka lagi dari pop akun. Keranjang kosong sesudah struk terbit.

## 4. Masuk database Desk
- Saat struk terbit, order masuk antrean Desk: payload lengkap `{ order_id, customer_wa, items[{item_id,nama,qty,unit,harga,request_asli,instruksi_ai,status_ai}], payment_method, total, receipt_no, created_at, status }`.
- Kalau `VITE_DESK_API_URL` terisi: `POST {url}/orders` (header Authorization Bearer dari sesi login bila ada); gagal/offline = tetap antre lokal dan status jujur "Menunggu terkirim ke Desk". Tanpa env: status "Antrean Desk (simulasi preview — belum masuk database asli)".
- Tambahkan skema database Desk di `supabase/schema.sql` (atau file `desk/schema.sql` baru, pilih yang rapi): tabel `customers` (wa_number unik), `orders`, `order_items` (termasuk request_asli, instruksi_ai, status_ai), `receipts`. RLS: pelanggan hanya baca order miliknya, tulis hanya service role/API Desk. Komentar SQL Bahasa Indonesia, jelaskan OTP WA asli lewat WhatsApp Cloud API template authentication dari backend Desk, bukan dari browser.
- README perbarui: fitur v6, alur login WA -> checkout -> AI proses request -> struk online -> database Desk, dan batas preview vs asli.

## Lain
- Bahasa Indonesia, mobile-first 412px, pop tidak ketutup keyboard (scroll aman, tombol sticky), motion hanya yang perlu.
- Naikkan kunci localStorage ke v6, migrasi keranjang v5 bila ada agar tidak hilang.
- Selesai: laporkan file berubah + total baris. Jangan build.
