import test from 'node:test';
import assert from 'node:assert/strict';
import { realProducts, realStarter } from '../public/real-catalog.js';
import { partToParams, selectionToModel, layoutFor, fanPlacements, fanObstacleBoxes, planCables } from '../public/builder3d/adapter.js';

const products = new Map(realProducts.map(p => [p.id, p]));
test('el montaje inicial usa referencias exactas y deja espacio al PCB y al cableado principal', () => {
  const model = selectionToModel(realStarter, id => products.get(id)), L = layoutFor(model);
  assert.deepEqual(L.shell, { widthMm: 215, heightMm: 454, depthMm: 473.5, illustrative: false });
  assert.equal(model.parts.case.enclosure.panel, 'steel');
  assert.equal(model.parts.gpu.fansDocumented, 2);
  const fans = fanPlacements(model, L);
  assert.equal(fans.filter(f => f.id.startsWith('case-front')).length, 2);
  for (const f of fans) for (const b of fanObstacleBoxes(model, L)) {
    if (f.owner === b.owner || (f.id === 'psu' && b.id === 'psu-shroud')) continue;
    assert.ok(b.minMm.some((v, k) => v >= f.maxMm[k] || b.maxMm[k] <= f.minMm[k]), f.id + '/' + b.id);
  }
  const plan = planCables(model, L);
  for (const id of ['gpu-power-0-0', 'atx24-0', 'eps'])
    assert.ok(plan.routes.some(r => r.id === id), id);
});

test('la procedencia del lateral no se propaga a otra variante ni cambia el catálogo', () => {
  const original = products.get('fractal-pop-air-black-tg');
  const snapshot = structuredClone(original);
  assert.equal(partToParams(original).enclosure.panel, 'glass');
  assert.equal(partToParams({ ...original, reference: 'otra' }).enclosure, undefined);
  assert.deepEqual(original, snapshot);
  const known = realProducts.filter(p => !p.browseOnly && p.type === 'case' && partToParams(p).enclosure);
  assert.deepEqual(known.map(p => p.reference).sort(), ['FD-C-POA1A-01', 'FD-C-POA1A-02']);
});
