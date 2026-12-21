#!/usr/bin/env python3
"""Render GLB triangles orthographic (painter) original vs NS043 corrected."""
import json,struct,os
import numpy as np
from PIL import Image,ImageDraw
SRC='/home/hatch/workspace/piezaclave-3d/ns033/work/public/builder3d/models'
NEW='/home/hatch/workspace/piezaclave-3d/ns043/assets'
OUT='/home/hatch/workspace/goals/pc-builder-3d-de-piezaclave/hidden_files/ns043/capturas'
os.makedirs(OUT,exist_ok=True)
CT={5120:'b',5121:'B',5122:'h',5123:'H',5125:'I',5126:'f'}
NC={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}
def parse(path):
    d=open(path,'rb').read(); cl,ct=struct.unpack('<II',d[12:20]); g=json.loads(d[20:20+cl])
    off=12; binchunk=b''
    while off+8<=len(d):
        l,t=struct.unpack('<II',d[off:off+8]); off+=8
        if t==0x004E4942: binchunk=d[off:off+l]
        off+=l
    return g,binchunk
def acc(g,b,i):
    a=g['accessors'][i]; bv=g['bufferViews'][a['bufferView']]
    dt=np.dtype('<'+CT[a['componentType']]); n=NC[a['type']]
    return np.frombuffer(b,dtype=dt,count=a['count']*n,offset=bv.get('byteOffset',0)+a.get('byteOffset',0)).reshape(a['count'],n)
def tris(path):
    g,b=parse(path); out=[]
    mats=g.get('materials',[])
    for node in g['nodes']:
        if 'mesh' not in node: continue
        t=np.array(node.get('translation',[0,0,0]),float)
        for pr in g['meshes'][node['mesh']]['primitives']:
            P=acc(g,b,pr['attributes']['POSITION']).astype(float)*1000+t*1000
            I=acc(g,b,pr['indices']).ravel() if 'indices' in pr else np.arange(len(P))
            col=(0.5,0.5,0.5)
            if 'material' in pr and pr['material']<len(mats):
                col=tuple(mats[pr['material']].get('pbrMetallicRoughness',{}).get('baseColorFactor',[.5,.5,.5,1])[:3])
            T=P[I.reshape(-1,3)]
            out.append((T,col))
    return out
def render(path,axes,depth_ax,flip_depth,size=(560,680),bounds=None):
    img=Image.new('RGB',size,(13,17,23)); dr=ImageDraw.Draw(img)
    allT=tris(path)
    pts=np.concatenate([T.reshape(-1,3) for T,_ in allT])
    if bounds is None:
        mn=pts[:,axes].min(0); mx=pts[:,axes].max(0)
    else: mn,mx=np.array(bounds[0],float),np.array(bounds[1],float)
    scale=min((size[0]-30)/(mx[0]-mn[0]),(size[1]-30)/(mx[1]-mn[1]))
    def proj(p):
        x=15+(p[axes[0]]-mn[0])*scale; y=size[1]-15-(p[axes[1]]-mn[1])*scale
        return (x,y)
    flat=[]
    for T,col in allT:
        d=T[:,:,depth_ax].mean(1)
        for i in range(len(T)): flat.append((d[i],T[i],col))
    flat.sort(key=lambda e:-e[0] if flip_depth else e[0])
    for d,tri,col in flat:
        shade=0.75+0.25*min(1,max(0,(d+20)/60))
        c=tuple(int(255*min(1,v*shade+0.08)) for v in col)
        dr.polygon([proj(p) for p in tri],fill=c)
    return img
def sheet(items,path,title):
    W=sum(i.width for i,_ in items)+10*(len(items)+1); H=max(i.height for i,_ in items)+60
    img=Image.new('RGB',(W,H),(13,17,23)); dr=ImageDraw.Draw(img)
    dr.text((12,10),title,fill=(230,237,243)); x=10
    for im,label in items:
        img.paste(im,(x,40)); dr.text((x+6,44),label,fill=(240,180,41)); x+=im.width+10
    img.save(path); print(path,img.size)
# front XY, depth z (draw low z first)
b=([-130,-160],[130,160])
sheet([(render(f'{SRC}/pro_atx__v1.0.glb',(0,1),2,False,bounds=b),'ORIGINAL pro_atx'),
       (render(f'{NEW}/pro_atx__v1.0__ns043exp.glb',(0,1),2,False,bounds=b),'NS043 pro_atx LGA1700'),
       (render(f'{NEW}/pf_itx__v1.0__ns043exp.glb',(0,1),2,False,bounds=b),'NS043 pf_itx')],
      f'{OUT}/comparativa-frontal.png','NS043 frontal: original vs corregido (misma escala)')
# lateral: axes (z,y) depth x
b2=([-25,-160],[45,160])
sheet([(render(f'{SRC}/pro_atx__v1.0.glb',(2,1),0,False,size=(420,680),bounds=b2),'ORIGINAL lateral'),
       (render(f'{NEW}/pro_atx__v1.0__ns043exp.glb',(2,1),0,False,size=(420,680),bounds=b2),'NS043 lateral datum z=0')],
      f'{OUT}/comparativa-lateral.png','NS043 lateral: pila Z original vs corregida')
# top section: axes (x,z)
b3=([-130,-25],[130,45])
sheet([(render(f'{NEW}/pf_matx__v1.0__ns043exp.glb',(0,2),1,True,size=(760,300),bounds=b3),'NS043 pf_matx seccion superior')],
      f'{OUT}/seccion-pf_matx.png','NS043 seccion (x,z) pf_matx AM5 IHS 7.98')
