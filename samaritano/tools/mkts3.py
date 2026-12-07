import json, sys, numpy as np, soundfile as sf
d=sys.argv[1]; out=sys.argv[2]
T=json.load(open(f'{d}/timeline.json')); SR=48000; FPS=30
N=int(round(T['total']*FPS))
mouth={w:['0']*N for w in ('NAR','TUK','MIL','SGT','CPT','GMA','RAD')}
for s in T['lines']:
    a,_=sf.read(f"{d}/p_{s['i']:02d}.wav")
    # recompute trimmed start like assemble: find first sample > .01
    idx=np.where(np.abs(a)>0.01)[0]; a=a[max(0,idx[0]-480):idx[-1]+1200]
    hop=SR//FPS
    for k in range(len(a)//hop):
        r=np.sqrt(np.mean(a[k*hop:(k+1)*hop]**2))
        f=int(round(s['a']*FPS))+k
        if f<N and r>0.03: mouth[s['who']][f]='1'
with open(out,'w') as o:
    o.write('// generated from out/voice/timeline.json by mkts.py: do not edit\n')
    o.write(f"export const VOICE_TOTAL = {T['total']};\n")
    o.write('export const LINES: { i: number; who: string; text: string; a: number; b: number }[] = '+json.dumps(T['lines'])+';\n')
    o.write('export const CAPS: { a: number; b: number; text: string; who: string }[] = '+json.dumps(T['caps'],ensure_ascii=False)+';\n')
    o.write('export const MOUTH: Record<string, string> = '+json.dumps({k:''.join(v) for k,v in mouth.items()})+';\n')
print(N)
