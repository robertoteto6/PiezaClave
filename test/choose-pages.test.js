// Páginas para elegir y comprar: ofertas por precio, buscador, compra en la ficha,
// comparativas y guía de montaje. Precios inventados o la foto del 18-12-2026.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {JSDOM} from 'jsdom';
import {realProducts} from '../public/real-catalog.js';
import {categorySlugs} from '../public/builder-common.js';
import {bandOf, categoryPicks, gpuPicks, priceBands} from '../scripts/category-picks.mjs';
import {comparisonVerdict, ratioAt, sharedFps} from '../scripts/comparison-data.mjs';
import {searchIndex} from '../scripts/search-index.mjs';
import {answer} from '../public/search-intent.js';
import {comparisonPage, gpuComparisons, howToGuidePage, howToGuides, partPage, partPath} from '../scripts/generate-static.mjs';
import {searchParts} from '../public/static-page.js';
import {stepNote} from '../public/assembly-guide.js';

const now = Date.parse('2026-12-18T16:00:00.000Z');
const byId = (id) => realProducts.find((part) => part.id === id);
const offerOf = (part, cents) => ({
  productId: part.id, brand: part.brand, reference: part.reference, zone: 'ES-PENINSULA',
  merchantId: 'beep', merchant: 'Beep', seller: 'Beep', merchantGroup: 'ticnova',
  currency: 'EUR', priceCents: cents - 390, shippingCents: 390, vatIncluded: true,
  stock: 'in-stock', condition: 'new', observedAt: '2026-12-18T15:00:00.000Z',
  expiresAt: '2026-12-19T15:00:00.000Z', affiliate: true, priceSource: 'feed',
  url: 'https://example.test/beep/' + part.id,
});

test('los tramos de precio cubren todo sin huecos', () => {
  for (const type of Object.keys(categorySlugs)) {
    assert.equal(priceBands(type).length, 4, type);
    assert.equal(bandOf(type, 1), 0);
    assert.equal(bandOf(type, 99999999), 3);
  }
  assert.deepEqual([bandOf('gpu', 50000), bandOf('gpu', 50001), bandOf('gpu', 100000)], [0, 1, 1]);
});

test('las gráficas recomendadas rinden más cuanto más cuestan, una por chip', () => {
  const prices = [['asus-5060-dual-oc', 35000], ['asus-5070-dual-oc', 60000], ['gigabyte-rx9070xt-gaming-oc', 59000], ['gigabyte-5080-gaming-oc', 120000]];
  const ids = gpuPicks(prices.map(([id, cents]) => ({part: byId(id), cents}))).map(({part}) => part.id);
  assert.ok(ids.includes('gigabyte-rx9070xt-gaming-oc'));
  assert.ok(!ids.includes('asus-5070-dual-oc'), 'cuesta más y rinde menos que la RX 9070 XT');
  assert.ok(ids.indexOf('asus-5060-dual-oc') < ids.indexOf('gigabyte-5080-gaming-oc'));
  assert.deepEqual(categoryPicks('gpu', []), []);
});

test('el buscador encuentra por nombre y referencia, primero lo que tiene precio', () => {
  const index = searchIndex(realProducts, {
    nameOf: (part) => part.brand + ' ' + part.model,
    offerOf: (part) => part.id === 'gigabyte-rx9070xt-gaming-oc' ? {priceCents: 69610, total: 70000, merchant: 'Beep', expiresAt: '2026-12-19T15:00:00.000Z'} : null,
    photoOf: () => null,
  });
  assert.equal(index.parts.length, realProducts.length);
  assert.deepEqual(index.slugs, index.types.map((type) => categorySlugs[type]));
  const parts = index.parts.map(([id, type, name, reference, facts, , cents]) => ({
    id, name, reference, facts, type: index.types[type],
    offer: cents ? {cents} : null,
  }));
  const found = searchParts(parts, '9070 xt');
  assert.ok(found.length > 5);
  assert.deepEqual([found[0].id, found[0].offer.cents], ['gigabyte-rx9070xt-gaming-oc', 70000]);
  assert.equal(searchParts(parts, byId('asus-5070-dual-oc').reference)[0].id, 'asus-5070-dual-oc');
  assert.equal(searchParts(parts, 'zzzzqq').length, 0);
});

test('las páginas estáticas encuentran piezas por lo que son, aunque no se lea en la fila', () => {
  const index = searchIndex(realProducts, {nameOf: (part) => part.brand + ' ' + part.model, offerOf: () => null, photoOf: () => null});
  assert.equal(index.tagOf.length, index.parts.length);
  const parts = index.parts.map(([id, type, name, reference, facts], i) => ({
    id, name, reference, facts, type: index.types[type], tags: index.tags[index.tagOf[i]], offer: null,
  }));
  const count = (query) => {
    const {items, label} = answer(parts, query, {plain: (text) => searchParts(parts, text)});
    assert.doesNotMatch(label, /^No /, query);
    return items.map(({id}) => byId(id));
  };
  const all = (query, type, test) => {
    const found = count(query);
    assert.ok(found.length > 10, query + ': ' + found.length);
    assert.deepEqual(found.filter((part) => part.type !== type || !test(part.spec, part)).map(({id}) => id), [], query);
    const missing = realProducts.filter((part) => part.type === type && part.spec && test(part.spec, part) && !found.includes(part));
    assert.deepEqual(missing.map(({id}) => id), [], query);
  };
  all('disipador am5', 'cooler', ({sockets}) => sockets?.includes('AM5'));
  all('disipador lga 1700', 'cooler', ({sockets}) => sockets?.includes('LGA1700'));
  all('fuente modular', 'psu', ({modular}) => modular === 'modular');
  all('fuente no modular', 'psu', ({modular}) => modular === 'no modular');
  all('fuente atx 3.1', 'psu', ({atxVersion}) => atxVersion === '3.1');
  all('ssd pcie 5', 'ssd', (spec, {summary}) => /PCIe 5/.test(summary));
  all('placa ddr5', 'board', ({memory}) => memory === 'DDR5');
  all('procesador lga1700', 'cpu', ({socket}) => socket === 'LGA1700');
  all('procesador 8 nucleos', 'cpu', ({cores}) => cores === 8);
  all('caja atx', 'case', ({forms}) => forms.includes('ATX'));
  assert.ok(!searchParts(parts, 'i7').some(({name}) => /wifi7|iii7/i.test(name)));
});

test('la ficha enseña el precio con envío y la compra antes que los datos', () => {
  const part = byId('asus-5070-dual-oc');
  const html = partPage(part, '3.49', {prices: [offerOf(part, 60390)], now});
  assert.ok(html.indexOf('</h1>') < html.indexOf('class="part-buy"'));
  assert.ok(html.indexOf('class="part-buy"') < html.indexOf('class="static-summary"'));
  const buy = html.slice(html.indexOf('class="part-buy"')).split('</div>')[0];
  assert.match(buy, /603,90/);
  assert.match(buy, /Comprar en Beep/);
  assert.match(buy, /rel="sponsored noopener noreferrer"/);
  assert.ok(!partPage(part, '3.49', {prices: [], now}).includes('class="part-buy"'), 'sin oferta no hay precio');
});

test('la comparativa decide con la ventaja medida y el precio del día', () => {
  const money = (cents) => cents / 100 + ' €';
  const a = {label: 'A', cents: 100000, vram: 12, watts: 250, brand: 'NVIDIA'};
  const b = {label: 'B', cents: 110000, vram: 16, watts: 304, brand: 'AMD'};
  const {headline, reasons} = comparisonVerdict(a, b, 1.2, '1440p', money);
  assert.equal(headline.replaceAll('\u00a0', ' '), 'La B da un 20 % más de FPS a 1440p y hoy cuesta 100 € más (un 10 %).');
  assert.ok(reasons[0].some((text) => /gastar menos/.test(text)) && reasons[1].some((text) => /16 GB/.test(text)));
  assert.match(comparisonVerdict(a, {...b, cents: null}, 1.01, '1440p', money).headline, /^Rinden casi igual a 1440p\.$/);
  for (const {a: one, b: two, resolution = '1440p', slug} of gpuComparisons) {
    assert.ok(ratioAt(resolution, two.model ?? two.label, one.model ?? one.label), slug);
  }
  const rows = sharedFps('RTX 5070 Ti', 'RX 9070 XT', '1440p');
  assert.equal(rows.length, 4);
  assert.ok(rows.every((row) => row.a >= 30 || row.b >= 30));
});

test('la comparativa enseña las dos gráficas con precio y FPS arriba', () => {
  const comparison = gpuComparisons.find(({slug}) => slug === 'rtx-5070-ti-vs-rx-9070-xt');
  const prices = [comparison.a, comparison.b].map(({partId}, i) => offerOf(byId(partId), 80000 + i * 10000));
  const {document} = new JSDOM(comparisonPage(comparison, realProducts, '3.49', {prices, now})).window;
  const sides = document.querySelectorAll('.duel > li');
  assert.equal(sides.length, 2);
  for (const side of sides) {
    assert.equal(side.querySelectorAll('.duel-fps dd').length, 4);
    assert.ok(side.querySelector('.guide-price strong'));
    assert.match(side.querySelector('h3').textContent, /^Elige la /);
  }
});

test('la guía de montaje tiene pasos para marcar con las piezas que tocan', async () => {
  const guide = howToGuides.find(({slug}) => slug === 'como-montar-un-pc-paso-a-paso');
  const {document} = new JSDOM(howToGuidePage(guide, '3.49')).window;
  const checks = [...document.querySelectorAll('#assembly input[data-step]')];
  assert.ok(checks.length >= 10);
  assert.equal(new Set(checks.map((check) => check.dataset.step)).size, checks.length);
  assert.ok(checks.every((check) => check.closest('label')?.textContent.trim()), 'cada casilla tiene nombre');
  const types = new Set([...document.querySelectorAll('[data-types]')].flatMap((step) => step.dataset.types.split(' ')));
  for (const type of ['cpu', 'gpu', 'board', 'ram', 'ssd', 'psu', 'case', 'cooler']) assert.ok(types.has(type), type);
  assert.match(stepNote('cooler', {facts: 'Líquida · radiador de 360 mm'}), /radiador/);
  assert.equal(stepNote('cooler', {facts: 'Por aire · 154 mm de alto'}), '');
  assert.match(stepNote('ssd', {facts: '1 TB · SSD SATA'}), /SATA/);
  assert.equal(stepNote('ssd', {facts: '1 TB · SSD NVMe'}), '');
  const list = await readFile(new URL('../public/shopping-list-view.js', import.meta.url), 'utf8');
  assert.ok(list.includes("'/guias/" + guide.slug + '/'), 'enlazada desde la lista de compra');
  assert.ok(partPath(byId('asus-5070-dual-oc')).startsWith('/tarjetas-graficas/'));
});
