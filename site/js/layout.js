// The scale design: where every note, string, pin and bridge point sits. Millimetres, piano-local.
// x: bass (-) to treble (+), y: up from the floor, z: towards the player.
export const N = 88, MIDI0 = 21;
export const NAMES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'B♭', 'B'];
export const noteName = n => NAMES[(n + 9) % 12] + Math.floor((n + 9) / 12);
export const isBlack = n => [1, 3, 6, 8, 10].includes((n + 9) % 12);
export const BREAKS = [28, 53, 71];           // first note after each plate strut
export const DAMPED = 67;                      // notes 0..66 have dampers
export const PITCH = 23.5;
export const STRIKE_Y = 1040, STR_Z = -167;

export const whiteIndex = [], keyX = [];
{ let w = 0; for (let n = 0; n < N; n++) { whiteIndex[n] = w; if (!isBlack(n)) w++; } }
const OFF = { 1: -3, 3: 3, 6: -4, 8: 0, 10: 4 };
for (let n = 0; n < N; n++) keyX[n] = isBlack(n) ? (whiteIndex[n] - 26) * PITCH + OFF[(n + 9) % 12] : (whiteIndex[n] - 25.5) * PITCH;
export const hx = [];                          // hammer line
for (let n = 0; n < N; n++) hx[n] = -611 + 6.7 + n * 13.4 + BREAKS.filter(b => n >= b).length * 14;

export const stringCount = n => n < 10 ? 1 : n < 28 ? 2 : 3;
export const strings = [];                     // {id,n,j,cnt,top,bot,hitch,pin,r,wound}
export const byNote = [];
export const slen = n => n < 28 ? 1040 - n * 6.6 : 52 * Math.pow(1.81, (87 - n) / 12);
export const tilt = n => n < 28 ? .36 - .02 * (n / 27) : -.25 * Math.pow((87 - n) / 59, 1.2);
export const topY = n => STRIKE_Y + Math.max(5, slen(n) / (8 + 4 * Math.max(0, (n - 40) / 47)));
for (let n = 0; n < N; n++) {
  byNote[n] = [];
  const c = stringCount(n), L = slen(n), t = tilt(n), cs = 1 / Math.hypot(1, t), sn = t * cs, ty = topY(n);
  for (let j = 0; j < c; j++) {
    const off = (j - (c - 1) / 2) * (c === 3 ? 3.5 : 4.4);
    const x0 = hx[n] + off - (ty - STRIKE_Y) * t;
    const bass = n < 28, zb = bass ? -140 : STR_Z;
    const s = { id: strings.length, n, j, cnt: c, wound: bass,
      top: [x0, ty, STR_Z + (bass ? 1 : 0)], bot: [x0 + L * sn, ty - L * cs, zb],
      hitch: [x0 + (L + 58) * sn + off * .4, ty - (L + 58) * cs, bass ? -168 : -174],
      pin: [hx[n] + (j - (c - 1) / 2) * 3.2, 1200 + j * 29 + (n % 2) * 11, -150],
      r: bass ? 2.7 - n * .05 : .62 - (n - 28) * .0035 };
    byNote[n].push(s.id); strings.push(s);
  }
}
export const NS = strings.length;

// Equal temperament with the octave stretch a tuner would hear (cents away from pure ET).
export const stretch = n => { const d = (n - 48) / 39; return d > 0 ? 24 * d * d * d + 3 * d : -20 * Math.abs(d) ** 3 - 2 * Math.abs(d); };
export const targetHz = n => 440 * Math.pow(2, (n - 48) / 12 + stretch(n) / 1200);
// stiffness of the strings, which pushes partials sharp; measured from the recordings once they are in
let measured = null; export const setInharm = t => { measured = t; };
export const inharm = n => { if (measured) return measured[n]; const m = n + 21; return Math.exp(.0785 * m - 12.68) + Math.exp(-.085 * m - 6.33); };
