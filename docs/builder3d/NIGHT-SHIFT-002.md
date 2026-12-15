# Night Shift 002 · Premium hardware + integración Blender

Base: Night Shift 001, HEAD `ba879a2`, rama única `preview/pc-builder-3d`,
PR #341 en borrador. Sin main/merge/producción. Presupuesto 0 €.
PCM-013 (`codex/pcm-013-shared-assets` en GABIDUCHE/piezaclave-media-studio)
sigue sin existir en las comprobaciones de este bloque: ningún GLB de Codex
incorporado; el registro GLB sigue vacío por licencias y todo es procedural
ilustrativo con fallback. Al aparecer la GPU dual 249×126×50,6 mm se
integrará solo tras validar licencia, SHA-256, ejes, anclajes y rotores
(ver HANDOFF-CODEX.md).

## Cableado: cero omisiones en la matriz

- GPU: la ranura del cubrefuente queda bajo los conectores y el mazo sube
  en vertical pegado a la cara lateral (brida + dos peines), sin el vano
  diagonal colgando de Night Shift 001. Ranura alargada según conectores.
- front-panel y fan-front ya no se omiten por `gpu-body` en mATX/Mini-ITX:
  llegada bajo el disipador GPU cuando la cabecera queda tapada, corredor
  sin caída entre backplate y RAM en Mini-ITX, canal vertical con clips y
  brida en el canal de pasacables. Terminal junto al extremo real.
- cooler-fan con ventilador de torre trasero rodea la torre por el lateral
  del cristal con clips y entra en CPU_FAN tras el VRM superior.
- fan-rear entra en SYS_FAN desde el frontal sin tocar el cuarto módulo RAM.
- Codos con radio mayor (redondeo 0,58) y apoyos sobre la ruta real.
- Matriz ATX/mATX/Mini-ITX × GPU 200/249/330/405 × aire/AIO 240/360 ×
  RAM 4×58 mm: sin omisiones y sin incidencias de validación salvo un
  codo marginal de aio-fans con GPU de 330 mm (radio ~3,6 mm frente a
  3,74 mm exigidos por el validador ilustrativo).
- Tests del visor: 41/41 (nuevo test de regresión de rutas por formato).

## Realismo y cámara

- Contraste: cristal de una cara con menos velo (opacidad 0,05), bandeja
  interior oscura, PCB más oscuro con pistas legibles, menos luz ambiental
  plana y suelo de estudio más oscuro. Fuera el interior gris lavado.
- Rejillas con más área abierta real; aspas GPU/AIO/torre legibles contra
  la carcasa; halo de ventilador más presente; difusor RAM claro sin RGB;
  aletas de torre en aluminio con placas oscuras.
- GPU menos rectangular: chaflán superior y panel lateral esculpido.
- Caja: marco frontal interior cepillado. Logo exacto sin reinterpretar.
- AIO: mangueras de 5,4 mm con más separación entre racores.
- Cámara inicial más cercana (factor 1,5) con compensación en pantallas
  estrechas; enfoque por componente y explosionada sin cambios de API.
- Rendimiento: −1 draw call por ventilador (aro de buje redundante) y
  tubos de cable de 6 lados en alta. Benchmark reproducible en
  `~/workspace/piezaclave-3d/iteracion-002/` (SwiftShader, no GPU real):
  antes 98.076 triángulos/361 draw calls en AIO 360 + GPU triple;
  cifras tras el bloque en las capturas de la misma carpeta. Los FPS de
  software no representan Iris Xe/RTX/iPhone.

## Limitaciones honestas

- Caja ilustrativa: el catálogo no documenta dimensiones externas.
- Sin GLB exactos hasta que PCM-013 entregue con licencia y hash.
- Árbol local parcial del visor: `npm run check` completo no corre aquí
  (falta `lib/`); se ejecutan los 41 tests del visor. El fallo de
  exportación portable sigue siendo el preexistente de main (001).
- Pendiente revisión visual de Gabi/Roberto y prueba en GPU/móvil reales.
