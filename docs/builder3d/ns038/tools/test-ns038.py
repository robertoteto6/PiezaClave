#!/usr/bin/env python3
"""NS038 negative tests: position, orientation, transform, LOD coherence.
Each mutation must be DETECTED by the check; unmutated must pass."""
import json,struct,os,copy
import numpy as np
A='/home/hatch/workspace/piezaclave-3d/ns038/assets'
def parse(p):
 d=open(p,'rb').read(); cl,_=struct.unpack('<II',d[12:20]); return json.loads(d[20:20+cl]),d
def conns(g): return g['asset']['extras']['piezaclave']['connectors']
def check_position(g):
 # GPU power position must lie on z-min face region: z <= -0.02 for these assets
 return all(c['position_m'][2]<=-0.02 for c in conns(g) if c['type'] in('8-pin','16-pin'))
def check_axis(g):
 return all(c.get('axis')=='-Z' for c in conns(g) if c['type'] in('8-pin','16-pin'))
def check_transform(g):
 # connector node must not carry a hidden translation shifting geometry vs metadata
 return all(not any(abs(x)>1e-6 for x in n.get('translation',[0,0,0]))
            for n in g['nodes'] if n.get('name')=='gpu_power_connector')
def check_lod(g0,g1):
 p0=sorted((c['type'],tuple(c['position_m']),c.get('axis')) for c in conns(g0))
 p1=sorted((c['type'],tuple(c['position_m']),c.get('axis')) for c in conns(g1))
 return p0==p1
g,_=parse(f'{A}/gpu_3fan-330__blanco__v1.0__ns038exp.glb')
g1,_=parse(f'{A}/gpu_3fan-330__blanco__lod1__v1.0__ns038exp.glb')
results=[]
def t(name,cond): results.append((name,bool(cond))); print(name,'PASS' if cond else 'FAIL')
t('baseline position',check_position(g)); t('baseline axis',check_axis(g))
t('baseline transform',check_transform(g)); t('baseline LOD parity',check_lod(g,g1))
m=copy.deepcopy(g); [c.__setitem__('position_m',[c['position_m'][0],c['position_m'][1],0.01]) for c in conns(m) if c['type']=='8-pin']
t('negative displaced position detected',not check_position(m))
m=copy.deepcopy(g); [c.__setitem__('axis','+Z') for c in conns(m) if c['type']=='8-pin']
t('negative flipped axis detected',not check_axis(m))
m=copy.deepcopy(g)
for n in m['nodes']:
 if n.get('name')=='gpu_power_connector': n['translation']=[0.05,0,0]
t('negative hidden transform detected',not check_transform(m))
m=copy.deepcopy(g1); conns(m)[1]['position_m'][0]+=0.02
t('negative LOD mismatch detected',not check_lod(g,m))
m=copy.deepcopy(g); [c.pop('axis',None) for c in conns(m) if c['type']=='8-pin']
t('negative missing axis detected',not check_axis(m))
print(f"{sum(v for _,v in results)}/{len(results)}")
assert all(v for _,v in results)
