import osmium as o,sys,json,pickle
from shapely.geometry import LineString, mapping
from shapely.ops import polygonize
src=sys.argv[1] if len(sys.argv)>1 else 'region.pbf'
ids=[4202978,11951583,13626194,14059788,15417497,21601065]
rels=[(r.id,dict(r.tags),[m.ref for m in r.members if m.type=='w' and m.role!='inner']) for r in o.FileProcessor(src,o.osm.RELATION).with_filter(o.filter.IdFilter(ids))]
members=set(m for _,_,rows in rels for m in rows)
ways={w.id:[n.ref for n in w.nodes] for w in o.FileProcessor(src,o.osm.WAY).with_filter(o.filter.IdFilter(members))}
nodes={n.id:(round((n.location.lon-36.8231185)*111290,1),round((-1.2886893-n.location.lat)*110574,1)) for n in o.FileProcessor(src,o.osm.NODE).with_filter(o.filter.IdFilter(set(x for l in ways.values() for x in l)))}
out=open('parks.pickle','wb')
for k,t,ids in rels:
 for p in polygonize([LineString([nodes[n] for n in ways[i]]) for i in ids]):
  print(k,t['name'],round(p.area),p.bounds)
  pickle.dump(('urban' if k==11951583 else 'green',-k,t,list(p.simplify(3).exterior.coords)),out)
