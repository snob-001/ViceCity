"""Extract mapped features for Nairobi from a Geofabrik Kenya OSM PBF."""
import osmium as o, sys, pickle, os, time
from collections import Counter
src=sys.argv[1] if len(sys.argv)>1 else 'region.pbf'
out=open('local.pickle','wb')
def xy(pt):return (round((pt.lon-36.8231185)*111290,1),round((-1.2886893-pt.lat)*110574,1))
kinds=Counter()
hw='motorway trunk primary secondary tertiary residential unclassified living_street service road construction track pedestrian'.split()
def tag(t):
 b=t.get('building')
 if b and b not in ('no','demolished','ruins','razed','proposed'):
  if b=='construction' or t.get('construction') and t['construction']!='no' or t.get('building:status')=='construction':return 'site'
  return 'building'
 if t.get('landuse')=='construction' or t.get('construction')=='building' or t.get('construction:building'):return 'project'
 if t.get('highway','').split('_')[0] in hw and t.get('area')!='yes':return 'road'
 if t.get('waterway') in ('river','stream','canal','drain'):return 'river'
 if t.get('railway') in ('rail','light_rail','narrow_gauge'):return 'rail'
 if t.get('aeroway') in ('runway','taxiway','apron'):return 'runway'
 if t.get('natural') in ('water','wetland') or t.get('landuse') in ('reservoir','basin'):return 'water'
 if t.get('landuse') in ('industrial','commercial','residential','retail','quarry','cemetery','military','brownfield'):return 'urban'
 if t.get('boundary') in ('national_park','protected_area') or t.get('leisure') in ('park','garden','pitch','golf_course','nature_reserve','recreation_ground','common') or t.get('landuse') in ('forest','meadow','grass','recreation_ground','farmland','village_green') or t.get('natural') in ('wood','grassland','scrub','heath'):return 'green'
 if t.get('place') and t.get('name'):return 'place'
 return None
def inside(n):
 return 36.56<n.lon<37.18 and -1.51<n.lat< -1.08
start=time.monotonic()
for n in o.FileProcessor(src,o.osm.NODE).with_filter(o.filter.KeyFilter('place')):
 if inside(n.location) and 'name' in n.tags:
  pickle.dump(('place',n.id,dict(n.tags),[xy(n.location)]),out);kinds['place']+=1
print(kinds,time.monotonic()-start,flush=True)
keys=['building','construction:building','landuse','highway','railway','waterway','natural','leisure','boundary','aeroway','place']
for w in o.FileProcessor(src,o.osm.NODE|o.osm.WAY).with_locations('sparse_mem_array').with_filter(o.filter.EntityFilter(o.osm.WAY)).with_filter(o.filter.KeyFilter(*keys)):
 if len(w.nodes)<2 or not w.nodes[0].location.valid() or not inside(w.nodes[0].location): continue
 t=dict(w.tags)
 kind=tag(t)
 if not kind: continue
 if not w.is_closed() and kind not in ('river','road','rail','runway','place'):continue
 try: coords=[xy(n.location) for n in w.nodes]
 except o.InvalidLocationError: continue
 pickle.dump((kind,w.id,t,coords),out)
 kinds[kind]+=1
 if sum(kinds.values())%100000==0:print(kinds,time.monotonic()-start,flush=True)
print(kinds,time.monotonic()-start)
