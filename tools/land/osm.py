import osmium,json,time
S,N,W,E=32.030,32.120,34.740,34.835
t=time.time()
class H(osmium.SimpleHandler):
    def __init__(s):super().__init__();s.b=[];s.r=[];s.g=[];s.c=[]
    def ring(s,ns):
        p=[(round(n.lon,6),round(n.lat,6)) for n in ns if n.location.valid()];return p
    def inb(s,p):return p and S<p[0][1]<N and W<p[0][0]<E
    def area(s,a):
        t=a.tags
        k=None
        if 'building' in t or 'building:part' in t:k='b'
        elif t.get('leisure') in('park','garden','pitch','playground','marina','swimming_pool','track') or t.get('landuse') in('grass','forest','recreation_ground','cemetery','construction','railway','orchard','farmland') or t.get('natural') in('beach','water','wood','scrub','sand','grassland') or t.get('place')=='square' or t.get('amenity') in('parking','fountain') or t.get('man_made') in('pier','breakwater','groyne') or t.get('highway') in('pedestrian','footway') or t.get('waterway')=='riverbank':k='g'
        if not k:return
        for o in a.outer_rings():
            p=s.ring(o)
            if not s.inb(p):continue
            d=dict((q.k,q.v) for q in t if q.k in('building','building:part','height','min_height','building:levels','building:min_level','name','name:en','roof:shape','roof:height','building:material','building:colour','leisure','landuse','natural','place','amenity','man_made','highway','tourism','shop'));d['p']=p
            i=[s.ring(r) for r in a.inner_rings(o)]
            if i:d['i']=i
            (s.b if k=='b' else s.g).append(d)
    def way(s,w):
        t=w.tags
        if 'highway' in t or t.get('railway') in('rail','light_rail','subway') or t.get('natural')=='coastline' or t.get('man_made') in('pier','breakwater','groyne') or t.get('waterway') in('river','stream'):
            p=[(round(n.lon,6),round(n.lat,6)) for n in w.nodes if n.location.valid()]
            if any(S<y<N and W<x<E for x,y in p):s.r.append(dict(p=p,**{k:t[k] for k in('highway','railway','natural','man_made','waterway','name','name:en','lanes','bridge','tunnel','oneway','width','layer') if k in t}))
h=H();h.apply_file('il.pbf',locations=True,idx='flex_mem')
json.dump(dict(b=h.b,g=h.g,r=h.r),open('tlv.json','w'),ensure_ascii=False);print(len(h.b),len(h.g),len(h.r),round(time.time()-t))
B=h.b;print('height',sum('height' in x for x in B),'levels',sum('building:levels' in x for x in B),'parts',sum('building:part' in x for x in B))
for q in('עזריאלי','דיזנגוף','מגדל שלום','הבימה','כיכר','קריה','המדינה','רוטשילד','Azrieli','Dizengoff','Shalom','Moshe Aviv','Sarona','מוזיאון','הילטון','אופרה'):
    for x in B:
        if q in x.get('name','')+x.get('name:en',''):print(q,'|',x.get('name'),x.get('height'),x.get('building:levels'),len(x['p']),x['p'][0])
