import {categories, partPagePath, slotLabels, slotPartType} from './builder-common.js?v=3.49';
import {emptySlot, filterRealParts, isFullCatalogLoaded, isTypeLoaded, realById, realCandidateChecker} from './real-catalog-core.js?v=3.49';
import {priceOrderKeys} from './price-view.js?v=3.49';
import {$, mkBtn, node} from './dom-utils.js?v=3.49';

// Buscador rápido de cabecera: resultados, filtro por componente y selección
// directa. El estado del montaje entra por callbacks para no duplicarlo.
export function createQuickSearch({
  online,
  partName,
  partPhoto,
  priceStateNode,
  getChosen,
  setSelection,
  getReplacementType,
  getCatalogLoadError,
  targetSlotFor,
  getBuildSlots,
  prefetchCatalog,
  browseAlternatives,
  clearCatalogFilters,
  resetPage,
  focusCatalogSearch,
  search,
  category,
  markFilterTouched,
  openShopping,
  showDeltas,
  afterPick,
  onShortcut
}) {
  let slotFilter = null;
  let cheapest = false;
  let showingNext = false;
  const sortedBy = '.real-quick-sort [aria-pressed="true"]';
  const quickBox = $('#real-quick-search'),
    quickInput = $('#real-quick-search-input'),
    quickResults = $('#real-quick-search-results'),
    quickStatus = $('#real-quick-search-status');
  const quickChip = $('#real-quick-filter-chip'),
    quickChipLabel = $('#real-quick-filter-label'),
    quickChipClear = $('#real-quick-filter-clear');
  const defaultQuickPlaceholder = quickInput.placeholder;
  const quickLabel = type => slotLabels[type] ?? type;
  // Los datos cortos de cada pieza llegan aparte y rellenan las filas ya pintadas.
  let partFacts = null,
    factsLoad = null,
    help = null;
  const fillFacts = () => {
    if (partFacts)
      for (const el of quickResults.querySelectorAll('[data-facts]')) el.textContent = partFacts(realById.get(el.dataset.facts));
    else loadHelp().then(fillFacts, () => {});
  };
  // Datos cortos y lectura de frases («gráfica barata»): al usar el buscador.
  const loadHelp = () =>
    (factsLoad ??= import('./search-help.js?v=3.49')
      .then(m => {
        partFacts = m.partFacts;
        help = m.createSearchHelp({partName, onShortcut, close: closeQuickSearch, prefetchCatalog});
      })
      .catch(error => {
        factsLoad = null;
        throw error;
      }));
  let shown = 8;
  const quickTarget = part => (slotFilter && slotPartType(slotFilter) === part.type ? slotFilter : targetSlotFor(part.type));
  function syncQuickSlotHighlight() {
    for (const slotBtn of getBuildSlots().querySelectorAll('.real-slot')) {
      const active = slotBtn.dataset.type === getReplacementType() || slotBtn.dataset.type === slotFilter;
      if (active) slotBtn.setAttribute('aria-current', 'true');
      else slotBtn.removeAttribute('aria-current');
    }
  }
  function setOpen(open, next = false) {
    showingNext = next;
    quickResults.hidden = !open;
    quickInput.setAttribute('aria-expanded', String(open));
  }
  const closeQuickSearch = () => setOpen(false);
  function setQuickFilter(type, {focus = false, scroll = false, open = false} = {}) {
    slotFilter = type || null;
    const partType = slotFilter ? slotPartType(slotFilter) : '';
    const label = partType ? quickLabel(partType) : '';
    quickChipLabel.textContent = label;
    quickChip.dataset.type = partType;
    quickChip.hidden = !partType;
    quickChipClear.setAttribute('aria-label', label ? 'Quitar filtro de ' + label : 'Quitar filtro de componente');
    quickBox.classList.toggle('has-filter', Boolean(partType));
    quickInput.placeholder = label ? 'Buscar ' + label.toLowerCase() + ' (modelo o referencia)' : defaultQuickPlaceholder;
    syncQuickSlotHighlight();
    if (partType) prefetchCatalog(partType);
    if (scroll) quickBox.scrollIntoView?.({behavior: 'smooth', block: 'start'});
    if (focus) quickInput.focus({preventScroll: scroll});
    if (open) renderQuickSearch({forceOpen: true});
  }
  // Al tocar en pantalla, el foco va a la lista: en el buscador abriría el
  // teclado y taparía las piezas.
  function openQuickSearchForSlot(type, event) {
    if (slotFilter !== type) quickInput.value = '';
    quickStatus.textContent = '';
    const touch = event?.pointerType === 'touch';
    setQuickFilter(type, {focus: !touch, scroll: true, open: true});
    if (touch) (quickResults.querySelector(sortedBy) ?? document.activeElement).focus({preventScroll: true});
  }
  function clearQuickFilter() {
    setQuickFilter(null, {focus: true});
    if (quickInput.value.trim().length >= 2) {
      prefetchCatalog();
      renderQuickSearch({forceOpen: true});
      return;
    }
    quickResults.replaceChildren();
    closeQuickSearch();
    quickStatus.textContent = 'Filtro de componente quitado.';
  }
  function fitLevel(part, checker) {
    if (getChosen()[quickTarget(part)] === part.id) return 'current';
    const review = checker(part.id);
    return review?.issues.length ? 'issue' : review?.warnings.length ? 'pending' : 'ok';
  }
  // La pieza actual primero; después, compatibilidad, oferta vigente y precio.
  function sortForSlot(parts, checker) {
    const prices = priceOrderKeys(parts);
    const keys = new Map(
      parts.map(part => {
        const fit = part.browseOnly ? 4 : ['current', 'ok', 'pending', 'issue'].indexOf(fitLevel(part, checker));
        return [part, [fit, ...(prices.get(part.id) ?? [2, 0])]];
      })
    );
    return [...parts].sort((a, b) => {
      const x = keys.get(a),
        y = keys.get(b);
      return x[0] - y[0] || x[1] - y[1] || (cheapest ? x[2] - y[2] : 0);
    });
  }
  function sortControls() {
    const group = node('div', '', 'real-quick-sort');
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', 'Ordenar piezas');
    for (const label of ['Con precio primero', 'Más baratas']) {
      const mode = label === 'Más baratas';
      const button = mkBtn(label, 'real-quick-sort-option', '', () => {
        cheapest = mode;
        renderQuickSearch({forceOpen: true});
        quickResults.scrollTop = 0;
        quickResults.querySelector(sortedBy).focus();
      });
      button.setAttribute('aria-pressed', String(cheapest === mode));
      group.append(button);
    }
    return group;
  }
  // Con huecos libres se ofrece el siguiente; al completar el montaje, la lista de
  // compra; al cambiar una pieza de un montaje completo se vuelve a su tarjeta.
  function finishPick(part, slot, completed) {
    const slots = Object.keys(categories),
      empty = slots.filter(type => getChosen()[type] === emptySlot),
      next = empty.find(type => slots.indexOf(type) > slots.indexOf(slotPartType(slot))) ?? empty[0];
    const showBuild = () => {
      closeQuickSearch();
      (document.getElementById('real-slot-' + slot) ?? quickInput).focus();
    };
    quickInput.value = '';
    setQuickFilter(null);
    quickStatus.textContent = 'Elegido: ' + slotLabels[slot] + ' · ' + partName(part) + '.';
    if (afterPick(slot)) {
      closeQuickSearch();
      return;
    }
    if (!next && !(completed && online)) {
      showBuild();
      return;
    }
    const panel = node('div', '', 'real-quick-next'),
      actions = node('div', '', 'real-quick-actions'),
      go = next
        ? mkBtn('Siguiente: ' + quickLabel(next), 'button', '', event => openQuickSearchForSlot(next, event))
        : mkBtn('Ver lista de compra', 'button', '', () => {
            showBuild();
            openShopping();
          });
    actions.append(go, mkBtn('Ver mi montaje', 'button muted', '', showBuild));
    panel.append(
      node('strong', slotLabels[slot] + ': ' + partName(part), 'real-quick-name'),
      node('p', next ? 'Piezas por elegir: ' + empty.length + '.' : 'Montaje completo.', 'subtle compact'),
      actions
    );
    quickResults.replaceChildren(panel);
    setOpen(true, true);
    go.focus();
  }
  function renderQuickSearch({forceOpen = false} = {}) {
    const query = quickInput.value.trim(),
      filterType = slotFilter ? slotPartType(slotFilter) : '';
    if (!filterType && query.length < 2) {
      quickResults.replaceChildren();
      closeQuickSearch();
      return;
    }
    if (filterType && !forceOpen && !query && quickResults.hidden) return;
    const checker = realCandidateChecker(getChosen(), {slot: slotFilter || getReplacementType()});
    const loaded = filterType ? isTypeLoaded(filterType) : isFullCatalogLoaded();
    const reading = loaded && query ? help?.understood(query, filterType, checker) : null,
      hints = reading?.hints ?? [],
      asText = !reading?.label;
    const raw = reading?.parts ?? filterRealParts(query, filterType, {pricesOf: priceOrderKeys});
    const matches = filterType && asText && (!query || cheapest) ? sortForSlot(raw, checker) : raw;
    if (query && !help)
      loadHelp().then(
        () => quickInput.value.trim() === query && !quickResults.hidden && refreshIfOpen(),
        () => {}
      );
    quickResults.replaceChildren();
    if (reading?.label) quickResults.append(node('p', reading.label, 'subtle compact search-label'));
    if (hints.length) quickResults.append(help.shortcutList(hints));
    if (!matches.length && hints.length) {
      // Los atajos ya son la respuesta.
    } else if (!matches.length && (!loaded || reading?.loading)) {
      if (getCatalogLoadError()) {
        quickResults.append(
          node('p', 'No se pudo cargar el catálogo completo. Comprueba tu conexión.', 'subtle compact real-quick-empty'),
          mkBtn('Reintentar carga', 'button muted', '', () => {
            prefetchCatalog(loaded ? '' : filterType);
            renderQuickSearch({forceOpen: true});
            quickInput.focus();
          })
        );
      } else quickResults.append(node('p', 'Cargando catálogo...', 'subtle compact real-quick-empty'));
    } else if (!matches.length) {
      const label = filterType ? quickLabel(filterType) : '';
      quickResults.append(
        node(
          'p',
          query
            ? 'Sin coincidencias' + (label && ' en ' + label) + ' para «' + query + '».'
            : 'No hay piezas disponibles en esta categoría.',
          'subtle compact real-quick-empty'
        )
      );
    } else {
      if (filterType && asText) quickResults.append(sortControls());
      const list = node('ul', '', 'real-quick-list');
      list.setAttribute('role', 'list');
      for (const part of matches.slice(0, asText ? 8 : shown)) {
        const item = node('li', '', 'real-quick-item'),
          info = node('div', '', 'real-quick-info'),
          top = node('div', '', 'real-quick-meta');
        const slot = quickTarget(part),
          active = getChosen()[slot] === part.id;
        // Con filtro, todas las filas dirían lo mismo.
        if (!filterType) top.append(node('span', slotLabels[slot], 'real-quick-cat'));
        // Con «para i5 12400f» se compara con esa pieza, no con el montaje.
        if (!part.browseOnly && !reading?.target) {
          const level = fitLevel(part, checker);
          const tag = node(
            'span',
            active ? 'En tu montaje' : level === 'issue' ? 'Conflicto' : level === 'pending' ? 'Con avisos' : 'Compatible',
            'real-quick-badge'
          );
          tag.dataset.level = level;
          top.append(tag);
        }
        const facts = node('small', '', 'real-quick-facts');
        facts.dataset.facts = part.id;
        info.append(node('strong', partName(part), 'real-quick-name'), facts, top, priceStateNode(part));
        const actions = node('div', '', 'real-quick-actions');
        if (!part.browseOnly) {
          const pick = mkBtn(
            active ? 'Elegida' : 'Elegir',
            'button' + (active ? ' muted' : ''),
            'Elegir ' + partName(part) + ' en ' + slotLabels[slot],
            () => {
              const completed = getChosen()[slot] === emptySlot;
              if (!setSelection({...getChosen(), [slot]: part.id}, slot)) return;
              finishPick(part, slot, completed);
            }
          );
          pick.disabled = active;
          actions.append(pick);
        }
        if (online) {
          const details = node('a', 'Ver ficha', 'button muted');
          details.href = partPagePath(part);
          details.dataset.analyticsEvent = 'select_item';
          details.dataset.partId = part.id;
          details.dataset.partType = part.type;
          details.dataset.origin = 'quick_search';
          details.setAttribute('aria-label', 'Ver ficha técnica de ' + partName(part));
          actions.append(details);
        } else
          actions.append(
            mkBtn('Ver ficha', 'button muted', 'Ver ' + partName(part) + ' en el catálogo', () => {
              clearCatalogFilters();
              markFilterTouched();
              search.value = part.reference;
              category.value = part.type;
              resetPage();
              closeQuickSearch();
              focusCatalogSearch({openKeyboard: false});
            })
          );
        const thumb = partPhoto(part, 'real-quick-thumb', () => item.classList.remove('real-quick-item-photo'));
        if (thumb) {
          thumb.alt = '';
          thumb.setAttribute('aria-hidden', 'true');
          if (thumb.complete && thumb.naturalWidth > 0) thumb.dataset.loaded = '1';
          else
            thumb.addEventListener(
              'load',
              () => {
                thumb.dataset.loaded = '1';
              },
              {once: true}
            );
          item.classList.add('real-quick-item-photo');
          item.append(thumb);
        }
        item.append(info, actions);
        list.append(item);
      }
      quickResults.append(list);
      fillFacts();
      showDeltas(quickResults, quickTarget);
      if (!asText) {
        // El catálogo no entiende la frase: el resto se ve aquí mismo.
        if (matches.length > shown)
          quickResults.append(
            mkBtn('Ver más (' + (matches.length - shown) + ')', 'button muted real-quick-all', '', () => {
              const first = shown;
              shown += 16;
              renderQuickSearch({forceOpen: true});
              quickResults.querySelectorAll('.real-quick-item')[first]?.querySelector('button:not(:disabled),a')?.focus();
            })
          );
      } else if (matches.length > 8 || (filterType && loaded && matches.length)) {
        quickResults.append(
          mkBtn(
            (matches.length === 1 ? 'Ver el modelo' : 'Ver los ' + matches.length + (filterType ? ' modelos' : ' resultados')) +
              (filterType ? ' de ' + quickLabel(filterType).toLowerCase() : '') +
              ' en el catálogo →',
            'button muted real-quick-all',
            '',
            event => {
              closeQuickSearch();
              if (slotFilter) {
                const target = slotFilter;
                setQuickFilter(null);
                browseAlternatives(target, event);
                if (query) {
                  search.value = query;
                  resetPage();
                }
              } else {
                clearCatalogFilters();
                markFilterTouched();
                search.value = query;
                resetPage();
                focusCatalogSearch({openKeyboard: false});
              }
            }
          )
        );
      }
    }
    setOpen(true);
    quickStatus.textContent = !matches.length
      ? reading?.label || (hints.length ? hints.map(({title}) => title).join('. ') : quickResults.firstElementChild.textContent)
      : matches.length === 1
        ? '1 coincidencia.'
        : matches.length + ' coincidencias.';
  }
  quickInput.addEventListener('input', () => {
    quickStatus.textContent = '';
    shown = 8;
    if (slotFilter) prefetchCatalog(slotPartType(slotFilter));
    else if (quickInput.value.trim().length >= 2) prefetchCatalog();
    renderQuickSearch({forceOpen: Boolean(slotFilter)});
  });
  for (const ev of ['focus', 'click'])
    quickInput.addEventListener(ev, () => {
      if (slotFilter && quickResults.hidden) renderQuickSearch({forceOpen: true});
    });
  quickChipClear.addEventListener('click', clearQuickFilter);
  quickInput.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !quickResults.hidden) {
      event.preventDefault();
      closeQuickSearch();
    } else if (event.key === 'ArrowDown' && !quickResults.hidden) {
      event.preventDefault();
      quickResults.querySelector('button:not(:disabled),a[href]')?.focus();
    } else if (event.key === 'Backspace' && slotFilter && !quickInput.value) {
      event.preventDefault();
      clearQuickFilter();
    }
  });
  quickResults.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !quickResults.hidden) {
      event.preventDefault();
      // Foco antes de cerrar: con filtro activo, enfocar el buscador cerrado lo reabre.
      quickInput.focus();
      closeQuickSearch();
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      const btns = [...quickResults.querySelectorAll('button:not(:disabled),a[href]')];
      const idx = btns.indexOf(document.activeElement);
      if (idx < 0) return;
      event.preventDefault();
      if (event.key === 'ArrowUp' && idx === 0) quickInput.focus();
      else btns[Math.min(btns.length - 1, Math.max(0, idx + (event.key === 'ArrowDown' ? 1 : -1)))].focus();
    }
  });
  document.addEventListener('click', event => {
    // composedPath incluye botones ya retirados de la página.
    const inside = event.composedPath().some(el => el === quickBox || el.classList?.contains('real-slot'));
    if (!quickResults.hidden && !inside) closeQuickSearch();
  });
  function refreshIfOpen() {
    if (quickResults.hidden || showingNext) return;
    const focused = document.activeElement,
      inside = quickResults.contains(focused),
      same = [sortedBy, '.real-quick-all'].find(selector => focused?.matches(selector));
    renderQuickSearch();
    if (inside) ((same && quickResults.querySelector(same)) ?? quickInput).focus({preventScroll: true});
  }
  return {refreshIfOpen, closeQuickSearch, openForSlot: openQuickSearchForSlot, getSlotFilter: () => slotFilter};
}
