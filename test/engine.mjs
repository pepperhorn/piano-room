// runs the sound engine offline, without a browser
const {PianoDSP}=await import('../site/js/dsp.js'); const L=await import('../site/js/layout.js'); const sr=48000;
export function mk(board='repaired',det=()=>0){const d=new PianoDSP(sr); d.init(L.strings.map(s=>({n:s.n,j:s.j,cnt:s.cnt,f:L.targetHz(s.n)*2**(det(s)/1200),f0:L.targetHz(s.n),B:L.inharm(s.n)}))); d.setBoard(board); return d;}
export function run(d,sec,ev=[]){const n=Math.ceil(sec*sr/128),o=new Float32Array(n*128),a=new Float32Array(128),b=new Float32Array(128);let e=0;for(let i=0;i<n;i++){while(e<ev.length&&ev[e][0]*sr<=i*128){ev[e][1](d);e++;}d.render(a,b);for(let k=0;k<128;k++)o[i*128+k]=(a[k]+b[k])/2;}return o;}
const rms=(x,a,b)=>{let s=0;for(let i=a|0;i<(b|0);i++)s+=x[i]*x[i];return Math.sqrt(s/((b|0)-(a|0)));}; const db=x=>(20*Math.log10(x+1e-12)).toFixed(1);
const cent=(x,a,n=8192)=>{let num=0,den=0;for(let k=1;k<400;k++){const f=k*25;let re=0,im=0;const w=2*Math.PI*f/sr;for(let i=0;i<n;i+=1){const h=.5-.5*Math.cos(2*Math.PI*i/n);re+=x[a+i]*h*Math.cos(w*i);im-=x[a+i]*h*Math.sin(w*i);}const m=Math.hypot(re,im);num+=m*f;den+=m;}return (num/den)|0;};
const kinds={worn:{hard:.92,groove:1},medium:{hard:.42},soft:{hard:.18},hard:{hard:.72},tack:{hard:.8,tack:1},practice:{hard:.42,practice:1},missing:{hard:.4,missing:1}};
if(import.meta.filename===process.argv[1]){
 console.log('note  peak rms.1 rms1 rms3 centroid');
 for(const n of [0,12,24,30,39,48,60,72,87]){const d=mk();const x=run(d,3.2,[[0,d=>d.strike(n,.6,kinds.medium)]]);let pk=0;for(const v of x)pk=Math.max(pk,Math.abs(v));console.log(L.noteName(n),pk.toFixed(3),db(rms(x,0,4800)),db(rms(x,sr,sr*1.2)),db(rms(x,sr*3,sr*3.2)),cent(x,1500));}
 for(const k in kinds){const r=[];for(const n of [15,39,60]){const d=mk();const x=run(d,.4,[[0,d=>d.strike(n,.6,kinds[k])]]);r.push(cent(x,1500)+'Hz '+db(rms(x,0,4800)));}console.log(k,r.join(' | '));}
 for(const v of [.15,.4,.7,1]){const d=mk();const x=run(d,.4,[[0,d=>d.strike(39,v,kinds.medium)]]);console.log('vel',v,cent(x,1500),db(rms(x,0,4800)));}
 {const d=mk();const x=run(d,1.2,[[0,d=>d.strike(39,.6,kinds.medium)],[.5,d=>d.release(39)]]);console.log('damp',db(rms(x,.4*sr,.5*sr)),db(rms(x,.6*sr,.7*sr)),db(rms(x,1*sr,1.1*sr)));}
 {const d=mk();const x=run(d,1.5,[[0,d=>{d.setPedal(1);d.strike(39,.8,kinds.medium)}],[.4,d=>{for(const id of d.byNote[39]){const o=d.str[id];o.re.fill(0);o.im.fill(0);}}]]);console.log('sympathetic after removing the struck strings',db(rms(x,.6*sr,.8*sr)),db(rms(x,1.2*sr,1.4*sr)));}
 for(const b of ['cracked','repaired','newspruce','plywood']){const d=mk(b);const x=run(d,1.2,[[0,d=>d.strike(15,.9,kinds.medium)]]);console.log(b,cent(x,1500),db(rms(x,0,4800)),db(rms(x,sr,sr*1.2)));}
 {const d=mk();d.setPedal(1);const t=performance.now();const ev=[];for(let i=0;i<60;i++)ev.push([i*.05,d=>d.strike(10+(i*7)%70,.7,kinds.medium)]);run(d,4,ev);console.log('dense pedal cost: x realtime',((performance.now()-t)/4000).toFixed(3));}
}
