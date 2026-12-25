/**
 * Cloudflare Worker API Desk — Indeks Flamboyan V7
 * Database: Cloudflare D1 (SQLite)
 * AI: Workers AI (env.AI) dengan fallback mesin aturan lokal
 * Tanpa dependency eksternal; tipe binding dideklarasikan minimal di sini.
 */

interface D1Result<T = unknown> {
  results?: T[];
  success: boolean;
  meta?: Record<string, unknown>;
}

interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  first<T = unknown>(colName?: string): Promise<T | null>;
  all<T = unknown>(): Promise<D1Result<T>>;
  run(): Promise<D1Result>;
}

interface D1Database {
  prepare(query: string): D1PreparedStatement;
  batch<T = unknown>(statements: D1PreparedStatement[]): Promise<D1Result<T>[]>;
}

interface AiBinding {
  run(model: string, input: Record<string, unknown>): Promise<unknown>;
}

export interface Env {
  DB: D1Database;
  AI?: AiBinding;
  ALLOWED_ORIGIN?: string;
  AI_MODEL?: string;
  ALLOW_DEV_OTP?: string;
  OTP_TEMPLATE_NAME?: string;
  OTP_TEMPLATE_LANG?: string;
  // Secrets (pasang lewat Cloudflare Secrets, jangan ditanam di kode)
  ADMIN_TOKEN?: string;
  WHATSAPP_TOKEN?: string;
  WHATSAPP_PHONE_NUMBER_ID?: string;
  WHATSAPP_VERIFY_TOKEN?: string;
  SESSION_SECRET?: string;
}

type AiRequestStatus = "Siap diproses" | "Perlu konfirmasi admin";
type PaymentMethod = "qris" | "ewallet" | "transfer";
type OrderStatus =
  | "pending"
  | "confirmed"
  | "processing"
  | "ready"
  | "completed"
  | "cancelled"
  | "needs_review";

interface ProcessedRequest {
  request_asli: string;
  instruksi: string;
  status: AiRequestStatus;
  catatan: string;
}

interface IncomingOrderItem {
  item_id: string;
  nama: string;
  qty: number;
  unit: string;
  harga: number;
  request_asli?: string;
}

const DEFAULT_AI_MODEL = "@cf/meta/llama-3.1-8b-instruct";
const OTP_TTL_MS = 5 * 60 * 1000;
const OTP_MAX_ATTEMPTS = 5;
const OTP_RATE_LIMIT_WINDOW_MIN = 5;
const OTP_RATE_LIMIT_MAX = 3;
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const PRICE_DIFF_TOLERANCE_RATIO = 0.25; // Beda >25% dari price_records terbaru ditandai.

const VALID_PAYMENT_METHODS: PaymentMethod[] = ["qris", "ewallet", "transfer"];
const VALID_ORDER_STATUSES: OrderStatus[] = [
  "pending",
  "confirmed",
  "processing",
  "ready",
  "completed",
  "cancelled",
  "needs_review",
];

// ---- Utilitas respons & CORS ----

function getAllowedOrigin(request: Request, env: Env): string {
  const configured = (env.ALLOWED_ORIGIN || "http://localhost:5173").trim();
  const reqOrigin = request.headers.get("Origin") || "";
  const list = configured
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (reqOrigin && list.includes(reqOrigin)) return reqOrigin;
  return list[0] || "http://localhost:5173";
}

function corsHeaders(request: Request, env: Env): Record<string, string> {
  return {
    "Access-Control-Allow-Origin": getAllowedOrigin(request, env),
    "Access-Control-Allow-Methods": "GET, POST, PATCH, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Receipt-Token",
    Vary: "Origin",
  };
}

function jsonResponse(
  request: Request,
  env: Env,
  data: unknown,
  status = 200
): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...corsHeaders(request, env),
    },
  });
}

function errorResponse(
  request: Request,
  env: Env,
  message: string,
  status = 400
): Response {
  return jsonResponse(request, env, { ok: false, error: message }, status);
}

// ---- Utilitas kriptografi & normalisasi ----

async function sha256Hex(input: string): Promise<string> {
  const encoded = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest("SHA-256", encoded);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function randomHex(bytes = 24): string {
  const arr = new Uint8Array(bytes);
  crypto.getRandomValues(arr);
  return Array.from(arr)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function randomOtp6(): string {
  const arr = new Uint32Array(1);
  crypto.getRandomValues(arr);
  return String(arr[0] % 1_000_000).padStart(6, "0");
}

function timingSafeEqual(a: string, b: string): boolean {
  const enc = new TextEncoder();
  const ab = enc.encode(a);
  const bb = enc.encode(b);
  const maxLen = Math.max(ab.length, bb.length);
  let diff = ab.length ^ bb.length;
  for (let i = 0; i < maxLen; i++) {
    diff |= (ab[i] ?? 0) ^ (bb[i] ?? 0);
  }
  return diff === 0;
}

function normalizeIndonesianWa(raw: string): string | null {
  const cleaned = raw.replace(/[\s\-().]/g, "");
  if (!cleaned) return null;
  let digits = cleaned;
  if (digits.startsWith("+62")) {
    digits = "62" + digits.slice(3);
  } else if (digits.startsWith("0")) {
    digits = "62" + digits.slice(1);
  }
  if (!/^628\d{7,12}$/.test(digits)) return null;
  return `+${digits}`;
}

function maskWaNumber(wa: string): string {
  const digits = wa.replace(/\D/g, "");
  if (digits.length < 8) return wa;
  const cc = digits.startsWith("62") ? "+62 " : "+";
  const local = digits.startsWith("62") ? digits.slice(2) : digits;
  return `${cc}${local.slice(0, 3)}••••${local.slice(-4)}`;
}

function generateReceiptNo(date = new Date()): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  const rand = randomHex(2).toUpperCase();
  return `FLM-${y}${m}${d}-${rand}`;
}

function toIsoNow(): string {
  return new Date().toISOString();
}

function toSqliteUtcOffset(msOffset: number): string {
  return new Date(Date.now() + msOffset).toISOString();
}

function extractBearer(request: Request): string {
  const header = request.headers.get("Authorization") || "";
  if (!header.toLowerCase().startsWith("bearer ")) return "";
  return header.slice(7).trim();
}

// ---- Mesin aturan lokal (fallback AI) ----

const RISKY_PATTERNS: { pattern: RegExp; note: string }[] = [
  { pattern: /\b(gratis|free|bonus|minta lebih)\b/i, note: "Permintaan item gratis/bonus." },
  { pattern: /\b(utang|hutang|kasbon|bon|bayar nanti|nyicil)\b/i, note: "Permintaan pembayaran tempo/utang." },
  { pattern: /\b(harga khusus|diskon|nego|murah|kurangin|potong harga)\b/i, note: "Permintaan perubahan harga." },
  { pattern: /\b(ganti|tukar)\b/i, note: "Permintaan penggantian barang." },
  { pattern: /\b(secukupnya|seadanya|kira-kira|bebas)\b/i, note: "Jumlah/kriteria kurang spesifik." },
];

const COMMON_RULES: { pattern: RegExp; label: string }[] = [
  { pattern: /potong\s+dadu/i, label: "Potong dadu" },
  { pattern: /potong\s+tipis|iris\s+tipis/i, label: "Iris tipis" },
  { pattern: /potong\s+kecil/i, label: "Potong kecil" },
  { pattern: /potong\s+besar/i, label: "Potong besar" },
  { pattern: /potong/i, label: "Potong sesuai permintaan" },
  { pattern: /tanpa\s+kulit|kupas\s+kulit|kupas/i, label: "Tanpa kulit / dikupas" },
  { pattern: /tanpa\s+tulang|fillet/i, label: "Tanpa tulang (fillet)" },
  { pattern: /tanpa\s+biji/i, label: "Buang biji" },
  { pattern: /bersihkan|cuci|bersih/i, label: "Bersihkan & cuci" },
  { pattern: /pisah|bungkus\s+pisah/i, label: "Pisahkan kemasan" },
  { pattern: /jangan\s+pedas|tidak\s+pedas|tanpa\s+pedas/i, label: "Tidak pedas" },
  { pattern: /pedas/i, label: "Pedas" },
  { pattern: /segar|fresh/i, label: "Pilih yang segar" },
  { pattern: /matang/i, label: "Pilih yang matang" },
  { pattern: /muda/i, label: "Pilih yang muda" },
  { pattern: /besar/i, label: "Pilih ukuran besar" },
  { pattern: /kecil/i, label: "Pilih ukuran kecil" },
];

function processRequestLocal(request: string): ProcessedRequest {
  const asli = request.trim();
  if (!asli) {
    return {
      request_asli: "",
      instruksi: "Standar (tanpa request khusus)",
      status: "Siap diproses",
      catatan: "",
    };
  }
  for (const risky of RISKY_PATTERNS) {
    if (risky.pattern.test(asli)) {
      return {
        request_asli: asli,
        instruksi: asli,
        status: "Perlu konfirmasi admin",
        catatan: risky.note,
      };
    }
  }
  const matched: string[] = [];
  for (const rule of COMMON_RULES) {
    if (rule.pattern.test(asli)) {
      if (
        rule.label === "Potong sesuai permintaan" &&
        matched.some((m) => m.startsWith("Potong") || m.startsWith("Iris"))
      ) {
        continue;
      }
      if (!matched.includes(rule.label)) matched.push(rule.label);
    }
  }
  return {
    request_asli: asli,
    instruksi:
      matched.length > 0
        ? matched.join(" • ")
        : asli.charAt(0).toUpperCase() + asli.slice(1),
    status: "Siap diproses",
    catatan:
      matched.length > 0
        ? "Instruksi terstruktur otomatis (aturan lokal)."
        : "Catatan khusus diteruskan ke penjual.",
  };
}

/**
 * Proses request item menggunakan Workers AI bila binding tersedia.
 * AI DILARANG mengubah barang, jumlah, atau harga; hanya merapikan instruksi.
 * Jika binding/model gagal atau output tidak valid, fallback ke mesin aturan lokal.
 */
async function processRequestWithAi(
  env: Env,
  itemName: string,
  requestText: string
): Promise<ProcessedRequest> {
  const asli = requestText.trim();
  if (!asli) return processRequestLocal("");
  // Deteksi risiko utama selalu dicek dulu agar tidak lolos AI.
  const local = processRequestLocal(asli);
  if (local.status === "Perlu konfirmasi admin") return local;
  if (!env.AI) return local;

  const model = (env.AI_MODEL || DEFAULT_AI_MODEL).trim();
  try {
    const res = await env.AI.run(model, {
      messages: [
        {
          role: "system",
          content:
            'Kamu asisten dapur pasar. Ubah request pelanggan menjadi instruksi kerja singkat Bahasa Indonesia. DILARANG mengubah nama barang, jumlah, satuan, atau harga. Balas JSON saja: {"instruksi":"...","status":"Siap diproses"|"Perlu konfirmasi admin","catatan":"..."}.',
        },
        {
          role: "user",
          content: `Barang: ${itemName}\nRequest: ${asli}`,
        },
      ],
      max_tokens: 120,
    });
    const text =
      typeof res === "object" && res !== null && "response" in res
        ? String((res as { response?: unknown }).response ?? "")
        : "";
    const match = text.match(/\{[\s\S]*\}/);
    if (!match) return local;
    const parsed = JSON.parse(match[0]) as Partial<{
      instruksi: string;
      status: string;
      catatan: string;
    }>;
    const status: AiRequestStatus =
      parsed.status === "Perlu konfirmasi admin"
        ? "Perlu konfirmasi admin"
        : "Siap diproses";
    const instruksi = (parsed.instruksi || "").trim();
    if (!instruksi) return local;
    return {
      request_asli: asli,
      instruksi: instruksi.slice(0, 200),
      status,
      catatan: String(parsed.catatan || "Dirapikan Workers AI.").slice(0, 200),
    };
  } catch {
    return local;
  }
}

// ---- Autentikasi sesi & admin ----

interface AuthCustomer {
  customerId: string;
  waNumber: string;
}

async function requireSession(
  request: Request,
  env: Env
): Promise<AuthCustomer | null> {
  const token = extractBearer(request);
  if (!token) return null;
  const secret = env.SESSION_SECRET || "";
  const tokenHash = await sha256Hex(`${secret}:${token}`);
  const row = await env.DB.prepare(
    `SELECT s.customer_id, c.wa_number, s.expires_at, s.revoked_at
     FROM sessions s
     JOIN customers c ON c.id = s.customer_id
     WHERE s.token_hash = ?
     LIMIT 1`
  )
    .bind(tokenHash)
    .first<{
      customer_id: string;
      wa_number: string;
      expires_at: string;
      revoked_at: string | null;
    }>();
  if (!row || row.revoked_at) return null;
  if (new Date(row.expires_at).getTime() <= Date.now()) return null;
  return { customerId: row.customer_id, waNumber: row.wa_number };
}

function requireAdmin(request: Request, env: Env): boolean {
  const expected = env.ADMIN_TOKEN || "";
  if (!expected) return false;
  const provided = extractBearer(request);
  if (!provided) return false;
  return timingSafeEqual(provided, expected);
}

// ---- WhatsApp Cloud API helper ----

async function sendWhatsappOtp(
  env: Env,
  waNumber: string,
  code: string
): Promise<{ sent: boolean; reason?: string }> {
  if (!env.WHATSAPP_TOKEN || !env.WHATSAPP_PHONE_NUMBER_ID) {
    return { sent: false, reason: "Secret WhatsApp Cloud API belum dipasang." };
  }
  const to = waNumber.replace(/^\+/, "");
  const templateName = env.OTP_TEMPLATE_NAME || "otp_login_flamboyan";
  const langCode = env.OTP_TEMPLATE_LANG || "id";
  const url = `https://graph.facebook.com/v21.0/${env.WHATSAPP_PHONE_NUMBER_ID}/messages`;
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.WHATSAPP_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to,
        type: "template",
        template: {
          name: templateName,
          language: { code: langCode },
          components: [
            {
              type: "body",
              parameters: [{ type: "text", text: code }],
            },
          ],
        },
      }),
    });
    if (!res.ok) return { sent: false, reason: "Gagal mengirim template OTP." };
    return { sent: true };
  } catch {
    return { sent: false, reason: "Koneksi ke WhatsApp Cloud API gagal." };
  }
}

async function sendWhatsappText(
  env: Env,
  waNumber: string,
  bodyText: string
): Promise<boolean> {
  if (!env.WHATSAPP_TOKEN || !env.WHATSAPP_PHONE_NUMBER_ID) return false;
  const to = waNumber.replace(/^\+/, "");
  const url = `https://graph.facebook.com/v21.0/${env.WHATSAPP_PHONE_NUMBER_ID}/messages`;
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.WHATSAPP_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to,
        type: "text",
        text: { body: bodyText.slice(0, 1000) },
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

// ---- Handler endpoint ----

async function handleRequestOtp(request: Request, env: Env): Promise<Response> {
  let body: { wa_number?: string };
  try {
    body = (await request.json()) as { wa_number?: string };
  } catch {
    return errorResponse(request, env, "Body JSON tidak valid.", 400);
  }
  const waNumber = normalizeIndonesianWa(String(body.wa_number || ""));
  if (!waNumber) {
    return errorResponse(
      request,
      env,
      "Nomor WhatsApp tidak valid. Gunakan format 08..., 628..., atau +628....",
      400
    );
  }

  // Rate limit sederhana per nomor WA dalam 5 menit terakhir.
  const windowStart = toSqliteUtcOffset(-OTP_RATE_LIMIT_WINDOW_MIN * 60 * 1000);
  const recent = await env.DB.prepare(
    `SELECT COUNT(*) as total FROM otp_codes WHERE wa_number = ? AND created_at >= ?`
  )
    .bind(waNumber, windowStart)
    .first<{ total: number }>();
  if ((recent?.total ?? 0) >= OTP_RATE_LIMIT_MAX) {
    return errorResponse(
      request,
      env,
      "Terlalu banyak permintaan OTP. Tunggu beberapa menit lalu coba lagi.",
      429
    );
  }

  const code = randomOtp6();
  const secret = env.SESSION_SECRET || "";
  const codeHash = await sha256Hex(`${secret}:${waNumber}:${code}`);
  const id = crypto.randomUUID();
  const now = toIsoNow();
  const expiresAt = toSqliteUtcOffset(OTP_TTL_MS);

  await env.DB.prepare(
    `INSERT INTO otp_codes (id, wa_number, code_hash, expires_at, attempts, created_at)
     VALUES (?, ?, ?, ?, 0, ?)`
  )
    .bind(id, waNumber, codeHash, expiresAt, now)
    .run();

  const devOtpEnabled = env.ALLOW_DEV_OTP === "true";
  const sent = await sendWhatsappOtp(env, waNumber, code);

  if (!sent.sent && !devOtpEnabled) {
    return errorResponse(
      request,
      env,
      "Pengiriman OTP WhatsApp belum tersedia. Hubungi admin Desk.",
      503
    );
  }

  return jsonResponse(request, env, {
    ok: true,
    wa_number: waNumber,
    masked_wa: maskWaNumber(waNumber),
    expires_in_seconds: 300,
    message: sent.sent
      ? "Kode OTP telah dikirim ke WhatsApp Anda."
      : "Mode dev aktif — kode OTP simulasi dikembalikan karena WhatsApp API belum dikonfigurasi.",
    ...(devOtpEnabled ? { dev_otp: code } : {}),
  });
}

async function handleVerifyOtp(request: Request, env: Env): Promise<Response> {
  let body: { wa_number?: string; code?: string };
  try {
    body = (await request.json()) as { wa_number?: string; code?: string };
  } catch {
    return errorResponse(request, env, "Body JSON tidak valid.", 400);
  }
  const waNumber = normalizeIndonesianWa(String(body.wa_number || ""));
  const code = String(body.code || "").trim();
  if (!waNumber || !/^\d{6}$/.test(code)) {
    return errorResponse(
      request,
      env,
      "Nomor WA atau kode OTP 6 digit tidak valid.",
      400
    );
  }

  const otpRow = await env.DB.prepare(
    `SELECT id, code_hash, expires_at, attempts, used_at
     FROM otp_codes
     WHERE wa_number = ?
     ORDER BY created_at DESC
     LIMIT 1`
  )
    .bind(waNumber)
    .first<{
      id: string;
      code_hash: string;
      expires_at: string;
      attempts: number;
      used_at: string | null;
    }>();

  if (!otpRow || otpRow.used_at) {
    return errorResponse(
      request,
      env,
      "Kode OTP tidak ditemukan atau sudah dipakai.",
      401
    );
  }
  if (new Date(otpRow.expires_at).getTime() <= Date.now()) {
    return errorResponse(request, env, "Kode OTP sudah kedaluwarsa.", 401);
  }
  if (otpRow.attempts >= OTP_MAX_ATTEMPTS) {
    return errorResponse(
      request,
      env,
      "Percobaan OTP melebihi batas. Minta kode OTP baru.",
      429
    );
  }

  const secret = env.SESSION_SECRET || "";
  const candidateHash = await sha256Hex(`${secret}:${waNumber}:${code}`);
  if (!timingSafeEqual(candidateHash, otpRow.code_hash)) {
    await env.DB.prepare(`UPDATE otp_codes SET attempts = attempts + 1 WHERE id = ?`)
      .bind(otpRow.id)
      .run();
    return errorResponse(request, env, "Kode OTP salah.", 401);
  }

  const now = toIsoNow();
  // Cari atau buat customer.
  let customer = await env.DB.prepare(
    `SELECT id FROM customers WHERE wa_number = ? LIMIT 1`
  )
    .bind(waNumber)
    .first<{ id: string }>();
  const customerId = customer?.id || crypto.randomUUID();
  if (!customer) {
    await env.DB.prepare(
      `INSERT INTO customers (id, wa_number, created_at, updated_at) VALUES (?, ?, ?, ?)`
    )
      .bind(customerId, waNumber, now, now)
      .run();
  }

  const rawToken = randomHex(32);
  const tokenHash = await sha256Hex(`${secret}:${rawToken}`);
  const sessionId = crypto.randomUUID();
  const sessionExpires = toSqliteUtcOffset(SESSION_TTL_MS);

  await env.DB.batch([
    env.DB.prepare(`UPDATE otp_codes SET used_at = ? WHERE id = ?`).bind(now, otpRow.id),
    env.DB.prepare(
      `INSERT INTO sessions (id, customer_id, token_hash, expires_at, created_at)
       VALUES (?, ?, ?, ?, ?)`
    ).bind(sessionId, customerId, tokenHash, sessionExpires, now),
  ]);

  return jsonResponse(request, env, {
    ok: true,
    token: rawToken,
    wa_number: waNumber,
    masked_wa: maskWaNumber(waNumber),
    expires_at: sessionExpires,
  });
}

async function handleCreateOrder(request: Request, env: Env): Promise<Response> {
  const session = await requireSession(request, env);
  if (!session) {
    return errorResponse(request, env, "Sesi tidak valid atau sudah kedaluwarsa.", 401);
  }

  let body: {
    order_id?: string;
    items?: IncomingOrderItem[];
    payment_method?: PaymentMethod;
    receipt_no?: string;
    note?: string;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return errorResponse(request, env, "Body JSON tidak valid.", 400);
  }

  if (!Array.isArray(body.items) || body.items.length === 0) {
    return errorResponse(request, env, "Pesanan harus berisi minimal 1 item.", 400);
  }
  const paymentMethod = body.payment_method;
  if (!paymentMethod || !VALID_PAYMENT_METHODS.includes(paymentMethod)) {
    return errorResponse(request, env, "Metode pembayaran tidak valid.", 400);
  }

  const orderId = crypto.randomUUID();
  const orderCode =
    typeof body.order_id === "string" && body.order_id.trim()
      ? body.order_id.trim().slice(0, 64)
      : `ORD-${Date.now()}-${randomHex(2).toUpperCase()}`;
  const receiptNo =
    typeof body.receipt_no === "string" && body.receipt_no.trim()
      ? body.receipt_no.trim().slice(0, 64)
      : generateReceiptNo();
  const now = toIsoNow();

  let serverTotal = 0;
  let priceWarning = false;
  let hasRiskyAi = false;

  const processedItems: {
    item_id: string;
    nama: string;
    qty: number;
    unit: string;
    harga: number;
    request_asli: string;
    instruksi_ai: string;
    status_ai: AiRequestStatus;
    catatan_ai: string;
  }[] = [];

  for (const raw of body.items) {
    const itemId = String(raw.item_id || "").trim();
    const nama = String(raw.nama || "").trim();
    const unit = String(raw.unit || "").trim();
    const qty = Number(raw.qty);
    const harga = Math.round(Number(raw.harga));
    if (!itemId || !nama || !unit || !Number.isFinite(qty) || qty <= 0 || !Number.isFinite(harga) || harga < 0) {
      return errorResponse(request, env, "Data item pesanan tidak valid.", 400);
    }

    // Cocokkan dengan price_records terbaru bila produk ada di D1.
    const latestPrice = await env.DB.prepare(
      `SELECT price FROM price_records WHERE product_id = ? ORDER BY recorded_on DESC LIMIT 1`
    )
      .bind(itemId)
      .first<{ price: number }>();
    if (latestPrice && latestPrice.price > 0) {
      const ratioDiff = Math.abs(harga - latestPrice.price) / latestPrice.price;
      if (ratioDiff > PRICE_DIFF_TOLERANCE_RATIO) {
        priceWarning = true;
      }
    }

    // Hitung ulang total di server; jangan percaya total dari klien.
    serverTotal += Math.round(qty * harga);

    const ai = await processRequestWithAi(env, nama, String(raw.request_asli || ""));
    if (ai.status === "Perlu konfirmasi admin") hasRiskyAi = true;

    processedItems.push({
      item_id: itemId,
      nama,
      qty,
      unit,
      harga,
      request_asli: ai.request_asli,
      instruksi_ai: ai.instruksi,
      status_ai: ai.status,
      catatan_ai: ai.catatan,
    });
  }

  const initialStatus: OrderStatus =
    priceWarning || hasRiskyAi ? "needs_review" : "pending";

  const publicReceiptToken = randomHex(16);
  const publicTokenHash = await sha256Hex(publicReceiptToken);
  const maskedWa = maskWaNumber(session.waNumber);

  const snapshot = {
    order_id: orderId,
    order_code: orderCode,
    receipt_no: receiptNo,
    issued_at: now,
    masked_wa: maskedWa,
    payment_method: paymentMethod,
    total: serverTotal,
    status: initialStatus,
    price_warning: priceWarning,
    items: processedItems,
  };

  const stmts: D1PreparedStatement[] = [
    env.DB.prepare(
      `INSERT INTO orders
       (id, order_code, customer_id, customer_wa, payment_method, total, status, price_warning, source, note, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'web', ?, ?, ?)`
    ).bind(
      orderId,
      orderCode,
      session.customerId,
      session.waNumber,
      paymentMethod,
      serverTotal,
      initialStatus,
      priceWarning ? 1 : 0,
      String(body.note || "").slice(0, 300),
      now,
      now
    ),
    ...processedItems.map((it) =>
      env.DB.prepare(
        `INSERT INTO order_items
         (id, order_id, item_id, nama, qty, unit, harga, request_asli, instruksi_ai, status_ai, catatan_ai)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).bind(
        crypto.randomUUID(),
        orderId,
        it.item_id,
        it.nama,
        it.qty,
        it.unit,
        it.harga,
        it.request_asli,
        it.instruksi_ai,
        it.status_ai,
        it.catatan_ai
      )
    ),
    env.DB.prepare(
      `INSERT INTO receipts (id, order_id, receipt_no, public_token_hash, issued_at, snapshot_json)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).bind(
      crypto.randomUUID(),
      orderId,
      receiptNo,
      publicTokenHash,
      now,
      JSON.stringify(snapshot)
    ),
  ];

  await env.DB.batch(stmts);

  return jsonResponse(
    request,
    env,
    {
      ok: true,
      order_id: orderId,
      order_code: orderCode,
      receipt_no: receiptNo,
      receipt_token: publicReceiptToken,
      receipt_url: `/receipts/${encodeURIComponent(receiptNo)}?token=${encodeURIComponent(publicReceiptToken)}`,
      total: serverTotal,
      status: initialStatus,
      price_warning: priceWarning,
      items: processedItems,
    },
    201
  );
}

async function handleMyOrders(request: Request, env: Env): Promise<Response> {
  const session = await requireSession(request, env);
  if (!session) {
    return errorResponse(request, env, "Sesi tidak valid atau sudah kedaluwarsa.", 401);
  }
  const rows = await env.DB.prepare(
    `SELECT o.id, o.order_code, o.payment_method, o.total, o.status, o.price_warning, o.created_at,
            r.receipt_no, r.issued_at, r.snapshot_json
     FROM orders o
     LEFT JOIN receipts r ON r.order_id = o.id
     WHERE o.customer_id = ?
     ORDER BY o.created_at DESC
     LIMIT 50`
  )
    .bind(session.customerId)
    .all<{
      id: string;
      order_code: string;
      payment_method: string;
      total: number;
      status: string;
      price_warning: number;
      created_at: string;
      receipt_no: string | null;
      issued_at: string | null;
      snapshot_json: string | null;
    }>();

  const orders = (rows.results || []).map((row) => ({
    order_id: row.id,
    order_code: row.order_code,
    payment_method: row.payment_method,
    total: row.total,
    status: row.status,
    price_warning: Boolean(row.price_warning),
    created_at: row.created_at,
    receipt_no: row.receipt_no,
    issued_at: row.issued_at,
    receipt: row.snapshot_json ? JSON.parse(row.snapshot_json) : null,
  }));

  return jsonResponse(request, env, { ok: true, orders });
}

async function handleGetReceipt(
  request: Request,
  env: Env,
  receiptNo: string
): Promise<Response> {
  const url = new URL(request.url);
  const queryToken = url.searchParams.get("token") || request.headers.get("X-Receipt-Token") || "";

  const row = await env.DB.prepare(
    `SELECT r.receipt_no, r.public_token_hash, r.issued_at, r.snapshot_json,
            o.customer_id, o.customer_wa
     FROM receipts r
     JOIN orders o ON o.id = r.order_id
     WHERE r.receipt_no = ?
     LIMIT 1`
  )
    .bind(receiptNo)
    .first<{
      receipt_no: string;
      public_token_hash: string;
      issued_at: string;
      snapshot_json: string;
      customer_id: string;
      customer_wa: string;
    }>();

  if (!row) {
    return errorResponse(request, env, "Struk tidak ditemukan.", 404);
  }

  let authorized = false;
  if (queryToken) {
    const tokenHash = await sha256Hex(queryToken);
    if (timingSafeEqual(tokenHash, row.public_token_hash)) authorized = true;
  }
  if (!authorized) {
    const session = await requireSession(request, env);
    if (session && session.customerId === row.customer_id) authorized = true;
  }
  if (!authorized) {
    return errorResponse(
      request,
      env,
      "Akses struk ditolak. Gunakan token struk atau sesi pemilik.",
      403
    );
  }

  const snapshot = JSON.parse(row.snapshot_json) as Record<string, unknown>;
  // Pastikan nomor WA penuh tidak pernah bocor.
  delete snapshot.customer_wa;
  snapshot.masked_wa = maskWaNumber(row.customer_wa);

  return jsonResponse(request, env, { ok: true, receipt: snapshot });
}

async function handleDeskListOrders(request: Request, env: Env): Promise<Response> {
  if (!requireAdmin(request, env)) {
    return errorResponse(request, env, "Akses admin Desk ditolak.", 401);
  }
  const url = new URL(request.url);
  const statusFilter = url.searchParams.get("status") || "";
  const query = statusFilter && VALID_ORDER_STATUSES.includes(statusFilter as OrderStatus)
    ? env.DB.prepare(
        `SELECT o.id, o.order_code, o.customer_wa, o.payment_method, o.total, o.status,
                o.price_warning, o.source, o.note, o.created_at, o.updated_at, r.receipt_no
         FROM orders o
         LEFT JOIN receipts r ON r.order_id = o.id
         WHERE o.status = ?
         ORDER BY o.created_at DESC
         LIMIT 100`
      ).bind(statusFilter)
    : env.DB.prepare(
        `SELECT o.id, o.order_code, o.customer_wa, o.payment_method, o.total, o.status,
                o.price_warning, o.source, o.note, o.created_at, o.updated_at, r.receipt_no
         FROM orders o
         LEFT JOIN receipts r ON r.order_id = o.id
         ORDER BY o.created_at DESC
         LIMIT 100`
      );
  const res = await query.all();
  return jsonResponse(request, env, { ok: true, orders: res.results || [] });
}

async function handleDeskPatchOrder(
  request: Request,
  env: Env,
  orderId: string
): Promise<Response> {
  if (!requireAdmin(request, env)) {
    return errorResponse(request, env, "Akses admin Desk ditolak.", 401);
  }
  let body: { status?: string; note?: string };
  try {
    body = (await request.json()) as { status?: string; note?: string };
  } catch {
    return errorResponse(request, env, "Body JSON tidak valid.", 400);
  }
  if (!body.status || !VALID_ORDER_STATUSES.includes(body.status as OrderStatus)) {
    return errorResponse(request, env, "Status order tidak valid.", 400);
  }
  const now = toIsoNow();
  await env.DB.prepare(
    `UPDATE orders SET status = ?, note = COALESCE(?, note), updated_at = ? WHERE id = ?`
  )
    .bind(
      body.status,
      typeof body.note === "string" ? body.note.slice(0, 300) : null,
      now,
      orderId
    )
    .run();
  return jsonResponse(request, env, { ok: true, order_id: orderId, status: body.status });
}

async function handleDeskUpsertPrices(request: Request, env: Env): Promise<Response> {
  if (!requireAdmin(request, env)) {
    return errorResponse(request, env, "Akses admin Desk ditolak.", 401);
  }
  let body: {
    recorded_on?: string;
    source?: string;
    items?: { product_id: string; price: number }[];
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return errorResponse(request, env, "Body JSON tidak valid.", 400);
  }
  if (!Array.isArray(body.items) || body.items.length === 0) {
    return errorResponse(request, env, "Daftar harga tidak boleh kosong.", 400);
  }
  const recordedOn =
    typeof body.recorded_on === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.recorded_on)
      ? body.recorded_on
      : new Date().toISOString().slice(0, 10);
  const source = String(body.source || "desk").slice(0, 40);

  const stmts: D1PreparedStatement[] = [];
  for (const item of body.items) {
    const productId = String(item.product_id || "").trim();
    const price = Math.round(Number(item.price));
    if (!productId || !Number.isFinite(price) || price < 0) {
      return errorResponse(request, env, "Data product_id atau price tidak valid.", 400);
    }
    stmts.push(
      env.DB.prepare(
        `INSERT INTO price_records (id, product_id, price, recorded_on, source)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT (product_id, recorded_on) DO UPDATE SET price = excluded.price, source = excluded.source`
      ).bind(crypto.randomUUID(), productId, price, recordedOn, source)
    );
  }
  await env.DB.batch(stmts);
  return jsonResponse(request, env, {
    ok: true,
    recorded_on: recordedOn,
    updated: stmts.length,
  });
}

async function handleWebhookVerify(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const mode = url.searchParams.get("hub.mode");
  const token = url.searchParams.get("hub.verify_token") || "";
  const challenge = url.searchParams.get("hub.challenge") || "";
  if (
    mode === "subscribe" &&
    env.WHATSAPP_VERIFY_TOKEN &&
    timingSafeEqual(token, env.WHATSAPP_VERIFY_TOKEN)
  ) {
    return new Response(challenge, { status: 200 });
  }
  return errorResponse(request, env, "Verifikasi webhook WhatsApp gagal.", 403);
}

async function handleWebhookIncoming(request: Request, env: Env): Promise<Response> {
  let payload: {
    entry?: Array<{
      changes?: Array<{
        value?: {
          messages?: Array<{
            from?: string;
            type?: string;
            text?: { body?: string };
          }>;
        };
      }>;
    }>;
  };
  try {
    payload = (await request.json()) as typeof payload;
  } catch {
    return errorResponse(request, env, "Payload webhook tidak valid.", 400);
  }

  const messages = payload.entry?.[0]?.changes?.[0]?.value?.messages || [];
  const results: { to_masked: string; replied: boolean; summary: string }[] = [];

  for (const msg of messages) {
    if (msg.type !== "text" || !msg.from || !msg.text?.body) continue;
    const waNumber = normalizeIndonesianWa(msg.from);
    if (!waNumber) continue;
    const text = msg.text.body.trim();

    let replyText = "";
    if (/harga/i.test(text)) {
      const priceRows = await env.DB.prepare(
        `SELECT p.name, p.unit, pr.price
         FROM products p
         JOIN price_records pr ON pr.product_id = p.id
         WHERE p.is_active = 1
         ORDER BY pr.recorded_on DESC
         LIMIT 5`
      ).all<{ name: string; unit: string; price: number }>();
      const list = priceRows.results || [];
      replyText =
        list.length > 0
          ? "Info harga terbaru Indeks Flamboyan:\n" +
            list.map((r) => `- ${r.name}: Rp${r.price.toLocaleString("id-ID")}/${r.unit}`).join("\n")
          : "Daftar harga harian belum tersedia di server Desk.";
    } else {
      const ai = await processRequestWithAi(env, "Pesanan Chat WA", text);
      replyText = `Permintaan dicatat (${ai.status}): ${ai.instruksi}. Gunakan aplikasi Indeks Flamboyan untuk checkout & struk online.`;
    }

    const sent = await sendWhatsappText(env, waNumber, replyText);
    results.push({
      to_masked: maskWaNumber(waNumber),
      replied: sent,
      summary: sent ? "balasan terkirim" : "dicatat (secret WA belum terpasang)",
    });
  }

  return jsonResponse(request, env, { ok: true, processed: results.length, results });
}

// ---- Router utama ----

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders(request, env) });
    }

    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";
    const method = request.method.toUpperCase();

    try {
      if (method === "GET" && path === "/health") {
        return jsonResponse(request, env, {
          ok: true,
          service: "indeks-flamboyan-desk",
          database: "cloudflare-d1",
          ai_binding: Boolean(env.AI),
          ai_model: env.AI_MODEL || DEFAULT_AI_MODEL,
        });
      }
      if (method === "POST" && path === "/auth/whatsapp/request-otp") {
        return await handleRequestOtp(request, env);
      }
      if (method === "POST" && path === "/auth/whatsapp/verify-otp") {
        return await handleVerifyOtp(request, env);
      }
      if (method === "POST" && path === "/orders") {
        return await handleCreateOrder(request, env);
      }
      if (method === "GET" && path === "/me/orders") {
        return await handleMyOrders(request, env);
      }
      if (method === "GET" && path.startsWith("/receipts/")) {
        const receiptNo = decodeURIComponent(path.slice("/receipts/".length));
        return await handleGetReceipt(request, env, receiptNo);
      }
      if (method === "GET" && path === "/desk/orders") {
        return await handleDeskListOrders(request, env);
      }
      if (method === "PATCH" && path.startsWith("/desk/orders/")) {
        const orderId = decodeURIComponent(path.slice("/desk/orders/".length));
        return await handleDeskPatchOrder(request, env, orderId);
      }
      if (method === "POST" && path === "/desk/prices") {
        return await handleDeskUpsertPrices(request, env);
      }
      if (method === "GET" && path === "/webhooks/whatsapp") {
        return await handleWebhookVerify(request, env);
      }
      if (method === "POST" && path === "/webhooks/whatsapp") {
        return await handleWebhookIncoming(request, env);
      }
      return errorResponse(request, env, "Endpoint tidak ditemukan.", 404);
    } catch {
      return errorResponse(
        request,
        env,
        "Terjadi kesalahan internal pada server Desk.",
        500
      );
    }
  },
};
