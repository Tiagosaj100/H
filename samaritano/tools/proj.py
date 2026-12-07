import math, sys, json
# story coords; returns normalized screen x (0 left..1 right), y (0 top..1 bottom)
def proj(cam, look, fov, p):
    dx,dy,dz=[look[i]-cam[i] for i in range(3)]
    n=math.sqrt(dx*dx+dy*dy+dz*dz); f=(dx/n,dy/n,dz/n)
    r=(f[2],0,-f[0]); rn=math.hypot(r[0],r[2]); r=(r[0]/rn,0,r[2]/rn)
    u=(r[1]*f[2]-r[2]*f[1], r[2]*f[0]-r[0]*f[2], r[0]*f[1]-r[1]*f[0]); u=tuple(-c for c in u)
    v=[p[i]-cam[i] for i in range(3)]
    s=sum(v[i]*f[i] for i in range(3)); l=sum(v[i]*r[i] for i in range(3)); h=sum(v[i]*u[i] for i in range(3))
    tv=math.tan(math.radians(fov/2)); th=tv*0.5625
    return round(0.5+0.5*l/s/th,2), round(0.5-0.5*h/s/tv,2)
shots=json.loads(sys.argv[1])
for name,(cam,look,fov,pts) in shots.items():
    print(name, [ (k,proj(cam,look,fov,p)) for k,p in pts.items()])
# lying extent helper: python proj.py '' lie cam look fov
