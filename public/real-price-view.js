import {amazonAffiliateUrl, categories, secondaryStorageSlot} from './builder-common.js?v=3.49';
import {emptySlot, realById, realChecks, realSlotsFor} from './real-catalog-core.js?v=3.49';
import {nextPriceChange, pricesFailed, pricesPending, priceSummary, pricesFor, summarizeBuildPrices} from './price-view.js?v=3.49';
import {$, extLink, node, setText} from './dom-utils.js?v=3.49';
import {trackEvent} from './analytics.js?v=3.49';
import {ownSlots} from './bought-parts.js?v=3.49';

// Una pieza sin oferta ya está elegida. No se cuenta como un hueco libre.
export function priceGaps({missing, shippingPending}, empty = 0) {
  return [
    empty && empty + ' por elegir',
    missing && missing + (missing === 1 ? ' pieza' : ' piezas') + ' sin precio',
    shippingPending && shippingPending + ' con envío por confirmar'
  ]
    .filter(Boolean)
    .join(' · ');
}

// Panel de precios: estados por pieza, diálogo de ofertas y refresco cuando
// caduca una observación. El catálogo pesado queda fuera de este módulo.
export function createPriceView({online, partName, eur, getChosen, onPricesRefreshed, onPricesExpired}) {
  const checkedAt = new Intl.DateTimeFormat('es-ES', {dateStyle: 'short', timeStyle: 'short', timeZone: 'Europe/Madrid'});
  const priceHeading = $('#real-build-price strong'),
    priceDetail = $('#real-build-price span');
  const priceDialog = $('#real-price-dialog'),
    priceRows = $('#real-price-offers'),
    priceMessage = $('#real-price-message'),
    priceAmazon = $('#real-price-amazon');
  $('#real-price-close')?.addEventListener('click', () => priceDialog.close());
  let dialogPart = null,
    dialogOrigin = 'builder',
    priceTimer = null;
  function formatEur(cents) {
    return eur.format(cents / 100);
  }
  function priceInfo(part, now) {
    return priceSummary(part, undefined, now, formatEur);
  }
  function applyPriceState(element, part, now) {
    const info = priceInfo(part, now);
    setText(element, info.label);
    element.dataset.priceState = info.state;
  }
  function applyPriceAction(button, part, now) {
    const info = priceInfo(part, now);
    setText(button, 'Comparar precios');
    const suffix = info.storeCount ? ' (' + info.storeCount + (info.storeCount === 1 ? ' tienda)' : ' tiendas)') : '';
    button.setAttribute('aria-label', 'Comparar precios de ' + partName(part) + suffix);
  }
  // Sin envío y de la tienda que cuenta en el total, como la lista de compra.
  function applySlotPrice(element, part, offer, now) {
    const {state, active, storeCount} = part ? priceInfo(part, now) : {};
    // Con los precios ya cargados, una pieza sin oferta lo dice en su casilla.
    const unsold = Boolean(part) && !storeCount && online && !pricesPending && !pricesFailed;
    element.hidden = !storeCount && !unsold;
    element.dataset.priceState = state ?? '';
    setText(
      element,
      offer
        ? formatEur(offer.priceCents) + ' · ' + offer.merchant + (storeCount > 1 ? ' (+' + (storeCount - 1) + ')' : '')
        : storeCount
          ? formatEur(Math.min(...active.unranked.map(o => o.priceCents))) + ' + envío'
          : unsold
            ? 'Sin oferta ahora'
            : ''
    );
  }
  function priceStateNode(part) {
    const element = node('small', '', 'real-price-state');
    element.dataset.pricePart = part.id;
    applyPriceState(element, part);
    return element;
  }
  function showBuildPrices(now = Date.now()) {
    const chosen = getChosen();
    // En una mejora solo cuentan las piezas nuevas.
    const own = ownSlots(chosen),
      slots = realSlotsFor(chosen).filter(type => realById.has(chosen[type]) && !own.has(type));
    const summary = summarizeBuildPrices(
      slots.map(type => realById.get(chosen[type])),
      undefined,
      now
    );
    const {count, covered, shippingPending, missing, subtotal, picks, shippingCents} = summary;
    for (const type of [...Object.keys(categories), secondaryStorageSlot]) {
      const element = type === secondaryStorageSlot ? $('#real-ssd2-price') : $('#real-slot-' + type + ' .real-slot-price');
      if (!element) continue;
      applySlotPrice(element, own.has(type) ? null : realById.get(chosen[type]), picks[slots.indexOf(type)], now);
      if (own.has(type) && chosen[type] !== emptySlot) {
        element.hidden = false;
        setText(element, 'Ya lo tienes');
      }
      const slot = element.closest('.real-slot');
      if (slot) {
        // El nombre accesible sustituye al texto de la casilla: sin esto no se oye el precio.
        const price = element.hidden || element.textContent === 'Ya lo tienes' ? '' : ' · ' + element.textContent;
        slot.setAttribute('aria-label', slot.dataset.labelName + price + slot.dataset.labelAction);
      }
    }
    const empty = Object.keys(categories).filter(type => chosen[type] === emptySlot && !own.has(type)).length;
    const pending = priceGaps(summary, empty);
    const counts = [
      [covered, 'Con precio'],
      [missing, 'Sin oferta'],
      [shippingPending, 'Con envío por confirmar'],
      [empty, 'Por elegir']
    ].flatMap(([amount, label]) => (amount ? [label + ': ' + amount + '.'] : []));
    // Hasta que llegan los precios no se sabe si hay ofertas.
    const waiting = online && count > 0 && (pricesPending || $('#real-builder').hasAttribute('data-restoring'));
    const amount = covered ? (pending ? 'Subtotal: ' : 'Total: ') + formatEur(subtotal) : 'Total no disponible.';
    setText(priceHeading, waiting ? 'Total: calculando…' : !count ? 'Montaje vacío' : amount);
    const conflicts = waiting ? 0 : realChecks(chosen).issues.length;
    setText(
      priceDetail,
      conflicts
        ? conflicts > 1
          ? 'Hay piezas que no encajan'
          : '1 pieza no encaja'
        : waiting
          ? 'Buscando las ofertas de hoy.'
          : !count
            ? 'Elige tu primera pieza.'
            : !covered && pricesFailed
              ? 'No se pudieron cargar los precios. Lo volvemos a intentar.'
              : (pending || (own.size ? 'Solo lo nuevo' : 'Montaje completo')) +
                (shippingCents ? ' · Envío ' + formatEur(shippingCents) : '')
    );
    priceDetail.dataset.state = conflicts ? 'issue' : !count ? 'empty' : covered && pending && !waiting ? 'pending' : '';
    $('#real-price-more').hidden = !covered || waiting;
    setText($('#real-price-detail'), counts.join(' ') + ' Con IVA y un envío por tienda. Cada carrito confirma el importe.');
  }
  function refreshPrices() {
    const now = Date.now();
    showBuildPrices(now);
    for (const element of document.querySelectorAll('[data-price-part]')) {
      applyPriceState(element, realById.get(element.dataset.pricePart), now);
    }
    for (const button of document.querySelectorAll('[data-price-action]')) {
      applyPriceAction(button, realById.get(button.dataset.priceAction), now);
    }
    if (priceDialog.open && dialogPart) {
      const focused = document.activeElement;
      const link = priceRows.contains(focused) ? focused.closest('a') : null;
      renderPriceDialog(dialogPart, now);
      if (link) {
        const replacement = [...priceRows.querySelectorAll('a')].find(a => a.href === link.href);
        (replacement ?? priceDialog.querySelector('[autofocus]')).focus();
      }
    }
    onPricesRefreshed?.(now);
    schedulePriceRefresh();
  }
  function schedulePriceRefresh() {
    const win = document.defaultView,
      now = Date.now(),
      next = nextPriceChange(undefined, now);
    if (!win) return;
    if (priceTimer !== null) win.clearTimeout(priceTimer);
    const expire = () => {
      refreshPrices();
      onPricesExpired?.();
    };
    priceTimer = next === null ? null : win.setTimeout(expire, Math.max(1, next - now));
  }
  function priceAction(part, origin = 'builder') {
    const button = node('button', '', 'button muted real-price-action');
    button.type = 'button';
    button.dataset.priceAction = part.id;
    button.setAttribute('aria-haspopup', 'dialog');
    applyPriceAction(button, part);
    button.addEventListener('click', () => {
      dialogPart = part;
      dialogOrigin = origin;
      renderPriceDialog(part, Date.now());
      priceDialog.showModal();
      trackEvent('price_compare_opened', {part_id: part.id, part_type: part.type, origin});
    });
    return button;
  }
  function amazonAction(part, origin = 'builder') {
    // Enlace de afiliado. Solo en la web publicada: en la
    // exportación sin conexión (file:) no se muestra.
    if (!online) return null;
    const url = amazonAffiliateUrl(part);
    if (!url) return null;
    const link = extLink(
      'Ver en Amazon',
      url,
      'Ver en Amazon: ' + (url.includes('/dp/') ? partName(part) : 'buscar ' + partName(part)) + ', enlace de afiliado',
      'button muted real-amazon-action'
    );
    link.rel = 'sponsored noopener noreferrer';
    link.dataset.analyticsEvent = 'amazon_click';
    link.dataset.store = 'amazon';
    link.dataset.partId = part.id;
    link.dataset.partType = part.type;
    link.dataset.origin = origin;
    link.dataset.linkKind = url.includes('/dp/') ? 'direct' : 'search';
    return link;
  }
  function offerLink(part, offer) {
    const link = extLink(
      'Ver oferta en ' + offer.merchant,
      offer.url,
      'Ver oferta en ' + offer.merchant + (offer.affiliate === true ? ', enlace de afiliado' : ''),
      'button muted real-price-offer-link',
      offer.affiliate === true ? 'sponsored noopener noreferrer' : 'noopener noreferrer'
    );
    link.dataset.analyticsEvent = 'store_click';
    link.dataset.store = offer.merchantId || offer.merchant.toLowerCase().replace(/\s+/g, '-');
    link.dataset.partId = part.id;
    link.dataset.partType = part.type;
    link.dataset.origin = dialogOrigin;
    if (offer.total !== null) link.dataset.priceTotalCents = String(offer.total);
    return link;
  }
  function renderPriceDialog(part, now) {
    const {ranked, unranked, status} = pricesFor(part, undefined, now);
    const bestTotal = ranked.length ? ranked[0].total : null;
    const tiedAtBest = bestTotal !== null && ranked.filter(o => o.total === bestTotal).length > 1;
    $('#real-price-part').textContent = partName(part) + ' · ' + part.reference;
    priceMessage.textContent =
      status === 'empty'
        ? unranked.length
          ? 'Hay precios del comercio, pero falta el envío. No se pueden ordenar por total.'
          : 'No hay ofertas verificadas para esta referencia. No podemos calcular un precio todavía.'
        : status === 'one'
          ? 'Solo una tienda (' + ranked[0].merchant + ') tiene total con envío disponible. Aún no se puede comparar entre tiendas.'
          : status === 'tie'
            ? 'Empate en el menor coste total (' + formatEur(bestTotal) + ').'
            : 'Menor coste total en ' + ranked[0].merchant + ' (' + formatEur(bestTotal) + '). Ofertas ordenadas por coste total.';
    priceRows.replaceChildren(
      ...[...ranked, ...unranked].map(offer => {
        const item = node('li', '', 'real-price-offer');
        const isBest = offer.total !== null && offer.total === bestTotal;
        if (isBest) item.dataset.best = 'true';
        const head = node('div', '', 'real-price-offer-head');
        head.append(node('strong', offer.merchant, 'real-price-merchant'));
        if (isBest) {
          const badge = node('span', tiedAtBest ? 'Empate en menor total' : 'Menor total', 'real-price-badge');
          badge.dataset.kind = 'best';
          head.append(badge);
        } else if (offer.total !== null && bestTotal !== null) {
          head.append(node('span', '+' + formatEur(offer.total - bestTotal), 'real-price-diff'));
        } else {
          const badge = node('span', 'Envío por confirmar', 'real-price-badge');
          badge.dataset.kind = 'pending';
          head.append(badge);
        }
        item.append(head);
        const sellerLine = 'Vendido por ' + offer.seller;
        item.append(node('span', sellerLine));
        const values = node('dl');
        for (const [label, value] of [
          ['Producto (IVA incluido)', formatEur(offer.priceCents)],
          ['Envío', offer.shippingCents === null ? 'Por confirmar' : formatEur(offer.shippingCents)],
          ['Total', offer.total === null ? 'No disponible' : formatEur(offer.total)]
        ]) {
          const group = node('div');
          group.append(node('dt', label), node('dd', value));
          values.append(group);
        }
        item.append(values);
        const meta = node('div', '', 'real-price-offer-meta');
        const sourceNote = offer.priceSource === 'feed' ? ' · Feed de tienda' : '';
        meta.append(node('small', 'En stock' + sourceNote + ' · Consultado: ' + checkedAt.format(offer.at)));
        if (offer.affiliate === true) meta.append(node('small', 'Enlace de afiliado'));
        item.append(meta);
        if (online) item.append(offerLink(part, offer));
        return item;
      })
    );
    priceRows.hidden = priceRows.childElementCount === 0;
    if (priceAmazon) {
      const amazon = priceRows.hidden ? amazonAction(part, dialogOrigin) : null;
      if (amazon) {
        priceAmazon.replaceChildren(
          node('p', 'Amazon.es · Sin precio ni stock verificados · Enlace de afiliado', 'subtle compact'),
          amazon
        );
        priceAmazon.hidden = false;
      } else {
        priceAmazon.replaceChildren();
        priceAmazon.hidden = true;
      }
    }
  }
  return {offerLink, showBuildPrices, refreshPrices, schedulePriceRefresh, priceStateNode, priceAction, amazonAction};
}
