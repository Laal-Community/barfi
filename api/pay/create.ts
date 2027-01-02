// Barfi checkout: start a HesabPay payment for a signed-in learner.
// GET  /api/pay/create → { configured: boolean, sandbox: boolean }   (the app shows "Buy" only when configured)
// POST /api/pay/create { product: "gems100" | "plus30" | "bplus30", code?: discount code }, Authorization: Bearer <Supabase access token>
//      A code (Super/Plus only) is checked and recorded by public.discount_apply_for (0025); the purchase is then made
//      for its final price and marks the code paid when HesabPay confirms. A code that makes it free is refused here
//      (HesabPay can't take 0): the learner arranges it on WhatsApp, unless the code has a length (0026): then
//      discount_apply_for has already switched the plan on and the answer is { granted: true, until } (no checkout).
//      → { url, order }   (the app sends the browser to url, HesabPay's hosted checkout)
// Server env: HESABPAY_API_KEY, HESABPAY_ENV (sandbox | production, default sandbox), SUPABASE_SERVICE_ROLE_KEY,
// optional SUPABASE_URL and APP_URL. Nothing here credits gems or Plus: only the verified webhook does.
import { PRODUCTS, appUrlFrom, bearer, isProduct, payConfig, planOfProduct, serviceHeaders, sessionBody } from "../_lib/pay.js";

interface Req { method?: string; body?: unknown; headers: Record<string, string | string[] | undefined> }
interface Res { status(code: number): Res; setHeader(name: string, value: string): void; json(body: unknown): void; end(): void }

// A small per-learner speed bump (memory is per function instance).
const recent = new Map<string, number[]>();
function limited(userId: string): boolean {
  const now = Date.now(), list = (recent.get(userId) ?? []).filter((t) => now - t < 10 * 60 * 1000);
  if (list.length >= 10) return true;
  list.push(now); recent.set(userId, list);
  return false;
}

export default async function handler(req: Req, res: Res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  const cfg = payConfig(process.env);
  if (req.method === "GET") return res.status(200).json({ configured: cfg.configured, sandbox: cfg.sandbox });
  if (req.method !== "POST") return res.status(405).json({ error: "method" });
  if (!cfg.configured) return res.status(503).json({ error: "not-configured" });

  // 1. Who is buying: check the Supabase access token with Supabase itself.
  const token = bearer(req.headers.authorization);
  if (!token) return res.status(401).json({ error: "sign-in" });
  let user: { id: string; email?: string };
  try {
    const r = await fetch(`${cfg.supabaseUrl}/auth/v1/user`, { headers: { apikey: cfg.serviceKey, authorization: `Bearer ${token}` } });
    if (!r.ok) return res.status(401).json({ error: "sign-in" });
    user = (await r.json()) as { id: string; email?: string };
    if (!user?.id) return res.status(401).json({ error: "sign-in" });
  } catch { return res.status(502).json({ error: "auth-unavailable" }); }
  if (limited(user.id)) return res.status(429).json({ error: "rate-limited" });

  // 2. What: only our own products and prices, never a price from the browser.
  let body: unknown = req.body;
  if (typeof body === "string") { try { body = JSON.parse(body); } catch { return res.status(400).json({ error: "bad-json" }); } }
  const productId = (body as { product?: unknown } | null)?.product;
  if (!isProduct(productId)) return res.status(400).json({ error: "product" });
  let product = PRODUCTS[productId];
  const rawCode = (body as { code?: unknown } | null)?.code;
  const plan = planOfProduct(productId);
  let redemption: number | null = null;
  if (typeof rawCode === "string" && rawCode.trim() && plan) {
    try {
      const r = await fetch(`${cfg.supabaseUrl}/rest/v1/rpc/discount_apply_for`, {
        method: "POST", headers: serviceHeaders(cfg.serviceKey), body: JSON.stringify({ p_user: user.id, p_code: rawCode.slice(0, 40), p_plan: plan }),
      });
      const q = (await r.json().catch(() => null)) as { ok?: boolean; reason?: string; final?: number; redemption?: number; granted?: boolean; until?: number } | null;
      if (!r.ok || !q) return res.status(502).json({ error: "db" });
      if (!q.ok) return res.status(400).json({ error: "code", reason: q.reason ?? "not_found" });
      const final = Number(q.final);
      if (!Number.isFinite(final) || final < 0 || final > product.price) return res.status(400).json({ error: "code", reason: "not_found" });
      if (final === 0 && q.granted === true) return res.status(200).json({ granted: true, until: Number(q.until) || null });
      if (final === 0) return res.status(400).json({ error: "code-free" });
      product = { ...product, price: final };
      redemption = Number.isFinite(Number(q.redemption)) ? Number(q.redemption) : null;
    } catch { return res.status(502).json({ error: "db" }); }
  }
  const appUrl = appUrlFrom(cfg, req.headers);
  if (!appUrl) return res.status(500).json({ error: "app-url" });

  // 3. Record the purchase (pending) so the webhook can find it by id.
  let orderId: string;
  try {
    const r = await fetch(`${cfg.supabaseUrl}/rest/v1/purchases`, {
      method: "POST", headers: { ...serviceHeaders(cfg.serviceKey), prefer: "return=representation" },
      body: JSON.stringify({ user_id: user.id, product: product.id, amount_afn: product.price, ...(redemption !== null ? { discount_redemption: redemption } : {}) }),
    });
    if (!r.ok) { console.error("purchase insert failed", r.status, (await r.text()).slice(0, 200)); return res.status(502).json({ error: "db" }); }
    orderId = ((await r.json()) as { id: string }[])[0]?.id;
    if (!orderId) return res.status(502).json({ error: "db" });
  } catch { return res.status(502).json({ error: "db" }); }

  // 4. Ask HesabPay for a hosted checkout session.
  try {
    const r = await fetch(`${cfg.hesabBase}/api/v1/payment/create-session`, {
      method: "POST",
      headers: { authorization: `API-KEY ${cfg.apiKey}`, "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify(sessionBody(product, orderId, user.email ?? "", appUrl)),
    });
    const data = (await r.json().catch(() => ({}))) as { success?: boolean; url?: string; session_id?: string };
    if (!r.ok || !data.url) { console.error("HesabPay create-session failed", r.status, JSON.stringify(data).slice(0, 300)); return res.status(502).json({ error: "gateway" }); }
    if (data.session_id) {
      await fetch(`${cfg.supabaseUrl}/rest/v1/purchases?id=eq.${orderId}`, {
        method: "PATCH", headers: serviceHeaders(cfg.serviceKey), body: JSON.stringify({ session_id: data.session_id }),
      }).catch(() => undefined);
    }
    return res.status(200).json({ url: data.url, order: orderId });
  } catch (e) {
    console.error("HesabPay create-session error", e instanceof Error ? e.message : e);
    return res.status(502).json({ error: "gateway" });
  }
}
