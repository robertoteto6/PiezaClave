import {
  isFullCatalogLoaded,
  loadFullCatalog,
  normalizeRealSavedBuilds,
  normalizeRealSelection,
  realSlotsFor
} from './real-catalog-core.js?v=3.49';

// Con la web abierta en dos pestañas, cada una guardaba su copia entera y borraba
// lo que se hubiera hecho en la otra. Aquí se recoge lo que otra pestaña guarda.
export function syncTabs({stored = {}, buildKey, savedKey, getChosen, setSelection, isBusy, savedBuilds}) {
  const read = key => {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  };
  // Solo cuenta lo que cambia desde ahora: si guardar falla, manda lo que hay en pantalla.
  const known = new Map([buildKey, savedKey].map(key => [key, stored[key] === undefined ? read(key) : stored[key]]));
  const same = (a, b) => realSlotsFor(a, b).every(slot => a[slot] === b[slot]);
  const adopt = {
    [buildKey](value) {
      if (!value || typeof value !== 'object') return;
      const next = normalizeRealSelection(value);
      if (!same(next, getChosen())) setSelection(next);
    },
    [savedKey](value) {
      const list = normalizeRealSavedBuilds(value);
      if (JSON.stringify(list) !== JSON.stringify(savedBuilds.getSaved())) savedBuilds.replaceSaved(list);
    }
  };
  let running = false;
  async function check() {
    // Mientras se carga el catálogo o se prueba una mejora, se deja para después.
    if (running || isBusy()) return;
    const changed = [...known].filter(([key, before]) => read(key) !== before);
    if (!changed.length) return;
    running = true;
    try {
      if (!isFullCatalogLoaded()) await loadFullCatalog({withImages: false});
      if (isBusy()) return;
      for (const [key] of changed) {
        const raw = read(key);
        known.set(key, raw);
        if (raw === null) continue;
        try {
          adopt[key](JSON.parse(raw));
        } catch {
          /* no es un montaje: se queda el de esta pestaña */
        }
      }
    } catch {
      /* sin conexión: se vuelve a mirar al volver a la pestaña */
    } finally {
      running = false;
    }
  }
  window.addEventListener('storage', check);
  window.addEventListener('pageshow', check);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) check();
  });
  check();
  return check;
}
