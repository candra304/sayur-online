const endpoint = 'https://sayur-online-flamboyan.pages.dev/api/pesanan-qris';
const headers = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' };
const fail = (status, error) => Response.json({ ok: false, error }, { status, headers });

export async function onRequest({ request }) {
  const target = new URL(endpoint);
  const init = { method: request.method, headers: { Accept: 'application/json' }, redirect: 'error' };
  if (request.method === 'POST') {
    const origin = request.headers.get('Origin');
    if (origin && origin !== new URL(request.url).origin) return fail(403, 'Origin tidak diizinkan.');
    if (!request.headers.get('Content-Type')?.toLowerCase().startsWith('application/json')) return fail(415, 'Gunakan JSON.');
    let total;
    try { total = (await request.json()).total; } catch { return fail(400, 'JSON tidak valid.'); }
    if (!Number.isInteger(total) || total < 1000 || total > 10000000) return fail(400, 'Total QRIS harus Rp1.000–Rp10.000.000.');
    init.headers['Content-Type'] = 'application/json';
    init.body = JSON.stringify({ total });
  } else if (request.method === 'GET') {
    const kode = new URL(request.url).searchParams.get('kode');
    if (!kode?.startsWith('SO-') || kode.length > 128) return fail(400, 'Kode pesanan tidak valid.');
    target.searchParams.set('kode', kode);
  } else return new Response(null, { status: 405, headers: { Allow: 'GET, POST' } });
  try {
    const res = await fetch(target, { ...init, signal: AbortSignal.timeout(12000), cache: 'no-store' });
    return Response.json(await res.json(), { status: res.status, headers });
  } catch { return fail(502, 'Layanan pembayaran belum dapat dihubungi.'); }
}
