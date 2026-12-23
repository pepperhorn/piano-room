// The player action: foot bellows, reservoir, valve stack, tracker bar and paper roll, and the vacuum that ties them together.
import * as THREE from 'three';
import { box, rod, prof, tube, lathe, merge, mesh, rng, slab } from './geo.js';
import { hx } from './layout.js';

export function buildPlayer(M, piano, lite) {
  const g = piano.G.player; g.userData.on = false; g.visible = false;
  const add = (mat, geo, part, o = {}) => { const m = mesh(geo, mat, { part, ...o }); (o.to ?? g).add(m); return m; };
  const cy = 1105, zP = 100, PW = 286;
  /* spool box */
  add(M.caseIn, merge([box(424, 340, 10, 0, cy, 20, { tile: 420 }), box(424, 12, 96, 0, cy + 170, 66, { tile: 420 }), box(424, 12, 96, 0, cy - 170, 66, { tile: 420 }), box(12, 340, 96, -206, cy, 66, { tile: 420 }), box(12, 340, 96, 206, cy, 66, { tile: 420 })]), 'spoolbox');
  add(M.brassNew, merge([box(306, 26, 12, 0, cy, zP - 9, { r: 4 }), box(14, 40, 60, -160, cy, 60, { r: 2 }), box(14, 40, 60, 160, cy, 60, { r: 2 })]), 'trackerbar');
  add(M.dark, merge(Array.from({ length: 88 }, (_, i) => box(1.7, 4, 1, (i - 43.5) * PW / 92, cy, zP - 2.9))), 'trackerbar', { cast: false });
  const spool = (y, r) => { const s = new THREE.Group(); s.position.set(0, y, zP - 30); g.add(s); const f = [-1, 1].map(k => lathe([[0, -1.5], [40, -1.5], [40, 1.5], [0, 1.5]], { rz: Math.PI / 2, x: k * 148, seg: 32 })); s.add(mesh(merge([...f, rod([-196, 0, 0], [196, 0, 0], 5)]), M.brassOld, { part: 'spool' })); const p = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, PW, 32).rotateZ(Math.PI / 2), M.paper); p.userData.part = 'roll'; s.add(p); s.userData.paper = p; p.scale.set(1, r, r); const spoke = mesh(merge([0, 1, 2].map(i => box(1, 60, 5, 150, 0, 0, { rx: 0 }).rotateX(i * Math.PI / 3))), M.brassNew); s.add(spoke); return s; };
  const top = spool(cy + 108, 30), bot = spool(cy - 112, 12);
  /* paper: a strip bent over the tracker bar, its holes redrawn as it travels */
  const cv = document.createElement('canvas'); cv.width = lite ? 368 : 736; cv.height = lite ? 384 : 768; const cx = cv.getContext('2d'), tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const pg = new THREE.PlaneGeometry(PW, 1, 1, 24), LEN = 216; { const p = pg.attributes.position; for (let i = 0; i < p.count; i++) { const v = p.getY(i); const y = cy + v * LEN - 2; const d = Math.abs(v * 2); p.setY(i, y); p.setZ(i, zP - 1.5 - Math.pow(d, 2.4) * 14); } pg.computeVertexNormals(); }
  const paper = mesh(pg, new THREE.MeshStandardMaterial({ map: tex, roughness: .85, side: 2 }), { part: 'roll', cast: false }); g.add(paper);
  const SPAN = 3.4; // seconds of music visible
  const r0 = rng(2), specks = Array.from({ length: 60 }, () => [r0(), r0(), r0()]);
  function drawPaper(roll, pos) {
    const W = cv.width, H = cv.height; cx.fillStyle = '#e2cf9f'; cx.fillRect(0, 0, W, H); cx.fillStyle = 'rgba(140,100,50,.10)'; for (const [a, b, c] of specks) cx.fillRect(a * W, ((b * 3 + pos / SPAN) % 1) * H, 2 + c * 12, 1);
    cx.fillStyle = 'rgba(110,70,30,.35)'; cx.fillRect(4, 0, 1, H); cx.fillRect(W - 5, 0, 1, H); if (!roll) { tex.needsUpdate = true; return; }
    const yAt = t => H / 2 - (t - pos) / SPAN * H, w = W / 92;
    if (pos < 3) { cx.fillStyle = '#5a1f22'; cx.textAlign = 'center'; cx.font = `700 ${W * .062}px Besley, Georgia, serif`; cx.fillText(roll.title.slice(0, 34), W / 2, yAt(-1.1), W * .9); cx.font = `500 ${W * .036}px Besley, Georgia, serif`; cx.fillText(roll.by.slice(0, 48), W / 2, yAt(-.86), W * .9); }
    let i = lower(roll.notes, pos - 9); for (; i < roll.notes.length; i++) { const o = roll.notes[i]; if (o.t > pos + SPAN) break; const y1 = yAt(o.t), y0 = yAt(o.t + o.d); if (y1 < 0 || y0 > H) continue; const x = (o.n + 2.5) * w - w * .4; cx.fillStyle = '#241a10';
      if (o.d < .16) { cx.beginPath(); cx.roundRect(x, y0, w * .8, Math.max(w * .8, y1 - y0), w * .3); cx.fill(); } else { const st = w * 1.25; for (let y = y1; y > y0; y -= st) { cx.beginPath(); cx.roundRect(x, Math.max(y0, y - st * .72), w * .8, Math.min(st * .72, y - y0), w * .28); cx.fill(); } } }
    tex.needsUpdate = true;
  }
  const lower = (a, t) => { let l = 0, h = a.length; while (l < h) { const m = (l + h) >> 1; a[m].t < t ? l = m + 1 : h = m; } return l; };
  /* valve stack: 88 little bellows in three tiers */
  const tiers = [798, 846, 894];
  add(M.beech, merge([...tiers.map(y => box(1232, 9, 74, 0, y + 17, 52, { tile: 420 })), box(1232, 150, 14, 0, 848, 96, { tile: 420 }), ...[-616, 616].map(x => box(9, 150, 84, x, 848, 54))]), 'valvestack');
  const pn = new THREE.InstancedMesh(merge([prof([[20, 0], [84, -1], [84, -4], [20, -24]], 30, { tile: 60 })]), M.cloth, 88), pb = new THREE.InstancedMesh(box(31, 3.2, 66, 0, -2, 33), M.actionWood, 88), pr = new THREE.InstancedMesh(rod([0, -44, 0], [0, 0, 0], 1.6), M.steel, 88);
  for (const [im, p] of [[pn, 'pneumatic'], [pb, 'pneumatic'], [pr, 'pneumatic']]) { im.userData.part = p; im.frustumCulled = false; im.castShadow = true; im.receiveShadow = true; g.add(im); }
  const px = i => { const t = i % 3, k = Math.floor(i / 3); return [-597 + k * 41 + t * 1.5, tiers[t] + 11]; }, col = new Float32Array(88), m = new THREE.Matrix4(), q = new THREE.Matrix4();
  function setPn(i) { const [x, y] = px(i), c = col[i]; pn.setMatrixAt(i, m.makeTranslation(x, y, 0).multiply(q.makeScale(1, 1 - c * .72, 1))); pb.setMatrixAt(i, m.makeTranslation(x, y - 22 + c * 16, 18).multiply(q.makeRotationX(-.3 + c * .24))); pr.setMatrixAt(i, m.makeTranslation(x, y - 22 + c * 16, 14)); }
  for (let i = 0; i < 88; i++) setPn(i);
  /* tubing: one per hole */
  { const gs = []; for (let i = 0; i < 88; i += lite ? 3 : 1) { const [x, y] = px(i), x0 = (i - 43.5) * PW / 92, s = Math.sign(x) || 1; gs.push(tube([[x0, cy, 80], [x0 * 1.1, cy - 4, 40 + (i % 4) * 5], [x0 * 1.3 + s * 12, cy - 120, 12 + (i % 5) * 4], [x * .8, 960 + (i % 6) * 7, 14 + (i % 5) * 6], [x, 930, 104], [x, y + 8, 106]], 1.9, { n: lite ? 14 : 22, seg: 5 })); } add(M.lead, merge(gs), 'tubing', { cast: !lite }); }
  /* lower action: two exhausters, a reservoir, trunk tube */
  const bel = (x, w, h, part) => { const s = new THREE.Group(); s.position.set(x, 210, 62); g.add(s); const back = mesh(box(w, h, 12, 0, h / 2, -52, { tile: 420 }), M.beech, { part }); const fr = new THREE.Group(); const fb = mesh(box(w, h, 12, 0, h / 2, 0, { tile: 420 }), M.beech, { part }); fr.add(fb); fr.position.set(0, 0, -34); const cl = mesh(prof([[-46, 2], [0, 2], [0, h], [-46, h]], w - 14, { tile: 60 }), M.cloth, { part }); s.add(back, fr, cl); s.userData = { fr, cl, h }; return s; };
  const ex = [bel(-150, 250, 330, 'exhauster'), bel(150, 250, 330, 'exhauster')], res = bel(470, 300, 350, 'reservoir');
  const setBel = (s, o) => { const a = o * .2; s.userData.fr.rotation.x = a; const p = s.userData.cl; p.scale.z = .25 + o; p.position.z = -34 * (1 - o * .3) + 10 * o; };
  add(M.rubber, merge([tube([[320, 470, 20], [330, 560, 0], [420, 600, 0], [640, 610, 10], [662, 700, 20], [650, 830, 50], [600, 860, 60]], 15, { n: 50, seg: 10 }), tube([[-150, 520, 14], [0, 560, 10], [150, 530, 14], [330, 540, 14]], 14, { n: 40, seg: 10 })]), 'tubing');
  /* treadles */
  const tread = [-1, 1].map(s => { const t = new THREE.Group(); t.position.set(s * 84, 172, 122); g.add(t); t.add(mesh(box(142, 16, 216, 0, 0, 108, { r: 5, tile: 420 }), M.case, { part: 'treadle' }), mesh(box(128, 5, 188, 0, 9.5, 112, { r: 2, tile: 70 }), M.rubber, { part: 'treadle' }), mesh(merge([box(132, 3, 7, 0, 9, 212, { r: 1 }), box(132, 3, 7, 0, 9, 12, { r: 1 })]), M.brassNew, { part: 'treadle' })); t.rotation.x = -.2; t.traverse(o => { if (o.isMesh) o.userData.treadle = s < 0 ? 0 : 1; }); return t; });
  // on the wooden rail in front of the keys, below key height, so they cover no key
  const leverT = add(M.brassNew, merge([box(210, 12, 6, 0, 677, 309, { r: 2 }), ...[-70, 0, 70].map(x => merge([rod([x, 677, 310], [x, 681, 326], 3), lathe([[0, 0], [7, 2], [8, 8], [0, 13]], { x, y: 681, z: 324, rx: Math.PI / 2, seg: 12 })]))]), 'playerlevers');

  const act = new Uint8Array(88), S = { roll: null, pos: -1.6, playing: false, vac: 0, tempo: 1, foot: [0, 0], footT: [0, 0], auto: false, i: 0, pi: 0, live: [], ph: 0, end: 0 };
  function load(roll) { S.roll = roll; S.pos = -1.6; S.i = 0; S.pi = 0; S.end = Math.max(...roll.notes.map(o => o.t + o.d)) + 1; S.live = []; drawPaper(roll, S.pos); spools(); }
  function spools() { const k = S.roll ? Math.min(1, Math.max(0, S.pos / S.end)) : 0; const a = Math.sqrt(900 - k * 740), b = Math.sqrt(144 + k * 740); top.userData.paper.scale.set(1, a, a); bot.userData.paper.scale.set(1, b, b); }
  function pump(side, down) { if (down && !S.footT[side]) { S.vac = Math.min(1, S.vac + .19); } S.footT[side] = down ? 1 : 0; }
  const pedLower = p => { let i = 0; const a = S.roll?.pedals ?? []; while (i < a.length && a[i].t < p) i++; return i; };
  function seek(p) { S.pos = p; S.i = S.roll ? lower(S.roll.notes, p) : 0; S.pi = pedLower(p); drawPaper(S.roll, S.pos); spools(); }
  // Notes are read a little ahead of the tracker bar and handed to the sound engine with an exact start time,
  // so a slow picture never makes the music uneven. The keys follow when each note is heard.
  // io: now() is the audio clock or null, on/off/ped(…, at) send sound, show/showPed move the parts, breath() is a bellows stroke
  const AHEAD = .3, later = []; let clock = null;
  function emit(at, sound, show) { if (at == null) { sound(); show(); } else { sound(); let i = later.length; while (i && later[i - 1].at > at) i--; later.splice(i, 0, { at, show }); } }
  function update(dt, io) {
    const now = io.now(); let step = dt; if (now != null) { step = clock == null ? 0 : Math.min(.5, Math.max(0, now - clock)); } clock = now;
    while (later.length && (now == null || later[0].at <= now)) later.shift().show();
    if (!g.userData.on) return;
    if (S.auto && S.playing) { S.ph += dt * 1.05; const a = Math.floor(S.ph * 2) % 2; for (const s of [0, 1]) { const d = a === s; if (!!S.footT[s] !== d) { if (d) io.breath(); pump(s, d); } } }
    for (const s of [0, 1]) { S.foot[s] += (S.footT[s] - S.foot[s]) * Math.min(1, dt * 11); tread[s].rotation.x = -.2 + S.foot[s] * .26; setBel(ex[s], S.foot[s] * .8); }
    S.vac = Math.max(0, S.vac - dt * (.03 + (S.playing ? .075 : 0) + S.live.length * .006)); setBel(res, 1 - S.vac * .85);
    if (S.playing && S.roll) {
      const f = Math.min(1, S.vac / .28), sp = f < .12 ? 0 : S.tempo * (.35 + .65 * f); S.pos += step * sp;
      if (sp) {
        const loud = .62 + .5 * S.vac, to = S.pos + (now == null ? 0 : AHEAD * sp), when = t => now == null ? null : Math.max(now, now + (t - S.pos) / sp), ns = S.roll.notes, ps = S.roll.pedals ?? [];
        const lift = (l, t) => { const at = when(t); emit(at, () => io.off(l.n, at), () => { act[l.n] = 0; if (at != null) io.show(l.n, false); }); };
        const endUpTo = t => { const due = S.live.filter(l => l.e <= t).sort((a, b) => a.e - b.e); if (due.length) { S.live = S.live.filter(l => l.e > t); for (const l of due) lift(l, l.e); } };
        const pedTo = t => { while (S.pi < ps.length && ps[S.pi].t <= t) { const p = ps[S.pi++], at = when(p.t); emit(at, () => io.ped(p.on, at), () => io.showPed(p.on)); } };
        while (S.i < ns.length && ns[S.i].t <= to) { const o = ns[S.i++]; endUpTo(o.t); pedTo(o.t); const j = S.live.findIndex(l => l.n === o.n); if (j >= 0) lift(S.live.splice(j, 1)[0], o.t); const at = when(o.t), v = Math.min(1, o.v * loud); emit(at, () => io.on(o.n, v, at), () => { act[o.n] = 1; if (at != null) io.show(o.n, true, v); }); S.live.push({ n: o.n, e: o.t + o.d }); }
        endUpTo(to); pedTo(to);
      }
      const w = step * sp * 3.1; top.rotation.x -= w * .6; bot.rotation.x -= w; if (sp) { drawPaper(S.roll, S.pos); spools(); }
      if (S.pos > S.end) { S.playing = false; S.done?.(); seek(-1.6); }
    }
    let ch = false; for (let i = 0; i < 88; i++) { const c = col[i]; col[i] += ((act[i] || 0) - c) * Math.min(1, dt * 26); if (Math.abs(c - col[i]) > .003) { setPn(i); ch = true; } } if (ch) for (const im of [pn, pb, pr]) im.instanceMatrix.needsUpdate = true;
  }
  // lifts everything: what is sounding, what was already sent ahead, and the place on the paper goes back to where it is heard
  const halt = () => { S.live = []; later.length = 0; act.fill(0); if (S.roll) seek(S.pos); };
  function install(on) { g.userData.on = on; g.visible = on; for (const m of piano.midPanel) m.visible = !on; if (!on) S.playing = false; }
  setBel(ex[0], 0); setBel(ex[1], 0); setBel(res, 1); drawPaper(null, 0);
  return { S, load, pump, update, install, seek, halt, tread, SPAN };
}
