import {categories, partPagePath, slotLabels, slotPartType} from './builder-common.js?v=3.49';
import {emptySlot, filterRealParts, isFullCatalogLoaded, isTypeLoaded, realById, realCandidateChecker} from './real-catalog-core.js?v=3.49';
import {priceOrderKeys, pricesFailed, pricesPending} from './price-view.js?v=3.49';
import {ownSlots} from './bought-parts.js?v=3.49';
import {$, mkBtn, node} from './dom-utils.js?v=3.49';

const chipName = part => /\b(?:RTX|GTX|GT|RX|Arc)\s*[AB]?\d+(?:\s*(?:Ti|SUPER|XTX?|GRE)\b)*/i.exec(part.model)?.[0] ?? part.model;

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
  slotId,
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
  // Solo esta apertura puede devolver al paso o a la lista que la originó.
  let origin = null;
  let cheapest = false;
  let showingNext = false;
  const sortedBy = '.real-quick-sort [aria-pressed="true"]';
  const quickControls = 'button:not(:disabled),a[href],summary';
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
  }
  const closeQuickSearch = () => {
    origin = null;
    setOpen(false);
  };
  function setQuickFilter(type, {focus = false, scroll = false, open = false} = {}) {
    slotFilter = type || null;
    const partType = slotFilter ? slotPartType(slotFilter) : '';
    const label = partType ? quickLabel(partType) : '';
    quickChipLabel.textContent = label;
    quickChip.dataset.type = partType;
    quickChip.hidden = !partType;
    quickChipClear.setAttribute('aria-label', label ? 'Quitar filtro de ' + label : 'Quitar filtro de componente');
    quickBox.classList.toggle('has-filter', Boolean(partType));
    quickInput.placeholder = label ? 'Buscar…' : defaultQuickPlaceholder;
    syncQuickSlotHighlight();
    if (partType) prefetchCatalog(partType);
    if (scroll) quickBox.scrollIntoView?.({behavior: 'instant', block: 'start'});
    if (open) renderQuickSearch({forceOpen: true});
    if (focus) quickInput.focus({preventScroll: scroll});
  }
  // WebKit puede emitir el clic como ratón tras un toque. Se recuerda el botón
  // de ese gesto sin confundirlo con Enter (detail 0) o un ratón de verdad.
  let tapped = null;
  document.addEventListener(
    'pointerdown',
    event => {
      tapped = event.pointerType === 'touch' ? event.target.closest?.('button') : null;
    },
    true
  );
  function openQuickSearchForSlot(type, event, from = null) {
    origin = from;
    if (slotFilter !== type || from) quickInput.value = '';
    shown = 8;
    quickStatus.textContent = '';
    const touch = event?.pointerType === 'touch' || (tapped && event?.detail > 0 && event.currentTarget === tapped);
    // Con el dedo no sale el teclado y la lista puede ser más alta. Se decide al abrir:
    // si cambiara al mover el foco, los botones se desplazarían bajo el dedo.
    quickBox.classList.toggle('is-tall', touch);
    setQuickFilter(type, {focus: !touch, scroll: true, open: true});
    if (touch) (quickResults.querySelector(sortedBy) ?? quickResults.querySelector('.real-quick-back'))?.focus({preventScroll: true});
  }
  function clearQuickFilter() {
    origin = null;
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
  function fitNote(part, checker) {
    const {issues, warnings} = checker(part.id);
    const [first, ...others] = [...issues, ...warnings];
    const note = node('div', '', 'real-quick-note');
    note.dataset.level = issues.length ? 'issue' : 'pending';
    const reason = node('span', first);
    reason.id = 'quick-reason-' + part.id;
    note.append(reason);
    if (others.length) {
      const details = node('details');
      const summary = node('summary', others.length === 1 ? 'Otro motivo' : 'Otros ' + others.length + ' motivos');
      summary.id = 'quick-more-' + part.id;
      details.append(summary);
      for (const message of others) details.append(node('p', message));
      note.append(details);
    }
    return note;
  }
  // Lo que cuesta hoy la pieza que se va a cambiar, para enseñar antes las de precio parecido.
  const currentCents = () => {
    const part = slotFilter && realById.get(getChosen()[slotFilter]);
    return (part && priceOrderKeys([part]).get(part.id)?.[1]) ?? null;
  };
  // La pieza actual primero; después, compatibilidad, oferta vigente y precio: de menor a
  // mayor o, si la actual tiene precio, de la más cercana a la más lejana.
  function sortForSlot(parts, checker) {
    const prices = priceOrderKeys(parts),
      current = cheapest ? null : currentCents(),
      turns = new Map();
    const keys = new Map(
      parts.map(part => {
        const fit = part.browseOnly ? 4 : ['current', 'ok', 'pending', 'issue'].indexOf(fitLevel(part, checker));
        return [part, [fit, ...(prices.get(part.id) ?? [2, 0])]];
      })
    );
    const byKeys = last => (a, b) => {
      const x = keys.get(a),
        y = keys.get(b);
      return x[0] - y[0] || x[1] - y[1] || last(a, b);
    };
    const cents = part => keys.get(part)[2],
      turn = part => turns.get(part) ?? 0;
    if (current === null) return [...parts].sort(byKeys((a, b) => (cheapest ? cents(a) - cents(b) : 0)));
    // De cada gráfica hay decenas de tarjetas a precios parecidos: por turnos, empezando
    // por la más barata de cada modelo, para que se vean modelos distintos.
    if (parts[0]?.type === 'gpu') {
      const seen = new Map();
      for (const part of [...parts].sort(byKeys((a, b) => cents(a) - cents(b)))) {
        const key = [...keys.get(part).slice(0, 2), chipName(part)].join();
        turns.set(part, seen.get(key) ?? 0);
        seen.set(key, turn(part) + 1);
      }
    }
    return [...parts].sort(byKeys((a, b) => turn(a) - turn(b) || Math.abs(cents(a) - current) - Math.abs(cents(b) - current)));
  }
  function sortControls(note = '') {
    const group = node('div', '', 'real-quick-sort');
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', 'Ordenar piezas');
    for (const mode of [false, true]) {
      const label = mode ? 'Más baratas' : currentCents() === null ? 'Con precio primero' : 'Parecidas primero';
      const button = mkBtn(label, 'real-quick-sort-option', '', () => {
        cheapest = mode;
        renderQuickSearch({forceOpen: true});
        quickResults.querySelector(sortedBy).focus();
      });
      button.setAttribute('aria-pressed', String(cheapest === mode));
      group.append(button);
    }
    if (note) group.append(node('small', note, 'real-quick-sort-note'));
    return group;
  }
  function returnWithoutPicking() {
    const back = origin?.back,
      slot = document.getElementById(slotId(slotFilter));
    closeQuickSearch();
    quickInput.value = quickStatus.textContent = '';
    setQuickFilter(null);
    slot?.focus();
    back?.();
  }
  // Con huecos libres se ofrece el siguiente; al completar el montaje, la lista de
  // compra; al cambiar una pieza de un montaje completo se vuelve a su tarjeta.
  function finishPick(part, slot, completed) {
    const slots = Object.keys(categories),
      own = ownSlots(getChosen()),
      empty = slots.filter(type => getChosen()[type] === emptySlot && !own.has(type)),
      next = empty.find(type => slots.indexOf(type) > slots.indexOf(slotPartType(slot))) ?? empty[0];
    const showBuild = () => {
      closeQuickSearch();
      (document.getElementById(slotId(slot)) ?? quickInput).focus();
    };
    quickInput.value = '';
    setQuickFilter(null);
    quickStatus.textContent = 'Elegido: ' + slotLabels[slot] + ' · ' + partName(part) + '.';
    const broken = afterPick(),
      picked = origin?.picked;
    if (broken) return closeQuickSearch();
    if (picked) {
      showBuild();
      return picked();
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
    const cleanRef = value => value.replace(/[^a-z0-9]/gi, '').toLowerCase();
    const needleRef = query ? cleanRef(query) : '';
    const isExactRef = part => Boolean(needleRef) && cleanRef(part.reference) === needleRef;
    const matches =
      filterType && asText
        ? !query || cheapest
          ? sortForSlot(raw, checker)
          : [...raw].sort((a, b) => Number(Boolean(a.browseOnly && !isExactRef(a))) - Number(Boolean(b.browseOnly && !isExactRef(b))))
        : raw;
    const hasOffers = filterType && asText && matches.length > 1 ? priceOrderKeys(raw).size > 0 : true;
    const sortNote =
      !hasOffers && cheapest
        ? pricesPending
          ? 'Cargando precios para ordenar.'
          : pricesFailed
            ? 'No se pudieron cargar los precios.'
            : 'Sin ofertas vigentes para ordenar por precio.'
        : '';
    if (query && !help)
      loadHelp().then(
        () => quickInput.value.trim() === query && !quickResults.hidden && refreshIfOpen(),
        () => {}
      );
    const body = node('div', '', 'real-quick-body'),
      footer = node('div', '', 'real-quick-footer');
    quickResults.replaceChildren(body);
    if (filterType) footer.append(mkBtn(origin?.backLabel ?? 'Volver a mi PC', 'button muted real-quick-back', '', returnWithoutPicking));
    if (reading?.label) body.append(node('p', reading.label, 'subtle compact search-label'));
    if (hints.length) body.append(help.shortcutList(hints));
    if (!matches.length && hints.length) {
      // Los atajos ya son la respuesta.
    } else if (!matches.length && (!loaded || reading?.loading)) {
      if (getCatalogLoadError()) {
        body.append(
          node('p', 'No se pudo cargar el catálogo completo. Comprueba tu conexión.', 'subtle compact real-quick-empty'),
          mkBtn('Reintentar carga', 'button muted', '', () => {
            prefetchCatalog(loaded ? '' : filterType);
            renderQuickSearch({forceOpen: true});
            quickInput.focus();
          })
        );
      } else body.append(node('p', 'Cargando catálogo...', 'subtle compact real-quick-empty'));
    } else if (!matches.length) {
      const label = filterType ? quickLabel(filterType) : '';
      body.append(
        node(
          'p',
          query
            ? 'Sin coincidencias' + (label && ' en ' + label) + ' para «' + query + '».'
            : 'No hay piezas disponibles en esta categoría.',
          'subtle compact real-quick-empty'
        )
      );
      if (filterType && query) {
        const actions = node('div', '', 'real-quick-actions real-quick-recover');
        if (query.length >= 2) actions.append(mkBtn('Buscar en todas las categorías', 'button', '', clearQuickFilter));
        actions.append(
          mkBtn('Borrar búsqueda', 'button muted', '', () => {
            quickInput.value = '';
            shown = 8;
            renderQuickSearch({forceOpen: true});
            quickInput.focus();
          })
        );
        body.append(actions);
      }
    } else {
      if (filterType && asText && matches.length > 1) body.append(sortControls(sortNote));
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
        let note;
        if (!part.browseOnly && !reading?.target) {
          const level = fitLevel(part, checker);
          const tag = node(
            'span',
            active ? 'En tu montaje' : level === 'issue' ? 'Conflicto' : level === 'pending' ? 'Con avisos' : 'Compatible',
            'real-quick-badge'
          );
          tag.dataset.level = level;
          top.append(tag);
          if (level === 'issue' || level === 'pending') note = fitNote(part, checker);
        }
        const facts = node('small', '', 'real-quick-facts');
        facts.dataset.facts = part.id;
        info.append(node('strong', partName(part), 'real-quick-name'), facts, top, priceStateNode(part));
        if (note) info.append(note);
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
          if (note) pick.setAttribute('aria-describedby', 'quick-reason-' + part.id);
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
        const tile = node('span', '', 'real-quick-frame photo-tile');
        const thumb = partPhoto(part, 'real-quick-thumb', () => {
          tile.remove();
          item.classList.remove('real-quick-item-photo');
        });
        if (thumb) {
          thumb.alt = '';
          thumb.setAttribute('aria-hidden', 'true');
          const loaded = () => (tile.dataset.loaded = '1');
          if (thumb.complete && thumb.naturalWidth > 0) loaded();
          else thumb.addEventListener('load', loaded, {once: true});
          item.classList.add('real-quick-item-photo');
          tile.append(thumb);
          item.append(tile);
        }
        item.append(info, actions);
        list.append(item);
      }
      body.append(list);
      fillFacts();
      showDeltas(quickResults, quickTarget);
      if (!asText) {
        // El catálogo no entiende la frase: el resto se ve aquí mismo.
        if (matches.length > shown)
          footer.append(
            mkBtn('Ver más (' + (matches.length - shown) + ')', 'button muted real-quick-all', '', () => {
              const first = shown;
              shown += 16;
              renderQuickSearch({forceOpen: true});
              quickResults.querySelectorAll('.real-quick-item')[first]?.querySelector('button:not(:disabled),a')?.focus();
            })
          );
      } else if (matches.length > 8 || (filterType && loaded && matches.length)) {
        footer.append(
          mkBtn(filterType ? 'Ver catálogo' : 'Ver catálogo (' + matches.length + ')', 'button muted real-quick-all', '', event => {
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
          })
        );
      }
    }
    if (footer.childElementCount) quickResults.append(footer);
    setOpen(true);
    quickStatus.textContent = !matches.length
      ? reading?.label || (hints.length ? hints.map(({title}) => title).join('. ') : body.firstElementChild.textContent)
      : (matches.length === 1 ? '1 coincidencia.' : matches.length + ' coincidencias.') + (sortNote ? ' ' + sortNote : '');
  }
  quickInput.addEventListener('input', () => {
    quickStatus.textContent = '';
    shown = 8;
    if (slotFilter) prefetchCatalog(slotPartType(slotFilter));
    else if (quickInput.value.trim().length >= 2) prefetchCatalog();
    renderQuickSearch({forceOpen: Boolean(slotFilter)});
  });
  // Al escribir sale el teclado: la lista vuelve a su altura normal.
  quickInput.addEventListener('focus', () => quickBox.classList.remove('is-tall'));
  for (const ev of ['focus', 'click'])
    quickInput.addEventListener(ev, () => {
      if (quickResults.hidden && (slotFilter || quickInput.value.trim().length >= 2)) renderQuickSearch({forceOpen: true});
    });
  quickChipClear.addEventListener('click', clearQuickFilter);
  quickInput.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !quickResults.hidden) {
      event.preventDefault();
      closeQuickSearch();
    } else if (event.key === 'ArrowDown' && (!quickResults.hidden || slotFilter || quickInput.value.trim().length >= 2)) {
      event.preventDefault();
      if (quickResults.hidden) renderQuickSearch({forceOpen: true});
      quickResults.querySelector(quickControls)?.focus();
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
      const btns = [...quickResults.querySelectorAll(quickControls)];
      const idx = btns.indexOf(document.activeElement);
      if (idx < 0) return;
      event.preventDefault();
      if (event.key === 'ArrowUp' && idx === 0) quickInput.focus();
      else btns[Math.min(btns.length - 1, Math.max(0, idx + (event.key === 'ArrowDown' ? 1 : -1)))].focus();
    }
  });
  quickBox.addEventListener('focusout', event => {
    if (event.relatedTarget && !quickBox.contains(event.relatedTarget)) closeQuickSearch();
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
      expanded = [...quickResults.querySelectorAll('details[open] summary')].map(summary => summary.id),
      same = [sortedBy, '.real-quick-all', '.real-quick-back'].find(selector => focused?.matches(selector)),
      offset = quickResults.firstElementChild?.scrollTop ?? 0;
    renderQuickSearch();
    for (const id of expanded) {
      const details = document.getElementById(id)?.closest('details');
      if (details) details.open = true;
    }
    if (offset && quickResults.firstElementChild) quickResults.firstElementChild.scrollTop = offset;
    if (!inside) return;
    // Las ofertas pueden llegar cuando ya se está recorriendo la lista con el teclado.
    const label = focused.getAttribute('aria-label');
    const target = same
      ? quickResults.querySelector(same)
      : label && [...quickResults.querySelectorAll('[aria-label]')].find(el => el.getAttribute('aria-label') === label);
    (target || document.getElementById(focused.id) || quickInput).focus();
  }
  return {refreshIfOpen, closeQuickSearch, openForSlot: openQuickSearchForSlot, getSlotFilter: () => slotFilter};
}
