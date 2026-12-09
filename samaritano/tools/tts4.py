import json, sys, soundfile as sf
from kokoro_onnx import Kokoro
M='/tmp/claude-0/s/443750845463/scratchpad/tts/'
k=Kokoro(M+'kokoro-v1.0.onnx',M+'voices-v1.0.bin')
lines=json.load(open(sys.argv[1])); out=sys.argv[2]; voice=sys.argv[3] if len(sys.argv)>3 else 'am_michael'; sp=float(sys.argv[4]) if len(sys.argv)>4 else 1.08
for i,l in enumerate(lines):
    a,sr=k.create(l[1].replace('...',', '),voice=voice,speed=sp,lang='en-us'); sf.write(f'{out}/raw_{i:03d}.wav',a,sr)
print('ok')
