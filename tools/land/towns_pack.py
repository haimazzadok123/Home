"""raw_<region>.npy (towns.py) -> game/land/<region>.bin: 8 bytes a building, drawn larger than life, none near a target or a road of a mission.
Usage: towns_pack.py <region> <raw folder> <most buildings>; sites.json in the raw folder lists what to keep clear: [x, z, radius]"""
import sys,json,math,struct,os,numpy as np
from scipy.spatial import cKDTree
from dl import A
k,D,mx=sys.argv[1],sys.argv[2],int(sys.argv[3]);la,lo,sc=A[k];KX=111320*math.cos(math.radians(la));B=np.load(f'{D}/raw_{k}.npy')
x=(lo-B[:,0])*KX/sc;z=(B[:,1]-la)*111320/sc;w,d,an,h,S=B[:,2],B[:,3],B[:,4],B[:,5],B[:,6];BIG=1.6
ok=(abs(x)<13400)&(abs(z)<13400)
for a,b,r in json.load(open(f'{D}/sites.json')).get(k,[]):ok&=np.hypot(x-a,z-b)>r
n0=len(x);x,z,w,d,an,h,S=[v[ok] for v in(x,z,w,d,an,h,S)]
o=np.argsort(-(S*(1+h/20)));x,z,w,d,an,h,S=[v[o] for v in(x,z,w,d,an,h,S)]
# larger boxes would run into each other: a building goes when a bigger one stands too close
P=np.c_[x,z];R=np.maximum(np.sqrt(w*d)*BIG/sc/2,2);T=cKDTree(P);keep=np.ones(len(x),bool)
for i in range(len(x)):
    if not keep[i]:continue
    for j in T.query_ball_point(P[i],R[i]*1.75):
        if j>i and np.hypot(*(P[i]-P[j]))<(R[i]+R[j])*.92:keep[j]=False
i=np.flatnonzero(keep)[:mx];x,z,w,d,an,h,S=[v[i] for v in(x,z,w,d,an,h,S)]
r=np.random.default_rng(7).random(len(x));h=np.where(h<=0,np.where(S>1500,9,6+r*8),np.minimum(h,150));an=np.mod(math.pi-an,math.pi);c=((z+27000)//1500).astype(int)*22+((x+16500)//1500).astype(int);o=np.argsort(c,kind='stable')
u8=lambda v:np.clip(np.round(v),1,255).astype(np.uint8);q=np.zeros(len(x),dtype=[('x','<i2'),('z','<i2'),('w','u1'),('d','u1'),('a','u1'),('h','u1')])
q['x']=np.round(x);q['z']=np.round(z);q['w']=u8(w*BIG/sc/.75);q['d']=u8(d*BIG/sc/.75);q['a']=np.clip(an/math.pi*256,0,255).astype(np.uint8);q['h']=u8(h*1.5/sc/.6)
u,n=np.unique(c[o],return_counts=True);f=f'../sky-force-site/game/land/{k}.bin';open(f,'wb').write(b'ILB1'+struct.pack('<I',len(u))+b''.join(struct.pack('<HH',int(a),int(b)) for a,b in zip(u,n))+q[o].tobytes());print(k,n0,'->',len(x),'squares',len(u),os.path.getsize(f)//1024,'KB')
