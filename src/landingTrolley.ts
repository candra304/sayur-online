import type { CartItem, Vegetable } from "./types";

const LANDING_ORIGIN = "https://sayur-online-flamboyan.pages.dev";

function decodeQuery(encoded: string): unknown {
  if (encoded.length > 65536 || !/^[A-Za-z0-9_-]+={0,2}$/.test(encoded)) return null;
  try {
    const bytes = atob(encoded.replace(/-/g, "+").replace(/_/g, "/"));
    const json = new TextDecoder("utf-8", { fatal: true }).decode(
      Uint8Array.from(bytes, (ch) => ch.charCodeAt(0))
    );
    return JSON.parse(json);
  } catch {
    return null;
  }
}

/** Kedua kanal mengirim troli yang sama tanpa ID transaksi. Bandingkan isi
 * yang benar-benar masuk keranjang selama halaman ini terbuka. */
export function listenLandingTrolley(
  catalog: Vegetable[], seen: Set<string>, update: (merge: (cart: CartItem[]) => CartItem[]) => void
) {
  const byId = new Map(catalog.map((v) => [v.id, v]));
  function ingest(items: unknown) {
    if (!Array.isArray(items) || items.length > 512) return;
    const lines = new Map<string, CartItem>();
    for (const row of items) {
      if (!row || typeof row !== "object" || !Number.isSafeInteger(row.jumlah) || row.jumlah < 1) continue;
      const v = byId.get(row.id);
      if (!v) continue;
      const unit = row.satuan;
      const price = unit === v.unit ? v.price : unit && unit === v.altUnit ? v.altPrice : undefined;
      if (typeof price !== "number") continue;
      const id = JSON.stringify([v.id, unit]);
      const qty = (lines.get(id)?.qty ?? 0) + row.jumlah;
      if (!Number.isSafeInteger(qty) || qty * price > Number.MAX_SAFE_INTEGER) continue;
      lines.set(id, { key: id, itemId: v.id, name: v.name, image: v.image, category: v.category,
        unit, price, qty, request: "" });
    }
    if (!lines.size) return;
    const signature = JSON.stringify([...lines.keys()].sort().map(id => [id, lines.get(id)!.qty]));
    if (seen.has(signature)) return;
    seen.add(signature);
    // Kunci tetap unik walau baris impor sebelumnya sudah diedit pengguna.
    const additions = [...lines.values()].map(line => ({ ...line, key: crypto.randomUUID() }));
    update(cart => {
      const next = [...cart];
      for (const line of additions) {
        const i = next.findIndex(v => v.itemId === line.itemId && v.unit === line.unit && !v.request && v.price === line.price);
        if (i < 0) next.push(line);
        else {
          const qty = next[i].qty + line.qty;
          if (Number.isSafeInteger(qty) && qty * line.price <= Number.MAX_SAFE_INTEGER) next[i] = { ...next[i], qty };
        }
      }
      return next;
    });
  }

  const url = new URL(window.location.href);
  const encoded = url.searchParams.get("troli");
  if (url.searchParams.get("sumber") === "landing" && encoded !== null) {
    ingest(decodeQuery(encoded));
    url.searchParams.delete("troli");
    url.searchParams.delete("sumber");
    window.history.replaceState(window.history.state, "", url);
  }
  const onMessage = (event: MessageEvent) => {
    if (event.origin === LANDING_ORIGIN && event.data?.type === "sayur-online:troli") ingest(event.data.items);
  };
  window.addEventListener("message", onMessage);
  return () => window.removeEventListener("message", onMessage);
}
