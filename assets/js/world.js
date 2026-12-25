// nonce · the world: a Bitcoin-orange die, the latest block hash orbiting it, holders as coins on the floor, the chain behind.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";

const rng = s => () => (s = (s * 48271) % 2147483647) / 2147483647;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2, eout = t => 1 - Math.pow(1 - t, 3);
function soft(col, a, p = 2.2){ const N = 256, c = document.createElement("canvas"); c.width = c.height = N; const x = c.getContext("2d"), g = x.createRadialGradient(N / 2, N / 2, 0, N / 2, N / 2, N / 2);
  for (let i = 0; i <= 24; i++) { const t = i / 24; g.addColorStop(t, `rgba(${col},${(a * Math.pow(1 - t, p)).toFixed(4)})`); } x.fillStyle = g; x.fillRect(0, 0, N, N); const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; return tx; }
function ringCanvas(){ const c = document.createElement("canvas"); c.width = 4096; c.height = 128; return c; }
function drawRing(c, txt, dimZeros, alpha){ const x = c.getContext("2d"), W = c.width, H = c.height; x.clearRect(0, 0, W, H); const step = W / txt.length;
  x.font = "500 " + Math.min(64, Math.round(step * 1.62)) + "px JB, monospace"; x.textBaseline = "middle";
  let lead = true; for (let i = 0; i < txt.length; i++) { const ch = txt[i]; if (ch !== "0") lead = false; if (ch === " ") lead = true;
    x.fillStyle = dimZeros && lead && ch === "0" ? "rgba(255,170,80,.4)" : `rgba(255,225,180,${alpha || .95})`; x.fillText(ch, i * step + step * .15, H / 2); } }
function noiseTex(seed, k){ const N = 512, c = document.createElement("canvas"); c.width = c.height = N; const x = c.getContext("2d"), r = rng(seed), d = x.createImageData(N, N);
  for (let i = 0; i < N * N; i++) { const v = 128 + (r() - .5) * k; d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = v; d.data[i * 4 + 3] = 255; } x.putImageData(d, 0, 0);
  x.globalAlpha = .08; x.strokeStyle = "#fff"; for (let i = 0; i < 70; i++) { x.lineWidth = r() * 1.2; x.beginPath(); const a = r() * N, b = r() * N; x.moveTo(a, b); x.lineTo(a + (r() - .5) * 160, b + (r() - .5) * 40); x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }
function pipTex(){ const N = 256, c = document.createElement("canvas"); c.width = c.height = N; const x = c.getContext("2d"), g = x.createRadialGradient(N / 2, N / 2 - 10, 0, N / 2, N / 2, N / 2);
  g.addColorStop(0, "#fffaf0"); g.addColorStop(.45, "#ffe2b0"); g.addColorStop(.8, "#ffab4a"); g.addColorStop(1, "#c85a08"); x.fillStyle = g; x.beginPath(); x.arc(N / 2, N / 2, N / 2, 0, 7); x.fill(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
const FACES = { px: 3, nx: 4, py: 5, ny: 2, pz: 1, nz: 6 };
const PIPS = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]] };
// which rotation puts each face on top (seen from the camera)
const TOP = { 5: new THREE.Euler(0, 0, 0), 2: new THREE.Euler(Math.PI, 0, 0), 1: new THREE.Euler(-Math.PI / 2, 0, 0), 6: new THREE.Euler(Math.PI / 2, 0, 0), 3: new THREE.Euler(0, 0, Math.PI / 2), 4: new THREE.Euler(0, 0, -Math.PI / 2) };
function die(size){ const g = new THREE.Group(), h = size / 2, NZ = noiseTex(7, 40);
  const body = new THREE.MeshPhysicalMaterial({ color: 0xffa62a, roughness: .3, metalness: 0, clearcoat: 1, clearcoatRoughness: .05, emissive: 0xff7a10, emissiveIntensity: .1, envMapIntensity: 1.25, roughnessMap: NZ, bumpMap: NZ, bumpScale: .4, clearcoatRoughnessMap: NZ });
  g.add(new THREE.Mesh(new RoundedBoxGeometry(size, size, size, 8, size * .16), body));
  const PT = pipTex(), pipM = new THREE.MeshBasicMaterial({ map: PT, color: new THREE.Color(1.25, 1.15, 1.05) }), pipG = new THREE.CircleGeometry(size * .088, 40), s = size * .28,
    rimG = new THREE.TorusGeometry(size * .1, size * .014, 10, 48), rimM = new THREE.MeshStandardMaterial({ color: 0xffd9a0, metalness: 1, roughness: .25 });
  const put = (n, axis, sign) => PIPS[n].forEach(([a, b]) => { const m = new THREE.Mesh(pipG, pipM), p = new THREE.Vector3(); const [u, v] = axis === "x" ? ["z", "y"] : axis === "y" ? ["x", "z"] : ["x", "y"];
    p[u] = a * s * (axis === "x" ? -sign : 1); p[v] = b * s * (axis === "y" ? sign : -1); p[axis] = sign * (h + .001); m.position.copy(p);
    if (axis === "x") m.rotation.y = sign * Math.PI / 2; if (axis === "y") m.rotation.x = -sign * Math.PI / 2; if (axis === "z" && sign < 0) m.rotation.y = Math.PI; g.add(m);
    const rim = new THREE.Mesh(rimG, rimM); rim.position.copy(p); rim.position[axis] = sign * (h + .002); if (axis === "x") rim.rotation.y = Math.PI / 2; if (axis === "y") rim.rotation.x = Math.PI / 2; g.add(rim); });
  put(FACES.px, "x", 1); put(FACES.nx, "x", -1); put(FACES.py, "y", 1); put(FACES.ny, "y", -1); put(FACES.pz, "z", 1); put(FACES.nz, "z", -1); return g; }
function block(size, mined){ const g = new THREE.Group(), geo = new RoundedBoxGeometry(size, size, size, 2, size * .06);
  g.add(new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({ color: mined ? 0x0c0907 : 0x2a1a0e, metalness: .3, roughness: .3, clearcoat: .8, emissive: mined ? 0x000000 : 0x4a2008, emissiveIntensity: .35 })));
  g.add(new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(size * 1.004, size * 1.004, size * 1.004)), new THREE.LineBasicMaterial({ color: mined ? 0x7a4a20 : 0xffa24a, transparent: true, opacity: mined ? .45 : .7 })));
  const t = new THREE.Mesh(new THREE.PlaneGeometry(size * .92, size * .92), new THREE.MeshBasicMaterial({ map: soft(mined ? "90,60,40" : "255,140,50", mined ? .25 : .32, 1.2), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); t.rotation.x = -Math.PI / 2; t.position.y = size / 2 + .003; g.add(t); return g; }

export class World {
  constructor(canvas, o){ this.o = o || {}; const low = this.low = !!this.o.low, dpr = Math.min(window.devicePixelRatio || 1, low ? 1 : 1.75); this.cv = canvas;
    const R = this.R = new THREE.WebGLRenderer({ canvas, antialias: !low, powerPreference: "high-performance", preserveDrawingBuffer: !!this.o.keep }); R.setPixelRatio(dpr);
    R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = .92; R.outputColorSpace = THREE.SRGBColorSpace;
    const S = this.S = new THREE.Scene(); S.background = new THREE.Color(0x070605); S.fog = new THREE.Fog(0x070605, 10, 28);
    { const E = new THREE.Scene(); E.background = new THREE.Color(0x020202); const pan = (col, i, pos, sz) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(...sz), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(i), side: THREE.DoubleSide })); m.position.set(...pos); m.lookAt(0, 0, 0); E.add(m); };
      pan(0xfff0e0, 4, [-3, 5, 3], [3, .6]); pan(0xffb070, 2.5, [5, 2, 2], [.6, 4]); pan(0xffffff, 1.5, [0, 3, -6], [6, .4]); pan(0x301808, 1, [0, -4, 0], [10, 10]);
      S.environment = new THREE.PMREMGenerator(R).fromScene(E, .02).texture; }
    this.cam = new THREE.PerspectiveCamera(30, 1, .1, 120);
    const key = new THREE.SpotLight(0xffe8d0, 22, 20, .45, .7, 2); key.position.set(-4, 6, 3); key.target.position.set(0, 1, 0); S.add(key, key.target);
    S.add(new THREE.HemisphereLight(0xffd0a0, 0x100804, .18)); const rimL = new THREE.DirectionalLight(0xffb060, 1.4); rimL.position.set(4, 2, -3); S.add(rimL); const back = new THREE.DirectionalLight(0xffe0c0, 2.2); back.position.set(-1, 5, -6); S.add(back);
    this.inner = new THREE.PointLight(0xff8a2a, 6, 4, 2); this.inner.position.set(0, 1.25, 0); S.add(this.inner);
    // the die
    this.D = die(1.3); this.base = new THREE.Vector3(0, 1.25, 0); this.D.position.copy(this.base); this.rest = new THREE.Quaternion().setFromEuler(new THREE.Euler(.5, .72, .12)); this.D.quaternion.copy(this.rest); S.add(this.D);
    // rings: the latest block hash, and that block's nonce
    this.rc1 = ringCanvas(); this.rc2 = ringCanvas(); drawRing(this.rc1, "0".repeat(64) + "  " + "0".repeat(64), true); drawRing(this.rc2, "nonce —", false, .6);
    const mk = (c, r, hgt, op) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8;
      return new THREE.Mesh(new THREE.CylinderGeometry(r, r, hgt, 160, 1, true), new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: op, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })); };
    this.ring1 = mk(this.rc1, 1.45, .13, 1); this.ring1.rotation.set(.32, 0, -.12); this.ring2 = mk(this.rc2, 1.19, .09, .55); this.ring2.rotation.set(-.5, .4, .35);
    this.thin = new THREE.Mesh(new THREE.TorusGeometry(1.45, .004, 6, 200), new THREE.MeshBasicMaterial({ color: 0xffa050, transparent: true, opacity: .45 })); this.thin.rotation.set(Math.PI / 2 + .32, 0, -.12);
    S.add(this.ring1, this.ring2, this.thin);
    // the chain
    const pts = []; this.blocks = []; for (let k = 1; k <= 9; k++) for (const sg of [-1, 1]) { const s = .74 - k * .022, b = block(s, sg === 1 && k === 1); b.position.set(sg * (1.9 + k * 1.45), s / 2, -.9 - k * .5); b.rotation.y = .5; S.add(b); this.blocks.push(b); pts.push(b.position.clone()); }
    this.chain = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.sort((a, b) => a.x - b.x)), 300, .008, 4, false), new THREE.MeshBasicMaterial({ color: 0xff9a3a, transparent: true, opacity: .5 })); S.add(this.chain);
    // floor and light pool
    { const c = document.createElement("canvas"); c.width = c.height = 512; const x = c.getContext("2d"), g = x.createRadialGradient(256, 256, 0, 256, 256, 256); for (let i = 0; i <= 20; i++) { const t = i / 20; g.addColorStop(t, `rgba(16,11,8,${(t < .3 ? 1 : Math.max(0, 1 - Math.pow((t - .3) / .7, 1.4))).toFixed(3)})`); } x.fillStyle = g; x.fillRect(0, 0, 512, 512);
      const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; const f = new THREE.Mesh(new THREE.CircleGeometry(18, 96), new THREE.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false })); f.rotation.x = -Math.PI / 2; f.renderOrder = -1; S.add(f); }
    const add = (tex, pos, sc) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); m.position.set(...pos); m.scale.set(...sc); m.rotation.x = -Math.PI / 2; S.add(m); return m; };
    this.pool = add(soft("255,130,40", .6), [0, .004, 0], [4.4, 4.4, 1]);
    // holders: small gold coins; one of them wins each roll
    { const r = rng(21), N = low ? 160 : 320; this.coins = []; const G = new THREE.CylinderGeometry(.05, .05, .012, 20), M = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: .55, roughness: .6, emissive: 0x2a1203 }), I = new THREE.InstancedMesh(G, M, N), m = new THREE.Matrix4(), col = new THREE.Color();
      for (let i = 0; i < N; i++) { const a = r() * 6.283, d = 1.35 + Math.pow(r(), .8) * 3.2, sz = .6 + r() * .9, p = new THREE.Vector3(Math.cos(a) * d, .02, Math.sin(a) * d * .75 - .3);
        m.compose(p, new THREE.Quaternion().setFromEuler(new THREE.Euler((r() - .5) * .3, 0, (r() - .5) * .3)), new THREE.Vector3(sz, sz, sz)); I.setMatrixAt(i, m); I.setColorAt(i, col.setHSL(.09, .75, .45 + r() * .2)); this.coins.push(p); }
      S.add(I); this.I = I; }
    this.W0 = new THREE.Mesh(new THREE.CylinderGeometry(.085, .085, .02, 32), new THREE.MeshBasicMaterial({ color: 0xfff1d6, transparent: true })); S.add(this.W0);
    this.wg = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft("255,210,150", .9), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); this.wg.scale.setScalar(.6); S.add(this.wg);
    this.wpool = add(soft("255,180,90", .35), [0, .006, 0], [.8, .8, 1]);
    this.beam = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: 0xffc070, transparent: true, opacity: .8, blending: THREE.AdditiveBlending, depthWrite: false })); S.add(this.beam);
    this.halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft("255,130,40", .3), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); this.halo.scale.setScalar(4.4); S.add(this.halo);
    this.sparks = []; { const r = rng(9), tex = soft("255,200,140", 1); for (let i = 0; i < (low ? 24 : 60); i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .3 + r() * .7 })); const a = r() * 6.28, d = 1.2 + r() * 5;
      s.userData = { a, d, y: .3 + r() * 3, v: .02 + r() * .05 }; s.scale.setScalar(.02 + r() * .045); S.add(s); this.sparks.push(s); } }
    { const r = rng(5), P = []; for (let i = 0; i < 400; i++) P.push((r() - .5) * 70, 2 + r() * 22, -16 - r() * 24); const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); S.add(new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffe6c8, size: .06, transparent: true, opacity: .35, fog: false }))); }
    this.C = new EffectComposer(R); this.C.addPass(new RenderPass(S, this.cam)); if (!low) { this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .55, .5, .82); this.C.addPass(this.bloom); } this.C.addPass(new OutputPass());
    this.states = {
      intro: { cam: [0, 2.6, 9.5], look: [0, 2.3, 0], shift: 0 },
      hero: { cam: [0, 3.5, 12.6], look: [0, 1.0, 0], shift: .22 },
      chain: { cam: [0, 2.2, 13.5], look: [0, 2.9, 0], shift: 0 },
      roll: { cam: [.8, 3.0, 11], look: [0, .9, 0], shift: -.21 },
      wide: { cam: [0, 9, 13], look: [0, -1.2, -1], shift: 0 },
      close: { cam: [0, 3, 11], look: [0, -.25, 0], shift: 0 } };
    this.cur = { cam: new THREE.Vector3(...this.states.hero.cam), look: new THREE.Vector3(...this.states.hero.look), shift: .22 }; this.target = "hero";
    this.rollT = null; this.from = new THREE.Quaternion(); this.to = this.rest.clone(); this.win = 0; this.winT = 0; this.introT = null; this.last = performance.now(); this.t0 = this.last;
    this.pickWinner(.37); this.resize(); addEventListener("resize", () => this.resize()); }
  resize(){ const w = innerWidth, h = innerHeight; this.R.setSize(w, h, false); this.C.setSize(w, h); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.w = w; this.h = h; if (this.bloom) this.bloom.resolution.set(w / 2, h / 2); }
  go(n){ if (this.states[n]) this.target = n; }
  intro(t){ this.introT = t; }
  // the latest block: its hash on the ring, its nonce on the inner ring
  setBlock(b){ if (!b || !b.hash) return; drawRing(this.rc1, b.hash + "  " + b.hash, true); this.ring1.material.map.needsUpdate = true;
    drawRing(this.rc2, Array.from({ length: 6 }, () => "nonce " + (b.nonce != null ? b.nonce.toLocaleString("en-US") : "—") + "   ·   block " + b.height.toLocaleString("en-US")).join("   ·   "), false, .6); this.ring2.material.map.needsUpdate = true; }
  // the visual winner: a coin chosen by u in [0, 1)
  pickWinner(u){ if (!this.right) this.right = this.coins.map((p, i) => i).filter(i => this.coins[i].x > .4 && this.coins[i].z > -1.2); this.win = this.right[Math.floor(clamp(u, 0, .9999) * this.right.length)]; this.winT = 0; const p = this.coins[this.win].clone().setY(.02);
    this.W0.position.copy(p); this.wg.position.copy(p).setY(.06); this.wpool.position.set(p.x, .006, p.z);
    const a0 = this.base.clone().add(new THREE.Vector3(.25, -.5, .35)), mid = a0.clone().lerp(p, .5).add(new THREE.Vector3(0, .6, 0)); this.arc = new THREE.QuadraticBezierCurve3(a0, mid, p); }
  // tumble, then land on a face picked by u
  roll(u){ const face = 1 + Math.floor(clamp(u, 0, .9999) * 6); this.from.copy(this.D.quaternion); const e = TOP[face];
    this.to = new THREE.Quaternion().setFromEuler(new THREE.Euler(.5, .72, .12)).multiply(new THREE.Quaternion().setFromEuler(e)); this.rollT = 0; this.u = u; return face; }
  frame(now){ now = now || performance.now(); const dt = Math.min(.05, (now - this.last) / 1000); this.last = now; const time = (now - this.t0) / 1000;
    let st = this.states[this.target], k = 1 - Math.pow(.025, dt);
    if (this.introT != null) { const t = this.introT, a = this.states.intro, b = this.states.hero, m = ease(clamp((t - .5) / .5, 0, 1)); st = { cam: a.cam.map((v, i) => lerp(v, b.cam[i], m)), look: a.look.map((v, i) => lerp(v, b.look[i], m)), shift: lerp(0, b.shift, m) }; k = 1; }
    const mob = this.w <= 820, shift = mob ? 0 : st.shift;
    this.cur.cam.lerp(new THREE.Vector3(...st.cam), k); this.cur.look.lerp(new THREE.Vector3(...st.look), k); this.cur.shift = lerp(this.cur.shift, shift, k);
    this.cam.position.copy(this.cur.cam).multiplyScalar(mob ? 1.45 : 1); this.cam.lookAt(this.cur.look); this.cam.setViewOffset(this.w, this.h, -this.cur.shift * this.w, mob ? this.h * .2 : 0, this.w, this.h);
    // the die: idle drift, or a roll in progress
    const D = this.D; let hop = 0;
    if (this.rollT != null) { this.rollT = Math.min(1, this.rollT + dt / 1.7); const t = this.rollT, spin = new THREE.Quaternion().setFromEuler(new THREE.Euler((1 - eout(t)) * 9.4, (1 - eout(t)) * 6.1, (1 - eout(t)) * 3.3));
      D.quaternion.copy(this.from).slerp(this.to, eout(t)).multiply(spin); hop = Math.sin(Math.min(1, t * 1.15) * Math.PI) * .9 * (1 - t * .5);
      if (t >= 1) { this.rollT = null; this.rest.copy(this.to); this.pickWinner(this.u); } }
    else { const wob = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.sin(time * .6) * .04, time * .08, Math.cos(time * .5) * .03)); D.quaternion.copy(this.rest).multiply(wob); }
    D.position.set(this.base.x, this.base.y + hop + Math.sin(time * 1.1) * .04, this.base.z);
    if (this.introT != null) { const t = this.introT; D.position.y += (1 - eout(clamp(t / .35, 0, 1))) * 3.5; this.pool.material.opacity = clamp((t - .25) / .15, 0, 1); }
    this.inner.position.copy(D.position); this.halo.position.copy(D.position).add(new THREE.Vector3(0, .1, -1.6));
    [this.ring1, this.ring2, this.thin].forEach(r => r.position.copy(D.position)); this.thin.position.y -= .09; this.ring2.position.y += .05;
    this.ring1.rotation.y = time * .12; this.ring2.rotation.y = .4 - time * .18;
    // winner light grows in after each roll
    this.winT = Math.min(1, this.winT + dt * 1.4); const wk = this.rollT != null ? 0 : eout(this.winT);
    this.W0.material.opacity = wk; this.wg.material.opacity = wk; this.wpool.material.opacity = wk;
    if (this.arc && wk > 0) { this.beam.geometry.dispose(); const pts = []; for (let i = 0; i <= 40; i++) pts.push(this.arc.getPoint(i / 40 * wk)); this.beam.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, .007, 5, false); }
    this.beam.visible = wk > .02;
    this.sparks.forEach(s => { const u = s.userData; u.y += u.v * dt; if (u.y > 3.6) u.y = .3; s.position.set(Math.cos(u.a + time * .03) * u.d, u.y, Math.sin(u.a + time * .03) * u.d * .6 - .5); });
    this.C.render(); }
  snapshot(){ this.C.render(); return this.cv.toDataURL("image/png"); } }
