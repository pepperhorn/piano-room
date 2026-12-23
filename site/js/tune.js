// Tuning: pin and lever physics, beats between strings, the strobe, and the Tune panel.
import { N, strings, byNote, noteName, targetHz, inharm, hx } from './layout.js';
import { rod, lathe, merge, mesh, ball } from './geo.js';
import * as THREE from 'three';

const PAIRS = { uni: ['Unison', 0, 1, 1], oct: ['Octave below', -12, 2, 1], octu: ['Octave above', 12, 1, 2], fifth: ['Fifth below', -7, 3, 2], fourth: ['Fourth below', -5, 4, 3], fork: ['A 440 fork', 0, 1, 1] };
// [note, compare with, words]
export const STEPS = [[48, 'fork', 'A4 to the fork'], [36, 'octu', 'A3 to A4'], [41, 'fourth', 'D4 to A3'], [43, 'fifth', 'E4 to A3'], [38, null, 'B3 to E4', 43, 3, 4], [45, 'fifth', 'F♯4 to B3'], [40, null, 'C♯4 to F♯4', 45, 3, 4], [35, null, 'G♯3 to C♯4', 40, 3, 4], [42, 'fifth', 'E♭4 to G♯3'], [37, null, 'B♭3 to E♭4', 42, 3, 4], [44, 'fifth', 'F4 to B♭3'], [39, null, 'C4 to F4', 44, 3, 4], [34, null, 'G3 to C4', 39, 3, 4], [32, 'octu', 'F3 to F4']];
const part = (f, n, k) => { const B = inharm(n); return f * k * Math.sqrt((1 + B * k * k) / (1 + B)); };

export function buildTune(app) {
  const { shop, piano, audio, M } = app; const T = { note: 48, sel: byNote[48][1], cmp: 'uni', byEar: false, real: false, rep: false, strip: false, step: -1, pin: {}, lever: 0, grab: 0 };
  // the lever itself
  const lever = new THREE.Group(); const L = 285; lever.add(mesh(merge([lathe([[4, 0], [10, 0], [10, 40], [5, 46], [0, 46]], { rx: Math.PI / 2, seg: 16 }), rod([0, 0, 40], [0, L * .5, 62], 5.2)]), M.steel, { part: 'tuninglever' }), mesh(lathe([[0, 0], [9, 0], [14, 18], [12, 70], [15, 118], [10, 132], [0, 134]], { seg: 18 }).rotateX(.155).translate(0, L * .5, 62), M.oak, { part: 'tuninglever' })); lever.visible = false; piano.G.strings.add(lever);
  const pinOf = id => T.pin[id] ??= { base: shop.S.cents[id], a0: piano.pinAng[id], foot: 0, top: 0 };
  const K = 8; // cents per degree at the pin foot
  function place() { const s = strings[T.sel]; lever.visible = app.mode === 'tune' && !shop.V.broken[T.sel] && piano.state.solo < 0; lever.position.set(s.pin[0], s.pin[1], s.pin[2] + 14); }
  function turn(deg) { // pin physics: the top of the pin twists before the foot slips in the block
    shop.mine(); const id = T.sel; if (shop.S.broken[id]) { app.toast('This string is broken. Replace it in Repair first.'); return; } const p = pinOf(id); p.top += deg; const fr = T.real ? (shop.S.loose[id] ? .5 : 2.2) : 0; const was = p.foot; if (p.top - p.foot > fr) p.foot = p.top - fr; else if (p.top - p.foot < -fr) p.foot = p.top + fr;
    if (T.real && Math.abs(p.foot - was) > .02 && Math.random() < .25) audio.creak(.7); apply(id, p, .42); }
  function apply(id, p, tw) { const c = p.base + K * (p.foot + tw * (p.top - p.foot)); shop.setCents(id, c); piano.setPin(id, p.a0 - p.top * Math.PI / 180 * 1.0); lever.rotation.z = -p.top * Math.PI / 180 * 1.0 + .25; if (c > 160 && !shop.S.fresh[id]) { shop.snap(id); T.pin = {}; place(); app.toast('Snap! That old wire was pulled too sharp. Fit a new string in Repair.'); app.render(); } }
  function letGo() { const id = T.sel, p = T.pin[id]; if (!p) return; if (T.real) p.top = p.foot + (p.top - p.foot) * .25; apply(id, p, .42); delete T.pin[id]; lever.rotation.z = .25; shop.changed(); }
  function nudge(c) { shop.mine(); const id = T.sel; if (shop.S.broken[id]) return; turn(c / K + (T.real ? 0 : 0)); if (!T.real) letGo(); }
  const open = n => byNote[n].filter(id => !shop.mute[id] && !shop.V.broken[id]);
  function select(id, fly = true) { letGo(); T.sel = id; const n = strings[id].n, moved = n !== T.note; T.note = n; place(); lever.rotation.z = .25; if (fly && moved) app.view('pins', n); app.render(); }
  function isolate(id) { for (const x of byNote[strings[id].n]) shop.setMute(x, x !== id); }
  function setStrip(on) { T.strip = on; piano.setStrip(on); for (let n = 28; n <= 70; n++) for (const id of byNote[n]) shop.setMute(id, on && strings[id].j !== 1); }
  function clear() { T.strip = false; piano.setStrip(false); for (const s of strings) if (shop.mute[s.id]) shop.setMute(s.id, false); }
  function ref() { // what the selected string is being compared with: {hz, label, p, q, note}
    const n = T.note; if (T.step >= 0) { const s = STEPS[T.step]; if (s[1] === null) return { hz: shop.hz(open(s[3])[0] ?? byNote[s[3]][1]), n: s[3], p: s[4], q: s[5], label: noteName(s[3]) }; }
    if (T.cmp === 'fork') return { hz: 440, n: -1, p: 1, q: 1, label: 'Fork', fork: true }; if (T.cmp === 'uni') { const o = byNote[n].filter(x => x !== T.sel && !shop.V.broken[x]); if (!o.length) return null; const live = o.filter(x => !shop.mute[x]); const id = (live.length ? live : o).sort((a, b) => Math.abs(strings[a].j - 1) - Math.abs(strings[b].j - 1))[0]; return { hz: shop.hz(id), n, p: 1, q: 1, id, label: ['left', 'middle', 'right'][byNote[n].length === 2 ? strings[id].j * 2 : strings[id].j] + ' string' }; }
    const [lab, d, p, q] = PAIRS[T.cmp], m = n + d; if (m < 0 || m >= N) return null; const id = open(m)[0] ?? byNote[m][0]; return { hz: shop.hz(id), n: m, p, q, label: noteName(m) }; }
  function beats() { const r = ref(); if (!r) return null; const a = part(shop.hz(T.sel), T.note, r.q === undefined ? 1 : r.p === 1 && r.q === 1 ? 1 : r.q), b = r.fork ? 440 : part(r.hz, r.n, r.p); const want = r.p === r.q ? 0 : part(targetHz(T.note), T.note, r.q) - part(targetHz(r.n), r.n, r.p); return { now: a - b, want, r }; }
  let anim = 0; async function assist(ids) { shop.mine(); const my = ++anim; letGo(); const step = Math.max(1, Math.ceil(ids.length / 60)); for (let i = 0; i < ids.length; i += step) { if (my !== anim) return; for (const id of ids.slice(i, i + step)) { if (shop.S.broken[id]) continue; shop.S.settle[id] = 0; shop.setCents(id, ((id * 7919) % 11 - 5) / 14); piano.setPin(id, piano.pinAng[id] - .35); } T.pin = {}; const n = strings[ids[i]].n; if (ids.length > 6) { if (i % (step * 3) === 0) app.play(n, .5, 260); app.tuneBits?.(); await new Promise(r => setTimeout(r, 60)); } } shop.changed(); app.render(); }
  function strike() { const r = ref(); app.play(T.note, .62, 2600); if (r?.fork) audio.tone(440, 5); else if (r && r.n !== T.note) app.play(r.n, .56, 2600); }
  function goStep(i) { T.step = i; if (i < 0) return; const s = STEPS[i]; if (!T.strip) setStrip(true); T.cmp = s[1] ?? 'uni'; select(byNote[s[0]][1]); strike(); }
  return Object.assign(T, { PAIRS, lever, place, turn, letGo, nudge, select, isolate, setStrip, clear, ref, beats, assist, strike, goStep, open });
}
