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

## 10. Despliegue en preview (16/12/2026, autorización Gabi)

- Sincronización: candidata `hotfix/cloudflare-pages-integration`
  igualada a main `5806836` en `.gitignore`, `public/sitemap.xml`
  y `e2e/browser.mjs` (commit `199b46b`), merge de main en la
  candidata vía PR #375 (merge `49c4a0d`): borrados los 4 obsoletos
  `public/componentes/` (51 HTML), `public/featured-parts.js`,
  `public/real-enclosure-data.js` y `public/real-platform-data.js`,
  ausentes en main. Web de Roberto preservada (portada, catálogo,
  afiliación, precios); main sin tocar (`5806836`).
- Validación previa: Node v22.23.4, npm 10.9.9,
  `npm clean-install --progress=false` OK,
  `node scripts/pages-build.mjs` exit 0 (5.543 páginas + sitemap,
  precios commiteados, sin credenciales), tests visor 88/88,
  190/190 GLB con SHA de blob y tamaño = registro
  (72.696.932 B).
- Preview actualizada exclusivamente vía PR #376 (merge
  `be3c5bf` en `preview/pc-builder-3d`), sin merge a main ni
  producción. Despliegue Cloudflare verificado en
  https://preview-pc-builder-3d.piezaclave.pages.dev/builder3d/ :
  sirve «PiezaClave 3D Studio», `viewer.js` y `studio.js`
  SHA-256 idénticos a NS016, `official.js` 200, GLB de muestra
  descarga 200 (glTF), raíz sirve la web de main.
- Auditoría visual/funcional del contenido desplegado servido en
  local (Chromium SwiftShader, emulador no físico; el Chromium
  local no alcanza Internet por el proxy): 4 modos
  Montaje/Estética/Inspección/Presupuesto en desktop 1440 y móvil
  390, paneles OK, sin overflow ni jerga interna, canvas activo,
  cableado 17 rutas 0 omitidas, sin errores de consola (solo aviso
  de sombra Three.js). Capturas `previewlocal-*` en
  `~/workspace/piezaclave-3d/ns016-studio/capturas/`.
- Pendiente honesto: prueba física en RTX 5070, Huawei Iris Xe e
  iPhone 13 Pro (Safari real) y revisión Gabriel/Roberto. PR #341
  sigue en borrador; su diferencial contra main es ahora el visor.
