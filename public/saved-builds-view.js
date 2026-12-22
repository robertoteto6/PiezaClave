import {categories, slotLabels, normalizeBuildName, buildNameKey, savedBuildLimit} from './builder-common.js?v=3.49';
import {
  emptySlot,
  realById,
  realSlotsFor,
  catalogBuildUrl,
  parseRealBuildCode,
  serializeRealBuildCode,
  normalizeRealSavedBuilds,
  realBuildDiff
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
  const diffBase = $('#real-diff-base'),
    diffTarget = $('#real-diff-target');
  const diffSwap = $('#real-diff-swap'),
    diffSwapStatus = $('#real-diff-swap-status');
  const diffSummary = $('#real-diff-summary'),
    diffParts = $('#real-diff-parts'),
    diffChecks = $('#real-diff-checks');
  const diffNav = $('#real-diff-nav');
  const diffOptions = () => [
    {value: 'current', shortName: 'Montaje actual', state: getChosen()},
    ...realSaved.map(entry => ({value: 'saved:' + buildNameKey(entry.name), shortName: entry.name, state: parseRealBuildCode(entry.code)}))
  ];
  function updateRealBuildDifferenceOptions(rename = null) {
    const firstCopy = diffPanel.hidden && realSaved.length > 0;
    diffPanel.hidden = diffLink.hidden = realSaved.length === 0;
    const choices = diffOptions();
    for (const [select, fallback] of [
      [diffBase, 'current'],
      [diffTarget, choices[1]?.value ?? 'current']
    ]) {
      const remembered =
        rename && select.value === 'saved:' + buildNameKey(rename.before) ? 'saved:' + buildNameKey(rename.after) : select.value;
      const optionFor = (choice, label) => {
        const option = node('option', label);
        option.value = choice.value;
        return option;
      };
      const [current, ...saved] = choices;
      const group = node('optgroup');
      group.label = 'Montajes guardados';
      group.append(...saved.map(choice => optionFor(choice, choice.shortName)));
      select.replaceChildren(optionFor(current, 'Actual'), ...(saved.length ? [group] : []));
      select.value = !firstCopy && choices.some(p => p.value === remembered) ? remembered : fallback;
    }
    drawRealBuildDifference();
  }
  function drawRealBuildDifference() {
    diffSwapStatus.textContent = '';
    if (diffPanel.hidden) {
      diffChecks.replaceChildren();
      return;
    }
    const choices = diffOptions();
    const a = choices.find(p => p.value === diffBase.value),
      b = choices.find(p => p.value === diffTarget.value);
    const diff = a && b ? realBuildDiff(a.state, b.state) : null;
    diffSwap.disabled = !diff || a.value === b.value;
    if (!diff) return;
    budgetView.compare(a.state, b.state);
    const count = diff.differences.length;
    diffSummary.textContent =
      count === 0
        ? 'No cambia ninguna pieza.'
        : count === 1
          ? 'Cambia 1 de ' + diff.total + ' categorías.'
          : count + ' de ' + diff.total + ' categorías cambian.';
    const shortcuts = [];
    diffParts.replaceChildren(
      ...diff.differences.map(({type, from, to}) => {
        const item = node('li'),
          pair = node('dl', '', 'real-diff-pair');
        const heading = node('h4', slotLabels[type], 'real-diff-part-title');
        heading.tabIndex = -1;
        heading.id = 'real-diff-part-' + type;
        for (const [side, choice, part] of [
          ['A', a, from],
          ['B', b, to]
        ]) {
          const column = node('div', '', 'real-diff-side');
          column.dataset.side = side;
          const value = node('dd', partName(part));
          if (part && part.reference !== part.model) value.append(node('small', part.reference, 'subtle'));
          column.append(node('dt', side + ' · ' + choice.shortName), value);
          pair.append(column);
        }
        if (count > 1) {
          const shortcut = node('button', slotLabels[type], 'button muted');
          shortcut.type = 'button';
          shortcut.setAttribute('aria-controls', heading.id);
          shortcut.addEventListener('click', () => focusSavedDifferenceAnchor(heading));
          shortcuts.push(shortcut);
        }
        item.append(heading, pair);
        return item;
      })
    );
    diffNav.replaceChildren(...shortcuts);
    diffNav.hidden = shortcuts.length === 0;
    const previousChecks = [...diffChecks.children];
    diffChecks.replaceChildren(
      ...[
        ['A', a, diff.checksA],
        ['B', b, diff.checksB]
      ].map(([side, choice, checks], index) => {
        const result = node('details'),
          previous = previousChecks[index];
        result.dataset.build = choice.value;
        if (previous?.dataset.build === choice.value) result.open = previous.open;
        const status = [];
        const issueCount = checks.issues.length,
          warningCount = checks.warnings.length;
        if (issueCount) status.push(issueCount === 1 ? '1 incompatibilidad' : issueCount + ' incompatibilidades');
        if (warningCount) status.push(warningCount === 1 ? '1 aviso pendiente' : warningCount + ' avisos pendientes');
        const summary = node('summary');
        const outcome = node('span', status.join(' · ') || 'Sin incidencias', 'real-diff-check-outcome');
        outcome.dataset.level = issueCount ? 'issue' : warningCount ? 'warning' : 'clear';
        summary.append(document.createTextNode(side + ' · ' + choice.shortName + ': '), outcome);
        result.append(summary);
        for (const [kind, label, notes] of [
          ['issue', 'Incompatibilidades', checks.issues],
          ['warning', 'Avisos pendientes', checks.warnings]
        ]) {
          if (!notes.length) continue;
          const group = node('div', '', 'real-diff-check-group');
          group.dataset.kind = kind;
          const heading = node('h5', label),
            list = node('ul');
          heading.id = 'real-diff-' + side.toLowerCase() + '-' + kind;
          list.setAttribute('aria-labelledby', heading.id);
          list.append(...notes.map(note => node('li', note)));
          group.append(heading, list);
          result.append(group);
        }
        if (!checks.issues.length && !checks.warnings.length)
          result.append(node('p', 'Sin conflictos en las comprobaciones básicas.', 'subtle compact'));
        return result;
      })
    );
  }
  diffBase.addEventListener('change', drawRealBuildDifference);
  diffTarget.addEventListener('change', drawRealBuildDifference);
  diffSwap.addEventListener('click', () => {
    if (diffSwap.disabled) return;
    const checksOpen = [...diffChecks.children].map(section => section.open);
    const before = diffBase.value;
    diffBase.value = diffTarget.value;
    diffTarget.value = before;
    drawRealBuildDifference();
    // Disclosures follow their builds when the columns switch sides.
    [...diffChecks.children].forEach((section, index) => {
      section.open = checksOpen[1 - index] ?? false;
    });
    const choices = diffOptions();
    const a = choices.find(choice => choice.value === diffBase.value);
    const b = choices.find(choice => choice.value === diffTarget.value);
    if (a && b) diffSwapStatus.textContent = 'Orden invertido. A: ' + a.shortName + '. B: ' + b.shortName + '.';
  });
  const diffReturn = $('#real-diff-return'),
    diffHeading = $('#real-build-difference-title');
  let diffReturnEntry = null;
  function setSavedComparisonReturn(entry) {
    diffReturnEntry = entry;
    diffReturn.textContent = entry ? 'Copia guardada' : 'Mis montajes';
    diffReturn.setAttribute('aria-label', entry ? 'Volver a la copia guardada' : 'Volver a mis montajes');
  }
  function showSavedComparison(entry) {
    setSavedComparisonReturn(entry);
    if (entry) {
      diffBase.value = 'current';
      diffTarget.value = 'saved:' + buildNameKey(entry.name);
      drawRealBuildDifference();
    }
    diffPanel.open = true;
    focusSavedDifferenceAnchor(diffHeading);
  }
  function focusSavedDifferenceAnchor(target) {
    updateRealAnchorOffset(target);
    target.focus({preventScroll: true});
    target.scrollIntoView({block: 'start'});
  }
  diffLink.addEventListener('click', event => {
    event.preventDefault();
    showSavedComparison(null);
  });
  diffReturn.addEventListener('click', () => {
    realSavedPanel.open = true;
    const rowAction = diffReturnEntry && savedLoadRow(diffReturnEntry)?.querySelector('.real-saved-compare');
    focusSavedDifferenceAnchor(rowAction || (diffLink.hidden ? $('#real-saved-title') : diffLink));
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
  function markCurrentRealSaved() {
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
  const renameDialog = $('#real-rename-dialog'),
    renameName = $('#real-rename-name'),
    renameError = $('#real-rename-error');
  let renamingEntry = null;
  function resetRenameError() {
    renameName.removeAttribute('aria-invalid');
    renameError.textContent = '';
  }
  function showRenameError(message) {
    renameName.setAttribute('aria-invalid', 'true');
    renameError.textContent = message;
    renameName.focus();
  }
  function startRename(entry) {
    renamingEntry = entry;
    renameName.value = entry.name;
    resetRenameError();
    renameDialog.showModal();
    renameName.select();
  }
  $('#real-rename-cancel').addEventListener('click', () => renameDialog.close());
  renameDialog.addEventListener('close', () => {
    if (!renameDialog.open) renamingEntry = null;
  });
  renameName.addEventListener('input', resetRenameError);
  $('#real-rename-form').addEventListener('submit', event => {
    event.preventDefault();
    const entry = renamingEntry,
      name = normalizeBuildName(renameName.value),
      key = buildNameKey(name);
    if (!entry || !realSaved.includes(entry)) {
      renameDialog.close();
      return;
    }
    if (!name) {
      showRenameError('Escribe un nombre de hasta 40 caracteres.');
      return;
    }
    if (realSaved.some(item => item !== entry && buildNameKey(item.name) === key)) {
      showRenameError('Ya existe un montaje con ese nombre. Elige otro.');
      return;
    }
    const before = entry.name;
    renameDialog.close();
    if (before === name) return;
    entry.name = name;
    const saved = persistRealSaved();
    drawRealSaved({before, after: name});
    (savedLoadRow(entry)?.querySelector('.real-saved-rename') ?? realSavedName).focus();
    realSavedStatus.textContent = saved
      ? 'Montaje renombrado: ' + name + '.'
      : 'Renombrado solo en esta sesión; no se pudo actualizar el guardado.';
  });

  function drawRealSaved(rename = null) {
    if (diffReturnEntry && !realSaved.includes(diffReturnEntry)) setSavedComparisonReturn(null);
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
          startRename(entry)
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
    updateRealBuildDifferenceOptions(rename);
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
    drawRealSaved();
    realSavedName.value = '';
    realSavedName.focus();
    trackEvent('build_saved', {pieces_count: Object.values(getChosen()).filter(id => id !== emptySlot).length});
    realSavedStatus.textContent = saved
      ? 'Montaje real guardado: ' + name + '.'
      : 'Guardado solo para esta sesión: el navegador no permite guardarlo en el dispositivo.';
  });
  drawRealSaved();
  return {
    drawDifference: drawRealBuildDifference,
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
