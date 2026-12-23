// Retakes the pictures in docs/. node tools/screenshots.mjs
import { start } from '../test/browser.mjs';
const boot = async o => { const s = await start('index.html', { keep: 1, ...o }); await s.p.waitForFunction('window.__app&&!document.getElementById("load")', null, { timeout: 90000 });
  await s.p.evaluate(big => { const a = __app; a.halt = true; a.S.setQuality(big); window.shoot = (n = 60) => { for (let i = 0; i < n; i++) a.frame(.05); a.S.renderer.shadowMap.needsUpdate = true; a.S.render(); }; }, !o.ctx); return s; };
const take = async (s, name, js, n) => { await s.p.evaluate(js); await s.p.waitForTimeout(400); await s.p.evaluate(n => shoot(n), n); await s.p.screenshot({ path: new URL(`../docs/${name}.jpg`, import.meta.url).pathname, type: 'jpeg', quality: 86 }); console.log(name); };
const click = q => `document.querySelector('${q}').click();`;
const d = await boot({ vp: { width: 1440, height: 900 } });
await take(d, 'workshop', '0');
await take(d, 'one-note', click('[data-view=action1]') + "const s=document.querySelector('#scrub');if(s){s.value=88;s.dispatchEvent(new Event('input',{bubbles:true}));}");
await take(d, 'apart', click('[data-view=explode]'));
await take(d, 'repair', click('[data-mode=repair]') + click('[data-job=voice]'));
await take(d, 'tuning', click('[data-mode=tune]') + click('[data-act=iso]'));
await take(d, 'player', click('[data-mode=rolls]') + click('[data-act=install]') + click('#auto') + click('[data-ab=restored]') + click('[data-roll="0"]') + '__app.player.S.vac=1;', 160);
await d.close();
const m = await boot({ vp: { width: 390, height: 844 }, dpr: 2, ctx: { hasTouch: true, isMobile: true } });
await take(m, 'phone', click('[data-view=keys]')); await m.close();
