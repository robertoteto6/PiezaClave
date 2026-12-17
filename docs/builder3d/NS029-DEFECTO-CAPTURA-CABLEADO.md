# NS029 · Defecto de captura: aspas planas, placa/perforaciones y cable flotante

Imagen analizada: `~/workspace/user/media_library/image/download.png`.
Espejo de trabajo: `~/workspace/piezaclave-3d/ns029/work`.
No se tocaron previews, `main`, copias bloqueadas ni GPU. Sin navegador:
identificación por catálogo/registro/diagnóstico en código, geometría GLB
parseada en Node/Python y rutas calculadas con `adapter.js`.

## 1. Identificación exacta (GLB o fallback procedural)

La captura mezcla GLB y procedural: eso es en sí el defecto. El visor
construye primero el procedural (`buildObject`/`makePart`) y lo sustituye
cuando llega el GLB (`viewer.js replaceType`, `tryLoadGlb`); si el GLB está
pendiente, rechazado, bloqueado por derechos o la pieza elegida no tiene
GLB, queda el procedural. La imagen sola no distingue pendiente/rechazado/
elección sin GLB: lo confirma el diagnóstico (`components.case.state`,
`components.case.fallback`, `glbRejections.case`, `glbPending`, y en
`fans[]` la entrada `placementId:"case-rear"` con `rendered`, `assetId`,
`requestedAssetId`, `fallbackReason`, `fit`).

| Elemento en captura | Evidencia | Pieza / asset exacto | Rama |
|---|---|---|---|
| Ventilador trasero, 9 aspas blancas planas tipo pétalo, marco cuadrado negro, buje oscuro con anillo cian | `fan()` en `components.js`: `blades=9`, `bladeGeo()` extruye una forma 2D de pétalo con `depth=r*0.045`, pitch máx. 0,42 rad, tono de caja `0x9fb0bd`, buje cilíndrico con acento/glow. Ningún GLB de ventilador tiene aspas blancas planas de 9 pétalos con ese buje. | Procedural `fan:case-rear` (`rendered:'procedural'`, `assetId:null`). No es `pro_prism` (9 aspas ARGB ópalo, pero el adaptador de caja nunca lo selecciona para `case-rear`) ni `pf_fan120_argb_black` (sin ruta de selección a este placement). | Fallback procedural de caja |
| Ventilador de disipador oscuro, aspas curvas tipo hoz, buje liso, aro redondo, sin marco cuadrado ni glow; pila de aletas cuadrada detrás y puntas de heatpipe cobrizas arriba | GLB de torre con rotor de 7 aspas (componentes conexos del nodo `fan_rotor_01`: 7×308 vértices), Ø108 mm, materiales `mat_impeller/mat_boss/mat_copper`. El procedural de torre reutiliza el fan de 9 pétalos con marco cuadrado: no coincide. | Por defecto (plantilla Gaming): pieza `ejemplo-torre-pro-glb` → `pro_tower@1.0`, `models/pro_tower__v1.0.glb` (LOD1: `pro_tower__lod1@1.0`, `models/pro_tower__lod1__v1.0.glb`), 126×158×88 mm, nodos `tower_fins/tower_frame/fan_rotor_01`. Alternativa visualmente cercana: `ejemplo-torre-glb` → `cooler_tower-158__grafito@1.0` (misma envolvente/nodos, añade `mat_cyan`); es la de la plantilla Compacto, menos coherente con placa ATX GLB de la captura. Confirmar con `components.cooler.assetId/state/lod`. | GLB |
| Placa negra, disipador VRM plateado estriado, marco de socket plateado con rejilla de contactos dorados visible junto al disipador | El procedural `makeBoard()` no tiene rejilla dorada de pines. GLB ATX 244×305×36 mm, un solo nodo malla `mobo`, materiales `mat_blackpcb/mat_silver/mat_gold/mat_obsidian/mat_housing/mat_anodized`. | Por defecto: `ejemplo-placa-atx-pro-glb` → `pro_atx@1.0`, `models/pro_atx__v1.0.glb` (LOD1 `pro_atx__lod1@1.0`). Alternativa: `ejemplo-placa-atx-glb` → `motherboard_atx__grafito@1.0` (misma envolvente/anclajes, materiales con cian/carbono; es la de Premium con AIO, menos probable con torre). Confirmar con `components.board.assetId`. | GLB |
| Perforaciones grandes tipo panal tras el ventilador trasero | `meshPanel()`/`meshAlpha()` en `components.js`: plano único con textura alfa (128×128, círculos r=14,7 px, paso 32 px, repeat `mm/52`) → paso ≈13 mm, agujero Ø≈11,9 mm, ligamento ≈1,1 mm, `alphaTest:0.45`, sin espesor de chapa. | Procedural de caja. Si el GLB de caja hubiera cargado, el adaptador añade overlay de rejilla trasera (disco + anillos concéntricos + barras), que no es el panal de la captura. | Fallback procedural de caja |
| Cable negro flotante sobre el disipador | Ver §3: no es un duplicado erróneo, son dos rutas reales superpuestas (`eps` + `fan-rear`). | Rutas `eps` y `fan-rear` de `adapter.js cableCandidates()`. | Código de rutas |

### Rama GLB prevista para el trasero (cuando la caja carga)

Plantilla por defecto (Gaming): caja `ejemplo-caja-air-glb` →
`case_air__black@1.0` (`models/case_air__black__v1.0.glb`, LOD1
`case_air__black__lod1@1.0`), ventilador preferido `pro_axis@1.0`
(`models/pro_axis__v1.0.glb`) con fallback `fan_120__grafito@1.0`
(`models/fan_120__grafito__v1.0.glb`, LOD1 `fan_120__grafito__lod1@1.0`).

Defecto de datos: el placement trasero por defecto mide
116,48×116,48×31 mm (centro ≈[-26,388,-207], r=53) y `fanFit('pro_axis')`
falla: marco 120×25 > envolvente 116,48×31. El fallback
`fan_120__grafito` también es 120×120×25, así que tampoco encaja; se
renderiza igualmente sin escalar/deformar, con diagnóstico de
incompatibilidad. Además `selectFanProfile()` (perfil solicitado en
diagnóstico) devuelve `null` para este placement con RGB y en general
puede diferir del ventilador realmente renderizado: el diagnóstico no
debe leerse como identidad visual.

## 2. Deficiencias geométricas para Codex (Blender MCP)

No compensar con luz/material: son defectos de geometría, anclajes y
contrato de datos. Aceptación = geometría y anclajes verificables en el
GLB (nodos, bounds, extras), no un render más bonito.

### Ventilador procedural (lo que se ve en la captura)

- Aspa = pétalo 2D extruido plano: sin barrido (sweep), sin torsión a lo
  largo del radio, sin variación de cuerda real, sin rake, bordes de
  ataque/salida sin espesor ni radio, raíz sin filete al buje y punta
  que termina a ≈0,87·r dejando ≈7 mm hasta el aro en el trasero
  (r=53). Se lee como flor, no como impulsor.
- Marco de barras-caja, sin garganta circular, labio de entrada,
  difusor de salida, refuerzos de esquina, agujeros de montaje a paso
  105 mm (120 mm) ni pads antivibración con geometría.
- Buje/motor de cilindros simples; brazos de estátor caja; sin salida
  de cable, conector PWM ni tapa de rodamiento con junta.
- El tono claro es el color procedural de caja, no un ventilador blanco
  seleccionado: si el fallback debe verse, su identidad visual y el
  diagnóstico tienen que ser honestos.

### `pro_axis@1.0` / `fan_120__grafito@1.0` (GLB previstos)

- Marco 120 mm contra envolvente de placement 116,48 mm: o se corrige
  la relación placement/marco en datos o se suministra un ventilador
  que encaje; nunca escalar/deformar el GLB para que entre.
- `pro_axis`: rotor Ø111,4 mm, 7 aspas, anclaje PWM en extras
  (`[-0.007,-0.060,0]` m, eje -Y) y tornillos a paso 105. La ruta
  `fan-rear` termina en un conector genérico de esquina: falta contrato
  anclaje↔terminal para que el cable nazca donde el GLB dice.
- `fan_120__grafito`: rotor Ø108 mm, aspas oscuras, **sin anclajes de
  conector en extras**. Añadir PWM (posición+eje), tornillos y nodos
  semánticos separados: marco, garganta, estátor, rotor, buje, pads,
  cable, conector. El nodo rotor ya existe; conservarlo en LOD1 con
  misma silueta, Ø y anclajes.

### Torre `pro_tower@1.0` (y `cooler_tower-158__grafito@1.0`)

- Nodos `tower_fins` (126×158×64), `tower_frame` (123×123×24),
  `fan_rotor_01` (Ø108, 7 aspas, profundidad 12,6). Solo anclaje
  `cold-plate` en extras: **sin salida de cable PWM, sin conector, sin
  anclajes de clips de alambre ni de herrajes de montaje**. La ruta
  `cooler-fan` usa terminal genérico derivado del placement: inventado.
- Modelar: paso/espesor de aletas individuales y bordes plegados,
  placas laterales, tapa superior, curvas y tapas de heatpipe, placa
  fría, brazos/tornillos de montaje, marco y clips del ventilador,
  canal de cable. Aro de entrada, relieve raíz/punta de aspa y junta
  de tapa de buje con geometría, porque buje/aro oscuros se funden sin
  separación (no resolverlo solo con luz).
- LOD1 debe preservar envolvente, Ø de rotor, tapas de heatpipe y
  posiciones de anclaje. El fallback procedural de torre (aletas-caja +
  fan de 9 pétalos con marco cuadrado) no es sustituto aceptable.

### Placa `pro_atx@1.0` (y `motherboard_atx__grafito@1.0`)

- Un solo nodo malla `mobo` (15.812 tris LOD0): impide inspección/
  sustitución semántica. Separar nodos: PCB, socket, VRM, DIMM, PCIe,
  chipset, E/S, cabeceras.
- Anclajes en extras solo: CPU, 4×DIMM, 3×PCIe x16, 24 pines. **Faltan
  EPS, CPU_FAN, SYS_FAN, USB, audio, ARGB, SATA, panel frontal y
  separadores**: todas esas rutas terminan en posiciones genéricas de
  `boardHeaders()` en `adapter.js`, no en anclajes del GLB. Publicar
  posición+eje de inserción exactos por cabecera para que las rutas
  dejen de adivinar (sin inventar anclajes en JS).
- Geometría a modelar: retención y palanca del socket (los contactos
  dorados necesitan marco/receso, no puntos de material), aletas VRM
  reales, pestillos DIMM/PCIe, disipador de chipset, shield y puertos
  E/S, condensadores, pines/shrouds de cabecera, espesor de borde PCB,
  agujeros y separadores de montaje.

### Caja `case_air__black@1.0` y perforaciones procedurales

- Perforación procedural = textura alfa en plano: agujeros Ø≈11,9 mm a
  paso ≈13 mm con ligamento ≈1,1 mm, sin espesor, pared de agujero,
  rebaba/borde enrollado ni paralaje; con alpha-to-coverage moirea y
  se lee impresa. Sustituir por chapa perforada real con espesor y
  paso/diámetro documentados, o rejilla de barras con geometría.
- El GLB ya trae nodos `case_rear/case_tray/case_grommets/case_routing`
  y metadata de abertura EPS de bandeja (centro [84,440,-187] mm,
  tamaño [6,16,58] mm), pero `CHASSIS_PROFILES` en JS no expone
  aberturas de bandeja y `cableGrommets()` solo crea pasacables del
  canal frontal: las rutas no pueden usar esa abertura sin contrato de
  datos nuevo. Alinear geometría de abertura/pasacables con la metadata
  y exponerla en el perfil.
- Apertura/rejilla trasera y slots PCIe/E/S integrados en el GLB, no
  solo overlay procedural de anillos/barras; agujeros de montaje del
  ventilador trasero a paso correcto y gap de panel coherente con el
  placement (116,48 mm). Si las rutas deben apoyarse en clips de
  bandeja/borde superior, modelar y publicar esos puntos; no inventarlos
  en JS.

## 3. Cable flotante: causa y corrección

No era un duplicado: son dos rutas reales que coincidían.

Antes (montaje por defecto, borde superior de placa y=425):

- `eps`: recorrido superior a y=449 (boardTop+24), x=60, radio 3,6.
- `fan-rear`: recorrido superior a y=449 (boardTop+24), x=56, radio 2.
- Separación entre ejes 4 mm < suma de radios 5,6 mm: los tubos se
  interpenetraban y se leían como un único cable negro, ≈39 mm sobre el
  marco del ventilador de torre (tope ≈410), con vanos sin apoyo de
  >200 mm (fan-rear: un clip en cada extremo; EPS: canal→primer clip
  superior >200 mm). `validateCableRoutes()` no comprobaba
  interpenetración ruta-ruta ni longitud de vano sin apoyo.

Corrección en `work/adapter.js` (sin anclajes nuevos; clips del tipo ya
existente, cuya pata a la bandeja dibuja `supportMesh()` en
`components.js`):

1. EPS baja su recorrido superior a boardTop+18 (y=443 por defecto).
   A +14 el codo de bajada al conector caía a radio 17 < minBend 18;
   pegarlo a la bandeja (trayX-12) hacía rozar la bajada diagonal con
   la esquina del PCB (`eps|board-pcb` en 140 combos de la matriz).
2. `fan-rear` conserva boardTop+24 con tope H-20: bajarlo a +5 cruzaba
   el bloque E/S en cajas con trasero bajo (case_mid) o el marco
   trasero con trasero alto (Vista), y el tope H-30 cruzaba E/S en
   case_mid. Separación resultante: 6 mm en y, 4 en x, 7,2 mm entre
   ejes > 5,6 mm.
3. Clips intermedios en ambos recorridos superiores: EPS cada ≤≈80 mm
   (incl. clip en la diagonal canal→borde en montaje con cubrefuente) y
   fan-rear en tercios. Vano superior máximo por defecto: EPS 75 mm,
   fan-rear 79 mm.
4. Bridas duplicadas: el velcro premium ya no se añade a <12 mm de una
   fijación existente (antes caía concéntrico sobre el clip del canal
   EPS), y tras pegar apoyos a la ruta real se descarta toda fijación a
   <9 mm de otra anterior en la misma ruta, salvo peine de mazo
   (fan-front-0 llevaba clip+velcro a 2 mm en todos los montajes).

Verificación por defecto (standard y premium): 17/19 rutas, 0 omitidas,
0 issues de `validateCableRoutes()`, distancia mínima EPS↔fan-rear
7,21 mm.

## 4. Auditoría de cableado en montajes extremos

Matriz A (amplia, incluye incompatibles a propósito): 188 combos
montaje×modo, 2.497 rutas. Antes y después de la corrección: mismas
omisiones e issues, mismo nº de rutas. Omisiones dominantes por
incompatibilidad dimensional (placa ATX en Nano/Core: `board-form` ×48
por ruta) y por radiador sin banco (`aio-pump` ×28, `aio-control-usb`
×14). Issues de validación preexistentes, sin cambios: `aio-fans|bend`
×18, `hose-0|bend` ×4, `hose-1|bend` ×4, `front-usb3|bend` ×1.

Matriz B (compatible, bundle-aware): 92 combos (plantillas + 5 chasis ×
7 disipadores + Core mATX, Nano ITX/SFX, Vista 330+AIO360, Max 330,
procedural completo), 1.663 rutas.

- Omitidas honestas (diagnóstico, no borrado silencioso):
  `gpu-power-0|glass` ×4, `gpu-power-1|glass` ×2 (conector contra
  cristal en GPU ancha), `fan-rear|fan:case-rear` ×6 y
  `hose|fan:case-rear` ×6 (AIO superior contra marco trasero),
  `aio-pump|dimension:radiator-mount` ×24,
  `aio-control-usb|dimension:radiator-mount` ×12,
  `cooler-fan|dimension:cooler-height` ×2.
- Curvas: `aio-fans` radio 3–9 mm < minBend PWM 10 en 12 combos (p. ej.
  Premium AIO360: 8 mm y 3 mm junto al radiador); mangueras radio
  17/24 mm en 2 combos. Preexistente, registrado, no tocado aquí.
- Terminales: ningún extremo a >12 mm de un conector de su mazo; ninguna
  ruta sin conectores salvo mangueras (racores). Las hebras secundarias
  (atx24-1..5, front-panel-1..3, fan-front) comparten conector/apoyos
  de la hebra 0 por diseño de mazo; el terminal propio de cada
  ventilador frontal no existe como conector separado.
- Suspendidos/vanos: los vanos largos restantes son tramos en reposo
  (bajo cubrefuente, suelo, canal trasero), no flotantes; excepciones a
  vigilar: `aio-control-usb` corre alto sobre la placa en AIO premium
  con apoyos solo en extremos (añadir clip exige comprobar que su pata
  a bandeja no cruce RAM/ventiladores de radiador: `supportMesh()` no
  valida la pata), `cooler-fan` en torre trasera pasa sobre la torre y
  `front-audio/front-usb3` acumulan vano en canal. `validateCableRoutes`
  no comprueba vano sin apoyo, interpenetración ruta-ruta, pata de clip
  cruzando componentes ni pata que no llega a bandeja (solo se dibuja
  si 4 < trayX-x < 72).
- Interpenetraciones ruta-ruta restantes (muestreo de puntos, ejes <
  suma de radios): `eps/aio-control-usb` ×11 (mín. 1,7 mm),
  `eps/cooler-fan` ×12 con disipador bajo (2,2 mm),
  `fan-rear/aio-fans` ×16 (3,6–3,8 mm). Preexistentes; el par de la
  captura (`eps/fan-rear`) queda a 7,2 mm en el montaje por defecto y
  > suma de radios en toda la matriz B (test de regresión).
- Bridas: duplicadas concéntricas eliminadas (§3.4; quedan 14 pares a
  11 mm en premium, mangas separadas, no concéntricas); peine de mazo
  conservado como función distinta.

## 5. Test de regresión y comandos

Nuevo: `~/workspace/piezaclave-3d/ns029/tests/cable-defecto.test.mjs`
(sin navegador; rutas/constantes de `adapter.js` + catálogo):

- EPS/fan-rear presentes, sin omisión ni issue en el montaje por
  defecto (standard/premium), ejes > suma de radios, alturas
  boardTop+18/+24, ≥4 clips superiores por ruta y vano superior ≤90 mm.
- Sin fijaciones duplicadas a <9 mm en ninguna ruta de las plantillas.
- Matriz extrema compatible: ninguna omisión/issue fuera de la lista
  preexistente conocida y EPS/fan-rear sin interpenetrar donde coexisten.

Resultados:

```text
node --check work/adapter.js && node --check tests/cable-defecto.test.mjs  OK
node --test tests/cable-defecto.test.mjs   3/3 pass
node --test tests/engines.test.mjs         28/28 pass
```

## 6. Pendiente / no hecho

- Confirmar rama exacta de la captura con diagnóstico en vivo
  (`glbPending/glbRejections`, `fans[case-rear]`, `components.*.assetId`):
  sin navegador no se puede distinguir GLB pendiente de rechazado o de
  elección sin GLB.
- Geometría/anclajes GLB de §2: trabajo de Codex Blender MCP, no de
  rutas. En particular marco 120 vs placement 116,48, anclajes
  EPS/CPU_FAN/SYS_FAN de placa, PWM de torre y de `fan_120__grafito`, y
  contrato de aberturas de bandeja.
- Curvas AIO/mangueras e interpenetraciones ruta-ruta de §4: registradas,
  fuera del defecto de captura; corregirlas exige replanificar esas
  rutas y validar patas de clip, no un ajuste local.
- Sin despliegue: previews/main intactos; producción requiere revisión
  Gabriel/Roberto y autorización expresa separada de Gabi.
