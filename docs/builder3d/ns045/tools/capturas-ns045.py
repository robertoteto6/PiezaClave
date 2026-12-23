import os
src=open('/home/hatch/workspace/piezaclave-3d/ns043/tools/capturas-ns043.py').read().split('# front XY')[0]
OUT='/home/hatch/workspace/goals/pc-builder-3d-de-piezaclave/hidden_files/ns045/capturas'
exec(src);OUT='/home/hatch/workspace/goals/pc-builder-3d-de-piezaclave/hidden_files/ns045/capturas';os.makedirs(OUT,exist_ok=True)
S='/home/hatch/workspace/piezaclave-3d/ns028/work/models';N44='/home/hatch/workspace/piezaclave-3d/ns044/assets';N45='/home/hatch/workspace/piezaclave-3d/ns045/assets'
b=([-130,-160],[130,160])
sheet([(render(f'{S}/pro_atx__v1.0.glb',(0,1),2,False,bounds=b),'ORIGINAL'),
 (render(f'{N44}/pro_atx__v1.0__ns044exp.glb',(0,1),2,False,bounds=b),'NS044'),
 (render(f'{N45}/pro_atx__v1.0__ns045exp.glb',(0,1),2,False,bounds=b),'NS045 EPS+receso'),
 (render(f'{N45}/pro_atx_am5__v1.0__ns045exp.glb',(0,1),2,False,bounds=b),'NS045 pro AM5')],
 f'{OUT}/comparativa-placas.png','NS045 placas: original vs NS044 vs NS045 (misma escala, triangulos reales)')
b2=([-130,95],[60,160])
sheet([(render(f'{N44}/pro_atx__v1.0__ns044exp.glb',(0,1),2,False,size=(760,420),bounds=b2),'NS044 zona EPS8/IO'),
 (render(f'{N45}/pro_atx__v1.0__ns045exp.glb',(0,1),2,False,size=(760,420),bounds=b2),'NS045 muesca IO + EPS8 modelado')],
 f'{OUT}/detalle-eps8.png','NS045 detalle EPS8/IO (zoom misma escala)')
sheet([(render(f'{S}/aio_pump-72__grafito__v1.0.glb',(0,1),2,False,size=(560,420),bounds=([-60,-45],[80,45])),'BOMBA ORIGINAL'),
 (render(f'{N45}/aio_pump-72__grafito__v1.0__ns045exp.glb',(0,1),2,False,size=(560,420),bounds=([-60,-45],[80,45])),'NS045 rigida'),
 (render(f'{N45}/aio_pump-72__grafito_swivel__v1.0__ns045exp.glb',(0,1),2,False,size=(560,420),bounds=([-60,-45],[80,45])),'NS045 swivel45')],
 f'{OUT}/comparativa-bomba.png','NS045 bomba AIO: original vs rigida vs orientable (frontal cristal)')
sheet([(render(f'{S}/gpu_3fan-316__grafito__v1.0.glb',(0,1),2,False,size=(760,420),bounds=([-170,-65],[170,65])),'GPU 316'),
 (render(f'{S}/case_air__black__v1.0.glb',(1,2),0,False,size=(560,560),bounds=([90,-260],[300,260])),'CASE AIR lateral')],
 f'{OUT}/gpu-chasis.png','NS045 GPU 316 referencia PCIe / chasis ranuras 20.32')
sheet([(render(f'{N45}/aio_pump-72__grafito_swivelup__v1.0__ns045exp.glb',(0,1),2,False,size=(560,420),bounds=([-60,-50],[80,50])),'NS045 swivel-up logo +Z'),
 (render(f'{N45}/pro_atx_am5__v1.0__ns045exp.glb',(0,1),2,False,size=(560,420),bounds=b),'MONTAJE placa pro AM5'),
 (render(f'{N45}/gpu_3fan-316__grafito__v1.0__ns045exp.glb',(0,1),2,False,size=(760,420),bounds=([-170,-65],[170,65])),'GPU 316 en slot primario 260')],
 f'{OUT}/montaje-completo.png','NS045 r2 montaje: placa AM5 + GPU primaria + bomba racores arriba (misma escala por panel)')
