# narration assembly for the flat-2D explainer: line times, 1-3 word captions, per-word times (for pop-up tags)
import json, sys, re, subprocess, numpy as np, soundfile as sf
lines=json.load(open(sys.argv[1])); d=sys.argv[2]
SR=48000; START=0.4
def load(i):
    subprocess.run(['ffmpeg','-y','-loglevel','error','-i',f'{d}/raw_{i:03d}.wav','-af',f'equalizer=f=140:t=q:w=1:g=2.5,aresample={SR}','-ac','1',f'{d}/p_{i:03d}.wav'],check=True)
    a,_=sf.read(f'{d}/p_{i:03d}.wav'); idx=np.where(np.abs(a)>0.01)[0]
    return a[max(0,idx[0]-480):idx[-1]+1200]
segs=[];t=START;tracks=[]
for i,l in enumerate(lines):
    a=load(i); dur=len(a)/SR
    segs.append(dict(i=i,text=l[1],a=round(t,3),b=round(t+dur,3),sc=l[3] if len(l)>3 else {}))
    tracks.append((t,a)); t+=dur+l[2]
total=t+0.4
out=np.zeros(int(total*SR)+1)
for s,a in tracks: n=int(s*SR); out[n:n+len(a)]+=a
out=out/max(1e-9,np.abs(out).max())*0.89
sf.write(f'{d}/voice.wav',out,SR,subtype='PCM_16')
def wt(w): return len(w)+2+5*w.count('...')+3*w.count(',')+5*len(re.findall(r'[.!?:](?!\.)',w))
caps=[]
for s in segs:
    ws=re.findall(r"\S+",s['text']); W=sum(wt(w) for w in ws); x=s['a']; s['words']=[]
    for w in ws:
        dd=(s['b']-s['a'])*wt(w)/W; s['words'].append([w,round(x,3)]); x+=dd
    # caption chunks of <=3 words, broken at punctuation
    cur=[]
    for k,(w,tw) in enumerate(s['words']):
        cur.append((w,tw))
        if re.search(r"[.,!?:]$",w) or len(cur)>=3 or k==len(ws)-1:
            end=s['words'][k+1][1] if k+1<len(ws) else s['b']
            caps.append(dict(a=cur[0][1],b=round(end,3),text=' '.join(c[0] for c in cur).replace('...','…'))); cur=[]
json.dump(dict(total=round(total,3),lines=segs,caps=caps),open(f'{d}/timeline.json','w'),indent=1)
print(round(total,2))
