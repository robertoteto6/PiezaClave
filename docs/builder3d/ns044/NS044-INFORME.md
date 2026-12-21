# NS044 — Recuperación de fidelidad visual

Rama experimental `ns044/visual-restoration`. NS043 intacto como referencia estable para Claude
(commit 464866b, preview laboratorio NS043 sin tocar). Sin motor, main ni producción. Gasto 0 €.

## Método
Mallas originales reutilizadas (hash base verificado contra manifiesto NS043), clasificación
espacial por triángulo sobre la malla fusionada original — no reconstrucción por cajas:
- XY intacto (layout verificado NS041): IO, VRM/chipset, condensadores, pistas, latches originales.
- Z: datum NS043 (z=0 cara componentes PCB), lámina PCB reescalada a 1,57 mm.
- Región socket/CPU escalada en Z: techo IHS = perfil NS043 (AM5 7,98 / LGA1700 7,03 / AM4 ilustrativo 7,5).
- Triángulos de ranura PCIe trasladados en Y a rejilla 20,32 (ATX -12,5/-53,14/-93,78;
  mATX -41/-81,64; ITX -65), altura housing 11 mm.
- Bocas ATX24/EPS8 escaladas a 18/15 mm + paredes asentadas añadidas (rim original flotante;
  EPS8 ausente en familias ATX, añadido ilustrativo como NS043). Solo 96-108 tris de cajas añadidos.
- Conectores/extras copiados de NS043: contrato y paridad LOD intactos.
- generic-illustrative, commercialDisplayAllowed=false sin cambios.

| activo | tris | bytes | SHA-256 |
|---|---|---|---|
| motherboard_atx__grafito__v1.0__ns044exp.glb | 22704 | 1352808 | `e69476de977d700b…` |
| motherboard_atx__grafito__lod1__v1.0__ns044exp.glb | 5642 | 349356 | `e7ddc9d32b868f8c…` |
| pro_atx__v1.0__ns044exp.glb | 15920 | 938736 | `7846a0f6b7261605…` |
| pro_atx__lod1__v1.0__ns044exp.glb | 12528 | 714516 | `47a5cfaba5da1234…` |
| pf_matx__v1.0__ns044exp.glb | 16256 | 952036 | `1002cdb737318684…` |
| pf_matx__lod1__v1.0__ns044exp.glb | 4620 | 270820 | `268573408f2249cf…` |
| pf_itx__v1.0__ns044exp.glb | 10404 | 619232 | `bdbebe916e3b011d…` |
| pf_itx__lod1__v1.0__ns044exp.glb | 2484 | 154992 | `4df8fa363dee1478…` |

Detalle: LOD0 10.404-22.704 tris vs NS043 ~2.000-2.300 (×5-10); bytes mayores que NS043
porque es la malla original, comparables al original (soldadura de vértices aplicada).

## Centros ranuras PCIe chasis (medidos en GLB case_*)
Bandas traseras a paso **20,0 mm** (no 20,32), centros = boardOriginY+16+20k:
air 136-256, core 133-193, line 138-258, max 164-284, nano 67-107, vista 121-241.
Primario de placa en coordenadas chasis queda **+4 mm** (ATX/ITX) / **+5 mm** (mATX) del
centro de ranura más cercano: la alineación bracket NO se resuelve moviendo la placa a paso
20,0 (rompería rejilla oficial 20,32); corrección propuesta en chasis: regenerar ranuras
traseras a paso 20,32 centradas en el primario y declarar slotCentresMm en layout.
case_mid sin layout/boardOriginMm declarado: centros no derivables. Detalle en QA CSV.

## QA
- NS035 validador independiente: **8/8 OK, 0 críticos/warnings/degenerados**, 90.558 tris.
- QA geométrico NS044 sobre mallas reales: 8/8 positivos, paridad LOD 4/4, **7/7 negativas**
  detectadas (PCB desplazado, CPU flotante, eje invertido, PCIe desalineado, pitch DIMM,
  ATX24 desplazado, licencia). Nota honesta: boca/IHS se verifica como plano presente en la
  región porque el detalle alto vecino original (IO/VRM) comparte región XY.
- Capturas ortográficas triángulos reales original/NS043/NS044 misma escala: detalle
  restaurado visible, PCIe en rejilla. No es FPS físico ni validación ABS-036.

## Pendientes
Corrección ranuras chasis (propuesta arriba), validación ABS-036 fase 5 y físico Huawei/iPhone,
cota IHS AM4 oficial. GLB en NS044-ASSETS.zip (snapshot Git no admite binarios).
