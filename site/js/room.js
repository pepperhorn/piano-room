// The repair shop: 6 m x 3 m, one sash window, a bench, and walls of tools and parts.
// Room coordinates in millimetres: x -3000..3000, y 0..2600, z -1500..1500. The piano backs on to z = -1500.
import * as THREE from 'three';
import { V, rng, box, prof, slab, rod, ball, tube, wire, lathe, coil, merge, mesh, uvmm } from './geo.js';
import { canvasTex } from './materials.js';

export function buildRoom(M, lite) {
  const root = new THREE.Group(); root.name = 'room';
  const W = {}; for (const k of ['floor', 'ceiling', 'back', 'front', 'left', 'right']) { W[k] = new THREE.Group(); root.add(W[k]); }
  const picks = [];       // clickable wall items: userData.item
  const add = (g, mat, geo, o = {}) => { const m = mesh(geo, mat, o); if (o.item) { m.userData.item = o.item; picks.push(m); } W[g].add(m); return m; };
  const R = rng(12);
  const std = (c, r = .8, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });

  /* floor boards */
  { const bw = 142; const c = new THREE.Color(), m = new THREE.Matrix4(); let i = 0;
    const g1 = box(3000, 20, bw - 2.5, 0, -10, 0, { tile: 620, grain: 'x' }); const im2 = new THREE.InstancedMesh(g1, M.oak, 66); im2.receiveShadow = true;
    for (let r = 0; r < 22; r++) { const s = (r % 3) * 900 - 900; for (let k = -1; k < 2; k++) { const v = .62 + R() * .3; im2.setMatrixAt(i, m.makeTranslation(k * 3003 + s, 0, -1500 + bw * (r + .5) - 60)); im2.setColorAt(i, c.setRGB(v, v * .97, v * .92)); i++; } }
    W.floor.add(im2); }
  add('floor', M.dark, box(9400, 10, 3300, 0, -26, 0), { cast: false });

  /* walls: plaster above, painted matchboard below */
  const plaster = new THREE.MeshStandardMaterial({ map: M.tex.plaster.map, bumpMap: M.tex.plaster.bump, bumpScale: 2, roughness: .95, color: 0xe4ddcb });
  const dado = std(0x4e6660, .62), trim = std(0x3f544f, .55);
  const wall = (g, w, x, y, z, ry, h = 2600) => { const q = new THREE.PlaneGeometry(w, h); const uv = q.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / 1600, uv.getY(i) * h / 1600); const m = add(g, plaster, q, { p: [x, y, z], ry, cast: false }); return m; };
  wall('back', 6000, 0, 1300, -1500, 0); wall('front', 6000, 0, 1300, 1500, Math.PI); wall('right', 3000, 3000, 1300, 0, -Math.PI / 2);
  // left wall with the window opening: z -650..550, y 850..2150
  const wz0 = -500, wz1 = 700, wy0 = 820, wy1 = 2180;
  for (const [w, h, z, y] of [[3000, wy0, 0, wy0 / 2], [3000, 2600 - wy1, 0, (2600 + wy1) / 2], [wz0 + 1500, wy1 - wy0, (wz0 - 1500) / 2, (wy0 + wy1) / 2], [1500 - wz1, wy1 - wy0, (1500 + wz1) / 2, (wy0 + wy1) / 2]]) { const q = new THREE.PlaneGeometry(w, h), uv = q.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * w + z) / 1600, (uv.getY(i) * h + y) / 1600); add('left', plaster, q, { p: [-3000, y, z], ry: Math.PI / 2, cast: false }); }
  { // light blocker outside the left wall, so sun only enters through the window
    const bl = new THREE.MeshBasicMaterial({ color: 0, colorWrite: false, depthWrite: false }); const o = new THREE.Group(); root.add(o);
    for (const [h, d, y, z] of [[wy0 + 2000, 9000, wy0 / 2 - 1000, 0], [3000, 9000, wy1 + 1500, 0], [wy1 - wy0, 4000, (wy0 + wy1) / 2, wz0 - 2000], [wy1 - wy0, 4000, (wy0 + wy1) / 2, wz1 + 2000]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(20, h, d), bl); m.position.set(-3110, y, z); m.castShadow = true; o.add(m); } }
  const boards = (g, L, place) => { const gs = []; const n = Math.floor(L / 95); for (let i = 0; i < n; i++) gs.push(box(92.5, 880, 12, -L / 2 + 95 * (i + .5), 470, 6, { r: 3, seg: 1 })); const m = add(g, dado, merge(gs), { cast: false }); place(m); const t = add(g, trim, merge([box(L, 36, 30, 0, 925, 14, { r: 6 }), box(L, 130, 22, 0, 65, 10, { r: 4 })]), { cast: false }); place(t); };
  boards('back', 6000, m => m.position.set(0, 0, -1500)); boards('front', 6000, m => { m.position.set(0, 0, 1500); m.rotation.y = Math.PI; });
  boards('right', 3000, m => { m.position.set(3000, 0, 0); m.rotation.y = -Math.PI / 2; });
  { const gs = []; for (let i = 0; i < 31; i++) gs.push(box(12, i > 9 && i < 23 ? 770 : 880, 92.5, 6, i > 9 && i < 23 ? 415 : 470, -1500 + 95 * (i + .5), { r: 3, seg: 1 })); add('left', dado, merge(gs), { p: [-3000, 0, 0], cast: false }); add('left', trim, merge([box(30, 36, 1010, 14, 925, -1000, { r: 6 }), box(30, 36, 790, 14, 925, 1105, { r: 6 }), box(22, 130, 3000, 10, 65, 0, { r: 4 })]), { p: [-3000, 0, 0], cast: false }); }
  { const q = new THREE.PlaneGeometry(6000, 3000); q.rotateX(Math.PI / 2); add('ceiling', std(0xd9d3c4, .95), q, { p: [0, 2600, 0], cast: false }); for (let i = 0; i < 5; i++) add('ceiling', M.oak, box(120, 150, 3000, -2400 + i * 1200, 2530, 0, { tile: 500 })); }

  /* window */
  { const f = std(0xe9e4d6, .5), gs = [], cy = (wy0 + wy1) / 2, cz = (wz0 + wz1) / 2, wd = wz1 - wz0, ht = wy1 - wy0, X = -3060;
    gs.push(box(150, 60, wd + 160, -3000, wy1 + 25, cz, { r: 5 }), box(230, 46, wd + 200, -2960, wy0 - 18, cz, { r: 8 }));
    for (const z of [wz0 - 28, wz1 + 28]) gs.push(box(150, ht, 60, -3000, cy, z, { r: 5 }));
    for (const y of [wy0 + 34, cy, wy1 - 34]) gs.push(box(46, 58, wd, X + (y === cy ? 10 : 0), y, cz, { r: 4 }));
    for (const z of [wz0 + 24, cz, wz1 - 24]) gs.push(box(42, ht, z === cz ? 26 : 48, X, cy, z, { r: 4 }));
    for (const y of [cy - ht / 4, cy + ht / 4]) gs.push(box(38, 24, wd, X, y, cz, { r: 3 }));
    add('left', f, merge(gs)); add('left', M.brassOld, merge([box(16, 26, 60, X + 40, cy + 36, cz - 90, { r: 5 }), rod([X + 30, wy0 + 60, cz - 160], [X + 30, wy0 + 60, cz - 80], 6), rod([X + 30, wy0 + 60, cz + 80], [X + 30, wy0 + 60, cz + 160], 6)]));
    const sky = canvasTex(512, 512, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#9fc6e6'); g.addColorStop(.55, '#dcebf0'); g.addColorStop(1, '#eef0df'); c.fillStyle = g; c.fillRect(0, 0, w, h); const r = rng(4);
      c.filter = 'blur(9px)'; for (let i = 0; i < 90; i++) { c.fillStyle = `hsl(${85 + r() * 35},${28 + r() * 22}%,${34 + r() * 30}%)`; c.globalAlpha = .7; c.beginPath(); c.arc(r() * w, h * .62 + r() * h * .4, 14 + r() * 40, 0, 7); c.fill(); } c.globalAlpha = 1; c.fillStyle = '#a8674d'; c.fillRect(300, 260, 140, 130); c.fillStyle = '#6f4335'; c.beginPath(); c.moveTo(285, 262); c.lineTo(370, 190); c.lineTo(455, 262); c.fill(); });
    const q = new THREE.PlaneGeometry(3400, 2700); add('left', new THREE.MeshBasicMaterial({ map: sky, toneMapped: true }), q, { p: [-4100, 1560, cz], ry: Math.PI / 2, cast: false, recv: false, name: 'sky' });
    const gl = new THREE.PlaneGeometry(wd, ht); add('left', M.glass, gl, { p: [X, cy, cz], ry: Math.PI / 2, cast: false, recv: false });
    // geranium on the sill
    const pot = std(0xa9583a, .85); add('left', pot, lathe([[0, 0], [48, 0], [62, 88], [68, 88], [68, 108], [58, 108], [56, 92], [0, 92]], { x: -2915, y: wy0 + 5, z: wz1 - 170 })); const r = rng(8), lv = [], fl = [];
    for (let i = 0; i < 46; i++) { const a = r() * 6.28, d = r() * 95, y = 130 + r() * 130, g = new THREE.CircleGeometry(20 + r() * 16, 7); g.rotateX(-1.2 + r() * .9); g.rotateY(r() * 6); g.translate(-2915 + Math.cos(a) * d * .8, wy0 + y, wz1 - 170 + Math.sin(a) * d); lv.push(g.toNonIndexed()); }
    for (let i = 0; i < 26; i++) { const k = i % 3, a = r() * 6.28; fl.push(ball(-2915 + [30, -34, 10][k] + Math.cos(a) * 20, wy0 + 280 + [10, 34, 60][k] + r() * 26, wz1 - 170 + [-34, 26, 60][k] + Math.sin(a) * 20, 11, 7)); }
    add('left', new THREE.MeshStandardMaterial({ color: 0x4c7a3c, roughness: .8, side: 2 }), merge(lv)); add('left', std(0xc22f3a, .7), merge(fl));
  }

  /* ---------- back wall: pegboard, shelves, wire rack, rolls ---------- */
  const Zb = -1500;
  const shelf = (g, x, y, w, d = 200, z = Zb) => add(g, M.pine, merge([box(w, 22, d, x, y, z + d / 2, { r: 2, tile: 500 }), ...[-1, 1].map(s => prof([[z, y - 140], [z + 18, y - 140], [z + d * .8, y - 12], [z, y - 12]], 16, { x: x + s * (w / 2 - 60) }))]));
  // pegboard of hand tools, right of the piano
  { const px = 1760, py = 1560, w = 1250, h = 940; const holes = canvasTex(1024, 768, (c, W2, H2) => { c.fillStyle = '#b89567'; c.fillRect(0, 0, W2, H2); c.fillStyle = '#4b3821'; for (let y = 12; y < H2; y += 24) for (let x = 12; x < W2; x += 24) { c.beginPath(); c.arc(x, y, 2.6, 0, 7); c.fill(); } });
    const q = new THREE.PlaneGeometry(w, h); add('back', new THREE.MeshStandardMaterial({ map: holes, roughness: .85 }), q, { p: [px, py, Zb + 26], cast: false }); add('back', M.oak, merge([box(w + 40, 26, 30, px, py + h / 2, Zb + 18), box(w + 40, 26, 30, px, py - h / 2, Zb + 18), box(26, h, 30, px - w / 2, py, Zb + 18), box(26, h, 30, px + w / 2, py, Zb + 18)]));
    const z = Zb + 46, hooks = []; const T = (item, dx, dy, parts) => { hooks.push(rod([px + dx - 14, py + dy, Zb + 26], [px + dx - 14, py + dy, z + 14], 2.4), rod([px + dx + 14, py + dy, Zb + 26], [px + dx + 14, py + dy, z + 14], 2.4)); for (const [mat, geo] of parts) { geo.translate(px + dx, py + dy, z); add('back', mat, geo, { item }); } };
    const handle = (y0, y1, r) => lathe([[0, y0], [r * .7, y0], [r, y0 + (y1 - y0) * .2], [r * .85, y0 + (y1 - y0) * .55], [r, y0 + (y1 - y0) * .85], [r * .6, y1], [0, y1]], { seg: 16 });
    // tuning lever, wrest-pin T hammer
    T('lever', -500, 330, [[M.oak, handle(-300, -150, 17)], [M.steel, merge([rod([0, -150, 0], [0, 12, 0], 6), lathe([[5, -12], [11, -12], [11, 34], [6, 34]], { rx: Math.PI / 2, y: 14, z: -10 })])]]);
    T('fork', -390, 330, [[M.steel, merge([rod([0, -190, 0], [0, -130, 0], 4.5), ball(0, -192, 0, 7), tube([[-11, 0, 0], [-11, -80, 0], [-9, -118, 0], [0, -132, 0], [9, -118, 0], [11, -80, 0], [11, 0, 0]], 4.2, { n: 40, seg: 8 })])]]);
    T('mutes', -290, 330, [[M.rubber, merge([-34, 0, 34].map(x => prof([[-6, 0], [6, 0], [3, -90], [-3, -90]], 20, { x })))], [M.steel, merge([-34, 0, 34].map(x => rod([x, 0, 0], [x, 26, 0], 1.6)))], [M.feltRed, box(26, 200, 6, 78, -100, 0, { tile: 60 })]]);
    T('needles', -120, 330, [[M.beech, handle(-150, -30, 14)], [M.brass, box(20, 26, 12, 0, -18, 0, { r: 2 })], [M.steel, merge([-6, 0, 6].map(x => rod([x, -6, 0], [x, 16, 0], .9, { r2: .15 })))]]);
    T('file', -20, 330, [[M.pine, box(24, 210, 8, 0, -105, 0, { r: 2 })], [std(0x8c4a2c, 1), box(24.6, 130, 9, 0, -140, 0, { tile: 50 })]]);
    T('easing', 110, 330, [[M.steel, merge([slab([[-6, 0], [6, 0], [9, -56], [-9, -56]], 12, -6, { bevel: 1 }), rod([0, -62, -8], [0, -62, 8], 9)])], [M.feltRed, merge([tube([[-6, -60, 0], [-22, -110, 0], [-26, -200, 0]], 6, { seg: 8 }), tube([[6, -60, 0], [22, -110, 0], [26, -200, 0]], 6, { seg: 8 })])]]);
    T('screwdriver', 230, 330, [[M.mahog ?? M.oak, handle(-250, -150, 16)], [M.steel, rod([0, -150, 0], [0, 0, 0], 3.6)]]); T('screwdriver', 300, 330, [[M.oak, handle(-200, -120, 13)], [M.steel, rod([0, -120, 0], [0, 0, 0], 3)]]); T('screwdriver', 362, 330, [[M.oak, handle(-160, -90, 11)], [M.steel, rod([0, -90, 0], [0, 0, 0], 2.6)]]);
    T('regulating', 470, 330, [[M.oak, handle(-260, -170, 13)], [M.steel, wire([[0, -170, 0], [0, -10, 0], [0, 4, 16]], 2.8)]]);
    T('gluehammer', -460, -50, [[M.oak, rod([0, -260, 0], [0, 0, 0], 8, { r2: 6 })], [M.blackIron, merge([box(74, 24, 24, 0, 6, 0, { r: 3 }), prof([[-10, -6], [10, -6], [2, 40], [-2, 40]], 18, { x: -46 })])]]);
    T('saw', -210, -20, [[M.steel, slab([[-90, 0], [120, 10], [128, -52], [-90, -84]], 1.6, 0)], [M.oak, slab([[-90, 6], [-90, -90], [-134, -104], [-150, -60], [-138, 6]], 18, -8, { bevel: 4 })]]);
    T('clamp', 110, -30, [[M.blackIron, merge([tube([[40, -10, 0], [-30, 0, 0], [-44, -40, 0], [-44, -120, 0], [-30, -160, 0], [30, -160, 0]], 8, { n: 40, seg: 8 })])], [M.steel, merge([rod([40, 20, 0], [40, -100, 0], 6), rod([18, 16, 0], [62, 16, 0], 3), rod([40, -100, 0], [40, -106, 0], 12)])]]); T('clamp', 230, -50, [[M.blackIron, merge([tube([[30, -8, 0], [-24, 0, 0], [-34, -30, 0], [-34, -90, 0], [-24, -120, 0], [24, -120, 0]], 7, { n: 40, seg: 8 })])], [M.steel, merge([rod([30, 16, 0], [30, -76, 0], 5), rod([12, 12, 0], [48, 12, 0], 2.6)])]]);
    T('cutters', 380, -40, [[M.steel, merge([lathe([[0, -5], [14, -5], [14, 5], [0, 5]], { rx: Math.PI / 2, y: -40 }), slab([[-16, 0], [16, 0], [12, -40], [-12, -40]], 8, -4, { bevel: 1 })])], [M.feltBlue, merge([tube([[-8, -46, 0], [-24, -90, 0], [-22, -190, 0]], 6, { seg: 8 }), tube([[8, -46, 0], [24, -90, 0], [22, -190, 0]], 6, { seg: 8 })])]]);
    T('brush', 500, -30, [[M.pine, box(24, 160, 14, 0, -80, 0, { r: 6 })], [std(0xcab48a, 1), box(46, 90, 12, 0, -205, 0, { tile: 40 })]]);
    T('lube', -390, -330 + 40, [[M.steel, lathe([[0, 0], [24, 0], [24, 62], [10, 78], [3, 82], [2, 120], [0, 120]], { y: -70 })]]);
    add('back', M.steel, merge(hooks));
  }
  // coils of music wire
  { const px = 1240, y = 2180; add('back', M.pine, box(560, 30, 26, 1420, y + 60, Zb + 14)); for (let i = 0; i < 4; i++) { const x = px + i * 122, gs = []; for (let k = 0; k < 5; k++) { const g = new THREE.TorusGeometry(48 + (k % 2) * 2, 1.7, 5, 40); g.translate(x, y, Zb + 44 + k * 4); gs.push(g.toNonIndexed()); } add('back', M.steel, merge(gs), { item: 'wire' }); add('back', M.oak, rod([x, y + 44, Zb], [x, y + 44, Zb + 74], 6)); } }
  // copper-wound bass strings hanging in a bunch
  { const gs = [], hs = []; for (let i = 0; i < 11; i++) { const x = 2480 + i * 17; gs.push(rod([x, 2170, Zb + 26], [x + (i - 5) * 2, 1060 + i * 26, Zb + 26], 2.9 - i * .13, { seg: 7 })); hs.push(rod([x, 2170, Zb + 26], [x, 2230, Zb + 26], .9), rod([x, 2230, Zb], [x, 2230, Zb + 40], 2)); } const g = merge(gs), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * 60); add('back', M.copper, g, { item: 'basswire' }); add('back', M.steel, merge(hs)); add('back', M.pine, box(260, 40, 20, 2566, 2232, Zb + 8)); }
  // shelves left of the piano: hammer sets, felt, rolls
  const hammerSet = (g, x, y, z, felt, item, w = 380) => { const f = [], u = [], mo = []; for (let i = 0; i < 22; i++) { const s = 1.1 - i * .02, X = x - w / 2 + 18 + i * (w - 36) / 21; f.push(prof([[z + 40, y + 60 - 16 * s], [z + 70, y + 60 - 14 * s], [z + 92, y + 60], [z + 70, y + 60 + 14 * s], [z + 40, y + 60 + 16 * s]], 10, { x: X, tile: 60 })); mo.push(prof([[z + 14, y + 55], [z + 14, y + 65], [z + 40, y + 70], [z + 40, y + 50]], 9, { x: X })); } add(g, felt, merge(f), { item }); add(g, M.actionWood, merge(mo), { item }); add(g, M.pine, merge([box(w, 12, 110, x, y + 8, z + 58), box(w, 30, 8, x, y + 40, z + 8)]), { item }); };
  shelf('back', -1720, 1300, 1500, 220); shelf('back', -1720, 1660, 1500, 220); shelf('back', -1720, 2020, 1500, 220);
  { const z = Zb + 20, hard = M.hammerFelt.clone(); hard.color.set(0xf5ecd2); const soft = M.hammerFelt.clone(); soft.color.set(0xdfe3e6);
    hammerSet('back', -2220, 1311, z, M.hammerFelt, 'ham_medium', 400); hammerSet('back', -1760, 1311, z, soft, 'ham_soft', 400); hammerSet('back', -1300, 1311, z, hard, 'ham_hard', 400); }
  { // piano roll boxes
    const cols = [0x7c2230, 0x2d4a5e, 0x8a6a2f, 0x43593f, 0x5b3a57, 0xa35330]; let x = -2440; const r = rng(31);
    for (let i = 0; i < 20; i++) { const lbl = i, c = cols[i % 6], m = std(c, .75); const y = 1671 + (i >= 13 ? 62 : 0); if (i === 13) x = -2400; add('back', m, box(60, 60, 172 + (i % 3) * 8, x, y + 30, Zb + 112, { r: 1.5 }), { item: 'rolls' }); const t = canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#efe3c4'; g.fillRect(0, 0, w, h); g.strokeStyle = '#6b2028'; g.lineWidth = 5; g.strokeRect(8, 8, w - 16, h - 16); g.fillStyle = '#2b2118'; g.font = '600 21px Besley, Georgia, serif'; g.textAlign = 'center'; const nm = [['Maple', 'Leaf', 'Rag'], ['The', 'Enter-', 'tainer'], ['Daisy', 'Bell'], ['When the', 'Saints'], ['Oh!', 'Susanna'], ['Jingle', 'Bells'], ['Can-', 'can']][lbl % 7]; nm.forEach((s, k) => g.fillText(s, w / 2, 48 + k * 26)); }); const q = new THREE.PlaneGeometry(52, 52); add('back', new THREE.MeshStandardMaterial({ map: t, roughness: .8 }), q, { p: [x, y + 30, Zb + 199 + (i % 3) * 4], cast: false, item: 'rolls' }); x += 62.5 + (r() > .85 ? 10 : 0); } }
  { // bolts of felt and leather
    const f = [M.feltRed, M.feltGreen, M.feltWhite, M.feltBlue, M.buckskin]; for (let i = 0; i < 5; i++) { const gs = []; for (let k = 0; k < 5; k++) gs.push(lathe([[14 + k * 9, 0], [20 + k * 9, 0], [20 + k * 9, 150], [14 + k * 9, 150]], { rx: Math.PI / 2, x: -2380 + i * 132, y: 2091, z: Zb + 30, seg: 24 })); add('back', f[i], merge(gs), { item: i === 2 ? 'damperfelt' : 'felt' }); } 
    for (let i = 0; i < 4; i++) add('back', [std(0x7a5a24, .3), std(0x4d2413, .3), std(0x23302a, .3), std(0xb59a5a, .3)][i], lathe([[0, 0], [30, 0], [32, 6], [32, 78], [24, 92], [14, 96], [14, 112], [0, 112]], { x: -1640 + i * 86, y: 2031, z: Zb + 100 }), { item: i < 2 ? 'polish' : 'glue' });
    add('back', std(0x3b4c57, .6), merge([box(200, 120, 150, -1160, 2091, Zb + 110, { r: 3 })]), { item: 'dampset' }); }

  /* poster of the upright action, framed */
  const poster = canvasTex(700, 960, (c, w, h) => {
    c.fillStyle = '#e9dcb9'; c.fillRect(0, 0, w, h); c.fillStyle = '#5a1f22'; c.textAlign = 'center'; c.font = '700 54px Besley, Georgia, serif'; c.fillText('The Upright Action', w / 2, 88); c.font = '400 24px Besley, Georgia, serif'; c.fillText('key to string in ten parts', w / 2, 126);
    c.save(); c.translate(330, 930); c.scale(-1.85, -1.85); const pz = a => a.map(p => [p[0], p[1] - 640]); const draw = (pts, col) => { c.beginPath(); pz(pts).forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); c.fillStyle = col; c.fill(); c.lineWidth = 1; c.strokeStyle = '#3a2a1c'; c.stroke(); };
    draw([[-70, 696], [125, 696], [125, 718], [-70, 718]], '#d8b57c'); draw([[-49, 724], [-41, 724], [-41, 800], [-49, 800]], '#c99a5b'); draw([[-134, 806], [-60, 800], [-22, 806], [-24, 814], [-76, 826], [-134, 813]], '#c99a5b'); draw([[-98, 890], [-88, 890], [-79, 833], [-56, 831], [-54, 824], [-90, 815]], '#b5803f'); draw([[-130, 850], [-112, 850], [-112, 888], [-130, 888]], '#8f6231'); draw([[-111, 899], [-86, 894], [-90, 910], [-99, 924], [-111, 924]], '#b5803f');
    c.save(); c.translate(-105, 265); c.rotate(-.34); c.translate(105, -265); draw([[-108, 924], [-102, 924], [-102, 1046], [-108, 1046]], '#d8b57c'); draw([[-91, 1034], [-91, 1046], [-118, 1058], [-150, 1052], [-166, 1040], [-150, 1028], [-118, 1022]], '#efe6cf'); c.restore();
    draw([[-149, 832], [-142, 830], [-138, 870], [-142, 985], [-152, 985], [-149, 888]], '#c99a5b'); draw([[-164, 942], [-152, 942], [-152, 985], [-164, 985]], '#8d8a7e'); c.strokeStyle = '#555'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(-167, 40); c.lineTo(-167, 440); c.stroke(); c.restore();
  });
  { const m = new THREE.MeshStandardMaterial({ map: poster, roughness: .6 }), q = new THREE.PlaneGeometry(520, 713); add('back', m, q, { p: [320, 1990, Zb + 22], cast: false, item: 'poster' }); add('back', M.oak, merge([box(560, 22, 26, 320, 2357, Zb + 14), box(560, 22, 26, 320, 1623, Zb + 14), box(22, 734, 26, 50, 1990, Zb + 14), box(22, 734, 26, 590, 1990, Zb + 14)])); }
  /* wall clock */
  const clock = new THREE.Group(); clock.position.set(-420, 2120, Zb + 40); W.back.add(clock);
  { clock.add(mesh(lathe([[0, 0], [150, 0], [158, 14], [150, 36], [134, 40], [132, 28], [0, 28]], { rx: Math.PI / 2, seg: 48 }), M.case)); const f = canvasTex(512, 512, (c, w) => { c.fillStyle = '#efe8d3'; c.fillRect(0, 0, w, w); c.fillStyle = '#1f1a15'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '600 46px Besley, Georgia, serif'; ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((s, i) => { const a = i / 12 * 6.283; c.save(); c.translate(w / 2 + Math.sin(a) * 188, w / 2 - Math.cos(a) * 188); c.rotate(a); c.fillText(s, 0, 0); c.restore(); }); c.font = '500 22px Besley, Georgia, serif'; c.fillText('Workshop time', w / 2, 330); });
    const q = new THREE.CircleGeometry(132, 48); q.translate(0, 0, 29); clock.add(mesh(q, new THREE.MeshStandardMaterial({ map: f, roughness: .5 }), { cast: false }));
    const hd = (l, w, z) => { const g = slab([[-w, -18], [w, -18], [w * .4, l], [-w * .4, l]], 2, z); const m = mesh(g, M.black, { cast: false }); clock.add(m); return m; }; clock.userData = { h: hd(70, 5, 31), m: hd(104, 3.6, 34), s: hd(110, 1.2, 37) }; }

  /* ---------- workbench along the right wall ---------- */
  { const x = 2660, bz = 0, L = 2100; add('right', M.pine, box(640, 60, L, x, 850, bz, { r: 5, tile: 700, grain: 'z' })); add('right', M.oak, merge([[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => box(80, 820, 80, x + a * 260, 410, bz + b * 960, { tile: 500 })).concat([box(560, 60, 60, x, 200, bz - 960), box(560, 60, 60, x, 200, bz + 960), box(60, 60, 1900, x - 0, 200, bz)])));
    add('right', M.oak, merge([0, 1, 2].map(i => box(24, 130, 420, x - 312, 745, bz - 500 + i * 470, { r: 4, tile: 500, grain: 'z' })))); add('right', M.brassOld, merge([0, 1, 2].flatMap(i => [-90, 90].map(d => ball(x - 332, 745, bz - 500 + i * 470 + d, 13)))));
    // vice
    add('right', M.blackIron, merge([box(90, 90, 190, x - 340, 860, 760, { r: 8 }), box(46, 110, 170, x - 440, 865, 760, { r: 8 }), rod([x - 520, 850, 760], [x - 300, 850, 760], 15), rod([x - 512, 760, 760], [x - 512, 940, 760], 7)]));
    // an old action section on the bench, waiting its turn
    const gs = [], fs = []; for (let i = 0; i < 24; i++) { const z = -760 + i * 15; gs.push(prof([[-60, 885], [60, 885], [60, 905], [-60, 905]], 9).rotateY(Math.PI / 2).translate(x + 20, 0, z), rod([x + 20, 905, z], [x + 40 + (i % 5) * 3, 1030, z], 3), box(40, 14, 9, x + 12 + (i % 5) * 3, 1032, z)); fs.push(box(26, 26, 9.6, x - 14 + (i % 5) * 3, 1032, z, { r: 8, tile: 50 })); } add('right', M.actionWood, merge(gs)); add('right', M.hammerFelt, merge(fs)); add('right', M.oak, box(200, 16, 400, x + 20, 888, -585));
    // glue pot, mug, jars, plane, pencil
    add('right', std(0x2f5f78, .35), merge([lathe([[0, 0], [38, 0], [40, 90], [36, 90], [34, 6], [0, 6]], { x: x - 180, y: 880, z: 160 }), tube([[x - 142, 955, 160], [x - 112, 945, 160], [x - 112, 905, 160], [x - 142, 900, 160]], 5)]), { item: 'glue' }); add('right', std(0x3a1f10, .2), lathe([[0, 78], [35, 78]], { x: x - 180, y: 880, z: 160 }));
    for (let i = 0; i < 5; i++) { const jz = 250 + i * 88; add('right', new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: .22, roughness: .05, clearcoat: 1 }), lathe([[0, 0], [34, 0], [36, 8], [36, 84], [30, 92], [30, 100]], { x: x + 210, y: 880, z: jz }), { cast: false }); add('right', M.brassOld, lathe([[0, 14], [33, 14], [33, 0], [0, 0]].reverse(), { x: x + 210, y: 978, z: jz })); const q = [], rr = rng(i); for (let k = 0; k < 26; k++) q.push(rod([x + 210 + (rr() - .5) * 40, 886 + k * 2, jz + (rr() - .5) * 40], [x + 210 + (rr() - .5) * 40, 890 + k * 2, jz + (rr() - .5) * 40], 2.4)); add('right', [M.brass, M.steel, M.feltRed, M.lead, M.feltGreen][i], merge(q), { cast: false }); }
    add('right', M.beech, merge([box(60, 56, 230, x - 130, 910, 440, { r: 6, tile: 300 }), tube([[x - 130, 935, 500], [x - 130, 985, 510], [x - 130, 990, 540]], 10)])); add('right', M.steel, box(44, 70, 6, x - 130, 950, 430, { rx: -.7 }));
    // anglepoise
    const lamp = std(0x8a2b26, .35, .2); add('right', lamp, merge([lathe([[0, 0], [80, 0], [78, 16], [20, 26], [12, 40], [0, 40]], { x: x + 160, y: 880, z: -180 }), rod([x + 160, 915, -180], [x + 60, 1230, -240], 7), rod([x + 60, 1230, -240], [x - 140, 1420, -180], 7), ball(x + 60, 1230, -240, 13)])); const sh = lathe([[16, 0], [22, -20], [86, -110], [82, -110], [18, -18], [12, 0]]); sh.rotateZ(-.35); sh.translate(x - 150, 1424, -180); const shm = lamp.clone(); shm.side = 2; add('right', shm, sh); add('right', new THREE.MeshBasicMaterial({ color: 0xffe2b0 }), ball(x - 172, 1360, -180, 26), { cast: false, name: 'bulb' });
  }
  /* right wall: rack of action parts, shelf, felt punchings, bridle straps */
  { const zz = 3000; const sh = (y, z, L) => add('right', M.pine, box(190, 22, L, zz - 95, y, z, { r: 2, tile: 500, grain: 'z' })); sh(1480, 0, 2100); sh(1840, 0, 2100);
    const bx = [0x6d5a3c, 0x3f5148, 0x7a4b34, 0x54626b]; const labels = [['Bridle straps', 'straps'], ['Centre pins', 'pins'], ['Key bushings', 'bushings'], ['Keytops', 'keytops'], ['Damper felts', 'dampset'], ['Let-off buttons', 'letoffs'], ['Pedal felts', 'lube'], ['Wrest pins', 'tpins'], ['Repair shanks', 'shanks'], ['Tacks', 'tacks']];
    labels.forEach(([t, item], i) => { const z = -900 + (i % 5) * 420, y = i < 5 ? 1491 : 1851; add('right', std(bx[i % 4], .8), box(150, 150, 300, zz - 90, y + 75, z, { r: 3 }), { item }); const tx = canvasTex(256, 96, (c, w, h) => { c.fillStyle = '#efe4c8'; c.fillRect(0, 0, w, h); c.strokeStyle = '#3b2c1e'; c.lineWidth = 3; c.strokeRect(6, 6, w - 12, h - 12); c.fillStyle = '#2a2018'; c.font = '600 32px Besley, Georgia, serif'; c.textAlign = 'center'; c.fillText(t, w / 2, 60, w - 30); }); const q = new THREE.PlaneGeometry(200, 75); add('right', new THREE.MeshStandardMaterial({ map: tx, roughness: .9 }), q, { p: [zz - 166, y + 80, z], ry: -Math.PI / 2, cast: false, item }); });
    // spare action brackets and a violin-case-shaped nothing would be clutter; hang two clamps' worth of sash instead
    add('right', M.oak, merge([box(24, 24, 1500, zz - 30, 2250, 0), box(24, 24, 1300, zz - 30, 2300, 60)])); }

  /* front wall (seen when you turn round): door, coat, spare soundboard */
  { add('front', std(0x3f544f, .6), merge([box(860, 2040, 40, 1500, 1020, 1490, { r: 4 }), box(960, 90, 60, 1500, 2085, 1480), box(90, 2100, 60, 1050, 1050, 1480), box(90, 2100, 60, 1950, 1050, 1480), box(300, 760, 14, 1300, 1540, 1466, { r: 4 }), box(300, 760, 14, 1700, 1540, 1466, { r: 4 }), box(300, 700, 14, 1300, 560, 1466, { r: 4 }), box(300, 700, 14, 1700, 560, 1466, { r: 4 })])); add('front', M.brassOld, ball(1140, 1000, 1445, 28));
    add('front', M.spruce, box(1300, 900, 9, -900, 1700, 1484, { tile: 330 }), { item: 'boards' }); add('front', M.spruce, merge([0, 1, 2, 3, 4, 5].map(i => box(1000, 18, 16, -900, 1360 + i * 130, 1472, { rz: -.6, tile: 300 }).translate(0, 0, 0))).scale(1, 1, 1), { item: 'boards' }); }

  /* floor things: stool, rug, bucket */
  { const x = 60, z = 760; add('floor', M.case, merge([lathe([[0, 470], [165, 470], [172, 482], [165, 500], [0, 500]], { x, z, seg: 36 }), lathe([[0, 220], [46, 220], [52, 250], [30, 270], [40, 330], [26, 360], [0, 360]], { x, z }), ...[0, 1, 2, 3].map(i => { const a = i * Math.PI / 2 + .78, c = Math.cos(a), s = Math.sin(a); return tube([[x + c * 30, 260, z + s * 30], [x + c * 90, 250, z + s * 90], [x + c * 120, 150, z + s * 120], [x + c * 185, 34, z + s * 185]], 17, { seg: 8, n: 24 }); })])); add('floor', M.steel, merge([coil([x, 350, z], [x, 470, z], 15, 3, 10), rod([x, 300, z], [x, 470, z], 14)])); add('floor', M.brassOld, merge([0, 1, 2, 3].map(i => { const a = i * Math.PI / 2 + .78; return ball(x + Math.cos(a) * 192, 20, z + Math.sin(a) * 192, 20); })));
    const cu = lathe([[0, 0], [150, 0], [160, 12], [150, 30], [60, 40], [0, 42]], { x, y: 499, z, seg: 36 }); add('floor', M.feltRed, cu);
    const rug = canvasTex(1024, 640, (c, w, h) => { c.fillStyle = '#5d1e22'; c.fillRect(0, 0, w, h); const b = (i, col, lw) => { c.strokeStyle = col; c.lineWidth = lw; c.strokeRect(i, i, w - 2 * i, h - 2 * i); }; b(24, '#c5a262', 8); b(52, '#21394a', 30); b(82, '#c5a262', 5); const r = rng(6); for (let i = 0; i < 9; i++) for (let j = 0; j < 5; j++) { const x = 160 + i * 88, y = 130 + j * 95; c.fillStyle = ['#c5a262', '#21394a', '#8d3a32'][(i + j) % 3]; c.beginPath(); c.moveTo(x, y - 34); c.lineTo(x + 28, y); c.lineTo(x, y + 34); c.lineTo(x - 28, y); c.fill(); c.fillStyle = '#5d1e22'; c.beginPath(); c.arc(x, y, 9, 0, 7); c.fill(); } for (let i = 0; i < 30000; i++) { c.fillStyle = r() > .5 ? 'rgba(0,0,0,.09)' : 'rgba(255,240,210,.06)'; c.fillRect(r() * w, r() * h, 3, 1.4); } });
    const q = new THREE.PlaneGeometry(2500, 1500); q.rotateX(-Math.PI / 2); add('floor', new THREE.MeshStandardMaterial({ map: rug, roughness: 1, bumpMap: M.tex.cloth.bump, bumpScale: 2 }), q, { p: [0, 3, 600], cast: false }); }
  // pendant
  { const x = 60, y = 2120, z = 420; add('ceiling', M.black, rod([x, y + 60, z], [x, 2600, z], 4)); const s = std(0x24433b, .35, .3); s.side = 2; add('ceiling', s, lathe([[22, 70], [30, 50], [190, -40], [194, -46], [186, -42], [26, 46], [18, 66]], { x, y, z, seg: 40 })); add('ceiling', new THREE.MeshBasicMaterial({ color: 0xffdfa8 }), ball(x, y - 12, z, 34), { cast: false, name: 'bulb' }); }

  // merge everything static that is not clickable: far fewer draw calls
  for (const g of Object.values(W)) { const by = new Map(); for (const m of g.children.slice()) if (m.isMesh && !m.isInstancedMesh && !m.userData.item && !m.name && !m.material.transparent) { m.updateMatrix(); const k = m.material.uuid + m.castShadow; (by.get(k) ?? by.set(k, []).get(k)).push(m); }
    for (const l of by.values()) if (l.length > 1) { const mm = mesh(merge(l.map(m => m.geometry.clone().applyMatrix4(m.matrix))), l[0].material, { cast: l[0].castShadow }); l.forEach(m => g.remove(m)); g.add(mm); } }

  // dust in the light
  const nD = lite ? 90 : 260, dp = new Float32Array(nD * 3); for (let i = 0; i < nD; i++) { dp[i * 3] = -2900 + R() * 3600; dp[i * 3 + 1] = 200 + R() * 1900; dp[i * 3 + 2] = -900 + R() * 2100; }
  const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(dp, 3)); const dust = new THREE.Points(dg, new THREE.PointsMaterial({ color: 0xfff0d0, size: .006, transparent: true, opacity: .35, depthWrite: false, blending: THREE.AdditiveBlending })); dust.frustumCulled = false; root.add(dust);
  function update(t) { for (let i = 0; i < nD; i++) { dp[i * 3 + 1] += Math.sin(t * .3 + i) * .12 - .05; dp[i * 3] += Math.cos(t * .21 + i * 2.1) * .14; if (dp[i * 3 + 1] < 100) dp[i * 3 + 1] = 2100; } dg.attributes.position.needsUpdate = true;
    const d = new Date(), s = d.getSeconds(), m = d.getMinutes() + s / 60, h = d.getHours() % 12 + m / 60; clock.userData.s.rotation.z = -s / 60 * 6.2832; clock.userData.m.rotation.z = -m / 60 * 6.2832; clock.userData.h.rotation.z = -h / 12 * 6.2832; }
  // dolls-house walls: hide whichever wall stands between the camera and the room
  function cull(c) { W.back.visible = c.z > -1.5; W.front.visible = c.z < 1.5; W.left.visible = c.x > -3.02; W.right.visible = c.x < 3; W.ceiling.visible = c.y < 2.6; W.floor.visible = c.y > -.02; }
  return { root, W, picks, update, cull };
}
