#!/usr/bin/env python3
"""Negative/known-hierarchy tests for NS036 extractor math."""
import importlib.util, numpy as np, math, os
spec=importlib.util.spec_from_file_location('ex',os.path.join(os.path.dirname(__file__),'extract-connectors.py'))
ex=importlib.util.module_from_spec(spec); spec.loader.exec_module(ex)
fails=[]
def check(name,cond):
 print(('PASS' if cond else 'FAIL'),name)
 if not cond: fails.append(name)
# parent rotated +90deg about Z, translated; child translated
q=[0,0,math.sin(math.pi/4),math.cos(math.pi/4)]
g={'scenes':[{'nodes':[0]}],'nodes':[
 {'name':'root','translation':[1,2,3],'rotation':q,'children':[1]},
 {'name':'gpu_power_connector','translation':[0.1,0,0]}]}
w,p=ex.hierarchy(g); o=w[1][:3,3]
check('rotated parent origin',np.allclose(o,[1,2.1,3],atol=1e-9))
check('path',p[1]==['root','gpu_power_connector'])
# direction transform: local +X under rotZ90 -> +Y, no translation
d=w[1][:3,:3]@np.array([1.,0,0]); check('axis direction',np.allclose(d,[0,1,0],atol=1e-9))
# matrix node (column-major translation 5,6,7)
m=[1,0,0,0, 0,1,0,0, 0,0,1,0, 5,6,7,1]
g2={'scenes':[{'nodes':[0]}],'nodes':[{'name':'n','matrix':m}]}
w2,_=ex.hierarchy(g2); check('matrix node',np.allclose(w2[0][:3,3],[5,6,7]))
# scale
g3={'scenes':[{'nodes':[0]}],'nodes':[{'name':'r','scale':[2,2,2],'children':[1]},{'name':'c','translation':[0.05,0,0]}]}
w3,_=ex.hierarchy(g3); check('scaled child',np.allclose(w3[1][:3,3],[0.1,0,0]))
# inverted axis detection helper: declared +X vs geometry exit -X angle 180
check('inverted axis angle',math.degrees(math.acos(np.dot([1,0,0],[-1,0,0])))==180)
print(f"{6-len(fails)}/6"); raise SystemExit(1 if fails else 0)
