#!/usr/bin/env python3
"""NS038: experimental connector-metadata GLB variants. Originals untouched.
- 19 GPU power records (15 assets): axis -Z only if declared position == z-min
  face of gpu_power_connector node bbox (geometry check), axis_source added.
- PCIe-16x in same assets: insertion_axis -Y distinct from exit axis (not cable).
- pf_dual228: NOT rewritten (already declares -Z); classification only.
- pro_atx LOD0/LOD1 illustrative variant: header boxes + connector metadata,
  ATX24 vertical preserved. Positions illustrative generic ATX, not a replica.
"""
import json,struct,hashlib,os,sys
import numpy as np
sys.path.insert(0,os.path.dirname(__file__))
SRC='/home/hatch/workspace/piezaclave-3d/ns033/work/public/builder3d/models'
OUT='/home/hatch/workspace/piezaclave-3d/ns038/assets'
GPU_ASSETS=['gpu_2fan-249__grafito__v1.0','gpu_2fan-249__grafito__v1.1','gpu_2fan-249__grafito__lod1__v1.0',
'gpu_3fan-316__grafito__v1.0','gpu_3fan-316__grafito__lod1__v1.0',
'gpu_3fan-330__blanco__v1.0','gpu_3fan-330__blanco__lod1__v1.0',
'pf_triple304__v1.0','pf_triple304__lod1__v1.0','pro_dual249__v1.0','pro_dual249__lod1__v1.0',
'pro_ice330__v1.0','pro_ice330__lod1__v1.0','pro_triple316__v1.0','pro_triple316__lod1__v1.0']
# illustrative generic-ATX headers: type, x_mm, y_mm, w_mm, h_mm, depth_mm (board 244x305, origin centre, +Z out of PCB)
HEADERS=[('eps-8pin',-95,138,21,10,10),('cpu-fan',-30,140,10,5,10),('sys-fan',105,-60,10,5,10),
('sys-fan',-105,-120,10,5,10),('usb3-19pin',112,20,7,21,10),('usb2-9pin',40,-142,13,5,10),
('hd-audio',-100,-142,13,5,10),('front-panel',95,-142,20,5,10),('argb-3pin',100,138,10,5,10),
('sata',112,-30,7,16,8),('sata',112,-52,7,16,8)]
def parse(data):
 cl,ct=struct.unpack('<II',data[12:20]); g=json.loads(data[20:20+cl]); off=12; binchunk=b''
 while off+8<=len(data):
  l,t=struct.unpack('<II',data[off:off+8]); off+=8
  if t==0x004E4942: binchunk=data[off:off+l]
  off+=l
 return g,binchunk
def write_glb(g,binchunk,path):
 js=json.dumps(g,separators=(',',':')).encode(); js+=b' '*((-len(js))%4)
 bc=binchunk+b'\x00'*((-len(binchunk))%4)
 total=12+8+len(js)+8+len(bc)
 with open(path,'wb') as f:
  f.write(struct.pack('<III',0x46546C67,2,total))
  f.write(struct.pack('<II',len(js),0x4E4F534A)); f.write(js)
  f.write(struct.pack('<II',len(bc),0x004E4942)); f.write(bc)
def node_bbox(g,binchunk,name):
 # nodes here have identity/zero translation for connector node; use accessor min/max + translation
 for n in g['nodes']:
  if n.get('name')!=name or 'mesh' not in n: continue
  mn=np.array([1e9]*3); mx=np.array([-1e9]*3)
  for pr in g['meshes'][n['mesh']]['primitives']:
   a=g['accessors'][pr['attributes']['POSITION']]
   mn=np.minimum(mn,a['min']); mx=np.maximum(mx,a['max'])
  t=np.array(n.get('translation',[0,0,0]),float)
  return mn+t,mx+t
 return None
def box_geometry(g,binchunk,cx,cy,cz,w,h,d):
 # append box (24 verts, 36 idx) to BIN; return new binchunk, mesh index
 x0,x1=cx-w/2,cx+w/2; y0,y1=cy-h/2,cy+h/2; z0,z1=cz-d/2,cz+d/2
 faces=[[(x0,y0,z1),(x1,y0,z1),(x1,y1,z1),(x0,y1,z1)],[(x1,y0,z0),(x0,y0,z0),(x0,y1,z0),(x1,y1,z0)],
 [(x0,y1,z1),(x1,y1,z1),(x1,y1,z0),(x0,y1,z0)],[(x0,y0,z0),(x1,y0,z0),(x1,y0,z1),(x0,y0,z1)],
 [(x1,y0,z1),(x1,y0,z0),(x1,y1,z0),(x1,y1,z1)],[(x0,y0,z0),(x0,y0,z1),(x0,y1,z1),(x0,y1,z0)]]
 normals=[(0,0,1),(0,0,-1),(0,1,0),(0,-1,0),(1,0,0),(-1,0,0)]
 pos=[]; nor=[]; idx=[]
 for fi,f in enumerate(faces):
  base=len(pos); pos+=f; nor+=[normals[fi]]*4; idx+=[base,base+1,base+2,base,base+2,base+3]
 pos=np.array(pos,np.float32); nor=np.array(nor,np.float32); idx=np.array(idx,np.uint16)
 buf=bytearray(binchunk)
 def add(arr,target):
  off=len(buf); buf.extend(arr.tobytes()); buf.extend(b'\x00'*((-len(buf))%4))
  g['bufferViews'].append({'buffer':0,'byteOffset':off,'byteLength':len(arr.tobytes()),'target':target})
  return len(g['bufferViews'])-1
 pv=add(pos,34962); nv=add(nor,34962); iv=add(idx,34963)
 g['accessors'].append({'bufferView':pv,'componentType':5126,'count':len(pos),'type':'VEC3','min':pos.min(0).tolist(),'max':pos.max(0).tolist()}); pa=len(g['accessors'])-1
 g['accessors'].append({'bufferView':nv,'componentType':5126,'count':len(nor),'type':'VEC3'}); na=len(g['accessors'])-1
 g['accessors'].append({'bufferView':iv,'componentType':5123,'count':len(idx),'type':'SCALAR','min':[0],'max':[int(idx.max())]}); ia=len(g['accessors'])-1
 g['meshes'].append({'name':'ns038_header','primitives':[{'attributes':{'POSITION':pa,'NORMAL':na},'indices':ia,'material':0}]})
 g['buffers'][0]['byteLength']=len(buf)
 return bytes(buf),len(g['meshes'])-1
manifest=[]
os.makedirs(OUT,exist_ok=True)
for asset in GPU_ASSETS:
 data=open(f'{SRC}/{asset}.glb','rb').read(); g,binchunk=parse(data)
 bb=node_bbox(g,binchunk,'gpu_power_connector'); assert bb,asset
 mn,mx=bb; changed=0
 for c in g['asset']['extras']['piezaclave']['connectors']:
  if c['type'] in ('8-pin','16-pin') and 'axis' not in c:
   z=c['position_m'][2]
   assert abs(z-mn[2])<0.0015,f"{asset} pos z {z} != bbox zmin {mn[2]}"
   assert mn[0]-0.002<=c['position_m'][0]<=mx[0]+0.002 and mn[1]-0.002<=c['position_m'][1]<=mx[1]+0.002,asset
   c['axis']='-Z'; c['axis_source']='geometry-inferred/illustrative'
   c['ns038_note']='position on z-min face of gpu_power_connector bbox; housing extends +Z; exit -Z local'
   changed+=1
  if c['type']=='pcie-16x':
   c['insertion_axis']='-Y'; c['axis_source']='geometry-inferred/illustrative'
   c['ns038_note']='insertion into slot, NOT a cable exit anchor; do not route cables here'
 g['asset']['extras']['piezaclave']['ns038']={'experimental':True,'base_asset':asset,'gpu_power_axis_added':changed}
 out=f'{OUT}/{asset}__ns038exp.glb'; write_glb(g,binchunk,out)
 manifest.append(dict(asset=asset,experimental=os.path.basename(out),records_changed=changed,
  sha256_original=hashlib.sha256(data).hexdigest(),sha256_experimental=hashlib.sha256(open(out,'rb').read()).hexdigest()))
 print(asset,'power records',changed)
for asset in ['pro_atx__v1.0','pro_atx__lod1__v1.0']:
 data=open(f'{SRC}/{asset}.glb','rb').read(); g,binchunk=parse(data)
 pc=g['asset']['extras']['piezaclave']
 assert any(c['type']=='24-pin' and c.get('axis')=='+Z' for c in pc['connectors'])
 root=g['scenes'][g.get('scene',0)]['nodes'][0]
 for typ,x,y,w,h,d in HEADERS:
  cz=-0.004+d/2000  # base at PCB front z=-4mm
  binchunk,mesh=box_geometry(g,binchunk,x/1000,y/1000,cz,w/1000,h/1000,d/1000)
  g['nodes'].append({'name':f'header_{typ}','mesh':mesh})
  g['nodes'][root].setdefault('children',[]).append(len(g['nodes'])-1)
  pc['connectors'].append({'type':typ,'position_m':[x/1000,y/1000,-0.004+d/1000],'axis':'+Z',
   'axis_source':'illustrative','ns038_note':'generic ATX illustrative header, not a commercial replica'})
 pc['ns038']={'experimental':True,'base_asset':asset,'headers_added':len(HEADERS),'atx24':'vertical +Z preserved'}
 out=f'{OUT}/{asset}__ns038exp.glb'; write_glb(g,binchunk,out)
 manifest.append(dict(asset=asset,experimental=os.path.basename(out),records_changed=len(HEADERS),
  sha256_original=hashlib.sha256(data).hexdigest(),sha256_experimental=hashlib.sha256(open(out,'rb').read()).hexdigest()))
 print(asset,'headers',len(HEADERS))
json.dump(manifest,open('/home/hatch/workspace/piezaclave-3d/ns038/manifest.json','w'),indent=1)
print('total power records',sum(m['records_changed'] for m in manifest[:15]))
