import { useEffect, useMemo, useRef, useState } from "react";
import type { QrisOrder } from "./qris";
import { AccountPop, LoginPop, ReceiptScreen } from "./AuthPanels";
import { loadAccountProfile, type AccountProfile } from "./account";
import { BubbleCanvas, BubbleDefs } from "./Bubble";
import { listenLandingTrolley } from "./landingTrolley";
import { CartPanel, CheckoutPanel, DetailPop } from "./Panels";
import {
  CATEGORY_LABELS,
  formatRupiah,
  formatPriceUnit,
  loadCart,
  loadState,
  saveCart,
  toViews,
} from "./data";
import type {
  AuthSession,
  CartItem,
  CategoryFilter,
  OrderPayload,
  ReceiptRecord,
  StatusFilter,
  VegetableView,
  ViewMode,
} from "./types";
import { Icon3D, ItemThumb, STATUS, chipClass } from "./ui";
import { optimizedImage, scheduleBackgroundPrefetch } from "./images";
import {
  canSessionEdit,
  enqueueDeskOrder,
  buildOrderItems,
  loadReceiptsForWa,
  loadSession,
  saveReceiptForWa,
  saveSession,
  submitOrderToDesk,
} from "./v6";

const CATEGORY_FILTERS: CategoryFilter[] = [
  "semua",
  "sayuran",
  "lauk",
  "seafood",
  "bumbu",
  "pokok",
];
const STATUS_FILTERS: StatusFilter[] = ["semua", "naik", "turun", "stabil"];
const STATUS_LABELS: Record<StatusFilter, string> = {
  semua: "Semua",
  naik: "Naik",
  turun: "Turun",
  stabil: "Stabil",
};

export default function App() {
  const [items] = useState(() => loadState());
  const [cart, setCart] = useState<CartItem[]>(() => loadCart());
  const [category, setCategory] = useState<CategoryFilter>("semua");
  const [status, setStatus] = useState<StatusFilter>("semua");
  const [query, setQuery] = useState("");
  const [mode, setMode] = useState<ViewMode>("list");
  const [tappedRowId, setTappedRowId] = useState<string | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [session, setSession] = useState<AuthSession | null>(() => loadSession());
  const [profile, setProfile] = useState<AccountProfile | null>(() => {
    const s = loadSession();
    return s ? loadAccountProfile(s.waNumber) : null;
  });
  const [loginOpen, setLoginOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [pendingCheckout, setPendingCheckout] = useState(false);
  const [activeReceipt, setActiveReceipt] = useState<ReceiptRecord | null>(null);
  const [receipts, setReceipts] = useState<ReceiptRecord[]>(() => {
    const s = loadSession();
    return s ? loadReceiptsForWa(s.waNumber) : [];
  });
  useEffect(() => {
    saveCart(cart);
  }, [cart]);

  const seenTrolleys = useRef(new Set<string>());
  useEffect(() => listenLandingTrolley(items, seenTrolleys.current, setCart), [items]);

  // Gambar pop detail + ikon panel dimuat di belakang saat idle,
  // jadi klik item/keranjang tidak pernah menunggu gambar.
  useEffect(() => {
    scheduleBackgroundPrefetch([
      ...views.map((view) => optimizedImage(view.image, true)),
      optimizedImage("/icons/keranjang.png"),
    ]);
    // Hanya sekali sesudah layar awal tenang.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const views = useMemo(() => toViews(items), [items]);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return views.filter(
      (view) =>
        (category === "semua" || view.category === category) &&
        (status === "semua" || view.status === status) &&
        (!q || view.name.toLowerCase().includes(q))
    );
  }, [views, category, status, query]);
  const listRows = useMemo(
    () => [...filtered].sort((a, b) => b.percent - a.percent),
    [filtered]
  );
  const detail = views.find((view) => view.id === detailId) ?? null;
  const cartTotal = cart.reduce((sum, item) => sum + item.price * item.qty, 0);

  const addToCart = (view: VegetableView, qty: number, request: string) => {
    setCart((prev) => {
      const found = prev.find(
        (item) =>
          item.itemId === view.id &&
          item.unit === view.unit &&
          item.request === request
      );
      if (found) {
        return prev.map((item) =>
          item.key === found.key ? { ...item, qty: item.qty + qty } : item
        );
      }
      const key = `${view.id}::${view.unit}::${request.toLowerCase()}::${Date.now()}`;
      return [
        ...prev,
        {
          key,
          itemId: view.id,
          name: view.name,
          image: view.image,
          category: view.category,
          unit: view.unit,
          price: view.price,
          qty,
          request,
        },
      ];
    });
  };

  const editCartItem = (key: string, qty: number, request: string) => {
    setCart((prev) =>
      prev.map((item) => (item.key === key ? { ...item, qty, request } : item))
    );
  };

  const handleLoginSuccess = (nextSession: AuthSession) => {
    setSession(nextSession);
    setProfile(loadAccountProfile(nextSession.waNumber));
    saveSession(nextSession);
    setReceipts(loadReceiptsForWa(nextSession.waNumber));
    setLoginOpen(false);
    if (pendingCheckout) {
      setPendingCheckout(false);
      setCheckoutOpen(true);
    }
  };

  const handleLogout = () => {
    setSession(null);
    setProfile(null);
    saveSession(null);
    setReceipts([]);
    setAccountOpen(false);
  };

  const handlePaid = async (order: QrisOrder, paidAt: string) => {
    if (!session) {
      setCheckoutOpen(false);
      setPendingCheckout(true);
      setLoginOpen(true);
      return;
    }
    const orderPayload: OrderPayload = {
      order_id: order.kode,
      customer_wa: session.waNumber,
      items: buildOrderItems(order.cart),
      payment_method: "qris",
      total: order.total,
      nominal_unik: order.nominal_unik,
      receipt_no: order.kode,
      created_at: paidAt,
      status: "paid",
    };

    const deskStatus = await submitOrderToDesk(orderPayload, session.token);
    enqueueDeskOrder(orderPayload, deskStatus);

    const receipt: ReceiptRecord = {
      ...orderPayload,
      masked_wa: session.maskedWa,
      payment_status: "LUNAS",
      desk_status: deskStatus,
    };
    saveReceiptForWa(session.waNumber, receipt);
    setReceipts(loadReceiptsForWa(session.waNumber));
    setCart(current => current.flatMap(item => {
      const purchased = order.cart.find(line => line.key === item.key);
      if (!purchased) return [item];
      return item.qty > purchased.qty ? [{ ...item, qty: item.qty - purchased.qty }] : [];
    }));
    setCheckoutOpen(false);
    setActiveReceipt(receipt);
  };

  const openListRow = (id: string) => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      setDetailId(id);
      return;
    }
    setTappedRowId(id);
    window.setTimeout(() => {
      setTappedRowId(null);
      setDetailId(id);
    }, 160);
  };

  const cartQty = cart.reduce((sum, line) => sum + line.qty, 0);
  function openCheckout() {
    setCartOpen(false);
    if (session) setCheckoutOpen(true);
    else { setPendingCheckout(true); setLoginOpen(true); }
  }

  const today = new Date().toLocaleDateString("id-ID", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  return (
    <div className="flex h-full flex-col overflow-hidden bg-[#f6f8f5] text-[#19271f]">
      <BubbleDefs />
      <header className="app-header relative z-30 px-4 pb-3 pt-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <img src={optimizedImage("/icons/logo-sayur-online.png")} alt="Logo Sayur Online" width={167} height={192} fetchPriority="high" decoding="async" className="h-12 w-auto shrink-0 object-contain" draggable={false} />
            <div className="min-w-0">
              <h1 className="brand-name">Sayur Online</h1>
              <p className="flex items-center gap-1 text-xs font-medium text-[#606f65]">
                <Icon3D name="kalender" size={18} className="shrink-0 rounded-md border-0 bg-transparent shadow-none" />
                <span>Pontianak · {today}</span>
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => (session ? setAccountOpen(true) : setLoginOpen(true))}
              className="account-btn flex min-h-11 max-w-40 items-center gap-1.5 px-3 text-[13px] font-semibold"
            >
              {session && profile?.photoDataUrl ? (
                <img
                  src={profile.photoDataUrl}
                  alt="Foto profil"
                  width={32}
                  height={32}
                  className="h-8 w-8 shrink-0 rounded-full border border-lime-900/15 object-cover"
                />
              ) : (
                <Icon3D
                  name="aman"
                  size={28}
                  className="rounded-lg border-0 bg-transparent shadow-none"
                  imgClassName="icon-green-vivid"
                />
              )}
              <span className="truncate">
                {session
                  ? profile?.displayName.trim() || session.maskedWa
                  : "Masuk"}
              </span>
            </button>
            <button
              type="button"
              aria-label="Buka Keranjang"
              onClick={() => setCartOpen(true)}
              className="relative flex min-h-11 items-center gap-1.5 rounded-xl border border-[#dbe3dc] bg-white px-2"
            >
              <img
                src={optimizedImage("/icons/keranjang-oren.png")}
                alt=""
                width={168}
                height={112}
                fetchPriority="high"
                decoding="async"
                className="h-auto w-10 shrink-0 object-contain"
                draggable={false}
              />
              <span className="hidden min-[440px]:inline">Keranjang</span>
              {cart.length > 0 ? (
                <span key={cartQty} className="cart-badge">
                  {cartQty}
                </span>
              ) : null}
            </button>
          </div>
        </div>

        <div className="mt-2">
          <label className="relative flex min-w-0 flex-1 items-center">
            <Icon3D
              name="cari"
              size={18}
              className="pointer-events-none absolute left-2.5 rounded-full border-0 bg-transparent shadow-none"
            />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              aria-label="Cari bahan belanja" placeholder="Cari sayur, lauk, atau bumbu…"
              className="search-field h-11 w-full min-w-0 pl-9 pr-3 text-sm"
            />
          </label>
        </div>

        <nav className="category-strip" aria-label="Kategori barang">
          {CATEGORY_FILTERS.map(key => <button key={key} type="button" aria-pressed={category === key} onClick={() => setCategory(key)}>{key === 'semua' ? 'Semua kategori' : CATEGORY_LABELS[key]}</button>)}
        </nav>
        <div className="mt-2 flex w-full gap-2">
          {STATUS_FILTERS.map((key) => (
            <button
              key={key}
              type="button"
              aria-pressed={status === key}
              onClick={() => setStatus(key)}
              className={chipClass(status === key)}
            >
              {key !== "semua" && (
                <Icon3D
                  name={key}
                  size={16}
                  className="rounded-full border-0 bg-transparent shadow-none"
                />
              )}
              <span>{STATUS_LABELS[key]}</span>
            </button>
          ))}
        </div>
      </header>

      <div className="catalog-toolbar">
        <div><h2>Etalase pasar</h2><p>{filtered.length} barang</p></div>
        <div
          role="group"
          aria-label="Mode tampilan"
          className="toggle-glass relative grid w-36 grid-cols-2 rounded-full p-1"
        >
          <div
            aria-hidden="true"
            className="toggle-pill-active absolute bottom-1 left-1 top-1 w-[calc(50%-0.25rem)] rounded-full"
            style={{
              transform: mode === "bubble" ? "translate3d(0, 0, 0)" : "translate3d(100%, 0, 0)",
            }}
          />
          <button
            type="button"
            aria-pressed={mode === "bubble"}
            onClick={() => setMode("bubble")}
            className={`relative z-10 min-h-10 rounded-full text-[13px] font-semibold ${
              mode === "bubble" ? "text-white" : "text-[#606f65]"
            }`}
          >
            Bubble
          </button>
          <button
            type="button"
            aria-pressed={mode === "list"}
            onClick={() => setMode("list")}
            className={`relative z-10 min-h-10 rounded-full text-[13px] font-semibold ${
              mode === "list" ? "text-white" : "text-[#606f65]"
            }`}
          >
            Daftar
          </button>
        </div>
      </div>

      <main className="relative min-h-0 flex-1 overflow-hidden">
        {mode === "bubble" ? (
          <BubbleCanvas items={filtered} onOpen={setDetailId} />
        ) : (
          <ul className="absolute inset-0 overflow-y-auto list-surface">
            {listRows.length === 0 ? (
              <li className="empty-state text-sm">
                Tidak ada item yang cocok dengan pencarian atau filter.
              </li>
            ) : (
              listRows.map((view) => (
                <li key={view.id} className="product-line">
                  <button
                    type="button"
                    onClick={() => openListRow(view.id)}
                    className={`tap-row flex min-w-0 flex-1 items-center gap-3 px-2 py-2 text-left ${
                      tappedRowId === view.id ? "is-tapped" : ""
                    }`}
                  >
                    <ItemThumb view={view} className="h-11 w-11 text-sm" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px] font-semibold text-[#19271f]">
                        {view.name}
                      </span>
                      <span className="block truncate text-xs tabular-nums text-[#606f65]">
                        {formatPriceUnit(view.price, view.unit)}
                      </span>
                      <small className={STATUS[view.status].diffTextClass}>Harga {STATUS_LABELS[view.status].toLowerCase()}</small>
                    </span>
                  </button>
                  <button type="button" className="quick-add" aria-label={`Tambah 1 ${view.unit} ${view.name}`} onClick={() => addToCart(view, 1, "")}>+</button>
                </li>
              ))
            )}
          </ul>
        )}
      </main>

      {cart.length > 0 && <footer className="cart-dock">
        <button type="button" onClick={() => setCartOpen(true)} aria-label="Lihat isi keranjang">
          <small>{cart.length} baris belanja · Lihat keranjang</small><strong>Rp{formatRupiah(cartTotal)}</strong>
        </button>
        <button type="button" className="pay-cta" onClick={openCheckout}>Bayar</button>
      </footer>}

      {detail && (
        <DetailPop
          view={detail}
          canEdit={canSessionEdit(session)}
          onClose={() => setDetailId(null)}
          onAdd={addToCart}
        />
      )}
      {cartOpen && (
        <CartPanel
          cart={cart}
          canEdit={canSessionEdit(session)}
          onQty={(key, qty) =>
            setCart((prev) =>
              prev.map((item) => (item.key === key ? { ...item, qty } : item))
            )
          }
          onEditItem={editCartItem}
          onRemove={(key) =>
            setCart((prev) => prev.filter((item) => item.key !== key))
          }
          onClose={() => setCartOpen(false)}
          onCheckout={openCheckout}
        />
      )}
      {checkoutOpen && session && (
        <CheckoutPanel
          cart={cart}
          account={session.waNumber}
          maskedWa={session.maskedWa}
          total={cartTotal}
          onClose={() => setCheckoutOpen(false)}
          onPaid={handlePaid}
        />
      )}
      {loginOpen && (
        <LoginPop
          onClose={() => {
            setLoginOpen(false);
            setPendingCheckout(false);
          }}
          onSuccess={handleLoginSuccess}
        />
      )}
      {accountOpen && session && profile && (
        <AccountPop
          session={session}
          profile={profile}
          receipts={receipts}
          onProfileChange={setProfile}
          onClose={() => setAccountOpen(false)}
          onOpenReceipt={(receipt) => {
            setAccountOpen(false);
            setActiveReceipt(receipt);
          }}
          onLogout={handleLogout}
        />
      )}
      {activeReceipt && (
        <ReceiptScreen
          receipt={activeReceipt}
          onClose={() => setActiveReceipt(null)}
        />
      )}
    </div>
  );
}
