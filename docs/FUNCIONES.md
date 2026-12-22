# Funciones del configurador

Manual de uso de las herramientas de [PiezaClave](https://piezaclavepc.es/#real-builder). El resumen está en el [README](../README.md#qué-puedes-hacer). Las cifras de los datos de FPS de este documento las vigila `test/docs-figures.test.js`: si cambian los datos, actualiza el texto.

## Lista de compra

Pulsa **Lista de compra** junto al total del montaje. Las piezas salen juntas por tienda, cada una con su precio y su botón, y en cada tienda se suma un solo envío: el mayor de sus piezas. El reparto es el más barato con esa regla. Si comprar en menos tiendas cuesta casi lo mismo (hasta 15 € o el 1,5 % más), aparece la opción **En menos tiendas**. **Comparar** se muestra si hay más de una oferta. El total suma solo las piezas con total conocido e indica cuántas quedan fuera; el carrito de cada tienda confirma el importe. La compra se hace en cada tienda.

Si faltan ofertas, **Buscar alternativas con oferta** propone una pieza parecida para cada una. Mantiene lo esencial (zócalo, formato, capacidad, chip gráfico, potencia) y comprueba el conjunto. Tú marcas cuáles aplicar y **Deshacer** recupera las anteriores.

## PC por tu presupuesto

En la portada, escribe un importe en **Tengo un presupuesto** y pulsa **Ver PC**. La propuesta usa solo piezas con oferta vigente que encajan sin avisos: busca la mejor gráfica que cabe en el importe y, con lo que sobra, mejor procesador y más disco (`public/budget-proposal.js`). Si el importe no llega, enseña el PC más barato y cuánto falta. No cambia nada hasta pulsar **Usar este PC**, y **Recuperar montaje anterior** lo deshace. Pantalla, periféricos y Windows van aparte.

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
