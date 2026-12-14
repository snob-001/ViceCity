import osmium as o,sys,collections
from shapely.ops import polygonize,linemerge
from shapely.geometry import LineString, mapping
import json
p=sys.argv[1] if len(sys.argv)>1 else 'region.pbf'
rels=[(r.id,dict(r.tags),[m.ref for m in r.members if m.type=='w' and m.role!='inner']) for r in o.FileProcessor(p,o.osm.RELATION).with_filter(o.filter.TagFilter(('boundary','administrative'))) if 'nairobi' in r.tags.get('name','').lower() or r.tags.get('ISO3166-2')=='KE-30']
for k,t,ways in rels: print(k,t.get('name'),t.get('admin_level'),len(ways))
members=max((w for k,t,w in rels if t.get('admin_level')=='4'),key=len)
ids=[[n.ref for n in w.nodes] for w in o.FileProcessor(p,o.osm.WAY).with_filter(o.filter.IdFilter(members))]
nodes={n.id:(n.location.lon,n.location.lat) for n in o.FileProcessor(p,o.osm.NODE).with_filter(o.filter.IdFilter(set(x for l in ids for x in l)))}
boundary=max(polygonize([LineString([nodes[n] for n in line]) for line in ids]),key=lambda p:p.area)
print(boundary.bounds,boundary.area*111290*110574/1000000)
print([((x-36.8231185)*111290,(-1.2886893-y)*110574) for x,y in zip(boundary.bounds[0::2],boundary.bounds[1::2])])
json.dump(mapping(boundary),open('boundary.json','w'))
