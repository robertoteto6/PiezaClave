# Cobertura de componentes de escritorio: última década

Objetivo: cubrir progresivamente las referencias de las marcas principales de cada sección, desde diciembre de 2016. Una familia presente no equivale a todas sus variantes. No se incluyen modelos móviles, servidores, fuentes OEM sin ficha pública o accesorios en esta primera fase. Las piezas descatalogadas permanecen visibles como referencia técnica; no implican disponibilidad comercial.

## Inventario verificable

Cada ficha tiene referencia, fuente oficial y, cuando se ha documentado, año de lanzamiento. El año de la venta o de actualización de una página no sustituye al de lanzamiento; sin evidencia se deja vacío. La web distingue piezas seleccionables y fichas que solo sirven para consultar. El recuento se deriva del catálogo con `npm run catalog:coverage`. Para actualizar esta tabla, usa `npm run catalog:coverage -- --write`; las comprobaciones del repositorio detectan si queda desactualizada.

<!-- coverage:start -->

| Sección | Total | Montaje | Solo ficha | 2016-2019 | 2020-2022 | 2023-2026 | Sin año | Marcas |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Procesadores | 398 | 362 | 36 | 144 | 134 | 118 | 2 | AMD, Intel |
| Tarjetas gráficas | 159 | 71 | 88 | 33 | 43 | 74 | 9 | AMD, ASRock, ASUS, Gigabyte, Intel, MSI, NVIDIA, Palit, PNY, PowerColor, Sapphire, XFX, Zotac |
| Placas base | 51 | 48 | 3 | 9 | 4 | 14 | 24 | ASRock, ASUS, Gigabyte, MSI |
| Memoria RAM | 32 | 32 | 0 | 1 | 0 | 3 | 28 | ADATA, Corsair, Crucial, G.Skill, Kingston, Patriot, TeamGroup |
| Almacenamiento | 79 | 79 | 0 | 5 | 21 | 17 | 36 | ADATA, Crucial, Kingston, Lexar, Patriot, Samsung, Sandisk, Seagate, SK hynix, Solidigm, TeamGroup, Toshiba, Western Digital |
| Fuentes | 31 | 28 | 3 | 1 | 0 | 9 | 21 | be quiet!, Cooler Master, Corsair, MSI, Seasonic, Super Flower |
| Cajas | 28 | 24 | 4 | 0 | 2 | 4 | 22 | Cooler Master, Corsair, Fractal Design, Lian Li, Montech, NZXT, Phanteks |
| Disipadores | 28 | 24 | 4 | 3 | 3 | 4 | 18 | ARCTIC, be quiet!, Cooler Master, DeepCool, Noctua, Thermalright |

<!-- coverage:end -->

## Matriz de ampliación

| Sección | Familias y marcas prioritarias | Huecos que no deben rellenarse por aproximación |
| --- | --- | --- |
| CPU | Intel Core 7.ª–14.ª, Core Ultra de escritorio y AMD Ryzen 1000–9000 y familias posteriores oficiales | Modelos OEM y lanzamientos regionales; lista CPU/BIOS para cada placa |
| Gráficas | NVIDIA GeForce GTX/RTX, AMD Radeon RX, Intel Arc y variantes de ASUS, MSI, Gigabyte, Sapphire, PowerColor, XFX, Zotac, PNY y ASRock | Un chip no identifica una tarjeta comercial; dimensiones, conectores y potencia pueden cambiar según el ensamblador |
| Placas | ASUS, MSI, Gigabyte, ASRock; AM4/AM5 y plataformas Intel por chipset y revisión | Compatibilidad entre generaciones con el mismo zócalo físico y revisiones DDR4/DDR5 |
| RAM | Kingston, Corsair, G.Skill, Crucial, TeamGroup, Patriot; DDR4 y DDR5 de escritorio | Revisiones de kit, número de módulos y referencias que comparten nombre |
| Almacenamiento | Samsung, WD/SanDisk, Crucial, Kingston, Seagate, SK hynix; NVMe, SATA y HDD | Capacidad, revisión, disipador, interfaz y tamaño exactos |
| Fuentes | Corsair, Seasonic, be quiet!, Cooler Master, MSI, Super Flower y EVGA | Región, revisión, formato y combinaciones exactas de cables |
| Cajas | Fractal, Cooler Master, Corsair, NZXT, Lian Li, Phanteks y be quiet! | Límites condicionados por radiadores, ventiladores, jaulas y configuraciones de fábrica |
| Refrigeración | Noctua, Arctic, be quiet!, Thermalright, DeepCool, Cooler Master y Corsair | Montaje y espesores de radiador/ventilador; no usar la altura de una bomba como altura de disipador de aire |

En Intel, no se toma el zócalo como prueba de soporte de la generación: Intel distingue [las plataformas LGA1151](https://www.intel.com/content/www/us/en/support/articles/000017400/processors.html) y documenta [restricciones de chipset y BIOS en LGA1200](https://www.intel.com/content/www/us/en/support/articles/000056574/processors.html). Las placas LGA1151 con una plataforma verificada distinguen las series Intel 100/200 y 300; sin esa comprobación se muestran como fichas informativas. Algunas placas LGA1200 solo admiten procesadores de 10.ª generación y se marcan de forma explícita.

Esta iteración incorpora HDD de 3,5 pulgadas: las [referencias X300 que Toshiba lista actualmente](https://www.toshiba-storage.com/products/toshiba-internal-hard-drives-x300/) y referencias BarraCuda de [la ficha de Seagate](https://www.seagate.com/www-content/datasheets/pdfs/3-5-barracudaDS1900-14-2007US-en_US.pdf) y [su manual de los modelos de mayor capacidad](https://www.seagate.com/content/dam/seagate/migrated-assets/www-content/product-content/barracuda-fam/barracuda-new/en-us/docs/Seagate_BarraCuda_SATA_Product_Manual_210203200.pdf). Es un inventario de modelos documentados, no un listado de disponibilidad. La tabla X300 de Toshiba queda representada en sus 15 referencias publicadas, incluidas variantes Retail y Bulk. La cobertura de BarraCuda se limita a los modelos enumerados y no incluye variantes OEM sin ficha.

## Búsqueda y enlaces de ficha

El buscador favorece la referencia exacta, también si se escribe sin guiones o espacios (por ejemplo `mzv9p2t0bw`), y después compara los nombres. Los filtros y el orden explícito se mantienen. Un enlace `?pieza=<id>#catalogo-real` abre la ficha documentada en esa instancia sin cambiar la selección del usuario. Mantén estables los IDs ya publicados.

## Filtro según el montaje

Activa **Sin conflictos ni avisos con mi montaje** para mostrar solo fichas seleccionables que pasan las reglas de la categoría de forma aislada. El cálculo quita temporalmente la pieza del mismo tipo y prueba la alternativa, sin cambiar tu selección ni confundir conflictos que ya afectan a otras categorías. Por ejemplo, una gráfica de dos conectores de ocho pines no aparece si el número de cables de la fuente no está documentado. Desactiva el filtro para consultar esas fichas y los datos pendientes. La comprobación no reemplaza BIOS/QVL, límites del ensamblador ni la revisión física.

## Principios de incorporación

1. Una ficha por modelo y referencia verificables. Las fichas de chip se distinguen de las tarjetas de ensamblador y no se usan para cotejar precios.
2. Una ficha informativa puede aparecer en el buscador aunque todavía no pueda añadirse al montaje. No rellenar medidas o conectores con valores estimados.
3. Al incorporar un fabricante, revisar primero el índice oficial de la familia, añadir las variantes rastreables y volver a generar los recuentos. Registrar qué familias faltan en lugar de etiquetar la cobertura como completa.
4. No mezclar precios, stock comercial ni enlaces afiliados con especificaciones. El catálogo no depende de la negociación con idealo.
