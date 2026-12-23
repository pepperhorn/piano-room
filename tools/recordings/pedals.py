# Makes the squeaky pedal sounds from two CC0 recordings of a 100-year-old upright, by Werra on Freesound:
#   https://freesound.org/s/338286/  Slow Creaky Piano Pedal Press  -> work/pedals/press.wav
#   https://freesound.org/s/338285/  Squeaky Piano Pedal Released   -> work/pedals/release.mp3
# Needs numpy, scipy, soundfile and ffmpeg. Run in this folder.
import numpy as np, soundfile as sf, subprocess, os
from scipy.signal import butter, sosfilt
SR=44100; OUT='../../site/audio'
def load(f):
    r=subprocess.run(['ffmpeg','-v','error','-i','work/pedals/'+f,'-ac','1','-ar',str(SR),'-f','f32le','-'],capture_output=True,check=True).stdout; return np.frombuffer(r,'<f4').astype(float)
def cut(x,a,b,rate=1,fi=.008,fo=.04):
    y=x[int(a*SR):int(b*SR)]; t=np.arange(0,len(y)-1,rate); y=np.interp(t,np.arange(len(y)),y); n,m=int(fi*SR),int(fo*SR); y[:n]*=np.linspace(0,1,n); y[-m:]*=np.linspace(1,0,m)**2; return y
def low(x,hz,keep): # turn the rumble down so the squeak stands out
    h=sosfilt(butter(2,hz,'high',fs=SR,output='sos'),x); return h+(x-h)*keep
press,release=load('press.wav'),load('release.mp3')
# down: the slow creak at walking pace, with the squeak of the same hinge over it
creak=low(cut(press,1.40,2.34,1.7,fo=.12),260,.25); sq=low(cut(release,.445,.61,.8,fo=.05),500,.1)
down=np.zeros(max(len(creak),int(.12*SR)+len(sq))); down[:len(creak)]+=creak/abs(creak).max()*.5; a=int(.12*SR); down[a:a+len(sq)]+=sq/abs(sq).max()
# up: the squeak, then the pedal landing on the wood, with the strings answering faintly
up=low(cut(release,.40,1.60,1,fo=.7),260,.3); i=int(.24*SR); up[:i]*=np.r_[np.full(i-441,2.6),np.linspace(2.6,1,441)]
for n,x in (('down',down),('up',up)):
    x=x/abs(x).max()*.89; w=f'work/pedals/{n}.wav'; sf.write(w,x,SR,subtype='PCM_16'); subprocess.run(['ffmpeg','-v','error','-y','-i',w,'-c:a','libmp3lame','-b:a','96k','-map_metadata','-1',f'{OUT}/pedal-{n}.mp3'],check=True); print(n,round(len(x)/SR,2),'s',os.path.getsize(f'{OUT}/pedal-{n}.mp3'),'bytes')
