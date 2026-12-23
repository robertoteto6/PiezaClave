# NS045 — Physical Geometry & Visual Fidelity

Origen: NS044 `583c94f646c062c11fc1153b588f998efb989e47` (verificado en GitHub).
Claude ABS-038 `89d2c93` / contrato 1.2.0: **no presente** en robertoteto6/PiezaClave
(404 verificado con conector GitHub 23/12/2026); trabajo sobre contrato NS043/NS044,
sin inventar contenido de ABS-038. Sin motor, catálogo, main ni producción. 0 €.
`commercialDisplayAllowed=false` en los 22 activos. GLB en NS045-ASSETS.zip.

## P1 Placas
- Interferencia 1,02 mm: cara este IO/VRM en x≈-80, punta de racor oeste -78,98.
  Receso local a x=-84 en banda cpu_y±38, z>18 (solo triángulos de esa banda;
  detalle NS044 intacto fuera). Holgura resultante 5,02 mm.
- Cubierta E/S bloqueaba EPS8: muesca a eps_x-11 en banda EPS; boca z=15 libre
  sobre 15,4 en huella del conector (QA sobre malla real).
- EPS8 modelado en ATX original y resto: base, 8 pines pitch 4,2, pestillo, borde.
- Variante `pro_atx_am5` LOD0/1: IHS 7,98 AM5 (socket reescalado, conector cpu z=7,98).
- mATX/ITX verificadas con mismo QA (receso+muesca+EPS).

## P2 GPU/PCIe
- Referencia unificada en extras `ns045.reference`: datum centro de contacto PCIe,
  plano bracket, distancia contacto-bracket, slot placa y centros chasis.
- Desviación 5,25 mm explicada: 316 grosor/2=27,5, contacto z=-22,25; mezcla de
  datums, no error de geometría. Geometría GPU intacta, sin desplazar conectores.
- Chasis `case_air`: bandas traseras 20,0 → 20,32 centradas en primario y=260
  (centro placa 272,5 + PCIe -12,5); `slotCentresMm` declarado. Montaje conjunto
  numérico delta 0,00 en primario.

## P3 Líquida
- Bomba rígida y orientable swivel45 (codo 45° hacia cristal), collares/anillos,
  anclajes cold-plate y bocas (46,±13,0) y dims cuerpo 92×72×48 intactos,
  envolvente declarada. Logo original retenido orientado +Z (un disco añadido lo
  tapaba en captura y se retiró). Swivel ilustrativo clase Kraken/TITAN (NS040),
  sin atribución SKU.

## P4 Calidad
- Capturas ortográficas triángulos reales original/NS044/NS045 misma escala.
- QA NS045: 22/22 positivos, montaje conjunto 4/4, negativas 3/3.
- Validador NS035: 22 GLB, 0 críticos, 1 warning (LOD swivel dims 0,2 mm), 0 degenerados.

| activo | tris | bytes | SHA-256 |
|---|---|---|---|
| motherboard_atx__grafito__v1.0__ns045exp.glb | 22836 | 1362116 | `981e771c1f717df8…` |
| motherboard_atx__grafito__lod1__v1.0__ns045exp.glb | 5774 | 357772 | `4032587f9cb25e8b…` |
| pro_atx__v1.0__ns045exp.glb | 16052 | 947588 | `6c9e4ae2a51c311a…` |
| pro_atx__lod1__v1.0__ns045exp.glb | 12660 | 722912 | `91a0b7fa2b4e9fd9…` |
| pf_matx__v1.0__ns045exp.glb | 16388 | 956292 | `3b47acbca3be2c10…` |
| pf_matx__lod1__v1.0__ns045exp.glb | 4752 | 274644 | `7c61eba8c7742450…` |
| pf_itx__v1.0__ns045exp.glb | 10536 | 619900 | `83acb00cf5c2ff39…` |
| pf_itx__lod1__v1.0__ns045exp.glb | 2616 | 157520 | `cdfd098ac2815836…` |
| pro_atx_am5__v1.0__ns045exp.glb | 16052 | 947704 | `eecea8aa46febaf5…` |
| pro_atx_am5__lod1__v1.0__ns045exp.glb | 12660 | 723076 | `fb549b26445d4aae…` |
| case_air__black__v1.0__ns045exp.glb | 15340 | 906496 | `14416cbc5f2a2036…` |
| case_air__black__lod1__v1.0__ns045exp.glb | 4700 | 280192 | `aad054bcfa18181f…` |
| gpu_3fan-316__grafito__v1.0__ns045exp.glb | 45552 | 2560872 | `037e87010dba73f7…` |
| gpu_3fan-316__grafito__lod1__v1.0__ns045exp.glb | 16272 | 936932 | `88c295cae6a2f325…` |
| gpu_3fan-330__blanco__v1.0__ns045exp.glb | 45888 | 2557352 | `c0731a49789cc882…` |
| gpu_3fan-330__blanco__lod1__v1.0__ns045exp.glb | 16444 | 941768 | `cb0e8fb6a9f2027f…` |
| gpu_2fan-249__grafito__v1.0__ns045exp.glb | 33996 | 1920400 | `f3eeb0fd17c143eb…` |
| gpu_2fan-249__grafito__lod1__v1.0__ns045exp.glb | 13080 | 760912 | `8bf3dcdfb41297ee…` |
| aio_pump-72__grafito__v1.0__ns045exp.glb | 10384 | 570264 | `4e8dc06484ca11c2…` |
| aio_pump-72__grafito__lod1__v1.0__ns045exp.glb | 3888 | 206296 | `7781802ce6f8349d…` |
| aio_pump-72__grafito_swivel__v1.0__ns045exp.glb | 10528 | 575804 | `e83f01addd350417…` |
| aio_pump-72__grafito_swivel__lod1__v1.0__ns045exp.glb | 3968 | 209528 | `d3a40d64574ab2cc…` |

## Limitaciones honestas
ABS-038/contrato 1.2.0 no recibidos: referencias 7,5 mm Z / 5,25 mm Y interpretadas
desde geometría (5,25 cerrada; 7,5 no localizada como constante en activos, queda
para contraste con Claude). Receso/muesca por compresión local de vértices, no
remallado CAD. Solo case_air corregido (resto chasis misma propuesta). Sin FPS físico
Huawei/iPhone ni validación visual de Gabi. Preview laboratorio, no visor integrado.
