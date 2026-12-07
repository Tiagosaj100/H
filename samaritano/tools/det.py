import numpy as np,glob,sys,json
from PIL import Image
fs=sorted(glob.glob(sys.argv[1]+'/*.png'))
res=[]
for k,f in enumerate(fs):
  a=np.asarray(Image.open(f).convert('L')).astype(float)
  sd=a.std()
  m=min(abs(a[:-p]-a[p:]).mean() for p in range(16,100))
  res.append((m,sd))
r=np.array(res); np.save(sys.argv[2],r)
flat=r[:,1]<3
score=r[:,0]
print(np.histogram(score[~flat],bins=[0,1,2,3,4,6,8,10,15,20,100]))
bad=[int(i) for i in np.where((score<3)&~flat)[0]]
print(len(bad),bad); json.dump(bad,open(sys.argv[3],'w'))
