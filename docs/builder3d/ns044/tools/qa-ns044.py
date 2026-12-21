#!/usr/bin/env python3
"""NS044 geometric QA on real meshes + negatives + chassis PCIe slot centres."""
import json,struct,os,copy,csv,sys
import numpy as np
ASSETS='/home/hatch/workspace/piezaclave-3d/ns044/assets'
CASES='/home/hatch/workspace/piezaclave-3d/ns028/work/models'
CT={5120:'b',5121:'B',5122:'h',5123:'H',5125:'I',5126:'f'}; NC={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}
def parse(path):
    d=open(path,'rb').read(); cl=struct.unpack('<I',d[12:16])[0]
    g=json.loads(d[20:20+cl]); off=12; bc=b''
    while off+8<=len(d):
        l,t=struct.unpack('<II',d[off:off+8]); off+=8
        if t==0x004E4942: bc=d[off:off+l]
        off+=l
    return g,bc
def acc(g,b,i):
    a=g['accessors'][i]; bv=g['bufferViews'][a['bufferView']]
    dt=np.dtype('<'+CT[a['componentType']]); n=NC[a['type']]
    return np.frombuffer(b,dtype=dt,count=a['count']*n,offset=bv.get('byteOffset',0)+a.get('byteOffset',0)).reshape(a['count'],n)
def extract(path):
    g,b=parse(path); pc=g['asset']['extras']['piezaclave']
    P=np.vstack([acc(g,b,pr['attributes']['POSITION']).astype(float)*1000
                 for m in g['meshes'] for pr in m['primitives']])
    tris=sum(len(acc(g,b,pr['indices']))//3 for m in g['meshes'] for pr in m['primitives'])
    return {'pc':pc,'P':P,'tris':tris,'conns':{c['id']:c for c in pc['connectors']}}
def region_max(P,cx,cy,rx,ry):
    m=(np.abs(P[:,0]-cx)<=rx)&(np.abs(P[:,1]-cy)<=ry)
    return float(P[m,2].max()),float(P[m,2].min())
def check(b):
    f=[]; P=b['P']; pc=b['pc']; ns=pc['ns043']
    if abs(P[:,2].min()-(-1.57))>0.06: f.append(f"pcb-back z={P[:,2].min():.2f}!=-1.57")
    if abs((P[:,0].max()-P[:,0].min())-pc['dimensions_mm']['width'])>0.2: f.append('outline-width')
    if abs((P[:,1].max()-P[:,1].min())-pc['dimensions_mm']['height'])>0.2: f.append('outline-height')
    cpu=b['conns']['cpu.ihs']['position_m']
    m=(np.abs(P[:,0]-cpu[0]*1000)<=24)&(np.abs(P[:,1]-cpu[1]*1000)<=24)
    if np.abs(P[m,2]-ns['ihs_top_mm']).min()>0.15: f.append('ihs-plane-missing')
    if abs(cpu[2]*1000-ns['ihs_top_mm'])>0.06: f.append('cpu-connector-not-on-ihs')
    if b['conns']['cpu.ihs'].get('axis')!='+Z': f.append('cpu-axis-inverted')
    dimms=sorted([c for k,c in b['conns'].items() if k.startswith('dimm.')],key=lambda c:c['position_m'][0])
    xs=[c['position_m'][0]*1000 for c in dimms]
    for a,bx in zip(xs,xs[1:]):
        if abs((bx-a)-11)>0.06: f.append(f'dimm-pitch {bx-a:.2f}!=11')
    ys=sorted([c['position_m'][1]*1000 for k,c in b['conns'].items() if k.startswith('pcie.')],reverse=True)
    for y in ys[1:]:
        k=(ys[0]-y)/20.32
        if abs(k-round(k))>0.01: f.append(f'pcie-off-grid y={y}')
    # slot geometry present near each grid centre (triangles/verts within +-4mm, z 0..12)
    for y in ys:
        m=(np.abs(P[:,1]-y)<=4)&(P[:,2]>=0)&(P[:,2]<=12.5)
        if m.sum()<4: f.append(f'pcie-geometry-missing y={y} verts={int(m.sum())}')
    for cid,mouth,rx,ry in (('power.atx24',18,9,30),('power.eps8',15,8,5)):
        c=b['conns'][cid]['position_m']
        m=(np.abs(P[:,0]-c[0]*1000)<=rx)&(np.abs(P[:,1]-c[1]*1000)<=ry)
        if (np.abs(P[m,2]-mouth)<=0.25).sum()<4: f.append(f'{cid}-mouth-plane-missing')
        if P[m,2].min()>0.25: f.append(f'{cid}-floating zmin={P[m,2].min():.2f}')
    if pc.get('commercialDisplayAllowed') is not False: f.append('commercial-flag-changed')
    return f
def chassis_rows():
    rows=[]
    for fn in sorted(os.listdir(CASES)):
        if not (fn.startswith('case_') and fn.endswith('__v1.0.glb') and 'lod1' not in fn): continue
        g,b=parse(os.path.join(CASES,fn)); L=g['asset']['extras']['piezaclave'].get('layout',{})
        prof=L.get('profile',{}); origin=L.get('boardOriginMm')
        if not origin: rows.append([fn,'chassis','NO-LAYOUT','no boardOriginMm declared; slot centres not derivable']); continue
        slots=prof.get('slots',0); bh=prof['boardSize'][1]
        centres=[origin[1]+16+20*k for k in range(slots)]  # measured rear bands pitch 20.0
        centre_y=origin[1]+bh/2
        primary_board_y={'ATX':-12.5,'mATX':-41,'Mini-ITX':-65}.get(prof.get('form'))
        primary_case=centre_y+primary_board_y
        nearest=min(centres,key=lambda c:abs(c-primary_case))
        rows.append([fn,'chassis-slot-centres','MEASURED',
          f"form={prof.get('form')} slots={slots} centres_y_mm={centres} pitch=20.0 (not 20.32) "
          f"board_primary_case_y={primary_case:.2f} nearest_centre={nearest} offset={primary_case-nearest:+.2f}mm"])
    return rows
def main():
    rows=[]; allok=True; boards={}
    for fn in sorted(os.listdir(ASSETS)):
        b=extract(os.path.join(ASSETS,fn)); boards[fn]=b
        fails=check(b)
        rows.append([fn,'positive','OK' if not fails else 'FAIL',f"tris={b['tris']} "+';'.join(fails)])
        allok &= not fails
    for fam in ['motherboard_atx__grafito','pro_atx','pf_matx','pf_itx']:
        a=boards[f'{fam}__v1.0__ns044exp.glb']; c=boards[f'{fam}__lod1__v1.0__ns044exp.glb']
        same=a['pc']['connectors']==c['pc']['connectors']
        rows.append([fam,'lod-parity','OK' if same else 'FAIL','connectors identical' if same else 'mismatch'])
        allok &= same
    base=boards['pro_atx__v1.0__ns044exp.glb']
    def mut(fn):
        c=copy.deepcopy(base); fn(c); return c
    negs=[
      ('pcb-desplazado',mut(lambda c:c['P'].__setitem__((slice(None),2),c['P'][:,2]+3)),'pcb-back'),
      ('cpu-flotante',mut(lambda c:c['conns']['cpu.ihs']['position_m'].__setitem__(2,0.02)),'cpu-connector'),
      ('eje-invertido',mut(lambda c:c['conns']['cpu.ihs'].__setitem__('axis','-Z')),'cpu-axis'),
      ('pcie-desalineado',mut(lambda c:c['conns']['pcie.x16.1']['position_m'].__setitem__(1,c['conns']['pcie.x16.1']['position_m'][1]+0.005)),'pcie-off-grid'),
      ('dimm-pitch-roto',mut(lambda c:c['conns']['dimm.A2']['position_m'].__setitem__(0,c['conns']['dimm.A2']['position_m'][0]+0.004)),'dimm-pitch'),
      ('atx24-desplazado',mut(lambda c:c['conns']['power.atx24']['position_m'].__setitem__(0,0.05)),'power.atx24-mouth-plane-missing'),
      ('licencia-cambiada',mut(lambda c:c['pc'].__setitem__('commercialDisplayAllowed',True)),'commercial-flag'),
    ]
    for name,b,expect in negs:
        fails=check(b); det=any(expect in x for x in fails)
        rows.append([name,'negative','DETECTED' if det else 'MISSED',';'.join(fails)]); allok&=det
    rows+=chassis_rows()
    out='/home/hatch/workspace/goals/pc-builder-3d-de-piezaclave/hidden_files/ns044/NS044-QA-RESULTADOS.csv'
    os.makedirs(os.path.dirname(out),exist_ok=True)
    with open(out,'w',newline='') as fh:
        w=csv.writer(fh); w.writerow(['asset_or_test','kind','result','detail']); w.writerows(rows)
    for r in rows: print(r)
    print('ALL OK' if allok else 'FAILURES PRESENT')
    return 0 if allok else 1
if __name__=='__main__': sys.exit(main())
