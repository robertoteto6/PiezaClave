# Correcciones confirmadas de auditoría del catálogo (2027-01-01)

Base exacta: `dd00d4e9f6ac59850f72606a0dc9dac003438f56`, árbol reconstruido y contrastado con GitHub (248/248 blobs).
No es certificación integral del catálogo, el comparador de precios ni el visor 3D.

## Evidencias y alcance

- [Registro de correcciones](catalog-audit-corrections-2027-01-01.json): identidad y referencia cuando constan, campo, valor anterior y posterior, enlace a la ficha/manual del fabricante y motivo; `auditRow` refiere a la fila histórica contrastada (PR #505/#509/#510/#511/#513, corte 72). Los registros sin auditRow corresponden a incidencias preexistentes y altas contrastadas separadamente (#529/#530/#531/#535) o campos nuevos de seguridad.
- Se actualizaron **169 de 171 errores factuales** del universo histórico. Los dos L2 contradictorios siguen pendientes.
- Se conservaron los FPS, precios, fotos, identificadores y EAN existentes. No se toca el trabajo de benchmarks #539. Los cambios de MPN se apoyan en la identidad comercial oficial; no implican validación comercial de los EAN existentes.
- Pyrite no prueba cifrado de datos en reposo: el protocolo se mantiene en `spec.securityProtocol`; se elimina la afirmación de cifrado no acreditada. No se presume que el dispositivo carezca de cifrado.
- Ranuras PCIe físicas x16 no son enlaces eléctricos x16. Los límites de M.2 siguen sujetos a CPU, BIOS y recursos compartidos; las correcciones no certifican todas las combinaciones.
- El motor distingue potencia total de la fuente y potencia del cable de 16 pines cuando el fabricante publica un requisito explícito. Para RTX 4080 FE admite cable nativo >=450 W o tres cables independientes con adaptador original. Sin evidencia suficiente devuelve aviso, no compatibilidad verificada. La Antec CSK750DC EC exacta tiene cable de 300 W y dos cables 6+2 (cuatro terminales): no satisface ninguna alternativa. Sharkoon Rebel P20 SFX 1000 tiene un cable 6+2 con dos terminales. Corsair RM850e blanca incorpora un conjunto directo y un adaptador con dos terminales: dos conjuntos, no tres cables independientes.
- Lian Li descarta expresamente RS1000G/RS1200G con LANCOOL 207 y 207 Digital ([ficha oficial](https://lian-li.com/product/rs/)): se bloquea la combinación de las cuatro variantes de fuente y las tres fichas de caja existentes, aunque las longitudes nominales sean compatibles.
- Las dimensiones exteriores corregidas deben transferirse a quien mantiene geometrías del visor antes de integrarlas allí; no se modifican ramas ni activos 3D.

## Pendientes expresamente no aplicados

- `intel-core-i5-14600` · `cacheL2Mb`: ARK actual indica 20 MB; algunos documentos Intel antiguos indican 11.5 MB. Priorizar SKU actual y anotar conflicto. ([fuente](https://www.intel.com/content/www/us/en/products/sku/236845/intel-core-i5-processor-14600-24m-cache-up-to-5-20-ghz/specifications.html)).
- `intel-core-i5-14600t` · `cacheL2Mb`: ARK actual indica 20 MB; algunos documentos Intel antiguos indican 11.5 MB. Priorizar SKU actual y anotar conflicto. ([fuente](https://www.intel.com/content/www/us/en/products/sku/236782/intel-core-i5-processor-14600t-24m-cache-up-to-5-10-ghz/specifications.html)).
- `phanteks-xt-view-matrix-black` · `spec.forms`: E-ATX hasta 280 mm requiere ancho de placa verificable; motor solo conoce formato, evitar falsos positivos. ([fuente](https://phanteks.com/product/xt-view-matrix-black/)).
- `corsair-3500x-argb-black` · `spec.forms`: E-ATX solo hasta 277mm; motor no comprueba anchura de placa. ([fuente](https://www.corsair.com/ww/en/p/pc-cases/cc-9011278-ww/3500x-argb-mid-tower-pc-case-cc-9011278-ww)).
- Las cuatro integraciones de campos ignorados por duplicación Kingston y correcciones condicionadas (fuentes con cableado por lote, límites de cajas con radiadores/ventiladores, E-ATX con ancho limitado, etc.) requieren tratamiento separado. No se aplican extrapolaciones inseguras ni se convierten datos desconocidos en certezas.
- Queda pendiente verificar los EAN de ASUS Noctua y Corsair 3500X blanca contra documento oficial con referencia exacta; no se modifican precios ni enlaces de afiliación.
- El resto de campos de auditoría aún no contrastados individualmente, conflictos entre fuentes y casos ambiguos no se consideran validados con este cambio.

- PG-1000G: laboratorio Cybenetics identifica cinco terminales en tres cables, pero las fichas del fabricante y las revisiones de cableado no son inequívocas. Se corrige longitud; conteo de terminales pendiente hasta identificar versión exacta.

## Continuación cortes 73–74 (1 de enero)

Base de esta continuación: `d1967525bfc13d03d8aa2ac2c62d55fd3fcecb32`. La primera serie (PR #540) ya está en main. Se corrigen otros diez campos históricos vigentes:

- Crucial P510 2 TB `CT2000P510SSD8` y `CT2000P510SSD5` (con disipador): lectura aleatoria 1.400.000 IOPS en lugar de 1.500.000; escritura 1.500.000 sin cambio. No se toca 1 TB. [Folleto Micron, p. 2](https://gzhls.at/blob/ldb/a/1/3/0/6ca22d33de5b59f7237b8bc3efee6608f823.pdf#page=2) y [copia alemana](https://m.media-amazon.com/images/I/71nQmJ0Yn8L.pdf#page=2).
- Pentium Gold G6505, G6505T, G6605, G6500, G6500T, G6600, G5600T y G5620: UHD Graphics 630 en lugar de 610 según ARK de cada SKU (enlaces en el registro JSON). Ocho campos efectivos y sus ocho duplicados documentales `igpuModel` de la capa 2026-12-29; no cambian frecuencias, identificadores ni otras variantes con UHD 610. El registro contiene 260 cambios efectivos acumulados; los duplicados documentales se documentan aparte y no se suman como nuevos errores históricos.
- Ryzen 8500G: la ficha oficial actual [ES](https://www.amd.com/es/products/processors/desktops/ryzen/8000-series/amd-ryzen-5-8500g.html) / [EN](https://www.amd.com/en/products/processors/desktops/ryzen/8000-series/amd-ryzen-5-8500g.html) anuncia DDR5 96 GB y LPDDR5 64 GB, aunque describe AM5/UDIMM y dos SKU tray. El modelo PRO tiene ficha distinta. No se altera el máximo 256 GB hasta resolver la discrepancia. Tampoco se inferirá ECC de la ausencia del campo en ARK ni se interpretarán carriles PCIe totales de AMD como utilizables.
- En conjunto quedan 181 errores históricos detectados, 169 corregidos en main, 10 preparados aquí y dos L2 Intel pendientes. La discrepancia 8500G no se cuenta como error inequívoco. Auditoría independiente de benchmarks #541, sin tocar su código ni datos.

## Continuación corte 75 (1 de enero)

Ocho errores adicionales, constatados en las fichas Intel ARK exactas (enlaces por fila en JSON): G5905/G5905T tienen 4 MB de caché compartida y no 2; G5905T/G5900T/G5900E/G5900TE tienen 1000 MHz gráficos máximos y no 1050; G5900E/TE soportan DDR4-2400 y no DDR4-2666. Se corrigen cuatro duplicados documentales de velocidad de memoria en la capa histórica, sin contarlos como errores nuevos. Sin cambios en los SKU no T de escritorio que sí alcanzan 1050 MHz. La frecuencia base se conserva como valor histórico de boost en procesadores sin Turbo Boost (no certifica turbo).

Totales: 189 errores históricos detectados, 169 corregidos en main, 18 en esta PR y dos L2 pendientes. Registro acumulado 268 cambios efectivos. No se toca main, producción, precios ni benchmarks.

## Continuación corte 76 (1 de enero)

Threadripper 3990X: [especificaciones AMD exactas](https://www.amd.com/en/support/downloads/drivers.html/processors/ryzen-threadripper/ryzen-threadripper-3000-series/amd-ryzen-threadripper-3990x.html) distinguen 64 carriles nativos totales, 56 utilizables y 16 adicionales utilizables procedentes de TRX40. Se corrige el campo de CPU de 88 (plataforma) a 64; no implica que 64 sean utilizables. Las fichas actuales 3960X y 3970X omiten el número de carriles nativos; el anuncio de 2019 especifica 88 totales/72 utilizables de CPU + chipset, por lo que conservamos la ambigüedad documentada y no extrapolamos. Threadripper PRO 7000/9000 tiene 148 totales, 144 utilizables y 128 Gen5: el escalar 128 indica Gen5, no el total; requiere aclaración del esquema, no un cambio numérico sin contexto. Los límites de RAM de TRX50/WRX90 son de plataforma, no de cualquier placa.

Total: 190 errores históricos detectados, 169 corregidos en main, 19 preparados en esta rama, dos L2 pendientes. 269 entradas efectivas acumuladas. No se toca main ni producción.

## Continuación corte 77 (1 de enero)

Tres frecuencias base AMD PRO confirmadas tanto por la ficha exacta como por el anuncio de lanzamiento: Ryzen 5 PRO 7645, 3.7 → 3.8 GHz; Ryzen 5 PRO 4650GE, 3.1 → 3.3 GHz; Ryzen 3 PRO 4350GE, 3.2 → 3.5 GHz. Sin alterar el boost ni las variantes G no GE. En 33 Intel Alder/Raptor Lake, ECC depende de placa, chipset y memoria compatibles; las fichas AMD antiguas que omiten ECC o carriles totales no acreditan el dato por sí solas.

Total: 193 errores históricos detectados, 169 corregidos en main, 22 preparados aquí, dos L2 pendientes. 272 entradas efectivas acumuladas. No se toca main, producción ni benchmarks.

## Continuación corte 78 (1 de enero)

AMD Ryzen AI 400 de escritorio: las seis fichas 435G/GE, 440G/GE y 450G/GE no PRO declaran ECC sí, condicionado al soporte de la placa; antes afirmaban false. Las cuatro fichas 435G/GE, incluidas las PRO, declaran 14 carriles PCIe nativos/10 utilizables, no 16; las 440/450 mantienen 16/12. Las fichas exactas en EN y ES coinciden. El registro recoge cada fuente y distingue DDR5 ECC de sistema de on-die ECC. No modificar compatibilidad sin validar placa.

Core Ultra 9 285KF: no se encuentra SKU exacto en [listado oficial](https://www.intel.com/content/www/us/en/products/details/processors/core-ultra/series-2/products.html) ni en [documentación de lanzamiento](https://download.intel.com/newsroom/2024/client-computing/Intel-Core-Ultra-200S-Series-Presentation.pdf#page=10). El 285K sí existe. Se bloquean 16 campos en el registro de auditoría por identidad sin acreditar, no se declara que el SKU nunca se fabricó; pendiente comprobar referencia comercial y decidir su retirada del selector. No se extrapolan especificaciones del 285K.

Total: 203 errores históricos detectados, 169 corregidos en main, 32 preparados aquí y dos L2 pendientes. 282 entradas efectivas acumuladas. No se toca main, producción ni benchmarks.

## Continuación corte 79 (1 de enero)

Contraste de 58 Xeon W, 53 fichas ARK exactas y comparación oficial de los cinco W-3300. 13 errores: W3-2423/2425/2435/2525/2535 tienen DDR5-4400, no DDR5-4800; W-2223 DDR4-2666, no 2933; W-2102/2104 DDR4-2400, no 2666. W-3223 caché 16,5 en vez de 11 MB; W-2102 caché 8,25 en vez de 5,5 MB y base 2,9 en vez de 2,2 GHz; W-2175 base 2,5 en vez de 2,9 GHz; W-3375 base 2,5 en vez de 2,7 GHz. Se corrigen seis duplicados de velocidad en la capa documental 2026-12-29; no se suman como errores nuevos. Se mantiene la identidad y no se cambia el motor de compatibilidad; los máximos requieren DIMM, topología y placa compatibles. ECC se confirma condicionado para los 58; W-2400/2500=64 carriles, W-3400/3500=112, Gen5, DDR5 ECC RDIMM; W-2200/2100=48 carriles Gen3, W-3200=64 Gen3, W-3300=64 Gen4.

Dos discrepancias oficiales quedan pendientes: ARK W3-2423 actual muestra 120 W base y 144 W turbo, mientras la [guía de lanzamiento](https://cdrdv2-public.intel.com/751438/Intel%20Xeon_W-3400_and_Xeon_W-2400_QuickRefGuide.pdf#page=3) indica 110 W base, sin MTP; evitar certificar los 132 W de la capa histórica. W-2175 ARK muestra 19 MB en tabla y 19,25 MB en el título; [folleto Intel p.6](https://www.mouser.com/pdfdocs/ultimate-workstation-performance-product-brief.pdf#page=6) indica 19,25 MB. No se degrada ese valor. Las demás cifras inequívocas tienen enlace exacto por fila. No se confirma L2 calculado sin evidencia documental.

Total: 216 errores históricos detectados, 169 corregidos en main, 45 preparados aquí y dos L2 pendientes. 301 entradas acumuladas, 295 efectivas y seis duplicados exclusivamente documentales (la carga diferida no sirve esos campos para estos Xeon). No se toca main, producción ni benchmarks.

## Continuación corte 80 (1 de enero)

Tras fusionarse #540 y #542, main contiene 214 de 216 errores históricos corregidos. Este lote contrasta 30 fichas Intel exactas W-1200/W-1300 y E-2300: 511 campos, 133 confirmados, 369 condicionados, seis parciales y tres errores. W-1390T tiene máximo gráfico 1200 MHz (no 1300); W-1250TE y W-1270TE 1150 MHz (no 1200). No se altera la frecuencia de los modelos E o sin sufijo. Las seis nomenclaturas UHD 630/P630 de las variantes embebidas quedan parciales; no se extrapola identidad de gráficos. PCIe CPU W-1200 Gen3 x16 y W-1300/E-2300 Gen4 x20, ECC condicionado a placa y memoria. No se acredita caché L2 por cálculo.

Total histórico: 219 errores, 214 ya corregidos en main, tres preparados aquí y dos L2 sin resolver. Registro acumulado 304 entradas, 298 efectivas y seis exclusivamente documentales. No se modifican benchmarks, motor de compatibilidad ni producción.

## Continuación corte 81 (1 de enero)

Contraste de 42 SKU Intel (23 Xeon E-2100/E-2200, 19 Core Rocket Lake-S). 455 campos: 124 confirmados, 327 condicionados, cuatro errores. E-2134 base 3,5 GHz, no 3,4; E-2144G 3,6 GHz, no 3,5: ARK exactas y [folleto Intel de lanzamiento](https://www.intel.com/content/dam/www/public/us/en/documents/product-briefs/xeon-e-2100-processor-brief.pdf#page=5) coinciden. i5-11400T base 1,3 GHz, no 1,9, y máximo gráfico 1200 MHz, no 1300, confirmados por ficha y [comparación exacta Intel](https://www.intel.com/content/www/us/en/products/compare.html?productIds=213805%2C212273%2C212270); no extrapolar de la versión sin T. Los Xeon E-2100/E-2200 declaran 16 enlaces CPU Gen3, ECC sujeto a placa/DIMM y 128 GB con BIOS compatible. Los modelos sin G se contrastan con tabla oficial explícita de gráficos no disponibles; no por omisión de ARK. E-2104G no tiene turbo, 3,2 GHz base conservada como convención. Core Rocket Lake-S con ECC no declarado afirmativo; los SKU contrastados indican No explícito cuando el campo existe. 20 carriles Gen4 según SKU. No se convierte Tcase en Tjunction ni se calcula caché L2.

Total histórico 223 errores: 214 corregidos en main, siete preparados en #545 y dos L2 pendientes. Registro 308 entradas, 302 efectivas y seis exclusivamente documentales. No se modifica la rama main ni producción.

## Continuación corte 82 (2 de enero)

Contraste de 41 SKU Comet Lake-S y versiones embebidas exactas, 267 campos: 60 confirmados, 191 condicionados, 16 errores. Diez Core i3 (10100/F/T, 10105/F/T, 10300/T, 10305 y 10320) declaran explícitamente ECC no en ARK, no true. No extrapolar a otras generaciones. Core i9-10900TE base 1,8 GHz, no 1,9; i3-10100E base 3,2, no 3,6; i3-10100TE base 2,3, no 3,0. Core i7-10700E/TE iGPU máximo 1150 MHz, no 1200; i5-10505 1200 MHz, no 1150. Intel ARK individual conservado en registro. No se toca boost del 10900TE o 10700TE pese a discrepancia entre título y tabla ARK, ni se afirma L2 calculada. PCIe CPU Gen3 x16 y DDR4, no sumar chipset ni inferir ECC por familia.

Total histórico 239 errores: 214 corregidos en main, 23 preparados incluyendo los 7 ya en #545 y 16 de este lote; dos L2 pendientes. Registro 324 entradas (318 efectivas y seis documentales). No se modifica main ni producción.

## Continuación corte 83 (2 de enero)

614 campos de 157 identidades (incluyen 120 campos unlocked contrastados mediante nomenclatura oficial Intel, 60 fichas Core Coffee/Kaby Lake nuevas, 43 Pentium/Celeron examinadas). 87 confirmados, 516 condicionados, 11 errores. Las seis variantes Celeron G4930T/G4950/G4930/G4900/G4920/G4900T admiten ECC según ARK exacto, sujeto a chipset/placa/DIMM; no se certifica el montaje. Pentium Gold G5500, G5500T y G5600 incorporan UHD 630, no 610; G5500T máxima gráfica 1050 MHz no 1100, G4930T 1000 no1050; no altera variantes no T. Fuentes exactas por fila. No certificar L2 por cálculo, capacidades antiguas de almacenamiento ni precio RCP como lanzamiento. Desbloqueo del multiplicador se contrasta con [la nomenclatura oficial](https://www.intel.com/content/www/us/en/support/articles/000098127/processors.html); depende de plataforma, no garantiza overclock. No sumar carriles del chipset a los de CPU.

Total 250 errores históricos: 214 corregidos en main, 34 en esta rama (incluyen 11 de este corte), dos L2 pendientes. Registro 335 entradas (329 efectivas y seis documentales). No se toca main, producción ni benchmarks.

## Continuación corte 84 (2 de enero)

773 campos de 73 identidades Ryzen canónicas, 410 confirmados, 359 condicionados y 4 errores. Fichas oficiales AMD SKU exacto: Ryzen 5 5500 Tjmax 90°C, no 95°C; Ryzen 3 3200G y Ryzen 5 3400G memoria JEDEC hasta DDR4-2933, no DDR4-3200; Ryzen 5 3400G tiene 20 carriles nativos totales, 16 utilizables, no 16 totales. No imputar carriles utilizables a todos los dispositivos, ni inferir el total a partir de ancho x8/x16 cuando la ficha antigua solo indica enlace gráfico. La tabla de 3400G además condiciona la velocidad por cantidad/rango de DIMM. La especificación del 3200G declara hasta 2933 MT/s; no equivale a frecuencia máxima mediante XMP.

Se mantiene el desbloqueo manual false de 7800X3D, 7900X3D y 7950X3D: [guía AMD 7000X3D](https://www.amd.com/content/dam/amd/en/documents/partner-hub/ryzen/amd-ryzen-7000x3d-series-gaming-processor-how-to-sell-guide-generational.pdf#page=1) limita a PBO/Curve Optimizer. El 8500G dispone de PBO únicamente según [guía AMD 8000G](https://www.amd.com/content/dam/amd/en/documents/partner-hub/ryzen/amd-ryzen-8000g-quick-reference-guide-competitive.pdf#page=1), a diferencia de 8600G/8700G. No extrapolar la leyenda general de Ryzen Master a variantes concretas. AMD-V se verifica por lista explícita de extensiones. Ryzen 1600 original no se contrasta con variante AF; falta acreditación documental exacta. Para 5800X3D y 5700X3D se conserva el estado existente, no se toma la omisión en ficha como prueba nueva.

Total histórico 254 errores, 214 corregidos en main, 38 preparados en esta rama, dos L2 pendientes. Registro 339 entradas (333 efectivas y seis documentales). No se toca main, producción, ni benchmarks.

## Continuación corte 89 (2 de enero)

194 campos contrastados en cajas, 111 confirmados, 76 condicionados, cuatro errores, dos conflictos oficiales y un parcial. Para las dimensiones externas se incluyen pies y salientes cuando la ficha los distingue. Fractal Define C TG FD-CA-DEF-C-BK-TG EAN 7350041085683: 413×217×453 mm (chasis desnudo 399×212×440), peso neto 7,2 kg. Define Mini C TG FD-CA-DEF-MINI-C-BK-TG EAN 7350041085690: 413×217×412 mm (desnudo 399×212×399), 6,8 kg. Fuentes exactas en el registro JSON. No se altera el límite de componentes ni se infieren anclajes 3D de cotas externas.

Montech XR negro/blanco: [detalle oficial](https://www.montechpc.com/xr) 450×230×455 mm frente a [índice oficial](https://www.montechpc.com/cases-x-series) 435×230×450 mm. No corregir sin saber si se trata de revisión, salientes o error de fuente. Phanteks NV5 PH-NV523TG_DBK01 [ficha legacy](https://legacy.phanteks.com/NV5.html) 477×239×528 mm frente a 478×239×528 mm de catálogo: diferencia de precisión pendiente. No se eleva a error inequívoco.

Total histórico 258 errores, 214 ya corregidos en main, 42 en rama y dos L2 abiertos. Registro 343 entradas (337 efectivas y seis documentales). No se toca main, producción ni benchmarks.
