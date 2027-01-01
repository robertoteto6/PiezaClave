# Funciones del configurador

Manual de uso de las herramientas de [PiezaClave](https://piezaclavepc.es/#real-builder). El resumen está en el [README](../README.md#qué-puedes-hacer). Las cifras de los datos de FPS de este documento las vigila `test/docs-figures.test.js`: si cambian los datos, actualiza el texto.

## Lista de compra

El configurador muestra **Subtotal** si faltan piezas por elegir, precios o gastos de envío. Indica cuántas piezas hay en cada situación. Si ninguna tiene un importe con envío confirmado, se lee **Total no disponible**. En móvil, la barra inferior también indica si estás viendo un ejemplo.

Pulsa **Lista de compra** junto al total del montaje. Las piezas salen juntas por tienda, cada una con su precio y su botón, y en cada tienda se suma un solo envío: el mayor de sus piezas. El reparto es el más barato con esa regla. Si comprar en menos tiendas cuesta casi lo mismo (hasta 15 € o el 1,5 % más), aparece la opción **En menos tiendas**. **Comparar** se muestra si hay más de una oferta. El total suma solo las piezas con total conocido e indica cuántas quedan fuera; el carrito de cada tienda confirma el importe. La compra se hace en cada tienda.

**Para usarlo también necesitas** recuerda lo que no va en la torre (Windows, pantalla, teclado y ratón) y deja marcar lo que ya tienes. Se guarda en el navegador y no suma nada al total.

Si faltan ofertas, **Buscar alternativas con oferta** propone una pieza parecida para cada una. Mantiene lo esencial (zócalo, formato, capacidad, chip gráfico, potencia) y comprueba el conjunto. Tú marcas cuáles aplicar y **Deshacer** recupera las anteriores.

Marca **Comprada** en cada pieza cuando la pidas: pasa al final de la lista y arriba se lee lo que te queda por pagar, calculado solo con las que faltan. La marca se guarda en el navegador por hueco y pieza (`public/bought-parts.js`); si cambias la pieza, deja de contar.

## Arreglar un conflicto

Si una pieza no encaja, aparece un aviso con una o dos propuestas junto a las piezas, en la revisión y en la lista de compra (`public/conflict-fix.js`). Cada propuesta usa ofertas vigentes y deja el PC entero sin conflictos, aunque haya que cambiar hasta tres piezas. Si acabas de elegir el procesador, la gráfica o la caja, la primera propuesta los conserva; otra recupera la pieza que tenías. No cambia por algo peor en lo esencial y evita tocar lo marcado como comprado. **Deshacer** vuelve al montaje anterior.

## Elegir las piezas paso a paso

**Montar desde cero** abre ocho pasos (`public/guided-build.js`). Cada uno enseña hasta tres opciones con oferta que encajan sin avisos con lo elegido, de la más barata a la más cara, y el total que llevas. Puedes saltar un paso, volver atrás o **Ver todas las opciones** en el buscador. Si al volver cambias una pieza, se quitan solo las posteriores que dejan de encajar. **Seguir paso a paso** retoma un montaje incompleto. En el paso de la gráfica cada una lleva sus FPS en el mismo juego y la misma prueba (`sharedGame` en `public/games-view.js`), y con un procesador medio o alto entra también una gráfica del escalón anterior.

La barra de progreso cuenta las piezas elegidas. Cada sugerencia muestra el precio y el envío por separado. Sin ofertas con envío confirmado puedes abrir **Ver todas las opciones** igualmente. El buscador permite volver al mismo paso sin cambiar nada. Si eliges una pieza que no encaja, verás el conflicto antes de seguir. Si has elegido todas las piezas pero faltan datos por comprobar, pulsa **Revisar compatibilidad**.

## Montar el PC paso a paso

Al final de la lista de compra, **Cómo montarlo, paso a paso y con tus piezas** abre la guía de montaje. Cada paso enseña las piezas de tu montaje que se usan en él y se marca al terminarlo. Los pasos marcados y el montaje se leen del navegador (`public/assembly-guide.js`); no se envía nada.

## Elegir en las páginas de categoría

Cada categoría empieza por hasta ocho modelos con foto y precio con envío, y botones para ver las ofertas por tramo de precio. Los cortes y la selección están en `scripts/category-picks.mjs`: en gráficas, la más barata de cada chip que rinda más que la anterior en nuestras pruebas; en el resto, las piezas de nuestras guías y ejemplos con oferta. Sin ofertas vigentes, la sección no aparece.

El buscador de la cabecera de guías, fichas, categorías y comparativas usa `buscador.json`, que genera `scripts/search-index.mjs` con las páginas y no se guarda en el repositorio.

Los dos buscadores leen la frase con `public/search-intent.js`. Una comparación («rtx 5070 vs rx 9070») lleva a su página si existe (`comparisonPairs`, que una prueba compara con las comparativas publicadas); una petición de consejo («qué gráfica me compro»), a su guía. Lo que no es una pieza («monitor», «windows») y los juegos sin pruebas («minecraft») se dicen tal cual, sin enseñar piezas parecidas.

En las guías «Mejor…», una pieza recomendada sin oferta enseña debajo una parecida que sí la tiene (`guideStandIns` en `scripts/generate-static.mjs`, con las reglas de `public/priced-alternatives.js`). La recomendación no cambia.

## PC por tu presupuesto

En la portada, escribe un importe en **Tengo un presupuesto** y pulsa **Ver PC**. La propuesta usa solo piezas con oferta vigente que encajan sin avisos: busca la mejor gráfica que cabe en el importe y, con lo que sobra, mejor procesador y más disco (`public/budget-proposal.js`). Si el importe no llega, enseña el PC más barato y cuánto falta. Antes de aceptar enseña los FPS medios de dos o tres juegos con esa gráfica. No cambia nada hasta pulsar **Usar este PC**, y **Recuperar montaje anterior** lo deshace. Pantalla, periféricos y Windows van aparte.

## Mi presupuesto

Escribe cuánto quieres gastar y la web dice cuánto te queda o cuánto te pasas. Cuenta la oferta del día de cada pieza con un envío por tienda, igual que el total de la portada. En **Poner mis precios** puedes escribir otro importe para una pieza (sin separadores de miles) o un cero si ya la tienes: ese importe sustituye a su oferta. Se conservan por ID de modelo en ese navegador, y el límite es común a todos los montajes. No se incluyen en enlaces ni archivos. La diferencia entre dos montajes guardados sigue usando solo importes propios y requiere las ocho piezas en ambos.

## Qué puedes jugar

Bajo el total aparecen dos o tres juegos conocidos con los FPS medios medidos con la gráfica elegida, y **Ver más juegos** abre todas sus pruebas. Si no hay pruebas de esa gráfica, no se enseña nada. Los datos salen de `public/gpu-summary-data.js`, que se genera con `npm run gpu:summary` a partir de `gaming-data.js`: hay que repetirlo al añadir pruebas. La resolución recomendable, que también sale en el buscador, es la más alta en la que alcanza 60 FPS de media en al menos la mitad de los juegos medidos, con un mínimo de ocho.

## Probar un cambio

Abre **Probar cambio** en una pieza seleccionable del catálogo para ver cómo quedaría el montaje. El resumen distingue los conflictos que desaparecen, los que se mantienen y los que aparecen, además de las comprobaciones pendientes. Puedes editar el importe de la propuesta. Cancelar o pulsar Escape conserva tu selección y tus importes. **Aplicar cambio** guarda la pieza y el importe indicado para ese modelo. Si después deshaces la sustitución en el selector, la aplicación conservará el importe de cada modelo.

## Generador gaming por FPS

Abre **Generar PC por juego y FPS** y elige juego, resolución y FPS. Se usa la prueba de ese juego que mide más gráficas en esa resolución. Empieza por la calidad más alta cuyo PC no cuesta más de un 25 % sobre el de la calidad más barata que llega al objetivo; la que elijas tú se mantiene al cambiar los FPS. Si con 120 FPS el PC cuesta la mitad o menos que con más, lo dice y ofrece verlo. El resto de controles, incluidos los otros dos modos, está en **Más opciones**.

En **Más opciones** puedes elegir la prueba concreta y la calidad. Puedes sumar otros dos juegos de la misma campaña, CPU y resolución. Si cambias de perfil, revisa qué juegos siguen seleccionados. Solo se conservan los perfiles compatibles con los mismos ajustes. La vista previa muestra el resultado de cada juego y dispone de enlaces a las pruebas originales.

El selector **Gráfica para el montaje** permite probar una GPU concreta y consultar la sugerencia automática al lado. Si esa GPU carece de datos para un nuevo perfil, se recupera la selección automática y aparece un aviso. Las variantes de 8 y 16 GB de la RTX 5060 Ti tienen mediciones y referencias diferentes.

En **Comparar FPS de las gráficas**, elige una referencia. La diferencia se calcula como FPS del montaje menos FPS de referencia y el porcentaje usa la referencia como denominador. Con varios juegos, cada índice es 100 veces la media geométrica de los cocientes por juego. Un índice de 110 indica una ventaja relativa del 10 %. El objetivo sigue usando el peor resultado. **Descargar CSV** exporta las gráficas que pasan los filtros, con una fila por juego y gráfica, ajustes, CPU y fuente. El archivo usa UTF-8, comas entre campos y punto decimal.

Las 9.283 filas de `public/gaming-data.js` cubren 64 juegos distintos (160 entradas por campaña) y 510 perfiles. Se conservan 70 nombres originales de las fuentes, agrupados en 64 títulos canónicos por alias exactos. El filtro de recientes y la media geométrica por juego usan el mismo nombre canónico, y la selección reciente compara ambas GPU cuando procede. Cada fila cuenta una combinación de prueba, juego, resolución, ajustes y modelo de GPU. La media y la métrica de fluidez pertenecen a la misma fila.

| Medio | Resultados | Métrica de fluidez |
| --- | ---: | --- |
| ComputerBase | 2.714 | Percentil 1 (etiqueta publicada en las ocho campañas; no se presupone equivalente al 1% low) |
| TechSpot | 2.957 | 1% low |
| KitGuru | 3.612 | 1% low |

**Ray Tracing por hardware.** El cuarto elemento de cada perfil de `gaming-data.js` registra `required` (obligatorio), `on` (activado), `off` (desactivado) o `unknown` (no documentado). No se deduce en tiempo de ejecución de los ajustes. El filtro Todos incluye los desconocidos; Con RT y Sin RT solo admiten perfiles documentados. Lumen por software no equivale a RT por hardware. Desactivar RTXDI o path tracing tampoco implica desactivar el RT del motor. El selector, desglose de perfiles, resúmenes y selección de benchmarks de GPU para cuello de botella comparten la clasificación. Una diferencia entre perfiles con y sin RT no aísla el coste de RT si cambian otros ajustes.

Evidencia de la reclasificación:
- [KitGuru RX 9060 XT](https://www.kitguru.net/components/graphic-cards/dominic-moass/amd-rx-9060-xt-16gb-review-ft-asus/all/1/), [RX 9070 XT](https://www.kitguru.net/components/graphic-cards/dominic-moass/amd-rx-9070-xt-review-ft-asrock/all/1/) y [RTX 5070](https://www.kitguru.net/components/graphic-cards/dominic-moass/nvidia-rtx-5070-review/all/1/): Outlaws con DXR y RTXDI desactivado (183 filas); Indiana Jones con path tracing desactivado en sección RT (69); Dragon Age RTX 9060 XT con RT desactivado (69 a sin RT).
- [TechSpot Doom](https://www.techspot.com/review/2984-doom-dark-ages-benchmark/) confirma RT por hardware obligatorio (210 filas); [Outlaws](https://www.techspot.com/review/2890-star-wars-outlaws-benchmark/) confirma RT en todos los presets (84 filas adicionales); [ComputerBase RTX 5060](https://www.computerbase.de/artikel/grafikkarten/nvidia-geforce-rtx-5060-test.92811/seite-4) clasifica Indiana Jones como RT (40 filas).
- [TechSpot RTX 5060 Ti](https://www.techspot.com/review/2979-nvidia-geforce-rtx-5060-ti-16gb/) confirma explícitamente RT en Dragon Age (44 filas). El artículo RX 9060 XT no confirma el estado exacto: se mantiene desconocido. [ComputerBase 2026](https://www.computerbase.de/artikel/grafikkarten/nvidia-geforce-amd-radeon-benchmark-test-2026.97097/) y [2025](https://www.computerbase.de/artikel/grafikkarten/nvidia-geforce-rtx-5060-test.92811/) separan hardware RT de raster (que puede contener Lumen por software); KitGuru publica secciones raster y RT separadas. En fuentes sin acreditación suficiente se conserva desconocido.
- Cobertura inicial de la clasificación: 896 filas RT obligatorio, 2.440 RT activado, 3.961 sin hardware RT y 1.990 no documentadas. No se altera ningún FPS. La [review RTX 5060 de ComputerBase](https://www.computerbase.de/artikel/grafikkarten/nvidia-geforce-rtx-5060-test.92811/seite-4) distingue la RTX 5060 Ti 8 GB con texturas medias a 1080p y 1440p; el [parcours 2026](https://www.computerbase.de/artikel/grafikkarten/nvidia-geforce-amd-radeon-benchmark-test-2026.97097/seite-6) especifica texturas bajas en RTX 4060 y RX 7600 a 1440p. Se separan las cuatro filas de sus perfiles originales, para no compararlas como ajustes idénticos. Los perfiles originales mantienen fuente y posición; se añaden tres perfiles al final de las dos entradas de Indiana Jones para separar cuatro resultados con texturas distintas, sin eliminar FPS. Esta clasificación no certifica por sí sola la exactitud de las mediciones ni la autorización comercial.

El [contraste de Pragmata de ComputerBase 2026](https://www.computerbase.de/artikel/grafikkarten/nvidia-geforce-amd-radeon-benchmark-test-2026.97097/seite-7) excluye cuatro mediciones de RTX 4060 y RX 7600 a 1440p por errores gráficos de VRAM constatados en la fuente; quedan registradas en la auditoría, no se usan como rendimiento válido. Recuento RT vigente: 896 obligatorio, 2.438 activado, 4.099 desactivado y 1.850 desconocido.

En los perfiles con varios métodos de reescalado se indica el empleado para la gráfica seleccionada. Comparar DLSS con FSR o TSR puede implicar diferencias de calidad visual. La aplicación conserva ambos términos y separa las campañas por medio, fecha y procesador. Los datos son históricos, de abril de 2024 a julio de 2026. El panel de método identifica el equipo de referencia. Los FPS pertenecen a esas pruebas. La memoria, la variante de GPU, los parches y los controladores pueden cambiar el resultado del montaje propuesto.

Para cada gráfica probada en todos los perfiles elegidos, el generador toma el menor valor de cada métrica entre los juegos. Las dos cifras pueden proceder de juegos diferentes. Al elegir un objetivo se busca la gráfica que lo alcance con el menor excedente en la métrica elegida. Si ninguna llega, se indica cuánto falta. «Máximo» escoge el valor más alto del peor resultado. Sin límite de gasto, el precio queda fuera del cálculo.

En **Filtrar por presupuesto** introduce un límite y los importes totales de los PC que quieras comparar, con envío. Solo participan los montajes con un total válido dentro del límite. Se recomienda el más barato que cumple el objetivo. Si ninguno llega o eliges «Máximo», gana el mejor rendimiento y se desempata por menor coste. Los totales personales se vinculan a las ocho piezas exactas, se borran al recargar y quedan separados de las ofertas verificadas. Deja vacío el límite para volver a comparar todas las gráficas.

La propuesta usa las ofertas del día (`public/gaming-proposal.js`): la gráfica más barata que llega al objetivo y, a su alrededor, un procesador, una RAM y un disco acordes con ella, todo con precio. Si la gráfica de la prueba no está a la venta, busca la más barata que rinde al menos un 5 % más en diez o más pruebas comunes y lo avisa. Sin ofertas cargadas, usa la base AM5 de siempre. Los FPS son los medidos con el procesador de la prueba, que suele ser más potente: con otro pueden bajar, sobre todo con objetivos altos. **Comparar procesadores** conserva su propuesta anterior. Se descartan montajes con conflictos o avisos del motor. El botón de aplicación sustituye las ocho piezas y permite deshacer el cambio.

Al actualizar la tabla conserva fuente, campaña, CPU, fecha y ajustes. Contrasta las variantes de memoria y ambas métricas con el mismo gráfico. Las referencias enlazadas identifican la procedencia. Queda pendiente comprobar los derechos de reutilización comercial de las mediciones antes de publicar. Ejecuta `node --test test/gaming.test.js` y comprueba el recorrido del generador en Chromium.

## Comparar procesadores

En **Generar PC por juego y FPS**, elige **Comparar procesadores**. Selecciona el juego y la prueba. Solo se ofrecen ajustes, gráficas y procesadores medidos juntos. Si eliges el modelo del otro selector, los dos intercambian su posición. La diferencia de FPS se calcula restando la referencia al resultado del montaje. Cada porcentaje usa el valor de referencia de su propia métrica como denominador. Cambiar los controles solo actualiza la vista previa.

Cuando hay varias combinaciones, **Efecto del cambio de CPU** muestra los porcentajes de la media y la métrica de fluidez de cada prueba por gráfica y resolución. Pulsa una casilla para consultar sus FPS y el montaje. El CSV incluye ambas CPU, los resultados y el equipo de prueba para todas las combinaciones de la serie y calidad elegidas.

El catálogo de `public/cpu-gaming-data.js` reúne 1.691 resultados de 56 modelos de CPU en 19 juegos. La cobertura varía por prueba y hay modelos que se repiten entre comparativas.

- Rainbow Six Siege X, Kingdom Come: Deliverance II, Marvel Rivals y Warhammer 40,000: Space Marine 2 tienen dos series separadas de TechSpot de agosto de 2025, una de [Ryzen](https://www.techspot.com/review/3021-ryzen-5800x3d-cpu-gpu-scaling/) y otra de [Core Ultra y Ryzen](https://www.techspot.com/review/3026-core-ultra-7-vs-ryzen-5-cpu-gpu-scaling/).
- [Fortnite](https://www.techspot.com/review/2931-amd-ryzen-9800x3d-vs-intel-core-14900k/) y [Counter-Strike 2](https://www.techspot.com/review/2915-amd-ryzen-7-9800x3d/) usan pruebas de TechSpot de 2024 a 1080p con RTX 4090.
- [Valorant](https://chimolog.co/bto-valorant-specs/) usa la prueba de Chimolog de diciembre de 2025 en el campo de entrenamiento con bots. La fuente confirma expresamente la RTX 5090 en la sección de 18 CPU y las 54 mediciones (108 cifras de media y 1% low) coinciden con sus tres tablas de resolución. Una partida real puede dar resultados distintos.
- [Warzone](https://www.techspot.com/review/2287-ryzen-5800x-vs-core-11700k-vs-ryzen-2700x/) corresponde a la versión original de julio de 2021. Sus cifras solo sirven como referencia histórica.
- [Anno 117: Pax Romana](https://www.computerbase.de/artikel/gaming/anno-117-cpu-benchmarks.95017/) usa la prueba de ComputerBase a 720p para medir el techo de la CPU.
- Arc Raiders, Assetto Corsa Competizione, Baldur's Gate 3, Battlefield 6, Borderlands 4, Cyberpunk 2077: Phantom Liberty, Horizon Zero Dawn Remastered, Mafia: The Old Country, Spider-Man 2 y The Last of Us Part II Remastered tienen tres series de TechSpot a 1080p con RTX 5090: [todos los Ryzen X3D](https://www.techspot.com/review/3111-every-ryzen-x3d-cpu/), [CPU económicas de AM4 e Intel](https://www.techspot.com/review/3079-amd-ryzen-am4-5600x-5700x-5800xt-revisit/) y la [review del Ryzen 5 5500X3D](https://www.techspot.com/review/3109-amd-ryzen-5500x3d/) de abril de 2026, que añade 9600X, 14600K, 3800X y 2700X en los mismos 14 juegos.
- Battlefield 6 tiene además la serie de [33 CPU en multijugador con bots](https://www.techspot.com/review/3043-battlefield-6-cpu-benchmark/) de TechSpot (octubre de 2025): partida con Portal Builder en Empire State, presets Low, High y Overkill con TAA nativo y media de 3 pasadas. Es otra escena y no se mezcla con las series anteriores; el 7800X3D no se midió en ella.

Al cambiar de plataforma también puede cambiar la memoria. Una pequeña diferencia de FPS con una gráfica concreta no demuestra por sí sola un cuello de botella. El montaje propuesto utiliza variantes del catálogo y sus FPS reales pueden variar. La revisión de los derechos de reutilización comercial sigue pendiente.

## Calculadora de cuello de botella

`/cuello-de-botella/` muestra primero el resultado de la pareja CPU/GPU medida a la resolución seleccionada, usando los índices de GPU, calidad y resolución exactos de la matriz. Los FPS de una pareja no demuestran qué pieza limita. Cuando no existe medida conjunta, muestra las dos referencias con su resolución real, preset, GPU de la prueba de CPU, CPU de la prueba de GPU y fuente. Solamente votan comparaciones con la misma resolución, escena descrita, ajustes y estado RT explícito y equivalente; incluso así son estimaciones, porque las campañas pueden diferir en escenario, plataforma y versión. No se usa un benchmark de 720p o 1080p como si se hubiera medido a 1440p/4K. En particular, los resultados de la RTX 5090 no se consideran un techo de CPU. Con menos de tres comparaciones válidas no se calcula un posible límite; las medidas directas y las referencias contextuales se conservan.

El motor es `public/bottleneck.js`. El margen del 15 % separa referencias próximas de posibles límites, no certifica el diagnóstico. Solo se muestra un aviso orientativo de CPU/GPU con suficiente cobertura; el enlace permite explorar mejoras generales, no elige una compra basándose en una comparación indirecta.

La portada usa el mismo motor bajo los FPS de la gráfica, salvo con un montaje de ejemplo sin cambios, que no es una elección y no descarga las pruebas al entrar. Si el panel enseña 4K pero el procesador frena a 1440p, el aviso lo dice con su resolución. «Revisar montaje» enlaza la calculadora con las piezas puestas, y **Ver mejoras con precio** abre «Mejorar mi PC» con esas dos piezas sin cambiar el montaje hasta poner una.

## Cuánto cambia el precio y compartir

En el buscador y en el catálogo, cada pieza con oferta indica cuánto subiría o bajaría el total de tu PC al ponerla (`public/price-delta.js`), con un envío por tienda. No aparece si falta la oferta de la pieza actual o de la nueva. En las gráficas sale al lado cuánto cambian los FPS, calculado con los juegos en los que se han medido las dos; con menos de cinco no se enseña.

**Mis montajes** dice lo que cuesta hoy cada copia y cuánto ha subido o bajado desde el primer total que vio este navegador. Con piezas sin oferta, dice cuántas faltan y no compara. **Comparar** en una copia la pone frente a tu montaje; allí puedes elegir otras dos.

**Más baratas primero**, **Precio máximo** (con envío) y, en gráficas, **Memoria de la gráfica** acotan el catálogo.

**Compartir** abre en el móvil el menú del sistema para enviar el enlace. En el ordenador, o si el navegador no lo permite, abre una ventana con **WhatsApp** y **Copiar enlace**. La lista de piezas y el archivo están en **Más opciones** (`public/share-view.js`).

## Mejorar mi PC

Escribe qué gráfica y qué procesador tienes; si ya has montado tu PC en la web, se usa ese. Un ejemplo de la web no se toma por tuyo. Después hay dos preguntas: qué quieres mejorar (lo que más se note, FPS, procesador, memoria o espacio) y cuánto quieres gastar. Propone cambios con oferta vigente que caben en ese importe y no añaden conflictos ni avisos (`public/upgrade-easy.js`). El precio incluye el envío y lo que haga falta cambiar a la vez, como una fuente mayor. La mejora de FPS sale de las pruebas que comparten las dos gráficas: un voto por juego, con su prueba central, sin contar los ajustes en que ninguna llega a 30 FPS. Si tu gráfica no está en esas pruebas (GTX 10 o RTX 20, por ejemplo), propone por importe y enseña los FPS de la nueva, sin porcentaje. Si no sabe qué fuente tienes, dice cuántos vatios pide el cambio. **Ponerla en mi PC** aplica el cambio y **Deshacer el cambio** lo revierte.

Para decidir pieza a pieza:

**Mejor procesador** compara con el tuyo a 1080p y con una gráfica muy potente, en al menos cuatro juegos comunes (`public/performance-compare.js`). Por eso dice «Hasta +X %». Si hace falta otra placa, memoria o disipador, entran en la propuesta y en el precio. En «Lo que más se note» solo aparece cuando el procesador frena a tu gráfica.

Elige tus piezas o carga un montaje guardado y pulsa **Mejorar mi PC → Más opciones: elegir pieza a pieza → Usar mi montaje actual**. Marca **Conservar** para bloquear las piezas que quieras reutilizar. Si un ejemplo o archivo sustituye una pieza protegida, se cancela la carga completa. **Cambiar** abre las alternativas de esa categoría.

La propuesta muestra los cambios, conflictos, avisos y consumo estimado. El coste solo suma las piezas nuevas con todos sus importes personales disponibles. **Aplicar mejoras** actualiza la última selección. Puedes recuperar el original hasta cerrar el panel o recargar. Recargar antes de aplicar descarta la propuesta. Los importes personales y las copias guardadas expresamente se conservan por separado.

En **¿Qué quieres mejorar?**, elige un objetivo para ver hasta tres sustituciones sin conflictos detectados. **Probar** cambia una pieza en la propuesta. Los bloqueos se respetan. Los avisos requieren revisión incluso cuando no hay conflictos.

Para gráficas se comparan medias del mismo ensayo publicado. El objetivo de menor TDP exige igualar o superar los FPS de referencia en ese ensayo. El TDP no garantiza ahorro eléctrico. Solo se ofrecen pruebas para las referencias vinculadas al comparador. Para RAM se priorizan los kits de mayor capacidad con velocidad cercana a la actual. Para almacenamiento se exige el mismo formato y al menos un 25 % más de capacidad.
