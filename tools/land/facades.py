"""Facade tiles cut out of the photographs of Daniel Rosehill (Tel Aviv Urban Photography Dataset, CC BY 4.0), straightened by hand-picked corners.
Usage: python3 facades.py <photo folder>"""
import sys,numpy as np
from PIL import Image,ImageDraw,ImageFilter
SRC=sys.argv[1];OUT='../sky-force-site/game/land/tlvf.webp';N=512
Q={'azt':('091',[(48.6,8.2),(80.5,10.4),(88.5,30),(49.3,32)],None),'azr':('091',[(20.5,22.5),(35.5,22.5),(35.8,56),(19.5,56)],None),
'gold':('110',[(29,33),(70,33),(77,59),(28.3,59)],None),'cyan':('040',[(33.5,22),(47.5,22),(48.5,52),(29.5,52)],None),
'shalom':('062',[(31.5,24),(46.5,28),(47,66),(31.2,70)],(0.06,.06,1,.48)),'white':('070',[(53,54),(66.5,49.5),(66.5,97),(53,97)],(0.01,.25,.97,.755)),
'plaster':None,'bal':('115',[(50,42),(66,40),(66.5,66),(49,68)],(0,.12,.83,.90))}
def rect(f,q,crop):
    im=Image.open(f'{SRC}/telaviv_{f}.webp').convert('RGB');w,h=im.size;s=[(x*w/100,y*h/100) for x,y in q];M=N*2;d=[(0,0),(M,0),(M,M),(0,M)];A=[]
    for(x,y),(u,v) in zip(d,s):A+=[[x,y,1,0,0,0,-u*x,-u*y],[0,0,0,x,y,1,-v*x,-v*y]]
    c=np.linalg.solve(np.array(A,float),np.array([t for p in s for t in p],float));o=im.transform((M,M),Image.PERSPECTIVE,tuple(c),Image.BICUBIC)
    if crop:o=o.crop(tuple(int(v*M) for v in crop))
    return o.resize((N,N),Image.LANCZOS)
def flat(a):   # take out the slow light changes, so that the tile repeats without patches
    a=np.asarray(a).astype(np.float32);b=np.asarray(Image.fromarray(a.astype(np.uint8)).filter(ImageFilter.GaussianBlur(90))).astype(np.float32);m=a.mean((0,1));a=a*(m/np.maximum(b,8))**.75
    f=np.clip(np.minimum(np.arange(N),np.arange(N)[::-1])/26,0,1)
    for ax in(0,1):   # blend the edges into each other
        s=np.roll(a,N//2,ax);k=f[:,None,None] if ax==0 else f[None,:,None];a=a*(.5+.5*k)+np.flip(a,ax)*(.5-.5*k)
    return a.clip(0,255).astype(np.uint8)
def plaster():     # the common house: four floors, plastered, balconies with shutters. Drawn; the rest are photographs
    rng=np.random.default_rng(5);im=Image.new('RGB',(N*2,N*2),(226,218,204));d=ImageDraw.Draw(im);F=4;fh=N*2//F
    for f in range(F):
        y=f*fh
        for c in range(4):
            x=c*N//2;k=(c+f*0)%4
            if k in(0,2):    # balcony with a slab, a rail and dark glass behind it
                d.rectangle((x+14,y+38,x+N//2-14,y+188),fill=(82,84,84));d.rectangle((x+14,y+38,x+N//2-14,y+62),fill=(52,53,54))
                if rng.random()<.6:
                    w=int(rng.integers(70,150));sx0=x+14+int(rng.integers(0,70));d.rectangle((sx0,y+44,sx0+w,y+150),fill=(206,200,188))
                    for q in range(y+48,y+150,8):d.line((sx0,q,sx0+w,q),fill=(168,162,150),width=2)
                else:
                    for q in(60,128,190):d.line((x+q,y+44,x+q,y+150),fill=(196,198,196),width=5)
                d.rectangle((x+6,y+146,x+N//2-6,y+206),fill=(214,206,192));d.rectangle((x+6,y+200,x+N//2-6,y+212),fill=(150,144,134))
            else:
                for q in(34,146):
                    d.rectangle((x+q,y+60,x+q+76,y+152),fill=(232,230,224));d.rectangle((x+q+6,y+66,x+q+70,y+146),fill=(72,80,86))
                    if rng.random()<.5:
                        e=int(rng.integers(20,74));d.rectangle((x+q+6,y+66,x+q+70,y+66+e),fill=(188,184,174))
                        for z in range(y+68,y+66+e,7):d.line((x+q+6,z,x+q+70,z),fill=(150,146,138),width=2)
                    d.rectangle((x+q-3,y+152,x+q+79,y+158),fill=(176,170,158))
                if rng.random()<.6:d.rectangle((x+112,y+168,x+150,y+194),fill=(238,238,236),outline=(150,150,148),width=3)
        d.line((0,y+fh-3,N*2,y+fh-3),fill=(198,190,176),width=4)
    a=np.asarray(im.resize((N,N),Image.LANCZOS)).astype(np.float32);st=np.asarray(Image.fromarray((rng.random((40,24))*255).astype(np.uint8)).resize((N,N),Image.BICUBIC)).astype(np.float32)/255-.5
    return (a*(1+st[...,None]*.16)+rng.normal(0,3,(N,N,1))).clip(0,255).astype(np.uint8)
o=np.concatenate([plaster() if v is None else flat(rect(*v)) for v in Q.values()]);Image.fromarray(o).save(OUT,quality=80,method=6);Image.fromarray(np.concatenate(np.split(o,8),1)).resize((2048,256)).save('/tmp/claude-0/s/134353362674/scratchpad/fs.png');import os;print(o.shape,os.path.getsize(OUT)//1024)
