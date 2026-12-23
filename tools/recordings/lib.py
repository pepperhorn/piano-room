import numpy as np, soundfile as sf, glob, re
from scipy.signal import lfilter
PC=dict(C=0,D=2,E=4,F=5,G=7,A=9,B=11)
def midi(s,off=0):
    m=re.match(r'([A-G])(#?)(-?\d)',s); return PC[m[1]]+(1 if m[2] else 0)+12*(int(m[3])+1)+off
def kweight(x,sr):
    # BS.1770 shelving and high-pass, from the analogue prototypes
    def shelf(f0,G,Q):
        K=np.tan(np.pi*f0/sr);Vh=10**(G/20);Vb=Vh**.4996667741545416;a0=1+K/Q+K*K
        return [(Vh+Vb*K/Q+K*K)/a0,2*(K*K-Vh)/a0,(Vh-Vb*K/Q+K*K)/a0],[1,2*(K*K-1)/a0,(1-K/Q+K*K)/a0]
    b,a=shelf(1681.974450955533,3.999843853973347,.7071752369554196); x=lfilter(b,a,x,axis=0)
    K=np.tan(np.pi*38.13547087602444/sr);Q=.5003270373238773;a0=1+K/Q+K*K
    return lfilter([1,-2,1],[1,2*(K*K-1)/a0,(1-K/Q+K*K)/a0],x,axis=0)
def loud(x,sr,a=0,b=.5):
    y=kweight(x,sr)[int(a*sr):int(b*sr)]; return 10*np.log10(np.mean(y**2)*y.shape[1]/2*2+1e-14) if y.ndim>1 else 10*np.log10(np.mean(y**2)+1e-14)
def onset(m,sr,th=.02):
    p=np.abs(m).max(); return max(0,int(np.argmax(np.abs(m)>p*th)))
def partials(m,sr,f,K=12,win=None):
    n=int(sr*(win or (3 if f<130 else 1.6 if f<700 else .7))); a=int((.05 if f<700 else .015)*sr); y=m[a:a+n]; y=y*np.hanning(len(y)); N=2**20; S=np.abs(np.fft.rfft(y,N)); out=[]; B=np.exp(.0785*(69+12*np.log2(f/440))-12.68)+np.exp(-.085*(69+12*np.log2(f/440))-6.33); f1=f
    for k in range(1,K+1):
        c=k*f1*np.sqrt((1+B*k*k)/(1+B)); w=2**(45/1200)
        if c*w>sr*.45: break
        i0,i1=int(c/w*N/sr),int(c*w*N/sr); i=i0+int(np.argmax(S[i0:i1])); 
        if i<=i0 or i>=i1-1: continue
        a1,b1,c1=np.log(S[i-1]+1e-12),np.log(S[i]+1e-12),np.log(S[i+1]+1e-12); d=.5*(a1-c1)/(a1-2*b1+c1) if a1-2*b1+c1 else 0
        out.append((k,(i+d)*sr/N,S[i]))
    return out
def fit(m,sr,f):
    p=partials(m,sr,f); k=np.array([a[0] for a in p]);h=np.array([a[1] for a in p]);s=np.array([a[2] for a in p])
    w=np.sqrt(s/s.max())*(s>s.max()*1e-3); y=(h/k)**2; X=np.stack([np.ones(len(k)),k*k],1)
    for _ in range(6):
        W=w[:,None]*X; c,*_=np.linalg.lstsq(W,w*y,rcond=None); r=1200*np.log2(np.sqrt(np.maximum(y,1)/np.maximum(X@c,1))); w=np.where(np.abs(r)>8,w*.2,w)
    B=max(0,c[1]/c[0]); return np.sqrt(c[0]*(1+B)),B,p
