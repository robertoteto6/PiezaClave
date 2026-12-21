# Contrato de calidad de activos PiezaClave (NS035)
Toda incorporación futura de GLB debe pasar, antes de registro:
1. Integridad: glTF 2.0 válido, chunks alineados, longitud exacta, SHA-256 en manifiesto.
2. Geometría: posiciones/normales finitas, 0 degenerados, índices en rango, min/max coherentes, normales unitarias, bbox = dimensiones declaradas (mm, tolerancia documentada).
3. Referencias: accessors/bufferViews/materiales/texturas/nodos sin refs rotas; grafo acíclico; escalas no nulas (no uniformes solo justificadas).
4. LOD: pareja LOD0/LOD1 con mismas dims, LOD1 ≤ triángulos LOD0 (objetivo ≤40%).
5. Procedencia/licencia documentadas; commercialDisplayAllowed solo con evidencia; ilustrativo ≠ réplica.
6. Conectores con posición/axis/axis_source (contrato Claude/ABS-035) antes de uso en cableado.
7. Puerta automática: `validate-assets-v2.py <dir> --manifest <csv>` exit 0 y pruebas negativas 19/19 en CI del laboratorio; cualquier ERROR bloquea, WARN exige justificación escrita.
