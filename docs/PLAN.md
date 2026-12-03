# Alcance y fases

## Decisiones de producto
1. El resultado por defecto muestra precio de artículo, coste con envío, stock, vendedor real y fecha de comprobación. Un precio con portes desconocidos no gana el ranking por un supuesto de envío gratis.
2. Compara la compra completa en una sola tienda y en varias. No sumes portes por artículo si el vendedor cobra una vez por paquete. Distingue destinos peninsulares de los que requieran fiscalidad, plazos o portes distintos.
3. Un premontado similar no equivale a un premontado idéntico. Explica la comparación por CPU, GPU, RAM y SSD, y muestra por separado placa, calidad de fuente, refrigeración, ampliación, garantía y Windows cuando se conozcan. Si falta un dato, muéstralo. No premies un dato desconocido ni conviertas el índice en FPS.
4. Precio histórico, lista compartible, alertas y estimaciones de rendimiento por juego no son requisitos del primer MVP.

## Estructura inicial
- `public/catalog.js`: datos controlados de ejemplo, tarifas en céntimos, inventario y presets.
- `public/engine.js`: reglas puras, precios y similitud. La cesta usa enumeración de subconjuntos para pocas tiendas con tarifa fija, un envío por vendedor y sin promociones cruzadas. La tarifa y el stock de la demo no son verificaciones de mercado.
- `public/app.js`: interfaz adaptable con avisos y desglose. Crea nodos de texto para piezas y ofertas; verifica URLs antes de añadir enlaces de vendedores externos.
- `server.mjs`: servidor local, sin base de datos y con una lista cerrada de rutas.
- `public/build-state.js`: validación del estado local, enlaces reproducibles, presupuesto y orden de resultados.
- `test/`: pruebas del motor, HTTP, DOM simulado y exportación portátil.
- `scripts/`: comprobación y compilación de la demo en un solo HTML.
- CI en GitHub y GitLab: valida cada cambio sin publicar.

## Modelo de datos para la integración real
- `Product`: identificador estable, categoría, fabricante, referencia MPN exacta, GTIN/EAN cuando exista, condición y especificaciones normalizadas. No fusionar variantes (p. ej. memoria, revisión, con caja/sin caja, reacondicionado).
- `Offer`: SKU de tienda, producto normalizado, vendedor, canal de origen, precio e impuestos, portes por destino y condición, moneda, stock, enlace, fecha y frescura. Conserva procedencia y fecha de verificación; no presentes un enlace antiguo como observado ahora.
- `Prebuilt`: modelo, CPU y GPU exactas cuando se conozcan, RAM/configuración, unidades SSD/HDD, fuente y otros componentes documentados, sistema operativo, vendedor, estado y condiciones. Una oferta se compara con otra oferta bajo el mismo destino, condición y criterios de entrega.
- En el backend separar adaptadores de fuente → catálogo normalizado → observaciones de precio → API de comparación. Clasificar coincidencias por GTIN/MPN primero y someter los emparejamientos ambiguos a revisión; medir precisión con un conjunto manual de variantes.

## Hoja de ruta por fases
1. **Base (este repositorio):** validar el flujo con datos de demostración y establecer los contratos de datos. Criterio: es ejecutable localmente y la cesta no se presenta como compatible si incumple una regla.
2. **Primeros precios reales:** hacer un piloto para España peninsular con 30–50 referencias de CPU, GPU y RAM, dos fuentes con acceso y reutilización autorizados, y comprobación manual de SKU, vendedor, IVA, stock, portes y vigencia. Candidatas a evaluar, sin integración ni permiso verificado aún: PcComponentes, Coolmod, Amazon España, MediaMarkt y Alternate. Priorizar feeds aprobados, programa de afiliación o API oficial; consultar condiciones, cuota, caché y licencia antes de activar cada adaptador. Sin credenciales en el navegador ni en Git, sin saltar restricciones ni acceso automatizado prohibido.
3. **Premontados:** añadir unas decenas de fichas verificadas de las fuentes habilitadas, mostrar diferencias y cobertura de ficha, distinguir buena equivalencia de una alternativa simplemente más potente. Usar grupos de rendimiento verificables y validarlos contra comparaciones manuales.
4. **Compra utilizable:** añadir configuración guardable sin cuenta, pruebas de compatibilidad de más casuística, estados y advertencias de frescura, y un filtro por resolución/presupuesto. Antes de publicar, ejercicios completos móvil/escritorio, pruebas de integración, privacidad y prueba de precios contra el checkout sin iniciar compras.

## Siguiente entrega: piloto de catálogo

- Empezar con un origen autorizado y 30 referencias verificadas. [PcComponentes documenta su programa de afiliados](https://help.pccomponentes.com/hc/es-es/articles/21057190055197-faq-afiliados), pero eso no confirma acceso a un feed ni permiso para republicar su catálogo. No activar el adaptador hasta verificarlo.
- Validar los emparejamientos de ofertas por MPN o GTIN y comprobar manualmente una muestra del total entregado. Registrar destinos y antigüedad del dato. Ante un dato desconocido, mostrarlo como tal y no dar por ganadora la oferta.
- Añadir la segunda tienda solo cuando el mismo contrato de datos funcione de extremo a extremo en la primera.
