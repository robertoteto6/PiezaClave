import {categories, secondaryStorageSlot, slotLabels} from './builder-common.js?v=3.49';
import {
  emptySlot,
  realById,
  realSlotsFor,
  hasSecondaryStorage,
  realClearances,
  realClearanceLabel,
  formatRealMm
} from './real-catalog-core.js?v=3.49';
import {$, node, mkBtn, extLink, setText} from './dom-utils.js?v=3.49';
import {ownSlots} from './bought-parts.js?v=3.49';

const gpuAxisLabels = {length: 'Longitud', height: 'Altura', thickness: 'Grosor'};
export function clearanceEntries(selection) {
  const base = realClearances(selection, {gpuDimensions: true}).map(row => ({
    ...row,
    label: row.type === 'gpu' ? 'Tarjeta gráfica (' + gpuAxisLabels[row.dimension ?? 'length'].toLowerCase() + ')' : categories[row.type]
  }));
  const withFan = realClearances(selection, {bottomFan: true}).find(row => row.type === 'psu');
  if (withFan.limitMm !== null) {
    base.splice(base.findIndex(row => row.type === 'psu') + 1, 0, {...withFan, label: 'Fuente con ventilador inferior'});
  }
  return base;
}
export const slotIconPaths = {
  cpu: 'M8 3v3m4-3v3m4-3v3M8 18v3m4-3v3m4-3v3M3 8h3m-3 4h3m-3 4h3m12-8h3m-3 4h3m-3 4h3M6 6h12v12H6zM9 9h6v6H9z',
  gpu: 'M3 6h18v11H3zM6 17v2h9v-2m-12-3H1m0-7v10M11 11.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Zm7 0a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Z',
  board: 'M4 3h16v18H4zM7 6h6v6H7zm9 0v8M7 16h6m-6 2h10',
  ram: 'M3 7h18v9H3zM6 16v2m3-2v2m6-2v2m3-2v2M7 10v3m3-3v3m4-3v3m3-3v3',
  ssd: 'M3 8h18v8H3zM6 10v4m4-4h5v4h-5zM18 11h3',
  psu: 'M3 5h18v14H3zM14 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Zm3-2h1m-1 4h1',
  case: 'M6 3h12v18H6zM9 7h6m-6 4h6m-6 6h1',
  cooler: 'M4 5h12v11H4zM7 8v5m3-5v5m3-5v5m3-6h3v7h-3m-6 2v3m-4 0h8'
};
export function makeSlotIcon(type) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('class', 'real-slot-icon');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', slotIconPaths[type]);
  svg.append(path);
  return svg;
}
export function reviewCountLabel(issues, warnings) {
  if (issues.length) return issues.length === 1 ? '1 conflicto' : issues.length + ' conflictos';
  if (warnings.length) return warnings.length === 1 ? '1 cosa por mirar' : warnings.length + ' cosas por mirar';
  return 'Todo encaja';
}
export function fitTitle(issues, warnings, incomplete) {
  if (issues.length) return 'Hay piezas que no encajan';
  if (warnings.length) return 'Nada choca, pero te falta mirar ' + (warnings.length === 1 ? '1 cosa' : warnings.length + ' cosas');
  return incomplete ? 'Montaje incompleto' : 'Todo encaja';
}

// Resumen del montaje: las ranuras de «Piezas de mi PC», el espacio en caja,
// la lista de piezas y la revisión de compatibilidad. Solo pinta: app.js
// sigue siendo dueño de la selección, de las ventanas y de la navegación.
export function createBuildSummary({
  buildSlots,
  getChosen,
  getReplacementType,
  getPage,
  setSelection,
  slotId,
  partName,
  browseAlternatives,
  removeSummaryPart,
  openQuickSearch,
  getSlotFilter,
  setReviewReturn,
  openBuildTab,
  setKpi,
  officialLink,
  summaryThumb,
  priceStateNode,
  priceAction,
  amazonAction
}) {
  function showClearances() {
    const chosen = getChosen();
    const gpuGroup = node('li', '', 'real-clearance-gpu');
    const gpuAxes = node('ul', '', 'real-clearance-axes');
    gpuAxes.setAttribute('role', 'list');
    gpuAxes.setAttribute('aria-label', 'Medidas de la tarjeta gráfica');
    gpuGroup.append(node('strong', 'Tarjeta gráfica', 'real-clearance-part-title'), gpuAxes);
    const others = [];
    const entries = clearanceEntries(chosen);
    const picked = type => chosen[type] !== emptySlot;
    const measurable = row => picked('case') && picked(row.type);
    for (const row of entries) {
      const isGpu = row.type === 'gpu';
      const li = node('li', '', 'real-clearance-row');
      const key = isGpu ? 'gpu-' + (row.dimension ?? 'length') : row.label === 'Fuente con ventilador inferior' ? 'psu-bottom' : row.type;
      li.id = 'real-clearance-' + key;
      li.tabIndex = -1;
      li.dataset.clearanceLabel = row.label;
      const limit = row.limitMm === null ? 'límite no documentado' : formatRealMm(row.limitMm) + ' de límite';
      const size = row.sizeMm === null ? 'tamaño no documentado' : formatRealMm(row.sizeMm) + ' de pieza';
      li.append(
        node('strong', isGpu ? gpuAxisLabels[row.dimension ?? 'length'] : row.label),
        node(
          'span',
          measurable(row) ? realClearanceLabel(row) : picked('case') ? 'Pieza sin elegir' : 'Caja sin elegir',
          'real-clearance-label'
        )
      );
      if (row.status !== 'radiador' && measurable(row)) li.append(node('small', size + ' · ' + limit, 'subtle'));
      li.dataset.clearance =
        row.status === 'formato' || row.marginMm < 0
          ? 'conflicto'
          : row.marginMm === 0
            ? 'sin-margen'
            : row.status === 'no-documentado' && measurable(row)
              ? 'pendiente'
              : row.status === 'radiador'
                ? 'orientacion'
                : 'neutro';
      if (isGpu) gpuAxes.append(li);
      else others.push(li);
    }
    $('#real-clearance-list').replaceChildren(gpuGroup, ...others);
    const kpiC = $('#kpi-clearance-btn');
    if (kpiC) {
      const bad = entries.some(r => r.status === 'formato' || (r.marginMm !== null && r.marginMm < 0));
      const margins = entries.map(r => r.marginMm).filter(Number.isFinite);
      const unknown = entries.some(r => r.status === 'no-documentado' && measurable(r));
      const unpicked = !picked('case') ? 'Elige la caja' : entries.every(r => picked(r.type)) ? '' : 'Faltan piezas';
      const tight = Math.min(...margins) <= 5;
      setKpi(
        kpiC,
        bad ? 'issue' : unknown || tight ? 'pending' : 'ok',
        bad ? 'No cabe' : unknown ? 'Falta una medida' : tight ? 'Cabe justo' : unpicked || 'Todo cabe',
        bad ? 'Ver conflicto' : ''
      );
    }
  }
  function clearanceShortcut(key, label = 'Ver medida y límite') {
    if (!key) return null;
    const target = document.getElementById('real-clearance-' + key);
    if (!target) return null;
    const button = node('button', label, 'button muted real-clearance-shortcut');
    button.type = 'button';
    button.setAttribute('aria-controls', 'real-clearances');
    if (label === 'Ver medida y límite') button.setAttribute('aria-label', label + ': ' + target.dataset.clearanceLabel);
    button.addEventListener('click', () => {
      openBuildTab('clearances', target);
      target.scrollIntoView?.({behavior: 'instant', block: 'center', inline: 'nearest'});
    });
    return button;
  }
  const slotReviewTargets = new Map();
  function openSlotReview(review, index = 0) {
    const options = slotReviewTargets.get(review.dataset.reviewType) ?? [];
    const target = document.getElementById(options[index]?.id);
    if (!target) return;
    const advance = (index + 1) % options.length;
    const next =
      options.length > 1
        ? {
            label: (advance ? 'Siguiente aviso' : 'Volver al primer aviso') + ' (' + (index + 1) + ' de ' + options.length + ')',
            activate: () => openSlotReview(review, advance)
          }
        : null;
    setReviewReturn(review, target, next);
    openBuildTab('compat', target);
    target.scrollIntoView?.({behavior: 'instant', block: 'center', inline: 'nearest'});
  }
  function showBuildSlots(issueDetails, warningDetails) {
    const chosen = getChosen();
    slotReviewTargets.clear();
    for (const [kind, details] of [
      ['issue', issueDetails],
      ['warning', warningDetails]
    ]) {
      details.forEach(({types}, i) => {
        for (const type of types) {
          if (!slotReviewTargets.has(type)) slotReviewTargets.set(type, []);
          slotReviewTargets.get(type).push({kind, id: reviewItemId(kind, i)});
        }
      });
    }
    if (!buildSlots.children.length) {
      for (const [type, categoryLabel] of Object.entries(categories)) {
        const item = node('li');
        const change = node('button', '', 'real-slot');
        change.type = 'button';
        change.dataset.type = type;
        change.id = slotId(type);
        change.setAttribute('aria-controls', 'real-quick-search-input');
        const head = node('span', '', 'real-slot-top');
        head.append(makeSlotIcon(type), node('span', categoryLabel));
        const foot = node('span', '', 'real-slot-footer');
        const arrow = node('span', '', 'real-slot-action');
        arrow.append(
          node('span', 'Cambiar', 'real-slot-change-copy'),
          node('span', 'Ver alternativas', 'real-slot-resume-copy'),
          node('span', '→', 'real-slot-arrow')
        );
        arrow.setAttribute('aria-hidden', 'true');
        const status = node('span', '', 'real-slot-status');
        status.id = 'real-slot-status-' + type;
        const review = node('button', '', 'real-slot-review');
        review.type = 'button';
        review.hidden = true;
        review.dataset.reviewType = type;
        review.append(status);
        review.addEventListener('click', () => openSlotReview(review));
        const slotPrice = node('span', '', 'real-slot-price');
        slotPrice.hidden = true;
        foot.append(arrow);
        change.append(head, node('strong', '', 'real-slot-model'), slotPrice, foot);
        change.addEventListener('click', event => openQuickSearch(type, event));
        item.append(change, review);
        if (type === 'ssd') {
          // La 2.ª unidad opcional vive en la misma casilla que el disco.
          const secondary = $('#real-secondary-storage');
          secondary.hidden = false;
          item.append(secondary);
        }
        buildSlots.append(item);
      }
    }
    const own = ownSlots(chosen);
    for (const change of buildSlots.querySelectorAll('.real-slot')) {
      const type = change.dataset.type;
      const part = realById.get(chosen[type]);
      const empty = chosen[type] === emptySlot;
      const model = empty && own.has(type) ? 'Ya lo tienes' : partName(part);
      change.classList.toggle('is-empty', empty);
      change.querySelector('.real-slot-model').textContent = model;
      setText(change.querySelector('.real-slot-change-copy'), empty && !own.has(type) ? 'Añadir' : 'Cambiar');
      const review = change.nextElementSibling;
      const status = review.firstElementChild;
      const targets = slotReviewTargets.get(type) ?? [];
      const target = targets[0];
      const multiple = targets.length > 1;
      const level = target?.kind === 'issue' ? 'issue' : target ? 'pending' : '';
      status.dataset.level = level;
      status.textContent =
        (level === 'issue' ? 'En conflicto' : level === 'pending' ? 'Por comprobar' : '') +
        (multiple ? ' · ' + targets.length + ' avisos' : '');
      review.hidden = !target;
      if (target) {
        review.setAttribute('aria-controls', target.id);
        const label = multiple
          ? 'Ver los ' + targets.length + ' avisos de '
          : level === 'issue'
            ? 'Ver conflicto de '
            : 'Ver qué comprobar en ';
        review.setAttribute('aria-label', label + categories[type]);
        change.setAttribute('aria-describedby', status.id);
      } else {
        review.removeAttribute('aria-controls');
        review.removeAttribute('aria-label');
        change.removeAttribute('aria-describedby');
      }
      const replacing = type === getReplacementType(),
        currentSlot = replacing || type === getSlotFilter();
      const page = getPage();
      const resumePage = replacing && page > 1;
      setText(change.querySelector('.real-slot-resume-copy'), resumePage ? 'Ver pág. ' + page : empty ? 'Elegir' : 'Ver alternativas');
      if (currentSlot) change.setAttribute('aria-current', 'true');
      else change.removeAttribute('aria-current');
      // El precio llega después: price-view lo intercala entre el nombre y la acción.
      change.dataset.labelName = (empty && !own.has(type) ? 'Añadir ' : 'Cambiar ') + categories[type] + ': ' + model;
      change.dataset.labelAction = resumePage ? ' · Ver página ' + page + ' de alternativas' : replacing ? ' · Ver alternativas' : '';
      change.setAttribute('aria-label', change.dataset.labelName + change.dataset.labelAction);
    }
    const ssd2Part = realById.get(chosen[secondaryStorageSlot]);
    const ssd2Add = $('#real-ssd2-add'),
      ssd2Active = $('#real-ssd2-active');
    const ssd2Model = $('#real-ssd2-model'),
      ssd2Review = $('#real-ssd2-review'),
      ssd2Status = $('#real-slot-status-ssd2');
    ssd2Add.hidden = Boolean(ssd2Part);
    ssd2Active.hidden = !ssd2Part;
    if (ssd2Part) {
      ssd2Model.textContent = partName(ssd2Part);
      const targets = slotReviewTargets.get(secondaryStorageSlot) ?? [];
      const target = targets[0],
        multiple = targets.length > 1;
      const level = target?.kind === 'issue' ? 'issue' : target ? 'pending' : '';
      ssd2Status.dataset.level = level;
      ssd2Status.textContent =
        (level === 'issue' ? 'En conflicto' : level === 'pending' ? 'Por comprobar' : '') +
        (multiple ? ' · ' + targets.length + ' avisos' : '');
      ssd2Review.hidden = !target;
      ssd2Review.dataset.reviewType = secondaryStorageSlot;
      if (target) {
        ssd2Review.setAttribute('aria-controls', target.id);
        const label = multiple
          ? 'Ver los ' + targets.length + ' avisos de '
          : level === 'issue'
            ? 'Ver conflicto de '
            : 'Ver qué comprobar en ';
        ssd2Review.setAttribute('aria-label', label + slotLabels[secondaryStorageSlot]);
      } else {
        ssd2Review.removeAttribute('aria-controls');
        ssd2Review.removeAttribute('aria-label');
      }
    }
  }
  const removeSecondaryStorage = () => {
    if (!hasSecondaryStorage(getChosen())) return;
    const next = {...getChosen()};
    delete next[secondaryStorageSlot];
    setSelection(next);
  };
  $('#real-ssd2-add').addEventListener('click', event => browseAlternatives(secondaryStorageSlot, event));
  $('#real-ssd2-change').addEventListener('click', event => browseAlternatives(secondaryStorageSlot, event));
  $('#real-ssd2-review').addEventListener('click', () => openSlotReview($('#real-ssd2-review')));
  $('#real-ssd2-remove').addEventListener('click', () => {
    removeSecondaryStorage();
    $('#real-ssd2-add').focus();
  });
  function reviewItemId(kind, index) {
    return 'real-review-' + kind + '-' + (index + 1);
  }
  function reviewItemMessage(message, kind, index) {
    const text = node('span', message, 'real-review-message');
    text.id = reviewItemId(kind, index);
    text.tabIndex = -1;
    return text;
  }
  function reviewAffectedParts(types) {
    const labels = node('div', '', 'real-review-parts');
    labels.setAttribute('role', 'group');
    labels.setAttribute('aria-label', 'Piezas implicadas');
    for (const type of types) labels.append(node('span', slotLabels[type]));
    return labels;
  }
  let reviewed = null;
  function showReview(current) {
    const chosen = getChosen();
    $('#real-summary').replaceChildren(
      ...realSlotsFor(chosen).map(type => {
        const label = slotLabels[type];
        const part = realById.get(chosen[type]);
        const row = node('li', '', 'real-summary-row');
        if (part) row.dataset.partId = part.id;
        const info = node('div', '', 'real-summary-info');
        info.append(node('span', label, 'real-summary-category'), node('strong', partName(part), 'real-summary-model'));
        if (part) info.append(node('small', part.reference, 'subtle real-summary-reference'), priceStateNode(part));
        const actions = node('div', '', 'real-summary-actions');
        const alternatives = mkBtn(
          part ? 'Buscar alternativas' : 'Añadir pieza',
          'button muted real-summary-alternatives',
          (part ? 'Buscar alternativas para ' : 'Añadir ') + label,
          event => browseAlternatives(type, event, {fromSummary: true})
        );
        alternatives.id = 'real-summary-alternatives-' + type;
        const thumbBtn = part && summaryThumb(part, row);
        if (thumbBtn) {
          row.classList.add('real-summary-row-photo');
          row.append(thumbBtn);
        }
        if (!part) {
          actions.append(alternatives);
          row.append(info, actions);
          return row;
        }
        const official = officialLink('Ficha oficial', part, 'Ficha oficial de ' + partName(part) + ' en mi montaje');
        const remove = mkBtn('Quitar pieza', 'button muted real-summary-remove', 'Quitar ' + label + ' de mi montaje', () =>
          removeSummaryPart(type)
        );
        remove.id = 'real-summary-remove-' + type;
        actions.append(alternatives, priceAction(part, 'builder'));
        const amazon = amazonAction(part, 'builder');
        if (amazon) actions.append(amazon);
        actions.append(remove, official);
        row.append(info, actions);
        return row;
      })
    );
    const {issues, warnings, count} = current;
    const health = $('#real-builder-health');
    const incomplete = count < Object.keys(categories).length;
    const clean = !issues.length && !warnings.length;
    // En una mejora no falta comprar nada, pero no sabemos si encaja con lo que no se ha dicho.
    const unknown = clean && incomplete && ownSlots(chosen).size ? 'Falta comprobar el resto' : '';
    const summary = unknown || (incomplete && clean ? 'Montaje incompleto' : reviewCountLabel(issues, warnings));
    health.dataset.level = issues.length ? 'issue' : warnings.length || incomplete ? 'pending' : 'ok';
    if (health.textContent !== summary) health.textContent = summary;
    const dockState = $('#real-dock-state');
    dockState.dataset.level = health.dataset.level;
    if (dockState.textContent !== summary) dockState.textContent = summary;
    const status = node('p', unknown || fitTitle(issues, warnings, incomplete), 'real-check-label');
    const headline = node('div', '', 'real-check-head');
    const icon = node('span', issues.length ? '!' : warnings.length || incomplete ? '?' : '✓', 'real-check-icon');
    icon.setAttribute('aria-hidden', 'true');
    headline.append(icon, status);
    const categoryCount = Object.keys(categories).length;
    if (count < categoryCount) {
      headline.append(node('span', count + ' de ' + categoryCount + ' piezas elegidas.', 'real-check-count'));
    }
    const list = node('ul', '', 'real-issue-list');
    list.setAttribute('role', 'list');
    for (const [i, {message, types, clearance}] of current.issueDetails.entries()) {
      const item = node('li');
      const actions = node('div', '', 'real-issue-actions');
      for (const type of types)
        actions.append(
          mkBtn(slotLabels[type], 'button muted', 'Ver alternativas de ' + slotLabels[type], event => browseAlternatives(type, event))
        );
      const shortcut = clearanceShortcut(clearance);
      if (shortcut) actions.append(shortcut);
      if (types.length) item.append(reviewAffectedParts(types));
      item.append(reviewItemMessage(message, 'issue', i), actions);
      list.append(item);
    }
    const pending = node('ul', '', 'real-pending');
    pending.setAttribute('role', 'list');
    for (const [i, {message, types, evidence, clearance, clearanceAction}] of current.warningDetails.entries()) {
      const item = node('li');
      const actions = node('div', '', 'real-pending-sources');
      const addSource = (label, href, description) => actions.append(extLink(label, href, description ?? label));
      if (evidence) addSource('Consultar lista oficial de CPU y BIOS de ' + evidence.brand, evidence.source);
      for (const type of types) {
        const part = realById.get(chosen[type]);
        addSource(slotLabels[type] + ': ficha oficial', part.source, slotLabels[type] + ': ficha oficial de ' + partName(part));
      }
      const shortcut = clearanceShortcut(clearance, clearanceAction);
      if (shortcut) actions.append(shortcut);
      if (types.length) item.append(reviewAffectedParts(types));
      item.append(reviewItemMessage(message, 'warning', i), actions);
      pending.append(item);
    }
    const checks = $('#real-checks');
    checks.dataset.level = health.dataset.level;
    const sections = [];
    const checkGroups = node('div', '', 'real-check-jumps');
    const mixed = issues.length > 0 && warnings.length > 0;
    function addCheckGroup(kind, title, items, shortcutLabel) {
      const group = node('section', '', 'real-check-group real-check-' + kind);
      const heading = node('h4', title);
      group.id = 'real-review-' + kind;
      heading.id = group.id + '-title';
      heading.tabIndex = -1;
      group.setAttribute('aria-labelledby', heading.id);
      group.append(heading, items);
      sections.push(group);
      if (!mixed) return;
      const button = node('button', shortcutLabel, 'button muted real-check-jump-' + kind);
      button.type = 'button';
      button.setAttribute('aria-controls', group.id);
      button.addEventListener('click', () => {
        heading.scrollIntoView({behavior: 'instant', block: 'center', inline: 'nearest'});
        heading.focus({preventScroll: true});
      });
      checkGroups.append(button);
    }
    if (issues.length)
      addCheckGroup('conflicts', 'Qué corregir primero', list, issues.length === 1 ? '1 conflicto' : issues.length + ' conflictos');
    if (warnings.length) addCheckGroup('pending', 'Te falta mirar (' + warnings.length + ')', pending, reviewCountLabel([], warnings));
    if (mixed) {
      checkGroups.setAttribute('role', 'group');
      checkGroups.setAttribute('aria-label', 'Ir a los resultados de la revisión');
      headline.append(checkGroups);
    }
    checks.replaceChildren(headline, ...sections);
    reviewed = {chosen, current, headline};
    if (checks.closest('.dc-modal-open')) showFit();
  }
  // Los motivos de «Todo encaja», fila a fila: se piden al abrir la ventana.
  function showFit() {
    const {chosen, current, headline} = reviewed;
    import('./fit-summary.js?v=3.49').then(
      m => {
        if (reviewed.headline === headline && !headline.nextElementSibling?.matches('.fit-list'))
          headline.after(m.fitList(chosen, current));
      },
      () => {}
    );
  }
  return {showClearances, showBuildSlots, showReview, showFit};
}
