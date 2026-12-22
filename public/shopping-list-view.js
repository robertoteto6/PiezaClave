import {categories, slotLabels, slotPartType} from './builder-common.js?v=3.49';
import {emptySlot, realById, realChecks, realSlotsFor} from './real-catalog-core.js?v=3.49';
import {loadPublishedPrices, pricesFor, summarizeBuildPrices} from './price-view.js?v=3.49';
import {pricedAlternatives, typesToLoad} from './priced-alternatives.js?v=3.49';
import {$, mkBtn, node} from './dom-utils.js?v=3.49';

// Lista de compra: la mejor oferta vigente de cada pieza con su enlace, el
// total de lo que tiene precio y, aparte, lo que falta por sumar.
// Se carga al abrirla; la compra se hace siempre en la tienda.
export function createShoppingList({
  partName,
  eur,
  getChosen,
  makeSlotIcon,
  offerLink,
  amazonAction,
  priceAction,
  chooseSlot,
  reviewBuild,
  loadType,
  applyBuild
}) {
  const panel = $('#shopping-list'),
    origin = 'shopping_list';
  const checkedAt = new Intl.DateTimeFormat('es-ES', {dateStyle: 'short', timeStyle: 'short', timeZone: 'Europe/Madrid'});
  const formatEur = cents => eur.format(cents / 100);
  const pieces = count => count + (count === 1 ? ' pieza' : ' piezas');

  // Propuesta de cambios para las piezas sin oferta y, tras aplicarla, cómo deshacerla.
  let proposal = null,
    undo = null,
    searching = false,
    failed = false;
  const partsOf = build =>
    realSlotsFor(build)
      .map(slot => realById.get(build[slot]))
      .filter(Boolean);
  const sameBuild = (a, b) => realSlotsFor(a, b).every(slot => a[slot] === b[slot]);
  const hasOffer = (part, now) => {
    const {ranked, unranked} = pricesFor(part, undefined, now);
    return ranked.length > 0 || unranked.length > 0;
  };
  const withoutOffer = (chosen, now) =>
    realSlotsFor(chosen).filter(slot => realById.has(chosen[slot]) && !hasOffer(realById.get(chosen[slot]), now));

  async function findAlternatives() {
    if (searching) return;
    searching = true;
    failed = false;
    undo = null;
    render();
    try {
      await Promise.all([loadPublishedPrices(), ...typesToLoad(withoutOffer(getChosen(), Date.now())).map(loadType)]);
      const chosen = getChosen();
      const {found, unresolved} = pricedAlternatives(chosen, withoutOffer(chosen, Date.now()));
      proposal = {base: chosen, found, unresolved, picked: new Set(found.map(change => change.slot))};
    } catch {
      failed = true;
    }
    searching = false;
    render();
    focusFix();
  }
  const proposedBuild = () => ({
    ...proposal.base,
    ...Object.fromEntries(proposal.found.filter(({slot}) => proposal.picked.has(slot)).map(({slot, to}) => [slot, to.id]))
  });
  function applyProposal() {
    const previous = getChosen(),
      next = proposedBuild(),
      count = proposal.picked.size;
    // Con piezas bloqueadas («Conservar»), el montaje no cambia y se abre su panel.
    if (!applyBuild(next)) return;
    proposal = null;
    undo = {previous, next, count};
    render();
    focusFix();
    panel.scrollTop = 0;
  }
  function undoProposal() {
    if (!applyBuild(undo.previous)) return;
    undo = null;
    render();
    focusFix();
  }
  const focusFix = () => panel.querySelector('.shopping-fix :is(button,input)')?.focus({preventScroll: true});
  const keyed = (element, key) => {
    element.dataset.fixKey = key;
    return element;
  };

  function changeRow(change, now) {
    const {slot, from, to} = change,
      row = node('label', '', 'shopping-change'),
      check = node('input');
    check.type = 'checkbox';
    check.checked = proposal.picked.has(slot);
    keyed(check, slot);
    check.addEventListener('change', () => {
      proposal.picked[check.checked ? 'add' : 'delete'](slot);
      render();
    });
    const copy = node('span', '', 'shopping-info'),
      offer = pricesFor(to, undefined, now).ranked[0],
      price = node('span', '', 'shopping-price');
    price.append(node('b', formatEur(offer.total)), node('span', ' en ' + offer.merchant));
    copy.append(
      node('span', slotLabels[slot], 'shopping-category'),
      node('strong', partName(to)),
      node('span', 'En lugar de ' + partName(from), 'subtle'),
      price
    );
    row.append(check, copy);
    return row;
  }
  function proposalBox(now) {
    const box = node('div', '', 'shopping-fix'),
      {found, unresolved, picked} = proposal;
    const cancel = keyed(
      mkBtn(found.length ? 'Cancelar' : 'Cerrar', 'button muted', '', () => {
        proposal = null;
        render();
        focusFix();
      }),
      'cancel'
    );
    const actions = node('div', '', 'shopping-actions'),
      foot = node('div', '', 'shopping-apply');
    box.append(node('h3', found.length ? 'Parecidas, compatibles y con oferta' : 'No hay ninguna parecida con oferta ahora'));
    if (found.length) {
      box.append(...found.map(change => changeRow(change, now)));
      if (unresolved.length)
        box.append(
          node('p', 'Sin alternativa parecida: ' + unresolved.map(({slot}) => slotLabels[slot]).join(', ') + '.', 'shopping-pending')
        );
      const next = proposedBuild(),
        known = realChecks(proposal.base).issues,
        conflict = realChecks(next).issues.find(issue => !known.includes(issue));
      const total = node('p', '', 'shopping-after');
      total.setAttribute('role', 'status');
      if (conflict) {
        total.dataset.state = 'issue';
        total.textContent = 'Esta combinación no encaja: ' + conflict;
      } else
        total.append(
          node('span', 'Total con los cambios: '),
          node('strong', formatEur(summarizeBuildPrices(partsOf(next), undefined, now).subtotal ?? 0))
        );
      const apply = keyed(
        mkBtn(picked.size === 1 ? 'Aplicar 1 cambio' : 'Aplicar ' + picked.size + ' cambios', 'button', '', applyProposal),
        'apply'
      );
      apply.disabled = !picked.size || Boolean(conflict);
      foot.append(total);
      actions.append(apply);
    }
    actions.append(cancel);
    foot.append(actions);
    box.append(foot);
    return box;
  }
  function fixBox(chosen, now) {
    if (proposal && (!sameBuild(proposal.base, chosen) || proposal.found.some(({to}) => !pricesFor(to, undefined, now).ranked.length)))
      proposal = null;
    if (undo && !sameBuild(undo.next, chosen)) undo = null;
    if (proposal) return proposalBox(now);
    const box = node('div', '', 'shopping-fix');
    if (undo) {
      const done = node('p', undo.count === 1 ? '1 pieza cambiada.' : undo.count + ' piezas cambiadas.');
      done.setAttribute('role', 'status');
      box.append(done, keyed(mkBtn('Deshacer', 'button muted', '', undoProposal), 'undo'));
      box.dataset.state = 'done';
      return box;
    }
    if (!withoutOffer(chosen, now).length) return null;
    const find = keyed(
      mkBtn(searching ? 'Buscando…' : 'Buscar alternativas con oferta', 'button shopping-find', '', findAlternatives),
      'find'
    );
    if (searching) find.setAttribute('aria-busy', 'true');
    box.append(find);
    if (failed) {
      const error = node('p', 'No se pudo cargar el catálogo. Inténtalo de nuevo.', 'shopping-pending');
      error.setAttribute('role', 'status');
      box.append(error);
    }
    return box;
  }
  function summary(chosen, parts, missingSlots, now) {
    const {count, covered, shippingPending, missing, subtotal} = summarizeBuildPrices(parts, undefined, now);
    const box = node('div', '', 'shopping-summary');
    const complete = covered > 0 && covered === count && !missingSlots.length;
    box.dataset.state = complete ? 'complete' : 'partial';
    box.append(
      node('span', complete ? 'Total del montaje' : 'Total parcial'),
      node('strong', covered ? formatEur(subtotal) : 'Sin precios disponibles', 'shopping-total')
    );
    const pending = [];
    if (missing) pending.push(pieces(missing) + ' sin oferta');
    if (shippingPending) pending.push(pieces(shippingPending) + ' con el envío por confirmar');
    if (missingSlots.length) pending.push(pieces(missingSlots.length) + ' por elegir');
    if (pending.length) box.append(node('p', 'No incluye: ' + pending.join(', ') + '.', 'shopping-pending'));
    if (covered)
      box.append(
        node(
          'p',
          'IVA y envío a la península incluidos, contando el envío de cada pieza por separado. Si compras varias en la misma tienda, el envío puede cambiar.',
          'subtle compact'
        )
      );
    return box;
  }
  function conflictNotice(chosen) {
    const {issues} = realChecks(chosen);
    if (!issues.length) return null;
    const box = node('div', '', 'shopping-conflict');
    box.append(
      node(
        'p',
        issues.length === 1
          ? 'Hay 1 conflicto de compatibilidad. Revísalo antes de comprar.'
          : 'Hay ' + issues.length + ' conflictos de compatibilidad. Revísalos antes de comprar.'
      ),
      mkBtn('Revisar compatibilidad', 'button muted', '', reviewBuild)
    );
    return box;
  }
  function row(slot, title) {
    const item = node('li', '', 'shopping-item');
    item.dataset.slot = slot;
    const info = node('div', '', 'shopping-info'),
      head = node('span', '', 'shopping-category');
    head.append(makeSlotIcon(slotPartType(slot)), node('span', slotLabels[slot]));
    info.append(head, node('strong', title));
    const actions = node('div', '', 'shopping-actions');
    item.append(info, actions);
    return {item, info, actions};
  }
  function partRow(slot, part, now) {
    const {item, info, actions} = row(slot, partName(part));
    const {ranked, unranked} = pricesFor(part, undefined, now);
    const offer = ranked[0] ?? [...unranked].sort((a, b) => a.priceCents - b.priceCents)[0];
    if (!offer) {
      item.dataset.state = 'missing';
      info.append(node('span', 'Sin oferta verificada. No está sumada en el total.', 'shopping-pending'));
      const amazon = amazonAction(part, origin);
      if (amazon) actions.append(amazon);
      const alternatives = mkBtn('Ver alternativas', 'button muted', 'Ver alternativas para ' + partName(part), event =>
        chooseSlot(slot, event)
      );
      actions.append(alternatives);
      return item;
    }
    const price = node('span', '', 'shopping-price');
    price.append(
      node('b', formatEur(offer.total ?? offer.priceCents)),
      node('span', offer.total === null ? ' + envío por confirmar en ' + offer.merchant : ' con envío en ' + offer.merchant)
    );
    info.append(price);
    if (offer.total === null) info.append(node('span', 'No está sumada en el total.', 'shopping-pending'));
    info.append(
      node('small', 'Consultado: ' + checkedAt.format(offer.at) + (offer.affiliate === true ? ' · Enlace de afiliado' : ''), 'subtle')
    );
    const link = offerLink(part, offer);
    link.dataset.origin = origin;
    link.classList.remove('muted');
    link.setAttribute('aria-label', partName(part) + ': ' + link.getAttribute('aria-label'));
    actions.append(link);
    const stores = ranked.length + unranked.length;
    if (stores > 1) {
      actions.append(priceAction(part, origin));
    }
    return item;
  }
  function emptyRow(slot) {
    const {item, actions} = row(slot, 'Sin elegir');
    item.dataset.state = 'empty';
    actions.append(mkBtn('Elegir', 'button muted', 'Elegir ' + slotLabels[slot], event => chooseSlot(slot, event)));
    return item;
  }
  function render(now = Date.now()) {
    const chosen = getChosen();
    const focused = panel.contains(document.activeElement) ? document.activeElement : null;
    const fixKey = focused?.dataset.fixKey;
    const slot = focused?.closest('.shopping-item')?.dataset.slot;
    const slots = realSlotsFor(chosen);
    const missingSlots = Object.keys(categories).filter(type => chosen[type] === emptySlot);
    const parts = slots.map(type => realById.get(chosen[type])).filter(Boolean);
    const list = node('ul', '', 'shopping-items');
    list.setAttribute('role', 'list');
    for (const type of slots) {
      const part = realById.get(chosen[type]);
      if (part) list.append(partRow(type, part, now));
      else if (missingSlots.includes(type)) list.append(emptyRow(type));
    }
    $('#shopping-content').replaceChildren(
      ...[summary(chosen, parts, missingSlots, now), fixBox(chosen, now), conflictNotice(chosen), list].filter(Boolean)
    );
    if (fixKey) panel.querySelector('[data-fix-key="' + fixKey + '"]')?.focus({preventScroll: true});
    if (slot) list.querySelector('[data-slot="' + slot + '"] :is(a,button)')?.focus({preventScroll: true});
  }
  return {render};
}
