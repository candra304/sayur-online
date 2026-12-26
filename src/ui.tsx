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
    ring: "#287347",
    badgeClass: "border border-[#c6dfce] bg-[#edf6ef] text-[#175538]",
    label: "Naik",
    diffTextClass: "text-[#175538]",
    bubbleFill: "#edf6ef",
    gradFrom: "#e5f3e8",
    gradTo: "#bfdcc7",
    fallbackTextFill: "#175538",
  },
  turun: {
    ring: "#ae4444",
    badgeClass: "border border-[#eccdcd] bg-[#fcf1f1] text-[#893333]",
    label: "Turun",
    diffTextClass: "text-[#893333]",
    bubbleFill: "#fcf1f1",
    gradFrom: "#f9e8e8",
    gradTo: "#eac4c4",
    fallbackTextFill: "#893333",
  },
  stabil: {
    ring: "#627286",
    badgeClass: "border border-[#d4dce4] bg-[#f1f4f7] text-[#475569]",
    label: "Stabil",
    diffTextClass: "text-[#475569]",
    bubbleFill: "#f1f4f7",
    gradFrom: "#eaf0f5",
    gradTo: "#cbd5df",
    fallbackTextFill: "#475569",
  },
};

/** Kelas chip filter: aktif lime pekat, tidak aktif putih datar. */
export function chipClass(active: boolean): string {
  const base =
    "inline-flex min-h-[36px] flex-1 items-center justify-center gap-1.5 rounded-full border px-3 text-[12px] font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#175538]";
  return active
    ? `${base} border-[#175538] bg-[#175538] text-white`
    : `${base} border-[#dbe3dc] bg-white text-[#526258] hover:bg-[#f4f7f4]`;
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
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-[10px] border border-[#dbe3dc]/60 bg-white shadow-none ${className}`}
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
    boxShadow: `0 0 0 2px ${ring}, 0 0 0 5px color-mix(in srgb, ${ring} 12%, transparent)`,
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
        className={`rounded-full bg-[#f2f5f2] object-cover ${className ?? "h-12 w-12"}`}
      />
    );
  }
  return (
    <div
      style={style}
      className={`flex items-center justify-center rounded-full bg-[#f2f5f2] bg-gradient-to-br font-extrabold ${
        view.status === "naik"
          ? "from-lime-200 via-lime-400 to-lime-600"
          : view.status === "turun"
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

  const btn = `lime-btn inline-flex shrink-0 items-center justify-center rounded-[10px] ${compact ? "h-[32px] w-[32px]" : "h-[40px] w-[40px]"}`;
  const inputCls = `min-w-0 rounded-[12px] border border-[#dbe3dc] bg-white text-center font-semibold tabular-nums text-[#19271f] focus:border-[#175538] focus:outline-none focus:ring-2 focus:ring-[#175538]/15 ${compact ? "h-[32px] w-[56px] text-[13px]" : "h-[40px] w-[72px] text-[14px]"}`;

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
      <span className={`shrink-0 text-[#606f65] ${compact ? "text-[11px]" : "text-[12px]"}`}>
        {unit}
      </span>
      <button type="button" aria-label="Tambah jumlah" onClick={step(1)} className={btn}>
        +
      </button>
    </div>
  );
}
