# Catálogo técnico de componentes reales

Consulta [la cobertura por marcas y años](COBERTURA-CATALOGO.md) para el inventario ampliado. Algunas fichas se publican solo para consulta porque no tienen datos suficientes para las comprobaciones del montaje.

Primera revisión: **3 de diciembre de 2026**. Las fichas describen modelos existentes, no disponibilidad comercial. Las ofertas de tienda se guardan aparte, en `public/price-data.js`, y se vinculan a la ficha por referencia exacta (ver [el piloto de precios](PILOTO-PRECIOS.md) y [PERMISOS.md](PERMISOS.md)).

## Carga de especificaciones enriquecidas

El catálogo completo (`public/real-catalog.js`) y el configurador diferido
(`public/real-catalog-core.js`) usan el mismo aplicador
(`public/catalog-spec-overlays.js`). Los archivos de complemento se cargan
una sola vez, junto con el primer bloque de componentes solicitado, sin
pedir las demás categorías ni sus imágenes. La portada carga solo el subconjunto
generado de sus 54 fichas iniciales (`catalog-base-spec-overlays.js`, unos
20 kB sin comprimir). Así se incluyen desde el arranque sus 598 campos que
antes faltaban sin descargar los complementos globales. Una vez disponibles,
los complementos se aplican también a las fichas base ya presentes y a las
que se registren después.

Se conservan los valores explícitos de las fichas, incluso `false`, `0` y
`null`; solo se rellenan los ausentes (`undefined`). Los campos de metadatos
con prefijo `__` se aplican a la ficha, no a `spec`. Si dos complementos
aportan un campo ausente, prevalece el posterior. Para añadir otro
complemento, registra su importación y precedencia en el aplicador común,
no únicamente en la fachada completa. Ejecuta
`node scripts/catalog-base-overlay.mjs --write` para regenerar el subconjunto
inicial; `npm run check` comprueba que esté sincronizado.

Al recuperar estos datos se muestran avisos anteriormente ausentes en los
ejemplos con Pure Base 501 DX (USB-C frontal de 10 Gbit/s): la
[ASRock B550 Phantom Gaming 4](https://www.asrock.com/mb/AMD/B550%20Phantom%20Gaming%204/index.es.asp)
no tiene el conector interno USB-C y la
[MSI B850 GAMING PLUS WIFI](https://download.msi.com/archive/mnu_exe/mb/B850GAMINGPLUSWIFI_English.pdf#page=43)
tiene uno de 5 Gbit/s. Se conservan los avisos, no se cambian las piezas de
los montajes ni se ocultan las limitaciones. Fuente de la caja:
[Pure Base 501 DX Black](https://www.bequiet.com/es/case/5753).

Prueba de regresión: `node --test test/catalog-spec-overlays.test.js`.
Contrasta la hidratación por categorías, precedencia, metadatos y equivalencia
de todas las fichas sin imágenes con una carga completa en un proceso
independiente. La equivalencia de datos no demuestra por sí misma su
exactitud factual ni la compatibilidad física.

## Copiar o descargar la lista de piezas

La lista en texto reúne referencias exactas, fichas oficiales, avisos, holguras y el enlace oficial de CPU y BIOS cuando está disponible. Sirve para enviar el resumen sin entregar el enlace editable del montaje. No incorpora precios, stock ni montajes guardados.

## Compartir un montaje real

«Copiar enlace», en **Compartir**, incluye las ocho referencias exactas y no adjunta precios, presupuestos ni datos de cuenta. Abrirlo permite revisar las piezas y sus comprobaciones básicas sin sobrescribir el montaje guardado. Solo el botón «Cargar montaje del enlace» aplica la selección en ese navegador. Si falta una pieza, ha cambiado de categoría o no es seleccionable, la aplicación no sustituye nada. El enlace necesita una URL HTTP o HTTPS de PiezaClave; desde el HTML local queda disponible la descarga de la lista.

## Filtros activos

Sobre los resultados puedes ver qué filtros estás usando y retirar solo el que sobra, también con el teclado. Quitar el tipo de almacenamiento elimina su filtro de interfaz, porque no aplica a otras categorías. Limpiar filtros los elimina todos; ninguna de las dos acciones modifica las piezas elegidas.

## Filtrar gráficas por espacio y alimentación

Elige Tarjeta gráfica para filtrar por longitud nominal máxima en milímetros y por conector de alimentación exacto. El botón Usar el límite nominal de mi caja copia la medida publicada al filtro para que puedas corregirla si hay un radiador u otro obstáculo; si después cambias de caja, aplica su nuevo límite si lo necesitas. Sin cable auxiliar solo incluye variantes en las que consta esa ausencia; un conector no documentado no cuenta como ausencia. No se muestran tarjetas sin longitud documentada al aplicar el límite. Comprueba también altura, grosor, espacio del cable y que la caja no pierda espacio con radiadores. En la serie RX 5000, la [Sapphire PULSE RX 5700 XT](https://www.sapphiretech.com/es-es/consumer/pulse-radeon-rx-5700-xt-8g-gddr6) requiere un PCIe de 8 pines y uno de 6; el fabricante distingue 600 W mínimos de 650 W recomendados. La [ficha original Gigabyte RX 5600 XT GAMING OC 6G](https://www.gigabyte.com/uk/Graphics-Card/GV-R56XTGAMING-OC-6GD/sp) y la [rev. 2.0](https://www.gigabyte.com/es/Graphics-Card/GV-R56XTGAMING-OC-6GD-rev-20/sp) tienen geometrías distintas. Se omite el grosor de la MSI RX 5700 XT GAMING X porque las fichas regionales discrepan. Para NVIDIA Turing, la [Zotac RTX 2060 SUPER MINI](https://www.zotac.com/fi/product/graphics_card/zotac-gaming-geforce-rtx-2060-super-mini) mide 209,6 mm y pide un conector PCIe de 8 pines; la [MSI RTX 2070 SUPER VENTUS OC](https://www.msi.com/Graphics-Card/GeForce-RTX-2070-SUPER-VENTUS-OC/Specification) mide 257 mm y pide uno de 8 y otro de 6. Las revisiones Gigabyte se conservan como las distingue cada ficha, aunque alguna cota publicada coincida.

## Buscar alternativas para una pieza

Abre «Tus piezas» para consultar los modelos y referencias de tu montaje. Puedes abrir la ficha oficial de cualquier pieza o pulsar «Buscar alternativas». El catálogo selecciona la categoría y oculta los conflictos detectados, conservando los avisos pendientes; nada se sustituye hasta que elijas otra pieza.

## Guardar varios montajes reales

En «Mis montajes» puedes guardar hasta seis configuraciones por nombre en el navegador. El nombre se propone solo (`public/build-name.js`) y se puede cambiar. El botón «Cargar» aplica una de ellas a tu montaje actual; «Enlace» copia esa configuración sin cargarla. No se sincronizan entre dispositivos. Los nombres no se incluyen en el enlace compartido. «Comparar montajes reales» permite enfrentar dos guardados, o uno guardado y el actual, sin cargar ninguno. Muestra únicamente variantes de pieza que cambian y los avisos de cada configuración.

## Qué se comprueba

| Pareja | Comprobación automática |
| --- | --- |
| CPU / placa / disipador | Zócalo de CPU y soporte físico de anclaje |
| Memoria / placa | Generación DDR; número de módulos frente a ranuras cuando ambos datos se han verificado. No garantiza velocidad, capacidad máxima, QVL ni estabilidad de EXPO/XMP |
| SSD / placa | Formato M.2 e interfaz NVMe declarados para las variantes incluidas |
| Caja / placa, GPU, fuente, disipador | Formato o dimensiones máximas publicadas, en la disposición original |
| Fuente / gráfica | Tipo de conector, número de cables independientes cuando se conoce y potencia nominal frente a la recomendación del ensamblador |
| Disco SATA de bahía / placa, caja y fuente | Puerto SATA, bahía del tamaño indicado y alimentación SATA; si el dato falta se avisa en vez de asumir que encaja |
| SSD SATA M.2 / placa | Ranura M.2 con protocolo SATA y longitud 2280. No requiere bahía, cable SATA ni alimentación desde la fuente |

No se garantiza la compatibilidad completa: antes de comprar, verifica la CPU exacta y la BIOS mínima en la lista de soporte de la placa, el kit de RAM y el perfil EXPO/XMP, la capacidad térmica, la holgura de cables y la interferencia de ventiladores o radiadores. El Noctua NH-U12S redux queda a solo **1 mm nominal** del límite de la Q300L: comprueba tolerancias y configuración física. El TDP de una CPU no se toma como su consumo máximo. La potencia indicada por ASUS es para el sistema, no consumo de la GPU.

La ficha de producto identifica variantes exactas. No se agrupan modelos por “RTX 5070”, “RM750e” o “990 PRO” cuando esa etiqueta podría ocultar diferencias de fabricante, capacidad, revisión o disipador. Como excepción, cuando el fabricante no destaca un SKU único universal, se usa el modelo exacto que publica.

## Compatibilidad de procesador y BIOS

El resumen indica la primera BIOS documentada para combinaciones verificadas de CPU y placa y enlaza su fuente oficial. Para otros procesadores de una de estas placas se pide consultar la lista: no estar documentado en PiezaClave no significa incompatible. Comprueba la revisión física de la placa y la versión instalada; que el zócalo coincida no es una garantía.

Primer conjunto: [ASUS TUF GAMING Z490-PLUS (WI-FI)](https://www.asus.com/us/supportonly/tuf%20gaming%20z490-plus%20%28wi-fi%29/helpdesk_cpu/), [ROG STRIX B650E-F GAMING WIFI](https://www.asus.com/uk/supportonly/rog%20strix%20b650e-f%20gaming%20wifi/helpdesk_cpu/) y ASRock B450M Pro4, B550M Pro4 y X570 Phantom Gaming-ITX/TB3. Las versiones ASRock del [Ryzen 5 5600](https://www.asrock.com/support/cpu.es.asp?s=AM4&u=695) y el [Ryzen 7 5700X3D](https://www.asrock.com/support/cpu.es.asp?s=AM4&u=759) se guardan por placa.

## Refrigeración líquida AIO

La clase nominal (240, 280 o 360 mm) designa el patrón de montaje, no la longitud física del radiador. Las fichas ARCTIC documentan también largo, ancho y grosor del radiador sin ventiladores. Cuando una caja publica una posición de ese tamaño, la aplicación indica dónde podría montarse y exige verificar módulos de RAM, gráfica, placa y ventiladores. Si falta información de la caja, el resultado es pendiente; no se transforma el tamaño del radiador en altura de disipador de aire. No se modelan radiadores simultáneos ni adaptadores opcionales.

Las [H5 Flow de 2022/RGB de 2023](https://support.nzxt.com/hc/en-us/articles/37734705208347-H5-2022-Series-Specs) publican 365 mm para la gráfica sin ventiladores ni radiador frontal, y 45 mm para el conjunto frontal. En las [H5 Flow de 2024](https://support.nzxt.com/hc/en-us/articles/40225168535451-H5-Flow-2024-Specs), el conjunto superior tiene un límite de 55 mm; para 280 mm, [NZXT pide además RAM de perfil bajo](https://support.nzxt.com/hc/en-us/articles/47060012674203-What-radiator-sizes-does-the-H5-Flow-2024-support) sin publicar una altura de RAM. En las [H7 Flow de 2024](https://support.nzxt.com/hc/en-us/articles/40379376386203-H7-Flow-2024-Specs), los 57 mm superiores se aplican a 140 y 280 mm, no a 240 ni 360 mm. En la H7 se usa 120 mm trasero como valor confirmado por la ficha técnica. No se convierte la anchura E-ATX publicada en compatibilidad E-ATX general. Las [H5 de 2026](https://support.nzxt.com/hc/en-us/articles/58095019195675-H5-2026-Specs) no son las mismas que las H5 Flow de 2024. Las versiones base admiten radiador superior; el techo de cristal de las RGB+ no. En ambas, NZXT da dos límites separados en el lateral: 30 mm para el radiador y 30 mm para el ventilador. Si falta uno de esos datos, se señala como pendiente en lugar de suponer que un total de 60 mm basta.

## Comparar módulos de memoria

Más medidas verificadas: [Corsair RGB PRO SL](https://www.corsair.com/es/es/p/memory/cmh16gx4m2d3600c18/vengeance-rgb-pro-sl-16gb-2x8gb-ddr4-dram-3600mhz-c18-memory-kit-a-black-cmh16gx4m2d3600c18) (44 mm), [TeamGroup T-CREATE EXPERT](https://images.teamgroupinc.com/products/memory/u-dimm/ddr5/expert/spec-sheet/expert-en.pdf#page=9) (32 mm), [XPG LANCER BLADE RGB](https://webapi3.adata.com/storage/downloadfile/datasheet_xpg_lancer_blade_rgb_ddr5_memory_20250318.pdf#page=2) (40 mm) y [XPG LANCER RGB](https://webapi3.adata.com/storage/downloadfile/datasheet_xpg_lancer_rgb_ddr5_memory_20250916.pdf#page=2) (43,56 mm). En las fichas XPG, la cota transversal grande es la altura instalada del DIMM; la cota pequeña es su grosor. El SKU de 32 GB del LANCER RGB es de un módulo; el de 32 GB del BLADE RGB lleva dos.

Se comprobó la altura de seis kits Kingston FURY Beast en la ficha de cada referencia: 34 mm en [KF432C16BBK2/16](https://www.kingston.com/datasheets/KF432C16BBK2_16.pdf), [KF432C16BBK2/32](https://www.kingston.com/datasheets/KF432C16BBK2_32.pdf) y [KF436C18BBK2/32](https://www.kingston.com/datasheets/KF436C18BBK2_32.pdf); 34,9 mm en [KF556C40BBK2-32](https://www.kingston.com/datasheets/KF556C40BBK2-32.pdf), [KF560C36BBEK2-32](https://www.kingston.com/datasheets/KF560C36BBEK2-32.pdf) y [KF560C36BBEK2-64](https://www.kingston.com/datasheets/KF560C36BBEK2-64.pdf).

Los kits documentados muestran capacidad total, número de módulos, altura y velocidad/latencia del perfil probado por el fabricante. El perfil EXPO o XMP no es una velocidad garantizada con una placa o CPU concretas. Con cuatro módulos, si no consta el número de ranuras, la comprobación queda pendiente; si la placa solo tiene dos, se avisa del conflicto. La altura publicada facilita contrastar el disipador, pero no se deduce la holgura junto a un ventilador.

## Diferencia entre M.2 SATA y NVMe

M.2 2280 solo indica el formato físico. Los NVMe compactos 2230 y 2242 tienen longitudes de 30 y 42 mm; requieren que la posición de anclaje conste para una ranura NVMe de almacenamiento. Un conector M.2 para Wi-Fi no cuenta. El filtro separa ambos formatos del resto de NVMe. La [MSI B550M PRO-VDH WIFI](https://www.msi.com/Motherboard/B550M-PRO-VDH-WIFI/Specification) documenta SATA en M2_1; la [MSI PRO B650M-A WIFI](https://es.msi.com/Motherboard/PRO-B650M-A-WIFI/Specification) documenta únicamente PCIe en sus ranuras M.2. Además se documentan cinco placas con ranura SATA (MSI MAG B550, MSI PRO Z790-A, ASUS ROG B550-F WiFi II, ASRock B450M Pro4 y B550M Pro4) y la MSI MPG B650I, cuyas ranuras documentan solo PCIe. En placas sin evidencia explícita se pide comprobar el manual, aunque el conector coincida. No se presupone que una ranura esté libre ni se modelan las posibles combinaciones de puertos compartidos.

## Placas con anclaje de disipador especial

La [ASRock X570 Phantom Gaming-ITX/TB3](https://pg.asrock.com/mb/AMD/X570%20Phantom%20Gaming-ITXTB3/) usa CPU AM4, pero el disipador requiere los orificios Intel LGA115x. Se distinguen los modelos con encaje confirmado o rechazado por [la tabla de Noctua](https://www.noctua.at/en/compatibility/by-components/motherboards/asrock-x570-phantom-gaming-itx-tb3) y los que aún requieren comprobar espacio alrededor del zócalo. La [lista de ASRock para el Ryzen 5 5600](https://www.asrock.com/support/cpu.asp?s=AM4&u=695) indica P3.50 para esta placa; no se presupone que una unidad ya la lleve instalada. Para otras CPU se pide comprobar la referencia y la BIOS. El resultado mecánico no certifica el rendimiento térmico.

## Espacio disponible en la caja

El montaje, la comparación y la lista descargable muestran el margen nominal entre cada medida publicada y el límite de la caja: longitud de tarjeta gráfica y fuente, y altura de disipador de aire. Si el fabricante publica un segundo límite para la fuente con el ventilador inferior instalado, se muestra por separado y no se presume que el accesorio esté instalado. No se calcula margen para una fuente de formato no admitido, fichas informativas o medidas ausentes. Un margen de cero indica coincidencia con el límite, no encaje garantizado; comprueba el conector de la gráfica, el ancho, los ventiladores, los radiadores y la disposición concreta de la caja.

En el ejemplo Mini-ITX, los límites físicos de la NR200 admiten SFX/SFX-L y distinguen la altura y el grosor de la gráfica si existe evidencia para la variante. Se compara la tarjeta desnuda con los límites publicados y se exige revisar el espacio del conector de alimentación. La lectura de milímetros del resumen sigue siendo nominal, no una garantía de que el cable o un radiador entren.

## Comparación técnica

Arriba, una frase por pieza frente a la más barata: diferencia de precio con envío y de rendimiento en juegos (o de capacidad y potencia en RAM, discos y fuentes). Solo usa pruebas donde se midieron las dos piezas: al menos tres juegos en gráficas y cuatro en procesadores. Entre procesadores sin pruebas comunes puede decir «al menos» gracias a otro más lento de la misma familia; si no, calla. Las filas «Precio hoy» y «Juegos a…» salen de `public/compare-summary.js`.

Marca hasta tres fichas de la misma categoría. La comparación conserva las piezas al buscar, filtrar o cambiar de página, pero es independiente del montaje y no se guarda al recargar. Los datos estructurados se toman del catálogo; un cero publicado no equivale a un campo sin documentar. «Solo diferencias de especificación» oculta filas con el mismo valor documentado en todas las piezas; las fuentes y las comprobaciones permanecen visibles. Las fichas informativas no reciben un resultado de compatibilidad. La fila «Con mi montaje actual» calcula qué introduce cada pieza por separado, no qué pasaría si se cambiaran varias a la vez.

En las cajas, separa los tamaños nominales admitidos de los límites físicos y las condiciones de cada posición. Por ejemplo, ver 280 mm en la fila de radiadores superiores no confirma que quepa cualquier conjunto de ese tamaño. Si una ficha no publica el grosor con ventiladores, no se interpreta como espacio ilimitado. También se muestran las condiciones conocidas para la gráfica.

Si no hay coincidencias, el catálogo distingue entre una búsqueda sin modelos y fichas ocultas por compatibilidad. «Mostrar fichas con avisos» conserva las que no presentan conflictos detectados, pero mantienen datos por comprobar. «Ver también fichas excluidas» desactiva solo la restricción de compatibilidad y conserva los avisos. «Borrar solo la búsqueda» no cambia los filtros ni tu montaje.

### Compartir una comparación de piezas

Al comparar dos o tres fichas del mismo tipo puedes copiar un enlace con sus referencias internas. El enlace abre la tabla de especificaciones y no incluye el montaje, piezas guardadas ni precios. Los avisos de compatibilidad se calculan con el montaje del navegador que abre la comparación.

## Cómo incorporar una referencia

1. Confirma la variante concreta en una fuente del fabricante y registra marca, modelo, referencia, URL HTTPS y una descripción original de sus especificaciones.
2. Usa un ID estable en `public/real-catalog-core.js` (la fachada `public/real-catalog.js` solo registra los bloques diferidos y reexporta); no reutilices un ID si cambian la versión o características físicas del modelo. Conserva mm, vatios y formatos normalizados.
3. No rellenes con supuestos parámetros que no aparecen en la ficha. Si un dato no está verificado, no lo utilices para decidir compatibilidad. Verifica los límites bajo condiciones reales (ventilador frontal, orientación, radiador, etc.).
4. Comprueba los dos montajes de referencia, añade una prueba para cualquier regla nueva y ejecuta `npm run check` y `npm run test:browser`.
5. No añadas precios, disponibilidad ni comercios a la ficha técnica. Las ofertas llegan solo por los feeds autorizados y registran precio, portes, stock, vendedor, URL y fecha por oferta. La ausencia de una oferta no equivale a «sin stock».

Para pasar de especificaciones a ofertas reales, consulta el [piloto de precios en España](PILOTO-PRECIOS.md).

Para las fechas de lanzamiento de las referencias originales se usaron las fichas de AMD, el [anuncio de Samsung 990 PRO](https://news.samsung.com/es/samsung-electronics-presenta-la-ssd-990-pro-de-alto-rendimiento-optimizada-para-gaming-y-aplicaciones-creativas), el [manual Corsair RMe 2025](https://www.corsair.com/es/es/explorer/diy-builder/power-supply-units/corsair-rme-series-2025/) y el [anuncio del Noctua NH-U12S redux](https://www.noctua.at/en/news/noctua-presents-redux-line-cpu-cooler-and-second-fan-kit).

## Referencias iniciales (3 de diciembre de 2026)

Primer conjunto con el que arrancó el catálogo; se conserva como referencia histórica de las fuentes usadas. El inventario actual está en [la cobertura](COBERTURA-CATALOGO.md).

| Modelo | Referencia | Especificación para el usuario | Fuente |
| --- | --- | --- | --- |
| AMD Ryzen 5 7600 | 100-100001015BOX | 6 núcleos · AM5 · TDP nominal de 65 W | [Fabricante](https://www.amd.com/es/products/processors/desktops/ryzen/7000-series/amd-ryzen-5-7600.html) |
| AMD Ryzen 7 9700X | 100-100001404WOF | 8 núcleos · AM5 · TDP nominal de 65 W en modo por defecto | [Fabricante](https://www.amd.com/es/products/processors/desktops/ryzen/9000-series/amd-ryzen-7-9700x.html) |
| AMD Ryzen 5 5600 | 100-100000927BOX | 6 núcleos · AM4 · TDP nominal de 65 W | [Fabricante](https://www.amd.com/es/support/downloads/drivers.html/processors/ryzen/ryzen-5000-series/amd-ryzen-5-5600.html) |
| ASUS Dual GeForce RTX 5060 8 GB OC | DUAL-RTX5060-O8G | 8 GB GDDR7 · 228 mm · 1 × PCIe de 8 pines · ASUS recomienda 550 W | [Fabricante](https://www.asus.com/es/motherboards-components/graphics-cards/dual/dual-rtx5060-o8g/techspec/) |
| ASUS Dual GeForce RTX 5070 12 GB OC | DUAL-RTX5070-O12G | 12 GB GDDR7 · 249 mm · 1 × 16 pines · ASUS recomienda 750 W | [Fabricante](https://www.asus.com/es/motherboards-components/graphics-cards/dual/dual-rtx5070-o12g/techspec/) |
| MSI PRO B650M-A WIFI | PRO B650M-A WIFI | AM5 · micro-ATX · DDR5 · 2 ranuras M.2 PCIe 4.0 ×4 (2260/2280) | [Fabricante](https://es.msi.com/Motherboard/PRO-B650M-A-WIFI/Specification) |
| MSI B550M PRO-VDH WIFI | B550M PRO-VDH WIFI | AM4 · micro-ATX · DDR4 · M.2 NVMe 2242/2260/2280 | [Fabricante](https://www.msi.com/Motherboard/B550M-PRO-VDH-WIFI/Specification) |
| Kingston FURY Beast 16 GB DDR4-3200 | KF432C16BBK2/16 | 2 × 8 GB · DDR4 · perfil de 3200 MT/s CL16 · XMP 2.0 · 34 mm | [Fabricante](https://www.kingston.com/datasheets/KF432C16BBK2_16.pdf) |
| Kingston FURY Beast 32 GB DDR5-6000 | KF560C36BBEK2-32 | 2 × 16 GB · DDR5 · perfil de 6000 MT/s CL36 · EXPO y XMP 3.0 · 34,9 mm | [Fabricante](https://www.kingston.com/datasheets/KF560C36BBEK2-32.pdf) |
| Samsung 990 PRO 1 TB | MZ-V9P1T0BW | 1 TB · M.2 2280 · NVMe PCIe 4.0 · variante sin disipador | [Fabricante](https://www.samsung.com/es/support/model/MZ-V9P1T0BW/) |
| Samsung 990 PRO 2 TB | MZ-V9P2T0BW | 2 TB · M.2 2280 · NVMe PCIe 4.0 · variante sin disipador | [Fabricante](https://www.samsung.com/es/support/model/MZ-V9P2T0BW/) |
| Corsair RM750e (2025) | CP-9020295-EU | 750 W · ATX 3.1 · 140 mm de longitud · cable 12V-2x6 y PCIe 6+2 | [Fabricante](https://www.corsair.com/eu/en/p/psu/cp-9020295-eu/rme-series-rm750e-fully-modular-low-noise-atx-power-supply-eu-cp-9020295-eu) |
| Corsair RM650e (2025) | CP-9020302-EU | 650 W · ATX 3.1 · 140 mm de longitud · cable 12V-2x6 y PCIe 6+2 | [Fabricante](https://www.corsair.com/eu/en/p/psu/cp-9020302-eu/rme-series-rm650e-fully-modular-low-noise-atx-power-supply-eu-cp-9020302-eu) |
| Cooler Master MasterBox Q300L | MCB-Q300L-KANN-S00 | Micro-ATX / Mini-ITX · GPU hasta 360 mm · disipador hasta 159 mm | [Fabricante](https://www.coolermaster.com/es-global/products/masterbox-q300l.html) |
| Fractal Design Pop Air Black Solid | FD-C-POA1A-01 | ATX / micro-ATX / Mini-ITX · GPU hasta 405 mm con ventilador frontal · disipador hasta 170 mm | [Fabricante](https://www.fractal-design.com/es/products/cases/pop-series/pop-air/pop-air-black-solid/) |
| Noctua NH-U12S redux | NH-U12S redux | Anclaje AM4 y AM5 · 158 mm con ventilador | [Fabricante](https://www.noctua.at/en/products/nh-u12s-redux/specifications) |

Fuentes complementarias: [cables Corsair RM-e 2025](https://www.corsair.com/es/es/explorer/diy-builder/power-supply-units/corsair-rme-series-2025/), [límites de la fuente en Fractal Pop Air](https://support.fractal-design.com/support/solutions/articles/4000184330-pop-air-silent).

### Capacidad de RAM en placas LGA1151

Las fichas oficiales enlazadas en cada placa documentan cuatro ranuras DDR4. ASUS ROG STRIX Z270F GAMING, PRIME Z270-A, PRIME Z370-A, PRIME B365M-A, MSI Z370-A PRO y ASRock B365M Pro4 indican 64 GB en total. MSI Z390-A PRO y Gigabyte Z390 UD rev. 1.0 indican 128 GB. Se compara la capacidad total del kit con el límite de la placa solo si coincide la generación DDR. La ausencia de límite documentado no acredita el soporte del kit. La QVL, la BIOS y el controlador de memoria del procesador pueden imponer restricciones adicionales.

### Conectividad y capacidad de placas y cajas

Los datos de cada referencia proceden del apartado de especificaciones enlazado desde su ficha. En las 35 placas MSI se comprueban los conectores internos o la fila USB frontal, excluyendo los puertos traseros. En las cajas NZXT H5 y H7 Flow se utiliza la sección Front I/O Ports y en la Fractal North XL el USB-C de 20 Gbit/s. La Corsair 4000D Airflow negra solo indica USB 3.1 tipo C sin generación concreta. El aviso de velocidad compara máximos nominales, sin estimar el rendimiento del dispositivo. Un cero en frontUsbC indica ausencia confirmada, un campo omitido indica falta de datos y true confirma el puerto sin asignarle velocidad.

- [B450 TOMAHAWK MAX](https://www.msi.com/Motherboard/B450-TOMAHAWK-MAX/Specification). La ranura M.2 comparte SATA5 y SATA6 con ambas interfaces.
- [X370 GAMING PRO CARBON](https://www.msi.com/Motherboard/X370-GAMING-PRO-CARBON/Specification). Solo M2_2 afecta a SATA3 con M.2 SATA o a PCI_E6 con NVMe. M2_2 admite 2242, 2260 y 2280. M2_1 admite también 22110.
- Tanto la B450 como la X370 anteriores requieren BIOS basada en ComboPI 1.0.0.3 o posterior para 128 GB según la nota de MSI en Memory.
- [Z390-A PRO](https://www.msi.com/Motherboard/Z390-A-PRO/Specification). SATA2 se desactiva con M.2 SATA.
- [B850 Steel Legend WiFi](https://www.asrock.com/mb/AMD/B850%20Steel%20Legend%20WiFi/index.asp). Cabecera USB 3.2 Gen2x2 Type-C frontal de 20 Gbit/s y hasta 256 GB de memoria según ASRock.
