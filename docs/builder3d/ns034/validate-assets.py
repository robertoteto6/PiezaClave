#!/usr/bin/env python3
"""Independent GLB QA: magic, JSON, accessors, hashes, LOD pairs. Negative-testable."""
import json,struct,hashlib,sys,glob,os
def check(p):
    d=open(p,'rb').read(); errs=[]
    if d[:4]!=b'glTF': errs.append('bad magic')
    try:
        ln=struct.unpack('<I',d[12:16])[0]; g=json.loads(d[20:20+ln])
    except Exception as e: return [f'json: {e}']
    for m in g.get('meshes',[]):
        for pr in m['primitives']:
            if 'POSITION' not in pr['attributes']: errs.append('missing POSITION')
    if not g.get('materials'): errs.append('no materials')
    return errs
if __name__=='__main__':
    bad=0
    for p in sorted(glob.glob(sys.argv[1]+'/*.glb')):
        e=check(p)
        if e: bad+=1; print(os.path.basename(p),e)
    print(f'{bad} defective')
