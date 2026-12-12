# PiezaClave

[PiezaClave](https://piezaclavepc.es/#real-builder) permite montar un PC de gaming con fichas oficiales, comparar componentes y revisar incompatibilidades antes de guardar o exportar la selección. Desde la v1.1 no se publica el simulador ni sus tiendas, precios, existencias o premontados ficticios.

## Web alojada

La web se sirve desde `public/`. La portada utiliza `torre.webp` y la tipografía variable Manrope (licencia en `public/manrope-OFL.txt`). Las ocho ilustraciones de `piezas.webp` identifican categorías y son orientativas. La posición de cada una se define mediante `data-type` en la hoja de estilos. Al sustituir una imagen, conserva la cuadrícula de cuatro columnas y dos filas y revisa las tarjetas a 320, 375 y 1440 px.

El [directorio](https://piezaclavepc.es/componentes/) contiene 100 fichas y permite trasladar búsquedas al catálogo completo. Al comparar dos o tres modelos, «Comparar costes en mi montaje» usa los importes personales como punto de partida. Los cambios de prueba se conservan solo en memoria mientras la pieza siga en la comparación.

## Probar

- **Sin instalar nada:** descarga el archivo generado `dist/PiezaClave.html` y ábrelo en un navegador de escritorio. Si el visor de archivos del móvil no ejecuta JavaScript, usa el navegador o la versión servida.
- **Con el código:** en la carpeta del proyecto ejecuta `npm start` y abre `http://localhost:8080`. Requiere Node.js, pero el servidor local no necesita dependencias externas.
- **Para desarrollar o verificar:** usa Node.js 24 (24.15 o posterior) y ejecuta `npm ci` y `npm run check`. El entorno también admite Node.js 22.22.2 o posterior de la rama 22.

## Pruebas en navegador real

Después de `npm ci`, ejecuta `npm run test:browser:install` para descargar Chromium dentro del proyecto y `npm run test:browser` para lanzar las pruebas. No es necesario arrancar el servidor a mano. Si ya hay un Chromium de Playwright instalado en otro lugar, se puede indicar con `PLAYWRIGHT_BROWSERS_PATH`.

La suite comprueba escritorio (1440 px) y vistas móviles emuladas (320 y 375 px): selección, aviso de incompatibilidad, ejemplos, ausencia de precios y navegación con teclado. No sustituye una revisión visual en Safari o en un dispositivo real. GitHub Actions ejecuta estas pruebas además de `npm run check`.

## Qué puedes hacer

Pulsa **Montar desde cero** para elegir las piezas en cualquier orden o **Ver ejemplos** para probar una torre AM4, una AM5 o un PC compacto. Tras vaciar el montaje puedes recuperarlo hasta que cambies la selección o recargues la página. Guarda una copia si quieres conservarlo. Los borradores incompletos se pueden guardar, exportar y compartir.

- Cambia cualquiera de las ocho categorías sin perder la selección. Busca por modelo o referencia exacta; filtra por especificaciones documentadas y compara hasta tres piezas del mismo tipo.
- Revisa qué conflictos introduce una pieza antes de elegirla. Los avisos enlazan a las piezas y fichas oficiales implicadas y separan los conflictos de los datos todavía por comprobar.
- Guarda hasta seis montajes con nombre en el navegador; también se recupera la última selección. Exporta una lista TXT, un JSON que permite revisar y recuperar el montaje, o un enlace al servir la app por HTTP/HTTPS. El archivo JSON se lee localmente.
- Consulta el estado de precio junto a las piezas. **Sin precio verificado** significa que no hay una oferta autorizada disponible para mostrar; no significa 0 € ni que la pieza esté agotada. El total no se calcula sin ofertas verificadas.

## Catálogo de modelos reales

**Componentes reales** reúne fichas oficiales por referencia exacta. Las comprobaciones técnicas son básicas y no prometen encaje cuando la ficha no contiene todos los datos.

[Fuentes, referencias, reglas y guía de mantenimiento del catálogo](docs/CATALOGO.md) · [Cobertura por marca y años](docs/COBERTURA-CATALOGO.md)

Para llevar tu montaje de componentes reales a otro navegador, abre **Exportar o compartir → Archivo del montaje**. El archivo JSON guarda las referencias y permite revisarlas antes de cargarlas. El archivo TXT es solo una lista para leer o enviar.

## Flujo de trabajo

1. Cambia la interfaz en `public/` o las reglas en `public/real-catalog.js` y añade una prueba si cambia el comportamiento.
2. Ejecuta `npm run check`. Valida sintaxis, reglas, arranque HTTP, interacción en DOM y el HTML sin servidor.
3. Revisa el diseño en un navegador a 375 y 1440 px antes de publicar. Recorre los controles con teclado, cambia un ejemplo, fuerza una incompatibilidad y comprueba el estado sin precios.
4. Para una versión, actualiza el paquete y el archivo de bloqueo con `npm version X.Y.0 --no-git-tag-version --ignore-scripts`. Ejecuta `npm run release:assets` para sincronizar las URL de los recursos web, y actualiza el changelog y la prueba de versión.
5. `npm run build` genera `dist/PiezaClave.html`. GitHub Actions valida los cambios de forma automática, pero no publica la web. También se incluye una configuración de CI para GitLab.

[Arquitectura, límites y próximos pasos](docs/PLAN.md) · [Cambios de la versión en desarrollo](CHANGELOG.md) · [Guía de mantenimiento](AGENTS.md)

## Directorio de fichas

Las rutas de `/componentes/` se generan desde `public/featured-parts.js` y los datos del catálogo. Para publicar otra referencia, añade su ID a la selección y ejecuta `npm run fichas`. Incluye los HTML generados y el sitemap en el mismo cambio. Conserva los ID publicados para que los enlaces sigan funcionando. La comprobación `npm run check` detecta cambios pendientes de regenerar. El servidor local admite las mismas URL sin extensión que Cloudflare Pages.

## Mi presupuesto

Introduce el límite y los importes en euros sin separadores de miles. El valor cero indica que reutilizas la pieza. Un campo vacío queda pendiente. Los importes se conservan por ID de modelo y el límite es común a los montajes de ese navegador. No se incluyen en enlaces ni archivos de montaje. El cálculo excluye los portes y se mantiene separado de las ofertas verificadas. La diferencia entre dos montajes requiere las ocho piezas y sus importes en ambos.

## Probar un cambio

Abre **Probar cambio** en una pieza seleccionable del catálogo para ver cómo quedaría el montaje. El resumen distingue los conflictos que desaparecen, los que se mantienen y los que aparecen, además de las comprobaciones pendientes. Puedes editar el importe de la propuesta. Cancelar o pulsar Escape conserva tu selección y tus importes. **Aplicar cambio** guarda la pieza y el importe indicado para ese modelo. Si después deshaces la sustitución en el selector, la aplicación conservará el importe de cada modelo.
