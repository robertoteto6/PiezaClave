# PiezaClave

[PiezaClave](https://piezaclavepc.es/#real-builder) permite montar un PC de gaming con fichas oficiales, comparar componentes y revisar incompatibilidades antes de guardar o exportar la selección. Los precios proceden solo de feeds de tiendas autorizadas (PCBox, Beep y MediaMarkt por TradeDoubler; Neobyte por Propelbon) y se refrescan cada 12 horas; una pieza sin oferta vigente se muestra como **Sin precio verificado**. No se publican precios, existencias ni premontados inventados. Consulta [qué permite cada fuente](docs/PERMISOS.md).

## Web alojada

La web se sirve desde `public/`. La portada utiliza `torre.webp` y la tipografía variable Manrope (licencia en `public/manrope-OFL.txt`). Las ocho ilustraciones de `piezas.webp` identifican categorías y son orientativas. En el móvil se usan `piezas-movil.webp` (480 × 240) y `torre-movil.webp` (720 × 480), reducciones de `piezas.webp` y `torre-tematica.svg`: vuelve a generarlas si cambias las originales. La posición de cada una se define mediante `data-type` en la hoja de estilos. Al sustituir una imagen, conserva la cuadrícula de cuatro columnas y dos filas y revisa las tarjetas a 320, 375 y 1440 px.

La verificación de Google Search Console se mantiene de forma centralizada por registro DNS `TXT` sobre la propiedad de dominio `piezaclavepc.es` (sin metaetiquetas `google-site-verification` en el HTML; los accesos de colaboradores se gestionan en **Search Console → Configuración → Usuarios y permisos**). Además, `public/_headers` envía `X-Robots-Tag: noindex` en `https://:project.pages.dev/*` para evitar que Google indexe el espejo de Cloudflare Pages como contenido duplicado.

## Instalar PiezaClave en el iPhone

Abre [PiezaClave](https://piezaclavepc.es/) en Safari, pulsa **Compartir → Añadir a pantalla de inicio** y confirma con **Añadir**. Si aparece **Abrir como app web**, déjalo activado. El icono abre el configurador en una ventana independiente. Para llevarte un montaje de Safari a la app, puedes exportarlo como JSON e importarlo desde **Compartir → Más opciones → Archivo del montaje**.

La instalación requiere la web alojada por HTTPS. El configurador necesita conexión. Si falla la red al abrir una página, la app ofrece **Reintentar** y conserva la dirección solicitada. El service worker no guarda copias de precios ni del catálogo. El HTML portátil se genera por separado.

## Probar

- **Versión portátil sin servidor:** `npm run build` genera `dist/PiezaClave.html` (no se versiona en Git). Ábrelo en un navegador de escritorio; no incluye precios comerciales ni analítica. Si el visor de archivos del móvil no ejecuta JavaScript, usa el navegador o la versión servida.
- **Con el código:** en la carpeta del proyecto ejecuta `npm start` y abre `http://localhost:8080`. Requiere Node.js, pero el servidor local no necesita dependencias externas.
- **Para desarrollar o verificar:** usa Node.js 24 (24.15 o posterior) y ejecuta `npm ci` y `npm run check`. El entorno también admite Node.js 22.22.2 o posterior de la línea 22 y Node.js 26 (26.0 o posterior). Cloudflare Pages construye la web con la línea que fija `.nvmrc` (hoy Node 22), así que comprueba también en 22 los cambios del build. Para exigir el umbral de cobertura del modelo (`lib/` y `real-catalog-core.js`), ejecuta `npm run test:coverage`.

## Pruebas en navegador real

Después de `npm ci`, ejecuta `npm run test:browser:install` para descargar Chromium dentro del proyecto y `npm run test:browser` para lanzar las pruebas. No es necesario arrancar el servidor a mano. Antes de una PR importante, `npm run test:pr` pasa de una vez la verificación, la cobertura y el navegador. Si ya hay un Chromium de Playwright instalado en otro lugar, se puede indicar con `PLAYWRIGHT_BROWSERS_PATH`.

La suite comprueba escritorio (1440 px) y vistas móviles emuladas (320 y 375 px): selección, aviso de incompatibilidad, ejemplos, estados de precio y navegación con teclado. No sustituye una revisión visual en Safari o en un dispositivo real. Ejecuta estas pruebas en local: el workflow de GitHub Actions está desactivado actualmente (comprueba su estado en Actions).

> Tres recorridos fallan de vez en cuando al ejecutar la suite en paralelo: la segunda unidad de disco, la vuelta al catálogo desde una ficha y las fichas de alternativas sin categoría repetida. Si falla uno, repítelo solo (`npm run test:browser -- -g "segunda unidad"`) antes de tratarlo como regresión.

## Qué puedes hacer

Pulsa **Montar desde cero** para elegir las piezas paso a paso o **Ver ejemplos** para partir de un PC según lo que quieres hacer: empezar a jugar, un PC pequeño, directos, 1440p, vídeo y 3D o 4K. Cada ejemplo carga sus piezas al pedirlo y puedes deshacer el cambio. Tras vaciar el montaje puedes recuperarlo hasta que cambies la selección o recargues la página. Guarda una copia si quieres conservarlo. Los borradores incompletos se pueden guardar, exportar y compartir.

- Cambia cualquiera de las ocho categorías sin perder la selección. Busca por modelo o referencia exacta; filtra por especificaciones documentadas y compara hasta tres piezas del mismo tipo.
- Revisa qué conflictos introduce una pieza antes de elegirla. Los avisos enlazan a las piezas y fichas oficiales implicadas y separan los conflictos de los datos todavía por comprobar.
- Guarda hasta seis montajes con nombre en el navegador; también se recupera la última selección. Exporta una lista TXT, un JSON que permite revisar y recuperar el montaje, o un enlace al servir la app por HTTP/HTTPS. El archivo JSON se lee localmente.
- Consulta el estado de precio junto a las piezas. **Sin precio verificado** significa que no hay una oferta autorizada disponible para mostrar; no significa 0 € ni que la pieza esté agotada. El total no se calcula sin ofertas verificadas.
- Usa las herramientas avanzadas: **Mi presupuesto**, **Probar cambio**, **Generar PC por juego y FPS**, **Comparar procesadores** y **Mejorar mi PC**. Cómo funcionan y de dónde salen sus datos: [manual de funciones](docs/FUNCIONES.md).

## Catálogo de modelos reales

**Catálogo de piezas** reúne fichas oficiales por referencia exacta. Las comprobaciones técnicas son básicas y no prometen encaje cuando la ficha no contiene todos los datos.

[Fuentes, referencias, reglas y guía de mantenimiento del catálogo](docs/CATALOGO.md) · [Cobertura por marca y años](docs/COBERTURA-CATALOGO.md)

Para llevar tu montaje de componentes reales a otro navegador, abre **Compartir → Más opciones → Archivo del montaje**. El archivo JSON guarda las referencias y permite revisarlas antes de cargarlas. El archivo TXT es solo una lista para leer o enviar.

## Documentación

[Manual de funciones](docs/FUNCIONES.md) (presupuesto, probar un cambio, generador por FPS, comparar procesadores y mejorar mi PC) · [Contribuir y probar](CONTRIBUTING.md) · [Despliegues y recuperación](docs/DEPLOY.md) · [Índice de documentación](docs/README.md) · [Cambios por versión](CHANGELOG.md)

## Páginas de fichas y categorías

`scripts/generate-static.mjs` genera en el build las páginas de categoría (`/procesadores/`, `/tarjetas-graficas/`, etc.), una ficha por modelo del catálogo (`/<categoría>/<id>/`) y el sitemap. Esas carpetas están en `.gitignore`: para generarlas en local ejecuta `node scripts/generate-static.mjs`. Las rutas heredadas `/componentes/<id>` y `/componentes/<id>/` de las fichas destacadas antiguas se redirigen con un 301 desde `legacyFeaturedIds` en `scripts/generate-static.mjs`; conserva esos ID para no romper enlaces. `npm run check` valida el contenido generado y las redirecciones. El servidor local sirve esas URL sin extensión cuando las páginas están generadas.

### Enlaces internos

`scripts/internal-links.mjs` reparte los enlaces hacia las fichas prioritarias: las que tienen oferta vigente y foto, las que tienen FPS medidos y las de `searchDemand`, la lista de búsquedas con impresiones en Search Console. Cada ficha enlaza a cuatro piezas parecidas con precio y, en procesadores y gráficas, a una con FPS medidos o muy buscada. Al revisar Search Console, actualiza solo `searchDemand`.

Los enlaces que abren la portada con parámetros (`/?anadir=…`, `/?pieza=…`, `/?juegos=…`, «Usar este PC») llevan `rel="nofollow"`: sin él, cada ficha daba a Google una copia más de la portada que rastrear.

Para medir los enlaces que recibe cada ficha, genera las páginas y ejecuta `node scripts/link-report.mjs`. Con `--compare <carpeta>` compara con otra versión ya generada.
