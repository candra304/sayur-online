import type { CartItem } from './types';

export interface QrisOrder {
  kode: string;
  total: number;
  nominal_unik: number;
  payload_qris: string;
  cart: CartItem[];
  started: number;
}

export function totalError(total: number) {
  if (total < 1000) return 'Minimum pembayaran QRIS Rp1.000.';
  if (total > 10000000) return 'Maksimum pembayaran QRIS Rp10.000.000.';
  return Number.isInteger(total) ? '' : 'Total pembayaran harus dalam rupiah bulat.';
}

async function request(query: string, options: RequestInit) {
  const res = await fetch('/api/pesanan-qris' + query, { cache: 'no-store', ...options });
  if (!res.ok) throw new Error('Layanan QRIS belum dapat diakses.');
  const result = await res.json();
  if (result?.ok !== true) throw new Error('Pesanan belum dapat diverifikasi.');
  return result;
}

export async function createOrder(cart: CartItem[], total: number, signal: AbortSignal): Promise<QrisOrder> {
  if (totalError(total)) throw new Error(totalError(total));
  const items = cart.map(it => ({ nama: it.name, qty: it.qty, satuan: it.unit, harga: it.price }));
  const data = await request('', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({total, items}), signal });
  if (data.total !== total || typeof data.kode !== 'string' || !data.kode.startsWith('SO-') ||
      !Number.isInteger(data.nominal_unik) || data.nominal_unik <= total || data.nominal_unik > total + 999 ||
      typeof data.payload_qris !== 'string' || !data.payload_qris.trim()) throw new Error('Data QRIS tidak sesuai.');
  return { kode: data.kode, total, nominal_unik: data.nominal_unik, payload_qris: data.payload_qris, started: Date.now(), cart };
}

export async function checkOrder(order: QrisOrder, signal: AbortSignal): Promise<string | null> {
  const data = await request('?kode=' + encodeURIComponent(order.kode), {signal});
  if (data.kode !== order.kode || data.total !== order.total || data.nominal_unik !== order.nominal_unik) throw new Error('Data pesanan tidak cocok.');
  if (data.status === 'menunggu') return null;
  if (data.status !== 'lunas') throw new Error('Status pembayaran belum dikenali.');
  const date = data.struk?.lunas_at ?? data.lunas_at;
  return typeof date === 'string' && Number.isFinite(Date.parse(date)) ? date : new Date().toISOString();
}

export async function encodeQr(payload: string) {
  const {default: qrcode} = await import('qrcode-generator');
  const qr = qrcode(0, 'M');
  qr.addData(payload);
  qr.make();
  return qr.createDataURL(4, 16);
}
