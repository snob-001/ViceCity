"""Build the Nairobi atlas. Coordinates use local metres east and south of KICC."""
from pathlib import Path
from collections import defaultdict,Counter
from PIL import Image,ImageDraw,ImageFilter
from shapely.geometry import shape,Polygon,LineString
import shapely, math, json, gzip, sys, pickle
out=Path(sys.argv[1] if len(sys.argv)>1 else 'atlas')
out.mkdir(exist_ok=True,parents=True)
county=Polygon([((lng-36.8231185)*111290,(-1.2886893-lat)*110574) for lng,lat in shape(json.load(open('boundary.json'))).exterior.coords])
fringe=county.simplify(3).buffer(580)
shapely.prepare(fringe);shapely.prepare(county)
tiles=defaultdict(lambda:[[],[],[]]);stats=Counter();search={};green=[];lines=[];sites=[];labels=[]
def save(path,data):
 b=json.dumps(data,separators=(',',':'),ensure_ascii=False).encode()
 (out/path).write_bytes(gzip.compress(b,compresslevel=6,mtime=0) if path.endswith('.bin') else b)
def tile(x,z):return f'{math.floor(x/2000)}_{math.floor(z/2000)}'
def num(x):
 try:return float(str(x).lower().replace('m','').strip().split(';')[0])
 except:return 0
def index(name,kind,x,z,weight=1,height=0,ident=0):
 if not name or len(name)<2:return
 key=kind+name.lower().strip()
 if key in search and search[key][0]>=weight:return
 search[key]=(weight,[name,kind,round(x),round(z),height,ident])
def compact(x,z,coords):
 return [v for a,b in coords for v in (round(4*(a-x)),round(4*(b-z)))]
def bins(c):
 X,Z=zip(*c)
 for i in range(math.floor(min(X)/2000),math.floor(max(X)/2000)+1):
  for j in range(math.floor(min(Z)/2000),math.floor(max(Z)/2000)+1):yield f'{i}_{j}'
def inputs():
 for path in ['parks.pickle','local.pickle']:
  with open(path,'rb') as f:
   while True:
    try:yield pickle.load(f)
    except EOFError:break
def point(x,z):return (round((x+20000)/8),round((z+16000)/8))
# Render distant geometry once. Close views use the actual footprint and centreline tiles.
base=Image.new('RGB',(6750,4500),'#142437')
d=ImageDraw.Draw(base)
d.polygon([point(x,z) for x,z in county.exterior.coords],fill='#24384a')
hints={'UAP Old Mutual Tower':163,'Cooperative Bank House':83,'I&M Bank':98,'Reinsurance Plaza':67,'KICC Amphitheater':25,'Bima House':54,'Britam Tower':133,'Kenyatta International Convention Centre':110,'Prism Tower':133,'Times Tower':140,'City Hall Annexe':92,'National Bank Building':74,'GTC Hotel Tower':143,'GTC Office Tower':184}
ranks={'motorway':7,'trunk':6,'primary':5,'secondary':4,'tertiary':3,'residential':2,'living':2,'unclassified':2,'road':2,'construction':2,'service':1,'track':1,'pedestrian':1}
for kind,oid,t,c in inputs():
 name=t.get('name','')[:88].strip()
 x,z=c[0]
 if kind in ('building','site','project','place'):
  if len(c)>1 and c[0]==c[-1]:c=c[:-1]
  if not c:continue
  xx,zz=zip(*c)
  x=round((min(xx)+max(xx))/2);z=round((min(zz)+max(zz))/2)
  if not shapely.intersects_xy(fringe,x,z):continue
  if kind=='place':
   index(name,'Area',x,z)
   if name and t.get('place') in ('suburb','town','neighbourhood','quarter','village'):labels.append([name,x,z])
   continue
  if len(c)<3:continue
  area=(max(xx)-min(xx))*(max(zz)-min(zz))
  if area<0.75:continue
  if len(c)>12:
   simp=list(LineString(c+[c[0]]).simplify(.35).coords)[:-1]
   if len(simp)>=3:c=simp
  levels=num(t.get('building:levels'))
  tagged=num(t.get('height')) or levels*3.25
  centre= -900<x<610 and -1280<z<290
  estimate=(12+oid%31 if centre and area>390 else 7+oid%14 if area>275 and abs(x)<6000 and abs(z)<4600 else 6+oid%4 if area>230 else 4)
  height=hints.get(name,tagged or estimate)
  h=round(max(2,min(230,height)))
  if not tagged or name in hints and hints[name]!=tagged:h=-h
  typ={'building':0,'site':1,'project':2}[kind]
  if typ==2:h=0
  if typ:sites.append([x,z,h,typ,name,oid])
  index(name,'Construction' if typ else 'Building',x,z,area,h,oid)
  if shapely.intersects_xy(county,x,z):stats['inside:'+kind]+=1
  if h>0:stats['tagged']+=1
  stats[kind]+=1
  tiles[tile(x,z)][0].append([x,z,h,typ,name or 0,oid,compact(x,z,c)])
  continue
 if len(c)<2:continue
 if not shapely.intersects_xy(fringe,x,z) and not fringe.intersects(LineString(c)):continue
 stats[kind]+=1
 if kind in ('green','water','urban') or kind=='runway' and t.get('aeroway')=='apron':
  if len(c)<4:continue
  p=Polygon(c).simplify(1.4)
  if p.is_empty or p.geom_type!='Polygon':continue
  x,z=map(round,p.centroid.coords[0])
  if kind=='runway':kind='urban'
  index(name,'Park' if kind=='green' else 'Area',x,z,p.area)
  pts=list(p.exterior.coords)[:-1]
  a=[x,z,kind,oid,compact(x,z,pts)]
  green.append((kind,p.area,pts))
  for key in bins(pts):tiles[key][2].append(a)
  continue
 hw=t.get('highway','').split('_')[0]
 rank=ranks.get(hw,0) if kind=='road' else {'rail':-1,'river':-2,'runway':-3}[kind]
 lanes=max(1,min(6,round(num(t.get('lanes')) or (2 if rank>2 else 1))))
 if rank==-3:lanes=5 if t.get('aeroway')=='runway' else 2
 flag=(1 if t.get('bridge') in ('yes','viaduct') else 0)+(2 if hw=='construction' else 0)+(4 if t.get('oneway') in ('yes','1','-1') or hw=='motorway' else 0)
 if t.get('oneway')=='-1':c=c[::-1]
 if len(c)>3:c=list(LineString(c).simplify(.7).coords)
 line=LineString(c)
 x,z=map(round,line.interpolate(.5,normalized=True).coords[0])
 if kind=='road' and line.intersects(county):stats['inside:road']+=1
 index(name,'Road' if kind=='road' else kind.title(),x,z,line.length,0,oid)
 lines.append((rank,c))
 for j in range(0,len(c)-1,24):
  pts=c[j:j+25]
  x,z=map(round,pts[0])
  a=[x,z,rank,lanes,flag,name or 0,oid,j,compact(x,z,pts)]
  for key in bins(pts):tiles[key][1].append(a)
print(stats,len(tiles),flush=True)
for kind,area,pts in sorted(green,key=lambda item:-item[1]):
 d.polygon([point(x,z) for x,z in pts],fill={'urban':'#2b3b4c','green':'#154541','water':'#245c79'}[kind])
for k,parts in tiles.items():
 for x,z,h,t,_,oid,c in parts[0]:
  a,b=point(x,z)
  if h>15 or abs(h)>18:d.rectangle([a-1,b-1,a+1,b+1],'#617288')
  else:d.point((a,b),'#465c70')
for r,c in sorted(lines,key=lambda item:item[0]):
 color={-3:'#828599',-2:'#295576',-1:'#6b5f68',1:'#394e60',2:'#506578',3:'#647384',4:'#988372',5:'#bc986e',6:'#efb86c',7:'#ffc667'}[r]
 d.line([point(x,z) for x,z in c],color,width=(4 if r==-3 else 2 if r>=5 else 1))
base.save(out/'overview.webp',quality=91,method=3)
base.resize((1620,1080),Image.Resampling.LANCZOS).save(out/'preview.webp',quality=90)
for k,parts in tiles.items():save(k+'.bin',parts)
save('lookup.bin',[q for score,q in search.values()])
save('sites.bin',sites)
save('map.json',dict(stats=stats,numSearch=len(search),extent=[-20000,-16000,34000,20000],boundary=[[round(x),round(z)] for x,z in county.simplify(28).exterior.coords],labels=labels,tiles={k:[len(p) for p in parts] for k,parts in tiles.items()}))
print(len(search),'names',len(labels),'labels')
if len(sys.argv)>2:
 Path(sys.argv[2]).write_bytes((out/'map.json').read_bytes())
