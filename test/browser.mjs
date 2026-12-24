import { chromium } from 'playwright-core'; import http from 'http'; import fs from 'fs'; import path from 'path';
// serves site/ and opens it in Chrome (set CHROME to use another binary)
const root=path.resolve(import.meta.dirname,'..'); export const SITE=path.join(root,'site'), NM=path.join(root,'node_modules/three/'), CHROME=process.env.CHROME||'/usr/bin/google-chrome';
const mt={'.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.mp3':'audio/mpeg','.svg':'image/svg+xml'};
export async function start(page0='index.html',o={}){
  const srv=http.createServer((q,r)=>{const f=path.join(SITE,decodeURIComponent(q.url.split('?')[0]));fs.readFile(f,(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':mt[path.extname(f)]||'application/octet-stream'});r.end(b);}})}).listen(0);
  const port=srv.address().port;
  const b=await chromium.launch({executablePath:CHROME,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--autoplay-policy=no-user-gesture-required']});
  const c=await b.newContext({viewport:o.vp||{width:1280,height:800},deviceScaleFactor:o.dpr||1,...(o.ctx||{})}); if(!o.tour) await c.addInitScript(()=>{try{localStorage.setItem('pw-tour','1');}catch{}}); // the first-visit tour has its own test
  const p=await c.newPage();
  await p.route('https://cdn.jsdelivr.net/npm/three@0.186.0/**',r=>{const f=NM+r.request().url().split('three@0.186.0/')[1];r.fulfill({body:fs.readFileSync(f),contentType:'text/javascript',headers:{'access-control-allow-origin':'*'}})});
  await p.route('https://fonts.g*/**',r=>r.abort());
  p.on('console',m=>{const t=m.text(); if(m.type()==='error'||m.type()==='warning'){ if(!/GPU stall|ERR_FAILED/.test(t)) console.log('['+m.type()+']',t.slice(0,600));}}); p.on('pageerror',e=>{console.log('PAGEERR',e.message,(e.stack||'').slice(0,600)); if(!o.keep) process.exit(1);});
  await p.goto(`http://localhost:${port}/${page0}`); return {b,p,srv,close:async()=>{await b.close();srv.close();}};
}

// a line that starts with FAIL makes the run fail
const log=console.log; console.log=(...a)=>{if(/^(FAIL|PAGEERR)/.test(a[0]))process.exitCode=1;log(...a);};
