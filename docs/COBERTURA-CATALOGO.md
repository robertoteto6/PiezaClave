# Cobertura de componentes de escritorio: última década

Objetivo: cubrir progresivamente las referencias de las marcas principales de cada sección, desde diciembre de 2016. Una familia presente no equivale a todas sus variantes. No se incluyen modelos móviles, servidores, fuentes OEM sin ficha pública o accesorios en esta primera fase. Las piezas descatalogadas permanecen visibles como referencia técnica; no implican disponibilidad comercial.

## Inventario verificable

Cada ficha tiene referencia, fuente oficial y, cuando se ha documentado, año de lanzamiento. El año de la venta o de actualización de una página no sustituye al de lanzamiento; sin evidencia se deja vacío. La web distingue piezas seleccionables y fichas que solo sirven para consultar. El recuento se deriva del catálogo con `npm run catalog:coverage`. Para actualizar esta tabla, usa `npm run catalog:coverage -- --write`; las comprobaciones del repositorio detectan si queda desactualizada.

<!-- coverage:start -->

| Sección | Total | Montaje | Solo ficha | 2016-2019 | 2020-2022 | 2023-2026 | Sin año | Marcas |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Procesadores | 282 | 282 | 0 | 83 | 107 | 92 | 0 | AMD, Intel |
| Tarjetas gráficas | 94 | 6 | 88 | 27 | 32 | 30 | 5 | AMD, ASRock, ASUS, Gigabyte, Intel, MSI, NVIDIA, Sapphire |
| Placas base | 19 | 17 | 2 | 2 | 1 | 3 | 13 | ASRock, ASUS, Gigabyte, MSI |
| Memoria RAM | 18 | 18 | 0 | 1 | 0 | 2 | 15 | Corsair, Crucial, G.Skill, Kingston |
| Almacenamiento | 33 | 31 | 2 | 3 | 14 | 14 | 2 | Crucial, Kingston, Samsung, Sandisk, Seagate, Western Digital |
| Fuentes | 18 | 18 | 0 | 1 | 0 | 9 | 8 | be quiet!, Corsair, MSI, Seasonic |
| Cajas | 13 | 11 | 2 | 0 | 2 | 2 | 9 | Cooler Master, Corsair, Fractal Design, NZXT |
| Disipadores | 15 | 13 | 2 | 3 | 3 | 2 | 7 | ARCTIC, be quiet!, DeepCool, Noctua |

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

En Intel, no se toma el zócalo como prueba de soporte de la generación: Intel distingue [las plataformas LGA1151](https://www.intel.com/content/www/us/en/support/articles/000017400/processors.html) y documenta [restricciones de chipset y BIOS en LGA1200](https://www.intel.com/content/www/us/en/support/articles/000056574/processors.html). Las placas LGA1151 sin esa comprobación efectiva se muestran como fichas informativas.

## Principios de incorporación

1. Una ficha por modelo y referencia verificables. Las fichas de chip se distinguen de las tarjetas de ensamblador y no se usan para cotejar precios.
2. Una ficha informativa puede aparecer en el buscador aunque todavía no pueda añadirse al montaje. No rellenar medidas o conectores con valores estimados.
3. Al incorporar un fabricante, revisar primero el índice oficial de la familia, añadir las variantes rastreables y volver a generar los recuentos. Registrar qué familias faltan en lugar de etiquetar la cobertura como completa.
4. No mezclar precios, stock comercial ni enlaces afiliados con especificaciones. El catálogo no depende de la negociación con idealo.
