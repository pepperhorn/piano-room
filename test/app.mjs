import {start} from './browser.mjs'; import fs from 'fs'; const {p,close}=await start('index.html',{keep:1});
await p.waitForFunction('window.__app&&!document.getElementById("load")',null,{timeout:70000});
await p.evaluate(()=>{const a=__app;a.halt=true;a.S.setQuality(false);window.step=(n=1,dt=.05)=>{for(let i=0;i<n;i++)a.frame(dt);};
 window.proj=(x,y,z)=>{const v=a.S.camera.position.clone().set(x/1000,y/1000,(z-640)/1000);a.S.camera.updateMatrixWorld();v.project(a.S.camera);return [(v.x+1)/2*innerWidth,(1-v.y)/2*innerHeight];};});
const ok=(n,c,x='')=>console.log(c?'ok  ':'FAIL',n,x); const ev=f=>p.evaluate(f);
// play a key by clicking it
await ev("__app.view('keys');step(40)"); const L=await import('../site/js/layout.js');
let q=await ev(`proj(${L.keyX[39]},722,265)`); await p.mouse.move(...q); await p.mouse.down(); await p.waitForTimeout(700); await ev('step(4)');
ok('click plays C4',await ev('__app.piano.keyT[39]')===1, await ev('__app.audio.mode')); 
await p.waitForTimeout(300); const en=await ev('Math.max(...[...__app.audio.energy].slice(0,226))'); ok('strings ring',en>.01,en);
const pk=await ev('(()=>{const b=new Float32Array(4096);__app.audio.an.getFloatTimeDomainData(b);return Math.max(...b)})()'); ok('audio output',pk>.005,pk);
await p.mouse.up(); await ev('step(4)'); ok('release (sticky key stays down)',await ev('__app.piano.key[39]>.5'));
// repair: missing hammers by real click on marker and all others
await ev("document.querySelector('[data-mode=repair]').click()"); await ev("document.querySelector('[data-job=missing]').click();document.querySelector('[data-tool=main]').click();step(40)");
ok('5 markers',await ev("document.querySelectorAll('.dot').length")===5); await ev("document.querySelector('.dot').click()"); ok('one fixed',await ev("__app.shop.J.missing.left().length")===4);
q=await ev("(()=>{const n=__app.shop.J.missing.left()[0];const v=__app.shop.J.missing.view(n);__app.S.flyTo(v.pos,v.tgt);step(40);return proj("+JSON.stringify(L.hx)+"[n],935,-80)})()"); await p.mouse.click(...q); ok('3D click on a stub fixes it',await ev("__app.shop.J.missing.left().length")===3, q.map(Math.round));
for(const j of await ev("__app.shop.jobs.map(j=>j.id)")){ await ev(`__app.shop.fixAll('${j}')`); const l=await ev(`__app.shop.J['${j}'].left().length`); ok('fixAll '+j,l===0,l);} 
await ev("__app.shop.reset()"); 
// tune
await ev("document.querySelector('[data-mode=tune]').click();step(40)"); const c0=await ev('__app.shop.S.cents[__app.tune.sel]'); await ev("document.querySelector('[data-nudge=\"1\"]').click()"); const c1=await ev('__app.shop.S.cents[__app.tune.sel]'); ok('nudge +1',Math.abs(c1-c0-1)<.02,(c1-c0).toFixed(3));
const b=await p.locator('#dial').boundingBox(); await p.mouse.move(b.x+100,b.y+20); await p.mouse.down(); await p.mouse.move(b.x+160,b.y+20,{steps:6}); await p.mouse.up(); const c2=await ev('__app.shop.S.cents[__app.tune.sel]'); ok('dial raises pitch',c2-c1>10,(c2-c1).toFixed(1));
await ev("document.querySelector('#real').click()"); const b2=await p.locator('#dial').boundingBox(); await p.mouse.move(b2.x+100,b2.y+20); await p.mouse.down(); await p.mouse.move(b2.x+120,b2.y+20,{steps:4}); const mid=await ev('__app.shop.S.cents[__app.tune.sel]'); await p.mouse.up(); const c3=await ev('__app.shop.S.cents[__app.tune.sel]'); ok('real pin springs back',mid-c2>c3-c2&&c3>=c2-.01,[(mid-c2).toFixed(1),(c3-c2).toFixed(1)]);
await ev("document.querySelector('[data-act=iso]').click()"); ok('isolate mutes 2',await ev('__app.shop.mute.reduce((a,b)=>a+b,0)')===2); await ev("document.querySelector('#strip').click()"); ok('strip mutes sections',await ev('__app.shop.mute.reduce((a,b)=>a+b,0)')>80); await ev("document.querySelector('[data-act=clear]').click()"); ok('clear',await ev('__app.shop.mute.reduce((a,b)=>a+b,0)')===0);
await ev("document.querySelector('[data-act=stp0]').click()"); const bt=[]; for(let i=0;i<14;i++){ bt.push(await ev("(()=>{const b=__app.tune.beats();return __app.tune.note+':'+b.want.toFixed(2)})()")); await ev("document.querySelector('[data-act=\"stp+\"]').click()"); } console.log('temperament beats',bt.join(' '));
await ev("__app.tune.assist([...Array(226).keys()])"); ok('auto tune',await ev('__app.shop.score().tuned')>=223,await ev('JSON.stringify(__app.shop.score())'));
// overpull snaps
await ev("__app.shop.reset();__app.tune.pin={};__app.tune.select(__app.tune.sel);for(let i=0;i<60;i++)__app.tune.turn(1)"); ok('overpull snaps string',await ev('__app.shop.S.broken[__app.tune.sel]')===1); await ev("__app.shop.reset()");
// rolls + scores
await ev("document.querySelector('[data-mode=rolls]').click();document.querySelector('[data-act=install]').click()");
for(const f of ['repeats.musicxml','not-music.xml'].map(f=>new URL('scores/'+f,import.meta.url).pathname)){ await p.setInputFiles('#score',f); await p.waitForTimeout(900); console.log('score',f.split('/').pop(),await ev("JSON.stringify([__app.player.S.roll?.title,__app.player.S.roll?.notes.length,__app.player.S.end,__app.player.S.roll?.notes.slice(0,4)])"), await ev("document.querySelector('#scoreerr')?.textContent")); }
await ev("__app.player.S.vac=1;__app.player.S.auto=true;window.cnt=0;step(200,.05)"); ok('roll advances',await ev('__app.player.S.pos')>5,await ev('__app.player.S.pos')); ok('vacuum held by pumping',await ev('__app.player.S.vac')>.2,await ev('__app.player.S.vac'));
await ev("__app.player.S.auto=false;step(400,.05)"); const p1=await ev('__app.player.S.pos'); await ev("step(40,.05)"); ok('stalls without pumping',await ev('__app.player.S.pos')-p1<.01);
for(const g of ['note','sound','fix','tuning','voicing','player']){ await ev(`document.querySelector('[data-mode=guides]').click()`); await ev(`(__app.guide=null,__app.render(),document.querySelector('[data-guide=${g}]').click())`); let k=0; while(await ev("!!document.querySelector('[data-act=\"g+\"]')")&&k++<12){await ev("document.querySelector('[data-act=\"g+\"]').click();step(3)");} ok('guide '+g,k<12,k);} 
await close();
