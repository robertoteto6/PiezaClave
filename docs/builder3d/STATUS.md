# PiezaClave 3D — STATUS (fuente única de verdad)

Actualizado 15/12/2026. Rama única `preview/pc-builder-3d`, PR #341 borrador.
Sin main, producción, merge ni gastos. Ultra = LOD0 intacto.

## Completado y verificado

- 42 GLB PCM-013/014/015 en preview: descarga 200, SHA-256 y bytes exactos
  contra registro (25,36 MB). HEAD binarios `274aaba`.
- Seis chasis Air/Vista/Nano/Line/Max/Core seleccionables en la página
  experimental, layout por perfil individual (bandeja/placa/cubrefuente/
  banco frontal propios, sin offsets PCM-013), GLB LOD0 y LOD1 cargando
  sin fallback en los seis.
- LOD automático por calidad: ultra/alta LOD0, media/baja/auto-degradado
  LOD1 en GPU, placa, RAM, fuente, SSD, caja y refrigeración.
- Presets A/B/C, RGB apagado/rainbow, móvil 375 sin overflow.
  Métricas SwiftShader (no GPU física): B ultra 255.430 tri / 123 calls;
  B baja 95.544 / 113; C móvil 43.420 / 175.
- PCM-016 preparado en código: 88 GLB registrados (130 total), LOD1 por
  activo, 26 perfiles de ventilador, fidelidad dimensional/ilustrativa
  separada, adaptadores placa Mini-ITX/mATX, SFX, bajo perfil, CPU,
  RAM y GPU paramétricas. Ningún comercial asignado sin productReviewed.
- Mobile 2.0: objetivos 44 px, sin scroll horizontal en toolbar/
  chips, panel «Más», safe areas/dvh, inmersivo CSS sin fullscreen
  (iPhone), pinch con pan por centroide y fin de gesto sin salto.

## Auditoría total 15/12/2026 (capturas + addenda NS006)

Correcciones locales, sin declarar perfecto y pendientes de revisión
visual física de Gabriel/Roberto:

- RGB: difusores procedurales y materiales GLB `cyan/amber/led/rgb`
  nacen apagados (`0x232a31`, emisivo negro) y `refreshDynamics()`
  reaplica el estado tras construir, sustituir o cargar GLB. Sin anillos,
  bujes, RAM, franjas GPU/caja ni bomba cian/naranja con RGB off.
- Etiquetas inventadas eliminadas (`GPU`, `AIR`, `AIO`, `ATX 24`, `M.2`,
  DDR/socket, `MODULAR`, `HDD`, `PSU`, capacidad SSD, cabeceras). Solo
  queda potencia PSU pequeña/documentada y el wordmark exacto PiezaClave
  reducido a máx. 118 mm y contenido en el cubrefuente cuando existe.
- Materiales/exposición: PCB negro mate neutro, silver/aluminio
  anodizado, blancos mate, carbon/RAM sin checkerboard, RAM opaca oscura
  con difusor superior apagado, backplate blanco con ventana/surcos/
  tornillos, exposición 0,98 (cinematográfico 1,08), entorno/luces
  reducidos y sombra de contacto reforzada. GLB: tratamiento por nombre
  de material (PCB, silver, blancos, LED) sin editar binarios.
- Caja: mesh con tesela 34 mm y `alphaTest .32`, filtro frontal liso
  translúcido (sin segunda malla/moiré), acentos apagados, panel trasero
  procedural con huecos reales de ventilador/PCIe/E-S/PSU, overlay
  trasero/superior legible solo para `case_mid` GLB sin perfil, bandeja
  dibujada en `trayXMm..trayXMm+12` como el obstáculo.
- Radiador/bomba/torre: núcleo aleteado oscuro legible, tanques, raíles,
  tornillos y racores; bomba sin rombo/logo inventado ni texto `AIO`;
  heatpipe caps pequeños, oscuros y enrasados. AIO sin banco compatible
  ya no se inventa en el frontal (`aioMountFor` devuelve `null`).
- Compatibilidad: aviso visible en visor y página experimental si placa,
  GPU, disipador, fuente o radiador salen de la envolvente/límites; no se
  deforma ninguna pieza para encajarla. Encuadre por tamaño de chasis
  (`fitRadius` mín. 0,52 y reencuadre al cambiar envolvente), foco y
  highlight desde geometría real visible con depth test, chips de
  etiqueta clampados dentro del viewport.
- Cables: `CABLE_SPECS` por tipo con sección `[ancho, alto]`, forma
  redondo/plano/mallado, bend absoluto y holgura de conector; 12V-2x6
  bend/holgura 35 mm. Sin `radiusMm * 1.7`. Tolerancia extremo-conector
  por distancia a caja ≤12 mm y slack `inConnector` +3. Render de
  sección plana para cables planos; velcro/clip/peine como manga/banda
  baja pegada al mazo, sin estrella/X ni peines flotantes apilados.
- Vista/Nano `shroud=0` respetado en página, layout, paneles, slots y
  rutas: sin cubrefuente inventado. PSU dibujada en `psuBoxMm` real
  (bajo cubrefuente, cámara trasera Vista o jaula SFX frontal Nano) y
  sockets alineados con la rejilla del adaptador.

### Omisiones de cableado, montaje de referencia del diagnóstico

Antes → después, sin relajar validadores:

| Chasis | Antes | Después |
| --- | --- | --- |
| Air | `[]` | `[]` |
| Vista | atx24, eps, gpu-power-0, fan-rear | `[]` |
| Nano | atx24, eps, gpu-power-0, front-panel, fan-rear, cooler-fan | `[]` |
| Line | fan-front | `[]` |
| Max | fan-rear | `[]` |
| Core | front-panel, fan-front, fan-rear | `[]` |

Desviación Nano resuelta en NS007: ruta por columna derecha de la jaula
SFX, bend 24→≥35 mm sin relajar el validador (ver sección NS007).

### Resolución móvil comparativa (sin FPS físicos inventados)

Escenario CSS 375×520, DPR del dispositivo ≥ cap. En automático móvil
`qualityFactor=0,9`; en calidad manual, 1,0. Píxeles = 375×520×DPR².

| Calidad | Cap DPR | DPR auto móvil | Píxeles auto | Píxeles factor 1,0 | Diferencia |
| --- | ---: | ---: | ---: | ---: | ---: |
| Baja | 1,25 | 1,125 | 246.797 | 304.688 | −19 % |
| Media | 1,50 | 1,350 | 355.388 | 438.750 | −19 % |
| Alta | 1,75 | 1,575 | 483.722 | 597.188 | −19 % |
| Ultra | 2,00 | 1,800 | 631.800 | 780.000 | −19 % |

No se afirma ningún FPS físico: falta benchmark en iPhone/RTX 5070/
portátil/M5. SwiftShader solo sirve como regresión funcional.

- Tests visor: `node --test test/builder3d-*.test.js` → 96/96 verdes
  en local tras la auditoría, NS007, NS008 y el pulido (incluye
  `builder3d-auditoria-total`, `builder3d-ns007`, `builder3d-diagnostico`,
  `builder3d-prefs` y `builder3d-highlight`).

## Pulido 15/12/2026 (enlace, selección y captura)

Cambios locales sobre la auditoría, NS007 y NS008 (ver PR #341):

- **Enlace compartido real:** antes «Copiar enlace» escribía `calidad` y
  `cableado` en la URL, pero nadie los leía. Ahora `prefs.js` valida al
  abrir `calidad`, `cableado`, `vista`, `explosionada`, `etiquetas`,
  `medidas`, `rgb`, `cristal`, `giro` y `pieza` (solo categorías del
  visor); los valores desconocidos se ignoran. «Copiar enlace» copia el
  estado completo, incluida la pieza enfocada, y tiene reserva de copia
  para navegadores sin Clipboard API.
- **Resaltado sin tinte permanente:** las mallas de una pieza comparten
  material; guardar el emisivo por malla dejaba el material teñido al
  deseleccionar (reproducido: 12 materiales del montaje quedaban en
  `0x1d303d`). `highlight.js` deduplica por material y restaura color e
  intensidad exactos. Verificado en navegador: 0 → 12 → 0 materiales
  teñidos al seleccionar/deseleccionar.
- **Etiquetas sin trabajo por fotograma:** los fotogramas que solo giran
  ventiladores ya no releen `offsetWidth` ni reescriben los chips; la
  proyección se repite únicamente cuando cambia cámara, escena o
  selección.
- **Captura opaca:** «Exportar imagen» compone el degradado del
  escenario sobre el PNG (antes era transparente y el fondo se veía como
  un hueco).
- **Cinematográfico:** al desactivarlo se recupera el giro automático que
  tenía el usuario en vez de dejarlo girando.
- **Integración con NS007:** al rebasar el pulido sobre NS007, el
  validador estricto de terminales destapó dos rutas que rozaban su
  anfitrión: `fan-rear` subía por dentro del marco del ventilador trasero
  y `aio-pump` salía deslizándose por la cara superior de la bomba. Ahora
  `fan-rear` sale fuera del marco y del escudo E/S (entre `board-io` y la
  tapa) y `aio-pump` sube por debajo del VRM superior; el montaje de
  `builder3d-auditoria-total` usa `referenceBuildFor` y el bend Nano ya
  resuelto, sin relajar ningún validador.
- **Pruebas:** 96/96 del visor (`test/builder3d-*.test.js`), incluidas
  `builder3d-prefs`, `builder3d-highlight`, `builder3d-ns007` y
  `builder3d-diagnostico`; `npm run check` queda en 339/341 con las dos
  pruebas de exportación que ya fallan en `main` (AdSense/hints), no por
  este cambio.

## Limitaciones reales / solicitud a Codex-Media Studio (no ejecutada)

El código puede apagar y atenuar materiales GLB por nombre, pero no
puede corregir geometría original sin reexportar. Solicitud pendiente,
sin ejecutar en esta auditoría:

- Separar materiales LED reales como `mat_led_*` y dejar acentos
  decorativos no LED en materiales mate; retirar rombo/logo inventado de
  bomba, franjas ámbar tipo ranura en GPU y puntos cian/naranja de placa.
- Reexportar PCB negro mate, silver anodizado y blancos mate; RAM con
  disipador opaco sin checkerboard y difusor superior discreto.
- Panel trasero y mesh superior con geometría/alpha legibles en el GLB,
  radiador con aletas/ventiladores/tanques legibles y ventilador trasero
  blanco no quemado.
- Revisar en origen cualquier etiqueta/marca inventada y el wordmark
  contenido en cubrefuente; no escalar ni deformar activos para encajar.

## Pendiente / dependencias

- Transferencia de los 88 binarios PCM-016 por ChatGPT en un único commit
  binario a destinos exactos (`PCM-016-INTEGRATION.json`), sin código.
  Hasta entonces caen a procedural sin romperse; no declarar cargados.
- Benchmark físico RTX 5070 / Iris Xe / M5 / iPhone y revisión visual
  Gabriel/Roberto. GitHub Actions bloqueado por cuota de Roberto.
- Night Shifts 007–011 solo tras dependencias satisfechas (binarios
  PCM-016 para Fan Studio/product fidelity con activos reales).

## HEAD

- Binarios: `274aaba390510721232e66c0050eee57a7d8d349`
- Código NS006+PCM-016: commit de esta actualización (ver PR #341).
- Auditoría total 15/12: `4590fe0` en preview.
- Night Shift 007: `ff77846` en preview (ver PR #341).

## Night Shift 007 (15/12/2026)
- Montajes de referencia compatibles por chasis (`referenceBuildFor`):
  Nano cooler 124≤128 mm y PSU SFX 100 mm, sin ATX 150 encogida.
- `validateBuildDimensions` antes del cableado; rutas de piezas
  incompatibles omitidas como `dimension:<kind>`, sin deformar.
- Bend Nano 12V-2x6 resuelto por columna derecha jaula SFX: 24→≥35 mm.
- Volumen terminal limitado a caja del conector (+3 mm bota, arco
  18/12 mm); eliminadas exenciones host/inConnector amplias.
- Secciones reales en colisión (`cableCollisionRadiusMm`).
- Apoyo/sombra a huella real del chasis y cota de patas; estudio
  neutro; A/B `?tonemapping=neutral` misma exposición 0,98.
- Tests NS007: 8/8 en sandbox con stubs de hermanos; en repo directo.
- PCM-016: 88 GLB siguen pendientes; HEAD seguro para transferencia
  binaria única sin tocar destinos/hashes (ver PCM-016-INTEGRATION).
- Pendiente: benchmark físico, revisión Gabriel/Roberto, Actions cuota.

## Night Shift 008 — diagnóstico por componente + recepción PCM-017

- Diagnóstico por componente en `?debug=1` (línea en la ficha de la
  pieza seleccionada), export JSON y `getState().components`: cada
  pieza declara `rendered` GLB/procedural, `state`
  (glb / procedural-pending-glb / procedural-fallback /
  procedural-no-glb-registered), `assetId`, `version`, `lod`,
  activos cargados y solicitados con URL/SHA-256/sourceCommit/bytes/
  triángulos, fidelidad y motivo de fallback clasificado
  (asset-not-published, asset-integrity, adapter-incompatible,
  load-cancelled, load-error). Ante un defecto visual se sabe
  exactamente qué modelo se está viendo.
- PCM-016: contrato de transferencia intacto; 88 GLB pendientes de
  commit binario único de ChatGPT sobre el HEAD vigente, destinos y
  hashes sin tocar. Hasta entonces, procedural con fallback
  diagnosticado, sin declarar cargados.
- PCM-017 (Codex, geometrías originales): recepción preparada en
  `PCM-017-RECEPCION.md` sin duplicar su trabajo; versión nueva si
  cambian bytes/pivotes/anclajes, validación y diagnóstico al integrar.
- Solo preview, PR #341 borrador, sin main/producción/merge/gastos.
