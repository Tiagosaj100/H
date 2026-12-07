import sys, glob, re
from PIL import Image, ImageDraw
d, out, cols = sys.argv[1], sys.argv[2], int(sys.argv[3]) if len(sys.argv)>3 else 6
fs = sorted(glob.glob(d+'/*.jpg'), key=lambda p:int(re.findall(r'(\d+)\.jpg',p)[0]))
ims=[Image.open(f) for f in fs]; w,h=ims[0].size; s=0.5
tw,th=int(w*s),int(h*s); rows=(len(ims)+cols-1)//cols
S=Image.new('RGB',(cols*tw,rows*th),'black'); D=ImageDraw.Draw(S)
for i,(im,f) in enumerate(zip(ims,fs)):
    x,y=(i%cols)*tw,(i//cols)*th; S.paste(im.resize((tw,th)),(x,y)); D.text((x+5,y+5),re.findall(r'(\d+)\.jpg',f)[0],fill='red')
S.save(out,quality=85); print(S.size)
