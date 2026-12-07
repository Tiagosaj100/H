import json, sys, subprocess, numpy as np, soundfile as sf
from kokoro_onnx import Kokoro
M='/tmp/claude-0/s/443750845463/scratchpad/tts/'
k=Kokoro(M+'kokoro-v1.0.onnx',M+'voices-v1.0.bin')
V={'NAR':('am_michael',0.93,'en-us'),'MAN':('am_liam',0.82,'en-us'),'ROB':('am_fenrir',1.05,'en-us'),'SAM':('bm_george',0.9,'en-gb')}
lines=json.load(open(sys.argv[1])); out=sys.argv[2]
for i,(who,txt,_) in enumerate(lines):
    v,s,l=V[who]; a,sr=k.create(txt,voice=v,speed=s,lang=l)
    sf.write(f'{out}/raw_{i:02d}.wav',a,sr)
print(sr)
