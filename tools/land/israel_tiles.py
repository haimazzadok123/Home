import math,sys,os,json,urllib.request,numpy as np
from concurrent.futures import ThreadPoolExecutor
G=360;LA,LO,SC=32.42,35.05,4.0;KX=111320*math.cos(math.radians(LA))
def axis(full,c,e):   # even in the middle, stretching to the horizon at the edges
    n=(G-c)//2;m=np.linspace(-full,full,c+1);st=2*full/c;q=np.arange(1,n+1);k=(e-full-st*n)/n**3;o=full+st*q+k*q**3;return np.r_[-o[::-1],m,o]
gx=axis(16000,316,42000);gz=axis(26500,340,52000)
def ll(X,Z):return LA+Z*SC/111320,LO-X*SC/KX
def pix(X,Z,z):
    la,lo=ll(X,Z);n=256*2**z;return (lo+180)/360*n,(1-np.arcsinh(np.tan(np.radians(la)))/math.pi)/2*n
def boxt(x,zz,z):
    a,b=pix(np.array([x,-x]),np.array([zz,-zz]),z);return int(a.min()//256),int(b.min()//256),int(a.max()//256),int(b.max()//256)
SETS=[('h',10,16500,27000),('h',8,42000,52000),('s',12,16500,27000),('s',9,42000,52000)]
def get(j):
    u,f=j
    if os.path.exists(f) and os.path.getsize(f)>200:return
    for i in range(4):
        try:open(f,'wb').write(urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'Mozilla/5.0'}),timeout=25).read());return
        except Exception as e:err=e
    print('fail',u,err)
if __name__=='__main__':
    J=[]
    for k,z,x,zz in SETS:
        a,b,c,d=boxt(x,zz,z)
        for i in range(a,c+1):
            for j in range(b,d+1):J.append((f'https://elevation-tiles-prod.s3.amazonaws.com/terrarium/{z}/{i}/{j}.png' if k=='h' else f'https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{j}/{i}.jpg',f't/{k}_{z}_{i}_{j}'))
    print(len(J))
    with ThreadPoolExecutor(14) as e:list(e.map(get,J))
    print('done')
