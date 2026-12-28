import {categories, secondaryStorageSlot, slotLabels, slotPartType} from './builder-common.js?v=3.49';
import {realById} from './real-catalog-core.js?v=3.49';
import {$, node, setText} from './dom-utils.js?v=3.49';
import {reviewCountLabel} from './build-summary-view.js?v=3.49';

// Alternativas: el modo «Cambiar pieza» del catálogo. Recuerda los filtros de
// cada pieza y los del catálogo general, a dónde volver y el último cambio
// para poder deshacerlo. app.js guarda la selección y pinta los resultados.
export function createReplacement({
  search,
  category,
  advanced,
  getChosen,
  setSelection,
  getPage,
  slotId,
  partName,
  getComparisonView,
  isPlainLinkActivation,
  readCatalogDraft,
  applyCatalogDraft,
  startAlternativeFilters,
  clearFilterValues,
  markFilterTouched,
  refreshCandidateChecker,
  prefetchCatalog,
  showParts,
  resetPage,
  focusCatalogPage,
  focusCatalogSearch,
  setCatalogOpen,
  closeDcModal,
  openBuildTab
}) {
  let replacementType = null,
    lastSwap = null,
    alternativesFromSummary = false;
  const replacementPanel = $('#real-replace'),
    replacementTitle = $('#real-replace-title');
  const dockBack = $('#real-dock-back');
  const dockBackLong = dockBack.querySelector('.real-dock-label'),
    dockBackShort = dockBack.querySelector('.real-dock-short');
  const replacementCurrent = $('#real-replace-current'),
    replacementReference = $('#real-replace-reference'),
    replacementStatus = $('#real-replace-status');
  const replacementUndo = $('#real-replace-undo'),
    replacementBack = $('#real-replace-back'),
    replacementReview = $('#real-replace-review');
  const jump = $('#real-replace-jump'),
    jumpTarget = $('#real-replace-target'),
    jumpPanel = $('#real-replace-switch');
  const returnToCatalog = $('#real-replace-catalog');
  let generalCatalogDraft = null,
    generalAdvancedOpen = null;
  const categoryFilter = $('#real-category-filter');
  let jumpContext = null;
  const alternativeDrafts = new Map();
  function applyAlternativeDraft(type) {
    const draft = alternativeDrafts.get(type);
    if (draft) applyCatalogDraft(draft);
    else startAlternativeFilters();
  }
  for (const [type, label] of Object.entries(categories)) {
    const option = node('option', label);
    option.value = type;
    jumpTarget.append(option);
  }
  function jumpToPart(event) {
    const type = jumpTarget.value;
    if (!replacementType || !Object.hasOwn(categories, type) || type === replacementType) return;
    event.preventDefault();
    browseAlternatives(type, event, {fromSummary: alternativesFromSummary});
  }
  // A submit event does not retain the pointer that activated the button.
  jump.querySelector('[type=submit]').addEventListener('click', event => {
    if (isTouchActivation(event)) jumpToPart(event);
  });
  jump.addEventListener('submit', event => {
    event.preventDefault();
    jumpToPart(event);
  });
  const replacementCompare = $('#real-replace-compare'),
    replacementCompareNote = $('#real-replace-compare-note');
  replacementCompare.addEventListener('click', () => {
    if (replacementType && category.value === slotPartType(replacementType)) getComparisonView().change(getChosen()[replacementType]);
  });
  function showReplacementCompare() {
    if (!replacementType || category.value !== slotPartType(replacementType)) return;
    const part = realById.get(getChosen()[replacementType]);
    replacementCompare.parentElement.hidden = !part;
    if (!part) return;
    const active = getComparisonView().has(part.id);
    const restriction = getComparisonView().restriction(part);
    replacementCompare.setAttribute('aria-pressed', String(active));
    replacementCompare.setAttribute('aria-disabled', String(Boolean(restriction)));
    replacementCompareNote.textContent = restriction || (active ? 'Incluida en la comparación.' : 'Añádela sin cambiar tu montaje.');
    replacementCompareNote.classList.toggle('visually-hidden', !restriction);
  }
  function restoreGeneralAdvanced() {
    if (generalAdvancedOpen !== null) advanced.open = generalAdvancedOpen;
    generalAdvancedOpen = null;
  }
  function updateAlternativeReturn() {
    const fromSummary = Boolean(replacementType) && alternativesFromSummary;
    const href = fromSummary ? '#real-summary-title' : replacementType ? '#' + slotId(replacementType) : '#real-builder';
    const longLabel = fromSummary ? 'Volver a tus piezas' : replacementType ? 'Volver a mi pieza' : 'Volver al montaje';
    const shortLabel = fromSummary ? 'Tus piezas' : replacementType ? 'Mi pieza' : 'Montaje';
    if (dockBack.getAttribute('href') !== href) dockBack.setAttribute('href', href);
    if (dockBackLong.textContent !== longLabel) {
      dockBack.setAttribute('aria-label', longLabel);
      dockBackLong.textContent = longLabel;
      dockBackShort.textContent = shortLabel;
    }
    const panelLabel = fromSummary ? longLabel : 'Volver a mi PC';
    if (replacementBack.getAttribute('href') !== href) replacementBack.setAttribute('href', href);
    if (replacementBack.textContent !== panelLabel) replacementBack.textContent = panelLabel;
  }
  function returnToSummaryPiece(event) {
    if (!isPlainLinkActivation(event) || !replacementType || !alternativesFromSummary) return;
    const target = document.getElementById('real-summary-alternatives-' + replacementType);
    if (!target) return;
    try {
      history.replaceState(history.state, '', '#real-summary-title');
    } catch {
      return;
    }
    event.preventDefault();
    $('#real-summary-panel').open = true;
    openBuildTab('compat', target);
  }
  for (const link of [replacementBack, dockBack]) link.addEventListener('click', returnToSummaryPiece);
  function showReplacement(current) {
    if (replacementType && category.value !== slotPartType(replacementType)) {
      restoreGeneralAdvanced();
      replacementType = null;
      lastSwap = null;
      alternativeDrafts.clear();
      generalCatalogDraft = null;
      refreshCandidateChecker();
    }
    updateAlternativeReturn();
    replacementPanel.hidden = !replacementType;
    returnToCatalog.hidden = !replacementType || !generalCatalogDraft;
    jumpPanel.hidden = !replacementType;
    categoryFilter.hidden = Boolean(replacementType);
    if (jumpContext !== replacementType) {
      jumpContext = replacementType;
      jumpPanel.open = false;
      jumpTarget.value = '';
      for (const option of jumpTarget.options) option.disabled = option.value !== '' && option.value === replacementType;
    }
    if (replacementType) search.setAttribute('aria-describedby', 'real-replace-title real-replace-current');
    else search.removeAttribute('aria-describedby');
    if (!replacementType) {
      replacementStatus.textContent = '';
      return;
    }
    const part = realById.get(getChosen()[replacementType]),
      model = partName(part);
    setText(replacementReference, part?.reference ?? '');
    const title = (part ? 'Cambiar pieza: ' : 'Elegir pieza: ') + slotLabels[replacementType];
    if (replacementTitle.textContent !== title) replacementTitle.textContent = title;
    if (replacementCurrent.textContent !== model) replacementCurrent.textContent = model;
    replacementUndo.hidden = replacementReview.hidden = !lastSwap;
    if (lastSwap) {
      const changed = partName(realById.get(getChosen()[lastSwap.type]));
      const message =
        'Pieza cambiada: ' + slotLabels[lastSwap.type] + ' · ' + changed + '. ' + reviewCountLabel(current.issues, current.warnings) + '.';
      if (replacementStatus.textContent !== message) replacementStatus.textContent = message;
    }
    showReplacementCompare();
  }
  function clearCatalogFilters({switchingAlternative = false} = {}) {
    replacementType = null;
    if (!switchingAlternative) {
      restoreGeneralAdvanced();
      lastSwap = null;
      alternativeDrafts.clear();
      generalCatalogDraft = null;
      refreshCandidateChecker();
    }
    category.value = '';
    clearFilterValues();
  }
  function isTouchActivation(event) {
    return (
      event?.pointerType === 'touch' ||
      event?.sourceCapabilities?.firesTouchEvents ||
      (!event?.pointerType && event?.detail > 0 && document.defaultView?.matchMedia?.('(pointer:coarse)').matches)
    );
  }
  let lastKeyboardActivation = null;
  function rememberKeyboardActivation(event) {
    if (event.isTrusted && (event.key === 'Enter' || event.key === ' ')) {
      lastKeyboardActivation = {target: event.target, at: performance.now()};
    }
  }
  for (const name of ['keydown', 'keyup']) document.addEventListener(name, rememberKeyboardActivation, true);
  document.addEventListener(
    'pointerdown',
    () => {
      lastKeyboardActivation = null;
    },
    true
  );
  function focusAfterAlternativeNavigation(event) {
    const view = document.defaultView;
    // Touch-first browsers can report a tap as a plain mouse click or a submit event.
    const touchFirst =
      view?.matchMedia?.('(pointer: coarse)').matches || (view?.navigator.maxTouchPoints > 0 && view.matchMedia?.('(hover: none)').matches);
    const target = event?.submitter ?? event?.currentTarget;
    const keyboard = Boolean(
      event?.isTrusted &&
      target &&
      lastKeyboardActivation?.target === target &&
      (event.type === 'submit' || event.detail === 0) &&
      performance.now() - lastKeyboardActivation.at < 500
    );
    lastKeyboardActivation = null;
    return {openKeyboard: !isTouchActivation(event) && (!touchFirst || keyboard)};
  }
  function browseAlternatives(type, event, {fromSummary = false} = {}) {
    closeDcModal(false);
    setCatalogOpen(true);
    alternativesFromSummary = fromSummary;
    const partType = slotPartType(type);
    const focus = focusAfterAlternativeNavigation(event);
    if (replacementType === type && category.value === partType) {
      updateAlternativeReturn();
      if (getPage() > 1) focusCatalogPage();
      else focusCatalogSearch(focus);
      return;
    }
    if (replacementType) alternativeDrafts.set(replacementType, readCatalogDraft());
    else {
      const draft = readCatalogDraft();
      generalAdvancedOpen = draft.advancedOpen;
      if (category.value || draft.page > 1 || draft.selectable || draft.values.some(Boolean)) {
        generalCatalogDraft = {...draft, category: category.value};
      }
    }
    clearCatalogFilters({switchingAlternative: true});
    markFilterTouched();
    category.value = partType;
    replacementType = type;
    refreshCandidateChecker();
    replacementStatus.textContent = '';
    applyAlternativeDraft(type);
    prefetchCatalog(partType);
    showParts();
    if (getPage() > 1) focusCatalogPage();
    else focusCatalogSearch(focus);
  }
  returnToCatalog.addEventListener('click', event => {
    if (!replacementType || !generalCatalogDraft) return;
    const draft = generalCatalogDraft;
    clearCatalogFilters();
    category.value = draft.category;
    applyCatalogDraft(draft);
    prefetchCatalog(draft.category);
    showParts();
    if (getPage() > 1) focusCatalogPage();
    else focusCatalogSearch(focusAfterAlternativeNavigation(event));
  });
  $('#real-replace-all').addEventListener('click', event => {
    clearCatalogFilters();
    resetPage();
    const focus = focusAfterAlternativeNavigation(event);
    if (focus.openKeyboard) search.focus();
    else focusCatalogSearch(focus);
  });
  function undoReplacement(comparisonId = null) {
    if (!lastSwap) return;
    const {type, before} = lastSwap;
    const next = {...getChosen()};
    if (type === secondaryStorageSlot && !before) delete next[secondaryStorageSlot];
    else next[type] = before;
    if (!setSelection(next)) return;
    replacementStatus.textContent = before
      ? 'Cambio deshecho. Recuperada: ' + partName(realById.get(before)) + '.'
      : 'Cambio deshecho. Segunda unidad retirada.';
    if (comparisonId) getComparisonView().focusPart(comparisonId, true);
    else search.focus();
  }
  replacementUndo.addEventListener('click', () => undoReplacement());
  // Antes de aplicar la selección: apunta si cambia la pieza que se busca.
  function recordSwap(next, fromCard, fromComparison) {
    const before = getChosen()[fromCard];
    if (fromCard && replacementType === fromCard && before !== next[fromCard]) lastSwap = {type: fromCard, before, fromComparison};
    else if (!fromCard || fromCard !== replacementType) lastSwap = null;
    if (!lastSwap) replacementStatus.textContent = '';
  }
  return {
    getType: () => replacementType,
    // Al volver a la página se sigue cambiando la misma pieza.
    resume: type => {
      replacementType = type;
      refreshCandidateChecker();
    },
    getLastSwap: () => lastSwap,
    recordSwap,
    show: showReplacement,
    showCompare: showReplacementCompare,
    browse: browseAlternatives,
    undo: undoReplacement,
    clearFilters: clearCatalogFilters,
    forgetDraft: () => alternativeDrafts.delete(replacementType)
  };
}
