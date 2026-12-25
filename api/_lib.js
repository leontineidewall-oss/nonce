// nonce · the server. Bitcoin from mempool.space, BTC on Solana (WBTC) from Jupiter and the chain, the draw ledger. Nothing here is filled in by hand.
const MP = "https://mempool.space/api";
const JUP = "https://lite-api.jup.ag";
const WBTC = "3NZ9JMVBmGAqocybic2c7LQCJScmgsAZ6vQqTDzcqmJh"; // Wormhole-bridged bitcoin on Solana
const RPC = ["https://solana-rpc.publicnode.com", "https://api.mainnet-beta.solana.com"];
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function http(url, o, ms, text){ const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), ms || 8000);
  try { const r = await fetch(url, Object.assign({ signal: ctl.signal, headers: { accept: text ? "text/plain" : "application/json", "content-type": "application/json" } }, o || {}));
    if (text) { const t = await r.text(); if (!r.ok) throw Object.assign(new Error("http " + r.status), { status: r.status }); return t.trim(); }
    const j = await r.json().catch(() => null); if (!r.ok) { const e = new Error((j && (j.error || j.message)) || "http " + r.status); e.status = r.status; throw e; } return j; } finally { clearTimeout(to); } }
let rid = 0;
async function rpc(method, params){ let last; for (const u of RPC) for (let i = 0; i < 2; i++) { try { const j = await http(u, { method: "POST", body: JSON.stringify({ jsonrpc: "2.0", id: ++rid, method, params: params || [] }) }, 6000); if (j && j.error) throw new Error(j.error.message || "rpc error"); return j.result; } catch (e) { last = e; await sleep(200 * (i + 1)); } } throw last || new Error("can't reach " + method); }
const memo = new Map();
async function cached(k, ms, fn){ const m = memo.get(k); if (m && Date.now() - m.t < ms) return m.v; if (m && m.p) return m.p; const p = fn(); memo.set(k, Object.assign(m || {}, { p }));
  try { const v = await p; memo.set(k, { t: Date.now(), v }); return v; } catch (e) { if (m && m.v !== undefined) { memo.set(k, m); delete m.p; return m.v; } memo.delete(k); throw e; } }
const n = v => v == null || v === "" || isNaN(+v) ? null : +v;
const blk = b => { const x = b.extras || {}; return { height: b.height, hash: b.id, time: b.timestamp, txs: b.tx_count, size: b.size, nonce: b.nonce, bits: b.bits, difficulty: b.difficulty,
  pool: x.pool ? x.pool.name : null, reward: n(x.reward), fees: n(x.totalFees), feeRate: n(x.medianFee) }; };
// Bitcoin, right now
async function btc(){ return cached("btc", 15e3, async () => {
  const [blocks, fees, adj, pool, price] = await Promise.all([http(MP + "/v1/blocks"), http(MP + "/v1/fees/recommended").catch(() => null), http(MP + "/v1/difficulty-adjustment").catch(() => null), http(MP + "/mempool").catch(() => null), http(MP + "/v1/prices").catch(() => null)]);
  if (!Array.isArray(blocks) || !blocks.length) throw new Error("can't read Bitcoin right now");
  const list = blocks.slice(0, 12).map(blk), tip = list[0];
  return { tip: tip.height, blocks: list, fees: fees ? { fastest: n(fees.fastestFee), halfHour: n(fees.halfHourFee), hour: n(fees.hourFee), economy: n(fees.economyFee) } : null,
    adjust: adj ? { pct: n(adj.progressPercent), change: n(adj.difficultyChange), remaining: n(adj.remainingBlocks), next: n(adj.nextRetargetHeight), avgMs: n(adj.timeAvg) } : null,
    mempool: pool ? { count: n(pool.count), vsize: n(pool.vsize) } : null, usd: price ? n(price.USD) : null, halving: 1050000, at: Date.now() }; }); }
// one block by height, for replaying any roll
async function block(h){ h = parseInt(h, 10); if (!(h >= 0 && h < 1e8)) throw Object.assign(new Error("enter a block height"), { status: 400 });
  return cached("blk:" + h, 6e5, async () => { const hash = await http(MP + "/block-height/" + h, null, 8000, true); if (!/^[0-9a-f]{64}$/.test(hash)) throw Object.assign(new Error("no block at that height yet"), { status: 404 });
    const b = await http(MP + "/v1/block/" + hash); return blk(b); }); }
// BTC on Solana: price from Jupiter, the mint's rules from chain
async function wbtc(){ return cached("wbtc", 30e3, async () => {
  const [l, acct] = await Promise.all([http(JUP + "/tokens/v2/search?query=" + WBTC).catch(() => null), rpc("getAccountInfo", [WBTC, { encoding: "jsonParsed" }]).catch(() => null)]);
  const t = Array.isArray(l) ? l.find(x => x && x.id === WBTC) : null, info = acct && acct.value && acct.value.data && acct.value.data.parsed && acct.value.data.parsed.info;
  if (!t && !info) throw new Error("can't read WBTC right now");
  return { mint: WBTC, price: t ? n(t.usdPrice) : null, liq: t ? n(t.liquidity) : null, holders: t ? n(t.holderCount) : null, ch24h: t && t.stats24h ? n(t.stats24h.priceChange) : null,
    decimals: info ? info.decimals : null, supply: info ? +info.supply / Math.pow(10, info.decimals) : null, mintAuthority: info ? info.mintAuthority || null : null, freezeAuthority: info ? info.freezeAuthority || null : null }; }); }
async function coin(){ const m = process.env.NONCE_MINT; if (!m) return { live: false };
  return cached("coin", 20e3, async () => { const l = await http(JUP + "/tokens/v2/search?query=" + m); const t = Array.isArray(l) ? l.find(x => x && x.id === m) : null;
    return { live: true, mint: m, price: t ? n(t.usdPrice) : null, mcap: t ? n(t.mcap) : null, holders: t ? n(t.holderCount) : null, vol24h: t && t.stats24h ? (+(t.stats24h.buyVolume || 0) + +(t.stats24h.sellVolume || 0)) || null : null }; }); }
// the draws: written by the keeper into Upstash; empty until the first block after launch
const UP = () => process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN;
async function up(cmd){ const r = await http(process.env.UPSTASH_REDIS_REST_URL, { method: "POST", headers: { authorization: "Bearer " + process.env.UPSTASH_REDIS_REST_TOKEN, "content-type": "application/json" }, body: JSON.stringify(cmd) }); return r && r.result; }
async function draws(){ if (!UP()) return { live: false, draws: [], sum: null };
  return cached("draws", 15e3, async () => { const [rows, sum] = await Promise.all([up(["LRANGE", "nonce:draws", 0, 47]), up(["GET", "nonce:sum"])]);
    return { live: true, draws: (rows || []).map(r => { try { return JSON.parse(r); } catch (e) { return null; } }).filter(Boolean), sum: sum ? JSON.parse(sum) : null }; }); }
module.exports = { btc, block, wbtc, coin, draws, memo, WBTC };
