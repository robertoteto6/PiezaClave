// NS014 · PiezaClave 3D Studio: aplicación independiente sobre el
// motor del laboratorio (viewer.js). Responsabilidades separadas:
// catálogo (catalog.js) · estado (state.js) · interfaz (este archivo)
// · renderizado/compatibilidad/derechos (motor existente, intacto).
//
// Sin jerga interna en la interfaz normal; el diagnóstico sigue en
// ?debug=1. Sin precios inventados: el presupuesto dice «sin datos
// comerciales» hasta que el proveedor real traiga ofertas.
import { selectionToModel } from '../adapter.js';
import { CHASSIS_PROFILES, checkChassisFit } from '../models.js';
import { experimentalCatalog, STUDIO_TEMPLATES, LEGACY_PRESETS,
  searchParts, facetsFor, FACET_DEFS, assessCandidate, COOLING_SUBCATEGORIES,
  CUSTOM_LOOP_SLOTS, coolingTypeOf, specLabel, specValue, tagLabel,
  isProPart } from './catalog.js';
import { createStudioState, WORKSPACES,
  shareHref, stateFromShareHref, viewerPrefsToStudio,
  saveLocal, loadLocal, clearancesFor, listBuilds, saveNamedBuild,
  loadNamedBuild, duplicateBuild, renameBuild, deleteBuild,
  exportBuildJson, importBuildJson, completeness, STUDIO_LIBRARY_LIMIT,
  listAestheticPresets, saveAestheticPreset, loadAestheticPreset,
  deleteAestheticPreset } from './state.js';
import { LIGHTING_PROFILES, modelDiagnosticSummary } from './inspection.js';
import { createCatalogSelector } from './catalog-selector.js';
import { createCentralCatalogLoader, CENTRAL_CATEGORIES }
  from './catalog-loader.js';
import { representationFor, centralProductToPart, createOverlayCatalog,
  registryDiagnostics } from './catalog-representation.js';

const el = (tag, cls, text) => {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text != null) node.textContent = text;
  return node;
};
const button = (cls, text, label) => {
  const node = el('button', cls, text);
  node.type = 'button';
  if (label) node.setAttribute('aria-label', label);
  return node;
};


// NS017 · Iconografía vectorial propia y coherente (trazo 1.6).
const ICON_PATHS = {
  cpu: '<rect x="7" y="7" width="10" height="10" rx="1"/><path d="M10 2v3M14 2v3M10 19v3M14 19v3M2 10h3M2 14h3M19 10h3M19 14h3"/>',
  gpu: '<rect x="2" y="7" width="20" height="9" rx="1"/><circle cx="8" cy="11.5" r="2.6"/><circle cx="16" cy="11.5" r="2.6"/><path d="M5 16v3M19 16v3"/>',
  board: '<rect x="3" y="3" width="18" height="18" rx="1"/><path d="M7 7h4v4H7zM14 7h3M14 11h3M7 16h10"/>',
  ram: '<rect x="3" y="8" width="18" height="7" rx="1"/><path d="M7 8v7M11 8v7M15 8v7M6 15v3M10 15v3M14 15v3M18 15v3"/>',
  ssd: '<rect x="3" y="9" width="18" height="6" rx="1"/><path d="M7 12h6M17 12h.01"/>',
  psu: '<rect x="3" y="6" width="18" height="12" rx="1"/><path d="M13 8l-3 4h3l-2 4"/>',
  case: '<rect x="6" y="2" width="12" height="20" rx="1"/><path d="M6 7h12M15 18h.01"/>',
  cooler: '<path d="M12 3v18M5 7l14 10M19 7L5 17"/><circle cx="12" cy="12" r="2"/>',
  fans: '<circle cx="12" cy="12" r="2"/><path d="M12 10c0-3 1-6 4-7 1 3-1 6-4 7zM14 12c3 0 6 1 7 4-3 1-6-1-7-4zM12 14c0 3-1 6-4 7-1-3 1-6 4-7zM10 12c-3 0-6-1-7-4 3-1 6 1 7 4z"/>',
};
const iconSvg = type => '<svg viewBox="0 0 24 24" aria-hidden="true">' +
  (ICON_PATHS[type] ?? ICON_PATHS.board) + '</svg>';

export function mountStudio(root, options = {}) {
  // NS029 · Overlay: las piezas del catálogo central elegidas se
  // registran sobre el proveedor de ejemplo para que el store las
  // acepte; el base sigue intacto (plantillas/fallback).
  const catalog = createOverlayCatalog(options.catalog ?? experimentalCatalog);
  const params = new URLSearchParams(location.search);
  const legacy = LEGACY_PRESETS[params.get('preset')];
  const saved = loadLocal(localStorage, catalog);
  // NS030/NS014: apertura desde enlace compartido (?build= completo
  // o calidad/cableado heredados sobre el guardado local).
  const initial = stateFromShareHref(location.href, catalog, legacy
    ? { selection: STUDIO_TEMPLATES[legacy].selection,
        prefs: { quality: STUDIO_TEMPLATES[legacy].quality }, template: legacy }
    : saved);
  const store = createStudioState({ catalog,
    selection: initial?.selection, prefs: initial?.prefs });
  if (initial?.template && STUDIO_TEMPLATES[initial.template]) {
    store.applyTemplate(initial.template, { selection: null });
  }
  // NS029 addendum A · Selector del catálogo central: carga
  // diferida por categoría con loader inyectado
  // (options.catalogLoader); sin loader o si falla, fallback
  // honesto a las piezas de ejemplo. La selección sigue viviendo
  // solo en el store; el selector no guarda copia.
  // Loader real por defecto: chunks `real-*-data.js` del mismo
  // origen (catálogo de Roberto). Solo si falla se cae al ejemplo,
  // y el picker lo avisa. options.catalogLoader lo sustituye
  // (tests/laboratorio); `false` lo desactiva explícitamente.
  const centralLoader = options.catalogLoader === false ? null
    : (options.catalogLoader ?? options.centralCatalogLoader ??
      createCentralCatalogLoader().loadCategory);
  const catalogSelector = createCatalogSelector({
    loadCategory: centralLoader,
    store, fallbackCatalog: catalog });
  let centralPicker = null; // { type, source, notice, total }
  let selectedType = initial?.view?.selected ?? 'gpu';
  // NS019 ciclo9: listeners globales con señal; destroy() los retira
  // y remontar Studio no duplica atajos ni arrastres.
  const abort = new AbortController();
  const { signal } = abort;
  let viewer = null;
  let pickerType = null;

  root.replaceChildren();
  root.classList.add('studio');

  /* ---------- Cabecera ---------- */
  const header = el('header', 'studio-top');
  const brand = el('a', 'studio-brand');
  brand.href = '/'; brand.setAttribute('aria-label', 'PiezaClave, inicio');
  const logo = el('img'); logo.src = '/logo.svg?v=real2'; logo.alt = '';
  logo.width = 38; logo.height = 38;
  logo.addEventListener('error', () => logo.remove());
  const word = el('span', 'studio-word', 'PIEZA');
  word.append(el('b', '', 'CLAVE'));
  const title = el('span', 'studio-title', '3D Studio');
  brand.append(logo, word, title);
  const badge = el('span', 'studio-badge',
    'Experimental · representación ilustrativa');
  const topActions = el('div', 'studio-top-actions');
  // NS019 top UI · Cabecera mínima: deshacer/rehacer como iconos,
  // Guardar como única acción primaria y el resto agrupado en el
  // menú de desbordamiento (antes 7 botones en línea). Ninguna
  // función se pierde; cada icono lleva aria-label y title.
  const undoBtn = button('studio-btn studio-btn-icon', '↩', 'Deshacer');
  undoBtn.dataset.action = 'undo';
  undoBtn.title = 'Deshacer';
  const redoBtn = button('studio-btn studio-btn-icon', '↪', 'Rehacer');
  redoBtn.dataset.action = 'redo';
  redoBtn.title = 'Rehacer';
  const shareBtn = button('studio-btn', 'Compartir enlace');
  shareBtn.dataset.action = 'share';
  const saveBtn = button('studio-btn studio-btn-primary', 'Guardar');
  saveBtn.dataset.action = 'save';
  const restoreBtn = button('studio-btn', 'Restaurar');
  restoreBtn.dataset.action = 'restore';
  const resetUiBtn = button('studio-btn studio-btn-ghost', 'Restablecer interfaz');
  resetUiBtn.dataset.action = 'reset-ui';
  const tutorialBtn = button('studio-btn studio-btn-ghost', 'Ayuda');
  tutorialBtn.dataset.action = 'tutorial';
  const topMenu = el('div', 'studio-top-menu');
  topMenu.append(shareBtn, restoreBtn, resetUiBtn, tutorialBtn);
  const topMenuBtn = button('studio-btn studio-top-menu-btn', '···',
    'Más acciones');
  topMenuBtn.dataset.action = 'top-menu';
  topMenuBtn.title = 'Más acciones';
  topMenuBtn.setAttribute('aria-haspopup', 'true');
  topMenuBtn.setAttribute('aria-expanded', 'false');
  const closeTopMenu = () => {
    topMenu.classList.remove('open');
    topMenuBtn.setAttribute('aria-expanded', 'false');
  };
  topMenuBtn.addEventListener('click', () => {
    const open = topMenu.classList.toggle('open');
    topMenuBtn.setAttribute('aria-expanded', String(open));
  });
  topMenu.addEventListener('click', closeTopMenu);
  document.addEventListener('click', event => {
    if (topMenu.classList.contains('open') &&
        !topActions.contains(event.target)) closeTopMenu();
  }, { signal });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && topMenu.classList.contains('open')) {
      closeTopMenu();
      topMenuBtn.focus();
    }
  }, { signal });
  topActions.append(undoBtn, redoBtn, saveBtn, topMenuBtn, topMenu);
  header.append(brand, badge, topActions);

  /* ---------- Espacios de trabajo ---------- */
  const tabs = el('nav', 'studio-tabs');
  tabs.setAttribute('role', 'tablist');
  tabs.setAttribute('aria-label', 'Espacios de trabajo');
  const tabButtons = {};
  for (const ws of WORKSPACES) {
    const tab = button('studio-tab', ws.label);
    tab.dataset.workspace = ws.id;
    tab.title = ws.label;
    tab.setAttribute('role', 'tab');
    tab.addEventListener('click', () => setWorkspace(ws.id));
    tabButtons[ws.id] = tab;
    tabs.append(tab);
  }
  tabs.addEventListener('keydown', event => {
    if (!['ArrowRight', 'ArrowLeft'].includes(event.key)) return;
    const ids = WORKSPACES.map(w => w.id);
    const current = ids.indexOf(store.get().prefs.workspace);
    const next = ids[(current + (event.key === 'ArrowRight' ? 1 : -1) + ids.length) % ids.length];
    setWorkspace(next);
    tabButtons[next].focus();
  });
  // NS019 top UI · Los espacios viven en la propia cabecera (una
  // sola fila en escritorio; segunda fila compacta en móvil) en
  // vez de ocupar una banda completa bajo ella.
  header.insertBefore(tabs, topActions);

  /* ---------- Estructura principal ---------- */
  const main = el('main', 'studio-main');
  const left = el('aside', 'studio-left');
  left.setAttribute('aria-label', 'Panel de trabajo');
  const center = el('section', 'studio-center');
  center.setAttribute('aria-label', 'Visor 3D');
  const right = el('aside', 'studio-right');
  right.setAttribute('aria-label', 'Pieza seleccionada');
  const collapseLeft = button('studio-collapse', '‹', 'Plegar panel de componentes');
  const collapseRight = button('studio-collapse', '›', 'Plegar ficha de la pieza');
  main.append(left, center, right);

  const status = el('p', 'studio-status');
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');

  const bottom = el('footer', 'studio-bottom');
  const sheetToggle = button('studio-sheet-toggle', 'Componentes y opciones');
  sheetToggle.dataset.action = 'sheet-toggle';
  sheetToggle.setAttribute('aria-expanded', 'false');
  // NS019 ciclo131: hojas moviles inertes con un unico mutador.
  // Antes se ocultaban solo con translateY: cerradas seguian en el
  // orden de tabulacion y en el arbol de accesibilidad, y los 7
  // sitios que tocaban las clases desincronizaban aria/texto.
  left.id = 'studio-sheet'; right.id = 'studio-context';
  sheetToggle.setAttribute('aria-controls', 'studio-sheet studio-context');
  const sheetMq = matchMedia('(max-width: 860px)');
  const sheetOpen = () => document.body.classList.contains('studio-sheet-open');
  const contextOpen = () => document.body.classList.contains('studio-context-open');
  function syncSheets({ focusToggle = false } = {}) {
    const mobile = sheetMq.matches;
    // Foco fuera antes de inert: si no, cae a body y se pierde.
    if (focusToggle && document.activeElement?.closest?.('.studio-left,.studio-right'))
      sheetToggle.focus();
    left.inert = mobile && !sheetOpen();
    right.inert = mobile && !contextOpen();
    const anyOpen = mobile && (sheetOpen() || contextOpen());
    sheetToggle.setAttribute('aria-expanded', String(anyOpen));
    sheetToggle.textContent = anyOpen ? 'Cerrar panel' : 'Componentes y opciones';
  }
  // which: 'sheet' | 'context' | null (cerrar todo). Exclusion mutua:
  // ambas abiertas se apilaban y Cerrar cerraba la que no se veia.
  function setSheet(which, open = true) {
    document.body.classList.toggle('studio-sheet-open', which === 'sheet' && open);
    document.body.classList.toggle('studio-context-open', which === 'context' && open);
    syncSheets({ focusToggle: !open });
  }
  sheetMq.addEventListener('change', () => {
    if (!sheetMq.matches) setSheet(null, false); // escritorio: nunca inert
    else {
      // Colapsar en escritorio dejaba display:none con mas
      // especificidad que la hoja movil: boton muerto al bajar.
      root.classList.remove('studio-left-collapsed', 'studio-right-collapsed');
      collapseLeft.textContent = '‹'; collapseRight.textContent = '›';
      collapseLeft.setAttribute('aria-expanded', 'true');
      collapseRight.setAttribute('aria-expanded', 'true');
      syncSheets();
    }
  }, { signal });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || pickerType || !sheetMq.matches) return;
    if (sheetOpen() || contextOpen()) setSheet(null, false);
  }, { signal });
  syncSheets();

  root.append(header, main, bottom, sheetToggle, status);

  /* ---------- Visor ---------- */
  const mount = el('div', 'studio-mount');
  mount.id = 'mount';
  const viewBar = el('div', 'studio-viewbar');
  viewBar.setAttribute('role', 'group');
  viewBar.setAttribute('aria-label', 'Acciones del modelo');
  // NS019 top UI · Sobre el visor solo queda la píldora de vistas;
  // Centrar/Aislar viven en esta barra de acciones en todos los
  // anchos (antes bloque 3×3 tapando el modelo). Etiquetas cortas
  // con el nombre completo en aria-label/title.
  let isolated = false;
  const centerProxy = button('studio-btn studio-btn-small',
    'Centrar', 'Centrar montaje');
  centerProxy.dataset.action = 'center-build-mobile';
  centerProxy.title = 'Centrar montaje';
  centerProxy.addEventListener('click', () => {
    for (const other of cube.querySelectorAll('[data-view]')) {
      const on = other.dataset.view === 'perspective';
      other.classList.toggle('active', on);
      other.setAttribute('aria-pressed', String(on));
    }
    viewer?.setView('perspective');
  });
  const isolateProxy = button('studio-btn studio-btn-small',
    'Aislar', 'Aislar pieza seleccionada');
  isolateProxy.dataset.action = 'isolate-mobile';
  isolateProxy.title = 'Aislar pieza seleccionada';
  isolateProxy.setAttribute('aria-pressed', 'false');
  isolateProxy.addEventListener('click', () => {
    isolated = !isolated;
    isolateProxy.setAttribute('aria-pressed', String(isolated));
    isolateProxy.textContent = isolated ? 'Mostrar todo' : 'Aislar';
    viewer?.setIsolated(isolated ? selectedType : null);
  });
  const assemblyBtn = button('studio-btn studio-btn-small', 'Ensamblaje',
    'Ver ensamblaje');
  assemblyBtn.title = 'Ver ensamblaje';
  assemblyBtn.addEventListener('click', () => viewer?.playAssembly());
  const exportBtn = button('studio-btn studio-btn-small', 'Exportar',
    'Exportar imagen');
  exportBtn.title = 'Exportar imagen';
  exportBtn.addEventListener('click', () => viewer?.exportImage());
  // NS030: diagnóstico accesible también en Studio escritorio (antes
  // solo en el visor clásico); mismo JSON sin información privada.
  const diagExportBtn = button('studio-btn studio-btn-small', 'Diagnóstico',
    'Exportar diagnóstico JSON del montaje y el cableado');
  diagExportBtn.dataset.action = 'export-diagnostic';
  diagExportBtn.title = 'Exportar diagnóstico JSON';
  diagExportBtn.addEventListener('click', () => viewer?.exportDiagnostic?.());
  const fsBtn = button('studio-btn studio-btn-small', 'Pantalla completa');
  fsBtn.addEventListener('click', async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else if (document.fullscreenEnabled) await center.requestFullscreen();
      else center.classList.toggle('b3d-immersive');
    } catch { center.classList.toggle('b3d-immersive'); }
  });
  // NS023 móvil: las vistas salen de la derecha del visor; viven en
  // un menú inferior abierto desde la barra de pulgar.
  const viewsBtn = button('studio-btn studio-btn-small studio-views-btn',
    'Vistas', 'Abrir menú de vistas');
  viewsBtn.dataset.action = 'views-menu';
  viewsBtn.setAttribute('aria-expanded', 'false');
  viewsBtn.addEventListener('click', () => {
    const open = cube.classList.toggle('open');
    viewsBtn.setAttribute('aria-expanded', String(open));
  });
  viewBar.append(viewsBtn, centerProxy, isolateProxy, assemblyBtn, exportBtn, diagExportBtn, fsBtn);
  const fitWarning = el('p', 'studio-fit-warning');
  fitWarning.setAttribute('role', 'alert');
  fitWarning.hidden = true;
  // NS018 · Cable/manguera omitido: aviso visible desde cualquier
  // espacio con acceso directo a la inspección y su causa.
  const conflictBar = el('div', 'studio-conflict-bar');
  conflictBar.hidden = true;
  const conflictText = el('span', 'studio-conflict-text');
  const conflictBtn = button('studio-btn studio-btn-small', 'Ver conflicto');
  conflictBtn.dataset.action = 'view-cable-conflict';
  conflictBtn.addEventListener('click', () => goToCableConflict());
  conflictBar.append(conflictText, conflictBtn);
  // NS019 top UI · Avisos discretos: encaje y cableado comparten
  // una fila compacta con la barra de acciones bajo el visor, en
  // vez de dos banners a ancho completo empujando el modelo.
  const alerts = el('div', 'studio-alerts');
  alerts.append(fitWarning, conflictBar);
  const underBar = el('div', 'studio-underbar');
  underBar.append(alerts, viewBar);
  // NS018 · Modo fotografía: la leyenda y la salida quedan visibles
  // aunque los paneles se oculten.
  const photoBar = el('div', 'studio-photo-bar');
  photoBar.hidden = true;
  const photoExitBtn = button('studio-btn studio-btn-small',
    'Salir del modo fotografía');
  photoExitBtn.dataset.action = 'exit-photo-mode';
  photoExitBtn.addEventListener('click', () => exitPhotoMode());
  photoBar.append(el('span', 'studio-photo-label',
    'Representación ilustrativa'), photoExitBtn);
  let photoSnapshot = null;
  const cube = el('div', 'studio-cube');
  cube.setAttribute('role', 'group');
  cube.setAttribute('aria-label', 'Orientación de la cámara');
  for (const [view, label] of [['top', 'Sup.'], ['rear', 'Tras.'], ['perspective', '3D'],
      ['front', 'Front.'], ['side', 'Lat.'], ['inside', 'Int.']]) {
    const b = button('', label, 'Vista ' + label);
    b.dataset.view = view;
    b.setAttribute('aria-pressed', String(view === 'perspective'));
    if (view === 'perspective') b.classList.add('active');
    b.addEventListener('click', () => {
      for (const other of cube.querySelectorAll('[data-view]')) {
        other.classList.toggle('active', other === b);
        other.setAttribute('aria-pressed', String(other === b));
      }
      viewer?.setView(view);
      cube.classList.remove('open'); viewsBtn.setAttribute('aria-expanded', 'false');
    });
    cube.append(b);
  }
  center.append(collapseLeft, mount, cube, underBar, photoBar, collapseRight);
  collapseLeft.addEventListener('click', () => {
    const collapsed = root.classList.toggle('studio-left-collapsed');
    collapseLeft.textContent = collapsed ? '›' : '‹';
    collapseLeft.setAttribute('aria-label',
      collapsed ? 'Desplegar panel de componentes' : 'Plegar panel de componentes');
    collapseLeft.setAttribute('aria-expanded', String(!collapsed));
    requestAnimationFrame(() => dispatchEvent(new Event('resize')));
  });
  collapseRight.addEventListener('click', () => {
    const collapsed = root.classList.toggle('studio-right-collapsed');
    collapseRight.textContent = collapsed ? '‹' : '›';
    collapseRight.setAttribute('aria-label',
      collapsed ? 'Desplegar ficha de la pieza' : 'Plegar ficha de la pieza');
    collapseRight.setAttribute('aria-expanded', String(!collapsed));
    requestAnimationFrame(() => dispatchEvent(new Event('resize')));
  });
  // Paneles redimensionables en escritorio (arrastre + teclado).
  for (const [panel, side] of [[left, 'left'], [right, 'right']]) {
    const handle = el('div', 'studio-resize');
    handle.tabIndex = 0;
    handle.setAttribute('role', 'separator');
    handle.setAttribute('aria-label', 'Ancho del panel ' + (side === 'left' ? 'de componentes' : 'de la pieza'));
    handle.addEventListener('pointerdown', event => {
      event.preventDefault();
      const startX = event.clientX;
      const startW = panel.getBoundingClientRect().width;
      const move = e => {
        const delta = side === 'left' ? e.clientX - startX : startX - e.clientX;
        root.style.setProperty('--studio-' + side + '-w',
          Math.min(460, Math.max(240, startW + delta)) + 'px');
      };
      const up = () => {
        removeEventListener('pointermove', move);
        removeEventListener('pointerup', up);
      };
      addEventListener('pointermove', move, { signal });
      addEventListener('pointerup', up, { signal });
    });
    handle.addEventListener('keydown', event => {
      if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
      const current = panel.getBoundingClientRect().width;
      const delta = (event.key === 'ArrowRight' ? 16 : -16) * (side === 'left' ? 1 : -1);
      root.style.setProperty('--studio-' + side + '-w',
        Math.min(460, Math.max(240, current + delta)) + 'px');
    });
    panel.append(handle);
  }

  /* ---------- Paneles por espacio ---------- */
  const panels = {};
  for (const ws of WORKSPACES) {
    const panel = el('section', 'studio-panel');
    panel.dataset.panel = ws.id;
    panel.setAttribute('aria-label', ws.label);
    panels[ws.id] = panel;
    left.append(panel);
  }

  // Montaje: plantillas + ranuras de componentes.
  const templatesRow = el('div', 'studio-templates');
  templatesRow.setAttribute('role', 'group');
  templatesRow.setAttribute('aria-label', 'Plantillas visuales');
  for (const [name, template] of Object.entries(STUDIO_TEMPLATES)) {
    const btn = button('studio-chip', template.label);
    btn.dataset.template = name;
    btn.addEventListener('click', () => {
      store.applyTemplate(name, template);
      announce('Plantilla ' + template.label + ' aplicada');
      sync({ model: true });
    });
    templatesRow.append(btn);
  }
  const slotsList = el('div', 'studio-slots');
  const library = el('section', 'studio-library');
  library.setAttribute('aria-label', 'Mis montajes');
  const buildName = el('input', 'studio-search');
  buildName.type = 'text'; buildName.maxLength = 60;
  buildName.placeholder = 'Nombre para guardar este montaje…';
  buildName.setAttribute('aria-label', 'Nombre del montaje');
  const libraryList = el('div', 'studio-library-list');
  const libraryFold = el('details', 'studio-fold');
  const librarySummary = el('summary', '', 'Mis montajes guardados');
  libraryFold.append(librarySummary);
  const completenessLine = el('p', 'studio-note');
  completenessLine.dataset.role = 'completeness';
  function renderLibrary(wiring = viewer?.getWiring?.()) {
    const state = store.get();
    const done = completeness(state.selection);
    // NS019 ciclo141: elegida no es montada. Con AIO sin banco la
    // CPU queda desnuda; decir 100% completo rompia la confianza.
    const omitted = Array.isArray(wiring?.omitted) ? wiring.omitted : [];
    const coolerUnmounted = omitted.some(o =>
      o.reason === 'dimension:radiator-mount');
    const mounted = done.chosen - (coolerUnmounted ? 1 : 0);
    completenessLine.dataset.state = coolerUnmounted ? 'tight' : 'ok';
    completenessLine.textContent = coolerUnmounted
      ? 'Montaje ' + mounted + '/' + done.total + ' montadas · ' +
        'Refrigeración elegida pero no montada (sin banco compatible)' +
        (done.missing.length ? ' · falta: ' + done.missing.map(id =>
          catalog.listCategories().find(c => c.id === id)?.label).join(', ') : '')
      : 'Montaje ' + done.pct + '% completo (' +
        done.chosen + '/' + done.total + ' piezas)' +
        (done.missing.length ? ' · falta: ' + done.missing.map(id =>
          catalog.listCategories().find(c => c.id === id)?.label).join(', ') : ' · completo');
    libraryList.replaceChildren();
    const builds = listBuilds(localStorage);
    librarySummary.textContent = 'Mis montajes guardados' +
      (builds.length ? ' (' + builds.length + ')' : '');
    if (!builds.length)
      libraryList.append(el('p', 'studio-note', 'Aún no has guardado montajes con nombre.'));
    for (const build of builds) {
      const row = el('div', 'studio-library-row');
      row.dataset.buildId = build.id;
      const nameSpan = el('span', 'studio-library-name', build.name);
      nameSpan.title = build.name;
      row.append(nameSpan);
      const mk = (label, action, fn) => {
        const b = button('studio-btn studio-btn-small', label);
        b.dataset.action = action;
        b.setAttribute('aria-label', label + ' ' + build.name);
        b.addEventListener('click', fn);
        return b;
      };
      row.append(
        mk('Cargar', 'load-build', () => {
          const loaded = loadNamedBuild(localStorage, build.id, catalog);
          if (loaded) { store.restore(loaded); announce('Montaje «' + build.name + '» cargado'); sync({ model: true }); }
        }),
        mk('Duplicar', 'duplicate-build', () => {
          announce(duplicateBuild(localStorage, build.id)
            ? 'Montaje duplicado'
            : 'Biblioteca llena (' + STUDIO_LIBRARY_LIMIT + '): borra uno para duplicar');
          renderLibrary();
        }),
        mk('Renombrar', 'rename-build', () => {
          if (buildName.value.trim()) { renameBuild(localStorage, build.id, buildName.value); buildName.value = ''; renderLibrary(); }
          else announce('Escribe el nombre nuevo en el campo y pulsa Renombrar');
        }),
        mk('Borrar', 'delete-build', () => { deleteBuild(localStorage, build.id); renderLibrary(); announce('Montaje borrado'); }));
      libraryList.append(row);
    }
  }
  const saveNamedBtn = button('studio-btn', 'Guardar con nombre');
  saveNamedBtn.dataset.action = 'save-named';
  saveNamedBtn.addEventListener('click', () => {
    const entry = saveNamedBuild(localStorage, buildName.value, { ...store.get(), centralParts: catalog.registered() });
    announce(entry ? 'Montaje «' + entry.name + '» guardado'
      : 'Biblioteca llena (' + STUDIO_LIBRARY_LIMIT + ' montajes): borra uno antes de guardar otro; no se ha borrado ninguno');
    buildName.value = ''; renderLibrary();
  });
  const exportBtn2 = button('studio-btn studio-btn-ghost', 'Exportar JSON');
  exportBtn2.dataset.action = 'export-json';
  exportBtn2.addEventListener('click', async () => {
    const json = exportBuildJson(buildName.value || 'Mi montaje', { ...store.get(), centralParts: catalog.registered() });
    try { await navigator.clipboard.writeText(json); announce('JSON del montaje copiado'); }
    catch { announce('No se pudo copiar el JSON'); }
  });
  const importBtn = button('studio-btn studio-btn-ghost', 'Importar JSON');
  importBtn.dataset.action = 'import-json';
  importBtn.addEventListener('click', async () => {
    try {
      const imported = importBuildJson(await navigator.clipboard.readText(), catalog);
      if (imported) { store.restore(imported); announce('Montaje «' + imported.name + '» importado'); sync({ model: true }); }
      else announce('El portapapeles no contiene un montaje válido');
    } catch { announce('No se pudo leer el portapapeles'); }
  });
  const clearBtn = button('studio-btn studio-btn-ghost', 'Vaciar montaje');
  clearBtn.dataset.action = 'clear-build';
  clearBtn.addEventListener('click', () => {
    store.clearParts();
    announce('Montaje vaciado (puedes deshacer)'); sync({ model: true });
  });
  const libraryActions = el('div', 'studio-library-actions');
  libraryActions.append(saveNamedBtn, exportBtn2, importBtn, clearBtn);
  libraryFold.append(buildName, libraryActions, libraryList);
  library.append(completenessLine, libraryFold);
  panels.montaje.append(el('h2', '', 'Tu montaje'), templatesRow, slotsList, library,
    el('p', 'studio-note',
      'Piezas de ejemplo para probar el montaje. Toca una pieza en la lista o en el modelo para ver su ficha.'));

  // Selector visual de piezas (búsqueda + filtro + tarjetas).
  const picker = el('section', 'studio-picker');
  picker.hidden = true;
  picker.setAttribute('aria-label', 'Elegir pieza');
  const pickerTitle = el('h2', '', 'Elegir pieza');
  const pickerSearch = el('input', 'studio-search');
  pickerSearch.type = 'search';
  pickerSearch.placeholder = 'Buscar por nombre o medida…';
  pickerSearch.setAttribute('aria-label', 'Buscar piezas');
  const pickerTag = el('select', 'studio-filter');
  pickerTag.setAttribute('aria-label', 'Filtrar piezas');
  const pickerFacets = el('div', 'studio-picker-facets');
  const pickerSort = el('select', 'studio-filter');
  pickerSort.setAttribute('aria-label', 'Ordenar piezas');
  for (const [v, t] of [['relevancia', 'Orden: relevancia'], ['encaje', 'Orden: mejor encaje'],
    ['nombre', 'Orden: nombre'], ['medida-asc', 'Orden: medida menor'],
    ['medida-desc', 'Orden: medida mayor']]) pickerSort.append(new Option(t, v));
  const pickerOnlyFit = el('label', 'studio-toggle');
  const onlyFitInput = el('input'); onlyFitInput.type = 'checkbox';
  onlyFitInput.dataset.action = 'only-fit';
  pickerOnlyFit.append(onlyFitInput, el('span', '', 'Solo las que encajan'));
  const pickerCount = el('p', 'studio-note');
  pickerCount.setAttribute('role', 'status');
  const pickerList = el('div', 'studio-picker-list');
  const pickerClose = button('studio-btn', 'Cerrar');
  pickerClose.addEventListener('click', closePicker);
  const coolingRow = el('div', 'studio-templates');
  coolingRow.setAttribute('role', 'group');
  coolingRow.setAttribute('aria-label', 'Tipo de refrigeración');
  coolingRow.hidden = true;
  let coolingFilter = '';
  for (const sub of COOLING_SUBCATEGORIES) {
    const chip = button('studio-chip', sub.label);
    chip.dataset.cooling = sub.id;
    chip.setAttribute('aria-pressed', 'false');
    chip.addEventListener('click', () => {
      coolingFilter = coolingFilter === sub.id ? '' : sub.id;
      for (const c of coolingRow.querySelectorAll('[data-cooling]')) {
        const on = c.dataset.cooling === coolingFilter;
        c.classList.toggle('active', on);
        c.setAttribute('aria-pressed', String(on));
      }
      renderPicker();
    });
    coolingRow.append(chip);
  }
  picker.append(pickerTitle, coolingRow, pickerSearch, pickerTag, pickerFacets, pickerSort,
    pickerOnlyFit, pickerCount, pickerList, pickerClose);
  left.append(picker);
  let pickerTimer = 0;
  pickerSearch.addEventListener('input', () => {
    clearTimeout(pickerTimer); pickerTimer = setTimeout(renderPicker, 120);
  });
  pickerTag.addEventListener('change', renderPicker);
  pickerSort.addEventListener('change', renderPicker);
  onlyFitInput.addEventListener('change', renderPicker);
  picker.addEventListener('keydown', event => {
    if (event.key === 'Escape') closePicker();
  });

  function openPicker(type) {
    pickerType = type;
    const category = catalog.listCategories().find(c => c.id === type);
    pickerTitle.textContent = 'Elegir ' + category.label.toLowerCase();
    pickerSearch.value = '';
    coolingFilter = '';
    coolingRow.hidden = type !== 'cooler';
    for (const c of coolingRow.querySelectorAll('[data-cooling]')) {
      c.classList.remove('active'); c.setAttribute('aria-pressed', 'false');
    }
    pickerTag.replaceChildren(new Option('Todos los filtros', ''),
      ...catalog.tagsFor(type).map(tag => new Option(tagLabel(tag), tag)));
    pickerFacets.replaceChildren(...facetsFor(catalog, type).map(facet => {
      const select = el('select', 'studio-filter');
      select.dataset.facet = facet.key;
      select.setAttribute('aria-label', facet.label);
      select.append(new Option(facet.label + ': todas', ''),
        ...facet.values.map(v => new Option(
          facet.mode === 'max' ? '≤ ' + v + ' mm' : String(v), String(v))));
      select.addEventListener('change', renderPicker);
      return select;
    }));
    for (const panel of Object.values(panels)) panel.hidden = true;
    picker.hidden = false;
    setSheet('sheet', true); // antes del foco: no entrar en inert
    renderPicker();
    pickerSearch.focus();
    // Carga diferida de la categoría central al abrir el picker;
    // al llegar, se repinta solo si sigue abierto en esa categoría.
    catalogSelector.openCategory(type).then(result => {
      if (pickerType !== type) return;
      centralPicker = { type, source: result.source,
        notice: result.notice, total: result.products.length };
      // NS030: valores de faceta del catálogo central (módulos RAM,
      // capacidades…) conservando lo ya elegido en cada select.
      const defs = FACET_DEFS[type] ?? [];
      const centralFacets = result.source === 'central'
        ? catalogSelector.facetsCategory?.(type, defs.map(d => d[0])) : null;
      if (centralFacets) {
        const previous = Object.fromEntries(
          [...pickerFacets.querySelectorAll('[data-facet]')]
            .map(sel => [sel.dataset.facet, sel.value]));
        pickerFacets.replaceChildren(...defs.map(([key, label, mode]) => {
          const values = (centralFacets.specs?.[key] ?? [])
            .map(v => v.value)
            .sort((a, b) => Number(a) - Number(b) || String(a).localeCompare(String(b)));
          const select = el('select', 'studio-filter');
          select.dataset.facet = key;
          select.setAttribute('aria-label', label);
          select.append(new Option(label + ': todas', ''),
            ...values.map(v => new Option(
              mode === 'max' ? '≤ ' + v + ' mm' : String(v), String(v))));
          if (values.includes(previous[key])) select.value = previous[key];
          select.addEventListener('change', renderPicker);
          return select;
        }).filter(sel => sel.options.length > 2));
      }
      renderPicker();
    }).catch(() => { /* openCategory no lanza; fallback ya pintado */ });
  }
  function closePicker() {
    picker.hidden = true;
    pickerType = null;
    setWorkspace(store.get().prefs.workspace, { keepSheet: true });
  }
  const FIT_LABEL = { ok: 'Encaja', tight: 'Encaja justo',
    conflict: 'No encaja', unknown: 'Encaje sin datos' };
  function renderPicker() {
    if (!pickerType) return;
    const state = store.get();
    const facets = Object.fromEntries(
      [...pickerFacets.querySelectorAll('[data-facet]')]
        .map(sel => [sel.dataset.facet, sel.value]));
    let results = searchParts(catalog, pickerType, {
      query: pickerSearch.value, tag: pickerTag.value, facets,
      sort: pickerSort.value, selection: state.selection });
    const assessed = new Map(results.map(c =>
      [c.id, assessCandidate(state.selection, catalog, pickerType, c.id)]));
    if (pickerType === 'cooler' && coolingFilter)
      results = results.filter(c => coolingTypeOf(c) === coolingFilter);
    if (onlyFitInput.checked)
      results = results.filter(c => ['ok', 'tight'].includes(assessed.get(c.id).status));
    if (pickerType === 'cooler' && coolingFilter === 'personalizada') {
      pickerCount.textContent = 'Circuito personalizado en preparación: ' +
        'estas son las ranuras que recibirá tu montaje. Todavía no hay ' +
        'piezas para elegir; mientras tanto puedes usar Aire o Líquida AIO.';
    } else pickerCount.textContent = results.length + (results.length === 1
      ? ' pieza' : ' piezas') + ' · encaje valorado contra tu montaje actual';
    if (centralPicker?.type === pickerType && centralPicker.source !== 'central')
      pickerCount.textContent += ' · Catálogo central no disponible: ' +
        'piezas de ejemplo, sin precios reales';
    pickerList.replaceChildren();
    if (pickerType === 'cooler' && coolingFilter === 'personalizada') {
      for (const slot of CUSTOM_LOOP_SLOTS) {
        const row = el('div', 'studio-slot-row');
        row.append(el('span', 'studio-slot-row-name', slot.label),
          el('span', 'studio-note', 'Sin pieza elegida · en preparación'));
        pickerList.append(row);
      }
    }
    if (pickerType !== 'fans' && coolingFilter !== 'personalizada') {
      const remove = button('studio-card studio-card-remove', 'Sin esta pieza');
      remove.dataset.pick = '-';
      remove.addEventListener('click', () => pick('-'));
      pickerList.append(remove);
    }
    // Con catálogo central cargado, las piezas de ejemplo dejan
    // de ofrecerse en el picker (siguen en plantillas/fallback).
    const centralReady = centralPicker?.type === pickerType &&
      centralPicker.source === 'central' && coolingFilter !== 'personalizada';
    if (centralReady)
      pickerCount.textContent = 'Catálogo real de PiezaClave · ' +
        'busca por fabricante, modelo, SKU o EAN';
    if (!results.length && coolingFilter !== 'personalizada' && !centralReady) {
      pickerList.append(el('p', 'studio-note',
        'Ninguna pieza coincide. Prueba a quitar filtros o la búsqueda.'));
      const clear = button('studio-btn', 'Limpiar búsqueda y filtros');
      clear.dataset.action = 'clear-filters';
      clear.addEventListener('click', () => {
        pickerSearch.value = '';
        coolingFilter = '';
        coolingRow.hidden = pickerType !== 'cooler';
        for (const c of coolingRow.querySelectorAll('[data-cooling]')) {
          c.classList.remove('active'); c.setAttribute('aria-pressed', 'false');
        }
        pickerTag.value = '';
        onlyFitInput.checked = false;
        for (const sel of pickerFacets.querySelectorAll('select')) sel.value = '';
        renderPicker();
      });
      pickerList.append(clear);
    }
    for (const candidate of centralReady ? [] : results) {
      const fit = assessed.get(candidate.id);
      const card = el('div', 'studio-card');
      card.dataset.pick = candidate.id;
      if (state.selection[pickerType] === candidate.id) {
        card.classList.add('active');
        card.setAttribute('aria-current', 'true');
      }
      const head = el('div', 'studio-card-head');
      const cardName = el('span', 'studio-card-name', candidate.model);
      cardName.title = candidate.model;
      head.append(cardName);
      if (isProPart(candidate))
        head.append(el('span', 'studio-pro-badge', 'Pro'));
      head.append(el('span', 'studio-fit-badge', FIT_LABEL[fit.status]));
      head.lastChild.dataset.state = fit.status;
      const chips = el('div', 'studio-card-chips');
      for (const chip of (candidate.tags ?? []).slice(0, 4))
        chips.append(el('span', 'studio-mini-chip', tagLabel(chip)));
      const choose = button('studio-btn studio-btn-small',
        state.selection[pickerType] === candidate.id ? 'En tu montaje' : 'Usar esta pieza');
      choose.dataset.action = 'pick';
      choose.addEventListener('click', () => pick(candidate.id));
      const detail = button('studio-btn studio-btn-small studio-btn-ghost', 'Ver ficha');
      detail.dataset.action = 'detail';
      detail.addEventListener('click', () => {
        selectType(pickerType);
        renderContext(candidate.id);
        if (matchMedia('(max-width: 860px)').matches)
          announce(candidate.model + ': ' + fit.reasons.join('. '));
      });
      const actions = el('div', 'studio-card-actions');
      actions.append(choose, detail);
      const thumb = el('span', 'studio-thumb');
      thumb.innerHTML = iconSvg(pickerType);
      const summaryEl = el('span', 'studio-card-summary', candidate.summary);
      summaryEl.title = candidate.summary;
      const fitEl = el('span', 'studio-card-fit', fit.reasons.join(' · '));
      fitEl.title = fit.reasons.join(' · ');
      // Datos clave con etiqueta en español; clave sin etiqueta, fuera.
      const specLine = Object.entries(candidate.spec ?? {})
        .filter(([key, value]) => specLabel(key) && specValue(key, value) != null)
        .slice(0, 4)
        .map(([key, value]) => specLabel(key) + ': ' + specValue(key, value))
        .join(' · ');
      card.append(thumb, head, summaryEl, fitEl);
      if (specLine) {
        const specsEl = el('span', 'studio-card-specs', specLine);
        specsEl.title = specLine;
        card.append(specsEl);
      }
      card.append(chips,
        el('span', 'studio-card-price', 'Sin precio: pieza de ejemplo'), actions);
      pickerList.append(card);
    }
    // Sección del catálogo central (si la categoría cargó): ventana
    // de 30 resultados de la búsqueda actual; precio solo con
    // oferta real no expirada; elegir solo si el catálogo de
    // Studio ya conoce la pieza (modelo asignado), si no se dice.
    if (centralPicker?.type === pickerType && centralPicker.source === 'central' &&
        coolingFilter !== 'personalizada') {
      // NS030: las facetas del picker (p. ej. módulos RAM) también
      // filtran el catálogo central; antes solo filtraban las piezas
      // de ejemplo y el filtro de módulos parecía no hacer nada.
      const facetSpecs = {};
      for (const [key, value] of Object.entries(facets)) {
        if (value === '' || value == null) continue;
        const def = (FACET_DEFS[pickerType] ?? []).find(d => d[0] === key);
        facetSpecs[key] = def?.[2] === 'max' ? { max: Number(value) } : { eq: value };
      }
      const found = catalogSelector.searchCategory(pickerType,
        { query: pickerSearch.value, limit: 30,
          filters: { specs: facetSpecs } });
      pickerList.append(el('p', 'studio-note',
        `Catálogo central: ${found.total} piezas` +
        (found.total > found.results.length
          ? ` (se muestran ${found.results.length}; refina la búsqueda)` : '')));
      for (const product of found.results) {
        const card = el('div', 'studio-card');
        card.dataset.centralPick = product.id;
        const title = [product.brand, product.name ?? product.model]
          .filter(Boolean).join(' ') || product.id;
        const head = el('div', 'studio-card-head');
        const nameEl = el('span', 'studio-card-name', title);
        nameEl.title = title;
        head.append(nameEl);
        const identity = [product.sku && 'SKU ' + product.sku,
          product.ean && 'EAN ' + product.ean].filter(Boolean).join(' · ');
        const price = catalogSelector.priceFor(product);
        const availability = { 'en-stock': 'en stock',
          'poco-stock': 'poco stock', 'preventa': 'preventa' }[price?.availability];
        const priceEl = el('span', 'studio-card-price', price
          ? (price.totalCents / 100).toLocaleString('es-ES',
              { style: 'currency', currency: price.currency }) +
            ' en ' + price.store +
            (availability ? ' · ' + availability : '') +
            (price.affiliate ? ' · Enlace de afiliación' : '')
          : 'Sin precio vigente');
        if (price?.sourceUrl) {
          const link = el('a', 'studio-card-offer', 'Ver oferta');
          link.href = price.sourceUrl;
          link.target = '_blank'; link.rel = 'noopener sponsored';
          priceEl.append(' ', link);
        }
        // Representación identificada: específico, paramétrico con
        // medidas del catálogo o genérico ilustrativo. Elegir
        // registra la pieza central en el overlay y el store la
        // acepta; nunca se presenta como réplica exacta.
        const representation = representationFor(product);
        const part = centralProductToPart(product);
        const inBuild = state.selection[pickerType] === product.id;
        if (inBuild) {
          card.classList.add('active');
          card.setAttribute('aria-current', 'true');
        }
        const choose = button('studio-btn studio-btn-small',
          inBuild ? 'En tu montaje'
            : part ? 'Usar esta pieza' : 'Sin representación 3D todavía');
        choose.dataset.action = 'pick-central';
        choose.disabled = !part;
        if (part) choose.addEventListener('click', () => {
          catalog.register(part);
          pick(product.id);
        });
        const actions = el('div', 'studio-card-actions');
        actions.append(choose);
        card.append(head);
        if (identity) card.append(el('span', 'studio-card-summary', identity));
        card.append(el('span', 'studio-card-summary', representation.label),
          priceEl, actions);
        pickerList.append(card);
      }
    }
  }
  function pick(id) {
    const type = pickerType;
    store.setPart(type, id);
    closePicker();
    // Sustituir conserva la cámara: solo se enfoca al tocar la ranura.
    selectType(type);
    announce(id === '-' ? 'Pieza retirada del montaje'
      : catalog.getPart(id).model + ' en el montaje');
    sync({ model: type !== 'fans' });
  }

  // Estética e Inspección: controles reutilizando el motor.
  const toggleRow = (panel, label, key, apply) => {
    const row = el('label', 'studio-toggle');
    const input = el('input');
    input.type = 'checkbox';
    input.dataset.pref = key;
    input.addEventListener('change', () => {
      store.setPrefs({ [key]: input.checked });
      apply(input.checked);
      sync({ model: false });
    });
    row.append(input, el('span', '', label));
    panel.append(row);
    return input;
  };
  const selectRow = (panel, label, key, values, apply) => {
    const row = el('label', 'studio-select-row', label);
    const select = el('select');
    select.dataset.pref = key;
    select.setAttribute('aria-label', label);
    for (const [value, text] of values) select.append(new Option(text, value));
    select.addEventListener('change', () => {
      store.setPrefs({ [key]: select.value });
      apply(select.value);
      sync({ model: false });
    });
    row.append(select);
    panel.append(row);
    return select;
  };

  panels.estetica.append(el('h2', '', 'Estética'));
  toggleRow(panels.estetica, 'Iluminación RGB', 'rgb', v => viewer?.setRgb(v));
  selectRow(panels.estetica, 'Efecto de luz', 'rgbMode',
    [['rainbow', 'Arcoíris'], ['static', 'Estático'], ['breathing', 'Respiración']],
    () => applyPrefs());
  toggleRow(panels.estetica, 'Etiquetas de piezas', 'labels', v => viewer?.setLabels(v));
  toggleRow(panels.estetica, 'Resaltado de selección', 'highlight', v => viewer?.setHighlight(v));
  toggleRow(panels.estetica, 'Giro automático', 'autoRotate', v => viewer?.setAutoRotate(v));
  // NS018 · Caja y accesorios: encendido, cristal (la preferencia de
  // siempre) y accesorios del motor, en una sección plegable.
  const accessoriesFold = el('details', 'studio-fold');
  accessoriesFold.append(el('summary', '', 'Caja y accesorios'));
  panels.estetica.append(accessoriesFold);
  toggleRow(accessoriesFold, 'Encendido (ventiladores y luz)', 'powerOn',
    () => applyPrefs());
  toggleRow(accessoriesFold, 'Cristal lateral', 'glass', v => viewer?.setGlass(v));
  toggleRow(accessoriesFold, 'Panel posterior', 'rearPanel', () => applyPrefs());
  toggleRow(accessoriesFold, 'Filtros de polvo', 'filters', () => applyPrefs());
  toggleRow(accessoriesFold, 'Tornillos', 'screws', () => applyPrefs());
  accessoriesFold.append(el('p', 'studio-note',
    'Representación visual: mostrar u ocultar estos accesorios no ' +
    'confirma que tu caja los incluya.'));
  // NS017 Cable Studio: color de mazo, peines y sujeción. Perfiles
  // guardables reutilizan los perfiles estéticos existentes.
  panels.estetica.append(el('h3', '', 'Cables'));
  selectRow(panels.estetica, 'Modo de cableado', 'cableMode',
    [['standard', 'Estándar'], ['premium', 'Premium'],
     ['inspection', 'Inspección detallada'], ['hidden', 'Oculto']],
    v => viewer?.setCableMode(v));
  selectRow(panels.estetica, 'Color de los mazos', 'cableColor',
    [['negro', 'Negro'], ['blanco', 'Blanco'], ['rojo', 'Rojo'],
     ['azul', 'Azul'], ['naranja', 'Naranja'], ['morado', 'Morado']],
    v => viewer?.setCableStyle({ color: v }));
  toggleRow(panels.estetica, 'Peines en los mazos', 'cableCombs',
    v => viewer?.setCableStyle({ combs: v }));
  selectRow(panels.estetica, 'Sujeción', 'cableTies',
    [['velcro', 'Velcros y clips'], ['brida', 'Brida premium'],
     ['ninguna', 'Sin sujeciones visibles']],
    v => viewer?.setCableStyle({ ties: v }));
  const graphicsBox = el('details', 'studio-graphics');
  graphicsBox.append(el('summary', '', 'Ajustes gráficos'));
  panels.estetica.append(graphicsBox);
  selectRow(graphicsBox, 'Calidad gráfica', 'quality',
    [['auto', 'Automática'], ['ultra', 'Ultra'], ['alta', 'Alta'],
     ['media', 'Media'], ['baja', 'Baja']],
    v => viewer?.setQuality(v));
  // NS016 P2 · Zonas RGB, color/brillo, ventiladores, fondo e
  // iluminación fotográfica. Todo orientativo visual: el flujo de
  // aire indicado no es una simulación térmica.
  const zoneRow = el('div', 'studio-zones');
  zoneRow.setAttribute('role', 'group');
  zoneRow.setAttribute('aria-label', 'Zonas de iluminación');
  for (const [zone, label] of [['case', 'Caja'], ['gpu', 'Gráfica'],
      ['ram', 'Memoria'], ['board', 'Placa'], ['cooler', 'Refrigeración']]) {
    const chip = button('studio-chip', label);
    chip.dataset.zone = zone;
    chip.addEventListener('click', () => {
      const zones = { ...store.get().prefs.rgbZones };
      zones[zone] = !zones[zone];
      store.setPrefs({ rgbZones: zones });
      applyPrefs(); sync({ model: false });
    });
    zoneRow.append(chip);
  }
  panels.estetica.append(el('h3', '', 'Zonas de luz'), zoneRow);
  const colorRow = el('label', 'studio-select-row', 'Color de luz');
  const colorInput = el('input'); colorInput.type = 'color';
  colorInput.dataset.pref = 'rgbColor';
  colorInput.setAttribute('aria-label', 'Color de luz estático');
  // NS019 ciclo10: color sin sync completo por evento (reconstruía
  // slots/contexto/presupuesto/biblioteca por cada input); el sync
  // de estado de chips va al cerrar el selector (change).
  colorInput.addEventListener('input', () => {
    store.setPrefs({ rgbColor: colorInput.value, rgbMode: 'static' });
    applyPrefs();
  });
  colorInput.addEventListener('change', () => sync({ model: false }));
  colorRow.append(colorInput);
  const brightRow = el('label', 'studio-select-row', 'Brillo de luz');
  const brightInput = el('input'); brightInput.type = 'range';
  brightInput.min = '0'; brightInput.max = '100';
  brightInput.setAttribute('aria-label', 'Brillo de luz');
  brightInput.addEventListener('input', () => {
    store.setPrefs({ rgbBrightness: Number(brightInput.value) / 100 });
    applyPrefs();
  });
  brightRow.append(brightInput);
  panels.estetica.append(colorRow, brightRow);
  selectRow(panels.estetica, 'Giro de ventiladores', 'fanProfile',
    [['silencioso', 'Silencioso'], ['equilibrado', 'Equilibrado'],
     ['rendimiento', 'Rendimiento'], ['parado', 'Parados']],
    v => viewer?.setFanProfile(v));
  toggleRow(panels.estetica, 'Mostrar flujo de aire orientativo', 'fanFlow',
    () => renderFanFlow());
  const fanFlowList = el('ul', 'studio-fit');
  fanFlowList.dataset.role = 'fan-flow';
  panels.estetica.append(fanFlowList);
  const fanLabel = id => {
    const raw = String(id ?? '');
    const num = raw.match(/(\d+)$/);
    const suffix = num ? ' ' + (Number(num[1]) + 1) : '';
    if (/front|frontal/.test(raw)) return 'Ventilador frontal' + suffix;
    if (/rear|traser/.test(raw)) return 'Ventilador trasero' + suffix;
    if (/top|superior/.test(raw)) return 'Ventilador superior' + suffix;
    if (/bottom|inferior/.test(raw)) return 'Ventilador inferior' + suffix;
    if (/gpu/.test(raw)) return 'Ventilador de la gráfica' + suffix;
    if (/radiator|aio/.test(raw)) return 'Ventilador del radiador' + suffix;
    if (/cooler|cpu/.test(raw)) return 'Ventilador del disipador' + suffix;
    if (/psu|fuente/.test(raw)) return 'Ventilador de la fuente' + suffix;
    return 'Ventilador del montaje' + suffix;
  };
  function renderFanFlow() {
    fanFlowList.replaceChildren();
    if (!store.get().prefs.fanFlow || !viewer) return;
    const fans = viewer.getFans?.() ?? viewer.getState().fans ?? []; // ciclo138 ligero
    const flowOf = id => /front|frontal/.test(id) ? 'entrada de aire'
      : /rear|traser|top|superior/.test(id) ? 'salida de aire'
      : /gpu/.test(id) ? 'hacia el disipador de la gráfica'
      : /cooler|cpu|radiator/.test(id) ? 'a través del disipador/radiador'
      : 'flujo según emplazamiento';
    if (!fans.length)
      fanFlowList.append(el('li', '', 'Sin ventiladores en el montaje actual.'));
    for (const fan of fans.slice(0, 12))
      fanFlowList.append(el('li', '',
        fanLabel(fan.placementId) + ': ' + flowOf(String(fan.placementId))));
    fanFlowList.append(el('li', '',
      'Orientativo visual, no es una simulación térmica ni de caudal.'));
  }
  selectRow(panels.estetica, 'Fondo', 'backdrop',
    [['estudio', 'Estudio'], ['oscuro', 'Oscuro'], ['claro', 'Claro'],
     ['azul', 'Azul profundo']], v => viewer?.setBackdrop(v));
  selectRow(panels.estetica, 'Iluminación', 'lighting',
    LIGHTING_PROFILES.map(p => [p.id, p.label]),
    v => viewer?.setLighting(v));
  panels.estetica.append(el('p', 'studio-note',
    'Estudio equilibra el conjunto; Interior refuerza placa, gráfica ' +
    'y cables tras el cristal; RGB atenúa la sala y enciende la luz ' +
    'de las piezas; Inspección es blanco plano sin tinte.'));
  // NS018 · Modo fotografía: luz de foto, paneles ocultos y leyenda
  // de representación ilustrativa siempre visible; salir restaura.
  const photoBtn = button('studio-btn', 'Modo fotografía');
  photoBtn.dataset.action = 'photo-mode';
  photoBtn.setAttribute('aria-pressed', 'false');
  photoBtn.addEventListener('click', () =>
    photoSnapshot ? exitPhotoMode() : enterPhotoMode());
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && photoSnapshot) exitPhotoMode();
  }, { signal });
  panels.estetica.append(photoBtn, el('p', 'studio-note',
    'Oculta los paneles y usa luz de foto de producto para mirar el ' +
    'montaje sin distracciones.'));
  // Presets estéticos guardables.
  const presetName = el('input', 'studio-search');
  presetName.type = 'text'; presetName.maxLength = 60;
  presetName.placeholder = 'Nombre del perfil estético…';
  presetName.setAttribute('aria-label', 'Nombre del perfil estético');
  const presetList = el('div', 'studio-library-list');
  function renderPresets() {
    presetList.replaceChildren();
    for (const preset of listAestheticPresets(localStorage)) {
      const row = el('div', 'studio-library-row');
      const presetNameSpan = el('span', 'studio-library-name', preset.name);
      presetNameSpan.title = preset.name;
      row.append(presetNameSpan);
      const apply = button('studio-btn studio-btn-small', 'Aplicar');
      apply.dataset.action = 'apply-preset';
      apply.addEventListener('click', () => {
        const prefs = loadAestheticPreset(localStorage, preset.id);
        if (prefs) { store.setPrefs(prefs); applyPrefs(); sync({ model: false }); }
      });
      const del = button('studio-btn studio-btn-small', 'Borrar');
      del.dataset.action = 'delete-preset';
      del.addEventListener('click', () => {
        deleteAestheticPreset(localStorage, preset.id); renderPresets();
      });
      row.append(apply, del);
      presetList.append(row);
    }
  }
  const savePresetBtn = button('studio-btn', 'Guardar perfil estético');
  savePresetBtn.dataset.action = 'save-preset';
  savePresetBtn.addEventListener('click', () => {
    const entry = saveAestheticPreset(localStorage, presetName.value, store.get().prefs);
    announce(entry ? 'Perfil «' + entry.name + '» guardado'
      : 'Límite de perfiles alcanzado; no se ha borrado ninguno');
    presetName.value = ''; renderPresets();
  });
  panels.estetica.append(el('h3', '', 'Perfiles estéticos'), presetName,
    savePresetBtn, presetList);
  panels.estetica.append(el('p', 'studio-note',
    'El perfil de ventiladores se elige en Montaje; aquí decides luz, cristal y acabado.'));

  panels.inspeccion.append(el('h2', '', 'Inspección'));
  toggleRow(panels.inspeccion, 'Medidas y holguras', 'measures', v => viewer?.setMeasures(v));
  toggleRow(panels.inspeccion, 'Puntos de conexión', 'connectionPoints',
    v => viewer?.setConnectionPoints(v));
  toggleRow(panels.inspeccion, 'Retirar frontal y trasero', 'panelsOff',
    v => viewer?.setPanels(!v));
  toggleRow(panels.inspeccion, 'Vista cinematográfica', 'cinematic',
    v => viewer?.setCinematic(v));
  toggleRow(panels.inspeccion, 'Cristal lateral', 'glass',
    v => viewer?.setGlass(v));
  // NS029 · Inspección profesional: saltos directos reutilizando
  // selección/vistas del motor (sin segunda escena ni estado).
  panels.inspeccion.append(el('h3', '', 'Mirar de cerca'));
  const inspectRow = el('div', 'studio-zones');
  inspectRow.setAttribute('role', 'group');
  inspectRow.setAttribute('aria-label', 'Vistas de inspección');
  const inspectBtn = (label, fn) => {
    const b = button('studio-chip', label);
    b.addEventListener('click', fn); inspectRow.append(b); return b;
  };
  inspectBtn('Gráfica', () => selectType('gpu', { fromList: true }));
  inspectBtn('Placa', () => selectType('board', { fromList: true }));
  inspectBtn('Trasera', () => viewer?.setView('rear'));
  inspectBtn('Conectores', () => {
    store.setPrefs({ connectionPoints: true, cableMode: 'inspection' });
    viewer?.setConnectionPoints(true);
    viewer?.setCableMode('inspection');
    viewer?.setView('inside'); sync({ model: false });
  });
  inspectBtn('Restablecer cámara', () => viewer?.resetView());
  let orthoOn = false;
  const orthoBtn = inspectBtn('Ortográfica', () => {
    orthoOn = !orthoOn;
    viewer?.setProjection?.(orthoOn ? 'ortho' : 'perspective');
    orthoBtn.classList.toggle('active', orthoOn);
    orthoBtn.setAttribute('aria-pressed', String(orthoOn));
  });
  orthoBtn.setAttribute('aria-pressed', 'false');
  const cablesBtn = inspectBtn('Ocultar cableado', () => {
    const hidden = store.get().prefs.cableMode === 'hidden';
    store.setPrefs({ cableMode: hidden ? 'standard' : 'hidden' });
    viewer?.setCableMode(hidden ? 'standard' : 'hidden');
    cablesBtn.textContent = hidden ? 'Ocultar cableado' : 'Mostrar cableado';
    sync({ model: false });
  });
  panels.inspeccion.append(inspectRow, el('p', 'studio-note',
    'La vista ortográfica quita la fuga de perspectiva para comparar ' +
    'medidas; las cotas son nominales de ejemplo y no sustituyen los ' +
    'planos del fabricante. Si algo no encaja se avisa, nunca se ' +
    'deforma una pieza para que parezca que encaja.'));
  // NS029 · Qué modelo se dibuja de verdad (GLB con versión o
  // procedural), solo al pedirlo: diagnosticData no va en el sync.
  const diagList = el('ul', 'studio-fit');
  const diagBtn = button('studio-btn', 'Ver modelos y versiones');
  diagBtn.addEventListener('click', () => {
    diagList.replaceChildren();
    if (!viewer?.diagnosticData) return;
    const summary = modelDiagnosticSummary(viewer.diagnosticData().components);
    diagList.append(el('li', '', summary.summary));
    for (const row of summary.rows) diagList.append(el('li', '', row.text));
  });
  panels.inspeccion.append(diagBtn, diagList);
  // NS029 · Diagnóstico interno del registro central: carga los
  // chunks reales bajo demanda y resume cobertura/representación.
  // Interno: no promete precios ni encajes al usuario.
  const registryList = el('ul', 'studio-fit');
  registryList.dataset.role = 'registry-diagnostics';
  const registryBtn = button('studio-btn', 'Diagnóstico del catálogo y registro 3D');
  registryBtn.dataset.action = 'registry-diagnostics';
  registryBtn.addEventListener('click', async () => {
    registryBtn.disabled = true;
    registryList.replaceChildren(el('li', '', 'Cargando catálogo central…'));
    try {
      const loaded = await Promise.all(CENTRAL_CATEGORIES.map(
        c => catalogSelector.openCategory(c)));
      const products = loaded.flatMap(r =>
        r.source === 'central' ? r.products : []);
      if (!products.length) {
        registryList.replaceChildren(el('li', '',
          'Catálogo central no disponible en esta sesión.'));
        return;
      }
      const d = registryDiagnostics(products);
      const t = d.totals;
      const lines = [
        `Productos centrales: ${t.products}`,
        `Cobertura dimensional: completa ${t.completa} · parcial ${t.parcial}` +
          ` · ausente ${t.ausente} · sin cotas en catálogo ${t.sinDimensiones}`,
        `Representación: específicos ${t.especifico} · paramétricos ${t.parametrico}` +
          ` · genéricos ${t.generico} · sin representación ${t.sinRepresentacion}`,
        `Activos experimentales: ${d.experimentales} · autorizados comerciales: ${d.autorizadosComerciales}`,
        `Discrepancias dimensionales registradas: ${t.discrepancias}`,
        `Con SKU ${t.conSku} · con EAN ${t.conEan} · con oferta ${t.conOferta}`,
        ...Object.entries(d.byCategory).map(([cat, c]) =>
          `${cat}: ${c.total} (completa ${c.completa}, paramétricos ${c.parametrico},` +
          ` genéricos ${c.generico}, sin representación ${c.sinRepresentacion})`),
      ];
      registryList.replaceChildren(...lines.map(line => el('li', '', line)));
    } catch (error) {
      registryList.replaceChildren(el('li', '',
        'No se pudo cargar el diagnóstico: ' + (error?.message ?? error)));
    } finally { registryBtn.disabled = false; }
  });
  panels.inspeccion.append(registryBtn, registryList);
  const explodeRow = el('label', 'studio-select-row', 'Separar piezas');
  const explodeInput = el('input');
  explodeInput.type = 'range'; explodeInput.min = '0'; explodeInput.max = '100';
  explodeInput.value = '0';
  explodeInput.setAttribute('aria-label', 'Grado de separación de las piezas');
  explodeInput.addEventListener('input', () => {
    store.setPrefs({ exploded: Number(explodeInput.value) / 100 });
    viewer?.setExploded(Number(explodeInput.value) / 100);
  });
  explodeRow.append(explodeInput);
  const fitList = el('ul', 'studio-fit');
  panels.inspeccion.append(explodeRow, el('h3', '', '¿Encaja en la caja?'), fitList);
  // NS017/NS018 · Inspección de cables: cada ruta muestra origen →
  // destino cuando el motor los trae (en español), se puede aislar, y
  // una ruta omitida enseña su causa con acceso al conflicto.
  const cableList = el('div', 'studio-budget');
  cableList.dataset.role = 'cable-list';
  let isolatedCable = null;
  let lastConflictCause = '';
  const CABLE_LABELS = {
    'atx24': 'Alimentación principal de la placa',
    'eps': 'Alimentación del procesador',
    'gpu-power': 'Alimentación de la gráfica',
    'gpu-power-excess': 'Alimentación de la gráfica',
    'sata-power': 'Alimentación SATA', 'sata-data': 'Datos SATA',
    'front-panel': 'Frontal de la caja', 'front-usb3': 'USB frontal',
    'front-audio': 'Audio frontal', 'fan-rear': 'Ventilador trasero',
    'fan-front': 'Ventilador frontal', 'argb-chain': 'Luz de los ventiladores',
    'aio-control-usb': 'Control de la refrigeración líquida',
    'aio-pump': 'Bomba de la refrigeración líquida',
    'aio-fans': 'Ventiladores del radiador',
    'cooler-fan': 'Ventilador del disipador',
    'hose': 'Mangueras del circuito líquido',
    'psu-cables': 'Cables de la fuente', 'board-cables': 'Cables de la placa',
  };
  const cableGroupOf = id => String(id ?? '').replace(/-\d+$/, '');
  const cableLabelFor = id => CABLE_LABELS[cableGroupOf(id)] ??
    CABLE_LABELS[String(id ?? '')] ?? 'Cable del montaje';
  // Auditoría visual NS018: el motor nombra el obstáculo con ids
  // internos (fan:aio-front-0, ram-3, gpu-body…); la interfaz los
  // traduce a español natural, nunca los muestra crudos.
  const obstacleLabel = reason => {
    const r = String(reason ?? '');
    if (/^fan:aio-/.test(r)) return 'choca con un ventilador del radiador';
    if (/^fan:case-front/.test(r)) return 'choca con un ventilador frontal de la caja';
    if (/^fan:gpu/.test(r)) return 'choca con un ventilador de la gráfica';
    if (/^fan:/.test(r)) return 'choca con un ventilador';
    if (/^ram-\d+$/.test(r)) return 'choca con un módulo de memoria';
    if (r === 'gpu-body') return 'choca con el cuerpo de la gráfica';
    if (r === 'board-pcb' || r === 'board-io')
      return 'choca con la placa base';
    if (/^dimension:/.test(r)) return 'no encaja con estas piezas';
    return null;
  };
  const omittedCause = omitted => {
    const detail = String(omitted?.detail ?? '').trim();
    const cause = detail || obstacleLabel(omitted?.reason) ||
      'sin recorrido seguro con estas piezas';
    return cause.charAt(0).toUpperCase() + cause.slice(1);
  };
  function goToCableConflict(cause) {
    const text = cause || lastConflictCause;
    setWorkspace('inspeccion');
    store.setPrefs({ cableMode: 'inspection' });
    applyPrefs();
    sync({ model: false });
    announce(text ? 'Conflicto de cableado: ' + text
      : 'Conflicto de cableado: revisa las rutas omitidas');
    cableList.scrollIntoView?.({ block: 'nearest' });
  }
  function renderCables(wiring = viewer?.getWiring?.()) {
    cableList.replaceChildren();
    // El motor expone las rutas como lista (routeStyles) y el conteo
    // aparte; se acepta también una lista directa si llega así.
    const routes = Array.isArray(wiring?.routes) ? wiring.routes
      : Array.isArray(wiring?.routeStyles) ? wiring.routeStyles : [];
    const omitted = Array.isArray(wiring?.omitted) ? wiring.omitted : [];
    lastConflictCause = omitted.length
      ? cableLabelFor(omitted[0].id) + ': ' + omittedCause(omitted[0]) : '';
    conflictBar.hidden = !omitted.length;
    if (omitted.length)
      conflictText.textContent = omitted.length === 1
        ? 'Un cable o manguera no se muestra. ' + lastConflictCause + '.'
        : omitted.length + ' cables o mangueras no se muestran. ' +
          lastConflictCause + '.';
    if (!routes.length && !omitted.length) {
      cableList.append(el('p', 'studio-note', 'Sin cables que inspeccionar todavía.'));
      return;
    }
    // ciclo142: leyenda de marcadores; en inspeccion deben leerse
    // sobre el modelo, no contarse solo en el diagnostico.
    if (wiring?.connectionMarkers > 0) {
      const legend = el('p', 'studio-note',
        '● ' + wiring.connectionMarkers + ' puntos de conexión visibles sobre el modelo');
      legend.dataset.role = 'connection-points-legend';
      cableList.append(legend);
    }
    const seen = new Set();
    for (const route of routes) {
      const group = cableGroupOf(route.id);
      if (seen.has(group)) continue;
      seen.add(group);
      const row = el('div', 'studio-budget-row studio-cable-row');
      const text = el('div', 'studio-cable-text');
      const label = route.label ?? cableLabelFor(route.id);
      const nameEl = el('span', 'studio-cable-name', label);
      nameEl.title = label;
      text.append(nameEl);
      if (route.from || route.to) {
        const routeEl = el('span', 'studio-cable-route',
          (route.from ?? 'Origen sin documentar') + ' → ' +
          (route.to ?? 'Destino sin documentar'));
        routeEl.title = routeEl.textContent;
        text.append(routeEl);
      }
      const meta = [];
      if (Array.isArray(route.sectionMm) && route.sectionMm.length)
        meta.push('sección ' + route.sectionMm.join('×') + ' mm');
      if (Number.isFinite(route.minBendMm))
        meta.push('radio mínimo de curva ' + route.minBendMm + ' mm');
      if (Number.isFinite(route.supports))
        meta.push(route.supports + (route.supports === 1
          ? ' sujeción' : ' sujeciones'));
      if (meta.length) text.append(el('span', 'studio-budget-name',
        meta.join(' · ')));
      const btn = button('studio-btn studio-btn-small',
        isolatedCable === group ? 'Mostrar todos' : 'Aislar');
      btn.dataset.cable = group;
      btn.setAttribute('aria-pressed', String(isolatedCable === group));
      btn.setAttribute('aria-label',
        (isolatedCable === group ? 'Mostrar todos los cables' : 'Aislar ' + label));
      btn.addEventListener('click', () => {
        isolatedCable = isolatedCable === group ? null : group;
        viewer?.setCableIsolation(isolatedCable);
        renderCables();
      });
      row.append(text, btn);
      cableList.append(row);
    }
    for (const item of omitted) {
      const cause = omittedCause(item);
      const row = el('div', 'studio-budget-row studio-cable-row');
      row.dataset.state = 'conflict';
      const text = el('div', 'studio-cable-text');
      text.append(el('span', 'studio-cable-name',
          cableLabelFor(item.id) + ' · no mostrado'),
        el('span', 'studio-cable-route', cause));
      const btn = button('studio-btn studio-btn-small', 'Ver conflicto');
      btn.dataset.action = 'view-cable-conflict';
      btn.addEventListener('click', () =>
        goToCableConflict(cableLabelFor(item.id) + ': ' + cause));
      row.append(text, btn);
      cableList.append(row);
    }
    cableList.append(el('p', 'studio-note',
      'Vista posterior: gira el modelo o usa la vista Trasera para ver el canal tras la bandeja y sus sujeciones.'));
  }
  panels.inspeccion.append(el('h3', '', 'Cables'), cableList);

  panels.presupuesto.append(el('h2', '', 'Presupuesto'));
  const budgetList = el('div', 'studio-budget');
  const abBox = el('section', 'studio-ab');
  abBox.setAttribute('aria-label', 'Comparación A B');
  let buildA = null;
  const abList = el('div', 'studio-budget');
  const abSave = button('studio-btn', 'Guardar montaje actual como A');
  abSave.dataset.action = 'save-a';
  abSave.addEventListener('click', () => {
    buildA = { ...store.get().selection };
    announce('Montaje A guardado para comparar');
    renderAB();
  });
  function renderAB() {
    abList.replaceChildren();
    if (!buildA) {
      abList.append(el('p', 'studio-note',
        'Guarda el montaje actual como A, cambia piezas y compara aquí las diferencias.'));
      return;
    }
    const state = store.get();
    let diffs = 0;
    for (const category of catalog.listCategories()) {
      const a = catalog.getPart(buildA[category.id])?.model ?? 'Sin elegir';
      const b = catalog.getPart(state.selection[category.id])?.model ?? 'Sin elegir';
      if (a === b) continue;
      diffs++;
      const row = el('div', 'studio-budget-row');
      row.append(el('span', '', category.label),
        el('span', 'studio-budget-name', 'A: ' + a),
        el('span', 'studio-budget-price', 'B: ' + b));
      abList.append(row);
    }
    if (!diffs) abList.append(el('p', 'studio-note',
      'Sin diferencias: el montaje actual coincide con A.'));
  }
  abBox.append(el('h3', '', 'Comparar A / B'), abSave, abList);
  panels.presupuesto.append(budgetList, abBox, el('p', 'studio-note',
    'Todavía no hay precios: estas son piezas de ejemplo. Cuando el catálogo real esté conectado, aquí verás precio y tienda de cada pieza sin cambiar de pantalla.'));

  /* ---------- Ficha contextual ---------- */
  const context = el('div', 'studio-context');
  right.append(context);

  /* ---------- Barra inferior ---------- */
  const bottomSummary = el('span', 'studio-bottom-summary');
  const bottomChecks = el('span', 'studio-checks');
  bottomChecks.setAttribute('aria-label', 'Verificaciones del montaje');
  bottomChecks.hidden = true;
  const bottomPrice = el('span', 'studio-bottom-price', 'Precio: sin datos comerciales');
  bottom.append(bottomSummary, bottomChecks, bottomPrice);

  sheetToggle.addEventListener('click', () => {
    // El toggle flota sobre ambas hojas: cierra la que este abierta.
    if (sheetOpen() || contextOpen()) setSheet(null, false);
    else setSheet('sheet', true);
  });

  undoBtn.addEventListener('click', () => { store.undo(); sync({ model: true }); });
  redoBtn.addEventListener('click', () => { store.redo(); sync({ model: true }); });
  document.addEventListener('keydown', event => {
    if (!(event.ctrlKey || event.metaKey)) return;
    // ciclo128: no robar deshacer texto en buscador/nombre.
    if (event.target?.closest?.('input, textarea, [contenteditable]')) return;
    if (event.key.toLowerCase() === 'z' && !event.shiftKey) {
      event.preventDefault(); store.undo(); sync({ model: true });
    } else if (event.key.toLowerCase() === 'y' ||
        (event.key.toLowerCase() === 'z' && event.shiftKey)) {
      event.preventDefault(); store.redo(); sync({ model: true });
    }
  }, { signal });
  shareBtn.addEventListener('click', async () => {
    updateUrl();
    try {
      await navigator.clipboard.writeText(location.href);
      announce('Enlace copiado: lleva tu montaje y tus preferencias');
    } catch {
      announce('Enlace listo en la barra de direcciones');
    }
  });
  saveBtn.addEventListener('click', () => {
    announce(saveLocal(localStorage, { ...store.get(), centralParts: catalog.registered() })
      ? 'Montaje guardado en este navegador' : 'No se pudo guardar en este navegador');
  });
  restoreBtn.addEventListener('click', () => {
    const local = loadLocal(localStorage, catalog);
    if (local) { store.restore(local); announce('Montaje guardado restaurado'); }
    else {
      store.applyTemplate('gaming', STUDIO_TEMPLATES.gaming);
      announce('Montaje de ejemplo restaurado');
    }
    sync({ model: true });
  });

  let statusTimer = null;
  resetUiBtn.addEventListener('click', () => {
    // Solo interfaz: el montaje y las preferencias no se tocan.
    root.classList.remove('studio-left-collapsed', 'studio-right-collapsed');
    root.style.removeProperty('--studio-left-w');
    root.style.removeProperty('--studio-right-w');
    collapseLeft.textContent = '‹'; collapseRight.textContent = '›';
    setSheet(null, false);
    closePicker();
    requestAnimationFrame(() => dispatchEvent(new Event('resize')));
    announce('Interfaz restablecida');
  });
  function showTutorial() {
    document.querySelector('.studio-tutorial')?.remove();
    const overlay = el('div', 'studio-tutorial');
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', 'Cómo usar PiezaClave 3D Studio');
    const card = el('div', 'studio-tutorial-card');
    card.append(el('h2', '', 'PiezaClave 3D Studio'),
      el('p', '', '1 · En Montaje eliges cada pieza; el selector valora el encaje contra tu montaje sin perder de vista el modelo.'),
      el('p', '', '2 · Estética controla luz y acabado; Inspección, medidas y holguras; Presupuesto, precios cuando el catálogo real esté conectado.'),
      el('p', '', '3 · Arrastra para girar, rueda o pellizca para acercar. Los paneles se pliegan con las flechas laterales y la interfaz se restablece sin tocar el montaje.'));
    const ok = button('studio-btn', 'Entendido');
    ok.dataset.action = 'tutorial-close';
    ok.addEventListener('click', () => {
      overlay.remove();
      try { localStorage.setItem('piezaclave-studio-tutorial-v1', '1'); } catch {}
    });
    card.append(ok);
    overlay.append(card);
    overlay.addEventListener('click', e => { if (e.target === overlay) ok.click(); });
    document.body.append(overlay);
    ok.focus();
  }
  tutorialBtn.addEventListener('click', showTutorial);

  function announce(message) {
    status.textContent = message;
    clearTimeout(statusTimer);
    statusTimer = setTimeout(() => { status.textContent = ''; }, 4000);
  }
  function currentShareHref() {
    return shareHref(location.href, { ...store.get(), centralParts: catalog.registered(),
      view: { camera: viewer?.getState().camera.view ?? initial?.view?.camera,
        selected: selectedType } });
  }
  function updateUrl() {
    history.replaceState(null, '', currentShareHref());
  }
  function setWorkspace(id, { keepSheet = false } = {}) {
    store.setPrefs({ workspace: id });
    for (const [key, tab] of Object.entries(tabButtons)) {
      tab.setAttribute('aria-selected', String(key === id));
      tab.classList.toggle('active', key === id);
    }
    picker.hidden = true;
    for (const [key, panel] of Object.entries(panels)) panel.hidden = key !== id;
    if (!keepSheet && sheetMq.matches) setSheet('sheet', true);
    renderBudget();
    renderFit();
  }
  function selectType(type, { fromList = false, fromViewer = false } = {}) {
    if (!type) return;
    selectedType = type;
    // fromViewer: el motor ya seleccionó; volver a llamar a select()
    // reentraría en onSelect en bucle (stack overflow detectado NS015).
    if (type !== 'fans' && !fromViewer)
      viewer?.select(type, { focus: fromList });
    renderSlots();
    renderContext();
    if (fromList && sheetMq.matches) setSheet('context', true);
  }
  // NS019 ciclo9: sync por dominios; mover un slider RGB ya no
  // reaplica calidad/cableado/vista (cada dominio solo si cambió).
  let appliedPrefs = null;
  function applyPrefs() {
    if (!viewer) return;
    const { prefs } = store.get();
    const prev = appliedPrefs;
    const changed = (...keys) => !prev || keys.some(k =>
      JSON.stringify(prev[k]) !== JSON.stringify(prefs[k]));
    appliedPrefs = { ...prefs };
    if (changed('glass')) viewer.setGlass(prefs.glass);
    if (changed('labels')) viewer.setLabels(prefs.labels);
    if (changed('measures')) viewer.setMeasures(prefs.measures);
    if (changed('cableMode')) viewer.setCableMode(prefs.cableMode);
    if (changed('cableColor', 'cableCombs', 'cableTies'))
      viewer.setCableStyle({ color: prefs.cableColor, combs: prefs.cableCombs,
        ties: prefs.cableTies });
    if (changed('quality')) viewer.setQuality(prefs.quality);
    // NS016 P1: RGB apagado prevalece. Elegir ventiladores con luz
    // ya no enciende la iluminación contra la preferencia del usuario.
    if (changed('rgbMode', 'rgbColor', 'rgbBrightness', 'rgbZones'))
      viewer.setRgbStyle({ mode: prefs.rgbMode, color: prefs.rgbColor,
        brightness: prefs.rgbBrightness, zones: prefs.rgbZones });
    if (changed('rgb')) viewer.setRgb(prefs.rgb);
    if (changed('autoRotate', 'cinematic'))
      viewer.setAutoRotate(prefs.cinematic || prefs.autoRotate);
    if (changed('connectionPoints'))
      viewer.setConnectionPoints(prefs.connectionPoints);
    if (changed('panelsOff')) viewer.setPanels(!prefs.panelsOff);
    if (changed('cinematic')) viewer.setCinematic(prefs.cinematic);
    if (changed('exploded')) viewer.setExploded(prefs.exploded, false);
    if (changed('fanProfile')) viewer.setFanProfile(prefs.fanProfile);
    if (changed('backdrop')) viewer.setBackdrop(prefs.backdrop);
    if (changed('lighting')) viewer.setLighting(prefs.lighting);
    if (changed('powerOn', 'rearPanel', 'filters', 'screws'))
      viewer.setAccessories?.({ powerOn: prefs.powerOn,
        rearPanel: prefs.rearPanel, filters: prefs.filters,
        screws: prefs.screws });
    if (changed('fanProfile', 'powerOn')) renderFanFlow();
  }
  function enterPhotoMode() {
    if (photoSnapshot) return;
    const { prefs } = store.get();
    photoSnapshot = { lighting: prefs.lighting, panelsOff: prefs.panelsOff };
    store.setPrefs({ lighting: 'foto', panelsOff: true });
    root.classList.add('studio-photo');
    photoBar.hidden = false;
    setSheet(null, false);
    applyPrefs();
    sync({ model: false });
    announce('Modo fotografía: representación ilustrativa');
  }
  function exitPhotoMode() {
    if (!photoSnapshot) {
      root.classList.remove('studio-photo');
      photoBar.hidden = true;
      return;
    }
    const restore = photoSnapshot;
    photoSnapshot = null;
    store.setPrefs(restore);
    root.classList.remove('studio-photo');
    photoBar.hidden = true;
    applyPrefs();
    sync({ model: false });
    announce('Modo fotografía desactivado');
  }
  // NS018 · Verificaciones compactas desde diagnosticData(): solo se
  // enseña lo que el motor realmente trae; sin datos, no se inventa.
  function renderChecks(diag = null) {
    // ciclo138: fuera de sync tambien ligero (parts + wiring).
    if (!diag) diag = { parts: viewer?.getParts?.() ?? {},
      wiring: viewer?.getWiring?.() ?? null };
    const items = [];
    if (diag && typeof diag === 'object') {
      const src = diag.checks ?? diag.verification ?? diag.verificaciones ?? {};
      const pick = (...keys) => {
        for (const key of keys) if (src?.[key] != null) return src[key];
        for (const key of keys) if (diag[key] != null) return diag[key];
        return null;
      };
      const stateOf = value => {
        if (typeof value === 'boolean') return value;
        if (Array.isArray(value))
          return value.length ? value.every(row =>
            row?.ok !== false && row?.status !== 'conflict' &&
            !(Number.isFinite(row?.marginMm) && row.marginMm < 0)) : null;
        if (value && typeof value === 'object') {
          if (typeof value.ok === 'boolean') return value.ok;
          const status = String(value.status ?? value.estado ?? '').toLowerCase();
          if (['ok', 'correcto', 'bien'].includes(status)) return true;
          if (['conflict', 'conflicto', 'error', 'mal'].includes(status)) return false;
        }
        return null;
      };
      const add = (label, value, title) => {
        const ok = stateOf(value);
        if (ok != null) items.push({ label, ok, title: title ?? label });
      };
      const selection = pick('selection', 'seleccion', 'selección');
      if (stateOf(selection) != null) add('Selección', selection,
        'Selección de piezas verificada por el motor');
      else if (diag.parts && typeof diag.parts === 'object') {
        const values = Object.values(diag.parts);
        const chosen = values.filter(Boolean).length;
        if (values.length) items.push({
          label: 'Modelo ' + chosen + '/' + values.length,
          ok: chosen === values.length,
          title: chosen === values.length
            ? 'Todas las ranuras del modelo tienen pieza'
            : 'Faltan piezas en el modelo' });
      }
      add('Cotas', pick('dimensions', 'cotas', 'clearances', 'holguras'),
        'Cotas y holguras comprobadas por el motor');
      add('Anclajes', pick('anchors', 'anclajes', 'mounts', 'fijaciones'),
        'Anclajes comprobados por el motor');
      const routing = pick('routing', 'recorrido');
      if (stateOf(routing) != null) add('Recorrido', routing,
        'Recorrido de cables comprobado por el motor');
      else if (diag.wiring && typeof diag.wiring === 'object') {
        const omitted = Array.isArray(diag.wiring.omitted)
          ? diag.wiring.omitted : [];
        const routeCount = Array.isArray(diag.wiring.routes)
          ? diag.wiring.routes.length
          : Number.isFinite(diag.wiring.routes) ? diag.wiring.routes : null;
        if (routeCount != null || omitted.length) items.push({
          label: omitted.length
            ? 'Recorrido: ' + omitted.length +
              (omitted.length === 1 ? ' omitido' : ' omitidos')
            : 'Recorrido',
          ok: !omitted.length && routeCount > 0,
          title: omitted.length
            ? 'Hay cables o mangueras sin recorrido seguro'
            : 'Todos los cables tienen recorrido' });
      }
    }
    bottomChecks.replaceChildren(...items.map(item => {
      const chip = el('span', 'studio-check',
        (item.ok ? '✓ ' : '! ') + item.label);
      chip.dataset.state = item.ok ? 'ok' : 'warn';
      chip.title = item.title;
      return chip;
    }));
    bottomChecks.hidden = !items.length;
  }
  function modelFor(state) {
    return selectionToModel(state.selection,
      id => catalog.getPart(id), clearancesFor(state.selection, catalog));
  }
  function fitIssues(state) {
    const profile = Object.values(CHASSIS_PROFILES)
      .find(p => state.selection.case === 'ejemplo-caja-' + p.id + '-glb');
    if (!profile) return [];
    const gpu = catalog.getPart(state.selection.gpu)?.spec;
    const cooler = catalog.getPart(state.selection.cooler)?.spec;
    const board = catalog.getPart(state.selection.board)?.spec;
    const psu = catalog.getPart(state.selection.psu)?.spec;
    const fit = checkChassisFit(profile, {
      gpuMm: gpu?.length ?? null,
      coolerMm: cooler?.radiatorClass ? null : cooler?.height,
      boardForm: board?.form, psuType: psu?.form,
      radiatorMm: cooler?.radiatorClass ?? null,
    });
    return fit.ok ? [] : fit.issues;
  }
  function sync({ model = true } = {}) {
    const state = store.get();
    if (model && viewer) {
      viewer.setModel(modelFor(state));
      // NS019 ciclo122: la seleccion de la UI y la del 3D deben
      // coincidir tambien al arrancar/cambiar de chasis; antes la
      // ficha decia GPU y el modelo no mostraba contorno alguno.
      if (selectedType !== 'fans')
        viewer.select(selectedType, { notify: false });
    }
    applyPrefs();
    undoBtn.disabled = !store.canUndo();
    redoBtn.disabled = !store.canRedo();
    for (const btn of templatesRow.querySelectorAll('[data-template]')) {
      btn.classList.toggle('active', btn.dataset.template === state.template);
      btn.setAttribute('aria-pressed', String(btn.dataset.template === state.template));
    }
    for (const input of root.querySelectorAll('[data-pref]')) {
      const value = state.prefs[input.dataset.pref];
      if (input.type === 'checkbox') input.checked = Boolean(value);
      else if (value != null) input.value = value;
    }
    explodeInput.value = String(Math.round(state.prefs.exploded * 100));
    brightInput.value = String(Math.round(state.prefs.rgbBrightness * 100));
    for (const chip of zoneRow.querySelectorAll('[data-zone]')) {
      const on = state.prefs.rgbZones[chip.dataset.zone] !== false;
      chip.classList.toggle('active', on);
      chip.setAttribute('aria-pressed', String(on));
    }
    // Restaurar/deshacer puede cambiar el espacio guardado: pestañas y
    // panel visible siguen a las preferencias, sin abrir la hoja móvil.
    for (const [key, tab] of Object.entries(tabButtons)) {
      tab.setAttribute('aria-selected', String(key === state.prefs.workspace));
      tab.classList.toggle('active', key === state.prefs.workspace);
    }
    if (picker.hidden)
      for (const [key, panel] of Object.entries(panels))
        panel.hidden = key !== state.prefs.workspace;
    photoBtn.setAttribute('aria-pressed', String(Boolean(photoSnapshot)));
    photoBtn.textContent = photoSnapshot
      ? 'Salir del modo fotografía' : 'Modo fotografía';
    // ciclo130: un solo snapshot por sync; ciclo138: ligero
    // (getWiring/getParts), cero diagnosticData en el camino
    // caliente de Studio.
    const wiringNow = viewer?.getWiring?.() ?? null;
    renderChecks({ parts: viewer?.getParts?.() ?? {}, wiring: wiringNow });
    renderPresets();
    const issues = fitIssues(state);
    // NS019 ciclo24: si el único aviso es el radiador sin banco y la
    // barra de conflicto ya lo explica con su causa, no duplicar dos
    // banners naranjas diciendo lo mismo (Core/Line AIO240).
    const omittedNow = wiringNow?.omitted ?? [];
    const dupRadiator = issues.length === 1 &&
      /sin banco compatible/.test(issues[0]) && omittedNow.length &&
      omittedNow.every(o => o.reason === 'dimension:radiator-mount');
    fitWarning.hidden = !issues.length || dupRadiator;
    fitWarning.textContent = issues.length
      ? 'Ojo: ' + issues.join(' · ') + '. Se muestra como prueba visual; ninguna pieza se deforma para encajar.'
      : '';
    // NS019 ciclo7: mismo conteo que completitud/modelo (8 piezas;
    // ventiladores es categoría de conjunto, no una pieza del modelo).
    // Antes la barra decía 9 y el chip 8/8 en la misma pantalla.
    const chosen = completeness(state.selection).chosen;
    const fansChosen = state.selection.fans && state.selection.fans !== '-';
    bottomSummary.textContent = chosen + ' piezas elegidas' +
      (fansChosen ? ' + ventiladores' : '') +
      (issues.length || omittedNow.length ? ' · revisa el encaje'
        : ' · sin conflictos de encaje conocidos'); // ciclo141 elegidas != montadas
    saveLocal(localStorage, { ...state, centralParts: catalog.registered() });
    updateUrl();
    renderSlots();
    renderContext(null, wiringNow);
    renderFit(wiringNow);
    renderCables(wiringNow);
    renderBudget();
    renderAB();
    renderLibrary(wiringNow);
    if (!picker.hidden) renderPicker();
  }
  function renderSlots() {
    const state = store.get();
    slotsList.replaceChildren();
    for (const category of catalog.listCategories()) {
      const chosen = catalog.getPart(state.selection[category.id]);
      const slot = el('div', 'studio-slot');
      slot.dataset.slot = category.id;
      if (category.id === selectedType) slot.classList.add('active');
      const main2 = button('studio-slot-main');
      main2.setAttribute('aria-label',
        category.label + ': ' + (chosen?.model ?? 'sin elegir') + '. Ver ficha');
      const slotIcon = el('span', 'studio-slot-icon');
      slotIcon.innerHTML = iconSvg(category.id);
      main2.append(slotIcon,
        el('span', 'studio-slot-text',
          ''),
        );
      main2.children[1].append(
        el('span', 'studio-slot-cat', category.label),
        el('span', 'studio-slot-name', chosen?.model ?? 'Sin elegir'));
      main2.title = category.label + ': ' + (chosen?.model ?? 'Sin elegir');
      main2.addEventListener('click', () => selectType(category.id, { fromList: true }));
      const change = button('studio-btn studio-btn-small', chosen ? 'Cambiar' : 'Elegir');
      change.dataset.action = 'change';
      change.setAttribute('aria-label', 'Cambiar ' + category.label.toLowerCase());
      change.addEventListener('click', () => openPicker(category.id));
      slot.append(main2, change);
      slotsList.append(slot);
    }
  }
  function renderContext(previewId = null, wiring = viewer?.getWiring?.()) {
    const state = store.get();
    const category = catalog.listCategories().find(c => c.id === selectedType);
    const chosen = catalog.getPart(previewId ?? state.selection[selectedType]);
    context.replaceChildren(el('h2', '', category?.label ?? 'Pieza'));
    if (!chosen) {
      context.append(el('p', 'studio-note', 'Todavía no hay pieza en esta ranura.'));
    } else {
      const contextName = el('p', 'studio-context-name', chosen.model);
      contextName.title = chosen.model;
      const contextSummary = el('p', 'studio-note', chosen.summary);
      contextSummary.title = chosen.summary;
      // NS019 ciclo13: sin párrafo ilustrativo repetido (ya va en
      // la cabecera) ni duplicados encaje/completo de la barra
      // inferior: la ficha derecha era redundante y medio vacía.
      context.append(contextName, contextSummary);
      const fit = assessCandidate(state.selection, catalog, selectedType, chosen.id);
      const omittedFit = Array.isArray(wiring?.omitted) ? wiring.omitted : [];
      const coolerUnmounted = omittedFit.some(o =>
        o.reason === 'dimension:radiator-mount');
      // ciclo141: Encaja dimensional no tapa un conflicto de montaje.
      const fitWarningText = coolerUnmounted
        ? ' · aviso: refrigeración no montada (sin banco compatible)'
        : omittedFit.length
          ? ' · aviso: ' + omittedFit.length + ' recorridos sin mostrar' : '';
      const fitLine = el('p', 'studio-context-fit',
        (fitWarningText && fit.status === 'ok' ? 'Encaja con aviso' : FIT_LABEL[fit.status]) +
        ': ' + fit.reasons.join(' · ') + fitWarningText);
      fitLine.dataset.state = fitWarningText && fit.status === 'ok'
        ? 'tight' : fit.status;
      context.append(fitLine);
      // Solo datos con etiqueta en español: una clave interna sin
      // traducción se omite en vez de enseñarse cruda.
      const specs = Object.entries(chosen.spec ?? {})
        .filter(([key, value]) =>
          specLabel(key) && specValue(key, value) != null);
      if (specs.length) {
        const list = el('dl', 'studio-specs');
        for (const [key, value] of specs) {
          const dd = el('dd', '', specValue(key, value));
          dd.title = specLabel(key) + ': ' + specValue(key, value);
          list.append(el('dt', '', specLabel(key)), dd);
        }
        context.append(list);
      }
      // NS019 ciclo6: panel derecho útil, no medio vacío. Holgura
      // visual contra el límite documentado de la caja y estado real
      // del cableado del motor (sin inventar conexiones ni precios).
      const extra = el('section', 'studio-context-extra');
      extra.append(el('h3', '', 'Encaje y cableado'));
      const row = clearancesFor(state.selection, catalog)
        .find(r => r.type === selectedType && r.marginMm != null);
      if (row) {
        const pct = Math.max(4, Math.min(100, row.sizeMm / row.limitMm * 100));
        const meter = el('div', 'studio-meter');
        meter.setAttribute('role', 'img');
        meter.setAttribute('aria-label',
          `${row.sizeMm} de ${row.limitMm} milímetros, sobran ${row.marginMm}`);
        const fill = el('span', 'studio-meter-fill');
        fill.style.width = pct.toFixed(1) + '%';
        fill.dataset.state = row.marginMm < 0 ? 'conflict'
          : row.marginMm < 10 ? 'tight' : 'ok';
        meter.append(fill);
        extra.append(meter, el('p', 'studio-note studio-meter-label',
          `${row.sizeMm} de ${row.limitMm} mm · sobran ${row.marginMm} mm`));
      }
      const routeCount = Array.isArray(wiring?.routes) ? wiring.routes.length
        : Number.isFinite(wiring?.routes) ? wiring.routes : null;
      const omittedCount = Array.isArray(wiring?.omitted) ? wiring.omitted.length : null;
      if (routeCount != null)
        extra.append(el('p', 'studio-note',
          `Cableado: ${routeCount} recorridos` +
          (omittedCount ? ` · ${omittedCount} sin mostrar (ver Inspección)`
            : ' · sin omisiones')));
      const complete = completeness(state.selection);
      if (complete.missing.length)
        extra.append(el('p', 'studio-note', 'Falta por elegir: ' +
          complete.missing.map(id =>
            catalog.listCategories().find(c => c.id === id)?.label ?? id)
            .join(', ')));

      context.append(extra);
    }
    if (previewId && previewId !== state.selection[selectedType]) {
      const use = button('studio-btn', 'Usar esta pieza');
      use.dataset.action = 'use-preview';
      use.addEventListener('click', () => {
        store.setPart(selectedType, previewId);
        announce(catalog.getPart(previewId).model + ' en el montaje');
        sync({ model: selectedType !== 'fans' });
      });
      context.append(use);
    }
    const change = button('studio-btn', chosen ? 'Cambiar pieza' : 'Elegir pieza');
    change.addEventListener('click', () => openPicker(selectedType));
    context.append(change);
    if (chosen && selectedType !== 'fans') {
      const remove = button('studio-btn studio-btn-ghost', 'Quitar del montaje');
      remove.addEventListener('click', () => {
        store.setPart(selectedType, '-');
        sync({ model: true });
      });
      context.append(remove);
    }
  }
  function renderFit(wiring = viewer?.getWiring?.()) {
    const state = store.get();
    const labels = { gpu: 'Gráfica', psu: 'Fuente', cooler: 'Disipador' };
    fitList.replaceChildren();
    for (const row of clearancesFor(state.selection, catalog)) {
      const item = el('li');
      if (row.status === 'radiador') {
        item.textContent = 'Radiador: comprueba el montaje en la caja elegida';
        item.dataset.state = 'unknown';
      } else if (row.marginMm == null) {
        item.textContent = labels[row.type] + ': sin medidas suficientes para comprobarlo';
        item.dataset.state = 'unknown';
      } else if (row.marginMm >= 0) {
        item.textContent = `${labels[row.type]}: ${row.sizeMm} mm de ${row.limitMm} mm · sobran ${row.marginMm} mm`;
        item.dataset.state = row.marginMm < 10 ? 'tight' : 'ok';
      } else {
        item.textContent = `${labels[row.type]}: ${row.sizeMm} mm supera el límite de ${row.limitMm} mm`;
        item.dataset.state = 'conflict';
      }
      fitList.append(item);
    }
    for (const issue of fitIssues(state)) {
      const item = el('li', '', issue);
      item.dataset.state = 'conflict';
      fitList.append(item);
    }
    const omittedList = wiring?.omitted ?? [];
    if (omittedList.length) {
      const item = el('li', '',
        'Algún cable o manguera no se muestra porque no hay un recorrido seguro con estas piezas; el resto del montaje sí es válido. ');
      item.dataset.state = 'tight';
      const btn = button('studio-btn studio-btn-small', 'Ver conflicto');
      btn.dataset.action = 'view-cable-conflict';
      btn.addEventListener('click', () => goToCableConflict());
      item.append(btn);
      fitList.append(item);
    }
  }
  function renderBudget() {
    const state = store.get();
    budgetList.replaceChildren();
    for (const category of catalog.listCategories()) {
      const chosen = catalog.getPart(state.selection[category.id]);
      const row = el('div', 'studio-budget-row');
      row.append(el('span', '', category.label),
        el('span', 'studio-budget-name', chosen?.model ?? 'Sin elegir'),
        el('span', 'studio-budget-price', chosen?.price != null
          ? chosen.price + ' €' : 'sin precio'));
      budgetList.append(row);
    }
    const total = el('div', 'studio-budget-row studio-budget-total');
    total.append(el('span', '', 'Total'),
      el('span', '', 'sin datos comerciales todavía'));
    budgetList.append(total);
  }

  /* ---------- Arranque del motor (diferido: solo en Studio) ---------- */
  const loading = el('p', 'studio-loading', 'Cargando tu montaje 3D…');
  loading.setAttribute('role', 'status');
  mount.append(loading);
  // NS022: el motor (three.js + viewer, ~870 KB) se importa tras el
  // primer pintado de la interfaz; antes su parseo bloqueaba el hilo
  // principal dentro de la cadena crítica de carga.
  const startViewer = async () => { try {
    const { createViewer } = await import('../viewer.js');
    if (!mount.isConnected) return;
    viewer = createViewer(mount, {
      model: null, // NS022: modelo tras ceder el hilo (abajo)
      chrome: 'minimal',
      fullscreenTarget: center,
      prefs: store.get().prefs,
      view: initial?.view?.camera,
      onShareUrl: () => currentShareHref(),
      onSelect: type => { if (type) selectType(type, { fromViewer: true }); },
      onPrefs: prefs => store.setPrefs(viewerPrefsToStudio(prefs)),
    });
    await new Promise(r => setTimeout(r, 0)); // NS022: separar parseo/compile de la construcción del modelo
    viewer.setModel(modelFor(store.get()), { animate: false });
    viewer.select(selectedType, { notify: false }); // ciclo122: seleccion inicial visible
    window.__builder3d = viewer;
    window.__studio = { store, catalog, selectType, setWorkspace };
    loading.remove();
    sync({ model: false });
  } catch (error) {
    console.error(error);
    loading.textContent = 'La vista 3D no está disponible en este navegador. ' +
      'Puedes seguir eligiendo piezas en la lista.';
    const retry = button('studio-btn', 'Reintentar');
    retry.addEventListener('click', () => location.reload());
    mount.append(retry);
  } };
  if (globalThis.requestIdleCallback)
    requestIdleCallback(() => startViewer(), { timeout: 1200 });
  else setTimeout(startViewer, 0);
  setWorkspace(store.get().prefs.workspace ?? 'montaje', { keepSheet: true });
  setSheet(null, false);
  sync({ model: false });
  try {
    // NS023 (Fernando): el overlay del tutorial interceptaba los
    // toques en móvil y el panel de vistas parecía no responder.
    // En móvil no se auto-muestra; queda en Ayuda.
    if (!localStorage.getItem('piezaclave-studio-tutorial-v1') &&
        !params.has('build') && !params.has('preset') &&
        !matchMedia('(max-width: 860px)').matches) setTimeout(showTutorial, 3000);
  } catch {}
  if (params.has('debug')) {
    announce('Modo diagnóstico activo: exporta el JSON desde el visor clásico o la consola.');
  }
  return { store, catalog, get viewer() { return viewer; }, selectType, setWorkspace,
    destroy() { abort.abort(); viewer?.destroy(); // ciclo128 sin clases de hoja huerfanas
      setSheet(null, false);
      root.replaceChildren(); } };
}
