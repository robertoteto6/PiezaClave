// Visor 3D PiezaClave (Fases 2-5): escena Three.js WebGL2 vanilla.
// - Se carga solo al abrir la vista 3D (dynamic import desde integration.js).
// - Recibe el modelo del adaptador; el configurador es la única fuente de
//   verdad. Sustituye solo las piezas que cambian, conservando cámara y
//   preferencias, con animación de extracción/inserción.
// - destroy() libera renderer, listeners, observers y geometrías: abrir y
//   cerrar repetidamente no acumula contextos WebGL ni fugas.
import * as THREE from './vendor-three.module.min.js';
import { makePart, makeGhost, makeCables, disposeObject, disposeShared } from './components.js';
import { BUILDER3D_CATEGORIES, BUILDER3D_LABELS, FIDELITY_LABELS, clearanceHud, diffModels, layoutFor } from './adapter.js';
import { tryLoadGlb, tryLoadGlbCable16, tryLoadLabGpuTerminal, tryLoadLabConnector, tryLoadLabAccessory, lodForQuality, glbCacheStats, clearGlbCache, nextAutoQuality, initialAutoQuality, componentDiagnostic, requestedGlbAssets, selectFanProfile, chassisSupport, fuseVertexColors } from './models.js';
import { gpuPowerPorts, gpuTerminalSeat, fanPlacements, cableBuildSignature, aioRadiatorPlacement } from './adapter.js';
import { compileCommercialRegistry, registryForLod } from './official.js';
import { prefsFromSearch, legacyShareHref } from './share.js';

// NS030 ABS-023: identificador de build desplegado, visible en la
// preview y en el diagnóstico para descartar caché/versiones.
export const BUILDER3D_BUILD_ID = 'ns033-aio-cabling-p0';

// NS011/NS013: por defecto esta preview es uso experimental autorizado
// de GLB propios. Con options.mode='commercial' el visor consume solo
// el registro oficial compilado (PCM-021, hoy vacío) con contexto de
// derechos comercial: los GLB experimentales, ventiladores y terminal
// 16-pin restringidos no se descargan y quedan como recreación
// ilustrativa procedural etiquetada. Nunca se mezclan registros.

const EXPLODE = {
  case: [0, 0, 0], board: [.1, .02, 0], cpu: [-.1, .07, 0], gpu: [-.26, -.02, 0],
  ram: [-.17, .08, .02], cooler: [-.22, .06, -.02], psu: [-.12, -.01, -.06], ssd: [-.17, .04, .08],
};
const ENTRY = {
  case: [0, .07, 0], board: [.14, 0, 0], cpu: [-.16, .05, 0], gpu: [-.26, 0, 0],
  ram: [-.18, .08, 0], cooler: [-.22, .05, 0], psu: [-.14, -.01, -.05], ssd: [-.18, .04, .05],
};
const easeOut = t => 1 - Math.pow(1 - t, 3);
const easeInOut = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const el = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
};

export function createViewer(container, options = {}) {
  if (!window.WebGL2RenderingContext) throw new Error('WebGL2 no disponible');
  const commercial = options.mode === 'commercial';
  const rightsContext = Object.freeze({ mode: commercial ? 'commercial' : 'experimental',
    territory: options.territory ?? 'ES' });
  const official = commercial
    ? (options.officialRegistry?.registry ?? options.officialRegistry ??
       compileCommercialRegistry({ territory: rightsContext.territory,
         viewerCommit: options.viewerCommit }).registry)
    : null;
  const activeRegistry = lod => commercial ? registryForLod(official, lod) : undefined;
  const reducedMotion = options.reducedMotion ?? matchMedia('(prefers-reduced-motion: reduce)').matches;
  const abort = new AbortController();
  const { signal } = abort;
  const prefs = {
    glass: true, labels: false, autoRotate: false, exploded: 0,
    measures: false, highlight: true, rgb: false, rgbMode: 'rainbow', rgbColor: '#7fdcff', rgbBrightness: 1, quality: 'auto', cableMode: 'standard', cableColor: 'negro', cableCombs: true, cableTies: 'velcro',
    connectionPoints: false, panels: true, cinematic: false,
    rgbZones: { case: true, gpu: true, ram: true, board: true, cooler: true },
    fanProfile: 'equilibrado', fanFlow: false, backdrop: 'estudio',
    lighting: 'neutra',
    // NS030/NS014: enlaces heredados ?calidad=&cableado= se leen al
    // abrir; las preferencias explícitas del anfitrión (Studio ya
    // resolvió ?build= + heredados) prevalecen sobre la URL.
    ...prefsFromSearch(location.search), ...(options.prefs ?? {}),
  };
  // NS018 accesorios P4: representación visual separable (no es
  // simulación electrónica). powerOn=false para ventiladores, RGB y
  // LED virtual; rearPanel/filters/screws muestran/ocultan grupos.
  prefs.accessories = { powerOn: true, rearPanel: true, filters: true, screws: true,
    ...(options.prefs?.accessories ?? {}) };
  for (const k of Object.keys(prefs.accessories))
    prefs.accessories[k] = prefs.accessories[k] !== false;
  if (!['standard', 'premium', 'inspection', 'hidden'].includes(prefs.cableMode))
    prefs.cableMode = 'standard';
  prefs.labAssets = prefs.labAssets === true; // NS021 lab privado, opt-in
  // NS016: el motor también valida lo que recibe (defensa en profundidad;
  // Studio ya normaliza, el laboratorio clásico puede pasar cualquier cosa).
  if (!['rainbow', 'static', 'breathing'].includes(prefs.rgbMode)) prefs.rgbMode = 'rainbow';
  if (!/^#[0-9a-fA-F]{6}$/.test(prefs.rgbColor ?? '')) prefs.rgbColor = '#7fdcff';
  prefs.rgbBrightness = Number.isFinite(prefs.rgbBrightness)
    ? Math.min(1, Math.max(0, prefs.rgbBrightness)) : 1;
  prefs.exploded = Number.isFinite(prefs.exploded)
    ? Math.min(1, Math.max(0, prefs.exploded)) : 0;
  prefs.highlight = prefs.highlight !== false; // NS031 desactivable
  for (const k of ['glass', 'labels', 'autoRotate', 'measures', 'rgb',
    'connectionPoints', 'panels', 'cinematic', 'fanFlow'])
    prefs[k] = Boolean(prefs[k]);
  if (!['silencioso', 'equilibrado', 'rendimiento', 'parado'].includes(prefs.fanProfile))
    prefs.fanProfile = 'equilibrado';
  if (!['estudio', 'oscuro', 'claro', 'azul'].includes(prefs.backdrop)) prefs.backdrop = 'estudio';
  if (!['neutra', 'calida', 'fria', 'foto', 'estudio', 'interior', 'rgb', 'inspeccion'].includes(prefs.lighting)) prefs.lighting = 'neutra';
  prefs.rgbZones = Object.fromEntries(['case', 'gpu', 'ram', 'board', 'cooler']
    .map(z => [z, prefs.rgbZones?.[z] !== false]));

  /* ---------- DOM propio del visor ---------- */
  container.replaceChildren();
  const stage = el('div', 'b3d-stage');
  stage.tabIndex = 0;
  stage.setAttribute('role', 'group');
  stage.setAttribute('aria-label', 'Modelo 3D de tu montaje. Arrastra para girar, rueda o pellizca para zoom, botón derecho o Mayús para desplazar, clic en una pieza para seleccionarla. Teclas: flechas, +, -, R restablecer, G cristal, E explosionada, L etiquetas, M medidas, O ortográfica.');
  const labelsEl = el('div', 'b3d-labels'); labelsEl.hidden = true;
  const tooltip = el('div', 'b3d-tooltip'); tooltip.hidden = true;
  const hint = el('p', 'b3d-hint', 'Arrastra para girar · rueda/pellizca para zoom · clic en una pieza');
  hint.setAttribute('aria-hidden', 'true');
  // Ciclo63: la ayuda se desvanece sola; permanente tapaba el logo
  // del cubrefuente y la parte baja del modelo en Core/Max.
  setTimeout(() => { if (hint.isConnected) hint.classList.add('b3d-hint-done'); }, 7000);
  const loading = el('div', 'b3d-loading', 'Cargando modelo 3D…');
  loading.setAttribute('role', 'status');
  stage.append(labelsEl, tooltip, hint, loading);

  const toolbar = el('div', 'b3d-toolbar');
  toolbar.setAttribute('role', 'group');
  toolbar.setAttribute('aria-label', 'Vistas y opciones del visor 3D');
  // Tres grupos con jerarquía clara: vistas / acciones / ajustes.
  const makeGroup = (label, modifier) => {
    const group = el('div', 'b3d-group ' + modifier);
    group.setAttribute('role', 'group'); group.setAttribute('aria-label', label);
    const caption = el('span', 'b3d-group-label', label);
    caption.setAttribute('aria-hidden', 'true');
    group.append(caption); toolbar.append(group); return group;
  };
  const viewsGroup = makeGroup('Vistas', 'b3d-group-views');
  const actionsGroup = makeGroup('Acciones', 'b3d-group-actions');
  const settingsGroup = makeGroup('Ajustes', 'b3d-group-settings');
  const viewButtons = {};
  for (const [name, label] of [['perspective', 'Perspectiva'], ['inside', 'Interior'], ['front', 'Frontal'], ['side', 'Lateral'], ['rear', 'Trasera'], ['top', 'Superior']]) {
    const button = el('button', 'b3d-btn', label);
    button.type = 'button'; button.dataset.view = name;
    button.addEventListener('click', () => setView(name), { signal });
    viewButtons[name] = button; viewsGroup.append(button);
  }
  const toggles = {};
  const addToggle = (key, label, apply, group = actionsGroup) => {
    const button = el('button', 'b3d-btn', label);
    button.type = 'button'; button.setAttribute('aria-pressed', 'false');
    button.addEventListener('click', () => apply(), { signal });
    toggles[key] = button; group.append(button); return button;
  };
  addToggle('explode', 'Explosionada', () => setExploded(prefs.exploded > .5 ? 0 : 1));
  const explodeLabel = el('label', 'b3d-slider', 'Separación ');
  const explodeRange = document.createElement('input');
  explodeRange.type = 'range'; explodeRange.min = '0'; explodeRange.max = '100'; explodeRange.value = '0';
  explodeRange.setAttribute('aria-label', 'Grado de separación de la vista explosionada');
  explodeRange.addEventListener('input', () => setExploded(Number(explodeRange.value) / 100), { signal });
  explodeLabel.append(explodeRange); actionsGroup.append(explodeLabel);
  addToggle('assembly', 'Ensamblaje', () => playAssembly());
  addToggle('labels', 'Etiquetas', () => setLabels(!prefs.labels));
  addToggle('highlight', 'Resaltado', () => setHighlight(!prefs.highlight));
  addToggle('measures', 'Medidas', () => setMeasures(!prefs.measures));
  addToggle('glass', 'Ocultar cristal', () => setGlass(!panelVisible()));
  addToggle('rgb', 'RGB', () => setRgb(!prefs.rgb), settingsGroup);
  const rgbModeSelect = document.createElement('select');
  rgbModeSelect.setAttribute('aria-label', 'Efecto RGB');
  for (const [value, label] of [['rainbow', 'Arcoíris'], ['static', 'Estático'], ['breathing', 'Respiración']]) {
    const option = el('option', '', label); option.value = value; rgbModeSelect.append(option);
  }
  rgbModeSelect.value = prefs.rgbMode;
  rgbModeSelect.addEventListener('change', () => { prefs.rgbMode = rgbModeSelect.value; dirty = true; notifyPrefs(); }, { signal });
  settingsGroup.append(rgbModeSelect);
  const rgbColorInput = document.createElement('input');
  rgbColorInput.type = 'color'; rgbColorInput.value = prefs.rgbColor;
  rgbColorInput.setAttribute('aria-label', 'Color RGB estático');
  rgbColorInput.addEventListener('input', () => { prefs.rgbColor = rgbColorInput.value; dirty = true; notifyPrefs(); }, { signal });
  settingsGroup.append(rgbColorInput);
  const rgbBrightnessInput = document.createElement('input');
  rgbBrightnessInput.type = 'range'; rgbBrightnessInput.min = '0'; rgbBrightnessInput.max = '100';
  rgbBrightnessInput.value = String(Math.round(prefs.rgbBrightness * 100));
  rgbBrightnessInput.setAttribute('aria-label', 'Brillo RGB');
  rgbBrightnessInput.addEventListener('input', () => { prefs.rgbBrightness = Number(rgbBrightnessInput.value) / 100; dirty = true; notifyPrefs(); }, { signal });
  settingsGroup.append(rgbBrightnessInput);
  addToggle('autorotate', 'Giro automático', () => setAutoRotate(!prefs.autoRotate), settingsGroup);
  const qualityLabel = el('label', 'b3d-slider', 'Calidad ');
  const qualitySelect = document.createElement('select');
  qualitySelect.setAttribute('aria-label', 'Calidad gráfica del visor');
  for (const [value, label] of [['auto', 'Automática'], ['ultra', 'Ultra'], ['alta', 'Alta'], ['media', 'Media'], ['baja', 'Baja']]) {
    const option = el('option', '', label); option.value = value; qualitySelect.append(option);
  }
  qualitySelect.value = prefs.quality;
  qualitySelect.addEventListener('change', () => setQuality(qualitySelect.value), { signal });
  qualityLabel.append(qualitySelect); settingsGroup.append(qualityLabel);
  const cableLabel = el('label', 'b3d-slider', 'Cableado ');
  const cableSelect = document.createElement('select');
  cableSelect.setAttribute('aria-label', 'Modo de cableado');
  for (const [value, label] of [['standard', 'Estándar'], ['premium', 'Premium'],
      ['inspection', 'Inspección'], ['hidden', 'Oculto']]) {
    const option = el('option', '', label); option.value = value; cableSelect.append(option);
  }
  cableSelect.value = prefs.cableMode;
  cableSelect.addEventListener('change', () => setCableMode(cableSelect.value), { signal });
  cableLabel.append(cableSelect); settingsGroup.append(cableLabel);
  addToggle('connectionPoints', 'Puntos de conexión', () => setConnectionPoints(!prefs.connectionPoints), settingsGroup);
  addToggle('panels', 'Retirar frontal/trasero', () => setPanels(!prefs.panels), settingsGroup);
  addToggle('cinematic', 'Cinematográfico', () => setCinematic(!prefs.cinematic), settingsGroup);
  addToggle('ortho', 'Ortográfica', () => setProjection(projection === 'ortho' ? 'perspective' : 'ortho'), settingsGroup);
  const exportButton = el('button', 'b3d-btn', 'Exportar imagen'); exportButton.type = 'button';
  exportButton.addEventListener('click', () => exportImage(), { signal }); settingsGroup.append(exportButton);
  const shareButton = el('button', 'b3d-btn', 'Copiar enlace'); shareButton.type = 'button';
  shareButton.addEventListener('click', () => shareUrl(shareButton), { signal }); settingsGroup.append(shareButton);
  const diagnostic = new URLSearchParams(location.search).has('debug') || options.debug;
  const diagButton = el('button', 'b3d-btn', 'Exportar diagnóstico'); diagButton.type = 'button';
  diagButton.setAttribute('aria-label', 'Exportar diagnóstico JSON del montaje y el cableado');
  diagButton.addEventListener('click', () => exportDiagnostic(), { signal }); actionsGroup.append(diagButton);
  const buildBadge = el('div', 'b3d-build-badge', BUILDER3D_BUILD_ID);
  buildBadge.setAttribute('aria-label', 'Versión desplegada del visor');
  stage.append(buildBadge);
  const resetButton = el('button', 'b3d-btn', 'Restablecer'); resetButton.type = 'button';
  resetButton.addEventListener('click', () => resetView(), { signal }); settingsGroup.append(resetButton);
  const fsButton = el('button', 'b3d-btn', 'Pantalla completa'); fsButton.type = 'button';
  fsButton.textContent = document.fullscreenEnabled ? 'Pantalla completa' : 'Ampliar';
  document.addEventListener('fullscreenchange', () => {
    fsButton.textContent = document.fullscreenElement ? 'Salir de pantalla completa' : 'Pantalla completa';
    resize();
  }, { signal });
  // Objetivo único de pantalla completa/inmersivo: destroy() debe poder
  // deshacer exactamente lo que este botón activa sobre el panel.
  const fullscreenTarget = options.fullscreenTarget ?? container;
  fsButton.addEventListener('click', async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else if (document.fullscreenEnabled) await fullscreenTarget.requestFullscreen();
      else { fullscreenTarget.classList.toggle('b3d-immersive'); resize(); }
    } catch { fullscreenTarget.classList.toggle('b3d-immersive'); resize(); }
  }, { signal }); settingsGroup.append(fsButton);

  const moreButton = el('button', 'b3d-btn b3d-more', 'Más'); moreButton.type = 'button';
  moreButton.setAttribute('aria-expanded', 'false');
  moreButton.addEventListener('click', () => {
    const open = toolbar.classList.toggle('b3d-show-more');
    moreButton.setAttribute('aria-expanded', String(open));
    moreButton.textContent = open ? 'Menos' : 'Más';
  }, { signal });
  actionsGroup.append(moreButton);
  const chips = el('div', 'b3d-chips');
  chips.setAttribute('role', 'group');
  chips.setAttribute('aria-label', 'Seleccionar componente en el modelo');
  const chipButtons = {};
  for (const type of BUILDER3D_CATEGORIES) {
    const button = el('button', 'b3d-chip', BUILDER3D_LABELS[type]);
    button.type = 'button'; button.dataset.select = type;
    button.addEventListener('click', () => select(type, { focus: true }), { signal });
    chipButtons[type] = button; chips.append(button);
  }
  const info = el('div', 'b3d-info');
  info.setAttribute('aria-live', 'polite');
  const metrics = el('p', 'b3d-metrics');
  const wiring = el('p', 'b3d-wiring');
  wiring.setAttribute('role', 'status');
  const fitHud = el('div', 'b3d-fit-hud');
  fitHud.setAttribute('aria-label', 'Holguras del montaje');
  const fitWarning = el('p', 'b3d-fit-warning');
  fitWarning.setAttribute('role', 'alert'); fitWarning.hidden = true;
  container.append(stage, toolbar, chips, info, fitHud, fitWarning, wiring, metrics);
  // NS014 Studio: con chrome:'minimal' la aplicación anfitriona pone su
  // propia interfaz (paneles/espacios) y el visor solo aporta el
  // escenario 3D; los controles internos quedan ocultos pero vivos
  // para no romper sincronización ni diagnóstico. Por defecto, completo.
  if (options.chrome === 'minimal') {
    container.dataset.chrome = 'minimal';
    for (const node of [toolbar, chips, info, fitHud, fitWarning, wiring, metrics]) node.hidden = true;
  }

  /* ---------- Escena ---------- */
  // NS022: sondear WebGL antes de crear el renderer; en software
  // (SwiftShader/llvmpipe) el MSAA multiplica el coste por frame y
  // se desactiva. En GPU real se conserva antialias completo.
  const probeGl = document.createElement('canvas').getContext('webgl2');
  const probeInfo = probeGl?.getExtension('WEBGL_debug_renderer_info');
  const probeRenderer = probeInfo
    ? String(probeGl.getParameter(probeInfo.UNMASKED_RENDERER_WEBGL)) : '';
  const softwareProbe = /swiftshader|llvmpipe|software/i.test(probeRenderer);
  probeGl?.getExtension('WEBGL_lose_context')?.loseContext();
  const renderer = new THREE.WebGLRenderer({ antialias: !softwareProbe, alpha: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  // Caché de sombras: la pasada de sombra solo se repite cuando cambia la
  // geometría/posición (modelo, explosionada, ensamblaje, calidad), no en
  // cada frame de cámara o giro de ventiladores.
  renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  // Comparativa A/B: ACES (defecto, aspecto actual) frente a Neutral de
  // Khronos (hue más fiel, blancos/RGB menos desaturados) con
  // ?tonemapping=neutral u options.toneMapping='neutral', misma exposición
  // para que la comparación sea justa. Sin parámetro no cambia nada.
  const toneMappingName = (options.toneMapping
    ?? new URLSearchParams(location.search).get('tonemapping')) !== 'aces'
    && THREE.NeutralToneMapping !== undefined ? 'neutral' : 'aces';
  renderer.toneMapping = toneMappingName === 'neutral'
    ? THREE.NeutralToneMapping : THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04; // NS032 night Neutral premium
  stage.prepend(renderer.domElement);
  const glInfo = renderer.getContext().getExtension('WEBGL_debug_renderer_info');
  const glRenderer = glInfo ? String(renderer.getContext().getParameter(glInfo.UNMASKED_RENDERER_WEBGL)) : '';
  const softwareGL = /swiftshader|llvmpipe|software/i.test(glRenderer);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x0c1015, 4.6, 9);
  const perspCamera = new THREE.PerspectiveCamera(41, 1, .01, 12);
  // NS029: ortográfica para inspección (medir sin fuga). Una sola
  // escena/estado: solo cambia la cámara activa; raycast, etiquetas
  // y render leen `camera`, así que no hay segundo bucle ni escena.
  const orthoCamera = new THREE.OrthographicCamera(-.5, .5, .5, -.5, .01, 12);
  let camera = perspCamera, projection = 'perspective';
  function syncOrtho() {
    const aspect = Math.max(.2, stage.clientWidth / Math.max(1, stage.clientHeight));
    const halfH = Math.tan(perspCamera.fov * Math.PI / 360) * spherical.radius;
    Object.assign(orthoCamera, { left: -halfH * aspect, right: halfH * aspect, top: halfH, bottom: -halfH });
    orthoCamera.updateProjectionMatrix();
  }
  function setProjection(value) {
    projection = value === 'ortho' ? 'ortho' : 'perspective';
    camera = projection === 'ortho' ? orthoCamera : perspCamera;
    resize(); applyCamera();
    syncToggle('ortho', projection === 'ortho');
    dirty = true;
    return projection;
  }
  const target = new THREE.Vector3(0, .26, 0);
  let spherical = new THREE.Spherical(1.04, 1.38, -0.98), pan = new THREE.Vector3(); // NS032 night camara mas baja
  const home = { spherical: spherical.clone(), target: target.clone() };

  let studio = null, lost = false;
  function lightStudio() {
    // NS023: ?env=force solo para capturas de auditoría con entorno.
    if (softwareGL && new URLSearchParams(location.search).get('env') !== 'force') return;
    studio?.dispose();
    const env = new THREE.Scene();
    const panel = (color, pos, size) => {
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(...size),
        new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }));
      mesh.position.set(...pos); mesh.lookAt(0, 0, 0); env.add(mesh);
    };
    // Softboxes de estudio neutros: sin tintes neón en los reflejos.
    panel(0xffffff, [-3, 4, 2], [3.2, 2]); panel(0x9aa2ab, [4, 1, -3], [2.6, 1.4]);
    panel(0xb9bfc6, [-4, .5, 3], [2, 1.1]); panel(0x14171b, [0, -4, 0], [6, 6]); // NS023 sala oscura, contraste
    const pmrem = new THREE.PMREMGenerator(renderer);
    // Tiras de acento neutras (antes azul/ámbar: teñían cristal y metal).
    panel(0xdfe3e8, [-1.5, 1, -3], [.42, 4]);
    // NS028: tira vertical alta a la izquierda-frontal: el cristal
    // templado recoge un filo de estudio legible sin velo general.
    panel(0xf2f5f8, [-3.2, .7, .9], [.5, 3.4]);
    panel(0xe8e4de, [1.2, 1, 3], [.4, 3]);
    studio = pmrem.fromScene(env, .03); // NS023 filo en metal/cristal
    scene.environment = studio.texture;
    disposeObject(env);
    if ('environmentIntensity' in scene) scene.environmentIntensity = .5; // NS032 contraste: entorno sin lavar
    pmrem.dispose();
  }
  lightStudio();
  renderer.domElement.addEventListener('webglcontextlost', event => {
    event.preventDefault(); lost = true; contextLost = true;
    loading.textContent = 'Vista 3D interrumpida. Puedes seguir consultando las piezas.';
    stage.append(loading);
  }, { signal });
  renderer.domElement.addEventListener('webglcontextrestored', () => {
    lost = false; contextLost = false; lightStudio(); resize();
    scene.traverse(o => {
      for (const material of [].concat(o.material ?? []))
        if (material) material.needsUpdate = true;
    });
    firstFrame = true; lastFps = performance.now(); frames = 0; dirty = true;
  }, { signal });
  const hemi = new THREE.HemisphereLight(0xe8edf2, 0x1a1f25, softwareGL ? .36 : .26); scene.add(hemi); // NS031 ambiente legible
  const fill = new THREE.DirectionalLight(0xdfe8f0, softwareGL ? .34 : .14); // NS023 // NS019c10: .95 quemaba blanco en software
  fill.position.set(1, .4, -.8); scene.add(fill);
  const key = new THREE.DirectionalLight(0xf8f5f0, softwareGL ? 1.85 : 2.05); // NS023 key con contraste
  key.position.set(-1.1, .95, .55); key.castShadow = true;
  const shadowRes = softwareGL || stage.clientWidth < 600 ? 512 : 1024;
  key.shadow.mapSize.set(shadowRes, shadowRes);
  // NS028: frustum ajustado a la envolvente (antes ±.6/.8: texel
  // grueso y contacto difuso); radius real fuera del comentario
  // (PCFSoft lo ignora en three: la suavidad la dan frustum+blob).
  Object.assign(key.shadow.camera, { left: -.52, right: .52, top: .72, bottom: -.18, near: .2, far: 3 });
  key.shadow.bias = -0.0002; key.shadow.normalBias = .002;
  key.shadow.radius = 6;
  scene.add(key);
  // NS028: rim real (posicion y scene.add estaban dentro del
  // comentario NS023: la luz de borde trasera nunca existio).
  const rim = new THREE.PointLight(0xd7e3ee, softwareGL ? .44 : .7, 2.4);
  rim.position.set(.4, .55, -.44); scene.add(rim);
  // Luz interior suave y neutra para leer placa/GPU/cables tras el cristal.
  const interior = new THREE.PointLight(0xf4f7fa, softwareGL ? .95 : .7, 1.8); // NS028
  interior.position.set(-.33, .45, .21); scene.add(interior);
  // Relleno suave desde el cristal para leer GPU/placa sin neón.
  const glassFill = new THREE.DirectionalLight(0xe9f0f5, softwareGL ? .3 : .15); // NS023
  glassFill.position.set(-1.2, .35, .25); scene.add(glassFill);
  // Auditoría visual NS018: la vista trasera era una losa negra sin
  // detalle (rejilla, I/O y fuente ilegibles). Relleno neutro desde
  // atrás, sin sombras, para leer el panel posterior.
  // NS019 ciclo6: 2,4 quemaba la trasera blanca (Vista) a losa;
  // 1,15/0,9 lee rejilla e I/O sin lavar el panel.
  const rearFill = new THREE.DirectionalLight(0xe6edf3, softwareGL ? .8 : .55); // NS023
  rearFill.position.set(.35, .6, -1.4); scene.add(rearFill);

  // Apoyo: el suelo se coloca a la cota real de las patas (bounds del
  // chasis, procedural o GLB) y el blob de contacto se escala a la huella
  // del chasis; antes suelo fijo a -20 mm, blob a -18 mm (atravesaba las
  // patas, que bajan a -19 mm) y tamaño fijo 560x800 mm para cualquier caja.
  let floorMesh = null, contactMesh = null;
  const support = { floorY: -.019, contactMm: [280, 550] };
  function updateSupport() {
    const obj = parts.get('case');
    let bottom = -.019; // patas procedurales: base a -19 mm
    if (obj) {
      const box = partBounds(obj);
      // Sin el desplazamiento de entrada/explosionada del grupo.
      if (!box.isEmpty()) bottom = THREE.MathUtils.clamp(box.min.y - obj.position.y, -.045, .005);
    }
    // PCM-017 SUPPORTS: huella/centros reales por chasis y LOD
    // (centros Y=0, no vértices de bisel); sin perfil, envolvente.
    const sup = layout?.chassisId ? chassisSupport(layout.chassisId, currentLod()) : null;
    support.chassisId = layout?.chassisId ?? null;
    support.centersMm = sup?.centersMm ?? null;
    support.footprintXZmm = sup?.footprintXZmm ?? null;
    const wMm = sup ? sup.footprintXZmm[1][0] - sup.footprintXZmm[0][0]
      : layout?.shell.widthMm ?? 215;
    const dMm = sup ? sup.footprintXZmm[1][1] - sup.footprintXZmm[0][1]
      : layout?.shell.depthMm ?? 474;
    // Huella + margen corto de penumbra, desplazada hacia donde cae la
    // sombra de la luz clave (desde -x/+z hacia +x/-z): localizada, un
    // solo plano sin pasada extra (la dinámica ya va cacheada).
    support.floorY = bottom;
    support.contactMm = [Math.round(wMm + 64), Math.round(dMm + 76)];
    if (floorMesh) floorMesh.position.y = bottom;
    if (contactMesh) {
      contactMesh.scale.set(support.contactMm[0] / 1000, support.contactMm[1] / 1000, 1);
      // 0,4 mm sobre el suelo: sin z-fighting y pegada a las patas.
      contactMesh.position.set(.012, bottom + .0004, -.014);
    }
    dirty = true;
  }
  { // Suelo de estudio mate con degradado limpio y sombra de contacto suave.
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const x = c.getContext('2d');
    const grad = x.createRadialGradient(128, 128, 10, 128, 128, 128);
    grad.addColorStop(0, '#19212a'); grad.addColorStop(.55, '#10161d'); grad.addColorStop(1, '#0c1015'); // NS028 centro legible, caja separada del fondo
    x.fillStyle = grad; x.fillRect(0, 0, 256, 256);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const floor = new THREE.Mesh(new THREE.CircleGeometry(1.18, 48),
      new THREE.MeshStandardMaterial({ map: tex, roughness: .88, metalness: 0, envMapIntensity: .25 }));
    floor.rotation.x = -Math.PI / 2; floor.position.y = support.floorY; floor.receiveShadow = true;
    floor.raycast = () => {}; scene.add(floor); floorMesh = floor;
    // Blob de contacto: ancla la caja al suelo aunque la sombra dinámica sea suave.
    const sc = document.createElement('canvas'); sc.width = sc.height = 128;
    const sx = sc.getContext('2d');
    const sgrad = sx.createRadialGradient(64, 64, 6, 64, 64, 64);
    // NS028: nucleo de contacto mas denso y penumbra mas corta:
    // la caja se apoya, no flota sobre una mancha ancha.
    sgrad.addColorStop(0, 'rgba(0,0,0,.68)'); sgrad.addColorStop(.5, 'rgba(0,0,0,.42)');
    sgrad.addColorStop(.78, 'rgba(0,0,0,.14)'); sgrad.addColorStop(1, 'rgba(0,0,0,0)');
    sx.fillStyle = sgrad; sx.fillRect(0, 0, 128, 128);
    const stex = new THREE.CanvasTexture(sc);
    const contact = new THREE.Mesh(new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ map: stex, transparent: true, depthWrite: false }));
    contact.rotation.x = -Math.PI / 2;
    contact.renderOrder = 1; contact.raycast = () => {}; scene.add(contact);
    contactMesh = contact;
    // Valores por defecto hasta el primer setModel (parts/layout aún no
    // existen en este punto de la construcción).
    contact.scale.set(support.contactMm[0] / 1000, support.contactMm[1] / 1000, 1);
    contact.position.set(.012, support.floorY + .0004, -.014);
  }

  const pc = new THREE.Group(); scene.add(pc);
  const measureGroup = new THREE.Group(); scene.add(measureGroup);
  const parts = new Map();
  let cablesObj = null;
  let rotors = [], rgbMaterials = [], ledMaterials = [];
  let model = null, layout = null, selectedType = null, selectedObj = null;
  let dirty = true, visible = true, destroyed = false, contextLost = false;
  let frames = 0, fps = 0, lastFps = performance.now();
  const createdAt = performance.now();
  let firstRenderMs = null, lastSubstitutionMs = null, renderCount = 0;
  const frameTimes = [];
  let cableToken = 0;
  // Puertos reales del modelo renderizado (GLB) por tipo; al cargar
  // un GLB o cambiar LOD se recalcula el cableado con sus anclas.
  const renderedPorts = {};
  let qualityFactor = softwareGL ? .4 : stage.clientWidth < 600 ? .9 : 1;
  let autoLevel = initialAutoQuality({ mobile: stage.clientWidth < 600, software: softwareGL,
    cores: navigator.hardwareConcurrency ?? 8 });
  let autoCooldownUntil = 0;
  const effectiveQuality = () => prefs.quality === 'auto' ? autoLevel : prefs.quality;
  let explode = prefs.exploded, explodeTarget = prefs.exploded;
  let assemblyStart = 0;
  const ASSEMBLY_ORDER = ['case', 'psu', 'board', 'cpu', 'ram', 'ssd', 'cooler', 'gpu'];
  function playAssembly() {
    if (reducedMotion) { setExploded(0, false); return; }
    explode = 1; explodeTarget = 0; prefs.exploded = 0;
    assemblyStart = performance.now();
    syncToggle('explode', false); explodeRange.value = '0';
    tweenCamera(home.spherical.theta, home.spherical.phi, home.spherical.radius * 1.12, home.target);
    renderer.shadowMap.needsUpdate = true; dirty = true; notifyPrefs();
  }
  let camTween = null, lastInteract = 0;
  const entering = new Map(), leaving = new Map();
  const ENTER_MS = reducedMotion || softwareGL ? 0 : 560, LEAVE_MS = reducedMotion || softwareGL ? 0 : 280; // NS022: sin animación de entrada en software (cada frame es long task)
  const glbTokens = new Map(), glbRequests = new Map();
  const glbRejections = {}; // último motivo de fallback GLB por pieza (diagnóstico)
  const glbPending = new Set(); // piezas con GLB en carga (aún procedural)

  const detailLevel = () => ['baja', 'media'].includes(effectiveQuality()) ? 'baja' : 'alta';

  const FAN_TARGET_RAD_S = { gpu: 18, cooler: 16, case: 14, psu: 10 };
  // Fase/velocidad por emplazamiento: sobrevive a sustitución y LOD.
  const rotorState = new Map();
  function restoreRgbOff(material) {
    const base = material.userData.glbBaseColor;
    if (base) {
      // RGB off: difusor apagado = color original desaturado y
      // oscurecido (plástico lechoso), no cian saturado a plena luz.
      const lum = .2126 * base[0] + .7152 * base[1] + .0722 * base[2];
      // NS019 ciclo35: tira fina cian de placa Nano seguía leyéndose
      // RGB encendido; difusor apagado casi neutro.
      material.color.setRGB(
        (base[0] * .08 + lum * .92) * .34,
        (base[1] * .08 + lum * .92) * .34,
        (base[2] * .08 + lum * .92) * .34);
    } else material.color.setHex(0x232a31);
    if (material.userData.glbBaseOpacity !== undefined)
      material.opacity = material.userData.glbBaseOpacity;
    if (material.emissive) material.emissive.setHex(0x000000);
    if ('emissiveIntensity' in material) material.emissiveIntensity = 0;
  }
  function refreshDynamics() {
    rotors = []; rgbMaterials = []; ledMaterials = [];
    const seenRgb = new Set(), seenLed = new Set();
    const rgbClones = new Map();
    for (const [type, obj] of parts) {
      let rotorIndex = 0;
      obj.traverse(o => {
      if (o.name === 'rotor') {
        o.userData.fanType = o.userData.fanType ?? 'standard';
        o.userData.spinSign ??= o.userData.fanType === 'reverse' ? 1 : -1;
        o.userData.targetRadS = (FAN_TARGET_RAD_S[type] ?? 14) *
          ({ silencioso: .45, equilibrado: 1, rendimiento: 1.6, parado: 0 }[prefs.fanProfile] ?? 1) *
          (prefs.accessories.powerOn ? 1 : 0);
        const key = o.userData.placementId ?? type + ':' + rotorIndex++;
        o.userData.rotorKey = key;
        const saved = rotorState.get(key);
        if (saved && !o.userData.phaseRestored) {
          o.rotation.z = saved.phase;
          o.userData.currentRadS = saved.currentRadS;
          o.userData.phaseRestored = true;
        }
        o.userData.currentRadS ??= 0;
        rotors.push(o);
      }
      // NS016 zonas RGB: el primer tipo adopta el material compartido
      // y solo se clona (una vez por material+tipo) si otro tipo lo
      // usa; antes cada malla clonaba y abandonaba el original.
      if (o.material && !Array.isArray(o.material) && o.material.userData.rgb) {
        if (!o.material.userData.rgbZone) o.material.userData.rgbZone = type;
        else if (o.material.userData.rgbZone !== type) {
          const key = o.material.uuid + '|' + type;
          if (!rgbClones.has(key)) {
            const clone = o.material.clone();
            clone.userData = { ...o.material.userData, rgb: true, rgbZone: type };
            rgbClones.set(key, clone);
          }
          o.material = rgbClones.get(key);
        }
      }
      const materials = Array.isArray(o.material) ? o.material : [o.material];
      for (const material of materials) {
        if (material?.userData.rgb && !seenRgb.has(material)) { seenRgb.add(material); rgbMaterials.push(material); }
        if (material?.userData.led && !seenLed.has(material)) { seenLed.add(material); ledMaterials.push(material); }
      }
      });
    }
    // Reaplicar estado tras construir/sustituir piezas (incl. GLB): el
    // setRgb inicial corre antes de que existan materiales RGB.
    for (const material of rgbMaterials)
      if (!prefs.rgb || !prefs.accessories.powerOn ||
          prefs.rgbZones[material.userData.rgbZone] === false)
        restoreRgbOff(material);
    // LED virtual de encendido: representación visual, no electrónica.
    for (const material of ledMaterials)
      material.color.setHex(prefs.accessories.powerOn
        ? (material.userData.ledOnColor ?? 0x7a4a26) : 0x232a31);
  }

  function resize() {
    const w = stage.clientWidth, h = stage.clientHeight;
    if (!w || !h) return;
    const cap = { baja: 1.25, media: 1.5, alta: 1.75, ultra: 2 }[effectiveQuality()] ?? 1.6;
    // NS019 ciclo10: suelo 1,3 solo en alta/ultra; en baja/media
    // forzaba +69 % de píxeles en pantallas 1x (Iris Xe).
    const floor = softwareGL ? 1 : (['alta', 'ultra'].includes(effectiveQuality()) ? 1.3 : 1);
    renderer.setPixelRatio(Math.min(Math.max(devicePixelRatio || 1, floor), cap) * qualityFactor);
    renderer.setSize(w, h, false);
    perspCamera.aspect = w / h;
    perspCamera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(Math.PI * 41 / 360) / Math.min(1, Math.max(.44, perspCamera.aspect * .98))));
    perspCamera.updateProjectionMatrix();
    if (projection === 'ortho') syncOrtho();
    dirty = true;
  }
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(stage); resize();

  function applyCamera() {
    camera.position.copy(new THREE.Vector3().setFromSpherical(spherical).add(target).add(pan));
    camera.lookAt(target.clone().add(pan));
    if (projection === 'ortho') syncOrtho(); // zoom = frustum, no distancia
    dirty = true;
  }
  applyCamera();

  const views = { inside: [-1.34, 1.48, .92], perspective: [-0.94, 1.3, 1.06], front: [0, 1.35, 1], side: [-Math.PI / 2, 1.35, .96], rear: [Math.PI, 1.44, 1.24], top: [-.7, .12, 1.1] };
  function tweenCamera(toTheta, toPhi, toRadius, toTarget = null) {
    let dTheta = (toTheta - spherical.theta) % (Math.PI * 2);
    if (dTheta > Math.PI) dTheta -= Math.PI * 2;
    if (dTheta < -Math.PI) dTheta += Math.PI * 2;
    camTween = {
      start: performance.now(), dur: reducedMotion ? 0 : 640,
      from: { theta: spherical.theta, phi: spherical.phi, radius: spherical.radius, pan: pan.clone(), target: target.clone() },
      dTheta, toPhi, toRadius,
      toTarget: toTarget ? toTarget.clone() : target.clone(),
    };
    dirty = true;
  }
  // Encuadre al seleccionar desde chips/etiquetas: la pieza elegida puede
  // quedar pequeña tras el cristal; se lleva el objetivo a su centro y se
  // acerca según su tamaño, conservando la orientación actual.
  function partBounds(obj, type = null) {
    const box = new THREE.Box3();
    const excluded = new Set(['edge', 'glass', 'ghost', 'psu-shroud', 'front-panel',
      'filter', 'bracket', 'screw', 'rear-panel', 'top-panel',
      'top-mesh', 'anchor', 'control', 'port', 'connection-point',
      'gpu-support', 'nano-detail']); // ciclo127: caja de seleccion = pieza, no antisag hasta el suelo
    obj.updateMatrixWorld(true);
    obj.traverse(o => {
      if (!o.isMesh || !o.visible || excluded.has(o.name)) return;
      const materials = Array.isArray(o.material) ? o.material : [o.material];
      if (materials.some(m => m?.transparent)) return;
      box.union(new THREE.Box3().setFromObject(o, true));
    });
    if (box.isEmpty()) box.setFromObject(obj, true);
    // ciclo127: el antisag va fusionado por color de vertice con el
    // detalle lateral y pierde su nombre; sin recorte la caja de
    // seleccion GPU bajaba hasta el cubrefuente/suelo. Envolvente
    // real de la tarjeta: ranura menos grosor a ranura.
    if (type === 'gpu' && layout && model?.parts.gpu) {
      const thick = model.parts.gpu.dims.thicknessMm ?? 50;
      box.min.y = Math.max(box.min.y, (layout.gpuSlotYMm - thick - 6) / 1000);
      box.max.y = Math.min(box.max.y, (layout.gpuSlotYMm + 8) / 1000);
      // NS030: la malla fusionada por color de vértice puede abarcar
      // accesorios lejanos y el recuadro naranja ocupaba toda la caja
      // (captura Gabriel Air/GPU316). Recorte x/z a la envolvente real.
      const gpuH = model.parts.gpu.dims.heightMm ?? 125;
      const gpuL = model.parts.gpu.dims.lengthMm ?? 260;
      box.min.x = Math.max(box.min.x, (layout.boardFaceXMm - gpuH - 8) / 1000);
      box.max.x = Math.min(box.max.x, (layout.boardFaceXMm + 4) / 1000);
      box.min.z = Math.max(box.min.z, (layout.rearZMmm + 8) / 1000);
      box.max.z = Math.min(box.max.z, (layout.rearZMmm + 24 + gpuL) / 1000);
    }
    // NS030 ABS-023: recorte general a la envolvente documentada; las
    // mallas fusionadas por color de vértice arrastran accesorios y el
    // recuadro ocupaba espacio ajeno (refrigeración en captura Antec).
    if (layout && model && type) {
      const clip = (minMm, maxMm) => {
        for (let k = 0; k < 3; k++) {
          const axis = 'xyz'[k];
          box.min[axis] = Math.max(box.min[axis], minMm[k] / 1000);
          box.max[axis] = Math.min(box.max[axis], maxMm[k] / 1000);
        }
      };
      const sh = layout.shell;
      if (type === 'case')
        clip([-sh.widthMm / 2 - 4, -4, -sh.depthMm / 2 - 4],
             [sh.widthMm / 2 + 4, sh.heightMm + 4, sh.depthMm / 2 + 4]);
      if (type === 'cooler' && model.parts.cooler) {
        const c = layout.cpu, rad = aioRadiatorPlacement(model, layout);
        if (rad) {
          const half = rad.horizontal
            ? [rad.widthMm / 2 + 6, (rad.thicknessMm + rad.fanThicknessMm) / 2 + 6, rad.lengthMm / 2 + 6]
            : [rad.widthMm / 2 + 6, rad.lengthMm / 2 + 6, (rad.thicknessMm + rad.fanThicknessMm) / 2 + 6];
          const min = [0, 1, 2].map(k => Math.min(c[['xMm','yMm','zMm'][k]] - 70, rad.centerMm[k] - half[k]));
          const max = [0, 1, 2].map(k => Math.max(c[['xMm','yMm','zMm'][k]] + 30, rad.centerMm[k] + half[k]));
          clip(min, max);
        } else {
          const h = model.parts.cooler.dims.heightMm ?? 160;
          clip([c.xMm - h - 10, c.yMm - 80, c.zMm - 80], [c.xMm + 10, c.yMm + 80, c.zMm + 80]);
        }
      }
      if (type === 'board' && model.parts.board) {
        const d = model.parts.board.dims;
        clip([layout.boardFaceXMm - 30, layout.boardBottomMm - 6, layout.boardRearZMmm - 6],
             [layout.boardFaceXMm + 16, layout.boardBottomMm + (d.heightMm ?? 305) + 6,
              layout.boardRearZMmm + (d.widthMm ?? 244) + 6]);
      }
      if (type === 'psu' && layout.psuBoxMm) {
        const b = layout.psuBoxMm;
        clip(b.centerMm.map((v, k) => v - b.sizeMm[k] / 2 - 6),
             b.centerMm.map((v, k) => v + b.sizeMm[k] / 2 + 6));
      }
      if (box.min.x > box.max.x || box.min.y > box.max.y || box.min.z > box.max.z)
        box.setFromObject(obj, true);
    }
    return box;
  }
  function partBoundsList(obj, type = null) {
    if (type === 'cooler' && layout && model?.parts.cooler) {
      const rad = aioRadiatorPlacement(model, layout);
      if (rad) {
        const c = layout.cpu;
        const pump = new THREE.Box3(
          new THREE.Vector3((c.xMm - 72) / 1000, (c.yMm - 46) / 1000, (c.zMm - 46) / 1000),
          new THREE.Vector3((c.xMm - 8) / 1000, (c.yMm + 52) / 1000, (c.zMm + 52) / 1000));
        const half = rad.horizontal
          ? [rad.widthMm / 2 + 4, (rad.thicknessMm + rad.fanThicknessMm) / 2 + 4, rad.lengthMm / 2 + 4]
          : [rad.widthMm / 2 + 4, rad.lengthMm / 2 + 4, (rad.thicknessMm + rad.fanThicknessMm) / 2 + 4];
        const radiator = new THREE.Box3(
          new THREE.Vector3(...rad.centerMm.map((v, k) => (v - half[k]) / 1000)),
          new THREE.Vector3(...rad.centerMm.map((v, k) => (v + half[k]) / 1000)));
        return [pump, radiator];
      }
    }
    // NS032 ck4: sin geometría todavía (placeholder GLB en WebGL
    // software, pieza seleccionada desde ?build=) partBounds es la
    // caja vacía (+Inf/-Inf) y las esquinas de selección nacían con
    // posiciones ±Inf -> boundingSphere NaN en el primer render.
    // Caja vacía no se dibuja; al llegar el GLB/fallback, select()
    // se repite y las esquinas aparecen sobre la geometría real.
    return [partBounds(obj, type)].filter(b => !b.isEmpty());
  }
  function focusPart(type) {
    const obj = parts.get(type);
    if (!obj) return;
    const box = partBounds(obj, type);
    if (box.isEmpty()) return;
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3()).length();
    const radius = THREE.MathUtils.clamp(size * 1.72 / Math.min(1, perspCamera.aspect * 1.2), perspCamera.aspect < 1 ? .54 : .46, home.spherical.radius);
    const angles = { gpu: [-1.3, 1.84], ram: [-1.02, 1.45], board: [-1.52, 1.4], psu: [-1.52, 1.5], cooler: [-1, 1.35] };
    const [theta, phi] = angles[type] ?? [spherical.theta, spherical.phi];
    tweenCamera(theta, phi, radius, center);
  }
  let currentView = 'perspective';
  function setView(name) {
    const view = views[name]; if (!view) return;
    currentView = name;
    for (const [key, button] of Object.entries(viewButtons)) button.classList.toggle('active', key === name);
    if (name === 'inside') {
      setGlass(false);
      setExploded(0, false);
    }
    const center = home.target.clone();
    if (name === 'inside') center.y += .038;
    tweenCamera(view[0], view[1], view[2] * home.spherical.radius * (explodeTarget ? 1.32 : 1), center);
  }
  // NS024: zoom/pan por pasos para quien no pueda usar multitáctil.
  function zoomStep(factor = 0.85) {
    spherical.radius = THREE.MathUtils.clamp(spherical.radius * factor, .3, 2.1);
    camTween = null; lastInteract = performance.now(); applyCamera();
  }
  function panStep(dxPx = 0, dyPx = 0) {
    const scale = spherical.radius * 2 * Math.tan(perspCamera.fov * Math.PI / 360)
      / Math.max(1, stage.clientHeight);
    pan.add(new THREE.Vector3(-dxPx, dyPx, 0)
      .applyQuaternion(camera.quaternion).multiplyScalar(scale));
    camTween = null; lastInteract = performance.now(); applyCamera();
  }
  function resetView() {
    currentView = 'perspective';
    setExploded(0, false); select(null);
    tweenCamera(home.spherical.theta, home.spherical.phi, home.spherical.radius);
  }
  function syncToggle(key, on, label) {
    toggles[key].classList.toggle('active', on);
    toggles[key].setAttribute('aria-pressed', String(on));
    if (label) toggles[key].textContent = label;
  }
  function notifyPrefs() { options.onPrefs?.({ ...prefs }); }
  let steelVisible = false;
  const steelPanel = () => model?.parts.case?.enclosure?.panel === 'steel';
  const panelVisible = () => steelPanel() ? steelVisible : prefs.glass;
  function syncPanel() {
    const value = panelVisible();
    parts.get('case')?.traverse(o => {
      if (o.name === 'glass') o.visible = value;
      if (o.userData.panelRole === 'glass' && o.userData.accessory === 'screw')
        o.visible = value && prefs.accessories.screws;
    });
    const label = steelPanel() ? 'panel de acero' : model?.parts.case?.enclosure ? 'cristal' : 'lateral';
    syncToggle('glass', !value, (value ? 'Ocultar ' : 'Mostrar ') + label);
  }
  function setGlass(value) {
    if (steelPanel()) steelVisible = value;
    else prefs.glass = value;
    syncPanel(); dirty = true; notifyPrefs();
  }
  function setAutoRotate(value) {
    prefs.autoRotate = value; lastInteract = 0;
    syncToggle('autorotate', value); dirty = true; notifyPrefs();
  }
  function setExploded(value, moveCamera = true) {
    explodeTarget = THREE.MathUtils.clamp(value, 0, 1);
    prefs.exploded = explodeTarget;
    if (reducedMotion) { explode = explodeTarget; layoutParts(performance.now()); }
    if (moveCamera && (explodeTarget === 1 || explodeTarget === 0)) {
      tweenCamera(spherical.theta, spherical.phi, explodeTarget ? home.spherical.radius * 1.32 : home.spherical.radius, home.target);
    }
    syncToggle('explode', explodeTarget > .5);
    explodeRange.value = String(Math.round(explodeTarget * 100));
    dirty = true; notifyPrefs();
  }
  function setHighlight(value) {
    prefs.highlight = Boolean(value); syncToggle('highlight', prefs.highlight);
    if (selectedType) select(selectedType, { notify: false });
    dirty = true; notifyPrefs();
  }
  function setLabels(value) {
    prefs.labels = value; syncToggle('labels', value); dirty = true; notifyPrefs();
  }
  function setMeasures(value) {
    prefs.measures = value; syncToggle('measures', value);
    rebuildMeasures(); dirty = true; notifyPrefs();
  }
  function setRgb(value) {
    prefs.rgb = value; syncToggle('rgb', value);
    if (!value || !prefs.accessories.powerOn)
      for (const material of rgbMaterials) restoreRgbOff(material);
    dirty = true; notifyPrefs();
  }
  function setRgbStyle({ mode, color, brightness, zones } = {}) {
    if (['rainbow', 'static', 'breathing'].includes(mode)) prefs.rgbMode = mode;
    if (/^#[0-9a-fA-F]{6}$/.test(color ?? '')) prefs.rgbColor = color;
    if (Number.isFinite(brightness))
      prefs.rgbBrightness = Math.min(1, Math.max(0, brightness));
    if (zones && typeof zones === 'object')
      for (const z of Object.keys(prefs.rgbZones))
        if (typeof zones[z] === 'boolean') prefs.rgbZones[z] = zones[z];
    rgbModeSelect.value = prefs.rgbMode;
    rgbColorInput.value = prefs.rgbColor;
    rgbBrightnessInput.value = String(Math.round(prefs.rgbBrightness * 100));
    refreshDynamics();
    dirty = true; notifyPrefs();
  }
  function setFanProfile(value) {
    prefs.fanProfile = ['silencioso', 'equilibrado', 'rendimiento', 'parado']
      .includes(value) ? value : 'equilibrado';
    refreshDynamics();
    dirty = true; notifyPrefs();
  }
  function setBackdrop(value) {
    prefs.backdrop = ['estudio', 'oscuro', 'claro', 'azul'].includes(value)
      ? value : 'estudio';
    const colors = { estudio: null, oscuro: 0x07090c, claro: 0xdfe5ea, azul: 0x0a1a2e };
    scene.background = colors[prefs.backdrop] == null
      ? null : new THREE.Color(colors[prefs.backdrop]);
    stage.dataset.backdrop = prefs.backdrop;
    dirty = true; notifyPrefs();
  }
  // NS029 perfiles de luz con nombre de uso. Los id internos se
  // conservan (neutra/calida/fria/foto) porque el almacén de
  // preferencias y los enlaces guardados ya los validan; la UI los
  // presenta como Estudio/RGB/Interior/Inspección. Los alias nuevos
  // se aceptan y se canonicalizan al id interno.
  const LIGHTING_ALIASES = { estudio: 'neutra', rgb: 'calida',
    interior: 'fria', inspeccion: 'foto' };
  function setLighting(value) {
    prefs.lighting = LIGHTING_ALIASES[value] ??
      (['neutra', 'calida', 'fria', 'foto'].includes(value) ? value : 'neutra');
    // hemi/int/glass/rim/rear: valores de GPU real; en software se
    // escalan a los niveles NS028 ya verificados en SwiftShader.
    const presets = {
      // Estudio: equilibrado, contraste y cristal legible.
      neutra: { key: 0xf8f5f0, keyI: softwareGL ? 1.85 : 2.05, fillI: softwareGL ? .38 : .18, exposure: .98, hemiI: .35, intI: .85, glassI: .15, rimI: .7, rearI: .55 },
      // RGB: sala tenue para que mande la luz de las piezas.
      calida: { key: 0xdfe8f2, keyI: .55, fillI: .05, exposure: .92, hemiI: .1, intI: .3, glassI: .05, rimI: .35, rearI: .18 },
      // Interior: refuerza placa/GPU/cables tras el cristal.
      fria: { key: 0xeaf2fa, keyI: 1.15, fillI: .3, exposure: 1.0, hemiI: .42, intI: 1.55, glassI: .42, rimI: .55, rearI: .7 },
      // Inspección: blanco plano y neutro, sin tinte, trasera legible.
      foto: { key: 0xffffff, keyI: 1.7, fillI: .55, exposure: 1.02, hemiI: .55, intI: 1.3, glassI: .35, rimI: .6, rearI: 1.0 },
    }[prefs.lighting];
    key.color.setHex(presets.key); key.intensity = presets.keyI;
    fill.intensity = softwareGL ? presets.fillI * 1.45 : presets.fillI;
    hemi.intensity = softwareGL ? presets.hemiI * 1.8 : presets.hemiI;
    interior.intensity = softwareGL ? presets.intI * 1.53 : presets.intI;
    glassFill.intensity = softwareGL ? presets.glassI * 2 : presets.glassI;
    rim.intensity = softwareGL ? presets.rimI * .63 : presets.rimI;
    rearFill.intensity = softwareGL ? presets.rearI * 1.45 : presets.rearI;
    const foto = prefs.lighting === 'foto';
    fill.color.setHex(foto ? 0xffffff : 0xdfe8f0);
    interior.color.setHex(foto ? 0xffffff : 0xf4f7fa);
    glassFill.color.setHex(foto ? 0xffffff : 0xe9f0f5);
    rim.color.setHex(foto ? 0xffffff : 0xd7e3ee);
    rearFill.color.setHex(foto ? 0xffffff : 0xe6edf3);
    if (!prefs.cinematic) renderer.toneMappingExposure = presets.exposure;
    // Perfil RGB sin luz encendida no se lee: se enciende (el usuario
    // puede apagarla después con el control RGB, que prevalece).
    if (prefs.lighting === 'calida' && !prefs.rgb) setRgb(true);
    dirty = true; notifyPrefs();
  }
  function setCableMode(value) {
    const next = ['standard', 'premium', 'inspection', 'hidden'].includes(value) ? value : 'standard';
    // NS019 ciclo8 rendimiento: sin cambio no se reconstruye el
    // cableado (applyPrefs lo llamaba en cada sync/slider: 3x por tick).
    const changed = next !== prefs.cableMode;
    prefs.cableMode = next;
    cableSelect.value = prefs.cableMode;
    if (model && changed) rebuildCables();
    dirty = true; notifyPrefs();
  }
  let isolateRouteId = null;
  function setCableStyle(style = {}) {
    const before = [prefs.cableColor, prefs.cableCombs, prefs.cableTies].join('|');
    if (['negro','blanco','rojo','azul','naranja','morado'].includes(style.color))
      prefs.cableColor = style.color;
    if (typeof style.combs === 'boolean') prefs.cableCombs = style.combs;
    if (['velcro','brida','ninguna'].includes(style.ties)) prefs.cableTies = style.ties;
    if (model && before !== [prefs.cableColor, prefs.cableCombs, prefs.cableTies].join('|'))
      rebuildCables();
    dirty = true; notifyPrefs();
  }
  function setCableIsolation(routeId) {
    const changed = (routeId || null) !== isolateRouteId;
    isolateRouteId = routeId || null;
    if (model && changed) rebuildCables();
    dirty = true;
    return isolateRouteId;
  }
  function setConnectionPoints(value) {
    const changed = Boolean(value) !== prefs.connectionPoints;
    prefs.connectionPoints = Boolean(value); syncToggle('connectionPoints', prefs.connectionPoints);
    if (model && changed) rebuildCables();
    dirty = true; notifyPrefs();
  }
  const PANEL_ROLES = new Set(['front-panel', 'front-filter', 'front-bracket',
    'rear-mesh', 'rear-bracket', 'rear-panel', 'top-panel', 'top-mesh']);
  const accessoryAllowed = o => {
    const kind = o.userData.accessory;
    if (kind === 'rear-panel') return prefs.accessories.rearPanel;
    if (kind === 'filter') return prefs.accessories.filters;
    if (kind === 'screw') return prefs.accessories.screws;
    return true;
  };
  function applyPanels() {
    const caseObj = parts.get('case');
    if (!caseObj || !layout) return;
    const halfDepth = layout.shell.depthMm / 2000;
    caseObj.traverse(o => {
      const role = o.userData.panelRole ?? o.name;
      if (PANEL_ROLES.has(role)) {
        // Visibilidad final = paneles permitidos Y accesorio permitido:
        // setPanels y setAccessories no se pisan entre sí.
        o.visible = prefs.panels && accessoryAllowed(o); return;
      }
      // Caja GLB: paneles sin nombre propio; se detectan por envolvente
      // pegada al frontal/trasera, sin tocar ventiladores ni cristal.
      if (!o.isMesh || o.name === 'glass' || o.name === 'psu-shroud' ||
          o.userData.accessory) return;
      if (o.userData.panelCandidate === undefined) {
        const box = new THREE.Box3().setFromObject(o, true);
        o.userData.panelCandidate = !box.isEmpty() &&
          (box.min.z > halfDepth - .035 || box.max.z < -halfDepth + .02);
      }
      if (o.userData.panelCandidate) o.visible = prefs.panels;
    });
  }
  function applyAccessories() {
    const roots = [...parts.values(), ...(cablesObj ? [cablesObj] : [])];
    for (const root of roots) root.traverse(o => {
      if (!['rear-panel', 'filter', 'screw'].includes(o.userData.accessory)) return;
      const role = o.userData.panelRole ?? o.name;
      const base = PANEL_ROLES.has(role) ? prefs.panels
        : role === 'glass' ? panelVisible() : true;
      o.visible = base && accessoryAllowed(o);
    });
  }
  function setAccessories(partial = {}) {
    for (const k of ['powerOn', 'rearPanel', 'filters', 'screws'])
      if (typeof partial[k] === 'boolean') prefs.accessories[k] = partial[k];
    refreshDynamics();
    applyPanels(); applyAccessories(); syncPanel();
    dirty = true; notifyPrefs();
    return { ...prefs.accessories };
  }
  function accessoryDiagnostics() {
    const counts = {};
    const roots = [...parts.values(), ...(cablesObj ? [cablesObj] : [])];
    for (const root of roots) root.traverse(o => {
      const kind = o.userData.accessory;
      if (!kind || !o.isMesh) return;
      counts[kind] ??= { found: 0, visible: 0 };
      counts[kind].found++;
      if (o.visible) counts[kind].visible++;
    });
    return { ...prefs.accessories, groups: counts };
  }
  function setPanels(value) {
    prefs.panels = Boolean(value); syncToggle('panels', !prefs.panels);
    applyPanels(); dirty = true; notifyPrefs();
  }
  function setCinematic(value) {
    prefs.cinematic = Boolean(value); syncToggle('cinematic', prefs.cinematic);
    renderer.toneMappingExposure = prefs.cinematic ? 1.08 : .98;
    if (prefs.cinematic) setAutoRotate(true);
    dirty = true; notifyPrefs();
  }
  function exportImage() {
    renderer.render(scene, camera);
    const link = document.createElement('a');
    link.download = 'piezaclave-montaje-3d.png';
    link.href = renderer.domElement.toDataURL('image/png');
    link.click();
  }
  async function shareUrl(button) {
    // NS030/NS014: con anfitrión (Studio/móvil) el enlace lleva el
    // estado completo ?build= vigente que aporta onShareUrl; sin él
    // (visor autónomo) calidad/cableado, legibles al abrir vía
    // prefsFromSearch. Nunca se copia la URL vigente sin refrescar.
    const href = options.onShareUrl?.()
      ?? legacyShareHref(location.href,
        { quality: prefs.quality, cableMode: prefs.cableMode });
    try { await navigator.clipboard.writeText(href); button.textContent = 'Enlace copiado'; }
    catch { button.textContent = 'No se pudo copiar'; }
    setTimeout(() => { button.textContent = 'Copiar enlace'; }, 1800);
  }
  function componentDiagnostics() {
    return Object.fromEntries(BUILDER3D_CATEGORIES.map(type => {
      const obj = parts.get(type), params = model?.parts[type] ?? null;
      const rendered = obj?.userData.glb ? 'glb' : 'procedural';
      return [type, componentDiagnostic({
        type, partId: params?.id ?? null, label: params?.label ?? null,
        rendered, assets: rendered === 'glb' ? (obj.userData.assets ?? []) : [],
        requestedAssets: params ? requestedGlbAssets(params.id, currentLod(), activeRegistry(currentLod())) : [],
        requestedLod: currentLod(), pending: glbPending.has(type),
        fallbackReason: glbRejections[type] ?? null,
        fidelity: obj?.userData.fidelity ?? params?.fidelity ?? null,
      })];
    }));
  }
  function fanDiagnostics() {
    const fans = [];
    for (const [type, obj] of parts) obj.traverse(o => {
      if (!o.name?.startsWith('fan:')) return;
      const d = { ...(o.userData.fanDiagnostic ?? {}),
        placementId: o.name.slice(4), owner: o.userData.fanDiagnostic?.owner ?? type };
      if (!d.requestedAssetId && d.placementSizeMm)
        d.requestedAssetId = selectFanProfile({ sizeMm: d.placementSizeMm,
          depthMm: d.depthMm, axis: d.axis ?? 'z' }, { rgb: prefs.rgb });
      d.requestedLod = currentLod();
      d.quality = effectiveQuality();
      fans.push(d);
    });
    return fans;
  }
  function diagnosticData() {
    const sorted = [...frameTimes].sort((a, b) => a - b);
    const pct = q => sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * q))] : null;
    const hoseRoutes = (cablesObj?.userData.routes ?? []).filter(r => r.id.startsWith('hose'));
    let hoseMeshes = 0, hoseVisible = 0;
    cablesObj?.traverse(o => {
      if (o.isMesh && o.name?.startsWith('route:hose')) {
        hoseMeshes++;
        let vis = o.visible;
        for (let n = o.parent; vis && n; n = n.parent) vis = n.visible;
        if (vis) hoseVisible++;
      }
    });
    return {
      buildId: BUILDER3D_BUILD_ID,
      generatedAt: new Date().toISOString(), softwareGL,
      gpuRenderer: probeRenderer,
      url: location.pathname + location.search,
      selection: model ? Object.fromEntries(Object.entries(model.parts)
        .map(([k, v]) => [k, v ? { id: v.id, label: v.label ?? null } : null])) : {},
      hose: {
        planned: hoseRoutes.length,
        omitted: (cablesObj?.userData.omitted ?? []).filter(o => o.id.startsWith('hose')),
        meshesInScene: hoseMeshes, meshesVisible: hoseVisible,
        cablesObjectVisible: cablesObj?.visible ?? null,
        portsSource: hoseRoutes.map(r => r.hosePortsSource ?? null),
        renderedPortsCooler: renderedPorts.cooler ?? null,
      },
      userAgent: navigator.userAgent, devicePixelRatio,
      viewport: [stage.clientWidth, stage.clientHeight],
      canvas: [renderer.domElement.width, renderer.domElement.height],
      quality: prefs.quality, effectiveQuality: effectiveQuality(), lod: currentLod(),
      toneMapping: toneMappingName, lighting: prefs.lighting, projection, support: { floorYMm: Math.round(support.floorY * 1000), contactMm: support.contactMm },
      cableMode: prefs.cableMode, fps, frameTimeMs: { p50: pct(.5), p95: pct(.95), p99: pct(.99), samples: sorted.length }, renderMsEma: Math.round(renderMsEma),
      drawCalls: renderer.info.render.calls, triangles: renderer.info.render.triangles,
      pick: { ...pickStats }, // ciclo135: coste real del raycast hover/clic
      memory: { ...renderer.info.memory }, glbCache: glbCacheStats(),
      firstRenderMs, lastSubstitutionMs, renderCount,
      wiring: { routes: cablesObj?.userData.routeCount, omitted: cablesObj?.userData.omitted,
        rebuilds: cableRebuildCount, skippedRebuilds: cableRebuildSkipped,
        connectionMarkers: cablesObj?.userData.connectionMarkers ?? 0,
        routeDetails: cablesObj?.userData.routes ?? [] },
      accessories: accessoryDiagnostics(),
      mode: rightsContext.mode, territory: rightsContext.territory,
      officialAssets: commercial ? Object.keys(official).length : null,
      parts: model ? Object.fromEntries(Object.entries(model.parts).map(([k, v]) => [k, v?.id ?? null])) : {},
      components: componentDiagnostics(), fans: fanDiagnostics(),
      glb: Object.fromEntries([...parts].map(([type, obj]) => [type, obj.userData.glb ? obj.userData.assets : null])),
      glbRejections: { ...glbRejections }, glbPending: [...glbPending],
    };
  }
  function exportDiagnostic() {
    const blob = new Blob([JSON.stringify(diagnosticData(), null, 2)], { type: 'application/json' });
    const link = document.createElement('a');
    link.download = 'piezaclave-builder3d-diagnostico.json';
    link.href = URL.createObjectURL(blob); link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }
  let cableRebuildTimer = 0, cableRebuildFirstAt = 0, cableRebuildCount = 0;
  let cableBuildSig = null, cableRebuildSkipped = 0; // ciclo139 firma anti-rebuild
  // Visibilidad unica: el skip no debe resucitar cables con una
  // pieza aislada, explosionada o en animacion de montaje.
  function syncCableVisibility() {
    if (cablesObj) cablesObj.visible = prefs.cableMode !== 'hidden' &&
      !isolatedType && explode < .001 && !assemblyStart &&
      !entering.size && !leaving.size;
  }
  // NS019 ciclo9: llegadas GLB en el mismo tick coalescen en una
  // reconstruccion. Ciclo133: tambien las escalonadas (red/cache):
  // ventana de silencio de 140 ms desde la ultima llegada, con
  // tope de 900 ms desde la primera para no dejar cables con
  // anclajes viejos si la carga se alarga. Antes cada pieza GLB
  // que cambiaba puertos reconstruia todo el cableado (y recargaba
  // el terminal 16-pin) aunque la siguiente llegara 50 ms despues.
  function scheduleRebuildCables() {
    if (destroyed) return;
    const now = performance.now();
    if (!cableRebuildTimer) cableRebuildFirstAt = now;
    clearTimeout(cableRebuildTimer);
    const wait = Math.max(0, Math.min(140, cableRebuildFirstAt + 900 - now));
    cableRebuildTimer = setTimeout(() => {
      cableRebuildTimer = 0;
      if (!destroyed && model) rebuildCables();
    }, wait);
  }
  function rebuildCables() {
    clearTimeout(cableRebuildTimer); cableRebuildTimer = 0;
    const buildOptions = {
      // Inspección = premium + puntos de conexión visibles; oculto
      // sigue construyendo el montaje estándar sin mostrarlo.
      mode: prefs.cableMode === 'hidden' ? 'standard'
        : prefs.cableMode === 'inspection' ? 'premium' : prefs.cableMode,
      connectionPoints: prefs.connectionPoints || prefs.cableMode === 'inspection',
      renderedPorts,
      cableStyle: { color: prefs.cableColor, combs: prefs.cableCombs,
        ties: prefs.cableTies }, isolateRouteId };
    // NS019 ciclo139 (P0-2.3): firma de los inputs reales del
    // cableado. Cambios de color/nombre/capacidad, llegada GLB con
    // los mismos puertos o standard<->hidden ya no disponen y
    // reconstruyen tubos/conectores/terminal; solo se reaplican
    // visibilidad y accesorios sobre el objeto vigente.
    const has16 = model?.parts.gpu?.powerConnectors
      ?.some(c => c.kind === '16-pin');
    const signature = cableBuildSignature(model, layout, {
      ...buildOptions, detail: detailLevel(),
      lod: has16 && !commercial ? currentLod() : null, commercial });
    if (cablesObj && signature === cableBuildSig) {
      cableRebuildSkipped++;
      syncCableVisibility();
      applyAccessories();
      const count = cablesObj.userData.omitted.length;
      wiring.hidden = options.chrome === 'minimal' || !count;
      wiring.textContent = count ? 'Algún cable no se muestra porque no hay un recorrido seguro con estas piezas; el resto del montaje sí es válido.' : '';
      dirty = true;
      return false;
    }
    // Construir antes de disponer el vigente y firmar solo tras
    // exito: si makeCables lanza, la firma no queda envenenada.
    const nextCables = makeCables(layout, model, detailLevel(), buildOptions);
    fuseVertexColors(nextCables, layout);
    const token = ++cableToken;
    if (cablesObj) { pc.remove(cablesObj); disposeObject(cablesObj); }
    cablesObj = nextCables;
    pc.add(cablesObj);
    cableBuildSig = signature;
    cableRebuildCount++;
    syncCableVisibility();
    applyAccessories();
    // Terminal 16-pin GLB: sustituye al procedural solo si carga y la
    // ruta sigue vigente (sin carreras al cambiar piezas rápido).
    const gpu = model?.parts.gpu;
    // Comercial: terminal procedural ilustrativo hasta alta oficial.
    if (!commercial && gpu?.powerConnectors?.some(c => c.kind === '16-pin')) {
      const target = cablesObj;
      for (const port of gpuPowerPorts(gpu, layout, renderedPorts.gpu)
          .filter(c => c.kind === '16-pin')) {
        const seat = gpuTerminalSeat(port);
        (prefs.labAssets
          ? tryLoadLabGpuTerminal(seat.posMm, seat.bottomMm, { lod: currentLod() })
              .then(t => t ?? tryLoadGlbCable16(seat.posMm, seat.bottomMm,
                { lod: currentLod(), rightsContext }))
          : tryLoadGlbCable16(seat.posMm, seat.bottomMm, { lod: currentLod(),
              rightsContext })).then(terminal => {
          if (!terminal) return;
          if (destroyed || token !== cableToken || cablesObj !== target) { disposeObject(terminal); return; }
          target.traverse(o => { if (o.name === 'gpu-terminal-16pin-procedural') o.visible = false; });
          target.add(terminal); dirty = true;
        });
      }
    }
    // NS023 laboratorio: terminales precision en el resto de asientos
    // (ATX/EPS/PCIe/SATA/cabeceras) solo opt-in y sin comercial; el
    // procedural se oculta solo si el GLB carga y asienta exacto.
    if (!commercial && prefs.labAssets) {
      const target = cablesObj;
      for (const seat of target.userData.labSeats ?? []) {
        if (seat.key === 'gpu16') continue; // ya tratado arriba
        tryLoadLabConnector(seat.key, seat, { lod: currentLod() })
          .then(terminal => {
            if (!terminal) return;
            if (destroyed || token !== cableToken || cablesObj !== target) {
              disposeObject(terminal); return;
            }
            target.traverse(o => {
              if (o.name === seat.id || o.userData.labSeatId === seat.id)
                o.visible = false;
            });
            target.add(terminal); dirty = true;
            renderer.shadowMap.needsUpdate = true;
          });
      }
    }
    // NS023 Noctua NF-A12x25 G2 solo laboratorio, un emplazamiento
    // 120 frontal/inferior, LOD1 (77k tri LOD0 inviable x3). Nunca
    // trasero/AIO/140 ni comercial; afiliación pendiente.
    if (!commercial && prefs.labAssets && model && layout) {
      const target = cablesObj;
      const placement = fanPlacements(model, layout).find(f =>
        /case-(front|bottom)-/.test(f.id) &&
        Math.abs((f.sizeMm?.[0] ?? 0) - 120) <= 2);
      if (placement) tryLoadLabAccessory('noctua-fan',
        { centerMm: placement.centerMm,
          axis: placement.id.includes('bottom') ? 'y' : 'z' },
        { lod: 1 }).then(fan => {
          if (!fan) return;
          if (destroyed || token !== cableToken || cablesObj !== target) {
            disposeObject(fan); return;
          }
          pc.traverse(o => { if (o.name === 'fan:' + placement.id) o.visible = false; });
          fan.name = 'fan:' + placement.id;
          fan.userData.noctuaLab = { product: 'NF-A12x25 G2', ticket: 362719,
            commercialDisplay: false };
          target.add(fan); dirty = true;
          renderer.shadowMap.needsUpdate = true;
        });
    }
    const count = cablesObj.userData.omitted.length;
    wiring.hidden = options.chrome === 'minimal' || !count;
    wiring.textContent = count ? 'Algún cable no se muestra porque no hay un recorrido seguro con estas piezas; el resto del montaje sí es válido.' : '';
  }
  const currentLod = () => lodForQuality(effectiveQuality(), {
    mobile: stage.clientWidth < 600 || (navigator.hardwareConcurrency ?? 8) <= 4,
    distanceM: spherical.radius });
  function applyQualityLevel() {
    const level = effectiveQuality();
    renderer.shadowMap.enabled = level !== 'baja';
    const shadowRes = softwareGL ? 512
      : { ultra: 2048, alta: 1024, media: 512, baja: 512 }[level] ?? 1024;
    if (key.shadow.mapSize.x !== shadowRes) {
      key.shadow.mapSize.set(shadowRes, shadowRes);
      key.shadow.map?.dispose(); key.shadow.map = null;
    }
    renderer.shadowMap.needsUpdate = true;
  }
  function rebuildForQuality(previousDetail = null, previousLod = null) {
    if (!model) return;
    if (previousDetail !== null && !(detailLevel() !== previousDetail || currentLod() !== previousLod)) return;
    // Misma pieza, otro LOD/detalle: conservar los anclajes reales ya
    // medidos. Borrarlos reconstruía el cableado con posiciones
    // genéricas (conectores flotantes transitorios) y otra vez por
    // cada GLB que llegaba.
    for (const type of BUILDER3D_CATEGORIES) replaceType(type, false, { preservePorts: true });
    rebuildCables();
    if (selectedType) select(selectedType, { notify: false });
    refreshDynamics(); layoutParts(performance.now());
    renderer.shadowMap.needsUpdate = true;
  }
  function setQuality(value) {
    const previousDetail = detailLevel();
    const previousLod = currentLod();
    const wasAuto = prefs.quality === 'auto';
    // Auto→auto (cambio de nivel del controlador) conserva el factor de
    // resolución dinámica ya adaptado; resetearlo anulaba la adaptación
    // y provocaba un salto de resolución en cada cambio de nivel.
    if (!(value === 'auto' && wasAuto))
      qualityFactor = value === 'auto' ? (softwareGL ? .4 : stage.clientWidth < 600 ? .9 : 1) : 1;
    prefs.quality = value; qualitySelect.value = value;
    if (value === 'auto' && !wasAuto) autoLevel = initialAutoQuality({
      mobile: stage.clientWidth < 600, software: softwareGL, cores: navigator.hardwareConcurrency ?? 8 });
    const shadowsWereEnabled = renderer.shadowMap.enabled;
    applyQualityLevel();
    // needsUpdate recompila los programas: solo hace falta cuando las
    // sombras se activan/desactivan (nivel baja), no en cada cambio de
    // nivel del controlador automático.
    if (renderer.shadowMap.enabled !== shadowsWereEnabled)
      scene.traverse(o => {
        const materials = Array.isArray(o.material) ? o.material : [o.material];
        for (const material of materials) if (material) material.needsUpdate = true;
      });
    // El nivel de detalle forma parte de la geometría: si cambia, se
    // reconstruyen piezas y cableado conservando cámara y selección.
    rebuildForQuality(previousDetail, previousLod);
    resize(); dirty = true; notifyPrefs();
  }

  /* ---------- Selección ---------- */
  let helper = null;
  // Materiales resaltados con su emisivo original, una entrada por
  // instancia: las mallas de una pieza comparten material (caché por
  // makePart y GLB), así que guardar el original por malla hacía que la
  // segunda registrara el emisivo ya resaltado y al deseleccionar la
  // pieza quedaba teñida para siempre.
  let highlighted = [];
  function clearHighlight() {
    for (const { material, emissive, emissiveIntensity } of highlighted) {
      material.emissive.setHex(emissive);
      material.emissiveIntensity = emissiveIntensity;
    }
    highlighted = [];
    if (helper) { scene.remove(helper);
      helper.children?.forEach(h => { h.geometry.dispose(); h.material.dispose(); });
      helper = null; }
  }
  function renderInfo() {
    info.replaceChildren();
    info.dataset.empty = String(!selectedType || !model);
    if (!selectedType || !model) {
      info.append(el('p', '', 'Selecciona un componente del modelo o de la lista.'));
      return;
    }
    const params = model.parts[selectedType];
    const title = el('p', 'b3d-info-title');
    title.append(el('strong', '', BUILDER3D_LABELS[selectedType] + ': '));
    title.append(document.createTextNode(params ? params.label : 'sin elegir'));
    info.append(title);
    if (params) {
      const fidelity = selectedObj?.userData.fidelity ?? params.fidelity;
      info.append(el('p', 'b3d-fidelity', FIDELITY_LABELS[fidelity] ?? fidelity));
      if (diagnostic) {
        const d = componentDiagnostics()[selectedType];
        const assets = (d.assets.length ? d.assets : d.requestedAssets)
          .map(a => a.assetId + '@' + a.version + ' LOD' + a.lod).join(' + ');
        info.append(el('p', 'b3d-metrics', 'Diagnóstico: ' + d.state +
          (assets ? ' · ' + assets : ' · sin GLB registrado') +
          (d.fallback ? ' · fallback: ' + d.fallback.label + ' (' + d.fallback.detail + ')' : '')));
      }
      if (diagnostic && params.verified.length) info.append(el('p', 'b3d-verified', 'Documentado: ' + params.verified.join(' · ')));
      if (params.source3d) {
        const link = el('a', 'b3d-source', 'Ficha del fabricante');
        link.href = params.source3d; link.target = '_blank'; link.rel = 'noopener noreferrer';
        info.append(link);
      }
      if (diagnostic && params.generic.length) info.append(el('p', 'b3d-generic', 'Genérico (no documentado): ' + params.generic.join(' · ')));
      const dimText = Object.entries(params.dims ?? {}).filter(([, v]) => v)
        .map(([k, v]) => k.replace('Mm', '') + ' ' + v + ' mm').join(' · ');
      if (dimText) info.append(el('p', 'b3d-metrics', 'Medidas: ' + dimText));
    } else {
      info.append(el('p', 'b3d-generic', 'Hueco vacío: elige una pieza en el configurador para verla aquí.'));
    }
    if (options.onLocate) {
      const locate = el('button', 'b3d-btn', 'Localizar en el configurador');
      locate.type = 'button';
      locate.addEventListener('click', () => options.onLocate(selectedType), { signal });
      info.append(locate);
    }
  }
  // La fuente vive bajo la cubrefuente: al seleccionarla (pieza o hueco
  // fantasma) se oculta la cubierta y se revela; al cambiar, vuelve.
  function syncPsuShroud() {
    const reveal = selectedType === 'psu';
    parts.get('case')?.traverse(o => { if (o.name === 'psu-shroud') o.visible = !reveal; });
  }
  function select(type, { notify = true, focus = false } = {}) {
    clearHighlight();
    selectedType = type && parts.has(type) ? type : null;
    selectedObj = selectedType ? parts.get(selectedType) : null;
    syncPsuShroud();
    for (const [key, button] of Object.entries(chipButtons)) {
      button.classList.toggle('active', key === selectedType);
      button.setAttribute('aria-pressed', String(key === selectedType));
      button.classList.toggle('missing', !model?.parts[key]);
      button.setAttribute('aria-label', BUILDER3D_LABELS[key] + (model?.parts[key] ? '' : ' (sin elegir)'));
    }
    if (selectedObj) {
      const seen = new Set();
      selectedObj.traverse(o => {
        // Material en array (GLB multimaterial) también se resalta.
        for (const material of [].concat(o.material ?? [])) {
          if (!material?.emissive || seen.has(material)) continue;
          seen.add(material);
          highlighted.push({ material, emissive: material.emissive.getHex(),
            emissiveIntensity: material.emissiveIntensity ?? 1 });
          material.emissive.setHex(0x0a2e3a); material.emissiveIntensity = .28; // NS031 tinte frío discreto
        }
      });
      // NS030 sprint: AIO = bomba + radiador, dos recuadros ceñidos
      // en vez de una caja union que ocupa el vacio entre ambos.
      helper = new THREE.Group();
      if (prefs.highlight) for (const b of partBoundsList(selectedObj, selectedType)) {
        // NS031: esquinas cortas cian en vez del recuadro naranja 3D.
        const size = b.getSize(new THREE.Vector3());
        const arm = Math.min(.07, Math.max(.025, Math.min(size.x, size.y, size.z) * .45)); // NS031 legible
        const pts = [];
        for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y])
          for (const z of [b.min.z, b.max.z]) {
            const sx = x === b.min.x ? 1 : -1, sy = y === b.min.y ? 1 : -1, sz = z === b.min.z ? 1 : -1;
            pts.push(x, y, z, x + sx * arm, y, z, x, y, z, x, y + sy * arm, z,
              x, y, z, x, y, z + sz * arm);
          }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
        const h = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({
          color: 0x7dd7fc, transparent: true, opacity: .92, depthTest: false }));
        h.renderOrder = 12; h.raycast = () => {};
        helper.add(h);
      }
      helper.raycast = () => {};
      scene.add(helper);
    }
    renderInfo();
    dirty = true;
    if (focus && selectedType) focusPart(selectedType);
    if (notify) options.onSelect?.(selectedType);
  }

  // NS017 · Aislar componente: oculta el resto de piezas y el
  // cableado sin tocar el montaje; al desactivar restaura todo.
  let isolatedType = null;
  function setIsolated(type) {
    isolatedType = type && parts.has(type) ? type : null;
    for (const [key, obj] of parts)
      obj.visible = !isolatedType || key === isolatedType;
    syncCableVisibility();
    if (!isolatedType) syncPsuShroud();
    dirty = true;
    return isolatedType;
  }

  /* Etiquetas HTML proyectadas. */
  const leaders = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  leaders.setAttribute('aria-hidden', 'true');
  leaders.classList.add('b3d-leaders'); labelsEl.append(leaders);
  const labelChips = new Map();
  for (const type of BUILDER3D_CATEGORIES) {
    const chip = el('button', 'b3d-label-chip', BUILDER3D_LABELS[type]);
    chip.type = 'button';
    chip.addEventListener('pointerdown', event => event.stopPropagation(), { signal });
    chip.addEventListener('click', event => { event.stopPropagation(); select(type, { focus: true }); }, { signal });
    const line = document.createElementNS(leaders.namespaceURI, 'path');
    leaders.append(line);
    labelsEl.append(chip); labelChips.set(type, { chip, line });
  }
  const projV = new THREE.Vector3();
  function updateLabels() {
    const show = prefs.labels || explode > .04 || prefs.measures;
    labelsEl.hidden = !show && !selectedObj;
    if (labelsEl.hidden) return;
    const w = stage.clientWidth, h = stage.clientHeight;
    // Dos márgenes para las etiquetas. Reservar la zona del componente
    // en el centro y recalcular la distribución al cambiar la cámara.
    const entries = [];
    for (const [type, { chip, line }] of labelChips) {
      line.removeAttribute('d');
      const obj = parts.get(type);
      if (!obj || !(show || selectedObj === obj)) { chip.hidden = true; continue; }
      const text = BUILDER3D_LABELS[type] + (model?.parts[type] ? '' : ' · sin elegir');
      projV.fromArray(obj.userData.anchor ?? [0, .3, 0]).add(obj.position).project(camera);
      if (projV.z > 1 || projV.z < -1) { chip.hidden = true; continue; }
      chip.hidden = false;
      // Escribir textContent y leer offsetWidth en cada frame fuerza un
      // layout síncrono por etiqueta; texto y tamaño solo cambian cuando
      // cambia la pieza elegida, así que se cachean por chip.
      const labelKey = text + '|' + w + '|' + (selectedObj === obj);
      if (chip.dataset.labelText !== labelKey) {
        chip.textContent = text;
        chip.dataset.labelText = labelKey;
        chip.dataset.labelW = String(chip.offsetWidth || 90);
        chip.dataset.labelH = String(chip.offsetHeight || 24);
      }
      entries.push({
        chip, line, obj,
        x: (projV.x * .5 + .5) * w, y: (-projV.y * .5 + .5) * h,
        cw: Math.min(Number(chip.dataset.labelW) || 90, Math.max(72, w - 16)),
        ch: Number(chip.dataset.labelH) || 24,
      });
    }
    // ciclo144: una sola etiqueta (seleccion) va anclada a su pieza,
    // no desterrada a la columna lateral lejos del anchor.
    if (entries.length === 1) {
      const entry = entries[0];
      const x = THREE.MathUtils.clamp(entry.x + 14, 8, Math.max(8, w - entry.cw - 8));
      const y = THREE.MathUtils.clamp(entry.y - entry.ch - 12, 8,
        Math.max(8, h - entry.ch - 8));
      entry.chip.style.transform = 'translate(' + Math.round(x) + 'px,' + Math.round(y) + 'px)';
      entry.line.setAttribute('d', 'M' + Math.round(x + entry.cw / 2) + ' ' +
        Math.round(y + entry.ch) + ' L' + Math.round(entry.x) + ' ' + Math.round(entry.y));
      entry.chip.setAttribute('aria-pressed', String(entry.obj === selectedObj));
      entry.chip.classList.toggle('active', selectedObj === entry.obj);
      entry.chip.classList.toggle('missing', !model?.parts[entry.obj.userData.id]);
      return;
    }
    entries.sort((a, b) => a.x - b.x);
    const split = Math.ceil(entries.length / 2);
    for (const [side, column] of [entries.slice(0, split), entries.slice(split)].entries()) {
      column.sort((a, b) => a.y - b.y);
      let bottom = 8;
      const reserve = column.reduce((n, e) => n + e.ch + 7, 0);
      let remaining = reserve;
      for (const entry of column) {
        const { chip, cw, ch } = entry;
        const wantedTop = THREE.MathUtils.clamp(entry.y - ch / 2, bottom, h - remaining - 6);
        const top = THREE.MathUtils.clamp(wantedTop, 8, Math.max(8, h - ch - 8));
        const wantedX = side || entries.length === 1 && entry.x > w / 2 ? w - cw - 9 : 9;
        const x = THREE.MathUtils.clamp(wantedX, 8, Math.max(8, w - cw - 8));
        chip.style.transform = 'translate(' + Math.round(x) + 'px,' + Math.round(top) + 'px)';
        const left = x < w / 2 - cw / 2, start = left ? x + cw : x;
        if (left ? entry.x > start : entry.x < start) { // ciclo144 guia tambien en movil
          const y = top + ch / 2;
          entry.line.setAttribute('d', 'M' + start + ' ' + y + ' h' + (left ? 16 : -16) + ' L' + entry.x + ' ' + entry.y);
        }
        chip.setAttribute('aria-pressed', String(entry.obj === selectedObj));
        remaining -= ch + 7; bottom = top + ch + 7;
        chip.classList.toggle('active', selectedObj === entry.obj);
        chip.classList.toggle('missing', !model?.parts[entry.obj.userData.id]);
      }
    }
  }

  /* ---------- Medidas / holguras (Fase 4) ---------- */
  // NS019 ciclo140 (auditoria rendimiento P1-4): cotas con esfera,
  // cilindro unidad y materiales compartidos por color. Antes cada
  // rebuildMeasures creaba 3 geometrias y 3 materiales por cota y
  // los disponia al siguiente cambio de modelo; ahora solo cambian
  // posicion/orientacion/escala Y. Recursos por viewer, liberados
  // en destroy; disposeObject respeta userData.shared.
  let measureResources = null;
  function getMeasureResources() {
    if (measureResources) return measureResources;
    const lineGeometry = new THREE.CylinderGeometry(.0016, .0016, 1, 6);
    const tickGeometry = new THREE.SphereGeometry(.006, 10, 10);
    lineGeometry.userData.shared = true;
    tickGeometry.userData.shared = true;
    measureResources = { lineGeometry, tickGeometry, materials: new Map() };
    return measureResources;
  }
  function measureMaterial(color, tick = false) {
    const resources = getMeasureResources();
    const key = color + '|' + (tick ? 'tick' : 'line');
    if (!resources.materials.has(key)) {
      const material = new THREE.MeshBasicMaterial(tick
        ? { color, depthTest: false }
        : { color, depthTest: false, transparent: true, opacity: .95 });
      material.userData.shared = true;
      resources.materials.set(key, material);
    }
    return resources.materials.get(key);
  }
  function rebuildMeasures() {
    for (const child of [...measureGroup.children]) {
      measureGroup.remove(child); disposeObject(child);
    }
    if (!prefs.measures || !model || !layout) return;
    const colors = { ok: 0x8fb8a8, tight: 0xd9b47c, conflict: 0xd97b63, unknown: 0x8a97a5, info: 0x8a97a5 };
    const line = (fromMm, toMm, color) => {
      // Cilindro fino en vez de Line de 1 px: las medidas se leían como
      // puntos sueltos sobre el cristal; con grosor real se ven como cotas.
      const a = new THREE.Vector3(...fromMm.map(v => v / 1000));
      const b = new THREE.Vector3(...toMm.map(v => v / 1000));
      const dir = b.clone().sub(a), len = dir.length();
      const resources = getMeasureResources();
      const object = new THREE.Mesh(resources.lineGeometry,
        measureMaterial(color));
      object.scale.y = len; // cilindro unidad compartido
      object.position.copy(a).add(b).multiplyScalar(.5);
      object.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
      object.renderOrder = 15; object.raycast = () => {};
      measureGroup.add(object);
      for (const point of [fromMm, toMm]) {
        const tick = new THREE.Mesh(resources.tickGeometry,
          measureMaterial(color, true)); // esfera de cota compartida
        tick.position.set(...point.map(v => v / 1000)); tick.renderOrder = 15; tick.raycast = () => {};
        measureGroup.add(tick);
      }
    };
    const byType = Object.fromEntries(model.clearances.map(row => [row.type + (row.dimension ?? ''), row]));
    const gpu = model.parts.gpu, box = model.parts.case;
    if (gpu?.dims.lengthMm && box?.limits.maxGpuMm) {
      const row = byType.gpu;
      const y = layout.gpuSlotYMm + 34, x = layout.boardFaceXMm - (gpu.dims.heightMm ?? 125) - 18;
      const startZ = layout.rearZMmm + 18;
      line([x, y, startZ], [x, y, startZ + gpu.dims.lengthMm], colors[row?.state ?? 'unknown']);
      line([x, y + 16, startZ], [x, y + 16, startZ + box.limits.maxGpuMm], 0xd7e3ee);
    }
    const cooler = model.parts.cooler;
    if (cooler?.kind === 'air' && cooler.dims.heightMm && box?.limits.maxCoolerMm) {
      const row = byType.cooler;
      const y = layout.cpu.yMm + 92, z = layout.cpu.zMm;
      line([layout.boardFaceXMm, y, z], [layout.boardFaceXMm - cooler.dims.heightMm, y, z], colors[row?.state ?? 'unknown']);
      line([layout.boardFaceXMm, y + 16, z], [layout.boardFaceXMm - box.limits.maxCoolerMm, y + 16, z], 0xd7e3ee);
    }
    const psu = model.parts.psu;
    if (psu?.dims.lengthMm && box?.limits.maxPsuMm) {
      const row = byType.psu;
      const y = 16 + (psu.dims.heightMm ?? 86) + 26, x = -layout.shell.widthMm / 2 + 34;
      const startZ = layout.rearZMmm + 14;
      line([x, y, startZ], [x, y, startZ + psu.dims.lengthMm], colors[row?.state ?? 'unknown']);
      line([x, y + 16, startZ], [x, y + 16, startZ + box.limits.maxPsuMm], 0xd7e3ee);
    }
    dirty = true;
  }

  /* ---------- Sustitución sincronizada ---------- */
  function finishLeaving(type) {
    const item = leaving.get(type); if (!item) return;
    pc.remove(item.obj); disposeObject(item.obj); leaving.delete(type);
  }
  /* NS019 ciclo19 Nano: fuente/GPU/cooler procedurales (sin GLB que
   * encaje) se leían como losas lisas en la captura ns019t. Detalle
   * procedural separable sobre la cara del cristal (-X): marco,
   * rejilla, placa de etiqueta con barras abstractas (sin inventar
   * marca ni texto) y tornillos, en un grupo 'nano-detail' fusionado
   * a 1 draw call por pieza. Si el GLB llega, sustituye a todo el
   * procedural y el detalle desaparece con él; si no encaja, queda. */
  function nanoDetail(type, params) {
    const white = params.colorName === 'white';
    const mat = color => new THREE.MeshStandardMaterial({
      color, roughness: .82, metalness: .12, envMapIntensity: .18 }); // ciclo78: detalle Nano mate, sin brillo de pegatina bajo la luz reforzada
    // NS032 night3: en GPU blanca fuera de Nano la placa grafito leia
    // como pegatina gris sobre el carenado blanco (Premium); paleta
    // plata. Nano conserva su paleta validada.
    const silver = white && layout.chassisId !== 'nano';
    const light = mat(silver ? 0x59636d : white ? 0x39434d : 0x59636d); // ciclo78: marco Nano legible sin contraste duro
    const mid = mat(silver ? 0x8d979f : white ? 0x77828d : 0x3d4751);
    const dark = mat(silver ? 0xaeb7bf : white ? 0x4a545e : 0x1c2127); // ciclo94: placa Nano grafito sobre pieza blanca, no placa clara invisible sobre la losa
    const accent = mat(0x2e4a56); // NS032 night3: accent no estaba definido; la rama torre lanzaba ReferenceError al generalizar el detalle
    const group = new THREE.Group();
    group.name = 'nano-detail';
    const box = (size, pos, material, rotX = 0) => {
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(size[0] / 1000, size[1] / 1000, size[2] / 1000),
        material);
      mesh.position.set(pos[0] / 1000, pos[1] / 1000, pos[2] / 1000);
      mesh.rotation.x = rotX;
      mesh.castShadow = false; mesh.receiveShadow = true;
      mesh.userData.componentId = type;
      group.add(mesh); return mesh;
    };
    const screw = pos => {
      const mesh = new THREE.Mesh(
        new THREE.CylinderGeometry(.0026, .0026, .002, 12), light);
      mesh.rotation.z = Math.PI / 2;
      mesh.position.set(pos[0] / 1000, pos[1] / 1000, pos[2] / 1000);
      mesh.castShadow = false; mesh.receiveShadow = true;
      mesh.userData.componentId = type;
      group.add(mesh); return mesh;
    };
    if (type === 'gpu') {
      const len = params.dims.lengthMm ?? 260;
      const height = params.dims.heightMm ?? 125;
      const thick = params.dims.thicknessMm ?? 50;
      const rearZ = layout.rearZMmm + 18, cz = rearZ + len / 2;
      const cy = layout.gpuSlotYMm - thick / 2;
      const x = layout.boardFaceXMm - height - 1.2; // ciclo112: detalle Nano asentado en la cara GLB/procedural, no flotando 13 mm
      if (x < -layout.shell.widthMm / 2 + 4) return null;
      // ciclo149: marco segmentado en tono medio; el rectangulo
      // continuo claro leia como marco de cuadro pegado sobre la
      // losa. Segmentos con huecos + laterales cortos = carenado.
      for (const sy of [-1, 1]) for (const seg of [-.3, 0, .3])
        box([2, 2.4, len * .24], [x, cy + sy * thick * .34, cz + seg * len], mid);
      for (const sz of [-1, 1])
        box([2, thick * .5, 2.4], [x, cy, cz + sz * len * .44], mid);
      for (let z = rearZ + len * .08; z < rearZ + len * .48; z += 9)
        box([2, thick * .5, 2.2], [x, cy, z], mid);
      box([2, thick * .44, len * .34], [x, cy, rearZ + len * .72], dark);
      for (const dy of [-6, 0, 6])
        box([1, 2.4, len * .26], [x - 1.2, cy + dy, rearZ + len * .72], light);
      // ciclo124: diagonal accent Nano fuera; leia como aranazo/cinta sobre la GPU
      for (const sy of [-1, 1]) for (const sz of [-1, 1])
        screw([x - .5, cy + sy * thick * .34, cz + sz * len * .44]);
      // Ciclo62: la cara superior/backplate Nano era una losa lisa
      // desde la cámara interior. Ventana de escape + placa abstracta
      // apoyadas sobre la tapa (sin marca inventada ni flotación).
      const topY = cy + thick / 2 + 1, topX = layout.boardFaceXMm - height / 2;
      for (let i = 0; i < 6; i++)
        box([height * .62, 2, 4], [topX, topY, rearZ + len * (.14 + i * .075)], mid);
      box([height * .58, 2, len * .30], [topX, topY, rearZ + len * .74], dark);
      for (const dx of [-height * .16, 0, height * .16])
        box([3, 1.2, len * .24], [topX + dx, topY + 1.4, rearZ + len * .74], light);
    } else if (type === 'psu') {
      const [cx, cy, cz] = layout.psuBoxMm.centerMm;
      const [w, h, len] = layout.psuBoxMm.sizeMm;
      const x = cx - w / 2 - 1.2; // ciclo112: detalle Nano asentado en la cara de la fuente, no flotando 6 mm
      // ciclo149: mismo marco segmentado que la GPU, sin rectangulo
      // continuo sobre la cara SFX.
      for (const sy of [-1, 1]) for (const seg of [-.3, 0, .3])
        box([2, 2.4, len * .24], [x, cy + sy * (h / 2 - 6), cz + seg * len], mid);
      for (const sz of [-1, 1])
        box([2, h * .56, 2.4], [x, cy, cz + sz * (len / 2 - 6)], mid);
      // ciclo132: placa oscura mas alta y 3 ribs; fuera la tira
      // accent vertical, que leia como cinta sobre el bloque SFX
      // (misma clase que la diagonal GPU retirada en ciclo124).
      for (let i = 0; i < 3; i++)
        box([2, 2.6, len * .72], [x, cy + h * .14 + i * 7, cz], mid);
      box([2, h * .46, len * .68], [x, cy - h * .2, cz], dark);
      for (const dy of [-10, 0, 10])
        box([1, 2.4, len * .5], [x - 1.2, cy - h * .2 + dy, cz], light);
      for (const sy of [-1, 1]) for (const sz of [-1, 1])
        screw([x - .5, cy + sy * (h / 2 - 6), cz + sz * (len / 2 - 6)]);
      // Ciclo62: tapa superior SFX con rejilla de ventilador y placa
      // abstracta; antes losa lisa junto al frontal en Nano.
      const topY = cy + h / 2 + 1;
      for (let i = 0; i < 5; i++)
        box([w * .62, 2, 4], [cx, topY, cz - len * .30 + i * len * .11], mid);
      box([w * .58, 2, len * .24], [cx, topY, cz + len * .34], dark);
      for (const dx of [-w * .16, 0, w * .16])
        box([3, 1.2, len * .18], [cx + dx, topY + 1.4, cz + len * .34], light);
    } else if (type === 'cooler' && params.kind === 'air' &&
        params.profile !== 'bajo' && (params.dims.heightMm ?? 155) > 75) {
      const height = params.dims.heightMm ?? 155;
      const { xMm: bx, yMm: cy } = layout.cpu;
      const cx = bx - height / 2 - 8;
      const x = cx - height * .4 - 3;
      if (x < -layout.shell.widthMm / 2 + 4) return null;
      const placement = fanPlacements(model, layout)
        .find(p => p.id === 'cooler-tower');
      const finH = placement?.finHeightMm ?? 116;
      const finD = placement?.finDepthMm ?? 44;
      const towerZ = placement?.towerZMmm ?? layout.cpu.zMm - 10;
      let row = 0;
      for (let y = cy - finH / 2 + 8; y < cy + finH / 2 - 6; y += 9, row++)
        box([2, 2, finD - 6], [x, y, towerZ], row % 3 === 0 ? light : mid);
      for (const sz of [-1, 1])
        box([2, finH - 8, 3], [x, cy, towerZ + sz * (finD / 2 - 3)], light);
      for (const sy of [-1, 1])
        box([2, 3, finD - 4], [x, cy + sy * (finH / 2 - 4), towerZ], light);
      for (const dz of [-14, 0, 14]) {
        const cap = new THREE.Mesh(
          new THREE.CylinderGeometry(.0034, .0034, .0024, 14), light);
        cap.rotation.z = Math.PI / 2;
        cap.position.set(x / 1000, (cy + finH / 2 - 12) / 1000,
          (towerZ + dz) / 1000);
        cap.castShadow = false; cap.receiveShadow = true;
        cap.userData.componentId = type;
        group.add(cap);
      }
      // NS032 night3: fuera de Nano la barra superior y el marco del
      // ventilador flotaban sobre la torre GLB (captura Gaming); en
      // Nano se conservan tal cual estaban validados.
      if (layout.chassisId === 'nano') {
        box([3, 4, finD + 6], [cx - height * .425, cy + finH / 2 + 7, towerZ],
          accent);
      }
      if (placement && layout.chassisId === 'nano') {
        const [fx, fy, fz] = placement.centerMm;
        const [fw, fh, fd] = placement.sizeMm;
        const sideX = fx - fw / 2 - 1.5;
        for (const sz of [-1, 1])
          box([2, fh - 12, 3], [sideX, fy, fz + sz * (fd / 2 - 4)], light);
        for (const sy of [-1, 1])
          box([2, 3, fd - 5], [sideX, fy + sy * (fh / 2 - 6), fz], light);
        for (const dz of [-5, 0, 5])
          box([2, fh - 28, 2.2], [sideX, fy, fz + dz], mid);
      }
    } else return null;
    if (!group.children.length) return null;
    fuseVertexColors(group, layout);
    group.traverse(o => { o.userData.componentId = type; });
    return group;
  }
  function buildObject(type) {
    const params = model.parts[type];
    if (!params) return makeGhost(type, layout);
    const obj = makePart(params, layout, model, detailLevel());
    fuseVertexColors(obj, layout);
    // NS032 night3: detalle de ensamblaje (backplate GPU, aletas de
    // torre) en todas las cajas, no solo Nano: en Compacto/Gaming/
    // Premium el backplate y el lateral de la torre leian como losa.
    if (layout.chassisId === 'nano' || type === 'gpu' || type === 'cooler') {
      const detail = nanoDetail(type, params);
      if (detail) obj.add(detail);
    }
    return obj;
  }
  function replaceType(type, animate, { preservePorts = false } = {}) {
    const substitutionStart = performance.now();
    const old = parts.get(type);
    // NS022: en WebGL software, si la pieza tiene GLB registrado no
    // se construye el procedural que será sustituido al llegar (era
    // gran parte de la tarea inicial de ~2 s); placeholder vacío y,
    // si el GLB falla, se construye el procedural entonces.
    const params0 = model.parts[type];
    const placeholder = softwareGL && !old && params0 &&
      requestedGlbAssets(params0.id, currentLod(), activeRegistry(currentLod())).length;
    const next = placeholder ? new THREE.Group() : buildObject(type);
    if (placeholder) next.userData = { id: type, label: params0.label, placeholder: true };
    if (type === 'case' && !panelVisible()) next.traverse(o => { if (o.name === 'glass') o.visible = false; });
    finishLeaving(type); entering.delete(type);
    parts.set(type, next); pc.add(next);
    if (!preservePorts) delete renderedPorts[type];
    if (old) {
      if (animate && ENTER_MS && LEAVE_MS) leaving.set(type, { obj: old, start: performance.now() });
      else { pc.remove(old); disposeObject(old); }
    }
    if (animate && ENTER_MS) entering.set(type, { obj: next, start: performance.now() });
    // GLB Blender si la referencia está registrada y los parámetros
    // coinciden; si falla o no está publicado, queda el procedural.
    // Solo se descargan los activos de la pieza seleccionada.
    const params = model.parts[type];
    const token = (glbTokens.get(type) ?? 0) + 1;
    glbTokens.set(type, token);
    glbRequests.get(type)?.abort();
    if (!params || !requestedGlbAssets(params.id, currentLod(), activeRegistry(currentLod())).length) {
      // Sin GLB que esperar: ni pendiente ni rechazo de la pieza
      // anterior pueden quedar atribuidos a esta.
      glbPending.delete(type); delete glbRejections[type];
      if (!params) delete renderedPorts[type];
    }
    if (params) {
      const request = new AbortController();
      glbRequests.set(type, request);
      if (requestedGlbAssets(params.id, currentLod(), activeRegistry(currentLod())).length) glbPending.add(type);
      tryLoadGlb(params, { layout, model, lod: currentLod(), signal: request.signal,
        registry: activeRegistry(currentLod()), rightsContext,
        onReject: reason => { if (glbTokens.get(type) === token) glbRejections[type] = reason; } })
        .then(glbGroup => {
        if (glbTokens.get(type) === token) glbPending.delete(type);
        if (!glbGroup || destroyed || glbTokens.get(type) !== token || parts.get(type) !== next) {
          if (glbGroup) disposeObject(glbGroup);
          if (!glbGroup && placeholder && !destroyed &&
              glbTokens.get(type) === token && parts.get(type) === next) {
            const fallback = buildObject(type);
            fallback.position.add(next.position);
            parts.set(type, fallback); pc.add(fallback);
            pc.remove(next); refreshDynamics(); layoutParts(performance.now());
            if (selectedType === type) select(type, { notify: false });
            applyPanels(); applyAccessories(); syncPanel(); dirty = true;
            if (type === 'case') updateSupport();
          }
          return;
        }
        glbGroup.position.add(next.position);
        const portsBefore = JSON.stringify(renderedPorts[type] ?? null);
        // NS018: el cooler GLB aporta hosePortsMm (racores reales);
        // sin ellos se borra el anclaje viejo en vez de conservarlo.
        const rendered = type === 'cooler'
          ? glbGroup.userData.hosePortsMm : glbGroup.userData.ports;
        if (rendered) renderedPorts[type] = rendered;
        else delete renderedPorts[type];
        delete glbRejections[type];
        // NS019 ciclo112: el detalle Nano vivia solo en el procedural
        // y desaparecia justo cuando el GLB asentaba (fuente/GPU losa
        // en be); se repone sobre el GLB, asentado en su cara.
        if (layout.chassisId === 'nano' || type === 'gpu' || type === 'cooler') {
          const detail = nanoDetail(type, params);
          if (detail) glbGroup.add(detail);
        }
        parts.set(type, glbGroup); pc.add(glbGroup);
        // Procedural -> GLB: recalcular cableado con los anclajes del
        // modelo realmente renderizado. En un cambio de LOD los
        // anclajes son los mismos: reconstruir cables (y recargar el
        // terminal 16-pin) por cada pieza era churn sin cambio visual.
        // NS019 ciclo137 (auditoria rendimiento P0-2.1): cablePlan
        // solo consume renderedPorts.gpu y .cooler; las llegadas GLB
        // de case/board/ram/ssd/psu/cpu reconstruian todo el
        // cableado sin efecto posible (~6 de 8 rebuilds de carga).
        if ((type === 'gpu' || type === 'cooler') &&
            JSON.stringify(renderedPorts[type] ?? null) !== portsBefore)
          scheduleRebuildCables();
        pc.remove(next); disposeObject(next);
        if (selectedType === type) select(type, { notify: false });
        schedulePickWarm();
        refreshDynamics(); layoutParts(performance.now());
        applyPanels(); applyAccessories(); syncPanel(); dirty = true;
        if (type === 'case') updateSupport();
        lastSubstitutionMs = performance.now() - substitutionStart;
      });
    }
  }
  function renderFitHud() {
    fitHud.replaceChildren();
    if (!model) return;
    const rows = clearanceHud(model);
    if (!rows.length) return;
    fitHud.append(el('p', 'b3d-fit-title', '¿Encaja en la caja?'));
    for (const row of rows) {
      const button = el('button', 'b3d-fit-row b3d-fit-' + row.state,
        row.label + ': ' + row.text);
      button.type = 'button';
      button.setAttribute('aria-label', row.label + ': ' + row.text + '. Ver en el modelo');
      button.addEventListener('click', () => select(row.type, { focus: true }), { signal });
      fitHud.append(button);
    }
    fitHud.append(el('p', 'b3d-fit-note',
      'Vista orientativa: confirma siempre las medidas en la ficha del fabricante antes de comprar.'));
  }
  function updateFitWarning() {
    renderFitHud();
    const issues = [];
    if (model && layout) {
      const P = model.parts, shell = layout.shell;
      const boardH = P.board?.dims.heightMm, boardW = P.board?.dims.widthMm;
      if (boardH && layout.boardBottomMm + boardH > shell.heightMm + 1)
        issues.push('la placa sobresale por encima de la caja');
      if (boardW && layout.boardRearZMmm + boardW > shell.depthMm / 2 + 1)
        issues.push('la placa sobresale por el frontal');
      if (P.gpu?.dims.lengthMm && layout.rearZMmm + 18 + P.gpu.dims.lengthMm > shell.depthMm / 2 + 1)
        issues.push('la gráfica no cabe en el fondo de la caja');
      if (P.cooler?.kind === 'air' && P.cooler.dims.heightMm &&
          layout.boardFaceXMm - P.cooler.dims.heightMm < -shell.widthMm / 2 + 2)
        issues.push('el disipador supera el ancho útil hasta el cristal');
      if (P.cooler?.kind === 'aio') {
        const mounts = P.case?.radiatorMounts;
        const supported = !mounts || Object.values(mounts).flat().includes(P.cooler.radiatorClass);
        if (!supported) issues.push('radiador ' + P.cooler.radiatorClass + ' sin montaje documentado en esta caja');
      }
      const [pcx, pcy, pcz] = layout.psuBoxMm.centerMm, [psx, psy, psz] = layout.psuBoxMm.sizeMm;
      if (Math.abs(pcx) + psx / 2 > shell.widthMm / 2 + 1 || pcy + psy / 2 > shell.heightMm + 1 ||
          Math.abs(pcz) + psz / 2 > shell.depthMm / 2 + 1)
        issues.push('la fuente queda fuera de la envolvente del chasis');
      for (const row of model.clearances ?? [])
        if (row.state === 'conflict') issues.push('holgura en conflicto: ' + row.type);
    }
    fitWarning.hidden = options.chrome === 'minimal' || !issues.length;
    fitWarning.textContent = issues.length
      ? '⚠ Compatibilidad: ' + [...new Set(issues)].join(' · ') +
        '. La vista es orientativa y no deforma piezas para encajarlas.' : '';
    return issues;
  }
  function setModel(nextModel, { animate = true } = {}) {
    const previous = model;
    const previousLayout = layout;
    model = nextModel;
    layout = layoutFor(model);
    // Encuadre según el tamaño de la envolvente, conservando el ángulo.
    const fitRadius = THREE.MathUtils.clamp(
      Math.max(layout.shell.widthMm, layout.shell.heightMm, layout.shell.depthMm) / 1000 * 1.62 // NS031 margen anti-recorte
      // NS028: +5 % solo en apaisado/cuadrado (la torre tocaba el
      // borde superior del stage); movil conserva su factor.
      * (perspCamera.aspect >= .9 ? 1.05 : 1)
      // NS019 ciclo95: móvil sin doble compensación (el FOV ya se
      // ensancha en vertical): factor de distancia capado a 1,18,
      // la caja ya no ocupa un tercio del alto del stage.
      * (perspCamera.aspect < 1 ? Math.min(layout.shell.heightMm < 340 ? 1.04 : 1.18, .84 / Math.max(.5, perspCamera.aspect)) : 1), layout.shell.heightMm < 340 ? .38 : .52, 1.6); // ciclo144 Nano movil sin clamp de torre y mas grande, sin tercio vacio
    home.spherical.radius = fitRadius;
    home.target.set(0, layout.shell.heightMm / 2000, 0);
    // ciclo71: caja pequeña oscura (Nano) ilegible con la luz
    // interior de torre; refuerzo neutro según altura de envolvente.
    interior.intensity = (softwareGL ? 1.3 : 1.18) * // NS028
      (layout.shell.heightMm < 340 ? 1.28 // ciclo121: Nano legible sin quemar la SFX
        : ['max', 'air', 'line'].includes(layout.chassisId) ? 1.18 : 1); // ciclo114: interior negro Max/Air/Line legible sin lavar blancos Core/Vista
    interior.position.set(-layout.shell.widthMm / 2000 - (layout.shell.heightMm < 340 ? .3 : .12), // ciclo121: luz Nano alejada, sin hotspot en SFX
      layout.shell.heightMm / 1000 * .82, layout.shell.depthMm / 2000);
    if (!previous) {
      // Reabrir con la explosionada guardada: mismo alejamiento que aplica
      // setExploded, para no entrar con el conjunto recortado.
      spherical.radius = fitRadius * (explodeTarget > .5 ? 1.32 : 1);
      target.copy(home.target);
      applyCamera();
    }
    const shellChanged = previousLayout && ['widthMm', 'heightMm', 'depthMm']
      .some(k => Math.abs(previousLayout.shell[k] - layout.shell[k]) > 1);
    if (previous && shellChanged) {
      // Nuevo chasis: reencuadrar por su tamaño conservando el ángulo
      // (Nano no queda diminuto abajo tras venir de una torre grande).
      spherical.radius = fitRadius * (explodeTarget > .5 ? 1.32 : 1);
      target.copy(home.target); pan.set(0, 0, 0); applyCamera();
    }
    const layoutChanged = previousLayout && previousLayout.signature !== layout.signature;
    const replaced = diffModels(previous, model);
    const changed = layoutChanged ? [...BUILDER3D_CATEGORIES] : replaced;
    for (const type of changed) replaceType(type, animate && Boolean(previous) && replaced.includes(type));
    if (selectedType && changed.includes(selectedType)) select(selectedType, { notify: false });
    else if (!previous) select(null, { notify: false });
    else renderInfo();
    for (const [type, button] of Object.entries(chipButtons)) {
      button.classList.toggle('missing', !model.parts[type]);
      button.setAttribute('aria-label', BUILDER3D_LABELS[type] + (model.parts[type] ? '' : ' (sin elegir)'));
    }
    syncPsuShroud(); syncPanel(); applyPanels(); applyAccessories();
    // Cableado: se reconstruye si cambia cualquier pieza que conecta.
    if (!previous || layoutChanged || changed.length) {
      rebuildCables();
    }
    rebuildMeasures(); updateFitWarning(); schedulePickWarm();
    renderer.shadowMap.needsUpdate = true;
    refreshDynamics();
    layoutParts(performance.now()); updateSupport();
    dirty = true;
    return changed;
  }

  function layoutParts(now) {
    for (const [type, obj] of parts) {
      const d = EXPLODE[type] ?? [0, 0, 0];
      // Ensamblaje escalonado: cada pieza entra en orden de montaje real.
      let factor = explode;
      if (assemblyStart) {
        const order = Math.max(0, ASSEMBLY_ORDER.indexOf(type));
        const t = THREE.MathUtils.clamp((now - assemblyStart - order * 260) / 900, 0, 1);
        factor = 1 - easeInOut(t);
        if (t >= 1 && order === ASSEMBLY_ORDER.length - 1) assemblyStart = 0;
      }
      obj.position.set(d[0] * factor, d[1] * factor, d[2] * factor);
      const en = entering.get(type);
      if (en) {
        const t = Math.min(1, (now - en.start) / ENTER_MS), k = 1 - easeOut(t), e = ENTRY[type] ?? [-.18, 0, 0];
        obj.position.x += e[0] * k; obj.position.y += e[1] * k; obj.position.z += e[2] * k;
        obj.rotation.y = -.12 * k;
        if (t >= 1) { entering.delete(type); obj.rotation.y = 0; }
      }
      if (type === 'case') obj.traverse(o => {
        if (!o.userData.explodeDir) return;
        o.userData.basePos ??= o.position.clone();
        const b = o.userData.basePos, ed = o.userData.explodeDir;
        o.position.set(b.x + ed[0] * factor, b.y + ed[1] * factor, b.z + ed[2] * factor);
      });
    }
    for (const [type, item] of [...leaving]) {
      const t = Math.min(1, (now - item.start) / LEAVE_MS), k = easeInOut(t), e = ENTRY[type] ?? [-.18, 0, 0];
      const d = EXPLODE[type] ?? [0, 0, 0];
      item.obj.position.set(d[0] * explode + e[0] * k, d[1] * explode + e[1] * k - .02 * k, d[2] * explode + e[2] * k);
      item.obj.rotation.y = .14 * k;
      if (t >= 1) finishLeaving(type);
    }
    syncCableVisibility();
  }

  /* ---------- Interacción ---------- */
  const pointers = new Map(); let lastPinch = 0, lastCentroid = null, moved = 0;
  const raycaster = new THREE.Raycaster();
  const chainVisible = o => { for (let n = o; n; n = n.parent) if (!n.visible) return false; return true; };
  const hitTransparent = item => {
    const mats = [].concat(item.object.material ?? []);
    return item.object.name === 'glass' || item.object.name === 'edge' ||
      item.object.name === 'ghost' || item.object.name === 'connection-point' ||
      (mats.length > 0 && mats.every(m => m?.transparent && (m.opacity ?? 1) < .6));
  };
  // NS019 ciclo135: raycast sobre proxies decimados. intersectObjects
  // recursivo probaba cada triangulo de cada cubeta fusionada
  // (~262k en Max/Vista ultra) en cada hover (70 ms) y cada clic.
  // Mallas grandes (>3000 tri) se representan por un proxy con
  // muestreo uniforme de triangulos (tope 3000); accesorios y
  // mallas pequenas van exactos, asi que tooltip de accesorio y
  // oclusion se conservan. El proxy nunca se renderiza (sin subida
  // a GPU) y vive en WeakMap por malla: al sustituir la pieza, GC.
  const PICK_MAX_TRI = 3000;
  const pickProxyCache = new WeakMap();
  const pickStats = { proxyMeshes: 0, proxyTriangles: 0, exactTriangles: 0, lastPickMs: null, candidates: 0, testedMeshes: 0 };
  const triCountOf = mesh => {
    const g = mesh.geometry;
    return Math.floor((g.index ? g.index.count : g.attributes.position.count) / 3);
  };
  function pickProxyFor(mesh) {
    let proxy = pickProxyCache.get(mesh);
    if (proxy) return proxy;
    const g = mesh.geometry, pos = g.attributes.position;
    const total = triCountOf(mesh);
    const stride = Math.ceil(total / PICK_MAX_TRI);
    const sampled = Math.ceil(total / stride);
    const position = new Float32Array(sampled * 9);
    const index = g.index?.array;
    let off = 0;
    for (let t = 0; t < total; t += stride) {
      for (let v = 0; v < 3; v++) {
        const vi = index ? index[t * 3 + v] : t * 3 + v;
        position[off++] = pos.getX(vi);
        position[off++] = pos.getY(vi);
        position[off++] = pos.getZ(vi);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position',
      new THREE.BufferAttribute(position.subarray(0, off), 3));
    geometry.computeBoundingSphere();
    proxy = new THREE.Mesh(geometry,
      Array.isArray(mesh.material) ? mesh.material[0] : mesh.material);
    proxy.name = mesh.name;
    proxy.userData = mesh.userData;
    proxy.matrixAutoUpdate = false;
    pickProxyCache.set(mesh, proxy);
    return proxy;
  }
  function pickTargets(roots) {
    const targets = [], sources = new Map();
    let proxyMeshes = 0, proxyTriangles = 0, exactTriangles = 0;
    for (const root of roots) {
      root.updateWorldMatrix(true, true);
      root.traverse(o => {
        if (!o.isMesh || !o.geometry?.attributes?.position) return;
        // raycast propio = desactivado a proposito (bordes, velos,
        // marcadores, cables no accesorios): nunca impacta.
        if (Object.hasOwn(o, 'raycast')) return;
        let target = o;
        // NS033 P0: el proxy muestreado (1 de cada N triangulos) deja
        // huecos en bomba/placa/GPU/RAM y el rayo atravesaba la bomba
        // hasta la placa (tooltip Placa base sobre la bomba, captura
        // Gabriel). Esas piezas van exactas; el resto sigue proxy.
        const exactPick = ['cooler', 'board', 'gpu', 'ram']
          .includes(o.userData.componentId);
        if (!exactPick && !o.isInstancedMesh && triCountOf(o) > PICK_MAX_TRI) {
          target = pickProxyFor(o);
          target.matrixWorld.copy(o.matrixWorld);
          proxyMeshes++; proxyTriangles += triCountOf(target);
        } else exactTriangles += o.isInstancedMesh
          ? triCountOf(o) * o.count : triCountOf(o);
        targets.push(target); sources.set(target, o);
      });
    }
    pickStats.proxyMeshes = proxyMeshes;
    pickStats.proxyTriangles = proxyTriangles;
    pickStats.exactTriangles = exactTriangles;
    return { targets, sources };
  }
  // NS019 ciclo136 (auditoria rendimiento P0-1): indice AABB en
  // dos fases sobre los proxies del ciclo135. intersectObjects
  // probaba los triangulos de cada cubeta cuya esfera envolvente
  // tocaba el rayo (media pieza); ahora solo se raycastean los
  // candidatos cuya AABB mundial cruza el rayo, ordenados por
  // entrada, y se para cuando la entrada del siguiente supera el
  // primer impacto decisivo (visible y no transparente): ningun
  // mesh capaz de impactar antes puede tener entrada posterior,
  // asi que oclusion y tooltip son identicos por construccion.
  const _pickBox = new THREE.Box3(), _pickPoint = new THREE.Vector3();
  function worldBoxOf(mesh) {
    if (mesh.isInstancedMesh && mesh.computeBoundingBox) {
      mesh.computeBoundingBox();
      if (mesh.boundingBox) return _pickBox.copy(mesh.boundingBox)
        .applyMatrix4(mesh.matrixWorld);
    }
    const g = mesh.geometry;
    if (!g.boundingBox) g.computeBoundingBox();
    return _pickBox.copy(g.boundingBox).applyMatrix4(mesh.matrixWorld);
  }
  function intersectPick(roots) {
    const started = performance.now();
    const { targets, sources } = pickTargets(roots);
    const ray = raycaster.ray;
    const candidates = [];
    for (const target of targets) {
      const box = worldBoxOf(sources.get(target) ?? target);
      const point = ray.intersectBox(box, _pickPoint);
      if (point) candidates.push({ target,
        entry: ray.origin.distanceTo(point) });
    }
    candidates.sort((a, b) => a.entry - b.entry);
    const hits = [];
    let decisive = Infinity, tested = 0;
    for (const { target, entry } of candidates) {
      if (entry > decisive) break;
      tested++;
      const local = [];
      target.raycast(raycaster, local);
      for (const hit of local) {
        hit.object = sources.get(hit.object) ?? hit.object;
        hits.push(hit);
        if (hit.distance < decisive && chainVisible(hit.object) &&
            !hitTransparent(hit)) decisive = hit.distance;
      }
    }
    hits.sort((a, b) => a.distance - b.distance);
    pickStats.candidates = candidates.length;
    pickStats.testedMeshes = tested;
    pickStats.lastPickMs = Math.round((performance.now() - started) * 10) / 10;
    return hits;
  }
  // Construir proxies en idle tras cambiar modelo/GLB: el primer
  // hover no paga el muestreo de 262k triangulos.
  let pickWarmScheduled = false;
  function schedulePickWarm() {
    if (pickWarmScheduled || destroyed) return;
    pickWarmScheduled = true;
    const build = () => {
      pickWarmScheduled = false;
      if (!destroyed) pickTargets([...parts.values(),
        ...(cablesObj ? [cablesObj] : [])]);
    };
    if (typeof requestIdleCallback === 'function')
      requestIdleCallback(build, { timeout: 2000 });
    else setTimeout(build, 400);
  }
  function raycastPart(event) {
    const rect = stage.getBoundingClientRect();
    const pointer = new THREE.Vector2(
      (event.clientX - rect.left) / rect.width * 2 - 1,
      -(event.clientY - rect.top) / rect.height * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    // Solo piezas: el cableado ya no es interactivo y cualquier impacto
    // sin componentId (bordes, fantasmas decorativos) se salta a la pieza
    // que haya detrás en vez de bloquear la selección. Se salta también el
    // fantasma de «caja sin elegir»: su cara frontal envolvía todo el
    // interior y se quedaba con cualquier clic en un montaje vacío.
    // Oclusión: el primer impacto opaco manda; no se selecciona lo
    // que hay tras una pieza opaca (antes find saltaba el oclusor).
    for (const item of intersectPick([...parts.values()])) {
      if (!chainVisible(item.object) || hitTransparent(item)) continue;
      if (item.object.name === 'ghost' && item.object.userData.componentId === 'case') continue;
      return item.object.userData.componentId ?? null;
    }
    return null;
  }
  // Accesorio bajo el cursor (botones/puertos/tornillos/anclajes/
  // soportes/filtros/fijaciones/racores/conectores): tooltip propio;
  // el clic sigue seleccionando la pieza madre.
  function raycastHover(event) {
    const rect = stage.getBoundingClientRect();
    const pointer = new THREE.Vector2(
      (event.clientX - rect.left) / rect.width * 2 - 1,
      -(event.clientY - rect.top) / rect.height * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    const roots = [...parts.values(), ...(cablesObj?.visible ? [cablesObj] : [])];
    for (const item of intersectPick(roots)) {
      if (!chainVisible(item.object) || hitTransparent(item)) continue;
      const o = item.object;
      if (o.userData.accessoryLabel && (prefs.cableMode === 'inspection' ||
          !['rear-panel', 'filter'].includes(o.userData.accessory)))
        return { label: o.userData.accessoryLabel, type: null };
      // Primer opaco manda: pieza bajo el cursor u oclusor sin pieza.
      return { label: null, type: o.userData.componentId ?? null };
    }
    return { label: null, type: null };
  }
  let lastHover = 0;
  function hideTooltip() { tooltip.hidden = true; stage.style.cursor = ''; }
  function hover(event) {
    if (event.pointerType !== 'mouse') return;
    const now = performance.now(); if (now - lastHover < 70) return; lastHover = now;
    // Un solo raycast por hover (antes accesorio + pieza = doble coste).
    const { label: accessoryLabel, type } = raycastHover(event);
    if (!accessoryLabel && !type) { hideTooltip(); return; }
    const rect = stage.getBoundingClientRect();
    tooltip.textContent = accessoryLabel ??
      (BUILDER3D_LABELS[type] + (model?.parts[type] ? ': ' + model.parts[type].label : ' · sin elegir'));
    tooltip.hidden = false;
    // Acotar al escenario: junto al borde derecho/abajo el tooltip se
    // cortaba (overflow hidden), justo donde suelen estar GPU y fuente.
    const tw = tooltip.offsetWidth || 220, th = tooltip.offsetHeight || 36;
    const tx = Math.max(4, Math.min(event.clientX - rect.left + 14, rect.width - tw - 4));
    const ty = Math.max(4, Math.min(event.clientY - rect.top + 14, rect.height - th - 4));
    tooltip.style.transform = `translate(${tx}px,${ty}px)`;
    stage.style.cursor = 'pointer';
  }
  stage.addEventListener('pointerdown', event => {
    if (event.target.closest('.b3d-label-chip')) return;
    // Captura segura: en Safari iOS setPointerCapture puede lanzar si el
    // puntero ya no está activo; sin captura el gesto sigue por los
    // listeners del escenario gracias a touch-action:none.
    try { stage.setPointerCapture(event.pointerId); } catch { /* sin captura */ }
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    moved = pointers.size > 1 ? 5 : 0;
    // NS024 C3 (ABS-013): inicializar la línea base del pellizco EN
    // este mismo pointerdown. Ponerla a cero (NS023) hacía que el
    // primer pointermove comparase contra una posición ya alterada
    // y un pan paralelo de dos dedos se convirtiera en zoom
    // (radio 0,410188→0,424206 medido). Con tres contactos el gesto
    // se congela (pointermove no actúa) y al volver a dos se
    // recalibra en endPointer.
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      lastPinch = Math.hypot(a.x - b.x, a.y - b.y);
      lastCentroid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    }
    camTween = null; lastInteract = performance.now(); hideTooltip(); hint.classList.add('b3d-hint-done');
  }, { signal });
  // Safari iOS: aunque el canvas declara touch-action:none, el navegador
  // puede quedarse el gesto para scroll/zoom de página y cortar el
  // movimiento con pointercancel. Bloquear el comportamiento por defecto
  // SOLO mientras hay dedos sobre el escenario; fuera del canvas el
  // scroll de la página no se toca.
  stage.addEventListener('touchmove', event => {
    if (pointers.size) event.preventDefault();
  }, { passive: false, signal });
  for (const type of ['gesturestart', 'gesturechange'])
    stage.addEventListener(type, event => event.preventDefault(), { passive: false, signal });
  stage.addEventListener('pointermove', event => {
    if (!pointers.has(event.pointerId)) { hover(event); return; }
    const prev = pointers.get(event.pointerId);
    const dx = event.clientX - prev.x, dy = event.clientY - prev.y;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    moved += Math.abs(dx) + Math.abs(dy);
    lastInteract = performance.now();
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()], distance = Math.hypot(a.x - b.x, a.y - b.y);
      const centroid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      if (lastPinch && distance > 1) spherical.radius = THREE.MathUtils.clamp(spherical.radius * lastPinch / distance, .3, 2.1);
      if (lastCentroid) {
        const scale = spherical.radius * 2 * Math.tan(perspCamera.fov * Math.PI / 360) / stage.clientHeight;
        pan.add(new THREE.Vector3(-(centroid.x - lastCentroid.x), centroid.y - lastCentroid.y, 0)
          .applyQuaternion(camera.quaternion).multiplyScalar(scale));
      }
      lastPinch = distance; lastCentroid = centroid;
    } else if (pointers.size > 2) {
      // Tres contactos: congelar cámara hasta volver a dos.
    } else if (event.shiftKey || (event.buttons & 2)) {
      // Pan con botón derecho: en pointermove `button` vale -1; el estado
      // real está en el bitmask `buttons` (2 = derecho). Bug de Fase 1.
      const scale = spherical.radius * 2 * Math.tan(perspCamera.fov * Math.PI / 360) / stage.clientHeight;
      pan.add(new THREE.Vector3(-dx, dy, 0).applyQuaternion(camera.quaternion).multiplyScalar(scale));
    } else {
      spherical.theta -= dx * .008;
      spherical.phi = THREE.MathUtils.clamp(spherical.phi - dy * .008, .08, Math.PI - .08);
    }
    applyCamera();
  }, { signal });
  const endPointer = event => {
    if (!pointers.has(event.pointerId)) return;
    const wasDrag = moved >= 5;
    pointers.delete(event.pointerId);
    if (pointers.size === 2) {
      // Vuelta de tres a dos contactos: recalibrar la línea base con
      // las posiciones actuales para que el gesto reanude sin salto.
      const [a, b] = [...pointers.values()];
      lastPinch = Math.hypot(a.x - b.x, a.y - b.y);
      lastCentroid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    } else { lastPinch = 0; lastCentroid = null; }
    try { stage.releasePointerCapture(event.pointerId); } catch { /* ya liberado */ }
    // Al levantar un dedo del pellizco, el restante continúa sin salto:
    // su referencia ya es la última posición registrada.
    if (pointers.size === 1) moved = Math.max(moved, 5);
    if (!wasDrag && event.type === 'pointerup' && event.button === 0) select(raycastPart(event));
  };
  stage.addEventListener('pointerup', endPointer, { signal });
  stage.addEventListener('pointercancel', endPointer, { signal });
  stage.addEventListener('lostpointercapture', endPointer, { signal });
  stage.addEventListener('pointerleave', hideTooltip, { signal });
  stage.addEventListener('wheel', event => {
    event.preventDefault(); camTween = null; lastInteract = performance.now();
    spherical.radius = THREE.MathUtils.clamp(spherical.radius * Math.exp(THREE.MathUtils.clamp(event.deltaY * (event.deltaMode ? .026 : .001), -.18, .18)), .3, 2.1);
    applyCamera();
  }, { passive: false, signal });
  stage.addEventListener('contextmenu', event => event.preventDefault(), { signal });
  stage.addEventListener('keydown', event => {
    if (event.target !== stage) return;
    const keyName = event.key.toLowerCase();
    if (event.key === 'ArrowLeft') spherical.theta += .12;
    else if (event.key === 'ArrowRight') spherical.theta -= .12;
    else if (event.key === 'ArrowUp') spherical.phi = Math.max(.08, spherical.phi - .1);
    else if (event.key === 'ArrowDown') spherical.phi = Math.min(Math.PI - .08, spherical.phi + .1);
    else if (event.key === '+' || event.key === '=') spherical.radius = Math.max(.45, spherical.radius * .9);
    else if (event.key === '-') spherical.radius = Math.min(2.1, spherical.radius * 1.1);
    else if (keyName === 'r') { resetView(); return; }
    else if (keyName === 'g') { setGlass(!panelVisible()); return; }
    else if (keyName === 'e') { setExploded(prefs.exploded > .5 ? 0 : 1); return; }
    else if (keyName === 'l') { setLabels(!prefs.labels); return; }
    else if (keyName === 'm') { setMeasures(!prefs.measures); return; }
    else if (keyName === 'o') { setProjection(projection === 'ortho' ? 'perspective' : 'ortho'); return; }
    else return;
    event.preventDefault(); camTween = null; lastInteract = performance.now(); applyCamera();
  }, { signal });

  const intersectionObserver = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting; dirty = true;
  });
  intersectionObserver.observe(stage);
  document.addEventListener('visibilitychange', () => { dirty = true; }, { signal });

  /* ---------- Bucle de render bajo demanda ---------- */
  let raf = 0, lastFrame = performance.now(), lastRender = 0, firstFrame = true;
  let renderMsEma = 0; // NS022: presupuesto de frame adaptativo
  function animate() {
    if (destroyed) return;
    raf = requestAnimationFrame(animate);
    if (!visible || document.hidden || lost) {
      // Sin render no hay FPS que medir: al volver, la ventana de
      // medición arranca de cero para no degradar la calidad
      // automática con un FPS artificialmente bajo.
      lastFrame = lastFps = performance.now(); frames = 0;
      return;
    }
    const now = performance.now(), dt = Math.min((now - lastFrame) / 1000, .05); lastFrame = now;
    let animating = false;
    if (camTween) {
      const t = camTween.dur ? Math.min(1, (now - camTween.start) / camTween.dur) : 1, k = easeInOut(t);
      spherical.theta = camTween.from.theta + camTween.dTheta * k;
      spherical.phi = camTween.from.phi + (camTween.toPhi - camTween.from.phi) * k;
      spherical.radius = camTween.from.radius + (camTween.toRadius - camTween.from.radius) * k;
      target.lerpVectors(camTween.from.target, camTween.toTarget, k);
      pan.copy(camTween.from.pan).multiplyScalar(1 - k);
      if (t >= 1) camTween = null;
      applyCamera(); animating = true;
    }
    if (prefs.autoRotate && !pointers.size && !camTween && now - lastInteract > 1600) {
      spherical.theta -= dt * .4; applyCamera(); animating = true;
    }
    if (Math.abs(explodeTarget - explode) > .0005) {
      explode += (explodeTarget - explode) * Math.min(1, dt * 5.2);
      if (Math.abs(explodeTarget - explode) <= .0005) explode = explodeTarget;
      animating = true;
    }
    if (assemblyStart) animating = true;
    if (entering.size || leaving.size || animating) {
      layoutParts(now); animating = true;
      if (entering.size || leaving.size || assemblyStart || Math.abs(explodeTarget - explode) > .0005)
        renderer.shadowMap.needsUpdate = true;
    }
    // Giro visual independiente del framerate: velocidad por componente
    // con aceleración/desaceleración progresiva. Las RPM reales
    // (~1200) aliasarían; 10-18 rad/s se lee fluido sin estrobo.
    for (const rotor of rotors) {
      const target = reducedMotion ? 0 : (rotor.userData.targetRadS ?? 14);
      const current = rotor.userData.currentRadS ?? 0;
      const next = current + (target - current) * Math.min(1, dt * 1.6);
      rotor.userData.currentRadS = next;
      rotor.rotation.z += dt * next * (rotor.userData.spinSign ??
        (rotor.userData.fanType === 'reverse' ? 1 : -1));
      if (rotor.userData.rotorKey) rotorState.set(rotor.userData.rotorKey,
        { phase: rotor.rotation.z, currentRadS: next });
    }
    if (prefs.rgb && prefs.accessories.powerOn) {
      const brightness = prefs.rgbBrightness ?? 1;
      const wave = prefs.rgbMode === 'breathing' && !reducedMotion
        ? .55 + .45 * Math.sin(now / 1400) : 1;
      for (const material of rgbMaterials) {
        if (prefs.rgbZones[material.userData.rgbZone] === false) continue;
        if (prefs.rgbMode === 'static' || reducedMotion) material.color.set(prefs.rgbColor);
        else material.color.setHSL((now / 9000) % 1, .9, .62);
        material.color.multiplyScalar(Math.max(0, brightness * wave));
        if (material.emissive) material.emissive.copy(material.color);
      }
    }
    if (helper && selectedObj && (dirty || animating)) {
      // NS031 esquinas estáticas: se reconstruyen al seleccionar.
      const op = reducedMotion ? .85 : .78 + .12 * Math.sin(now / 420);
      helper.children.forEach(h => { h.material.opacity = op; });
    }
    // Bajo demanda: sin interacción ni animaciones, los ventiladores bastan
    // a ~30 fps; cualquier cambio (dirty/animating) renderiza al instante.
    const spinning = rotors.some(r => Math.abs(r.userData.currentRadS ?? 0) > .05);
    // NS019 ciclo9: perfil parado + RGB estático no renderiza en
    // continuo; solo giro real o RGB animado (arcoíris/respiración).
    const rgbAnimated = prefs.rgb && prefs.accessories.powerOn &&
      prefs.rgbMode !== 'static';
    // NS022: en WebGL por software el giro/RGB no fuerza render
    // continuo (cada frame es una long task de cientos de ms); la
    // fase avanza y se ve al interactuar. En GPU real, sin cambio.
    const continuous = !reducedMotion && !softwareGL && (spinning || rgbAnimated);
    const idleMs = softwareGL ? 80 : ['ultra', 'alta'].includes(effectiveQuality()) ? 16 : 32;
    // NS022: si un frame cuesta >34 ms (móvil emulado/WebGL software),
    // el giro continuo baja su cadencia en vez de saturar el hilo
    // principal (TBT); interacción/dirty renderiza al instante y en
    // hardware capaz (frame <34 ms) no cambia nada. Tras 15 s sin
    // interacción en equipo lento el giro se pausa (ahorro real) y
    // se reanuda al tocar/teclear/volver a la pestaña.
    const slowDevice = softwareGL || renderMsEma > 50;
    const idlePaused = slowDevice && !dirty && !animating &&
      now - Math.max(lastInteract, createdAt) > 15000;
    const budgetMs = renderMsEma > 34
      ? Math.min(500, Math.max(idleMs, renderMsEma * 2.5)) : idleMs;
    // NS022: durante la carga GLB inicial, agrupar renders de
    // sustitución (máx. ~1,4/s) en vez de renderizar por pieza.
    const loadThrottle = !firstFrame && glbPending.size > 0 &&
      !animating && now - lastInteract > 1000 && now - lastRender < 700;
    const idleSpin = idlePaused || loadThrottle ||
      (!dirty && !animating && now - lastRender < budgetMs);
    if (!contextLost && !lost && (dirty || animating || continuous) && !idleSpin) {
      const renderStart = performance.now();
      renderer.render(scene, camera); dirty = false; frames++; renderCount++; lastRender = now;
      const renderMs = performance.now() - renderStart;
      renderMsEma = renderMsEma ? renderMsEma * .7 + renderMs * .3 : renderMs;
      frameTimes.push(renderMs);
      if (frameTimes.length > 240) frameTimes.shift();
      if (firstRenderMs === null) firstRenderMs = now - createdAt;
      updateLabels();
      if (firstFrame) { firstFrame = false; loading.remove(); }
    }
    if (now - lastFps > 1000) {
      fps = frames * 1000 / (now - lastFps); frames = 0; lastFps = now;
      if (prefs.quality === 'auto' && (animating || pointers.size || continuous) && fps > 0) {
        // Resolución dinámica primero (barata); nivel de calidad después,
        // con histéresis y enfriamiento para no oscilar ni reconstruir en bucle.
        if (fps < 28 && qualityFactor > (softwareGL ? .5 : .68)) { qualityFactor = Math.max(softwareGL ? .5 : .68, qualityFactor - .12); resize(); }
        else if (fps > 55 && qualityFactor < (softwareGL ? .75 : 1)) {
          qualityFactor = Math.min(softwareGL ? .75 : 1, qualityFactor + .1); resize();
        }
        if (now > autoCooldownUntil && (fps < 24 || fps > 58)) {
          const next = nextAutoQuality(autoLevel, fps, {
            mobile: stage.clientWidth < 600, software: softwareGL });
          if (next !== autoLevel) {
            autoLevel = next; autoCooldownUntil = now + 6000;
            // setQuality ya reconstruye si cambia detalle/LOD; una segunda
            // llamada duplicaba la reconstrucción completa de la escena.
            setQuality('auto');
          }
        }
      }
      metrics.textContent = `${fps.toFixed(0)} FPS · ` +
        `${renderer.info.render.triangles.toLocaleString('es-ES')} triángulos · ` +
        `${renderer.info.render.calls} draw calls · resolución ${(qualityFactor * 100).toFixed(0)} %` +
        ` · calidad ${effectiveQuality()}${softwareGL ? ' · WebGL por software' : ''}`;
    }
  }

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    clearTimeout(cableRebuildTimer); cableRebuildTimer = 0;
    cancelAnimationFrame(raf);
    // Salir de pantalla completa/inmersivo: si no, el panel destruido
    // quedaba fijo a pantalla completa (inmersivo iPhone: clase
    // .b3d-immersive tapando la página y heredada al reabrir; fullscreen
    // real: panel vacío en pantalla completa). Solo se sale si el
    // elemento en fullscreen es el nuestro, no uno ajeno de la página.
    fullscreenTarget.classList.remove('b3d-immersive');
    if (document.fullscreenElement === fullscreenTarget) {
      try { document.exitFullscreen()?.catch(() => {}); } catch { /* ya fuera */ }
    }
    abort.abort();
    for (const request of glbRequests.values()) request.abort();
    glbRequests.clear();
    resizeObserver.disconnect();
    intersectionObserver.disconnect();
    clearHighlight();
    for (const type of [...leaving.keys()]) finishLeaving(type);
    for (const obj of parts.values()) disposeObject(obj);
    parts.clear();
    if (cablesObj) { disposeObject(cablesObj); cablesObj = null; }
    for (const child of [...measureGroup.children]) disposeObject(child);
    if (measureResources) {
      measureResources.lineGeometry.dispose();
      measureResources.tickGeometry.dispose();
      for (const material of measureResources.materials.values()) material.dispose();
      measureResources = null;
    }
    scene.remove(pc, measureGroup);
    disposeObject(scene);
    studio?.dispose(); key.shadow.dispose();
    disposeShared(); clearGlbCache();
    renderer.dispose();
    renderer.forceContextLoss?.();
    renderer.domElement.remove();
    container.replaceChildren();
  }

  // Preferencias iniciales sin notificar (ya vienen del llamador).
  setGlass(prefs.glass); setLabels(prefs.labels); setAutoRotate(prefs.autoRotate);
  setRgb(prefs.rgb); setExploded(prefs.exploded, false);
  setBackdrop(prefs.backdrop); setLighting(prefs.lighting);
  explode = explodeTarget;
  if (prefs.measures) syncToggle('measures', true);
  syncToggle('connectionPoints', prefs.connectionPoints);
  syncToggle('panels', !prefs.panels);
  if (prefs.cinematic) setCinematic(true);
  setAccessories(prefs.accessories);
  if (prefs.quality !== 'auto') setQuality(prefs.quality);
  viewButtons.perspective.classList.add('active');
  if (options.model) setModel(options.model, { animate: false });
  if (options.view && options.view !== 'perspective') setView(options.view);
  animate();

  return {
    setModel, select, setView, resetView, zoomStep, panStep, setIsolated, setGlass, setLabels, setHighlight, setMeasures,
    setAutoRotate, setExploded, setRgb, setRgbStyle, setFanProfile, setBackdrop, setLighting,
    setQuality, setCableMode, setCableStyle, setCableIsolation, setConnectionPoints,
    setPanels, setCinematic, setAccessories, setProjection, exportImage, exportDiagnostic, diagnosticData, playAssembly, destroy,
    // NS019 ciclo138 (auditoria rendimiento P1-3): getters ligeros
    // para el sync de Studio. Antes cada sync pagaba un
    // diagnosticData completo (traverses de componentes/ventiladores/
    // accesorios) para leer solo parts y wiring; getState completo
    // queda intacto para tests/debug.
    getWiring: () => ({ routes: cablesObj?.userData.routeCount,
      omitted: cablesObj?.userData.omitted, visible: cablesObj?.visible,
      mode: prefs.cableMode, routeStyles: cablesObj?.userData.routes,
      rebuilds: cableRebuildCount, skippedRebuilds: cableRebuildSkipped,
      connectionMarkers: cablesObj?.userData.connectionMarkers ?? 0 }),
    getParts: () => model
      ? Object.fromEntries(Object.entries(model.parts).map(([k, v]) => [k, v?.id ?? null]))
      : {},
    getFans: () => fanDiagnostics(),
    // NS019 ciclo130: un solo snapshot de diagnostico por getState.
    // Antes diagnosticData() ya calculaba components/fans/accessories/
    // glbCache recorriendo la escena y getState los recalculaba otra
    // vez; con los x5 getState de cada sync de Studio eran ~10
    // recorridos completos por cambio de pieza.
    getState: () => { const diagnostic = diagnosticData(); return {
      fps, calls: renderer.info.render.calls, drawCalls: renderer.info.render.calls,
      contextLost, triangles: renderer.info.render.triangles,
      wiring: { routes: cablesObj?.userData.routeCount, omitted: cablesObj?.userData.omitted,
        visible: cablesObj?.visible, mode: prefs.cableMode, routeStyles: cablesObj?.userData.routes },
      diagnostic,
      glb: Object.fromEntries([...parts].map(([type, obj]) => [type, obj.userData.glb
        ? { assets: obj.userData.assets, fidelity: obj.userData.fidelity } : null])),
      components: diagnostic.components, fans: diagnostic.fans,
      glbCache: diagnostic.glbCache, glbRejections: diagnostic.glbRejections,
      glbPending: diagnostic.glbPending, lod: diagnostic.lod,
      memory: diagnostic.memory,
      accessories: diagnostic.accessories,
      selected: selectedType,
      present: model ? [...model.present] : [],
      missing: model ? [...model.missing] : [],
      prefs: { ...prefs }, exploded: explode,
      entering: entering.size, leaving: leaving.size,
      camera: { theta: spherical.theta, phi: spherical.phi, radius: spherical.radius, projection, view: currentView },
      softwareGL, destroyed, lost, visible, qualityFactor, renderMsEma: Math.round(renderMsEma), effectiveQuality: effectiveQuality(), assembling: Boolean(assemblyStart),
      mode: rightsContext.mode, territory: rightsContext.territory,
      officialAssets: commercial ? Object.keys(official).length : null,
    }; },
    // Solo para tests/depuración local; no es API del configurador.
    _internals: { renderer, scene, get camera() { return camera; }, parts, stage },
  };
}
