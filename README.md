# PiezaClave

[PiezaClave](https://piezaclavepc.es/#real-builder) permite montar un PC de gaming con fichas oficiales, comparar componentes y revisar incompatibilidades antes de guardar o exportar la selección. Los precios proceden solo de feeds de tiendas autorizadas (PCBox, Beep y MediaMarkt por TradeDoubler; Neobyte por Propelbon) y se refrescan cada 12 horas; una pieza sin oferta vigente se muestra como **Sin precio verificado**. No se publican precios, existencias ni premontados inventados. Consulta [qué permite cada fuente](docs/PERMISOS.md).

## Web alojada

La web se sirve desde `public/`. La portada utiliza `torre.webp` y la tipografía variable Manrope (licencia en `public/manrope-OFL.txt`). Las ocho ilustraciones de `piezas.webp` identifican categorías y son orientativas. La posición de cada una se define mediante `data-type` en la hoja de estilos. Al sustituir una imagen, conserva la cuadrícula de cuatro columnas y dos filas y revisa las tarjetas a 320, 375 y 1440 px.

La verificación de Google Search Console se mantiene de forma centralizada por registro DNS `TXT` sobre la propiedad de dominio `piezaclavepc.es` (sin metaetiquetas `google-site-verification` en el HTML; los accesos de colaboradores se gestionan en **Search Console → Configuración → Usuarios y permisos**). Además, `public/_headers` envía `X-Robots-Tag: noindex` en `https://:project.pages.dev/*` para evitar que Google indexe el espejo de Cloudflare Pages como contenido duplicado.

## Probar

- **Versión portátil sin servidor:** `npm run build` genera `dist/PiezaClave.html` (no se versiona en Git). Ábrelo en un navegador de escritorio; no incluye precios comerciales ni analítica. Si el visor de archivos del móvil no ejecuta JavaScript, usa el navegador o la versión servida.
- **Con el código:** en la carpeta del proyecto ejecuta `npm start` y abre `http://localhost:8080`. Requiere Node.js, pero el servidor local no necesita dependencias externas.
- **Para desarrollar o verificar:** usa Node.js 24 (24.15 o posterior) y ejecuta `npm ci` y `npm run check`. El entorno también admite Node.js 22.22.2 o posterior de la línea 22 y Node.js 26 (26.0 o posterior). Para exigir el umbral de cobertura del modelo (`lib/` y `real-catalog-core.js`), ejecuta `npm run test:coverage`.

## Pruebas en navegador real

Después de `npm ci`, ejecuta `npm run test:browser:install` para descargar Chromium dentro del proyecto y `npm run test:browser` para lanzar las pruebas. No es necesario arrancar el servidor a mano. Si ya hay un Chromium de Playwright instalado en otro lugar, se puede indicar con `PLAYWRIGHT_BROWSERS_PATH`.

La suite comprueba escritorio (1440 px) y vistas móviles emuladas (320 y 375 px): selección, aviso de incompatibilidad, ejemplos, estados de precio y navegación con teclado. No sustituye una revisión visual en Safari o en un dispositivo real. Ejecuta estas pruebas en local: el workflow de GitHub Actions está desactivado actualmente (comprueba su estado en Actions).

> **Aviso:** desde el rediseño modal de la portada (v3.46) parte de los recorridos de `e2e/` aún buscan paneles que ya se abren como ventanas modales. Hasta actualizar la suite, un fallo en esos recorridos no indica por sí solo una regresión; consulta los [próximos pasos](docs/PLAN.md#próximos-pasos).

## Qué puedes hacer

Pulsa **Montar desde cero** para elegir las piezas en cualquier orden o **Ver ejemplos** para probar un equipo gaming 1080p (AM4), 1440p (AM5), 4K (AM5) o compacto Mini-ITX. El ejemplo 4K carga sus piezas al pedirlo y puedes deshacer el cambio. Tras vaciar el montaje puedes recuperarlo hasta que cambies la selección o recargues la página. Guarda una copia si quieres conservarlo. Los borradores incompletos se pueden guardar, exportar y compartir.

- Cambia cualquiera de las ocho categorías sin perder la selección. Busca por modelo o referencia exacta; filtra por especificaciones documentadas y compara hasta tres piezas del mismo tipo.
- Revisa qué conflictos introduce una pieza antes de elegirla. Los avisos enlazan a las piezas y fichas oficiales implicadas y separan los conflictos de los datos todavía por comprobar.
- Guarda hasta seis montajes con nombre en el navegador; también se recupera la última selección. Exporta una lista TXT, un JSON que permite revisar y recuperar el montaje, o un enlace al servir la app por HTTP/HTTPS. El archivo JSON se lee localmente.
- Consulta el estado de precio junto a las piezas. **Sin precio verificado** significa que no hay una oferta autorizada disponible para mostrar; no significa 0 € ni que la pieza esté agotada. El total no se calcula sin ofertas verificadas.

## Catálogo de modelos reales

**Componentes reales** reúne fichas oficiales por referencia exacta. Las comprobaciones técnicas son básicas y no prometen encaje cuando la ficha no contiene todos los datos.

[Fuentes, referencias, reglas y guía de mantenimiento del catálogo](docs/CATALOGO.md) · [Cobertura por marca y años](docs/COBERTURA-CATALOGO.md)

Para llevar tu montaje de componentes reales a otro navegador, abre **Exportar o compartir → Archivo del montaje**. El archivo JSON guarda las referencias y permite revisarlas antes de cargarlas. El archivo TXT es solo una lista para leer o enviar.

## Documentación

[Contribuir y probar](CONTRIBUTING.md) · [Despliegues y recuperación](docs/DEPLOY.md) · [Índice de documentación](docs/README.md) · [Cambios por versión](CHANGELOG.md)

## Páginas de fichas y categorías

`scripts/generate-static.mjs` genera en el build las páginas de categoría (`/procesadores/`, `/tarjetas-graficas/`, etc.), una ficha por modelo del catálogo (`/<categoría>/<id>/`) y el sitemap. Esas carpetas están en `.gitignore`: para generarlas en local ejecuta `node scripts/generate-static.mjs`. Las rutas heredadas `/componentes/<id>` y `/componentes/<id>/` de las fichas destacadas antiguas se redirigen con un 301 desde `legacyFeaturedIds` en `scripts/generate-static.mjs`; conserva esos ID para no romper enlaces. `npm run check` valida el contenido generado y las redirecciones. El servidor local sirve esas URL sin extensión cuando las páginas están generadas.

## Mi presupuesto

Introduce el límite y los importes en euros sin separadores de miles. El valor cero indica que reutilizas la pieza. Un campo vacío queda pendiente. Los importes se conservan por ID de modelo y el límite es común a los montajes de ese navegador. No se incluyen en enlaces ni archivos de montaje. El cálculo excluye los portes y se mantiene separado de las ofertas verificadas. La diferencia entre dos montajes requiere las ocho piezas y sus importes en ambos.

## Probar un cambio

Abre **Probar cambio** en una pieza seleccionable del catálogo para ver cómo quedaría el montaje. El resumen distingue los conflictos que desaparecen, los que se mantienen y los que aparecen, además de las comprobaciones pendientes. Puedes editar el importe de la propuesta. Cancelar o pulsar Escape conserva tu selección y tus importes. **Aplicar cambio** guarda la pieza y el importe indicado para ese modelo. Si después deshaces la sustitución en el selector, la aplicación conservará el importe de cada modelo.

## Generador gaming por FPS

Abre **Generar PC por juego y FPS**. Elige el juego principal, la resolución y la calidad. Puedes sumar otros dos juegos de la misma campaña, CPU y resolución. Si cambias de perfil, revisa qué juegos siguen seleccionados. Solo se conservan los perfiles compatibles con los mismos ajustes. La vista previa muestra el resultado de cada juego y dispone de enlaces a las pruebas originales.

El selector **Gráfica para el montaje** permite probar una GPU concreta y consultar la sugerencia automática al lado. Si esa GPU carece de datos para un nuevo perfil, se recupera la selección automática y aparece un aviso. Las variantes de 8 y 16 GB de la RTX 5060 Ti tienen mediciones y referencias diferentes.

En **Comparar FPS de las gráficas**, elige una referencia. La diferencia se calcula como FPS del montaje menos FPS de referencia y el porcentaje usa la referencia como denominador. Con varios juegos, cada índice es 100 veces la media geométrica de los cocientes por juego. Un índice de 110 indica una ventaja relativa del 10 %. El objetivo sigue usando el peor resultado. **Descargar CSV** exporta las gráficas que pasan los filtros, con una fila por juego y gráfica, ajustes, CPU y fuente. El archivo usa UTF-8, comas entre campos y punto decimal.

Las 3.364 filas de `public/gaming-data.js` cubren 57 juegos distintos (61 entradas por campaña) y 213 perfiles. Cada fila cuenta una combinación de prueba, juego, resolución, ajustes y modelo de GPU. La media y la métrica de fluidez pertenecen a la misma fila.

| Medio | Resultados | Métrica de fluidez |
| --- | ---: | --- |
| ComputerBase | 2.718 | Percentil (percentil 1 en el parcours 2026; sin definir en campañas anteriores) |
| TechSpot | 586 | 1% low |
| KitGuru | 60 | 1% low |

En los perfiles con varios métodos de reescalado se indica el empleado para la gráfica seleccionada. Comparar DLSS con FSR o TSR puede implicar diferencias de calidad visual. La aplicación conserva ambos términos y separa las campañas por medio, fecha y procesador. Los datos son históricos, de abril de 2024 a julio de 2026. El panel de método identifica el equipo de referencia. Los FPS pertenecen a esas pruebas. La memoria, la variante de GPU, los parches y los controladores pueden cambiar el resultado del montaje propuesto.

Para cada gráfica probada en todos los perfiles elegidos, el generador toma el menor valor de cada métrica entre los juegos. Las dos cifras pueden proceder de juegos diferentes. Al elegir un objetivo se busca la gráfica que lo alcance con el menor excedente en la métrica elegida. Si ninguna llega, se indica cuánto falta. «Máximo» escoge el valor más alto del peor resultado. Sin límite de gasto, el precio queda fuera del cálculo.

En **Filtrar por presupuesto** introduce un límite y los importes totales de los PC que quieras comparar, con envío. Solo participan los montajes con un total válido dentro del límite. Se recomienda el más barato que cumple el objetivo. Si ninguno llega o eliges «Máximo», gana el mejor rendimiento y se desempata por menor coste. Los totales personales se vinculan a las ocho piezas exactas, se borran al recargar y quedan separados de las ofertas verificadas. Deja vacío el límite para volver a comparar todas las gráficas.

La propuesta usa el procesador de la prueba, una variante comercial de la GPU, una base AM5 con 32 GB, un disipador NH-D15S y una fuente que cubra los requisitos documentados. Se descartan montajes con conflictos o avisos del motor. El botón de aplicación sustituye las ocho piezas y permite deshacer el cambio.

Al actualizar la tabla conserva fuente, campaña, CPU, fecha y ajustes. Contrasta las variantes de memoria y ambas métricas con el mismo gráfico. Las referencias enlazadas identifican la procedencia. Queda pendiente comprobar los derechos de reutilización comercial de las mediciones antes de publicar. Ejecuta `node --test test/gaming.test.js` y comprueba el recorrido del generador en Chromium.

## Comparar procesadores

En **Generar PC por juego y FPS**, elige **Comparar procesadores**. Selecciona el juego y la prueba. Solo se ofrecen ajustes, gráficas y procesadores medidos juntos. Si eliges el modelo del otro selector, los dos intercambian su posición. La diferencia de FPS se calcula restando la referencia al resultado del montaje. Cada porcentaje usa el valor de referencia de su propia métrica como denominador. Cambiar los controles solo actualiza la vista previa.

Cuando hay varias combinaciones, **Efecto del cambio de CPU** muestra los porcentajes de la media y la métrica de fluidez de cada prueba por gráfica y resolución. Pulsa una casilla para consultar sus FPS y el montaje. El CSV incluye ambas CPU, los resultados y el equipo de prueba para todas las combinaciones de la serie y calidad elegidas.

El catálogo de `public/cpu-gaming.js` reúne 1.340 resultados de 45 modelos de CPU en 19 juegos. La cobertura varía por prueba y hay modelos que se repiten entre comparativas.

- Rainbow Six Siege X, Kingdom Come: Deliverance II, Marvel Rivals y Warhammer 40,000: Space Marine 2 tienen dos series separadas de TechSpot de agosto de 2025, una de [Ryzen](https://www.techspot.com/review/3021-ryzen-5800x3d-cpu-gpu-scaling/) y otra de [Core Ultra y Ryzen](https://www.techspot.com/review/3026-core-ultra-7-vs-ryzen-5-cpu-gpu-scaling/).
- [Fortnite](https://www.techspot.com/review/2931-amd-ryzen-9800x3d-vs-intel-core-14900k/) y [Counter-Strike 2](https://www.techspot.com/review/2915-amd-ryzen-7-9800x3d/) usan pruebas de TechSpot de 2024 a 1080p con RTX 4090.
- [Valorant](https://chimolog.co/bto-valorant-specs/) usa la prueba de Chimolog de diciembre de 2025 en el campo de entrenamiento con bots. Una partida real puede dar resultados distintos.
- [Warzone](https://www.techspot.com/review/2287-ryzen-5800x-vs-core-11700k-vs-ryzen-2700x/) corresponde a la versión original de julio de 2021. Sus cifras solo sirven como referencia histórica.
- [Anno 117: Pax Romana](https://www.computerbase.de/artikel/gaming/anno-117-cpu-benchmarks.95017/) usa la prueba de ComputerBase a 720p para medir el techo de la CPU.
- Arc Raiders, Assetto Corsa Competizione, Baldur's Gate 3, Battlefield 6, Borderlands 4, Cyberpunk 2077: Phantom Liberty, Horizon Zero Dawn Remastered, Mafia: The Old Country, Spider-Man 2 y The Last of Us Part II Remastered tienen dos series de TechSpot: [todos los Ryzen X3D](https://www.techspot.com/review/3111-every-ryzen-x3d-cpu/) y [CPU económicas de AM4 e Intel](https://www.techspot.com/review/3079-amd-ryzen-am4-5600x-5700x-5800xt-revisit/).

Al cambiar de plataforma también puede cambiar la memoria. Una pequeña diferencia de FPS con una gráfica concreta no demuestra por sí sola un cuello de botella. El montaje propuesto utiliza variantes del catálogo y sus FPS reales pueden variar. La revisión de los derechos de reutilización comercial sigue pendiente.

## Mejorar mi PC

Elige tus piezas o carga un montaje guardado y pulsa **Mejorar mi PC → Usar mi montaje actual**. Marca **Conservar** para bloquear las piezas que quieras reutilizar. Si un ejemplo o archivo sustituye una pieza protegida, se cancela la carga completa. **Cambiar** abre las alternativas de esa categoría.

La propuesta muestra los cambios, conflictos, avisos y consumo estimado. El coste solo suma las piezas nuevas con todos sus importes personales disponibles. **Aplicar mejoras** actualiza la última selección. Puedes recuperar el original hasta cerrar el panel o recargar. Recargar antes de aplicar descarta la propuesta. Los importes personales y las copias guardadas expresamente se conservan por separado.

En **¿Qué quieres mejorar?**, elige un objetivo para ver hasta tres sustituciones sin conflictos detectados. **Probar** cambia una pieza en la propuesta. Los bloqueos se respetan. Los avisos requieren revisión incluso cuando no hay conflictos.

Para gráficas se comparan medias del mismo ensayo publicado. El objetivo de menor TDP exige igualar o superar los FPS de referencia en ese ensayo. El TDP no garantiza ahorro eléctrico. Solo se ofrecen pruebas para las referencias vinculadas al comparador. Para RAM se priorizan los kits de mayor capacidad con velocidad cercana a la actual. Para almacenamiento se exige el mismo formato y al menos un 25 % más de capacidad.
