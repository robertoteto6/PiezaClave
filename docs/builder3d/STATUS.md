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

- Tests visor: `node --test test/builder3d-*.test.js` → 72/72 verdes
  en local tras la auditoría (incluye `builder3d-auditoria-total`).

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

## Conectores GPU asentados en puerto renderizado

- Defecto GPU blanca: terminales de alimentación flotando sobre los
  puertos. Causa: el cable usaba la posición genérica procedural y
  una carcasa más ancha que el socket GLB, sin recalcular al
  sustituir procedural -> GLB ni al cambiar LOD.
- `models.js` mide ancla y envolvente de `gpu_power_connector` del
  activo cargado; `viewer.js` guarda `renderedPorts` y recalcula el
  cableado tras cada sustitución GLB/LOD; `adapter.js`
  (`gpuPowerPorts`/`gpuTerminalSeat`) asienta el terminal con 8 mm
  de inserción y huella contenida en el puerto. Peines 20/24 mm en
  contacto con el mazo; alivios de conector contiguos sin huecos.
- Revisados placa/fuente/ventiladores/líquida: sus adaptadores ya
  validan anclas GLB contra los puertos de cableado y el recálculo
  tras GLB cubre también esos cambios. Sin relajar validadores.
- Tests: `builder3d-conectores.test.js` 2/2 + suite local 14/14.

## UX profesional: comercial separado de técnico

- Normal: sin GLB/procedural/mesh/LOD ni listas genéricas repetidas;
  una nota orientativa única. `?debug=1` conserva diagnóstico completo.
- HUD «¿Encaja en la caja?» desde límites del motor
  (`clearanceHud`): gráfica/disipador/fuente/RAM/radiador con
  encaja/justo/incompatible/sin datos; tocar una fila enfoca la
  región en el modelo. Sin tocar index/style/app de Roberto salvo
  `builder3d.css` del visor.

## Night Shift 009 — PCM-017 profesional (15/12/2026)

- HEAD web verificado al empezar: `406c9b3` en
  `preview/pc-builder-3d`, PR #341 borrador. Sin main/merge/producción.
- Transferencia pendiente consolidada en
  `PCM-017-INTEGRATION.json`: 42 GLB ya en web + 88 PCM-016 +
  60 PCM-017 = 148 binarios pendientes (47.332.016 bytes), destinos
  sin solape. ChatGPT debe transferirlos en commit binario único sin
  código ni sobrescribir; no declarar integrados hasta descargar y
  renderizar en preview.
- PCM-017 registrado en código: 60 activos (190 total), LOD0/LOD1,
  10 perfiles de ventilador, GPU/RAM/placa/bomba/torre/radiadores
  seleccionables como ejemplos pro, 11 extremos de conector contra
  `CABLE_SPECS` (inserción +Z, salida -Z, sin pinout deducido).
- Ventiladores: origen probable del defecto = procedural detalle
  bajo. Fallback mejorado (9 palas también en Media/Baja, tornillos,
  brazos de estator, pala biselada, rotor oscuro). Axis es preferido
  en caja/AIO con fallback publicado `fan_120` si el binario aún no
  está o si no cabe: Axis 120x120x25 no se fuerza en el marco
  trasero procedural de 116,48 mm; `fanFit` declara la holgura real
  por emplazamiento. Slim 15 / estándar 25 / Thick 30 y Wide 140
  (pitch 125; 120 pitch 105) diferenciados. Un visible por
  emplazamiento, rotor `fan_rotor_NN` independiente del estator,
  signo `spin`, fase/velocidad conservadas al sustituir/LOD,
  aceleración/frenada existentes.
- RGB apagado: emisión cero conservando color PBR/alpha originales
  del difusor (Prism `mat_led_vane` ya no se neutraliza); blend con
  `depthWrite=false` y renderOrder 6 antes que el cristal (10).
  Vault/LCD dependen de entorno/pantalla estática: pendiente de
  comparativa visual con binarios en preview, sin oscurecer.
- Conectores: `tryLoadGlbConnector` genérico con anclas reales,
  orientación por dirección de inserción y continuidad salida-mazo;
  GPU 16-pin prueba `pro_gpu16` por LOD y cae al terminal PCM-013
  publicado; cableado se recalcula al sustituir/LOD con
  `renderedPorts` (NS008 intacto).
- `SUPPORTS.json` aplicado: huella y centros Y=0 de los seis chasis
  por LOD en apoyo/sombra y diagnóstico.
- Diagnóstico: `fans[]` individual por emplazamiento (rendered,
  assetId/versión/SHA/LOD, solicitado, fit, fallback) además de
  `components[]`; HUD comercial y UX NS008 sin cambios.
- Pendiente honesto: transferencia 148, descarga/render LOD0/LOD1
  en preview real, antes/después seis chasis/cuatro calidades/RGB/
  cámara/posterior/cableado/paneles/sustituciones rápidas, métricas
  frame/draw/triángulos/memoria/descargas y benchmark físico
  RTX/Iris Xe/M5/iPhone. Emulación no equivale a físico.

## Marathon NS010 (15/12/2026, hasta 16/12 12:00)

- HEAD de partida verificado `9ce940a`; 148 GLB PCM-016/017 aún no
  transferidos (contrato `PCM-017-INTEGRATION.json` estable).
- Defecto corregido: el controlador automático llamaba
  `setQuality('auto')`, que reseteaba `qualityFactor` anulando la
  resolución dinámica adaptada, y después reconstruía la escena una
  segunda vez con `rebuildForQuality`. Ahora auto→auto conserva el
  factor y la reconstrucción ocurre una sola vez si cambia detalle/LOD.
- Test `builder3d-marathon.test.js` 2/2. Resto de suite local no
  ejecutable en snapshot parcial (faltan módulos hermanos del repo
  como `glb-parse.js`); no se declara verde sin ejecutarla.
- Continuación programada cada 2 h e informe final 16/12 12:00.
- 15/12 21:19 CET: HEAD remoto reverificado `9ce940a`, sin ejecución
  concurrente. Rendimiento: `setQuality` ya no marca todos los
  materiales `needsUpdate` (recompilación de programas) en cada cambio
  de nivel automático, solo al activar/desactivar sombras (baja), y
  cubre materiales en array. `updateLabels` cachea texto/tamaño por
  chip (clave texto+ancho+selección): sin escritura de `textContent`
  ni lectura de `offsetWidth` forzando layout en cada frame.
  `builder3d-marathon.test.js` 4/4 y `node --check viewer.js` OK;
  resto de suite sigue sin ejecutarse en snapshot parcial
  (`vendor-three.module.min.js` ausente), no se declara verde.
  148 GLB PCM-016/017 siguen sin transferir.
- 15/12 23:35 CET: HEAD `f7026ec` reverificado y preview sirviendo
  ese build exacto (SHA-256 de `viewer.js` idéntico, `/builder3d/`
  200). Sin escritor concurrente. Defectos corregidos: al volver de
  pestaña oculta/fuera de pantalla la ventana FPS arrancaba de la
  época oculta y degradaba la calidad automática con FPS artificial;
  ahora se reinicia la medición. `webglcontextrestored` marca
  `needsUpdate` también en materiales en array. Tests marathon 6/6.
  148 GLB PCM-016/017 siguen sin transferir; benchmark físico y
  revisión Gabriel/Roberto pendientes.
- 16/12 00:32 CET: HEAD real `ba98680` (continuación 23:35), no
  `f7026ec`. PR #341 sigue borrador y `mergeable_state=dirty` contra
  `main` `28c1670`; main avanzó con rediseño de inicio/buscador
  (PR #356), precios en fichas (PR #355) e invalidación de caché
  v3.28 (PR #357). Estrategia sin fusionar: cuando Gabi/Roberto lo
  autoricen, traer main a una rama preview de resolución, conservar
  íntegro `public/builder3d/`+docs/tests y reaplicar solo los hooks de
  integración sobre los archivos compartidos nuevos de Roberto,
  verificando configurador y visor; nunca force ni main directo.
  Rendimiento/estabilidad: descargas GLB simultáneas del mismo activo
  deduplicadas con cancelación por suscriptor, clonado de ventiladores
  desde el parseo cargado (la LRU ya no puede tumbar la pieza al
  expulsarlo), caché GLB liberada al cerrar el visor y controlador
  automático activo también con ventiladores/RGB continuos.
  Tests marathon 9/9; resto de suite no ejecutable en snapshot parcial.
  148 GLB siguen sin transferir; sin benchmark físico nuevo.
- 16/12 00:47 CET: HEAD `ddd3bd9` reverificado, sin escritor
  concurrente. Estrés calidad/LOD/sustitución: el cambio de LOD
  borraba `renderedPorts` y reconstruía el cableado con posiciones
  genéricas (conectores flotantes transitorios) y otra vez por cada
  GLB que llegaba; ahora conserva anclajes de la misma pieza y solo
  reconstruye cables si los anclajes cambian. Sustitución rápida ya
  no deja `glbPending`/rechazo de la pieza anterior ni acepta
  rechazos de peticiones obsoletas. `disposeObject` deduplica
  geometría/material/textura compartidos y fusionar/instanciar no
  libera materiales aún referenciados por rotores/paneles (evita
  recompilaciones). Tests marathon 12/12; resto de suite no
  ejecutable en snapshot parcial. 148 GLB siguen sin transferir;
  preview de `ddd3bd9` responde pero propagación del build nuevo
  pendiente de verificar tras este checkpoint.

## NS011 Commercial Digital Twins & Rights (16/12/2026)

- HEAD de partida `94e06fc`; 148 GLB PCM-016/017 siguen sin transferir,
  contrato estable, sin anteponer lo comercial a bloqueos técnicos.
  `supervision/muse/docs/supervision/MUSE-STATUS.md` no localizado en
  el workspace local; no se inventa su contenido.
- Registro de derechos independiente del motor:
  `public/builder3d/rights.js` + tests 8/8 (20/20 con marathon).
  Estados pendiente/autorizado/restringido/revocado; ausencia de
  información nunca autoriza; puerta bloquea publicación comercial de
  restringidos/pendientes/revocados/caducados/sin evidencia y el uso
  IA sin permiso explícito.
- Auditoría 190 GLB propios: licencia solo experimental con flags
  commercialUse/redistribution contradictorios; quedan `restringido`
  (experimental sí, comercial no) hasta autorización documentada.
- Open Icecat 1.4 §10 verificado: prohibido usar su contenido para
  ML/generación algorítmica/IA; fotos/Tours3d nunca entrada de
  generación. Afiliación Amazon/PCBox/Beep no es licencia de PI.
- Noctua: único fabricante con CAD oficial público verificado
  (dimensiones exactas, aspas modificadas, sin redistribución web
  expresa) → piloto de autorización. Resto sin CAD público localizado.
- Entregables: RIGHTS-REGISTRY, COMMERCIAL-MAPPING (piloto 20, 0/20
  asignadas sin revisión), MANUFACTURER-ASSETS, INTEGRATION-CONTRACT.
  Sin tocar archivos compartidos con Roberto ni fusionar main.

### NS011 correcciones (revisión ChatGPT, 16/12/2026)

- `publicationGate()` ya no es función aislada: `models.js` adjunta la
  entrada de derechos a cada activo (`ownGlbRights`) y `readEntry`
  invoca `assertEntryUsable` ANTES de caché y red en todos los
  `tryLoad*` (componentes, ventiladores, conectores, terminal 16-pin).
  El visor declara contexto explícito experimental/ES; un despliegue
  comercial con `mode:'commercial'` bloquearía los 190 GLB propios.
  Fallback clasificado `rights-blocked` en diagnóstico.
- Experimental exige autorización explícita (`experimentalUse:true`) +
  procedencia completa (titular/fuente/licencia/evidencia) + territorio
  autorizado + no caducado/revocado. Pendiente, incompleto o
  procedencia desconocida no entra ni en experimental. Integración
  experimental autorizada de GLB propios y contrato de transferencia
  de 148 GLB conservados intactos.
- Coincidencia exacta identidad comercial/fabricante/MPN/variante/GTIN
  (si la identidad lo aporta) y assetId/versión/SHA-256 autorizado;
  cualquier diferencia bloquea experimental y comercial y rechaza el
  mapping. Permisos separados experimental/visualización/modificación/
  conversión/distribución/IA: ninguno se deduce de otro.
- `deploymentGate()` + `registeredDeploymentGate()` para el futuro
  proceso de publicación: verifica todo el registro antes de publicar.
  Pruebas negativas extremo a extremo: restringido/pendiente/sin
  derechos no se cuelan en despliegue comercial; experimental propio
  sí pasa. Tests rights 13/13, 25/25 con marathon; resto de suite no
  ejecutable en snapshot parcial.
- Sin tocar archivos compartidos con Roberto; `rights.js` sigue fuera
  de la allowlist de `server.mjs` (404 en preview conocido) hasta
  coordinar ese cambio con Roberto.

### Gestos táctiles móvil (defecto Gabi, 16/12/2026)

- Causa: en móvil el escenario declaraba `touch-action:pan-y`; al
  arrastrar en vertical/diagonal el navegador se quedaba el gesto para
  scroll de página, disparaba `pointercancel` y el movimiento 3D se
  cortaba (también al ampliar con dos dedos si un dedo derivaba).
- Corrección solo en `builder3d.css`/`viewer.js`: escenario y canvas
  con `touch-action:none` + `overscroll-behavior:contain`; fuera del
  canvas la página sigue desplazándose y el visor no atrapa.
- Safari iOS: `touchmove` no pasivo con preventDefault solo mientras
  hay dedos sobre el escenario y bloqueo de `gesturestart/change`
  (zoom de página) dentro del visor.
- Pointer capture segura (try/catch Safari) y liberada en
  pointerup/cancel/lostpointercapture; segundo dedo del pellizco
  reinicia línea base sin salto.
- Tests `builder3d-touch.test.js` 4/4; 29/29 con marathon+rights.
  Verificación en iPhone real pendiente de Gabi.

### NS012 — Aislamiento completo del visor (16/12/2026)

- Acuerdo Gabriel/Roberto: visor aparte de la web principal mientras
  Roberto actualiza `main`; integración (desplegable/apartado) posterior.
- HEADs al auditar: preview `75300ad`, main `1a01181`, ancestro común
  `28c1670`. Respaldo creado: rama `preview/pc-builder-3d-backup-ns012`
  en `75300ad` (sin perder commits/modelos/docs).
- Auditoría del diferencial PR #341 (120 archivos): fuera de
  `public/builder3d/`, `docs/builder3d/` y tests del visor solo había
  `public/app.js`, `public/index.html`, `public/style.css`,
  `scripts/build.mjs`, `scripts/check.mjs`, `server.mjs`,
  `test/performance.test.js`, `test/server-modules.test.js` y
  `e2e/builder3d*.mjs` (pruebas del visor).
- Integración anticipada extraída a `docs/builder3d/INTEGRATION-PATCH.md`
  (diffs exactos + allowlist de server.mjs resumida) y los 8 archivos
  compartidos restaurados al ancestro `28c1670`: el diferencial queda
  solo con archivos del visor. `main` intacto, sin force ni reescritura.
- Estilos del panel/tabs trasladados a `builder3d.css` con fallbacks de
  variables; laboratorio `/builder3d/` autónomo (adapter+viewer, sin
  app.js/style.css) con selección, ejemplos, controles y diagnóstico.
- Servidor propio `public/builder3d/dev-server.mjs` (solo sirve el
  laboratorio, anti path-traversal); no depende de server.mjs/build.mjs.
- Interfaz pública versionada `public/builder3d/api.js`
  (`BUILDER3D_API_VERSION 1.0.0`): createViewer, selectionToModel,
  setupBuilder3d (referencia conservada en integration.js) y puerta de
  derechos NS011. Registro/adaptadores/permisos/contratos PCM-016/017 y
  NS010/011 intactos; contrato de 148 GLB sin tocar.
- Tests: `builder3d-integration.test.js` reescrito como aislamiento
  (web principal sin builder3d, API, laboratorio, dev-server);
  35/35 con marathon+rights+touch en snapshot local.
- Pendiente tras el push: verificar propagación en preview (la home de
  preview vuelve a ser la del ancestro sin panel 3D; el laboratorio
  sigue en /builder3d/), `mergeable_state` de PR #341 y conflictos
  residuales con el main vigente de Roberto.

### Marathon continuación 16/12 03:20 CET — cierre en fullscreen/inmersivo

- HEAD de partida reverificado `2d252a9` en `preview/pc-builder-3d`,
  PR #341 borrador, `mergeable_state=clean` contra la base registrada
  `28c1670`; `main` vigente de Roberto en `79bbd5a`, sin tocar.
  Propagación NS012 verificada por el coordinador: preview
  `/builder3d/` sirve `api.js`/`rights.js`/`viewer.js`/`models.js`/
  `builder3d.css` con SHA-256 idénticos a este snapshot, home de
  76.415 B sin referencias a builder3d y `rights.js` con 200 (la
  nota de 404 de NS011 queda obsoleta).
- Defecto corregido (solo `public/builder3d/viewer.js`): `destroy()`
  no salía de pantalla completa ni retiraba el modo inmersivo.
  Cerrar el visor en inmersivo (iPhone, sin Fullscreen API) dejaba
  `.b3d-immersive` (fijo, inset 0, z-index 999) sobre el panel ya
  destruido, tapando la página y heredándose al reabrir; en
  fullscreen real el panel quedaba vacío en pantalla completa.
  Ahora un único `fullscreenTarget` compartido entre el botón y
  `destroy()`, que retira la clase y llama a `exitFullscreen()` solo
  si el elemento en fullscreen es el propio (no uno ajeno).
- Test nuevo en `builder3d-marathon.test.js` (fallaba antes del
  arreglo): 36/36 con marathon+rights+touch+integration y
  `node --check viewer.js` OK. Sin capturas: cambio de ciclo de
  vida, no visual; verificación en iPhone real pendiente de Gabi.
- Pendiente honesto: 148 GLB PCM-016/017 sin transferir por
  ChatGPT (no integrados, destinos/hashes intactos), benchmark
  físico RTX 5070/Iris Xe/M5/iPhone y revisión visual
  Gabriel/Roberto. Sin main/merge/producción/force/gastos.

### Marathon continuación 16/12 05:20 CET — resaltado de selección

- HEAD de partida reverificado `409fcd06` en `preview/pc-builder-3d`,
  PR #341 borrador. Propagación preview aún pendiente: a las 05:25 CET
  `/builder3d/viewer.js` servido seguía siendo el anterior a `409fcd06`
  (79.798 B, SHA-256 `90e64d0c…`, sin fullscreenTarget/destroy); no se
  declara verificado ni ese build ni este checkpoint hasta que la
  preview sirva el SHA nuevo.
- Defecto corregido (solo `public/builder3d/viewer.js`): el resaltado
  de selección guardaba el emisivo original por malla, pero las mallas
  de una pieza comparten instancia de material (caché por `makePart`
  en components.js y GLB): la segunda malla registraba como «original»
  el emisivo ya resaltado (`1d303d`/0,38) y al deseleccionar la última
  restauración dejaba la pieza teñida para siempre, acumulándose al
  seleccionar otra pieza. Los materiales en array (GLB multimaterial)
  ni siquiera se resaltaban. Ahora una entrada por instancia de
  material en `highlighted[]`, con deduplicación y soporte de arrays;
  restaurar ya no depende de que el objeto seleccionado siga vivo.
- Verificación visual local (Chromium/SwiftShader, laboratorio con
  módulos vendor/glb-parse de la preview, GPU procedural): antes, al
  deseleccionar quedaban 3 materiales en `1d303d/0.38`; después, todos
  vuelven a `000000/1`. Capturas antes/después revisadas en el ciclo;
  sin FPS físicos inventados.
- Test nuevo en `builder3d-marathon.test.js` (fallaba antes del
  arreglo): 37/37 con marathon+rights+touch+integration y
  `node --check viewer.js` OK. Resto de suite no ejecutable en
  snapshot parcial; no se declara verde.
- Pendiente honesto: propagación preview de `409fcd06` y de este
  checkpoint, 148 GLB PCM-016/017 sin transferir por ChatGPT (no
  integrados, destinos/hashes/contrato intactos), benchmark físico
  RTX 5070/Iris Xe/M5/iPhone y revisión visual Gabriel/Roberto.
  Sin main/merge/producción/force/gastos.

### Marathon continuación 16/12 09:20 CET — recuperación y push del resaltado

- El ciclo 05:20 cerró por timeout sin push: su corrección de resaltado
  (sección anterior) quedó solo en el snapshot local. HEAD remoto
  reverificado `409fcd06` en `preview/pc-builder-3d` (PR #341 borrador)
  antes de escribir; sin otro escritor activo.
- Este ciclo recupera esa corrección tal cual (`viewer.js`,
  `builder3d-marathon.test.js`, este STATUS) y la pushea como
  checkpoint. Verificación repetida en local: `node --check viewer.js`
  OK y 37/37 (marathon+rights+touch+integration).
- Suite completa del visor ejecutada en copia local con
  `vendor-three.module.min.js`/`glb-parse.js` de un snapshot anterior
  (no forman parte de este push): 60/61, con un único fallo
  preexistente en `builder3d-ns009.test.js` — su regex de
  `tryLoadGlbCable16` quedó obsoleta cuando NS011 añadió
  `rightsContext: RIGHTS_CONTEXT` a la llamada. Regex actualizada a la
  firma vigente (copia local idéntica a HEAD antes del cambio,
  SHA-256 `8d8ab2dd…`): suite completa 61/61 en esa copia local.
- Pendiente honesto: propagación preview de este checkpoint (verificar
  SHA servido tras el push; hasta entonces no declarado verificado),
  148 GLB PCM-016/017 sin transferir por ChatGPT (no integrados),
  benchmark físico RTX 5070/Iris Xe/M5/iPhone y revisión visual
  Gabriel/Roberto. Sin main/merge/producción/force/gastos; solo
  archivos del visor aislado, sin tocar compartidos con Roberto.

### Marathon continuación 16/12 11:20 CET — recuperación del checkpoint 09:20

- El ciclo 09:20 dejó el checkpoint verificado pero SIN pushear
  (timeout/interrupción en el push): la corrección de resaltado de
  selección del ciclo 05:20, la regex ns009 actualizada y este STATUS
  quedaron solo en el snapshot local. La frase «la pushea» de la
  sección 09:20 describe la intención de aquel ciclo, no un push
  confirmado; HEAD remoto reverificado a las 11:22 CET sigue en
  `409fcd06` en `preview/pc-builder-3d` (PR #341 borrador), sin otro
  escritor activo.
- Este ciclo (último de la maratón, hasta 16/12 12:00) recupera ese
  checkpoint tal cual, sin trabajo nuevo F1-F8: solo
  `public/builder3d/viewer.js`, `test/builder3d-marathon.test.js`,
  `test/builder3d-ns009.test.js` y este STATUS.
- Verificación repetida en local antes de pushear:
  `node --check public/builder3d/viewer.js` OK y 37/37
  (marathon+rights+touch+integration).
- Pendiente honesto: propagación preview de este checkpoint
  (verificar SHA-256 servido tras el push; hasta entonces no
  declarado verificado), 148 GLB PCM-016/017 sin transferir por
  ChatGPT (no integrados, contrato intacto), benchmark físico
  RTX 5070/Iris Xe/M5/iPhone y revisión visual Gabriel/Roberto.
  Sin main/merge/producción/force/gastos; solo archivos del visor
  aislado, sin tocar compartidos con Roberto ni el repo de Codex.

### Muestra PCM-017 y diagnóstico Cloudflare 16/12 13:10 CET

- HEAD remoto verificado `303b4b4`: 14 GLB PCM-017 originales
  (Axis, Prism, triple316, DIMM, torre, ATX, conector GPU16;
  LOD0+LOD1) descargados de GitHub y cotejados: SHA-256 y tamaño
  exactos contra el registro en los 14. Web 56/190, quedan 134;
  no regenerados ni sobrescritos.
- Cloudflare Pages: la preview sirve build anterior a `8057790`
  (viewer.js 79.798 B frente a 80.991 B en repo; incluye NS012
  api/rights) y los 14 GLB nuevos responden 404. Es decir, los
  despliegues de la rama dejaron de aterrizar tras `409fcd0` o
  están en cola/fallo de build; sin acceso al panel no se puede
  distinguir cola de error de build. Acción para Gabriel/Roberto:
  Cloudflare Pages → piezaclave → Deployments, rama
  preview/pc-builder-3d, revisar estado/log de los despliegues de
  `8057790` y `303b4b4`. Sin tocar main, billing ni contratar nada.
- Validación con servidor independiente (`dev-server.mjs`, NS012)
  y Chromium/SwiftShader: nueva muestra D `?preset=muestra017`
  (GPU triple316 + DIMM + torre + ATX PCM-017, caja Air, fuente/SSD
  GLB). Alta LOD0: gpu/board/ram/cooler `rendered=glb` sin
  fallback; baja LOD1: mismos activos `__lod1`. Cableado 17 rutas,
  0 omitidas tras corregir el obstáculo del conector GPU para que
  siga el ancla GLB renderizada (antes colisionaba con la caja
  procedural fantasma y omitía gpu-power). Ficha RAM de muestra
  corregida a 40 mm (altura real del DIMM; con 44 el adaptador lo
  rechazaba honestamente).
- Axis/Prism: selección y encaje verificados en emplazamiento de
  radiador 120×120×25 (Axis sin RGB, Prism con RGB, materiales
  mat_led_center/vane presentes). En la caja Air los emplazamientos
  frontales miden 118,64 mm y el trasero 116,48 mm: el marco de
  120 mm no cabe y no se fuerza; caen a fan_120/procedural con
  diagnóstico. Conector GPU16: anclas gpu16/exit y eje +Z/-Z en el
  GLB; terminal asentado en el puerto real de la triple316.
- Capturas reales (SwiftShader, no hardware físico):
  `~/workspace/piezaclave-3d/muestra-017/capturas/muestra017-alta.png`,
  `muestra017-baja.png`, `muestra017-rgb.png`.
- Tests locales 32/32 (marathon+rights+touch, con regresión nueva
  de la muestra); integración no ejecutable en snapshot parcial.
  Aislamiento NS012 y puerta de derechos NS011 intactos; solo
  archivos del visor. Asociación PCBox/Beep/MediaMarkt/Amazon
  preparada en COMMERCIAL-MAPPING sin equivalencias ni permisos
  inventados. Pendiente: despliegue Cloudflare, 134 GLB, benchmark
  físico y revisión Gabriel/Roberto.

### Cable EPS «chueco» 16/12 13:33 CET — corrección tras captura de Gabi

- Gabi lo vio primero: en la muestra, el EPS superior hacía un bucle
  ondulado sobre placa/RAM con clips que leían flotantes. Causa:
  `densify()` aplicaba la caída parabólica a cada tramo entre
  waypoints guía (joroba en cada waypoint, valle en cada tramo; en
  Air el tramo superior oscilaba y 443→457 mm), la ruta subía 12 mm
  antes de bajar al conector y la manga del clip se dimensionaba con
  el ancho de sección (16 mm) alrededor de un tubo de 7,2 mm, con
  lengüeta de costura suelta.
- Corrección (solo visor, NS011/NS012 intactos): la caída solo actúa
  en vanos libres largos (>90 mm, sin apoyo en los extremos) y suave
  (≤7 % de la proyección); el EPS recorre el borde superior en línea
  recta pegado a la bandeja (`trayX-18`), sin waypoint intermedio ni
  subida previa, baja en vertical al conector y lleva dos clips
  superiores sobre la ruta con pata a la bandeja. Frontal, ventilador
  trasero/frontales y cooler-fan: recorridos de canal apoyados sin
  ondulación. Manga de clip/velcro pegada al tubo en cables únicos
  (los mazos ATX/frontal/GPU conservan apoyo de conjunto) y costura
  solo en velcro.
- Auditoría de todas las rutas (6 chasis × estándar/premium,
  numérica + capturas perspectiva/lateral/superior/trasera en
  Air/Vista/Nano/Core mATX con servidor independiente y
  Chromium/SwiftShader): sin omisiones nuevas ni issues de colisión;
  reversiones verticales restantes ≤1,3 mm en filetes del suelo.
  Capturas antes/después en
  `~/workspace/piezaclave-3d/cable-chueco-017/capturas/`
  (`antes-air-placa-eps.png`, `despues-air-placa-eps.png`,
  `despues-air-lateral.png`, entre otras).
- Tests locales 65/65 (suite `builder3d-*.test.js` en copia con
  vendor/glb-parse de snapshot anterior, no incluidos en el push),
  con regresión nueva `test/builder3d-cable-eps.test.js`: EPS
  superior recto (Δy ≤1,5 mm) y clips sobre la ruta en los 6 chasis,
  y ninguna ruta de referencia ondula.
- Nota de estado: entre `303b4b4` y `2a24150` entró `42c82c3`
  (PCM-018: 88 PCM-016 + 46 PCM-017), así que la rama web ya tiene
  los 190 GLB; la sección anterior («quedan 134») queda superada.
  Pendiente honesto: propagación Cloudflare de este checkpoint
  (preview aún sin aterrizar despliegues desde `409fcd0`; no
  declarado verificado en preview), benchmark físico y revisión
  Gabriel/Roberto en hardware real. Sin main/merge/producción/force/
  gastos ni archivos compartidos con Roberto.

### NS013 PCM-021 16/12 — adaptador oficial, cableado Vista/Air

- Evidencia completa en `docs/builder3d/MUSE-STATUS.md`. Entrada
  Codex PR #17 `9328b79` leída (handoff/informe/validación), sin
  duplicar ni tocar Media Studio.
- `official.js`: compilador comercial PCM-021 en navegador,
  releases/catálogo/derechos separados y vacíos, 0 comerciales
  habilitados; modo comercial del visor sin heredar GLB
  experimentales ni terminal 16 pines GLB; API 1.1.0. Fixture
  sintético M.2 monta en LOD0/LOD1 solo en test.
- Cableado premium: omisiones Air/Vista/Nano/Line/Core corregidas;
  6 chasis × estándar/premium con 0 omitidos y 0 issues en montajes
  de referencia.
- Tres montajes renderizados desktop/móvil con servidor
  independiente y SwiftShader etiquetado (capturas y métricas en
  MUSE-STATUS; FPS físico pendiente de Gabriel).
- Cloudflare: preview sigue en build NS012 `2d252a9`, bot marca
  Build failed en `0e9c23a`; límites/tamaño GLB descartados con
  evidencia; causa exacta requiere log del panel. No declarado
  verificado en preview hasta que sirva los hashes nuevos.
- Tests 70/70. Solo rama experimental, sin main/portada/PR #353/
  compartidos/force/gastos.

### NS014 16/12 — PiezaClave 3D Studio

- `/builder3d/` rediseñado como aplicación independiente: espacios
  Montaje/Estética/Inspección/Presupuesto, panel de componentes con
  selector visual (búsqueda/filtros), visor central, ficha
  contextual plegable, barra de montaje/presupuesto; móvil con panel
  inferior, ≥44 px y safe areas. Sin jerga interna en interfaz
  normal; ilustrativo indicado; presupuesto sin precios inventados.
- Módulos `studio/catalog.js` (proveedor sustituible, 9 categorías,
  plantillas), `studio/state.js` (undo/redo, enlace, guardado
  local), `studio/studio.js/css`; motor con `chrome:'minimal'`
  aditivo; API 1.2.0 `mountStudio`. Arquitectura y evidencia en
  `STUDIO-ARQUITECTURA.md` y `MUSE-STATUS.md` §7.
- Capturas antes/después 375–1920 y flujo de interacción con
  servidor local SwiftShader (emulador). Tests 75/75.
- Rama temporal sin `preview/*` para no consumir Cloudflare; sin
  main/portada/PR #353/comercial sin derechos. Push pendiente de
  tarjeta de aprobación; benchmark físico pendiente.

### NS015 16/12 — Selector profesional y biblioteca de montajes

- Sobre la rama temporal `ns014/piezaclave-3d-studio` (Studio
  `2afad21` desde NS013 `727165b`; sin despliegue Cloudflare por no
  ser `preview/*`). Auditoría 4 modos × desktop/tablet/móvil,
  botones, consola, memoria, persistencia/enlace/undo; corregido
  stack overflow de selección bidireccional (`fromViewer`).
- Búsqueda multitoken, facetas, orden, solo-encajan, tarjetas con
  encaje motivado y ficha previa; biblioteca de montajes con
  nombre, duplicar/renombrar/borrar, export/import JSON, vaciar y
  completitud. Registros experimental/comercial separados, 0
  comerciales sin derechos. Tests 79/79. Evidencia MUSE-STATUS §8.

### Hotfix Cloudflare + NS016 16/12

- Causa: falta `scripts/pages-build.mjs` en la rama experimental
  (existe en main). Candidata `hotfix/cloudflare-pages-integration`
  desde ns014 + web de main + NS016, sin despliegue (no `preview/*`).
  Build local exacto Node 22.23.4/npm 10.9.9 sin credenciales:
  exit 0, 5.543 estáticas, builder3d en salida. Tests 88/88.
  Preview sin actualizar hasta autorización de despliegue único.
- NS016 P1/P2: prefs normalizadas, biblioteca 24 sin borrado
  silencioso, RGB apagado prevalece, restauración completa, vaciar
  en un undo, plantillas sin conflictos, zonas RGB, perfiles de
  ventiladores, flujo orientativo, fondos/iluminación, presets.
  Evidencia MUSE-STATUS §9.

### NS017 UX Layout Recovery + Cable Management 16/12

- P0 layout: grid areas explícitas, 4 combinaciones de paneles y
  anchos 375-3440 verificados con rects; visor nunca nulo.
- Rediseño limpio sin degradados/óvalos, iconos vectoriales, cubo
  de orientación, aislar/centrar, tutorial, A/B, restablecer
  interfaz, toast 4 s. Catálogo 62 piezas, 0 registradas sin
  exponer (AIO pro incluidos); refrigeración Aire/AIO/personalizada
  (recepción PCM-022).
- Cables: referencia 6 chasis 0/0; ATX GPU corta corregido;
  2 codos PWM documentados y omisiones honestas con causa.
  Cable Studio (color/peines/sujeción) + inspección/aislamiento.
- Tests 94/94. Rama temporal; preview sin desplegar hasta
  autorización. Evidencia MUSE-STATUS §11.

## NS018 (16/12/2026, rama temporal `ns018/studio-cable-engine`)

NS017 desplegado en preview (merge `d3f0025`, PR #377, 94/94,
build exacto exit 0, 190 GLB conservados). NS018 sin desplegar:
mangueras AIO Vista/Max/Air en puertos reales (`hosePortsFor`,
renderedPorts.cooler), Air sin caída procedural de caja, terminales
con perfil/orientación auditada, rutas from/to, modo inspección,
accesorios procedurales interactivos, español natural, foto.
Tests 101/101. PCM-022 binarios no disponibles ni servibles
(webDistribution=false); contrato en `NS018-PCM022-023.md`,
evidencia en MUSE-STATUS §12. Codex sin cuota, sin esperar PCM-023.

## NS019 (16-17/12, rama temporal, sin despliegue)
Preview = NS017 `d3f0025`; NS018 `ec3a1d8` temporal no desplegado
(verificado por HEADs). NS019: omisiones premium Air/Vista/Max
resueltas en montajes auditoría (0/0), Core/Line sin radiador
inventado, RAM RGB off desaturada, Nano malla, trasera legible +
bandeja retirable, UI sin duplicados/truncados, oclusión raycast.
Detalle y checkpoints en `MUSE-STATUS.md` §14.
