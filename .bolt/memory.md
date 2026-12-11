# Project memory

## Product intent & audience

- Web en español orientada a configuración de productos (PCs), con un configurador, catálogo de fichas, columna lateral de revisión/comparación y tabla comparativa; incluye premontados.
- Importante no alterar textos ni estructura DOM: el proyecto tiene una suite de pruebas (131 tests, incl. versión, SEO y HTML exportado) que depende de ellos. Los cambios de diseño deben ser CSS-only salvo que se indique lo contrario.
- El proyecto se compila a un archivo HTML exportado (build sin servidor).

## Brand personality & voice

- Tono en español, cercano y orientado a la acción; comunicación de cambios clara y estructurada en listas.

## Visual design & UX direction

- Estética: tema oscuro ya establecido, con acentos en verde menta; dirección de refinamiento (no rebuild).
- Preferido: sombras suaves para profundidad y jerarquía (panel configurador, sidebar de revisión, botones principales); micro-interacciones (elevación de botones al hover, fichas que suben 2 px con borde iluminado); detalle de pulido como color de selección verde menta, scrollbar estilizada en tabla comparativa, degradado verde sutil de fondo en lado izquierdo, header/footer con más espaciado.
- Ver siempre responsive en ~375 px y ~1440 px antes de dar por cerrado un cambio visual.

## Decisions, constraints & rationale

- Los retoques visuales se hicieron solo con CSS para no romper los tests que verifican textos/estructura.
- Ante "mejorar el diseño", default a refinamiento incremental del tema existente; ofrecer alternativas más ambiciosas (paleta, tipografía, portada) solo como propuesta.

## Open questions & assumptions

- Se asume que el usuario está conforme con el tema oscuro/verde menta; pendiente confirmar si quiere un rumbo más ambicioso (otra paleta, tipografía, portada renovada).
- El usuario debe validar visualmente los cambios (no hay render disponible en el entorno).