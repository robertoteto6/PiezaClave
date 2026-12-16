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
