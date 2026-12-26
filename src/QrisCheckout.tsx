import { useCallback, useEffect, useRef, useState } from 'react';
import { formatRupiah } from './data';
import { checkOrder, createOrder, encodeQr, totalError, type QrisOrder } from './qris';
import type { CartItem } from './types';

const pollLimit = 15 * 60_000;
const transferTujuan: [string, string][] = [
  ['GoPay', '08990952685'],
  ['ShopeePay', '08990952685'],
  ['DANA', '08990952685'],
  ['OVO', '08990952685'],
  ['BSI a.n. Izmail', '7295941027'],
];
type Props = {
  cart: CartItem[]; total: number; maskedWa: string; account: string;
  onClose: () => void; onPaid: (order: QrisOrder, paidAt: string) => Promise<void>;
};

export function CheckoutPanel({ cart, total, maskedWa, account, onClose, onPaid }: Props) {
  const key = 'sayur-qris:' + account;
  const [order, setOrder] = useState<QrisOrder | null>(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(key) || 'null');
      return saved && Array.isArray(saved.cart) && typeof saved.payload_qris === 'string' && Number.isFinite(saved.started) ? saved : null;
    } catch { return null; }
  });
  const [qr, setQr] = useState('');
  const [qrAttempt, setQrAttempt] = useState(0);
  const [qrFailed, setQrFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [expired, setExpired] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState('');
  const copy = async (label: string, value: string) => {
    try { await navigator.clipboard.writeText(value); setCopied(label + ' tersalin'); }
    catch { setCopied('Gagal menyalin, salin manual: ' + value); }
  };
  const active = useRef<AbortController | null>(null);
  const done = useRef(false);
  const paid = useRef(onPaid);
  paid.current = onPaid;
  const invalid = order ? '' : totalError(total);

  useEffect(() => () => { active.current?.abort(); active.current = null; }, []);
  useEffect(() => {
    if (!order) return;
    let current = true;
    setQrFailed(false);
    encodeQr(order.payload_qris).then(url => { if (current) setQr(url); }, () => { if (current) setQrFailed(true); });
    return () => { current = false; };
  }, [order, qrAttempt]);

  const run = useCallback(async (operation: (signal: AbortSignal) => Promise<void>, failure: string) => {
    if (active.current || done.current) return;
    const ctrl = new AbortController();
    active.current = ctrl;
    const timer = window.setTimeout(() => ctrl.abort(), 15_000);
    setBusy(true);
    setError('');
    try { await operation(ctrl.signal); }
    catch { if (active.current === ctrl) setError(failure); }
    finally {
      window.clearTimeout(timer);
      if (active.current === ctrl) { active.current = null; setBusy(false); }
    }
  }, []);

  const start = () => run(async signal => {
    const next = await createOrder(cart, total, signal);
    if (signal.aborted) return;
    try { sessionStorage.setItem(key, JSON.stringify(next)); } catch { /* Penyimpanan opsional. */ }
    setOrder(next);
  }, 'Kode QRIS belum dapat dibuat. Periksa koneksi, lalu coba lagi.');

  const check = useCallback(() => run(async signal => {
    if (!order) return;
    const paidAt = await checkOrder(order, signal);
    if (!paidAt || signal.aborted) return;
    done.current = true;
    setFinishing(true);
    await paid.current(order, paidAt);
    try { sessionStorage.removeItem(key); } catch { /* Penyimpanan opsional. */ }
  }, 'Status pembayaran belum dapat diperiksa. Coba lagi tanpa membayar ulang.'), [key, order, run]);

  useEffect(() => {
    if (!order) return;
    const tick = () => {
      if (Date.now() - order.started >= pollLimit) { setExpired(true); return false; }
      void check(); return true;
    };
    if (!tick()) return;
    const timer = window.setInterval(() => { if (!tick()) window.clearInterval(timer); }, 3000);
    return () => window.clearInterval(timer);
  }, [order, check]);

  return <div className="fixed inset-0 z-[60] flex items-end justify-center bg-lime-950/25 sm:items-center" role="dialog" aria-modal="true" aria-labelledby="qris-heading">
    <section className="glass-panel pop-spring max-h-[90dvh] w-full space-y-4 overflow-y-auto p-5 text-lime-950 sm:max-w-md">
      <header className="flex items-start justify-between gap-2"><div><h2 id="qris-heading" className="text-lg font-extrabold">Pembayaran</h2><p className="text-xs">{maskedWa}</p></div><button disabled={finishing} onClick={onClose} className="lime-btn px-3 py-2 text-xs">Tutup</button></header>
      <p className="text-xs">Bisa dibayar dari semua e-wallet dan m-banking yang mendukung QRIS: GoPay, DANA, OVO, ShopeePay, LinkAja, dan bank lainnya.</p>
      {order ? <div className="space-y-2 rounded-xl bg-white p-3 text-center">
        <p className="text-sm">Bayar persis nominal ini</p><p className="text-3xl font-extrabold">Rp{formatRupiah(order.nominal_unik)}</p>
        {qr ? <img className="mx-auto max-w-full" src={qr} alt="Kode QRIS untuk pesanan ini" /> : qrFailed ? <button onClick={() => setQrAttempt(n => n + 1)}>QR gagal ditampilkan. Coba lagi</button> : <p>Menyiapkan gambar QR…</p>}
        <p className="text-sm">Kode pesanan: <strong>{order.kode}</strong></p>
        <p role="status">{finishing ? 'LUNAS. Pembayaran diterima, menyiapkan struk…' : expired ? 'Pemeriksaan berkala berhenti setelah 15 menit. Cek status secara manual.' : 'Menunggu konfirmasi pembayaran'}</p>
        <a href={'https://sayur-online-flamboyan.pages.dev/struk?kode=' + encodeURIComponent(order.kode)} target="_blank" rel="noopener noreferrer" className={finishing ? 'block min-h-11 rounded-xl bg-lime-800 px-4 py-3 text-sm font-bold text-white' : 'lime-btn inline-block px-3 py-2 text-xs'}>Lihat Struk</a>
        <div className="space-y-2 pt-2 text-left">
          <h3 className="text-sm font-extrabold">Atau transfer langsung</h3>
          <p className="text-xs">Transfer persis <strong>Rp{formatRupiah(order.nominal_unik)}</strong>, jangan dibulatkan, agar pembayaranmu terdeteksi lunas.</p>
          {transferTujuan.map(([nama, nomor]) => <div key={nama} className="flex flex-wrap items-center gap-2 rounded-xl bg-lime-50 p-2 text-sm">
            <p className="min-w-0 flex-1"><strong>{nama}</strong><br />{nomor}<br /><span className="text-xs">Nominal: Rp{formatRupiah(order.nominal_unik)}</span></p>
            <button className="lime-btn px-3 py-2 text-xs" onClick={() => void copy('Nomor ' + nama, nomor)}>Salin nomor</button>
            <button className="lime-btn px-3 py-2 text-xs" onClick={() => void copy('Nominal', String(order.nominal_unik))}>Salin nominal</button>
          </div>)}
          {copied && <p role="status" className="text-xs font-semibold">{copied}</p>}
        </div>
      </div> : <div className="space-y-3 rounded-xl bg-white p-3 text-sm"><div className="space-y-2"><h3 className="font-bold">Ringkasan pesanan</h3>{cart.map(it => <div key={it.key}><p>{it.name} · {it.qty} {it.unit} · Rp{formatRupiah(it.qty * it.price)}</p>{it.request && <p className="break-words text-xs">Catatan: {it.request}</p>}</div>)}<p className="font-bold">Total belanja: Rp{formatRupiah(total)}</p></div><div className="space-y-2"><h3 className="font-bold">Cara bayar</h3><p><strong>QRIS</strong> — semua e-wallet dan m-banking yang mendukung QRIS.</p><p><strong>Transfer langsung</strong></p>{transferTujuan.map(([nama, nomor]) => <p key={nama} className="flex flex-wrap justify-between gap-2 rounded-xl bg-lime-50 p-2"><strong>{nama}</strong><span>{nomor}</span></p>)}<p className="text-xs">Nomor tujuan dan nominal unik persisnya muncul sesudah pesanan dibuat. Jangan transfer dulu sebelum nominal uniknya tampil, agar pembayaranmu terdeteksi lunas.</p></div></div>}
      {(invalid || error) && <p role="alert" className="text-sm font-semibold text-red-800">{invalid || error}</p>}
      <button disabled={busy || finishing || !!invalid} onClick={order ? check : start} className="min-h-11 w-full rounded-xl bg-lime-800 px-4 text-sm font-bold text-white disabled:opacity-60">{busy ? 'Memproses…' : error ? 'Coba lagi' : order ? 'Cek status pembayaran' : 'Buat pesanan & lihat cara bayar'}</button>
      {order && <details className="text-xs"><summary>Belum membayar dan ingin mengganti pesanan?</summary><p className="my-2">Jangan gunakan QR ini setelah mengganti pesanan. Jika sudah membayar, cek status tanpa membuat pesanan baru.</p><button disabled={busy || finishing} className="lime-btn px-3 py-2" onClick={() => { try { sessionStorage.removeItem(key); } catch { /* Opsional. */ } onClose(); }}>Tinggalkan pesanan ini</button></details>}
    </section>
  </div>;
}
