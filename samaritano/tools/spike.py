import numpy as np,glob,sys
from PIL import Image
fs=sorted(glob.glob(sys.argv[1]));a=[np.asarray(Image.open(f).convert('L').resize((216,384))).astype(float) for f in fs]
out=[]
for i in range(1,len(a)-1):
  d1=abs(a[i]-a[i-1]).mean();d2=abs(a[i]-a[i+1]).mean();d0=abs(a[i-1]-a[i+1]).mean()
  if min(d1,d2)>2*d0+1.5: out.append((i,round(d1,1),round(d0,1)))
print(len(fs),out)
