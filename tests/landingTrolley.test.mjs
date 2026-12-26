import assert from 'node:assert/strict';
import test from 'node:test';
import { listenLandingTrolley } from '../src/landingTrolley.ts';
import { SEED_VEGETABLES, loadCart, saveCart } from '../src/data.ts';

const origin = 'https://sayur-online-flamboyan.pages.dev';
const row = { id: 'wortel', nama: 'Bukan wortel 🥕', jumlah: 2, satuan: 'ons', price: 1 };
function setup(t, query) {
  const win = new EventTarget();
  win.location = new URL(`https://app.example/shop?keep=1&${query}#cart`);
  win.history = { replaceState(_state, _title, url) { win.location = url; } };
  const storage = new Map();
  win.localStorage = { getItem: k => storage.get(k), setItem: (k, v) => storage.set(k, v) };
  globalThis.window = win;
  t.after(() => { delete globalThis.window; });
  return (items, from = origin, type = 'sayur-online:troli') => win.dispatchEvent(
    new MessageEvent('message', { origin: from, data: { type, items } })
  );
}
const subscribe = (seen = new Set()) => listenLandingTrolley(SEED_VEGETABLES, seen, merge => saveCart(merge(loadCart())));
const encoded = rows => Buffer.from(JSON.stringify(rows)).toString('base64url');

test('query impor satu kali, termasuk saat diulang lewat pesan', t => {
  const send = setup(t, `sumber=landing&troli=${encoded([row, row, { ...row, id: 'asing' }])}`);
  const seen = new Set();
  subscribe(seen)();
  assert.equal(window.location.href, 'https://app.example/shop?keep=1#cart');
  const stop = subscribe(seen);
  send([{ ...row, jumlah: 4 }]);
  const [line] = loadCart();
  assert.equal(loadCart().length, 1);
  assert.deepEqual([line.qty, line.unit, line.name, line.price], [4, 'ons', 'Wortel', 2400]);
  send([row]);
  assert.equal(loadCart()[0].qty, 6);
  stop();
  send([{ ...row, jumlah: 3 }]);
  assert.equal(loadCart()[0].qty, 6);
});

test('pesan memerlukan origin dan tipe tepat; baris tidak valid dilewati', t => {
  const send = setup(t, `sumber=lain&troli=${encoded([row])}`);
  subscribe();
  send([row], origin + '.example');
  send([row], origin, 'lain');
  send([null, { ...row, satuan: 'kg' }, ...[0, -1, 1.5, '2', Infinity].map(jumlah => ({ ...row, jumlah }))]);
  assert.deepEqual(loadCart(), []);
  send([{ ...row, satuan: 'pack' }]);
  assert.equal(loadCart()[0].price, 12000);
});

test('query rusak dibersihkan tanpa menghalangi pesan berikutnya', t => {
  const send = setup(t, 'sumber=landing&troli=!!');
  subscribe();
  assert.deepEqual(loadCart(), []);
  assert.equal(window.location.search, '?keep=1');
  send([row]);
  assert.equal(loadCart()[0].qty, 2);
});
