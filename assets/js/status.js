// nonce · status: every live source, checked from here
import { $, api, clock, navSolid, term, fmt } from "./core.js";
clock(); navSolid(); term.init();
const checks = [
  ["Bitcoin blocks", "mempool.space", async () => { const b = await api("btc"); return "block " + fmt.num(b.tip) + " · " + fmt.ago(b.blocks[0].time); }],
  ["BTC price", "mempool.space", async () => { const b = await api("btc"); if (!b.usd) throw new Error("no price"); return fmt.usd(b.usd, 0); }],
  ["Fee rates", "mempool.space", async () => { const b = await api("btc"); if (!b.fees) throw new Error("no fees"); return b.fees.fastest + " sat/vB fastest"; }],
  ["Block lookup", "replay", async () => { const b = await api("btc"), x = await api("block", { h: b.tip - 1 }); return "block " + fmt.num(x.height) + " · " + x.hash.slice(0, 10) + "…"; }],
  ["WBTC", "Jupiter + mint account", async () => { const w = await api("wbtc"); return (w.price ? fmt.usd(w.price, 0) : "no price") + " · " + (w.supply != null ? fmt.num(w.supply, 2) + " BTC on Solana" : "mint unread"); }],
  ["$NONCE", "the coin", async () => { const c = await api("coin"); return c.live ? (c.price != null ? fmt.usd(c.price, 8) : "set, not indexed yet") : "not launched yet"; }],
  ["Draws", "the keeper's record", async () => { const l = await api("draws"); return l.live ? l.draws.length + " draws" : "waiting for the first block after launch"; }],
  ["3D", "WebGL in this browser", async () => { const c = document.createElement("canvas"); if (!(c.getContext("webgl2") || c.getContext("webgl"))) throw new Error("no WebGL"); return "ready"; }],
  ["SHA-256", "for the roll", async () => { await crypto.subtle.digest("SHA-256", new Uint8Array(1)); return "ready"; }]];
(async () => { const box = $("#st"); let bad = 0;
  box.innerHTML = checks.map(([n, w], i) => `<div id="c${i}"><span class="chk"><i></i></span><span><b>${n}</b> · ${w}</span><span>checking…</span><span></span></div>`).join("");
  await Promise.all(checks.map(async ([n, w, fn], i) => { const t = performance.now(), row = $("#c" + i);
    try { const r = await fn(); row.children[0].className = "chk y"; row.children[2].textContent = r; } catch (e) { bad++; row.children[0].className = "chk n"; row.children[2].textContent = e.message || "not answering"; }
    row.children[3].textContent = Math.round(performance.now() - t) + " ms"; }));
  $("#sum").textContent = bad ? bad + " not answering right now. The page shows — wherever it can't read." : "Everything answering."; })();
