#!/usr/bin/env python3
"""NS036 independent connector extractor. No engine imports.
Reads GLB asset.extras.piezaclave.connectors (asset frame, metres) AND
connector-like nodes, applying full hierarchy TRS/matrix to get asset-frame
position + transformed mesh bbox. Verifies declared position against nearest
geometry bbox / asset bbox. Axis semantics ABS-035: +axis = cable/hose exit.
Usage: extract-connectors.py <models_dir> --json out.json --csv out.csv
"""
import json,struct,hashlib,os,glob,csv,math,argparse,sys
import numpy as np
AX={'+X':[1,0,0],'-X':[-1,0,0],'+Y':[0,1,0],'-Y':[0,-1,0],'+Z':[0,0,1],'-Z':[0,0,-1]}
def parse(data):
 cl,ct=struct.unpack('<II',data[12:20]); g=json.loads(data[20:20+cl]); off=12
 binchunk=None
 while off+8<=len(data):
  l,t=struct.unpack('<II',data[off:off+8]); off+=8
  if t==0x004E4942: binchunk=data[off:off+l]
  off+=l
 return g,binchunk
def quat_mat(q):
 x,y,z,w=q; n=math.sqrt(x*x+y*y+z*z+w*w) or 1; x,y,z,w=x/n,y/n,z/n,w/n
 return np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]])
def local_mat(n):
 if 'matrix' in n: return np.array(n['matrix'],float).reshape(4,4).T  # column-major
 M=np.eye(4); R=quat_mat(n.get('rotation',[0,0,0,1])); S=np.diag(n.get('scale',[1,1,1]))
 M[:3,:3]=R@S; M[:3,3]=n.get('translation',[0,0,0]); return M
def hierarchy(g):
 nodes=g.get('nodes',[]); world={}; path={}
 def visit(i,parent,pp):
  M=parent@local_mat(nodes[i]); world[i]=M; path[i]=pp+[nodes[i].get('name',f'node{i}')]
  for c in nodes[i].get('children',[]): visit(c,M,path[i])
 for s in g.get('scenes',[]):
  for r in s.get('nodes',[]): visit(r,np.eye(4),[])
 for i in range(len(nodes)):
  if i not in world: visit(i,np.eye(4),[])
 return world,path
CT={5126:('f',4),5123:('H',2),5125:('I',4),5121:('B',1)}
def positions(g,binchunk,mesh_idx):
 pts=[]
 for pr in g['meshes'][mesh_idx].get('primitives',[]):
  ai=pr.get('attributes',{}).get('POSITION')
  if ai is None: continue
  a=g['accessors'][ai]; bv=g['bufferViews'][a['bufferView']]
  stride=bv.get('byteStride',12); start=bv.get('byteOffset',0)+a.get('byteOffset',0)
  raw=np.frombuffer(binchunk,dtype=np.uint8,count=(a['count']-1)*stride+12,offset=start)
  arr=np.lib.stride_tricks.as_strided(raw,shape=(a['count'],12),strides=(stride,1)).copy().view('<f4').reshape(a['count'],3)
  pts.append(arr.astype(float))
 return np.vstack(pts) if pts else np.zeros((0,3))
def node_bbox(g,binchunk,world,i):
 n=g['nodes'][i]
 if 'mesh' not in n: return None
 pts=positions(g,binchunk,n['mesh'])
 if not len(pts): return None
 w=(world[i][:3,:3]@pts.T).T+world[i][:3,3]
 return w.min(0),w.max(0),w
def main():
 ap=argparse.ArgumentParser(); ap.add_argument('dir'); ap.add_argument('--json'); ap.add_argument('--csv')
 a=ap.parse_args(); records=[]; assets={}
 for p in sorted(glob.glob(os.path.join(a.dir,'*.glb'))):
  data=open(p,'rb').read(); sha=hashlib.sha256(data).hexdigest(); g,binchunk=parse(data)
  asset=os.path.basename(p)[:-4]; lod='lod1' if '__lod1' in asset else 'lod0'
  world,path=hierarchy(g)
  # asset bbox + per-node bboxes
  boxes={}; allpts=[]
  for i in range(len(g.get('nodes',[]))):
   b=node_bbox(g,binchunk,world,i)
   if b: boxes[i]=b; allpts.append(b[2])
  abbox=None
  if allpts:
   W=np.vstack(allpts); abbox=(W.min(0),W.max(0))
  assets[asset]={'sha256':sha,'lod':lod,'bbox_m':[abbox[0].tolist(),abbox[1].tolist()] if abbox else None,'nodes':len(g.get('nodes',[]))}
  meta=g.get('asset',{}).get('extras',{}).get('piezaclave',{})
  counters={}
  for c in meta.get('connectors',[]):
   t=c.get('type','?'); counters[t]=counters.get(t,0)+1
   pos=np.array(c['position_m'],float); axis=c.get('axis')
   # nearest node bbox distance (geometry proximity)
   best=None
   for i,(mn,mx,_) in boxes.items():
    d=np.linalg.norm(np.maximum(np.maximum(mn-pos,pos-mx),0))
    if best is None or d<best[0]: best=(float(d),g['nodes'][i].get('name'))
   inside=bool(abbox and np.all(pos>=abbox[0]-0.002) and np.all(pos<=abbox[1]+0.002))
   status='verified-geometry' if axis and best and best[0]<=0.002 else ('pending-axis' if not axis else 'pending-geometry')
   records.append(dict(asset_id=asset,connector_id=f"{t}.{counters[t]-1}",kind=t,node_path='asset.extras.piezaclave.connectors',
     local_position_m=pos.tolist(),asset_position_m=pos.tolist(),asset_axis=AX.get(axis) if isinstance(axis,str) else axis,
     axis_declared=axis,axis_source='glb-metadata' if axis else 'ausente',source_reference='asset.extras.piezaclave.connectors',
     verification_status=status,lod=lod,asset_sha256=sha,nearest_geometry_node=best[1] if best else None,
     nearest_geometry_distance_mm=round(best[0]*1000,3) if best else None,inside_asset_bbox=inside,
     pair=counters[t] if t=='hose' else None,insertion_m=c.get('insertion_m'),mouth_radius_m=c.get('mouth_radius_m'),
     articulation=c.get('articulation'),up=c.get('up')))
  # connector-like nodes: hierarchy-transformed origin + bbox
  for i,n in enumerate(g.get('nodes',[])):
   nm=n.get('name','')
   if not any(k in nm for k in ['connector','plug_','radiator_port','aio_fitting']): continue
   origin=world[i][:3,3]; b=boxes.get(i)
   records.append(dict(asset_id=asset,connector_id=f"node:{nm}",kind='declared-node',node_path='/'.join(path[i]),
     local_position_m=n.get('translation',[0,0,0]),asset_position_m=origin.tolist(),asset_axis=None,axis_declared=None,
     axis_source='ausente',source_reference='node hierarchy TRS',verification_status='node-geometry-only',lod=lod,
     asset_sha256=sha,node_bbox_m=[b[0].tolist(),b[1].tolist()] if b else None,
     node_bbox_dims_mm=[round(float(x*1000),2) for x in (b[1]-b[0])] if b else None))
 out={'schema':'ns036-connectors/1 (ABS-035 §1.3 adapted)','convention':'right-handed; metres; asset_axis = cable/hose EXIT; insertion = -axis; asset frame != chassis frame',
      'assets':assets,'connectors':records}
 if a.json: json.dump(out,open(a.json,'w'),indent=1)
 if a.csv:
  with open(a.csv,'w',newline='') as f:
   w=csv.writer(f); w.writerow(['asset_id','connector_id','kind','lod','verification_status','axis_declared','axis_source','asset_position_m','nearest_geometry_distance_mm','asset_sha256'])
   for r in records: w.writerow([r['asset_id'],r['connector_id'],r['kind'],r['lod'],r['verification_status'],r.get('axis_declared'),r['axis_source'],r['asset_position_m'],r.get('nearest_geometry_distance_mm'),r['asset_sha256']])
 from collections import Counter
 print(len(assets),'assets',len(records),'records',Counter(r['verification_status'] for r in records))
if __name__=='__main__': main()
