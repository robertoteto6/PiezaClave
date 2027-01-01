# Night Shift 003 · Full Blender Integration (PCM-013)

> Estado superado: los 19 GLB PCM-013 fueron transferidos después
> (d70360f) y verificados por SHA-256 en preview. Este documento
> conserva el estado histórico de su noche.

Base: Night Shift 002 (`56460b5`) + GPU dual GLB 1.1 publicada por
ChatGPT (`163f991`), rama única `preview/pc-builder-3d`, PR #341 en
borrador. Sin main/merge/producción. Presupuesto 0 €.
PCM-013 final: `GABIDUCHE/piezaclave-media-studio`,
`codex/pcm-013-shared-assets` @ `b3c4c579917f8b1e40ff1865e7065aebfe25458f`
(PR #10), 19 GLB, 16.411.340 bytes, geometría original PiezaClave con
uso comercial experimental y redistribución web autorizados; fidelidad
`generic-illustrative`, sin `productReviewed`, aviso «Recreación
ilustrativa. Consulta la ficha del fabricante para comprobar medidas.»

## Qué se integró

- **Catálogo y registro** (`models.js`): `GLB_ASSETS` con los 19
  activos (id, versión, categoría, URL local, SHA-256, commit
  generador, bytes, triángulos, primitivas, licencia) y
  `GLB_REGISTRY` solo con referencias experimentales de ejemplo cuyos
  parámetros coinciden con el activo. Ninguna pieza real del catálogo
  queda adjudicada. La dual 1.0 está catalogada pero no registrada
  (la sustituye la 1.1); `cable_16pin` catalogado para el adaptador de
  cableado (el terminal visible sigue siendo el procedural guiado).
- **Adaptadores independientes por categoría**, todos con validación
  de identidad/licencia/hash/envolvente/rotores/anclajes y fallback
  procedural ante cualquier rechazo:
  GPU dual 249 (1.1+LOD1), triple 316 (16-pin), triple blanca 330
  (2×8-pin, sin atribuir fabricante); ventiladores 120/140
  (`tryLoadGlbFan` y reutilizados en caja/AIO); RAM DIMM 133×40
  (2/4 módulos en ranuras reales); AIO 240/360 (bomba + radiador +
  ventiladores en `fanPlacements`, tubos guiados desde los racores
  reales sin atravesar RAM/GPU/cristal); torre 158 (base sobre CPU);
  placa ATX 244×305 (socket/DIMM/PCIe alineados con el layout); caja
  230×470×465 con layout exacto del manifiesto (bandeja x=77, origen
  de placa, cubrefuente 105, frontales GLB tras la malla, trasero GLB,
  cristal con velo reducido, logo exacto sobre el cubrefuente);
  fuente 150 (modular al frontal, ventilador arriba); SSD M.2 2280.
- **LOD** (`lodForQuality`): alta = activo completo; media/baja,
  móvil/pocos núcleos o distancia > 1,35 m en auto = LOD1 GPU
  (dual 33.996→13.080 triángulos, triple 316 45.552→16.272, blanca
  330 45.888→16.444; mismos anclajes y draw calls). Cambiar calidad
  reconstruye piezas conservando cámara/selección.
- **Carga diferida**: solo se descargan los activos de la pieza
  seleccionada (máx. ~2,3 MB por pieza; nunca los 16,41 MB), con
  cancelación al cambiar de pieza, caché LRU de parseados acotada a
  6 MB, liberación con `disposeObject`, pausa fuera de pantalla
  (IntersectionObserver + `document.hidden`, ya existente) y
  recuperación de contexto WebGL con redibujado forzado.
- **Cableado recalculado** en la caja exacta: cero omisiones en
  AIO 360 + triple blanca + RAM 4 y en torre + dual (antes 3-4
  omisiones por la envolvente estrecha de 230 mm); mangueras por el
  hueco entre ventiladores del radiador sin tocar RAM/cristal.
  Queda un codo marginal de gpu-power en AIO 240 + triple 316
  (radio ~7 mm frente a 9,2 del validador ilustrativo).
- **Página experimental**: selectores GLB por categoría (comparador
  A procedural / B Blender con misma cámara, luz y configuración).

## Estado de binarios en la rama

Publicado y verificado en preview: dual 1.1
(`public/builder3d/models/gpu_2fan-249__grafito__v1.1.glb`, SHA-256
`067afb2b…49e13`, servido por Cloudflare con `model/gltf-binary`).
El conector GitHub de Muse solo transporta UTF-8: los otros 18 GLB
quedan en `ASSET-TRANSFER-REQUEST.json` (origen, destino, SHA-256,
licencia, adaptador, validación) para transferencia con git normal
sin renombrar. La allowlist de `server.mjs` ya incluye las 19 rutas;
al copiar cada binario, el adaptador lo activa sin tocar código y si
falta, el visor cae a procedural (verificado: la placa ATX GLB da 404
en local sin binario y se dibuja procedural sin errores).
Localmente se probaron 16/19 ficheros reales verificados por SHA-256;
dual 1.0, placa ATX y triple blanca completa (>1 MB) no son
descargables vía el conector MCP: la blanca se probó con su LOD1
(mismos anclajes) y la placa contra el manifiesto.

## Métricas (SwiftShader, no GPU real; triángulos con pasada de sombras)

| Configuración | Triángulos | Draw calls | GLB descargado |
|---|---:|---:|---:|
| A procedural dual 249 | 82.424 | 361 | 0 |
| B GLB dual 249 (LOD1 auto) | 93.676 | 358 | 690.844 B |
| A procedural triple 330 | 92.412 | 366 | 0 |
| B GLB triple blanca 330 (LOD1) | 105.880 | 364 | 853.344 B |
| Blender completo (GPU LOD1, placa procedural*) | 397.486 | 424 | 4.629.804 B en caché |
| Blender completo calidad baja (sin sombras) | 195.148 | 204 | idem |

\* Placa procedural por binario aún no transferido. FPS de SwiftShader
(~1-2) no representan Iris Xe/RTX/iPhone; rendimiento en GPU/móvil
reales pendiente de probar. Caché tras el montaje completo: 9
entradas, 4,63 MB de 6 MB máx.

## Tests

47/47 del visor (`node --test test/builder3d-*.test.js`), incluidos
catálogo/LOD/carga diferida, adaptadores con ficheros reales
presentes, rechazo por parámetros que no coinciden y cableado sin
omisiones en la caja exacta. GitHub Actions sigue fallando en 2-3 s
por facturación/minutos de la cuenta de Roberto (no tocado).

## Limitaciones honestas

- Solo 1/19 binarios publicado en la rama; el resto depende de la
  transferencia binaria (ver JSON). En preview, hoy solo la dual GLB
  se ve como Blender; el resto cae a procedural sin romperse.
- Modelos ilustrativos genéricos, no de fabricante; caja/placa sin
  revisión industrial ni ensayo de encaje físico.
- LOD1 solo existe para GPU; el resto de categorías no degrada
  geometría (sí resolución/sombras por calidad).
- Terminal 16-pin GLB catalogado pero no montado: el cable guiado
  procedural ya entra en el conector validado.
- Pendiente revisión visual de Gabi/Roberto y prueba en GPU/móvil
  reales. No declarar perfecto.
