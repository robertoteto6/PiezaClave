# NS043 — Dimensional Fidelity & Visual Integration

Rama experimental `ns043/board-dimensional-fidelity`. Sin tocar main, producción ni motor de Claude (ABS-036).
Originales intactos y recuperables; 8 GLB experimentales nuevos (4 familias × LOD0/LOD1).

## Fase A — Placas corregidas
Datum nuevo y explícito: origen centro de placa XY, **z=0 cara de componentes del PCB**, +Z hacia cristal.
- PCB 1,57 mm (antes 2,0), asiento separador z=-7,92 (separador 6,35; antes chasis 6,0).
- Socket/CPU/IHS: superficie de contacto = techo IHS por perfil — AM5 7,98 (grafito, pf_matx),
  LGA1700 7,03 mid de 6,53–7,53 (pro_atx), AM4 ilustrativo 7,5 sin afirmación oficial (pf_itx).
  Los 10,4 mm de NS042 ya no son altura física: eran geometría GLB exagerada.
- DIMM pitch 11 mm conservado (verificado NS041), paredes asentadas, etiquetas A1/A2/B1/B2 en ids de conector.
- PCIe en cuadrícula 20,32: ATX y=-12,5/-53,14/-93,78; mATX -41/-81,64; ITX -65 (antes paso 48).
- ATX24 boca 18,0 y EPS8 boca 15,0 con paredes completas hasta el PCB (antes rim flotante; EPS8 ausente en ATX, ahora presente ilustrativo).
- Housings/headers/IO/heatsinks asentados (zmin≤0 o apoyados en su soporte); QA lo verifica por nodo.
- Clasificación generic-illustrative, `commercialDisplayAllowed=false`. No son réplicas comerciales.
  Limitación honesta: detalle visual menor que los originales (geometría procedural por cajas/prismas);
  la ganancia es coherencia dimensional y anclajes, no fotorrealismo.

| activo experimental | perfil | IHS mm | bytes | SHA-256 |
|---|---|---|---|---|
| motherboard_atx__grafito__v1.0__ns043exp.glb | AM5 | 7.98 | 190388 | `523b90788cf83453…` |
| motherboard_atx__grafito__lod1__v1.0__ns043exp.glb | AM5 | 7.98 | 81328 | `88952cdb298f76da…` |
| pro_atx__v1.0__ns043exp.glb | LGA1700 | 7.03 | 190360 | `d742038b821df1e7…` |
| pro_atx__lod1__v1.0__ns043exp.glb | LGA1700 | 7.03 | 81300 | `0fb9f7ea6150d859…` |
| pf_matx__v1.0__ns043exp.glb | AM5 | 7.98 | 187364 | `fcb357c2c8d06e56…` |
| pf_matx__lod1__v1.0__ns043exp.glb | AM5 | 7.98 | 78300 | `602a35ab027543a2…` |
| pf_itx__v1.0__ns043exp.glb | AM4-illustrative | 7.5 | 166376 | `416ab14f6edf3132…` |
| pf_itx__lod1__v1.0__ns043exp.glb | AM4-illustrative | 7.5 | 62504 | `7fefd7bdda137bda…` |

## Fase B — Contrato
Manifiesto `NS043-MIGRACION.json` compatible con NS039 (replace_experimental_only, hashes origen→destino).
Contrato de Claude ABS-036 no disponible en este entorno: propuesta versionada `ns043-geometry-contract/1`
en el manifiesto, sin afirmar coincidencia. Conectores con id/tipo/position_m/axis/axis_source en extras.

## Fase C — Quality gate
- NS035 validador independiente: **8/8 OK, 0 críticos, 0 warnings, 0 degenerados**, 13.608 triángulos.
- QA geométrico NS043 sobre mallas reales: 8/8 positivos, paridad LOD conectores 4/4,
  **12/12 negativas detectadas** (PCB desplazado, CPU flotante, disipador enterrado/flotante, RAM fuera de
  ranura, PCIe desalineado, bracket incorrecto, conector desplazado, eje invertido, housing flotante,
  doble transformación, mismatch LOD). Detalle en `NS043-QA-RESULTADOS.csv`.

## Fase D/E — Laboratorio y rendimiento
Laboratorio interactivo `asset-lab-ns043.html`: frontal/lateral-sección, anclajes, envolventes, GPU/RAM/torre/AIO,
presets Compacto/Gaming/Premium. Es harness de datos, **no validación del motor ABS-036**.
Capturas comparativas renderizando triángulos reales (ortográfico software, no FPS físico):
`capturas/comparativa-frontal.png`, `comparativa-lateral.png`, `seccion-pf_matx.png`.
Peso: LOD0 ~166–190 KB vs originales 553 KB–1,2 MB; triángulos LOD0 ~2.000–2.300 por placa.
Draw calls estimados por nodos/materiales: 13 nodos, ≤5 primitivas/nodo. Memoria/carga físicas: pendientes Huawei/iPhone.
Mangueras/racores/cables/picking del motor: fuera de este laboratorio; pendientes de ABS-036 fase 5 (arnés NS041).

## Defectos priorizados restantes (sin ampliar alcance)
1. Detalle visual procedural inferior al original (IO/chipset planos) — regenerar con Blender si se quiere paridad visual.
2. Centros de ranura PCIe del chasis sin declarar: alineación bracket solo garantizada si el primario alinea.
3. pf_itx AM4 sin cota IHS oficial localizada; 7,5 ilustrativo.
4. `limits.cooler` de chasis sin datum: adoptar datum=IHS (NS042).
5. Validación física Huawei/iPhone y motor ABS-036 pendientes.
