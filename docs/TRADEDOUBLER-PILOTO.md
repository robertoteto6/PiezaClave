# Piloto de PCBox y Beep

PiezaClave tiene acceso a dos feeds JSON desde [TradeDoubler → Gestión de anuncios → Feed de Producto](https://publishers.tradedoubler.com/es/publisher/product-feeds). La API se describe en la [documentación para publishers](https://dev.tradedoubler.com/products/publisher/). Los programas [PCBox ES](https://directory.tradedoubler.com/sv/programs/341632-PCbox-ES) y [Beep ES](https://directory.tradedoubler.com/fr/programs/347347-Beep-ES) admiten comparadores y enlaces profundos.

| Comercio | Programa | Feed | Productos informados el 15/12/2026 | GTIN en primera página |
|---|---:|---:|---:|---:|
| PCBox | 341632 | 50247 | 25.915 | 83/100 |
| Beep | 347347 | 51903 | 25.766 | 89/100 |

Son cifras de fichas de tienda, no de componentes distintos. En ambas muestras se observaron precio en EUR, stock, portes, enlaces profundos y referencia del fabricante. PCBox normaliza el porte en `offers[].shippingCost` y también ofrece `raw_shipping`; Beep lo comunica como texto en `fields[].shipping`. La marca Intenso confirma el EAN y la referencia del Top SSD M.2 SATA 256 GB, visible en ambos feeds.

## Ejecutar una revisión privada

1. Guarda una o varias páginas JSON autorizadas del mismo feed en `local-data/`, en orden y sin repetir páginas. Guarda el token en un gestor de secretos: **no lo incluyas** en archivos, comandos compartidos, logs ni en el sitio. El identificador web de publisher no es el token.
2. Ejecuta `node scripts/tradedoubler-catalog-preview.mjs pcbox ID_WEB local-data/pcbox-p1.json` (o `beep`). El informe se escribe en `local-data/tradedoubler-<comercio>-para-revisar.json`; no se sobrescribe y Git lo ignora. Una muestra se identifica como incompleta.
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
node scripts/tradedoubler-catalog-preview.mjs --report local-data/tradedoubler-pcbox-para-revisar.json local-data/tradedoubler-beep-para-revisar.json
```

El informe agregado se puede revisar sin compartir URLs con seguimiento, precios, catálogos brutos ni claves. Cualquier recuento nuevo se obtiene de las descargas del día; no se reutilizan estos totales como configuración.
