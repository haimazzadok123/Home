import math,os,sys,io,json,subprocess,urllib.request
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
import numpy as np
# lat, lon of the map centre, real metres per game metre
A={'her':(33.415,35.86,2.0),'leb':(33.66,35.53,2.4),'syr':(35.02,36.47,2.0),'irn':(33.52,51.78,2.0),'egy':(29.70,31.27,2.0),'tur':(37.02,34.55,2.4),'irq':(32.95,44.62,2.0),'eup':(35.58,39.93,2.0),'nkr':(39.92,125.95,2.0),'isr':(32.075,34.8105,1.0)}
EXT=22500
def px(lat,lon,z):
    n=256*2**z;return (lon+180)/360*n,(1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2*n
def box(k,r,z):
    la,lo,s=A[k];d=r*s;dl=d/111320;dn=d/(111320*math.cos(math.radians(la)))
    x0,y0=px(la+dl,lo-dn,z);x1,y1=px(la-dl,lo+dn,z);return int(x0//256),int(y0//256),int(x1//256),int(y1//256)
def get(u,f):
    if os.path.exists(f) and os.path.getsize(f)>200: return
    for i in range(4):
        try:
            d=urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'Mozilla/5.0'}),timeout=25).read();open(f,'wb').write(d);return
        except Exception as e: err=e
    print('fail',u,err)
if __name__=='__main__':
    J=[]
    for k in sys.argv[1:]:
        for kind,z,r in(('h',12,EXT),('s',12,EXT),('s',14 if A[k][2]<1.5 else 13,10400)):
            x0,y0,x1,y1=box(k,r,z)
            for x in range(x0,x1+1):
                for y in range(y0,y1+1):
                    u=f'https://elevation-tiles-prod.s3.amazonaws.com/terrarium/{z}/{x}/{y}.png' if kind=='h' else f'https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg'
                    J.append((u,f't/{kind}_{z}_{x}_{y}'))
    J=list(dict.fromkeys(J));print(len(J),'tiles')
    with ThreadPoolExecutor(14) as e: list(e.map(lambda j:get(*j),J))
    print('done')
