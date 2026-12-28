import {$} from './dom-utils.js?v=3.49';

// Al volver con Atrás desde una ficha, el catálogo sigue como estaba: abierto, con
// sus filtros, en su página y a la misma altura. Solo dura lo que la pestaña.
const key = 'piezaclave-catalogo-vuelta';
const moves = ['wheel', 'touchstart', 'pointerdown', 'keydown'];

export function createCatalogReturn({grid, category, filters, replacement, isOpen, setOpen, load, markFilterTouched}) {
  const view = document.defaultView,
    cards = () => [...grid.querySelectorAll('.real-card[data-part-id]')];

  function save() {
    try {
      if (!isOpen()) {
        view.sessionStorage.removeItem(key);
        return;
      }
      // La primera tarjeta a la vista sirve de referencia: lo de arriba puede medir otra cosa al volver.
      const card = cards().find(element => element.getBoundingClientRect().bottom > 0);
      view.sessionStorage.setItem(
        key,
        JSON.stringify({
          href: view.location.href,
          category: category.value,
          slot: replacement.getType(),
          draft: filters.readDraft(),
          card: card && {id: card.dataset.partId, top: card.getBoundingClientRect().top}
        })
      );
    } catch {
      /* sin almacenamiento se vuelve al principio */
    }
  }
  function read() {
    if (view.performance?.getEntriesByType?.('navigation')[0]?.type !== 'back_forward') return null;
    try {
      const saved = JSON.parse(view.sessionStorage.getItem(key));
      return saved?.href === view.location.href ? saved : null;
    } catch {
      return null;
    }
  }
  // Precios, fotos y el desplazamiento suave aún mueven la página un momento: se
  // mantiene la tarjeta en su sitio hasta que asiente o hasta que alguien la mueva.
  function hold({id, top}, stopped) {
    const until = view.performance.now() + 1500;
    return new Promise(resolve => {
      const step = () => {
        if (stopped() || view.performance.now() > until) return resolve();
        const card = cards().find(element => element.dataset.partId === id),
          drift = card ? card.getBoundingClientRect().top - top : $('#real-paging').getBoundingClientRect().top - 90;
        if (Math.abs(drift) > 1) view.scrollBy({top: drift, behavior: 'instant'});
        view.requestAnimationFrame(step);
      };
      step();
    });
  }
  async function restore() {
    const saved = read();
    if (!saved) return;
    let moved = false;
    const onMove = () => (moved = true),
      apply = () => {
        category.value = saved.category;
        filters.applyDraft(saved.draft);
        filters.show();
      },
      // La página se recorta mientras faltan modelos: no cuenta como cambio.
      shown = () => JSON.stringify([category.value, {...filters.readDraft(), page: 0, advancedOpen: null}]);
    for (const type of moves) view.addEventListener(type, onMove, {capture: true, passive: true});
    view.history.scrollRestoration = 'manual';
    markFilterTouched();
    replacement.resume(saved.slot);
    setOpen(true);
    apply();
    const before = shown();
    try {
      // Antes de acabar la carga el navegador aún puede recolocar la página.
      await Promise.all([
        load(saved.category, Boolean(saved.draft.values[0])),
        document.readyState !== 'complete' && new Promise(resolve => view.addEventListener('load', () => setTimeout(resolve), {once: true}))
      ]);
    } catch {
      /* el catálogo ya ofrece reintentar */
    }
    if (shown() === before) {
      apply();
      if (saved.card) await hold(saved.card, () => moved);
    }
    for (const type of moves) view.removeEventListener(type, onMove, {capture: true});
    view.history.scrollRestoration = 'auto';
  }
  view?.addEventListener('pagehide', save);
  return restore;
}
