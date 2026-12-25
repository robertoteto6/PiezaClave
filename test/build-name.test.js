import {test} from 'node:test';
import assert from 'node:assert/strict';
import {emptySlot, realById, serializeRealBuildCode} from '../public/real-catalog.js';
import {coverExample} from '../public/example-builds.js?v=3.49';
import {savedPrice, suggestedName} from '../public/build-name.js?v=3.49';

const now = Date.now();
const offers = ids => ids.map(id => {
  const {reference, brand} = realById.get(id);
  return {productId: id, reference, brand, zone: 'ES-PENINSULA', currency: 'EUR', vatIncluded: true, stock: 'in-stock', condition: 'new',
    merchantId: 'test-one', merchant: 'Tienda A', seller: 'Tienda A', url: 'https://test-one.example/' + id, priceCents: 22_812, shippingCents: 0,
    observedAt: new Date(now - 60_000).toISOString(), expiresAt: new Date(now + 3_600_000).toISOString()};
});
const all = offers(Object.values(coverExample));
const name = (build, taken = [], rows = all) => suggestedName(build, taken, rows, now);

test('el nombre propuesto lleva el total redondeado y la gráfica', () => {
  assert.equal(name(coverExample), 'PC de 1.820 € con RTX 5070');
});

test('sin todas las piezas o sin todos los precios no inventa un importe', () => {
  assert.equal(name(coverExample, [], all.slice(1)), 'PC con RTX 5070');
  assert.equal(name({...coverExample, case: emptySlot}), 'PC con RTX 5070');
  assert.equal(name({...coverExample, gpu: emptySlot}), 'PC con Ryzen 5 7600');
  assert.equal(name(Object.fromEntries(Object.keys(coverExample).map(slot => [slot, emptySlot]))), 'Mi PC');
});

test('no repite un nombre ya guardado y cabe en el límite', () => {
  const taken = ['PC de 1.820 € con RTX 5070', 'pc de 1.820 € con rtx 5070 (2)'];
  assert.equal(name(coverExample, taken), 'PC de 1.820 € con RTX 5070 (3)');
  for (const {id, type} of realById.values())
    if (type === 'gpu') assert.ok(name({...coverExample, gpu: id}, ['Otro']).length <= 36, id);
});

test('una copia guardada dice su total de hoy y lo que cambió, solo con las ocho piezas con precio', () => {
  const code = serializeRealBuildCode(coverExample), total = 8 * 22_812;
  const price = (first, rows = all) => savedPrice(code, first, now, rows);
  assert.deepEqual(price(null), {total, dir: 'same', text: 'Hoy 1.825 €', change: ''});
  const at = Date.UTC(2026, 11, 22, 12);
  assert.equal(price({total: total + 3500, at}).change, 'Baja 35 € desde el 22 de diciembre');
  assert.equal(price({total: total - 1000, at}).change, 'Sube 10 € desde el 22 de diciembre');
  assert.deepEqual(price({total, at}, all.slice(1)), {text: 'Hoy 1.597 € · falta el precio de 1 pieza'});
  assert.equal(price(null, []), null);
});
