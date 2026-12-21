import {categories, slotPartType} from './builder-common.js?v=3.47';
import {
  realById,
  realComparison,
  realCompareLimit,
  realCompareParam,
  realClearanceLabel,
  catalogComparisonUrl
} from './real-catalog-core.js?v=3.47';
import {trackEvent} from './analytics.js?v=3.47';
import {$, node, mkBtn} from './dom-utils.js?v=3.47';

// Comparación técnica: bandeja de hasta tres fichas del mismo tipo, tabla
// con fotos y comprobaciones, enlace compartible y navegación por columnas.
// app.js decide qué ficha se compara y sigue siendo dueño del montaje.
export function createComparisonView({
  grid,
  search,
  category,
  getChosen,
  getCheckCandidate,
  getReplacementType,
  getLastSwap,
  getSharedCompare,
  setSelection,
  undoReplacement,
  targetSlotFor,
  partName,
  officialLink,
  makeSlotIcon,
  partPhotos,
  thumbZoomButton,
  photoGallery,
  showReplacementCompare,
  setCatalogOpen,
  clearanceEntries
}) {
  let compareIds = [],
    compareOpen = false,
    lastComparedCard = null;
  const comparison = $('#real-comparison'),
    comparisonTitle = $('#real-comparison-title');
  const compareTable = $('#real-compare-table'),
    compareJump = $('#real-compare-jump'),
    compareStatus = $('#real-compare-status'),
    compareBar = $('#real-compare-bar');
  const differences = $('#real-compare-differences'),
    differencesLabel = $('#real-compare-differences-label');
  const compareNav = $('#real-compare-nav'),
    compareLeft = $('#real-compare-left'),
    compareRight = $('#real-compare-right');
  const compareCurrent = $('#real-compare-current'),
    compareColumn = $('#real-compare-column');
  const compareShare = $('#real-compare-share'),
    compareShareStatus = $('#real-compare-share-status'),
    compareShareLink = $('#real-compare-share-link');
  function compareRestriction(part) {
    if (compareIds.includes(part.id)) return '';
    if (compareIds.length && realById.get(compareIds[0]).type !== part.type)
      return 'La comparación solo admite piezas del mismo tipo. Vacíala para cambiar de categoría.';
    if (compareIds.length >= realCompareLimit) return 'Ya hay 3 piezas en la comparación. Quita una para añadir otra.';
    return '';
  }
  function showCompareButtons() {
    for (const button of grid.querySelectorAll('button[data-compare-id]')) {
      const part = realById.get(button.dataset.compareId),
        restriction = compareRestriction(part);
      button.setAttribute('aria-pressed', String(compareIds.includes(part.id)));
      button.setAttribute('aria-disabled', String(Boolean(restriction)));
      button.title = restriction;
      if (restriction) button.setAttribute('aria-description', restriction);
      else button.removeAttribute('aria-description');
    }
  }
  function clearComparisonShare() {
    compareShareLink.hidden = true;
    compareShareLink.value = '';
    compareShareStatus.textContent = '';
    if (!getSharedCompare()) return;
    const url = new URL(location.href);
    if (!url.searchParams.has(realCompareParam)) return;
    url.searchParams.delete(realCompareParam);
    try {
      history.replaceState(null, '', url);
    } catch {
      /* la comparación funciona también sin cambiar la URL */
    }
  }
  compareShare.addEventListener('click', async () => {
    const href = catalogComparisonUrl(compareIds, location.href);
    if (!href) return;
    compareShareLink.hidden = true;
    try {
      if (!navigator.clipboard?.writeText) throw Error('Sin portapapeles');
      await navigator.clipboard.writeText(href);
      if (href === catalogComparisonUrl(compareIds, location.href)) compareShareStatus.textContent = 'Enlace de comparación copiado.';
      trackEvent('build_exported', {format: 'compare_link', pieces_count: compareIds.length});
    } catch {
      if (href !== catalogComparisonUrl(compareIds, location.href)) return;
      compareShareLink.value = href;
      compareShareLink.hidden = false;
      compareShareLink.focus();
      compareShareLink.select();
      compareShareStatus.textContent = 'Copia el enlace seleccionado.';
      trackEvent('build_exported', {format: 'compare_link', pieces_count: compareIds.length});
    }
  });
  function setCompareStatus(message, idle = false) {
    // Keep the live region mounted, including when the tray is visually collapsed.
    compareBar.toggleAttribute('data-idle', idle);
    compareStatus.textContent = message;
  }
  function changeComparison(id, cardButton) {
    const part = realById.get(id);
    const restriction = compareRestriction(part);
    if (restriction) {
      setCompareStatus(restriction);
      return;
    }
    const view = document.defaultView;
    const before = cardButton?.getBoundingClientRect();
    const idle = compareBar.hasAttribute('data-idle');
    compareIds = compareIds.includes(id) ? compareIds.filter(item => item !== id) : [...compareIds, id];
    if (compareIds.includes(id)) trackEvent('part_compared', {part_type: part.type, part_id: id, pieces_count: compareIds.length});
    clearComparisonShare();
    showComparison(true);
    // Keep the pressed card button in place when the tray above it changes height.
    if (view && before && before.top >= 0 && before.bottom <= view.innerHeight && idle !== compareBar.hasAttribute('data-idle')) {
      const shift = cardButton.getBoundingClientRect().top - before.top;
      if (Math.abs(shift) >= 1) view.scrollBy({top: shift, behavior: 'instant'});
    }
  }
  function focusComparisonPart(id, action = false) {
    const cell = [...compareTable.querySelectorAll('thead [data-compare-part]')].find(item => item.dataset.comparePart === id);
    focusVisibleComparisonTarget(action ? (cell?.querySelector('[data-compare-choose]') ?? cell) : cell);
  }
  function showComparison(announce = false) {
    const data = realComparison(compareIds);
    comparison.hidden = !(data && compareOpen);
    compareJump.hidden = !data;
    compareJump.setAttribute('aria-expanded', String(!comparison.hidden));
    showCompareButtons();
    showReplacementCompare();
    if (announce)
      setCompareStatus(
        data ? compareIds.length + ' de 3 piezas para comparar · ' + categories[data.type] + '.' : 'Comparación vacía.',
        !data
      );
    differencesLabel.hidden = compareIds.length < 2;
    compareShare.hidden = !catalogComparisonUrl(compareIds, location.href);
    if (!data) {
      compareOpen = false;
      lastComparedCard = null;
      differences.checked = false;
      compareTable.replaceChildren();
      updateCompareNav();
      return;
    }
    if (!compareOpen) return;
    comparisonTitle.textContent = 'Comparación técnica · ' + categories[data.type];
    const table = node('table');
    table.setAttribute('aria-labelledby', comparisonTitle.id);
    table.setAttribute('aria-describedby', 'real-compare-note');
    if (data.parts.length > 1) table.dataset.multiple = '';
    if (data.parts.length === 3) table.dataset.three = '';
    const head = node('thead'),
      headings = node('tr');
    const field = node('th', 'Dato');
    field.scope = 'col';
    const replacing = Boolean(getReplacementType() && slotPartType(getReplacementType()) === data.type && category.value === data.type);
    const anyPhoto = data.parts.some(p => partPhotos(p).length);
    headings.append(
      field,
      ...data.parts.map(part => {
        const cell = node('th', '', '');
        cell.scope = 'col';
        cell.dataset.comparePart = part.id;
        if (anyPhoto) {
          const box = node('div', '', 'real-compare-photo');
          const empty = () => {
            const m = node('div', '', 'real-compare-photo-empty');
            m.setAttribute('aria-hidden', 'true');
            m.append(makeSlotIcon(part.type));
            return m;
          };
          const btn = thumbZoomButton(
            part,
            'real-compare-thumb',
            'real-compare-photo-btn',
            () => box.replaceChildren(empty()),
            () => photoGallery(compareTable, 'th[data-compare-part]', 'comparePart', '.real-compare-thumb')
          );
          box.append(btn ?? empty());
          cell.append(box);
        }
        cell.append(node('span', partName(part), 'real-compare-part-name'));
        const slot = targetSlotFor(part.type);
        const active = getChosen()[slot] === part.id;
        if (active) {
          cell.dataset.currentPart = '';
          cell.tabIndex = -1;
          cell.append(node('span', 'En mi montaje', 'real-compare-current-tag'));
        }
        if (replacing) {
          const evidence = getCheckCandidate()(part.id);
          if (active && getLastSwap()?.fromComparison && getLastSwap().type === slot) {
            cell.append(mkBtn('Deshacer cambio', 'button muted real-compare-choice', '', () => undoReplacement(part.id)));
          } else if (!active && evidence && !evidence.issues.length) {
            const choose = mkBtn('Elegir esta pieza', 'button real-compare-choice', 'Elegir esta pieza: ' + partName(part), () => {
              if (!setSelection({...getChosen(), [slot]: part.id}, slot, true)) return;
              focusComparisonPart(part.id);
            });
            choose.dataset.compareChoose = '';
            cell.append(choose);
            if (evidence.warnings.length) {
              const pending = node('span', 'Hay comprobaciones pendientes', 'real-compare-choice-note');
              pending.id = 'real-compare-pending-' + part.id;
              choose.setAttribute('aria-describedby', pending.id);
              cell.append(pending);
            }
          } else if (!active) {
            cell.append(
              node('span', evidence ? 'No se puede elegir: incompatibilidad' : 'Solo ficha informativa', 'real-compare-choice-note')
            );
          }
        }
        const remove = mkBtn('Quitar', 'button muted real-compare-remove', 'Quitar de comparación: ' + partName(part), () => {
          const index = compareIds.indexOf(part.id);
          changeComparison(part.id);
          const buttons = [...compareTable.querySelectorAll('[data-compare-remove]')];
          (buttons[Math.min(index, buttons.length - 1)] ?? search).focus({preventScroll: buttons.length > 0});
        });
        remove.dataset.compareRemove = part.id;
        cell.append(remove);
        return cell;
      })
    );
    head.append(headings);
    const body = node('tbody');
    function appendRow(label, values) {
      const row = node('tr'),
        heading = node('th', label);
      heading.scope = 'row';
      row.append(heading);
      for (const value of values) {
        const cell = node('td');
        cell.append(value ?? 'No documentado');
        row.append(cell);
      }
      body.append(row);
    }
    for (const [label, values] of data.rows) {
      if (
        differences.checked &&
        data.parts.length > 1 &&
        (values.every(value => value === null) || values.every(value => value !== null && value === values[0]))
      )
        continue;
      appendRow(label, values);
    }
    appendRow(
      'Con mi montaje actual',
      data.parts.map(part => {
        const evidence = getCheckCandidate()(part.id),
          item = node('div');
        if (!evidence) {
          item.textContent = 'Ficha informativa: montaje sin comprobar.';
          return item;
        }
        const active = getChosen()[part.type] === part.id;
        const label = evidence.issues.length
          ? 'Incompatibilidad detectada'
          : evidence.warnings.length
            ? 'Quedan datos por comprobar'
            : 'Sin conflictos ni avisos para esta pieza';
        item.append(node('strong', label + (active ? ' · En tu montaje' : '')));
        if (!evidence.passes) {
          const list = node('ul');
          list.append(...evidence.issues.map(issue => node('li', issue)), ...evidence.warnings.map(note => node('li', note)));
          item.append(list);
        }
        return item;
      })
    );
    if (['case', 'gpu', 'psu', 'cooler'].includes(data.type)) {
      appendRow(
        'Espacio nominal en la caja',
        data.parts.map(part => {
          if (part.browseOnly) return 'Ficha informativa: espacio sin comprobar.';
          const rows = clearanceEntries({...getChosen(), [part.type]: part.id}).filter(
            row => part.type === 'case' || row.type === part.type
          );
          if (rows.length === 1) return realClearanceLabel(rows[0]);
          const list = node('ul', '', 'real-compare-clearance-list');
          list.append(...rows.map(row => node('li', row.label + ': ' + realClearanceLabel(row))));
          return list;
        })
      );
    }
    appendRow(
      'Fuente',
      data.parts.map(part => officialLink('Ficha oficial', part, 'Ficha oficial de ' + partName(part)))
    );
    table.append(head, body);
    const scroll = compareTable.scrollLeft;
    compareTable.replaceChildren(table);
    const previousColumn = compareColumn.value;
    compareColumn.replaceChildren(
      ...data.parts.map((part, index) => {
        const name = partName(part);
        const label = index + 1 + '. ' + name + (getChosen()[part.type] === part.id ? ' · En mi montaje' : '');
        const option = node('option', label);
        option.value = part.id;
        return option;
      })
    );
    if (data.parts.some(part => part.id === previousColumn)) compareColumn.value = previousColumn;
    compareTable.scrollLeft = scroll;
    updateCompareNav();
  }
  function updateCompareNav() {
    const remaining = compareTable.scrollWidth - compareTable.clientWidth;
    compareNav.hidden = comparison.hidden || remaining < 2;
    compareCurrent.hidden = !compareTable.querySelector('thead [data-current-part]');
    if (!compareNav.hidden) {
      const {left, right} = compareViewport();
      const cols = [...compareTable.querySelectorAll('thead [data-compare-part]')];
      let best = null,
        max = -1;
      for (const col of cols) {
        const rect = col.getBoundingClientRect();
        const visible = Math.min(right, rect.right) - Math.max(left, rect.left);
        if (visible >= Math.min(right - left, rect.width) - 2 && col.dataset.comparePart === compareColumn.value) {
          best = col;
          break;
        }
        if (visible > max) {
          best = col;
          max = visible;
        }
      }
      if (best) compareColumn.value = best.dataset.comparePart;
    }
    compareLeft.setAttribute('aria-disabled', String(compareTable.scrollLeft < 2));
    compareRight.setAttribute('aria-disabled', String(remaining - compareTable.scrollLeft < 2));
  }
  for (const [button, direction] of [
    [compareLeft, -1],
    [compareRight, 1]
  ]) {
    button.addEventListener('click', () => {
      if (button.getAttribute('aria-disabled') === 'true') return;
      const column = compareTable.querySelector('thead th:nth-child(2)');
      if (column) compareTable.scrollLeft += direction * column.offsetWidth;
      updateCompareNav();
    });
  }
  function compareViewport() {
    const labels = compareTable.querySelector('thead th:first-child');
    const inset = labels && getComputedStyle(labels).position === 'sticky' ? labels.offsetWidth : 0;
    const origin = compareTable.getBoundingClientRect().left + compareTable.clientLeft;
    return {left: origin + inset, right: origin + compareTable.clientWidth};
  }
  function goToCompareColumn(column, focus = false) {
    if (!column) return;
    const {left} = compareViewport();
    compareColumn.value = column.dataset.comparePart;
    compareTable.scrollLeft += column.getBoundingClientRect().left - left;
    updateCompareNav();
    if (focus) focusVisibleComparisonTarget(column);
  }
  function focusVisibleComparisonTarget(target) {
    if (!target) return;
    target.focus({preventScroll: true});
    const view = document.defaultView;
    if (!view) return;
    // Keep the horizontal alignment; only adjust the page's vertical scroll.
    const top = Math.max(8, $('.real-entry-links').getBoundingClientRect().bottom + 8);
    const available = view.innerHeight - top - 8;
    if (available <= 0) return;
    const rect = target.getBoundingClientRect();
    const visibleStart = Math.min(rect.height, 72, available);
    if (rect.top < top || rect.top + visibleStart > view.innerHeight - 8) {
      view.scrollBy({top: rect.top - top, behavior: 'instant'});
    }
  }
  compareCurrent.addEventListener('click', () => goToCompareColumn(compareTable.querySelector('thead [data-current-part]'), true));
  compareColumn.addEventListener('change', () =>
    goToCompareColumn(
      [...compareTable.querySelectorAll('thead [data-compare-part]')].find(col => col.dataset.comparePart === compareColumn.value)
    )
  );
  compareTable.addEventListener('scroll', updateCompareNav, {passive: true});
  document.defaultView?.addEventListener('resize', updateCompareNav, {passive: true});
  function setCompareOpen(open, returnToCard = false) {
    const wasOpen = compareOpen;
    if (open) setCatalogOpen(true);
    compareOpen = open;
    showComparison();
    if (open && !wasOpen) trackEvent('compare_opened', {pieces_count: compareIds.length});
    const cardButton =
      returnToCard && lastComparedCard
        ? [...grid.querySelectorAll('button[data-compare-id]')].find(
            button =>
              button.dataset.compareId === lastComparedCard &&
              button.getClientRects().length &&
              button.getAttribute('aria-disabled') !== 'true'
          )
        : null;
    const target = open ? comparisonTitle : (cardButton ?? compareJump);
    target.focus({preventScroll: true});
    target.scrollIntoView({behavior: cardButton ? 'instant' : 'auto', block: cardButton ? 'center' : 'nearest', inline: 'nearest'});
  }
  compareJump.addEventListener('click', () => setCompareOpen(!compareOpen));
  $('#real-compare-close').addEventListener('click', () => setCompareOpen(false, true));
  differences.addEventListener('change', () => showComparison());
  $('#real-compare-clear').addEventListener('click', () => {
    compareIds = [];
    clearComparisonShare();
    showComparison(true);
    search.focus();
  });
  return {
    has: id => compareIds.includes(id),
    isEmpty: () => compareIds.length === 0,
    isOpen: () => compareOpen,
    restriction: compareRestriction,
    change: changeComparison,
    show: showComparison,
    setOpen: setCompareOpen,
    setStatus: setCompareStatus,
    focusPart: focusComparisonPart,
    rememberCard(id) {
      lastComparedCard = id;
    },
    openWith(ids) {
      compareIds = ids;
      compareOpen = true;
    }
  };
}
