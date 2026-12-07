import json, sys, re, subprocess, numpy as np, soundfile as sf
lines=json.load(open(sys.argv[1])); d=sys.argv[2]
SR=48000; START=0.35
FX={'NAR':'equalizer=f=140:t=q:w=1:g=3,volume=1.0','TUK':'asetrate=24000*1.03,aresample=24000,volume=1.0','MIL':'asetrate=24000*1.05,aresample=24000,atempo=0.97,volume=1.0','SGT':'asetrate=24000*0.94,aresample=24000,atempo=1.04,equalizer=f=200:t=q:w=1:g=3,volume=1.15','CPT':'asetrate=24000*0.97,aresample=24000,equalizer=f=120:t=q:w=1:g=2,volume=1.0','GMA':'asetrate=24000*0.96,aresample=24000,aecho=0.8:0.5:60:0.2,volume=0.95','RAD':'highpass=f=400,lowpass=f=3200,acrusher=bits=8:mix=0.25,volume=1.2'}
def load(i,who):
    subprocess.run(['ffmpeg','-y','-loglevel','error','-i',f'{d}/raw_{i:02d}.wav','-af',FX[who]+f',aresample={SR}','-ac','1',f'{d}/p_{i:02d}.wav'],check=True)
    a,_=sf.read(f'{d}/p_{i:02d}.wav')
    e=np.abs(a)>0.01; idx=np.where(e)[0]
    return a[max(0,idx[0]-480):idx[-1]+1200]
segs=[];t=START;tracks=[]
for i,(who,txt,gap) in enumerate(lines):
    a=load(i,who); dur=len(a)/SR
    segs.append(dict(i=i,who=who,text=txt,a=round(t,3),b=round(t+dur,3)))
    tracks.append((t,a)); t+=dur+gap
total=t+0.3
out=np.zeros(int(total*SR)+1)
for s,a in tracks: n=int(s*SR); out[n:n+len(a)]+=a
out=out/max(1e-9,np.abs(out).max())*0.89
sf.write(f'{d}/voice.wav',out,SR,subtype='PCM_16')
# caption chunks: split at punctuation, max 4 words; time by weighted chars
def chunks(txt):
    toks=re.findall(r"\S+",txt); cur=[];res=[]
    for w in toks:
        cur.append(w)
        if re.search(r"[.,!?:]$|\.\.\.$",w) or len(cur)>=4: res.append(' '.join(cur)); cur=[]
    if cur: res.append(' '.join(cur))
    return res
def wt(c): return len(c)+6*c.count('...')+3*c.count(',')+4*len(re.findall(r'[.!?](?!\.)',c))
caps=[]
for s in segs:
    cs=chunks(s['text']); W=sum(wt(c) for c in cs); x=s['a']
    for c in cs:
        dd=(s['b']-s['a'])*wt(c)/W; caps.append(dict(a=round(x,3),b=round(x+dd,3),text=c.replace('...','…'),who=s['who'])); x+=dd
json.dump(dict(total=round(total,3),lines=segs,caps=caps),open(f'{d}/timeline.json','w'),indent=1)
print(round(total,2)); [print(s['i'],s['who'],s['a'],s['b'],s['text'][:50]) for s in segs]
