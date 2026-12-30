"""Buildings of one region as small boxes for the game. Usage: towns.py <region> <file.pbf> <smallest footprint in square metres>
Reads the region table of dl.py. Writes raw_<region>.npy: lon, lat, width, depth, angle, height, area."""
import osmium,sys,math,time,numpy as np
from dl import A
k,f,mn=sys.argv[1],sys.argv[2],float(sys.argv[3]);la,lo,sc=A[k];R=13500*sc;KX=111320*math.cos(math.radians(la));dl,dn=R/111320,R/KX;t0=time.time()
num=lambda v:float(''.join(c for c in v.split(';')[0].replace(',','.') if c in '0123456789.') or 0) if v else 0
B=[]
class H(osmium.SimpleHandler):
    def way(s,w):
        t=w.tags
        if 'building' not in t:return
        try:a0=w.nodes[0].location;x0,y0=a0.lon,a0.lat
        except Exception:return
        if abs(y0-la)>dl or abs(x0-lo)>dn:return
        try:p=np.array([(n.lon,n.lat) for n in w.nodes if n.location.valid()])
        except Exception:return
        if len(p)<4:return
        a=p.mean(0);q=(p-a)*[KX,111320];x,y=q[:-1,0],q[:-1,1];S=abs(np.dot(x,np.roll(y,-1))-np.dot(y,np.roll(x,-1)))/2;lv=num(t.get('height')) or num(t.get('building:levels'))*3.2
        if S<mn and lv<14:return
        e=q[1:]-q[:-1];i=np.argmax((e**2).sum(1));an=math.atan2(e[i,1],e[i,0]);c,z=math.cos(an),math.sin(an);u=x*c+y*z;v=-x*z+y*c;W,D=np.ptp(u),np.ptp(v);g=math.sqrt(S/max(W*D,1));mu,mv=(u.max()+u.min())/2,(v.max()+v.min())/2
        B.append((a[0]+(mu*c-mv*z)/KX,a[1]+(mu*z+mv*c)/111320,W*g,D*g,an,lv,S))
H().apply_file(f,locations=True);np.save(f'raw_{k}.npy',np.array(B));print(k,len(B),'tall',sum(b[5]>30 for b in B),round(time.time()-t0),'s',flush=True)
