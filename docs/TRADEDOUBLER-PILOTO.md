# Piloto de PCBox y Beep

> **Estado a diciembre de 2026:** PCBox, Beep y MediaMarkt están en vivo; los precios se refrescan cada 12 horas con el [Worker de Cloudflare](../cloudflare/price-refresh-worker/README.md). Las secciones fechadas de abajo son el registro de cómo se validó el piloto: lo que dicen sobre «aún no publicado» describe su fecha, no el estado actual. El estado vigente de cada fuente está en [PERMISOS.md](PERMISOS.md). Lo operativo para publicar está en [Publicación en la web app](#publicación-en-la-web-app-desde-feeds-validados-pcbox-beep-y-futuras-tiendas).

PiezaClave tiene acceso a dos feeds JSON desde [TradeDoubler → Gestión de anuncios → Feed de Producto](https://publishers.tradedoubler.com/es/publisher/product-feeds). La API se describe en la [documentación para publishers](https://dev.tradedoubler.com/products/publisher/). Los programas [PCBox ES](https://directory.tradedoubler.com/sv/programs/341632-PCbox-ES) y [Beep ES](https://directory.tradedoubler.com/fr/programs/347347-Beep-ES) admiten comparadores y enlaces profundos.

| Comercio | Programa | Feed | Productos informados el 15/12/2026 | GTIN en primera página |
|---|---:|---:|---:|---:|
| PCBox | 341632 | 50247 | 25.915 | 83/100 |
| Beep | 347347 | 51903 | 25.766 | 89/100 |

Son cifras de fichas de tienda, no de componentes distintos. En ambas muestras se observaron precio en EUR, stock, portes, enlaces profundos y referencia del fabricante. PCBox normaliza el porte en `offers[].shippingCost` y también ofrece `raw_shipping`; Beep lo comunica como texto en `fields[].shipping`. La marca Intenso confirma el EAN y la referencia del Top SSD M.2 SATA 256 GB, visible en ambos feeds.

## Ejecutar una revisión privada

1. Guarda una o varias páginas JSON autorizadas del mismo feed en `local-data/`, en orden y sin repetir páginas. Guarda el token en un gestor de secretos: **no lo incluyas** en archivos, comandos compartidos, logs ni en el sitio. El identificador web de publisher no es el token.
2. Ejecuta `node scripts/tradedoubler-catalog-preview.mjs pcbox ID_WEB local-data/pcbox-p1.json` (o `beep`). El informe se escribe en `local-data/tradedoubler-<lote>.json`; el CLI entrega el nombre exacto. No se sobrescribe y Git lo ignora. Una muestra se identifica como incompleta.
3. Revisa las coincidencias por referencia exacta o GTIN más referencia. Variantes ambiguas o referencias contradictorias no se unen. Los candidatos a nuevas fichas requieren ficha oficial del fabricante antes de añadirse; ni títulos de tienda ni categorías alimentan las reglas de compatibilidad.
4. Las fotos asociadas a un GTIN exacto se anotan como candidatas, no se descargan ni se publican automáticamente. Se mantienen las fotos ya documentadas de Icecat. Comprueba las condiciones de reutilización de cada origen antes de mostrar fotos de tienda.
5. Cada observación separa el enlace directo y el afiliado validado, precio, stock, porte y fecha. El CLI deja IVA y ámbito del envío por comprobar y no activa la publicación. Antes de publicar comprueba varias fichas de cada fuente, IVA, destinos de envío y caducidad; adapta la salida pública al formato exacto del enlace de seguimiento, sin permitir consultas genéricas ni URLs que contengan credenciales.

No se necesita GitHub Actions. Ejecuta `node --test test/tradedoubler-catalog.test.mjs` para comprobar los dos formatos y las barreras de publicación.

## Resultado del cruce completo: 15/12/2026

Las descargas oficiales `productsUnlimited` devolvieron los 25.915 registros de PCBox y los 25.766 de Beep. El formato completo usa `tdCategoryName` y enlaces con `ttid(3)`; la vista previa paginada usa `name` y `ttid(19)`. Se valida el destino y el programa en los dos casos.

| Resultado | Total |
|---|---:|
| Fichas existentes con coincidencia | 245 |
| Fichas con dos ofertas en stock y porte informado en el feed | 239 |
| De las anteriores, con el mismo total informado | 215 |
| Identidades candidatas a nuevas fichas, antes de verificar fabricante y variante | 1.663 |
| Fichas sin foto con imagen candidata de GTIN exacto | 122 |

No hay todavía precios ni imágenes de TradeDoubler publicados. Los 239 cruces no incluyen aún la verificación sistemática de IVA, porte por destino o vigencia en la tienda pública. PCBox y Beep son del mismo grupo: no son dos redes independientes de stock. La cobertura cuenta productos, no suma ciegamente ambas tiendas. Se documentaron las cuatro capacidades de Intenso Top M.2 SATA 2280, presentes en ambos catálogos y verificadas por [Intenso](https://www.intenso.de/en/products/solid-state-drives/m-2-ssd-sata-iii-top/).

Para reproducir el análisis con los archivos autorizados y el total actual del panel:

```sh
node scripts/tradedoubler-catalog-preview.mjs pcbox ID_WEB --unlimited TOTAL_PCBOX local-data/pcbox-unlimited.json
node scripts/tradedoubler-catalog-preview.mjs beep ID_WEB --unlimited TOTAL_BEEP local-data/beep-unlimited.json
node scripts/tradedoubler-catalog-preview.mjs --report local-data/LOTE_PCBOX.json local-data/LOTE_BEEP.json
```

El informe agregado se puede revisar sin compartir URLs con seguimiento, precios, catálogos brutos ni claves. Cualquier recuento nuevo se obtiene de las descargas del día; no se reutilizan estos totales como configuración.

## Segunda revisión: controles antes de publicar (15/12/2026)

Sobre los mismos dos catálogos, no una descarga nueva, para que la comparación sea reproducible:

| Indicador | Antes | Después |
|---|---:|---:|
| Registros procesados PCBox / Beep | 25.915 / 25.766 | 25.915 / 25.766 |
| Fichas coincidentes PCBox / Beep | 244 / 240 | 248 / 244 |
| Fichas coincidentes únicas | 245 | 249 |
| Fichas con dos ofertas, stock y porte informado | 239 | 243 |
| Dos ofertas con el mismo total informado | 215 | 219 |
| Fichas nuevas publicables por identidad (acumuladas en la PR, no publicadas) | 4 | 5 |
| Identidades candidatas, aún sin validar fabricante/variante | 1.663 | 1.659 |
| Fotos incorporadas / candidatas exactas | 0 / 122 | 0 / 115 |
| Ofertas aptas para publicación con revisión individual | 0 | 0 |

La diferencia de fotos es deliberada: siete fichas no superan ahora el cruce adicional de categoría/selección y quedan fuera de la lista activa; ninguna foto existente se modifica. De cada feed, PCBox/Beep: 35/31 GTIN inválidos; 202/203 discrepancias GTIN–MPN, 10/10 conflictos de identidad, 1/1 ambigüedades, 9/9 categorías no compatibles, 23.765/23.626 fuera del catálogo y 1.645/1.642 candidatas a verificar. Los 405 avisos GTIN–MPN señalan **204 fichas distintas** pendientes de investigar; no equivalen a 204 altas recuperables. No se hallaron colisiones de GTIN entre las candidatas válidas de este lote; si aparecen, se excluyen del recuento deduplicado y se reportan. No se detectaron precios contradictorios entre las coincidencias que pasaron los filtros de estas descargas.

Alta confirmada: [MSI PRO B760-P II](https://es.msi.com/Motherboard/PRO-B760-P-II/Specification), sin inventar GTIN ni fecha, con LGA1700, DDR5, ATX y M.2 PCIe documentados. Tres coincidencias recuperadas sin duplicar fichas: [AMD 5500F Tray](https://www.amd.com/es/products/processors/desktops/ryzen/5000-series/amd-ryzen-5-5500f.html), [Intel i5-12600 boxed](https://www.intel.com/content/www/us/en/products/sku/96149/intel-core-i512600-processor-18m-cache-up-to-4-80-ghz/ordering.html) y [Gigabyte RTX 5060 Ti WINDFORCE MAX OC **16G**](https://www.gigabyte.com/es/Graphics-Card/GV-N506TWF2MAX-OC-16GD/sp). El código con espacio de Gigabyte es un alias de esa referencia concreta, nunca de 8 GB ni sin OC. Las revisiones sin metadata inequívoca y la taxonomía genérica de discos no se promocionan automáticamente: «Discos duros internos» solo se acepta para un HDD SATA 3,5 ya documentado, no para un SSD SATA 2,5.

### Precios y fotos

- Las condiciones públicas de [PCBox](https://www.pcbox.com/pagina/condiciones-generales-de-venta) y [Beep](https://www.beep.es/pagina/condiciones-generales-de-venta) indican IVA incluido y, para el envío estándar aplicable a estos componentes, 3,90 € por pedido inferior a 50 € y gratis desde 50 €. Esto no verifica que cada valor del feed esté vigente ni que se aplique a cualquier carrito o destino. Para cada oferta, registra una comprobación de la variante exacta, estado, stock y precio en EUR con IVA, envío estándar peninsular de una sola pieza y ausencia de recargos obligatorios. Si el total o el dato de envío difiere del feed, no se acepta.
- `--publication-check ID_WEB local-data/lote-pcbox.json local-data/lote-beep.json [local-data/comprobaciones.json]` cuenta las filas aptas para una revisión privada; no publica ni muestra los enlaces. Las comprobaciones son una lista local por comercio y oferta con `merchantId`, `providerOfferId`, `productId`, `brand`, `reference`, `landingUrl`, `checkedAt` UTC, `zone`, `currency`, `priceCents`, `shippingCents`, `condition`, `stock` y booleanos explícitos `vatIncluded`, `standardSingleItemDelivery` y `noMandatorySurcharge`. Caduca como máximo a las seis horas de comprobado o 36 horas desde el feed, lo que suceda primero. No se suma el envío individual como si fuera el de un carrito combinado.
- El formato de enlace se restringe al publisher, programa, feed, oferta y destino esperados; no se permite añadir parámetros arbitrarios. Los enlaces renderizados como afiliados se identifican en texto y para lectores de pantalla, y conservan `rel="sponsored noopener noreferrer"`. El comparador distingue tiendas, pero identifica a ambas como Ticnova sin asumir existencias independientes.
- La [API](https://dev.tradedoubler.com/products/publisher/) proporciona URLs de imagen. El [acuerdo de publisher](https://publishers.tradedoubler.com/files/legal/en-publisher-agreement.pdf#page=2) exige derechos sobre el contenido publicado; las fichas de programa no acreditan por sí solas permiso de descarga, republicación u optimización. Se mantienen candidatas privadas y el flujo [Open Icecat](https://iceclog.com/open-content-license/) existente con sus resoluciones y carga diferida. No se descargó ninguna imagen de comercio.
- Cada nueva importación escribe un archivo nuevo con fecha UTC y huella SHA-256 del archivo o conjunto recibido. El enlace atómico evita reemplazar lotes anteriores; `--report ... --previous ...` controla lotes parciales, caída de registros inferior al 90 % del anterior o de coincidencias inferior al 80 %. El CLI solo informa: no cambia el último lote aprobado ni archivos públicos. Para recuperación elige el último lote verificado e íntegro, sin volver a activar filas que hayan caducado.

El comparador sigue sin ofertas nuevas en `public/price-data.js`. Los datos brutos, comprobaciones y fotos se quedan fuera de Git y del frontend.

## Comprobación práctica: variantes y portes (15/12/2026)

- En [la ficha de PCBox del Intenso M.2 SATA de 256 GB, referencia 3832440](https://www.pcbox.com/product/3832440-intenso--top--ssd-256gb-m-2--520mb-s-6gbit-s--serial-ata-iii), una unidad figuró a 46,00 € y la ficha indicaba 3,90 € de porte. El carrito sin destino mostró envío gratis y 46,00 € de total. No se usó cuenta ni dirección, no se inició el pago y la cesta quedó vacía al terminar. Eso **no acredita** un porte definitivo: coincide el importe del producto, no el cálculo completo. [Beep mostró la misma variante y precio con IVA](https://www.beep.es/product/3832440-intenso--top--ssd-256gb-m-2--520mb-s-6gbit-s--serial-ata-iii); no se validó su entrega con código postal.
- La MSI PRO B760-P II sigue en el catálogo técnico. La referencia genérica del feed queda en revisión porque las dos tiendas distinguen al menos [911-7E29-002 en PCBox](https://www.pcbox.com/product/911-7e29-002-placa-msi-pro-b760-p-ii-intel-1700-b760-4ddr5-128gb-hdmi-dp-4sata-) y [007E29-002R en Beep](https://www.beep.es/product/007e29-002r-msi-placa-base-pro-b760-p-ii-ddr5-atx-lga1700) con EAN distintos. No tratar estos SKUs como equivalentes por compartir título.
- Nuevas fichas presentes y con stock en los dos feeds: [Zotac GeForce RTX 3050 ECO 8 GB, ZT-A30500K-10M](https://www.zotac.com/download/mediadrivers/External/GraphicsCard/3050/Brochure/ZT-A30500K-10M-brochure.pdf); [ASUS PRIME A520M-R, ficha técnica](https://www.asus.com/es/motherboards-components/motherboards/prime/prime-a520m-r/techspec/) y [MPN/EAN oficial](https://webshop.asus.com/de-de/products/asus-prime-a520m-r-amd-am4-ddr4-matx); [Kingston ValueRAM DDR4 de 8 GB, KVR32N22S8/8](https://www.kingston.com/datasheets/KVR32N22S8_8.pdf), sin atribuirle un GTIN no confirmado por el fabricante. Ryzen 7 8700F tray no se agrega como alias de la ficha con EAN de caja; Gigabyte B840M D2H requiere distinguir revisión, ya que las fichas oficiales de [rev. 1.0/1.1](https://www.gigabyte.com/Motherboard/B840M-D2H-rev-10-11/sp) y [rev. 1.2](https://www.gigabyte.com/Motherboard/B840M-D2H-rev-12/sp) no son intercambiables.

La comprobación privada de checkout exige ahora `evidenceKind: "final-checkout-quote"`, `deliveryMethod: "standard-home"`, un `postcode` peninsular de prueba, `peninsulaTermsConfirmed: true` y `checkoutTotalCents` coherente con producto y envío. Un resumen de carrito anterior a seleccionar el destino no cuenta. Un conflicto con el porte del feed se identifica por separado y bloquea la fila. No se guardan direcciones ni datos de pago.

Reejecutados los mismos 51.681 registros: **251** fichas enlazadas (**250** PCBox, **246** Beep), **245** comparables antes de pruebas de checkout (**221** con el mismo total), **1.656** candidatas de ficha y **117** de foto. Frente al lote anterior: +3 fichas nuevas, +2 cruces netos tras apartar la MSI, 0 fotos reutilizadas y 0 ofertas listas para publicación.


## Trazabilidad de las comprobaciones

Para revisar ofertas, proporciona un lote completo y vigente de cada tienda, generado por el importador en formato actual. Un lote ausente, parcial, duplicado o con el identificador de otro feed invalida el conjunto; no se usa el lote sano para simular una comparación de las dos tiendas. Conserva el lote anterior y su archivo fuente para recuperación. El identificador y la huella SHA-256 se usan para enlazar el lote y la comprobación, no como firma de autenticidad.

Además de los campos de checkout descritos arriba, cada comprobación privada debe incluir:

- `batchId` y `inputSha256` copiados del lote completo correspondiente; la comprobación se toma después de generar ese lote.
- `retailerMpn` y `gtin` observados para la variante en checkout. Si el feed no informa GTIN, solo se permite `gtin: null` y un MPN exacto; con GTIN en el feed, debe verificarse y coincidir, incluidos los equivalentes GS1 con relleno de ceros.
- Evidencia para **una sola unidad nueva y en stock** a domicilio. No uses un precio anunciado para «desde», un resumen sin destino, ni una equivalencia de catálogo para rellenar una referencia de tienda.

Las ofertas repetidas para un mismo SKU y los distintos SKUs comparables de una misma tienda que apuntan a la misma ficha no se eligen por precio: quedan fuera hasta aclarar cuál representa la variante. La salida del CLI distingue falta de prueba, prueba duplicada, variante incorrecta, caducidad e importes contradictorios; solo imprime los recuentos, no las evidencias, enlaces ni códigos postales. Este paso **no activa la publicación**.

## Ampliación y auditoría de la misma descarga

| Indicador | Revisión previa | Esta revisión |
|---|---:|---:|
| Registros procesados PCBox / Beep | 25.915 / 25.766 | 25.915 / 25.766 |
| Fichas coincidentes PCBox / Beep | 250 / 246 | 252 / 248 |
| Fichas coincidentes únicas | 251 | 253 |
| Fichas con dos ofertas en stock y porte informado en feed | 245 | 247 |
| De las anteriores, con el mismo total informado | 221 | 222 |
| Candidatas nuevas sin validar fabricante/variante | 1.656 | 1.654 |
| Fotos incorporadas / candidatas exactas | 0 / 117 | 0 / 119 |
| Ofertas aptas para revisión de publicación | 0 | 0 |

- [ASUS TUF GAMING B850M-PLUS II, especificación oficial](https://www.asus.com/motherboards-components/motherboards/tuf-gaming/tuf-gaming-b850m-plus-ii/techspec/): AM5, DDR5, micro-ATX y tres M.2 PCIe; uno acepta 2242/2260, los tres aceptan 2280. El configurador solo selecciona una unidad; no presupone tres ranuras aptas para un formato corto. [ASUS España confirma MPN 90MB1MT0-M0EAY0 y GTIN 4711636181853](https://estore.asus.com/es/90mb1mt0-m0eay0-tuf-gaming-b850m-plus-ii.html). No se une a la variante Wi-Fi ni a la versión que no dice II.
- [Sparkle Intel Arc A380 ELF 6 GB, ficha oficial](https://www.sparkle.com.tw/files/20240202124124576.pdf#page=1): SKU SA380E-6G, GTIN 4711342290139, 75 W, 152,6 mm. [La referencia de distribución 1A1-S00394100G](https://www.infortisa.com/producto/sparkle-vga-intel-arc-a380-elf-ed-6g-ddr6-single-f271224125503/) solo se acepta si la oferta declara ese mismo GTIN exacto. No se une a Arc A380 GENIE ni a modelos de otras marcas.
- El simulacro de publicación dejó 500 ofertas sin prueba individual de checkout (252 PCBox y 248 Beep). Esta es una barrera independiente de los descartes del importador. PCBox/Beep: 35/31 GTIN inválidos; 202/203 discrepancias GTIN–MPN; 10/10 conflictos; 1/1 referencia de tienda ambigua de la MSI; 1/1 caso adicional de variante ambigua; 9/9 categorías no compatibles; 23.765/23.626 fuera del catálogo; 1.640/1.637 registros candidatos.
- Para fotografías compatibles con la licencia abierta ya existente, `node scripts/update-icecat-images.mjs --id asus-tuf-b850m-plus-ii` revisa una ficha exacta sin escribir. Se exige confirmación del GTIN, de la marca y del MPN si Icecat lo indica. La actualización general añade sin reemplazar las fotos ya validadas; los fallos de red no borran entradas. No se publicaron fotos ni se atribuyeron derechos a imágenes de los comercios.

### Preparar una revisión de checkout sin publicar

```sh
node scripts/tradedoubler-catalog-preview.mjs --checkout-plan ID_WEB local-data/LOTE_PCBOX.json local-data/LOTE_BEEP.json --product intenso-top-m2-sata-256gb
node scripts/tradedoubler-catalog-preview.mjs --checkout-plan ID_WEB local-data/LOTE_PCBOX.json local-data/LOTE_BEEP.json --limit 8
```

El plan local prioriza fichas con ofertas de ambas tiendas y después CPU, GPU, placa, RAM, almacenamiento, fuentes, cajas y refrigeración. Solo incluye las observaciones que ya cumplen los requisitos del feed. El importe del feed aparece como expectativa, separado del borrador de prueba: stock, IVA, SKU observado, GTIN observado, código postal, precio, porte y total de checkout quedan sin confirmar. El borrador sin rellenar no pasa la revisión. Para verificar una oferta, conserva el paquete local, vincula la ficha con su línea del checkout y genera una lista de comprobaciones con los borradores que hayas completado manualmente. No incluyas dirección, correo, sesión ni datos de pago. Si no se puede ver el precio final con el método y destino indicados sin pasar a un pedido, deja la oferta pendiente.

Comprobación independiente en las dos fichas exactas de Intenso 3832440: las tiendas mostraron 46,00 € con IVA y [PCBox](https://www.pcbox.com/pagina/condiciones-generales-de-venta) y [Beep](https://www.beep.es/pagina/condiciones-generales-de-venta) publican 3,90 € de porte a domicilio por debajo de 50 €. El total de 49,90 € es una **estimación de tarifa**, no una cotización del checkout para el código postal de prueba. La ficha no permite introducirlo y el acceso público de catálogo devolvió 403 en las dos tiendas. No se intentó eludir el bloqueo ni se envió información personal. Las dos ofertas siguen fuera de publicación.

### Fotos autorizadas de Icecat

Se consultaron 26 fichas candidatas de ambas tiendas pertenecientes a marcas del piloto Open Icecat. Para ASUS PRIME A520M-R y ASUS TUF GAMING B850M-PLUS II coincidieron marca, MPN y GTIN confirmado. Se comprobó el tipo de contenido de tres tamaños del CDN por ficha mediante HEAD. Se incorporaron solo los dos enlaces autorizados al mapa, con carga diferida y atribución existentes; no se descargaron imágenes ni se reutilizaron URLs de PCBox o Beep. Las 24 referencias DeepCool consultadas no devolvieron una ficha abierta (404) y quedan pendientes. Se conservan las 1.336 imágenes previas, para 1.338 en esta rama.

Tras añadir esos dos enlaces, quedan **117** fichas sin foto con imagen candidata en el feed. El nuevo plan privado reprodujo una selección de **8 fichas y 16 ofertas** de las mismas descargas completas, y una consulta dirigida a Intenso devolvió sus dos ofertas sin marcar ninguna como verificada. El comprobador sigue dejando **0 ofertas listas para publicación**.

### Limpiar candidatos y recuperar fichas existentes

Se añadieron dos equivalencias exactas del producto en caja, confirmadas por AMD: [Ryzen 7 7700X3D, 100-100002235WOF](https://www.amd.com/es/products/processors/desktops/ryzen/7000-series/amd-ryzen-7-7700x3d.html) y [Ryzen 9 9950X3D2 Dual Edition, 100-100001978WOF](https://www.amd.com/es/products/processors/desktops/ryzen/9000-series/amd-ryzen-9-9950x3d2-dual-edition.html). No se cambia el GTIN del catálogo, no se crean fichas duplicadas y esas reglas no abarcan códigos tray. El Ryzen 5 9600 sigue sin casar: el UPC del feed para 100-100000718BOX no coincide con el identificador de la ficha existente. No se corrige automáticamente sin evidencia independiente del SKU exacto.

El importador aparta a `scopeReview` accesorios claros mal clasificados (Arduino o Raspberry Pi, soportes/cables de gráfica y accesorios de caja), sin utilizar títulos para asignar precios. Se excluyeron **23 identidades** del recuento de candidatas a piezas (23 filas PCBox y 23 Beep: 13 placas de desarrollo o accesorios, 4 accesorios de gráfica y 6 de caja por tienda). Las filas quedan localmente revisables, no se publican ni se borran. El informe de cobertura tampoco usa la más barata de varias referencias comparables en una tienda: cuenta esa ficha en identidad, y bloquea la comparación en esa tienda hasta resolver el SKU.

Balance sobre 51.681 registros: **255** fichas enlazadas (**254** PCBox, **250** Beep), **249** cruces con las dos tiendas antes del checkout (**224** con el mismo total), **1.629** candidatas de ficha por verificar, **117** de foto, dos imágenes autorizadas en la rama y **0** ofertas listas para publicación. Son 504 observaciones sin prueba individual. No se simulan comprobaciones pendientes ni se cambia el sitio.

### Equivalencias de SKU con evidencia del fabricante

Se recuperan ocho procesadores y una placa **ya existentes**. Todas las equivalencias de esta tabla requieren simultáneamente marca, MPN oficial y GTIN exactos. El GTIN se cruzó con el catálogo de PiezaClave y los dos feeds; no se atribuye al fabricante cuando su página no publica el identificador. Los sufijos F, K, X3D o WIFI no son intercambiables, y una edición de bandeja no hereda el código de caja. No cambia la identidad canónica ni se crea otra ficha.

| Modelo | Referencia oficial |
|---|---|
| AMD Ryzen 7 7800X3D | [100-100000910WOF](https://www.amd.com/en/products/processors/desktops/ryzen/7000-series/amd-ryzen-7-7800x3d.html) |
| AMD Ryzen 9 9900X3D | [100-100001368WOF](https://www.amd.com/en/products/processors/desktops/ryzen/9000-series/amd-ryzen-9-9900x3d.html) |
| AMD Ryzen 5 7600X | [100-100000593WOF](https://www.amd.com/en/products/processors/desktops/ryzen/7000-series/amd-ryzen-5-7600x.html) |
| AMD Ryzen 7 7700X | [100-100000591WOF](https://www.amd.com/en/products/processors/desktops/ryzen/7000-series/amd-ryzen-7-7700x.html) |
| Intel Core i5-14500 | [BX8071514500](https://www.intel.com/content/www/us/en/products/sku/236784/intel-core-i5-processor-14500-24m-cache-up-to-5-00-ghz/ordering.html?orderingCode=BX8071514500) |
| Intel Core i7-14700 | [BX8071514700](https://www.intel.com/content/www/us/en/products/sku/236781/intel-core-i7-processor-14700-33m-cache-up-to-5-40-ghz/ordering.html) |
| Intel Core i7-12700K | [BX8071512700K](https://www.intel.com/content/www/us/en/products/sku/134594/intel-core-i712700k-processor-25m-cache-up-to-5-00-ghz/ordering.html) |
| Intel Core i3-14100F | [BX8071514100F](https://www.intel.com/content/www/us/en/products/sku/236786/intel-core-i3-processor-14100f-12m-cache-up-to-4-70-ghz/ordering.html) |
| ASUS TUF GAMING B850M-PLUS WIFI | [90MB1IY0-M0EAY0](https://estore.asus.com/es/90mb1iy0-m0eay0-tuf-gaming-b850m-plus-wifi.html) (no WIFI7 W ni II) |

Reejecutados 51.681 registros: **264** fichas enlazadas (**263** PCBox, **259** Beep), **258** cruces preliminares, **228** totales idénticos, **1.629** candidatas de ficha, **125** candidatas de imagen (las nuevas siguen sin autorizarse) y **0** ofertas listas. Los descartes GTIN–MPN bajaron de 202/203 a 193/194. Las 522 observaciones que cumplen los requisitos del feed siguen sin comprobación individual de checkout.

### Detectar lotes anómalos y conservar el anterior

```sh
node scripts/tradedoubler-catalog-preview.mjs --report local-data/PCBOX_NUEVO.json local-data/BEEP_NUEVO.json --previous local-data/PCBOX_REVISADO.json local-data/BEEP_REVISADO.json --require-stable
```

Usa como referencia un par previamente revisado, no el último importado a ciegas. El informe devuelve motivos por tienda: lote parcial o ausente, metadatos de fecha/huella inválidos, fecha de importación no posterior, reutilización de la misma huella, caída de más del 10 % en registros o del 20 % en fichas enlazadas u ofertas comparables. Los límites exactos del 10 % y 20 % no disparan por sí solos la revisión.

`retain-previous-for-review` indica que no se debe sustituir el par revisado. Con `--require-stable` el comando sigue imprimiendo solo agregados y termina con código 2. Sin el indicador conserva el modo informativo. Una huella repetida sirve para reproducir un análisis pero no demuestra una nueva descarga. `no-anomaly-detected` no autoriza publicar ni acredita disponibilidad ni checkout. El comando no modifica el catálogo público ni los lotes. Mantén el último par fiable para investigación, pero no reutilices una cotización caducada para publicar.

## Publicación en la web app desde feeds validados (PCBox, Beep y futuras tiendas)

Cuando los lotes completos de PCBox y Beep pasen la importación y el control de anomalías (`--report ... --previous ... --require-stable`), puedes generar el módulo de precios desde los feeds validados (vigencia de 24 a 36 h, precio con IVA y porte del feed separados en céntimos y enlaces de afiliado validados):

```sh
# 1. Revisión local (escribe en local-data/tradedoubler-precios-<fecha>.js, no toca public/)
npm run prices:tradedoubler -- --publish-preview ID_WEB local-data/LOTE_PCBOX.json local-data/LOTE_BEEP.json --max-age-hours 36

# 2. Opcional: fusionar ofertas normalizadas de futuras tiendas (ej. Awin u otros comercios)
npm run prices:tradedoubler -- --publish-preview ID_WEB local-data/LOTE_PCBOX.json local-data/LOTE_BEEP.json --extra local-data/OTRAS_TIENDAS.json

# 3. Escribir atómicamente public/price-data.js para desplegar
npm run prices:tradedoubler -- --publish-preview ID_WEB local-data/LOTE_PCBOX.json local-data/LOTE_BEEP.json --max-age-hours 36 --write-public
```

- `public/price-data.js` se sirve con `Cache-Control: public, max-age=0, must-revalidate` y `ETag` (tanto en `server.mjs` como en `public/_headers`), de modo que cada actualización de precios se refleja sin cambiar la versión global de los recursos estáticos.
- En la web app, las tarjetas del catálogo, las casillas de «Piezas de mi PC» y el resumen muestran el mejor total y tienda (o el empate entre PCBox y Beep), y el diálogo «Comparar precios» ordena PCBox, Beep y cualquier tienda futura por coste total con envío, indicando la diferencia respecto a la menor oferta, el aviso de grupo Ticnova, la procedencia (`Feed de tienda`) y el aviso de afiliación (`rel="sponsored noopener noreferrer"`).
- La exportación sin conexión (`dist/PiezaClave.html`) sigue vaciando `price-data.js` para no distribuir precios caducables.
- El flujo estricto de revisión de checkout individual (`--checkout-plan` y `--publication-check`) se conserva disponible para auditorías manuales.

### Refresco automático cada 12 horas (Worker de Cloudflare)

- `scripts/tradedoubler-sync.mjs` (`npm run prices:tradedoubler:sync`) descarga los dos feeds `productsUnlimited.json` de PCBox y Beep usando `TRADEDOUBLER_TOKEN` y `TRADEDOUBLER_PUBLISHER_ID` (variables de entorno o archivos locales, nunca en Git ni en argumentos CLI), valida integridad, detecta caídas anómalas respecto al lote previo (>30 % de caída retiene el lote anterior sin sobrescribir) y regenera `public/price-data.js` de forma atómica.
- Vía de refresco mantenida: el Worker de `cloudflare/price-refresh-worker/` llama cada 12 horas al deploy hook de Pages y el build (`node scripts/pages-build.mjs`, con `TRADEDOUBLER_TOKEN` y `TRADEDOUBLER_PUBLISHER_ID` como variables solo de Production) descarga los feeds y regenera precios antes de generar las estáticas. Sin variables, el build conserva el `price-data.js` commiteado. Con el refresco configurado, si un feed falla (429 de cuota u otro error) no se reintenta: se conservan las ofertas anteriores vigentes de esa tienda con su fecha y caducidad (leídas del `price-data.js` de producción) y se publica el resto; el build solo falla sin ninguna oferta vigente (código 3 si fue cuota) o con deriva anómala en una tienda descargada bien (tienda habilitada a 0 o bajo el mínimo de 50 ofertas, fotos de feed a 0 o deriva >30 %, código 2), con `[ALERTA pages-build]` y Cloudflare manteniendo el despliegue anterior, en vez de desplegar precios caducados en silencio. Decisión y detalle en [DEPLOY.md](DEPLOY.md#feed-caído-o-429-conservar-con-fecha-desplegar-el-resto). Configuración en el [README del Worker](../cloudflare/price-refresh-worker/README.md) y retirada del programador antiguo en [Despliegues](DEPLOY.md).


## MediaMarkt y fotos de feed (2026-12-16)

MediaMarkt España aceptó a PiezaClave en Tradedoubler (programa 270504).
Condiciones observadas al solicitar: 1–4 % según categoría (PC/gráficas/gaming
3 %, Apple/consolas 1 %), cookie de 1 día, feed disponible, EPC 1,68 €.
Comisión vigente por categoría, validación y autorización de comparadores
deben confirmarse en el panel antes de fusionar/publicar.

Integración en código:

- MediaMarkt es tienda opcional: el sync descubre su feedId en el build con
  `productFeeds;programId=270504` usando el token ya guardado en Cloudflare
  (o `TRADEDOUBLER_MEDIAMARKT_FEED_ID` si hay varios feeds). Un fallo de
  descubrimiento/descarga/parseo queda en `feedStats.mediamarkt` y no bloquea
  PCBox/Beep. `TRADEDOUBLER_MEDIAMARKT=0` lo desactiva.
- Parser adaptado al formato documentado: `identifiers.ean` entero,
  `identifiers.mpn`, imágenes `assets.mmsrg.com`, destino
  `mediamarkt.es/es/product/....html`, envío ausente = gratis por encima
  de 49 € según las condiciones de la tienda y «por confirmar» por debajo
  (desde el 23-12-2026, ver [PERMISOS](PERMISOS.md)), y vendedor marketplace declarado rechazado.
- Sin mención a grupos para MediaMarkt; PCBox/Beep siguen como dos tiendas.

Fotos de feed (autorizadas por escrito por Publisher.ES el 2026-12-16
cumpliendo los T&C del programa):

- Solo candidatas exactas: GTIN del feed idéntico al EAN verificado de la
  ficha, marca+referencia coincidentes, categoría coincidente y ficha sin
  foto Icecat. URL del feed tal cual (hotlink, sin copia local).
- La foto vive en la oferta publicada y se muestra enlazada al enlace de
  afiliado de esa tienda (tarjeta, resumen y ficha estática). Si el producto
  sale del feed, la foto cae en el siguiente refresco; no se usa como
  og:image ni en JSON-LD.
- Publicación tras auditoría visual: el sync imprime `fotoCandidatas`
  (ficha, tienda, URL) en el log del build. Revisar escritorio/móvil,
  descartar las que no sean el producto exacto en
  `lib/feed-photo-exclusions.mjs` y activar con
  `TRADEDOUBLER_FEED_PHOTOS=1` en Cloudflare Pages. Cobertura antes:
  1.338 fotos Icecat; candidatas exactas PCBox/Beep conocidas: 119
  (recuento en el primer build con esta integración).

## Cobertura de catálogo frente a ofertas publicables

En TradeDoubler, la cobertura de catálogo no equivale a cobertura de ofertas publicables. La comprobación de publicación necesita lotes completos de PCBox y Beep, y evidencia de checkout vinculada al lote, al SKU de tienda y, cuando existe, a su GTIN. Se excluyen comparaciones con más de un SKU vigente de la misma tienda para una ficha hasta su revisión. Véase [piloto de TradeDoubler](./TRADEDOUBLER-PILOTO.md).
