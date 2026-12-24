import {categories, slotLabels, normalizeBuildName, buildNameKey, savedBuildLimit} from './builder-common.js?v=3.49';
import {
  emptySlot,
  realById,
  realSlotsFor,
  catalogBuildUrl,
  parseRealBuildCode,
  serializeRealBuildCode,
  normalizeRealSavedBuilds
} from './real-catalog-core.js?v=3.49';
import {trackEvent} from './analytics.js?v=3.49';
import {$, node, mkBtn} from './dom-utils.js?v=3.49';

// Mis montajes: copias guardadas en localStorage, renombrar/eliminar, cargar
// con deshacer y la diferencia entre dos montajes. app.js sigue siendo dueño
// de la selección actual y de la navegación entre pestañas.
export function createSavedBuilds({
  getChosen,
  setSelection,
  partName,
  officialLink,
  codeNeedsCatalog,
  budgetView,
  updateRealAnchorOffset,
  incomingBuildEntries,
  copyRealBuild,
  ensureFullCatalog
}) {
  const realSavedKey = 'piezaclave-real-builds-v1';
  const realSavedForm = $('#real-saved-form'),
    realSavedName = $('#real-saved-name'),
    realSavedStatus = $('#real-saved-status');
  const realSavedPanel = $('#real-saved'),
    realSavedCopyLink = $('#real-saved-copy-link');
  let previousSavedLoad = null;
  let rawStoredSaved = null,
    pendingStoredSaved = null,
    userModifiedSaved = false;
  try {
    rawStoredSaved = JSON.parse(localStorage.getItem(realSavedKey));
  } catch {
    /* solo sesión */
  }
  if (Array.isArray(rawStoredSaved) && rawStoredSaved.some(entry => codeNeedsCatalog(entry?.code))) {
    pendingStoredSaved = rawStoredSaved;
  }
  let realSaved = pendingStoredSaved ? [] : normalizeRealSavedBuilds(rawStoredSaved);
  const diffPanel = $('#real-build-difference'),
    diffLink = $('#real-compare-saved-link');
  // La comparación entre dos montajes se carga al abrir el panel.
  let difference = null,
    differenceLoad = null;
  const loadDifference = () =>
    (differenceLoad ??= import('./build-difference.js?v=3.49')
      .then(
        m =>
          (difference = m.createBuildDifference({
            diffPanel,
            diffLink,
            realSavedPanel,
            getChosen,
            getSaved: () => realSaved,
            partName,
            budgetView,
            updateRealAnchorOffset,
            savedLoadRow
          }))
      )
      .catch(error => {
        differenceLoad = null;
        throw error;
      }));
  const showSavedComparison = entry =>
    loadDifference().then(
      () => difference.show(entry),
      () => {
        realSavedStatus.textContent = 'No se pudo cargar. Comprueba tu conexión.';
      }
    );
  diffLink.addEventListener('click', event => {
    event.preventDefault();
    showSavedComparison(null);
  });
  for (const panel of [realSavedPanel, diffPanel])
    panel.addEventListener('toggle', () => {
      if (panel.open) loadDifference().catch(() => {});
    });

  function persistRealSaved() {
    userModifiedSaved = true;
    try {
      let stored = realSaved;
      if (pendingStoredSaved) {
        const keys = new Set(realSaved.map(entry => buildNameKey(entry.name)));
        const extras = pendingStoredSaved.filter(
          entry => typeof entry?.name === 'string' && typeof entry?.code === 'string' && !keys.has(buildNameKey(entry.name))
        );
        stored = [...realSaved, ...extras];
      }
      localStorage.setItem(realSavedKey, JSON.stringify(stored));
      return true;
    } catch {
      return false;
    }
  }
  const realSavedList = $('#real-saved-list'),
    savedUndoHome = $('#real-saved-undo-home');
  const savedUndo = $('#real-saved-undo');
  function savedLoadRow(entry) {
    return [...realSavedList.children].find(row => row.dataset.buildName === entry.name && row.dataset.buildCode === entry.code);
  }
  function syncSavedLoadUndo() {
    const row = previousSavedLoad ? savedLoadRow(previousSavedLoad.entry) : null;
    const destination = row?.querySelector('.saved-build-controls') ?? savedUndoHome;
    if (savedUndo.parentElement !== destination) destination.append(savedUndo);
    savedUndo.hidden = !previousSavedLoad;
  }
  savedUndo.addEventListener('click', () => {
    if (!previousSavedLoad) return;
    const {before, entry} = previousSavedLoad;
    if (!setSelection(before)) return;
    realSavedStatus.textContent = 'Montaje anterior recuperado.';
    (savedLoadRow(entry)?.querySelector('.real-saved-load') ?? realSavedName).focus();
  });
  // Nombre propuesto y cambio de nombre: se cargan al abrir el panel.
  let names = null,
    namesLoad = null;
  const loadNames = () =>
    (namesLoad ??= import('./build-name.js?v=3.49')
      .then(
        m =>
          (names = m.createBuildNames({
            input: realSavedName,
            status: realSavedStatus,
            getChosen,
            getSaved: () => realSaved,
            persist: persistRealSaved,
            redraw: drawRealSaved,
            rowOf: savedLoadRow
          }))
      )
      .catch(error => {
        namesLoad = null;
        throw error;
      }));
  realSavedPanel.addEventListener('toggle', () => {
    if (realSavedPanel.open)
      loadNames().then(
        ({suggest}) => suggest(),
        () => {}
      );
  });
  function markCurrentRealSaved() {
    names?.suggest();
    if (!realSavedList.children.length) return;
    const currentCode = serializeRealBuildCode(getChosen());
    for (const row of realSavedList.children) {
      const active = row.dataset.buildCode === currentCode;
      row.dataset.current = String(active);
      const status = row.querySelector('.real-saved-state');
      const saved = parseRealBuildCode(row.dataset.buildCode);
      const count = saved ? incomingBuildEntries(saved, true).length : 0;
      const label = active ? 'En uso' : count === 1 ? '1 pieza distinta' : count + ' piezas distintas';
      if (status.textContent !== label) status.textContent = label;
    }
  }
  function drawRealSaved(rename = null) {
    realSavedCopyLink.hidden = true;
    $('#real-saved-count').textContent = realSaved.length + ' de ' + savedBuildLimit;
    $('#real-saved-empty').hidden = realSaved.length > 0;
    const expanded = new Set(
      [...realSavedList.children]
        .filter(row => row.querySelector('.real-saved-parts')?.open)
        .map(row => (rename && row.dataset.buildName === rename.before ? rename.after : row.dataset.buildName))
    );
    realSavedList.replaceChildren(
      ...realSaved.map((entry, index) => {
        const state = parseRealBuildCode(entry.code),
          line = node('li', '', 'saved-build-row');
        line.dataset.buildCode = entry.code;
        line.dataset.buildName = entry.name;
        const info = node('div', '', 'saved-build-info');
        const identity = node('div', '', 'real-saved-identity');
        const status = node('span', '', 'real-saved-state');
        status.id = 'real-saved-state-' + index;
        identity.append(node('strong', entry.name), status);
        const parts = node('dl', '', 'real-saved-specs');
        for (const type of ['cpu', 'gpu', 'case']) {
          const pair = node('div');
          pair.append(node('dt', categories[type]), node('dd', partName(realById.get(state[type]))));
          parts.append(pair);
        }
        const full = node('details', '', 'real-saved-parts');
        full.open = expanded.has(entry.name);
        const slots = realSlotsFor(state);
        const disclosure = node(
          'summary',
          Object.keys(categories).some(type => state[type] === emptySlot)
            ? 'Ver montaje incompleto'
            : slots.length > 8
              ? 'Ver las ' + slots.length + ' piezas'
              : 'Ver las 8 piezas'
        );
        disclosure.setAttribute('aria-label', disclosure.textContent + ' de ' + entry.name);
        const list = node('dl', '', 'real-saved-parts-list');
        for (const type of slots) {
          const label = slotLabels[type];
          const part = realById.get(state[type]),
            name = partName(part);
          const row = node('div'),
            term = node('dt', label),
            value = node('dd');
          if (!part) {
            value.textContent = name;
            row.append(term, value);
            list.append(row);
            continue;
          }
          value.append(officialLink(name, part, 'Ficha oficial de ' + name));
          if (part.reference !== name) value.append(node('small', part.reference, 'subtle'));
          row.append(term, value);
          list.append(row);
        }
        full.append(disclosure, list);
        info.append(identity, parts, full);
        const controls = node('div', '', 'saved-build-controls');
        const load = mkBtn('Cargar', 'part-jump real-saved-load', 'Cargar montaje real: ' + entry.name, () => {
          if (serializeRealBuildCode(getChosen()) === entry.code) {
            realSavedStatus.textContent = 'Ya estás usando este montaje.';
            return;
          }
          const before = {...getChosen()};
          if (!setSelection({...state})) return;
          previousSavedLoad = {before, entry};
          syncSavedLoadUndo();
          trackEvent('build_loaded_saved', {pieces_count: Object.values(state).filter(id => id !== emptySlot).length});
          realSavedStatus.textContent = 'Montaje real cargado: ' + entry.name + '. Puedes deshacer la carga.';
        });
        load.setAttribute('aria-describedby', status.id);
        const compareSaved = mkBtn('Comparar', 'part-jump real-saved-compare', 'Comparar con mi montaje actual: ' + entry.name, () =>
          showSavedComparison(entry)
        );
        compareSaved.setAttribute('aria-controls', diffPanel.id);
        const copy = mkBtn('Enlace', 'part-jump', 'Copiar enlace de montaje real: ' + entry.name, () =>
          copyRealBuild(state, realSavedStatus, realSavedCopyLink)
        );
        copy.hidden = !catalogBuildUrl(state, location.href);
        const renameButton = mkBtn('Renombrar', 'part-jump real-saved-rename', 'Renombrar montaje: ' + entry.name, () =>
          loadNames().then(
            ({rename}) => rename(entry),
            () => {
              realSavedStatus.textContent = 'No se pudo cargar. Comprueba tu conexión.';
            }
          )
        );
        renameButton.setAttribute('aria-haspopup', 'dialog');
        const remove = mkBtn('Eliminar', 'part-jump', 'Eliminar montaje real: ' + entry.name, () => {
          if (!confirm('¿Eliminar el montaje real guardado «' + entry.name + '»?')) return;
          realSaved = realSaved.filter(item => item !== entry);
          const saved = persistRealSaved();
          drawRealSaved();
          realSavedName.focus();
          realSavedStatus.textContent = saved ? 'Montaje real eliminado.' : 'Eliminado de esta sesión; no se pudo actualizar el guardado.';
        });
        const use = node('div', '', 'real-saved-use');
        use.setAttribute('role', 'group');
        use.setAttribute('aria-label', 'Usar el montaje');
        use.append(load, compareSaved);
        const manage = node('div', '', 'real-saved-manage');
        manage.setAttribute('role', 'group');
        manage.setAttribute('aria-label', 'Gestionar la copia');
        manage.append(copy, renameButton, remove);
        controls.append(use, manage);
        line.append(info, controls);
        return line;
      })
    );
    markCurrentRealSaved();
    syncSavedLoadUndo();
    diffPanel.hidden = diffLink.hidden = realSaved.length === 0;
    difference?.update(rename);
  }
  realSavedForm.addEventListener('submit', async event => {
    event.preventDefault();
    if (pendingStoredSaved) {
      try {
        await ensureFullCatalog();
      } catch {
        realSavedStatus.textContent = 'No se pudo cargar el catálogo completo. Tu montaje guardado no se ha cambiado; inténtalo de nuevo.';
        return;
      }
      if (pendingStoredSaved) {
        realSavedStatus.textContent = 'El catálogo aún no está completo. Tu montaje guardado no se ha cambiado; inténtalo de nuevo.';
        return;
      }
    }
    const name = normalizeBuildName(realSavedName.value),
      key = buildNameKey(name);
    const code = serializeRealBuildCode(getChosen());
    if (!name) {
      realSavedStatus.textContent = 'Escribe un nombre de hasta 40 caracteres.';
      return;
    }
    if (!code) {
      realSavedStatus.textContent = 'El montaje no tiene las ocho referencias válidas.';
      return;
    }
    if (realSaved.some(entry => buildNameKey(entry.name) === key)) {
      realSavedStatus.textContent = 'Ya existe un montaje real con ese nombre. Elige otro.';
      return;
    }
    if (realSaved.length >= savedBuildLimit) {
      realSavedStatus.textContent = 'Puedes guardar hasta ' + savedBuildLimit + ' montajes reales. Elimina uno para continuar.';
      return;
    }
    realSaved = [{name, code}, ...realSaved];
    const saved = persistRealSaved();
    realSavedName.value = '';
    drawRealSaved();
    trackEvent('build_saved', {pieces_count: Object.values(getChosen()).filter(id => id !== emptySlot).length});
    realSavedStatus.textContent = saved
      ? 'Montaje real guardado: ' + name + '.'
      : 'Guardado solo para esta sesión: el navegador no permite guardarlo en el dispositivo.';
  });
  drawRealSaved();
  const isKept = code => realSaved.some(entry => entry.code === code);
  return {
    // Guarda sin preguntar el montaje que va a sustituirse. False si no hay sitio.
    canKeep: build => isKept(serializeRealBuildCode(build)) || (!pendingStoredSaved && realSaved.length < savedBuildLimit),
    async keep(build) {
      const code = serializeRealBuildCode(build);
      if (isKept(code)) return true;
      const {suggestedName} = await import('./build-name.js?v=3.49').catch(() => ({}));
      if (!code || !suggestedName || pendingStoredSaved || realSaved.length >= savedBuildLimit) return false;
      const name = suggestedName(
        build,
        realSaved.map(entry => entry.name)
      );
      realSaved = [{name, code}, ...realSaved];
      const saved = persistRealSaved();
      drawRealSaved();
      return saved;
    },
    // Cambios hechos en otra pestaña; las copias que siguen igual conservan su objeto.
    getSaved: () => (pendingStoredSaved ? null : realSaved),
    replaceSaved(list) {
      realSaved = list.map(entry => realSaved.find(old => old.name === entry.name && old.code === entry.code) ?? entry);
      drawRealSaved();
    },
    drawDifference: () => difference?.draw(),
    markCurrent: markCurrentRealSaved,
    hasPending: () => Boolean(pendingStoredSaved),
    clearLoadUndo() {
      if (previousSavedLoad) {
        previousSavedLoad = null;
        syncSavedLoadUndo();
        realSavedStatus.textContent = '';
      }
    },
    hydrate() {
      if (!pendingStoredSaved) return;
      const hydrated = normalizeRealSavedBuilds(pendingStoredSaved);
      pendingStoredSaved = null;
      if (!userModifiedSaved) realSaved = hydrated;
      else {
        const keys = new Set(realSaved.map(e => buildNameKey(e.name)));
        for (const entry of hydrated) {
          if (realSaved.length >= savedBuildLimit) break;
          const key = buildNameKey(entry.name);
          if (!keys.has(key)) {
            keys.add(key);
            realSaved.push(entry);
          }
        }
        persistRealSaved();
      }
      drawRealSaved();
    }
  };
}
