import { chromium } from 'playwright-core'; import { CHROME } from './browser.mjs'; // run `npm run build` first
const b=await chromium.launch({executablePath:CHROME,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--autoplay-policy=no-user-gesture-required']});
const p=await (await b.newContext({viewport:{width:1000,height:640}})).newPage(); p.on('pageerror',e=>console.log('PAGEERR',e.message)); p.on('console',m=>m.type()==='error'&&!/ERR_/.test(m.text())&&console.log(m.text().slice(0,300)));
await p.route('https://**',r=>{console.log('net',r.request().url().slice(0,60));r.abort();});
await p.addInitScript(()=>{try{localStorage.setItem('pw-tour','1');}catch{}const inp={name:'Test keys',onmidimessage:null};window.__inp=inp;navigator.requestMIDIAccess=async()=>({inputs:new Map([['a',inp]]),onstatechange:null});});
await p.goto(new URL('../dist/piano-workshop.html',import.meta.url).href); await p.waitForFunction('window.__app&&!document.getElementById("load")',null,{timeout:70000}); const ev=f=>p.evaluate(f);
await ev(()=>{const a=__app;a.halt=true;a.S.setQuality(false);window.step=(n=1,dt=.05)=>{for(let i=0;i<n;i++)a.frame(dt);};});
await p.waitForFunction("__app.voice.on||__app.voice.bad",null,{timeout:60000}); console.log('recordings inside the file:',await ev('__app.voice.on'),'pedals',await ev('!!__app.audio.pedals')); await ev("document.querySelector('[data-act=midi]').click()"); await p.waitForTimeout(300); console.log(await ev("[...document.querySelectorAll('.hint')].map(e=>e.textContent).find(t=>/MIDI/.test(t))"));
await ev("__inp.onmidimessage({data:[0xb0,64,127]});__inp.onmidimessage({data:[0x90,64,100]});__inp.onmidimessage({data:[0x90,67,40]})"); await p.waitForTimeout(900); await ev('step(4)');
console.log(await ev("JSON.stringify({mode:__app.audio.mode,key:__app.piano.keyT[43],ped:__app.piano.ped.map(p=>p.id+p.t),e:Math.max(...__app.audio.energy)})"));
await ev("__inp.onmidimessage({data:[0x80,64,0]});step(4)"); console.log('after off',await ev("__app.piano.keyT[43]")); await b.close();
