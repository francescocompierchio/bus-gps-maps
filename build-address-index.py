#!/usr/bin/env python3
"""Build a search-only OSM index, with no inferred house numbers or bus access.
Uses real tagged node positions and existing way vertices, not fabricated addresses.
Chunks are gzip members in immutable packs, indexed by 0.2° cells. ODbL 1.0.
"""
import argparse, collections, gzip, hashlib, json, math, os, re, sys, unicodedata
from pathlib import Path
import osmium
p=argparse.ArgumentParser()
p.add_argument('pbf');p.add_argument('out');p.add_argument('--date',required=True);p.add_argument('--work',required=True);p.add_argument('--pack-mb',type=int,default=19);a=p.parse_args()
out=Path(a.out);out.mkdir(parents=True,exist_ok=True)
work=Path(a.work);work.mkdir(parents=True,exist_ok=True)
raw=work/'tiles';raw.mkdir(exist_ok=True)
handles=collections.OrderedDict();counts=collections.Counter()
def clean(x,n=130):return re.sub(r'\s+',' ',str(x or '')).strip()[:n]
def norm(s):return ''.join(c for c in unicodedata.normalize('NFKD',s.lower()) if not unicodedata.combining(c))
def cell(lat,lon):return f'{math.floor(lat*5)}_{math.floor(lon*5)}'
def emit(lat,lon,row):
 if not (35<=lat<=48 and 6<=lon<=19):return
 key=cell(lat,lon)
 f=handles.pop(key,None)
 if f is None:f=open(raw/(key+'.jsonl'),'a',encoding='utf-8')
 handles[key]=f
 if len(handles)>64:handles.popitem(last=False)[1].close()
 f.write(json.dumps([*row,round(lat*1e6),round(lon*1e6)],ensure_ascii=False,separators=(',',':'))+'\n')
 counts[row[0]]+=1
CATS={'amenity','shop','tourism','leisure','office','public_transport','railway','healthcare','aeroway','craft','historic'}
ROAD={'motorway','trunk','primary','secondary','tertiary','unclassified','residential','living_street','service','pedestrian','road','track','motorway_link','trunk_link','primary_link','secondary_link','tertiary_link'}
class Handler(osmium.SimpleHandler):
 def node(self,o):
  t=o.tags
  if not (t.get('addr:housenumber') or (t.get('name') and any(t.get(k) for k in CATS))):return
  if o.location.valid():self.record(t,o.location.lat,o.location.lon,False)
 def way(self,o):
  t=o.tags
  isroad=t.get('highway') in ROAD and bool(t.get('name'))
  isaddress=bool(t.get('addr:housenumber'))
  ispoi=bool(t.get('name')) and any(t.get(k) for k in CATS)
  if not(isroad or isaddress or ispoi):return
  # The reference coordinate is always an actual mapped node of the way.
  n=len(o.nodes)
  if not n:return
  try:
   v=o.nodes[n//2].location
   if not v.valid():return
   if isroad:
    emit(v.lat,v.lon,['road',clean(t.get('name')),'','',clean(t.get('addr:city')),'',clean(t.get('highway'))])
   if isaddress or ispoi:self.record(t,v.lat,v.lon,True)
  except (osmium.InvalidLocationError,RuntimeError,IndexError):return
 def record(self,t,lat,lon,isway):
  name=clean(t.get('name'));street=clean(t.get('addr:street') or t.get('addr:place'));house=clean(t.get('addr:housenumber'),35);city=clean(t.get('addr:city'));postcode=clean(t.get('addr:postcode'),20)
  cat=next((str(t.get(k)) for k in sorted(CATS) if t.get(k)), '')
  if house and street:emit(lat,lon,['house_way' if isway else 'house',name,street,house,city,postcode,clean(cat)])
  if name and cat:emit(lat,lon,['poi_way' if isway else 'poi',name,street,house,city,postcode,clean(cat)])
h=Handler()
if not (work/'extracted.done').exists():
 print('Reading OSM nodes/ways',flush=True)
 for o in osmium.FileProcessor(a.pbf,osmium.osm.NODE|osmium.osm.WAY).with_locations('sparse_file_array,'+str(work/'node-locations.idx')).with_filter(osmium.filter.KeyFilter('addr:housenumber','name')):
  if o.is_node():h.node(o)
  elif o.is_way():h.way(o)
 for f in handles.values():f.close()
 (work/'extracted.done').write_text(json.dumps(counts))
else:counts.update(json.loads((work/'extracted.done').read_text()))
print('Extracted',dict(counts),flush=True)
manifest={'format':'busgps-address-1','date':a.date,'source':'OpenStreetMap contributors (ODbL 1.0); Geofabrik Italy extract','cellDegrees':0.2,'tiles':{},'packs':{},'counts':{}}
pack=None;packnum=0;size=0;packname='';total=collections.Counter()
def finish():
 global pack
 if pack:
  pack.close();f=out/packname
  manifest['packs'][packname]={'bytes':f.stat().st_size,'sha256':hashlib.file_digest(f.open('rb'),'sha256').hexdigest()}
  pack=None
for f in sorted(raw.glob('*.jsonl')):
 seen={};roads={}
 for line in f.open():
  row=json.loads(line);kind,name,street,house,city,post,cat,y,x=row
  if kind=='road':
   # Retain independent nearby references and avoid repeated way fragments.
   key=(norm(name),norm(city),round(y/2500),round(x/2500))
   roads.setdefault(key,row)
  else:
   key=(kind,norm(name),norm(street),norm(house),norm(city),round(y/10),round(x/10))
   seen.setdefault(key,row)
 rows=list(seen.values())+list(roads.values())
 if not rows:continue
 payload=json.dumps(rows,ensure_ascii=False,separators=(',',':')).encode()
 z=gzip.compress(payload,compresslevel=5,mtime=0)
 if len(z)>a.pack_mb*1024*1024:raise RuntimeError('oversize tile '+f.stem)
 if pack is None or size+len(z)>a.pack_mb*1024*1024:
  finish();packnum+=1;packname=f'addresses-it-{a.date.replace("-","")}-{packnum:02d}.bin';pack=(out/packname).open('wb');size=0
 manifest['tiles'][f.stem]=[packname,size,len(z),hashlib.sha256(z).hexdigest(),len(payload),len(rows)]
 pack.write(z);size+=len(z);total.update(r[0] for r in rows)
finish()
manifest['counts']=dict(total)
(out/'address-index-v1.json').write_text(json.dumps(manifest,separators=(',',':'))+'\n')
print('PACKED',len(manifest['tiles']), 'cells',len(manifest['packs']),'packs',sum(x['bytes'] for x in manifest['packs'].values()),dict(total),flush=True)
