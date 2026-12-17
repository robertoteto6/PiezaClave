# MUSE-STATUS — NS013 PCM-021 (16/12/2026)

Fuente de verdad del visor: `STATUS.md`. Este archivo recoge la
evidencia NS013. Base: rama `preview/pc-builder-3d` en `0e9c23a`,
PR #341 en borrador. Entrada Codex: Media Studio PR #17,
`9328b79`, `docs/PCM-021/MUSE-HANDOFF.md`, `INFORME.md`,
`VALIDACION.json` (leídos; no se duplica su trabajo ni se toca su
repositorio).

## 1. Adaptador de modelos oficiales y registros separados

- `public/builder3d/official.js` adapta el compilador PCM-021 de
  Codex (`official-registry.mjs` + `pack-official.mjs`) a módulo de
  navegador: `compileOfficialRegistry`, `compileCommercialRegistry`,
  `registryForLod`, `inspectCandidate`, `packOfficialLevel`
  (SHA-256 con WebCrypto, sin Node). Procedencia citada en cabecera.
- Tres fuentes separadas y vacías: `OFFICIAL_RELEASES`,
  `OFFICIAL_CATALOG`, `OFFICIAL_RIGHTS`. El registro comercial no
  hereda los 190 GLB experimentales ni el terminal GLB de 16 pines;
  en modo comercial ese terminal es procedural ilustrativo.
- `createViewer(el, {mode:'commercial', territory, officialRegistry,
  viewerCommit})`; por defecto experimental ES, sin cambio de
  comportamiento. API pública 1.1.0 (`api.js`).
- Puerta NS011 antes de caché/red también en comercial; identidad
  exacta fabricante/MPN/SKU/revisión/variante/GTIN, evidencia HTTPS,
  `affiliateDisplay`, territorio, caducidad, duplicados y hash
  verificados; cualquier diferencia rechaza.
- **0 activos comerciales habilitados** (correcto: sin derechos
  documentados no se activa ninguno).
- Verificación renderizada del modo comercial vacío (Chromium/
  SwiftShader, servidor independiente): `officialAssets: 0`, los 8
  componentes `procedural-no-glb-registered`, API 1.1.0.
- Fixture sintético M.2 solo en test: compila, inspecciona y monta
  por `tryLoadGlb` comercial en LOD0 y LOD1, con selección de
  secundarios LOD1; rechazos probados (SKU, revisión, caducidad,
  afiliación, mount, commit obsoleto, duplicados, territorio, hash).

## 2. Cableado Vista/Air (y resto de chasis)

Omisiones premium antes: Air `front-audio` (shroud); Vista
`front-usb3` (tray) y `front-audio` (floor); Nano usb3/audio (psu);
Line/Core `front-audio` (shroud). Causas: cabeceras bajas bajo el
shroud, recorrido bajo con caída dentro del panel/suelo, cruce de
bandeja fuera de grommet en doble cámara, rutas altas que terminaban
en el canal y no en la cabecera, descenso Nano a través de la PSU
frontal.

Corrección en `adapter.js`: cabeceras bajas en el borde inferior de
placa; recorrido bajo apoyado sin caída respetando shroud/suelo/
cabecera/GPU; cruce de bandeja solo por grommet; aproximación USB3
desde el frente hasta la cabecera real con conector asentado;
descenso Nano por delante de la PSU; ARGB/USB2 altos hasta su
cabecera. Resultado numérico (montajes de referencia):

| Chasis | Estándar | Premium | Omitidos | Issues |
|---|---|---|---|---|
| Air | 17 | 19 | 0 | 0 |
| Vista | 14 | 16 | 0 | 0 |
| Nano | 14 | 16 | 0 | 0 |
| Line | 16 | 18 | 0 | 0 |
| Max | 17 | 19 | 0 | 0 |
| Core | 16 | 18 | 0 | 0 |

## 3. Tres montajes desktop/móvil y métricas

Servidor independiente NS012 + Chromium headless SwiftShader
(**software, no RTX/Iris Xe/iPhone**; CPU compartida). Capturas en
`~/workspace/piezaclave-3d/ns013-pcm021/capturas/`
(`a-compacto-desktop.png`, `b-premium-desktop.png`, `c-movil.png`),
inspeccionadas: montajes renderizan con GLB locales de la preview
antigua (42 publicados), sin overflow horizontal en móvil.

- A compacto desktop (alta, LOD0): 174 draw calls, 101.026
  triángulos, heap JS 26,5 MB, caché GLB 3 entradas/2,63 MB,
  primer render 480 ms, frame p50 1.864 ms / p95 2.399 ms,
  rAF 0,4 FPS SwiftShader. Cableado 15 rutas; `cooler-fan` omitido
  por dimensión honesta (torre 158 > límite 155 de la caja).
- B premium desktop (ultra, LOD0): 191 draw calls, 129.832
  triángulos, heap 36,7 MB, caché 6/3,22 MB, primer render 258 ms,
  frame p50 1.798 ms SwiftShader; GLB de GPU/AIO/caja aún
  `procedural-pending-glb` al capturar (parseo CPU lento), placa/
  RAM/SSD/PSU en GLB. Cableado 22 rutas; `fan-rear` omitido
  (`fan:case-rear`).
- C móvil 390×844 (baja, LOD1): 165 draw calls, 50.490 triángulos,
  heap 16,6 MB, caché 1/0,69 MB, primer render 295 ms, frame
  p50 44 ms (5 muestras, SwiftShader), 16 rutas, 0 omitidos,
  GPU LOD1 en GLB, sin overflow.

Carga diferida/caché/LOD: Three solo al abrir; solo GLB
seleccionados; caché LRU ≤6 MB verificada en las tres capturas;
LOD0 alta/ultra y LOD1 baja/móvil; auto-calidad con histéresis e
iluminación existentes sin regresión. FPS físico pendiente de
Gabriel (RTX 5070, Huawei Iris Xe, iPhone 13 Pro).

## 4. Cloudflare Pages: diagnóstico

- Preview sirve el build NS012 `2d252a9`: `viewer.js` 79.798 B,
  SHA-256 `90e64d0c06da…`, idéntico a ese commit. Los builds desde
  `409fcd0` no aterrizan.
- Bot de Cloudflare en PR #341 (16/12 12:43 UTC): último commit
  `0e9c23a`, **Build failed**, despliegue
  `e9a390aa-429f-4ca0-9a8b-c9f2bd53eb99` (sin alias servido).
- Descartado por evidencia: límites del plan gratuito (190 GLB,
  72.696.932 B, máximo 2.297.656 B < 25 MiB; `public/` 241 archivos
  << 20.000), y tamaño GLB como causa (el fallo empieza en
  `409fcd0`, antes de los lotes grandes, con cambios solo de
  visor/tests/STATUS). Producción `piezaclavepc.es` responde 200.
- Sin acceso al panel no se puede distinguir comando de build/
  entorno Node, instalación de dependencias, cuota/concurrencia o
  ajuste del proyecto; no se inventa causa. Este checkpoint NS013
  dispara un build nuevo: si vuelve a fallar, Gabriel/Roberto deben
  copiar de Cloudflare Pages → `piezaclave` → Deployments → rama
  `preview/pc-builder-3d` → despliegue fallido las primeras líneas
  de error, comando de build y versión de Node. Sin contratar
  servicios ni tocar billing/main.

## 5. Recepción de modelos oficiales

Lista para cuando un fabricante responda (sin correos ni acuerdos
sin autorización de Gabriel): identidad exacta y CAD de origen con
hash → revisión de derechos independiente → evidencia y permiso de
afiliación/territorio/caducidad → revisión mecánica por SKU
(anclajes, envolvente, LOD) → `packOfficialLevel` LOD0/LOD1 →
`inspectCandidate` → montaje nativo en ambos LOD → entradas
separadas en releases/catálogo/derechos → bytes same-origin en
`./models/`. Revocación: retirar release e invalidar manifiesto y
caché CDN. Noctua sigue siendo el piloto CAD a autorizar por
escrito; Icecat nunca es entrada para generar modelos con IA.

## 6. Tests

`node --test test/builder3d-*.test.js`: **70/70** (65 previos + 5
NS013 en `test/builder3d-ns013.test.js`). Sin main, sin portada de
Roberto, sin PR #353, sin archivos compartidos, sin force.

## 7. NS014 · PiezaClave 3D Studio (16/12/2026)

Base NS013 `727165b`. Rama temporal derivada de la preview sin
prefijo `preview/*` (no consume compilaciones Cloudflare); sin main,
portada de Roberto, PR #353, compartidos, force ni gastos.
Arquitectura completa en `STUDIO-ARQUITECTURA.md`.

- `/builder3d/` es ahora Studio a pantalla completa: cabecera
  PiezaClave, espacios Montaje/Estética/Inspección/Presupuesto,
  panel de componentes, visor central, ficha contextual plegable,
  barra inferior de montaje/presupuesto; paneles plegables y
  redimensionables. Móvil: visor protagonista + panel inferior
  desplegable, ≥44 px, safe areas, sin overflow ni conflicto
  scroll/gestos. Sin jerga interna en interfaz normal (diagnóstico
  solo `?debug=1`), representación ilustrativa indicada siempre.
- Módulos nuevos `studio/catalog.js` (proveedor sustituible, 9
  categorías incl. ventiladores como perfil visual, plantillas
  Compacto/Gaming/Premium/Personalizado, enlaces legacy
  `?preset=` conservados), `studio/state.js` (undo/redo, enlace
  `?build=`, guardado local, holguras), `studio/studio.js` +
  `studio.css`. Motor intacto salvo opción aditiva
  `chrome:'minimal'`; API pública 1.2.0 con `mountStudio`.
- Selector visual con búsqueda/filtro/sustituir/quitar, selección
  bidireccional lista↔3D, cámara conservada al sustituir, guardado
  local, compartir enlace, estética e inspección reutilizando
  RGB/cristal/etiquetas/cableado/calidad/medidas/explosionada/
  exportación/pantalla completa del motor. Presupuesto sin precios
  inventados («sin datos comerciales»); 0 activos comerciales.
- Auditoría previa con capturas antes (desplegables técnicos, jerga
  visible, visor bajo el pliegue) y referencias BuildCores/
  PCPartPicker sin copiar diseño ni recursos (ver arquitectura).
- Validación local (servidor independiente, Chromium SwiftShader,
  emulador no físico): antes/después a 375/390/768/1024/1440/1920,
  sin overflow horizontal, 4 espacios y 9 ranuras en todos los
  anchos, flujo espacios/selector/búsqueda/sustitución/undo/redo/
  enlace/guardado/panel móvil. Capturas en
  `~/workspace/piezaclave-3d/ns014-studio/capturas/`.
- Tests `node --test test/builder3d-*.test.js`: **75/75** (70 NS013
  + 5 NS014). Pendiente honesto: push a la rama temporal (tarjeta
  de aprobación), benchmark físico RTX/Iris Xe/iPhone y revisión
  Gabriel/Roberto; preview Cloudflare sigue sin aterrizar (NS013).

## 8. NS015 · Selector profesional y gestión de montajes (16/12/2026)

- Rama temporal `ns014/piezaclave-3d-studio` creada desde NS013
  `727165b`; checkpoint Studio `2afad21`. Sin `preview/*`, así que
  no genera despliegue Cloudflare (regla de Roberto: solo
  `preview/*` despliega); sin main/PR #341/PR #353/producción/gastos.
- Auditoría previa: 75/75 tests; capturas 4 modos
  (Montaje/Estética/Inspección/Presupuesto) × desktop 1440 / tablet
  768 / móvil 390 sin overflow ni jerga, identidad PIEZACLAVE
  coherente; inventario de botones y clic de vistas, espacios,
  toggles, selector, biblioteca, undo/redo; persistencia local y
  enlace `?build=` verificados; heap 16–36 MB y rAF SwiftShader
  (emulador, no físico) en `ns015-studio/capturas/metricas.json`.
- Defecto real encontrado y corregido: `selectType` reentraría en
  `viewer.select → onSelect` hasta stack overflow al seleccionar
  desde el modelo; ahora la selección del motor usa `fromViewer`
  y no rellama al motor.
- Selector NS015: búsqueda multitoken sin acentos, facetas por
  categoría derivadas de la ficha (conector/largo, formato/socket,
  capacidad/módulos, potencia/modularidad…), orden por relevancia/
  encaje/nombre/medida, «solo las que encajan», contador, tarjetas
  con distintivo y motivos de encaje contra el montaje actual
  (Encaja/justo/no encaja/sin datos, solo con datos documentados),
  ver ficha con vista previa y «Usar esta pieza», limpiar filtros.
- Gestión de montajes: biblioteca local con nombre (guardar/
  cargar/duplicar/renombrar/borrar, máx. 24), exportar/importar
  JSON por portapapeles con validación, vaciar con deshacer y
  medidor de completitud con piezas que faltan.
- Registros separados intactos: catálogo experimental sin precios;
  comercial PCM-021 con 0 activos habilitados sin derechos.
- Tests 79/79 (75 + 4 NS015). Capturas en
  `~/workspace/piezaclave-3d/ns015-studio/capturas/`
  (12 modos + flujo + selector). Benchmark físico pendiente.

## 9. Hotfix Cloudflare Pages + NS016 (16/12/2026)

Causa exacta (Roberto): build `node scripts/pages-build.mjs`,
Node 22.23.4, npm 10.9.9, `npm clean-install --progress=false` OK;
único `MODULE_NOT_FOUND`: `scripts/pages-build.mjs` existe en main
(tras precios TradeDoubler) y no en la rama experimental. HEADs al
diagnosticar: main `d0ceb33`→`5e382ef` (avanzó durante el trabajo,
PR #373), preview `727165b`, ns014 `c0c5375`. Respaldos:
`backup/hotfix-20261216-main-d0ceb33` (=`5e382ef`),
`backup/hotfix-20261216-preview-727165b` (=`727165b`); el respaldo
de ns014 no se creó (tarjeta caducada, pendiente de aprobación).

Rama candidata `hotfix/cloudflare-pages-integration` desde ns014
(conserva los 190 GLB binarios, 72.696.932 B, nombres = registro
190/190; el conector no transfiere binarios, por eso no se parte de
main) incorporando los archivos web de main (portada, catálogo,
afiliación, precios, `pages-build.mjs`, `generate-static.mjs`,
TradeDoubler) + NS014/NS015/NS016. Sin `preview/*`: no despliega.
Diferencial pendiente conocido: snapshot sin borrados, quedan
`public/componentes/`, `featured-parts.js`, `real-enclosure-data.js`
y `real-platform-data.js` de la rama antigua (no referenciados por
la web nueva; borrar en la resolución con Roberto).

Reproducción local exacta (Node v22.23.4, npm 10.9.9, sin
credenciales TradeDoubler): `npm clean-install --progress=false`
OK; `node scripts/pages-build.mjs` exit 0, avisa de precios
commiteados y genera 5.543 páginas estáticas + sitemap con
`public/builder3d/` en la salida. Tests visor 88/88 (79 + 9 NS016).
Tests web en simulación local: 429/436; los 7 fallos son de la
simulación (faltaban CHANGELOG/cloudflare/binarios web que sí están
en el repo), no de la integración. Preview NO actualizada: falta
autorización para un único despliegue controlado.

NS016 P1 (defectos P0 documentados y corregidos): preferencias
URL/JSON/local sin normalizar → `normalizePrefs` whitelist/enums/
rangos en todas las entradas y defensa en el motor; biblioteca
borraba el montaje más antiguo al pasar de 24 → rechazo con aviso,
sin borrado silencioso (también duplicar y presets); RGB forzado
por ventiladores con luz → apagado prevalece; restauración
incompleta (exploded/conexiones/paneles/cine/autoRotate/color) →
`applyPrefs` completa + pestañas/espacio y sliders sincronizados;
vaciar en 8 commits → un solo undo; plantilla Compacto incompatible
(torre 158 > caja 155) → caja Core (sobran 6 mm) y test de
plantillas sin conflictos; encaje ampliado (socket refrigeración,
conector GPU↔fuente, formato fuente↔caja).
NS016 P2: zonas RGB por componente (material clonado por tipo),
color/brillo, perfiles de giro de ventiladores
(silencioso/equilibrado/rendimiento/parados), flujo de aire
orientativo por emplazamiento (no simulación térmica), cableado
visual existente, fondos e iluminación foto, presets estéticos
guardables. Capturas desktop/tablet/móvil 4 modos en
`~/workspace/piezaclave-3d/ns016-studio/capturas/` (SwiftShader).

## 11. NS017 · Studio Professional UX & Layout Recovery + Cable Management (16/12/2026)

Incidencia reproducida en local (captura antes): al plegar el panel
izquierdo, el visor caía en la columna de ancho 0 (CSS Grid sin
posiciones explícitas: los elementos visibles se auto-colocaban) y la
ficha ocupaba el espacio central con la cámara en columna, aunque el
motor seguía a 59 FPS. Corrección: `grid-template-areas`
left/center/right con `grid-area` explícito en los tres paneles,
regla para ambos plegados, área única en móvil y ficha como hoja
inferior en móvil. Verificado con `boundingClientRect` en las 4
combinaciones y anchos 375/390/768/1024/1440/1920/2560/3440, altura
reducida y zoom 200% (auditoría en
`~/workspace/piezaclave-3d/ns017-studio/`, SwiftShader emulador).

Rediseño limpio: sin degradados ni botones ovalados, iconografía
vectorial propia por categoría, miniaturas en selector, cubo de
orientación + Centrar/Aislar (aislamiento real en el motor),
ajustes gráficos separados, tutorial opcional, comparación A/B en
Presupuesto, Restablecer interfaz sin tocar el montaje,
notificaciones con auto-cierre (4 s) y selector que se re-renderiza
al cambiar la selección (sin estados obsoletos).

Catálogo: auditoría registro↔Studio — 22 piezas registradas no
expuestas (CPU AM4/AM5/LGA1700, placa ITX/mATX, fuente SFX, perfil
bajo, GPU 228/304 y pro 249/330, 9 perfiles RAM y los AIO pro con
`pro_pump`/`pro_rad240`/`pro_rad360`) ahora seleccionables; 62
piezas, 0 registradas sin exponer. Refrigeración en tres
subcategorías (Aire / Líquida AIO / Líquida personalizada); la
personalizada es arquitectura de recepción PCM-022
(`CUSTOM_LOOP_SLOTS`: depósito, bomba, radiador, bloques, tubos)
sin duplicar geometrías de Codex.

Cable Management (auditoría 6 chasis × referencia/AIO240/AIO360/
GPU228/GPU316, validadores sin relajar): referencia 0 omisiones y
0 issues en los 6. Corregidos: arco ATX con GPU corta (canal mínimo
borde de placa +58 mm; codo 17→válido en los 6 chasis), horquilla
de salida aio-fans y retorno fan-front, filete PWM más amplio y
EPS vertical pegado a bandeja. Defectos restantes documentados:
codo PWM aio-fans en Air+AIO360 (6 mm) y fan-front-0 en Core+GPU316
(5-6 mm); omisiones honestas con causa (EPS Core+GPU316 por
ventilador frontal, hose Vista+AIO360 por RAM, AIO sin banco
compatible según chasis, Nano con AIO incompatible). Cable Studio
en Estética (color de mazo, peines, sujeción velcro/brida/ninguna;
perfiles en presets estéticos) e inspección de cables con
aislamiento por ruta, sección/radio/sujeciones y causa de omisión.
Sin pinouts inventados; lógica separada de geometrías oficiales.

Tests: 94/94 (88 + 6 NS017). Rama temporal, sin despliegue:
preview requiere autorización de Gabriel. Pendiente: benchmark
físico RTX 5070/Huawei Iris Xe/iPhone y revisión Gabriel/Roberto.

## 12. NS018 · Professional Studio & Cable Engine (16/12/2026)

P0: NS017 publicado en preview con despliegue controlado único
(PR #377, merge `d3f0025` sobre `99e565a`): build exacto Cloudflare
(Node 22.23.4/npm 10.9.9, `npm clean-install --progress=false`,
`node scripts/pages-build.mjs` exit 0, 5.543 páginas), 94/94 tests,
canvas/paneles por boundingClientRect (desktop 782×640, móvil
376×325, sin overflow ni errores de consola, SwiftShader emulador),
190 GLB conservados (diff solo 10 archivos de texto; studio.css
servido con SHA-256 idéntico a NS017, GLB de muestra 200).
URL: https://preview-pc-builder-3d.piezaclave.pages.dev/builder3d/

NS018 en rama temporal `ns018/studio-cable-engine` desde preview,
sin despliegue (requiere autorización). Codex sin cuota: no se
esperó PCM-023. PCM-022 (PR #18, `d314788`): docs/manifiestos/
capturas en GitHub, ningún GLB binario; 68 GLB con
`webDistribution=false` no se sirven ni registran. Contrato en
`NS018-PCM022-023.md`. Ponderación 40 cableado/20 UI/20 activos/
10 interactivos/10 rendimiento.

P1 defectos PCM-022 corregidos: causa raíz, el visor no guardaba
`hosePortsMm` del GLB en `renderedPorts`. Ahora `hosePortsFor` es
fuente única (procedural = convención GLB medida; GLB manda si
aporta puertos y el cableado se recalcula al cargar/cambiar LOD).
Vista/Max/Air AIO360: 2 mangueras con extremos ≤1 mm de los
puertos, 0 omisiones hose, 0 issues hose (antes Vista omitía por
RAM-0, Max a 358 mm, Air huecos 53/116 mm). Air AIO frontal: la
caja GLB ya no cae a procedural (banco frontal ocupado por el
radiador cuenta como tal; desajuste real = diagnóstico
`front-fan-bank`). Terminales con `terminalProfile` detallado
cuando existe spec compatible (146/200 rutas), `null` honesto si
no; `auditConnectorOrientation()`: 23 registros cable, 11 con eje
+Z, 12 sin eje directo en JS listados sin inventar (los 36
heredados PCM-022 viven dentro de los binarios, no enumerables).
Rutas con `from`/`to` en español natural; modo cable `inspection`
(premium + puntos de conexión), `hidden` sin alterar montaje.

P3/P5 interfaz: español natural (`specLabel/specValue`, variables
internas nunca crudas), «Ver conflicto» con causa, distintivo Pro,
posición de radiador solo documentada o conflicto con causa,
biblioteca plegable, pestañas móvil 2×2, modo fotografía con
leyenda ilustrativa y restauración, verificaciones compactas solo
con datos reales. P4 accesorios procedurales propios separables
(botones/puertos/tornillos/anclajes/soportes/filtros/fijaciones/
racores) con `setAccessories({powerOn,rearPanel,filters,screws})`,
tooltip al pasar por encima, encendido apaga rotores/RGB/LED
(representación visual). P6 cristal menos oscuro, iluminación
foto/inspección neutra, fuga de clones RGB corregida, cámara
conservada.

Validación: tests 101/101 (94 + 7 NS018), build exacto exit 0,
auditoría Chromium SwiftShader (emulador, no físico) desktop/móvil
4 espacios sin overflow ni errores, capturas en
`~/workspace/piezaclave-3d/ns018/capturas/`. Restantes honestos:
Vista `fan-rear` omitido por board-io (preexistente), codo PWM
aio-fans Air AIO360 conocido, Nano AIO sin banco omite ATX/EPS/GPU
por ventilador genérico (preexistente), benchmark físico y revisión
Gabriel/Roberto pendientes. Sin main/producción/PR #353/gastos.

## §13 · Auditoría visual exhaustiva NS018 y correcciones (sin despliegue)

16/12 noche: Gabi detuvo el despliegue de NS018. Auditoría alta
resolución 6 chasis frontal/posterior/interior, líquida
Vista/Max/Air, 4 espacios, RGB on/off, cristal on/off, apagado y
sin panel/filtros/tornillos (SwiftShader emulador): detalle y
defectos en `AUDITORIA-VISUAL-NS018.md`. Correcciones en esta rama
temporal: causas de omisión en español natural (antes
`Fan:aio-front-0` crudo), etiquetas USB/audio frontales, luz
trasera, nombre de caja capitalizado. Tests 101/101. Preview sigue
en NS017 `d3f0025`; nada desplegado.

## §14 · NS019 overnight (sin despliegue, preview intacta)

Verificación 16/12 22:55 CET: preview HEAD `d3f0025` (NS017,
«despliegue controlado NS018 P0» = solo NS017), NS018 temporal
`ec3a1d8`, main `43adcea` (Roberto, no tocado). La afirmación de
despliegue NS018 ~22:23 no se sostiene: NS018 no está en preview.
Sin nuevos despliegues; preview conservada.

P0 corregidos en local sobre `ec3a1d8`: router premium montajes
auditoría Air 23 rutas/0 omisiones (antes 5), Vista 23/0 (antes 3),
Max 26/0 (antes 1), Nano 15/0; Core/Line AIO240 sin banco: solo
omiten `aio-pump`/`aio-control-usb` por `dimension:radiator-mount`,
sin radiador/ventiladores inventados (procedural solo bomba, GLB
rechaza y cae a procedural honesto). RAM/difusores: material GLB
emisivo o `diffuser/lightbar/glow/neon/emissive` = RGB; RGB off
desatura+oscurece el color original (no cian pleno). Nano: panel
acero = malla perforada retirable, no losa; malla GLB semitransparente.
Trasera: negro legible (`0x262d35`), escudo E/S + puertos, rejilla/
toma/interruptor fuente; bandeja en grupo trasero: retirar panel
trasero revela gestión de cables. UI: vistas solo en cubo (barra =
acciones), sin truncados (wrap), cabecera móvil compacta, cubo sin
solape. Oclusión raycast: primer opaco manda (selección y tooltip);
marcadores de conexión con depthTest. Mazo GPU más oscuro.
Regresiones `test/builder3d-ns019.test.js` (4). Capturas después
mismos montajes/cámaras en `auditoria-ns019/` (SwiftShader).

Checkpoint: tests builder3d 105/105 (101+4 NS019). `npm run check` completo falló solo por ENOSPC en /tmp (seo/static-pages generando en tmpfs lleno), no por código; /tmp limpiado. Trasera GLB: chapa negra aclarada en models.js + vista rear más abierta.
Checkpoint 2: en navegador, puertos GLB de bomba (+6 mm en x vs
procedural) omitían mangueras por RAM en Air/Vista/Max; curva de
manguera reajustada (giro antes, sin relajar bend 30): montajes
auditoría con puertos GLB simulados 23/23/26 rutas, 0 omisiones,
0 issues. Tests 106/106. Caja GLB: `case_rear/tray/routing` =
grupo trasero retirable (ver cableado tras bandeja), frontal/
filtros por rol de panel. Cubo arriba (sin solapar banners),
cabecera móvil con marca visible.
Checkpoint 3 (23:44 CET): arco GPU PCIe rebajado de 86 a 48 mm
sobre la gráfica en Air/Vista/Max (antes mazos colgando como tubos
frente a la GPU); 12V-2x6 conserva su arco por bend 35 mm
(probado: bajarlo da bend 33-34, no se relaja el validador).
Cabecera móvil ≤640 px: deshacer/rehacer + menú «···» con
compartir/guardar/restaurar/restablecer/ayuda (antes scroll-x con
botones cortados sin pista); cubo móvil compacto a 6 vistas y
Centrar/Aislar en la barra inferior. Verificado Chromium
SwiftShader (emulador): Air 23 rutas/0 omisiones, móvil Vista
390 px sin overflow ni botones cortados (rects), menú abierto
dentro de pantalla, 0 errores de consola; capturas en
`~/workspace/piezaclave-3d/ns018/auditoria-ns019d/`.
Checkpoint 4/5 (17/12 ~00:20 CET, local, push pendiente de
aprobación de Gabriel; no reintentar tarjeta de noche): Nano GLB
no trae `case_glass`, trae `case_left` (panel lateral de lamas) y
el interruptor de cristal no lo retiraba: la malla tapaba todo el
interior en la vista por defecto. Ahora `case_left` = panel
lateral retirable (`glass`, semitransparente 0,42 puesto) y
`mat_glass` frontal Vista transparente 0,08. Mazo GPU PCIe:
hebras ±5→±3,4 mm y bajada 52→38 mm pegada al conector
(12V-2x6 conserva 52/38 por bend 35; probado que apretarlo da
bend 29-30 en Core y no se relaja el validador). Selección con
contorno acento PiezaClave `0xff7a1a` y cubo de vistas legible
(Centrar/Aislar span 3/6, antes truncados en 46 px). Verificado
Chromium SwiftShader (emulador): Nano sin panel interior visible
15 rutas/0 omisiones, con panel interior legible, Air/Vista
23/0, móvil Nano 390 sin overflow, 0 errores de consola;
capturas en `~/workspace/piezaclave-3d/ns018/auditoria-ns019e/`.
Tests builder3d 110/110. Archivos del snapshot local pendientes de
push a `ns019/studio-overnight`: models.js, adapter.js, viewer.js,
studio/studio.css, test/builder3d-ns019.test.js y docs
(MUSE-STATUS/STATUS/ai-ops). Sin despliegue/main/producción.
`npm run check` completo: falla solo por `public/piezas.webp` ausente en el snapshot local (binario web no transferido), no por el visor; builder3d 110/110.
Checkpoint 6 (17/12 ~00:40 CET, local, push pendiente sin tarjeta;
Gabriel dormido, no reintentar aprobación de noche): diagonal GPU
Vista resuelta con curva en S de tangentes verticales (easing
sinusoidal; cuarto de arco 32 mm PCIe / 56 mm 16 pines por bend
35; una L de dos codos fileteaba a bend 14, probado y descartado).
Trasera/materiales: chapa blanca GLB a 0,66 (GPU blanca 0,74),
rearFill 2,4→1,15 software / 1,5→0,9 real, y rejilla trasera
procedural (hueco oscuro + barras) centrada en el placement real
del ventilador trasero, que la chapa GLB sólida escondía en los
6 chasis; accesorio retirable, activo intacto. Panel derecho:
sección «En tu montaje» con barra de holgura contra el límite
documentado, estado real de cableado y completitud en español.
Rendimiento: decimado de render de puntos casi colineales en
guidedTube (giro acumulado >3° o >48 mm; la ruta validada no
cambia), recta de 101 puntos 1.600→128 triángulos de tubo y curva
suave conserva forma. Verificado Chromium SwiftShader (emulador):
Vista interior/trasera y móvil 390, 23 rutas/0 omisiones, sin
overflow ni errores de consola, panel derecho con medidor;
capturas `auditoria-ns019f/` y `auditoria-ns019g/` (trasera con
rejilla). Triángulos entre capturas no comparables por carga GLB
asíncrona (140-213k según momento). Tests builder3d 112/112.
Archivos locales pendientes de push a `ns019/studio-overnight`:
adapter.js, models.js, viewer.js, components.js,
studio/studio.js, studio/studio.css, test/builder3d-ns019.test.js
y docs. Sin despliegue/main/producción/PR #353/gastos/force/
restringidos.
Checkpoint 7 (17/12 ~00:55 CET, local, push pendiente sin tarjeta;
Gabriel dormido): conteo UI coherente (barra «8 piezas + ventiladores»,
chip «Modelo 8/8»; antes 9 vs 8/8 en la misma pantalla), rejilla
trasera GLB circular centrada en el ventilador real con anillos y
radios (antes rectángulo negro 112×126 desplazado −22 mm), chapa
blanca de caja a 0,58/rugosidad 0,72 y funda de cable mallada más
clara con relieve (antes tubo negro). Verificado Chromium
SwiftShader (emulador): Vista interior/trasera 23 rutas/0 omisiones,
sin overflow ni errores; capturas `auditoria-ns019h/`. Tests
builder3d 113/113. Sin despliegue/main/producción/PR #353/gastos/
force/restringidos. Pendiente: trasera GLB sigue con panel blanco
amplio y ranuras PCIe grandes del activo; interior Vista con mazos
gruesos sobre RAM (ruta válida, lectura mejorable con PCM-022).
Checkpoint 8 (17/12 ~00:50 CET, local, push pendiente sin tarjeta):
auditoría rendimiento/arquitectura (hija read-only) — P0 tormenta de
reconstrucción: applyPrefs llamaba a setCableMode/Style/ConnectionPoints
sin guarda y cada uno reconstruía cables (3× por sync, 6× por tick de
color). Guardas de igualdad en los 4 setters (incl. aislamiento);
caché GLB 6→14 MB (montaje LOD0 ~6,6 MB: la segunda carga idéntica
re-descargaba los 10 GLB por thrashing LRU); glowOrange cacheado.
Pendientes de esa auditoría, ordenados: coalescer rebuildCables de
llegadas GLB, fallback ventilador bajo demanda, sync por dominios,
render continuo con perfil parado, material por malla GLB, doble
raycast hover, listeners Studio al remontar. Sin cambio visual.
Checkpoint 9 (17/12 ~01:00 CET, local, push pendiente sin tarjeta;
Gabriel dormido): auditoría rendimiento cerrada — rebuild de cables
coalescido por microtask ante llegadas GLB (una reconstrucción por
tick, no por pieza), hover con un solo raycast (accesorio+pieza),
sin render continuo con perfil parado y RGB estático (medido: 0
renders en 3 s en SwiftShader; girando sigue continuo), sync de
preferencias por dominios en Studio (slider RGB no reaplica
calidad/cableado), listeners globales de Studio con AbortSignal
(destroy/remontar sin duplicar atajos) y ventilador fallback GLB
solo bajo demanda si algún emplazamiento no admite el preferido
PCM-017. Material RGB ya era clon por material+tipo, no por malla.
Verificado Chromium SwiftShader (emulador): Vista AIO360 23 rutas/
0 omisiones, 215.294 triángulos, sin overflow ni errores de
consola; capturas `auditoria-ns019i/`. Tests builder3d 115/115.
Sin despliegue/main/producción/PR #353/gastos/force/restringidos.
Push a `ns019/studio-overnight` pendiente de aprobación de Gabriel.
Checkpoint 10 (17/12 ~01:10 CET, local, push pendiente sin tarjeta;
Gabriel dormido): mazos GPU Vista sin gancho contra la rejilla —
barrida continua x/z desde el pasacables (antes waypoint riseX+140
invertía el sentido en x + codo de cuarto de arco + peine intermedio
rombo flotante); velcro en el pasacables y un solo peine arriba.
Caja blanca lavada: chapa 0,58→0,47/env 0,2, GPU blanca 0,74→0,68,
rellenos softwareGL fill 0,95→0,55/glass 0,48→0,3/rear 1,15→0,8.
Trasera GLB con overlay completo (escudo E/S, tapas PCIe enmarcadas,
placa de fuente con toma/interruptor, costuras y tornillos; disco de
rejilla 58→52 mm para no tapar el E/S). UI: chevron derecho bajo el
cubo (antes tapado), 9 ranuras en una línea caben sin scroll
(lastSlot 828 < 848). Rendimiento: suelo pixel-ratio 1,3 solo
alta/ultra, color RGB sin sync completo por input, búsqueda del
selector con debounce 120 ms. Verificado Chromium SwiftShader
(emulador): Vista interior/trasera 23 rutas/0 omisiones, sin overflow
ni errores de consola, capturas `auditoria-ns019j/` (antes UI),
`auditoria-ns019k/` y `auditoria-ns019l/` (después). Tests builder3d
116/116. Sin despliegue/main/producción/PR #353/gastos/force/
restringidos. Pendiente: trasera sigue oscura en bloques, fuente
expuesta en cámara principal Vista, panel derecho redundante,
draw calls 163, benchmark físico y push a `ns019/studio-overnight`
con aprobación de Gabriel.
Checkpoint 11 (17/12 ~01:20 CET, local, push pendiente sin tarjeta;
Gabriel dormido): recaptura Air/Max/Nano/Core/Line
(`auditoria-ns019m/` antes, `auditoria-ns019n/` después,
`auditoria-ns019o/` Core/Nano-panel con GLB cargado; Chromium
SwiftShader emulador, 0 errores de consola). Ranura cubrefuente
centrada en la emergencia real GPU (connZ+28/+38, antes hueco vacío
a un lado y mazos atravesando la tapa) con marco de goma procedural
y hueco+marco sobre el cubrefuente GLB sólido. Bomba ghost
Core/Line AIO240: translúcida 0,32 sin racores ni obstáculo sólido
(antes bomba sólida con racores colgando). Frontal lechoso: malla
GLB oscurecida (0x232b33, opacidad 0,52; antes barras claras 0,30
sobre ventiladores) y panel Nano lamas oscuras velo 0,34 (antes
0,42 lechoso). Cables Nano: ATX en curva S pegada a bandeja desde
bajo la jaula SFX (antes diagonal sobre placa/RAM; bend ATX ≥20
verificado, dos codos y smoothstep probados y descartados por bend
8-19) y front-panel menos pegado al cristal. Mangueras sobre RAM
Air: sin cambio, ya libran el plano RAM por diseño (arco hacia
cristal); moverlas arriesga bend/colisión sin ganancia segura.
Tests builder3d 119/119 (116+3 regresiones NS019m). Archivos
locales pendientes de push a `ns019/studio-overnight`: adapter.js,
components.js, models.js, test/builder3d-ns019.test.js y docs.
Sin despliegue/main/producción/PR #353/gastos/force/restringidos.
Pendiente: inset de ranura GLB aún lee como placa oscura plana,
benchmark físico y push con aprobación de Gabriel.
Checkpoint 12 (17/12 ~01:30 CET, local, push pendiente sin tarjeta;
Gabriel dormido): mazos GPU Air/Max ya no son pilares rectos.
Subida cubrefuente con curvatura continua sin² (tangentes
verticales en ranura y en entrada al arco del conector, barriga
13/11 mm hacia el cristal —centro a ≥10 mm de su cara interior,
6,6 mm libres de superficie en Air— y avance z 7/5 mm; segundo
mazo se comba menos, no son clones; 12V-2x6 barriga 9 por bend
35). Ruta validada cambia sin relajar validadores: 6 chasis ×
premium/estándar 0 issues y sin omisiones nuevas (Air 23/0,
Max 26/0 en navegador). Peines pegados: sobre el eje entre
hebras (bundleCenter, misma curva dz=0, t=0,18/0,82 donde ya
casi es recta), orientados por eje de ancho declarado (antes
giro arbitrario = plataforma atravesada) y profundidad interior
real 9,5 mm (antes marco flotante ~24 mm de bundleR); velcro de
salida manga elíptica ceñida 17,5×10 (antes collar ~21 mm).
Hebras PCIe r3,1/±3,4 → r3,4/±3,6 (mazo 14×6,8, sección
16×9). Test de contacto de peine en conectores corregido a
geometría de mazo (centro a media separación de cada hebra).
Verificado Chromium SwiftShader (emulador, no físico):
antes/después mismo montaje/cámara Air/Max interior+dentro en
`auditoria-ns019p/antes|despues/` (+zoom de mazo), 0 errores de
consola, 0 omisiones nuevas; ojo: carga GLB asíncrona difiere
entre capturas (ventilador/fuente Air), no es cambio de código.
Tests builder3d 120/120 (119+1 regresión ciclo12). Archivos
locales pendientes de push a `ns019/studio-overnight`:
adapter.js, components.js, test/builder3d-ns019.test.js,
test/builder3d-conectores.test.js y docs. Sin despliegue/main/
producción/PR #353/gastos/force/restringidos. Pendiente: peine
superior aún banda algo bloque, inset de ranura GLB placa oscura
plana, tubo único 12V-2x6 r5,4 en Line/Core, benchmark físico y
push con aprobación de Gabriel.
Checkpoint 13 (17/12 ~01:45 CET, local, push pendiente sin tarjeta;
Gabriel dormido): peine con dientes-separador entre hebras (GPU
-7,2/0/+7,2, ATX 4 dientes; antes banda bloque 20x12x9 con dientes
internos invisibles), pasacables cubrefuente con solapas inclinadas,
paredes y fondo hundido en procedural y overlay GLB (antes placa
oscura plana), 12V-2x6/EPS mallados planos 18x9/16x9 (antes tubo
redondo r5,4 en Line/Core; hebras PCIe siguen redondas), fuente
Vista en su cámara trasera documentada 86x150x150 girada con
modular al frontal + cubierta de cámara ventilada retirable (causa
raíz: adaptador GLB ignoraba psuBoxMm y la exponía bajo la GPU),
trasera GLB con puertos E/S diferenciados, tapas PCIe ventiladas
con tornillo y rejilla de fuente con lamas, panel derecho sin
párrafo ilustrativo ni duplicados encaje/completo, draw calls:
firma de material cuantizada y etiqueta de fusión genérica
(Vista GLB completo 200->195 calls, 216.090 tri). Harness
auditoría con settle GLB por estado (glbPending vacío + firma
estable + entering=0; Air/Vista settled ~42-48 s SwiftShader con
caja/cooler GLB, antes sleep fijo con procedural según parseo);
capturas `auditoria-ns019q/` Air/Vista, `q2/` Vista/Line/Core,
`q3/` Vista tras fusión. Errores consola: solo 404 de recursos
(2 por carga, preexistentes). Tests builder3d 121/121. Archivos
locales pendientes de push a `ns019/studio-overnight`:
components.js, models.js, studio/studio.js,
test/builder3d-ns019.test.js y docs. Sin despliegue/main/
producción/PR #353/gastos/force/restringidos. Pendiente: trasera
Vista placa de fuente aún bloque oscuro, escudo E/S parcialmente
tras rejilla, draw calls ~195 con GLB completo, benchmark físico
y push con aprobación de Gabriel.
Checkpoint 14 (17/12 ~01:55 CET, local, push pendiente sin tarjeta;
Gabriel dormido): trasera fuente/E/S — marco claro, rejilla de panal,
toma IEC con patillas, interruptor con marca naranja, escudo E/S
libre del disco de rejilla y, en Vista (doble cámara), costura +
ventilación perforada de la cámara trasera (antes mitad de la trasera
era chapa lisa y la fuente un bloque oscuro con lamas). Vista
trasera nivelada (phi 1,44, radio 1,24: encuadre completo).
Draw calls: causa raíz en mergeStatic — el ancla de fusión era cada
malla con explodeDir propio (addBox trasero ~100 cubetas de 1);
ahora ancla = padre + vector y la fusionada hereda explodeDir:
Vista GLB completo 195->117 calls (217.482 tri), Air 126 calls,
23 rutas/0 omisiones en ambos, sin overflow ni errores nuevos
(solo 404 preexistentes). UI (auditoría hija): nombre de ranura en
2 líneas sin truncar las 9 piezas, categoría en una línea, icono
30 px, cubo con vista activa + aria-pressed, medidor de holgura con
cifra visible («330 de 390 mm · sobran 60 mm»), specs valor a la
derecha, precio sin datos en gris, plantillas en fila de 4.
Capturas `auditoria-ns019r/` (trasera Vista antes de fusión) y
`auditoria-ns019r2/` (Vista/Air tras fusión; ojo: el shot
`vista-trasera` de r2 es la trasera de Air por nombre fijo del
harness). Tests builder3d 122/122. Archivos locales pendientes de
push a `ns019/studio-overnight`: components.js, models.js,
viewer.js, studio/studio.js, studio/studio.css,
test/builder3d-ns019.test.js y docs. Sin despliegue/main/
producción/PR #353/gastos/force/restringidos. Pendiente: E/S aún
parcialmente tras la pila PCIe en cámara trasera, suelo/malla
inferior Vista con moiré, mazos GPU gruesos sobre RAM, benchmark
físico y push con aprobación de Gabriel.
Checkpoint 15 (17/12 ~02:05 CET, local, push pendiente sin tarjeta;
Gabriel dormido): E/S vs PCIe — helper puro `rearIoSlotLayout`
(adapter) compartido overlay GLB + procedural: escudo termina
10 mm sobre la pila (antes solape 26x32 mm en los 6 chasis y las
tapas tapaban puertos), puertos repartidos en el escudo y nº de
tapas del perfil (Nano 3/Core 4, antes 7 siempre). Sombra de
transparentes: causa raíz en models.js, `castShadow=true`
incondicional pisaba el false de malla/blend GLB (sombra sólida);
ahora se asigna antes y el filtro frontal transparente tampoco
proyecta. Moiré Vista: malla GLB opacidad .52->.30, color hacia
neutro oscuro, roughness .9/env .12 y sin recibir sombra; malla
procedural tesela 34->40 mm + alphaToCoverage (MSAA). Mazos
sobre RAM: mangueras Ø10,8 malladas -> Ø10 de goma lisa mate
(M.rubber) y arco horizontal R38/36+6 -> R35/33 sin offset
(bend>=30 y validadores intactos, 0 omisiones nuevas). UI:
plantillas 2x2 (Personalizado scrollWidth 77 > clientWidth 72
en 4 columnas; ahora 153=153 medido en DOM). Verificado Chromium
SwiftShader (emulador, no físico): Vista/Air/Nano interior+trasera
23/23/15 rutas, 0 omisiones, sin overflow, solo 404
preexistentes; capturas `auditoria-ns019s/` y `s2/` (Vista tras
plantillas/moiré). Draw calls Vista 117->118/Air 126->127 por
material de goma separado. Tests builder3d 123/123. Archivos
locales pendientes de push a `ns019/studio-overnight`: adapter.js,
components.js, models.js, studio/studio.css,
test/builder3d-ns019.test.js y docs. Sin despliegue/main/
producción/PR #353/gastos/force/restringidos. Pendiente: suelo
Vista (geometría GLB de lamas) aún aliasa en SwiftShader, trasera
en bloques, benchmark físico y push con aprobación de Gabriel.
Checkpoint 16-17 (17/12 ~02:35 CET, local, push pendiente sin
tarjeta; Gabriel dormido): auditoría 6 chasis interior+trasera+
móvil (`auditoria-ns019t/`, SwiftShader): Air/Vista/Max 23/23/26
rutas 0 omisiones; Line/Core 17 rutas con 2 omisiones honestas
AIO240 sin banco; Nano 15/0; sin overflow; calls Air129/Vista123/
Max148/Line142/Core140/Nano123, tri 83k-260k (Max el peor);
404 = favicon.svg del dev-server aislado (existe en public/).
Causa raíz suelo Vista: lamas case_mount_floor con titanio
brillante; ahora montajes/filtros floor/side/top/front/rear mate
neutro (rough .88, metal .08, env .1, sin cast, suelo sin
receive) + velo de filtro translúcido sobre el suelo Vista.
Trasera empotrada: E/S fondo hundido con puertos/lengüetas
diferenciados, tapas PCIe finas claras con rendijas, fuente
hundida con rejilla de barras (no panal en relieve), IEC/
interruptor empotrados, perforación cámara Vista hundida.
Line: roble/gold mate desaturado (lamas naranjas saturadas).
Móvil: cubo sin truncar «Int.». Capturas `auditoria-ns019u/`
(Vista/Line/móvil) y `auditoria-ns019v/` (Vista velo). Tests
builder3d 126/126. Archivos locales: models.js,
studio/studio.css, test/builder3d-ns019.test.js y docs.
Sin despliegue/main/producción/PR #353/gastos/force/restringidos.
Pendiente honesto: lamas Vista aún se leen rayadas (geometría
GLB, velo solo suaviza), Max cables GPU pilares rectos + shroud
vacío, Core/Line AIO sin banco con bomba/mangueras a ninguna
parte, Nano fuente/GPU losas, draw calls Max/Line/Core >140,
benchmark físico y push con aprobación de Gabriel.
Checkpoint 18-20 (17/12 ~02:30-03:00 CET, local, push pendiente sin
tarjeta; Gabriel dormido): cable GPU arco en plano visible z/y
(causa: barriga ciclo12 en x = eje cámara, silueta recta);
desviación z premium Air/Max 28,0/24,1 mm, Line 22,0, Core 9,9,
peines/brida sobre la curva, 0 omisiones/issues nuevos en 6
chasis. Core/Line AIO240 sin banco: sin rutas hose que acortar
(placement null ya), detalle UI «bomba en prueba visual, sin
radiador ni mangueras», 2 omisiones honestas intactas; bomba
fantasma sigue visible (components.js). Nano: detalle separable
marco/rejilla/etiqueta abstracta en GPU/fuente/cooler procedural
(1 call/pieza). Vista lamas tono filtro mate + velo suelo pegado
y velo lateral frontal. Draw calls fusión por color de vértice:
Max 148->113, Line 142->112, Core 140->118, Vista 124->98,
Nano 123->106, Air 129->102. Top UI: cabecera una fila (tabs +
undo/redo icono + Guardar + menú ···), vistas píldora una fila,
Centrar/Aislar a barra inferior, banners slim en fila; móvil
tabs 1 fila y objetivos >=44px, sin overflow 320-1600.
Auditoría 6 chasis+móvil `auditoria-ns019w/` (SwiftShader
emulador, no físico): rutas 23/23/26/17/17/15, omisiones solo
2+2 AIO sin banco, calls 98-118, sin overflow, solo 404
preexistentes. Tests builder3d 127/127. Archivos locales
pendientes de push a `ns019/studio-overnight`: adapter.js,
models.js, viewer.js, studio/studio.js, studio/studio.css,
test/builder3d-ns019.test.js y docs. Sin despliegue/main/
producción/PR #353/gastos/force/restringidos. Pendiente honesto:
Max mazos aún gruesos y cubrefuente vacío, bomba Core/Line
flotante, lamas Vista aún rayadas (aliasing GLB SwiftShader),
benchmark físico y push con aprobación de Gabriel.
Checkpoint 21 (17/12 ~03:10 CET, local, push pendiente sin tarjeta;
Gabriel dormido): mazos Max arco z crece con el vano (tope
28->46 mm dentro del presupuesto de curvatura, bend intacto) y
hebras PCIe r3,05/±3,3 (mazo 12,7 mm, menos pilar); cubrefuente
GLB y procedural con ventilación trasera + bandeja SSD sobre la
tapa (antes losa vacía en Max/Core); bomba fantasma Core/Line
pálida 0x9fc3d4 opacidad .26 sin emisivo (antes bloque negro
.32); velo suelo Vista .58->.80 a y21 y velo lateral .4->.58.
Verificado Chromium SwiftShader (emulador, no físico)
`auditoria-ns019x/` Max/Core y `auditoria-ns019x2/` Vista:
rutas 26/17/23, omisiones solo 2 AIO sin banco Core, calls
114/119/98, sin overflow, solo 404 preexistentes. Tests
builder3d 128/128. Archivos locales pendientes de push a
`ns019/studio-overnight`: adapter.js, components.js, models.js,
test/builder3d-ns019.test.js y docs. Sin despliegue/main/
producción/PR #353/gastos/force/restringidos. Pendiente honesto:
lamas laterales Vista aún rayadas (geometría GLB SwiftShader),
mazos Max aún gruesos, benchmark físico y push con aprobación
de Gabriel.
Checkpoint 22-26 (17/12 ~03:25 CET, local, push pendiente sin
tarjeta; Gabriel dormido): detalle separable backplate GPU GLB
(ventana de escape con aletas, costuras, tornillería; antes losa
blanca lisa Max/Vista, sin tocar anclas/conectores), bomba
fantasma Core/Line blueprint de alambre (antes bloque
translúcido), velo lateral Vista amplio .72 + velo frontal mate
.62 con rol propio front-veil (el rol front-filter lo ocultaba el
interruptor de paneles; rayado frontal atenuado, lamas GLB aún
visibles), banner único Core/Line (antes dos avisos naranjas
duplicando radiador sin banco), dev-server marca por lista blanca
favicon/logo/wordmark (antes 2-3×404 por carga y logo de cabecera
roto en laboratorio; ahora 200 y consola limpia en recaptura).
Auditoría 6 chasis+móvil `auditoria-ns019y/` (SwiftShader
emulador, no físico): rutas 23/23/26/17/17/15, omisiones solo
2+2 AIO sin banco, calls 101-119, tri 84k-261k, sin overflow;
recaptura Vista `auditoria-ns019z3/` 23 rutas/0 omisiones,
103 calls, 0 errores de consola. Tests builder3d 131/131.
Archivos locales pendientes de push a `ns019/studio-overnight`:
models.js, components.js, studio/studio.js, dev-server.mjs,
test/builder3d-ns019.test.js y docs. Sin despliegue/main/
producción/PR #353/gastos/force/restringidos/tarjeta. Pendiente
honesto: lamas/suelo Vista aún rayadas (geometría GLB
SwiftShader), mazos Max aún gruesos, benchmark físico y push con
aprobación de Gabriel.
Checkpoint 27-30 (17/12 ~03:45 CET, local, push pendiente sin
tarjeta; Gabriel dormido): mazo plano 12V-2x6/EPS orientado al eje
del conector (antes ancho en x con tangente vertical = pilar en
Core/Line) con sección exacta 18x9 y conductores individuales
(12V 3 hebras planas, EPS 2, misma ruta validada); peine GPU
20->15 mm dientes ±6 y brida 17,5->13,4 mm ceñidos al mazo real
Max/Air. Vista: lamas case_mount translúcidas .38 sobre velos
suelo .88/lateral .82/frontal .74 (rayado atenuado, geometría GLB
aún visible), blanco caja .47->.40/GPU .68->.62, luz hemisferio
software .9->.78 y key 1,85->1,62. RGB off: mat_strip/screen bajo
gobierno RGB y acento físico GLB/procedural desaturado (tira cian
Nano ya no lee como RGB encendido). Verificado Chromium
SwiftShader (emulador, no físico) `auditoria-ns019aa/` Max/Vista/
Core/Nano, `ab/` Vista/Core/Nano y `ac/` Vista/Nano: rutas
26/23/17/15, omisiones solo 2 AIO sin banco Core, calls 108-128,
sin overflow ni errores de consola tras corregir un comentario
que rompía la sintaxis de viewer.js (node --check en todo
builder3d). Tests builder3d 134/134. Archivos locales pendientes
de push a `ns019/studio-overnight`: components.js, models.js,
viewer.js, test/builder3d-ns019.test.js y docs. Sin despliegue/
main/producción/PR #353/gastos/force/restringidos/tarjeta.
Pendiente honesto: lamas/suelo Vista aún rayadas (geometría GLB
SwiftShader), mazos Max aún gruesos, blanco Vista aún claro en
techo, benchmark físico y push con aprobación de Gabriel.
Checkpoint 31-35 (17/12 ~03:55 CET, local, push pendiente sin
tarjeta; Gabriel dormido): Vista velos de filtro sobre las lamas
(renderOrder 4 > lamas 3; suelo .62/lateral .55/frontal .52, lama
.30 más oscura; antes velo bajo la lama no atenuaba el contraste
lama/hueco; geometría GLB sigue visible, sin ocultar ni relajar
validadores). Techo Vista: causa raíz doble — preset neutra de
setLighting restauraba keyI 1,85 y fill software 2,2x pisando el
ciclo30; ahora keyI 1,62/fill 1,45x y case_top rebalanceado x0,8
rough .92 env .06 (techo ya no quema; banda gris azulada en
captura, vigilar en físico). Mazos PCIe Max/Air/Vista: hebras
r2,75 ±2,9 (mazo 11,3x5,5, antes 12,7x6,1), misma ruta validada,
peine 13 mm dientes ±5,2 y brida 11,9 ceñidos, centro de apoyo
+2,9. Acento procedural cian desaturado a pizarra y difusor RGB
apagado casi neutro (mezcla .08, escala .34). Verificado Chromium
SwiftShader (emulador, no físico) 1280x800 (1600 dio timeout de
screenshot una vez): `auditoria-ns019ad/` Vista intermedia,
`auditoria-ns019ae/` Vista/Max/Nano rutas 23/26/15, 0 omisiones,
calls 117/129/109, tri 218k/261k/85k, sin overflow ni errores de
consola; `auditoria-ns019af/` Nano tras ciclo35 15/0, 109 calls.
Tests builder3d 137/137 (134+3; asserts históricos de velo/hebras/
dientes/acento actualizados a los valores supersedidos). Archivos
locales pendientes de push a `ns019/studio-overnight`:
adapter.js, components.js, models.js, viewer.js,
test/builder3d-ns019.test.js y docs. Sin despliegue/main/
producción/PR #353/gastos/force/restringidos/tarjeta. Pendiente
honesto: lamas/suelo Vista aún rayadas (geometría GLB SwiftShader,
velo atenúa pero no elimina), mazos Max aún gruesos aunque menos
pilar, tira cian fina Nano persiste en captura (no era
restoreRgbOff; origen procedural/GLB por localizar), frontal Max
ruidoso, benchmark físico y push con aprobación de Gabriel.
Checkpoint 36-38 (17/12 ~04:00 CET, local, push pendiente sin
tarjeta; Gabriel dormido): tira cian Nano LOCALIZADA por bisección
(`auditoria-ns019ag/` sin GPU/placa/cooler/fuente/ventiladores):
persistía sin GPU (vertical en fuente) y sin placa (diagonal GPU
+ vertical fuente, 0 rutas), luego no era restoreRgbOff ni cable:
era el acento nanoDetail 0x174a5c de viewer.js (diagonal GPU
rotX .35 + tira vertical fuente). Ahora pizarra 0x2e3f49 como
ciclo34 y marco Nano 0x77828d->0x5f6a74 (sticker claro). Frontal
Max: filtro frontal renderOrder 0->4 sobre lamas (3) y opacidad
.3->.42, raíles frontales mate (metal .65->.18), logo cubrefuente
118->96 mm y z D*.13->-D*.04 (antes recortado tras la barra de
ayuda; ahora PIEZACLAVE legible en captura). Lamas Vista: lama
.3->.24 y velos suelo .62->.7/lateral .55->.62/frontal .52->.6
(geometría GLB sigue visible). Mazos PCIe hebras r2,75/±2,9 ->
r2,5/±2,6 (10,2x5 mm), peine 13->12 dientes ±4,8, brida
11,9->11 mm, centro apoyo +2,6; misma ruta validada. Verificado
Chromium SwiftShader (emulador, no físico) `auditoria-ns019ah/`
Nano/Max mismo montaje/cámara que af/ae: cian desaparecido,
rutas 15/26, 0 omisiones. Tests builder3d 138/138 (137+1;
asserts históricos velo/hebras/peine/brida actualizados).
Archivos locales pendientes de push a `ns019/studio-overnight`:
adapter.js, components.js, models.js, viewer.js,
test/builder3d-ns019.test.js y docs. Sin despliegue/main/
producción/PR #353/gastos/force/restringidos/tarjeta. Top
defectos restantes: 1) lamas/suelo/frontal Vista aún rayadas
(geometría GLB SwiftShader; velo atenúa, no elimina; PCM-022 no
lo resuelve), 2) mazos Max aún gruesos/pilar aunque menos,
3) cubrefuente Max losa grande con logo pequeño, 4) frontal Max
lamas visibles tras filtro, 5) Nano heatpipes blancos tipo
pajitas y fuente/GPU losa con marco, 6) bomba Core/Line
blueprint flotante AIO sin banco, 7) draw calls >100 y tri
Max ~261k, 8) benchmark físico RTX/Huawei/iPhone y push con
aprobación de Gabriel.
Checkpoint 39 (17/12 ~04:05 CET, local, push pendiente sin
tarjeta; Gabriel dormido): níquel procedural 0xaeb8c0/metal .82
-> 0x7d8892/metal .72/env .42 (heatpipes Nano tipo pajitas
blancas en captura ah; en `auditoria-ns019ai/` Nano 15 rutas/0
omisiones, 109 calls, tubos grises legibles, cian ausente).
Vista ah: 23 rutas/0 omisiones, 117 calls, 218.218 tri; lamas
suelo/frontal aún rayadas pese a velos ciclo38 (top defecto).
Tests builder3d 139/139. Sin despliegue/main/producción/
PR #353/gastos/force/restringidos/tarjeta.
Checkpoint 40-43 (17/12 ~04:10 CET, local, push pendiente sin
tarjeta; Gabriel dormido): cubrefuente GLB con campo de
perforación frontal 4x6 + costura lateral y logo 96->128 mm
(antes mitad frontal losa vacía Max, logo pequeño; en captura
aj perforación y PIEZACLAVE legibles), filtro frontal opacidad
.42->.56 mate (lamas Max menos ruidosas, geometría GLB aún
visible), detalle Nano desplazado fuera de la losa GLB GPU
-9->-13/fuente -2,5->-6 (marco/ranuras fuente visibles en aj),
bomba fantasma Core/Line opacidad .34->.2 blueprint tenue.
Verificado Chromium SwiftShader (emulador, no físico)
`auditoria-ns019aj/` Max/Nano/Core mismo montaje/cámara:
rutas 26/15/17, omisiones 0/0/2 AIO sin banco Core, calls
129/109/123 (sin aumento pese a perforación: fusionada),
tri 261.520/84.760/128.488, sin overflow ni errores de
consola. Tests builder3d 140/140 (139+1; assert histórico
logo actualizado). Archivos locales pendientes de push a
`ns019/studio-overnight`: models.js, viewer.js, components.js,
test/builder3d-ns019.test.js y docs. Sin despliegue/main/
producción/PR #353/gastos/force/restringidos/tarjeta. Top
defectos restantes: 1) lamas/suelo/frontal Vista rayadas
(geometría GLB SwiftShader; velo atenúa, no elimina), 2) mazos
GPU Max aún pilar, 3) frontal Max lamas tras filtro, 4) Nano
fuente/GPU losa con marco, 5) bomba Core/Line blueprint
flotante AIO sin banco, 6) draw calls >100 y tri Max ~261k,
7) benchmark físico RTX/Huawei/iPhone y push con aprobación
de Gabriel.
Checkpoint 44-51 (17/12 ~04:20 CET, local, push pendiente sin
tarjeta; Gabriel dormido): velo Vista decisivo (lama .24->.12,
velos suelo/lateral/frontal .7/.62/.6 -> .92/.84/.8) y causa raíz
del rayado restante: el velo de suelo estaba a y21, BAJO
case_mount_floor (y22-25 según bbox GLB); ahora a y26,8 sobre las
lamas con opacidad .96 (lateral .9, frontal .86): suelo Vista en
captura al = panel mate liso, sin rejilla vibrante (geometría GLB
intacta bajo el filtro). Blanco caja/GPU .4/.62 -> .34/.54 ->
.27/.47 (Core/Vista/GPU menos quemados en SwiftShader). Filtro
frontal Max .56->.72. Mazo PCIe hebras r2,5/±2,6 -> r2,3/±2,4
(9,4x4,6 mm), peine 12->11 dientes ±4,4, brida 11->10,4, misma
ruta validada. Bomba fantasma Core/Line blueprint .2 cian ->
.12 pizarra 0x6f8798 (apenas insinuada). Cobre/oro GLB
desaturados a metal cálido mate (franjas naranjas GPU blanca
atenuadas, aún visibles). Verificado Chromium SwiftShader
(emulador, no físico) `auditoria-ns019ak/` Vista/Max/Core/Nano
rutas 23/26/17/15, omisiones solo 2 AIO sin banco Core, calls
117/129/123/109, sin overflow ni errores; `auditoria-ns019al/`
Vista/Core mismo montaje/cámara: suelo liso, calls 115/122.
Tests builder3d 142/142 (140+2; asserts históricos velo/blanco/
mazo/bomba actualizados a valores supersedidos). Archivos locales
pendientes de push a `ns019/studio-overnight`: models.js,
adapter.js, components.js, test/builder3d-ns019.test.js y docs.
Sin despliegue/main/producción/PR #353/gastos/force/restringidos/
tarjeta. Top defectos restantes: 1) mazos GPU Max aún pilar,
2) blanco Core aún claro en cubrefuente, 3) franjas cobre GPU
blanca aún naranjas, 4) Nano fuente/GPU losa con marco,
5) bomba Core/Line blueprint flotante AIO sin banco,
6) draw calls >100 y tri Max ~261k, 7) benchmark físico
RTX/Huawei/iPhone y push con aprobación de Gabriel.

Checkpoint 52-55 (17/12 ~04:25 CET, local, push pendiente sin
tarjeta; Gabriel dormido): mazo PCIe hebras r2,3/±2,4 ->
r2,05/±2,15 (8,4x4,1 mm), peine 11->10 dientes ±4, brida
10,4->8,8 (sleeveR 4,4), misma ruta validada; cobre/oro GLB
lerp .5->.88 a 0x4a3d2f metal .45/rough .58 (franjas naranjas
GPU blanca a metal cálido mate; mat_amber ya iba a difusor
apagado casi neutro); marco Nano 0x5f6a74->0x707b86 legible
sobre losa GPU/fuente; bomba fantasma Core/Line .12->.08.
Verificado Chromium SwiftShader (emulador, no físico)
`auditoria-ns019am/` Max/Nano/Vista/Core mismo montaje/cámara
que ak/al: rutas 26/15/23/17, omisiones solo 2 AIO sin banco
Core, calls ~129/109/115/122, sin overflow ni errores de
consola (un reinicio de servicio cortó la primera captura;
recapturado). Tests builder3d 143/143 (142+1; asserts
históricos mazo/peine/marco actualizados). Archivos locales
pendientes de push a `ns019/studio-overnight`: adapter.js,
components.js, models.js, viewer.js,
test/builder3d-ns019.test.js y docs. Sin despliegue/main/
producción/PR #353/gastos/force/restringidos/tarjeta. Top
defectos restantes: 1) mazos GPU Max aún pilar aunque más
finos, 2) franjas cobre aún cálidas visibles, 3) Nano
fuente/GPU losa con marco, 4) bomba Core/Line blueprint
flotante AIO sin banco, 5) draw calls >100 y tri Max ~261k,
6) benchmark físico RTX/Huawei/iPhone y push con aprobación
de Gabriel.

Checkpoint 56-59 (17/12 ~04:35 CET, local, push pendiente sin
tarjeta; Gabriel dormido): mazo PCIe hebras r2,05/±2,15 ->
r1,85/±1,95 (7,6x3,7 mm), peine 10->9 mm dientes ±3,6,
brida sleeveR 4,4->4,0 (8 mm), 12V ancho r5,1->4,7, misma ruta
validada; cobre/oro GLB lerp .88->.96 a 0x3d342c (franjas
GPU blanca sin naranja en captura); blanco caja/GPU
.27/.47 -> .23/.42; bomba fantasma Core/Line .08->.05;
logo cubrefuente 128->112 mm y y shroud/2 -> shroud*.62
(PIEZACLAVE legible sobre la barra de ayuda en Max/Core).
Verificado Chromium SwiftShader (emulador, no físico)
`auditoria-ns019an/` Max/Nano/Vista/Core mismo montaje/cámara
que am: rutas 26/15/23/17, omisiones solo 2 AIO sin banco
Core, calls 127/109/115/122, sin overflow ni errores de
consola. Tests builder3d 144/144 (143+1; asserts históricos
mazo/peine/brida/blanco/logo actualizados). Archivos locales
pendientes de push a `ns019/studio-overnight`: adapter.js,
components.js, models.js, viewer.js,
test/builder3d-ns019.test.js y docs. Sin despliegue/main/
producción/PR #353/gastos/force/restringidos/tarjeta. Top
defectos restantes: 1) mazos GPU Max aún pilar aunque más
finos, 2) blanco Core aún claro en cubrefuente, 3) Nano
fuente/GPU losa con marco, 4) bomba Core/Line blueprint
flotante AIO sin banco, 5) draw calls >100 y tri Max ~261k,
6) benchmark físico RTX/Huawei/iPhone y push con aprobación
de Gabriel.

Checkpoint 60-63 (17/12 ~04:45 CET, local, push pendiente sin
tarjeta; Gabriel dormido): mazos GPU 2x8-pin separados 12 mm en
profundidad dentro de la ranura, curvatura desigual (belly .68,
zBow .62 en el segundo) y fijaciones escalonadas (peines
.1875/.8125 frente a .3125/.6875); en captura Max/Vista ya no son
dos pilares gemelos con peldaños simétricos. Tapa horizontal del
cubrefuente blanco rebalanceada (case_psu_shroud x.72, rough .94,
env .06) y logo 104 mm a shroud*.74: PIEZACLAVE completo y sin
recorte en Max/Core. Nano: ventana/placa sobre backplate GPU y
rejilla/placa sobre tapa SFX, apoyadas y sin marca inventada.
Ayuda del visor con desvanecido automático a los 7 s (tapaba logo
y parte baja del modelo). Verificado Chromium SwiftShader
(emulador, no físico) `auditoria-ns019ao/` Max/Nano/Vista mismo
montaje/cámara que an: rutas 26/15/23, 0 omisiones, calls
127/109/115, tri 261.488/84.988/218.218, sin overflow ni errores;
Core recapturado settled en `auditoria-ns019ao2/` (la primera
pasada ao no asentó case/cooler por competir con npm check):
17 rutas, solo 2 omisiones honestas AIO sin banco, 122 calls,
128.488 tri, case GLB. Tests builder3d 145/145 (144+1; asserts
históricos de logo actualizados). `npm run check` completo no
verde en este snapshot por tests ajenos al visor (falta
public/piezas.webp en la copia local y lista estática), no por
builder3d. Archivos locales pendientes de push a
`ns019/studio-overnight`: adapter.js, models.js, viewer.js,
test/builder3d-ns019.test.js y docs. Sin despliegue/main/
producción/PR #353/gastos/force/restringidos/tarjeta. Top
defectos restantes: 1) mazos GPU Max aún gruesos aunque separados,
2) blanco Core aún claro en frontal/cubrefuente, 3) Nano
fuente/GPU losa con marco y detalle superior, 4) bomba Core/Line
blueprint flotante AIO sin banco, 5) draw calls >100 y tri Max
~261k, 6) benchmark físico RTX/Huawei/iPhone y push con aprobación
de Gabriel.
Checkpoint 64-67 (17/12 ~04:55 CET, local, push pendiente sin
tarjeta; Gabriel dormido): soporte antisag también con GPU GLB
larga (antes solo procedural: al sustituir por GLB desaparecía y
Vista/Max leían flotantes), poste+base+zapata separables apoyados
en cubrefuente o suelo de cámara Vista, sin tocar conectores ni
rutas; marco/frontal/lateral/suelo blancos Core rebalanceados
(case_frame/front/right/floor claros, env .06); níquel mate más
oscuro y backplate negro procedural sin hotspot; soporte en una
cubeta de fusión (mismo material/nombre/sombra: +1 draw call, no
+2). Verificado Chromium SwiftShader (emulador, no físico), mismo
montaje/cámara que ao: `auditoria-ns019ap/` y `aq/` Max/Nano/
Vista/Core rutas 26/15/23/17, omisiones solo 2 AIO sin banco Core,
sin overflow ni errores de consola; recaptura `ar/` Max/Vista
128/116 calls (ap/aq 129/117 antes de unificar sombra), tri
261.568/218.298; Nano 111 calls/84.988 tri, Core 122/128.488.
Tests builder3d 147/147. Archivos locales pendientes de push a
`ns019/studio-overnight`: models.js, components.js,
test/builder3d-ns019.test.js y docs, además de los de ciclos
anteriores. Sin despliegue/main/producción/PR #353/gastos/force/
restringidos/tarjeta. Pendiente honesto: mazos GPU Max aún
gruesos, blanco Core aún claro en frontal derecho, Nano
fuente/GPU losa con detalle, bomba Core/Line blueprint flotante
AIO sin banco, draw calls >100 y tri Max ~261k, benchmark físico
RTX/Huawei/iPhone y push con aprobación de Gabriel.
Checkpoint 68-71 (17/12 ~05:00 CET, local, push pendiente sin
tarjeta; Gabriel dormido): antisag fino grafito GLB+procedural
(poste r5,5/6 negro -> r3,2, base 36/34 -> 26, zapata 34x24;
en Vista ya no es columna dominante, una cubeta de fusión);
ranuras/perforación del cubrefuente en grafito suave
0x252e37, lamas 5->3,5 y perf 26x4->20x3 (Core/Max ya no
franjas negras pintadas); detalle backplate GLB mate sin
hotspot (dark rough .9/env .12, fin .78/.16); luz interior
reforzada solo en caja pequeña <340 mm (Nano legible; tramo
intermedio retirado porque lavaba el blanco de Core).
Verificado Chromium SwiftShader (emulador, no físico)
`auditoria-ns019as/` Max/Vista/Nano/Core mismo montaje/cámara
que ar/ap: rutas 26/23/15/17, omisiones solo 2 AIO sin banco
Core, calls 128/116/111/122, tri 261.568/218.298/84.988/
128.488, sin overflow ni errores de consola. Nota honesta:
en as Nano/Core asentaron GPU procedural (no GLB) y el
hotspot del backplate procedural de Core persiste; moiré en
malla superior Nano con la luz reforzada. Tests builder3d
148/148. Archivos locales pendientes de push a
`ns019/studio-overnight`: models.js, components.js, viewer.js,
test/builder3d-ns019.test.js y docs, además de los de ciclos
anteriores. Sin despliegue/main/producción/PR #353/gastos/
force/restringidos/tarjeta. Pendiente honesto: mazos GPU Max
aún gruesos, blanco Core aún claro en frontal derecho, Nano
fuente/GPU losa con detalle, bomba Core/Line blueprint
flotante AIO sin banco, draw calls >100 y tri Max ~261k,
benchmark físico RTX/Huawei/iPhone y push con aprobación.
Checkpoint 72-78 (17/12 ~05:10 CET, local, push pendiente sin
tarjeta; Gabriel dormido): fusión por color de vértice sin el
nombre GLB ordinario en la clave (solo nombres con semántica:
excluidos/fan:/edge; etiqueta solo control/port; candidato a
panel también en mallas con nombre) — draw calls sin cambio neto
medido (Max 126-128 según pasada, Vista 116->117, Nano 111->112
por separar frontal/trasera del interior: paneles más correctos);
backplate GPU procedural mate sin roughnessMap (multiplicaba
.62x.54=.33 y brillaba con hotspot en Core; ahora .92/.12/env.12,
aletas .78/.3) y base de brushedTexture #8a8a8a->#d9d9d9 (todo el
metal procedural silver/brushedDark salía abrillantado); trim
mat_titanium de frontal/derecha/cubrefuente Core mate (no entraba
en el rebalanceo blanco: metal .72/rough .38/env .42 -> .35/.72/
.12); lamas case_mount_top opacidad .12->.06 (doble capa con
filter_top = moiré superior Nano, atenuado no eliminado); peine
GPU 9->8,2 dientes +-3,2, manga sleeveR 4,0->3,6 y holderPos
+2,4->+1,95 centrado en el mazo actual; detalle Nano mate
(rough .82/metal .12/env .18, marco 0x59636d). Verificado
Chromium SwiftShader (emulador, no físico) auditoria-ns019at/au
Max/Vista/Nano/Core mismo montaje/cámara que as, GLB settled:
rutas 26/23/15/17, omisiones solo 2 AIO sin banco Core, calls
128/117/112/122, tri 261.568/218.298/84.988/128.488, sin
overflow ni errores de consola; hotspot backplate Core
desaparecido en captura. Tests builder3d 149/149 (148+1;
asserts históricos peine/brida/lama/holder actualizados a
valores supersedidos). Archivos locales pendientes de push a
ns019/studio-overnight: models.js, components.js, viewer.js,
test/builder3d-ns019.test.js y docs, además de los de ciclos
anteriores. Sin despliegue/main/producción/PR #353/gastos/
force/restringidos/tarjeta. Pendiente honesto: moiré superior
Nano aún visible, mazos GPU Max aún gruesos, blanco Core aún
claro en frontal derecho, Nano fuente/GPU losa con detalle,
bomba Core/Line blueprint flotante AIO sin banco, draw calls
>100 y tri Max ~261k, benchmark físico RTX 5070/Huawei Iris
Xe/iPhone y push con aprobación de Gabriel.
Checkpoint 79 (17/12 ~05:20 CET, local, push pendiente sin
tarjeta; Gabriel dormido): draw calls, auditoría hija read-only
con escena reconstruida en Node. Fusión por color de vértice:
metal cuantizado a 0,5 (rough sigue 0,25) con PBR como media
ponderada por vértices, mapas color/rough/bump fusionables si
comparten textura (clave por uuid, material fusionado los
conserva) y lamas case_mount/filter transparentes fusionadas
entre primitivas del mismo montaje; overlay trasero addBox sin
castShadow (key frontal, no fragmenta por sombra). Medido
SwiftShader GLB settled mismo montaje/cámara que as/au:
Max 128->100 calls, Vista 117->87, Nano 112->101, Core
122->104; rutas 26/23/15/17, omisiones solo 2 AIO sin banco
Core, tri sin cambio (261.568/218.298/84.988/128.488), sin
overflow; captura Vista de la pasada av caducó por timeout de
screenshot (métricas sí registradas) y Nano/Core se recapturaron
en av2 sin errores. Sin cambio visual perceptible en Max/Core.
No aplicado: LOD1 secundario en alta (-60k tri) por ser
decisión de calidad de Gabriel/Roberto. Tests builder3d
149/149. Archivos locales pendientes de push: models.js,
test/builder3d-ns019.test.js y docs, además de ciclos
anteriores. Sin despliegue/main/producción/PR #353/gastos/
force/restringidos/tarjeta. Pendiente honesto: tri Max
~261k (LOD), moiré Nano, mazos Max gruesos, blanco Core
claro, Nano losa, bomba flotante, benchmark físico y push.
Checkpoint 80-82 (17/12 ~05:30 CET, local, push pendiente sin
tarjeta; Gabriel dormido): filtro superior magnético mate sobre
el techo perforado Nano (la geometría que vibraba era case_top,
no case_mount_top; velo retirable rol top-mesh, techo liso en
captura); detalle lateral GPU GLB (banda longitudinal + ranuras
+ costura sobre la cara hacia el cristal, antes losa lisa en
Max/Core, sin tocar conectores); frontal/derecha blancos Core
con factor extra .62 frente a marco/suelo .78 (siguen claros en
captura, honesto: la franja derecha puede ser trim/filtro).
Verificado Chromium SwiftShader (emulador, no físico)
auditoria-ns019aw/ Max/Core/Nano/Vista montaje AUDIT, GLB
settled: rutas 26/17/15/23, omisiones solo 2 AIO sin banco
Core, calls 102/106/103/89, tri 261.892/128.704/85.576/
218.622, sin overflow ni errores de consola. Nota honesta:
Core/Nano asentaron GPU procedural. Tests builder3d 150/150.
Archivos locales pendientes de push a ns019/studio-overnight:
models.js, test/builder3d-ns019.test.js y docs, además de los
de ciclos anteriores. Sin despliegue/main/producción/PR #353/
gastos/force/restringidos/tarjeta. Pendiente honesto: mazos GPU
Max aún gruesos, blanco Core aún claro en frontal derecho,
Nano fuente/GPU losa con detalle, bomba Core/Line blueprint
flotante AIO sin banco, tri Max ~261k (LOD1 en alta = decisión
de calidad de Gabriel/Roberto), benchmark físico RTX 5070/
Huawei Iris Xe/iPhone y push con aprobación de Gabriel.
Checkpoint 83-86 (17/12 ~05:25 CET, local, push pendiente sin
tarjeta; Gabriel dormido): panel lateral Nano case_left mate
y translúcido de verdad (opacidad .3->.14, lerp oscuro .88,
rough .95/env .05; antes radiografía rayada); frontal/derecha
blancos Core .62->.47 y trim titanio rough .86/metal .18;
antisag GLB telescópico (collar de ajuste + base 34x30, antes
alambre en Vista); blanco procedural 0xaeb7bf->0x8d979f mate
(fuente SFX Nano menos losa lavada). Verificado Chromium
SwiftShader (emulador, no físico) auditoria-ns019ax/ mismo
montaje/cámara que aw, GLB settled: Max/Core/Nano/Vista rutas
26/17/15/23, omisiones solo 2 AIO sin banco Core, calls
102/106/103/89, tri 261.948/128.704/85.576/218.678, sin
overflow ni errores de consola. Nota honesta: Core/Nano
asentaron GPU procedural (Nano también fuente/cooler) y en
captura Nano sigue rayado (lamas interiores/mount, no solo
case_left) y la franja frontal Core sigue clara; atenuado, no
eliminado. Tests builder3d 151/151. Archivos locales
pendientes de push a ns019/studio-overnight: models.js,
components.js, test/builder3d-ns019.test.js y docs, además de
los de ciclos anteriores. Sin despliegue/main/producción/
PR #353/gastos/force/restringidos/tarjeta. Pendiente honesto:
rayado Nano, franja Core, mazos GPU Max gruesos, Nano losa
con detalle, bomba Core/Line blueprint flotante AIO sin
banco, tri Max ~261k (LOD1 en alta = decisión de calidad de
Gabriel/Roberto), benchmark físico RTX 5070/Huawei Iris Xe/
iPhone y push con aprobación de Gabriel.
Checkpoint 87-92 (17/12 ~05:40 CET, local, push pendiente sin
tarjeta; Gabriel dormido): lamas mount/filter .12->.07 y panel
Nano case_left .14->.09; trim titanio mate extendido a
case_mount_front/case_fasteners/case_io y rebalanceo blanco a
mount/filter frontal (franja Core ax); bandeja/trasera/canal
negros lerp .42->.54 (interior Max legible); tapa cubrefuente
blanco .72->.6; velos mate Nano de suelo (y9, .82) y bandeja
(x=trayXMm-3, .78) sobre la geometría opaca rayada — la pared
rayada era la bandeja tras la placa, no frontal ni lateral
(az/az2 lo descartaron, az3 bandeja lisa en captura).
Verificado Chromium SwiftShader (emulador, no físico)
auditoria-ns019ay/ Max/Core/Nano/Vista montaje AUDIT, GLB
settled: rutas 26/17/15/23, omisiones solo 2 AIO sin banco
Core, calls 102/107/104/88, tri 261.948/128.704/85.576/
218.678, sin overflow ni errores; Nano recapturado az3
15/0, 108 calls (velos +4), 85.624 tri. Nota honesta:
Core/Nano asentaron GPU procedural (Nano también fuente/
cooler); franja frontal Core atenuada, no eliminada.
Tests builder3d 153/153. Archivos locales pendientes de push
a ns019/studio-overnight: models.js, test/builder3d-ns019.test.js
y docs, además de los de ciclos anteriores. Sin despliegue/
main/producción/PR #353/gastos/force/restringidos/tarjeta.
Pendiente honesto: mazos GPU Max gruesos, franja Core,
Nano fuente/GPU losa con detalle, bomba Core/Line blueprint
flotante AIO sin banco, tri Max ~261k (LOD1 en alta =
decisión de calidad de Gabriel/Roberto), benchmark físico
RTX 5070/Huawei Iris Xe/iPhone y push con aprobación.
Checkpoint 93-97 (17/12 ~05:45 CET, local, push pendiente sin
tarjeta; Gabriel dormido): hebra 12V/EPS fina en profundidad
(8->5,6 mm, r3,1->2,7; Core menos pilar ribeteado); placa de
detalle Nano grafito 0x4a545e sobre pieza blanca (antes clara
invisible; en captura ba la cara de la fuente sigue sin leerla,
honesto); móvil sin doble compensación de encuadre (factor
fitRadius capado 1,5->1,18, el FOV ya se ensancha: Vista móvil
390px llena el ancho sin recorte); malla procedural tesela
40->52 mm y alphaTest .28->.4 (aspas frontales más legibles);
radiador procedural con núcleo fino y aletas visibles (la caja
maciza tapaba el finStack; en Max/Vista el cooler asienta GLB y
no se ve en captura, honesto). Auditoría hija read-only aportó
móvil/radiador/malla; quedan de su lista: antisag Vista hasta el
suelo y rejilla trasera Vista 124 fija solapando E/S/PCIe.
Verificado Chromium SwiftShader (emulador, no físico)
auditoria-ns019ba/ Max/Core/Nano/Vista + Vista móvil, GLB
settled: rutas 26/17/15/23/23, omisiones solo 2 AIO sin banco
Core, calls 102/107/108/88/88, tri 261.948/128.704/85.624/
218.678, sin overflow ni errores de consola. Tests builder3d
154/154 (assert histórico tesela actualizado a 52). Archivos
locales pendientes de push a ns019/studio-overnight:
components.js, viewer.js, test/builder3d-ns019.test.js y docs,
además de los de ciclos anteriores. Sin despliegue/main/
producción/PR #353/gastos/force/restringidos/tarjeta. Pendiente
honesto: mazos GPU Max gruesos, franja Core, Nano losa, bomba
Core/Line flotante, antisag Vista, rejilla trasera Vista, tri
Max ~261k (LOD1 = decisión Gabriel/Roberto), benchmark físico
RTX 5070/Huawei Iris Xe/iPhone y push con aprobación.
Checkpoint 98-99 (17/12 ~05:55 CET, local, push pendiente sin
tarjeta; Gabriel dormido): ventilador trasero desplazado a la
izquierda del escudo E/S (en Vista el disco de rejilla solapaba
x7..28 del escudo; ahora borde derecho -2 frente a ioLeft 7) y
rejilla dimensionada al radio real del ventilador (disco/anillos/
barras y meshPanel procedural, antes 124 fija); banco inferior
de admisión 3x120 en doble cámara Vista (fanPlacements
case-bottom, render GLB eje vertical + procedural, 3 rutas
fan-bottom a SYS_FAN inferior validadas): la cámara bajo la GPU
ya no es un vacío y el antisag apoya el pie en el borde del
marco del tercer ventilador, no en el suelo pelado ni el rotor;
velo de suelo recortado a márgenes para no velar el banco.
Verificado Chromium SwiftShader (emulador, no físico)
auditoria-ns019bb/ Max/Core/Nano/Vista + Vista móvil + Vista
trasera, GLB settled: rutas 26/17/15/26/26, omisiones solo 2
AIO sin banco Core, calls 102/107/108/92, tri Vista
218.678->262.222 (+44k del banco GLB en ultra, honesto), sin
overflow ni errores de consola. Tests builder3d 155/155 (154+1
regresión 98-99; assert histórico del disco actualizado a ventR).
Archivos locales pendientes de push a ns019/studio-overnight:
adapter.js, models.js, test/builder3d-ns019.test.js y docs,
además de los de ciclos anteriores. Sin despliegue/main/
producción/PR #353/gastos/force/restringidos/tarjeta. Pendiente
honesto: mazos GPU Max aún gruesos, franja Core, Nano losa,
bomba Core/Line flotante, tri Max/Vista ~262k (LOD1 = decisión
Gabriel/Roberto), benchmark físico RTX 5070/Huawei Iris Xe/
iPhone y push con aprobación de Gabriel.
Checkpoint 100-106 (17/12 ~06:05 CET, local, push pendiente sin
tarjeta; Gabriel dormido): cables banco inferior Vista en carril
30-34 mm pegado al marco, sin sag y con velcro en los tres (antes
flotaban a 36-42 serpenteando sobre rotores); mazo 12V-2x6 dia
9,4->8,4 y mas comba (Core menos pilar); perfil bajo Nano real:
ejemplo-bajo-glb declara height 44,5 (sin el caia a torre
procedural 155 que tapaba trasero/RAM; ahora down-draft bajo en
captura, aunque el cooler sigue asentando procedural, no GLB
pf_low: motivo de fallback por localizar) y ruta cooler-fan de
perfil bajo nueva (salida por cara exterior, CPU_FAN al borde
superior tras VRM; sin ella la ruta se omitia por sink/VRM/
ventilador trasero); banda lateral GPU con aletas longitudinales
(antes ticks verticales tipo ventanillas); mangas ATX/frontal
elipticas segun seccion, velcro 13->9 y clip mate oscuro (antes
manguitos claros tipo rollo de cinta); zapata antisag estrecha
en z sobre la costura del banco inferior. Auditoria hija
read-only aporto defectos 102-105; quedan de su lista pasacables
como contorno vacio y deduplicar apoyos entre rutas. Verificado
Chromium SwiftShader (emulador, no fisico) auditoria-ns019bc/
Max/Core/Nano/Vista + Vista movil/trasera, GLB settled: rutas
26/17/15/26, omisiones solo 2 AIO sin banco Core, calls
101/106/105/91, tri 261.900/128.704/83.216/262.358, sin
overflow ni errores de consola. Tests builder3d 157/157.
Archivos locales pendientes de push a ns019/studio-overnight:
adapter.js, models.js, components.js, studio/catalog.js,
test/builder3d-ns019.test.js y docs, ademas de ciclos anteriores.
Sin despliegue/main/produccion/PR #353/gastos/force/restringidos/
tarjeta. Pendiente honesto: cooler Nano procedural (fallback
pf_low sin localizar), pasacables contorno vacio, mazos GPU Max
gruesos, franja Core, Nano losa, bomba Core/Line flotante, tri
~262k (LOD1 = decision Gabriel/Roberto), benchmark fisico
RTX 5070/Huawei Iris Xe/iPhone y push con aprobacion.
Checkpoint 107-111 (17/12 ~06:20 CET, local, push pendiente sin
tarjeta; Gabriel dormido): fallback pf_low localizado y resuelto:
la base de colocacion del perfil bajo era especular (det -1) y
place() la rechazaba siempre ("Base no dextrogira" en
glbRejections); base dextrogira y el down-draft GLB asienta en
Nano. Misma clase de defecto en cadena: specs de ejemplo GPU
228 (123x50, 8-pin) y 304 (126x50, 16-pin) y fuente SFX
(length 100) declaradas desde las dimensiones del activo;
rama SFX frontal en el adaptador de fuente (pf_sfx identidad
sobre psuBoxMm, modular -Y); gpuFansFromName reconoce "doble"
en espanol (249/228 caian por ventiladores). Ruta PCIe Nano
desde columna central SFX: el giro en U fileteaba a bend 13
(<18) desde la izquierda. Pasacables de bandeja en caja GLB
(marco+labios+fondo hundido en cableGrommets, antes contorno
vacio del activo) y apoyos deduplicados entre rutas (velcro/
clip a <9 mm, peines excluidos). Verificado Chromium
SwiftShader (emulador, no fisico) auditoria-ns019bd/be montaje
AUDIT, GLB settled: Max 26/0 102 calls 261.672 tri; Vista 26/0
92/261.890 + trasera; Core 17 rutas, solo 2 omisiones AIO sin
banco, GPU GLB, 95 calls 151.876 tri; Nano 17/0, todo GLB
salvo CPU, 76 calls 112.110 tri + movil sin overflow; sin
errores de consola. Tests builder3d 158/158. Archivos locales
pendientes de push a ns019/studio-overnight: adapter.js,
components.js, models.js, studio/catalog.js,
test/builder3d-ns019.test.js y docs, ademas de ciclos
anteriores. Sin despliegue/main/produccion/PR #353/gastos/
force/restringidos/tarjeta. Pendiente honesto: mazos GPU Max
gruesos, franja Core, Nano fuente aun clara tipo losa con
detalle, bomba Core/Line flotante, tri ~262k (LOD1 = decision
Gabriel/Roberto), benchmark fisico RTX 5070/Huawei Iris Xe/
iPhone y push con aprobacion de Gabriel.
Checkpoint 112-121 (17/12 ~06:35 CET, local, push pendiente sin
tarjeta; Gabriel dormido): detalle Nano repuesto sobre el GLB y
asentado en la cara (antes desaparecia al asentar GLB y flotaba
6-13 mm en procedural); niquel/titanio satinados mates y cara SFX
oscurecida con luz interior Nano alejada (1,28x, offset .3): la
fuente ya no es losa blanca y se leen las lineas del detalle en
bi. Franja frontal Core factor .34; interior negro Max/Air/Line
1,18x sin lavar blancos. 12V-2x6 sin asa: extremos de semielipse
a gpuTop+25 y altura 39 (cima 64 sobre GPU, antes 104; bend >=35
validado tambien en Max GPU316). PCIe Nano cenido (frontArc
R40/cy+52, U -33 enlazada tangente; 12V Nano conserva R48/U-38
por bend35). Seleccion visible: helper depthTest false, pulso
.78+-.12 y emisivo .55 (caja naranja legible en bg). Trasera:
disco de rejilla translucido .38 y ranuras ocupadas por GPU como
bracket oscuro con puertos de video genericos, no tapas cerradas.
Placa frontal SFX niquel/abs translucida .22 sobre el rotor.
UI: escritorio bajo (<=860 px alto) compacto, 8 ranuras +
ventiladores sin scroll a 1280x800 y plantillas en fila sin
desbordar; Nano movil sin clamp de torre (.42). Verificado
Chromium SwiftShader (emulador, no fisico) auditoria-ns019bg/
6 chasis + Vista trasera + Nano movil, GLB settled: rutas
Nano/Core/Max/Vista/Air/Line 17/17/26/26/23/17, omisiones solo
2+2 AIO sin banco Core/Line, calls 81/95/102/92/94/95, tri
113.050/151.780/261.576/261.794/215.396/157.792, sin overflow
ni errores de consola; recaptura bh/bi Nano/Core. Tests
builder3d 160/160 (158+2), node --check en todo public/builder3d.
npm run check no verde en este snapshot por causas ajenas al visor
(falta public/piezas.webp en la copia local y lista estatica).
Archivos locales pendientes de push a ns019/studio-overnight:
adapter.js, models.js, viewer.js, studio/studio.css,
test/builder3d-ns019.test.js y docs, ademas de ciclos anteriores.
Sin despliegue/main/produccion/PR #353/gastos/force/restringidos/
tarjeta. Pendiente honesto: mazos GPU Max aun gruesos, franja
Core atenuada no eliminada, Nano SFX aun bloque con detalle,
bomba Core/Line blueprint flotante AIO sin banco, tri Max/Vista
~262k (LOD1 en alta = decision de calidad de Gabriel/Roberto),
benchmark fisico RTX 5070/Huawei Iris Xe/iPhone y push con
aprobacion de Gabriel.
Checkpoint 122-128 (17/12 manana CET, local, push pendiente sin
tarjeta; Gabriel dormido): auditoria hija visual detecto que la
seleccion UI=GPU no se aplicaba en el 3D al arrancar/cambiar
chasis (la afirmacion ciclo117 no se sostenia en bg): studio
aplica viewer.select al crear y tras setModel, caja naranja +
etiqueta visibles en bj; partBounds excluye gpu-support/
nano-detail (la caja bajaba con el antisag hasta el suelo).
Peine ATX segun seccion 24x12 (dientes +-8,6, fondo seccion+2;
antes dientes +-19,5 y placas 25 = vertebras fuera del mazo).
AIO sin banco Core/Line: fuera la bomba fantasma wireframe
(leia como glitch; banner dice ahora "no se monta la bomba"),
queda el IHS. Diagonal accent Nano fuera (aranazo/cinta).
Trasera: disco de rejilla hueco oscuro opaco (no diana
translucida), filas 2-3 del bracket GPU ventiladas (no losas),
rejilla fuente solo barras verticales (no gofre), lengueta USB
desaturada. Borde ranura cubrefuente a ras 1,2 (no marco de
cuadro), rubber mangueras 0x0d1013 mate, chip Personalizado
entero a 1280x800 (.58rem) y acciones movil misma altura.
Verificado Chromium SwiftShader (emulador, no fisico)
auditoria-ns019bj/ 6 chasis + Vista trasera + Nano movil, GLB
settled: rutas Max/Core/Nano/Vista/Air/Line 26/17/17/26/23/17,
omisiones solo 2+2 AIO sin banco Core/Line, calls
103/91/82/93/95/91, tri 261.696/151.900/113.182/261.842/
215.516/157.912, sin overflow ni errores de consola; recaptura
bj2 Vista/Air y bj3 Vista: caja de seleccion cenida a la GPU
(minY .177, antes .028 con el antisag; helper.box ya no se
recalcula por frame). Auditoria hija rendimiento: quedan
raycast hover, rebuild cables por GLB, sync Studio x5
diagnosticData, hojas moviles inert y marcadores instanciados
como siguientes P0/P1 sin tocar. Tests
builder3d 161/161, node --check en todo public/builder3d.
Archivos locales pendientes de push a ns019/studio-overnight:
adapter.js, components.js, models.js, viewer.js,
studio/studio.js, studio/studio.css, test/builder3d-ns019.test.js
y docs, ademas de ciclos anteriores. Sin despliegue/main/
produccion/PR #353/gastos/force/restringidos/tarjeta.
Pendiente honesto: mazos GPU Max aun gruesos/piernas, 12V
Core/Line aun asa perceptible, franja Core atenuada no
eliminada, Nano SFX bloque con detalle, mangueras Air claras
por luz, tri Max/Vista ~262k (LOD1 en alta = decision de
calidad Gabriel/Roberto, no aplicado), benchmark fisico
RTX 5070/Huawei Iris Xe/iPhone y push con aprobacion.

## NS019 ciclos 129-135 (local, push pendiente, Gabriel dormido)

P0/P1 rendimiento de la auditoria hija, cerrados:
- 129 marcadores de conexion instanciados: un InstancedMesh
  (Max inspeccion 31 marcadores, calls 104 frente a 103
  premium; antes +1 call por marcador).
- 130 un solo snapshot diagnosticData por sync Studio
  (getState una vez; renderChecks/context/fit/cables lo
  reciben; forma getState().glb intacta).
- 131 hojas moviles inert + un solo mutador setSheet con
  exclusion mutua, aria-controls, Escape cierra, foco al
  toggle, resize limpia colapsos (verificado Nano movil:
  cerradas inert+hidden, abierta solo izquierda, Escape
  cierra). CSS visibility/pointer-events de defensa.
- 132 franja Core: trim titanio claro oscurecido x.55 y
  env .06; mangueras Air 0x0a0c0e roughness .92 con bump
  trenzado sin mapa de color; Nano SFX sin tira acento,
  placa oscura .46h, 3 costillas.
- 133 rebuild de cables con ventana quieta 140 ms (tope
  900 ms): carga GLB completa = 2-3 rebuilds por chasis,
  contador en diagnostic.wiring.rebuilds.
- 134 mazos GPU Max: pie del 2o mazo escalonado 18 mm,
  fase de panza asimetrica, velcro sobre la curva, sin
  peine inferior del 2o mazo (apoyos [3,0,2,0]); 12V-2x6
  panza 14/Z 32 (menos asa Core/Line). Rutas Node 6
  chasis sin issues.
- 135 raycast hover/click con proxies muestreados (cap
  3000 tri/mesh, umbral 3000, warm en idle): Max pick
  54.058 proxy + 49.484 exactos frente a 261.612 tri de
  escena; tooltips de pieza y accesorio verificados en
  los 6 chasis. diagnostic.pick con conteos y lastPickMs.
Verificado Chromium SwiftShader (emulador, no fisico)
auditoria-ns019bk/ 6 chasis + Max inspeccion + Nano
movil, GLB settled: rutas Max/Core/Nano/Vista/Air/Line
26/17/17/26/23/17, omisiones solo 2+2 AIO sin banco
Core/Line, calls 103/91/82/93/95/91, tri 261.612/
151.900/113.146/261.842/215.432/158.008, rebuilds 3/2/
2/3/3/2, sin overflow ni errores de consola. Tests
builder3d 162/162, node --check en todo public/builder3d.
Archivos locales pendientes de push a
ns019/studio-overnight: adapter.js, components.js,
models.js, viewer.js, studio/studio.js, studio/studio.css,
test/builder3d-ns019.test.js y docs, ademas de ciclos
anteriores. Sin despliegue/main/produccion/PR #353/
gastos/force/restringidos/tarjeta. Preview sigue NS017.
Pendiente honesto: mazos GPU Max aun gruesos (piernas
atenuadas, no eliminadas), 12V Core/Line aun asa
perceptible, franja Core atenuada no eliminada, Nano SFX
bloque con detalle, mangueras Air mas oscuras pero lisas,
tri Max/Vista ~262k (LOD1 en alta = decision de calidad
Gabriel/Roberto, no aplicado), benchmark fisico
RTX 5070/Huawei Iris Xe/iPhone y push con aprobacion.

## NS019 ciclos 136-138 (local, push pendiente)

Informe completo de la auditoria hija de rendimiento
recibido tras el checkpoint 129-135; plegado lo no
cubierto:
- 136 pick AABB en dos fases sobre los proxies (P0-1):
  candidatos por AABB mundial ordenados por entrada,
  parada tras el primer impacto decisivo. Max hover
  SwiftShader 69/31/21/13/26 ms -> 29/10/6/2/9 ms,
  candidatos 18, meshes testeados 15, tooltips iguales.
- 137 filtro de puertos (P0-2.1): solo llegadas GLB de
  gpu/cooler reconstruyen cableado; cablePlan no consume
  renderedPorts de otros tipos.
- 138 getters ligeros getWiring/getParts/getFans (P1-3):
  sync de Studio con cero diagnosticData/getState en el
  camino caliente; getState completo intacto.
Verificado auditoria-ns019bl/ Max + Nano movil
SwiftShader: rutas 26/17, omisiones 0, calls 103/82,
rebuilds 3/2, sin overflow ni errores. Tests builder3d
163/163. Sin despliegue/main/produccion/PR #353/gastos/
force/restringidos/tarjeta. Pendiente de la auditoria:
firma anti-rebuild redundante (P0-2.3) y cotas con
esfera/material compartidos (P1-4 bonus), ademas de los
defectos honestos del checkpoint 129-135.

## NS019 ciclos 139-145 (local, push pendiente)

- 139 firma anti-rebuild `cableBuildSignature` (adapter.js):
  layout completo salvo su propia firma, campos de pieza que
  mueven rutas/obstaculos/omisiones (incluido rgb de
  caja/refrigeracion por la ruta ARGB), detalle/modo efectivo/
  puntos de conexion/estilo/aislamiento, puertos renderizados
  exactos solo gpu/cooler (sin source metadata), ramMaxMm,
  LOD solo con 16-pin no comercial y comercial. Visibilidad
  unica syncCableVisibility (aislado/explode/animacion) y
  firma asignada solo tras construir con exito. Color, nombre,
  capacidad, vatios o velocidad RAM no reconstruyen.
  `rebuildCables` reaplica visibilidad/accesorios/banner y
  cuenta `skippedRebuilds` si la firma no cambia;
  standard<->hidden ya no dispone tubos/conectores/terminal.
- 140 cotas con recursos compartidos por viewer: cilindro
  unidad escalado en Y, una esfera de extremo y materiales
  por color/tipo, marcados `userData.shared`;
  `disposeObject` respeta materiales compartidos y
  `destroy()` los libera.
- 141 honestidad de montaje: con AIO sin banco Core/Line ya
  no se dice "100% completo" ni "Encaja" verde; se muestra
  "7/8 montadas · Refrigeración elegida pero no montada" y
  "Encaja con aviso" ambar. El pie dice piezas elegidas.
- 142 inspeccion visible: marcadores instanciados r6,8 mm,
  depthTest false, opacidad .88, renderOrder 11 y leyenda
  Studio con el conteo de puntos de conexion.
- 143 radiador GLB con aletas laterales separables dentro de
  la envolvente (Max/Vista ya no viga ciega) y procedural con
  cara inferior aleteada oscura; antisag procedural sobre el
  marco del banco inferior Vista; emisivo de seleccion .3.
- 144 etiqueta unica anclada a la pieza seleccionada con guia
  tambien en movil, chip movil compacto, Nano movil con
  factor 1,04/clamp .38 y roble Line mas mate/desaturado.
- 145 labio de goma legible y cavidad oscura en ranuras del
  cubrefuente: los mazos ya no parecen atravesar tapa maciza.
Tests builder3d 164/164 y node --check en todo
public/builder3d. Capturas auditoria-ns019bm/ + bm2/ + bm3/ (SwiftShader,
emulador no fisico; la primera tanda se interrumpio tras Air
y se completo con bm2 Line/Nano movil y bm3 Max inspeccion):
rutas Max/Core/Nano/Vista/Air/Line 26/17/17/26/23/17,
omisiones solo 2+2 AIO sin banco Core/Line, calls
105/91/82/95/97/91, tri 261.876/151.900/113.146/262.106/
215.672/158.008, sin overflow ni errores de consola.
Anti-rebuild verificado en Max: hidden->standard suma
skippedRebuilds sin rebuild extra de geometria. Core/Line
muestran 7/8 montadas y Encaja con aviso.
Sin despliegue/main/produccion/PR #353/gastos/force/
restringidos/tarjeta. Preview sigue NS017; push local a
ns019/studio-overnight pendiente de aprobacion de Gabriel.
Pendiente honesto: mazos GPU Max aun gruesos/piernas
atenuadas, 12V Core/Line aun asa perceptible, franja Core
atenuada no eliminada, Nano SFX bloque con detalle y marco
de cables rectangular, ATX24 columna, mangueras Air lisas,
tri Max/Vista ~262k (LOD1 en alta = decision de calidad de
Gabriel/Roberto, no aplicado), benchmark fisico RTX 5070/
Huawei Iris Xe/MacBook M5/iPhone 13 Pro y push con
aprobacion.

## NS019 ciclos 146-149 (local, push pendiente)

- 146 ATX24 sin columna: las 6 hebras compartian z en el canal y
  el mazo 24x12 leia como columna estrecha. Abiertas en z
  (+-7, r2,55, envolvente ~19x12) en emergencia/canal y
  convergentes en el arco (dz*cos(a)) sin mover el conector;
  camara trasera cruza la bandeja en la z real de cada hebra.
  Manga eliptica orientada con eje de ancho z declarado (antes
  girada 90 grados) y escala por seccion en ambos ejes;
  costura/cola sobre la superficie real de la manga (antes la
  costura ATX flotaba 8 mm fuera en profundidad) y pata del clip
  a la altura de la manga en el canal vertical.
- 147 mazos GPU mas finos y legibles: hebras PCIe r1,85/+-1,95
  -> r1,7/+-1,8 (mazo 7,0x3,4), peine 8,2->7,6 dientes +-3,
  manga sleeveR 3,6->3,35; funda cable/acento aclaradas
  (0x2c3640/0x35414c, env .42) para separar hebras en vez de
  silueta negra maciza. Honesto: siguen siendo piernas atenuadas.
- 148 mangueras trenzadas a escala: tesela propia hoseBraid
  30x3 (~13 mm/repeticion; antes tesela de cable 10x2 = 40 mm)
  con mapa+bump .0012. Solo bump no se leia en captura Air bn;
  recaptura bn2 Air/Max/Vista con trenzado oscuro visible.
- 149 marco Nano segmentado: rails continuos claros de GPU/SFX
  -> segmentos en tono medio con huecos y laterales cortos;
  ya no rectangulo de cuadro sobre la losa. La fuente SFX sigue
  bloque con detalle y el recorrido de cables Nano aun forma
  marco alrededor de la jaula.
Verificado Chromium SwiftShader (emulador, no fisico)
auditoria-ns019bn/ 6 chasis + Nano movil, GLB settled, mismo
montaje/camara que bm: rutas Max/Core/Nano/Vista/Air/Line
26/17/17/26/23/17, omisiones solo 2+2 AIO sin banco
Core/Line, calls 105/91/82/95/97/91, tri 262.056/152.064/
113.242/262.410/215.792/158.172, sin overflow ni errores de
consola; bn2 recaptura Air/Max/Vista tras el mapa de manguera
(mismas rutas/calls/tri). Tests builder3d 165/165 y
node --check en todo public/builder3d. npm run check completo
no verde en este snapshot por falta public/piezas.webp en la
copia local (ajeno al visor), igual que en 139-145.
Archivos locales pendientes de push a ns019/studio-overnight:
adapter.js, components.js, viewer.js,
test/builder3d-ns019.test.js y docs, ademas de ciclos
anteriores. Sin despliegue/main/produccion/PR #353/gastos/
force/restringidos/tarjeta. Preview sigue NS017.
Pendiente honesto: mazos GPU Max aun gruesos/piernas
atenuadas, 12V Core/Line aun asa perceptible, franja Core
atenuada no eliminada, Nano SFX bloque con detalle y marco
de cables alrededor de la jaula, tri Max/Vista ~262k
(LOD1 en alta = decision de calidad Gabriel/Roberto, no
aplicado), benchmark fisico RTX 5070/Huawei Iris Xe/
MacBook M5/iPhone 13 Pro y push con aprobacion de Gabriel.

## Informe final NS019 (cierre 17/12/2026, auditoria final ~09:19 CET)

### Resumen ejecutivo
NS019 parte de NS018 ec3a1d8, nunca desplegado, y corrige en
local los defectos visuales y de cableado que motivaron
detener su despliegue. La preview de Cloudflare sigue
sirviendo NS017 d3f0025; no se ha tocado main, produccion ni
PR #353, ni se han usado activos restringidos. Al checkpoint
153 (cierre): montajes premium de auditoria sin omisiones en
Air/Vista/Max/Nano (23/26/26/17 rutas) y solo las 2
omisiones honestas por chasis en Core/Line, donde el AIO240
no tiene banco compatible y ya no se inventan radiador,
ventiladores ni bomba. Tests builder3d 166/166, frente a
101/101 en NS018 y 94/94 en NS017 desplegado. La mejora es
perceptible, no solo tests: mazos GPU ya no son pilares
rectos gemelos, ATX24 lee como cinta abierta con hebras, la
trasera es legible y empotrada, Nano muestra su interior y
asienta su cooler GLB de perfil bajo, Vista gana banco
inferior 3x120 real, la seleccion UI se refleja en el 3D y
el rendimiento mejora (draw calls muy por debajo del pico,
rebuilds coalescidos, pick por proxies/AABB). Todo lo
verificado es Chromium SwiftShader, emulador, no hardware
fisico.

### Estado real Cloudflare / rama
- Preview: NS017, merge d3f0025 (PR #377, despliegue
  controlado 16/12), https://preview-pc-builder-3d.piezaclave.pages.dev/builder3d/
  La afirmacion de despliegue NS018 ~22:23 del 16/12 no se
  sostiene: NS018 no esta en preview.
- NS018: ns018/studio-cable-engine ec3a1d8, 101/101, nunca
  desplegado; Gabriel detuvo su despliegue tras la auditoria.
- NS019: ns019/studio-overnight desde NS018; pusheada solo
  hasta badb94a segun el encargo (a reverificar en GitHub al
  cierre: los docs de checkpoint solo registran "push
  pendiente"), resto local hasta checkpoint 153 pendiente de
  aprobacion de Gabriel. Sin tarjeta reintentada de noche.
- main/produccion/PR #353: sin tocar. Sin gastos, sin force,
  sin restringidos. npm run check completo no verde en el
  snapshot local por public/piezas.webp ausente (ajeno al
  visor); no declarar check completo verde hasta correrlo
  sobre el arbol pusheado.

### Mejoras por area (sintesis)
- Cableado: omisiones premium Air 5->0, Vista 3->0, Max
  1->0 sin relajar validadores; Core/Line sin banco con UI
  honesta 7/8 y Encaja con aviso; arco GPU 86->48, 12V cima
  104->64 con bend >=35; mazos 2x8 separados/escalonados y
  finos 7,0x3,4; ATX24 abierto en z con manga orientada;
  peines/bridas cenidos y deduplicados; banco inferior Vista
  con rutas fan-bottom; pasacables GLB con marco/labios;
  labio/cavidad en ranuras del cubrefuente.
- Visual: blanco sin quemar por capas, suelo Vista liso
  (velo sobre lamas), trasera empotrada con E/S sin solapar
  PCIe y rejilla al radio real, RGB off honesto sin cian,
  backplate/lateral GPU y radiador con detalle, antisag con
  GPU GLB, Nano interior visible + pf_low GLB asentado
  (base especular corregida) + marco segmentado, mangueras
  trenzadas a escala, logo completo y ayuda auto-desvanecida.
- Studio/UI/movil: cabecera una fila, conteo coherente,
  seleccion UI=3D sincronizada con bounds sin antisag,
  inspeccion con marcadores visibles y leyenda, hojas
  moviles inert, encuadre sin doble compensacion, escritorio
  bajo compacto, Personalizado entero.
- Rendimiento: rebuilds de cables 2-3 por carga GLB
  (ventana quieta 140 ms, filtro gpu/cooler, firma
  anti-rebuild), cero diagnosticData en sync Studio, pick
  proxies/AABB (hover Max SwiftShader 69/31/21/13/26 ->
  29/10/6/2/9 ms, emulador), marcadores instanciados,
  cotas compartidas, fusion por color de vertice.

### Metricas antes/despues
Rutas/omisiones: Air 23/5->23/0, Vista 23/3->26/0,
Max 26/1->26/0, Nano 15/0->17/0, Core/Line 17 con solo
2 omisiones AIO sin banco cada uno. Draw calls pico
checkpoint 16-17: Air 129, Vista 123, Max 148, Line 142,
Core 140, Nano 123. Auditoria final (auditoria-ns019-final, GLB settled):
Max 105, Core 91, Nano 82, Vista 95, Air 97, Line 91;
tri 262.252/151.548/112.582/262.858/215.912/157.512.
Vista subio +44k tri por el banco inferior GLB en ultra,
coste real documentado. LOD1 en alta (-~60k tri) no
aplicado: decision de calidad Gabriel/Roberto.

### Defectos honestos restantes
Mazos GPU Max aun gruesos (piernas atenuadas, no
eliminadas); 12V Core/Line aun asa perceptible; franja
frontal Core atenuada no eliminada; Nano SFX bloque con
detalle y marco de cables alrededor de la jaula; tri
Max/Vista ~262k en ultra; sin benchmark fisico (RTX 5070,
Huawei Iris Xe, MacBook M5, iPhone 13 Pro con tactil real);
revision de Roberto pendiente; push y cualquier despliegue
pendientes de autorizaciones separadas de Gabriel.

### PCM-022 y derechos
68 GLB PCM-022 con webDistribution=false: no se sirven ni
se registran; en GitHub solo docs/manifiestos (PR #18
d314788), ningun binario transferido. Transferencia futura
solo por ZIP privado fuera de public/, con identidad/SHA
exactos y autorizacion experimental expresa. 190 GLB
propios solo experimentales, 0 comerciales habilitados
hasta autorizacion documentada del titular; puerta de
derechos en el cargador antes de cache/red. Icecat nunca
entrada de generacion IA; afiliacion no es licencia IP.
Noctua piloto de autorizacion por escrito, sin respuesta
sustantiva registrada. Modelos ilustrativos, sin atribuir a
fabricantes sin evidencia.

### Recomendacion y proximos pasos
1. Reverificar en GitHub HEADs de ns019/studio-overnight
   (confirmar badb94a), preview y main al cierre.
2. Aprobacion expresa de Gabriel para push a
   ns019/studio-overnight (sin preview/*, no despliega) y
   verificacion del HEAD remoto.
3. npm run check completo y build exacto Cloudflare sobre
   el arbol pusheado; registrar exit/paginas/190 GLB.
4. Revision visual Gabriel/Roberto antes/despues mismos
   montajes/camaras, incluidos defectos honestos.
5. Benchmark fisico RTX 5070 / Huawei Iris Xe (60 FPS
   estables cuando el rendimiento lo permita, modo
   economico) / MacBook M5 / iPhone 13 Pro tactil.
6. Decision Gabriel/Roberto LOD1 en alta segun benchmark.
7. Solo con autorizacion expresa y separada: despliegue
   controlado unico a preview, verificacion por SHA tras
   propagacion, rollback conocido a d3f0025. Sin main,
   produccion ni PR #353.
8. PCM-022/derechos segun arriba; seguir piloto Noctua.
Cierre rellenado abajo (seccion Cierre NS019): hora,
HEADs, inventario de archivos y check pendiente.

## NS019 ciclos 150-153 (local, push pendiente)
- 150 ATX24: dy 13->8,5 (envolvente 22,1, filas con los
  dientes del peine) y suprimida la brida premium por hebra
  secundaria (atx24-*, front-panel-1..3, gpu-power-*-1):
  antes 6 mangas escalonadas cada 13 mm en el canal.
- 151 Nano: comba sin^2 escalonada por hebra en bajada
  frontal (hacia el cristal) y tramo bajo del front-panel,
  esquina fileteada y extremos intactos: rompe la L recta
  que cerraba el marco alrededor de la jaula SFX.
- 152 mangueras: 12 segmentos radiales solo en hose
  (silueta no octogonal) sobre la tesela trenzada 30x3.
- 153 GPU Max: pie del segundo mazo footZ -18->-28 y
  belly x0,5 (zBow se mantiene x0,62: x0,45 dejaba el
  arco z bajo el minimo de 20 mm del test ciclo18).
- Incidente y reconstruccion: una edicion por script con
  marcador no unico borro el tramo ATX-arco/EPS/GPU/SATA/
  front-panel de adapter.js. Se reconstruyo desde la copia
  marathon-010 reaplicando los cambios NS019 documentados
  (dz ATX, corredor EPS anti-AIO, subida GPU con barriga/
  zBow/pies/peines bundleCenter, 12V extremos a 25 apice
  64, PCIe 7,0x3,4, columna central Nano, comba frontal).
  Validacion: ns019 65/65, builder3d completo 166/166,
  rutas/omisiones/issues de los 6 chasis como en bn.
  Copia de seguridad del adapter reconstruido en
  /tmp/adapter-ns019-ciclo153.js (efimera) y roto en
  /tmp/adapter-roto-ns019.js. Revisar este tramo con
  especial atencion en la revision visual Gabriel/Roberto:
  es funcionalmente equivalente segun tests/capturas, no
  byte-identico al original perdido.
- Actualizacion del borrador de informe: checkpoint 153,
  tests 166/166; metricas bn siguen como referencia hasta
  la captura bo de cierre.
- Captura bo (cierre 153): Max 26/0 calls105 tri262.252,
  Core 17/2 AIO calls91 tri151.548, Nano 17/0 calls82
  tri112.582, sin overflow; Vista/Air/Line no capturadas
  en bo por timeout de screenshot de Chromium (30 s) tras
  Nano, no por error de la app: bn/bn2 siguen como
  referencia visual de esos tres. Revision visual bo:
  Max/Nano/Core coherentes, sin regresion evidente frente
  a bn; defectos honestos de arriba siguen visibles.


## Cierre NS019 17/12/2026 (~09:19 CET, informe 10:00)
- Auditoria final auditoria-ns019-final/ (Chromium
  SwiftShader, emulador, no fisico): 6 chasis interior +
  trasera Vista/Max/Nano + movil Nano/Vista 390px, GLB
  settled, 0 errores de consola, sin overflow. Rutas
  Max/Core/Nano/Vista/Air/Line 26/17/17/26/23/17;
  omisiones solo 2+2 AIO sin banco Core/Line
  (dimension:radiator-mount, UI 7/8 honesta). Todo GLB
  salvo CPU procedural y cooler Core/Line no montado.
  Calls 105/91/82/95/97/91; tri 262.252/151.548/
  112.582/262.858/215.912/157.512. Inspeccion Max: 31
  marcadores en 1 InstancedMesh (106 calls). Rebuilds
  cable 2-3/carga; anti-rebuild verificado (skipped +1).
  Hojas moviles inert/Escape verificadas en Nano/Vista.
- Revision visual final (capturas abiertas): sin defecto
  nuevo seguro de corregir antes de las 10:00; se
  mantienen los honestos: mazos GPU Max gruesos/piernas
  atenuadas, 12V Core/Line asa perceptible, franja Core
  clara atenuada, Nano SFX bloque con detalle, trasera
  Vista legible pero bloque (placa fuente/E/S genericos),
  tri ~262k Max/Vista. Ningun cambio de codigo en la
  recta final: no arriesgar el checkpoint 153 auditado.
- Tests builder3d 166/166 re-ejecutados en el cierre;
  node --check OK en todo public/builder3d (sin vendor).
- HEADs: preview Cloudflare NS017 d3f0025 (sin tocar);
  NS018 ec3a1d8 nunca desplegado; ns019/studio-overnight
  remoto badb94a (segun registro de sincronizacion local;
  reverificar en GitHub antes del push); checkpoint 153
  solo local en este snapshot (sin repo git local, no hay
  HEAD local ni diff stat git: inventario abajo).
- Inventario local pendiente de push (modificados
  17/12, sin GLB; 190 GLB/72 MB intactos en el arbol):
  public/builder3d/adapter.js, components.js, models.js,
  viewer.js, builder3d.css, dev-server.mjs,
  studio/catalog.js, studio/studio.js, studio/studio.css,
  test/builder3d-ns019.test.js,
  test/builder3d-marathon.test.js,
  test/builder3d-conectores.test.js y docs
  (MUSE-STATUS.md, STATUS.md, ai-ops/builder3d.md).
  adapter.js reconstruido sha256 empieza d417a5a9;
  revisar ese tramo en la revision visual (ver 150-153).
- Check pendiente: npm run check completo NO verde en el
  snapshot local (falta public/piezas.webp, ajeno al
  visor) y build exacto Cloudflare sin correr: ambos
  sobre el arbol pusheado, tras aprobacion de Gabriel.
  No declarar check/build verdes hasta entonces.
- Sin despliegue/main/produccion/PR #353/gastos/force/
  restringidos/tarjeta. Push y cualquier despliegue a
  preview requieren autorizaciones expresas y separadas
  de Gabriel; rollback conocido d3f0025.

## NS020 consolidación 17/12/2026
Autorización Gabriel 10:56 CET. P0: snapshot íntegro NS019
(7592 archivos) + auditoría final + informe preservados en
`goals/pc-builder-3d-de-piezaclave/hidden_files/ns020/preservacion/`
con `inventario-sha256.txt` e `inventario-glb-sha256.txt`
(190 GLB, 72.696.932 bytes). HEADs: main `0959724`,
preview `d3f0025`, ns019 `badb94a`, ns018 `ec3a1d8`.
Cloudflare: push a `ns019/*` no despliega (regla `preview/*`;
panel no verificable desde repo). Actions `check.yml` corre en
todo push: commits NS020 con `[skip ci]`.
P1 auditoría adapter reconstruido vs marathon-010
(`540a94a6`): único cambio documentado perdido = arco PCIe
Nano ciclo112-121, reaplicado (R40/cy+52, U corta, 12V R48).
Defectos preexistentes corregidos: anclaje GPU/ATX Nano desde
`socket()` real (SFX no modular nacía a 25 mm), comba Nano
según modularidad (-38 modular / -24 no modular), SATA 2.5"
sin bend en 6 chasis (power shroud+15; datos diagonal larga),
elipse 12V altura ~semiaje (bend Core+249 y Core+316).
adapter.js sha256 `a76fcc...`. Regresiones nuevas
`test/builder3d-ns020.test.js` (6, incl. snapshot dorado de
rutas atx/eps/gpu/sata/front-panel por chasis). Tests
builder3d **172/172**. Pendiente honesto: `fan-front-0`
bend 5 en Core+GPU316, preexistente NS017, fuera del tramo.

## NS020 adenda Noctua 17/12/2026 11:08 CET
Ticket 362719: autorización expresa solo NH-U12A, NH-L12S,
NF-A12x25 G2. Conversión GLB + alojamiento + visualización/
compatibilidad sí; comercial monetizada con afiliación
pendiente (Gabriel ya escribió); producción no. Ficha
`NOCTUA-AUTORIZACION.md`, `noctuaRights()` con lista cerrada,
tests anti-extrapolación. Sin datos personales en repo.

## NS021 17/12/2026 laboratorio privado PCM-023/Noctua
ZIPs SHA verificados, extracción privada fuera de public/, registro
lab-assets.js solo-metadatos (84), loader con puerta de derechos y
SHA, terminal GPU lab opt-in con fallback, dev-server BUILDER3D_LAB_DIR.
Sin binarios en repo, sin despliegue/main/PR353. Tests 178/178.
Pendiente: capturas NS019 vs NS021 en navegador (Chrome local bloqueado
por política WebGL en esta sesión), benchmark Huawei físico, CAD
NH-U12A/L12S, confirmación afiliación Noctua, autorización de Gabi.

## NS022 (17/12/2026)
Rendimiento: TBT aprox. local SwiftShader 11.118 -> 2.083 ms,
tests 181/181, sin despliegue. Detalle en STATUS.md §NS022.
Paquete Windows + benchmark Huawei fuera del repo. NS023 no
iniciada.

## NS023 (17/12/2026)
Móvil pulgar-primero + PBR/luz + terminales lab + 280 honesto +
Noctua lab + ABS-006 PoC. Tests 189/189, sin despliegue, preview
NS017. Detalle en STATUS.md §NS023. No iniciar NS024 sin Gabi.
