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

test('una referencia exacta sigue primero aunque otra pieza tenga oferta', async () => {
  await loadFullCatalog();
  const [first, ...rest] = filterRealParts('ryzen 5 7600');
  const pricesOf = () => new Map(rest.map(p => [p.id, [0, 100]]));
  assert.equal(first.model, 'Ryzen 5 7600');
  assert.equal(filterRealParts('ryzen 5 7600', '', {pricesOf})[0], first);
});
