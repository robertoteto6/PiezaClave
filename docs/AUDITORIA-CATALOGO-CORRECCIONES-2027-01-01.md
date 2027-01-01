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
