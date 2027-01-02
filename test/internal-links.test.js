import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, readFile, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {realProducts} from '../public/real-catalog.js';
import {publishedPrices} from '../public/price-data.js';
import {parseGpuChip} from '../public/gpu-models.js';
import {gpuComparisons, gpuReplacements, comparisonPath, generateStatic, comparisonPage, guidePath, partPage, partPath, partPriceQuote, relatedByPartId, valueGuidePage, valueGuides} from '../scripts/generate-static.mjs';
import {minTestedGames, offerSlots, priorityLinks, priorityParts, searchDemand, spreadLinks, testedGames} from '../scripts/internal-links.mjs';
import {countInbound, linksOf, reportOf} from '../scripts/link-report.mjs';

const now = Date.parse('2026-12-18T20:00:00.000Z');
const byId = new Map(realProducts.map((part) => [part.id, part]));
const rows = Map.groupBy(publishedPrices, (row) => row.productId);
const cents = new Map(realProducts.map((part) => [part.id, partPriceQuote(part, {prices: rows.get(part.id) ?? [], now})?.priceCents]));
const priority = priorityParts(realProducts, {hasOffer: (part) => cents.get(part.id) !== undefined});
const related = relatedByPartId(realProducts);
const links = priorityLinks(realProducts, priority, {related, priceOf: (part) => cents.get(part.id)});
const inboundOf = (map) => {
  const inbound = new Map();
  for (const list of map.values()) for (const {id} of list) inbound.set(id, (inbound.get(id) ?? 0) + 1);
  return inbound;
};

test('las fichas prioritarias salen de ofertas, FPS medidos y búsquedas reales', () => {
  assert.ok([...priority.values()].filter((kind) => kind === 'offer').length > 100);
  for (const [id, kind] of priority) {
    const part = byId.get(id);
    assert.ok(!part.browseOnly, id + ': se puede elegir');
    if (kind === 'offer') assert.ok(cents.has(id));
    if (kind === 'tested') assert.ok(testedGames(part) >= minTestedGames, id);
  }
  for (const id of searchDemand.parts) assert.ok(priority.has(id), 'búsqueda con ficha: ' + id);
  for (const chip of searchDemand.chips) {
    assert.ok([...priority.keys()].some((id) => parseGpuChip(byId.get(id).model) === chip), 'búsqueda con ficha: ' + chip);
  }
  const none = priorityParts(realProducts, {hasOffer: () => false});
  assert.ok(![...none.values()].includes('offer'), 'sin ofertas vigentes nadie entra por precio');
});

test('todo el catálogo reparte enlaces: ninguna ficha con oferta se queda sin ellos ni los acapara', () => {
  const offers = inboundOf(links.offers);
  const tested = inboundOf(links.tested);
  const count = (type, test) => realProducts.filter((part) => part.type === type && test(part)).length;
  for (const [id, kind] of priority) {
    const {type} = byId.get(id);
    if (kind !== 'offer') {
      assert.ok(tested.get(id) >= 8 && tested.get(id) <= 40, id + ': ' + tested.get(id));
      continue;
    }
    const share = count(type, () => true) * offerSlots / count(type, (part) => priority.get(part.id) === 'offer');
    assert.ok(offers.get(id) >= 8, `${id}: solo ${offers.get(id)} enlaces nuevos`);
    assert.ok(offers.get(id) <= Math.ceil(Math.max(8, share * 1.5)), `${id}: concentra ${offers.get(id)} enlaces`);
  }
  for (const part of realProducts) {
    const list = [...links.offers.get(part.id), ...links.tested.get(part.id)];
    const already = new Set(related.get(part.id));
    assert.ok(links.offers.get(part.id).length <= offerSlots);
    assert.equal(new Set(list).size, list.length, part.id + ': sin repetir');
    assert.ok(list.every((other) => other !== part && other.type === part.type && !already.has(other)), part.id + ': enlaces nuevos de su categoría');
    assert.ok(links.offers.get(part.id).every((other) => priority.get(other.id) === 'offer'), part.id);
  }
});

test('el reparto prefiere la misma clase técnica', () => {
  const same = (type, key) => {
    const pages = realProducts.filter((part) => part.type === type);
    const kinds = new Set(pages.filter((part) => priority.get(part.id) === 'offer').map(key));
    const list = pages.filter((part) => kinds.has(key(part))).flatMap((part) => links.offers.get(part.id).map((other) => key(other) === key(part)));
    return list.filter(Boolean).length / list.length;
  };
  assert.ok(same('board', ({spec}) => spec.socket) > 0.85, 'placas del mismo socket');
  assert.ok(same('ram', ({spec}) => spec.memory) > 0.85, 'memoria del mismo tipo');
  assert.ok(same('cooler', ({spec}) => spec.radiatorClass ?? 'aire') > 0.7, 'aire con aire y líquida con su radiador');
});

test('el reparto no depende del orden y respeta mínimos con pocas páginas', () => {
  const pages = realProducts.filter((part) => part.type === 'psu').slice(0, 30);
  const options = {slots: 2, min: 5};
  const plain = (map) => Object.fromEntries([...map].sort(([a], [b]) => a.localeCompare(b)).map(([id, list]) => [id, list.map((part) => part.id)]));
  const result = spreadLinks(pages, pages.slice(0, 6), options);
  assert.deepEqual(plain(result), plain(spreadLinks([...pages].reverse(), pages.slice(0, 6).reverse(), options)));
  for (const count of inboundOf(result).values()) assert.ok(count >= 5);
  assert.deepEqual([...spreadLinks(pages, [], options).values()].flat(), []);
});

test('las páginas generadas enlazan a las fichas prioritarias y no abren direcciones con parámetros', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'piezaclave-enlaces-'));
  t.after(() => rm(dir, {recursive: true, force: true}));
  await generateStatic({outDir: pathToFileURL(dir + '/'), today: '2026-12-18', version: '3.49', now, warn: () => {}});
  const read = (path) => readFile(path === '/' ? new URL('../public/index.html', import.meta.url) : join(dir, path, 'index.html'), 'utf8');
  await writeFile(join(dir, 'index.html'), await read('/'));
  const counted = await countInbound(dir);
  // Cada ficha llegó a abrir su propia portada con parámetros, copia de la portada para Google.
  assert.deepEqual([...counted.parameters], []);
  const generated = new Set(counted.paths);
  for (const target of counted.inbound.keys()) {
    if (target.endsWith('/')) assert.ok(generated.has(target), 'enlace interno roto: ' + target);
  }
  for (const path of generated) assert.ok(counted.inbound.get(path)?.total > 0, 'página sin enlaces: ' + path);
  const {table} = reportOf(counted, realProducts, priority);
  // Categoría y ocho relacionados eran 9; cada prioritaria suma al menos otros 8.
  assert.ok(table['Con oferta y foto'].mínimo >= 17, JSON.stringify(table));
  assert.ok(table['Resto del catálogo'].mínimo >= 9, 'nadie pierde enlaces');
  for (const id of searchDemand.parts) assert.ok(counted.inbound.get(partPath(byId.get(id))).portada, 'portada enlaza ' + id);

  const without = await read('/procesadores/amd-ryzen-5-5500x3d/');
  const section = without.match(/<h2>Otros procesadores con precio<\/h2>[\s\S]+?<\/section>/)[0];
  assert.equal(section.match(/<li>/g).length, offerSlots);
  assert.match(section, /€ con envío en /);
  assert.match(section, /Precios consultados el \d{2}\/\d{2}\/\d{4}/);
  assert.ok(without.indexOf(section) < without.indexOf('class="part-specs'), 'sin oferta propia, antes de los datos');
  assert.match(without, /href="\/\?anadir=amd-ryzen-5-5500x3d" rel="nofollow"/);
  const withOffer = await read(partPath(realProducts.find((part) => part.type === 'cpu' && priority.get(part.id) === 'offer')));
  assert.ok(withOffer.indexOf('procesadores con precio</h2>') > withOffer.indexOf('class="part-specs'), 'con oferta propia, después');

  const linked = async (path) => [...linksOf(await read(path)).paths].filter((target) => target.split('/').length === 4 && target.startsWith('/tarjetas-graficas/'));
  assert.ok((await linked(guidePath(valueGuides.find(({type}) => type === 'gpu')))).length > valueGuides.find(({type}) => type === 'gpu').picks.length);
  const pairs = await Promise.all(gpuComparisons.map((comparison) => linked(comparisonPath(comparison))));
  assert.ok(pairs.some((list) => list.length > 4), 'las comparativas suman modelos con precio');
});

test('una gráfica sin oferta propone antes dos modelos con precio que rinden al menos como ella', () => {
  const gpu = (pattern) => realProducts.filter((part) => part.type === 'gpu' && !part.browseOnly && pattern.test(part.model));
  const from = gpu(/RTX 4060(?! Ti)/)[0];
  const [slower, same, dearer, best, another] = [gpu(/RTX 3060(?! Ti)/)[0], ...gpu(/RTX 5060(?! Ti)/).slice(0, 2), gpu(/RTX 5070(?! Ti)/)[0], gpu(/RTX 5080/)[0]];
  const price = new Map([[slower, 200], [same, 300], [dearer, 310], [best, 600], [another, 1000]]);
  assert.deepEqual(gpuReplacements(from, [...price.keys()].reverse(), (part) => price.get(part)), [same, best], 'ni la inferior ni dos del mismo modelo');
  assert.deepEqual(gpuReplacements(from, [], () => 0), []);
});

test('sin ofertas vigentes no quedan precios ni alternativas', () => {
  const later = {now: Date.parse('2027-01-30T00:00:00Z')};
  const pages = [
    partPage(byId.get('amd-ryzen-5-5500x3d'), '3.49', {prices: [], ...later}),
    valueGuidePage(valueGuides[0], realProducts, '3.49', later),
    comparisonPage(gpuComparisons[0], realProducts, '3.49', later),
  ];
  for (const html of pages) assert.doesNotMatch(html, /con precio<\/h2>|También con precio|con envío en/);
});
