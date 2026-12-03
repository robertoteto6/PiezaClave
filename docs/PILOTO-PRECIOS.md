# Piloto de precios reales en España

## Objetivo del primer piloto

Comprobar que un usuario puede identificar la misma variante en dos comercios y comparar su coste entregado, sin confundir precio de catálogo, stock y coste de envío. Empezar con 6 referencias de GPU, memoria y SSD del catálogo real antes de cubrir los montajes completos o los premontados.

## Fuentes a validar

- **PcComponentes ES:** su [programa de afiliación](https://www.pccomponentes.com/landings/afiliados) usa [Awin](https://ui.awin.com/merchant-profile/20982). La [FAQ de PcComponentes](https://help.pccomponentes.com/hc/es-es/articles/21057190055197-faq-afiliados) menciona comparadores y catálogo, pero revisa la admisión y la actividad de cada soporte. Es el primer candidato, no un acceso concedido. Confirmar autorización de reutilización, campos disponibles, límites de actualización y condiciones sobre enlaces y almacenamiento.
- **Segundo comercio:** sin fuente autorizada comprobada. No asumir que una ficha pública, un programa de referidos o un marketplace permite copiar y republicar ofertas. Buscar un feed, API o acuerdo que cubra España. No abrir cuentas ni solicitar acceso en nombre del titular sin autorización.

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

Estado: preparación; no hay conexión comercial activada ni precios reales en producción.
