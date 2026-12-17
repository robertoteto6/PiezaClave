# NS029 · Integración efectiva del catálogo central y registro 3D

Estado: implementado sobre `ns029/overnight-studio` (desde
`ab203d8`) y preview `preview/ns029-overnight` (desde `4ed6d08`).
Previews NS027/NS028 intactas. Sin cambios en `main`, producción
ni esquemas de Roberto. Presupuesto 0 €.

## 1. Loader real (sin catálogo de ejemplo cuando hay datos)

`public/builder3d/studio/catalog-loader.js`
(`createCentralCatalogLoader`): importa por categoría los chunks
del mismo origen `../../real-{cpu,gpu,board,ram,ssd,psu,case,cooler}-data.js`
(export default, array de fichas) y una sola vez
`../../price-data.js` (`publishedPrices`). Carga diferida: abrir
GPU descarga solo su chunk + precios, no las 5.469 fichas.

- Escritorio (`studio.js`) y móvil (`mobile-shell.js`) lo usan
  por defecto; `options.catalogLoader` lo sustituye en
  tests/laboratorio y `false` lo desactiva.
- Con la categoría central cargada, el picker deja de ofrecer
  piezas de ejemplo (siguen en plantillas y como fallback
  avisado si el chunk falla). `fans` no tiene chunk central:
  mantiene ejemplo y lo declara.
- Precio/disponibilidad solo con oferta real vigente
  (`priceVisibility`: válida, comprable, `expiresAt` futuro);
  enlace «Ver oferta» con `rel="noopener sponsored"` y aviso de
  afiliación cuando la oferta lo declara. Sin oferta vigente:
  «Sin precio vigente», nunca un precio recordado.

Verificación en navegador (Chromium/SwiftShader, chunks del
snapshot NS019 servidos en local): escritorio 1440 y móvil 390
abren GPU, muestran «Catálogo real», búsqueda «RTX 4070» con
SKU/EAN, representación paramétrica identificada, sin tarjetas
de ejemplo y 0 errores de página; elegir una GPU central la
registra y la monta sin errores. Chromium emulado no es Safari
físico (C6 sigue pendiente).

## 2. Representación de productos sin modelo específico

`catalog-representation.js` (`representationFor`,
`centralProductToPart`, `createOverlayCatalog`):

- `especifico`: GLB del SKU exacto según registro de activos.
- `parametrico`: procedural dimensionado con cotas del catálogo
  (GPU largo/alto/grosor, RAM alto, PSU largo, cooler
  alto/radiador). Procedencia hoy `catalogo-sin-fuente-cota`: la
  etiqueta dice «medidas del catálogo, no es una réplica exacta».
- `generico`: forma ilustrativa de categoría desde
  formato/límites (CPU, placa, SSD, caja sin exterior, etc.).
- `sin-representacion`: no seleccionable (89 GPU sin longitud en
  el snapshot).

La pieza central elegida se registra en un overlay sobre el
proveedor de ejemplo; el store sigue siendo la única fuente de
estado y el adaptador consume la `spec` central tal cual.

Snapshot 5.469: paramétricos 3.056, genéricos 2.324, sin
representación 89, específicos 0. Cobertura dimensional:
completa 2.196, parcial 983, ausente 113, sin cotas 2.177.

## 3. Importación automática ABS-015 / ABS-020 e incremental

`asset-import.js` (`importAssetManifests`,
`assignmentsFromEntries`) sobre `validateAssetManifest`
(`asset-registry.js`):

- Manifiesto por activo: `schema`, `schemaVersion`, `assetId`,
  `category`, `state`, `identity{sku,ean,exactModel,brand}`,
  `version`, `glb{uri,sha256,bytes}`,
  `lods[{level,uri,sha256,bytes,triangles}]`, `envelopeMm{x,y,z}`,
  `anchors[{id,kind,positionMm,normal}]`, `materials[]`,
  `license{state,...}`, `provenance{source,author,createdAt}`,
  `sharedGeometry` opcional.
- Casa por SKU/EAN exacto contra el catálogo central; sin
  coincidencia, específico rechazado con motivo.
- Envolvente comparada con el catálogo: discrepancia =
  incidencia `revision-geometrica-codex`, jamás deformación.
- Incremental por `assetId` con huella de contenido: diff
  `added/updated/unchanged/rejected` sin reconstruir el
  registro. Importar no publica: `autorizado-comercial` exige
  licencia documentada y la puerta de derechos manda al cargar.

### Archivos exactos que se necesitan de Codex

1. `docs/builder3d/abs015/manifiesto-abs015.json` — array de
   manifiestos ABS-015 (28 diseños GPU / 56 GLB declarados).
2. `docs/builder3d/abs020/manifiesto-abs020.json` — array de
   manifiestos ABS-020 cuando existan activos.
3. GLB referenciados por `glb.uri`/`lods[].uri`, ruta acordada
   `public/builder3d/models/<assetId>.glb` y
   `public/builder3d/models/<assetId>.lod1.glb` (solo si su
   licencia permite alojamiento en preview; si no, laboratorio
   privado y manifiesto con URI de laboratorio).
4. Por activo: SKU/EAN exactos, envolvente mm, anclajes
   (GPU: `pcie-edge`, `bracket`, `power-connector`), materiales
   PBR por nombre, LOD con SHA-256/bytes/triángulos y estado de
   licencia con evidencia si se reclama uso comercial.

Sin esos archivos no hay cruce posible: hoy 0 coincidencias SKU
exactas en PCM-022/023/Noctua y ABS-015 sin manifiesto en el
workspace. No se presupone su disponibilidad.

## 4. Cola de modelado: todas las categorías

`modelingQueue` (puntuación explícita /100: dimensiones 40,
identidad 20, oferta 15, fuente 15, familia 10) genera
clasificación global (100) y por categoría (25) sobre los 5.469
del snapshot: `cola-modelado-todas-categorias.json` y
`diagnostico-registro.json` en el paquete de evidencias NS029.
Top global 100/100 (RAM/PSU/GPU con oferta e identidad
completas); por categoría: cooler 82, case/board 68, ssd/cpu 58.
No se generan modelos en masa: es cola priorizada para Codex.

## 5. Panel interno de diagnóstico

Inspección → «Diagnóstico del catálogo y registro 3D»: carga los
chunks bajo demanda y resume totales, cobertura dimensional,
específicos/paramétricos/genéricos/sin representación,
experimentales, autorizados comerciales, discrepancias y
desglose por categoría (`registryDiagnostics`, también por
fabricante en el JSON). Interno: no promete precios ni encajes.

## 6. Sincronización incremental (procedimiento)

1. Roberto actualiza catálogo/precios en `main` (su proceso).
2. El visor importa chunks al abrir cada categoría; sin copias.
3. `diffCatalogSync(prev, next)`: precio/disponibilidad no
   regenera 3D; cambio de cota marca revisión geométrica;
   cambio SKU/EAN/categoría marca revisión de identidad.
4. Codex entrega manifiestos (sección 3);
   `importAssetManifests` fusiona y devuelve diff + incidencias.
5. `assignmentsFromEntries` alimenta el estado de modelo por
   producto; el selector pasa de paramétrico/genérico a
   específico sin tocar código.

## 7. Pruebas y limitaciones

- Tests NS029: 66/66 (`node --test tests/*.test.mjs`), 9 nuevos
  de integración (loader, representación, overlay, importación
  incremental, discrepancias, rechazos, diagnóstico/cola).
- Limitaciones honestas: conteos del snapshot NS019 (suelo;
  `main` creció con PR #399/#400/#401), precios del snapshot
  expirados («Sin precio vigente» correcto en local; en preview
  manda el `price-data.js` de la rama), sin Safari/Huawei
  físicos, ABS-015/020 sin manifiestos todavía, checks globales
  571/571 sin clon local, peso y exterior de caja siguen `null`.
