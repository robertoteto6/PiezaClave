import {categories, slotLabels, slotPartType} from './builder-common.js?v=3.49';
import {emptySlot, realById, realChecks, realSlotsFor} from './real-catalog-core.js?v=3.49';
import {pricesFor, summarizeBuildPrices} from './price-view.js?v=3.49';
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
  reviewBuild
}) {
  const panel = $('#shopping-list'),
    origin = 'shopping_list';
  const checkedAt = new Intl.DateTimeFormat('es-ES', {dateStyle: 'short', timeStyle: 'short', timeZone: 'Europe/Madrid'});
  const formatEur = cents => eur.format(cents / 100);
  const pieces = count => count + (count === 1 ? ' pieza' : ' piezas');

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
    const conflict = conflictNotice(chosen);
    $('#shopping-content').replaceChildren(summary(chosen, parts, missingSlots, now), ...(conflict ? [conflict] : []), list);
    if (slot) list.querySelector('[data-slot="' + slot + '"] :is(a,button)')?.focus({preventScroll: true});
  }
  return {render};
}
