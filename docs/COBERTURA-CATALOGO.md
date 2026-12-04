# Cobertura de componentes de escritorio: última década

Objetivo: cubrir progresivamente las referencias de las marcas principales de cada sección, desde diciembre de 2016. Una familia presente no equivale a todas sus variantes. No se incluyen modelos móviles, servidores, fuentes OEM sin ficha pública o accesorios en esta primera fase. Las piezas descatalogadas permanecen visibles como referencia técnica; no implican disponibilidad comercial.

## Inventario verificable

Cada ficha tiene referencia, fuente oficial y, cuando se ha documentado, año de lanzamiento. El año de la venta o de actualización de una página no sustituye al de lanzamiento; sin evidencia se deja vacío. La web distingue piezas seleccionables y fichas que solo sirven para consultar. El recuento se deriva del catálogo con `npm run catalog:coverage`. Para actualizar esta tabla, usa `npm run catalog:coverage -- --write`; las comprobaciones del repositorio detectan si queda desactualizada.

<!-- coverage:start -->

| Sección | Total | Montaje | Solo ficha | 2016-2019 | 2020-2022 | 2023-2026 | Sin año | Marcas |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Procesadores | 398 | 362 | 36 | 144 | 134 | 118 | 2 | AMD, Intel |
| Tarjetas gráficas | 193 | 105 | 88 | 33 | 49 | 74 | 37 | AMD, ASRock, ASUS, Gigabyte, Intel, MSI, NVIDIA, Palit, PNY, PowerColor, Sapphire, XFX, Zotac |
| Placas base | 54 | 52 | 2 | 9 | 4 | 14 | 27 | ASRock, ASUS, Gigabyte, MSI |
| Memoria RAM | 46 | 46 | 0 | 1 | 0 | 3 | 42 | ADATA, Corsair, Crucial, G.Skill, Kingston, Patriot, TeamGroup |
| Almacenamiento | 155 | 155 | 0 | 31 | 30 | 17 | 77 | ADATA, Corsair, Crucial, Kingston, Lexar, Patriot, Sabrent, Samsung, Sandisk, Seagate, SK hynix, Solidigm, TeamGroup, Toshiba, Western Digital |
| Fuentes | 46 | 43 | 3 | 1 | 0 | 17 | 28 | be quiet!, Cooler Master, Corsair, MSI, Seasonic, Super Flower |
| Cajas | 42 | 38 | 4 | 0 | 5 | 8 | 29 | be quiet!, Cooler Master, Corsair, Fractal Design, Lian Li, Montech, NZXT, Phanteks |
| Disipadores | 65 | 64 | 1 | 3 | 8 | 14 | 40 | ARCTIC, be quiet!, Cooler Master, DeepCool, ID-COOLING, Noctua, NZXT, Thermalright |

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

## Disipadores de perfil bajo de 36 a 57 mm

Los Thermalright [AXP90-X36](https://www.thermalright.com/tw/product/axp90-x36/), [AXP90-X47](https://www.thermalright.com/product/axp90-x47/) y [AXP90-X53](https://www.thermalright.com/product/axp90-x53/) se registran con el ventilador de serie: 21, 32 o 38 mm de disipador más 15 mm de ventilador. Las variantes BLACK, WHITE y FULL consultadas llevan su propia ficha. Los zócalos reflejan el kit que indica la página de cada modelo; las unidades antiguas pueden traer anclajes diferentes.

ID-COOLING documenta 47 mm de altura tanto en el [IS-47-XT](https://www.idcooling.com/product/detail?id=335) como en el [V2](https://www.idcooling.com/product/detail?id=558), aunque la ficha cambia el grosor del ventilador de 15 a 17 mm. Para el [IS-55 BLACK](https://www.idcooling.com/product/detail?id=326) declara 57 mm de altura total; el [IS-55 ARGB](https://www.idcooling.com/product/detail?id=307) y el [ARGB WHITE](https://www.idcooling.com/product/detail?id=308) figuran con 55 mm. El [be quiet! Pure Rock LP BK034](https://www.bequiet.com/en-eu/products/pure-rock-lp) mide 45 mm. Estas cotas no acreditan holgura de RAM ni capacidad térmica para un procesador concreto. No se asigna año de lanzamiento si la ficha no lo acredita.

## Disipadores be quiet! Pure Rock y Noctua chromax.black

Cuatro variantes [Pure Rock 3 Black](https://www.bequiet.com/en-eur/products/pure-rock-3-black), [3 LX](https://www.bequiet.com/de-de/products/pure-rock-3-lx), [Pro 3 Black](https://www.bequiet.com/en-eu/products/pure-rock-pro-3-black) y [Pro 3 LX](https://www.bequiet.com/en-eu/products/pure-rock-pro-3-lx) se distinguen por referencia, ventiladores y altura: 154 mm para 3 y 155 mm para Pro 3. El [Pure Rock Slim 3 BK047](https://www.bequiet.com/en-eu/products/pure-rock-slim-3) mide 127 mm; sus zócalos Intel documentados son LGA1700 y LGA1851, no LGA1200. Se añaden los Noctua [NH-D12L chromax.black](https://www.noctua.at/en/products/nh-d12l-chromax-black/specifications) y [NH-U12A chromax.black](https://www.noctua.at/en/products/nh-u12a-chromax-black/specifications), con años comprobados en sus anuncios de [2024](https://www.noctua.at/en/news/noctua-presents-nh-d12l-chromax-black-cpu-cooler) y [2021](https://www.noctua.at/en/news/noctua-presents-chromax-line-nf-a12x25-fan-nh-u12a-cooler-and-heatsink-covers). No se infiere rendimiento térmico ni holgura de RAM a partir de la altura.

## Cajas Fractal Design Meshify C y Define C de cristal

Se amplían las variantes [Meshify C de panel sólido](https://www.fractal-design.com/products/cases/meshify-series/meshify-c/meshify-c/), [Meshify C TG claro](https://www.fractal-design.cn/app/uploads/2019/06/Meshify-C-TG_Product-Sheet_EN-0.46-MB.pdf#page=4), [Meshify C Mini Dark TG](https://www.fractal-design.cn/products/cases/meshify/meshify-c-mini-dark-tempered-glass/black/), [Define C TG](https://www.fractal-design.cn/products/cases/define/define-c-tempered-glass/black/) y [Define Mini C TG](https://www.fractal-design.cn/products/cases/define/define-mini-c-tempered-glass/black/). También se completa la Meshify C Dark TG ya publicada. La longitud de gráfica de 315 mm presupone un ventilador frontal instalado; un radiador frontal puede reducirla. Un radiador frontal de 360 mm aparece en las cajas ATX y no en las Mini. En las fichas que lo indican, el límite de altura de 40 mm para montaje superior afecta a elementos sobre la placa, no solo a la RAM. Los anclajes de disco combinados se comparten: 5 de 2,5 pulgadas o 3 de 2,5 y 2 de 3,5. Los años sin prueba de la variante exacta se dejan sin asignar.

## Fuentes Corsair RMx 2024 y be quiet! Pure Power 13 M

Las fuentes [Corsair RMx ATX 3.1 de 2024](https://www.corsair.com/es/es/explorer/diy-builder/power-supply-units/rmx-atx-31-psus-cable-compatibility/) incluyen 2, 3 y 4 cables PCIe 6+2 independientes en 750, 850 y 1000 W respectivamente. Son referencias EU, no las revisiones anteriores ni RMx SHIFT. La [Pure Power 13 M](https://www.bequiet.com/en/press/34050) se documenta en 550, 650, 750, 850 y 1000 W, con 2 o 4 terminales PCIe 6+2. No se contabilizan esos terminales como cables independientes cuando el número no está indicado en la ficha. Las dos series incorporan 12V-2x6 y las variantes añadidas miden 160 mm de fondo.

## SSD Samsung 860 QVO, Kingston A2000 y WD Blue SN550

Los [860 QVO de 1, 2 y 4 TB](https://download.semiconductor.samsung.com/resources/data-sheet/Samsung%20SSD%20860%20QVO%20Data%20Sheet_Rev1.pdf#page=6) son SATA de 2,5 pulgadas y [salieron en 2018](https://news.samsung.com/es/samsung-860-qvo-ssd-capacidad-de-almacenamiento-multi-terabyte-a-un-precio-accesible). Los [A2000 de 250 GB, 500 GB y 1 TB](https://www.kingston.com/datasheets/SA2000_es.pdf#page=2) son M.2 2280 NVMe PCIe 3.0 ×4, [de 2019](https://www.kingston.com/es/company/press/article/56615). En [WD Blue SN550](https://documents.sandisk.com/content/dam/asset-library/es_es/assets/public/western-digital/product/internal-drives/wd-blue-nvme-ssd/product-brief-wd-blue-sn550-nvme-ssd.pdf#page=2) se distingue el [lanzamiento de 2019](https://www.westerndigital.com/en-in/company/newsroom/press-releases/2019/2019-12-10-western-digitals-wd-blue-sn550-nvme-ssd-can-deliver-up-to-4x-the-speed-of-sata-ssd) de la [incorporación de 2 TB en 2020](https://www.westerndigital.com/es-la/company/newsroom/press-releases/2020/2020-11-09-western-digital-expands-flash-portfolio-for-scaling-data-centric-architectures). No se agrupan SSD SATA y NVMe que comparten tamaño de placa ni se infiere disponibilidad actual.

## Samsung 970 y Kingston KC600

Quedan representadas las cuatro capacidades de [970 EVO](https://images.samsung.com/is/content/samsung/p5/at/pdf/display_datenblaetter/Datenblatt_SSD_970_EVO.PDF#page=2), dos de [970 PRO](https://download.semiconductor.samsung.com/resources/data-sheet/Samsung_NVMe_SSD_970_PRO_Data_Sheet_Rev.1.0.pdf#page=6) y cuatro de [970 EVO Plus](https://download.semiconductor.samsung.com/resources/data-sheet/Samsung_NVMe_SSD_970_EVO_Plus_Data_Sheet_Rev.3.0_10129514071343.pdf#page=4). Los años se apoyan en los anuncios de [EVO y PRO](https://news.samsung.com/es/samsung-redefine-el-estandar-en-el-rendimiento-de-las-unidades-ssd-con-las-nuevas-970-pro-y-evo-tipo-nvme) (2018) y [EVO Plus](https://news.samsung.com/es/samsung-electronics-mejora-el-rendimiento-de-sus-memorias-ssd-nvme-con-970-evo-plus) (2019). Son unidades NVMe PCIe 3.0 en formato M.2 2280, no M.2 SATA.

La [ficha de Kingston](https://www.kingston.com/datasheets/KC600_es.pdf#page=2) enumera cuatro KC600 SATA de 2,5 pulgadas. El [anuncio de octubre de 2019](https://www.kingston.com/en/company/press/article/58609) confirma la salida de 256 y 512 GB y anuncia el resto sin dar fecha, por lo que 1024 y 2048 GB quedan sin año. No se incluyen los kits de actualización (misma unidad con accesorios) ni se presentan las variantes mSATA como compatibles con ranuras M.2.

## Almacenamiento NVMe compacto

Se añaden 17 referencias NVMe PCIe 4.0 en formato 2230 o 2242. Se documentan [Kingston NV3 M.2 2230](https://www.kingston.com/datasheets/snv3s_es.pdf#page=2), [WD_BLACK SN770M](https://documents.sandisk.com/content/dam/asset-library/en_us/assets/public/western-digital/product/internal-drives/wd-black-ssd/data-sheet-wd-black-sn770m-nvme-ssd.pdf#page=2), [Corsair MP600 MINI](https://www.corsair.com/es/es/p/data-storage/cssd-f1000gbmp600mn/mp600-mini-1tb-gen4-pcie-x4-nvme-m-2-2230-ssd-cssd-f1000gbmp600mn), [CORE MINI](https://www.corsair.com/es/es/explorer/diy-builder/storage/corsair-mp600-core-mini-everything-you-should-know/), [MICRO](https://www.corsair.com/es/es/explorer/diy-builder/storage/everything-you-need-to-know-about-the-corsair-mp600-micro/) y [Sabrent Rocket 2230](https://sabrent.com/products/sb-2130-1tb) y [Rocket Q4](https://sabrent.com/products/sb-213q-2tb). No se agrupan revisiones R2 con la original. El identificador de la ficha Kingston NV3 2230 de 1 TB se conserva y se corrige el SKU publicado a SNV3SM3/1T0.

## Radiadores AIO y cajas con posiciones publicadas

Se verifican seis referencias ARCTIC Liquid Freezer III a partir de sus fichas, por ejemplo [240 negra](https://www.arctic.de/en/Liquid-Freezer-III-240/ACFRE00134A), [280 negra](https://www.arctic.de/en/Liquid-Freezer-III-280/ACFRE00135A) y [360 A-RGB blanca](https://www.arctic.de/en/Liquid-Freezer-III-360-A-RGB-White/ACFRE00152A). Se añaden las posiciones documentadas de [Q300L](https://www.coolermaster.com/es-global/products/masterbox-q300l.html), [Pop Air](https://www.fractal-design.com/products/cases/pop-series/pop-air/pop-air-black-solid/), [4000D AIRFLOW](https://assets.corsair.com/image/upload/v1684779868/corsairmedia/sys_master/productcontent/WW_4000D_4000D_Airflow_QSG_AB.pdf#page=3) y [5000D AIRFLOW](https://assets.corsair.com/image/upload/corsairmedia/sys_master/productcontent/WW_5000D_5000D_Airflow_QSG_WEB_AA.pdf#page=3). En la 4000D, la posición superior de 280 mm requiere comprobar el perfil de la RAM. La 5000D no permite usar simultáneamente radiadores de 360 mm en frontal y bandeja lateral. La compatibilidad nominal no confirma que un radiador concreto con sus ventiladores quepa.

## Variantes GeForce GTX serie 10

Se documentan trece gráficas Gigabyte y MSI. Las [Gigabyte GTX 1050 OC Low Profile 2G](https://www.gigabyte.com/Graphics-Card/GV-N1050OC-2GL/sp) y [1050 Ti OC Low Profile 4G](https://www.gigabyte.com/Graphics-Card/GV-N105TOC-4GL/sp) miden 167 mm de largo y no requieren alimentación auxiliar; la [MSI GTX 1050 Ti GAMING X 4G](https://www.msi.com/Graphics-Card/GeForce-GTX-1050-Ti-GAMING-X-4G/Specification) sí utiliza seis pines. Las tres revisiones de la Gigabyte 1050 Ti OC 4G se muestran juntas porque [su ficha de fábrica](https://www.gigabyte.com/uk/Graphics-Card/GV-N105TOC-4GD-rev-10-rev11-rev12/sp) especifica esas tres para la misma tarjeta. El perfil bajo no garantiza que la unidad de segunda mano incluya la pletina necesaria.

Las [MSI 1060 AERO ITX 3G OC](https://www.msi.com/Graphics-Card/GeForce-GTX-1060-AERO-ITX-3G-OC/Specification) y [6G OC](https://www.msi.com/Graphics-Card/GeForce-GTX-1060-AERO-ITX-6G-OC/Specification) tienen dimensiones iguales pero son modelos distintos. La [MSI GTX 1080 GAMING X 8G](https://www.msi.com/Graphics-Card/GeForce-GTX-1080-GAMING-X-8G/Specification) requiere ocho más seis pines; la [MSI GTX 1080 Ti GAMING X 11G](https://www.msi.com/Graphics-Card/geforce-gtx-1080-ti-gaming-x-11g/Specification), dos de ocho. No se utilizan como ofertas de segunda mano ni se presume que sigan a la venta.

## Variantes GeForce GTX 1650 y GTX 1660

Diez tarjetas de ASUS, Gigabyte y MSI identificadas por modelo y, si consta, revisión exacta. La Gigabyte `GV-N1656OC-4GD` [rev. 1.0](https://www.gigabyte.com/es/Graphics-Card/GV-N1656OC-4GD-rev-10/sp) no requiere cable auxiliar; las [rev. 2.0](https://www.gigabyte.com/es/Graphics-Card/GV-N1656OC-4GD-rev-20/sp) y [rev. 3.0](https://www.gigabyte.com/eu/Graphics-Card/GV-N1656OC-4GD-rev-30/sp) requieren seis pines y la [rev. 4.0](https://www.gigabyte.com/es/Graphics-Card/GV-N1656OC-4GD-rev-40/sp) ocho. Aunque todas recomiendan 300 W y tienen 4 GB GDDR6, también cambian las dimensiones. Verifica la revisión impresa en la tarjeta si compras de segunda mano. No se asigna a una variante el año de lanzamiento del chip ni se deduce el conector si el fabricante lo omite.

## Variantes Radeon RDNA 2

Se añaden once modelos concretos de Sapphire, PowerColor, Gigabyte y XFX, con geometría, conector y potencia de fuente por SKU. Se distingue el [mínimo de 650 W de XFX y su recomendación de 750 W](https://helpdesk.xfxforce.com/shop/xfx-speedster-swft309-amd-radeon-tm-rx-6700xt-core-gaming-graphics-card-with-12gb-gddr6-hdmi-3xdp-amd-rdna-tm-2-) y no se confunden conectores de modelos distintos. La [PowerColor Fighter RX 6700 XT](https://www.powercolor.com/product-detail69.htm) usa un conector de ocho pines y uno de seis, mientras la XFX SWFT 309 RX 6700 XT usa dos de ocho. Las entradas genéricas de GPU siguen siendo informativas.

## Kits DDR5 Flare X5 y Vengeance

Las fichas G.Skill distinguen [1 × 16 GB CL36](https://www.gskill.com/specification/165/396/1770272894/F5-6000J3636F16GX1-FX5-Specification), [2 × 16 GB CL32](https://www.gskill.com/specification/165/396/1661410273/F5-6000J3238F16GX2-FX5-Specification), [2 × 16 GB CL30 GH2](https://www.gskill.com/specification/165/396/1765260340/F5-6000J3038F16GH2-FX5-Specification) y [2 × 32 GB CL36](https://www.gskill.com/specification/165/396/1730883223/F5-6000J3636F32GX2-FX5-Specification). G.Skill excluye explícitamente Intel Core Ultra 100/200 y chipsets de la serie 800 de la referencia GH2, no de toda la familia. Añadimos detalle al Flare X5 CL36 de 32 GB ya existente y al Corsair DDR5 Vengeance CL30 de 32 GB; [Corsair documenta 35 mm](https://help.corsair.com/hc/es/articles/34381966388881-RAM-Dimensiones-del-M%C3%B3dulo-de-Memoria) para Vengeance DDR5 CMK. El perfil publicado no garantiza esa velocidad en cualquier placa.

## Lote de memoria Kingston FURY

Se añaden nueve kits de sobremesa DDR4 y DDR5 con ficha del SKU, no de la familia genérica. Ejemplos: [FURY Beast 128 GB DDR4 en cuatro módulos](https://www.kingston.com/datasheets/KF432C16BBK4_128.pdf), [FURY Beast 128 GB DDR5 en cuatro módulos](https://www.kingston.com/datasheets/KF556C40BBK4-128.pdf), [FURY Renegade 96 GB DDR5](https://www.kingston.com/datasheets/KF560C32RSK2-96.pdf) y [FURY Beast RGB 32 GB DDR5](https://www.kingston.com/datasheets/KF560C30BBEAK2-32.pdf). Quedan documentadas seis placas para la comprobación de ranuras, mediante sus fichas oficiales.

## Lote de SSD SATA

Se añaden 27 SKU de 2,5 pulgadas y 10 M.2 SATA. Se contrastaron las tablas de variantes de [Samsung 870 EVO](https://download.semiconductor.samsung.com/resources/data-sheet/Samsung_SSD_870_EVO_Data_Sheet_Rev1.1_230509_10129505081200.pdf#page=4), [870 QVO](https://semiconductor.samsung.com/resources/data-sheet/Samsung_SSD_870_QVO_Data_Sheet_Rev1.1.pdf#page=6), [860 EVO 2,5 pulgadas](https://download.semiconductor.samsung.com/resources/data-sheet/Samsung_SSD_860_EVO_Data_Sheet_Rev1.pdf#page=6) y [860 EVO M.2](https://download.semiconductor.samsung.com/resources/data-sheet/Samsung_SSD_860_EVO_M2_Data_Sheet_Rev1.pdf#page=6), [Kingston A400](https://www.kingston.com/datasheets/sa400s37_es.pdf#page=2), [WD Blue SA510](https://documents.sandisk.com/content/dam/asset-library/en_us/assets/public/western-digital/product/internal-drives/wd-blue-ssd/product-brief-wd-blue-sa510-sata-ssd.pdf#page=2), [Crucial MX500](https://content.crucial.com/content/dam/crucial/ssd-products/mx500/flyer/crucial-mx500-ssd-productflyer-es_es.pdf#page=2) y [BX500](https://eu.crucial.com/content/dam/crucial/ssd-products/bx500/flyer/b2c/crucial-bx500-b2c-product-flyer-en.pdf#page=2). No se mezclan las variantes aunque compartan marca, familia y capacidad.

## Fuentes Corsair CX y CX-M de referencia europea

Se cotejan las tablas de cableado de [CX550](https://www.corsair.com/es/es/p/psu/cp-9020277-eu/cx-series-cx550-550-watt-80-plus-bronze-atx-power-supply-eu-cp-9020277-eu), [CX650](https://www.corsair.com/es/es/p/psu/cp-9020278-eu/cx-series-cx650-650-watt-80-plus-bronze-atx-power-supply-eu-cp-9020278-eu), [CX750](https://www.corsair.com/es/es/p/psu/cp-9020279-eu/cx-series-cx750-750-watt-80-plus-bronze-atx-power-supply-eu-cp-9020279-eu), [CX650M](https://www.corsair.com/es/es/p/psu/cp-9020221-eu/cx-m-series-cx650m-650-watt-80-plus-bronze-semi-modular-atx-psu-eu-cp-9020221-eu) y [CX750M](https://www.corsair.com/es/es/p/psu/cp-9020222-eu/cx-m-series-cx750m-750-watt-80-plus-bronze-semi-modular-atx-psu-eu-cp-9020222-eu). La CX650 y la CX650M documentadas traen un cable con dos terminales, no dos cables. CX750 y CX750M traen dos cables pero tres y cuatro terminales, respectivamente. La comparación enseña ambas cifras cuando constan y no sustituye el cableado indicado por el fabricante de la gráfica.

## Cajas y fuentes compactas

Se añaden la [Cooler Master MasterBox NR200 original](https://www.coolermaster.com/es-global/products/masterbox-nr200.html) y las [Corsair SF750/SF850/SF1000 Platinum ATX 3.1](https://www.corsair.com/es/es/explorer/diy-builder/power-supply-units/sf750sf850sf1000-platinum-atx-31-everything-you-need-to-know/) en referencias europeas. La NR200P V2 es una caja distinta y sigue siendo informativa. Los límites de la NR200 corresponden al montaje horizontal de fábrica; no se promete encaje con radiadores, cables o montaje vertical. El número de cables PCIe se refiere a cables independientes, no terminales. Se documenta altura y grosor en ocho gráficas de ASUS, MSI, Gigabyte y Sapphire. Por ejemplo, la [Sapphire PULSE Radeon RX 9070 XT](https://www.sapphiretech.com/en/consumer/pulse-radeon-rx-9070-xt-16g-gddr6) mide 320 mm de largo pero 61,6 mm de grosor, que supera el límite de 60 mm de la NR200.

## Primer lote seleccionable de placas Mini-ITX

Se incorpora soporte para la [ASRock X570 Phantom Gaming-ITX/TB3](https://pg.asrock.com/mb/AMD/X570%20Phantom%20Gaming-ITXTB3/), antes informativa, y tres variantes AM5: [ASUS ROG STRIX B650E-I GAMING WIFI](https://rog.asus.com/es/motherboards/rog-strix/rog-strix-b650e-i-gaming-wifi-model/spec/), [MSI MPG B650I EDGE WIFI](https://www.msi.com/Motherboard/MPG-B650I-EDGE-WIFI/Specification) y [ASRock B650E PG-ITX WiFi](https://pg.asrock.com/MB/AMD/B650E%20PG-ITX%20WiFi/index.es.asp). Las longitudes de M.2 y el número de puertos SATA se verifican modelo a modelo. La presencia de una ranura M.2 no garantiza su velocidad con todas las CPU o configuraciones PCIe.

## Lote de cajas Pure Base y refrigeración compacta

Se documentan cinco variantes be quiet! de las familias [500DX](https://www.bequiet.com/es/lp/purebase500dx), [500 FX](https://www.bequiet.com/es/lp/anniversary01) y 501 DX ([negra](https://www.bequiet.com/en-eu/products/pure-base-501-dx-black), [blanca](https://www.bequiet.com/en-uk/products/pure-base-501-dx-white)). Los límites de la fuente en el selector corresponden al montaje sin ventilador inferior; la ficha muestra también el límite si se instala. Un radiador frontal u otros accesorios pueden alterar las holguras.

Se añaden seis variantes Noctua a partir de sus fichas de especificaciones y de los anuncios de [2020 (NH-D15S y NH-U9S negros)](https://www.noctua.at/en/news/noctua-expands-chromax-black-line-of-cpu-coolers), [2021 (NH-L9i-17xx)](https://www.noctua.at/en/news/noctua-introduces-nh-l9i-low-profile-cpu-coolers-for-lga1700-and-na-fd1-fan-duct) y [2023 (NH-D9L y NH-L9x65 negros)](https://www.noctua.at/en/news/noctua-presents-chromax-black-versions-of-nh-d9l-and-nh-l9x65). El soporte publicado no garantiza que unidades antiguas de segunda mano incluyan el kit actualizado ni que un disipador de perfil bajo sea suficiente para cualquier procesador.

## Radiadores en cajas Mini-ITX

Las [Fractal Mood gris](https://www.fractal-design.com/products/cases/mood-series/mood/mood-light-gray/) y [negra](https://www.fractal-design.com/products/cases/mood-series/mood/mood-black/) admiten un [radiador frontal](https://support.fractal-design.com/support/solutions/articles/4000207810-mood-aio-compatibility) de hasta 328 × 148 mm; el conjunto con ventiladores no puede superar 67 mm de grosor si el radiador mide más de 178 mm. En la [Lian Li A4-H2O X5 negra](https://lian-li.com/product/a4h2o/) se documenta el radiador superior de clase 240 mm con 55 mm de grosor máximo entre ventiladores y radiador. No se asigna un grosor en mm a sus tres ranuras. Las cotas totales de los ARCTIC [240](https://support.arctic.de/products/liquid-freezer-iii-240/techdocs/Liquid%20Freezer%20III%20240%20-%202D%20Drawing.pdf#page=2) y [280](https://support.arctic.de/products/liquid-freezer-iii-280/techdocs/Liquid%20Freezer%20III%20280%20-%202D%20Drawing.pdf#page=2) provienen de los planos de conjunto, sin sumar por separado las cotas nominales de radiador y ventiladores.

Se añaden [MasterLiquid 240 Atmos](https://www.coolermaster.com/es-global/products/masterliquid-240-atmos.html), [Atmos II 240 negra y blanca](https://www.coolermaster.com/es-global/products/masterliquid-atmos-ii-series.html) y tres variantes [NZXT Kraken 240 de 2023](https://support.nzxt.com/hc/es-es/articles/47207322896923-Especificaciones-de-Kraken-2023). Si solo constan las cotas por separado, se muestra la suma nominal y se mantiene el aviso de comprobar tornillos, salientes, bomba y tubos. No se toma la altura de la bomba como grosor del radiador.

## RAM bajo el disipador de aire

El [NH-L12Sx77](https://www.noctua.at/en/products/nh-l12sx77/features) admite 44 mm de RAM en el modo de serie (77 mm de altura) y 56 mm con el ventilador encima (93 mm según la [ficha de medidas](https://www.noctua.at/en/products/nh-l12sx77/specifications)). Para el [NH-D15 G2](https://www.noctua.at/en/support/faqs/how-can-i-ensure-both-case-and-ram-compatibility-with-my-nh-d15), se comprueban 32 mm de RAM con ambos ventiladores de serie y 59 mm sin el frontal; en ambos casos la altura es de 168 mm. No se evalúan aquí ventiladores de recambio o desplazamientos a medida. Las holguras de caja que se muestran en el resumen corresponden al montaje de serie. Un ajuste documentado queda como aviso, no como compatibilidad confirmada. La altura del [kit Corsair CMT32GX5M2B6000Z30](https://www.corsair.com/ww/es/p/memory/cmt32gx5m2b6000z30/dominator-platinum-rgb-32gb-2x16gb-ddr5-dram-6000mt-s-c30-amd-expo-memory-kit-cmt32gx5m2b6000z30) se verifica con la [tabla de dimensiones DDR5 de Corsair](https://help.corsair.com/hc/es/articles/34381966388881-RAM-Dimensiones-del-M%C3%B3dulo-de-Memoria).

## Búsqueda y enlaces de ficha

El buscador favorece la referencia exacta, también si se escribe sin guiones o espacios (por ejemplo `mzv9p2t0bw`), y después compara los nombres. Los filtros y el orden explícito se mantienen. Un enlace `?pieza=<id>#catalogo-real` abre la ficha documentada en esa instancia sin cambiar la selección del usuario. Mantén estables los IDs ya publicados.

## Filtro según el montaje

Elige **Sin conflictos ni avisos** para mostrar solo fichas seleccionables que pasan las reglas de la categoría de forma aislada. **Sin conflictos (con avisos)** mantiene las fichas con comprobaciones pendientes, pero oculta los conflictos detectados y las fichas solo informativas. El cálculo quita temporalmente la pieza del mismo tipo y prueba la alternativa, sin cambiar tu selección ni confundir conflictos que ya afectan a otras categorías. Por ejemplo, una gráfica de dos conectores de ocho pines no aparece si el número de cables de la fuente no está documentado. Elige el modo que permite avisos para consultar esos datos, o **Todas las fichas** para incluir también incompatibles e informativas. La comprobación no reemplaza BIOS/QVL, límites del ensamblador ni la revisión física.

## Principios de incorporación

1. Una ficha por modelo y referencia verificables. Las fichas de chip se distinguen de las tarjetas de ensamblador y no se usan para cotejar precios.
2. Una ficha informativa puede aparecer en el buscador aunque todavía no pueda añadirse al montaje. No rellenar medidas o conectores con valores estimados.
3. Al incorporar un fabricante, revisar primero el índice oficial de la familia, añadir las variantes rastreables y volver a generar los recuentos. Registrar qué familias faltan en lugar de etiquetar la cobertura como completa.
4. No mezclar precios, stock comercial ni enlaces afiliados con especificaciones. El catálogo no depende de la negociación con idealo.
