import { useState } from "react";
import { formatRupiah } from "./data";
import type { AuthSession, ReceiptRecord } from "./types";
import { formatQtyNumber, Icon3D } from "./ui";
import {
  normalizeIndonesianWa,
  paymentMethodLabel,
  requestWhatsappOtp,
  verifyWhatsappOtp,
} from "./v6";

/** Pop custom glass lime 2 langkah untuk login nomor WA + OTP 6 digit. */
export function LoginPop({
  onClose,
  onSuccess,
}: {
  onClose: () => void;
  onSuccess: (session: AuthSession) => void;
}) {
  const [step, setStep] = useState<"wa" | "otp">("wa");
  const [rawWa, setRawWa] = useState("");
  const [normalizedWa, setNormalizedWa] = useState("");
  const [otp, setOtp] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(false);

  const handleRequestOtp = async () => {
    setError("");
    const normalized = normalizeIndonesianWa(rawWa);
    if (!normalized) {
      setError("Nomor WA tidak valid. Gunakan format 08..., 628..., atau +628...");
      return;
    }
    setLoading(true);
    const res = await requestWhatsappOtp(normalized);
    setLoading(false);
    if (!res.ok) {
      setError(res.message);
      return;
    }
    setNormalizedWa(normalized);
    setNotice(res.message);
    setOtp("");
    setStep("otp");
  };

  const handleVerifyOtp = async () => {
    setError("");
    setLoading(true);
    const res = await verifyWhatsappOtp(normalizedWa, otp);
    setLoading(false);
    if (!res.ok || !res.session) {
      setError(res.message);
      return;
    }
    onSuccess(res.session);
  };

  return (
    <div
      className="fixed inset-0 z-[75] flex items-end justify-center sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-label="Masuk dengan WhatsApp"
    >
      <button
        type="button"
        aria-label="Tutup"
        onClick={onClose}
        className="absolute inset-0 bg-lime-950/20"
      />
      <div className="glass-panel pop-spring relative flex max-h-[90dvh] w-full flex-col sm:max-w-md">
        <div className="flex shrink-0 items-center justify-between border-b border-lime-800/15 px-5 py-3">
          <div className="flex items-center gap-2">
            <Icon3D name="aman" size={28} imgClassName="icon-green-vivid" />
            <h2 className="text-base font-extrabold text-lime-950">Masuk WhatsApp</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="lime-btn px-3 py-1.5 text-xs"
          >
            Tutup
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {step === "wa" ? (
            <div>
              <p className="text-xs font-semibold leading-relaxed text-lime-800">
                Masukkan nomor WhatsApp Indonesia untuk masuk dan menyimpan riwayat
                struk belanja Anda.
              </p>
              <label className="mt-4 block text-xs font-bold text-lime-900">
                Nomor WhatsApp
                <input
                  type="tel"
                  inputMode="tel"
                  value={rawWa}
                  onChange={(e) => {
                    setRawWa(e.target.value);
                    if (error) setError("");
                  }}
                  placeholder="Contoh: 081234567890"
                  className="mt-1.5 h-11 w-full rounded-xl border border-lime-700/25 bg-white/90 px-3 text-sm font-semibold text-lime-950 outline-none placeholder:text-lime-700/50 focus:border-lime-600"
                />
              </label>
              <p className="mt-1.5 text-[11px] font-medium text-lime-700">
                Mendukung format 08..., 628..., atau +628... (otomatis ke +62).
              </p>
            </div>
          ) : (
            <div>
              <p className="text-xs font-semibold text-lime-800">
                Verifikasi untuk <span className="font-extrabold text-lime-950">{normalizedWa}</span>
              </p>
              {notice ? (
                <div className="mt-3 rounded-xl border border-lime-700/25 bg-lime-100/80 px-3 py-2.5 text-[11px] font-bold leading-relaxed text-lime-950">
                  {notice}
                </div>
              ) : null}
              <label className="mt-4 block text-xs font-bold text-lime-900">
                Kode OTP 6 digit
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={otp}
                  onChange={(e) => {
                    setOtp(e.target.value.replace(/\D/g, "").slice(0, 6));
                    if (error) setError("");
                  }}
                  placeholder="••••••"
                  className="mt-1.5 h-11 w-full rounded-xl border border-lime-700/25 bg-white/90 px-3 text-center text-lg font-extrabold tracking-[0.35em] text-lime-950 outline-none placeholder:tracking-widest placeholder:text-lime-700/40 focus:border-lime-600"
                />
              </label>
              <div className="mt-3 flex items-center justify-between gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setStep("wa");
                    setError("");
                  }}
                  className="font-bold text-lime-800 underline underline-offset-2"
                >
                  Ganti nomor
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={handleRequestOtp}
                  className="font-bold text-lime-800 underline underline-offset-2 disabled:opacity-50"
                >
                  Kirim ulang kode
                </button>
              </div>
            </div>
          )}

          {error ? (
            <p className="mt-3 rounded-xl border border-red-600/30 bg-red-50 px-3 py-2 text-xs font-bold text-red-700">
              {error}
            </p>
          ) : null}
        </div>

        <div className="shrink-0 border-t border-lime-800/15 px-5 pb-[max(0.875rem,env(safe-area-inset-bottom))] pt-3">
          {step === "wa" ? (
            <button
              type="button"
              disabled={loading}
              onClick={handleRequestOtp}
              className="w-full rounded-xl bg-lime-700 px-4 py-2.5 text-sm font-bold text-white active:bg-lime-800 disabled:opacity-60"
            >
              {loading ? "Mengirim..." : "Kirim kode WA"}
            </button>
          ) : (
            <button
              type="button"
              disabled={loading}
              onClick={handleVerifyOtp}
              className="w-full rounded-xl bg-lime-700 px-4 py-2.5 text-sm font-bold text-white active:bg-lime-800 disabled:opacity-60"
            >
              {loading ? "Memverifikasi..." : "Verifikasi & Masuk"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/** Pop akun: tampilkan nomor tersamar, riwayat pesanan/struk, dan tombol Keluar. */
export function AccountPop({
  session,
  receipts,
  onClose,
  onOpenReceipt,
  onLogout,
}: {
  session: AuthSession;
  receipts: ReceiptRecord[];
  onClose: () => void;
  onOpenReceipt: (receipt: ReceiptRecord) => void;
  onLogout: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-label="Akun WhatsApp"
    >
      <button
        type="button"
        aria-label="Tutup"
        onClick={onClose}
        className="absolute inset-0 bg-lime-950/20"
      />
      <div className="glass-panel pop-spring relative flex max-h-[86dvh] w-full flex-col sm:max-w-md">
        <div className="flex shrink-0 items-center justify-between border-b border-lime-800/15 px-5 py-3">
          <div className="min-w-0">
            <h2 className="text-base font-extrabold text-lime-950">Akun Saya</h2>
            <p className="truncate text-xs font-bold text-lime-800">
              {session.maskedWa}
              {session.mode === "preview" ? " · Preview" : ""}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="lime-btn px-3 py-1.5 text-xs"
          >
            Tutup
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-3">
          <h3 className="text-xs font-extrabold uppercase tracking-wide text-lime-800">
            Riwayat Struk ({receipts.length})
          </h3>
          {receipts.length === 0 ? (
            <p className="py-6 text-center text-xs font-semibold text-lime-800">
              Belum ada riwayat pesanan untuk nomor ini.
            </p>
          ) : (
            <ul className="mt-2 space-y-2.5">
              {receipts.map((r) => (
                <li key={r.receipt_no}>
                  <button
                    type="button"
                    onClick={() => onOpenReceipt(r)}
                    className="flex w-full items-center justify-between gap-3 rounded-2xl border border-lime-800/15 bg-white/80 p-3 text-left active:bg-lime-100/70"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-extrabold text-lime-950">
                        {r.receipt_no}
                      </p>
                      <p className="text-[11px] font-medium text-lime-800">
                        {new Date(r.created_at).toLocaleString("id-ID", {
                          dateStyle: "medium",
                          timeStyle: "short",
                        })}{" "}
                        · {r.items.length} item
                      </p>
                    </div>
                    <span className="shrink-0 text-xs font-extrabold text-lime-900">
                      Rp{formatRupiah(r.total)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="shrink-0 border-t border-lime-800/15 px-5 pb-[max(0.875rem,env(safe-area-inset-bottom))] pt-3">
          <button
            type="button"
            onClick={onLogout}
            className="w-full rounded-xl border border-red-600/35 bg-red-50 px-4 py-2.5 text-sm font-bold text-red-700 active:bg-red-100"
          >
            Keluar
          </button>
        </div>
      </div>
    </div>
  );
}

/** Struk online setelah pembayaran simulasi; siap kirim WA dan cetak. */
export function ReceiptScreen({
  receipt,
  onClose,
}: {
  receipt: ReceiptRecord;
  onClose: () => void;
}) {
  const formattedDate = new Date(receipt.created_at).toLocaleString("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
  });

  const waDigits = receipt.customer_wa.replace(/\D/g, "");
  const waTextLines = [
    `*Struk Sayur Online*`,
    `No: ${receipt.receipt_no}`,
    `Tanggal: ${formattedDate}`,
    `Pelanggan: ${receipt.masked_wa}`,
    `Status: ${receipt.payment_status}`,
    ``,
    ...receipt.items.map(
      (it) =>
        `- ${it.nama} (${formatQtyNumber(it.qty)} ${it.unit} x Rp${formatRupiah(it.harga)}) = Rp${formatRupiah(it.harga * it.qty)}${
          it.request_asli ? `\n  Request: ${it.request_asli} -> ${it.instruksi_ai} [${it.status_ai}]` : ""
        }`
    ),
    ``,
    `Metode: ${paymentMethodLabel(receipt.payment_method)}`,
    `*Total: Rp${formatRupiah(receipt.total)}*`,
    ``,
    receipt.desk_status,
  ];
  const waHref = `https://wa.me/${waDigits}?text=${encodeURIComponent(
    waTextLines.join("\n")
  )}`;

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-lime-950/20 p-3"
      role="dialog"
      aria-modal="true"
      aria-label="Struk Online"
    >
      <div className="glass-panel pop-spring flex max-h-[92dvh] w-full max-w-md flex-col overflow-hidden">
        <div className="print-receipt-area flex-1 overflow-y-auto p-5">
          <div className="border-b border-dashed border-lime-800/30 pb-3 text-center">
            <h2 className="text-lg font-extrabold text-lime-950">
              Sayur Online
            </h2>
            <p className="text-[11px] font-semibold text-lime-800">
              Struk Belanja Online · Pontianak
            </p>
            <p className="mt-1.5 inline-block rounded-full bg-lime-300/70 px-3 py-0.5 text-[11px] font-extrabold text-lime-950">
              {receipt.payment_status}
            </p>
          </div>

          <dl className="mt-3 space-y-1 text-xs text-lime-900">
            <div className="flex justify-between gap-2">
              <dt className="font-semibold text-lime-800">No. Struk</dt>
              <dd className="font-extrabold text-lime-950">{receipt.receipt_no}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="font-semibold text-lime-800">Tanggal</dt>
              <dd className="font-bold">{formattedDate}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="font-semibold text-lime-800">Pelanggan</dt>
              <dd className="font-bold">{receipt.masked_wa}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="font-semibold text-lime-800">Pembayaran</dt>
              <dd className="font-bold">{paymentMethodLabel(receipt.payment_method)}</dd>
            </div>
          </dl>

          <ul className="mt-3 divide-y divide-dashed divide-lime-800/20 border-y border-dashed border-lime-800/30 py-2">
            {receipt.items.map((it, idx) => (
              <li key={`${it.item_id}-${idx}`} className="py-2 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-extrabold text-lime-950">{it.nama}</p>
                    <p className="text-[11px] font-medium text-lime-800">
                      {formatQtyNumber(it.qty)} {it.unit} × Rp{formatRupiah(it.harga)}
                    </p>
                  </div>
                  <p className="shrink-0 font-extrabold text-lime-950">
                    Rp{formatRupiah(it.harga * it.qty)}
                  </p>
                </div>
                {it.request_asli ? (
                  <div className="mt-1.5 rounded-lg bg-lime-100/70 px-2 py-1.5 text-[11px]">
                    <p className="text-lime-800">
                      Request: <span className="italic">{it.request_asli}</span>
                    </p>
                    <p className="font-bold text-lime-950">
                      AI: {it.instruksi_ai}
                    </p>
                    <span
                      className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                        it.status_ai === "Perlu konfirmasi admin"
                          ? "bg-amber-200 text-amber-950"
                          : "bg-lime-300/80 text-lime-950"
                      }`}
                    >
                      {it.status_ai}
                    </span>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>

          <div className="mt-3 flex items-center justify-between text-sm font-extrabold text-lime-950">
            <span>Total</span>
            <span>Rp{formatRupiah(receipt.total)}</span>
          </div>

          <p className="mt-3 rounded-xl border border-lime-700/20 bg-white/80 px-3 py-2 text-center text-[11px] font-semibold text-lime-800">
            {receipt.desk_status}
          </p>
        </div>

        <div className="no-print shrink-0 space-y-2 border-t border-lime-800/15 bg-white/85 px-5 pb-[max(0.875rem,env(safe-area-inset-bottom))] pt-3">
          <div className="grid grid-cols-2 gap-2">
            <a
              href={waHref}
              target="_blank"
              rel="noreferrer"
              className="flex items-center justify-center rounded-xl border border-lime-700/25 bg-lime-100/90 px-3 py-2 text-xs font-extrabold text-lime-950 active:bg-lime-200"
            >
              Kirim ke WA
            </a>
            <button
              type="button"
              onClick={() => window.print()}
              className="rounded-xl border border-lime-700/25 bg-white px-3 py-2 text-xs font-extrabold text-lime-950 active:bg-lime-50"
            >
              Cetak/Unduh
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="lime-btn w-full px-4 py-2.5 text-sm"
          >
            Selesai
          </button>
        </div>
      </div>
    </div>
  );
}
