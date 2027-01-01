// Integración del visor 3D con el configurador (Fase 2).
//
// - El configurador es la única fuente de verdad: aquí no se guarda ninguna
//   copia de la selección. `notify()` vuelve a leerla con getSelection().
// - Three.js y el visor se cargan con dynamic import solo al abrir la vista
//   3D; el configurador convencional no descarga ni ejecuta WebGL.
// - Al cerrar se destruye el visor por completo (renderer/listeners/
//   observers). Las preferencias visuales (cristal, etiquetas, calidad...)
//   se conservan entre aperturas; la selección, nunca duplicada.
import { selectionToModel, BUILDER3D_LABELS, FIDELITY_LABELS } from './adapter.js';

const PREFS_KEY = 'piezaclave-builder3d-prefs-v1';

export function setupBuilder3d({ getSelection, getPart, getClearances, getChecks, onLocateSlot, root = document }) {
  const panel = root.querySelector('#builder3d-panel');
  if (!panel) return { notify() {}, open: async () => false, close() {}, isOpen: () => false };
  const layout = root.querySelector('#builder3d-layout');
  const openButton = panel.querySelector('#builder3d-open');
  const closeButton = panel.querySelector('#builder3d-close');
  const status = panel.querySelector('#builder3d-status');
  const mount = panel.querySelector('#builder3d-mount');
  const summary = panel.querySelector('#builder3d-summary');
  const clearancesEl = panel.querySelector('#builder3d-clearances');
  const checksEl = panel.querySelector('#builder3d-checks');
  const tabParts = root.querySelector('#builder3d-tab-parts');
  const tab3d = root.querySelector('#builder3d-tab-3d');

  let viewer = null;
  let opening = null;
  let cssLoaded = false;
  let prefs = {};
  try { prefs = JSON.parse(localStorage.getItem(PREFS_KEY)) ?? {}; } catch { prefs = {}; }

  const currentModel = () => selectionToModel(getSelection(), getPart, getClearances?.() ?? []);

  function renderSummary(model) {
    summary.replaceChildren();
    const list = document.createElement('ul');
    list.className = 'b3d-summary-list';
    for (const type of Object.keys(BUILDER3D_LABELS)) {
      const params = model.parts[type];
      const item = document.createElement('li');
      const name = document.createElement('strong');
      name.textContent = BUILDER3D_LABELS[type] + ': ';
      item.append(name, document.createTextNode(params
        ? params.label + ' — ' + (FIDELITY_LABELS[params.fidelity] ?? params.fidelity)
        : 'sin elegir'));
      list.append(item);
    }
    summary.append(list);
    clearancesEl.replaceChildren();
    if (model.clearances.length) {
      const heading = document.createElement('h3');
      heading.textContent = 'Holguras documentadas frente a la caja';
      const list2 = document.createElement('ul');
      list2.className = 'b3d-clearance-list';
      for (const row of model.clearances) {
        const item = document.createElement('li');
        item.dataset.state = row.state;
        const detail = row.sizeMm !== null && row.limitMm !== null
          ? ` (${row.sizeMm} mm frente a ${row.limitMm} mm)` : '';
        item.textContent = row.title + ': ' + row.label + detail;
        list2.append(item);
      }
      clearancesEl.append(heading, list2);
    }
    checksEl.replaceChildren();
    const checks = getChecks?.();
    if (checks && (checks.issues?.length || checks.warnings?.length)) {
      const heading = document.createElement('h3');
      heading.textContent = 'Compatibilidad según las reglas del configurador';
      const list3 = document.createElement('ul');
      list3.className = 'b3d-check-list';
      for (const issue of checks.issues ?? []) {
        const item = document.createElement('li');
        item.dataset.state = 'conflict'; item.textContent = issue; list3.append(item);
      }
      for (const warning of checks.warnings ?? []) {
        const item = document.createElement('li');
        item.dataset.state = 'unknown'; item.textContent = warning; list3.append(item);
      }
      checksEl.append(heading, list3);
    }
  }

  function highlightSlot(type) {
    root.querySelectorAll('.builder3d-located').forEach(node => node.classList.remove('builder3d-located'));
    if (!type) return;
    const slot = root.querySelector('#real-slot-' + type);
    slot?.closest('li')?.classList.add('builder3d-located');
  }

  async function open() {
    if (viewer) return true;
    if (opening) return opening;
    opening = (async () => {
      status.textContent = 'Cargando vista 3D…';
      openButton.disabled = true;
      try {
        if (!cssLoaded) {
          const link = document.createElement('link');
          link.rel = 'stylesheet'; link.href = '/builder3d/builder3d.css?v=3.24';
          document.head.append(link); cssLoaded = true;
        }
        // Carga diferida: Three.js solo entra si el usuario abre el visor.
        const { createViewer } = await import('./viewer.js?v=3.24');
        panel.dataset.open = 'true';
        closeButton.hidden = false;
        openButton.hidden = true;
        viewer = createViewer(mount, {
          model: currentModel(),
          prefs,
          fullscreenTarget: panel,
          onPrefs: next => {
            prefs = next;
            try { localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)); } catch { /* solo sesión */ }
          },
          onSelect: type => highlightSlot(type),
          onLocate: type => onLocateSlot?.(type),
        });
        status.textContent = 'Vista 3D sincronizada con tu montaje. Representación orientativa: no garantiza compatibilidad.';
        if (layout?.dataset.mobileTab !== 'parts' && document.activeElement !== tab3d)
          mount.querySelector('.b3d-stage')?.focus({ preventScroll: true });
        return true;
      } catch (error) {
        panel.dataset.open = 'false';
        closeButton.hidden = true;
        openButton.hidden = false;
        status.textContent = 'Vista 3D no disponible en este navegador (WebGL2). El configurador sigue funcionando.';
        mount.replaceChildren();
        const details = summary.closest('details');
        if (details) details.open = true;
        return false;
      } finally {
        openButton.disabled = false;
        opening = null;
      }
    })();
    return opening;
  }

  function close({ focus = true } = {}) {
    if (viewer) { viewer.destroy(); viewer = null; }
    panel.dataset.open = 'false';
    closeButton.hidden = true;
    openButton.hidden = false;
    highlightSlot(null);
    status.textContent = 'Vista 3D cerrada. Ábrela cuando quieras: se sincroniza con tu montaje actual.';
    if (focus) openButton.focus({ preventScroll: true });
  }

  function notify() {
    const model = currentModel();
    renderSummary(model);
    if (viewer) viewer.setModel(model);
  }

  openButton.addEventListener('click', () => { void open(); });
  closeButton.addEventListener('click', () => close());

  // Pestañas en móvil: Piezas / Vista 3D. En escritorio se ven ambas.
  function setMobileTab(tab) {
    if (layout) layout.dataset.mobileTab = tab;
    tabParts?.setAttribute('aria-selected', String(tab === 'parts'));
    tab3d?.setAttribute('aria-selected', String(tab === '3d'));
    tabParts?.setAttribute('tabindex', tab === 'parts' ? '0' : '-1');
    tab3d?.setAttribute('tabindex', tab === '3d' ? '0' : '-1');
    if (tab === '3d') void open();
  }
  for (const tab of [tabParts, tab3d]) tab?.addEventListener('keydown', event => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const next = event.key === 'Home' ? tabParts : event.key === 'End' ? tab3d : tab === tabParts ? tab3d : tabParts;
    setMobileTab(next === tab3d ? '3d' : 'parts');
    next?.focus();
  });
  tabParts?.addEventListener('click', () => setMobileTab('parts'));
  tab3d?.addEventListener('click', () => setMobileTab('3d'));

  // Selección bidireccional: enfocar una pieza del listado la resalta en 3D.
  const slots = root.querySelector('#real-build-slots');
  slots?.addEventListener('focusin', event => {
    const id = event.target.id ?? '';
    const type = id.startsWith('real-slot-') ? id.slice('real-slot-'.length) : null;
    if (type && viewer) viewer.select(type, { notify: false });
  });

  renderSummary(currentModel());
  return {
    notify, open, close,
    isOpen: () => Boolean(viewer),
    getViewer: () => viewer,
  };
}
