-- Skema Flamboyan Daily Price Index (belum disambung ke aplikasi).
-- Tabel sayur, catatan harga harian, view harga terbaru, dan kebijakan RLS.

create extension if not exists "pgcrypto";

-- Daftar sayur yang dipantau harganya.
create table if not exists public.vegetables (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  unit text not null default 'kg',
  created_at timestamptz not null default now()
);

-- Satu baris harga per sayur per tanggal; unik agar tidak dobel input.
create table if not exists public.price_records (
  id uuid primary key default gen_random_uuid(),
  vegetable_id uuid not null references public.vegetables (id) on delete cascade,
  price numeric not null check (price >= 0),
  recorded_on date not null default current_date,
  source text not null default 'pasar',
  created_at timestamptz not null default now(),
  unique (vegetable_id, recorded_on)
);

create index if not exists price_records_vegetable_date_idx
  on public.price_records (vegetable_id, recorded_on desc);

-- View harga terbaru tiap sayur + harga sebelumnya + persen perubahan.
-- Lateral join mengambil harga terakhir sebelum tanggal harga terbaru.
create or replace view public.latest_prices as
with terbaru as (
  select distinct on (vegetable_id)
    vegetable_id,
    price,
    recorded_on
  from public.price_records
  order by vegetable_id, recorded_on desc
)
select
  v.id as vegetable_id,
  v.name,
  v.unit,
  t.price as price,
  t.recorded_on,
  sebelumnya.price as prev_price,
  case
    when sebelumnya.price is null or sebelumnya.price = 0 then null
    else round(((t.price - sebelumnya.price) / sebelumnya.price) * 100, 1)
  end as percent_change
from public.vegetables v
join terbaru t on t.vegetable_id = v.id
left join lateral (
  select price
  from public.price_records pr
  where pr.vegetable_id = v.id
    and pr.recorded_on < t.recorded_on
  order by pr.recorded_on desc
  limit 1
) sebelumnya on true;

-- Gambar item (full lingkaran bubble), berlaku semua komoditas.
alter table public.vegetables add column if not exists image_url text not null default '';

-- RLS: publik boleh membaca, hanya admin terautentikasi boleh menulis.
alter table public.vegetables enable row level security;
alter table public.price_records enable row level security;

drop policy if exists "publik baca sayur" on public.vegetables;
create policy "publik baca sayur" on public.vegetables for select using (true);
drop policy if exists "admin tulis sayur" on public.vegetables;
create policy "admin tulis sayur" on public.vegetables for all to authenticated using (true) with check (true);

drop policy if exists "publik baca harga" on public.price_records;
create policy "publik baca harga" on public.price_records for select using (true);
drop policy if exists "admin tulis harga" on public.price_records;
create policy "admin tulis harga" on public.price_records for all to authenticated using (true) with check (true);

-- ============================================================================
-- SKEMA DATABASE DESK V6 (Pelanggan WA, Order, Hasil AI, dan Struk Online)
-- ============================================================================
-- Catatan OTP WhatsApp asli:
-- Pengiriman & verifikasi OTP wajib dijalankan dari BACKEND DESK menggunakan
-- WhatsApp Cloud API (template kategori "authentication"), BUKAN langsung
-- dari browser. Backend Desk memverifikasi OTP lalu menerbitkan JWT/sesi
-- dengan klaim `wa_number` atau memvalidasi lewat service role.

-- Pelanggan dengan nomor WhatsApp terverifikasi (format +62...).
create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  wa_number text not null unique,
  display_name text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Pesanan utama yang masuk ke antrean Desk.
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_code text not null unique,
  customer_id uuid not null references public.customers (id) on delete restrict,
  customer_wa text not null,
  payment_method text not null check (payment_method in ('qris', 'ewallet', 'transfer')),
  total numeric not null check (total >= 0),
  status text not null default 'pending',
  created_at timestamptz not null default now()
);

create index if not exists orders_customer_idx
  on public.orders (customer_id, created_at desc);

-- Detail item per pesanan, termasuk request asli pelanggan dan hasil AI.
create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  item_id text not null,
  nama text not null,
  qty numeric not null check (qty > 0),
  unit text not null,
  harga numeric not null check (harga >= 0),
  request_asli text not null default '',
  instruksi_ai text not null default '',
  status_ai text not null default 'Siap diproses'
    check (status_ai in ('Siap diproses', 'Perlu konfirmasi admin')),
  catatan_ai text not null default ''
);

create index if not exists order_items_order_idx
  on public.order_items (order_id);

-- Struk online yang terbit sesudah pembayaran.
create table if not exists public.receipts (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references public.orders (id) on delete cascade,
  receipt_no text not null unique,
  issued_at timestamptz not null default now(),
  snapshot jsonb not null default '{}'::jsonb
);

-- RLS Desk: pelanggan hanya boleh membaca miliknya sendiri; tulis hanya service role / API Desk.
alter table public.customers enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.receipts enable row level security;

drop policy if exists "pelanggan baca profil sendiri" on public.customers;
create policy "pelanggan baca profil sendiri" on public.customers
  for select to authenticated
  using (wa_number = (auth.jwt() ->> 'wa_number'));

drop policy if exists "pelanggan baca order sendiri" on public.orders;
create policy "pelanggan baca order sendiri" on public.orders
  for select to authenticated
  using (customer_wa = (auth.jwt() ->> 'wa_number'));

drop policy if exists "pelanggan baca item order sendiri" on public.order_items;
create policy "pelanggan baca item order sendiri" on public.order_items
  for select to authenticated
  using (
    exists (
      select 1 from public.orders o
      where o.id = order_items.order_id
        and o.customer_wa = (auth.jwt() ->> 'wa_number')
    )
  );

drop policy if exists "pelanggan baca struk sendiri" on public.receipts;
create policy "pelanggan baca struk sendiri" on public.receipts
  for select to authenticated
  using (
    exists (
      select 1 from public.orders o
      where o.id = receipts.order_id
        and o.customer_wa = (auth.jwt() ->> 'wa_number')
    )
  );
