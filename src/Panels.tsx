import { useRef, useState } from "react";
import {
  diffOf,
  formatChange,
  formatPriceUnit,
  formatRupiah,
  percentOf,
  statusOf,
} from "./data";
import type { CartItem, Unit, VegetableView } from "./types";
import { Icon3D, ItemThumb, PencilIcon, QtyStepper, STATUS } from "./ui";
export { CheckoutPanel } from "./QrisCheckout";

/** Pop detail: full-screen/sheet responsif 412px, isi scroll aman keyboard, tombol sticky bawah. */
export function DetailPop({
  view,
  canEdit = false,
  onClose,
  onAdd,
}: {
  view: VegetableView;
  canEdit?: boolean;
  onClose: () => void;
  onAdd: (view: VegetableView, qty: number, request: string) => void;
}) {
  const hasUnitChoice =
    view.category === "sayuran" &&
    view.altUnit !== undefined &&
    view.altPrice !== undefined;
  const [selectedUnit, setSelectedUnit] = useState<Unit>(view.unit);
  const [qty, setQty] = useState(1);
  const [request, setRequest] = useState("");
  const qtyInputRef = useRef<HTMLInputElement | null>(null);
  const activeView: VegetableView =
    hasUnitChoice && selectedUnit === view.altUnit && view.altPrice !== undefined
      ? (() => {
          const next = {
            ...view,
            unit: view.altUnit,
            price: view.altPrice,
            prevPrice: view.altPrevPrice ?? view.altPrice,
          };
          return {
            ...next,
            diff: diffOf(next),
            percent: percentOf(next),
            status: statusOf(next),
          };
        })()
      : view;
  const style = STATUS[activeView.status];
  const unitOptions: Unit[] = hasUnitChoice && view.altUnit
    ? [view.unit, view.altUnit]
    : [view.unit];
  const unitOptionLabel = (unit: Unit) =>
    unit === "ons" ? "Timbang (ons)" : `Satuan (${unit})`;
  const focusQtyEdit = () => {
    const el = qtyInputRef.current;
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    el.focus();
    el.select();
  };
  const add = () => {
    onAdd(activeView, qty, request.trim());
    onClose();
  };
  return (
    <div className="fixed inset-0 z-50 flex flex-col" role="dialog" aria-modal="true">
      <button
        type="button"
        aria-label="Tutup"
        onClick={onClose}
        className="absolute inset-0 bg-lime-950/20"
      />
      <div className="pop-spring relative flex h-[100dvh] max-h-[100dvh] w-full flex-col bg-white">
        <div className="flex shrink-0 items-center justify-between border-b border-lime-800/10 px-4 py-3">
          <div className="flex items-center gap-2">
            <Icon3D
              name={activeView.status === "naik" ? "naik" : activeView.status === "turun" ? "turun" : "stabil"}
              size={28}
            />
            <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${style.badgeClass}`}>
              {style.label}
            </span>
          </div>
          <button type="button" onClick={onClose} className="lime-btn px-4 py-1.5 text-sm">
            Tutup
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 pb-6 pt-5">
          <div className="mx-auto flex max-w-md flex-col">
            <div className="relative mx-auto h-40 w-40">
              <ItemThumb view={activeView} large className="h-40 w-40 text-2xl" />
              {canEdit ? (
                <button
                  type="button"
                  aria-label="Edit jumlah manual"
                  onClick={focusQtyEdit}
                  className="absolute right-0 top-0 flex h-8 w-8 items-center justify-center rounded-full border border-lime-700/25 bg-lime-300 text-lime-950 shadow-md active:scale-95 active:bg-lime-400"
                >
                  <PencilIcon className="h-4 w-4" />
                </button>
              ) : null}
            </div>
            <h2 className="mt-4 text-center text-xl font-extrabold text-lime-950">
              {activeView.name}
            </h2>
            <p className="mt-1 text-center text-lg font-extrabold text-lime-900">
              {formatPriceUnit(activeView.price, activeView.unit)}
            </p>
            <div className="mt-2 flex justify-center">
              <span
                className={`rounded-full border border-lime-700/20 bg-white/80 px-3 py-1 text-xs font-bold ${style.diffTextClass}`}
              >
                {formatChange(activeView)}
              </span>
            </div>

            <div className="mt-5 rounded-2xl border border-lime-700/15 bg-white/75 p-4">
              {hasUnitChoice ? (
                <div className="mb-4">
                  <p className="text-xs font-bold text-lime-800">Pilih satuan</p>
                  <div
                    role="group"
                    aria-label="Pilih satuan pembelian"
                    className="mt-2 grid grid-cols-2 gap-2"
                  >
                    {unitOptions.map((unit) => {
                      const active = selectedUnit === unit;
                      return (
                        <button
                          key={unit}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setSelectedUnit(unit)}
                          className={`rounded-xl border px-3 py-2 text-xs font-bold transition-colors ${
                            active
                              ? "border-lime-600 bg-lime-300/70 text-lime-950"
                              : "border-lime-700/20 bg-white text-lime-800 active:bg-lime-50"
                          }`}
                        >
                          {unitOptionLabel(unit)}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : null}
              <p className="text-xs font-bold text-lime-800">
                Jumlah ({activeView.unit})
              </p>
              <div className="mt-2">
                <QtyStepper
                  qty={qty}
                  unit={activeView.unit}
                  onChange={setQty}
                  inputRef={qtyInputRef}
                />
              </div>
              <label className="mt-4 block text-xs font-bold text-lime-800">
                Request
                <textarea
                  value={request}
                  onChange={(event) => setRequest(event.target.value)}
                  rows={2}
                  placeholder="Contoh: potong dadu, tanpa kulit, yang segar"
                  className="mt-1 w-full resize-none rounded-xl border border-lime-700/20 bg-white/90 px-3 py-2 text-sm text-lime-950 outline-none placeholder:text-lime-700/60 focus:border-lime-600"
                />
              </label>
            </div>
          </div>
        </div>

        <div className="shrink-0 border-t border-lime-900/10 bg-white px-4 pb-[max(0.875rem,env(safe-area-inset-bottom))] pt-3">
          <div className="mx-auto flex max-w-md items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold text-lime-800">Subtotal</p>
              <p className="truncate text-base font-extrabold text-lime-950">
                Rp{formatRupiah(activeView.price * qty)}
              </p>
            </div>
            <button
              type="button"
              onClick={add}
              className="lime-btn shrink-0 px-5 py-2.5 text-sm"
            >
              Tambah ke Keranjang
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Pop custom glass untuk edit manual baris keranjang (jumlah + request). */
function EditCartItemPop({
  item,
  onSave,
  onCancel,
}: {
  item: CartItem;
  onSave: (key: string, qty: number, request: string) => void;
  onCancel: () => void;
}) {
  const [qty, setQty] = useState(item.qty);
  const [request, setRequest] = useState(item.request);
  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center sm:items-center" role="dialog" aria-modal="true">
      <button
        type="button"
        aria-label="Batal"
        onClick={onCancel}
        className="absolute inset-0 bg-lime-950/20"
      />
      <div className="glass-panel pop-spring relative max-h-[90dvh] w-full overflow-y-auto p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:max-w-md">
        <div className="flex items-center justify-between gap-2">
          <h3 className="truncate text-base font-extrabold text-lime-950">
            Edit {item.name}
          </h3>
          <button
            type="button"
            onClick={onCancel}
            className="rounded-xl border border-lime-800/20 bg-white/75 px-3 py-1 text-xs font-bold text-lime-900"
          >
            Batal
          </button>
        </div>
        <p className="mt-1 text-xs font-semibold text-lime-800">
          {formatPriceUnit(item.price, item.unit)}
        </p>
        <div className="mt-4">
          <p className="text-xs font-bold text-lime-800">Jumlah ({item.unit})</p>
          <div className="mt-2">
            <QtyStepper qty={qty} unit={item.unit} onChange={setQty} />
          </div>
        </div>
        <label className="mt-4 block text-xs font-bold text-lime-800">
          Request
          <textarea
            value={request}
            onChange={(event) => setRequest(event.target.value)}
            rows={2}
            placeholder="Catatan khusus untuk item ini"
            className="mt-1 w-full resize-none rounded-xl border border-lime-700/20 bg-white/90 px-3 py-2 text-sm text-lime-950 outline-none placeholder:text-lime-700/60 focus:border-lime-600"
          />
        </label>
        <p className="mt-3 text-sm font-extrabold text-lime-950">
          Subtotal: Rp{formatRupiah(item.price * qty)}
        </p>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-xl border border-lime-800/20 bg-white/80 px-4 py-2.5 text-sm font-bold text-lime-900"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={() => onSave(item.key, qty, request.trim())}
            className="lime-btn px-4 py-2.5 text-sm"
          >
            Simpan
          </button>
        </div>
      </div>
    </div>
  );
}

/** Panel keranjang: daftar baris belanja dengan tombol pensil edit, subtotal, checkout. */
export function CartPanel({
  cart,
  canEdit = false,
  onQty,
  onEditItem,
  onRemove,
  onClose,
  onCheckout,
}: {
  cart: CartItem[];
  canEdit?: boolean;
  onQty: (key: string, qty: number) => void;
  onEditItem: (key: string, qty: number, request: string) => void;
  onRemove: (key: string) => void;
  onClose: () => void;
  onCheckout: () => void;
}) {
  const [editing, setEditing] = useState<CartItem | null>(null);
  const total = cart.reduce((sum, item) => sum + item.price * item.qty, 0);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true">
      <button
        type="button"
        aria-label="Tutup"
        onClick={onClose}
        className="absolute inset-0 bg-lime-950/20"
      />
      <div className="glass-panel pop-spring relative flex max-h-[86dvh] w-full flex-col sm:max-w-md">
        <div className="flex items-center justify-between border-b border-lime-800/15 px-4 py-2">
          <div className="flex items-center gap-2">
            <Icon3D name="keranjang" size={26} imgClassName="icon-lime-strong" />
            <h2 className="text-base font-extrabold text-lime-950">Keranjang</h2>
          </div>
          <button type="button" onClick={onClose} className="lime-btn px-3 py-1 text-xs">
            Tutup
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-3 py-2">
          {cart.length === 0 ? (
            <p className="py-8 text-center text-sm font-semibold text-lime-800">
              Keranjang masih kosong.
            </p>
          ) : (
            <ul className="space-y-1.5">
              {cart.map((item) => (
                <li key={item.key} className="rounded-xl border border-lime-800/15 bg-white/75 p-2">
                  <div className="flex items-start gap-2">
                    <div className="relative shrink-0">
                      <ItemThumb
                        view={{ name: item.name, image: item.image, status: "stabil" }}
                        className="h-10 w-10 text-xs"
                      />
                      {canEdit ? (
                        <button
                          type="button"
                          aria-label={`Edit ${item.name}`}
                          onClick={() => setEditing(item)}
                          className="absolute -bottom-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full border border-lime-700/25 bg-lime-300 text-lime-950 shadow-sm active:bg-lime-400"
                        >
                          <PencilIcon className="h-3 w-3" />
                        </button>
                      ) : null}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold leading-tight text-lime-950">{item.name}</p>
                          <p className="text-[11px] font-semibold leading-tight text-lime-800">
                            {formatPriceUnit(item.price, item.unit)}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => onRemove(item.key)}
                          className="shrink-0 rounded-lg border border-red-600/30 px-2 py-1 text-[11px] font-bold text-red-700 active:bg-red-500/10"
                        >
                          Hapus
                        </button>
                      </div>
                      {item.request ? (
                        <p className="mt-0.5 text-[11px] italic leading-tight text-lime-700">
                          Request: {item.request}
                        </p>
                      ) : null}
                      <div className="mt-1.5 flex items-center justify-between gap-2">
                        <QtyStepper
                          compact
                          qty={item.qty}
                          unit={item.unit}
                          onChange={(qty) => onQty(item.key, qty)}
                        />
                        <span className="text-sm font-extrabold text-lime-950">
                          Rp{formatRupiah(item.price * item.qty)}
                        </span>
                      </div>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
        {cart.length > 0 ? (
          <div className="flex items-center justify-between gap-3 border-t border-lime-800/15 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2.5">
            <span className="text-sm font-extrabold text-lime-950">
              Total: Rp{formatRupiah(total)}
            </span>
            <button
              type="button"
              onClick={onCheckout}
              className="rounded-xl bg-lime-700 px-4 py-2 text-sm font-bold text-white active:bg-lime-800"
            >
              Checkout
            </button>
          </div>
        ) : null}
      </div>
      {canEdit && editing && (
        <EditCartItemPop
          item={editing}
          onCancel={() => setEditing(null)}
          onSave={(key, qty, request) => {
            onEditItem(key, qty, request);
            setEditing(null);
          }}
        />
      )}
    </div>
  );
}
