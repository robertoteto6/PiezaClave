# PCM-017 — Recepción de activos profesionales (preparado, sin ejecutar)

Codex trabaja en geometrías originales (ventiladores/aspas, materiales,
conectores y detalles mecánicos). Este documento prepara la recepción
sin duplicar ese trabajo y sin modificar el contrato PCM-016 vigente:
los 88 GLB PCM-016 siguen transfiriéndose a los destinos exactos de
`PCM-016-INTEGRATION.json`, verificando SHA-256 y sin tocar código.

## Contrato de entrada PCM-017

Para cada activo nuevo o reexportado, Codex debe entregar en su
manifiesto: `assetId`, `version` (subir versión si cambia geometría,
materiales, pivotes o anclajes; nunca reutilizar versión con bytes
distintos), categoría, ruta de origen, destino exacto en
`public/builder3d/models/`, SHA-256, bytes, triángulos, primitivas,
LOD0/LOD1, dimensiones mm, pivote/orientación, conectores/anclajes,
materiales LED (`mat_led_*`) separados de acentos decorativos,
licencia comercial/redistribución y commit de origen.

## Recepción en el visor

1. Registrar el activo en `GLB_ASSETS` con su SHA/sourceCommit y, solo
   con evidencia, asociarlo en `GLB_REGISTRY`; ningún comercial se
   marca Product-accurate automáticamente.
2. Mantener carga bajo demanda por pieza y LOD automático; no
   descargar la biblioteca completa.
3. Verificar descarga/render real, dimensiones, pivotes, anclajes,
   materiales, rotores y ausencia de fallback inesperado.
4. Usar el diagnóstico por componente (`?debug=1`, export JSON y
   `getState().components`): cada pieza declara `rendered`
   (`glb`/`procedural`), `state`, `assetId`, `version`, `lod`,
   activos solicitados/cargados con SHA y motivo de fallback
   clasificado. Ante un defecto visual, ese registro identifica el
   modelo exacto que se está viendo.
5. Si un activo PCM-017 sustituye a uno anterior, conservar el
   anterior hasta validar el nuevo; el fallback procedural sigue
   disponible y ningún validador se relaja.

## Estado

Preparado en NS008. Pendiente: entrega PCM-017 de Codex y, antes,
transferencia binaria PCM-016 por ChatGPT. Solo preview
`preview/pc-builder-3d`, PR #341 borrador, sin main/producción/merge
ni gastos.
