// NS024 · MobileShell (integración ABS-013, checkpoints C0–C5).
//
// Una sola escena y un solo almacén durante toda la sesión: el shell
// monta un único createViewer (chrome minimal) y un único
// createStudioState; no crea segundo motor ni segundo bucle RAF.
// El escritorio NS023 sigue disponible tras bandera reversible
// (?mobile=0 / localStorage) hasta cubrir biblioteca, plantillas,
// fotografía, comparación A/B y cableado avanzado en móvil: esas
// funciones se alcanzan desde «Más» cambiando a escritorio con la
// selección guardada, sin pérdida.
//
// Módulos (contratos NS024.md): MobileShell, SheetController,
// PartRail, CandidateList, BuildController, CameraPort,
// BudgetSelector y FramePolicy (frame-policy.js). El prototipo
// ABS-013 medido: edición principal 32→22 toques (-31,25 %) a
// 390×844 automatizado; Chromium emulado no es Safari físico (C6).
import { createViewer } from '../viewer.js';
import { selectionToModel } from '../adapter.js';
import {
  createStudioState, clearancesFor, saveLocal, loadLocal,
  exportBuildJson, createABCompare, shareHref, stateFromShareHref,
  viewerPrefsToStudio,
} from './state.js';
import { cableGuide, airflowGuide, LIGHTING_PROFILES, modelDiagnosticSummary } from './inspection.js';
import { experimentalCatalog, assessCandidate, searchParts } from './catalog.js';
import { createFramePolicy, dprForBudget } from './frame-policy.js';
import { createCatalogSelector } from './catalog-selector.js';
import { createCentralCatalogLoader } from './catalog-loader.js';
import { representationFor, centralProductToPart, createOverlayCatalog }
  from './catalog-representation.js';

export const MOBILE_SHELL_FLAG_KEY = 'piezaclave-builder3d-mobile-shell';

// Bandera reversible: ?mobile=1/0 manda; si no, localStorage; por
// defecto escritorio NS023 (C0: bandera desactivada = retorno).
export function mobileShellEnabled(search = '', storage = null) {
  const param = new URLSearchParams(search).get('mobile');
  if (param === '1') return true;
  if (param === '0') return false;
  try { return storage?.getItem(MOBILE_SHELL_FLAG_KEY) === '1'; } catch { return false; }
}

// BudgetSelector: missing explícito y total parcial; no suma divisas
// distintas ni inventa precios.
export function budgetSummary(parts) {
  const valued = parts.filter(p => p && Number.isFinite(p.price));
  const currencies = new Set(valued.map(p => p.currency ?? 'EUR'));
  return {
    pieces: parts.filter(Boolean).length,
    missing: parts.filter(Boolean).length - valued.length,
    total: currencies.size <= 1 && valued.length
      ? valued.reduce((n, p) => n + p.price, 0) : null,
    currency: currencies.size === 1 ? [...currencies][0] : null,
    mixedCurrencies: currencies.size > 1,
  };
}

const ICONS = {
  undo: 'M9 5 3 11l6 6M4 11h10q7 0 7 8', redo: 'M15 5l6 6-6 6m5-6H10q-7 0-7 8',
  save: 'M6 3h12v18l-6-4-6 4Z', cube: 'M12 2 3 7v10l9 5 9-5V7ZM3 7l9 5 9-5m-9 5v10M8 5l9 5',
  center: 'M3 9V4h5m8 0h5v5m0 6v5h-5m-8 0H3v-5M8 12a4 4 0 1 1 8 0 4 4 0 1 1-8 0',
  isolate: 'M2 12Q12-3 22 12 12 27 2 12Zm7 0a3 3 0 1 0 6 0 3 3 0 1 0-6 0',
  play: 'M7 4v16l13-8Z', measure: 'M2 16 16 2l6 6L8 22Zm5-5 3 3m0-6 2 2m1-5 3 3',
  style: 'M4 7h3m5 0h8M4 17h8m5 0h3M7 7a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0m5 10a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0',
  full: 'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
  camera: 'M2 7h5l2-3h6l2 3h5v13H2Zm6 6a4 4 0 1 0 8 0 4 4 0 1 0-8 0',
  close: 'M6 6l12 12M6 18 18 6', up: 'M5 15l7-7 7 7', check: 'M4 12l5 5L20 6',
  search: 'M3 10a7 7 0 1 0 14 0 7 7 0 1 0-14 0m12 5 6 6', plus: 'M5 12h14M12 5v14',
  gpu: 'M1 4h2v13h19V6H3m3 5.5a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0m8 0a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0M6 20h8',
  cpu: 'M5 5h14v14H5Zm4 4h6v6H9ZM9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3',
  ram: 'M2 6h20v11H2Zm3 3v4m4-4v4m5-4v4m4-4v4M4 20h5m4 0h7',
  board: 'M3 3h18v18H3Zm3 3h7v7H6Zm11 0v7M6 17h9',
  case: 'M5 2h14v20H5ZM8 7h8M8 11h8m-8 7h1',
  psu: 'M2 5h20v14H2Zm3 7a4 4 0 1 0 8 0 4 4 0 1 0-8 0m12-2v4',
  ssd: 'M2 7h20v10H2Zm4 3v4m4-4v4m4-4v4m5-2h1',
  fans: 'M2 12a10 10 0 1 0 20 0 10 10 0 1 0-20 0m10 0Q4 6 12 5v7q6-8 7 0h-7q8 6 0 7v-7q-6 8-7 0Z',
  cooler: 'M12 2v20M3 7l18 10M3 17 21 7M9 4l3 3 3-3M9 20l3-3 3 3',
};
const icon = k => `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ICONS[k] ?? ''}"/></svg>`;

const ORDER = ['gpu', 'cpu', 'ram', 'board', 'case', 'cooler', 'ssd', 'psu', 'fans'];
const TITLES = { inspect: 'Inspección', budget: 'Presupuesto', views: 'Cámara', style: 'Estética', more: 'Más funciones' };
const FITS = { ok: 'Encaja', tight: 'Ajustado', unknown: 'Sin datos', conflict: 'Conflicto' };

export function mountMobileShell(root, { catalog: baseCatalog = experimentalCatalog,
  storage = null, catalogLoader = null } = {}) {
  // NS029 · Catálogo central real con overlay (mismo store).
  const catalog = createOverlayCatalog(baseCatalog);
  const store0 = storage ?? (typeof localStorage !== 'undefined' ? localStorage : null);
  const abort = new AbortController();
  const { signal } = abort;
  root.innerHTML = `
  <main class="b3dm" data-level="0">
    <header class="b3dm-header">
      <div class="b3dm-brand"><img src="/logo.svg" alt="PiezaClave" width="36" height="36"><b>PIEZA<span>CLAVE</span></b></div>
      <button data-act="undo" aria-label="Deshacer">${icon('undo')}</button>
      <button data-act="redo" aria-label="Rehacer">${icon('redo')}</button>
      <button data-act="save" aria-label="Guardar">${icon('save')}</button>
      <button data-act="budget" class="b3dm-budget" aria-label="Presupuesto"><small>Presupuesto</small><strong data-price>Sin precios</strong></button>
    </header>
    <section class="b3dm-space" aria-label="Montaje">
      <div class="b3dm-mount"></div>
      <div class="b3dm-meta"><span class="b3dm-dot"></span><b data-case>Mi PC</b><span> · Ejemplo 3D</span></div>
      <nav class="b3dm-tools" aria-label="Acciones 3D">
        <button data-act="views" aria-label="Vistas" aria-pressed="false">${icon('cube')}</button>
        <button data-act="center" aria-label="Centrar montaje">${icon('center')}</button>
        <button data-act="isolate" aria-label="Aislar pieza" aria-pressed="false">${icon('isolate')}</button>
        <button data-act="play" aria-label="Ver ensamblaje">${icon('play')}</button>
        <button data-act="inspect" aria-label="Inspección" aria-pressed="false">${icon('measure')}</button>
        <button data-act="style" aria-label="Estética" aria-pressed="false">${icon('style')}</button>
        <button data-act="more" aria-label="Más funciones" aria-pressed="false">${icon('plus')}</button>
      </nav>
      <div class="b3dm-bottom">
        <button data-act="full" aria-label="Vista inmersiva" aria-pressed="false">${icon('full')}</button>
        <button data-act="export" aria-label="Exportar imagen">${icon('camera')}</button>
      </div>
      <output class="b3dm-message" aria-live="polite"></output>
    </section>
    <section class="b3dm-tray" aria-label="Panel de montaje">
      <div class="b3dm-bar">
        <button class="b3dm-grip" aria-controls="b3dm-content" aria-expanded="false"><span class="b3dm-heading"></span>${icon('up')}</button>
        <button data-act="close" aria-label="Cerrar panel">${icon('close')}</button>
      </div>
      <nav class="b3dm-categories" aria-label="Cambiar componente"></nav>
      <div class="b3dm-content" id="b3dm-content" hidden>
        <div class="b3dm-filters">
          <label><span class="b3dm-lens">${icon('search')}</span><input class="b3dm-query" type="search" autocomplete="off" placeholder="Buscar por nombre o medida" aria-label="Buscar piezas"></label>
          <button data-act="fit" aria-label="Solo las que encajan" aria-pressed="false">${icon('check')}Encajan</button>
        </div>
        <div class="b3dm-list" tabindex="0" role="region" aria-label="Opciones"></div>
      </div>
    </section>
  </main>`;
  const app = root.querySelector('.b3dm');
  const $ = sel => root.querySelector(sel);
  const list = $('.b3dm-list'), grip = $('.b3dm-grip'), query = $('.b3dm-query');
  const side = matchMedia('(min-width:950px),(orientation:landscape) and (min-width:560px)');

  // Un solo almacén (BuildController sobre createStudioState).
  let saved = null;
  try { saved = store0 && loadLocal(store0, catalog); } catch { saved = null; }
  // NS030/NS014: mismo enlace compartido que escritorio (?build=
  // completo o calidad/cableado heredados sobre el guardado local).
  const initial = stateFromShareHref(location.href, catalog, saved);
  const store = createStudioState({ catalog, ...(initial ?? {}) });
  const category = k => catalog.listCategories().find(c => c.id === k);
  const chosen = k => catalog.getPart(store.get().selection[k]);
  const label = k => ({ fans: 'Fans', cooler: 'Refrig.' })[k] || category(k).short;
  let current = initial?.view?.selected ?? 'gpu', mode = 'parts', level = 0, isolated = false, onlyFit = false, viewer = null, timer;
  let orthoOn = false, panelsOff = false, isolatedCable = null; // NS029 inspección (sesión, sin segundo estado)
  const ab = createABCompare(catalog); // NS026: A/B móvil, mismo almacén
  const catalogSelector = createCatalogSelector({
    loadCategory: catalogLoader === false ? null
      : (catalogLoader ?? createCentralCatalogLoader().loadCategory),
    store, fallbackCatalog: catalog });
  let centralView = null; // { type, source }
  const framePolicy = createFramePolicy({ manual: store.get().prefs.quality !== 'auto' });

  const note = msg => {
    clearTimeout(timer);
    $('.b3dm-message').textContent = msg;
    timer = setTimeout(() => { $('.b3dm-message').textContent = ''; }, 2500);
  };
  const el = (tag, text, parent, cls) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text) e.textContent = text; // texto de API siempre textContent
    parent.append(e); return e;
  };
  const action = (text, fn, parent = list, cls = 'b3dm-action') => {
    const b = el('button', text, parent, cls);
    b.addEventListener('click', fn, { signal }); return b;
  };
  const pressed = (e, on) => e?.setAttribute('aria-pressed', String(!!on));
  const money = n => n.toLocaleString('es-ES', { style: 'currency', currency: 'EUR' });

  // PartRail: una ranura por categoría; sustitución en la siguiente
  // pulsación (núcleo del ahorro de toques medido en ABS-013).
  for (const k of ORDER) {
    const b = action(label(k), () => select(k), $('.b3dm-categories'), '');
    b.insertAdjacentHTML('afterbegin', icon(k));
    b.dataset.type = k;
    b.setAttribute('aria-label', 'Cambiar ' + category(k).label.toLowerCase());
    b.title = category(k).label;
  }

  function sync() {
    root.querySelector('[data-act="undo"]').disabled = !store.canUndo();
    root.querySelector('[data-act="redo"]').disabled = !store.canRedo();
    const t = budgetSummary(ORDER.map(chosen));
    const priceText = t.total == null ? 'Sin precios'
      : (t.missing && t.missing < t.pieces ? '≥ ' : '') + money(t.total);
    $('[data-price]').textContent = priceText;
    root.querySelector('[data-act="budget"]').setAttribute('aria-label', 'Presupuesto, ' + priceText);
    $('[data-case]').textContent = chosen('case')?.model.split(' · ')[0] || 'Mi PC';
    const iso = root.querySelector('[data-act="isolate"]');
    iso.disabled = current === 'fans' || !chosen(current);
    pressed(iso, isolated);
    for (const b of $('.b3dm-categories').children)
      b.setAttribute('aria-current', String(mode === 'parts' && b.dataset.type === current));
    const heading = $('.b3dm-heading'); heading.replaceChildren();
    el('b', mode === 'parts' ? category(current).label : TITLES[mode], heading);
    if (mode === 'parts')
      el('small', chosen(current)?.model.replace(/Gráfica (.*) detallada · /, '$1 · ') || 'Elegir pieza', heading);
    grip.setAttribute('aria-label', heading.textContent + ' · ' + (level === 2 ? 'Reducir' : 'Ampliar'));
    for (const k of Object.keys(TITLES)) pressed(root.querySelector(`[data-act="${k}"]`), mode === k);
  }

  const model = () => {
    const { selection } = store.get();
    return selectionToModel(selection, id => catalog.getPart(id), clearancesFor(selection, catalog));
  };
  function unsetIsolation() { viewer?.setIsolated(null); isolated = false; }
  // BuildController: un commit de historial, un setModel y una
  // actualización de presupuesto por cambio material.
  // NS030: autosave móvil definitivo: cualquier cambio de estado
  // (pieza, prefs, undo/redo) y al ocultar/cerrar la pestaña, no
  // solo al cambiar una pieza.
  const autosave = () => { try { if (store0) saveLocal(store0,
    { ...store.get(), centralParts: catalog.registered() }); } catch { /* sigue */ } };
  addEventListener('pagehide', autosave, { signal });
  document.addEventListener('visibilitychange',
    () => { if (document.visibilityState === 'hidden') autosave(); }, { signal });
  function commit() {
    autosave();
    unsetIsolation();
    viewer?.setModel(model(), { animate: !matchMedia('(prefers-reduced-motion: reduce)').matches });
    viewer?.select(current === 'fans' ? null : current, { notify: false });
    sync(); if (level) render();
  }
  function pick(id) {
    const check = assessCandidate(store.get().selection, catalog, current, id);
    if (check.status === 'conflict') { note(check.reasons.join(' · ')); return; }
    store.setPart(current, id); commit(); collapse();
    note((check.status === 'unknown' ? 'Sin datos de encaje · ' : 'En tu PC · ') + label(current));
  }

  // CandidateList: searchParts + assessCandidate; no genera geometría.
  function renderParts() {
    const selection = store.get().selection; let count = 0;
    const centralReady = centralView?.type === current &&
      centralView.source === 'central';
    if (centralReady) {
      const found = catalogSelector.searchCategory(current,
        { query: query.value, limit: 30 });
      el('p', `Catálogo real: ${found.total} piezas` +
        (found.total > found.results.length ? ` (se muestran ${found.results.length})` : ''),
        list, 'b3dm-note');
      for (const product of found.results) {
        const part = centralProductToPart(product);
        const active = product.id === selection[current]; count++;
        const b = action('', () => {
          if (!part) return;
          catalog.register(part); pick(product.id);
        }, list, 'b3dm-row');
        b.dataset.centralPick = product.id;
        b.setAttribute('aria-current', String(active));
        b.insertAdjacentHTML('afterbegin', icon(current));
        const box = el('span', [product.brand, product.name ?? product.model]
          .filter(Boolean).join(' ') || product.id, b);
        const price = catalogSelector.priceFor(product);
        el('small', [product.sku && 'SKU ' + product.sku,
          representationFor(product).label,
          price ? money(price.totalCents / 100) + ' en ' + price.store
            : 'Sin precio vigente'].filter(Boolean).join(' · '), box);
        b.insertAdjacentHTML('beforeend', icon(active ? 'check' : 'plus'));
        if (!part) b.disabled = true;
      }
      if (!count) el('p', 'Sin resultados en el catálogo real.', list, 'b3dm-note');
      if (current !== 'fans' && chosen(current))
        action('Quitar ' + category(current).label.toLowerCase(),
          () => { store.setPart(current, null); commit(); collapse(); });
      return;
    }
    for (const p of searchParts(catalog, current, { query: query.value, selection })) {
      const fit = assessCandidate(selection, catalog, current, p.id);
      if (onlyFit && !['ok', 'tight'].includes(fit.status)) continue;
      const active = p.id === selection[current]; count++;
      const b = action('', () => pick(p.id), list, 'b3dm-row');
      b.dataset.pick = p.id; b.dataset.fit = fit.status;
      b.setAttribute('aria-current', String(active));
      b.insertAdjacentHTML('afterbegin', icon(current));
      const box = el('span', p.model, b);
      el('small', p.summary, box);
      el('em', FITS[fit.status] + ' · ' + fit.reasons.join(' · '), box);
      b.insertAdjacentHTML('beforeend', icon(active ? 'check' : 'plus'));
      if (fit.status === 'conflict') b.disabled = true;
    }
    if (!count) el('p', 'Sin resultados. Prueba otra medida o desactiva «Encajan».', list, 'b3dm-note');
    if (current !== 'fans' && chosen(current))
      action('Quitar ' + category(current).label.toLowerCase(),
        () => { store.setPart(current, null); commit(); collapse(); });
  }

  function toDesktop() {
    try { if (store0) saveLocal(store0, { ...store.get(), centralParts: catalog.registered() }); } catch { /* sigue */ }
    try { store0?.setItem(MOBILE_SHELL_FLAG_KEY, '0'); } catch { /* sigue */ }
    const url = new URL(location.href); url.searchParams.set('mobile', '0');
    location.assign(url);
  }

  function render() {
    list.replaceChildren(); list.scrollTop = 0;
    $('.b3dm-filters').hidden = mode !== 'parts';
    if (mode === 'parts') return renderParts();
    if (mode === 'budget') {
      const t = budgetSummary(ORDER.map(chosen));
      el('h2', t.total == null ? 'Sin precios' : money(t.total), list);
      el('p', t.missing + ' de ' + t.pieces + ' piezas sin precio. Catálogo de ejemplo sin ofertas comerciales.', list, 'b3dm-note');
      for (const k of ORDER.filter(chosen)) {
        const b = action('', () => select(k), list, 'b3dm-row');
        b.insertAdjacentHTML('afterbegin', icon(k));
        el('span', chosen(k).model, b);
        el('b', Number.isFinite(chosen(k).price) ? money(chosen(k).price) : 'Sin precio', b);
      }
      return;
    }
    if (mode === 'more') {
      // NS026: comparación A/B en móvil (pura, state.js); biblioteca,
      // plantillas, fotografía y cableado avanzado siguen en escritorio.
      el('h2', 'Comparar A / B', list);
      action(ab.hasA() ? 'Actualizar montaje A' : 'Guardar montaje actual como A',
        () => { ab.saveA(store.get().selection); render(); note('Montaje A guardado'); });
      const cmp = ab.compare(store.get().selection);
      if (!cmp) el('p', 'Guarda el montaje actual como A, cambia piezas y compara aquí.', list, 'b3dm-note');
      else if (cmp.identical) el('p', 'Sin diferencias: el montaje actual coincide con A.', list, 'b3dm-note');
      else for (const row of cmp.rows)
        el('div', row.label + ' · A: ' + row.aModel + ' · B: ' + row.bModel, list, 'b3dm-row');
      el('p', 'Biblioteca, plantillas, fotografía y cableado avanzado viven hoy en el escritorio NS023. Tu selección se guarda al cambiar.', list, 'b3dm-note');
      action('Compartir enlace', async () => {
        const href = shareHref(location.href, { ...store.get(), centralParts: catalog.registered(),
          view: { camera: viewer?.getState().camera.view ?? initial?.view?.camera,
            selected: current } });
        history.replaceState(null, '', href);
        try { await navigator.clipboard.writeText(href); note('Enlace copiado: lleva tu montaje y tus preferencias'); }
        catch { note('Enlace listo en la barra de direcciones'); }
      });
      // NS030: diagnóstico también en móvil, mismo JSON del visor.
      action('Exportar diagnóstico', () => {
        viewer?.exportDiagnostic?.();
        note('Diagnóstico exportado: envía el JSON para reproducir el montaje exacto');
      });
      action('Abrir escritorio completo', toDesktop);
      action('Exportar montaje JSON', () => {
        const blob = new Blob([exportBuildJson('Mi PC', { ...store.get(), centralParts: catalog.registered() })], { type: 'application/json' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob); a.download = 'piezaclave-montaje.json'; a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      });
      return;
    }
    const grid = el('div', '', list, 'b3dm-pair');
    if (mode === 'views') {
      for (const [k, name] of Object.entries({ perspective: 'Perspectiva', front: 'Frontal', inside: 'Interior', rear: 'Trasera', top: 'Superior', side: 'Lateral' }))
        action(name, () => { viewer?.setView(k); collapse(); }, grid, '').dataset.camera = k;
      // Alternativa por pasos a multitáctil (accesibilidad NS024).
      el('h2', 'Zoom y desplazamiento por pasos', list);
      const steps = el('div', '', list, 'b3dm-pair');
      action('Acercar', () => viewer?.zoomStep?.(0.85), steps, '');
      action('Alejar', () => viewer?.zoomStep?.(1.18), steps, '');
      action('Desplazar ←', () => viewer?.panStep?.(-40, 0), steps, '');
      action('Desplazar →', () => viewer?.panStep?.(40, 0), steps, '');
      return;
    }
    const prefs = store.get().prefs;
    const gridFocus = name => [...list.querySelectorAll('button')]
      .find(b => b.textContent === name)?.focus({ preventScroll: true });
    const toggle = (name, k, fn) => {
      const b = action(name, () => { fn(!prefs[k]); render(); gridFocus(name); }, grid, '');
      pressed(b, prefs[k]);
    };
    if (mode === 'inspect') {
      toggle('Medidas', 'measures', v => viewer?.setMeasures(v));
      toggle('Despiece', 'exploded', v => viewer?.setExploded(+v));
      toggle('Cristal', 'glass', v => viewer?.setGlass(v));
      toggle('Conectores', 'connectionPoints', v => viewer?.setConnectionPoints(v));
      // NS029: paneles/cableado/ortográfica y saltos de inspección.
      pressed(action('Sin frontal/trasero', () => {
        panelsOff = !panelsOff; viewer?.setPanels(!panelsOff); render();
      }, grid, ''), panelsOff);
      pressed(action('Cableado', () => {
        const hidden = store.get().prefs.cableMode === 'hidden';
        store.setPrefs({ cableMode: hidden ? 'standard' : 'hidden' });
        viewer?.setCableMode(hidden ? 'standard' : 'hidden'); render();
      }, grid, ''), store.get().prefs.cableMode !== 'hidden');
      pressed(action('Ortográfica', () => {
        orthoOn = !orthoOn;
        viewer?.setProjection?.(orthoOn ? 'ortho' : 'perspective'); render();
      }, grid, ''), orthoOn);
      action('Gráfica', () => { select('gpu'); viewer?.select('gpu', { notify: false, focus: true }); collapse(); }, grid, '');
      action('Placa', () => { select('board'); viewer?.select('board', { notify: false, focus: true }); collapse(); }, grid, '');
      action('Trasera', () => { viewer?.setView('rear'); collapse(); }, grid, '');
      action('Restablecer cámara', () => { viewer?.resetView(); collapse(); }, grid, '');
      action('Modelos y versiones', () => {
        if (!viewer?.diagnosticData) return;
        const summary = modelDiagnosticSummary(viewer.diagnosticData().components);
        note(summary.summary);
      }, grid, '');
      el('h2', 'Holguras nominales', list);
      for (const row of clearancesFor(store.get().selection, catalog))
        el('div', label(row.type) + ' · ' + (row.marginMm == null ? 'Sin medida lineal'
          : row.marginMm + ' mm libres (' + row.sizeMm + ' de ' + row.limitMm + ' mm)'), list, 'b3dm-row');
      el('p', 'Medidas de ejemplo. Comprueba los planos del fabricante antes de comprar.', list, 'b3dm-note');
      // NS026: guía de conexiones y airflow ilustrativo desde las
      // rutas/ventiladores reales del motor (inspection.js puro).
      const guide = cableGuide(viewer?.getWiring?.());
      el('h2', 'Conexiones', list);
      if (!guide.rows.length && !guide.omitted.length)
        el('p', 'Sin cables que inspeccionar todavía.', list, 'b3dm-note');
      for (const row of guide.rows) {
        const b = action(row.label + ' · ' + row.routeText +
          (isolatedCable === row.group ? ' · aislado (toca para ver todos)' : ''),
          () => {
            isolatedCable = isolatedCable === row.group ? null : row.group;
            viewer?.setCableIsolation(isolatedCable); render();
          }, list, 'b3dm-row');
        pressed(b, isolatedCable === row.group);
      }
      for (const row of guide.omitted)
        el('div', row.label + ' · no mostrado: ' + row.cause, list, 'b3dm-row');
      const flow = airflowGuide(viewer?.getFans?.() ?? []);
      el('h2', 'Flujo de aire (ilustrativo)', list);
      el('p', flow.balanceText + '. ' + flow.disclaimer, list, 'b3dm-note');
      for (const row of flow.rows.slice(0, 12))
        el('div', row.label + ': ' + row.text, list, 'b3dm-row');
    } else {
      toggle('Luz RGB', 'rgb', v => viewer?.setRgb(v));
      toggle('Órbita', 'autoRotate', v => viewer?.setAutoRotate(v));
      for (const profile of LIGHTING_PROFILES)
        pressed(action(profile.label, () => {
          viewer?.setLighting(profile.id); render(); gridFocus(profile.label);
        }, grid, ''), prefs.lighting === profile.id);
      el('p', 'Interior refuerza placa, gráfica y cables tras el cristal. RGB atenúa la sala y enciende la luz de las piezas. Inspección es blanco plano sin tinte.', list, 'b3dm-note');
      el('h2', 'Calidad gráfica', list);
      const buttons = el('div', '', list, 'b3dm-pair');
      for (const k of ['auto', 'media', 'alta', 'baja'])
        pressed(action(k, () => { viewer?.setQuality(k); render(); gridFocus(k); }, buttons, ''), prefs.quality === k);
    }
  }

  // SheetController: niveles 0/1/2, tirador, foco y Escape.
  function snap(n) {
    level = side.matches ? 1 : Math.max(0, Math.min(2, n));
    app.dataset.level = level;
    grip.setAttribute('aria-expanded', String(level > 0));
    $('.b3dm-content').hidden = !level;
    root.querySelector('[data-act="close"]').hidden = side.matches && mode === 'parts';
    grip.disabled = side.matches;
    sync();
  }
  function show(next = 'parts', n = 1) {
    if (next !== 'parts') { app.classList.remove('b3dm-immersive'); pressed(root.querySelector('[data-act="full"]'), false); }
    if (mode !== next || next === 'parts') { query.value = ''; onlyFit = false; pressed(root.querySelector('[data-act="fit"]'), false); }
    mode = next; snap(n); if (level) render();
  }
  function collapse() {
    if ($('.b3dm-tray').contains(document.activeElement))
      (side.matches ? $('.b3dm-categories').querySelector(`[data-type="${current}"]`) : grip)
        .focus({ preventScroll: true });
    show('parts', 0);
  }
  function select(k, fromScene = false) {
    note('');
    if (!ORDER.includes(k)) return;
    current = k;
    if (isolated) unsetIsolation();
    if (!fromScene) viewer?.select(k === 'fans' ? null : k, { notify: false });
    const b = $('.b3dm-categories').querySelector(`[data-type="${k}"]`);
    $('.b3dm-categories').scrollLeft = b.offsetLeft + b.offsetWidth / 2 - $('.b3dm-categories').clientWidth / 2;
    app.classList.remove('b3dm-immersive');
    pressed(root.querySelector('[data-act="full"]'), false);
    show('parts', fromScene ? 0 : 1);
    catalogSelector.openCategory(k).then(result => {
      if (current !== k || mode !== 'parts') return;
      centralView = { type: k, source: result.source };
      if (level) render();
    }).catch(() => {});
    if (fromScene) note(category(k).label + ' · ' + (chosen(k)?.summary || 'Sin elegir'));
  }

  const on = (act, fn) => root.querySelector(`[data-act="${act}"]`)
    .addEventListener('click', fn, { signal });
  on('undo', () => { store.undo(); commit(); note('Cambio deshecho'); });
  on('redo', () => { store.redo(); commit(); note('Cambio recuperado'); });
  on('save', () => {
    let ok = false;
    try { ok = !!store0 && saveLocal(store0, { ...store.get(), centralParts: catalog.registered() }); } catch { ok = false; }
    note(ok ? 'Guardado en este navegador' : 'No se pudo guardar');
  });
  on('center', () => viewer?.setView('perspective'));
  on('isolate', () => {
    if (isolated) { unsetIsolation(); viewer?.setView('perspective'); }
    else { isolated = !!viewer?.setIsolated(current); viewer?.select(current, { notify: false, focus: true }); }
    sync();
  });
  on('play', () => {
    unsetIsolation(); viewer?.playAssembly();
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) note('Movimiento reducido');
  });
  on('export', () => viewer?.exportImage());
  on('full', e => {
    // Inmersivo CSS: en iOS no se depende de Fullscreen API.
    app.classList.toggle('b3dm-immersive');
    pressed(e.currentTarget, app.classList.contains('b3dm-immersive'));
  });
  for (const k of Object.keys(TITLES)) on(k, () => mode === k ? collapse() : show(k));
  on('fit', e => { onlyFit = !onlyFit; pressed(e.currentTarget, onlyFit); render(); });
  on('close', collapse);
  query.addEventListener('input', render, { signal });
  query.addEventListener('focus', () => snap(2), { signal });
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    app.classList.remove('b3dm-immersive');
    pressed(root.querySelector('[data-act="full"]'), false);
    collapse();
  }, { signal });

  let drag = null, ignore = false;
  grip.addEventListener('pointerdown', e => {
    if (side.matches || !e.isPrimary) return;
    ignore = false; drag = { id: e.pointerId, y: e.clientY };
    try { grip.setPointerCapture(e.pointerId); } catch { /* sin captura */ }
  }, { signal });
  grip.addEventListener('pointerup', e => {
    if (drag?.id !== e.pointerId) return;
    const dy = drag.y - e.clientY; drag = null;
    if (Math.abs(dy) < 20) return;
    ignore = true;
    const target = level + Math.sign(dy) * (Math.abs(dy) > innerHeight * .32 ? 2 : 1);
    if (target <= 0) collapse(); else { snap(target); render(); }
  }, { signal });
  for (const t of ['lostpointercapture', 'pointercancel'])
    grip.addEventListener(t, () => { drag = null; }, { signal });
  grip.addEventListener('click', e => {
    if (ignore && e.detail) { ignore = false; return; }
    snap(level === 2 ? 1 : level + 1); render();
  }, { signal });
  side.addEventListener('change', () => { snap(side.matches ? 1 : mode === 'parts' ? 0 : 1); render(); }, { signal });

  // Safari/teclado: VisualViewport sin destruir la escena.
  function keyboard() {
    const vv = window.visualViewport;
    const open = vv && vv.scale === 1 && innerHeight - vv.height > 110
      && (document.activeElement === query || app.classList.contains('b3dm-typing'));
    app.classList.toggle('b3dm-typing', !!open);
    if (open) { app.style.setProperty('--b3dm-vh', vv.height + 'px'); app.style.top = vv.offsetTop + 'px'; }
    else { app.style.removeProperty('--b3dm-vh'); app.style.top = ''; }
  }
  window.visualViewport?.addEventListener('resize', keyboard, { signal });
  window.visualViewport?.addEventListener('scroll', keyboard, { signal });
  query.addEventListener('blur', keyboard, { signal });
  query.addEventListener('focus', keyboard, { signal });

  show('parts', 0);
  try {
    // CameraPort: una escena, chrome minimal, sin _internals.
    viewer = createViewer($('.b3dm-mount'), {
      chrome: 'minimal', prefs: store.get().prefs,
      view: initial?.view?.camera,
      onShareUrl: () => shareHref(location.href, { ...store.get(), centralParts: catalog.registered(),
        view: { camera: viewer?.getState().camera.view, selected: current } }),
      onSelect: k => { if (k) select(k, true); },
      onPrefs: p => { store.setPrefs(viewerPrefsToStudio(p)); autosave(); },
    });
    viewer.setModel(model(), { animate: false });
    viewer.select(current, { notify: false });
    window.addEventListener('pagehide', e => { if (!e.persisted) viewer.destroy(); }, { signal });
  } catch (e) {
    console.error(e);
    $('.b3dm-mount').textContent = '3D no disponible. Puedes configurar tu PC con la lista.';
  }
  return {
    store, catalog, framePolicy,
    // Presupuesto DPR de ensayo para el lienzo actual (C5).
    dprBudget: () => dprForBudget(app.clientWidth, app.clientHeight),
    destroy() { abort.abort(); viewer?.destroy(); root.replaceChildren(); },
  };
}
