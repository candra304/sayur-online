import { useEffect, useMemo, useRef, useState } from "react";
import { AccountPop, LoginPop, ReceiptScreen } from "./AuthPanels";
import { loadAccountProfile, type AccountProfile } from "./account";
import { BubbleCanvas, BubbleDefs } from "./Bubble";
import { CartPanel, CheckoutPanel, DetailPop } from "./Panels";
import {
  CATEGORY_LABELS,
  formatChange,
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
  OrderItemPayload,
  OrderPayload,
  PaymentMethod,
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
  generateReceiptNo,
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
  const [mode, setMode] = useState<ViewMode>("bubble");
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
  const [catMenuOpen, setCatMenuOpen] = useState(false);
  const catMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    saveCart(cart);
  }, [cart]);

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

  useEffect(() => {
    if (!catMenuOpen) return;
    const onPointerDown = (event: MouseEvent | TouchEvent) => {
      if (
        catMenuRef.current &&
        !catMenuRef.current.contains(event.target as Node)
      ) {
        setCatMenuOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setCatMenuOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("touchstart", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("touchstart", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [catMenuOpen]);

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

  const handlePaid = async (
    method: PaymentMethod,
    processedItems: OrderItemPayload[]
  ) => {
    if (!session) {
      setCheckoutOpen(false);
      setPendingCheckout(true);
      setLoginOpen(true);
      return;
    }
    const now = new Date();
    const receiptNo = generateReceiptNo(now);
    const orderId = `ORD-${now.getTime()}`;
    const orderPayload: OrderPayload = {
      order_id: orderId,
      customer_wa: session.waNumber,
      items: processedItems,
      payment_method: method,
      total: cartTotal,
      receipt_no: receiptNo,
      created_at: now.toISOString(),
      status: "paid_preview",
    };

    const deskStatus = await submitOrderToDesk(orderPayload, session.token);
    enqueueDeskOrder(orderPayload, deskStatus);

    const receipt: ReceiptRecord = {
      order_id: orderId,
      receipt_no: receiptNo,
      created_at: now.toISOString(),
      customer_wa: session.waNumber,
      masked_wa: session.maskedWa,
      payment_method: method,
      total: cartTotal,
      items: processedItems,
      payment_status: "LUNAS (simulasi preview)",
      desk_status: deskStatus,
    };
    saveReceiptForWa(session.waNumber, receipt);
    setReceipts(loadReceiptsForWa(session.waNumber));
    setCart([]);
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

  const today = new Date().toLocaleDateString("id-ID", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  return (
    <div className="flex h-full flex-col overflow-hidden bg-[#DCEBC7] text-lime-950">
      <BubbleDefs />
      <header className="relative z-30 border-b border-lime-900/10 bg-[#DCEBC7] px-3 pb-2 pt-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <img src={optimizedImage("/icons/logo-sayur-online.png")} alt="Logo Sayur Online" width={167} height={192} fetchPriority="high" decoding="async" className="h-[64px] w-auto shrink-0 object-contain" draggable={false} />
            <div className="min-w-0">
              <h1 className="sr-only">Sayur Online</h1>
              <p className="flex items-center gap-1 text-[11px] font-medium leading-tight text-lime-800">
                <Icon3D name="kalender" size={18} className="shrink-0 rounded-md border-0 bg-transparent shadow-none" />
                <span>Pontianak · {today}</span>
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => (session ? setAccountOpen(true) : setLoginOpen(true))}
              className="inline-flex min-h-[46px] max-w-[160px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-lime-900/12 bg-[#E6EFE0] px-3 py-2 text-[12px] font-semibold text-lime-950 active:bg-lime-200/70"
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
              className="relative inline-flex min-h-[46px] min-w-[46px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-lime-900/12 bg-[#E6EFE0] px-2 py-1.5 text-[12px] font-semibold text-lime-900 active:bg-lime-200/70"
            >
              <img
                src={optimizedImage("/icons/keranjang-oren.png")}
                alt=""
                width={168}
                height={112}
                fetchPriority="high"
                decoding="async"
                className="h-auto w-16 shrink-0 object-contain"
                draggable={false}
              />
              <span className="hidden min-[440px]:inline">Keranjang</span>
              {cart.length > 0 ? (
                <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-lime-700 px-1 text-[10px] font-semibold tabular-nums text-white">
                  {cart.length}
                </span>
              ) : null}
            </button>
          </div>
        </div>

        <div className="mt-2 flex items-center gap-2">
          <div ref={catMenuRef} className="relative shrink-0">
            <button
              type="button"
              aria-haspopup="listbox"
              aria-expanded={catMenuOpen}
              onClick={() => setCatMenuOpen((open) => !open)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-lime-900/15 bg-white px-3 text-[11px] font-semibold text-lime-950 shadow-sm active:bg-lime-50"
            >
              <span>
                Kategori: {category === "semua" ? "Semua" : CATEGORY_LABELS[category]}
              </span>
              <svg
                viewBox="0 0 16 16"
                className={`h-3.5 w-3.5 shrink-0 text-lime-800 transition-transform duration-150 ${
                  catMenuOpen ? "rotate-180" : ""
                }`}
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="m4 6 4 4 4-4" />
              </svg>
            </button>

            {catMenuOpen ? (
              <ul
                role="listbox"
                aria-label="Pilih kategori"
                className="dropdown-spring absolute left-0 top-[calc(100%+6px)] z-40 w-44 overflow-hidden rounded-xl border border-lime-900/12 bg-white p-1 shadow-[0_8px_20px_rgba(0,0,0,0.08)]"
              >
                {CATEGORY_FILTERS.map((key) => {
                  const active = category === key;
                  return (
                    <li key={key} role="option" aria-selected={active}>
                      <button
                        type="button"
                        onClick={() => {
                          setCategory(key);
                          setCatMenuOpen(false);
                        }}
                        className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-medium transition-colors ${
                          active
                            ? "bg-lime-500/20 font-semibold text-lime-950"
                            : "text-lime-900 hover:bg-lime-50"
                        }`}
                      >
                        <span>{key === "semua" ? "Semua" : CATEGORY_LABELS[key]}</span>
                        {active ? (
                          <span className="h-2 w-2 rounded-full bg-lime-700" aria-hidden="true" />
                        ) : null}
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : null}
          </div>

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
              placeholder="Cari item"
              className="h-10 w-full min-w-0 rounded-xl border border-lime-900/15 bg-white pl-8 pr-3 text-[12px] text-lime-950 outline-none placeholder:text-lime-700/60 focus:border-lime-600"
            />
          </label>
        </div>

        <div className="mt-1.5 flex w-full items-center gap-1.5">
          {STATUS_FILTERS.map((key) => (
            <button
              key={key}
              type="button"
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

      <main className="relative min-h-0 flex-1 overflow-hidden">
        {mode === "bubble" ? (
          <BubbleCanvas items={filtered} onOpen={setDetailId} />
        ) : (
          <ul className="absolute inset-0 divide-y divide-lime-900/10 overflow-y-auto bg-white">
            {listRows.length === 0 ? (
              <li className="px-4 py-8 text-center text-sm font-medium text-lime-800">
                Tidak ada item yang cocok dengan pencarian atau filter.
              </li>
            ) : (
              listRows.map((view) => (
                <li key={view.id}>
                  <button
                    type="button"
                    onClick={() => openListRow(view.id)}
                    className={`tap-row flex w-full items-center gap-3 px-4 py-3 text-left ${
                      tappedRowId === view.id ? "is-tapped" : ""
                    }`}
                  >
                    <ItemThumb view={view} className="h-11 w-11 text-sm" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-lime-950">
                        {view.name}
                      </span>
                      <span className="block truncate text-[11px] font-medium tabular-nums text-lime-800">
                        {CATEGORY_LABELS[view.category]} · {formatPriceUnit(view.price, view.unit)}
                      </span>
                    </span>
                    <span
                      className={`shrink-0 text-right text-xs font-semibold tabular-nums ${STATUS[view.status].diffTextClass}`}
                    >
                      {formatChange(view)}
                    </span>
                  </button>
                </li>
              ))
            )}
          </ul>
        )}
      </main>

      <div className="flex shrink-0 justify-center px-3 pb-[max(0.625rem,env(safe-area-inset-bottom))] pt-2">
        <div
          role="group"
          aria-label="Mode tampilan"
          className="toggle-glass relative grid w-48 grid-cols-2 rounded-full p-1"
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
            className={`relative z-10 rounded-full py-1.5 text-xs font-semibold ${
              mode === "bubble" ? "text-lime-950" : "text-lime-800"
            }`}
          >
            Bubble
          </button>
          <button
            type="button"
            aria-pressed={mode === "list"}
            onClick={() => setMode("list")}
            className={`relative z-10 rounded-full py-1.5 text-xs font-semibold ${
              mode === "list" ? "text-lime-950" : "text-lime-800"
            }`}
          >
            List
          </button>
        </div>
      </div>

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
          onCheckout={() => {
            setCartOpen(false);
            if (!session) {
              setPendingCheckout(true);
              setLoginOpen(true);
            } else {
              setCheckoutOpen(true);
            }
          }}
        />
      )}
      {checkoutOpen && session && (
        <CheckoutPanel
          cart={cart}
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
