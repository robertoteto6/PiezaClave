#!/usr/bin/env python3
"""NS035 independent GLB quality gate (stdlib + numpy). No engine adapters.
Checks: header/chunks, glTF refs, buffers/bufferViews/accessors bounds,
indices range, finite positions, accessor min/max vs computed, degenerate
triangles, normals, materials/textures/images refs, node graph cycles,
transforms/scales, bbox/dims, SHA vs manifest. LOD pairing done by caller.
Usage: validate-assets-v2.py <models_dir> [--manifest inventory.csv] [--csv out.csv] [--json out.json]
Exit 1 if any critical error.
"""
import json, struct, hashlib, sys, os, glob, csv, math, argparse
import numpy as np

CT = {5120:('b',1),5121:('B',1),5122:('h',2),5123:('H',2),5125:('I',4),5126:('f',4)}
NC = {'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT2':4,'MAT3':9,'MAT4':16}

def parse(data):
    errs=[]
    if len(data)<20: return None,None,['truncated header']
    magic,ver,length=struct.unpack('<III',data[:12])
    if magic!=0x46546C67: errs.append('bad magic')
    if ver!=2: errs.append(f'glTF version {ver} != 2')
    if length!=len(data): errs.append(f'header length {length} != file {len(data)}')
    off=12; gltf=None; binchunk=None; seen=[]
    while off+8<=len(data):
        clen,ctype=struct.unpack('<II',data[off:off+8]); off+=8
        if clen%4: errs.append('chunk not 4-byte aligned')
        if off+clen>len(data): errs.append('chunk overruns file'); break
        chunk=data[off:off+clen]; seen.append(ctype)
        if ctype==0x4E4F534A:
            try: gltf=json.loads(chunk)
            except Exception as e: errs.append(f'JSON chunk: {e}')
        elif ctype==0x004E4942: binchunk=chunk
        off+=clen
    if gltf is None: errs.append('missing JSON chunk')
    if seen and seen[0]!=0x4E4F534A: errs.append('JSON chunk not first')
    return gltf,binchunk,errs

def accessor_array(g,binchunk,idx,errs):
    accs=g.get('accessors',[])
    if not (0<=idx<len(accs)): errs.append(f'accessor ref {idx} out of range'); return None
    a=accs[idx]
    if a.get('componentType') not in CT: errs.append(f'accessor {idx} bad componentType'); return None
    if a.get('type') not in NC: errs.append(f'accessor {idx} bad type'); return None
    fmt,sz=CT[a['componentType']]; ncomp=NC[a['type']]
    if 'bufferView' not in a:
        if a.get('sparse'): return np.zeros((a['count'],ncomp))
        errs.append(f'accessor {idx} no bufferView/sparse'); return None
    bvs=g.get('bufferViews',[])
    if not (0<=a['bufferView']<len(bvs)): errs.append(f'accessor {idx} bufferView ref out of range'); return None
    bv=bvs[a['bufferView']]
    if binchunk is None: errs.append('missing BIN chunk'); return None
    stride=bv.get('byteStride', sz*ncomp)
    start=bv.get('byteOffset',0)+a.get('byteOffset',0)
    need=start+ (a['count']-1)*stride + sz*ncomp if a['count'] else start
    if need>len(binchunk): errs.append(f'accessor {idx} overruns BIN ({need}>{len(binchunk)})'); return None
    dt=np.dtype('<'+fmt)
    if stride==sz*ncomp:
        arr=np.frombuffer(binchunk,dtype=dt,count=a['count']*ncomp,offset=start).reshape(a['count'],ncomp)
    else:
        raw=np.frombuffer(binchunk,dtype=np.uint8,count=(a['count']-1)*stride+sz*ncomp,offset=start)
        arr=np.lib.stride_tricks.as_strided(raw,shape=(a['count'],ncomp),strides=(stride,sz)).view(dt).reshape(a['count'],ncomp)
    return arr

def check(path, expected_sha=None):
    data=open(path,'rb').read(); sha=hashlib.sha256(data).hexdigest()
    g,binchunk,errs=parse(data); warns=[]; info={'sha256':sha,'bytes':len(data)}
    if expected_sha and sha!=expected_sha: errs.append('SHA-256 mismatch vs manifest')
    if g is None: return errs,warns,info
    if str(g.get('asset',{}).get('version','')) not in ('2.0','2'): errs.append('asset.version != 2.0')
    bufs=g.get('buffers',[])
    if bufs and binchunk is not None and bufs[0].get('byteLength',0)>len(binchunk):
        errs.append('buffer byteLength > BIN chunk')
    for i,bv in enumerate(g.get('bufferViews',[])):
        if binchunk is not None and bv.get('byteOffset',0)+bv.get('byteLength',0)>len(binchunk):
            errs.append(f'bufferView {i} overruns BIN')
        if bv.get('buffer',0)>=max(len(bufs),1): errs.append(f'bufferView {i} buffer ref out of range')
    # materials / textures / images refs
    for i,t in enumerate(g.get('textures',[])):
        if 'source' in t and not (0<=t['source']<len(g.get('images',[]))): errs.append(f'texture {i} source ref')
        if 'sampler' in t and not (0<=t['sampler']<len(g.get('samplers',[]))): errs.append(f'texture {i} sampler ref')
    for i,im in enumerate(g.get('images',[])):
        if 'bufferView' in im and not (0<=im['bufferView']<len(g.get('bufferViews',[]))): errs.append(f'image {i} bufferView ref')
    def texref(o):
        if isinstance(o,dict):
            if 'index' in o and any(k.endswith('Texture') or k=='index' for k in o):
                pass
            for k,v in o.items():
                if k.endswith('Texture') and isinstance(v,dict) and 'index' in v:
                    if not (0<=v['index']<len(g.get('textures',[]))): errs.append(f'material texture ref {v["index"]}')
                else: texref(v)
    for m in g.get('materials',[]): texref(m)
    info['materials']=len(g.get('materials',[])); info['textures']=len(g.get('textures',[]))
    if not g.get('materials'): warns.append('no materials')
    # nodes graph + transforms
    nodes=g.get('nodes',[]); info['nodes']=len(nodes)
    state={}
    def visit(i,stack):
        if not (0<=i<len(nodes)): errs.append(f'node ref {i} out of range'); return
        if state.get(i)==1: errs.append('node graph cycle'); return
        if state.get(i)==2: return
        state[i]=1; n=nodes[i]
        for key in ('translation','rotation','scale'):
            if key in n and not all(math.isfinite(x) for x in n[key]): errs.append(f'node {i} {key} non-finite')
        if 'scale' in n and any(abs(x)<1e-9 for x in n['scale']): errs.append(f'node {i} zero scale')
        if 'scale' in n and len(set(round(abs(x),6) for x in n['scale']))>1: warns.append(f'node {i} non-uniform scale {n["scale"]}')
        if 'rotation' in n:
            q=n['rotation']; norm=math.sqrt(sum(x*x for x in q))
            if abs(norm-1)>1e-3: warns.append(f'node {i} quaternion norm {norm:.4f}')
        if 'mesh' in n and not (0<=n['mesh']<len(g.get('meshes',[]))): errs.append(f'node {i} mesh ref')
        for c in n.get('children',[]): visit(c,stack+[i])
        state[i]=2
    for s in g.get('scenes',[]):
        for r in s.get('nodes',[]): visit(r,[])
    for i in range(len(nodes)):
        if i not in state: visit(i,[])
    # meshes geometry
    tris=0; degen=0; verts=0; allmin=None; allmax=None
    for mi,m in enumerate(g.get('meshes',[])):
        for pi,pr in enumerate(m.get('primitives',[])):
            attrs=pr.get('attributes',{})
            if 'POSITION' not in attrs: errs.append(f'mesh {mi} prim {pi} missing POSITION'); continue
            pos=accessor_array(g,binchunk,attrs['POSITION'],errs)
            if pos is None: continue
            pos=pos.astype(np.float64); verts+=len(pos)
            if not np.isfinite(pos).all(): errs.append(f'mesh {mi} prim {pi} NaN/Inf positions'); continue
            acc=g['accessors'][attrs['POSITION']]
            cmin,cmax=pos.min(axis=0),pos.max(axis=0)
            if 'min' in acc and np.max(np.abs(np.array(acc['min'])-cmin))>1e-4: warns.append(f'mesh {mi} prim {pi} accessor min mismatch')
            if 'max' in acc and np.max(np.abs(np.array(acc['max'])-cmax))>1e-4: warns.append(f'mesh {mi} prim {pi} accessor max mismatch')
            allmin=cmin if allmin is None else np.minimum(allmin,cmin)
            allmax=cmax if allmax is None else np.maximum(allmax,cmax)
            if 'NORMAL' in attrs:
                nor=accessor_array(g,binchunk,attrs['NORMAL'],errs)
                if nor is not None:
                    nor=nor.astype(np.float64)
                    if not np.isfinite(nor).all(): errs.append(f'mesh {mi} prim {pi} NaN/Inf normals')
                    else:
                        ln=np.linalg.norm(nor,axis=1)
                        bad=int(np.sum((ln<0.9)|(ln>1.1)))
                        if bad: warns.append(f'mesh {mi} prim {pi} {bad} non-unit normals')
            else: warns.append(f'mesh {mi} prim {pi} no NORMAL')
            if 'material' in pr and not (0<=pr['material']<len(g.get('materials',[]))): errs.append(f'mesh {mi} prim {pi} material ref')
            mode=pr.get('mode',4)
            if 'indices' in pr:
                idx=accessor_array(g,binchunk,pr['indices'],errs)
                if idx is None: continue
                idx=idx.reshape(-1).astype(np.int64)
                if len(idx) and (idx.min()<0 or idx.max()>=len(pos)): errs.append(f'mesh {mi} prim {pi} index out of range'); continue
            else:
                idx=np.arange(len(pos))
            if mode==4:
                if len(idx)%3: warns.append(f'mesh {mi} prim {pi} index count not multiple of 3')
                t=idx[:len(idx)//3*3].reshape(-1,3); tris+=len(t)
                a,b,c=pos[t[:,0]],pos[t[:,1]],pos[t[:,2]]
                area=np.linalg.norm(np.cross(b-a,c-a),axis=1)/2
                degen+=int(np.sum(area<1e-12))
    info['triangles']=tris; info['vertices']=verts; info['degenerate']=degen
    if degen: warns.append(f'{degen} degenerate triangles')
    if allmin is not None:
        dims=(allmax-allmin)*1000.0  # glTF metres -> mm (library convention verified NS034)
        info['dims_mm']='x'.join(f'{d:.1f}' for d in dims)
        if np.any(dims<=0): warns.append(f'flat/zero bbox dimension {info["dims_mm"]}')
    else: errs.append('no geometry')
    return errs,warns,info

def main():
    ap=argparse.ArgumentParser(); ap.add_argument('dir'); ap.add_argument('--manifest'); ap.add_argument('--csv'); ap.add_argument('--json')
    a=ap.parse_args(); manifest={}
    if a.manifest:
        for r in csv.DictReader(open(a.manifest)): manifest[r['id']]=r
    rows=[]; crit=0
    for p in sorted(glob.glob(os.path.join(a.dir,'*.glb'))):
        name=os.path.basename(p)[:-4]; exp=manifest.get(name,{}).get('sha256')
        errs,warns,info=check(p,exp)
        fam=manifest.get(name,{}).get('family','?'); lod='lod1' if '__lod1__' in name else 'lod0'
        status='ERROR' if errs else ('WARN' if warns else 'OK')
        if errs: crit+=1
        rows.append({'id':name,'family':fam,'lod':lod,'status':status,'bytes':info['bytes'],
            'triangles':info.get('triangles',0),'vertices':info.get('vertices',0),'degenerate':info.get('degenerate',0),
            'dims_mm':info.get('dims_mm',''),'materials':info.get('materials',0),'textures':info.get('textures',0),
            'nodes':info.get('nodes',0),'sha256':info['sha256'],'errors':'; '.join(errs),'warnings':'; '.join(warns)})
    # LOD pairing + duplicates appended as warnings
    byid={r['id']:r for r in rows}
    for r in rows:
        if r['lod']=='lod1':
            base=r['id'].replace('__lod1__','__')
            if base not in byid: r['warnings']=(r['warnings']+'; LOD1 without LOD0 pair').strip('; ')
            else:
                b=byid[base]
                if r['dims_mm']!=b['dims_mm']: r['warnings']=(r['warnings']+f'; LOD dims differ {r["dims_mm"]} vs {b["dims_mm"]}').strip('; ')
                if r['triangles']>b['triangles']: r['warnings']=(r['warnings']+'; LOD1 more triangles than LOD0').strip('; ')
                if r['status']=='OK' and r['warnings']: r['status']='WARN'
    from collections import Counter
    hashes=Counter(r['sha256'] for r in rows)
    for r in rows:
        if hashes[r['sha256']]>1: r['warnings']=(r['warnings']+'; duplicate SHA-256').strip('; '); r['status']='WARN' if r['status']=='OK' else r['status']
    if a.csv:
        with open(a.csv,'w',newline='') as f:
            w=csv.DictWriter(f,fieldnames=list(rows[0].keys())); w.writeheader(); w.writerows(rows)
    if a.json: json.dump(rows,open(a.json,'w'),indent=1)
    print(f"{len(rows)} GLB, {crit} critical, {sum(1 for r in rows if r['status']=='WARN')} warn, {sum(1 for r in rows if r['status']=='OK')} ok")
    print(f"bytes {sum(r['bytes'] for r in rows)} triangles {sum(r['triangles'] for r in rows)} degenerate {sum(r['degenerate'] for r in rows)}")
    return 1 if crit else 0

if __name__=='__main__': sys.exit(main())
