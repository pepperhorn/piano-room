// A short click-through that shows a new visitor where things are. The page stays usable underneath, so people can try each thing as it is pointed out.
const KEY = 'pw-tour', GAP = 12, EDGE = 10;

export const tourSeen = () => { try { return !!localStorage.getItem(KEY); } catch { return false; } };
const markSeen = () => { try { localStorage.setItem(KEY, '1'); } catch {} };

// steps: [{ title, text, at?: () => rect or null, enter?: () => void, next?, back?: false, also?: [label, fn] }]
export function buildTour(steps, { free, onStart, onEnd }) {
  const ring = document.createElement('div'), card = document.createElement('div'); let i = -1, raf = 0, last = '', from = null;
  ring.id = 'tourring'; card.id = 'tour'; card.tabIndex = -1; card.setAttribute('role', 'dialog'); card.setAttribute('aria-labelledby', 'tourt'); card.setAttribute('aria-describedby', 'tourp');
  document.querySelector('#panel').after(ring, card); ring.hidden = card.hidden = true;

  // put the card beside what it talks about, on whichever side has room
  function place() {
    raf = requestAnimationFrame(place); const W = innerWidth, H = innerHeight, r = steps[i].at?.(), w = card.offsetWidth, h = card.offsetHeight, key = [i, W, H, w, h, r && [r.left, r.top, r.right, r.bottom].map(Math.round)].join(); if (key === last) return; last = key;
    const cl = (v, hi) => Math.max(EDGE, Math.min(hi - EDGE, v)); let x, y;
    if (!r) { const f = free(); x = (f.left + f.right - w) / 2; y = (f.top + f.bottom - h) / 2; ring.style.cssText = `left:${W / 2}px;top:${H / 2}px;width:0;height:0;border:0`; }
    else {
      const cx = (r.left + r.right - w) / 2, cy = (r.top + r.bottom - h) / 2, spots = [[cx, r.bottom + GAP], [cx, r.top - GAP - h], [r.left - GAP - w, cy], [r.right + GAP, cy]].map(([a, b], k) => k < 2 ? [cl(a, W - w), b] : [a, cl(b, H - h)]);
      [x, y] = spots.find(([a, b]) => a >= EDGE && b >= EDGE && a + w <= W - EDGE && b + h <= H - EDGE) ?? [cx, r.top > H - r.bottom ? EDGE : H - h - EDGE];
      ring.style.cssText = `left:${r.left - 5}px;top:${r.top - 5}px;width:${r.right - r.left + 10}px;height:${r.bottom - r.top + 10}px`;
    }
    card.style.left = cl(x, W - w) + 'px'; card.style.top = cl(y, H - h) + 'px';
  }
  function go(n) {
    i = n; const s = steps[n], end = n === steps.length - 1; s.enter?.();
    card.innerHTML = `${n ? `<p class="count">${n} of ${steps.length - 1}</p>` : ''}<h2 id="tourt">${s.title}</h2><p id="tourp">${s.text}</p>${s.also ? `<button data-t="also">${s.also[0]}</button>` : ''}<div class="row">${end ? '' : `<button data-t="skip">${n ? 'Skip tour' : 'No thanks'}</button>`}${n > 1 ? '<button data-t="back">Back</button>' : ''}<button data-t="next" class="main">${s.next ?? (end ? 'Finish' : 'Next')}</button></div>`;
    last = ''; card.focus({ preventScroll: true });
  }
  function start(n = 0) { if (i >= 0) return; from = document.activeElement; ring.hidden = card.hidden = false; document.body.dataset.tour = 1; onStart?.(); go(n); place(); }
  function stop(then) { if (i < 0) return; cancelAnimationFrame(raf); i = -1; ring.hidden = card.hidden = true; delete document.body.dataset.tour; markSeen(); onEnd?.(); if (from?.isConnected) from.focus({ preventScroll: true }); then?.(); }
  card.addEventListener('click', e => { const t = e.target.closest('button')?.dataset.t; if (t === 'next') i < steps.length - 1 ? go(i + 1) : stop(); else if (t === 'back') go(i - 1); else if (t === 'skip') stop(); else if (t === 'also') stop(steps[i].also[1]); });
  addEventListener('keydown', e => { if (i >= 0 && e.key === 'Escape') { e.stopImmediatePropagation(); stop(); } }, true);
  return { start, stop, get step() { return i; } };
}
