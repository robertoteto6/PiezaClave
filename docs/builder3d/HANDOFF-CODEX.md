# Handoff de Night Shift 001 para PCM-013

La rama de destino es `preview/pc-builder-3d` de robertoteto6/PiezaClave, PR 341. Solo se consulta `codex/pcm-013-shared-assets` de GABIDUCHE/piezaclave-media-studio por GitHub. El último sondeo de este bloque no devolvió referencia. No se han importado activos de PCM-013 ni se ha probado su geometría de producción. El registro queda vacío. Se comprobó el cargador con GLB mínimos construidos en memoria.

## Qué enviar primero

1. GPU dual de prueba con dos rotores independientes, bracket, borde PCIe, una toma de 16 pines y el origen de §5.2 del contrato. Una variante genérica debe identificarse como tal. La referencia usada para contrastar escala en el montaje inicial mide 249 × 126 × 50,6 mm. No se estira la malla para conseguir estas cotas.
2. GPU triple y ventilador de caja de 120 mm por separado. Tras la GPU se priorizan RAM y AIO con pivotes y racores.
3. Chasis con paneles individuales, coordenadas de la bandeja, aberturas, límites de exclusión y anclajes. El adaptador de caja no está habilitado. Un GLB con cristal en +X necesita reexportación en origen para el visor con lateral en −X si conserva frontal +Z y vertical +Y. Una rotación sola no cambia la paridad de la base.

Entregar `docs/PCM-013/HANDOFF-MUSE.md`, `assets/shared3d/manifest.json`, fichero GLB, SHA-256, fuente, commit generador, licencia y evidencia de uso comercial y redistribución web. Ningún enlace a una ruta local.

## Subconjunto comprobado

- GLB 2.0 autocontenido, binario en metros, JSON hasta 512 kB y un BIN. Triángulos, posiciones y normales float32, índices uint8, uint16 o uint32. Se permite intercalado válido. PBR por factores de color, emisión, metal, rugosidad, caras dobles, opaco y mezcla alfa. Jerarquía TRS, escala unitaria y raíz identidad. El padre conserva rotaciones y traslaciones.
- Presupuesto por GPU de 3 MB, 120 000 triángulos, 40 primitivas, 64 materiales, 512 nodos, 32 niveles y 12 MB de atributos leídos. Objetivo de 60–80 mil triángulos. La caché conserva como máximo tres documentos parseados por hash. Para piezas pequeñas se mantiene el objetivo contractual de 20 mil triángulos, máximo 30 mil, 16 llamadas y 1,5 MB.
- No se decodifican Meshopt, Draco, KTX2, imágenes, materiales con texturas, matrices, escalas distintas de uno, skins, morph targets, animaciones ni extensiones. Enviar también variante web sin comprimir. Antes de introducir un decodificador se comprobará la versión de Three.js y el presupuesto con el recurso real.
- Solo se sustituye una GPU compatible y autorizada. El resto de categorías y los fallos de lectura conservan los generadores. El archivo no se pide hasta activar el visor. Al cambiar de GPU se cancela la petición anterior. El formato heredado en `extras` sirve para diagnóstico y no basta para activar un modelo.

## Unión física y metadatos

Se requiere `asset.extras.piezaclave` con los datos del esquema 1 de §5.7, dimensiones en milímetros, licencia original, ID, versión, procedencia y lista de conectores en metros. Se compara con la entrada verificada de `GLB_REGISTRY` por ID de catálogo, con campos `url` relativa a `./models/`, `sha256`, `id`, `version`, `sourceCommit`, `license`, `commercialUse` y `redistribution`. Solo tras revisión industrial se podrá usar `productReviewed`. Registrar también la ruta estática exacta en la lista permitida del servidor local al incorporar cada modelo.

La base local de la GPU se transforma con X → +Z, Y → −X y Z → −Y. El centro de su volumen coincide con el de la gráfica de la escena. Tolerancia de 1 mm en origen, escala y anclajes. Los nodos `fan_rotor_01` y sucesivos deben tener centro en el eje del buje, cara +Z, y coincidir con la lista de metadatos y el recuento conocido. El giro se aplica al grupo local del rotor.

Se requiere un borde `pcie-16x` en −H/2. Los conectores `16-pin`, `8-pin` y `6-pin` se comparan con `gpuPowerPorts` en la superficie superior. Si un modelo aporta posiciones documentadas diferentes habrá que adaptar conjuntamente la ruta, terminal y obstáculo antes de aceptarlo. No se deduce el subtipo del conector de 16 pines.

Las pruebas negativas cubren offsets, ciclos, índices fuera de rango, NaN, jerarquía, licencias, hash, ejes, pivotes, dimensiones y anclajes. No son errores observados en un archivo de Codex. Ejecutar `node --test test/builder3d-glb.test.js` y comparar con la vista de referencia antes de activar una entrada.

## Cableado del visor (Night Shift 001)

`planCables`/`cableConflict` certifican mazos completos contra obstáculos; `validateCableRoutes` añade cristal, tapa, ranuras del cubrefuente, extremos en conector, apoyos y curvatura; `cablePlan` registra omisiones honestas. Anclajes: `gpuPowerPorts`, `boardHeaders`, `cableGrommets`, `shroudSlots`. Todo genérico ilustrativo: el catálogo no documenta cables.

## Night Shift 002 (actualización)

PCM-013 sigue sin rama pública en las comprobaciones de este bloque.
Cuando aparezca la GPU dual: entregar manifest + HANDOFF con SHA-256,
licencia comercial/redistribución, dimensiones 249×126×50,6 mm sin
estirar la malla, nodos `fan_rotor_01/02`, conector 16-pin en la
superficie superior coincidiendo con `gpuPowerPorts` (el cable ahora
sube en vertical desde la ranura bajo el conector: el anclaje debe
seguir en el borde superior para no rehacer la ruta). Comparador A/B
procedural vs GLB se hará en la página experimental con la misma
cámara/luz/configuración registrando triángulos, draw calls y carga.

## Night Shift 003 (actualización)

PCM-013 entregado completo: `codex/pcm-013-shared-assets` en
GABIDUCHE/piezaclave-media-studio, commit
`b3c4c579917f8b1e40ff1865e7065aebfe25458f`, PR #10: 19 GLB,
16.411.340 bytes. Integrado en `preview/pc-builder-3d` (PR #341
borrador): catálogo `GLB_ASSETS`, registro solo de referencias
experimentales de ejemplo, adaptadores independientes por categoría
(GPU dual/triple 316/triple blanca 330, ventiladores 120/140, RAM,
bomba+radiadores AIO 240/360 con tubos desde racores, torre 158,
placa ATX, caja 230×470×465 con layout exacto, fuente 150, SSD 2280),
LOD1 GPU por calidad/dispositivo/distancia, carga diferida por pieza
(nunca los 16,41 MB de golpe), caché LRU acotada a 6 MB y fallback
procedural ante cualquier rechazo (hash, licencia, medidas, anclajes).
La GPU dual 1.1 ya está publicada en la rama (163f991) y verificada en
la preview de Cloudflare por SHA-256. El resto de binarios no puede
subirse con el conector GitHub de Muse (solo UTF-8): ver
`ASSET-TRANSFER-REQUEST.json` para la transferencia con git normal.
Sin `productReviewed`: todo sigue `generic-illustrative` con aviso
«Recreación ilustrativa». Detalle en `NIGHT-SHIFT-003.md`.

## Night Shift 004 (actualización)

Calidad ULTRA/ALTA/MEDIA/BAJA + auto con histéresis, caché de sombras,
montajes experimentales A/B/C y animación de ensamblaje en preview.
Codo gpu-power AIO240+triple316 resuelto sin tocar el validador.
Transferencia binaria: el conector de Muse no expone fetch_file/
create_blob Base64 (comprobado 2026-12-15); ChatGPT transfirió después
los 18 GLB (d70360f, 19/19 SHA verificados). PCM-014 completado por
Codex (e4ac620, PR #11): 11 LOD1 registrados en Night Shift 005 con
LOD también en secundarios; binarios pendientes de transferencia.
Contrato en `PCM-014-INTEGRATION.json`.
`FIDELIDAD-CATALOGO.md` (selección real verificada, sin adjudicar GLB
genéricos con medidas distintas). Detalle en `NIGHT-SHIFT-004.md`.
