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

## PCM-013 integrado (bloque 2)

La rama `codex/pcm-013-shared-assets` apareció durante el bloque
(commit de entrega `817f0358`). Descargados y verificados por SHA-256
contra el manifiesto: dual 1.1 (1.724.896 B, 33.996 triángulos, 24
primitivas), triple 316 (2.297.656 B, 45.552), dual LOD1 (690.844 B,
13.080) y triple LOD1 (849.368 B, 16.272). Licencia: geometría original
PiezaClave, uso comercial experimental y redistribución web en
PiezaClave; fidelidad `generic-illustrative`, sin `productReviewed`.

- Registro: dual 1.1 solo para la referencia experimental
  `ejemplo-gpu-249-glb` del comparador A/B en la página experimental
  (A procedural / B Blender, misma cámara, luz y configuración; el
  cable sube en vertical al conector de 16 pines del GLB). Ninguna
  pieza real del catálogo queda adjudicada al modelo ilustrativo.
- La triple 316×110×55/16-pin no coincide con la triple de ejemplo
  (330×140×62/2×8-pin): no se registra contra parámetros que no son
  los suyos; queda descargada y verificada para su propio comparador.
- Test con el GLB real: hash, contrato, anclajes, 2 rotores y 24
  mallas aceptados por `tryLoadGlb`. Tests del visor: 42/42.
- Comparador local (SwiftShader 50 %): A 82.112 triángulos/361 draw
  calls; B 135.196/358 (la pasada de sombras duplica triángulos en la
  métrica). Sin omisiones de cableado en ambas.
- BLOQUEO de publicación del binario: el conector GitHub de Muse
  (snapshot-push) solo admite ficheros UTF-8 y rechaza el GLB
  («is not UTF-8»); no hay credencial git local. El código, registro,
  comparador y allowlist del servidor van en la rama y el visor cae a
  procedural si el GLB no está (fallback verificado). Para publicar el
  binario hace falta que Roberto/Gabi lo suba con git o que el
  conector admita binarios: copiar sin renombrar a
  `public/builder3d/models/gpu_2fan-249__grafito__v1.1.glb`.
  Los GLB verificados quedan en
  `~/workspace/piezaclave-3d/iteracion-002/pcm013/`.
