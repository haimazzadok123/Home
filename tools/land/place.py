import sys,json,numpy as np
from scipy import ndimage as nd
z=np.load(sys.argv[1]+'_h.npz');h,g,M=z['h'],z['g'],z['m'];W=json.loads(sys.argv[2])
def H(x,y): return nd.map_coordinates(h,[np.interp(np.atleast_1d(y),g,np.arange(361)),np.interp(np.atleast_1d(x),g,np.arange(361))],order=1)
a=np.arange(12)*np.pi/6
for n,x,y,R in W:
    RR=900 if n=='runway' else 200
    best=(1e9,)
    for u in range(-R,R+1,200):
        for v in range(-R,R+1,200):
            X,Y=x+u,y+v;c=H(X,Y)[0]
            near=H(X+RR*np.cos(a),Y+RR*np.sin(a));far=0 if n=='runway' else max(H(X+d*np.cos(a),Y+d*np.sin(a)).max() for d in(600,1200))
            if near.min()<6 or c<6: continue
            if any(M[int(np.interp(Y+q*np.sin(t),g,np.arange(361))+.5),int(np.interp(X+q*np.cos(t),g,np.arange(361))+.5)]in(4,) for q in(0,250,RR+250) for t in a): continue
            s=(near.max()-near.min())*3+max(0,far-c-60)+np.hypot(u,v)*.08
            if s<best[0]: best=(s,X,Y,c,near.max()-near.min(),far-c)
    print(n,(x,y),'->',best[1:3],'h %d rough %d rise %d'%best[3:] if len(best)>1 else best)
