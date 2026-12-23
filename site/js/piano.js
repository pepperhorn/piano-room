// Builds the upright: case, keys, action, plate, strings, soundboard, pedals. Also owns its motion.
import * as THREE from 'three';
import { V, rng, box, prof, slab, rod, ball, tube, wire, lathe, coil, sweepXY, merge, mesh, uvmm } from './geo.js';
import { canvasTex } from './materials.js';
import { N, hx, keyX, isBlack, BREAKS, DAMPED, PITCH, strings, NS, byNote, topY, STRIKE_Y, STR_Z, stringCount } from './layout.js';

const P = { key: [692, 105], wip: [808, -118], jack: [820, -83], ham: [905, -105], damp: [868, -138] }; // pivots [y, z]
export const HAM_REST = 19.5 * Math.PI / 180;
const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

export function buildPiano(M, lite) {
  const root = new THREE.Group(); root.name = 'piano';
  const G = {}; // groups that open, come off and explode
  for (const k of ['case', 'lid', 'topdoor', 'fallboard', 'bottomdoor', 'keybed', 'keys', 'action', 'plate', 'strings', 'back', 'pedals', 'player']) { G[k] = new THREE.Group(); G[k].name = k; root.add(G[k]); }
  const add = (g, part, mat, geo, o = {}) => { const m = mesh(geo, mat, { part, ...o }); G[g].add(m); return m; };
  const R = rng(1946);

  /* ---------- case ---------- */
  const caseMeshes = [];
  const side = [[-330, 45], [128, 45], [128, 610], [205, 618, 160, 612], [300, 628], [306, 640], [306, 690], [292, 706, 306, 702], [190, 716], [146, 760, 150, 722], [146, 1322], [-330, 1322]];
  for (const s of [-1, 1]) {
    caseMeshes.push(add('case', 'case', M.case, prof(side, 34, { x: s * 740, bevel: 2, tile: 420, bseg: 2 })));
    // toe block, turned leg, caster
    caseMeshes.push(add('case', 'case', M.case, box(58, 52, 215, s * 735, 71, 205, { r: 6, tile: 420 })));
    caseMeshes.push(add('case', 'case', M.case, lathe([[0, 95], [27, 95], [27, 112], [20, 118], [25, 132], [18, 144], [21, 200], [29, 330], [31, 420], [27, 500], [19, 540], [27, 552], [20, 566], [29, 580], [29, 626], [0, 626]], { x: s * 735, z: 268, seg: 28 })));
    for (const z of [-270, 262]) add('case', 'caster', M.brassOld, merge([lathe([[0, -9], [20, -9], [23, 0], [20, 9], [0, 9]], { rz: Math.PI / 2, x: s * 735, y: 22, z, seg: 18 }), box(34, 8, 34, s * 735, 47, z)]));
    // carved bracket scroll under the arm
    caseMeshes.push(add('case', 'case', M.case, prof([[129, 480], [150, 520, 134, 505], [190, 590, 150, 580], [240, 616, 205, 612], [128, 612]], 22, { x: s * 735, bevel: 2, tile: 420 })));
  }
  caseMeshes.push(add('case', 'case', M.case, box(1446, 66, 20, 0, 78, 116, { r: 3, tile: 420 }))); // plinth
  caseMeshes.push(add('case', 'case', M.caseIn, box(1446, 22, 420, 0, 100, -96, { tile: 420 })));     // bottom board
  caseMeshes.push(add('case', 'case', M.case, box(1446, 26, 128, 0, 1335, -280, { r: 4, tile: 420 }))); // rear lid strip
  // lid (hinges back)
  const lidPivot = new THREE.Group(); lidPivot.position.set(0, 1349, -214); G.lid.add(lidPivot);
  const lid = mesh(box(1530, 26, 392, 0, -14, 197, { r: 6, tile: 420 }), M.case, { part: 'lid' }); lidPivot.add(lid);
  const rear = mesh(box(1530, 26, 130, 0, 1335, -280, { r: 6, tile: 420 }), M.case, { part: 'lid' }); G.lid.add(rear);
  const hinge = mesh(rod([-700, 1350, -214], [700, 1350, -214], 4), M.brassOld, { part: 'lid' }); G.lid.add(hinge);

  /* ---------- top door: frame, veneered panels, sconces, music desk ---------- */
  const td = (part, mat, geo) => add('topdoor', part, mat, geo);
  const dz = 128;
  for (const [x, w] of [[-692, 60], [-268, 44], [268, 44], [692, 60]]) td('topdoor', M.case, box(w, 560, 20, x, 1040, dz, { r: 3, tile: 420 }));
  for (const y of [775, 1297]) td('topdoor', M.case, box(1444, y > 1000 ? 46 : 60, 20, 0, y, dz, { r: 3, tile: 420, grain: 'x' }));
  const sidePanels = [], midPanel = [];
  for (const [x, w] of [[-480, 372], [480, 372], [0, 484]]) {
    const p = td('topdoor', M.veneer, box(w, 470, 8, x, 1040, dz - 4, { tile: 520, grain: 'y' }));
    const f = td('topdoor', M.case, merge([-1, 1].flatMap(s => [box(8, 470, 9, x + s * (w / 2 - 5), 1040, dz + 5, { r: 3 }), box(w, 8, 9, x, 1040 + s * 231, dz + 5, { r: 3 })])));
    (x ? sidePanels : midPanel).push(p, f);
  }
  { // carved lyre-and-leaf ornament on the centre panel
    const leaf = (cx, cy, a, l, w) => { const s = new THREE.Shape(); s.moveTo(0, 0); s.quadraticCurveTo(w, l * .45, 0, l); s.quadraticCurveTo(-w, l * .45, 0, 0); const g = new THREE.ExtrudeGeometry(s, { depth: 2, bevelEnabled: true, bevelSize: 2, bevelThickness: 3, bevelSegments: 2, curveSegments: 8 }); g.rotateZ(a); g.translate(cx, cy, dz); return uvmm(g, 200); };
    const gs = [];
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) gs.push(leaf(s * (10 + i * 25), 1090 + Math.sin(i * .8) * 16, s * (-1.2 - i * .12), 56 - i * 4, 14 - i));
    gs.push(leaf(0, 1090, 0, 78, 20), leaf(0, 1094, Math.PI, 60, 16), tube([[-42, 1120, dz + 3], [-34, 1060, dz + 4], [0, 1036, dz + 4], [34, 1060, dz + 4], [42, 1120, dz + 3]], 4));
    midPanel.push(td('topdoor', M.case, merge(gs)));
  }
  for (const s of [-1, 1]) { // candle sconces, as on so many old front-room pianos
    const X = s * 268, z = dz + 12;
    td('sconce', M.brassOld, merge([lathe([[0, 0], [26, 0], [22, 5], [8, 8], [0, 8]], { rx: Math.PI / 2, x: X, y: 1130, z: z - 3 }), tube([[X, 1130, z], [X + s * 20, 1110, z + 40], [X + s * 60, 1112, z + 62], [X + s * 92, 1132, z + 60]], 4.5, { n: 30, seg: 8 }), lathe([[0, 0], [34, 6], [35, 9], [6, 6], [10, 14], [12, 34], [9, 34], [8, 16], [0, 14]], { x: X + s * 92, y: 1130, z: z + 60 })]));
    td('sconce', M.ivory, lathe([[0, 0], [8.5, 0], [8.5, 46], [6, 50], [1, 52], [0, 58]], { x: X + s * 92, y: 1146, z: z + 60, seg: 14 }));
  }
  td('musicdesk', M.case, merge([box(720, 12, 46, 0, 918, dz + 28, { r: 4, tile: 420 }), box(720, 12, 8, 0, 928, dz + 50, { r: 3, tile: 420 })]));

  /* ---------- fallboard with maker's transfer ---------- */
  const fb = new THREE.Group(); fb.position.set(0, 742, 146); G.fallboard.add(fb); fb.rotation.x = -.05;
  fb.add(mesh(box(1240, 158, 14, 0, 80, 0, { r: 5, tile: 420, grain: 'x' }), M.case, { part: 'fallboard' }));
  const decal = canvasTex(1024, 160, (c, w, h) => {
    c.clearRect(0, 0, w, h); c.fillStyle = '#c9a04a'; c.strokeStyle = '#c9a04a'; c.textAlign = 'center';
    c.font = '600 66px Besley, Georgia, serif'; c.fillText('Wrenfield & Sons', w / 2, 74);
    c.font = '500 26px Besley, Georgia, serif'; c.fillText('Upright Grand  ·  Overstrung  ·  No. 21846', w / 2, 122);
    c.lineWidth = 2; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(w / 2 + s * 300, 62); c.quadraticCurveTo(w / 2 + s * 360, 30, w / 2 + s * 430, 62); c.quadraticCurveTo(w / 2 + s * 380, 84, w / 2 + s * 340, 62); c.stroke(); }
    c.globalCompositeOperation = 'destination-out'; const r = rng(5); for (let i = 0; i < 260; i++) { c.globalAlpha = r() * .8; c.beginPath(); c.ellipse(r() * w, r() * h, r() * 9, r() * 2.4, r() * 3, 0, 7); c.fill(); }
  });
  const decalMat = new THREE.MeshStandardMaterial({ map: decal, transparent: true, roughness: .35, metalness: .75, polygonOffset: true, polygonOffsetFactor: -2 });
  { const g = new THREE.PlaneGeometry(520, 81); g.translate(0, 84, 7.6); fb.add(mesh(g, decalMat, { part: 'fallboard', cast: false })); }

  /* ---------- bottom door ---------- */
  const bd = (mat, geo) => add('bottomdoor', 'bottomdoor', mat, geo);
  for (const x of [-697, 697]) bd(M.case, box(48, 505, 20, x, 370, 112, { r: 3, tile: 420 }));
  for (const y of [138, 600]) bd(M.case, box(1440, 48, 20, 0, y, 112, { r: 3, tile: 420, grain: 'x' }));
  bd(M.veneer, box(1360, 430, 8, 0, 370, 108, { tile: 620, grain: 'y' }));
  bd(M.case, merge([-1, 1].flatMap(s => [box(8, 416, 9, s * 668, 370, 117, { r: 3 }), box(1340, 8, 9, 0, 370 + s * 208, 117, { r: 3 })])));

  /* ---------- keybed, frame, slip ---------- */
  add('keybed', 'keybed', M.caseIn, box(1444, 36, 380, 0, 651, 105, { tile: 420 }));
  add('keybed', 'keyframe', M.pine, merge([box(1230, 17, 34, 0, 677, 268), box(1230, 20, 38, 0, 679, 105), box(1230, 16, 40, 0, 676, -52)]));
  add('keybed', 'keyframe', M.feltGreen, box(1226, 9, 34, 0, 688, -54, { tile: 60 }));
  caseMeshes.push(add('keybed', 'keyslip', M.case, box(1444, 68, 14, 0, 671, 299, { r: 4, tile: 420 })));
  for (const s of [-1, 1]) caseMeshes.push(add('keybed', 'keyblock', M.case, box(108, 66, 150, s * 669, 703, 214, { r: 7, tile: 420 })));
  caseMeshes.push(add('keybed', 'fallboard', M.case, box(1444, 18, 14, 0, 737, 134, { r: 2, tile: 420 })));
  add('keybed', 'keyframe', M.feltRed, box(1226, 4, 10, 0, 726.5, 137, { tile: 60 }));

  /* ---------- instanced per-note parts ---------- */
  const inst = []; const T = {};
  const m4 = new THREE.Matrix4(), tmp = new THREE.Matrix4(), tmp2 = new THREE.Matrix4();
  // local(n) returns the Matrix4 that places the shared geometry for note n before it moves
  function notePart(name, group, part, mat, geo, mover, o = {}) {
    const notes = []; for (let n = 0; n < N; n++) if (!o.f || o.f(n)) notes.push(n);
    const im = new THREE.InstancedMesh(geo, mat, notes.length);
    im.castShadow = o.cast ?? true; im.receiveShadow = true; im.frustumCulled = false; im.name = name;
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    im.userData = { part, notes, mover, local: notes.map(n => o.local ? o.local(n) : new THREE.Matrix4().makeTranslation(hx[n], 0, 0)), show: o.show, idx: Object.fromEntries(notes.map((n, i) => [n, i])) };
    if (o.color) { const c = new THREE.Color(); notes.forEach((n, i) => im.setColorAt(i, o.color(n, c))); }
    G[group].add(im); inst.push(im); T[name] = im; return im;
  }
  const state = { hammer: new Uint8Array(N).fill(1), worn: new Uint8Array(N).fill(1), tack: new Uint8Array(N), chip: new Uint8Array(N), strap: new Uint8Array(N).fill(1), solo: -1 };

  // keys
  const whiteShape = (pc, first, last, inset = 0) => {
    const h = PITCH / 2 - .5 - inset, off = { 1: -3, 3: 3, 6: -4, 8: 0, 10: 4 }, b = 6.6;
    const L = { 2: 1, 4: 3, 7: 6, 9: 8, 11: 10 }[pc], Rr = { 0: 1, 2: 3, 5: 6, 7: 8, 9: 10 }[pc];
    const xl = L != null && !first ? -PITCH / 2 + off[L] + b + inset : -h, xr = Rr != null && !last ? PITCH / 2 + off[Rr] - b - inset : h;
    const zf = 286 - inset, zb = 142, zs = 234.5;
    return [[-h, zf], [h, zf], [h, zs], [xr, zs], [xr, zb], [xl, zb], [xl, zs], [-h, zs]];
  };
  const flat = (pts, th, top, bevel = 0, tile = 90) => { const s = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1]))); const g = new THREE.ExtrudeGeometry(s, { depth: th - bevel, bevelEnabled: bevel > 0, bevelSize: bevel, bevelOffset: -bevel, bevelThickness: bevel, bevelSegments: 2 }); g.rotateX(Math.PI / 2); g.translate(0, top - bevel, 0); return uvmm(g, tile, 'z'); };
  const kx = n => new THREE.Matrix4().makeTranslation(keyX[n], 0, 0);
  const ivoryCol = (n, c) => { const v = .9 + ((n * 37) % 11) / 100; return c.setRGB(v, v * (.975 + ((n * 13) % 5) / 200), v * (.93 + ((n * 7) % 7) / 110)); };
  const classes = {}; for (let n = 0; n < N; n++) if (!isBlack(n)) { const k = `${(n + 9) % 12}${n === 0 ? 'a' : ''}${n === 87 ? 'z' : ''}`; (classes[k] ??= []).push(n); }
  const keytops = [];
  for (const [k, ns] of Object.entries(classes)) {
    const pc = parseInt(k), f = k.endsWith('a'), z = k.endsWith('z'), inS = new Set(ns), sh = whiteShape(pc, f, z), si = whiteShape(pc, f, z, .5);
    const top = merge([flat(sh, 2.6, 721, .5), box(PITCH - 1.6, 17, 1.6, 0, 709, 285.6, { tile: 90 })]);
    keytops.push(notePart('ivory' + k, 'keys', 'keytop', M.ivory, top, 'key', { f: n => inS.has(n), local: kx, color: ivoryCol, show: n => !state.chip[n] }));
    // chipped version: the front corner of the ivory is gone
    const cs = sh.slice(); cs.splice(1, 1, [3, 286], [5.5, 279], [PITCH / 2 - 3, 275], [PITCH / 2 - .5, 268]);
    keytops.push(notePart('chip' + k, 'keys', 'keytop', M.ivory, merge([flat(cs, 2.6, 721, .4), box(PITCH - 1.6, 17, 1.6, 0, 709, 285.6, { tile: 90 })]), 'key', { f: n => inS.has(n), local: kx, color: ivoryCol, show: n => state.chip[n] }));
    notePart('body' + k, 'keys', 'key', M.keyWood, flat(si, 21, 718.2, 0, 160), 'key', { f: n => inS.has(n), local: kx });
  }
  { // sharps: tapered ebony on a stick
    const g = new THREE.BoxGeometry(10.5, 12.5, 96, 1, 1, 6), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const up = p.getY(i) > 0, z = p.getZ(i); if (up) { p.setX(i, p.getX(i) * .82); if (z > 40) { p.setZ(i, z - 5); p.setY(i, p.getY(i) - 1.4); } } }
    g.computeVertexNormals(); g.translate(0, 727.5, 188);
    notePart('ebony', 'keys', 'keytop', M.ebony, uvmm(g, 60, 'z'), 'key', { f: isBlack, local: kx });
    notePart('bodyB', 'keys', 'key', M.keyWood, box(11, 24, 98, 0, 709, 188, { tile: 160 }), 'key', { f: isBlack, local: kx });
  }
  // the tail of each key is angled so the capstans line up under the action
  const shear = n => { const k = (keyX[n] - hx[n]) / (142 + 45); return new THREE.Matrix4().set(1, 0, k, hx[n] + 45 * k, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1); };
  notePart('stick', 'keys', 'key', M.keyWood, box(11.4, 21, 214, 0, 707.5, 35, { tile: 160 }), 'key', { local: shear });
  notePart('button', 'keys', 'keybutton', M.maple, box(10.6, 7, 30, 0, 721, 105, { tile: 100 }), 'key', { local: shear });
  notePart('lead', 'keys', 'keylead', M.lead, merge([rod([-5.9, 707, 60], [5.9, 707, 60], 6, { seg: 14 }), rod([-5.9, 707, 20], [5.9, 707, 20], 6, { seg: 14 })]), 'key', { local: shear, f: n => n < 60 });
  notePart('bpin', 'keys', 'balancepin', M.steel, rod([0, 684, 105], [0, 732, 105], 2, { r2: 1.7 }), 'static', { local: shear });
  notePart('fpin', 'keys', 'frontpin', M.steel, rod([0, 684, 0], [0, 703, 0], 2.4), 'static', { local: n => kx(n).multiply(tmp.makeTranslation(0, 0, isBlack(n) ? 222 : 266)) });
  notePart('punch', 'keys', 'punching', M.feltGreen, lathe([[3, 0], [10, 0], [10, 3.4], [3, 3.4]], { y: 685.5, seg: 16 }), 'static', { local: n => kx(n).multiply(tmp.makeTranslation(0, 0, isBlack(n) ? 222 : 266)), cast: false });
  notePart('bpunch', 'keys', 'punching', M.feltRed, lathe([[2, 0], [8, 0], [8, 3], [2, 3]], { y: 689, z: 105, seg: 16 }), 'static', { local: shear, cast: false });
  notePart('capstan', 'keys', 'capstan', M.brassOld, lathe([[0, 716], [3, 716], [3, 719], [5.5, 720], [5.5, 724], [4, 725.4], [0, 726]], { z: -45, seg: 14 }), 'key');

  // action
  const a = (...x) => notePart(...x);
  a('sticker', 'action', 'sticker', M.actionWood, merge([rod([0, 729, -45], [0, 798, -45], 3.6), box(9, 6, 12, 0, 797, -45)]), 'lift');
  a('stickerfelt', 'action', 'sticker', M.feltRed, rod([0, 726, -45], [0, 729.5, -45], 5, { seg: 14 }), 'lift');
  a('wippen', 'action', 'wippen', M.actionWood, merge([prof([[-136, 806], [-128, 802], [-110, 801], [-60, 800], [-24, 804], [-22, 812], [-40, 817], [-70, 815], [-76, 827], [-90, 827], [-94, 815], [-112, 814], [-134, 813]], 9.6, { bevel: .5, hole: [[-83, 820, 1.8]] })]), 'wip');
  a('wipflange', 'action', 'flange', M.actionWood, prof([[-123, 812], [-118, 802, -124, 802], [-112, 812, -112, 802], [-112, 850], [-124, 850]], 8.4, { bevel: .4 }), 'static');
  a('wippin', 'action', 'centerpin', M.steel, rod([-5.4, 808, -118], [5.4, 808, -118], 1.2, { seg: 8 }), 'static');
  a('jack', 'action', 'jack', M.actionWood, prof([[-98, 890], [-89, 891], [-79, 834], [-57, 831], [-54, 824], [-78, 813], [-90, 815]], 7.4, { bevel: .5 }), 'jack');
  a('jackpin', 'action', 'centerpin', M.steel, rod([-5.2, 820, -83], [5.2, 820, -83], 1.2, { seg: 8 }), 'wip');
  a('jackspring', 'action', 'jackspring', M.brass, coil([0, 815, -66], [0, 827, -66], 3.4, .45, 5, { r2: 2.4, per: 7, seg: 4 }), 'wip', { cast: false });
  a('spoon', 'action', 'spoon', M.brassOld, merge([wire([[0, 811, -131], [0, 824, -133], [0, 834, -139]], 1.1), (() => { const g = new THREE.SphereGeometry(4, 10, 6); g.scale(1, 1.5, .35); g.translate(0, 838, -139.4); return g.toNonIndexed(); })()]), 'wip');
  a('checkwire', 'action', 'backcheck', M.steel, wire([[0, 814, -36], [0, 860, -34], [0, 884, -39]], 1.1), 'wip');
  a('check', 'action', 'backcheck', M.actionWood, prof([[-46, 878], [-37, 876], [-35, 900], [-43, 903]], 9.4, { bevel: .8 }), 'wip');
  a('checkfelt', 'action', 'backcheck', M.feltGreen, prof([[-50, 879], [-46, 878], [-43, 903], [-48, 902]], 9.4), 'wip');
  a('bridlewire', 'action', 'bridlewire', M.steel, wire([[0, 811, -26], [0, 868, -25], [0, 873, -30], [0, 871, -33]], .8), 'wip');
  a('strap', 'action', 'bridlestrap', M.cloth, (() => { const pts = []; for (let i = 0; i <= 8; i++) pts.push([Math.sin(i / 8 * Math.PI) * .22, i / 8]); const s = new THREE.Shape(); s.moveTo(pts[0][0], 0); pts.slice(1).forEach(p => s.lineTo(p[0], p[1])); pts.reverse().forEach(p => s.lineTo(p[0] + .035, p[1])); const g = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }); g.translate(0, 0, -.5); g.rotateY(-Math.PI / 2); g.scale(4.4, 1, 1); return uvmm(g, 1, 'y'); })(), 'strap', { show: n => state.strap[n] });
  a('straptip', 'action', 'bridlestrap', M.leatherDark, rod([-2.6, 871, -32], [2.6, 871, -32], 2.6, { seg: 8 }), 'wip', { show: n => state.strap[n] });
  a('letoff', 'action', 'letoff', M.actionWood, merge([rod([0, 838, -57], [0, 845, -57], 5, { seg: 14 })]), 'static');
  a('letofffelt', 'action', 'letoff', M.feltGreen, rod([0, 835.5, -57], [0, 838, -57], 5, { seg: 14 }), 'static', { cast: false });
  a('letoffscrew', 'action', 'letoff', M.steel, merge([rod([0, 844, -57], [0, 880, -57], 1.2, { seg: 6 }), (() => { const g = new THREE.TorusGeometry(3.4, .9, 6, 14); g.translate(0, 883, -57); return g.toNonIndexed(); })()]), 'static', { cast: false });
  a('butt', 'action', 'butt', M.actionWood, prof([[-111, 899], [-104, 896], [-97, 897], [-86, 894], [-84, 903], [-90, 910], [-98, 914], [-99, 924], [-111, 924], [-113, 908]], 9.4, { bevel: .6 }), 'ham');
  a('buttleather', 'action', 'butt', M.buckskin, prof([[-98, 896.6], [-86, 893], [-86, 890.6], [-99, 894]], 8.8), 'ham');
  a('buttflange', 'action', 'flange', M.actionWood, prof([[-111, 908], [-105, 911, -110, 911], [-100, 905, -100, 911], [-104, 896], [-112, 888], [-124, 888], [-124, 897]], 7.8, { bevel: .4 }), 'static');
  a('buttpin', 'action', 'centerpin', M.steel, rod([-5.4, 905, -105], [5.4, 905, -105], 1.2, { seg: 8 }), 'static');
  a('buttspring', 'action', 'buttspring', M.brass, wire([[0, 938, -132], [0, 936, -124], [0, 926, -113]], .55, 4), 'static', { cast: false });
  a('catcherstem', 'action', 'catcher', M.actionWood, rod([0, 903, -90], [0, 903, -62], 2.6, { seg: 8 }), 'ham');
  a('catcher', 'action', 'catcher', M.actionWood, prof([[-64, 890], [-55, 891], [-54, 912], [-61, 914]], 9.2, { bevel: .8 }), 'ham');
  a('catcherskin', 'action', 'catcher', M.buckskin, prof([[-55, 891], [-52, 892], [-51.6, 911], [-54, 912]], 9.2), 'ham');
  // hammers. Bass hammers are large and lean with the strings, treble ones are tiny.
  const hs = n => 1.18 - .5 * (n / 87), hw = n => n < 28 ? 1.02 : 1 - .16 * (n - 28) / 59, leanA = n => n < 28 ? -.17 : .06 * (87 - n) / 59;
  const headLocal = n => new THREE.Matrix4().makeTranslation(hx[n], STRIKE_Y, 0).multiply(tmp.makeRotationZ(leanA(n))).multiply(tmp2.makeScale(hw(n), hs(n), 1)).multiply(new THREE.Matrix4().makeTranslation(0, -STRIKE_Y, 0));
  const has = n => state.hammer[n];
  const Y = STRIKE_Y;
  a('shank', 'action', 'shank', M.actionWood, rod([0, 915, -105], [0, Y + 6, -105], 2.9, { seg: 10 }), 'ham', { show: has });
  a('stub', 'action', 'shank', M.actionWood, merge([rod([0, 915, -105], [0, 948, -105], 2.9, { seg: 7 }), rod([.6, 946, -104.6], [1.4, 966, -103.5], 1.8, { r2: .2, seg: 5 }), rod([-1, 946, -105.4], [-1.4, 957, -106], 1.5, { r2: .2, seg: 5 })]), 'ham', { show: n => !has(n) });
  a('molding', 'action', 'hammerhead', M.actionWood, prof([[-93, Y - 7], [-91, Y], [-93, Y + 7], [-118, Y + 9], [-150, Y + 1], [-150, Y - 1], [-118, Y - 9]], 9.6, { bevel: .5, grain: 'z' }), 'ham', { show: has, local: headLocal });
  a('underfelt', 'action', 'hammerhead', M.underFelt, prof([[-112, Y + 9], [-118, Y + 11.4], [-140, Y + 7], [-153, Y, -152, Y + 3], [-140, Y - 7, -152, Y - 3], [-118, Y - 11.4], [-112, Y - 9], [-118, Y - 9], [-150, Y], [-118, Y + 9]], 9.7, { tile: 50 }), 'ham', { show: has, local: headLocal });
  const feltProf = (nose, sh, w, x) => prof([[-108, Y + 9], [-116, Y + sh], [-128, Y + sh + 1.4, -121, Y + sh + 2], [-150, Y + sh * .62, -141, Y + sh], [nose, Y, nose, Y + sh * .36], [-150, Y - sh * .62, nose, Y - sh * .36], [-128, Y - sh - 1.4, -141, Y - sh], [-116, Y - sh, -121, Y - sh - 2], [-108, Y - 9], [-118, Y - 11], [-140, Y - 7], [-152.6, Y], [-140, Y + 7], [-118, Y + 11]], w, { x, tile: 50, curve: lite ? 3 : 5 });
  a('feltnew', 'action', 'hammerhead', M.hammerFelt, feltProf(-166, 19, 10, 0), 'ham', { show: n => has(n) && !state.worn[n], local: headLocal });
  // worn felt: flat nose with a groove cut by each string
  { const gs = []; let x = -5; for (const [w, d] of [[1, 0], [1.1, 1], [2.4, 0], [1.1, 1], [2.4, 0], [1.1, 1], [.9, 0]]) { gs.push(feltProf(d ? -159.5 : -163.4, 17.6, w, x + w / 2)); x += w; } 
    a('feltworn', 'action', 'hammerhead', M.hammerFelt, merge(gs), 'ham', { show: n => has(n) && state.worn[n], local: headLocal, color: (n, c) => { const v = .7 + ((n * 29) % 13) / 90; return c.setRGB(v, v * .94, v * .82); } }); }
  a('tack', 'action', 'tack', M.brassNew, (() => { const g = new THREE.SphereGeometry(4.4, 12, 6, 0, 7, 0, Math.PI / 2); g.scale(1, .55, 1); g.rotateX(-Math.PI / 2); g.translate(0, Y, -164.5); return g.toNonIndexed(); })(), 'ham', { show: n => has(n) && state.tack[n], local: n => new THREE.Matrix4().makeTranslation(hx[n], 0, 0) });
  // dampers
  const D = { f: n => n < DAMPED };
  a('dampflange', 'action', 'flange', M.actionWood, prof([[-142, 872], [-134, 872], [-130, 880], [-130, 860], [-134, 864], [-142, 864]], 8, { bevel: .3 }), 'static', D);
  a('damplever', 'action', 'damperlever', M.actionWood, prof([[-149, 832], [-143, 830], [-141, 850], [-138, 862], [-138, 874], [-142, 890], [-149, 888]], 7, { bevel: .4 }), 'damp', D);
  a('dampwire', 'action', 'damper', M.steel, wire([[0, 886, -146], [0, 920, -141], [0, 962, -141]], 1.2), 'damp', D);
  a('damphead', 'action', 'damper', M.actionWood, box(9.6, 46, 9, 0, 963, -147, { r: 1, tile: 100, seg: 1 }), 'damp', D);
  a('dampfelt', 'action', 'damper', M.damperFelt, merge([box(10.6, 19, 13, 0, 975, -158, { tile: 50, r: 1.5, seg: 1 }), box(10.6, 19, 13, 0, 951, -158, { tile: 50, r: 1.5, seg: 1 })]), 'damp', { ...D, color: (n, c) => { const v = .62 + ((n * 17) % 9) / 70; return c.setRGB(v, v * .97, v * .9); } });
  // rails that run the width of the action
  const rail = (part, mat, pts, x0 = -622, x1 = 622, o = {}) => add('action', part, mat, prof(pts, x1 - x0, { x: (x0 + x1) / 2, grain: 'x', tile: 300, bevel: 1, ...o }));
  rail('mainrail', M.maple, [[-130, 850], [-112, 850], [-112, 886], [-118, 888], [-130, 888]]);
  rail('letoffrail', M.maple, [[-65, 850], [-50, 850], [-50, 866], [-65, 866]]);
  const hammerRail = new THREE.Group(); G.action.add(hammerRail);
  hammerRail.add(mesh(prof([[-66, 982], [-50, 982], [-48, 1016], [-66, 1016]], 1244, { grain: 'x', tile: 300, bevel: 1 }), M.maple, { part: 'hammerrail' }), mesh(box(1240, 26, 5, 0, 999, -68.6, { tile: 60, r: 2 }), M.feltGreen, { part: 'hammerrail' }));
  rail('springrail', M.maple, [[-140, 932], [-131, 932], [-131, 946], [-140, 946]]);
  const dampRod = add('action', 'damperrod', M.steel, rod([-640, 838, -136], [640, 838, -136], 3, { seg: 8 }));
  const muffler = new THREE.Group(); G.action.add(muffler); // practice felt drops between hammers and strings
  muffler.add(mesh(box(1236, 6, 6, 0, 1112, -140, { grain: 'x' }), M.steel, { part: 'muffler' }), mesh(box(1230, 66, 1.6, 0, 1082, -140, { tile: 60 }), M.feltRed, { part: 'muffler' }));
  const br = [[-134, 672], [-96, 672], [-92, 760], [-128, 800], [-130, 846], [-112, 848], [-112, 892], [-128, 930], [-110, 960], [-66, 978], [-48, 976], [-46, 1018], [-62, 1022], [-66, 990], [-118, 972], [-140, 948], [-142, 846], [-140, 790], [-110, 745]];
  for (const x of [-628, hx[27] + 13.7, hx[52] + 13.7, hx[70] + 13.7, 628]) add('action', 'bracket', M.iron, merge([prof(br, 7, { x, bevel: 1 }), prof([[-114, 850], [-50, 846], [-48, 868], [-66, 868], [-112, 866]], 6, { x, bevel: 1 })]));

  // when one note is shown alone, short cut lengths of the rails keep its flanges from floating
  const cut = new THREE.Group(); cut.visible = false; root.add(cut);
  { const c = (part, mat, pts, w = 13) => cut.add(mesh(prof(pts, w, { tile: 120, bevel: .4, grain: 'z' }), mat, { part }));
    c('mainrail', M.maple, [[-130, 850], [-112, 850], [-112, 886], [-118, 888], [-130, 888]]); c('letoffrail', M.maple, [[-65, 850], [-50, 850], [-50, 866], [-65, 866]]); c('hammerrail', M.maple, [[-66, 982], [-50, 982], [-48, 1016], [-66, 1016]]); c('hammerrail', M.feltGreen, [[-71, 986], [-66, 986], [-66, 1012], [-71, 1012]]); c('springrail', M.maple, [[-140, 932], [-131, 932], [-131, 946], [-140, 946]]);
    cut.add(mesh(box(26, 14, 34, 0, 678, 268), M.pine, { part: 'keyframe' }), mesh(box(26, 17, 38, 0, 679, 105), M.pine, { part: 'keyframe' }), mesh(box(26, 14, 40, 0, 676, -52), M.pine, { part: 'keyframe' }), mesh(box(26, 9, 34, 0, 688, -54, { tile: 60 }), M.feltGreen, { part: 'keyframe' })); }

  /* ---------- back: posts, pin block, soundboard, ribs, bridges ---------- */
  const bk = (part, mat, geo) => add('back', part, mat, geo);
  for (let i = 0; i < 5; i++) bk('backpost', M.beech, box(92, 1100, 86, -600 + i * 300, 690, -285, { r: 3, tile: 420 }));
  bk('backpost', M.beech, merge([box(1440, 120, 98, 0, 1258, -280, { tile: 420 }), box(1440, 76, 98, 0, 136, -280, { tile: 420 })]));
  bk('pinblock', M.ply, box(1400, 142, 40, 0, 1238, -210, { tile: 260, grain: 'x' }));
  const board = slab([[-694, 104], [694, 104], [694, 1160], [-694, 1160]], 9, -227, { tile: 330 });
  { const uv = board.attributes.uv, p = board.attributes.position; for (let i = 0; i < uv.count; i++) { const x = p.getX(i), y = p.getY(i); uv.setXY(i, (x * .77 + y * .64) / 300, (-x * .64 + y * .77) / 300); } }
  const soundboard = bk('soundboard', M.spruce, board);
  for (let i = 0; i < 11; i++) { const c = -880 + i * 175, y0 = 150, y1 = 1120; const pts = []; for (let k = 0; k <= 12; k++) { const y = y0 + (y1 - y0) * k / 12, x = c + (y - y0) * .82; if (x > -670 && x < 670) pts.push([x, y]); } if (pts.length > 2) bk('rib', M.spruce, sweepXY(pts.reverse(), 20, -243, -227, { chamfer: .15, grain: 'y' })); }
  // crack in the soundboard, with a sliver of dark behind
  const crackPts = [[-150, 520], [-96, 575], [-40, 640], [30, 705], [80, 770], [118, 806]];
  const crack = bk('crack', M.dark, merge([sweepXY(crackPts, [3.4, 1.6], -218.4, -217.2), sweepXY(crackPts, [3.4, 1.6], -228, -227)]));
  const shim = bk('shim', M.maple, merge([sweepXY(crackPts, [5, 3], -218.4, -217, { grain: 'y' }), sweepXY(crackPts, [5, 3], -228.4, -227, { grain: 'y' })])); shim.visible = false;
  const bp = n => { const ids = byNote[n], s = strings[ids[ids.length >> 1]]; return [s.bot[0], s.bot[1]]; };
  const lb = [], bb = []; for (let n = 28; n < 87; n += 2) lb.push(bp(n)); lb.push(bp(87)); for (let n = 0; n < 28; n += 3) bb.push(bp(n));
  const ext = (l, d) => { const a = l[0], b = l[1], y = l[l.length - 1], x = l[l.length - 2]; const e = (p, q) => { const k = Math.hypot(p[0] - q[0], p[1] - q[1]); return [p[0] + (p[0] - q[0]) / k * d, p[1] + (p[1] - q[1]) / k * d]; }; return [e(a, b), ...l, e(y, x)]; };
  bk('bridge', M.maple, sweepXY(ext(lb, 24), 32, -218, -168.4, { chamfer: .12, grain: 'x' }));
  bk('bridge', M.maple, sweepXY(ext(bb, 24), 34, -218, -142.6, { chamfer: .1, grain: 'x' }));

  /* ---------- plate ---------- */
  const mid = (n, k) => { const ids = byNote[n]; return strings[ids[ids.length >> 1]][k]; };
  const plateShape = new THREE.Shape([[-698, 100], [698, 100], [698, 1180], [690, 1296], [-690, 1296], [-698, 1180]].map(p => new THREE.Vector2(...p)));
  const openTop = [], openBot = [];
  for (let n = 28; n < 88; n++) { openTop.push([hx[n], topY(n) - 13]); const h = mid(n, 'hitch'); openBot.push([h[0] + 9, h[1] + 16]); }
  { const pts = [[-668, 1120], [hx[27], 1118], ...openTop, [hx[87] + 34, topY(87) - 18], [hx[87] + 34, openBot[59][1] - 4], ...openBot.reverse(), [-520, 186], [-668, 230]]; plateShape.holes.push(new THREE.Path(pts.map(p => new THREE.Vector2(...p)))); }
  { const u = ext(bb, 40).map(p => [p[0] - 14, p[1] + 30]), d = ext(bb, 40).map(p => [p[0] + 14, p[1] - 28]).reverse(); plateShape.holes.push(new THREE.Path([...u, ...d].map(p => new THREE.Vector2(...p)))); }
  for (const [x, y, r] of [[250, 520, 88], [470, 640, 92], [470, 330, 104], [215, 250, 66]]) { const h = new THREE.Path(); h.absarc(x, y, r, 0, Math.PI * 2, true); plateShape.holes.push(h); }
  add('plate', 'plate', M.iron, slab(plateShape, 13, -191, { bevel: 2.5, tile: 260 }));
  for (const [x, y, r] of [[250, 520, 88], [470, 640, 92], [470, 330, 104], [215, 250, 66]]) { const g = new THREE.TorusGeometry(r + 7, 6, 8, 40); g.translate(x, y, -179); add('plate', 'plate', M.iron, g.toNonIndexed()); }
  for (const b of BREAKS) { const x0 = hx[b] - 13.7, h = mid(b, 'hitch'), hp = mid(b - 1 < 28 ? b : b - 1, 'hitch'); const xe = (h[0] + hp[0]) / 2 - (b === 28 ? 20 : 2); add('plate', 'strut', M.iron, sweepXY([[xe, h[1] + 8], [x0, 1040], [x0, topY(b) + 24]], 8, -190, b === 28 ? -176 : -152, { chamfer: .12 })); }
  { const t = canvasTex(1024, 128, (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = '#3a2508'; c.font = '700 72px Besley, Georgia, serif'; c.textAlign = 'center'; c.fillText('WRENFIELD & SONS', w / 2, 88); });
    const g = new THREE.PlaneGeometry(420, 52); g.translate(330, 160, -177.4); const m = mesh(g, new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: .5, metalness: .4 }), { part: 'plate', cast: false }); G.plate.add(m); }
  // pressure bar, plate screws, hitch pins
  { const tp = []; for (let n = 28; n < 88; n += 3) tp.push([hx[n] - 8, topY(n)]); tp.push([hx[87] + 10, topY(87)]); const bt = []; for (let n = 0; n < 28; n += 3) bt.push([mid(n, 'top')[0] - 8, topY(n)]); bt.push([mid(27, 'top')[0] + 8, topY(27)]);
    add('plate', 'pressurebar', M.steel, merge([sweepXY(tp, 9, -178, -165.4, { chamfer: .3 }), sweepXY(bt, 9, -178, -164.6, { chamfer: .3 })])); }
  { const gs = []; for (let i = 0; i < 15; i++) gs.push(lathe([[0, 0], [9, 0], [8, 4], [0, 6]], { rx: Math.PI / 2, x: -660 + i * 94.3, y: 1284, z: -178, seg: 12 })); for (const [x, y] of [[-684, 400], [-684, 760], [684, 200], [684, 560], [684, 880], [100, 118], [-300, 118], [560, 118]]) gs.push(lathe([[0, 0], [10, 0], [9, 5], [0, 7]], { rx: Math.PI / 2, x, y, z: -178, seg: 12 })); add('plate', 'plate', M.brassOld, merge(gs)); }

  /* ---------- strings, pins ---------- */
  const uTime = { value: 0 };
  const vib = mat => { const m = mat.clone(); m.onBeforeCompile = sh => { sh.uniforms.uTime = uTime; sh.vertexShader = 'attribute vec2 aAmp;\nuniform float uTime;\n' + sh.vertexShader.replace('#include <project_vertex>', `
      float sv = position.y; float wob = sin(sv*3.14159)*sin(uTime*61.0+aAmp.y) + .4*sin(sv*6.28318)*sin(uTime*97.0+aAmp.y*2.);
      vec4 mvPosition = vec4(transformed,1.0);
      #ifdef USE_INSTANCING
      mvPosition = instanceMatrix * mvPosition;
      #endif
      mvPosition.x += aAmp.x*wob; mvPosition.z += aAmp.x*.35*wob;
      mvPosition = modelViewMatrix * mvPosition; gl_Position = projectionMatrix * mvPosition;`); }; return m; };
  const amp = new Float32Array(NS);
  const strMeshes = {}, segM = (A, B, r) => { const d = V(...B).sub(V(...A)), L = d.length(); return new THREE.Matrix4().compose(V(...A), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()), V(r, L, r)); };
  function strGroup(key, list, mat, seg, mk, part, vibr) {
    const g = new THREE.CylinderGeometry(1, 1, 1, seg, vibr ? 20 : 1, true); g.translate(0, .5, 0);
    const uv = g.attributes.uv; if (key === 'wound') for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * 60);
    const im = new THREE.InstancedMesh(g, mat, list.length); im.frustumCulled = false; im.castShadow = !lite && key !== 'dead'; im.receiveShadow = true;
    im.userData = { part, strings: list.map(s => s.id), mk };
    if (vibr) { im.amp = new THREE.InstancedBufferAttribute(new Float32Array(list.length * 2), 2); im.amp.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aAmp', im.amp); list.forEach((s, i) => { im.amp.array[i * 2 + 1] = s.id * 1.7; }); }
    G.strings.add(im); strMeshes[key] = im;
  }
  const matWound = vib(M.copper), matPlain = vib(M.string); matWound.map = M.tex.copper.map;
  strGroup('wound', strings.filter(s => s.wound), matWound, 8, s => segM(s.top, s.bot, s.r), 'bassstring', true);
  strGroup('plain', strings.filter(s => !s.wound), matPlain, 6, s => segM(s.top, s.bot, s.r), 'string', true);
  strGroup('dead', strings.flatMap(s => [s, s]), M.string, 5, null, 'string');
  const pinG = merge([rod([0, 0, -34], [0, 0, 18], 3.4, { seg: 8 }), box(5, 5, 14, 0, 0, 24), ...[0, 1, 2].map(i => { const t = new THREE.TorusGeometry(4, .75, 4, 10); t.translate(0, 0, -6 + i * 1.7); return t.toNonIndexed(); })]);
  const pins = new THREE.InstancedMesh(pinG, M.steel, NS); pins.userData = { part: 'tuningpin', strings: strings.map(s => s.id) }; pins.castShadow = !lite; pins.receiveShadow = true; pins.frustumCulled = false; G.strings.add(pins);
  const hitch = new THREE.InstancedMesh(rod([0, 0, -10], [0, 0, 7], 2.2, { seg: 6 }), M.steel, NS); hitch.userData = { part: 'hitchpin' }; hitch.frustumCulled = false; G.strings.add(hitch);
  const brpins = new THREE.InstancedMesh(rod([0, 0, -6], [0, 0, 3], 1.1, { seg: 5 }), M.steel, NS * 2); brpins.userData = { part: 'bridgepin' }; brpins.frustumCulled = false; G.strings.add(brpins);
  const pinAng = new Float32Array(NS); { const r = rng(3); for (let i = 0; i < NS; i++) pinAng[i] = r() * 6.28; }
  const wedge = new THREE.InstancedMesh(merge([slab([[-3.4, 0], [3.4, 0], [1.2, -46], [-1.2, -46]], 9, -4, { bevel: .8 }), rod([0, 0, 0], [0, 26, 14], 1.1)]), M.rubber, NS); wedge.userData = { part: 'mute', strings: strings.map(s => s.id) }; wedge.frustumCulled = false; G.strings.add(wedge);
  const strState = { broken: new Uint8Array(NS), muted: new Uint8Array(NS), fresh: new Uint8Array(NS), wild: null };
  const strip = add('strings', 'mutestrip', M.feltRed, box(1, 9, 9, 0, 0, 0, { tile: 60 })); strip.visible = false;
  function layStrings() {
    const c = new THREE.Color(), solo = state.solo;
    for (const [k, im] of Object.entries(strMeshes)) {
      im.userData.strings.forEach((id, i) => {
        const s = strings[id], off = strState.broken[id] || (solo >= 0 && s.n !== solo);
        if (k === 'dead') { const up = i % 2 === 0; im.setMatrixAt(i, off ? ZERO : up ? segM([s.pin[0] + 4, s.pin[1], s.pin[2] - 4], s.top, s.r > 1 ? 1 : s.r) : segM(s.bot, s.hitch, s.r > 1 ? s.r * .7 : s.r)); }
        else im.setMatrixAt(i, off ? ZERO : im.userData.mk(s));
        const f = strState.fresh[id], r = ((id * 31) % 17) / 17; s.wound ? (f ? c.setRGB(1.15, 1, .9) : c.setRGB(.42 + r * .16, .4 + r * .1, .38)) : (f ? c.setRGB(1.1, 1.1, 1.12) : c.setRGB(.62 + r * .2, .5 + r * .16, .4 + r * .1)); im.setColorAt(i, c);
      });
      im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true;
    }
    for (const s of strings) {
      const hide = solo >= 0 && s.n !== solo; const f = strState.fresh[s.id];
      pins.setMatrixAt(s.id, hide ? ZERO : m4.makeTranslation(...s.pin).multiply(tmp.makeRotationZ(pinAng[s.id]))); pins.setColorAt(s.id, f ? c.setRGB(1, 1, 1.05) : c.setRGB(.62, .55, .48));
      hitch.setMatrixAt(s.id, hide ? ZERO : m4.makeTranslation(s.hitch[0], s.hitch[1], -178 + (s.wound ? 8 : 2)));
      const t = [s.bot[0] - s.top[0], s.bot[1] - s.top[1]], L = Math.hypot(...t); for (const q of [0, 1]) brpins.setMatrixAt(s.id * 2 + q, hide ? ZERO : m4.makeTranslation(s.bot[0] + t[0] / L * q * 14 + (q ? 1.6 : -1.6), s.bot[1] + t[1] / L * q * 14, s.bot[2] + 1));
      layWedge(s.id);
    }
    pins.instanceMatrix.needsUpdate = pins.instanceColor.needsUpdate = hitch.instanceMatrix.needsUpdate = brpins.instanceMatrix.needsUpdate = true;
    for (const im of [pins, ...Object.values(strMeshes)]) im.computeBoundingSphere();
  }
  function layWedge(id) { const s = strings[id], k = clamp((Math.min(70, s.top[1] - STRIKE_Y + 60)) / 110); wedge.setMatrixAt(id, strState.muted[id] && !(state.solo >= 0 && s.n !== state.solo) ? m4.makeTranslation(s.top[0] + (s.j === 0 ? -1.8 : 1.8), s.top[1] + 26, s.top[2] + 1).multiply(tmp.makeScale(.7, .5 + k * .3, .8)) : ZERO); wedge.instanceMatrix.needsUpdate = true; }
  function setPin(id, ang) { pinAng[id] = ang; pins.setMatrixAt(id, m4.makeTranslation(...strings[id].pin).multiply(tmp.makeRotationZ(ang))); pins.instanceMatrix.needsUpdate = true; }

  /* ---------- pedals and trapwork ---------- */
  const ped = [];
  for (const [i, id] of ['soft', 'practice', 'sustain'].entries()) {
    const x = (i - 1) * 92, g = new THREE.Group(); g.position.set(x, 88, 60); G.pedals.add(g);
    g.add(mesh((() => { const s = new THREE.Shape(); s.moveTo(-9, -20); s.lineTo(9, -20); s.lineTo(10, 60); s.bezierCurveTo(12, 100, 24, 110, 24, 145); s.bezierCurveTo(24, 178, -24, 178, -24, 145); s.bezierCurveTo(-24, 110, -12, 100, -10, 60); const q = new THREE.ExtrudeGeometry(s, { depth: 6, bevelEnabled: true, bevelSize: 2.5, bevelThickness: 2.5, bevelSegments: 3 }); q.rotateX(Math.PI / 2); return uvmm(q, 120, 'z'); })(), M.brassOld, { part: 'pedal' }));
    const lever = new THREE.Group(); const dir = i === 2 ? 1 : -1, xe = i === 1 ? -560 : dir * 652; lever.position.set(x, 150, 20); G.pedals.add(lever);
    lever.add(mesh(box(Math.abs(xe - x) + 30, 26, 22, (xe - x) / 2, 0, i * -14, { r: 2, tile: 300 }), M.beech, { part: 'traplever' }));
    const dow = mesh(merge([rod([xe, 164, 20 - i * 14], [xe, i === 1 ? 1100 : 836, 20 - i * 14], 6.5), rod([xe, i === 1 ? 1100 : 836, 20 - i * 14], [xe, i === 1 ? 1108 : 838, -134], 3)]), M.beech, { part: 'trapdowel' }); G.pedals.add(dow);
    const rodUp = mesh(rod([x, 92, 40], [x, 138, 20], 3), M.steel, { part: 'traplever' }); G.pedals.add(rodUp);
    const sp = mesh(coil([x + dir * 110, 112, 20 - i * 14], [x + dir * 110, 138, 20 - i * 14], 10, 1.5, 5), M.steel, { part: 'pedalspring' }); G.pedals.add(sp);
    const blk = mesh(box(30, 44, 40, x + dir * 60, 132, 20 - i * 14, { r: 2 }), M.beech, { part: 'traplever' }); G.pedals.add(blk);
    g.userData.pedal = id; g.traverse(o => { if (o.isMesh) o.userData.pedal = id; });
    ped.push({ id, g, lever, dow, xe: xe - x, p: 0, t: 0 });
  }

  /* ---------- motion ---------- */
  const key = new Float32Array(N), keyT = new Uint8Array(N), ham = new Float32Array(N), phase = new Uint8Array(N), dampA = new Float32Array(N), spd = new Float32Array(N).fill(18), sticky = new Float32Array(N);
  const reg = { lost: .12, letoff: 1, soft: 0, sustain: 0, practice: 0 };
  const scrub = { n: -1, p: 0, hand: false };
  const mv = { static: new THREE.Matrix4() }; for (const k of ['key', 'lift', 'wip', 'jack', 'ham', 'damp', 'strap']) mv[k] = new THREE.Matrix4();
  const about = (out, [y, z], ang) => { const c = Math.cos(ang), s = Math.sin(ang); return out.set(1, 0, 0, 0, 0, c, -s, y - y * c + z * s, 0, s, c, z - y * s - z * c, 0, 0, 0, 1); };
  const pA = new THREE.Vector3(), pB = new THREE.Vector3();
  function pose(n) {
    const k = key[n], w = clamp((k - reg.lost * .6) / (1 - reg.lost * .6));
    about(mv.key, P.key, k * .0606);
    mv.lift.makeTranslation(0, w * 9, 0);
    about(mv.wip, P.wip, -w * .123);
    const jk = clamp((w - .8) / .2); about(mv.jack, P.jack, jk * .3 * (1 - (phase[n] === 0 && k < .8 ? 1 : 0))); mv.jack.premultiply(mv.wip);
    about(mv.ham, P.ham, HAM_REST * (1 - Math.max(ham[n], reg.soft * .45 * (k < .05 ? 1 : 1))));
    about(mv.damp, P.damp, dampA[n] * .062);
    pA.set(0, 890, -60).applyMatrix4(mv.ham); pB.set(0, 871, -31).applyMatrix4(mv.wip); const dy = pB.y - pA.y, dzz = pB.z - pA.z, L = Math.hypot(dy, dzz);
    mv.strap.set(1, 0, 0, 0, 0, dy / L * 22, dy / L > 0 ? dzz / L * 0 : 0, 0, 0, 0, 0, 0, 0, 0, 0, 1); // rebuilt below
    { const uy = dy / L, uz = dzz / L; mv.strap.set(1, 0, 0, 0, 0, uy * L, uz * 14, pA.y, 0, uz * L, -uy * 14, pA.z, 0, 0, 0, 1); }
  }
  function write(n) {
    pose(n);
    const off = state.solo >= 0 && n !== state.solo;
    for (const im of inst) { const i = im.userData.idx[n]; if (i === undefined) continue; if (off || (im.userData.show && !im.userData.show(n))) im.setMatrixAt(i, ZERO); else im.setMatrixAt(i, m4.multiplyMatrices(mv[im.userData.mover], im.userData.local[i])); im.instanceMatrix.needsUpdate = true; }
  }
  const dirty = new Uint8Array(N).fill(1);
  function rebuild() { dirty.fill(1); flush(); for (const im of inst) im.computeBoundingSphere(); layStrings(); }
  function flush() { for (let n = 0; n < N; n++) if (dirty[n]) { write(n); dirty[n] = 0; } }
  const toward = (a, b, s) => a < b ? Math.min(b, a + s) : Math.max(b, a - s);
  function update(dt, time) {
    uTime.value = time;
    for (const p of ped) { const o = p.p; p.p += (p.t - p.p) * Math.min(1, dt * 16); if (Math.abs(o - p.p) > 1e-4) { p.g.rotation.x = p.p * .16; p.lever.rotation.z = Math.sign(p.xe) * p.p * .035; p.dow.position.y = p.p * Math.abs(p.xe) * .035; if (p.id === 'soft') { reg.soft = p.p; hammerRail.position.z = -p.p * 15; dirty.fill(1); } if (p.id === 'sustain') { reg.sustain = p.p; dampRod.position.z = -p.p * 5; } if (p.id === 'practice') { reg.practice = p.p; } } }
    muffler.position.y = (1 - reg.practice) * 830; muffler.scale.y = .28 + reg.practice * .72; 
    for (let n = 0; n < N; n++) {
      if (scrub.n === n && scrub.hand) { const p = scrub.p; key[n] = Math.min(1, p / .9); const w = clamp((key[n] - reg.lost * .6) / (1 - reg.lost * .6)); if (p < .9) { ham[n] = w < .82 ? w / .82 * .94 : .94; phase[n] = 0; } else { const q = (p - .9) / .1; ham[n] = q < .4 ? .94 + q / .4 * .06 : 1 - (q - .4) / .6 * .34; phase[n] = 1; } dampA[n] = Math.max(reg.sustain, clamp((key[n] - .4) / .6)); dirty[n] = 1; continue; }
      const t = keyT[n], k0 = key[n], h0 = ham[n], d0 = dampA[n];
      if (t) key[n] = toward(k0, 1, dt * spd[n]); else key[n] = toward(k0, 0, dt * (sticky[n] > .05 ? .42 / sticky[n] : 13));
      if (phase[n] === 1) { ham[n] = toward(h0, 1, dt * spd[n] * 1.5); if (ham[n] >= 1) phase[n] = 2; }
      else if (phase[n] === 2) { const tgt = key[n] > .4 ? .66 : 0; ham[n] = toward(h0, tgt, dt * 9); if (ham[n] === 0) phase[n] = 0; }
      const dT = Math.max(reg.sustain, clamp((key[n] - .4) / .6)); dampA[n] = toward(d0, dT, dt * 22);
      if (k0 !== key[n] || h0 !== ham[n] || d0 !== dampA[n]) dirty[n] = 1;
    }
    flush();
    for (const k of ['wound', 'plain']) { const im = strMeshes[k]; let ch = false; im.userData.strings.forEach((id, i) => { const v = Math.min(5, amp[id]); if (Math.abs(im.amp.array[i * 2] - v) > .004) { im.amp.array[i * 2] = v; ch = true; } }); if (ch) im.amp.needsUpdate = true; }
  }
  function press(n, vel) { keyT[n] = 1; spd[n] = 8 + vel * 30; phase[n] = 1; }
  function release(n) { keyT[n] = 0; }

  /* ---------- opening, taking off, exploding ---------- */
  const open = { lid: 0, topdoor: 0, bottomdoor: 0, fallboard: 1, explode: 0 }, now = { lid: 0, topdoor: 0, bottomdoor: 0, fallboard: 1, explode: 0 };
  const EX = { lid: [0, 380, 0], topdoor: [0, 0, 0], bottomdoor: [0, 0, 0], fallboard: [0, 260, 900], keys: [0, 40, 900], keybed: [0, -90, 700], action: [0, 60, 430], plate: [0, 0, -160], strings: [0, 0, 60], back: [0, 0, -520], pedals: [0, -20, 520], case: [0, 0, 0], player: [0, 60, 1130] };
  const lean = { topdoor: { p: [-1560, -742, 420], r: [-.2, .5, 0] }, bottomdoor: { p: [1560, -88, 420], r: [-.24, -.5, 0] } };
  const ease = x => x * x * (3 - 2 * x);
  let still = false;
  for (const m of G.case.children) { m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox, c = (b.min.x + b.max.x) / 2; m.userData.sx = Math.abs(c) > 300 ? Math.sign(c) : 0; }
  function updateOpen(dt) {
    let moving = false; for (const k in now) { const o = now[k]; now[k] = toward(o, open[k], dt * (k === 'explode' ? 1.4 : 1.7)); if (o !== now[k]) moving = true; }
    if (!moving && still) return false; still = !moving;
    const e = ease(now.explode);
    for (const k in EX) G[k].position.set(EX[k][0] * e, EX[k][1] * e, EX[k][2] * e);
    for (const m of G.case.children) m.position.x = m.userData.sx * 330 * e;
    lidPivot.rotation.x = -ease(now.lid) * 3.08;
    fb.rotation.x = -.05 + (1 - ease(now.fallboard)) * 1.53;
    for (const k of ['topdoor', 'bottomdoor']) { const t = ease(Math.max(now[k], now.explode)), L = lean[k], up = Math.sin(t * Math.PI) * 260; G[k].position.x += L.p[0] * t; G[k].position.y += L.p[1] * t + up; G[k].position.z += L.p[2] * t + Math.sin(t * Math.PI) * 300; G[k].rotation.set(L.r[0] * t, L.r[1] * t, L.r[2] * t); }
    return true;
  }

  function setSolo(n) { state.solo = n; const s = n < 0; for (const k of ['case', 'lid', 'topdoor', 'fallboard', 'bottomdoor', 'keybed', 'plate', 'back', 'pedals']) G[k].visible = s; for (const m of G.action.children) if (!m.isInstancedMesh && m !== muffler) m.visible = s; muffler.visible = s; cut.visible = !s; if (!s) cut.position.x = hx[n]; G.player.visible = s && !!G.player.userData.on; strip.visible = s && strip.userData.on; rebuild(); }
  function finish(kind) { // 'worn' | 'polished' | 'ebonised'
    const t = kind === 'worn' ? M.tex.mahogWorn : M.tex.mahog, v = kind === 'worn' ? M.tex.veneer : M.tex.veneerNew;
    for (const [m, x] of [[M.case, t], [M.veneer, v]]) { m.map = x.map; m.bumpMap = x.bump; m.roughnessMap = x.rough; m.color.set(kind === 'ebonised' ? 0x2a2422 : 0xffffff); m.roughness = kind === 'worn' ? 1 : .55; if ('clearcoat' in m) { m.clearcoat = kind === 'worn' ? .35 : 1; m.clearcoatRoughness = kind === 'worn' ? .45 : .06; } m.needsUpdate = true; }
  }
  function setBoardLook(k) { soundboard.material = k === 'newspruce' ? (M.spruceNew ??= Object.assign(M.spruce.clone(), { map: M.tex.spruceNew.map })) : k === 'plywood' ? M.ply : M.spruce; }
  function setKeytopLook(k) { M.ivory.map = k === 'acrylic' ? null : M.tex.ivory.map; M.ivory.color.set(k === 'acrylic' ? 0xf4f3ee : 0xffffff); M.ivory.needsUpdate = true; }
  const setStrip = on => { strip.userData.on = on; strip.visible = on && state.solo < 0; if (on) { const n0 = 28, n1 = 70; strip.scale.set(hx[n1] - hx[n0] + 20, 1, 1); strip.position.set((hx[n0] + hx[n1]) / 2, 1092, -164); strip.rotation.z = -.045; } };
  rebuild();
  return { root, G, T, state, strState, inst, strMeshes, pins, wedge, layWedge, layStrings, setPin, pinAng, rebuild, update, updateOpen, open, now, press, release, reg, scrub, ped, amp, key, keyT, ham, sticky, dampA, setSolo, finish, setBoardLook, setKeytopLook, crack, shim, soundboard, midPanel, setStrip, dirty, keytops, fb, muffler, hammerRail, lidPivot };
}
