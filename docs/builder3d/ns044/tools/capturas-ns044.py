import importlib.util
spec=importlib.util.spec_from_file_location('cap','/home/hatch/workspace/piezaclave-3d/ns043/tools/capturas-ns043.py')
# instead copy render functions by exec up to sheet def
src=open('/home/hatch/workspace/piezaclave-3d/ns043/tools/capturas-ns043.py').read().split('# front XY')[0]
src=src.replace("OUT='/home/hatch/workspace/goals/pc-builder-3d-de-piezaclave/hidden_files/ns043/capturas'","OUT='/home/hatch/workspace/goals/pc-builder-3d-de-piezaclave/hidden_files/ns044/capturas'")
exec(src)
import os; os.makedirs(OUT,exist_ok=True)
SRC='/home/hatch/workspace/piezaclave-3d/ns028/work/models'; N43='/home/hatch/workspace/piezaclave-3d/ns043/assets'; N44='/home/hatch/workspace/piezaclave-3d/ns044/assets'
b=([-130,-160],[130,160])
sheet([(render(f'{SRC}/pro_atx__v1.0.glb',(0,1),2,False,bounds=b),'ORIGINAL pro_atx'),
       (render(f'{N43}/pro_atx__v1.0__ns043exp.glb',(0,1),2,False,bounds=b),'NS043 cajas'),
       (render(f'{N44}/pro_atx__v1.0__ns044exp.glb',(0,1),2,False,bounds=b),'NS044 detalle restaurado')],
      f'{OUT}/comparativa-frontal.png','NS044 frontal pro_atx: original vs NS043 vs NS044 (misma escala)')
b2=([-25,-160],[45,160])
sheet([(render(f'{SRC}/pro_atx__v1.0.glb',(2,1),0,False,size=(420,680),bounds=b2),'ORIGINAL lateral'),
       (render(f'{N44}/pro_atx__v1.0__ns044exp.glb',(2,1),0,False,size=(420,680),bounds=b2),'NS044 lateral datum z=0')],
      f'{OUT}/comparativa-lateral.png','NS044 lateral: pila Z original vs restaurada')
sheet([(render(f'{N44}/pf_itx__v1.0__ns044exp.glb',(0,1),2,False,bounds=b),'NS044 pf_itx'),
       (render(f'{N44}/pf_matx__v1.0__ns044exp.glb',(0,1),2,False,bounds=b),'NS044 pf_matx')],
      f'{OUT}/comparativa-itx-matx.png','NS044 pf_itx / pf_matx detalle restaurado')
