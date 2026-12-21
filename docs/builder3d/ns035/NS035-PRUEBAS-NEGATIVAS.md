# NS035 — Pruebas negativas (19/19)
Mutaciones sobre gpu_3fan-316 real, cada una detectada por el validador v2:
magic corrupto, fichero truncado, longitud de cabecera, SHA vs manifiesto, bufferView/accessor fuera de BIN, referencia de accessor, posición NaN, posición Inf, triángulo degenerado, índice fuera de rango, normal no unitaria, referencia de material, referencia de textura, ciclo en grafo de nodos, escala cero, escala no uniforme, min/max de accessor incoherente, sin materiales.
Ejecutar: `python3 tools/test-negative.py` → 19 passed, 0 failed.
LOD sin pareja, LOD1 con más triángulos que LOD0, dims LOD distintas y SHA duplicado se comprueban en la pasada de biblioteca del validador (0 casos en la biblioteca actual salvo versiones coexistentes documentadas).
