# all buildings of the country as small boxes, plus power plant chimneys and place nodes. run in 3 processes by latitude? one pass is enough
import osmium,json,time,math,numpy as np
t0=time.time();S,N,W,E=31.40,33.40,34.20,35.95
KX=111320*math.cos(math.radians(32.4));num=lambda v:float(''.join(c for c in v.split(';')[0].replace(',','.') if c in '0123456789.') or 0) if v else 0
B=[];C=[];P=[];L=[]
class H(osmium.SimpleHandler):
    def node(s,n):
        t=n.tags
        if t.get('man_made')=='chimney':C.append((n.location.lon,n.location.lat,t.get('height',''),t.get('name','')))
        if t.get('place') in('city','town'):P.append((n.location.lon,n.location.lat,t.get('name:he',t.get('name','')),t.get('place'),t.get('population','')))
    def way(s,w):
        t=w.tags
        ch=t.get('man_made')=='chimney';sea=t.get('natural')=='coastline'
        if sea:
            L.append([(round(n.lon,5),round(n.lat,5)) for n in w.nodes if n.location.valid()]);return
        if not(ch or 'building' in t):return
        try:p=np.array([(n.lon,n.lat) for n in w.nodes if n.location.valid()])
        except Exception:return
        if len(p)<4:return
        a=p.mean(0)
        if not(S<a[1]<N and W<a[0]<E):return
        if ch:C.append((a[0],a[1],t.get('height',''),t.get('name','')));return
        q=(p-a)*[KX,111320];x,y=q[:-1,0],q[:-1,1];A=abs(np.dot(x,np.roll(y,-1))-np.dot(y,np.roll(x,-1)))/2
        lv=num(t.get('height')) or num(t.get('building:levels'))*3.2
        if A<220 and lv<14:return
        e=q[1:]-q[:-1];i=np.argmax((e**2).sum(1));an=math.atan2(e[i,1],e[i,0]);c,s_=math.cos(an),math.sin(an);u=x*c+y*s_;v=-x*s_+y*c;w_,d_=np.ptp(u),np.ptp(v);k=math.sqrt(A/max(w_*d_,1));mu,mv=(u.max()+u.min())/2,(v.max()+v.min())/2
        B.append((a[0]+(mu*c-mv*s_)/KX,a[1]+(mu*s_+mv*c)/111320,w_*k,d_*k,an,lv,A))
H().apply_file('il.pbf',locations=True)
np.save('ilb.npy',np.array(B,np.float64));json.dump(dict(c=C,p=P,l=L),open('ilx.json','w'),ensure_ascii=False);print(len(B),len(C),len(P),len(L),round(time.time()-t0));print(C)
