# turns the sampled heights and picture into the two files the game loads, and finds flat valley spots for the sites
import sys,json,base64,os,numpy as np
from PIL import Image
from scipy import ndimage as nd
OUT='../sky-force-site/game/land/';os.makedirs(OUT,exist_ok=True);G=360
CFG={ # base elevation taken off, vertical factor, gain, gamma
 'her':(None,.72,1.0,1.0), 'leb':(0,.62,1.32,.86),'syr':(None,.85,1.0,1.0),'irn':(None,.62,1.0,1.0),'egy':(None,1.0,1.0,1.0),'isr':(0,.8,1.2,.88),'tur':(0,.55,1.12,.92),'irq':(None,1.6,1.0,1.0),'eup':(None,1.2,1.0,1.0),'nkr':(None,.95,1.1,.95)}
Q=.5
def ss(a,b,v): v=np.clip((v-a)/(b-a),0,1);return v*v*(3-2*v)
def run(k):
    z=np.load(f'{k}.npz');e,g=z['e'],z['g'];T=np.array(Image.open(f'{k}_raw.png')).astype(np.float32)
    base,vf,gain,gam=CFG[k];sea=k in('leb','isr','tur')
    if base is None: base={'irn':e.min()-10,'syr':np.percentile(e[40:321,40:321],1)-25,'egy':12}.get(k,np.percentile(e[40:321,40:321],1)-20)
    L=T@np.array([.3,.59,.11],np.float32);t2=nd.zoom(T,((G+1)/2048,(G+1)/2048,1),order=1);l2=t2@np.array([.3,.59,.11])
    h=(e-base)*vf
    if sea:
        water=(t2[...,2]>t2[...,0]+12)&(e<12);water=nd.binary_opening(water,iterations=1);
        if k=='isr' and os.path.exists('tlv_side.json'):   # the true coastline of the city, from OpenStreetMap
            from PIL import ImageDraw
            q=json.load(open('tlv_side.json'))['sea'];I=Image.new('L',(2000,2000));ImageDraw.Draw(I).polygon([((x+10000)/10,(z+10000)/10) for x,z in q],fill=255);I=np.asarray(I)>0;X,Z=np.meshgrid(g,g);loc=(abs(X)<9000)&(abs(Z)<6800);v=I[np.clip((Z+10000)/10,0,1999).astype(int),np.clip((X+10000)/10,0,1999).astype(int)];water=np.where(loc,v,water)
        h=np.where(water,-18.,np.maximum(h,3.))
    if not sea: h=np.maximum(h,3.)
    if k=='egy':   # the Nile: found in the full picture, then cut to the water level
        rv=ss(4,14,T[...,2]-T[...,0])*ss(4,14,T[...,1]-T[...,0])*(1-ss(95,125,L))*ss(-14,-4,T[...,2]-T[...,1]);w=nd.zoom(nd.gaussian_filter(rv,2.2),(G+1)/2048,order=1)[:G+1,:G+1]
        lab,n=nd.label(nd.binary_dilation((w>.38)&(e<45),iterations=2));big=np.argmax(np.bincount(lab.ravel())[1:])+1;w=np.where(lab==big,w,0);print('nile',(w>.38).mean());w=nd.gaussian_filter(w,.5);h=np.maximum(h,7)*(1-ss(.1,.5,w))-13*ss(.1,.5,w)
    # restore ground the camera saturated, from the real relief
    gy,gx=np.gradient(nd.gaussian_filter(e,.7),g,g);hs=np.clip(.5+(gx*.8+gy*.35)*1.6,0,1);hs=nd.zoom(hs,2048/(G+1),order=1)[:2048,:2048]
    if hs.shape!=(2048,2048): hs=np.pad(hs,((0,2048-hs.shape[0]),(0,2048-hs.shape[1])),mode='edge')
    w=ss(185,238,L)[...,None]*(.9 if k in('egy',) else .55)
    det=np.clip((L-nd.gaussian_filter(L,14))/40,-1,1)[...,None]
    sand=np.array([206,172,124],np.float32)*(.70+.6*hs[...,None])*(1+.12*det)
    T=T*(1-w)+sand*w
    T=255*np.clip(T/255*gain,0,1)**gam
    # calm the orange cast of dry land
    lk=ss(6,22,T[...,2]-T[...,0])*ss(6,22,T[...,1]-T[...,0])*(1-ss(110,140,L))*(k!='nkr');T=T*(1-lk[...,None]*.8)+np.array([22,58,66],np.float32)*lk[...,None]*.8
    if k=='nkr': T=T*np.array([1.32,1.1,.86],np.float32)+8
    m=(T@np.array([.3,.59,.11],np.float32))[...,None];T=m+(T-m)*{'syr':.6,'egy':.95}.get(k,.86)
    Image.fromarray(np.clip(T,0,255).astype(np.uint8)).save(OUT+k+'.webp',quality=74,method=5)
    sl=np.hypot(*np.gradient(h,g,g));veg=(t2[...,1]>t2[...,0]*.985)&(t2[...,1]>t2[...,2]*1.05)&(l2<105)&(h>4)
    lake=(k!='egy')&(t2[...,2]>t2[...,0]+10)&(t2[...,1]>t2[...,0]+10)&(sl<.12)&(l2<120);lake=nd.binary_dilation(nd.binary_opening(lake,iterations=2),iterations=2)
    salt=(l2>205)&(np.ptp(t2,axis=-1)<38)&(sl<.05)&(h>4) if k in('irn','syr') else np.zeros_like(veg)
    mask=np.where(salt,3,np.where(lake,4,np.where(veg,1,0))).astype(np.uint8)
    q=np.round(h/Q).astype(np.int32);d=np.diff(q,axis=1,prepend=0);zz=((d<<1)^(d>>31)).astype(np.uint32)&0xffff
    b=lambda a:base64.b64encode(a.astype(np.uint8).tobytes()).decode()
    json.dump({'n':G+1,'q':Q,'lo':b(zz&255),'hi':b(zz>>8),'mask':b(mask)},open(OUT+k+'.json','w'))
    np.savez(k+'_h.npz',h=h,g=g,m=mask);print(k,'h',h.min().round(),np.median(h).round(),h.max().round(),'veg',veg.mean().round(3),'salt',salt.mean().round(4),{f:os.path.getsize(OUT+f)//1024 for f in os.listdir(OUT) if f.startswith(k)})
if __name__=='__main__':
    for k in sys.argv[1:]: run(k)
