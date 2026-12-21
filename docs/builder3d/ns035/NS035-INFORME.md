# NS035 — Asset Integrity & Automated Quality Gate
Base NS034 (190 GLB, inventario/manifiesto NS034). Rama prevista ns035/asset-quality-gate.
## Resultado ejecutado
- Validador independiente v2 (sin adaptadores del motor): cabecera/chunks glTF 2.0, SHA-256 vs manifiesto NS034, buffers/bufferViews/accessors (límites, tipos, stride), índices en rango, posiciones/normales finitas, min/max de accessor vs calculado, triángulos degenerados, normales unitarias, referencias materiales/texturas/imágenes/samplers, grafo de nodos (ciclos, refs), transformaciones finitas, escalas cero/no uniformes, cuaterniones, bbox/dimensiones, emparejamiento LOD0/LOD1 (dims y triángulos), SHA duplicados.
- **190/190 OK: 0 errores críticos, 0 advertencias, 0 degenerados.** 72.696.932 bytes, 1.551.494 triángulos. Tiempo 1,8 s.
- Informe individual: NS035-QA-RESULTADOS.csv (190 filas).
- Pruebas negativas: 19/19 detectadas (NS035-PRUEBAS-NEGATIVAS.md).
- Laboratorio visual independiente asset-lab-ns035.html con filtros familia/LOD/QA/triángulos/búsqueda-dimensión.
## Limitaciones conocidas (no errores de integridad)
- Conectores/ejes/ATX24 fuera de alcance por orden expresa (Claude); el defecto NS034 de posiciones locales ~0 y sin axis_source sigue abierto.
- 0 texturas en toda la biblioteca: materiales planos, sin mapas; fidelidad visual limitada, no defecto binario.
- Licencias experimentales, commercialDisplayAllowed=false sin cambiar.
- Sin validación de render físico; QA es geométrica/binaria, no visual.
- cable_16pin sin LOD1 y gpu_2fan-249 v1.1 sin LOD1 propio (par v1.0): versiones coexistentes, no eliminadas.
No se tocaron motor/planificador/adapter/visor/catálogo/licencias. Sin modelos nuevos. 0 €.
