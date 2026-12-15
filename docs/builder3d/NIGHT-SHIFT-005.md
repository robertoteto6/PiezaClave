# Night Shift 005 — Rendimiento, fidelidad visual y realismo mecánico

Fecha: 15/12/2026. Rama única `preview/pc-builder-3d`, PR #341 borrador.
Sin `main`, producción, DNS, Cloudflare ni facturación. Coste 0 €.
HEAD de partida verificado: `d70360f` (19/19 GLB PCM-013, SHA exactos).

## Rendimiento (SwiftShader, no GPU física)

Misma escena y cámara, antes/después. FPS de software no representan
RTX 5070/Iris Xe/M5/iPhone; ver `BENCHMARK-FISICO.md`.

| Montaje | Draw calls antes | después | Δ | Triángulos |
|---|---:|---:|---:|---:|
| Inicial procedural | 179 | 99 | −45 % | 33.608 |
| A compacto GLB | 202 | 95 | −53 % | 94.776 |
| B premium Blender ultra/alta | 194 | 105 | −46 % | 256.766 |
| C móvil LOD1 | 179 | 99 | −45 % | 41.052 |
| B media (LOD1 GPU + fallback) | — | 78 | — | 104.868 |
| B baja | — | 75 | — | 104.868 |

Objetivo −30 % premium superado y ~140 alcanzado (105). Móvil ~80 no
alcanzado (99): rotores animados por ventilador, cristal, paneles y
cableado con conectores son draw calls esenciales; no se borró detalle
para maquillar la cifra. Media/baja bajarán en triángulos cuando se
transfieran los 11 LOD1 PCM-014 (hoy fallback procedural en secundarios).

Cómo: `mergeStatic` generalizado — agrupa por firma PBR (no solo UUID),
clona material por pieza para conservar resaltado, acepta geometría GLB
sin UV y no indexada, excluye rotores/cristal/paneles/explosionada y se
aplica también a grupos GLB. Sin cambios de dimensiones ni anclajes.

## Realismo mecánico y cableado profesional

- Ventiladores frontales separados del panel (exacta 12 mm, genérica
  9 mm) con pila visible panel/malla → filtro → soporte con raíles y
  tornillos → ventilador; trasero con soporte y 6 mm. Grosor 25 mm,
  flujo intake/exhaust y montaje en `fanPlacements`. La caja GLB usa las
  posiciones validadas, no el anclaje pegado al panel.
- Cableado premium: USB frontal plano, audio HD, cadena ARGB y control
  AIO USB además de ATX24/EPS/PCIe/16-pin/SATA/PWM/bomba/panel frontal.
  Estilos por ruta (trenzado, plano, fino, manguera) y radio mínimo de
  curvatura documentado. Matriz ATX/mATX/Mini-ITX × aire/AIO 360 sin
  omisiones ni issues (salvo curvatura) en tests.
- `makeCables` usa `cablePlan` (omisiones honestas), peines ranurados,
  pasacables con hendidura real, clips hasta la bandeja real.
- Tubos AIO: una sola fuente validada (`hose-*`); eliminados los tubos
  duplicados del adaptador GLB.
- Terminal 16-pin GLB PCM-013 montado sobre la GPU; el procedural se
  oculta solo si carga, con protección anti-carreras.
- Modos: cableado estándar/premium/oculto inspección, retirar
  frontal/trasero, puntos de conexión, cinematográfico (escritorio),
  exportar PNG, copiar enlace y diagnóstico JSON con `?debug=1`
  (percentiles p50/p95/p99, primer render, sustitución, memoria).

## PCM-014

Codex completó 11 LOD1 (e4ac620, PR #11, −66,1 % triángulos/bytes).
Registrados en `GLB_ASSETS`/`GLB_LOD1` con SHA/tamaños exactos del
manifiesto; `entryAssets` sustituye también secundarios (ventiladores
de caja; bomba, radiador y ventiladores AIO). Ultra/alta intactos en
LOD0. Adaptador ventilador 140 con LOD, validación de marco 140×140×25
y rotor. Allowlist del servidor actualizada. Contrato de transferencia
en `PCM-014-INTEGRATION.json`: ChatGPT puede transferir los 11 binarios
sin conflictos (destinos nuevos, sin solape con los 19). Tras la
transferencia: verificar 30 GLB, SHA, LOD automático y rendimiento.

## Catálogo y comercial

Ver `COBERTURA-GLB-CATALOGO.md`: ninguna pieza real adjudicada a GLB,
candidatos de caja con datos oficiales y ruta comercial de bajo riesgo
sin tocar afiliación. Migración GLTFLoader/Meshopt/KTX2 documentada
como spike posterior conservando validaciones del parser propio.

## Tests

57/57 del visor (52 previos + 5 Night Shift 005: separación de
ventiladores, matriz premium, PCM-014, fusión estática, UI/diagnóstico).
GitHub Actions sigue bloqueado por cuota/facturación de la cuenta de
Roberto (falla en 2–3 s sin ejecutar tests); no se declara aprobado.

## Propuesta Night Shift 006

1. Cajas reales paramétricas sin clonar diseño: esquema de perfil con
   límites condicionales y perfiles Pop Air/H5 Flow/North con datos
   oficiales.
2. Spike GLTFLoader vendorizado con paridad contra los 30 activos
   conservando hash/allowlist/fallback; Meshopt como versiones nuevas
   validadas; KTX2 cuando existan texturas.
3. Benchmark físico en RTX 5070/Iris Xe/M5/iPhone y revisión visual
   Gabriel/Roberto antes de cualquier publicación.
