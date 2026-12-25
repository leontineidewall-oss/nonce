// nonce · the home page: the world, the intro, the chain, a roll, replay, odds, fairness, the pot, the draws
import { World } from "./world.js";
import { Score } from "./sound.js";
import { $, $$, api, fmt, set, cls, clock, navSolid, toast, roll, reveal, term, CFG, SUPPLY, D } from "./core.js";

const Q = new URLSearchParams(location.search), reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const low = Q.has("lowfx") || (navigator.hardwareConcurrency || 8) < 4 || innerWidth <= 700;
const W = new World($("#world"), { low, keep: true }); window.__nonce = W;
const S = new Score(); const live = { btc: null, wbtc: null, draws: null, tip: null, lastHash: null };
clock(); navSolid(); term.init(); reveal();

const sb = $("#snd"); sb.classList.toggle("off", !S.on);
sb.addEventListener("click", () => { const on = S.toggle(); sb.classList.toggle("off", !on); if (on) { S.wake(); S.bed(); } toast(on ? "sound on" : "sound off"); });
let introOn = false; const wake = () => { if (S.wake() && !introOn) S.bed(); removeEventListener("pointerdown", wake); removeEventListener("keydown", wake); };
addEventListener("pointerdown", wake); addEventListener("keydown", wake);

let raf = 0; const loop = now => { W.frame(now); raf = requestAnimationFrame(loop); };
document.addEventListener("visibilitychange", () => { if (document.hidden) cancelAnimationFrame(raf); else raf = requestAnimationFrame(loop); });

// ---- intro: the die drops, the chain appears, the hash rolls
function playIntro(){ const box = $("#intro"), lines = $$("#intro .ln"), dur = 7000; introOn = true; box.hidden = false; document.body.classList.add("intro");
  const cues = [[.05, "drop"], [.3, "land"], [.5, "roll"], [.74, "win"]], fired = new Set(); let t0 = null, done = false;
  const finish = () => { if (done) return; done = true; introOn = false; W.intro(null); document.body.classList.remove("intro"); document.documentElement.classList.remove("i"); $("#intro .bk").style.opacity = 0; lines.forEach(l => l.classList.remove("on"));
    setTimeout(() => { box.hidden = true; }, 1400); sessionStorage.setItem("nonce:intro", "1"); if (S.ctx) S.bed(); };
  $("#skip").onclick = finish; $("#tap").onclick = e => { e.stopPropagation(); S.on = true; localStorage.setItem("nonce:snd", "on"); sb.classList.remove("off"); S.wake(); $("#tap").remove(); };
  if (S.ctx) $("#tap").remove();
  const step = now => { if (done) return; if (t0 == null) t0 = now; const t = Math.min(1, (now - t0) / dur); W.intro(t);
    $("#intro .bk").style.opacity = t < .04 ? 1 : Math.max(0, 1 - (t - .04) / .12);
    lines.forEach(l => l.classList.toggle("on", t >= +l.dataset.at && t < +l.dataset.at + .2));
    cues.forEach(([at, n]) => { if (t >= at && !fired.has(n)) { fired.add(n); S.cue(n); if (n === "roll") W.roll(live.u != null ? live.u : .5); } });
    if (t >= 1) return finish(); requestAnimationFrame(step); };
  requestAnimationFrame(step); }

// ---- sections drive the world
const secs = $$("main section[data-s]"), rail = $$("#rail a"), links = $$(".links a"), rEl = $("#roll"), rsteps = $$("#rsteps .step"), rbar = $$("#rbar b");
let cur = "", lastStep = -1;
const prog = el => { const r = el.getBoundingClientRect(); return Math.max(0, Math.min(.9999, -r.top / (r.height - innerHeight))); };
const RAIL = { hood: "rules", not: "faq", end: "faq" };
function onScroll(){ const mid = innerHeight * .5; let s = secs[0]; for (const e of secs) { const r = e.getBoundingClientRect(); if (r.top <= mid && r.bottom > mid) { s = e; break; } }
  const st = s.dataset.s; if (st !== cur) { cur = st; document.body.dataset.s = st; W.go(st); }
  rail.forEach(a => a.classList.toggle("on", a.dataset.for === s.id || a.dataset.for === RAIL[s.id])); links.forEach(a => a.classList.toggle("on", a.getAttribute("href") === "#" + s.id));
  if (st === "roll") { const p = prog(rEl) * 6, i = Math.floor(p), f = p - i; rbar.forEach((b, k) => b.style.transform = "scaleX(" + (k < i ? 1 : k === i ? f : 0) + ")");
    if (i !== lastStep) { lastStep = i; rsteps.forEach((e, k) => e.classList.toggle("on", k === i)); S.cue("tick"); if (i === 3) { W.roll(live.u != null ? live.u : .5); S.cue("roll"); } if (i === 4) S.cue("win"); } } }
addEventListener("scroll", onScroll, { passive: true }); addEventListener("resize", onScroll);

// ---- Bitcoin, live
const blockHtml = (b, u, fresh) => `<div class="bk${fresh ? " new" : ""}"><div class="h">${fmt.num(b.height)}</div><div class="m">${fmt.num(b.txs)} txs · ${b.feeRate != null ? b.feeRate.toFixed(1) + " sat/vB" : D}<br>${b.pool || "unknown pool"} · ${fmt.ago(b.time)}</div><div class="r"><i>roll</i> ${u != null ? u.toFixed(6) : D}</div></div>`;
let seen = null;
async function btc(){ try { const b = await api("btc"); live.btc = b; const tip = b.blocks[0];
    const rolls = await Promise.all(b.blocks.slice(0, 9).map(x => roll(x.hash)));
    const minedSec = Math.max(0, Date.now() / 1000 - tip.time);
    $("#blocks").innerHTML = `<div class="bk mine"><div class="h">${fmt.num(tip.height + 1)}</div><div class="m">being mined<br>${Math.floor(minedSec / 60)}m ${Math.round(minedSec % 60)}s so far</div><div class="r"><i>roll</i> —</div></div>` + b.blocks.slice(0, 9).map((x, i) => blockHtml(x, rolls[i].u, i === 0 && seen && seen !== x.hash)).join("");
    live.u = rolls[0].u; live.tipHash = tip.hash; set("navTip", fmt.num(tip.height)); set("nh", fmt.num(tip.height + 1)); set("sLast", fmt.num(tip.height) + " · " + fmt.ago(tip.time));
    set("since", "the last block was " + fmt.ago(tip.time) + " · a block rolls once it's 2 deep");
    set("sBtc", b.usd ? fmt.usd(b.usd, 0) : D); set("cTip", fmt.num(tip.height)); set("cFee", b.fees ? b.fees.fastest + " sat/vB" : D);
    set("cPool", b.mempool ? fmt.num(b.mempool.count) + " txs" : D); set("cAvg", b.adjust && b.adjust.avgMs ? (b.adjust.avgMs / 6e4).toFixed(1) + " min" : D); set("cHalv", fmt.num(b.halving - tip.height) + " blocks");
    // the roll walkthrough, with the real latest block
    const r1 = b.blocks[1] ? await roll(b.blocks[1].hash) : null;
    set("r0a", fmt.num(tip.height)); set("r0b", tip.pool || D); set("r0c", tip.nonce != null ? fmt.num(tip.nonce) : D); set("r1a", b.blocks[1] ? "block " + fmt.num(b.blocks[1].height) : D);
    if (b.blocks[1]) { $("#r3a").innerHTML = "<i>hash</i> " + b.blocks[1].hash.slice(0, 32) + "…<br><i>sha256</i> <b>" + r1.h.slice(0, 13) + "</b>" + r1.h.slice(13, 40) + "…"; set("r3b", r1.u.toFixed(10)); }
    set("r5a", b.usd ? fmt.usd(b.usd, 0) : D); set("oLive", b.usd ? "BTC " + fmt.usd(b.usd, 0) + " · live" : "BTC —");
    // fairness: what a miner would throw away
    if (tip.reward != null) { const btcR = tip.reward / 1e8; set("fBtc", btcR.toFixed(4) + " BTC · block " + fmt.num(tip.height)); set("fUsd", b.usd ? fmt.usd(btcR * b.usd, 0) : D); set("fFees", tip.fees != null ? (tip.fees / 1e8).toFixed(4) + " BTC" : D); set("fH", fmt.num(tip.height));
      set("fCap", fmt.sats(tip.reward * .01) + (b.usd ? " · " + fmt.usd(btcR * .01 * b.usd, 0) : "")); }
    if (!$("#dh").value) { $("#dh").value = b.blocks[1] ? b.blocks[1].height : tip.height; replay(+$("#dh").value, true); }
    W.setBlock(b.blocks[1] || tip);
    if (seen && seen !== tip.hash) { toast("new block " + fmt.num(tip.height) + " · it rolls " + live.u.toFixed(6)); W.roll(live.u); S.cue("roll"); setTimeout(() => S.cue("win"), 1700); term.print("block <i>" + fmt.num(tip.height) + "</i> found · roll " + live.u.toFixed(8)); }
    seen = tip.hash; odds(); }
  catch (e) { set("since", "can't read Bitcoin right now · retrying"); if (!live.btc) $("#blocks").innerHTML = '<div class="bk mine"><div class="h">—</div><div class="m">mempool.space isn\'t answering. Retrying.</div></div>'; } }

// ---- replay any block
async function replay(h, quiet){ if (!(h >= 0)) return toast("enter a block height"); set("dAt", "reading block " + fmt.num(h) + "…");
  try { const b = await api("block", { h }), r = await roll(b.hash);
    $("#dHash").innerHTML = "<i>" + b.hash.match(/^0*/)[0] + "</i>" + b.hash.replace(/^0*/, ""); $("#dSha").innerHTML = "<b>" + r.h.slice(0, 13) + "</b>" + r.h.slice(13);
    $("#dU").textContent = r.u.toFixed(10); $("#dPin").style.left = "calc(" + (r.u * 100).toFixed(3) + "% - 1px)";
    set("dH2", fmt.num(b.height)); set("dPool", b.pool || D); set("dNonce", b.nonce != null ? fmt.num(b.nonce) : D); set("dTok", "token " + (r.u * 100).toFixed(4) + "% of the way along");
    set("dAt", "block " + fmt.num(b.height) + " · " + new Date(b.time * 1000).toISOString().slice(0, 16).replace("T", " ") + " UTC");
    if (!quiet) { W.roll(r.u); S.cue("roll"); setTimeout(() => S.cue("win"), 1700); term.print("replayed <i>" + fmt.num(b.height) + "</i> · roll " + r.u.toFixed(10)); } return r.u; }
  catch (e) { set("dAt", e.message || "can't read that block"); toast(e.message || "can't read that block"); } }
$("#df").addEventListener("submit", e => { e.preventDefault(); replay(parseInt($("#dh").value, 10)); });
$("#dTip").addEventListener("click", () => { if (!live.btc) return; $("#dh").value = live.btc.blocks[0].height; replay(live.btc.blocks[0].height); });
$("#dRand").addEventListener("click", () => { if (!live.btc) return; const h = Math.floor(Math.random() * live.btc.tip); $("#dh").value = h; replay(h); });
$("#dHalv").addEventListener("click", () => { $("#dh").value = 840000; replay(840000); });

// ---- your odds
const oB = $("#oBag"), oE = $("#oEli"), oV = $("#oVol"), oF = $("#oFee");
const bagOf = () => Math.round(1e5 * Math.pow(10, oB.value / 100 * 3)), volOf = () => 1e3 * Math.pow(10, oV.value / 100 * 4);
function quote(bag, eli, vol, fee){ const p = bag >= 1e5 ? Math.min(1, bag / (eli * SUPPLY)) : 0, b = live.btc, bpd = b && b.adjust && b.adjust.avgMs ? 864e5 / b.adjust.avgMs : null;
  const dayFees = vol * fee, pot = bpd ? dayFees / bpd : null, usd = b && b.usd;
  return { p, bpd, pot, potSats: pot != null && usd ? pot / usd * 1e8 : null, day: bpd ? 1 - Math.pow(1 - p, bpd) : null, wins30: bpd ? p * bpd * 30 : null, exp30: usd ? dayFees * p * 30 / usd : null }; }
function odds(){ const bag = bagOf(), eli = oE.value / 100, vol = volOf(), fee = oF.value / 1e4, q = quote(bag, eli, vol, fee);
  set("oBagL", fmt.num(bag) + " · " + (bag / SUPPLY * 100).toFixed(bag / SUPPLY >= .001 ? 2 : 3) + "%"); set("oEliL", Math.round(eli * 100) + "%"); set("oVolL", fmt.short(vol)); set("oFeeL", (fee * 100).toFixed(2) + "%" + (oF.value == 30 ? " · the curve" : " · after graduation"));
  set("oDay", q.day == null ? D : (q.day * 100).toFixed(q.day < .01 ? 3 : 1) + "%"); set("oBlk", q.p ? "1 in " + fmt.num(Math.round(1 / q.p)) : "under 100,000 sits out"); set("oBpd", q.bpd ? q.bpd.toFixed(1) : D);
  set("oPot", q.pot == null ? D : fmt.usd(q.pot) + (q.potSats != null ? " · " + fmt.sats(q.potSats) : "")); set("oWins", q.wins30 == null ? D : q.wins30.toFixed(2)); set("oExp", q.exp30 == null ? D : (q.exp30).toFixed(8) + " BTC"); }
[oB, oE, oV, oF].forEach(e => e.addEventListener("input", odds)); odds();

// ---- the pot: WBTC, live
async function wbtc(){ try { const w = await api("wbtc"); live.wbtc = w; set("pPx", w.price ? fmt.usd(w.price, 0) : D); cls(set("p24", fmt.pct(w.ch24h)), w.ch24h); set("pLiq", fmt.short(w.liq)); set("pHol", fmt.num(w.holders)); set("pSup", w.supply != null ? fmt.num(w.supply, 2) + " BTC" : D);
    set("pSat", w.price ? "$" + (w.price / 1e8).toFixed(6) : D);
    const ck = (id, ok, txt) => { const e = $("#" + id); e.className = "chk " + (ok == null ? "" : ok ? "y" : "n"); e.innerHTML = "<i></i>" + txt; };
    ck("pMint", w.mintAuthority == null ? (w.decimals == null ? null : true) : false, w.decimals == null ? "mint authority · can't read the chain right now" : w.mintAuthority ? "mint authority set · " + fmt.short4(w.mintAuthority) + " (the bridge mints when BTC is locked)" : "mint authority off");
    ck("pFrz", w.freezeAuthority == null ? (w.decimals == null ? null : true) : false, w.decimals == null ? "freeze authority · can't read the chain right now" : w.freezeAuthority ? "freeze authority set · " + fmt.short4(w.freezeAuthority) : "freeze authority off");
    set("pAt", "read " + new Date().toISOString().slice(11, 19) + " UTC"); } catch (e) { set("pAt", "can't read WBTC right now · retrying"); } }
async function draws(){ try { const l = await api("draws"); live.draws = l; const s = l.sum; set("sRolls", s && s.rolls != null ? fmt.num(s.rolls) : D); set("sOut", s && s.btc != null ? (+s.btc).toFixed(6) + " BTC" : D); set("pPot", s && s.pot != null ? fmt.sats(s.pot) : D);
    set("lAt", l.live ? l.draws.length + " draws" : "waiting for launch");
    if (l.draws.length) $("#lRows").innerHTML = l.draws.map(d => `<tr><td><b>${fmt.num(d.height)}</b></td><td>${(+d.u).toFixed(8)}</td><td class="hide-m">${fmt.sats(d.sats)}</td><td>${fmt.short4(d.winner)}</td><td>${d.tx ? `<a href="https://solscan.io/tx/${d.tx}" target="_blank" rel="noopener" style="text-decoration:underline">${d.tx.slice(0, 6)}…</a>` : (d.note || "rolled over")}</td></tr>`).join(""); }
  catch (e) { set("lAt", "can't read the draws right now"); } }

// ---- terminal
term.add("block", "block [height] · roll a block", async a => { const h = a[0] ? parseInt(a[0].replace(/,/g, ""), 10) : live.btc && live.btc.blocks[0].height; const u = await replay(h); return u != null ? "block " + fmt.num(h) + " rolls " + u.toFixed(10) : ""; });
term.add("tip", "the latest Bitcoin block", async () => { await btc(); const b = live.btc && live.btc.blocks[0]; return b ? `block ${fmt.num(b.height)} · ${b.pool || "?"} · ${fmt.ago(b.time)} · nonce ${fmt.num(b.nonce)} · roll ${live.u.toFixed(8)}` : "can't read Bitcoin right now"; });
term.add("odds", "odds <bag> · your odds per block", a => { const bag = +String(a[0] || "1e7").replace(/[,_]/g, ""), q = quote(bag, .6, 1e5, .003); return q.p ? `bag ${fmt.num(bag)} · 60% eligible · 1 in ${fmt.num(Math.round(1 / q.p))} per block · ${q.day != null ? (q.day * 100).toFixed(2) + "% chance today" : ""}` : "under 100,000 sits out"; });
term.add("btc", "BTC price", async () => { await btc(); return live.btc && live.btc.usd ? "BTC " + fmt.usd(live.btc.usd, 0) : "can't read the price right now"; });
term.add("rules", "the ten rules", () => $$("#rules .rules div").map(d => "  " + d.querySelector("span").textContent + " " + d.querySelector("b").textContent.padEnd(12) + d.querySelector("p").textContent).join("\n"));
term.add("ca", "the contract address", () => CFG.ca || "not launched yet. the address appears here at launch.");
term.add("sound", "sound on | off", () => { sb.click(); return S.on ? "sound on" : "sound off"; });
if (CFG.ca) { $("#navcta").textContent = "Buy $NONCE"; $("#navcta").href = "https://pump.fun/coin/" + CFG.ca; $("#navcta").target = "_blank"; }

// ---- start
(async () => { W.R.compile(W.S, W.cam); W.frame(); onScroll(); raf = requestAnimationFrame(loop);
  const skip = reduce || Q.has("nointro") || sessionStorage.getItem("nonce:intro") || location.hash || scrollY > 40;
  if (!skip) playIntro(); else document.documentElement.classList.remove("i");
  btc(); wbtc(); draws(); setInterval(btc, 30e3); setInterval(wbtc, 45e3); setInterval(draws, 30e3);
  setInterval(() => { const b = live.btc && live.btc.blocks[0]; if (!b) return; const s = Math.max(0, Date.now() / 1000 - b.time), m = $("#blocks .bk.mine .m"); if (m) m.innerHTML = "being mined<br>" + Math.floor(s / 60) + "m " + Math.round(s % 60) + "s so far"; set("sLast", fmt.num(b.height) + " · " + fmt.ago(b.time)); }, 1000); })();
$("#again").addEventListener("click", e => { e.preventDefault(); scrollTo({ top: 0, behavior: "instant" }); setTimeout(() => { onScroll(); playIntro(); }, 60); });
