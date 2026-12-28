import {categories, slotLabels, slotPartType} from './builder-common.js?v=3.49';
import {emptySlot, realById, realChecks, realSlotsFor} from './real-catalog-core.js?v=3.49';
import {cheapestBasket, loadPublishedPrices, pricesFor, publishedPrices, summarizeBuildPrices} from './price-view.js?v=3.49';
import {pricedAlternatives, typesToLoad} from './priced-alternatives.js?v=3.49';
import {isBought, ownSlots, setBought} from './bought-parts.js?v=3.49';
import {$, mkBtn, node} from './dom-utils.js?v=3.49';

const extras = ['Windows', 'Pantalla', 'Teclado', 'Ratón'],
  ownedKey = 'piezaclave-ya-lo-tengo';
const extraInText = name => (name === 'Windows' ? name : name.toLowerCase());

// Diferencia que compensa comprar en menos tiendas: hasta 15 € o el 1,5 %.
const similarPrice = total => Math.max(1500, total * 0.015);

// La misma compra repartida entre menos tiendas, si sale por un precio parecido.
export function fewerStores(parts, best, rows = publishedPrices, now = Date.now()) {
  const used = best.shipping.size;
  if (used < 2) return null;
  const ids = new Set(parts.map(part => part.id)),
    offers = rows.filter(row => ids.has(row?.productId)),
    stores = [...new Set(offers.map(row => row.merchantId))];
  let combos = [[]],
    found = null;
  for (const store of stores) combos = combos.flatMap(combo => (combo.length < used - 1 ? [combo, [...combo, store]] : [combo]));
  for (const combo of combos) {
    if (!combo.length) continue;
    const basket = cheapestBasket(
      parts,
      offers.filter(row => combo.includes(row.merchantId)),
      now
    );
    // Tiene que cubrir las mismas piezas que la compra más barata.
    if (basket.picks.some((pick, i) => Boolean(pick) !== Boolean(best.picks[i]))) continue;
    if (basket.total - best.total > similarPrice(best.total)) continue;
    if (
      !found ||
      basket.shipping.size < found.shipping.size ||
      (basket.shipping.size === found.shipping.size && basket.total < found.total)
    )
      found = basket;
  }
  return found;
}

// Lista de compra: las piezas juntas por tienda, con un envío en cada una, el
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
  loadType,
  applyBuild
}) {
  const panel = $('#shopping-list'),
    origin = 'shopping_list';
  const checkedAt = new Intl.DateTimeFormat('es-ES', {dateStyle: 'short', timeStyle: 'short', timeZone: 'Europe/Madrid'});
  const formatEur = cents => eur.format(cents / 100);
  const pieces = count => count + (count === 1 ? ' pieza' : ' piezas');

  let owned = new Set();
  try {
    owned = new Set(JSON.parse(localStorage.getItem(ownedKey)));
  } catch {
    /* sin nada guardado */
  }
  // Propuesta de cambios para las piezas sin oferta y, tras aplicarla, cómo deshacerla.
  let proposal = null,
    undo = null,
    searching = false,
    failed = false,
    fewer = false;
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
    realSlotsFor(chosen).filter(
      slot =>
        realById.has(chosen[slot]) &&
        !isBought(slot, chosen[slot]) &&
        !ownSlots(chosen).has(slot) &&
        !hasOffer(realById.get(chosen[slot]), now)
    );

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
  const storeCount = count => count + (count === 1 ? ' tienda' : ' tiendas');
  function storeChoice(best, few) {
    const group = node('div', '', 'shopping-choice');
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', 'Cómo repartir la compra');
    for (const [basket, title, value] of [
      [best, 'Más barato', false],
      [few, 'En menos tiendas', true]
    ]) {
      const button = keyed(
        mkBtn('', 'button muted', '', () => {
          fewer = value;
          render();
        }),
        'stores-' + value
      );
      button.setAttribute('aria-pressed', String(fewer === value));
      button.append(node('strong', title), node('span', storeCount(basket.shipping.size) + ' · ' + formatEur(basket.total)));
      group.append(button);
    }
    return group;
  }
  function summary(parts, missingSlots, basket, bought, now, upgrading) {
    const {count, covered, shippingPending, missing} = summarizeBuildPrices(parts, undefined, now);
    const box = node('div', '', 'shopping-summary');
    if (bought && !count && !missingSlots.length) {
      box.dataset.state = 'complete';
      box.append(node('strong', 'Ya lo has comprado todo', 'shopping-total'), node('p', 'Cuando te llegue, toca montarlo.'));
      return box;
    }
    const complete = covered > 0 && covered === count && !missingSlots.length;
    box.dataset.state = complete && !realChecks(getChosen()).issues.length ? 'complete' : 'partial';
    box.append(
      node('span', bought ? 'Te queda por pagar' : complete ? (upgrading ? 'Total de lo nuevo' : 'Total del montaje') : 'Total parcial'),
      node('strong', covered ? formatEur(basket.total) : 'Sin precios disponibles', 'shopping-total')
    );
    if (bought)
      box.append(node('p', 'Ya has comprado ' + bought + ' de ' + (bought + count + missingSlots.length) + '.', 'shopping-bought'));
    const pending = [];
    if (missing) pending.push(pieces(missing) + ' sin oferta');
    if (shippingPending) pending.push(pieces(shippingPending) + ' con el envío por confirmar');
    if (missingSlots.length) pending.push(pieces(missingSlots.length) + ' por elegir');
    if (pending.length) box.append(node('p', 'No incluye: ' + pending.join(', ') + '.', 'shopping-pending'));
    const needed = upgrading ? [] : extras.filter(name => !owned.has(name));
    if (needed.length)
      box.append(node('p', 'Aparte: ' + new Intl.ListFormat('es').format(needed.map(extraInText)) + '.', 'shopping-apart'));
    if (covered) box.append(node('p', 'Con IVA y un envío por tienda. El carrito de cada tienda confirma el importe.', 'subtle compact'));
    return box;
  }
  // «Comprada»: la pieza deja de contar en lo que queda por pagar.
  function boughtCheck(slot, part) {
    const label = node('label', '', 'shopping-check'),
      check = keyed(node('input'), 'bought-' + slot),
      done = isBought(slot, part.id);
    check.type = 'checkbox';
    check.checked = done;
    check.setAttribute('aria-label', 'Comprada: ' + partName(part));
    check.addEventListener('change', () => {
      setBought(slot, part.id, check.checked);
      render();
    });
    label.append(check, node('span', 'Comprada'));
    return label;
  }
  function boughtRow(slot, part) {
    const {item, actions} = row(slot, partName(part));
    item.dataset.state = 'bought';
    actions.append(boughtCheck(slot, part));
    return item;
  }
  let clashing = new Set();
  function row(slot, title) {
    const item = node('li', '', 'shopping-item');
    item.dataset.slot = slot;
    const info = node('div', '', 'shopping-info'),
      actions = node('div', '', 'shopping-actions');
    info.append(node('span', slotLabels[slot], 'shopping-category'), node('strong', title));
    if (clashing.has(slot)) info.append(node('span', 'No encaja', 'shopping-clash'));
    item.append(makeSlotIcon(slotPartType(slot)), info, actions);
    return {item, info, actions};
  }
  function offerRow(slot, part, offer, now) {
    const {item, info, actions} = row(slot, partName(part)),
      link = offerLink(part, offer),
      {ranked, unranked} = pricesFor(part, undefined, now);
    link.dataset.origin = origin;
    link.classList.remove('muted');
    link.setAttribute('aria-label', partName(part) + ': ' + link.getAttribute('aria-label'));
    link.textContent = 'Comprar';
    if (ranked.length + unranked.length > 1) {
      const compare = priceAction(part, origin);
      compare.textContent = 'Comparar';
      info.querySelector('.shopping-category').append(compare);
    }
    actions.append(boughtCheck(slot, part), node('b', formatEur(offer.priceCents), 'shopping-price'), link);
    return item;
  }
  function missingRow(slot, part) {
    const {item, actions} = row(slot, partName(part)),
      amazon = amazonAction(part, origin);
    item.dataset.state = 'missing';
    actions.append(boughtCheck(slot, part));
    if (amazon) actions.append(amazon);
    actions.append(mkBtn('Ver alternativas', 'button muted', 'Ver alternativas para ' + partName(part), event => chooseSlot(slot, event)));
    return item;
  }
  function emptyRow(slot) {
    const {item, actions} = row(slot, 'Sin elegir');
    item.dataset.state = 'empty';
    actions.append(mkBtn('Elegir', 'button muted', 'Elegir ' + slotLabels[slot], event => chooseSlot(slot, event)));
    return item;
  }
  function group(title, detail, rows, note = '') {
    const section = node('section', '', 'shopping-group'),
      head = node('div', '', 'shopping-group-head'),
      heading = node('h3', title),
      list = node('ul', '', 'shopping-items');
    heading.id = 'shopping-group-' + title.toLowerCase().replace(/[^a-z]+/g, '-');
    section.setAttribute('aria-labelledby', heading.id);
    list.setAttribute('role', 'list');
    list.append(...rows);
    head.append(heading, node('span', detail));
    section.append(head, list);
    if (note) section.append(node('small', note, 'subtle'));
    return section;
  }
  // Una sección por tienda: sus piezas, su envío y lo que suma.
  function storeGroups(items, basket, now) {
    const stores = new Map();
    items.forEach(({slot, part}, i) => {
      const pick = basket.picks[i],
        offer = pick ?? pricesFor(part, undefined, now).unranked.sort((a, b) => a.priceCents - b.priceCents)[0];
      if (!offer) return;
      const key = offer.merchantId + (pick ? '' : ' pendiente');
      if (!stores.has(key)) stores.set(key, {name: offer.merchant, pending: !pick, offers: [], rows: []});
      stores.get(key).offers.push(offer);
      stores.get(key).rows.push(offerRow(slot, part, offer, now));
    });
    return [...stores.values()]
      .sort((a, b) => a.pending - b.pending || b.rows.length - a.rows.length)
      .map(({name, pending, offers, rows}) => {
        const shipping = pending ? null : basket.shipping.get(offers[0].merchantId),
          products = offers.reduce((sum, offer) => sum + offer.priceCents, 0),
          delivery = pending ? 'envío por confirmar, sin sumar' : shipping ? 'envío ' + formatEur(shipping) : 'envío gratis',
          seen = checkedAt.format(Math.min(...offers.map(offer => offer.at)));
        return group(
          name,
          pieces(rows.length) + ' · ' + formatEur(products + (shipping ?? 0)) + ' · ' + delivery,
          rows,
          'Precios consultados: ' + seen + (offers.some(offer => offer.affiliate === true) ? ' · Enlaces de afiliado' : '')
        );
      });
  }
  // Lo que no va dentro de la torre. Solo recuerda lo que ya se tiene: sin
  // productos ni precios.
  function extrasBox() {
    const box = node('fieldset', '', 'shopping-extras'),
      options = node('div', '', 'shopping-extras-options');
    for (const name of extras) {
      const label = node('label'),
        check = keyed(node('input'), 'extra-' + name);
      check.type = 'checkbox';
      check.checked = owned.has(name);
      check.addEventListener('change', () => {
        owned[check.checked ? 'add' : 'delete'](name);
        try {
          localStorage.setItem(ownedKey, JSON.stringify([...owned]));
        } catch {
          /* solo esta visita */
        }
        render();
      });
      label.append(check, node('span', name));
      options.append(label);
    }
    box.append(node('legend', 'Para usarlo también necesitas'), node('p', 'Marca lo que ya tienes.', 'subtle'), options);
    return box;
  }
  // Las piezas van en el enlace: un ejemplo sin cambios no está guardado.
  function assemblyLink(chosen) {
    const link = node('a', 'Cómo montarlo, paso a paso y con tus piezas', 'button muted shopping-assembly');
    link.href = '/guias/como-montar-un-pc-paso-a-paso/#' + new URLSearchParams(chosen);
    return link;
  }
  function render(now = Date.now()) {
    const chosen = getChosen(),
      own = ownSlots(chosen);
    const focused = panel.contains(document.activeElement) ? document.activeElement : null;
    const fixKey = focused?.dataset.fixKey;
    const slot = focused?.closest('.shopping-item')?.dataset.slot;
    const missingSlots = Object.keys(categories).filter(type => chosen[type] === emptySlot && !own.has(type));
    const all = realSlotsFor(chosen).flatMap(type =>
        realById.has(chosen[type]) && !own.has(type) ? [{slot: type, part: realById.get(chosen[type])}] : []
      ),
      bought = all.filter(({slot: type, part}) => isBought(type, part.id)),
      items = all.filter(item => !bought.includes(item));
    clashing = new Set(realChecks(chosen, {includeIssueDetails: true}).issueDetails.flatMap(({types}) => types));
    const parts = items.map(({part}) => part);
    const best = cheapestBasket(parts, undefined, now),
      few = fewerStores(parts, best, undefined, now),
      basket = (fewer && few) || best;
    const missing = items.filter(({part}) => !hasOffer(part, now)).map(({slot: type, part}) => missingRow(type, part));
    $('#shopping-content').replaceChildren(
      ...[
        summary(parts, missingSlots, basket, bought.length, now, own.size > 0),
        few && storeChoice(best, few),
        fixBox(chosen, now),
        ...storeGroups(items, basket, now),
        missing.length && group('Sin oferta ahora', 'No están en el total', missing),
        missingSlots.length && group('Por elegir', pieces(missingSlots.length), missingSlots.map(emptyRow)),
        bought.length &&
          group(
            'Compradas',
            pieces(bought.length),
            bought.map(({slot: type, part}) => boughtRow(type, part))
          ),
        own.size > 0 && node('p', 'Solo lo nuevo: el resto de tu PC ya lo tienes.', 'subtle'),
        !own.size && extrasBox(),
        assemblyLink(chosen)
      ].filter(Boolean)
    );
    if (fixKey) panel.querySelector('[data-fix-key="' + fixKey + '"]')?.focus({preventScroll: true});
    if (slot) panel.querySelector('.shopping-item[data-slot="' + slot + '"] :is(a,button)')?.focus({preventScroll: true});
  }
  return {render};
}
