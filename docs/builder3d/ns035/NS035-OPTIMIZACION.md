# NS035 — Peso, complejidad y optimización
Total 72,70 MB / 1.551.494 triángulos. LOD0: 96 activos, 55,56 MB, 1.184.500 tris. LOD1: 94, 17,14 MB, 366.994 tris (ratio tris LOD1/LOD0 mediana 0,30; rango 0,047–0,88).
Por familia (MB): pf 33,49 (88), pro 13,84 (60), gpu 10,43 (7), case 7,75 (14), fan 1,88, motherboard 1,51, resto <1.
Más pesados: gpu_3fan-316 2,30 MB/45.552 tris; gpu_3fan-330 blanco 2,29/45.888; pf_triple304 2,26/45.576; gpu_2fan-249 v1.0 y v1.1 ~1,72 MB cada uno, mismos tris/dims, SHA distinto (352 bytes de diferencia): redundancia de versión, conservar ambas hasta decisión de registro.
Mediana ~50 bytes/triángulo: geometría sin compresión (sin Draco/meshopt, 0 texturas).
Oportunidades sin pérdida visual (no aplicadas, requieren decisión): compresión meshopt/Draco en pipeline de publicación (estimación típica -60/80% en geometría, a verificar por activo), cuantización de posiciones/normales, deduplicación de vértices, retirar gpu_2fan-249 v1.0 del registro si v1.1 lo sustituye (no eliminar bytes sin autorización), LOD1 para cable_16pin innecesario por tamaño.
Redundantes: 0 SHA duplicados exactos; 169 stems para 190 activos (variantes color/LOD legítimas).
