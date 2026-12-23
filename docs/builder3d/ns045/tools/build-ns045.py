#!/usr/bin/env python3
"""NS045 physical geometry & visual fidelity, from NS044 583c94f.
Rev2 23/12/2026: ABS-038 handoff received (89d2c93, contract 1.2.0, values in
HANDOFF-MUSE) + ABS-028 audit. Priorities ABS-038; no NS032 reincorporation.
Boards: IO/VRM east-edge recess in AIO fitting band (1.02mm interference),
EPS8 clearance notch in IO cover + modelled EPS8 (pins/latch/base), pro_atx
AM5 variant. Chassis case_air rear slots 20.0 -> 20.32 centred on primary.
GPU: unified PCIe reference metadata, geometry untouched. Pump: rigid +
swivel-fitting variants, anchors/dims kept, envelope declared.
generic-illustrative, commercialDisplayAllowed=false everywhere."""
import json,struct,hashlib,os,math
import numpy as np
CT={5120:'b',5121:'B',5122:'h',5123:'H',5125:'I',5126:'f'};NC={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}
SRC='/home/hatch/workspace/piezaclave-3d/ns028/work/models'
N44='/home/hatch/workspace/piezaclave-3d/ns044/assets'
OUT='/home/hatch/workspace/piezaclave-3d/ns045/assets'
MAN=[]
def parse(p):
 d=open(p,'rb').read();cl=struct.unpack('<I',d[12:16])[0];g=json.loads(d[20:20+cl]);off=12;bc=b''
 while off+8<=len(d):
  l,t=struct.unpack('<II',d[off:off+8]);off+=8
  if t==0x004E4942:bc=d[off:off+l]
  off+=l
 return g,bc
def load(p):
 g,b=parse(p)
 def acc(i):
  a=g['accessors'][i];bv=g['bufferViews'][a['bufferView']];dt=np.dtype('<'+CT[a['componentType']]);n=NC[a['type']]
  return np.frombuffer(b,dtype=dt,count=a['count']*n,offset=bv.get('byteOffset',0)+a.get('byteOffset',0)).reshape(a['count'],n)
 tris=[];norms=[];mats=[]
 for node in g['nodes']:
  if 'mesh' not in node:continue
  t=np.array(node.get('translation',[0,0,0]),float)*1000
  for pr in g['meshes'][node['mesh']]['primitives']:
   P=acc(pr['attributes']['POSITION']).astype(float)*1000+t;N=acc(pr['attributes']['NORMAL']).astype(float)
   I=acc(pr['indices']).ravel() if 'indices' in pr else np.arange(len(P))
   tris.append(P[I].reshape(-1,3,3));norms.append(N[I].reshape(-1,3,3));mats+=[pr.get('material',0)]*(len(I)//3)
 return g,np.vstack(tris),np.vstack(norms),np.array(mats)
def box(cx,cy,cz,w,h,d):
 x0,x1,y0,y1,z0,z1=cx-w/2,cx+w/2,cy-h/2,cy+h/2,cz-d/2,cz+d/2
 F=[([(x0,y0,z1),(x1,y0,z1),(x1,y1,z1),(x0,y1,z1)],(0,0,1)),([(x1,y0,z0),(x0,y0,z0),(x0,y1,z0),(x1,y1,z0)],(0,0,-1)),
    ([(x0,y1,z1),(x1,y1,z1),(x1,y1,z0),(x0,y1,z0)],(0,1,0)),([(x0,y0,z0),(x1,y0,z0),(x1,y0,z1),(x0,y0,z1)],(0,-1,0)),
    ([(x1,y0,z1),(x1,y0,z0),(x1,y1,z0),(x1,y1,z1)],(1,0,0)),([(x0,y0,z0),(x0,y0,z1),(x0,y1,z1),(x0,y1,z0)],(-1,0,0))]
 P=[];N=[]
 for f,n in F:
  for i in(0,1,2,0,2,3):P.append(f[i]);N.append(n)
 return np.array(P,float).reshape(-1,3,3),np.array(N,float).reshape(-1,3,3)
def cyl(p0,p1,r,seg=16):
 p0=np.array(p0,float);p1=np.array(p1,float);ax=p1-p0;ax/=np.linalg.norm(ax)
 u=np.cross(ax,[0,0,1]);
 if np.linalg.norm(u)<.1:u=np.cross(ax,[0,1,0])
 u/=np.linalg.norm(u);v=np.cross(ax,u);P=[];N=[]
 for i in range(seg):
  a0,a1=2*math.pi*i/seg,2*math.pi*(i+1)/seg
  d0=math.cos(a0)*u+math.sin(a0)*v;d1=math.cos(a1)*u+math.sin(a1)*v
  quad=[p0+r*d0,p0+r*d1,p1+r*d1,p1+r*d0];ns=[d0,d1,d1,d0]
  for j in(0,1,2,0,2,3):P.append(quad[j]);N.append(ns[j])
  for j,sgn in((0,-1),(1,1)): # caps fan centre
   c=p0 if j==0 else p1
   P+=[c,c+r*d1,c+r*d0] if j==0 else [c,c+r*d0,c+r*d1];N+=[sgn*ax]*3
 return np.array(P).reshape(-1,3,3),np.array(N).reshape(-1,3,3)
def write(out,g,T,N,mt,pc,rootname):
 area=np.linalg.norm(np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0]),axis=1)
 keep=area>1e-4;T,N,mt=T[keep],N[keep],mt[keep]
 mats=json.loads(json.dumps(g.get('materials',[])))
 binbuf=bytearray();bvs=[];accs=[];prims=[]
 def add(arr,comp,typ,target,mm=False):
  raw=arr.tobytes();off=len(binbuf);binbuf.extend(raw)
  while len(binbuf)%4:binbuf.append(0)
  bvs.append({'buffer':0,'byteOffset':off,'byteLength':len(raw),'target':target})
  a={'bufferView':len(bvs)-1,'componentType':comp,'count':len(arr),'type':typ}
  if mm:a['min']=arr.min(0).tolist();a['max']=arr.max(0).tolist()
  accs.append(a);return len(accs)-1
 for mi in sorted(set(mt.tolist())):
  m=mt==mi;P=T[m].reshape(-1,3);Nr=N[m].reshape(-1,3)
  key=np.hstack([P,Nr]).astype(np.float32);uniq,inv=np.unique(key,axis=0,return_inverse=True)
  pa=add((uniq[:,:3]/1000).astype(np.float32),5126,'VEC3',34962,True)
  na=add(uniq[:,3:].astype(np.float32),5126,'VEC3',34962)
  ia=add(inv.astype(np.uint32),5125,'SCALAR',34963)
  prims.append({'attributes':{'POSITION':pa,'NORMAL':na},'indices':ia,'material':int(mi)})
 gltf={'asset':{'version':'2.0','generator':'NS045 build-ns045.py','extras':{'piezaclave':pc}},
  'scene':0,'scenes':[{'nodes':[0]}],'nodes':[{'name':'root','children':[1]},{'name':rootname,'mesh':0}],
  'meshes':[{'name':rootname,'primitives':prims}],'materials':mats,'bufferViews':bvs,'accessors':accs,
  'buffers':[{'byteLength':len(binbuf)}]}
 js=json.dumps(gltf,separators=(',',':')).encode();js+=b' '*((-len(js))%4)
 bc=bytes(binbuf);bc+=b'\x00'*((-len(bc))%4)
 with open(out,'wb')as f:
  f.write(struct.pack('<III',0x46546C67,2,12+8+len(js)+8+len(bc)))
  f.write(struct.pack('<II',len(js),0x4E4F534A));f.write(js)
  f.write(struct.pack('<II',len(bc),0x004E4942));f.write(bc)
 return hashlib.sha256(open(out,'rb').read()).hexdigest()
def rec(asset,lod,src,out,sha,tris,notes):
 MAN.append(dict(asset=asset,lod=lod,source_file=os.path.basename(src),
  source_sha256=hashlib.sha256(open(src,'rb').read()).hexdigest(),
  experimental_file=os.path.basename(out),experimental_sha256=sha,
  bytes=os.path.getsize(out),tris=int(tris),notes=notes))
 print(os.path.basename(out),os.path.getsize(out),'tris',tris,notes)

def normalize(pc,src):
 pc['commercialDisplayAllowed']=False
 pc['license']='PiezaClave original geometry. Experimental integration only; no commercial display, no web redistribution.'
 pc['rights']=dict(commercialDisplayAllowed=False,webDistribution=False,commercialUse=False,redistribution=False,experimentalIntegrationOnly=True)
 pc.setdefault('source',dict(origin='NS044 583c94f646c062c11fc1153b588f998efb989e47',source_file=os.path.basename(src)))
 pc['provenance']=dict(base_commit='583c94f646c062c11fc1153b588f998efb989e47',abs038='89d2c93a7af9e6b069c2e2628cee5fc9d2bbfbdf (handoff received 23/12/2026)',contract='1.2.0 via ABS-038 handoff',abs028='audit incorporated rev2; NS032 not reincorporated')
 return pc
BOARDS={'motherboard_atx__grafito':dict(cpu=(-15,73.5),eps=(-82,138)),
 'pro_atx':dict(cpu=(-15,73.5),eps=(-82,138)),
 'pf_matx':dict(cpu=(-15,43),eps=(-75,116)),
 'pf_itx':dict(cpu=(-3,16),eps=(-38,79))}
def board(name,lod,am5=False):
 src=os.path.join(N44,f"{name}{'__lod1' if lod else ''}__v1.0__ns044exp.glb")
 g,T,N,mt=load(src);cfg=BOARDS[name];C=T.mean(1);stats={}
 dark=len(g['materials'])-1  # ns044_housing_dark
 # 1) AIO fitting band recess: IO/VRM east face x~-80, fitting tip -78.98 => 1.02 overlap.
 # Recess vertices x>-84 to -84 for tris in band cpu_y+-38, z>18, x centroid in [-95,-70]
 cy=cfg['cpu'][1]
 m=(C[:,0]>-98)&(C[:,0]<-68)&(np.abs(C[:,1]-cy)<=38)&(C[:,2]>18)&(mt!=dark)
 stats['aio_recess_tris']=int(m.sum())
 T[m,:,0]=np.minimum(T[m,:,0],-84.0)
 # 2) EPS8 clearance notch: IO cover over mouth; recess cover x to eps_x-11 in eps band
 ex,ey=cfg['eps'];C=T.mean(1)
 m=(C[:,0]>ex-16)&(C[:,0]<ex+12)&(np.abs(C[:,1]-ey)<=9)&(C[:,2]>12)&(mt!=dark)
 stats['eps_notch_tris']=int(m.sum())
 T[m,:,0]=np.minimum(T[m,:,0],ex-11.0)
 # 3) modelled EPS8: base, 8 pins (4x2, pitch 4.2), latch on +x wall
 mats=g['materials'];gold=next((i for i,x in enumerate(mats)if 'gold' in x.get('name','')),dark)
 add=[];addm=[]
 def A(geom,mi):add.append(geom);addm.extend([mi]*len(geom[0]))
 A(box(ex,ey,0.8,15.4,8.4,1.6),dark)
 for i in range(4):
  for j in range(2):
   A(box(ex-6.3+i*4.2,ey-2.1+j*4.2,7.0,1.4,1.4,12.4),gold)
 A(box(ex+8.6,ey,10.5,1.8,5.0,9.0),dark)   # latch
 A(box(ex,ey,14.6,16.6,9.6,0.8),dark)      # mouth rim
 stats['eps_modelled_tris']=sum(len(a[0])for a in add)
 T=np.vstack([T]+[a[0]for a in add]);N=np.vstack([N]+[a[1]for a in add]);mt=np.concatenate([mt,np.array(addm)])
 pc=json.loads(json.dumps(g['asset']['extras']['piezaclave']));pc['version']='ns045exp'
 if am5:
  # socket region z scale LGA1700 7.03 -> AM5 7.98, cpu connector + profile
  cx,cy2=cfg['cpu'];C=T.mean(1)
  m=(np.abs(C[:,0]-cx)<=29)&(np.abs(C[:,1]-cy2)<=29)&(C[:,2]>0.01)
  T[m,:,2]*=(7.98/7.03);stats['am5_socket_tris']=int(m.sum())
  for c in pc['connectors']:
   if c['id']=='cpu.ihs':c['position_m'][2]=0.00798
  pc['ns043']['profile']='AM5';pc['ns043']['ihs_top_mm']=7.98;pc['id']=name+'_am5'
 normalize(pc,src)
 pc['ns045']=dict(experimental=True,base='NS044 583c94f',abs038='89d2c93 handoff received; VRM 24.0mm vs fitting base 22.98mm (ABS-038)',
  aio_fitting_clearance='measured east face x=-83.00mm in fitting band cpu_y+-38 z>18 (recess target -84, vertex compression); fitting tip -78.98mm => clearance 4.02mm; VRM/IO top z=34 xy-recessed west of tip, no overlap (rev2 correction of 5.02 claim)',
  eps_rear_fan='mATX/ITX EPS8 mouth 4mm from rear fan (ABS-038): keep-out declared, plug must enter +Z straight; ATX not affected' if name in('pf_matx','pf_itx') else 'EPS8 mouth clear of IO cover after notch',
  single_ihs='one IHS declared cpu.ihs; engine removes any duplicate cap (ABS-038)',
  eps8='IO cover notched to eps_x-11mm in eps band; EPS8 modelled base+8 pins pitch4.2+latch+rim, mouth z=15mm axis +Z',
  variant='pro_atx AM5 ihs 7.98' if am5 else 'standard',stats=stats,
  classification='generic-illustrative; commercialDisplayAllowed=false')
 out=os.path.join(OUT,f"{name}{'_am5' if am5 else ''}{'__lod1' if lod else ''}__v1.0__ns045exp.glb")
 sha=write(out,g,T,N,mt,pc,'mobo_ns045');rec(name+('_am5' if am5 else ''),lod,src,out,sha,len(T),str(stats))
def case_air(lod):
 src=os.path.join(SRC,f"case_air__black{'__lod1' if lod else ''}__v1.0.glb")
 g,T,N,mt=load(src);C=T.mean(1)
 old=[136+20*k for k in range(7)];new=[260-20.32*k for k in range(7)][::-1]
 moved=0
 for o,n in zip(old,new):
  m=(np.abs(C[:,1]-o)<=9.5)&(C[:,2]<-230)&(C[:,0]>25)&(np.abs(T[:,:,1]-o).max(1)<=13)&(T[:,:,2].max(1)<-228)
  T[m,:,1]+=(n-o);moved+=int(m.sum())
 pc=json.loads(json.dumps(g['asset']['extras']['piezaclave']))
 pc['layout']['slotCentresMm']=[round(x,2)for x in new];pc['layout']['slotPitchMm']=20.32
 normalize(pc,src)
 pc['ns045']=dict(experimental=True,slot_pitch='rear bands 20.0 -> 20.32 centred on ATX primary y=260 (board centre 272.5 + pcie -12.5)',
  slotCentresMm=[round(x,2)for x in new],oldCentresMm=old,moved_tris=moved,
  classification='generic-illustrative; commercialDisplayAllowed=false')
 out=os.path.join(OUT,f"case_air__black{'__lod1' if lod else ''}__v1.0__ns045exp.glb")
 sha=write(out,g,T,N,mt,pc,'case_ns045');rec('case_air__black',lod,src,out,sha,len(T),f'slots20.32 moved={moved}')
def gpu(name,lod):
 src=os.path.join(SRC,f"{name}{'__lod1' if lod else ''}__v1.0.glb")
 g,T,N,mt=load(src);P=T.reshape(-1,3);pc=json.loads(json.dumps(g['asset']['extras']['piezaclave']))
 conns=pc['connectors'];pcie=[c for c in conns if c['type']=='pcie-16x'][0]
 px,py,pz=[v*1000 for v in pcie['position_m']]
 pcie.update(id='pcie.edge',axis='-Y',insertion_axis='-Y',axis_source='geometry-inferred-ns045',
  mating='board pcie.x16 slot, contact centre; never a cable anchor')
 for c in conns:
  if 'pin' in c['type']:c.update(axis='-Z',axis_source='geometry-inferred-ns038/ns045',latch_side='+Y (top edge)')
 normalize(pc,src)
 pc['ns045']=dict(experimental=True,geometry='unchanged from original; reference metadata only',
  reference=dict(datum='pcie contact centre at connector position',bracket_plane_x_mm=round(float(P[:,0].min()),2),
   contact_to_bracket_mm=round(px-float(P[:,0].min()),2),contact_y_mm=py,contact_z_mm=pz,
   thickness_half_mm=round(float(P[:,2].max()),2),z_deviation_explained_mm=round(float(P[:,2].max())-abs(pz),2),
   y_deviation_note='contact at y=-height/2 (edge fingers); 5.25mm = thickness/2-|contact_z| on 316 (27.5-22.25), datum mix-up, not geometry error',
   board_slot='pcie.x16 centre x=-37 y=-12.5 z contact 5.5 housing top 11 (NS044 ATX)',
   chassis='slot centres 20.32 pitch, primary y=260 case_air NS045; bracket plane seats on rear wall',
   unified_datum='single datum = pcie contact centre; bracket plane, finger bottom y, slot housing and chassis centre all expressed from it (ABS-038 priority 2)',
   abs038_deviations='contacts 7.5mm short in z and 5.25mm low in y vs engine datum; 5.25 = thickness/2-|contact_z| datum mix explained; 7.5 and 46.5 vs 21 wall/bracket figures are engine-side datums not present in asset geometry: quantified here for Claude to align, geometry/connectors not displaced arbitrarily'))
 out=os.path.join(OUT,f"{name}{'__lod1' if lod else ''}__v1.0__ns045exp.glb")
 sha=write(out,g,T,N,mt,pc,'gpu_ns045');rec(name,lod,src,out,sha,len(T),'reference-metadata')
def pump(lod,swivel):
 up=(swivel=='up');swivel=bool(swivel)
 src=os.path.join(SRC,f"aio_pump-72__grafito{'__lod1' if lod else ''}__v1.0.glb")
 g,T,N,mt=load(src);mats=g['materials']
 silver=next((i for i,x in enumerate(mats)if 'silver' in x.get('name','')),0)
 dark=next((i for i,x in enumerate(mats)if 'obsidian' in x.get('name','')),0)
 cyan=next((i for i,x in enumerate(mats)if 'cyan' in x.get('name','')),dark)
 seg=10 if lod else 18;add=[];addm=[]
 def A(geom,mi):add.append(geom);addm.extend([mi]*len(geom[0]))
 exits=[]
 for sy in(-13,13):
  A(cyl((40,sy,0),(50,sy,0),8.2,seg),dark)          # collar
  A(cyl((50,sy,0),(53,sy,0),7.0,seg),silver)        # knurl ring
  if up:
   A(cyl((53,sy,0),(60,sy,0),6.2,seg),dark)
   A(cyl((60,sy,0),(60,sy+ (14 if sy>0 else -14),0),6.2,seg),silver)  # elbow up (+-Y board up when rotated), logo stays +Z
   exits.append([60,sy+(14 if sy>0 else -14),0])
  elif swivel:
   A(cyl((53,sy,0),(62,sy,9),6.2,seg),dark)
   A(cyl((62,sy,9),(66,sy,17),6.2,seg),silver)
   exits.append([66,sy,17])
  else:
   A(cyl((53,sy,0),(66,sy,0),6.2,seg),dark);exits.append([66,sy,0])
 # logo/screen disc on glass face z=24, oriented +Z, centred over cold plate x=-10
 T=np.vstack([T]+[a[0]for a in add]);N=np.vstack([N]+[a[1]for a in add]);mt=np.concatenate([mt,np.array(addm)])
 pc=json.loads(json.dumps(g['asset']['extras']['piezaclave']))
 for c in pc['connectors']:
  if c['type']=='hose':c.update(axis='+X' if not swivel else ('+-Y up swivel' if up else '+X+Z 45deg swivel'),axis_source='illustrative-ns045',
   fitting='swivel elbow, hose exit at declared exit point' if swivel else 'rigid straight')
 normalize(pc,src)
 pc['ns045']=dict(experimental=True,variant='swivel-up' if up else ('swivel45' if swivel else 'rigid'),
  anchors='cold-plate (-10,0,-24) and hose mouths (46,+-13,0) unchanged; body dims 92x72x48 unchanged',
  hose_exit_mm=exits,envelope_mm=dict(x=[-46,72],y=[-36,36] if not up else [-40,40],z=[-24,24]),
  logo='original logo retained on +Z glass face, readable from glass; no disc added (would cover it)',
  justification='swivel fittings documented on Kraken X-3/Corsair TITAN class (NS040, reviews not official sheet); illustrative, not SKU claim' if swivel else 'rigid baseline',
  classification='generic-illustrative; commercialDisplayAllowed=false')
 out=os.path.join(OUT,f"aio_pump-72__grafito{'_swivelup' if up else ('_swivel' if swivel else '')}{'__lod1' if lod else ''}__v1.0__ns045exp.glb")
 sha=write(out,g,T,N,mt,pc,'pump_ns045');rec('aio_pump-72'+('_swivelup' if up else ('_swivel' if swivel else '')),lod,src,out,sha,len(T),'swivel-up' if up else ('swivel' if swivel else 'rigid'))
def main():
 os.makedirs(OUT,exist_ok=True)
 for n in BOARDS:
  for lod in(0,1):board(n,lod)
 for lod in(0,1):board('pro_atx',lod,am5=True)
 for lod in(0,1):case_air(lod)
 for n in('gpu_3fan-316__grafito','gpu_3fan-330__blanco','gpu_2fan-249__grafito'):
  for lod in(0,1):gpu(n,lod)
 for sw in(False,True,'up'):
  for lod in(0,1):pump(lod,sw)
 json.dump(MAN,open('/home/hatch/workspace/piezaclave-3d/ns045/manifest.json','w'),indent=1)
 print('TOTAL',len(MAN))
if __name__=='__main__':main()
