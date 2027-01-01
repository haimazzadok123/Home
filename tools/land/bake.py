import sys,json,base64,zlib,math,os,numpy as np
from PIL import Image,ImageFilter
from dl import A,box,EXT
from scipy import ndimage as nd
G=360;OUT='../sky-force-site/game/land/'
BASE={'leb':(0,.62),'syr':(0,.75),'irn':(0,.72),'egy':(0,1.0),'isr':(0,.8)}  # base set below, vertical factor
def mosaic(k,kind,z,r):
    x0,y0,x1,y1=box(k,r,z);W=np.zeros(((y1-y0+1)*256,(x1-x0+1)*256,3),np.uint8)
    for x in range(x0,x1+1):
        for y in range(y0,y1+1):
            f=f't/{kind}_{z}_{x}_{y}'
            if os.path.exists(f): W[(y-y0)*256:(y-y0+1)*256,(x-x0)*256:(x-x0+1)*256]=np.array(Image.open(f).convert('RGB'))
            else: print('missing',f)
    return W.astype(np.float32),x0*256,y0*256
def warp(u): return u*9500+u**5*13000
def pix(k,X,Z,z):   # game x is west, game z is north
    la,lo,s=A[k];lat=la+Z*s/111320;lon=lo-X*s/(111320*math.cos(math.radians(la)));n=256*2**z
    return (lon+180)/360*n,(1-np.arcsinh(np.tan(np.radians(lat)))/math.pi)/2*n
def samp(M,ox,oy,px,py,o=1): 
    c=[np.clip(py-oy-.5,0,M.shape[0]-1),np.clip(px-ox-.5,0,M.shape[1]-1)]
    return nd.map_coordinates(M,c,order=o) if M.ndim==2 else np.stack([nd.map_coordinates(M[...,i],c,order=o) for i in range(3)],-1)
def run(k):
    H,ox,oy=mosaic(k,'h',12,EXT);E=H[...,0]*256+H[...,1]+H[...,2]/256-32768
    u=np.linspace(-1,1,G+1);g=warp(u);X,Z=np.meshgrid(g,g)
    px,py=pix(k,X,Z,12);e=samp(nd.gaussian_filter(E,1.0),ox,oy,px,py)
    N=2048;v=(np.arange(N)+.5)/N*2-1;q=warp(v);TX,TZ=np.meshgrid(q,q)
    S,sx,sy=mosaic(k,'s',12,EXT);T=samp(S,sx,sy,*pix(k,TX,TZ,12))
    zi=14 if A[k][2]<1.5 else 13;S2,sx,sy=mosaic(k,'s',zi,10400);T2=samp(S2,sx,sy,*pix(k,TX,TZ,zi))
    m=np.clip((10100-np.maximum(abs(TX),abs(TZ)))/500,0,1)[...,None];T=T*(1-m)+T2*m
    return e,T,g
if __name__=='__main__':
    for k in sys.argv[1:]:
        e,T,g=run(k);np.savez_compressed(f'{k}.npz',e=e,g=g);Image.fromarray(np.clip(T,0,255).astype(np.uint8)).save(f'{k}_raw.png')
        c=e[60:301,60:301];print(k,'elev min/med/max',round(e.min()),round(np.median(c)),round(e.max()),'mean colour',T.mean((0,1)).round())
