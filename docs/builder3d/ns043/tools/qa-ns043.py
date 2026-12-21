#!/usr/bin/env python3
"""NS043 geometric QA on real meshes + negative tests + assembly checks."""
import json, struct, os, copy, csv, sys
import numpy as np
ASSETS='/home/hatch/workspace/piezaclave-3d/ns043/assets'
TOL=0.06  # mm

def parse(path):
    d=open(path,'rb').read(); cl,ct=struct.unpack('<II',d[12:20])
    g=json.loads(d[20:20+cl]); off=12; binchunk=b''
    while off+8<=len(d):
        l,t=struct.unpack('<II',d[off:off+8]); off+=8
        if t==0x004E4942: binchunk=d[off:off+l]
        off+=l
    return g,binchunk

def node_bboxes(g):
    out={}
    for n in g['nodes']:
        if 'mesh' not in n: continue
        mn=np.array([1e9]*3); mx=np.array([-1e9]*3)
        for pr in g['meshes'][n['mesh']]['primitives']:
            a=g['accessors'][pr['attributes']['POSITION']]
            mn=np.minimum(mn,a['min']); mx=np.maximum(mx,a['max'])
        t=np.array(n.get('translation',[0,0,0]),float)
        out[n['name']]=( (mn+t)*1000, (mx+t)*1000 )
    return out

def extract(path):
    g,_=parse(path); pc=g['asset']['extras']['piezaclave']
    return {'g':g,'pc':pc,'bb':node_bboxes(g),
            'conns':{c['id']:c for c in pc['connectors']}}

def check(b, assembly=None):
    """Return list of failure strings. assembly: dict cooler_base_z, ram_x, bracket_y"""
    f=[]; bb=b['bb']; pc=b['pc']; ns=pc['ns043']
    pcb_mn,pcb_mx=bb['pcb']
    if abs(pcb_mx[2]-0)>TOL: f.append(f"pcb-front-datum z={pcb_mx[2]:.2f}!=0")
    if abs((pcb_mx[2]-pcb_mn[2])-1.57)>TOL: f.append(f"pcb-thickness {pcb_mx[2]-pcb_mn[2]:.2f}!=1.57")
    ihs_mn,ihs_mx=bb['ihs']
    if abs(ihs_mx[2]-ns['ihs_top_mm'])>TOL: f.append(f"ihs-top {ihs_mx[2]:.2f}!={ns['ihs_top_mm']}")
    cpu=b['conns']['cpu.ihs']['position_m']
    if abs(cpu[2]*1000-ns['ihs_top_mm'])>TOL: f.append("cpu-connector-not-on-ihs")
    if b['conns']['cpu.ihs'].get('axis')!='+Z': f.append("cpu-axis-inverted")
    # DIMM pitch + seated walls + connector inside slot XY
    dimms=sorted([c for k,c in b['conns'].items() if k.startswith('dimm.')],
                 key=lambda c:c['position_m'][0])
    xs=[c['position_m'][0]*1000 for c in dimms]
    for a,bx in zip(xs,xs[1:]):
        if abs((bx-a)-11)>TOL: f.append(f"dimm-pitch {bx-a:.2f}!=11")
    dmn,dmx=bb['dimm_slots']
    if dmn[2]>TOL: f.append(f"dimm-floating zmin={dmn[2]:.2f}")
    # PCIe grid multiples of 20.32 from primary, housing seated
    ys=sorted([c['position_m'][1]*1000 for k,c in b['conns'].items() if k.startswith('pcie.')],reverse=True)
    for y in ys[1:]:
        k=(ys[0]-y)/20.32
        if abs(k-round(k))>0.01: f.append(f"pcie-off-grid y={y} k={k:.3f}")
    pmn,pmx=bb['pcie_slots']
    if pmn[2]>TOL: f.append(f"pcie-floating zmin={pmn[2]:.2f}")
    if abs(pmx[2]-11)>0.2: f.append(f"pcie-height {pmx[2]:.2f}!=11")
    # housings seated, mouth heights
    for node,mouth in (('atx24',18),('eps8',15)):
        mn,mx=bb[node]
        if mn[2]>TOL: f.append(f"{node}-floating zmin={mn[2]:.2f}")
        if abs(mx[2]-mouth)>0.2: f.append(f"{node}-mouth {mx[2]:.2f}!={mouth}")
    # no floating named part: every node except pcb must reach z<=0.2 (seated/overlap)
    support={'cpu':'socket','ihs':'cpu'}  # stacked parts: must touch their support top
    for n,(mn,mx) in bb.items():
        if n=='pcb': continue
        if n in support:
            sup_mx=bb[support[n]][1]
            if mn[2]>sup_mx[2]+0.2: f.append(f"floating-part {n} zmin={mn[2]:.2f} support-top={sup_mx[2]:.2f}")
        elif mn[2]>0.2: f.append(f"floating-part {n} zmin={mn[2]:.2f}")
    # outline
    if abs((pcb_mx[0]-pcb_mn[0])-pc['dimensions_mm']['width'])>0.2: f.append("outline-width")
    if abs((pcb_mx[1]-pcb_mn[1])-pc['dimensions_mm']['height'])>0.2: f.append("outline-height")
    if assembly:
        if assembly['cooler_base_z']>ns['ihs_top_mm']+TOL: f.append("cooler-floating-above-ihs")
        if assembly['cooler_base_z']<ns['ihs_top_mm']-TOL: f.append("cooler-buried-in-ihs")
        if min(abs(assembly['ram_x']-x) for x in xs)>1.0: f.append("ram-outside-slot")
        if min(abs(assembly['bracket_y']-y) for y in ys)>0.5: f.append("bracket-off-slot-grid")
    return f

def mutate(b, fn):
    c=copy.deepcopy(b); fn(c); return c

def main():
    rows=[]; allok=True
    files=sorted(os.listdir(ASSETS))
    boards={}
    for fn in files:
        b=extract(os.path.join(ASSETS,fn)); boards[fn]=b
        fails=check(b, {'cooler_base_z':b['pc']['ns043']['ihs_top_mm'],
                        'ram_x':sorted(c['position_m'][0]*1000 for k,c in b['conns'].items() if k.startswith('dimm.'))[1] if len([k for k in b['conns'] if k.startswith('dimm.')])>2 else sorted(c['position_m'][0]*1000 for k,c in b['conns'].items() if k.startswith('dimm.'))[0],
                        'bracket_y':max(c['position_m'][1]*1000 for k,c in b['conns'].items() if k.startswith('pcie.'))})
        rows.append([fn,'positive','OK' if not fails else 'FAIL',';'.join(fails)])
        allok &= not fails
    # LOD parity: connectors identical per family
    for fam in ['motherboard_atx__grafito','pro_atx','pf_matx','pf_itx']:
        a=boards[f'{fam}__v1.0__ns043exp.glb']; c=boards[f'{fam}__lod1__v1.0__ns043exp.glb']
        same = a['pc']['connectors']==c['pc']['connectors']
        rows.append([fam,'lod-parity','OK' if same else 'FAIL','connectors identical' if same else 'connector mismatch'])
        allok &= same
    # negatives on pro_atx LOD0 (real mesh bboxes mutated)
    base=boards['pro_atx__v1.0__ns043exp.glb']; ihs=base['pc']['ns043']['ihs_top_mm']
    def shift_node(node,axis,mm):
        def fn(c):
            mn,mx=c['bb'][node]; mn=mn.copy(); mx=mx.copy(); mn[axis]+=mm; mx[axis]+=mm
            c['bb'][node]=(mn,mx)
        return fn
    negs=[
      ('pcb-desplazado', mutate(base,shift_node('pcb',2,3)), None, 'pcb-front-datum'),
      ('cpu-flotante', mutate(base,shift_node('ihs',2,3)), None, 'ihs-top'),
      ('disipador-enterrado', base, {'cooler_base_z':ihs-4,'ram_x':70,'bracket_y':-12.5}, 'cooler-buried'),
      ('disipador-flotante', base, {'cooler_base_z':ihs+4,'ram_x':70,'bracket_y':-12.5}, 'cooler-floating'),
      ('ram-fuera-ranura', base, {'cooler_base_z':ihs,'ram_x':64,'bracket_y':-12.5}, 'ram-outside-slot'),
      ('pcie-desalineado', mutate(base,lambda c: c['conns']['pcie.x16.1']['position_m'].__setitem__(1,c['conns']['pcie.x16.1']['position_m'][1]+0.005)), None, 'pcie-off-grid'),
      ('bracket-incorrecto', base, {'cooler_base_z':ihs,'ram_x':70,'bracket_y':-20}, 'bracket-off-slot-grid'),
      ('conector-desplazado', mutate(base,lambda c: c['conns']['cpu.ihs']['position_m'].__setitem__(2,0.02)), None, 'cpu-connector-not-on-ihs'),
      ('eje-invertido', mutate(base,lambda c: c['conns']['cpu.ihs'].__setitem__('axis','-Z')), None, 'cpu-axis-inverted'),
      ('housing-flotante', mutate(base,shift_node('atx24',2,6)), None, 'atx24-floating'),
      ('doble-transformacion', mutate(base,shift_node('pcb',2,-1.57)), None, 'pcb-front-datum'),
    ]
    for name,b,asm,expect in negs:
        fails=check(b,asm); detected=any(expect in x for x in fails)
        rows.append([name,'negative','DETECTED' if detected else 'MISSED',';'.join(fails)])
        allok &= detected
    # LOD mismatch negative
    a=copy.deepcopy(boards['pro_atx__v1.0__ns043exp.glb']); c=copy.deepcopy(boards['pro_atx__lod1__v1.0__ns043exp.glb'])
    c['pc']['connectors'][0]['position_m'][2]+=0.01
    detected = a['pc']['connectors']!=c['pc']['connectors']
    rows.append(['lod-mismatch','negative','DETECTED' if detected else 'MISSED','connector parity check'])
    allok &= detected
    out='/home/hatch/workspace/goals/pc-builder-3d-de-piezaclave/hidden_files/ns043/NS043-QA-RESULTADOS.csv'
    with open(out,'w',newline='') as fh:
        w=csv.writer(fh); w.writerow(['asset_or_test','kind','result','detail']); w.writerows(rows)
    for r in rows: print(r)
    print('ALL OK' if allok else 'FAILURES PRESENT')
    return 0 if allok else 1

if __name__=='__main__': sys.exit(main())
