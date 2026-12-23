// Piano rolls: public-domain tunes, a small stride arranger, and readers for MusicXML and MIDI files.
// A roll is {title, by, notes: [{t, d, n, v}]} with t and d in seconds and n = 0..87.
const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const midi = s => { const m = /^([A-G])(#|b)?(-?\d)$/.exec(s); if (!m) throw new Error('bad note ' + s); return PC[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + 12 * (+m[3] + 1); };

// Grid notation: tokens are steps; "-" holds, "." rests, "+" stacks notes, "|" is only for reading.
function grid(str, step, v = .62, t0 = 0) {
  const out = []; let t = t0, live = [];
  for (const k of str.split(/[\s|]+/).filter(Boolean)) { if (k === '-') live.forEach(o => { o.d += step; }); else if (k === '.') live = []; else { live = k.split('+').map(s => ({ t, d: step, n: midi(s) - 21, v })); out.push(...live); } t += step; }
  out.end = t; return out;
}

const CH = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], dim: [0, 3, 6, 9], 6: [0, 4, 7, 9] };
const chord = s => { const m = /^([A-G])(#|b)?(.*)$/.exec(s); return { r: (PC[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? 11 : 0)) % 12, i: CH[m[3]] ?? CH[''] }; };
// Turns a tune and chord names into a full roll-style arrangement: octave melody, filled chords, striding left hand.
function stride({ tune, chords, step, bpb, beat, pickup = 0, fills = true, up = 0 }) {
  const bar = bpb * beat, mel = grid(tune, step, .7); const out = []; const cs = chords.split(/[\s|]+/).filter(Boolean).map(chord);
  const at = t => cs[Math.min(cs.length - 1, Math.max(0, Math.floor(t / bar + 1e-6)))];
  for (const o of mel) { const c = at(o.t), m = o.n + 21 + up; out.push({ ...o, n: m - 21, d: o.d * .92 }); const strong = Math.abs(o.t / beat - Math.round(o.t / beat)) < .01;
    out.push({ ...o, n: m - 12 - 21, v: o.v * .8, d: o.d * .92 }); if (strong) for (let k = m - 3; k > m - 11; k--) if (c.i.some(i => (c.r + i) % 12 === k % 12)) { out.push({ ...o, n: k - 21, v: o.v * .62, d: o.d * .85 }); }
    if (fills && o.d >= beat * 1.9) { const tones = []; for (let k = m - 11; k <= m + 12; k++) if (c.i.some(i => (c.r + i) % 12 === k % 12) && k !== m) tones.push(k); const st = beat / 2; for (let q = 2, i = 0; q * st < o.d - .01; q++, i++) { const seq = [0, 2, 1, 3, 2, 4]; out.push({ t: o.t + q * st, d: st * .8, n: tones[seq[i % 6] % tones.length] - 21, v: .46 }); } } }
  const T = mel.end; for (let b = 0; b * bar < T - .01; b++) { const c = cs[Math.min(b, cs.length - 1)], root = 36 + c.r - (c.r > 7 ? 12 : 0), fifth = root + (c.i[2] === 6 ? 6 : 7) - (root > 40 ? 12 : 0), mid = []; for (let k = 52; k < 66 && mid.length < 3; k++) if (c.i.some(i => (c.r + i) % 12 === k % 12)) mid.push(k);
    for (let q = 0; q < bpb; q++) { const t = b * bar + q * beat; if (t >= T - .01) break; const bass = bpb === 3 ? q === 0 : q % 2 === 0; if (bass) { const p = q === 0 ? root : fifth; out.push({ t, d: beat * .85, n: p - 21, v: .66 }, { t, d: beat * .85, n: p - 12 >= 21 ? p - 12 - 21 : p - 21 + 12, v: .52 }); } else for (const k of mid) out.push({ t, d: beat * .5, n: k - 21, v: .44 }); } }
  return dedupe(out);
}
function dedupe(ns) { ns.sort((a, b) => a.t - b.t || a.n - b.n); const last = {}; const out = []; for (const o of ns) { if (o.n < 0 || o.n > 87) continue; const p = last[o.n]; if (p && Math.abs(p.t - o.t) < .012) { p.d = Math.max(p.d, o.d); p.v = Math.max(p.v, o.v); continue; } if (p && p.t + p.d > o.t - .03) p.d = Math.max(.05, o.t - p.t - .03); out.push(o); last[o.n] = o; } return out; }
const seq = (...parts) => { const out = []; let t = 0; for (const p of parts) { for (const o of p.notes) out.push({ ...o, t: o.t + t }); t += p.len; } return dedupe(out); };
// A flat score sounds mechanical, so lean on the beat, let the top voice sing and keep inner notes back, as a roll editor would.
function phrase(ns, beatAt) { const by = new Map(); for (const o of ns) { const k = Math.round(o.t * 200); by.has(k) ? by.get(k).push(o) : by.set(k, [o]); }
  let q = 0; for (const c of by.values()) { const b = beatAt(c[0]), m = b === 0 ? 1.07 : b === 1 ? 1.01 : .93, hi = Math.max(...c.map(o => o.n)), lo = Math.min(...c.map(o => o.n)); q = (q * 5 + 3) % 17; for (const o of c) o.v = Math.min(1, Math.max(.08, o.v * m * (c.length < 2 ? 1 : o.n === hi ? 1.08 : o.n === lo ? 1 : .84) * (.97 + q / 17 * .06))); } return ns; }
const pair = (R, L, step, len) => ({ notes: phrase([...grid(R, step, .66), ...grid(L, step, .52)], o => { const p = Math.round(o.t / step) % 8; return p === 0 ? 0 : p % 2 === 0 ? 1 : 2; }), len });

/* Maple Leaf Rag, Scott Joplin, 1899: first and second strains, in A flat, sixteenth-note grid */
function maple() {
  const s = 60 / 88 / 4, X = 'Eb4+Eb5';
  const R1 = `. Ab4 ${X} Ab4 C5 ${X} - G4 | ${X} G4 Bb4 ${X} - - - . | . Ab4 ${X} Ab4 C5 ${X} - G4 | ${X} G4 Bb4 ${X} - - - ${X} | . Ab4 B4 E4+E5 - ${X} - ${X} | . Ab4 B4 E4+E5 - ${X} - - | . . . . . . . . | . Ab4 B4 Ab5 - Ab5 B5 Ab6 |
    Ab5+Ab6 - Ab5+Ab6 - Ab5+Ab6 - Ab5+Ab6 Ab5+Ab6 | - Eb6 F6 C6 Eb6 Ab5+F6 - E5+Ab5 | - Bb5 E5+B5 Ab5 Bb5 Eb5+C6 - Ab5 | Eb5+C6 Ab5 Eb5+Bb5 - Eb5+Ab5 - - Ab4+Ab5 |
    - - Ab4+Ab5 - Ab4+Ab5 - Ab4+Ab5 Ab4+Ab5 | - Eb5 Ab4+F5 C5 Eb5 Ab4+F5 - E4+Ab4 | - Bb4 E4+B4 Ab4 Bb4 Eb4+C5 - Ab4 | Eb4+C5 Ab4 Eb4+Bb4 - Eb4+Ab4 - . .`;
  const u = 'Eb3+Ab3+C4', w = 'Eb3+G3+Db4', d1 = 'D4+F4+Ab4+B4', d2 = 'D3+F3+Ab3+B3';
  const L1 = `Ab2+Ab3 - ${u} - ${u} - A2+A3 - | Bb2+Bb3 - ${w} - ${w} - Eb2+Eb3 - | Ab2+Ab3 - ${u} - ${u} - A2+A3 - | Bb2+Bb3 - ${w} - ${w} - Eb2+Eb3 - | E2+E3 - - - Eb2+Eb3 - Eb2+Eb3 - | E2+E3 - - - Eb2+Eb3 - - - | Ab1 Ab2 B2 Ab3 Ab2 Ab3 B3 Ab4 | Ab3 - - - Ab4 - - - |
    ${d1} - ${d1} - ${d1} - ${d1} - | Eb4+Ab4+C5 - Eb4+Ab4+C5 - Eb4+Ab4+C5 - Eb4+Ab4+C5 - | E4+Ab4+B4 - E4+Ab4+B4 - Eb4+Ab4+C5 - Eb4+Ab4+C5 - | Eb4+Ab4+C5 - Eb4+G4+Db5 - Ab4+C5 - . . |
    ${d2} - ${d2} - ${d2} - ${d2} - | ${u} - ${u} - ${u} - ${u} - | E3+Ab3+B3 - E3+Ab3+B3 - ${u} - ${u} - | Eb3+G3+C4 - ${w} - Ab3+C4 - Eb2+Eb3 -`;
  const p = `. G5 Eb5+Eb6 G5 Bb5 D5+D6 - G5 | Db5+Db6 G5 Bb5 C5+C6 - Eb5 Bb4+Bb5 Eb5`, q = `. C5 Ab4+Ab5 C5 Eb5 F4+F5 - C5 | Ab4+Ab5 C5 Eb5 F4+F5 - C5 F4+F5 -`;
  const R2 = `${p} | ${q} | . Eb5 G4+G5 Bb4 Db5 F4+F5 - Eb5 | G4+G5 Bb4 Db5 F4+F5 - Db5 F4+F5 - | ${q} | ${p} | . C5 Ab4+Ab5 C5 Eb5 F4+F5 - C5 | Ab4+Ab5 - Ab4+Ab5 - G4+G5 - F#4+F#5 - | . F4 A4 C5 F5 C5 A4 F4 | . F4 Bb4 Db5 F4+F5 - F4+Bb4+Db5 - | D4+F4+Ab4+C5 - - D4+F4+Ab4+C5 - Db4+Bb4 - Eb4 | C4+Ab4 - Eb4+Eb5 - Ab4+C5+Eb5+Ab5 - - -`;
  const e = `Bb2+Bb3 - ${w} - Eb2+Eb3 - ${w} - | Bb2+Bb3 - ${w} - Eb2+Eb3 - G2+G3 -`, a = `Ab2+Ab3 - ${u} - Eb2+Eb3 - ${u} - | Ab2+Ab3 - ${u} - Ab2+Ab3 - A2+A3 -`;
  const L2 = `${e} | ${a} | Bb2+Bb3 - ${w} - Eb2+Eb3 - ${w} - | Bb2+Bb3 - ${w} - Bb2+Bb3 - B2+B3 - | C3+C4 - ${u} - Eb2+Eb3 - ${u} - | Ab2+Ab3 - ${u} - Ab2+Ab3 - A2+A3 - | ${e} | Ab2+Ab3 - ${u} - Eb2+Eb3 - ${u} - | Ab2+Ab3 - Ab2+Ab3 - G2+G3 - F#2+F#3 - | F2+F3 - F2+F3 - A2+A3 - A2+A3 - | Bb2+Bb3 - F3+Bb3+Db4 - F3+Bb3+Db4 - F3+Bb3+Db4 - | Bb2+F3+Bb3 - Bb2+F3+Bb3 - Eb2+Eb3 - G2+G3 - | Ab2+Ab3 - ${u} - Ab1+Ab2 - - -`;
  // each strain ends differently depending on where it goes next, and the rag opens with a bass pickup before the first bar
  const last = (str, end) => str.slice(0, str.lastIndexOf('|') + 1) + ' ' + end, len = s * 128;
  const A = pair(R1, L1, s, len), A2 = pair(R1, last(L1, `${u} - ${w} - Ab3+C4 - A2+A3 -`), s, len), A3 = pair(R1, last(L1, `Eb3+G3+C4 - ${w} - Ab2+Ab3+C4 - . .`), s, len);
  const B = pair(last(R2, 'C4+Ab4 - Eb4+Eb5 - Eb4+Eb5 - Eb4+Eb5 -'), last(L2, `Ab2+Ab3 - ${u} - ${u} - A2+A3 -`), s, len), B2 = pair(last(R2, '. Ab4 C5 Eb5 Ab4+Ab5 - . .'), last(L2, `Ab2+Ab3 - Ab3+C4+Eb4 - Ab3+C4+Eb4 - Eb2+Eb3 -`), s, len);
  const up = { notes: grid('Eb2+Eb3 -', s, .56), len: s * 2 }; return seq(up, A, A2, B, B2, A3);
}
/* The Entertainer, Scott Joplin, 1902: introduction and first strain */
function entertainer() {
  const s = 60 / 76 / 4, o = (str) => str.replace(/([A-G][#b]?)(\d)/g, (_, a, b) => `${a}${b - 1}+${a}${b}`);
  const I = pair(`${o('D6 E6 C6 A5 - B5 G5 -')} | ${o('D5 E5 C5 A4 - B4 G4 -')} | ${o('D4 E4 C4 A3 - B3 A3 Ab3')} | ${o('G3')} - . . G4+B4+D5+G5 - D4 D#4`, `. . . . . . . . | . . . . . . . . | . . . . . . . . | . . . . G2+G3 - . .`, s, s * 32);
  const t = `E4 C5 - E4 C5 - E4 C5 | - - - - - C5+E5+C6 D5+F5+D6 D#5+F#5+D#6 | E5+G5+E6 C5+C6 D5+D6 E5+G5+E6 - B4+B5 D5+F5+D6 - | C5+E5+C6 - - - . . `;
  const R = `${t} D4 D#4 | E4 C5 - E4 C5 - E4 C5 | - - - A4 G4 F#4 A4 C5 | E5 - D5 C5 A4 F#4+D5 - - | F4+B4+D5 - - - - . D4 D#4 | ${t} C5+C6 D5+D6 | E5+E6 C5+C6 D5+D6 E5+E6 - C5+C6 D5+D6 C5+C6 | E5+E6 C5+C6 D5+D6 E5+E6 - C5+C6 D5+D6 C5+C6 | E5+E6 C5+C6 D5+D6 E5+E6 - B4+B5 D5+F5+D6 - | C5+E5+C6 - - - C5+E5+G5+C6 - `;
  const c = 'E3+G3+C4', c7 = 'E3+Bb3+C4', f = 'F3+A3+C4', g = 'F3+G3+B3', d = 'F#3+A3+C4';
  const l = `C2+C3 - ${c} - G2 - ${c7} - | F2+F3 - ${f} - E2+E3 - ${c} - | G2+G3 - ${c} - G2 - ${g} - | C2+C3 - ${c} - `;
  const L = `${l} G2 - . . | C2+C3 - ${c} - G2 - ${c7} - | F2+F3 - ${f} - E2+E3 - ${c} - | D2+D3 - ${d} - A2 - ${d} - | G2+G3 - ${g} - G2 - A2 B2 | ${l} C3 - Bb2 - | A2+A3 - ${c} - G2 - ${c7} - | F2+F3 - ${f} - Ab2+Ab3 - F3+Ab3+C4 - | G2+G3 - ${c} - G2 - ${g} - | C2+C3 - G2 - C2+C3 - `;
  const A = pair(R + 'D4 D#4', L + '. .', s, s * 128), Z = pair(R + '. .', L + '. .', s, s * 128); return seq(I, A, Z);
}
const twice = f => { const a = f(0), b = f(12), len = Math.ceil(Math.max(...a.map(o => o.t + o.d)) * 1000) / 1000; return { a, b, len }; };
const song = (o, len, pick) => { const a = stride(pick ? { ...o, tune: o.tune.replace(/\. \.\s*$/, pick) } : o), b = stride({ ...o, up: 12 }), g = pick && grid(pick, o.step, .66); return seq(...(g ? [{ notes: [...g, ...g.map(x => ({ ...x, n: x.n - 12, v: .5 }))], len: g.end }] : []), { notes: a, len }, { notes: b, len }); };

export const ROLLS = [
  { id: 'maple', title: 'Maple Leaf Rag', by: 'Scott Joplin, 1899', kind: 'Ragtime', make: maple },
  { id: 'entertainer', title: 'The Entertainer', by: 'Scott Joplin, 1902', kind: 'Ragtime', make: entertainer },
  { id: 'daisy', title: 'Daisy Bell', by: 'Harry Dacre, 1892', kind: 'Popular hit', make: () => song({ step: .31, beat: .31, bpb: 3, fills: false, chords: 'C C C C F F C C G G7 C Am D7 D7 G G7 G7 C G7 C Am F C C C G7 C G7 C G7 C C', tune: 'G5 - - | E5 - - | C5 - - | G4 - - | A4 B4 C5 | A4 - C5 | G4 - - | - - . | D5 - - | G5 - - | E5 - - | C5 - - | A4 B4 C5 | D5 - E5 | D5 - - | - . E5 | F5 E5 D5 | G5 - E5 | D5 C5 - | - . D5 | E5 - C5 | A4 - C5 | A4 G4 - | - . G4 | C5 - E5 | D5 - G4 | C5 - E5 | D5 E5 F5 | G5 E5 C5 | D5 - G4 | C5 - - | - - .' }, .31 * 96) },
  { id: 'saints', title: 'When the Saints Go Marching In', by: 'Traditional', kind: 'Popular hit', make: () => song({ step: .29, beat: .29, bpb: 4, chords: 'C C C C C C C G7 C C7 C7 F F C G7 C', tune: '. C5 E5 F5 | G5 - - - | . C5 E5 F5 | G5 - - - | . C5 E5 F5 | G5 - E5 - | C5 - E5 - | D5 - - - | . E5 E5 D5 | C5 - - C5 | E5 - G5 G5 | F5 - - - | . . E5 F5 | G5 - E5 - | C5 - D5 - | C5 - - -' }, .29 * 64) },
  { id: 'susanna', title: 'Oh! Susanna', by: 'Stephen Foster, 1848', kind: 'Popular hit', make: () => { const t = 'E5 - G5 - G5 - - A5 | G5 - E5 - C5 - - D5 |'; return song({ step: .15, beat: .3, bpb: 4, chords: 'C C C G7 C C G7 C F F C G7 C C G7 C', tune: `${t} E5 - E5 - D5 - C5 - | D5 - - - - - C5 D5 | ${t} E5 - E5 - D5 - D5 - | C5 - - - - - . . | F5 - - - F5 - - - | A5 - A5 - - - A5 - | G5 - G5 - E5 - C5 - | D5 - - - - - C5 D5 | ${t} E5 - E5 - D5 - D5 - | C5 - - - - - . .` }, .15 * 128, 'C5 D5'); } },
  { id: 'jingle', title: 'Jingle Bells', by: 'James Pierpont, 1857', kind: 'Popular hit', make: () => { const t = 'E5 - E5 - E5 - - - | E5 - E5 - E5 - - - | E5 - G5 - C5 - - D5 | E5 - - - - - - - | F5 - F5 - F5 - - F5 | F5 - E5 - E5 - E5 E5 |'; return song({ step: .145, beat: .29, bpb: 4, chords: 'C C C C F C D7 G7 C C C C F C G7 C', tune: `${t} E5 - D5 - D5 - E5 - | D5 - - - G5 - - - | ${t} G5 - G5 - F5 - D5 - | C5 - - - - - - -` }, .145 * 128); } },
  { id: 'cancan', title: 'Can-can', by: 'Jacques Offenbach, 1858', kind: 'Popular hit', make: () => { const t = 'C5 - - - | D5 F5 E5 D5 | G5 - G5 - | G5 A5 E5 F5 | D5 - D5 - | D5 F5 E5 D5 | C5 C6 B5 A5 | G5 F5 E5 D5 |'; return song({ step: .165, beat: .165, bpb: 4, fills: false, chords: 'C G7 C C G7 G7 C G7 C G7 C C G7 G7 C G7 C', tune: `${t} ${t} C5 - - .` }, .165 * 68); } },
];

/* ---------- reading people's own music ---------- */
async function unzip(buf) { // just enough of .mxl (zip): stored or deflated entries
  const v = new DataView(buf), u = new Uint8Array(buf), files = {}; let e = u.length - 22; while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) throw new Error('This .mxl file is not a readable zip.');
  let p = v.getUint32(e + 16, true); const n = v.getUint16(e + 10, true); let total = 0;
  for (let i = 0; i < n && v.getUint32(p, true) === 0x02014b50; i++) { const m = v.getUint16(p + 10, true), cs = v.getUint32(p + 20, true), nl = v.getUint16(p + 28, true), xl = v.getUint16(p + 30, true), cl = v.getUint16(p + 32, true), lo = v.getUint32(p + 42, true), name = new TextDecoder().decode(u.subarray(p + 46, p + 46 + nl)); const s = lo + 30 + v.getUint16(lo + 26, true) + v.getUint16(lo + 28, true), raw = u.slice(s, s + cs);
    if (/\.(xml|musicxml)$/i.test(name)) { let b = raw; if (m === 8) { const rd = new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(); const ch = []; for (;;) { const { done, value } = await rd.read(); if (done) break; total += value.length; if (total > 6e7) throw new Error('That score is too large to open here.'); ch.push(value); } b = new Uint8Array(await new Blob(ch).arrayBuffer()); } files[name] = new TextDecoder().decode(b); }
    p += 46 + nl + xl + cl; }
  const c = files['META-INF/container.xml']; const root = c && /full-path="([^"]+)"/.exec(c)?.[1]; return files[root] ?? Object.entries(files).find(([k]) => !k.startsWith('META-INF'))?.[1];
}
export function parseMusicXML(text) {
  const doc = new DOMParser().parseFromString(text, 'application/xml'); if (doc.querySelector('parsererror')) throw new Error('That file is not valid MusicXML.');
  if (doc.documentElement.nodeName === 'score-timewise') throw new Error('This is a time-wise score. Export it as part-wise MusicXML and try again.');
  if (doc.documentElement.nodeName !== 'score-partwise') throw new Error('That file is not a MusicXML score.');
  const q = (e, s) => e.querySelector(s)?.textContent.trim(), kid = (e, s) => [...e.children].find(c => c.nodeName === s);
  const title = q(doc, 'work > work-title') || q(doc, 'movement-title') || q(doc, 'credit > credit-words') || 'Your roll', by = [...doc.querySelectorAll('identification > creator')].find(c => c.getAttribute('type') === 'composer')?.textContent.trim() || 'From your MusicXML file';
  const parts = [...doc.querySelectorAll('score-partwise > part')]; if (!parts.length) throw new Error('No parts were found in that score.');
  const tempos = []; const all = []; let order = null;
  parts.forEach((part, pi) => {
    const ms = [...part.children].filter(c => c.nodeName === 'measure');
    if (!order) { // unfold repeats and first/second endings, using the first part
      order = []; let start = 0, pass = 1, i = 0, guard = 0, endAct = null; const info = ms.map(m => { const r = {}; for (const b of m.querySelectorAll(':scope > barline')) { const rp = b.querySelector('repeat')?.getAttribute('direction'); if (rp === 'forward') r.fwd = 1; if (rp === 'backward') { r.back = 1; r.times = +(b.querySelector('repeat').getAttribute('times') || 2); } const en = b.querySelector('ending'); if (en?.getAttribute('type') === 'start') r.es = en.getAttribute('number').split(/[ ,]+/).map(Number); if (en && en.getAttribute('type') !== 'start') r.ee = 1; } return r; });
      while (i < ms.length && guard++ < 6000) { const f = info[i]; if (f.fwd && start !== i) { start = i; pass = 1; } if (f.es) endAct = f.es; const play = !endAct || endAct.includes(pass); if (play) order.push(i); const ended = f.ee; if (ended) { const was = endAct; endAct = null; if (f.back && was?.includes(pass)) { pass++; i = start; continue; } if (!f.back) { if (play && was) { start = i + 1; pass = 1; } } i++; continue; } if (f.back && play && pass < f.times) { pass++; i = start; continue; } if (f.back && !endAct) { start = i + 1; pass = 1; } i++; }
    }
    let div = 1, tr = 0, beats = 4; const cache = [];
    ms.forEach((m, mi) => { let t = 0, last = 0, len = 0; const ev = []; for (const e of m.children) {
      if (e.nodeName === 'attributes') { const d = q(e, 'divisions'); if (d) div = +d || 1; const c = q(e, 'transpose > chromatic'); if (c) tr = +c + 12 * (+(q(e, 'transpose > octave-change') || 0)); const b = q(e, 'time > beats'), bt = q(e, 'time > beat-type'); if (b && bt) beats = b.split('+').reduce((s, x) => s + +x, 0) * 4 / +bt; }
      else if (e.nodeName === 'backup') t -= +q(e, 'duration') / div; else if (e.nodeName === 'forward') t += +q(e, 'duration') / div;
      else if (e.nodeName === 'direction' || e.nodeName === 'sound') { const s = e.nodeName === 'sound' ? e : e.querySelector('sound'); if (s?.getAttribute('tempo') && pi === 0) ev.push({ tempo: +s.getAttribute('tempo'), t }); const off = +(q(e, 'offset') || 0) / div; for (const p of e.querySelectorAll('direction-type > pedal')) { const ty = p.getAttribute('type'); if (ty === 'stop' || ty === 'change') ev.push({ ped: 0, t: t + off }); if (ty === 'start' || ty === 'change' || ty === 'resume') ev.push({ ped: 1, t: t + off }); } const dy = e.querySelector('dynamics')?.firstElementChild?.nodeName; const D = { ppp: .2, pp: .28, p: .4, mp: .52, mf: .64, f: .78, ff: .9, fff: 1 }[dy]; const sd = s?.getAttribute('dynamics'); if (D || sd) ev.push({ dyn: D ?? Math.min(1, +sd / 100 * .66), staff: q(e, 'staff'), t }); }
      else if (e.nodeName === 'note') { if (kid(e, 'cue')) continue; const grace = !!kid(e, 'grace'), d = +(q(e, 'duration') || 0) / div, ch = kid(e, 'chord'), s = ch ? last : t; if (!ch) { last = t; t += d; } const p = kid(e, 'pitch'); if (p) { const n = PC[q(p, 'step')] + Math.round(+(q(p, 'alter') || 0)) + 12 * (+q(p, 'octave') + 1) + tr - 21; const ties = [...e.children].filter(c => c.nodeName === 'tie').map(c => c.getAttribute('type')); const art = kid(e, 'notations'), has = x => !!art?.querySelector(x); ev.push({ t: s, d, n, staff: q(e, 'staff'), grace, sh: has('staccatissimo') ? .3 : has('staccato') ? has('tenuto') ? .75 : .5 : 1, ac: has('strong-accent') ? 1.25 : has('accent') ? 1.16 : 1, stop: ties.includes('stop'), start: ties.includes('start') }); } }
      len = Math.max(len, t); } cache[mi] = { ev, len: len || beats, implicit: m.getAttribute('implicit') === 'yes', beats }; });
    all.push(cache);
  });
  // A pickup bar keeps its own short length, so the next bar starts right after it. A bar in the middle that some program left
  // short (a voice that stops early, with no repeat or double bar beside it) is filled up, or the beat would jump.
  const bars = [...parts[0].children].filter(c => c.nodeName === 'measure'), edge = i => bars[i]?.querySelector(':scope > barline > repeat, :scope > barline > ending, :scope > barline > bar-style'), full = i => all[0][i]?.beats ?? 4;
  const long = bars.map((_, i) => Math.max(...all.map(c => c[i]?.len ?? 0)) || 4), odd = i => long[i] < full(i) - .01;
  const lens = order.map(i => { if (!odd(i) || i === 0 || i === bars.length - 1 || all[0][i].implicit || all[0][i + 1]?.implicit || edge(i) || edge(i - 1) || edge(i + 1)) return long[i]; const pairUp = x => x > 0 && x < bars.length && odd(x) && Math.abs(long[x] + long[i] - full(i)) < .01; return pairUp(i + 1) || pairUp(i - 1) ? long[i] : full(i); });
  const bt = [], raw = [], ped = [], starts = []; let T = 0;
  all.forEach((c, pi) => { let t0 = 0; const vol = {}; order.forEach((mi, k) => { const ev = [...(c[mi]?.ev ?? [])].sort((a, b) => a.t - b.t || ('dyn' in b) - ('dyn' in a)); for (const e of ev) { const t = t0 + e.t; if (e.tempo) bt.push([t, e.tempo]); else if ('ped' in e) ped.push({ t, on: e.ped }); else if ('dyn' in e) { if (e.staff) vol[e.staff] = e.dyn; if (!e.staff || e.staff === '1') { for (const x in vol) vol[x] = e.dyn; vol.all = e.dyn; } } else raw.push({ ...e, t, bar: k, v: (vol[e.staff] ?? vol.all ?? .62) * e.ac }); } if (pi === 0) starts[k] = t0; t0 += lens[k]; }); });
  bt.sort((a, b) => a[0] - b[0]); if (!bt.length || bt[0][0] > 0) bt.unshift([0, bt[0]?.[1] ?? 100]);
  const segs = []; let sec = 0; bt.forEach(([b, tp], i) => { if (i) sec += (b - bt[i - 1][0]) * 60 / bt[i - 1][1]; segs.push([b, sec, 60 / tp]); }); const S = b => { let s = segs[0]; for (const x of segs) if (x[0] <= b + 1e-6) s = x; return s[1] + (b - s[0]) * s[2]; };
  raw.sort((a, b) => a.t - b.t); const open = {}, out = []; for (const e of raw) { if (e.stop && open[e.n]) { open[e.n].end = e.t + e.d; if (!e.start) delete open[e.n]; continue; } const o = { b: e.t, end: e.t + e.d * e.sh, n: e.n, v: e.v, bar: e.bar, grace: e.grace, sh: e.sh }; out.push(o); if (e.start) open[e.n] = o; }
  // grace notes squeeze in just before the note they lean on
  const gr = {}; for (const o of out) if (o.grace) (gr[o.b] ??= []).push(o); for (const k in gr) gr[k].forEach((o, i, a) => { o.lead = (a.length - i) * .075; });
  const at = o => { const a = S(o.b), e = S(o.end), d = e - a; return { t: Math.max(0, a - (o.lead ?? 0)), d: o.grace ? .08 : Math.max(.06, o.sh < 1 ? d : Math.max(d * .95, d - .03)), n: o.n, v: o.v * (o.grace ? .8 : 1), o }; };
  // a pickup bar counts back from the bar line, so its accents fall where they should
  const beatAt = x => { const k = x.o.bar, p = x.o.b - starts[k] + (k === 0 ? Math.max(0, full(order[0]) - lens[0]) : 0); return p < .01 ? 0 : Math.abs(p - Math.round(p)) < .01 ? 1 : 2; };
  const notes = dedupe(phrase(out.map(at), beatAt).map(({ o, ...x }) => x)), pedals = ped.sort((a, b) => a.t - b.t || a.on - b.on).map(p => ({ t: S(p.t) + (p.on ? .03 : 0), on: p.on })); if (!notes.length) throw new Error('No notes in piano range were found in that score.'); return { title, by, notes, pedals };
}
export function parseMidi(buf) {
  const v = new DataView(buf); let p = 0; const str = n => { let s = ''; for (let i = 0; i < n; i++) s += String.fromCharCode(v.getUint8(p++)); return s; }, u32 = () => { p += 4; return v.getUint32(p - 4); }, u16 = () => { p += 2; return v.getUint16(p - 2); }; const vl = () => { let r = 0, b; do { b = v.getUint8(p++); r = r * 128 + (b & 127); } while (b & 128); return r; };
  if (str(4) !== 'MThd') throw new Error('That is not a MIDI file.'); const hl = u32(); u16(); const nt = u16(), div = u16(); p = 8 + hl; if (div & 0x8000) throw new Error('SMPTE-timed MIDI files are not supported.'); const ev = [], tm = [], pd = []; let title = '';
  for (let k = 0; k < nt && p < v.byteLength - 8; k++) { const id = str(4), end = u32() + p; if (id !== 'MTrk') { p = end; continue; } let t = 0, st = 0; const on = {}; while (p < end) { t += vl(); let b = v.getUint8(p); if (b & 128) { p++; if (b < 0xf0) st = b; } else b = st; if (b === 0xff) { const ty = v.getUint8(p++), l = vl(); if (ty === 0x51) tm.push([t, ((v.getUint8(p) << 16) | (v.getUint8(p + 1) << 8) | v.getUint8(p + 2)) / 1e6]); if (ty === 3 && !title) { title = new TextDecoder().decode(new Uint8Array(buf, p, l)); } p += l; } else if (b === 0xf0 || b === 0xf7) { p += vl(); } else { const h = b >> 4, c = b & 15, a = v.getUint8(p++), d = h === 12 || h === 13 ? 0 : v.getUint8(p++); if (c === 9) continue; const key = c * 128 + a; if (h === 11 && a === 64) { pd.push([t, d >= 64 ? 1 : 0]); } if (h === 9 && d) { on[key] = [t, d]; } else if ((h === 8 || h === 9) && on[key]) { ev.push([on[key][0], t, a - 21, on[key][1] / 127]); delete on[key]; } } } p = end; }
  tm.sort((a, b) => a[0] - b[0]); if (!tm.length || tm[0][0] > 0) tm.unshift([0, .5]); const S = t => { let s = 0; for (let i = 0; i < tm.length; i++) { const e = i + 1 < tm.length ? Math.min(t, tm[i + 1][0]) : t; if (e > tm[i][0]) s += (e - tm[i][0]) / div * tm[i][1]; } return s; };
  const notes = dedupe(ev.map(([a, b, n, vel]) => ({ t: S(a), d: Math.max(.06, S(b) - S(a)), n, v: .25 + vel * .7 }))); if (!notes.length) throw new Error('No notes were found in that MIDI file.'); return { title: title || 'Your roll', by: 'From your MIDI file', notes, pedals: pd.sort((a, b) => a[0] - b[0]).map(([t, on]) => ({ t: S(t), on })) };
}
export async function readScore(file) {
  if (file.size > 2e7) throw new Error('That file is over 20 MB. Try a single piece.'); const buf = await file.arrayBuffer(), h = new Uint8Array(buf, 0, Math.min(4, buf.byteLength)); let r;
  if (h[0] === 0x4d && h[1] === 0x54) r = parseMidi(buf); else if (h[0] === 0x50 && h[1] === 0x4b) { const x = await unzip(buf); if (!x) throw new Error('No score was found inside that .mxl file.'); r = parseMusicXML(x); } else { let s = new TextDecoder(h[0] === 0xff && h[1] === 0xfe ? 'utf-16le' : h[0] === 0xfe && h[1] === 0xff ? 'utf-16be' : 'utf-8').decode(buf); r = parseMusicXML(s); }
  if (r.title === 'Your roll') r.title = file.name.replace(/\.\w+$/, ''); r.title = r.title.slice(0, 80); r.by = r.by.slice(0, 80); const t0 = r.notes[0].t; for (const o of r.notes) o.t -= t0; r.pedals = (r.pedals ?? []).map(p => ({ ...p, t: p.t - t0 })); if (r.notes.length > 30000) r.notes.length = 30000; return r;
}
