import {test} from 'node:test';
import assert from 'node:assert/strict';
import {priceOrderKeys, pricesFor} from '../public/price-view.js?v=3.49';

const now = Date.parse('2026-12-23T12:00:00.000Z');
const part = {id: 'pieza-1', brand: 'Marca', reference: 'REF-1'};
const offer = extra => ({
  productId: part.id, brand: part.brand, reference: part.reference, zone: 'ES-PENINSULA', currency: 'EUR',
  vatIncluded: true, stock: 'in-stock', condition: 'new', merchantId: 'tienda', merchant: 'Tienda', seller: 'Tienda',
  priceCents: 10000, shippingCents: 500, url: 'https://tienda.example/pieza',
  observedAt: '2026-12-23T10:00:00.000Z', expiresAt: '2026-12-24T10:00:00.000Z', ...extra,
});

test('una lista congelada da lo mismo que una abierta y caduca con la hora', () => {
  const rows = [
    offer(), offer({merchantId: 'barata', priceCents: 9000}), offer({merchantId: 'http', url: 'http://tienda.example/'}),
    offer({merchantId: 'otra-ref', reference: 'REF-2'}), offer({merchantId: 'sin-envio', shippingCents: null}),
    offer({productId: 'pieza-2'}), null,
  ];
  const frozen = Object.freeze([...rows]);
  assert.deepEqual(pricesFor(part, frozen, now), pricesFor(part, rows, now));
  assert.deepEqual(pricesFor(part, frozen, now).ranked.map(o => o.merchantId), ['barata', 'tienda']);
  assert.deepEqual([...priceOrderKeys([part, {id: 'nada'}], frozen, now)], [['pieza-1', [0, 9500]]]);
  assert.equal(pricesFor(part, frozen, Date.parse('2026-12-24T10:00:00.000Z')).status, 'empty', 'la segunda consulta respeta la caducidad');
  assert.equal(pricesFor(undefined, frozen, now).status, 'empty');
});

test('una lista sin congelar refleja las ofertas añadidas después', () => {
  const rows = [offer()];
  assert.equal(pricesFor(part, rows, now).ranked.length, 1);
  rows.push(offer({merchantId: 'nueva'}));
  assert.equal(pricesFor(part, rows, now).ranked.length, 2);
});

test('ordenar miles de piezas no repasa todas las ofertas por cada una', () => {
  let reads = 0;
  const rows = Object.freeze(Array.from({length: 1000}, (_, i) => {
    const row = offer({productId: 'p' + i});
    return Object.defineProperty(row, 'zone', {enumerable: true, get: () => { reads++; return 'ES-PENINSULA'; }});
  }));
  const parts = rows.map((_, i) => ({...part, id: 'p' + i}));
  priceOrderKeys(parts, rows, now);
  const first = reads;
  priceOrderKeys(parts, rows, now);
  assert.ok(first <= 3000, 'una lectura por fila, no por fila y pieza: ' + first);
  assert.ok(reads - first <= 1000, 'la segunda vez no vuelve a comprobar: ' + (reads - first));
});
