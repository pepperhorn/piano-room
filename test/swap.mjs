// change the piano while notes are sounding: every board, broken strings mended and unmended, tuning, mutes, pedal. Reports the first bad number.
import {bank,sr} from './recorded.mjs'; import {mk} from './engine.mjs'; import * as SH from '../site/js/shop.js'; import * as L from '../site/js/layout.js';
const st={arrived:SH.arrived(),restored:SH.restored()}; const hz=(s,id)=>L.targetHz(L.strings[id].n)*2**(s.cents[id]/1200);
const push=(d,s)=>{d.message({t:'board',k:s.board});L.strings.forEach(x=>d.message({t:'str',id:x.id,on:!s.broken[x.id],mute:false,dead:!!s.dead[x.id],f:hz(s,x.id)}));s.damp.forEach((w,n)=>d.message({t:'wear',n,w}));};
const early=b=>{b.notes[3].at=0;return b;}; // a recording may start on the blow itself
const names=['yes','voices','drive','xr','re','modes','hp','eq','env','noise'];
for(const recd of [1,0]){const d=mk();if(recd)d.message({t:'bank',b:early(bank('grand-s'))});push(d,st.arrived);const a=new Float32Array(128),c=new Float32Array(128);let bad=null,cur='arrived',seed=7;const R=()=>(seed=(seed*16807)%2147483647)/2147483647;
 for(let i=0;i<60*sr/128&&!bad;i++){const t=i*128/sr;d.now=t; if(i%34===0){const n=R()*88|0,s=st[cur];d.message({t:'strike',n,v:R(),h:{hard:cur==='arrived'?.92:.44,groove:cur==='arrived'?1:0,tack:0,missing:s.missing[n],practice:R()<.1?1:0}});if(R()<.7)d.message({t:'release',n:R()*88|0});}
  if(i===20000&&process.argv[2]==='poison'){d.modes[3].re=NaN;d.str[50].re[0]=NaN;}
  if(i%900===899){cur=cur==='arrived'?'restored':'arrived';push(d,st[cur]);} if(i%411===0)d.message({t:'pedal',v:R()<.5?1:0}); if(i%700===350)d.message({t:'board',k:['newspruce','plywood','repaired','cracked'][R()*4|0]});
  d.render(a,c);const f=x=>x!==x||Math.abs(x)>1e6;if([...a,...c].some(f)){bad=[t.toFixed(3),cur,'voices',d.voices.filter(o=>[o.gl,o.gh,o.zl,...o.on,...o.pos].some(f)).map(o=>JSON.stringify({n:o.n,on:o.on,pos:o.pos,gl:o.gl,gh:o.gh})).slice(0,3),'bad strings',d.str.filter(o=>[o.f,o.eff,o.cents,...o.re,...o.im,...o.c,...o.xr].some(f)).length,'modes',d.modes.filter(m=>Object.values(m).some(f)).slice(0,1),'eq',JSON.stringify(d.eq).slice(0,300),'gain',d.eqGain];}}
 console.log(recd?'recorded':'computed','healed',d.healed||0,bad??'clean');if(bad||(d.healed&&process.argv[2]!=='poison'))process.exitCode=1;}
