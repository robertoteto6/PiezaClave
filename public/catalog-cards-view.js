import {categories, partPagePath} from './builder-common.js?v=3.49';
import {previewPartChange, realById, realCardRows, realDetailRows, realCheckedOn} from './real-catalog-core.js?v=3.49';
import {node, mkBtn} from './dom-utils.js?v=3.49';

// Tarjetas del catálogo: ficha con especificaciones, foto, precio y acciones
// (elegir, probar cambio, comparar) y la vista agrupada por familias y marcas.
// app.js filtra y pagina; este módulo solo construye los nodos.
export function createCatalogCards({
  online,
  partName,
  officialLink,
  cardPhotoArea,
  priceAction,
  amazonAction,
  priceStateNode,
  comparisonView,
  getChosen,
  setSelection,
  targetSlotFor,
  upgrade,
  showTrial,
  showSelection
}) {
  const expandedFamilies = new Set(),
    openMore = new Set();
  function specGridFrom(rows, label) {
    const grid = node('dl', '', 'real-spec-grid');
    grid.setAttribute('aria-label', label);
    for (const [rowLabel, value] of rows) {
      const row = node('div', '', 'real-spec-row');
      if (value !== null && String(value).length > 90) row.classList.add('real-spec-row-wide');
      row.append(node('dt', rowLabel));
      const cell = node('dd', value ?? 'No especificado');
      if (value === null) cell.classList.add('real-spec-missing');
      row.append(cell);
      grid.append(row);
    }
    return grid;
  }
  function makeCard(part) {
    const card = node('article', '', 'match real-card');
    card.dataset.reference = part.reference;
    card.dataset.partId = part.id;
    card.dataset.type = part.type;
    const meta = node('div', '', 'real-card-meta');
    meta.append(node('small', categories[part.type], 'real-card-category'));
    const title = node('h3', partName(part));
    if (online) {
      const link = node('a', partName(part), 'part-link');
      link.href = partPagePath(part);
      link.dataset.analyticsEvent = 'select_item';
      link.dataset.partId = part.id;
      link.dataset.partType = part.type;
      link.dataset.origin = 'catalog';
      title.replaceChildren(link);
    }
    const detail = node('div', '', 'real-card-specs');
    detail.setAttribute('role', 'group');
    detail.setAttribute('aria-label', 'Especificaciones');
    detail.append(specGridFrom(realCardRows(part), 'Características principales'));
    const extraRows = realDetailRows(part);
    if (extraRows.length) {
      const details = node('details', '', 'real-spec-details');
      details.append(node('summary', 'Ver todos los detalles'), specGridFrom(extraRows, 'Todos los detalles'));
      if (part.launchPrice)
        details.append(node('small', 'Precio de salida del fabricante, no una oferta actual.', 'real-launch-price-note'));
      detail.append(details);
    } else if (part.launchPrice) {
      detail.append(node('small', 'Precio de salida del fabricante, no una oferta actual.', 'real-launch-price-note'));
    }
    const source = officialLink('Ficha oficial', part, 'Ficha oficial de ' + partName(part));
    const verifyDate = realCheckedOn.split('-').reverse().join('/');
    const evidence = node('div', '', 'real-card-evidence');
    evidence.append(source, node('small', 'Revisada: ' + verifyDate));
    const actions = node('div', '', 'real-card-actions'),
      more = node('details', '', 'real-card-more'),
      moreActions = node('div', '', 'real-card-actions');
    const compare = mkBtn('Comparar', 'button muted real-compare-toggle', 'Comparar ficha: ' + partName(part), () => {
      if (!comparisonView.restriction(part)) comparisonView.rememberCard(part.id);
      comparisonView.change(part.id, compare);
    });
    compare.dataset.compareId = part.id;
    card.append(cardPhotoArea(part), meta, title, priceStateNode(part));
    if (part.browseOnly) {
      card.append(node('small', 'Solo ficha informativa. No se puede verificar el montaje de esta variante.', 'real-information'));
    } else {
      const badge = node('span', '', 'real-candidate-badge'),
        hint = node('small', '', 'real-hint'),
        note = node('small', '', 'trial-note');
      badge.hidden = note.hidden = true;
      hint.id = 'real-hint-' + part.id;
      card.append(badge, hint, note);
      const select = mkBtn('Elegir', 'button muted real-select', 'Elegir ' + partName(part) + ' para el montaje real', () => {
        const slot = targetSlotFor(part.type);
        setSelection({...getChosen(), [slot]: part.id}, slot);
      });
      select.dataset.realId = part.id;
      select.setAttribute('aria-describedby', hint.id);
      const trial = mkBtn('Probar cambio', 'button muted trial-open', 'Probar cambio con ' + partName(part), () => {
        const slot = targetSlotFor(part.type),
          change = previewPartChange(getChosen(), part.id, undefined, {slot});
        if (!change || !upgrade.allows(change.next)) return;
        showTrial(
          realById.get(getChosen()[slot]),
          part,
          change,
          () => {
            select.focus({preventScroll: true});
            setSelection(change.next, slot);
          },
          slot
        );
      });
      trial.setAttribute('aria-haspopup', 'dialog');
      actions.append(select);
      moreActions.append(trial);
    }
    card.append(detail);
    // Lo demás, plegado; sigue como estaba al repintar la tarjeta.
    moreActions.append(compare, priceAction(part, 'comparison'));
    more.open = openMore.has(part.id);
    more.addEventListener('toggle', () => openMore[more.open ? 'add' : 'delete'](part.id));
    more.append(node('summary', 'Más opciones'), moreActions, evidence);
    const amazon = amazonAction(part, 'comparison');
    if (amazon) actions.append(amazon);
    const foot = node('div', '', 'real-card-foot');
    foot.append(actions, more);
    card.append(foot);
    return card;
  }
  function disclosure(key, heading, content, className) {
    const panel = node('details', '', className);
    panel.append(heading);
    if (expandedFamilies.has(key)) {
      panel.open = true;
      panel.append(...content());
    }
    panel.addEventListener('toggle', () => {
      if (!panel.isConnected) return;
      if (!panel.open) {
        expandedFamilies.delete(key);
        return;
      }
      expandedFamilies.add(key);
      if (panel.childElementCount === 1) {
        panel.append(...content());
        showSelection();
      }
    });
    return panel;
  }
  function variantCards(parts) {
    const cards = node('div', '', 'real-grid');
    cards.append(...parts.map(makeCard));
    return [cards];
  }
  function makeFamily({key, name, type, variants}) {
    const heading = node('summary');
    const brands = new Map();
    for (const part of variants) {
      if (!brands.has(part.brand)) brands.set(part.brand, []);
      brands.get(part.brand).push(part);
    }
    const count = variants.length === 1 ? '1 variante' : variants.length + ' variantes';
    heading.append(
      node('small', categories[type]),
      node('strong', name),
      node('span', count + (brands.size > 1 ? ' · ' + brands.size + ' marcas' : ''))
    );
    return disclosure(
      key,
      heading,
      () => {
        if (brands.size === 1) return variantCards(variants);
        return [...brands]
          .sort(([a], [b]) => a.localeCompare(b, 'es'))
          .map(([brand, parts]) => {
            const label = node('summary', brand + ' · ' + parts.length);
            return disclosure(key + '::' + brand, label, () => variantCards(parts), 'part-brand');
          });
      },
      'part-family'
    );
  }
  return {makeCard, makeFamily};
}
