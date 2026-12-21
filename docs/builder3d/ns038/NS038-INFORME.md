# NS038 — Connector Metadata & Asset Completion
Base: NS036 0d8bce8 + NS037. Rama: ns038/connector-completion (docs/lab/scripts; GLB binarios en NS038-ASSETS.zip, el conector snapshot no admite binarios).
Motor compartido (adapter/models/components/viewer/geometry-contract), main, producción y licencias sin tocar. Originales intactos y recuperables.

## 1. pf_dual228
LOD0/LOD1 ya declaraban axis -Z en GLB (verificado en binario). Clasificación corregida a verified-geometry, axis_source glb-metadata. Binarios NO reescritos.

## 2. GPU alimentación (19 registros, 15 activos)
Versiones experimentales *__ns038exp.glb con axis -Z solo tras comprobar por activo que la posición declarada está en la cara z-mínima del bbox del nodo gpu_power_connector (tolerancia 1,5 mm) y dentro de su huella XY. axis_source=geometry-inferred/illustrative. Hashes original/experimental en manifest.json y NS038-CONECTORES.json. Paridad LOD0/LOD1 de conectores comprobada en test.
Activos: gpu_2fan-249 (v1.0/v1.1/lod1), gpu_3fan-316, gpu_3fan-330 blanco, pf_triple304, pro_dual249, pro_ice330, pro_triple316 (LOD0+LOD1 salvo v1.1 sin LOD1 propio).

## 3. PCIe-16x (17 registros GPU)
Eje de inserción -Y local (dedos bajo el borde PCB, entra en el slot), distinto del eje de salida de cable. Clasificados insertion-only-not-cable: el motor NO debe anclar cables ahí. En las variantes experimentales se declara insertion_axis=-Y, sin campo axis de salida. Los slots PCIe de placa (18, axis +Z declarado) siguen verified-geometry sin cambios.

## 4. pro_atx ilustrativa
Variantes experimentales LOD0/LOD1 con 11 cabeceras geométricas (cajas) + metadatos: EPS-8pin, CPU-FAN, SYS-FAN x2, USB3-19pin, USB2-9pin, HD-audio, front-panel, ARGB-3pin, SATA x2. Posiciones/tamaños genéricos ATX ilustrativos documentados en build-ns038.py (EPS ~21x10, fan 10x5, USB3 7x21, USB2/audio 13x5, SATA 7x16 mm), axis +Z, axis_source=illustrative. NO es réplica comercial. ATX24 vertical +Z existente conservado sin cambios. Bbox placa 244x305x36 intacto.

## 5. Pruebas
- Negativas NS038 (tools/test-ns038.py): 9/9 — posición desplazada, eje invertido, transform oculto en nodo, mismatch LOD y axis ausente detectados; baseline pasa.
- Quality gate NS035 sobre los 17 GLB experimentales: 17/17 OK, 0 críticos, 0 warnings, 0 degenerados (NS038-QA-RESULTADOS.csv).
- Extractor NS036 sobre experimentales: 59 verified-geometry, 15 pcie pending-axis (esperado: insertion_axis no es axis de salida), 15 node-geometry-only.

## 6. Manifiesto final
1088 registros: 900 verified-geometry, 19 experimental-geometry-inferred, 17 insertion-only-not-cable, 152 node-geometry-only. NS038-CONECTORES.json.
Laboratorio: asset-lab-ns038.html (filtro por activo/tipo/estado).
