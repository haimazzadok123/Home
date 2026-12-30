import json,math,base64,os,struct,sys,numpy as np
from PIL import Image,ImageDraw
from scipy import ndimage as nd
from israel_tiles import *
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../sky-force-site/game/land/');Q=.5
def mos(k,z,x,zz):
    a,b,c,d=boxt(x,zz,z);W=np.zeros(((d-b+1)*256,(c-a+1)*256,3),np.uint8)
    for i in range(a,c+1):
        for j in range(b,d+1):W[(j-b)*256:(j-b+1)*256,(i-a)*256:(i-a+1)*256]=np.asarray(Image.open(f't/{k}_{z}_{i}_{j}').convert('RGB'))
    return W,a*256,b*256
def samp(M,ox,oy,X,Z,z):
    px,py=pix(X,Z,z);c=[np.clip(py-oy-.5,0,M.shape[0]-1),np.clip(px-ox-.5,0,M.shape[1]-1)]
    return nd.map_coordinates(M,c,order=1) if M.ndim==2 else np.stack([nd.map_coordinates(M[...,i].astype(np.float32),c,order=1) for i in range(3)],-1)
X,Z=np.meshgrid(gx,gz);inn=(abs(X)<16200)&(abs(Z)<26700)
el=lambda M:M[...,0]*256.+M[...,1]+M[...,2]/256.-32768
M,o,p=mos('h',8,42000,52000);e=samp(el(M),o,p,X,Z,8);M,o,p=mos('h',10,16500,27000);E=samp(nd.gaussian_filter(el(M),.8),o,p,X,Z,10);e=np.where(inn,E,e)
print('elev',e.min(),e.max())
# picture on the grid's own axes
W,H=3072,4096;ti=(np.arange(W)+.5)/W*G;tj=(np.arange(H)+.5)/H*G;ax=np.interp(ti,np.arange(G+1),gx).astype(np.float32);az=np.interp(tj,np.arange(G+1),gz).astype(np.float32)
TX,TZ=np.meshgrid(ax,az);M,o,p=mos('s',9,42000,52000);T=samp(M,o,p,TX,TZ,9);M,o,p=mos('s',12,16500,27000);T2=samp(M,o,p,TX,TZ,12);m=np.clip(np.minimum((16400-abs(TX))/500,(26900-abs(TZ))/500),0,1)[...,None];T=T*(1-m)+T2*m;del T2,M
T=255*np.clip(T/255*np.array([1.0,1.04,1.06],np.float32),0,1)**.95;L=(T@np.array([.3,.59,.11],np.float32))[...,None];T=L+(T-L)*.95
# sea: from the coastline (OSM), elsewhere from the relief and colour
D=json.load(open('ilx.json'));g2=lambda q:((LO-q[0])*KX/SC,(q[1]-LA)*111320/SC)
from shapely.geometry import LineString,Polygon,Point
from shapely.ops import linemerge
cl=linemerge([LineString([g2(q) for q in l]) for l in D['l'] if len(l)>1]);cl=max(cl.geoms,key=lambda q:q.length) if cl.geom_type!='LineString' else cl
cp=list(cl.coords);cp=cp if cp[0][1]<cp[-1][1] else cp[::-1];print('coast',cp[0],cp[-1],len(cp))
I=Image.new('L',(3600,5400));poly=cp+[(80000,cp[-1][1]),(80000,cp[0][1])];ImageDraw.Draw(I).polygon([((x+18000)/10,(z+27000)/10) for x,z in poly],fill=255);I=np.asarray(I)>0
sea=I[np.clip((Z+27000)/10,0,5399).astype(int),np.clip((X+18000)/10,0,3599).astype(int)]
top,bot=max(cp[0][1],cp[-1][1]),min(cp[0][1],cp[-1][1]);far=(Z>top-50)|(Z<bot+50)|(X>18000);sea=np.where(far,(e<=0.5)&(X>-3000),sea)
t3=nd.zoom(T,((G+1)/H,(G+1)/W,1),order=1)[:G+1,:G+1];blue=(t3[...,2]>t3[...,0]+14)
lake=(blue&(e<-195)&(X<-6000));lake=nd.binary_opening(lake)   # Kinneret, Dead Sea
h=np.maximum(e,0)*.25*1.9+3;h=np.where(e<0,3+np.maximum(e+20,-1)*0,h);sh=nd.distance_transform_edt(~(sea|lake));h=np.where(sea|lake,-14,h);print('sea',sea.mean(),'lake',lake.sum(),'h',h.max())
# fade the picture's own sea to the water plane colour is not needed: it is below the water
rng=np.random.default_rng(1);Image.fromarray(np.clip(T,0,255).astype(np.uint8)).save(OUT+'il.webp',quality=66,method=4)
l3=t3@np.array([.3,.59,.11]);veg=(t3[...,1]>t3[...,0]*.985)&(t3[...,1]>t3[...,2]*1.05)&(l3<105)&(h>4);mask=np.where(lake,4,np.where(veg,1,0))
q=np.round(h/Q).astype(np.int32);d=np.diff(q,axis=1,prepend=0);zz=((d<<1)^(d>>31)).astype(np.uint32)&0xffff;b=lambda a:base64.b64encode(a.astype(np.uint8).tobytes()).decode()
f32=lambda a:base64.b64encode(a.astype('<f4').tobytes()).decode()
# chimneys of the power stations (real places and heights), game metres
ch=[[round(v,1) for v in g2(c)]+[float(c[2])] for c in D['c'] if str(c[2]).isdigit() and float(c[2])>=140]
sc=LineString(cp).simplify(60);coast=[[round(x),round(z)] for x,z in sc.coords]
json.dump({'n':G+1,'q':Q,'lo':b(zz&255),'hi':b(zz>>8),'mask':b(mask),'gx':f32(gx),'gz':f32(gz),'ch':ch,'coast':coast},open(OUT+'il.json','w'))
# buildings: 8 bytes each, in squares of 1500 game metres, the largest first inside a square
B=np.load('ilb.npy');x=(LO-B[:,0])*KX/SC;z=(B[:,1]-LA)*111320/SC;w,dd,an,hh,A=B[:,2],B[:,3],B[:,4],B[:,5],B[:,6]
keep=((A>=float(sys.argv[1]))|(hh>=22))&(abs(x)<16000)&(abs(z)<26500);x,z,w,dd,an,hh,A=[v[keep] for v in(x,z,w,dd,an,hh,A)]
r=np.random.default_rng(7).random(len(x));hh=np.where(hh<=0,np.where(A>1800,8.5,8+r*9),np.minimum(hh,300));k=np.where(hh>55,1.7,1.12)
an=np.mod(math.pi-an,math.pi)   # east becomes minus x
cx=((x+16500)//1500).astype(int);cz=((z+27000)//1500).astype(int);c=cz*22+cx;o=np.lexsort((-(A*(1+hh/20)),c))
u8=lambda v:np.clip(np.round(v),1,255).astype(np.uint8)
rec=np.zeros(len(x),dtype=[('x','<i2'),('z','<i2'),('w','u1'),('d','u1'),('a','u1'),('h','u1')]);rec['x']=np.round(x);rec['z']=np.round(z);rec['w']=u8(w*k/SC/.75);rec['d']=u8(dd*k/SC/.75);rec['a']=np.clip(an/math.pi*256,0,255).astype(np.uint8);rec['h']=u8(hh*.5/.6)
u,n=np.unique(c[o],return_counts=True);open(OUT+'il.bin','wb').write(b'ILB1'+struct.pack('<I',len(u))+b''.join(struct.pack('<HH',int(i),int(j)) for i,j in zip(u,n))+rec[o].tobytes())
print('buildings',len(x),'chunks',len(u),'max',n.max(),{f:os.path.getsize(OUT+f)//1024 for f in('il.json','il.webp','il.bin')},ch)
