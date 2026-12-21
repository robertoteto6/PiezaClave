# Piloto de precios reales en España

> **Estado a diciembre de 2026:** este documento recoge el diseño del piloto con Awin y las reglas de comparación, que siguen vigentes. Los precios que se publican hoy no salen de Awin (no hay comercios aprobados), sino de [TradeDoubler](TRADEDOUBLER-PILOTO.md) (PCBox, Beep y MediaMarkt) y de [Propelbon](PROPELBON.md) (Neobyte). El estado de cada fuente está en [PERMISOS.md](PERMISOS.md).

## Objetivo del primer piloto

Comprobar que un usuario puede identificar la misma variante en dos comercios y comparar su coste entregado, sin confundir precio de catálogo, stock y coste de envío. Empezar con 6 referencias de GPU, memoria y SSD del catálogo real antes de cubrir los montajes completos o los premontados.

## Fuentes a validar

- **PcComponentes ES:** su [programa de afiliación](https://www.pccomponentes.com/landings/afiliados) usa [Awin](https://ui.awin.com/merchant-profile/20982). La [FAQ de PcComponentes](https://help.pccomponentes.com/hc/es-es/articles/21057190055197-faq-afiliados) menciona comparadores y catálogo, pero revisa la admisión y la actividad de cada soporte. Es el primer candidato, no un acceso concedido. Confirmar autorización de reutilización, campos disponibles, límites de actualización y condiciones sobre enlaces y almacenamiento.
- **Coolmod ES:** su [programa en Awin](https://ui.awin.com/merchant-profile/124624) enumera comparadores entre las colaboraciones permitidas y está enfocado en hardware. Es el segundo candidato para el piloto. Confirmar si el catálogo descargable incluye las seis referencias, vendedor, portes, stock y fecha. No hay acceso ni permiso de publicación concedido a PiezaClave.
- **Powerplanet ES:** su [programa en Awin](https://ui.awin.com/merchant-profile/77138) anuncia un feed de productos y admite comparadores. Alternativa si se confirma cobertura de los modelos concretos y uso permitido. No extrapolar de categorías de electrónica a referencias de componentes.
- **Antes de contactar o solicitar acceso:** no asumir que una ficha pública, un programa de referidos o un marketplace permite publicar ofertas. No abrir cuentas ni solicitar acceso en nombre del titular sin autorización.

## Ingestión y publicación propuestas

1. **Identidad.** Emparejar por fabricante + referencia exacta; usar EAN/GTIN cuando se pueda verificar. Si el fabricante reutiliza nombre comercial, exigir confirmación de revisión, capacidad y variante. No emparejar solo por similitud de título.
2. **Observación de una oferta.** Identificador interno de pieza, vendedor efectivo, comercio, URL, fecha y hora UTC, estado (nuevo/reacondicionado/usado), precio en céntimos con IVA indicado, disponibilidad declarada, coste de envío para una zona explícita y fuente. Estado y precio ausentes se conservan como desconocidos; nunca equivalen a agotado, gratis o cero.
3. **Comparabilidad.** Mostrar producto nuevo y en stock de ambos vendedores en la misma región y con portes conocidos para ordenar por coste total. Si falta el envío, mostrar “envío por confirmar” sin declarar esa oferta ganadora. Primero España peninsular; no extrapolar portes a islas, Ceuta o Melilla.
4. **Vigencia.** Mostrar la fecha por oferta. Las observaciones caducadas según las condiciones de la fuente dejan de participar en el ranking; si la fuente falla, no presentar el último precio como actual. Ninguna comisión decide el orden de resultados.
5. **Seguridad de datos.** Mantener importadores, credenciales y payloads originales fuera del frontend y de Git. Publicar solo campos autorizados, normalizados y validados. Conservar como datos independientes la referencia del fabricante y el identificador de cada comercio. No sustituir valores reales desconocidos con valores de demo.

## Señal para darlo por bueno

- Doble coincidencia comprobada manualmente en las seis referencias iniciales, con variantes y vendedor inequívocos.
- Casos reproducibles: vendedor externo, sin stock, dato vencido, envío desconocido, cambio de variante y dos comercios con precios distintos pero el mismo total.
- Con una sola fuente válida, mostrar “oferta de una tienda”, no “la más barata”. Con ninguna, mostrar “sin ofertas verificadas”.
- Tras validar componentes sueltos, probar por separado una cesta completa con portes por vendedor y premontados con piezas parcialmente conocidas.

## Prototipo local

Ejecuta `npm run prices:pilot:demo` para simular las seis referencias. El informe declara los datos sintéticos, comprueba cobertura y separa filas rechazadas de observaciones que no pueden participar en la comparación. Ejecuta `node --test test/price-pilot.test.js` para las pruebas específicas.

`comparePilot(lote, { sourcePolicy, asOf, zone })` vive fuera del frontend. La política operativa se pasa por separado como un mapa de ID de fuente a comercio, hosts HTTPS exactos permitidos, autorización, estado de salud y caducidad; una fila no puede concederse acceso por sí misma. El adaptador de la futura fuente debe mapear los IDs del vendedor y de la oferta a identificadores internos estables y normalizar sus fechas a UTC. El lote tiene un límite de 10 000 filas. Para cada comercio se conserva su mejor oferta apta manteniendo el vendedor efectivo; vendedores de un mismo marketplace no cuentan como dos tiendas distintas. Un empate no se anuncia como ganador único.

### Auditoría de un lote autorizado

Guarda los JSON operativos en `local-data/`, excluido de Git, y ejecuta:

```sh
npm run prices:pilot:report -- local-data/lote.json local-data/fuentes.json 2026-12-03T14:00:00Z ES-PENINSULA
```

Usa la fecha UTC de la comprobación real. El comando no se conecta a ningún servicio y el informe solo incluye cobertura y motivos de descarte, no precios, URLs ni filas originales. El lote es una lista de observaciones normalizadas; `scripts/price-fixtures.mjs` muestra el formato con dominios de prueba. Los campos `priceCents` y `shippingCents` son enteros o `null`, `vatIncluded` puede ser `true`, `false` o `null`, y la disponibilidad usa `in-stock`, `out-of-stock` o `unknown`. La política es un objeto separado por ID de fuente, administrado por el operador. No habilites una fuente, expongas credenciales ni guardes payloads de comercios en la aplicación.

Estado: núcleo de comparación del piloto Awin probado con datos sintéticos; ningún comercio de Awin está conectado. Los precios en producción llegan por TradeDoubler y Propelbon. Cloudflare no sirve estos archivos. La siguiente integración requiere confirmar el formato real, licencias y alcance con las fuentes.

## Comparador en la web

Desde v1.2 se puede abrir «Comparar precios» en el catálogo o en el montaje. Las observaciones publicadas proceden de los feeds autorizados que regenera `public/price-data.js`. El visor no consulta tiendas ni almacena credenciales. Cada lote publicado necesita un origen autorizado y un exportador que comprueba la referencia y revisión, autorización, tienda y vendedor, IVA, stock, destino, fecha y caducidad. La vista solo admite España peninsular, y nunca ordena portes desconocidos como gratis. Idealo iPN investiga el acceso para editores; publicar datos necesitará confirmar que España y el uso de comparador están incluidos.

### Vista previa de salida (v1.3)

Con un lote normalizado y una política privada, ejecuta npm run prices:pilot:preview -- local-data/lote.json local-data/fuentes.json FECHA_UTC. Usa la fecha real de revisión. La política debe añadir publishAllowed:true solo cuando se haya confirmado el permiso, publicMerchant, publicSellers (mapa de IDs a nombres comerciales), y publicQueryKeys si añade parámetros no sensibles autorizados. No reutilices URLs de descarga de feeds: un enlace público debe ser una ficha de compra apta para visitantes. El resultado solo se escribe en local-data/precios-para-revisar.js, no reemplaza un archivo existente ni se copia solo a la web. Revisa cada resultado antes de habilitar una fuente en public/price-data.js. Al caducar el dato se deja de mostrar, incluso si el sitio sigue sirviendo la versión anterior.

El HTML sin servidor no incluye ningún precio comercial, incluso cuando la web sí dispone de ofertas autorizadas. Así no se redistribuye un archivo con precios que pueden caducar ni se confunde su uso con la publicación web.

### Coste del montaje (v1.4)

Se suma la menor oferta vigente con IVA y envío por referencia exacta para España peninsular. Un precio sin envío y una pieza sin oferta no cuentan en el subtotal. Si hay coste para menos de ocho piezas, se muestra un subtotal y el número que falta, no una estimación del montaje completo. Con ocho piezas cubiertas se muestra una estimación con portes individuales, no un carrito ni un mínimo garantizado para varias compras en la misma tienda. El configurador actualiza la cobertura al cambiar una pieza y al caducar los datos.


### Piloto de importación Awin Enhanced (sin conexión)

El adaptador admite el extracto local JSONL plano que muestra [la especificación de Awin Enhanced](https://help.awin.com/apidocs/retail-publisher-productapidocumentation-1). Rechaza envoltorios, formatos distintos y errores al final del archivo: no continúes con un lote descargado a medias. Legacy CSV no es equivalente. No se ha comprobado qué formato entregan los comercios candidatos ni hay afiliación o permiso concedidos por el hecho de implementar el adaptador.

Trabaja solo con un extracto autorizado de un único comercio y **solo sus ventas directas**, no un marketplace mixto. La política privada añade `format: "awin-enhanced-flat-v1"`, `zone: "ES-PENINSULA"`, `firstPartyOnly`, `vatConfirmed` y `sellerId`, además de los campos habituales de comercio, hosts HTTPS, salud y antigüedad máxima. Confirma la venta directa y el IVA en la ficha antes de habilitar esos campos. Solo se mapean enlaces directos sin parámetros; el adaptador no genera enlaces de afiliación. Si consta para toda la Península un servicio estándar con IVA y sin condiciones, añade su nombre exacto en `peninsulaShippingService`; en caso contrario, el envío queda por confirmar. Un servicio aplicable a una provincia o código postal no cubre toda la Península.

Guarda el extracto, el manifiesto y la política en `local-data/`. El manifiesto declara `sourceId`, `feedUpdatedAt` (fecha UTC de actualización de origen, nunca la de una nueva lectura) y `productIds` (de 1 a 100 IDs internos seleccionables). El adaptador solo mapea marcas y referencias exactas de esa selección. Ofertas no nuevas, sin stock, con descuentos condicionados, caducidad específica o packs no forman parte del piloto; no se convierten en el supuesto precio normal.

```sh
npm run prices:pilot:import:awin -- local-data/feed.jsonl local-data/manifiesto.json local-data/fuentes.json
```

El comando no usa la red, no modifica `public/` y deja `local-data/lote-awin-para-revisar.json` solo si hay observaciones aptas para revisar. No sobrescribe el lote anterior ni imprime filas, claves o enlaces. Pasa el lote por el informe de cobertura y comprueba la ficha del comercio antes de publicar. Sustituye el lote anterior de esa fuente; no mezcles sus filas antiguas con las del extracto nuevo. El permiso de importación no concede permiso de publicación.


### Distinguir auditoría de catálogo y cobertura publicable

El informe de `prices:pilot:report` separa la validación privada de la sección `publication`, que vuelve a calcular la cobertura usando únicamente las ofertas que superarían la política de publicación y las reglas de la web. No imprime importes, enlaces ni comercios. Una referencia se clasifica como comparable si tiene coste con IVA y envío en al menos dos comercios distintos; varios vendedores del mismo marketplace no cuentan como dos comercios. Se separan las piezas con un solo comercio, con envío pendiente (ningún coste completo) y sin oferta utilizable. En `pilot` aparecen las seis referencias iniciales; `byCategory` solo cuenta fichas seleccionables. Canarias y otras zonas no se presentan como compatibles con esta publicación limitada a la Península.

Que un lote supere esta auditoría no lo publica. Revisa antes el origen, la vigencia, la coincidencia en tienda y los permisos. Un anuncio independiente con enlace válido puede seguir disponible si se descarta otro más barato de la misma tienda; una observación reciente inválida de **la misma ficha** no recupera un importe antiguo.
