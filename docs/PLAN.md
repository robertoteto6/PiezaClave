# Alcance y estado

## Decisiones de producto
1. El resultado por defecto muestra precio de artículo, coste con envío, stock, vendedor real y fecha de comprobación. Un precio con portes desconocidos no gana el ranking por un supuesto de envío gratis.
2. Compara la compra completa en una sola tienda y en varias. No sumes portes por artículo si el vendedor cobra una vez por paquete. Distingue destinos peninsulares de los que requieran fiscalidad, plazos o portes distintos.
3. Un premontado similar no equivale a un premontado idéntico. Explica la comparación por CPU, GPU, RAM y SSD, y muestra por separado placa, calidad de fuente, refrigeración, ampliación, garantía y Windows cuando se conozcan. Si falta un dato, muéstralo. No premies un dato desconocido ni conviertas el índice en FPS.
4. Un dato ausente o caducado se muestra como tal: nunca se estima un precio, una compatibilidad ni una medición.

## Estructura actual
- `public/`: configurador modular. `app.js` orquesta la interacción y delega en `real-catalog-core.js` (motor y contratos), `real-photo-view.js` (galería y visor), `real-price-view.js` (estados y ofertas), `quick-search-view.js` (buscador de cabecera), `saved-builds-view.js` (mis montajes y diferencias), `comparison-view.js` (comparación técnica), `catalog-cards-view.js` (tarjetas y familias del catálogo), `catalog-filters-view.js` (filtros, paginación y resultados), `replacement-view.js` (alternativas y sustitución de piezas), `build-summary-view.js` (ranuras, espacio en caja y revisión), `presets-view.js` (montajes de ejemplo), `upgrade-view.js` (mejorar mi PC), `price-view.js` (validación de ofertas), `gaming-view.js` y `cpu-gaming.js` (generador por FPS y comparador de CPU), `budget-view.js`/`personal-budget.js` (presupuestos) y datos por bloques.
- `public/` también sirve las fichas y guías estáticas que genera `scripts/generate-static.mjs` en el build, más `style.css`/`static.css` y `price-data.js` (revalidación obligatoria).
- `lib/`: normalización y publicación de precios de PCBox, Beep, MediaMarkt y Neobyte/Propelbon, validación de lotes, frescura y exclusión de fotos. `lib/legacy-demo-*.js` y `scripts/price-fixtures.mjs` son casos sintéticos solo para pruebas.
- `server.mjs`: servidor local con lista cerrada de rutas, compresión, ETag y las mismas cabeceras de seguridad que `public/_headers`.
- `cloudflare/price-refresh-worker/`: cron cada 12 h que dispara el deploy hook de Pages; `scripts/pages-build.mjs` refresca los feeds y detiene el build si falla, para no publicar precios caducados.
- `test/` y `e2e/`: pruebas de motor, HTTP, DOM (jsdom), exportación sin servidor y recorrido en Chromium.
- Calidad: `npm run check` ejecuta sintaxis, ESLint, Prettier (módulos nuevos), comprobaciones de catálogo y pruebas. `npm run test:coverage` exige 95 % de líneas, 90 % de funciones y 90 % de ramas en `lib/` y `real-catalog-core.js`. El workflow de GitHub Actions (Node 22 y 24) está desactivado: la evidencia de `npm run check` queda en cada PR.

## Modelo de datos
- `Product`: identificador estable, categoría, fabricante, referencia MPN exacta, GTIN/EAN cuando exista, condición y especificaciones normalizadas. No fusionar variantes (p. ej. memoria, revisión, con caja/sin caja, reacondicionado).
- `Offer`: SKU de tienda, producto normalizado, vendedor, canal de origen, precio e impuestos, portes por destino y condición, moneda, stock, enlace, fecha y frescura. Conserva procedencia y fecha de verificación; no presentes un enlace antiguo como observado ahora.
- `Prebuilt`: modelo, CPU y GPU exactas cuando se conozcan, RAM/configuración, unidades SSD/HDD, fuente y otros componentes documentados, sistema operativo, vendedor, estado y condiciones.
- En el backend separar adaptadores de fuente → catálogo normalizado → observaciones de precio → publicación estática. Clasificar coincidencias por GTIN/MPN primero y someter los emparejamientos ambiguos a revisión.

## Estado de las fases
1. **Base (v1.1):** completada. El simulador antiguo solo vive en pruebas.
2. **Precios reales:** operativo con feeds autorizados de PCBox y Beep (TradeDoubler), MediaMarkt (TradeDoubler) y Neobyte (Propelbon, en vivo desde el 18-12-2026); Aussar sigue apagado hasta que su feed se arregle. Amazon España funciona como enlace de afiliado sin precio ni stock propios. Ver `docs/PERMISOS.md`, `docs/TRADEDOUBLER-PILOTO.md` y `docs/PROPELBON.md`.
3. **Premontados:** pendiente. No publicar comparaciones hasta tener fichas verificadas.
4. **Compra utilizable:** parcial. Montaje guardable sin cuenta, comparación de montajes, revisión de compatibilidad, generador por juego/FPS, guías y presupuesto manual están disponibles.

## Próximos pasos
- Actualizar la suite `e2e/` al rediseño modal de la portada (v3.46): hoy muchos recorridos siguen buscando paneles inline (`#gaming`, `#upgrade`, etc.) que ahora se abren como ventanas modales.
- Vigilancia externa de la frescura de `price-data.js` (alertar si el worker o el deploy hook dejan de ejecutarse antes de que caduquen las 36 h).
- Añadir premontados verificados y nuevas fuentes solo tras confirmar permiso y emparejamiento exacto.
- Ampliar Prettier al código denso restante cuando se toque cada archivo, manteniendo las pruebas agnósticas al formato.
