import {realById, realSlotsFor} from './real-catalog-core.js?v=3.49';
import {cheapestBasket, publishedPrices} from './price-view.js?v=3.49';
import {node} from './dom-utils.js?v=3.49';

// Lo que cambia el total del PC al poner otra pieza en un hueco, en céntimos y
// con un envío por tienda. Null si falta la oferta de alguna de las dos.
export function totalChange(chosen, slot, ids, rows = publishedPrices, now = Date.now()) {
  const slots = realSlotsFor(chosen).filter(type => realById.has(chosen[type])),
    wanted = new Set([...slots.map(type => chosen[type]), ...ids]),
    nearby = rows.filter(row => wanted.has(row?.productId)),
    buy = id =>
      cheapestBasket(
        slots.map(type => realById.get(type === slot ? id : chosen[type])),
        nearby,
        now
      ),
    index = slots.indexOf(slot),
    current = index < 0 ? null : buy(chosen[slot]);
  return new Map(
    ids.map(id => {
      if (!current?.picks[index] || id === chosen[slot] || !realById.has(id)) return [id, null];
      const next = buy(id);
      return [id, next.picks[index] ? next.total - current.total : null];
    })
  );
}

const euros = new Intl.NumberFormat('es-ES', {style: 'currency', currency: 'EUR', maximumFractionDigits: 0});

// Escribe «+100 €» o «−409 €» junto al precio de cada opción de una lista.
export function showPriceDeltas(root, chosen, slotFor) {
  const bySlot = new Map();
  for (const price of root.querySelectorAll('.real-price-state[data-price-part]')) {
    const part = realById.get(price.dataset.pricePart);
    if (!part) continue;
    const slot = slotFor(part);
    bySlot.set(slot, [...(bySlot.get(slot) ?? []), [price, part.id]]);
  }
  for (const [slot, prices] of bySlot) {
    const changes = totalChange(
      chosen,
      slot,
      prices.map(([, id]) => id)
    );
    for (const [price, id] of prices) {
      // En el buscador va en la línea de la etiqueta; en la ficha, bajo el precio.
      const meta = price.parentElement.querySelector('.real-quick-meta'),
        old = price.parentElement.querySelector('.price-delta'),
        change = changes.get(id);
      if (change === null) {
        old?.remove();
        continue;
      }
      const amount = Math.round(change / 100),
        delta = old ?? node('span', '', 'price-delta');
      delta.dataset.dir = amount > 0 ? 'more' : amount < 0 ? 'less' : 'same';
      const text = node('span', amount ? (amount > 0 ? '+' : '−') + euros.format(Math.abs(amount)) : 'Mismo precio');
      text.setAttribute('aria-hidden', 'true');
      delta.replaceChildren(
        text,
        node(
          'span',
          amount ? 'Tu PC costaría ' + euros.format(Math.abs(amount)) + (amount > 0 ? ' más' : ' menos') : 'Tu PC costaría lo mismo',
          'visually-hidden'
        )
      );
      if (!old && meta) meta.append(delta);
      else if (!old) price.after(delta);
    }
  }
}
