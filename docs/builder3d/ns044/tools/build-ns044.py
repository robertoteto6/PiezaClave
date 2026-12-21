#!/usr/bin/env python3
"""NS044 visual restoration: original board meshes, NS043 dimensional corrections.

Per-triangle spatial classification on the ORIGINAL merged mesh (detail kept:
IO, VRM/chipset heatsinks, capacitors, traces, latches), adapting only:
- Z datum: z=0 PCB component face, PCB slab rescaled to 1.57 mm
- socket/CPU region Z scaled so IHS top = NS043 profile height
- PCIe slot triangles translated Y onto 20.32 grid, housing top 11 mm
- ATX24/EPS8 mouths scaled to 18/15 mm + seated wall boxes (original rim
  floated; EPS8 absent on ATX families, added illustrative as in NS043)
Everything else: pure Z shift. XY layout untouched (verified NS041).
Connectors/extras copied from NS043 experimental (contract parity, LOD parity).
Originals and NS043 untouched. generic-illustrative, commercialDisplayAllowed=false.
"""
import json, struct, hashlib, os, math
import numpy as np

SRC = '/home/hatch/workspace/piezaclave-3d/ns028/work/models'
NS043 = '/home/hatch/workspace/piezaclave-3d/ns043/assets'
OUT = '/home/hatch/workspace/piezaclave-3d/ns044/assets'
CT = {5120:'b',5121:'B',5122:'h',5123:'H',5125:'I',5126:'f'}
NC = {'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}

BOARDS = {
 'motherboard_atx__grafito': dict(cpu=(-15,73.5),ihs=7.98,pcie_old=[-12.5,-60.5,-108.5],
   pcie_new=[-12.5,-53.14,-93.78],atx24=(109,53.5),eps8=(-82,138),eps_added=True,slot_x=(-95,25)),
 'pro_atx': dict(cpu=(-15,73.5),ihs=7.03,pcie_old=[-12.5,-60.5,-108.5],
   pcie_new=[-12.5,-53.14,-93.78],atx24=(109,53.5),eps8=(-82,138),eps_added=True,slot_x=(-95,25)),
 'pf_matx': dict(cpu=(-15,43),ihs=7.98,pcie_old=[-41,-89],
   pcie_new=[-41,-81.64],atx24=(109,23),eps8=(-75,116),eps_added=False,slot_x=(-95,25)),
 'pf_itx': dict(cpu=(-3,16),ihs=7.5,pcie_old=[-65],
   pcie_new=[-65],atx24=(74,20),eps8=(-38,79),eps_added=False,slot_x=(-55,60)),
}

def parse(path):
    d = open(path,'rb').read(); cl = struct.unpack('<I',d[12:16])[0]
    g = json.loads(d[20:20+cl]); off = 12; binchunk = b''
    while off+8 <= len(d):
        l,t = struct.unpack('<II',d[off:off+8]); off += 8
        if t == 0x004E4942: binchunk = d[off:off+l]
        off += l
    return g, binchunk

def acc(g,b,i):
    a = g['accessors'][i]; bv = g['bufferViews'][a['bufferView']]
    dt = np.dtype('<'+CT[a['componentType']]); n = NC[a['type']]
    return np.frombuffer(b,dtype=dt,count=a['count']*n,
        offset=bv.get('byteOffset',0)+a.get('byteOffset',0)).reshape(a['count'],n)

def box_tris(cx,cy,cz,w,h,d):
    x0,x1,y0,y1,z0,z1 = cx-w/2,cx+w/2,cy-h/2,cy+h/2,cz-d/2,cz+d/2
    faces=[([(x0,y0,z1),(x1,y0,z1),(x1,y1,z1),(x0,y1,z1)],(0,0,1)),
           ([(x1,y0,z0),(x0,y0,z0),(x0,y1,z0),(x1,y1,z0)],(0,0,-1)),
           ([(x0,y1,z1),(x1,y1,z1),(x1,y1,z0),(x0,y1,z0)],(0,1,0)),
           ([(x0,y0,z0),(x1,y0,z0),(x1,y0,z1),(x0,y0,z1)],(0,-1,0)),
           ([(x1,y0,z1),(x1,y0,z0),(x1,y1,z0),(x1,y1,z1)],(1,0,0)),
           ([(x0,y0,z0),(x0,y0,z1),(x0,y1,z1),(x0,y1,z0)],(-1,0,0))]
    P=[];N=[]
    for f,n in faces:
        for i in (0,1,2,0,2,3): P.append(f[i]); N.append(n)
    return np.array(P,float), np.array(N,float)

def transform(name,cfg,lod):
    base = f"{name}{'__lod1' if lod else ''}__v1.0.glb"
    g,b = parse(os.path.join(SRC,base))
    base_sha = hashlib.sha256(open(os.path.join(SRC,base),'rb').read()).hexdigest()
    g43,_ = parse(os.path.join(NS043,f"{name}{'__lod1' if lod else ''}__v1.0__ns043exp.glb"))
    # collect triangles per material: P (mm), N
    per_mat = {}
    for node in g['nodes']:
        if 'mesh' not in node: continue
        t = np.array(node.get('translation',[0,0,0]),float)*1000
        for pr in g['meshes'][node['mesh']]['primitives']:
            P = acc(g,b,pr['attributes']['POSITION']).astype(float)*1000 + t
            N = acc(g,b,pr['attributes']['NORMAL']).astype(float)
            I = acc(g,b,pr['indices']).ravel() if 'indices' in pr else np.arange(len(P))
            mi = pr.get('material',0)
            per_mat.setdefault(mi,[]).append((P[I],N[I]))
    # PCB front: modal low z plane = zmin + original thickness; from connectors:
    # cpu connector z + socket height above front. Use known slab: zmin..zf where
    # zf = percentile plane; measured NS042: ATX -16, mATX -15, ITX -13.5
    allP = np.vstack([p for v in per_mat.values() for p,_ in v])
    zmin = allP[:,2].min()
    zf = {'motherboard_atx__grafito':-16.0,'pro_atx':-16.0,'pf_matx':-15.0,'pf_itx':-13.5}[name]
    thick_old = zf - zmin
    cpu_conn = [c for c in g['asset']['extras']['piezaclave']['connectors']
                if c['type'] in ('cpu','socket')][0]['position_m'][2]*1000
    socket_old_top = cpu_conn - zf
    stats = dict(tris_in=0,socket=0,pcie=0,atx24=0,eps8=0,pcb=0,shift_only=0)
    out_mats = {}
    for mi,chunks in per_mat.items():
        P = np.vstack([c[0] for c in chunks]); N = np.vstack([c[1] for c in chunks])
        T = P.reshape(-1,3,3); TN = N.reshape(-1,3,3)
        C = T.mean(1)
        stats['tris_in'] += len(T)
        # base Z mapping
        Z = T[:,:,2].copy()
        below = Z < zf
        Z = np.where(below, (Z-zf)*(1.57/thick_old), Z-zf)
        T2 = T.copy(); T2[:,:,2] = Z; N2 = TN.copy()
        def zscale(mask,scale):
            T2[mask,:,2] = np.where(T2[mask,:,2]>0, T2[mask,:,2]*scale, T2[mask,:,2])
            N2[mask,:,2] /= scale
        cx,cy = cfg['cpu']
        m = (np.abs(C[:,0]-cx)<=29)&(np.abs(C[:,1]-cy)<=29)&(C[:,2]>zf+0.01)
        zscale(m, cfg['ihs']/socket_old_top); stats['socket'] += int(m.sum())
        for old,new in zip(cfg['pcie_old'],cfg['pcie_new']):
            m = (np.abs(C[:,1]-old)<=7)&(C[:,0]>=cfg['slot_x'][0])&(C[:,0]<=cfg['slot_x'][1])&(C[:,2]>zf+0.01)
            # housing top old 12 -> 11 (only slot-height geometry, z<=13.5 above front)
            mm = m & (C[:,2]-zf<=13.5)
            zscale(mm, 11.0/12.0)
            T2[m,:,1] += (new-old); stats['pcie'] += int(m.sum())
        ax,ay = cfg['atx24']
        mouth_old = max([c['position_m'][2]*1000 for c in g['asset']['extras']['piezaclave']['connectors']
                         if c['type'] in ('24-pin','atx24')]) - zf
        m = (np.abs(C[:,0]-ax)<=9)&(np.abs(C[:,1]-ay)<=30)&(C[:,2]>zf+0.01)
        zscale(m, 18.0/mouth_old); stats['atx24'] += int(m.sum())
        if not cfg['eps_added']:
            ex,ey = cfg['eps8']
            emouth_old = max([c['position_m'][2]*1000 for c in g['asset']['extras']['piezaclave']['connectors']
                              if c['type']=='eps8']) - zf
            m = (np.abs(C[:,0]-ex)<=12)&(np.abs(C[:,1]-ey)<=9)&(C[:,2]>zf+0.01)
            zscale(m, 15.0/emouth_old); stats['eps8'] += int(m.sum())
        stats['pcb'] += int((C[:,2]<zf-0.01).sum())
        # renormalize normals
        ln = np.linalg.norm(N2,axis=2,keepdims=True); ln[ln==0]=1; N2 = N2/ln
        out_mats[mi] = (T2.reshape(-1,3), N2.reshape(-1,3))
    # seated housing walls (NS043 dimensions) + EPS8 where absent
    mats = json.loads(json.dumps(g.get('materials',[])))
    dark_i = len(mats); mats.append({'name':'ns044_housing_dark',
        'pbrMetallicRoughness':{'baseColorFactor':[0.05,0.05,0.06,1],'metallicFactor':0.15,'roughnessFactor':0.62}})
    added = []
    ax,ay = cfg['atx24']
    for sx in (-1,1): added.append(box_tris(ax+sx*4.7,ay,9,1.6,52,18))
    for sy in (-1,1): added.append(box_tris(ax,ay+sy*25.2,9,11,1.6,18))
    ex,ey = cfg['eps8']
    for sy in (-1,1): added.append(box_tris(ex,ey+sy*4.2,7.5,17,1.6,15))
    for sx in (-1,1): added.append(box_tris(ex+sx*7.7,ey,7.5,1.6,10,15))
    if cfg['eps_added']:
        added.append(box_tris(ex,ey,0.8,15.4,8.4,1.6))
    AP = np.vstack([a[0] for a in added]); AN = np.vstack([a[1] for a in added])
    out_mats[dark_i] = (AP,AN)
    stats['added_wall_tris'] = len(AP)//3
    # write GLB
    binbuf=bytearray(); bvs=[]; accs=[]; prims=[]
    def add_acc(arr,comp,typ,target,minmax=False):
        raw=arr.tobytes(); off=len(binbuf); binbuf.extend(raw)
        while len(binbuf)%4: binbuf.append(0)
        bvs.append({'buffer':0,'byteOffset':off,'byteLength':len(raw),'target':target})
        a={'bufferView':len(bvs)-1,'componentType':comp,'count':len(arr),'type':typ}
        if minmax: a['min']=arr.min(0).tolist(); a['max']=arr.max(0).tolist()
        accs.append(a); return len(accs)-1
    maxz=0
    for mi,(P,N) in sorted(out_mats.items()):
        maxz=max(maxz,float(P[:,2].max()))
        key=np.hstack([P,N]).astype(np.float32)
        uniq,inv=np.unique(key,axis=0,return_inverse=True)
        pa=add_acc((uniq[:,:3]/1000).astype(np.float32),5126,'VEC3',34962,True)
        na=add_acc(uniq[:,3:].astype(np.float32),5126,'VEC3',34962)
        ia=add_acc(inv.astype(np.uint32),5125,'SCALAR',34963)
        prims.append({'attributes':{'POSITION':pa,'NORMAL':na},'indices':ia,'material':mi})
    pc = json.loads(json.dumps(g43['asset']['extras']['piezaclave']))
    pc['version']='ns044exp'
    pc['dimensions_mm']['depth']=round(maxz+1.57,2)
    pc['ns044']={'experimental':True,'base_asset':name,'base_sha256':base_sha,'lod':lod,
      'method':'original mesh per-triangle spatial adaptation; XY untouched; Z datum/PCB/IHS/PCIe-grid/mouths per NS043 contract ns043-geometry-contract/1',
      'detail_recovered':'original IO/VRM/chipset/caps/traces/latches retained; only seated housing walls added as boxes',
      'stats':stats,'classification':'generic-illustrative; commercialDisplayAllowed unchanged (false)'}
    gltf={'asset':{'version':'2.0','generator':'NS044 build-ns044.py','extras':{'piezaclave':pc}},
      'scene':0,'scenes':[{'nodes':[0]}],
      'nodes':[{'name':'root_motherboard','children':[1]},{'name':'mobo_restored','mesh':0}],
      'meshes':[{'name':'mobo_restored','primitives':prims}],'materials':mats,
      'bufferViews':bvs,'accessors':accs,'buffers':[{'byteLength':len(binbuf)}]}
    js=json.dumps(gltf,separators=(',',':')).encode(); js+=b' '*((-len(js))%4)
    bc=bytes(binbuf); bc+=b'\x00'*((-len(bc))%4)
    out=os.path.join(OUT,f"{name}{'__lod1' if lod else ''}__v1.0__ns044exp.glb")
    with open(out,'wb') as f:
        f.write(struct.pack('<III',0x46546C67,2,12+8+len(js)+8+len(bc)))
        f.write(struct.pack('<II',len(js),0x4E4F534A)); f.write(js)
        f.write(struct.pack('<II',len(bc),0x004E4942)); f.write(bc)
    tris43=sum(1 for _ in [0])
    return dict(asset=name,lod=lod,base_file=base,base_sha256=base_sha,
      ns043_file=os.path.basename(os.path.join(NS043,f"{name}{'__lod1' if lod else ''}__v1.0__ns043exp.glb")),
      experimental_file=os.path.basename(out),
      experimental_sha256=hashlib.sha256(open(out,'rb').read()).hexdigest(),
      bytes=os.path.getsize(out),tris=stats['tris_in']+stats['added_wall_tris'],stats=stats)

def main():
    os.makedirs(OUT,exist_ok=True); man=[]
    for name,cfg in BOARDS.items():
        for lod in (0,1):
            r=transform(name,cfg,lod); man.append(r); print(r['experimental_file'],r['bytes'],'tris',r['tris'],r['stats'])
    json.dump(man,open('/home/hatch/workspace/piezaclave-3d/ns044/manifest.json','w'),indent=1)

if __name__=='__main__': main()
