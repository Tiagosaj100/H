import json, sys, numpy as np, soundfile as sf
from kokoro_onnx import Kokoro
M='/tmp/claude-0/s/443750845463/scratchpad/tts/'
k=Kokoro(M+'kokoro-v1.0.onnx',M+'voices-v1.0.bin')
V={'NAR':('am_michael',0.95,'en-us'),'PRU':('af_heart',1.0,'en-us'),'TIF':('af_bella',1.05,'en-us'),'BRE':('af_sarah',0.98,'en-us'),
   'GRM':('am_adam',0.88,'en-us'),'SHT':('am_puck',1.08,'en-us'),'CSH':('am_echo',0.82,'en-us')}
lines=json.load(open(sys.argv[1])); out=sys.argv[2]
only=set(int(x) for x in sys.argv[3].split(',')) if len(sys.argv)>3 else None
for i,(who,txt,_) in enumerate(lines):
    if only is not None and i not in only: continue
    v,s,l=V[who]; a,sr=k.create(txt,voice=v,speed=s,lang=l)
    sf.write(f'{out}/raw_{i:02d}.wav',a,sr)
print('ok')
