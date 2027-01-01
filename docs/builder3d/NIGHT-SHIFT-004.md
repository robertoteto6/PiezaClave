# Night Shift 004 · Full Blender PC · Realism · Performance

> Estado superado: los 19 GLB PCM-013 fueron transferidos después
> (d70360f) y verificados por SHA-256 en preview. Este documento
> conserva el estado histórico de su noche.

Base: Night Shift 003 (`eecadff`), rama única `preview/pc-builder-3d`,
PR #341 en borrador. Sin main/merge/producción/DNS/Cloudflare/
facturación. Presupuesto 0 €. PCM-013 en `b3c4c57` (PR #10), 19 GLB
ilustrativos genéricos con aviso «Recreación ilustrativa».

## Transferencia de binarios (comprobado, sigue bloqueada para Muse)

El conector GitHub de Muse **no expone** `fetch_file` con
`encoding=base64`, `create_blob`, `create_tree` ni actualización de
refs; solo `push_files` UTF-8 y `create_or_update_file` de texto. Por
tanto Muse no puede transferir los 18 GLB pendientes preservando
contenido. `ASSET-TRANSFER-REQUEST.json` queda actualizado (schema con
`connectorCheck`, HEAD remoto, publicado/pendientes) para que
ChatGPT/Gabi/Roberto los transfieran con operaciones binarias Base64
de GitHub o git normal, verificando SHA-256 e IDs Git. Sin Base64 en
JavaScript ni conversión a UTF-8.

Inventario real en preview: **1/19 publicado** (GPU dual 1.1, verificado
descarga/render en navegador local y Cloudflare en NS003). Los otros 18
caen a procedural en preview sin romperse; localmente 16/19 ficheros
reales se renderizan (faltan en local dual 1.0, placa ATX y triple
blanca completa >1 MB; sus LOD1 sí). No se declara integrado ningún
modelo sin descarga/render verificados.

## Montajes experimentales A/B/C (página experimental)

Selector «Montaje experimental» en `/builder3d/`:

- **A · Gaming compacto:** GPU dual GLB + torre GLB + RAM 2 GLB, caja
  compacta, calidad alta.
- **B · Gaming premium:** triple blanca GLB + AIO 360 GLB + RAM 4 GLB +
  placa ATX GLB + caja GLB + fuente/SSD GLB, cristal, calidad ultra.
- **C · Optimizado móvil:** GPU dual LOD1 + procedural ligero, calidad
  baja (sin sombras, resolución acotada).

Son pruebas del motor, no configuraciones comerciales certificadas ni
garantía de compatibilidad física (aviso en la propia página).

## Calidad adaptativa ULTRA/ALTA/MEDIA/BAJA + auto

- Niveles: ultra (sombra 2048, DPR ≤2, LOD0), alta (1024, ≤1,6, LOD0),
  media (512, ≤1,25, LOD1 GPU, detalle procedural reducido), baja (sin
  sombras, ≤1, LOD1). En SwiftShader la sombra se acota a 512.
- Auto: nivel inicial por dispositivo/núcleos; resolución dinámica
  primero y cambio de nivel después con **histéresis** (baja <26 FPS,
  sube >57, un nivel cada vez, enfriamiento 6 s, techo alta en
  móvil/software). Conserva cámara, selección y configuración; solo
  descarga las variantes del montaje elegido.
- Objetivos 60 FPS RTX 5070 / 30–60 Iris Xe / 30 móvil: **no declarados**
  sin medición en hardware físico (solo SwiftShader local).

## Rendimiento: caché de sombras

`renderer.shadowMap.autoUpdate=false`: la pasada de sombra solo se
repite al cambiar modelo/posición/calidad/explosionada/ensamblaje, no
en cada frame de cámara ni giro de ventiladores. Benchmark comparable
(SwiftShader, 1280×900, calidad fija; «sombra» = frame con pasada de
sombra, «caché» = frame siguiente con sombra reutilizada):

| Configuración | NS003 (sombra cada frame) | NS004 sombra | NS004 caché caliente |
|---|---:|---:|---:|
| A procedural dual (alta) | 82.424 tri / 361 calls* | 82.532 / 361 | **53.228 / 215** |
| B GLB dual LOD0 (alta) | — | 135.616 / 358 | **78.496 / 208** |
| Premium ultra/alta† | 397.486 / 424‡ | 383.682 / 426 | **203.938 / 231** |
| Premium media (GPU LOD1) | — | 372.528 / 393 | **194.868 / 204** |
| Premium baja (sin sombras) | 195.148 / 204 | 194.868 / 204 | 194.868 / 204 |

\* NS003 A era con LOD1 auto; cifra orientativa. † En local la triple
blanca completa y la placa dan 404 (binarios no presentes) y caen a
procedural; en media/baja la GPU usa su LOD1 local. ‡ NS003 completo
con GPU LOD1 y placa procedural. FPS SwiftShader (~1) no representan
GPU/móvil reales. Móvil 375: sin overflow horizontal (toolbar/chips con
scroll interno intencional), montaje C 33.608 tri / 179 calls.

## Cableado

Resuelto el codo marginal gpu-power de AIO 240 + triple 316 en caja
exacta: cero omisiones y cero issues de `validateCableRoutes` (bend
incluido) sin tocar el validador (umbral 9,18 mm) ni forzar rutas.
Matriz verificada en tests: dual/316/triple × AIO 240/360 × RAM 4
(40 y 58 mm) en caja exacta y ATX/mATX/Mini-ITX en genérica. Tubos AIO
desde racores al radiador sin atravesar RAM/GPU/cristal (NS003).

## Cámara, inspección y ensamblaje

Botón **Ensamblaje**: animación escalonada en orden de montaje (caja →
fuente → placa → CPU → RAM → SSD → refrigeración → GPU) desde la vista
explosionada, con cableado oculto hasta asentar; respeta
`prefers-reduced-motion`. Se mantienen enfoque por componente,
conectores, giro, vuelta a general, retirar cristal, explosionada,
teclado y táctil.

## LOD y catálogo

- `PCM-014-LOD-REQUEST.md`: encargo Codex ordenado por impacto en
  escena (ventilador 120 ×7 instancias primero, placa, RAM ×4, caja,
  torre, fuente, bomba, radiadores, ventilador 140, SSD) con coste
  actual exacto del manifiesto, techos LOD1, nodos/anclajes obligatorios
  y reglas (no sobrescribir originales, hash/metadatos propios, mismos
  pivotes/dimensiones). Aviso: `entryAssets` solo sustituye el activo
  principal; LOD1 de ventilador/radiador en caja/AIO necesitará ajuste.
- `FIDELIDAD-CATALOGO.md`: selección limitada verificada (Noctua
  NH-D15, Fractal North, Corsair RM750x) con dimensiones/fuente/fecha;
  conclusión: representación paramétrica posible, **no** adjudicar los
  GLB genéricos cuando las medidas no coinciden.

## Tests y demo

- **52/52** tests del visor (`node --test test/builder3d-*.test.js`):
  47 de NS003 + calidad/LOD/histéresis/UI + regresión codo 316.
- Capturas PNG y demo MP4 H.264 1100×760@30 de ~42 s verificada con
  FFmpeg (decodificación completa), sin rótulos «Hecho con IA»:
  exterior → premium → cristal → interior → GPU/placa → sustitución →
  explosionada → ensamblaje → calidad baja/ultra. Grabada en
  SwiftShader y acelerada a duración objetivo; no representa FPS reales.
- GitHub Actions sigue fallando en 2–3 s por facturación/minutos de la
  cuenta de Roberto (no tocado).

## Limitaciones honestas

- En preview solo la GPU dual se ve Blender hasta transferir los 18
  binarios; el resto cae a procedural.
- Modelos ilustrativos genéricos sin revisión industrial; LOD1 solo en
  GPU hasta PCM-014; terminal 16-pin GLB catalogado no montado.
- Sin prueba en RTX 5070/Iris Xe/iPhone reales; objetivos FPS sin
  declarar. Pendiente revisión visual de Gabi/Roberto.
