// The sound of the piano. Real recordings supply the tone; every string plays its own copy at its own pitch, so tuning,
// muting, voicing, dampers and soundboards still act string by string. Until the recordings arrive, and for tacks, plucks
// and sympathetic ringing, the strings are computed.
// Each of the 226 strings is a bank of decaying partials that keeps ringing between strikes, so re-striking,
// damping, detuning, sympathetic resonance and soundboard changes all behave like the real thing.
// The class is self-contained because its source text is also loaded into the audio thread.
export class PianoDSP {
  constructor(sr) {
    this.sr = sr; this.KM = 72; this.str = []; this.byNote = []; this.rand = 1; this.sym = 1;
    this.keyDown = new Uint8Array(88); this.pedal = 0; this.damperWear = new Float32Array(88); this.energy = new Float32Array(228);
    this.bridge = 0; this.bufM = new Float32Array(128); this.bridgeBuf = new Float32Array(128); this.last = new Float32Array(128);
    this.noise = []; this.queue = []; this.now = 0; this.gain = 1; this.rattle = 1; this.env = 0; this.nz = 0; this.hpL = 0; this.hpR = 0; this.xl = 0; this.xr = 0; this.lpB = 0;
    this.bank = null; this.voices = []; this.vL = new Float32Array(128); this.vR = new Float32Array(128); this.rL = new Float32Array(128); this.rR = new Float32Array(128); this.rm = new Float32Array(128); this.eq = [];
    this.setBoard('cracked');
  }
  rnd() { this.rand = (this.rand * 16807) % 2147483647; return this.rand / 2147483647; }
  // strings: [{n, j, cnt, f, B}]
  init(strings) {
    this.byNote = Array.from({ length: 88 }, () => []);
    this.str = strings.map((s, id) => {
      const K = Math.max(3, Math.min(s.cnt === 1 ? 64 : s.cnt === 2 ? 48 : 30, Math.floor(10500 / s.f)));
      const o = { id, n: s.n, j: s.j, cnt: s.cnt, f: s.f, f0: s.f0 || s.f, cents: 0, eff: 0, rec: 0, B: s.B, K, act: 0, on: s.on !== false, mute: false, re: new Float64Array(K), im: new Float64Array(K), cw: new Float64Array(K), sw: new Float64Array(K), c: new Float64Array(K), s: new Float64Array(K), sg: new Float64Array(K), amp: new Float64Array(K), xr: new Float64Array(6), xi: new Float64Array(6), xe: 0, damped: true, e: 0 };
      const x = s.n / 87; o.pan = (x - .5) * .9; o.gl = Math.cos((o.pan + 1) * Math.PI / 4); o.gr = Math.sin((o.pan + 1) * Math.PI / 4);
      const beta = 1 / (8 + 4 * Math.max(0, (s.n - 40) / 47));
      for (let k = 0; k < K; k++) o.amp[k] = Math.sin(Math.PI * (k + 1) * beta) * (.75 + .5 * this.rnd());
      this.byNote[s.n].push(id); this.tune(o); return o;
    });
    for (const o of this.str) { this.setDamp(o, o.n < 67); this.pitch(o); }
  }
  partialHz(o, k) { const h = k + 1; return o.f * h * Math.sqrt((1 + o.B * h * h) / (1 + o.B)); }
  tune(o) { // refresh rotation speeds; decay is kept separately
    for (let k = 0; k < o.K; k++) { const w = 2 * Math.PI * this.partialHz(o, k) / this.sr; o.cw[k] = Math.cos(w); o.sw[k] = Math.sin(w); }
    this.decay(o);
  }
  decay(o) {
    const x = o.n / 87, wear = this.damperWear[o.n];
    // aftersound: strings of one note do not decay alike, which gives the double decay of a real piano
    const spread = o.cnt === 3 ? [1.5, .85, .5][o.j] : o.cnt === 2 ? [1.3, .7][o.j] : .9;
    const t60 = 17 * Math.pow(1 - x, 1.35) + .55, b = this.boardLoss || 1;
    for (let k = 0; k < o.K; k++) {
      const fk = this.partialHz(o, k) / 1000; let s = 6.91 / t60 * spread * b * (1 + .15 * k) + .2 * fk * Math.sqrt(fk) + (o.dead ? 1.1 * fk * (1 + k * .06) : 0);
      if (o.mute) s += 90 + 60 * fk;
      else if (o.damped) { const good = 26 + 26 * x + 40 * fk, bad = 3.2 + 2.5 * x + 1.1 * fk; s += good * (1 - wear) + bad * wear; }
      const r = Math.exp(-s / this.sr); o.c[k] = o.cw[k] * r; o.s[k] = o.sw[k] * r;
    }
  }
  setDamp(o, d) { if (o.damped !== d) { o.damped = d; this.decay(o); } }
  refreshDampers(n) { const d = n < 67 && !this.keyDown[n] && this.pedal < .35; for (const id of this.byNote[n]) this.setDamp(this.str[id], d); }
  setBoard(kind) {
    // soundboard modes: frequency, bandwidth, level. A real board has hundreds; these carry the character.
    const sr = this.sr, P = { cracked: { q: 13, lvl: .62, hi: 1.15, loss: 1.25, crack: 1, f: .95 }, repaired: { q: 21, lvl: 1, hi: .92, loss: 1, crack: 0, f: 1 }, newspruce: { q: 27, lvl: 1.22, hi: .95, loss: .9, crack: 0, f: 1.04 }, plywood: { q: 10, lvl: .55, hi: .72, loss: 1.45, crack: 0, f: 1.12 } }[kind] || {};
    // the recordings already hold a sound board, so a repaired one leaves them alone and the others are heard against it
    const E = { cracked: [['low', 150, -5], ['peak', 420, 4.5, .9], ['high', 2600, 1], -2.5], repaired: [0], newspruce: [['low', 180, 2.2], ['high', 3000, 1.6], 1.6], plywood: [['low', 200, -4], ['peak', 700, 3, .8], ['high', 1500, -7], -3] }[kind] || [0];
    this.eqGain = Math.pow(10, E[E.length - 1] / 20); this.eq = E.slice(0, -1).map(([type, f, db, q = .7]) => { const A = Math.pow(10, db / 40), w = 2 * Math.PI * f / sr, c = Math.cos(w), al = Math.sin(w) / 2 / q, r = 2 * Math.sqrt(A) * al; let b0, b1, b2, a0, a1, a2;
      if (type === 'peak') { b0 = 1 + al * A; b1 = -2 * c; b2 = 1 - al * A; a0 = 1 + al / A; a1 = -2 * c; a2 = 1 - al / A; } else { const g = type === 'low' ? 1 : -1; b0 = A * (A + 1 - g * (A - 1) * c + r); b1 = g * 2 * A * (A - 1 - g * (A + 1) * c); b2 = A * (A + 1 - g * (A - 1) * c - r); a0 = A + 1 + g * (A - 1) * c + r; a1 = -g * 2 * (A - 1 + g * (A + 1) * c); a2 = A + 1 + g * (A - 1) * c - r; }
      return { k: [b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0], z: [0, 0, 0, 0] }; });
    this.boardLoss = P.loss; this.crack = P.crack; this.directHi = P.hi;
    const base = [58, 84, 107, 131, 158, 187, 214, 251, 288, 334, 381, 437, 498, 566, 641, 733, 842, 961, 1105, 1270, 1480, 1720, 2010, 2380, 2850, 3400];
    let seed = 9; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    this.modes = base.map((f0, i) => { const f = f0 * P.f * (1 + (r() - .5) * .04), w = 2 * Math.PI * f / sr, bw = f / P.q + 9, rr = Math.exp(-Math.PI * bw / sr), g = P.lvl * (i < 2 ? .5 : 1) * Math.pow(f / 300, -.12) * 2 * Math.PI * bw / sr * 1.5; const th = r() * 1.2 + .2; return { c: Math.cos(w) * rr, s: Math.sin(w) * rr, re: 0, im: 0, gl: g * Math.cos(th) * 1.25, gr: g * Math.sin(th) * 1.25 * (r() > .8 ? -1 : 1), f }; });
    for (const o of this.str) this.decay(o);
  }
  /* ---- recorded strings ---- */
  // bank: {rate, notes: [{m: midi note, l: layer, f: measured Hz, g: level, at, ls, le, lg, ch: [Int16Array, …]}]}
  setBank(b) {
    if (!b) { this.voices = []; this.bank = null; return; } const lay = [0, 1].map(l => b.notes.filter(s => s.l === l)).filter(a => a.length);
    for (const s of b.notes) s.at = Math.max(1, s.at); // the curve through the samples reads one behind
    for (const s of b.notes) if (s.le && !s.baked) { s.baked = true; const L = Math.round((s.le - s.ls) * b.rate); s.le = Math.min(s.ch[0].length - 4, s.at + Math.round(s.le * b.rate)); s.L = L; const X = Math.round(.08 * b.rate); for (const c of s.ch) for (let i = s.le - X; i < s.le + 4; i++) { const w = Math.min(1, (i - s.le + X) / X); c[i] = c[i] * (1 - w) + c[i - L] * s.lg * w; } }
    if (b.inharm) for (const o of this.str) { o.B = b.inharm[o.n]; this.tune(o); }
    this.bank = { rate: b.rate, lay, map: lay.map(a => Array.from({ length: 88 }, (_, n) => a.reduce((x, y) => Math.abs(y.m - n - 21) < Math.abs(x.m - n - 21) ? y : x))) };
  }
  // strings a hair apart pull each other into step through the bridge, so tiny errors do not beat
  pitch(o) { o.cents = 1200 * Math.log2(o.f / o.f0); this.rates(o.n); }
  rates(n) { const ids = this.byNote[n].map(id => this.str[id]), on = ids.filter(o => o.on && !o.mute), m = on.length ? on.reduce((a, o) => a + o.cents, 0) / on.length : 0; for (const o of ids) { const d = o.cents - m; o.eff = m + (o.mute ? d : d * d * d / (d * d + .12)); } }
  play(n, v, h) {
    const x = n / 87, B = this.bank, two = B.map.length > 1, ids = this.byNote[n].map(id => this.str[id]), live = ids.filter(o => o.on); if (!live.length) return;
    for (const o of this.voices) if (o.n === n) o.kill = 14;
    // one recording per note, never a mix: two takes of a string cancel each other's partials. Their brightness is brought together at the changeover.
    const f = Math.min(1, v + .32 * (h.groove || 0)), l = two && f >= .5 ? 1 : 0, s = B.map[l][n]; // packed felt sounds loud and hard even from a light blow
     this.sound(n, v, f, h, s, two ? (l ? -3 * Math.max(0, 1 - (f - .5) / .2) : 4 * Math.max(0, 1 - (.5 - f) / .25)) : 0, ids, live, x);
    this.rates(n); if (this.voices.length > 72) { let q = 0; const lev = o => o.gl * o.fade * (o.lvl ?? 1); this.voices.forEach((o, i) => { if (lev(o) < lev(this.voices[q])) q = i; }); this.voices[q].kill = 60; }
  }
  sound(n, v, f, h, s, even, ids, live, x) {
    const base = ids[0].f0, dead = live.some(o => o.dead), worn = h.groove || 0;
    // felt: hard or packed wool and hard blows lift everything above a few partials, soft wool holds it back
    let db = 14 * (f - .6) + even + (s.b || 0) + (h.hard - .44) * (h.hard > .44 ? 21 : 34) + 3 * worn + (h.tack ? 5 : 0) - (dead ? 13 : 0) - (h.practice ? 17 * h.practice : 0); db = Math.max(-34, Math.min(16, db));
    const open = live.filter(o => !o.mute).length || 1, lv = .19 * s.g * Math.pow(v / .6, 1.55) * (h.weight || 1) * (1 - .72 * (h.practice || 0)) * Math.pow(10, -Math.max(0, db) * .3 / 20) * (1 + .15 * worn) * Math.pow(open / live.length, -.35) / ids.length / 32768;
    const fc = Math.max(700, Math.min(3200, base * 2.2)), k = Math.pow(10, db / 20);
    this.voices.push({ n, s, base, ids, on: ids.map(o => o.on ? lv : 0), pos: ids.map(() => s.at), a: 1 - Math.exp(-2 * Math.PI * fc / this.sr), zl: 0, zr: 0, gl: 1, gh: k, fade: 1, kill: 0, dl: .55 * worn + (dead ? .25 : 0), dh: .5 * worn + (dead ? 2.2 : 0), wear: 0, x });
  }
  recorded(L, R) { // adds every sounding voice to L and R
    const N = L.length, sr = this.sr, vL = this.vL, vR = this.vR, ratio = this.bank.rate / sr, loss = Math.max(0, this.boardLoss - 1), dt = N / sr;
    for (let q = this.voices.length - 1; q >= 0; q--) {
      const o = this.voices[q], { s, ids } = o, cl = s.ch[0], cr = s.ch[1] || cl, stereo = cr !== cl, end = s.L ? s.le : cl.length - 3; vL.fill(0); vR.fill(0); let alive = false;
      for (let j = 0; j < ids.length; j++) {
        const st = ids[j]; let g = o.on[j]; if (!g) continue; if (!st.on) { o.on[j] = 0; continue; } const g1 = st.mute ? g * Math.exp(-70 * dt) : g, dg = (g1 - g) / N; let p = o.pos[j]; const r = ratio * o.base * Math.pow(2, st.eff / 1200) / s.f; let en = 0;
        for (let i = 0; i < N; i++) {
          if (p >= end) { if (!s.L) { g = 0; break; } p -= s.L; const f = s.lg; g *= f; o.on[j] *= f; }
          const a = p | 0, t = p - a, c0 = -t * (1 - t) * (1 - t) * .5, c3 = -t * t * (1 - t) * .5, c1 = 1 + t * t * (1.5 * t - 2.5), c2 = 1 - c0 - c1 - c3; const u = (cl[a - 1] * c0 + cl[a] * c1 + cl[a + 1] * c2 + cl[a + 2] * c3) * g; vL[i] += u; if (stereo) vR[i] += (cr[a - 1] * c0 + cr[a] * c1 + cr[a + 1] * c2 + cr[a + 2] * c3) * g; if (!(i & 7)) en += u * u; p += r; g += dg; }
        o.pos[j] = p; o.on[j] = g > 1e-9 ? g : 0; if (o.on[j]) alive = true; st.rec += Math.sqrt(en * 8 / N) * o.gl * o.fade * .8;
      }
      const damped = this.str[this.byNote[o.n][0]].damped, w = this.damperWear[o.n]; let sl = o.dl + loss * 1.1, sh = o.dh + loss * 2.2; if (damped) { sl += (19 + 22 * o.x) * (1 - w) + (2.6 + 2 * o.x) * w; sh += (52 + 30 * o.x) * (1 - w) + (4.5 + 3 * o.x) * w; }
      const l1 = o.gl * Math.exp(-sl * dt), h1 = o.gh * Math.exp(-sh * dt), f1 = o.fade * Math.exp(-o.kill * dt), dl = (l1 - o.gl) / N, dh = (h1 - o.gh) / N, df = (f1 - o.fade) / N; let gl = o.gl, gh = o.gh, f = o.fade, zl = o.zl, zr = o.zr, pk = 0; const a = o.a;
      for (let i = 0; i < N; i++) { const x = vL[i]; zl += a * (x - zl); const y = (zl * gl + (x - zl) * gh) * f; L[i] += y; if (stereo) { const x2 = vR[i]; zr += a * (x2 - zr); R[i] += (zr * gl + (x2 - zr) * gh) * f; } else R[i] += y; gl += dl; gh += dh; f += df; const m = y < 0 ? -y : y; if (m > pk) pk = m; }
      o.gl = l1; o.gh = h1; o.fade = f1; o.zl = zl; o.zr = zr; o.lvl = Math.max(pk, (o.lvl || 0) * .97); if (!alive || (o.lvl < 2e-5 && (o.age = (o.age || 0) + 1) > 20)) this.voices.splice(q, 1);
    }
    if (this.eq.length || this.eqGain !== 1) { const G = this.eqGain; for (const { k: [b0, b1, b2, a1, a2], z } of this.eq) { let [p, q, u, v] = z; for (let i = 0; i < N; i++) { const x = L[i], y = b0 * x + p; p = b1 * x - a1 * y + q; q = b2 * x - a2 * y; L[i] = y; const x2 = R[i], y2 = b0 * x2 + u; u = b1 * x2 - a1 * y2 + v; v = b2 * x2 - a2 * y2; R[i] = y2; } z[0] = p; z[1] = q; z[2] = u; z[3] = v; } for (let i = 0; i < N; i++) { L[i] *= G; R[i] *= G; } }
  }
  // hammer: hard 0 (soft wool) .. 1 (compressed or lacquered); groove 0..1; tack 0/1; soft = practice felt 0..1
  strike(n, vel, h) {
    this.keyDown[n] = 1; this.refreshDampers(n);
    const x = n / 87, v = Math.max(.02, Math.min(1, vel));
    const muff = h.practice || 0, f0 = this.str[this.byNote[n][0]].f;
    // contact time of the felt sets how high the spectrum reaches; harder felt and harder blows are shorter
    let fc = (430 + 1150 * x + 2300 * x * x * x) * Math.pow(2, (h.hard - .42) * 3.1) * (.42 + 1.15 * Math.pow(v, .8));
    fc = Math.max(fc, f0 * .75); if (muff) fc = fc * (1 - muff * .72);
    const p = 2.1 - .75 * h.hard, lvl = Math.pow(v, 1.55) * (1 - .62 * muff) * (.115 + .055 * Math.exp(-x * 5)) * Math.pow(10, .8 * Math.pow(x, 3.2)) * (1 + .55 * x) * (h.weight || 1) * (h.tack ? .82 : 1);
    const rec = this.bank && !h.missing; if (rec) this.play(n, v, h);
    if (!h.missing && (!rec || h.tack || h.groove)) for (const id of this.byNote[n]) {
      const o = this.str[id]; if (!o.on) continue; const g = lvl / Math.sqrt(o.cnt) * (o.mute ? .5 : 1);
      for (let k = 0; k < o.K; k++) {
        const f = this.partialHz(o, k); let a = 1 / (1 + Math.pow(f / fc, p * 2)); a = Math.sqrt(a);
        if (h.groove) a *= 1 + h.groove * .8 * Math.exp(-Math.pow(Math.log2(f / 2400), 2) * .8);   // the nasal ring of string-cut felt
        if (h.tack) a += .30 * Math.exp(-Math.pow(Math.log2(f / 3400), 2) * .7);
        if (rec) a = (h.tack ? .85 * Math.exp(-Math.pow(Math.log2(f / 3600), 2) * .8) : 0) + (h.groove ? .42 * h.groove * Math.sqrt(v) * Math.exp(-Math.pow(Math.log2(f / 2600), 2) * .9) : 0); // only the jangle on top of the recording
        o.im[k] += g * a * o.amp[k] * (o.dead ? 1 / (1 + f / 1500) : 1);
      }
      o.act = o.K; o.e = 1;
    }
    // the thump of the blow through the board, and key meeting key bed
    if (!rec || h.tack) this.noise.push({ t: 0, len: this.sr * (h.missing ? .012 : .004 + .006 * (1 - x)), a: (h.missing ? .05 : .035 + .02 * h.hard) * (.25 + v), lp: 0, k: Math.min(.9, (h.missing ? 700 : 900 + 2200 * h.hard + (h.tack ? 3000 : 0)) * 6.28 / this.sr), d: h.tack ? .5 : .08 });
    if (this.noise.length > 24) this.noise.shift();
  }
  release(n) { this.keyDown[n] = 0; this.refreshDampers(n); }
  setPedal(v) { const was = this.pedal < .35, now = v < .35; this.pedal = v; if (was !== now) { for (let n = 0; n < 67; n++) this.refreshDampers(n); if (!now) this.noise.push({ t: 0, len: this.sr * .12, a: .006, lp: 0, k: .12, d: .05 }); } }
  hit(kind, a = 1) { const K = { key: [.010, .03, 900], thud: [.02, .09, 420], tick: [.003, .05, 4200], bed: [.014, .025, 600] }[kind] || [.01, .03, 900]; this.noise.push({ t: 0, len: this.sr * K[0], a: K[1] * a, lp: 0, k: Math.min(.9, K[2] * 6.28 / this.sr), d: .2 }); }
  pluck(id, v = .5) { const o = this.str[id]; if (!o.on) return; for (let k = 0; k < Math.min(24, o.K); k++) o.im[k] += v * .06 * Math.sin((k + 1) * .6) / (k + 1); o.act = o.K; o.e = 1; }
  heal() { // one bad number would otherwise circulate for ever and silence the piano: clear everything that remembers sound
    this.quiet(); this.healed = (this.healed || 0) + 1; for (const e of this.eq) e.z.fill(0); for (const m of this.modes) m.re = m.im = 0; for (const b of [this.last, this.bridgeBuf, this.rm, this.rL, this.rR]) b.fill(0); this.noise.length = 0; this.hpL = this.hpR = this.lpB = this.env = 0;
  }
  quiet() { for (const o of this.str) { o.re.fill(0); o.im.fill(0); o.xr.fill(0); o.xi.fill(0); o.xe = 0; o.act = 0; o.e = 0; } this.voices.length = 0; }
  render(L, R) {
    const N = L.length, until = this.now + N / this.sr / 2; while (this.queue.length && this.queue[0].at <= until) { const m = this.queue.shift(); m.at = 0; this.message(m); }
    L.fill(0); R.fill(0); const rL = this.rL, rR = this.rR; if (this.bank) { for (const o of this.str) o.rec = 0; rL.fill(0); rR.fill(0); this.recorded(rL, rR); } const rm = this.rm; for (let i = 0; i < N; i++) rm[i] = this.bank ? (rL[i] + rR[i]) * .35 : 0; const br = this.bridgeBuf; br.fill(0); const drive = this.last, buf = this.bufM;
    let dr = 0; for (let i = 0; i < N; i++) dr += drive[i] * drive[i]; const symOn = this.sym > 0 && dr > 1e-9;
    for (const o of this.str) {
      if (!o.on) continue;
      const open = !o.damped && !o.mute; if (!o.act && !o.xe && !(symOn && open)) { o.e = o.rec; continue; }
      buf.fill(0); let top = 0, en = 0; const act = o.act;
      for (let k = 0; k < act; k++) {
        let re = o.re[k], im = o.im[k]; const c = o.c[k], s = o.s[k];
        for (let i = 0; i < N; i++) { const q = re * c - im * s; im = re * s + im * c; re = q; buf[i] += re; }
        o.re[k] = re; o.im[k] = im; const m = re * re + im * im; en += m; if (m > 1e-10) top = k + 1;
      }
      o.act = top; const gl = o.gl, gr = o.gr;
      if (act) for (let i = 0; i < N; i++) { const v = buf[i]; br[i] += v; L[i] += v * gl; R[i] += v * gr; }
      // sympathetic resonance: an undamped string is driven by the bridge. Its answer is heard but not fed back,
      // so the loop can never run away.
      if (o.xe || (symOn && open)) {
        buf.fill(0); let xe = 0; const kk = Math.min(6, o.K), drv = symOn && open ? 7e-6 * this.sym : 0;
        for (let k = 0; k < kk; k++) { let re = o.xr[k], im = o.xi[k]; const c = o.c[k], s = o.s[k], g = drv; for (let i = 0; i < N; i++) { const q = re * c - im * s + drive[i] * g; im = re * s + im * c; re = q; buf[i] += re; } o.xr[k] = re; o.xi[k] = im; xe += re * re + im * im; }
        o.xe = xe > 1e-12 ? 1 : 0; en += xe; for (let i = 0; i < N; i++) { L[i] += buf[i] * gl; R[i] += buf[i] * gr; }
      }
      o.e = Math.sqrt(en) + o.rec;
    }
    // hammer and key noise joins at the bridge
    for (let q = this.noise.length - 1; q >= 0; q--) { const z = this.noise[q]; for (let i = 0; i < N; i++) { if (z.t++ > z.len * 5) break; const e = z.t < z.len ? 1 : Math.exp(-(z.t - z.len) / z.len * 1.6); z.lp += z.k * ((this.rnd() - .5) * 2 * z.a * e - z.lp); br[i] += z.lp * 2.6; L[i] += z.lp * z.d; R[i] += z.lp * z.d; } if (z.t > z.len * 5) this.noise.splice(q, 1); }
    // a cracked board rattles when the bass pushes it hard
    if (this.crack) for (let i = 0; i < N; i++) { this.lpB += .035 * (br[i] + rm[i] - this.lpB); const a = Math.abs(this.lpB); this.env = a > this.env ? a : this.env * .9993; const th = .55 * this.env; if (a > th && this.env > .035) { const b = (a - th) * (this.rnd() - .3) * .55 * Math.min(1, (this.env - .035) * 14); L[i] += b; R[i] += b * .8; br[i] += b * .4; } }
    const hi = this.directHi * .5; for (let i = 0; i < N; i++) { // direct radiation is thin in the bass: one-pole high-pass
      this.hpL += .016 * (L[i] - this.hpL); this.hpR += .016 * (R[i] - this.hpR); L[i] = (L[i] - this.hpL * .75) * hi; R[i] = (R[i] - this.hpR * .75) * hi; }
    for (const m of this.modes) { let { re, im } = m; const { c, s, gl, gr } = m; for (let i = 0; i < N; i++) { const q = re * c - im * s + br[i]; im = re * s + im * c; re = q; L[i] += im * gl; R[i] += im * gr; } m.re = re; m.im = im; }
    for (let i = 0; i < N; i++) { drive[i] = br[i] + rm[i]; L[i] += rL[i]; R[i] += rR[i]; }
    let sum = 0; for (let i = 0; i < N; i++) sum += L[i] + R[i] + drive[i]; if (!Number.isFinite(sum)) { this.heal(); L.fill(0); R.fill(0); }
  }
  message(d) {
    if (d.at > this.now) { let i = this.queue.length; while (i && this.queue[i - 1].at > d.at) i--; this.queue.splice(i, 0, d); return; } // for later: kept in time order
    switch (d.t) {
      case 'cancel': this.queue.length = 0; break;
      case 'init': this.init(d.strings); break;
      case 'strike': this.strike(d.n, d.v, d.h); break;
      case 'release': this.release(d.n); break;
      case 'pedal': this.setPedal(d.v); break;
      case 'tune': { const o = this.str[d.id]; o.f = d.f; this.tune(o); this.pitch(o); break; }
      case 'str': { const o = this.str[d.id]; for (const k of ['on', 'mute', 'dead']) if (k in d) o[k] = d[k]; if (d.f) o.f = d.f; if (!o.on) { o.re.fill(0); o.im.fill(0); o.act = 0; } this.tune(o); this.pitch(o); break; }
      case 'bank': this.setBank(d.b); break;
      case 'wear': this.damperWear[d.n] = d.w; for (const id of this.byNote[d.n]) this.decay(this.str[id]); break;
      case 'board': this.setBoard(d.k); break;
      case 'sym': this.sym = d.v; break;
      case 'hit': this.hit(d.k, d.a); break;
      case 'pluck': this.pluck(d.id, d.v); break;
      case 'quiet': this.quiet(); break;
    }
  }
}
