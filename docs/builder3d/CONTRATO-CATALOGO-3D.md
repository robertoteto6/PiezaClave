# CONTRATO-CATALOGO-3D — Sincronización catálogo central ↔ visor 3D (NS029)

Estado: implementado en `public/builder3d/studio/catalog-sync.js`
(esquema `piezaclave-catalogo-3d` v1.0.0), tests
`test/ns029-catalog-sync.test.mjs`. No modifica esquemas ni ramas
de Roberto: consume su catálogo tal cual y propone campos al final.

## 1. Arquitectura auditada del catálogo central (Roberto, `main`)

Verificado 18/12/2026: `main` en `721e331078b289a1f17e8c735c8a73321150727e`.
La auditoría de contenido se hizo sobre la copia íntegra local
`snapshot-ns019-final` (5.469 productos); los archivos de `main`
son algo mayores (board/case/cooler/psu/price crecieron con
PR #399/#400/#401), así que los conteos son suelo, no foto exacta
de `main`. El conector GitHub no descarga el contenido de esos
archivos grandes en este entorno; no se afirma lo no leído.

- Datos técnicos: `public/real-{cpu,gpu,board,ram,ssd,psu,case,cooler}-data.js`,
  arrays JS con `{id,type,brand,model,reference,source,spec,summary,year?,ean?,browseOnly?,launchPrice?}`.
  `reference` es el SKU/MPN. `source` es la ficha documental.
  Sin peso en ninguna categoría y sin fecha por ficha.
- Motor: `public/real-catalog-core.js` (registro por chunks,
  compatibilidad, holguras) + `public/real-catalog.js` (carga).
  Imágenes Icecat en `public/real-image-*-data.js`: fotos, nunca
  entrada para generar modelos (derechos, ver STATUS).
- Precios: `public/price-data.js` (`publishedPrices`), generado
  desde feeds TradeDoubler PCBox/Beep por `scripts/tradedoubler-sync.mjs`
  / autopublish y worker `cloudflare/price-refresh-worker`
  (refresco ~12 h en build). Oferta: `productId, merchant,
  priceCents, shippingCents, currency, stock, observedAt,
  expiresAt, affiliate, url`. En el snapshot: 517 ofertas,
  259 productos, solo PCBox/Beep, todas expiradas a 18/12 (el
  refresco vive en el build de producción, no en la rama 3D).
- Cobertura documental: `docs/CATALOGO.md`, `docs/COBERTURA-CATALOGO.md`
  (`scripts/catalog-coverage.mjs`). No hay API HTTP de catálogo:
  la «API» es importar los chunks JS. La capa 3D hace eso mismo.

## 2. Cobertura dimensional (snapshot, 5.469 productos)

| Categoría | Total | Completa | Parcial | Ausente | Sin cotas en catálogo | Con GTIN | Con oferta |
|---|---|---|---|---|---|---|---|
| cpu | 600 | 0 | 0 | 0 | 600 | 135 | 13 |
| gpu | 1286 | 1074 | 123 | 89 | 0 | 788 | 15 |
| board | 458 | 0 | 0 | 0 | 458 | 402 | 3 |
| ram | 586 | 570 | 0 | 16 | 0 | 368 | 28 |
| ssd | 506 | 0 | 0 | 0 | 506 | 399 | 45 |
| psu | 560 | 552 | 0 | 8 | 0 | 471 | 25 |
| case | 613 | 0 | 0 | 0 | 613 | 490 | 64 |
| cooler | 860 | 0 | 860 | 0 | 0 | 522 | 60 |

Lectura honesta: GPU es la única categoría modelable por cota
(largo/alto/grosor); RAM solo altura; PSU solo largo; cooler AIO
radiador completo pero sin bloque, aire solo altura. **Cajas sin
medidas exteriores** (solo límites internos), placas/CPU/SSD sin
dimensiones, peso desconocido en el 100 %. Esos huecos quedan
`null` + incidencia; no se rellenan con estándares.

Discrepancias detectadas (detalle en el informe NS029):
6 GTIN duplicados entre revisiones Gigabyte (mismo EAN, distinta
revisión: identidad ambigua para GLB específico), 2 referencias
duplicadas KFA2/GALAX, 108 UPC-A de 12 dígitos válidos (no son
EAN erróneos; la capa valida GTIN EAN-13 y UPC-A), 6 `productId`
con precio sin ficha en el snapshot (p. ej. `ryzen-5600`,
`samsung-990-pro-1tb`: existen en el motor core, no en chunks),
89 GPU `browseOnly` sin longitud, 0 outliers dimensionales.

## 3. Esquema compartido (salida de `normalizeCatalogProduct`)

`{id, category, brand, model, sku, ean, format, dimensions,
weightG, connectors, specs, browseOnly, source, updatedAt,
offers, model}`. Dimensiones por eje canónico
`lengthMm/widthMm/heightMm/thicknessMm`, cada una
`{valueMm|null, provenance, catalogField}` con procedencia
`verificado|fabricante|catalogo-sin-fuente-cota|derivado-formato|
estimacion|desconocido`. Solo `verificado`/`fabricante` pueden
parametrizar procedural o restringir encaje (`reliableDimension`):
hoy todo lo del catálogo es `catalogo-sin-fuente-cota` porque la
ficha no cita la fuente de cada cota. Unidades: mm, g, céntimos.
Convenciones por categoría en `DIMENSION_CONVENTIONS`.

Ofertas normalizadas a la forma de `commerce.js` (tienda, precio,
envío, disponibilidad, afiliación declarada, URL, captura,
caducidad). Sin oferta válida no hay precio: no se inventa.

## 4. Estados de modelo y registro SKU/EAN/GLB

`especifico-sku` (exige SKU o EAN exacto), `compartido-variantes`
(exige variante verificada explícita), `generico-ilustrativo`,
`procedural`, `pendiente`. Hoy **ningún producto real tiene GLB
específico ni compartido verificado**: los 190 GLB del visor son
genéricos de piezas de ejemplo. El registro generado marca los
5.469 como `pendiente` hasta que Codex entregue ABS-015/020 con
manifiesto SKU/EAN/SHA; entonces `assignModelState` los promueve
sin tocar el catálogo.

`compareEnvelope(product, envelopeMm, {toleranceMm:1})` compara
GLB vs catálogo por eje: discrepancia = incidencia
`revision-geometrica-codex`. Nunca se deforma un GLB específico
con escalado no uniforme para casar con una cota posiblemente
errónea; el procedural sí se genera desde cotas fiables.

## 5. Sincronización automática

`diffCatalogSync(prev, next)`: altas/bajas, `commerceOnly`
(precio/disponibilidad: actualiza comercio, **no regenera 3D**,
`regenerate3d` siempre vacío), `geometryReview` (cambio de cota:
revisión geométrica/mecánica), `identityReview` (SKU/EAN/categoría).
Productos nuevos entran sin tocar código del visor: normalizar +
diff + registro. Caché por chunk con
`catalogCacheKey({chunk, contentHash})` = esquema@versión:chunk:SHA-256;
cambio de versión de esquema invalida, no mezcla. Validación de
esquema en la normalización (identidad, GTIN, cotas positivas).

Reproducción: importar chunks `real-*-data.js` + `price-data.js`
del catálogo, `normalizeCatalogProduct` por producto con sus
ofertas, `dimensionalCoverage` y `exportDimensionalSpecs`.
Actualización: repetir al refrescar Roberto el catálogo/precios;
el diff decide qué revisar. Sin copias manuales de specs en el 3D.

## 6. Exportador dimensional para Blender Python / Codex

`exportDimensionalSpecs(products, {generatedAt, catalogRef, incidents})`
→ JSON `{schema, schemaVersion, units, generatedAt, catalogRef,
blender, count, byId, bySku, byEan}`. Cada entrada: identidad,
formato, `dimensionsMm` por eje con valor/procedencia/fiabilidad,
peso, conectores, completitud, estado de modelo, fuente,
discrepancias. Sin precios (el modelado no depende del comercio).
Blender: 1 unidad = 1 m, mm/1000; cota `null` = desconocida, no
modelar como medida real. Generado NS029:
`especificaciones-dimensionales.json` (5.469 productos) junto a
`registro-sku-ean-glb.json`, `cobertura-dimensional.json` y
`discrepancias.json` en el paquete de evidencias NS029.

## 7. Propuesta de contrato compartido para Roberto (sin imponer)

Campos que el 3D necesita y hoy faltan, a añadir en su catálogo
cuando él decida: `weightG`, medidas exteriores de caja
(`enclosureDims`), cotas de placa (o confirmación de estándar
nominal por formato), bloque AIO (alto/ancho), fecha por ficha
(`updatedAt`), fuente por cota dimensional y desambiguación de
GTIN entre revisiones. Hasta entonces la capa trabaja con
desconocidos explícitos y el visor no promete encaje que el
catálogo no documenta.
