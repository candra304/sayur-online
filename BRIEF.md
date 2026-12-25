# MASTER BRIEF — Flamboyan Daily Price Index (preview, belum deploy)

Bangun aplikasi web di folder ini. JANGAN baca file gambar apa pun. JANGAN npm install, JANGAN deploy/push — mandor yang build & verifikasi.

## Stack
React + TypeScript + Vite + Tailwind CSS v4 (plugin @tailwindcss/vite) + D3 (d3-force untuk bubble packing).
File yang dibuat:
- package.json (react, react-dom, d3; dev: vite, @vitejs/plugin-react, typescript, @types/react, @types/react-dom, @types/d3, tailwindcss, @tailwindcss/vite) script dev/build/preview
- vite.config.ts, tsconfig.json, index.html (judul "Flamboyan Daily Price Index")
- src/main.tsx, src/App.tsx, src/data.ts, src/types.ts, src/index.css (@import "tailwindcss";)
- supabase/schema.sql, README.md

## Konsep visual — bubble ala cryptobubbles.net, versi sayur
- Dark premium, latar #0A1018.
- Layar utama penuh bubble sayuran berkemas rapat (D3 force simulation: collide + center, bubble saling dorong halus, bisa digeser/drag).
- Ukuran bubble dari HARGA per kg ternormalisasi (bukan persen): harga lebih tinggi = bubble lebih besar, skala sqrt agar tidak ekstrem, min/max radius wajar di HP.
- Warna: hijau = naik, merah = turun, abu = stabil. Gradasi halus, teks putih.
- Isi bubble: nama sayur, harga Rp/kg, persen perubahan (+x,x% / -x,x% / 0,0%). Bubble kecil: nama + persen saja.
- Mobile-first 320–480px, rapi juga di desktop. Header ringkas: "Flamboyan Daily Price Index" + "Pasar Flamboyan · Pontianak" + tanggal.
- TANPA timeframe (tidak ada Hari ini/7 Hari/30 Hari).
- Filter: Semua | Naik | Turun | Stabil + kolom Search nama sayur.
- Toggle tampilan Bubble | List. List view: baris nama, harga, persen berwarna, urut persen terbesar.
- Ketuk bubble/baris -> detail modal di desktop, bottom sheet di HP: nama, harga sekarang, harga kemarin, selisih Rp + persen, status Naik/Turun/Stabil, catatan sumber data simulasi. Ketuk luar / tombol tutup menutup.
- Footer catatan: "Data awal simulasi — persen & sebagian harga contoh, belum data resmi pasar."
- DILARANG fitur trading: tidak ada beli/jual, portofolio, leverage, order, saldo. Ini indeks harga saja.
- Bahasa Indonesia. Tanpa emoji sebagai ikon UI.

## Admin panel input harga manual (wajib berfungsi di preview)
- Tombol "Admin" membuka panel: daftar sayur, ubah harga hari ini & harga kemarin (persen dihitung otomatis), tambah sayur baru, hapus sayur, reset data awal.
- Tersimpan localStorage (kunci flamboyan-index-v1), bubble/list langsung berubah tanpa reload.
- Tanpa login di preview; README jelaskan nanti Supabase Auth + RLS.

## Data awal simulasi 14 sayuran (harga Rp/kg, harga kemarin untuk hitung persen)
Bawang Merah 50000/46000, Bawang Putih 34000/34000, Cabai Rawit Merah 50000/42000, Cabai Merah Besar 46000/50000, Wortel 22000/20000, Timun 15000/12000, Brokoli 30000/32000, Tomat 20000/18000, Kentang 20000/20000, Labu Siam 14000/10000, Kangkung 8000/7000 (per kg), Bayam 10000/9000, Sawi Putih 12000/13000, Terong Ungu 15000/14000.
Format: nama / hargaHariIni / hargaKemarin.

## Supabase (disertakan, belum disambung)
supabase/schema.sql: tabel vegetables (id uuid pk, name text unique, unit text default 'kg', created_at), price_records (id uuid pk, vegetable_id fk, price numeric, recorded_on date, source text, created_at, unique vegetable_id+recorded_on), view latest_prices (harga terbaru + sebelumnya + persen), RLS: publik boleh select, hanya authenticated admin boleh insert/update/delete. Komentar SQL singkat Bahasa Indonesia.
README.md: cara jalan lokal, struktur, cara sambung Supabase (env VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY), rencana deploy Cloudflare Pages, status preview localStorage.

## Selesai
Laporkan daftar file + total baris kode. Jangan jalankan build.

## REVISI USER 11:59–12:00 WIB — GAMBAR FULL LINGKARAN SEMUA ITEM (wajib)
Run sebelumnya terputus: file yang sudah ada package.json, vite.config.ts, tsconfig.json, index.html, src/main.tsx, src/types.ts, src/data.ts, src/index.css, supabase/schema.sql. Yang BELUM ada: src/App.tsx dan README.md. Lanjutkan dari file yang ada, jangan tulis ulang semuanya.
- TIAP bubble wajib bergambar foto item sesuai namanya, gambar detail memenuhi SELURUH lingkaran bubble (full-bleed, object-cover / SVG clipPath lingkaran + preserveAspectRatio="xMidYMid slice"), seperti bubble tomat/okra/timun/terong di screenshot dashboard sayuran user.
- Berlaku SEMUA komoditas, bukan hanya sayuran: sayur, lauk, bumbu, bahan pokok — item apa pun yang ditambah admin juga bergambar (field image URL di admin, boleh kosong -> fallback gradasi warna status + inisial nama).
- Teks nama + harga + persen DI ATAS gambar dengan overlay gelap tipis (gradasi hitam transparan) agar terbaca.
- Status naik/turun/stabil tetap jelas: ring/border tebal hijau/merah/abu mengelilingi bubble + warna teks persen.
- Detail modal/bottom sheet dan list view juga menampilkan gambar item.
- Tambah field `image: string` di types.ts dan data.ts. URL gambar awal (Wikimedia Commons):
  Bawang Merah https://thumb.wikimedia.org/wikipedia/commons/thumb/2/22/Shallots_-_sliced_and_whole.jpg/330px-Shallots_-_sliced_and_whole.jpg
  Bawang Putih https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9a/Garlic_bulbs_and_cloves.jpg/500px-Garlic_bulbs_and_cloves.jpg
  Cabai Rawit Merah https://thumb.wikimedia.org/wikipedia/commons/thumb/3/32/Thai_peppers.jpg/330px-Thai_peppers.jpg
  Cabai Merah Besar https://thumb.wikimedia.org/wikipedia/commons/thumb/5/50/Madame_Jeanette_and_other_chillies.jpg/330px-Madame_Jeanette_and_other_chillies.jpg
  Wortel https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a2/Vegetable-Carrot-Bundle-wStalks.jpg/330px-Vegetable-Carrot-Bundle-wStalks.jpg
  Timun https://thumb.wikimedia.org/wikipedia/commons/thumb/9/96/ARS_cucumber.jpg/330px-ARS_cucumber.jpg
  Brokoli https://thumb.wikimedia.org/wikipedia/commons/thumb/0/03/Broccoli_and_cross_section_edit.jpg/330px-Broccoli_and_cross_section_edit.jpg
  Tomat https://thumb.wikimedia.org/wikipedia/commons/thumb/8/89/Tomato_je.jpg/330px-Tomato_je.jpg
  Kentang https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ab/Patates.jpg/330px-Patates.jpg
  Labu Siam https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f1/Chayote_BNC.jpg/330px-Chayote_BNC.jpg
  Kangkung https://thumb.wikimedia.org/wikipedia/commons/thumb/9/92/Ipomoea_aquatica_%28water_spinach%29%2C_harvested_stems_and_leaves_%28SaatPilot%29.jpg/500px-Ipomoea_aquatica_%28water_spinach%29%2C_harvested_stems_and_leaves_%28SaatPilot%29.jpg
  Bayam https://thumb.wikimedia.org/wikipedia/commons/thumb/9/91/Amaranthus_tricolor0.jpg/330px-Amaranthus_tricolor0.jpg
  Sawi Putih https://thumb.wikimedia.org/wikipedia/commons/thumb/9/95/Napa_cabbages.png/330px-Napa_cabbages.png
  Terong Ungu https://thumb.wikimedia.org/wikipedia/commons/thumb/7/76/Solanum_melongena_24_08_2012_%281%29.JPG/330px-Solanum_melongena_24_08_2012_%281%29.JPG
