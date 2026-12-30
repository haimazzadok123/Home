"""A real city from OpenStreetMap (ODbL): building shapes and heights, a painted ground picture and facades cut from photographs.
Input: tlv.json (ext.py), photo folder. Output in ../sky-force-site/game/land/: tlv.bin, tlv.webp (ground), tlvf.webp (facades)."""
import json,math,struct,sys,os,hashlib,numpy as np
from PIL import Image,ImageDraw,ImageFilter
from shapely.geometry import Polygon,LineString,Point,box as sbox
from shapely.strtree import STRtree
from shapely.ops import unary_union
SRC=sys.argv[1];OUT='../sky-force-site/game/land/'
LA,LO=32.075,34.8105;KX=111320*math.cos(math.radians(LA));KZ=111320
g=lambda p:((LO-p[0])*KX,(p[1]-LA)*KZ)           # game x is west, z is north
D=json.load(open(SRC));h01=lambda *a:int(hashlib.md5(repr(a).encode()).hexdigest()[:8],16)/2**32
num=lambda v:float(''.join(c for c in v.split(';')[0].replace(',','.') if c in '0123456789.') or 0) if v else 0
# ---- ground picture: x from X1 (west, left) to X0, z from Z1 (north, top) to Z0
X0,X1,Z0,Z1=-400,5600,-4000,4000;PX=.5*1.0;W,H=3072,4096;sx=(X1-X0)/W;sz=(Z1-Z0)/H
P=lambda q:[((X1-x)/sx,(Z1-z)/sz) for x,z in q]
im=Image.new('RGB',(W,H),(176,170,158));d=ImageDraw.Draw(im,'RGBA');rng=np.random.default_rng(3)
poly=lambda q,c,**k:len(q)>2 and d.polygon(P(q),fill=c,**k)
def kind(t):
    n=t.get('natural');l=t.get('leisure');u=t.get('landuse')
    return 'sand' if n in('beach','sand') else 'water' if n=='water' or t.get('waterway') else 'sport' if l in('pitch','track') else 'pool' if l=='swimming_pool' else 'green' if l in('park','garden','playground') or u in('grass','forest','recreation_ground','cemetery','orchard') or n in('wood','scrub','grassland') else 'field' if u=='farmland' else 'dirt' if u in('construction','railway') else 'stone' if t.get('man_made') else 'park' if t.get('amenity')=='parking' else 'plaza'
C=dict(sand=(222,201,160),water=(70,104,112),sport=(96,128,82),pool=(88,170,196),green=(104,122,76),field=(150,138,96),dirt=(176,156,126),stone=(150,142,130),park=(132,130,126),plaza=(196,188,176))
# coast: everything west of the coastline is sea
coast=[[g(p) for p in w['p']] for w in D['r'] if w.get('natural')=='coastline']
from shapely.ops import linemerge
cl=linemerge([LineString(c) for c in coast]);cl=max(cl.geoms,key=lambda q:q.length) if cl.geom_type!='LineString' else cl
cp=list(cl.coords);cp=cp if cp[0][1]>cp[-1][1] else cp[::-1];sea=Polygon(cp+[(20000,cp[-1][1]),(20000,cp[0][1])]).buffer(0);print('coast z',cp[0][1],cp[-1][1],'x',min(c[0] for c in cp),max(c[0] for c in cp))
order=['field','dirt','green','plaza','park','sand','sport','stone','water','pool']
G=[(kind(t),t) for t in D['g']]
for k in order:
    for q,t in G:
        if q==k:poly([g(p) for p in t['p']],C[k])
S=sea if sea.geom_type=='Polygon' else max(sea.geoms,key=lambda q:q.area);poly(list(S.exterior.coords),(60,112,128))
for t in D['g']:
    if t.get('man_made') or t.get('natural')=='beach':poly([g(p) for p in t['p']],C[kind(t)])
WD=dict(motorway=26,trunk=24,primary=19,secondary=16,tertiary=12,residential=9,unclassified=9,living_street=7,pedestrian=8,motorway_link=9,trunk_link=9,primary_link=8,secondary_link=7,service=4.5,footway=2.4,cycleway=2.6,path=2,steps=2.5)
R=[w for w in D['r'] if w.get('highway') in WD and w.get('tunnel')!='yes']
width=lambda w:max(WD[w['highway']]*(.62 if w.get('oneway')=='yes' and w['highway'] in('motorway','trunk','primary','secondary') else 1),num(w.get('lanes'))*3.3)
def stroke(w,extra,c):d.line(P([g(p) for p in w['p']]),fill=c,width=max(1,round((width(w)+extra)/((sx+sz)/2))),joint='curve')
soft=('footway','cycleway','path','steps','pedestrian')
for w in R:
    if w['highway'] in soft:stroke(w,0,(198,190,176))
for w in R:
    if w['highway'] not in soft:stroke(w,5,(188,182,172))
for w in sorted((w for w in R if w['highway'] not in soft),key=lambda w:WD[w['highway']]):stroke(w,0,(88,89,92) if WD[w['highway']]>11 else (104,104,105))
for w in D['r']:
    if w.get('railway') in('rail','light_rail') and w.get('tunnel')!='yes':d.line(P([g(p) for p in w['p']]),fill=(120,104,90),width=3);d.line(P([g(p) for p in w['p']]),fill=(168,166,164),width=1)
for w in R:   # lane marks on the wide roads
    if width(w)>=9 and w['highway'] not in soft:
        L=LineString([g(p) for p in w['p']]);n=int(L.length//13)
        for i in range(n):
            a,b=L.interpolate(i*13),L.interpolate(i*13+6);d.line(P([(a.x,a.y),(b.x,b.y)]),fill=(214,212,204,170),width=1)
# cars at the kerbs and on the big roads
for w in R:
    if w['highway'] in soft or w['highway']=='service':continue
    L=LineString([g(p) for p in w['p']]);big=WD[w['highway']]>12;s=rnd=0;st=9 if not big else 22
    for i in range(int(L.length//st)):
        if rng.random()<(.45 if not big else .5):continue
        a=L.interpolate(i*st+rng.random()*3);b=L.interpolate(i*st+4.6);dx,dz=b.x-a.x,b.y-a.y;l=math.hypot(dx,dz)
        if l<.5:continue
        o=(width(w)/2-1.3)*(1 if rng.random()<.5 else -1)*(1 if not big else rng.random());nx,nz=-dz/l*o,dx/l*o;d.line(P([(a.x+nx,a.y+nz),(a.x+nx+dx/l*4.4,a.y+nz+dz/l*4.4)]),fill=[(232,232,230),(200,202,204),(60,62,66),(120,124,130),(150,40,36),(50,70,110)][int(rng.random()**1.6*6)],width=1)
# ---- buildings
B=[]
for t in D['b']:
    q=[g(p) for p in t['p']]
    try:s=Polygon(q).buffer(0)
    except Exception:continue
    if s.geom_type!='Polygon':s=max(s.geoms,key=lambda q:q.area) if s.geom_type=='MultiPolygon' and len(s.geoms) else None
    if s is None or s.area<34:continue
    B.append((t,s))
tree=STRtree([s for _,s in B]);skip=set()
for i,(t,s) in enumerate(B):
    if 'building' in t and 'building:part' not in t:
        parts=[j for j in tree.query(s) if j!=i and 'building:part' in B[j][0] and 'building' not in B[j][0] and s.buffer(1).contains(B[j][1].centroid)]
        if parts and unary_union([B[j][1] for j in parts]).area>.55*s.area:skip.add(i)
def height(t,s):
    h=num(t.get('height')) or num(t.get('building:levels'))*3.35+(1.5 if num(t.get('building:levels')) else 0);b=num(t.get('min_height')) or num(t.get('building:min_level'))*3.35
    if 'עזריאלי' in t.get('name','') and h>100:h=max(h,150)
    if not h:
        k=t.get('building','yes');c=s.centroid;r=h01(round(c.x),round(c.y));north=c.y>600
        h=3.5 if s.area<60 or k in('garage','shed','roof','kiosk','hut') else (9 if s.area>2500 else 11+r*6.5+(2.5 if north else 0)) if k not in('industrial','warehouse','school','synagogue') else 8+r*3
    return max(h,b+2.5),b
F=['azt','azr','gold','cyan','shalom','white','plaster','bal'];FI={k:i for i,k in enumerate(F)}
def face(t,s,h):
    n=t.get('name','')+t.get('name:en','');c=s.centroid;r=h01('f',round(c.x),round(c.y))
    if 'עזריאלי עגול' in n:return 'azr'
    if 'עזריאלי משולש' in n or 'עזריאלי מרובע' in n:return 'azt'
    if 'מגדל שלום' in n:return 'shalom'
    if 'Town' in n or 'TOWN' in n:return 'gold'
    if h>58:return ['gold','gold','bal','azt','gold','white','cyan','shalom','white','azr'][int(r*10)]
    if h>30:return ['white','bal','gold','plaster','plaster','shalom'][int(r*6)]
    return 'plaster' if r<.93 else 'white'
TINT=[(242,238,228),(232,222,204),(224,210,188),(236,232,226),(214,200,180),(228,216,196),(246,242,236),(206,196,184),(226,204,180),(238,226,206)]
out=[];tops=[];n=0;walls=0
for i,(t,s) in enumerate(B):
    if i in skip:continue
    h,b=height(t,s);c=s.centroid
    if not(-5200<c.y<5200 and -2400<c.x<5600):continue
    s2=s.simplify(.9 if h<40 else .4);q=list(s2.exterior.coords)[:-1]
    if len(q)<3:continue
    if Polygon(q).exterior.is_ccw:q=q[::-1]
    if len(q)>250:q=q[::len(q)//200+1]
    f=face(t,s,h);r=h01('t',round(c.x),round(c.y));ti=int(r*len(TINT))
    out.append((h,b,FI[f],ti,q));walls+=len(q);n+=1
    if h>70:tops.append((round(c.x),round(c.y),round(math.sqrt(s.area)*.55),round(h)))
    poly(q,tuple(int(v*.78) for v in TINT[ti]))      # the roof is also in the picture, for the far view
print('buildings',n,'walls',walls,'tall',len(tops),'skipped outlines',len(skip))
bio=bytearray(struct.pack('<4sI',b'CTY1',n))
for h,b,f,ti,q in out:
    bio+=struct.pack('<BBHHB',len(q),f,round(h*10),round(b*10),ti)
    for x,z in q:bio+=struct.pack('<hh',round(x*4),round(z*4))
open(OUT+'tlv.bin','wb').write(bytes(bio))
# trees: along the smaller streets and in the parks
T=[];ST=STRtree([s for _,s in B])
def free(x,z):
    p=Point(x,z);return not any(B[j][1].contains(p) for j in ST.query(p))
for w in R:
    if w['highway'] in('residential','tertiary','secondary','living_street','pedestrian','primary'):
        L=LineString([g(p) for p in w['p']])
        for k in range(int(L.length//17)):
            if rng.random()<.42:continue
            a,b=L.interpolate(k*17),L.interpolate(k*17+2);l=math.hypot(b.x-a.x,b.y-a.y)
            if l<.5:continue
            o=(width(w)/2+2.2)*(1 if rng.random()<.5 else -1);x,z=a.x-(b.y-a.y)/l*o,a.y+(b.x-a.x)/l*o
            if -4000<z<4200 and x>-800 and free(x,z) and not S.contains(Point(x,z)):T.append((x,z,2.6+rng.random()*2.4))
for k,t in G:
    if k=='green':
        s=Polygon([g(p) for p in t['p']]).buffer(0)
        if s.area<200:continue
        a,b,c,e=s.bounds
        for _ in range(int(min(500,s.area/170))):
            x,z=a+rng.random()*(c-a),b+rng.random()*(e-b)
            if -4000<z<4200 and x>-800 and s.contains(Point(x,z)):T.append((x,z,2.8+rng.random()*3))
rng.shuffle(T);print('trees',len(T))
for x,z,r in T:
    q=P([(x,z)])[0];e=r/sx;d.ellipse((q[0]-e,q[1]-e,q[0]+e,q[1]+e),fill=(74+int(rng.random()*24),96+int(rng.random()*20),56,235))
T=[q for q in T if q[0]>300 and -3000<q[1]<3300][:12000];open(OUT+'tlv.bin','ab').write(struct.pack('<4sI',b'TREE',len(T))+b''.join(struct.pack('<hhB',round(x*4),round(z*4),round(r*20)) for x,z,r in T))
a=np.asarray(im).astype(np.float32);nz=np.asarray(Image.fromarray((rng.random((H//4,W//4))*255).astype(np.uint8)).resize((W,H),Image.BICUBIC)).astype(np.float32)/255-.5;a=a*(1+nz[...,None]*.09)+rng.normal(0,2.2,a.shape[:2])[...,None]
Image.fromarray(a.clip(0,255).astype(np.uint8)).save(OUT+'tlv.webp',quality=70,method=5)
json.dump(dict(sea=[[round(x),round(z)] for x,z in S.simplify(6).exterior.coords],tall=tops),open('tlv_side.json','w'))
print({f:os.path.getsize(OUT+f)//1024 for f in('tlv.bin','tlv.webp')})
