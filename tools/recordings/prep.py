# Turns the original recordings into the page's sound files: trims, levels, tail loops, measured pitch, MP3.
# Needs numpy, scipy, soundfile and ffmpeg. Run here, with the originals unpacked into work/ (see README), then run pack.py.
from lib import *
import subprocess, json, os, sys
from concurrent.futures import ThreadPoolExecutor
OUT='work/mp3'
CUR=np.array([[21,-1],[36,0],[48,.4],[60,0],[72,-1.4],[84,-4.1],[96,-8.5],[108,-14.6]])
BANKS={
 'upright':dict(name='Kawai upright',by='Upright Piano KW, recorded by Gonzalo and Roberto for FreePats',lic='CC0 1.0',url='https://freepats.zenvoid.org/Piano/acoustic-grand-piano.html',files={0:'work/upright-piano-kw/samples/*vL.flac',1:'work/upright-piano-kw/samples/*vH.flac'}),
 'grand':dict(name='Yamaha C5 grand',by='Salamander Grand Piano, recorded by Alexander Holm',lic='CC BY 3.0',url='https://creativecommons.org/licenses/by/3.0/',files={0:'work/salamander/v6/package/audio/*.ogg',1:'work/salamander/v12/package/audio/*.ogg'})}
def one(a):
    bank,l,f=a; x,sr=sf.read(f,always_2d=True); m=midi(f.split('/')[-1]); y=x.mean(1); pk=np.abs(y).max(); o=max(0,onset(y,sr)-int(.0015*sr)); x=x[o:]; y=y[o:]
    env=np.sqrt(np.convolve(y**2,np.ones(int(.05*sr))/int(.05*sr),'same')); cap=np.interp(m,[21,48,60,72,84,96,108],[8.5,8,7,5,3.4,2,1.2]); quiet=np.nonzero(env>env.max()*10**(-56/20))[0]; end=min(len(y),int(cap*sr),(quiet[-1] if len(quiet) else len(y))+int(.05*sr))
    f1=440*2**((m-69)/12)
    if m>=102: f1*=2**(np.interp(m,[102,108],[18,42 if bank=='upright' else 50])/1200)
    f0,B,_=fit(y,sr,f1); lv=loud(x,sr); fc=np.clip(f1*2.2,700,3200); al=np.exp(-2*np.pi*fc/sr); lo=lfilter([1-al],[1,-al],y[:int(.35*sr)]); hl=20*np.log10(np.std(y[:len(lo)]-lo)/np.std(lo)); d=dict(m=m,l=l,h=round(float(hl),1),f=round(float(f0),3),B=round(float(B),7))
    tail=20*np.log10(env[max(0,end-int(.15*sr)):end-int(.05*sr)].mean()/env.max()); XF=int(.08*sr); le=end-int(.04*sr)
    if tail>-52 and end>1.6*sr: # keep the tail alive: a short decaying loop whose length lines the waves up
        ref=y[le-XF:le]; best=(-9,0)
        for L in range(int(.5*sr),min(int(1.5*sr),le-int(.7*sr)-XF),max(1,int(sr/f0/24))):
            s=y[le-L-XF:le-L]; c=float(ref@s/np.sqrt((ref@ref)*(s@s)+1e-20)); best=max(best,(c,L))
        L=best[1]; w=int(.25*sr); t=np.arange(int(max(.35*le,le-3.5*sr)),le,int(.05*sr)); sl=np.polyfit(t/sr,20*np.log10(env[t]+1e-9),1)[0]; g=float(np.clip(10**(sl*L/sr/20),.1,.95)); d.update(ls=round((le-L)/sr,5),le=round(le/sr,5),lg=round(g,3),lc=round(best[0],2))
    x=x[:end].copy(); fo=int(.03*sr); x[-fo:]*=np.linspace(1,0,fo)[:,None]; pk=np.abs(x).max(); x*=.89/pk
    d['g']=round(float(10**((np.interp(m,CUR[:,0],CUR[:,1])-(lv+20*np.log10(.89/pk)))/20)),4); pad=np.zeros((int(.004*sr),2)); x=np.vstack([pad,x])
    nm=f'{m:03d}{"lh"[l]}'; t=f'/tmp/prep_{bank}_{nm}.wav'; sf.write(t,x,sr,subtype='PCM_24')
    r=lambda *o,out:subprocess.run(['ffmpeg','-v','error','-y','-i',t,*o,out],check=True)
    r('-ac','2','-ar','44100','-c:a','libmp3lame','-q:a','0' if bank=='upright' else '2','-map_metadata','-1',out=f'{OUT}/{bank}/{nm}.mp3')
    if l==1: r('-ac','1','-ar','32000','-c:a','libmp3lame','-b:a','64k','-map_metadata','-1',out=f'{OUT}/{bank}/{nm}-s.mp3')
    os.remove(t); return d
for b in BANKS:
    os.makedirs(f'{OUT}/{b}',exist_ok=True); jobs=[(b,l,f) for l,g in BANKS[b]['files'].items() for f in glob.glob(g) if not f.endswith('B0vH.flac')]
    with ThreadPoolExecutor(4) as p: r=sorted(p.map(one,jobs),key=lambda d:(d['m'],d['l']))
    M=np.array([d['m'] for d in r]);H=np.array([d['h'] for d in r]);p=np.polyfit((M-64)/44,H,3); w=np.where(np.abs(H-np.polyval(p,(M-64)/44))>3,.3,1); p=np.polyfit((M-64)/44,H,3,w=w)
    for d in r: d['b']=round(float(np.clip(np.polyval(p,(d['m']-64)/44)-d['h'],-5,5)),1) # evens the brightness from note to note, as voicing does
    print('brightness curve',[round(float(np.polyval(p,(m-64)/44)),1) for m in range(21,109,12)])
    U=np.array([(d['m'],d['B']) for d in r if d['B']>2e-5]); g=(U[:,0]-64)/44; q=np.polyfit(g,np.log(U[:,1]),5)
    for _ in range(4): e=np.log(U[:,1])-np.polyval(q,g); q=np.polyfit(g,np.log(U[:,1]),5,w=1/(1+(e/.12)**2))
    inh=[float('%.3g'%np.exp(np.polyval(q,(n+21-64)/44))) for n in range(88)]; print('stiffness fit',[(m,inh[m-21]) for m in (21,33,45,57,69,81,93,105)],'typical miss %.0f%%'%(100*np.median(np.abs(np.exp(np.log(U[:,1])-np.polyval(q,g))-1))))
    json.dump({'inharm':inh}|{k:v for k,v in BANKS[b].items() if k!='files'}|{'notes':r},open(f'{OUT}/{b}/bank.json','w'),separators=(',',':'))
    print(b,len(r)); print(' '.join(f"{d['m']}{'lh'[d['l']]}:{1200*np.log2(d['f']/440)-100*(d['m']-69):.0f}c/g{d['g']}/{d.get('lg','-')}/{d.get('lc','-')}" for d in r))
