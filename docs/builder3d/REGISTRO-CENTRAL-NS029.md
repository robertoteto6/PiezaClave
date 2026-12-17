# NS029 addendum — Registro central producto/activo 3D

Fecha: 2026-12-18. Base: `ns029/overnight-studio` e9b6e79,
preview 9fe2f80. Sin main/producción; previews NS027/NS028 intactas.

## Selector real (`studio/catalog-selector.js`)
Índice invertido fabricante/modelo/SKU/EAN/características (sin
acentos, prefijo), filtros marca/estado/característica/precio,
facetas, orden relevancia/nombre/precio, carga diferida por
categoría con loader inyectado + caché + deduplicación,
virtualización pura (`visibleRange`), selección solo en el store
existente de Studio (una fuente de estado). Precio solo con oferta
real no fixture, comprable y con caducidad futura; sin caducidad
acreditada, precio null con motivo. Integración en el picker de
`studio.js`: carga la categoría central al abrir, ventana de 30,
SKU/EAN visibles, elegir solo si Studio conoce la pieza; si no,
«Sin modelo 3D asignado aún». Sin loader de chunks
`real-*-data.js` inyectado aún: fallback de ejemplo avisado, sin
precios reales inventados. Esquemas de Roberto no modificados.

Rendimiento medido (Node, 5.469 fichas reales exportadas):
índice 62,4 ms; búsquedas 0,7–29,3 ms (rtx 5070: 80 hits, 29,3 ms;
msi: 479, 2,3 ms; noctua: 29, 1,5 ms; b650: 31, 1,5 ms).

## Registro de activos (`studio/asset-registry.js`)
Estados: pendiente-investigacion, pendiente-modelado,
generico-ilustrativo, parametrico-dimensional,
especifico-experimental, especifico-validado,
autorizado-comercial. Sin atajos: comercial solo desde validado
con licencia documentada vigente y alcance comercial; específico
solo con SKU/EAN exacto; geometría compartida solo con
justificación + evidencia + variantes verificadas; genérico nunca
réplica. Contrato de importación: manifiesto semver, GLB+SHA-256+
bytes, LOD con LOD0, envolvente mm, anclajes ABS020, licencias,
procedencia; `selectLod` por presupuesto. 11 familias
paramétricas; parametrizar exige cota fabricante/verificado.

## Datos (hidden_files/ns029/registro/)
- Cola de investigación: 3.777 productos prioritarios
  (case 613, gpu 1.286, board 458, cooler 860, psu 560); peso
  neto/embalaje y procedencia/fecha/fiabilidad null en 3.777/3.777.
- Cola 100: 100/100 GPU (única envolvente completa), puntuación
  explícita /100, top 92,0, corte 84,0, precio null.
- Cruce ABS-015/020, PCM-022/023, Noctua: 0 coincidencias SKU
  exactas; ABS-015 sin manifiesto en workspace (cruce imposible);
  ABS-020 0 activos. Nada experimental publicado.
- Familias paramétricas por categoría con bloqueos.

## Defecto corregido
`catalog-sync.js`: clave `model` duplicada perdía el nombre
comercial; ahora `name` + `model:{state}` compatible.

## Validación
Tests ns029: 57/57 (18 nuevos). Limitaciones: UI picker sin
pasada visual en navegador (árbol push sin catalog.js/state.js,
preexistente), loader central sin cablear, C6 físico pendiente.
