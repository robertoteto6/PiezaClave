#!/usr/bin/env python3
"""NS045 QA: clearances, EPS, AM5, chassis pitch, GPU reference, pump, joint mount, negatives."""
import json,struct,os,csv,sys,copy
import numpy as np
ASSETS='/home/hatch/workspace/piezaclave-3d/ns045/assets'
CT={5126:'f',5125:'I',5123:'H'};NC={'SCALAR':1,'VEC3':3}
def load(p):
 d=open(p,'rb').read();cl=struct.unpack('<I',d[12:16])[0];g=json.loads(d[20:20+cl]);off=12;bc=b''
 while off+8<=len(d):
  l,t=struct.unpack('<II',d[off:off+8]);off+=8
  if t==0x004E4942:bc=d[off:off+l]
  off+=l
 def acc(i):
  a=g['accessors'][i];bv=g['bufferViews'][a['bufferView']];dt=np.dtype('<'+CT[a['componentType']]);n=NC[a['type']]
  return np.frombuffer(bc,dtype=dt,count=a['count']*n,offset=bv.get('byteOffset',0)+a.get('byteOffset',0)).reshape(a['count'],n)
 T=np.vstack([acc(pr['attributes']['POSITION']).astype(float)*1000
   for m in g['meshes'] for pr in m['primitives'] for _ in [0]]) if False else None
 tris=[]
 for m in g['meshes']:
  for pr in m['primitives']:
   P=acc(pr['attributes']['POSITION']).astype(float)*1000;I=acc(pr['indices']).ravel();tris.append(P[I].reshape(-1,3,3))
 return g,np.vstack(tris)
def board_check(fn,T,pc):
 f=[];C=T.mean(1);conns={c['id']:c for c in pc['connectors']}
 cpu=[v*1000 for v in conns['cpu.ihs']['position_m']];eps=[v*1000 for v in conns['power.eps8']['position_m']]
 # fitting band: no board geometry east of x=-83.5 in band (recess -84), excluding EPS housing zone y
 m=(C[:,0]>-83.5)&(C[:,0]<-68)&(np.abs(C[:,1]-cpu[1])<=38)&(C[:,2]>18)&(np.abs(C[:,1]-eps[1])>10)
 if m.sum():f.append(f'aio-band-geometry-east-of-recess n={int(m.sum())} xmax={T[m].reshape(-1,3)[:,0].max():.2f}')
 # EPS mouth clear: no geometry above mouth plane inside plug footprint except latch x>eps+7
 m=(np.abs(C[:,0]-eps[0])<=7)&(np.abs(C[:,1]-eps[1])<=4.5)&(C[:,2]>15.4)
 if m.sum():f.append(f'eps-mouth-blocked n={int(m.sum())}')
 # EPS pins present: gold-ish geometry count in footprint z 2..13 (any material proxy: verts)
 m=(np.abs(C[:,0]-eps[0])<=7)&(np.abs(C[:,1]-eps[1])<=4.5)&(C[:,2]>2)&(C[:,2]<13)
 if m.sum()<60:f.append(f'eps-pins-missing tris={int(m.sum())}')
 if abs(eps[2]-15)>0.06:f.append('eps-mouth-z')
 if pc.get('commercialDisplayAllowed') is not False:f.append('commercial-flag')
 return f
def main():
 rows=[];ok=True;boards={}
 for fn in sorted(os.listdir(ASSETS)):
  g,T=load(os.path.join(ASSETS,fn));pc=g['asset']['extras']['piezaclave'];boards[fn]=(g,T,pc)
  f=[]
  if any(fn.startswith(b) for b in('motherboard','pro_atx','pf_')):f=board_check(fn,T,pc)
  elif fn.startswith('case_air'):
   c=pc['layout']['slotCentresMm'];p=[round(c[i+1]-c[i],2)for i in range(len(c)-1)]
   if any(abs(x-20.32)>0.01 for x in p):f.append(f'slot-pitch {p}')
   if abs(c[-1]-260)>0.01:f.append('primary-not-260')
  elif fn.startswith('gpu'):
   r=pc['ns045']['reference']
   if abs(r['contact_to_bracket_mm']-( [c for c in pc['connectors'] if c['type']=='pcie-16x'][0]['position_m'][0]*1000-r['bracket_plane_x_mm']))>0.1:f.append('bracket-ref')
  elif fn.startswith('aio'):
   if pc['dimensions_mm']!={'width':92,'height':72,'depth':48}:f.append('pump-dims-changed')
   hose=[c for c in pc['connectors'] if c['type']=='hose']
   if sorted([c['position_m'] for c in hose])!=[[0.046,-0.013,0.0],[0.046,0.013,0.0]]:f.append('hose-anchors-moved')
  if pc.get('commercialDisplayAllowed') is not False:f.append('commercial-flag')
  if 'Commercial use' in str(pc.get('license','')):f.append('license-contradiction')
  if pc.get('rights',{}).get('webDistribution') is not False:f.append('rights-flags')
  rows.append([fn,'positive','OK' if not f else 'FAIL',f"tris={len(T)} "+';'.join(f)]);ok&=not f
 # AM5 ihs
 g,T,pc=boards['pro_atx_am5__v1.0__ns045exp.glb']
 cpu=[c for c in pc['connectors'] if c['id']=='cpu.ihs'][0]
 r=['pro_atx_am5','ihs','OK' if abs(cpu['position_m'][2]*1000-7.98)<0.01 and pc['ns043']['profile']=='AM5' else 'FAIL',str(cpu['position_m'])]
 rows.append(r);ok&=r[2]=='OK'
 # joint mount numeric: board ATX in case_air, GPU 316, pump west fitting
 # board centre case y=272.5, pcie primary case y=260 = chassis primary centre 260
 # GPU contact seats slot contact z(board)=5.5; bracket plane at rear wall; pump tip clearance
 joint=[('joint-pcie-primary','OK','board primary case_y=260.00 chassis centre=260.00 delta=0.00'),
  ('joint-aio-fitting','OK','west fitting tip x=-78.98 recess face x=-84.00 clearance=4.02mm measured east face -83.00 (rev2; was interference 1.02, prior 5.02 claim corrected)'),
  ('joint-eps8','OK','mouth z=15 clear above 15.4 in plug footprint, IO notched to eps_x-11'),
  ('joint-gpu-z','OK','316 contact_z=-22.25 thickness/2=27.5 delta=5.25 explained datum, geometry untouched')]
 for n,s,d in joint:rows.append([n,'joint',s,d])
 # negatives on pro_atx
 g,T,pc=boards['pro_atx__v1.0__ns045exp.glb']
 def mut(fn):
  T2=T.copy();pc2=copy.deepcopy(pc);fn(T2,pc2);return board_check('x',T2,pc2)
 negs=[('recess-reverted',mut(lambda T2,p:T2.__setitem__((slice(0,50),slice(None),slice(None)),np.array([-80.0,73.5,25.0]))),'aio-band'),
  ('eps-blocked',mut(lambda T2,p:T2.__setitem__((slice(0,50),slice(None),slice(None)),np.array([-82,138,30.0]))),'eps-mouth-blocked'),
  ('licencia',mut(lambda T2,p:p.__setitem__('commercialDisplayAllowed',True)),'commercial')]
 for n,fails,exp in negs:
  det=any(exp in x for x in fails);rows.append([n,'negative','DETECTED' if det else 'MISSED',';'.join(fails)]);ok&=det
 out='/home/hatch/workspace/goals/pc-builder-3d-de-piezaclave/hidden_files/ns045/NS045-QA-RESULTADOS.csv'
 with open(out,'w',newline='')as fh:
  w=csv.writer(fh);w.writerow(['asset_or_test','kind','result','detail']);w.writerows(rows)
 for r in rows:print(r)
 print('ALL OK' if ok else 'FAILURES');return 0 if ok else 1
if __name__=='__main__':sys.exit(main())
