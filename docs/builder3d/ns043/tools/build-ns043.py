#!/usr/bin/env python3
"""NS043 board dimensional fidelity: corrected experimental motherboard GLBs.

Originals untouched. New geometry generated from verified XY connector layout
(NS041/NS042) with corrected Z stack:
- datum: origin board centre XY, z=0 = PCB component face, +Z toward glass
- PCB thickness 1.57 mm (ATX nominal), standoff seat plane -7.92 (6.35 spacer)
- IHS top by profile: AM5 7.98, LGA1700 7.03 (mid of 6.53-7.53), AM4 illustrative 7.5
- PCIe slot centres on 20.32 mm grid multiples from primary slot
- ATX24/EPS8 housings: full walls seated on PCB (no floating rim)
Classification: generic-illustrative, commercialDisplayAllowed=false.
"""
import json, struct, hashlib, os, math
import numpy as np

SRC = '/home/hatch/workspace/piezaclave-3d/ns033/work/public/builder3d/models'
OUT = '/home/hatch/workspace/piezaclave-3d/ns043/assets'
PCB_T = 1.57
SPACER = 6.35
PCIE_PITCH = 20.32

BOARDS = {
 'motherboard_atx__grafito': dict(w=244,h=305,profile='AM5',ihs=7.98,cpu=(-15,73.5),
   dimm=[59,70,81,92],dimm_y=71.5,pcie_primary=-12.5,pcie_slots=3,atx24=(109,53.5),eps8=(-82,138),
   palette=dict(pcb=(0.08,0.09,0.10),accent=(0.25,0.27,0.30),metal=(0.42,0.44,0.47),dark=(0.04,0.04,0.05),slot=(0.12,0.12,0.14))),
 'pro_atx': dict(w=244,h=305,profile='LGA1700',ihs=7.03,cpu=(-15,73.5),
   dimm=[59,70,81,92],dimm_y=71.5,pcie_primary=-12.5,pcie_slots=3,atx24=(109,53.5),eps8=(-82,138),
   palette=dict(pcb=(0.10,0.11,0.13),accent=(0.36,0.38,0.42),metal=(0.45,0.47,0.50),dark=(0.05,0.05,0.06),slot=(0.15,0.15,0.17))),
 'pf_matx': dict(w=244,h=244,profile='AM5',ihs=7.98,cpu=(-15,43),
   dimm=[59,70,81,92],dimm_y=41,pcie_primary=-41,pcie_slots=2,atx24=(109,23),eps8=(-75,116),
   palette=dict(pcb=(0.07,0.10,0.09),accent=(0.30,0.55,0.45),metal=(0.42,0.44,0.47),dark=(0.04,0.04,0.05),slot=(0.12,0.14,0.13))),
 'pf_itx': dict(w=170,h=170,profile='AM4-illustrative',ihs=7.5,cpu=(-3,16),
   dimm=[46,57],dimm_y=10,pcie_primary=-65,pcie_slots=1,atx24=(74,20),eps8=(-38,79),
   palette=dict(pcb=(0.09,0.08,0.11),accent=(0.45,0.35,0.65),metal=(0.42,0.44,0.47),dark=(0.04,0.04,0.05),slot=(0.13,0.12,0.16))),
}

class Geo:
    """Collect boxes/prisms per (node, material). Units mm, converted at write."""
    def __init__(self): self.parts = {}  # node -> mat -> (pos list, nor list, idx list)
    def _add(self, node, mat, verts, normals, tris):
        p = self.parts.setdefault(node, {}).setdefault(mat, ([], [], []))
        base = len(p[0]); p[0].extend(verts); p[1].extend(normals)
        p[2].extend([base + i for i in tris])
    def box(self, node, mat, cx, cy, cz, w, h, d):
        x0,x1,y0,y1,z0,z1 = cx-w/2,cx+w/2,cy-h/2,cy+h/2,cz-d/2,cz+d/2
        faces=[([(x0,y0,z1),(x1,y0,z1),(x1,y1,z1),(x0,y1,z1)],(0,0,1)),
               ([(x1,y0,z0),(x0,y0,z0),(x0,y1,z0),(x1,y1,z0)],(0,0,-1)),
               ([(x0,y1,z1),(x1,y1,z1),(x1,y1,z0),(x0,y1,z0)],(0,1,0)),
               ([(x0,y0,z0),(x1,y0,z0),(x1,y0,z1),(x0,y0,z1)],(0,-1,0)),
               ([(x1,y0,z1),(x1,y0,z0),(x1,y1,z0),(x1,y1,z1)],(1,0,0)),
               ([(x0,y0,z0),(x0,y0,z1),(x0,y1,z1),(x0,y1,z0)],(-1,0,0))]
        verts=[];normals=[];tris=[]
        for f,n in faces:
            b=len(verts); verts+=f; normals+=[n]*4; tris+=[b,b+1,b+2,b,b+2,b+3]
        self._add(node,mat,verts,normals,tris)
    def cyl_z(self, node, mat, cx, cy, z0, z1, r, seg=12):
        verts=[];normals=[];tris=[]
        for i in range(seg):
            a0=2*math.pi*i/seg; a1=2*math.pi*(i+1)/seg
            p=lambda a,z:(cx+r*math.cos(a),cy+r*math.sin(a),z)
            b=len(verts)
            verts+=[p(a0,z0),p(a1,z0),p(a1,z1),p(a0,z1)]
            normals+=[(math.cos(a0),math.sin(a0),0),(math.cos(a1),math.sin(a1),0)]*2
            tris+=[b,b+1,b+2,b,b+2,b+3]
            b=len(verts)
            verts+=[(cx,cy,z1),p(a0,z1),p(a1,z1)]; normals+=[(0,0,1)]*3; tris+=[b,b+1,b+2]
            b=len(verts)
            verts+=[(cx,cy,z0),p(a1,z0),p(a0,z0)]; normals+=[(0,0,-1)]*3; tris+=[b,b+1,b+2]
        self._add(node,mat,verts,normals,tris)

def build_board(name, cfg, lod):
    g = Geo(); W,H = cfg['w'],cfg['h']; ihs = cfg['ihs']
    detail = (lod == 0)
    # PCB: front face z=0
    g.box('pcb','pcb',0,0,-PCB_T/2,W,H,PCB_T)
    # standoff holes visual markers (seat plane declared, not geometry below PCB except pads)
    holes = [(-W/2+8,-H/2+8),(-W/2+8,H/2-8),(W/2-8,-H/2+8),(W/2-8,H/2-8)]
    if W>200: holes += [(0,-H/2+8),(0,H/2-8)]
    for hx,hy in holes: g.cyl_z('pcb','metal',hx,hy,-PCB_T,0.0,3.0,12 if detail else 8)
    # socket + CPU: substrate + IHS top exactly at profile height
    cx,cy = cfg['cpu']
    sock_w = 45 if cfg['profile']=='LGA1700' else 48
    g.box('socket','dark',cx,cy,1.1,sock_w+8,sock_w+8,2.2)          # socket frame base seated on PCB
    g.box('socket','metal',cx,cy,2.45,sock_w+2,sock_w+2,0.5)        # retention frame rim
    sub_t = 1.2
    g.box('cpu','accent',cx,cy,2.2+sub_t/2,40 if cfg['profile']!='LGA1700' else 37.5,
          40 if cfg['profile']!='LGA1700' else 45,sub_t)            # substrate
    ihs_base = 2.2+sub_t
    g.box('ihs','metal',cx,cy,(ihs_base+ihs)/2,32,32,ihs-ihs_base)  # IHS, top = ihs (contact plane)
    # DIMM slots: walls seated, pitch 11, length 143 centred dimm_y
    for i,dx in enumerate(cfg['dimm']):
        dy = cfg['dimm_y']
        g.box('dimm_slots','slot',dx-3.6,dy,3.0,1.6,143,6.0)
        g.box('dimm_slots','slot',dx+3.6,dy,3.0,1.6,143,6.0)
        g.box('dimm_slots','dark',dx,dy,0.6,5.6,143,1.2)            # slot floor
        g.box('dimm_slots','accent',dx,dy-71,4.0,8,5,8)             # latch
        g.box('dimm_slots','accent',dx,dy+71,4.0,8,5,8)
    # PCIe slots on 20.32 grid multiples (2-pitch spacing), housing seated, top 11
    pcie_ys=[]
    for i in range(cfg['pcie_slots']):
        py = cfg['pcie_primary'] - i*2*PCIE_PITCH; pcie_ys.append(py)
        px = -37 if W>200 else 0
        g.box('pcie_slots','slot',px,py-3.4,5.5,89,1.6,11)
        g.box('pcie_slots','slot',px,py+3.4,5.5,89,1.6,11)
        g.box('pcie_slots','dark',px,py,0.8,89,5.2,1.6)
        g.box('pcie_slots','accent',px+48,py,4.5,6,9,9)             # retention clip
    # ATX24 housing: full walls seated z0..18, footprint 11 x 52 (50.4 centres + walls)
    ax,ay = cfg['atx24']
    for sx in (-1,1): g.box('atx24','dark',ax+sx*4.7,ay,9,1.6,52,18)
    for sy in (-1,1): g.box('atx24','dark',ax,ay+sy*25.2,9,11,1.6,18)
    g.box('atx24','slot',ax,ay,0.8,9.4,50.4,1.6)
    if detail:
        for r in range(12):
            for c in (-2.1,2.1):
                g.box('atx24','metal',ax+c,ay-23.1+r*4.2,17.2,1.4,1.4,1.2)
    # EPS8 housing seated z0..15, footprint 17x10 (4x4.2 centres)
    ex,ey = cfg['eps8']
    for sy in (-1,1): g.box('eps8','dark',ex,ey+sy*4.2,7.5,17,1.6,15)
    for sx in (-1,1): g.box('eps8','dark',ex+sx*7.7,ey,7.5,1.6,10,15)
    g.box('eps8','slot',ex,ey,0.8,15.4,8.4,1.6)
    if detail:
        for r in range(4):
            for c in (-2.1,2.1):
                g.box('eps8','metal',ex-6.3+r*4.2,ey+c,14.2,1.4,1.4,1.2)
    # rear IO block at left edge, seated, height 44.45 window datum noted in manifest
    io_h = min(H-30, 160)
    g.box('io','dark',-W/2+14,H/2-io_h/2-6,16,28,io_h,32)
    g.box('io','accent',-W/2+14,H/2-io_h/2-6,32.4,26,io_h-4,0.8)
    if detail:
        for i in range(4):
            g.box('io','metal',-W/2+3,H/2-30-i*34,10,6,26,14)
    # VRM + chipset heatsinks seated
    if W>200: g.box('heatsinks','accent',cx-52,cy+6,11,20,86,22)
    g.box('heatsinks','accent',cx-6,cy+(52 if W>200 else 46),11,80,20,22)
    if detail:
        for i in range(7):
            g.box('heatsinks','metal',cx-52,cy-30+i*12,23.5,20,3,3)
            g.box('heatsinks','metal',cx-36+i*12,cy+52,23.5,3,20,3)
    _chx,_chy,_chs=(W/2-52,-H/2+42,54) if W>200 else (38,-34,40)
    g.box('heatsinks','dark',_chx,_chy,7,_chs,_chs,14)
    g.box('heatsinks','accent',_chx,_chy,14.6,_chs-10,_chs-10,1.2)
    # M.2 slot + screw post
    m2y = cfg['pcie_primary']+20.32
    g.box('detail','slot',-70 if W>200 else -30,m2y,1.8,22,4,3.6)
    g.cyl_z('detail','metal',(8 if W>200 else 42),m2y,0,3.6,2.2,10 if detail else 8)
    # headers (illustrative generic positions, seated)
    headers=[('cpu-fan',cx+34,H/2-12),('sys-fan',W/2-14,-40),('sys-fan',-W/2+16,-H/2+14),
             ('usb3-19pin',W/2-10,20 if H>200 else -20),('usb2-9pin',36,-H/2+10),
             ('hd-audio',-W/2+22,-H/2+10),('front-panel',W/2-34,-H/2+10),('argb-3pin',W/2-14,H/2-12),
             ('sata',W/2-10,-30),('sata',W/2-10,-52)]
    for typ,hx,hy in headers:
        g.box('headers','dark',hx,hy,5,10,5,10)
    if detail:
        for i in range(14):
            g.box('detail','accent',-60+i*9,-H/4+6,0.08,0.7,H/3,0.16)
        for i in range(8 if H>200 else 4):
            g.box('detail','slot',10,-20-i*13,0.08,100,0.7,0.16)
    # capacitors detail
    if detail:
        for i in range(10):
            g.cyl_z('detail','metal',cx-40,cy-42+i*9.5,0,9,3.2,10)
        for i in range(6):
            g.cyl_z('detail','dark',W/2-20,-H/2+90+i*11,0,7,2.8,10)
    return g, pcie_ys, headers

def write_glb(name, cfg, lod, geo, pcie_ys, headers, base_sha):
    pal = cfg['palette']
    mats=[]; mat_idx={}
    for mname,rgb in pal.items():
        mat_idx[mname]=len(mats)
        mats.append({'name':mname,'pbrMetallicRoughness':{'baseColorFactor':[rgb[0],rgb[1],rgb[2],1],
            'metallicFactor':0.65 if mname=='metal' else 0.15,'roughnessFactor':0.42 if mname=='metal' else 0.62},
            'doubleSided':False})
    binbuf=bytearray(); buffer_views=[]; accessors=[]; meshes=[]; nodes=[]
    def add_accessor(arr, comp, typ, target, minmax=False):
        raw=arr.tobytes(); off=len(binbuf); binbuf.extend(raw)
        while len(binbuf)%4: binbuf.append(0)
        buffer_views.append({'buffer':0,'byteOffset':off,'byteLength':len(raw),'target':target})
        acc={'bufferView':len(buffer_views)-1,'componentType':comp,'count':len(arr),'type':typ}
        if minmax: acc['min']=arr.min(0).tolist(); acc['max']=arr.max(0).tolist()
        accessors.append(acc); return len(accessors)-1
    node_names=sorted(geo.parts.keys())
    for nname in node_names:
        prims=[]
        for mname,(pos,nor,idx) in sorted(geo.parts[nname].items()):
            P=(np.array(pos,np.float64)/1000.0).astype(np.float32)
            N=np.array(nor,np.float32); I=np.array(idx,np.uint32)
            pa=add_accessor(P,5126,'VEC3',34962,True)
            na=add_accessor(N,5126,'VEC3',34962)
            ia=add_accessor(I,5125,'SCALAR',34963)
            prims.append({'attributes':{'POSITION':pa,'NORMAL':na},'indices':ia,'material':mat_idx[mname]})
        meshes.append({'name':nname,'primitives':prims})
        nodes.append({'name':nname,'mesh':len(meshes)-1})
    root=len(nodes); nodes.append({'name':'root_motherboard','children':list(range(len(node_names)))})
    cx,cy=cfg['cpu']; ax,ay=cfg['atx24']; ex,ey=cfg['eps8']
    def conn(cid,typ,x,y,z,axis='+Z',src='geometry-verified-ns043'):
        return {'id':cid,'type':typ,'position_m':[x/1000,y/1000,z/1000],'axis':axis,'axis_source':src}
    conns=[conn('cpu.ihs','cpu',cx,cy,cfg['ihs'])]
    labels=['A1','A2','B1','B2'] if len(cfg['dimm'])==4 else ['A1','B1']
    for lab,dx in zip(labels,cfg['dimm']):
        conns.append(conn(f'dimm.{lab}','dimm',dx,cfg['dimm_y'],4.5))
    for i,py in enumerate(pcie_ys):
        px=-37 if cfg['w']>200 else 0
        conns.append(conn(f'pcie.x16.{i}','pcie-16x',px,py,5.5))
    conns.append(conn('power.atx24','24-pin',ax,ay,18.0))
    conns.append(conn('power.eps8','eps8',ex,ey,15.0))
    for i,(typ,hx,hy) in enumerate(headers):
        conns.append(conn(f'header.{typ}.{i}',typ,hx,hy,10.0,src='illustrative'))
    for i,(hx,hy) in enumerate([(-cfg['w']/2+8,-cfg['h']/2+8),(-cfg['w']/2+8,cfg['h']/2-8),
                                 (cfg['w']/2-8,-cfg['h']/2+8),(cfg['w']/2-8,cfg['h']/2-8)]):
        conns.append(conn(f'standoff.{i}','standoff',hx,hy,-PCB_T,axis='-Z'))
    depth = 32.0  # IO block top; computed max z
    gltf={'asset':{'version':'2.0','generator':'NS043 build-ns043.py','extras':{'piezaclave':{
        'schema':2,'id':name,'version':'ns043exp','category':'motherboard','fidelity':'generic-illustrative',
        'disclaimer_es':'Recreación ilustrativa dimensionalmente coherente. No es réplica de una placa comercial.',
        'dimensions_mm':{'width':cfg['w'],'height':cfg['h'],'depth':depth+PCB_T},
        'connectors':conns,'fans':{'count':0,'diameter_mm':0,'rotor_nodes':[]},
        'license':'PiezaClave original geometry. Experimental integration only.',
        'commercialDisplayAllowed':False,
        'ns043':{'experimental':True,'base_asset':name,'base_sha256':base_sha,'lod':lod,
          'datum':'origin board centre XY; z=0 PCB component face; +Z toward glass; units m in extras, mm in manifest',
          'pcb_thickness_mm':PCB_T,'standoff_spacer_mm':SPACER,'standoff_seat_z_mm':-(PCB_T+SPACER),
          'profile':cfg['profile'],'ihs_top_mm':cfg['ihs'],
          'ihs_source':'AM5 7.98 official / LGA1700 mid 7.03 of 6.53-7.53 / AM4 illustrative 7.5 (no official claim)',
          'pcie_pitch_mm':PCIE_PITCH,'pcie_slot_y_mm':pcie_ys,
          'classification':'illustrative-coherent; outline/pitch/stack official-family, layout generic'}}}},
      'scene':0,'scenes':[{'nodes':[root]}],'nodes':nodes,'meshes':meshes,'materials':mats,
      'bufferViews':buffer_views,'accessors':accessors,
      'buffers':[{'byteLength':len(binbuf)}]}
    js=json.dumps(gltf,separators=(',',':')).encode(); js+=b' '*((-len(js))%4)
    bc=bytes(binbuf); bc+=b'\x00'*((-len(bc))%4)
    total=12+8+len(js)+8+len(bc)
    out=os.path.join(OUT,f"{name}{'__lod1' if lod else ''}__v1.0__ns043exp.glb")
    with open(out,'wb') as f:
        f.write(struct.pack('<III',0x46546C67,2,total))
        f.write(struct.pack('<II',len(js),0x4E4F534A)); f.write(js)
        f.write(struct.pack('<II',len(bc),0x004E4942)); f.write(bc)
    return out

def main():
    os.makedirs(OUT,exist_ok=True); manifest=[]
    for name,cfg in BOARDS.items():
        for lod in (0,1):
            base=f"{name}{'__lod1' if lod else ''}__v1.0.glb"
            data=open(os.path.join(SRC,base),'rb').read()
            base_sha=hashlib.sha256(data).hexdigest()
            geo,pcie_ys,headers=build_board(name,cfg,lod)
            out=write_glb(name,cfg,lod,geo,pcie_ys,headers,base_sha)
            manifest.append({'asset':name,'lod':lod,'base_file':base,'base_sha256':base_sha,
              'experimental_file':os.path.basename(out),
              'experimental_sha256':hashlib.sha256(open(out,'rb').read()).hexdigest(),
              'bytes':os.path.getsize(out),'profile':cfg['profile'],'ihs_top_mm':cfg['ihs'],
              'pcie_slot_y_mm':pcie_ys})
            print(out, os.path.getsize(out))
    json.dump(manifest,open('/home/hatch/workspace/piezaclave-3d/ns043/manifest.json','w'),indent=1)

if __name__=='__main__': main()
