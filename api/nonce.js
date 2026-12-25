// one endpoint: /api/nonce?a=btc | block&h= | wbtc | coin | draws | config
const L = require("./_lib");
function send(res, code, body, age){ res.statusCode = code; res.setHeader("content-type", "application/json; charset=utf-8"); res.setHeader("access-control-allow-origin", "*");
  res.setHeader("cache-control", age ? "public, max-age=0, must-revalidate" : "no-store"); if (age) res.setHeader("vercel-cdn-cache-control", "max-age=" + age + ", stale-while-revalidate=" + age * 2); res.end(JSON.stringify(body)); }
const q = (req, k) => (new URL(req.url, "http://x").searchParams.get(k) || "").trim();
const A = {
  async btc(){ return [200, await L.btc(), 10]; },
  async block(req){ return [200, await L.block(q(req, "h")), 300]; },
  async wbtc(){ return [200, await L.wbtc(), 20]; },
  async coin(){ return [200, await L.coin(), 15]; },
  async draws(){ return [200, await L.draws(), 10]; },
  async config(){ return [200, { launch: !!process.env.NONCE_MINT, mint: process.env.NONCE_MINT || null, keeper: process.env.NONCE_KEEPER || null }, 60]; },
};
module.exports = async (req, res) => { const a = A[q(req, "a")]; if (!a) return send(res, 400, { error: "unknown action" });
  try { const [code, b, age] = await a(req); send(res, code, b, code === 200 ? age : 0); } catch (e) { send(res, e.status === 400 || e.status === 404 ? e.status : 502, { error: (e && e.message) || "unavailable right now" }); } };
