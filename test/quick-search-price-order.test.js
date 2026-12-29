import test from 'node:test';
import assert from 'node:assert/strict';
import {filterRealParts, loadFullCatalog} from '../public/real-catalog-core.js?v=3.49';

test('al buscar por texto, las piezas con oferta salen antes a igual parecido', async () => {
  await loadFullCatalog();
  const plain = filterRealParts('5070');
  const offered = [plain[5], plain[20]];
  const pricesOf = parts => new Map(parts.filter(p => offered.includes(p)).map(p => [p.id, [0, 100]]));
  const sorted = filterRealParts('5070', '', {pricesOf});
  assert.deepEqual(sorted.slice(0, 2), offered);
  assert.deepEqual(sorted.slice(2), plain.filter(p => !offered.includes(p)), 'el resto conserva su orden');
});

test('las que tienen oferta van de la más barata a la más cara', async () => {
  await loadFullCatalog();
  const plain = filterRealParts('rtx 5070');
  const cents = new Map([[plain[2].id, 90000], [plain[7].id, 60000], [plain[9].id, 75000]]);
  const pricesOf = () => new Map([...cents].map(([id, value]) => [id, [0, value]]));
  assert.deepEqual(filterRealParts('rtx 5070', '', {pricesOf}).slice(0, 3), [plain[7], plain[9], plain[2]]);
});

test('una palabra muy corta no vale en mitad de otra', async () => {
  await loadFullCatalog();
  const found = filterRealParts('i7');
  assert.ok(found.length > 20);
  assert.deepEqual(found.filter(({type}) => type !== 'cpu').map(({model}) => model).filter(model => /wifi7|iii7/i.test(model)), []);
  assert.equal(filterRealParts('14600 kf')[0].model, 'Core i5-14600KF');
});

test('una referencia exacta sigue primero aunque otra pieza tenga oferta', async () => {
  await loadFullCatalog();
  const [first, ...rest] = filterRealParts('ryzen 5 7600');
  const pricesOf = () => new Map(rest.map(p => [p.id, [0, 100]]));
  assert.equal(first.model, 'Ryzen 5 7600');
  assert.equal(filterRealParts('ryzen 5 7600', '', {pricesOf})[0], first);
});

test('gráficas: el precio máximo cuenta el envío, exige oferta y se suma a la memoria', async () => {
  await loadFullCatalog();
  const gpus = filterRealParts('', 'gpu'), [a, b, c] = gpus.filter(part => /^16 GB/.test(part.summary));
  const pricesOf = () => new Map([[a.id, [0, 50000]], [b.id, [0, 50001]], [c.id, [1, 40000]]]);
  assert.deepEqual(new Set(filterRealParts('', 'gpu', {pricesOf, maxPrice: 500}).map(part => part.id)), new Set([a.id, c.id]));
  assert.equal(filterRealParts('', 'gpu', {pricesOf, maxPrice: NaN}).length, gpus.length);
  const big = filterRealParts('', 'gpu', {minVram: 16});
  assert.ok(big.length > 0 && big.length < gpus.length);
  assert.ok(big.every(part => Number(/^\d+/.exec(part.summary)[0]) >= 16));
  assert.equal(filterRealParts('', 'cpu', {minVram: 16}).length, filterRealParts('', 'cpu').length);
});

test('el límite incluye el precio exacto en céntimos sin admitir un céntimo más', async () => {
  await loadFullCatalog();
  const [a, b] = filterRealParts('', 'gpu');
  const pricesOf = () => new Map([[a.id, [0, 30003]], [b.id, [0, 30004]]]);
  const upTo = maxPrice => filterRealParts('', 'gpu', {pricesOf, maxPrice});
  assert.deepEqual(upTo(300.03), [a]);
  assert.deepEqual(upTo(300.029), []);
  assert.deepEqual(upTo(300.02), []);
});

test('el filtro de ofertas distingue portes pendientes y respeta el precio máximo', async () => {
  await loadFullCatalog();
  const [a, b, c] = filterRealParts('', 'gpu');
  const pricesOf = () => new Map([[a.id, [0, 50000]], [b.id, [0, 50001]], [c.id, [1, 40000]]]);
  const find = (offer, maxPrice) => filterRealParts('', 'gpu', {pricesOf, offer, maxPrice});
  assert.deepEqual(find('any'), [a, b, c]);
  assert.deepEqual(find('shipped'), [a, b]);
  assert.deepEqual(find('shipped', 500), [a]);
  assert.deepEqual(find('any', 450), [c]);
  assert.deepEqual(filterRealParts('', 'gpu', {offer: 'any'}), []);
});
