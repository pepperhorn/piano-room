// Procedural materials: every surface is painted on a canvas at start-up, so the page loads no images.
import * as THREE from 'three';
import { rng } from './geo.js';

let SIZE = 512;
const hash = new Uint8Array(512); { const r = rng(77); for (let i = 0; i < 256; i++) hash[i] = hash[i + 256] = r() * 256; }
// Tiling value noise with period p.
function vn(x, y, px, py) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
  const x0 = ((xi % px) + px) % px, x1 = (x0 + 1) % px, y0 = ((yi % py) + py) % py, y1 = (y0 + 1) % py;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const h = (a, b) => hash[hash[a & 255] + (b & 255)] / 255;
  const a = h(x0, y0), b = h(x1, y0), c = h(x0, y1), d = h(x1, y1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, y, px, py, o = 4) { let s = 0, a = .5, t = 0; for (let i = 0; i < o; i++) { s += a * vn(x, y, px, py); t += a; a *= .5; x *= 2; y *= 2; px *= 2; py *= 2; } return s / t; }
function worley(x, y, px, py = px) { // returns F2 - F1, for crackle
  const xi = Math.floor(x), yi = Math.floor(y); let a = 9, b = 9;
  for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) {
    const cx = ((xi + i) % px + px) % px, cy = ((yi + j) % py + py) % py, h = hash[hash[cx & 255] + (cy & 255)], k = hash[h + 1];
    const dx = xi + i + h / 255 - x, dy = yi + j + k / 255 - y, d = Math.hypot(dx, dy);
    if (d < a) { b = a; a = d; } else if (d < b) b = d;
  }
  return b - a;
}
const lerp = (a, b, t) => a + (b - a) * t;
const hex = c => [(c >> 16) & 255, (c >> 8) & 255, c & 255];
const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;

// fn(u,v) -> [r,g,b,height] ; height drives bump, optional rough
function paint(fn, { size = SIZE, repeat = 1, rough = false, w = size, h = size } = {}) {
  const c = document.createElement('canvas'), b = document.createElement('canvas');
  c.width = b.width = w; c.height = b.height = h;
  const cx = c.getContext('2d'), bx = b.getContext('2d'), ci = cx.createImageData(w, h), bi = bx.createImageData(w, h);
  let ri, r, rx; if (rough) { r = document.createElement('canvas'); r.width = w; r.height = h; rx = r.getContext('2d'); ri = rx.createImageData(w, h); }
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) {
    const q = fn(x / w, y / h);
    ci.data[i] = q[0]; ci.data[i + 1] = q[1]; ci.data[i + 2] = q[2]; ci.data[i + 3] = 255;
    const hh = clamp(q[3]) * 255; bi.data[i] = bi.data[i + 1] = bi.data[i + 2] = hh; bi.data[i + 3] = 255;
    if (rough) { const rr = clamp(q[4]) * 255; ri.data[i] = 0; ri.data[i + 1] = rr; ri.data[i + 2] = 0; ri.data[i + 3] = 255; }
  }
  cx.putImageData(ci, 0, 0); bx.putImageData(bi, 0, 0); if (rough) rx.putImageData(ri, 0, 0);
  const T = (cv, srgb) => { const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat); t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
  return { map: T(c, true), bump: T(b), rough: rough ? T(r) : null };
}
export const canvasTex = (w, h, draw, srgb = true) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };

function wood(dark, light, { rings = 7, warp = .5, pore = .5, streak = .5, fig = 0, worn = 0, size = SIZE } = {}) {
  const D = hex(dark), L = hex(light);
  return paint((u, v) => {
    const w = fbm(u * 4, v * 2, 4, 2, 3) * warp;
    let g = .5 + .5 * Math.sin((u * rings + w * 2.2) * Math.PI * 2);
    g = Math.pow(g, 1.6);
    const fine = fbm(u * 90, v * 4, 90, 4, 2), broad = fbm(u * 6, v * 2, 6, 2, 2);
    let t = .25 + .4 * g + streak * (fine - .5) * .9 + (broad - .5) * .32;
    if (fig) t += fig * (fbm(u * 5, v * 16, 5, 16, 2) - .5);
    const po = clamp((vn(u * 230, v * 26, 230, 26) - .72) * 5) * pore;
    t = clamp(t - po * .3);
    let r = lerp(D[0], L[0], t), gg = lerp(D[1], L[1], t), b = lerp(D[2], L[2], t), h = .6 - po * .22 + fine * .1, ro = .32 + po * .3 + (1 - g) * .06;
    if (worn) {
      const cr = clamp(1 - worley(u * 64 + w, v * 40, 1024, 40) / .07) * clamp((fbm(u * 3 + 5, v * 3, 3, 3, 3) - .36) * 4);
      const sc = fbm(u * 5 + 9, v * 5, 5, 5, 4), rub = clamp((sc - .58) * 5);
      r = lerp(r, r * .55 + 22, cr * .4 * worn); gg = lerp(gg, gg * .55 + 16, cr * .4 * worn); b = lerp(b, b * .55 + 10, cr * .4 * worn);
      r = lerp(r, r * 1.18 + 16, rub * worn * .6); gg = lerp(gg, gg * 1.1 + 12, rub * worn * .6); b = lerp(b, b + 8, rub * worn * .6);
      h -= cr * .28 * worn; ro = .42 + rub * .35 + cr * .3 + sc * .16;
    }
    return [r, gg, b, h, ro];
  }, { rough: true, size });
}
function felt(col, vary = .16, fibre = 1) {
  const C = hex(col);
  return paint((u, v) => {
    const a = fbm(u * 60, v * 60, 60, 60, 3), b = vn(u * 150, v * 22, 150, 22), c = vn(u * 24, v * 160, 24, 160), l = fbm(u * 5, v * 5, 5, 5, 2);
    const t = 1 + (a - .5) * vary * 2.2 + ((b + c) / 2 - .5) * vary * 1.4 * fibre + (l - .5) * vary;
    return [clamp(C[0] * t, 0, 255), clamp(C[1] * t, 0, 255), clamp(C[2] * t, 0, 255), a * .6 + (b + c) * .2];
  }, { size: 256 });
}
function leather(col) {
  const C = hex(col);
  return paint((u, v) => { const w = worley(u * 34, v * 34, 34), a = fbm(u * 8, v * 8, 8, 8, 3), k = clamp(w * 3.2); const t = .62 + .3 * k + (a - .5) * .4; return [C[0] * t, C[1] * t, C[2] * t, k * .8 + a * .2, .75 - .2 * k]; }, { size: 256, rough: true });
}
function metalScratch(col, rust = 0) {
  const C = hex(col);
  return paint((u, v) => {
    const s = fbm(u * 4, v * 120, 4, 120, 2), r = clamp((fbm(u * 9, v * 9, 9, 9, 4) - .62 + rust * .3) * 6) * (rust > 0 ? 1 : 0), t = .85 + s * .3;
    return [lerp(C[0] * t, 118, r), lerp(C[1] * t, 66, r), lerp(C[2] * t, 34, r), .5 + s * .1 + r * .3, .25 + s * .18 + r * .6];
  }, { size: 256, rough: true });
}

export function makeMaterials(lite) {
  SIZE = lite ? 256 : 512;
  const M = {}; 
  const P = (o) => new THREE.MeshPhysicalMaterial(o), S = (o) => new THREE.MeshStandardMaterial(o);
  const W = (t, o = {}) => (o.cc && !lite ? P : S)({ map: t.map, bumpMap: t.bump, bumpScale: o.bump ?? .6, roughnessMap: t.rough, roughness: o.rough ?? 1, metalness: 0, color: o.color ?? 0xffffff, ...(o.cc && !lite ? { clearcoat: o.cc, clearcoatRoughness: o.ccr ?? .2 } : {}) });

  const T = M.tex = {
    mahogWorn: wood(0x2a1009, 0x743a1e, { rings: 3, fig: .5, worn: 1, pore: .7, size: SIZE * 2 }),
    mahog: wood(0x3a130a, 0x8e4522, { rings: 3, fig: .6, pore: .5 }),
    veneer: wood(0x35130a, 0x9a5226, { rings: 3, warp: 1.1, fig: .42, worn: .75, pore: .5, size: SIZE * 2 }),
    veneerNew: wood(0x46180b, 0xb0602c, { rings: 3, warp: 1.1, fig: .5, pore: .35 }),
    spruce: wood(0xb98a4e, 0xe3bd80, { rings: 26, warp: .06, pore: .05, streak: .35 }),
    spruceNew: wood(0xd9ae6c, 0xf3d9a4, { rings: 26, warp: .06, pore: .04, streak: .25 }),
    maple: wood(0xb8905c, 0xdcb987, { rings: 5, warp: .5, pore: .15, streak: .35 }),
    beech: wood(0x8a5f39, 0xb58558, { rings: 6, warp: .4, pore: .4, streak: .5 }),
    pine: wood(0x9c6c3a, 0xcf9d62, { rings: 9, warp: .5, pore: .1 }),
    oak: wood(0x5c4027, 0x99714a, { rings: 8, warp: .5, pore: 1 }),
    ply: paint((u, v) => { const k = Math.floor(v * 14) % 2, n = fbm(u * 40, v * 14, 40, 14, 2); const c = k ? [205, 160, 104] : [150, 104, 62]; const t = .85 + n * .3; return [c[0] * t, c[1] * t, c[2] * t, k * .3 + n * .3, .7]; }, { size: 256, rough: true }),
    felt: felt(0xe9e2d0), feltOld: felt(0xcdbd9c, .24), feltGrey: felt(0xb9b4a6), feltRed: felt(0x9b1f28, .2), feltGreen: felt(0x2f6b45, .2), feltBlue: felt(0x3c5a86, .2),
    leather: leather(0xb98b57), buckskin: leather(0xd9b98a), leatherDark: leather(0x5b3520), rubber: leather(0x3a3632),
    ivory: paint((u, v) => { const n = fbm(u * 46 + fbm(u * 3, v * 3, 3, 3) * 3, v * 5, 46, 5, 2), s = fbm(u * 4, v * 4, 4, 4, 3), y = clamp((s - .4) * 2.4); const t = .95 + n * .08; return [lerp(238, 214, y) * t, lerp(228, 190, y) * t, lerp(202, 138, y) * t, .5 + n * .15, .3 + y * .25]; }, { size: 256, rough: true }),
    ebony: paint((u, v) => { const n = fbm(u * 80, v * 6, 80, 6, 2), t = 16 + n * 26; return [t * 1.08, t, t * .94, n, .3 + n * .25]; }, { size: 256, rough: true }),
    iron: paint((u, v) => { const a = fbm(u * 50, v * 50, 50, 50, 3), l = fbm(u * 4, v * 4, 4, 4, 4), d = clamp((l - .56) * 5); const t = .86 + a * .24; return [lerp(166, 108, d) * t, lerp(122, 80, d) * t, lerp(58, 44, d) * t, a, .42 + d * .35 + a * .1]; }, { rough: true }),
    steel: metalScratch(0xb9bec2), rust: metalScratch(0x7d756c, .8), brass: metalScratch(0xb68a3c), brassNew: metalScratch(0xe0b45c), brassOld: metalScratch(0x7f6436, .55),
    copper: paint((u, v) => { const k = Math.abs(Math.sin(v * Math.PI * 16)); return [lerp(96, 214, k), lerp(46, 118, k), lerp(26, 70, k), k, .3 + (1 - k) * .3]; }, { size: 64, rough: true }),
    copperOld: paint((u, v) => { const k = Math.abs(Math.sin(v * Math.PI * 16)), n = vn(u * 3, v * 5, 3, 5); return [lerp(38, 122, k) - n * 18, lerp(26, 76, k), lerp(20, 50, k) + n * 10, k, .6]; }, { size: 64, rough: true }),
    plaster: paint((u, v) => { const a = fbm(u * 5, v * 5, 5, 5, 5), b = fbm(u * 40, v * 40, 40, 40, 2); const t = .9 + (a - .5) * .22 + (b - .5) * .05; return [214 * t, 205 * t, 186 * t, a * .6 + b * .4]; }),
    cloth: paint((u, v) => { const k = (Math.sin(u * 256 * Math.PI) * Math.sin(v * 256 * Math.PI)) * .5 + .5, n = fbm(u * 8, v * 8, 8, 8, 2); const t = .75 + k * .2 + n * .2; return [150 * t, 138 * t, 112 * t, k]; }, { size: 256 }),
    paper: paint((u, v) => { const a = fbm(u * 6, v * 6, 6, 6, 4), b = fbm(u * 60, v * 60, 60, 60, 2), t = .93 + (a - .5) * .14 + (b - .5) * .05; return [232 * t, 214 * t, 172 * t, b]; }, { size: 256 }),
  };
  M.case = W(T.mahogWorn, { cc: .35, ccr: .45, bump: .5 });
  M.veneer = W(T.veneer, { cc: .4, ccr: .4, bump: .45 });
  M.caseIn = W(T.beech);
  M.spruce = W(T.spruce, { bump: .5 }); M.maple = W(T.maple); M.beech = W(T.beech); M.pine = W(T.pine); M.oak = W(T.oak, { bump: .12, rough: 1.5 }); M.ply = W(T.ply);
  M.actionWood = W(T.maple, { color: 0xe2cba6 }); M.keyWood = W(T.pine, { color: 0xf0d6ac });
  const F = (t, tint, sheen = .5) => lite ? S({ map: t.map, bumpMap: t.bump, bumpScale: 1.4, roughness: 1, color: tint ?? 0xffffff }) : P({ map: t.map, bumpMap: t.bump, bumpScale: 1.6, roughness: 1, color: tint ?? 0xffffff, sheen, sheenRoughness: .8, sheenColor: new THREE.Color(0xffffff) });
  M.hammerFelt = F(T.felt, 0xffffff, .35); M.underFelt = F(T.feltRed, 0xc09a98, .15); M.damperFelt = F(T.feltGrey, 0xffffff, .3);
  M.feltRed = F(T.feltRed, 0xb08a88, .12); M.feltGreen = F(T.feltGreen); M.feltBlue = F(T.feltBlue); M.feltWhite = F(T.felt, 0xffffff, .3);
  const Lr = t => S({ map: t.map, bumpMap: t.bump, bumpScale: 1, roughnessMap: t.rough, roughness: 1 });
  M.leather = Lr(T.leather); M.buckskin = Lr(T.buckskin); M.leatherDark = Lr(T.leatherDark); M.rubber = Lr(T.rubber);
  M.cloth = S({ map: T.cloth.map, bumpMap: T.cloth.bump, roughness: 1, side: THREE.DoubleSide }); M.paper = S({ map: T.paper.map, roughness: .9, side: THREE.DoubleSide });
  M.ivory = lite ? W(T.ivory) : P({ map: T.ivory.map, bumpMap: T.ivory.bump, bumpScale: .15, roughnessMap: T.ivory.rough, roughness: 1, clearcoat: .3, clearcoatRoughness: .3 });
  M.ebony = W(T.ebony, { bump: .3, rough: 1.1 });
  const Me = (t, o = {}) => S({ map: t.map, bumpMap: t.bump, bumpScale: o.bump ?? .25, roughnessMap: t.rough, roughness: o.rough ?? 1, metalness: o.metal ?? .9, color: o.color ?? 0xffffff });
  M.iron = Me(T.iron, { bump: .9, metal: .55 }); M.steel = Me(T.steel); M.rust = Me(T.rust, { metal: .55 }); M.brass = Me(T.brass); M.brassNew = Me(T.brassNew, { rough: .7 }); M.brassOld = Me(T.brassOld, { metal: .75 });
  M.copper = Me(T.copper, { bump: 1 }); M.string = Me(T.steel, { rough: .9 });
  M.black = S({ color: 0x17181a, roughness: .55, metalness: .3 }); M.blackIron = S({ color: 0x26272a, roughness: .7, metalness: .6, bumpMap: T.iron.bump, bumpScale: .6 });
  M.lead = S({ color: 0x74777b, roughness: .6, metalness: .6 });
  M.dark = S({ color: 0x0b0907, roughness: 1 });
  M.glass = P({ color: 0xffffff, roughness: .05, metalness: 0, transparent: true, opacity: .13, clearcoat: 1 });
  for (const k in M) if (M[k].isMaterial) M[k].name = k;
  return M;
}
