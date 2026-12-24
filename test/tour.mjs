// the first-visit tour: every stop fits the screen, points at something and can be skipped or replayed. node test/tour.mjs [phone] [390x760] [shots folder]
import { start } from './browser.mjs';
const phone = process.argv.includes('phone'), shots = process.argv.slice(2).find(a => a.startsWith('/')), wh = process.argv.find(a => /^\d+x\d+$/.test(a)) ?? (phone ? '390x760' : '1280x800'), [width, height] = wh.split('x').map(Number), size = { width, height };
const { p, close } = await start('index.html', { keep: 1, tour: 1, vp: size, ...(phone ? { ctx: { hasTouch: true, isMobile: true } } : {}) }), ev = f => p.evaluate(f), ok = (n, c, x = '') => console.log(c ? 'ok  ' : 'FAIL', n, x);
await p.waitForFunction('window.__app&&!document.getElementById("load")', null, { timeout: 70000 }); await ev('__app.halt=true;__app.S.setQuality(false)');
const settle = async () => { await p.waitForTimeout(400); await ev('for(let i=0;i<60;i++)__app.frame(.05);__app.S.renderer.shadowMap.needsUpdate=true;__app.S.render()'); await p.waitForTimeout(150); };
const at = () => ev(`(()=>{const q=s=>{const r=document.querySelector(s).getBoundingClientRect();return [r.left,r.top,r.right,r.bottom].map(Math.round)};const c=q('#tour'),r=q('#tourring');return {title:document.querySelector('#tourt').textContent,c,r,over:Math.max(0,Math.min(c[2],r[2])-Math.max(c[0],r[0]))*Math.max(0,Math.min(c[3],r[3])-Math.max(c[1],r[1])),mode:__app.mode}})()`);
ok('opens on a first visit', await ev('__app.tour.step') === 0); let n = 0;
for (;;) { await settle(); const s = await at(), [l, t, r, b] = s.c; ok(`${n} ${s.title}`, l >= 0 && t >= 0 && r <= size.width && b <= size.height && !s.over && (!n || s.r[2] - s.r[0] > 40), JSON.stringify([s.c, s.r, s.mode])); if (shots) await p.screenshot({ path: `${shots}/${wh}-${n}.jpg`, type: 'jpeg', quality: 80 });
  if (n === 1) { const x = (s.r[0] + s.r[2]) / 2, y = (s.r[1] + s.r[3]) / 2; await p.mouse.move(x, y); await p.mouse.down(); await p.waitForTimeout(80); ok('keys can be played during the tour', await ev('__app.piano.keyT.some(v=>v)')); await p.mouse.up(); }
  if (n === 3) { await p.click('#cmp [data-ab=restored]'); ok('the compare switch works during the tour', await ev("__app.shop.ab==='restored'")); }
  if (n === 4) ok('and goes back to the visitor\'s own piano', await ev("__app.shop.ab==='now'"));
  if (n === 8) break; await p.click('#tour [data-t=next]'); n++; }
await p.click('#tour [data-t=back]'); ok('back', await ev('__app.tour.step') === 7); await p.click('#tour [data-t=next]'); await p.click('#tour [data-t=next]'); ok('finish returns to the room', await ev("__app.tour.step===-1&&__app.mode==='explore'&&__app.viewId==='room'"));
await p.reload(); await p.waitForFunction('window.__app&&!document.getElementById("load")', null, { timeout: 70000 }); ok('not shown again', await ev('__app.tour.step') === -1);
await ev("document.querySelector('[data-mode=guides]').click()"); await ev("document.querySelector('[data-act=tour]').click()"); ok('replays from Guides', await ev('__app.tour.step') === 1); await p.keyboard.press('Escape'); ok('Escape closes it', await ev('__app.tour.step') === -1);
await ev("document.querySelector('[data-mode=guides]').click();document.querySelector('[data-act=tour]').click();for(let i=0;i<7;i++)document.querySelector('#tour [data-t=next]').click();document.querySelector('#tour [data-t=also]').click()"); ok('leads into the repair guide', await ev("__app.mode==='guides'&&__app.guide?.id==='fix'&&__app.tour.step===-1&&document.querySelector('#panel').dataset.up==='1'"));
await close();
