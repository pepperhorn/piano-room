# Joins each piano's MP3s into one file for the page, with the byte range of every note in the .json beside it.
import json
D='work/mp3'; O='../../site/audio'
for b in ('grand','upright'):
    J=json.load(open(f'{D}/{b}/bank.json')); big=b''; small=b''
    for s in J['notes']:
        f=f"{D}/{b}/{s['m']:03d}{'lh'[s['l']]}"; x=open(f+'.mp3','rb').read(); s['p']=[len(big),len(x)]; big+=x
        if s['l']==1: x=open(f+'-s.mp3','rb').read(); s['q']=[len(small),len(x)]; small+=x
    open(f'{O}/{b}.mp3','wb').write(big); open(f'{O}/{b}-small.mp3','wb').write(small); json.dump(J,open(f'{O}/{b}.json','w'),separators=(',',':')); print(b,len(big),len(small))
