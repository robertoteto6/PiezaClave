# NS039 — Integration Readiness
Consolida NS034–NS038 para ABS-036 (Claude) y auditoría Codex. Sin tocar motor/main/producción, sin modelos nuevos, sin repetir auditorías.
## Verificado en esta fase
- 17 GLB experimentales NS038: SHA-256 recalculado == manifiesto en 17/17.
- pro_atx experimental: 20 conectores LOD0 y 20 LOD1; 11 cabeceras ilustrativas +Z dentro del bbox 244×305 (inside=True); diagrama `pro-atx-headers.svg`. ATX24 vertical intacto.
- Conectores: 1088 registros = 900 verified-geometry, 19 experimental-geometry-inferred, 17 insertion-only-not-cable, 152 node-geometry-only.
- AIO NS037: 96 combos, {'reject-R15-RAM0': 6, 'candidate': 51, 'reject-R15-rear-fan': 9, 'reject-bend<30': 12, 'preferred-candidate': 18}; bend 30 / terminal 24 intactos.
## Sustituir / conservar
- Sustituir SOLO en registro experimental: 17 activos listados en NS039-MIGRACION.json (hash origen→destino). Originales recuperables.
- Conservar: resto 173/190 GLB, pf_dual228 sin reescribir, licencias y commercialDisplayAllowed=false intactos.
## Incompatibilidades potenciales ABS-036
1. Motor que asuma axis siempre declarado: 19 GPU inferred + 17 PCIe sin axis de salida (insertion_axis) deben manejarse explícito.
2. Rutas ancladas a PCIe-16x GPU: prohibido (insertion-only).
3. ATX24 procedural 28–29mm/90° debe corregirse en motor (GLB vertical +Z es correcto), no en activo.
4. Cabeceras pro_atx ilustrativas: no usar como medidas de placa comercial.
5. R-01..R-04 y matriz AIO: pendientes de integración Claude 3f23e8c, no verificados aquí.
6. gpu_2fan-249 v1.1 sin LOD1 propio.
## Entregables
NS039-MIGRACION.json, NS039-FIXTURES.json, handoffs, pro-atx-headers.svg, NS039-INTEGRACION.zip (docs+17 GLB+hashes).
