import { useEffect, useState } from "react";
import type { RefObject } from "react";
import type { ChangeStatus, Unit } from "./types";
import { optimizedImage } from "./images";

/** Gaya per status: ring, badge, teks diff, warna teks bubble, gradasi fallback. */
export type StatusStyle = {
  ring: string;
  badgeClass: string;
  label: string;
  diffTextClass: string;
  bubbleFill: string;
  gradFrom: string;
  gradTo: string;
  fallbackTextFill: string;
};

export const STATUS: Record<ChangeStatus, StatusStyle> = {
  naik: {
    ring: "#4D7C0F",
    badgeClass: "border border-lime-700/30 bg-lime-400/40 text-lime-900",
    label: "Naik",
    diffTextClass: "text-lime-800",
    bubbleFill: "#D9F99D",
    gradFrom: "#ECFCCB",
    gradTo: "#84CC16",
    fallbackTextFill: "#1a2e05",
  },
  turun: {
    ring: "#DC2626",
    badgeClass: "border border-red-600/30 bg-red-500/20 text-red-800",
    label: "Turun",
    diffTextClass: "text-red-700",
    bubbleFill: "#FECACA",
    gradFrom: "#FEE2E2",
    gradTo: "#DC2626",
    fallbackTextFill: "#450a0a",
  },
  stabil: {
    ring: "#64748B",
    badgeClass: "border border-slate-500/30 bg-slate-400/30 text-slate-700",
    label: "Stabil",
    diffTextClass: "text-slate-600",
    bubbleFill: "#E2E8F0",
    gradFrom: "#F1F5F9",
    gradTo: "#94A3B8",
    fallbackTextFill: "#0f172a",
  },
};

/** Kelas chip filter: aktif lime pekat, tidak aktif putih datar. */
export function chipClass(active: boolean): string {
  return active
    ? "inline-flex flex-1 items-center justify-center gap-1 rounded-full bg-lime-600 px-2 py-1.5 text-[11px] font-semibold text-white"
    : "inline-flex flex-1 items-center justify-center gap-1 rounded-full border border-lime-900/12 bg-white px-2 py-1.5 text-[11px] font-medium text-lime-900";
}

/** Inisial nama untuk fallback gambar, contoh "Cabai Rawit" -> "CR". */
export function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  return parts
    .slice(0, 2)
    .map((p) => p.charAt(0).toUpperCase())
    .join("");
}

/** Ikon 3D UI di dalam wadah kaca putih/lime radius besar agar latar menyatu. */
export function Icon3D({
  name,
  alt = "",
  size = 24,
  className = "",
  imgClassName = "",
}: {
  name: string;
  alt?: string;
  size?: number;
  className?: string;
  imgClassName?: string;
}) {
  return (
    <span
      style={{ width: size, height: size }}
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-xl border border-lime-700/15 bg-white/85 shadow-sm ${className}`}
    >
      <img
        src={optimizedImage(`/icons/${name}.png`)}
        alt={alt}
        width={size}
        height={size}
        decoding="async"
        className={`h-full w-full object-contain ${imgClassName}`}
        draggable={false}
      />
    </span>
  );
}

/** Ikon pensil SVG kecil untuk tombol edit baris di keranjang. */
export function PencilIcon({ className = "h-3.5 w-3.5" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z" />
    </svg>
  );
}

/** Gambar bulat kecil untuk list view, detail, dan keranjang. */
export function ItemThumb({
  view,
  className,
  large = false,
}: {
  view: { name: string; image: string; status: ChangeStatus };
  className?: string;
  /** Pop detail memakai varian 448px yang sudah di-prefetch di belakang. */
  large?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const ring = STATUS[view.status].ring;
  const style = {
    boxShadow: `0 0 0 2px ${ring}, 0 0 0 5px ${ring}26`,
  };
  if (view.image && !failed) {
    return (
      <img
        src={optimizedImage(view.image, large)}
        alt={view.name}
        width={large ? 448 : 256}
        height={large ? 448 : 256}
        loading={large ? "eager" : "lazy"}
        decoding="async"
        onError={() => setFailed(true)}
        style={style}
        className={`rounded-full bg-[#DCEBC7] object-cover ${className ?? "h-12 w-12"}`}
      />
    );
  }
  return (
    <div
      style={style}
      className={`flex items-center justify-center rounded-full bg-gradient-to-br font-extrabold ${
        STATUS[view.status].gradTo === "#84CC16"
          ? "from-lime-200 via-lime-400 to-lime-600"
          : STATUS[view.status].ring === "#DC2626"
            ? "from-red-200 via-red-400 to-red-600"
            : "from-slate-200 via-slate-300 to-slate-500"
      } ${className ?? "h-12 w-12"}`}
    >
      <span style={{ color: STATUS[view.status].fallbackTextFill }}>
        {initials(view.name)}
      </span>
    </div>
  );
}

/** Format angka jumlah ke teks Indonesia (koma untuk desimal), contoh 2.5 -> "2,5". */
export function formatQtyNumber(qty: number): string {
  return new Intl.NumberFormat("id-ID", {
    maximumFractionDigits: 2,
  }).format(qty);
}

/** Label jumlah sesuai satuan item, contoh "2,5 ons", "1 pack". */
export function formatQty(qty: number, unit: Unit): string {
  return `${formatQtyNumber(qty)} ${unit}`;
}

/** Satuan yang boleh menerima angka desimal saat diketik manual. */
export function allowsDecimal(unit: Unit): boolean {
  return unit === "ons" || unit === "liter";
}

/** Parsing input jumlah manual (dukung koma atau titik desimal). */
function parseQtyInput(raw: string, unit: Unit): number | null {
  const cleaned = raw.trim().replace(",", ".");
  if (!cleaned) return null;
  if (!/^\d+(\.\d+)?$/.test(cleaned)) return null;
  const num = Number(cleaned);
  if (!Number.isFinite(num) || num <= 0) return null;
  if (!allowsDecimal(unit) && !Number.isInteger(num)) return null;
  return Math.round(num * 100) / 100;
}

/** Stepper jumlah: tombol -/+ serta ketik manual (tanpa autofocus). */
export function QtyStepper({
  qty,
  unit,
  onChange,
  compact,
  inputRef,
}: {
  qty: number;
  unit: Unit;
  onChange: (next: number) => void;
  compact?: boolean;
  inputRef?: RefObject<HTMLInputElement>;
}) {
  const decimal = allowsDecimal(unit);
  const [text, setText] = useState(() => formatQtyNumber(qty));

  useEffect(() => {
    setText(formatQtyNumber(qty));
  }, [qty]);

  const step = (delta: number) => () => {
    const next = Math.max(decimal ? 0.5 : 1, Math.round((qty + delta) * 100) / 100);
    onChange(next);
  };

  const handleChange = (value: string) => {
    setText(value);
    const parsed = parseQtyInput(value, unit);
    if (parsed !== null) {
      onChange(parsed);
    }
  };

  const handleBlur = () => {
    const parsed = parseQtyInput(text, unit);
    if (parsed !== null) {
      onChange(parsed);
      setText(formatQtyNumber(parsed));
    } else {
      setText(formatQtyNumber(qty));
    }
  };

  const btn = compact ? "lime-btn h-7 w-7 text-sm" : "lime-btn h-9 w-9 text-base";
  const inputCls = compact
    ? "h-7 w-14 rounded-lg border border-lime-700/25 bg-white/90 px-1.5 text-center text-xs font-bold text-lime-950 outline-none focus:border-lime-600"
    : "h-9 w-20 rounded-xl border border-lime-700/25 bg-white/90 px-2 text-center text-sm font-bold text-lime-950 outline-none focus:border-lime-600";

  return (
    <div className="flex items-center gap-1.5">
      <button type="button" aria-label="Kurangi jumlah" onClick={step(-1)} className={btn}>
        −
      </button>
      <input
        ref={inputRef}
        type="text"
        inputMode={decimal ? "decimal" : "numeric"}
        aria-label={`Jumlah dalam ${unit}`}
        value={text}
        onChange={(event) => handleChange(event.target.value)}
        onBlur={handleBlur}
        className={inputCls}
      />
      <span className={compact ? "text-[11px] font-bold text-lime-800" : "text-xs font-bold text-lime-800"}>
        {unit}
      </span>
      <button type="button" aria-label="Tambah jumlah" onClick={step(1)} className={btn}>
        +
      </button>
    </div>
  );
}
