#!/usr/bin/env python3
"""NS035 negative tests: mutate a real GLB per defect category, assert detection."""
import json,struct,os,sys,shutil,tempfile,copy
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import importlib.util
spec=importlib.util.spec_from_file_location('v2',os.path.join(os.path.dirname(os.path.abspath(__file__)),'validate-assets-v2.py'))
v2=importlib.util.module_from_spec(spec); spec.loader.exec_module(v2)

SRC=os.path.expanduser('~/workspace/piezaclave-3d/ns032/work/models/gpu_3fan-316__grafito__v1.0.glb')
data=open(SRC,'rb').read()
jlen=struct.unpack('<I',data[12:16])[0]; G=json.loads(data[20:20+jlen])
rest=data[20+jlen:]  # BIN chunk onwards
BIN_OFF=20+jlen+8

def build(g,binmut=None,headmut=None):
    js=json.dumps(g).encode(); js+=b' '*(4-len(js)%4 if len(js)%4 else 0)
    binchunk=bytearray(rest)
    if binmut: binmut(binchunk)
    total=12+8+len(js)+len(binchunk)
    head=struct.pack('<III',0x46546C67,2,total)
    if headmut: head=headmut(bytearray(head))
    return bytes(head)+struct.pack('<II',len(js),0x4E4F534A)+js+bytes(binchunk)

def pos_accessor(g):
    return g['meshes'][0]['primitives'][0]['attributes']['POSITION']
def acc_off(g,idx):
    a=g['accessors'][idx]; bv=g['bufferViews'][a['bufferView']]
    return 8+bv.get('byteOffset',0)+a.get('byteOffset',0)  # within rest (chunk header 8)

CASES=[]
def case(name,fn,expect):
    CASES.append((name,fn,expect))

case('bad magic',lambda: build(G,headmut=lambda h:(h.__setitem__(0,0x58),bytes(h))[1]),'bad magic')
case('truncated file',lambda: data[:len(data)//2],'overruns')
case('header length mismatch',lambda: build(G,headmut=lambda h:(struct.pack_into('<I',h,8,999),bytes(h))[1]),'header length')
def sha_case(): return data
case('SHA mismatch vs manifest',sha_case,'SHA-256 mismatch')
def bv_overrun():
    g=copy.deepcopy(G); g['bufferViews'][0]['byteLength']+=10**7; return build(g)
case('bufferView overrun',bv_overrun,'overruns BIN')
def acc_overrun():
    g=copy.deepcopy(G); g['accessors'][pos_accessor(g)]['count']+=10**6; return build(g)
case('accessor overrun',acc_overrun,'overruns BIN')
def bad_acc_ref():
    g=copy.deepcopy(G); g['meshes'][0]['primitives'][0]['attributes']['POSITION']=9999; return build(g)
case('accessor ref out of range',bad_acc_ref,'out of range')
def nan_pos():
    g=copy.deepcopy(G); off=acc_off(g,pos_accessor(g))
    return build(g,binmut=lambda b: struct.pack_into('<f',b,off,float('nan')))
case('NaN position',nan_pos,'NaN/Inf positions')
def inf_pos():
    g=copy.deepcopy(G); off=acc_off(g,pos_accessor(g))
    return build(g,binmut=lambda b: struct.pack_into('<f',b,off,float('inf')))
case('Inf position',inf_pos,'NaN/Inf positions')
def degen():
    g=copy.deepcopy(G); pr=g['meshes'][0]['primitives'][0]
    off=acc_off(g,pr['indices']); ct=g['accessors'][pr['indices']]['componentType']
    fmt='<I' if ct==5125 else '<H'
    def mut(b):
        struct.pack_into(fmt,b,off,0); struct.pack_into(fmt,b,off+struct.calcsize(fmt),0); struct.pack_into(fmt,b,off+2*struct.calcsize(fmt),0)
    return build(g,binmut=mut)
case('degenerate triangle',degen,'degenerate')
def idx_oob():
    g=copy.deepcopy(G); pr=g['meshes'][0]['primitives'][0]
    off=acc_off(g,pr['indices']); ct=g['accessors'][pr['indices']]['componentType']
    fmt='<I' if ct==5125 else '<H'
    return build(g,binmut=lambda b: struct.pack_into(fmt,b,off,60000 if fmt=='<H' else 10**7))
case('index out of range',idx_oob,'index out of range')
def bad_normal():
    g=copy.deepcopy(G); pr=g['meshes'][0]['primitives'][0]
    if 'NORMAL' not in pr['attributes']: return None
    off=acc_off(g,pr['attributes']['NORMAL'])
    return build(g,binmut=lambda b: struct.pack_into('<fff',b,off,5.0,0,0))
case('non-unit normal',bad_normal,'non-unit normals')
def mat_ref():
    g=copy.deepcopy(G); g['meshes'][0]['primitives'][0]['material']=999; return build(g)
case('material ref out of range',mat_ref,'material ref')
def tex_ref():
    g=copy.deepcopy(G); g.setdefault('textures',[]).append({'source':999}); return build(g)
case('texture source ref',tex_ref,'texture')
def cycle():
    g=copy.deepcopy(G); g['nodes'][0].setdefault('children',[]).append(0); return build(g)
case('node graph cycle',cycle,'cycle')
def zero_scale():
    g=copy.deepcopy(G); g['nodes'][0]['scale']=[0,1,1]; return build(g)
case('zero scale',zero_scale,'zero scale')
def nonuniform():
    g=copy.deepcopy(G); g['nodes'][0]['scale']=[1,2,1]; return build(g)
case('non-uniform scale',nonuniform,'non-uniform scale')
def minmax():
    g=copy.deepcopy(G); a=g['accessors'][pos_accessor(g)]; a['min']=[x+1 for x in a['min']]; return build(g)
case('accessor min/max mismatch',minmax,'min mismatch')
def no_materials():
    g=copy.deepcopy(G); g['materials']=[]; 
    for m in g['meshes']:
        for pr in m['primitives']: pr.pop('material',None)
    return build(g)
case('no materials',no_materials,'no materials')

def main():
    tmp=tempfile.mkdtemp(); passed=failed=skipped=0; lines=[]
    for name,fn,expect in CASES:
        blob=fn()
        if blob is None: skipped+=1; lines.append(f'SKIP {name}'); continue
        p=os.path.join(tmp,'mut.glb'); open(p,'wb').write(blob)
        exp='0'*64 if name.startswith('SHA') else None
        errs,warns,info=v2.check(p,exp)
        found=any(expect in e for e in errs+warns)
        if found: passed+=1; lines.append(f'PASS {name}: detected "{expect}"')
        else: failed+=1; lines.append(f'FAIL {name}: expected "{expect}", got errs={errs} warns={warns}')
    # LOD pairing + duplicate checks via CSV logic exercised in main validator run
    print('\n'.join(lines)); print(f'{passed} passed, {failed} failed, {skipped} skipped of {len(CASES)}')
    shutil.rmtree(tmp)
    return 1 if failed else 0
if __name__=='__main__': sys.exit(main())
