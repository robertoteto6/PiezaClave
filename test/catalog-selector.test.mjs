import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createCatalogIndex, searchCatalog, catalogFacets, visibleRange,
  windowItems, displayPrice, priceVisibility, createCategoryLoader,
  createCatalogSelector, normalizeSelectorProduct,
} from '../push/public/builder3d/studio/catalog-selector.js';

const NOW = Date.parse('2026-12-18T00:00:00.000Z');
const offer = (over = {}) => ({
  partId: 'gpu-1', store: 'Tienda', priceCents: 49900, shippingCents: 0,
  currency: 'EUR', availability: 'en-stock', affiliate: true,
  affiliateDisclosure: 'Enlace de afiliación',
  sourceUrl: 'https://example.invalid/oferta',
  capturedAt: '2026-12-17T00:00:00.000Z',
  expiresAt: '2026-12-25T00:00:00.000Z', ...over,
});
const products = [
  { id: 'gpu-1', category: 'gpu', brand: 'Marca Ágil', model: 'Gráfica Uno 249',
    sku: 'SKU-1', ean: '4895173619021', specs: { length: 249, connector: '16-pin' },
    offers: [offer()], modelState: 'pendiente' },
  { id: 'gpu-2', category: 'gpu', brand: 'Otra', model: 'Gráfica Dos 330',
    sku: 'SKU-2', ean: null, specs: { length: 330, connector: '2x8-pin' },
    offers: [offer({ partId: 'gpu-2', priceCents: 69900,
      expiresAt: '2026-12-01T00:00:00.000Z' })],
    modelState: 'generico-ilustrativo' },
  { id: 'ram-1', category: 'ram', brand: 'Marca Ágil', model: 'Memoria 32 GB',
    sku: 'SKU-3', ean: null, specs: { capacityGb: 32, memory: 'DDR5' },
    offers: [], modelState: 'pendiente' },
];

test('índice y búsqueda por fabricante/modelo/SKU/EAN/característica', () => {
  const index = createCatalogIndex(products);
  assert.equal(index.size, 3);
  assert.equal(searchCatalog(index, { query: 'agil grafica' }).total, 1);
  assert.equal(searchCatalog(index, { query: 'SKU-2' }).results[0].id, 'gpu-2');
  assert.equal(searchCatalog(index, { query: '4895173619021' }).exactId, 'gpu-1');
  assert.equal(searchCatalog(index, { query: 'ddr5' }).results[0].id, 'ram-1');
  assert.equal(searchCatalog(index, { query: 'gráf' }).total, 2); // prefijo+acentos
  assert.equal(searchCatalog(index, { category: 'gpu' }).total, 2);
  assert.equal(searchCatalog(index, { query: 'inexistente' }).total, 0);
});

test('filtros de marca, característica, estado y precio vigente', () => {
  const index = createCatalogIndex(products);
  const byBrand = searchCatalog(index,
    { category: 'gpu', filters: { brand: ['Marca Ágil'] }, now: NOW });
  assert.deepEqual(byBrand.results.map(p => p.id), ['gpu-1']);
  const byLength = searchCatalog(index,
    { category: 'gpu', filters: { specs: { length: { max: 300 } } }, now: NOW });
  assert.deepEqual(byLength.results.map(p => p.id), ['gpu-1']);
  const byState = searchCatalog(index, { category: 'gpu',
    filters: { modelState: ['generico-ilustrativo'] }, now: NOW });
  assert.deepEqual(byState.results.map(p => p.id), ['gpu-2']);
  const withPrice = searchCatalog(index,
    { category: 'gpu', filters: { hasPrice: true }, now: NOW });
  assert.deepEqual(withPrice.results.map(p => p.id), ['gpu-1']);
  const facets = catalogFacets(index, { category: 'gpu', specKeys: ['connector'] });
  assert.equal(facets.brand.length, 2);
  assert.equal(facets.specs.connector.length, 2);
});

test('precio solo con oferta real, válida y no expirada', () => {
  assert.equal(displayPrice(products[0], { now: NOW }).priceCents, 49900);
  assert.equal(displayPrice(products[1], { now: NOW }), null); // expirada
  assert.equal(priceVisibility(products[1], { now: NOW }).reason,
    'oferta-expirada-o-sin-expiracion');
  const noExpiry = { ...products[0], offers: [offer({ expiresAt: null })] };
  assert.equal(displayPrice(noExpiry, { now: NOW }), null);
  const fixture = { ...products[0],
    offers: [offer({ isFixture: true, store: 'Laboratorio sintético' })] };
  assert.equal(displayPrice(fixture, { now: NOW }), null);
  assert.equal(displayPrice(products[2], { now: NOW }), null);
  const index = createCatalogIndex(products);
  const sorted = searchCatalog(index,
    { category: 'gpu', sort: 'precio-asc', now: NOW });
  assert.equal(sorted.results[0].id, 'gpu-1');
  assert.equal(sorted.results[1].id, 'gpu-2'); // sin precio vigente, al final
});

test('ficha cruda central se normaliza; ejemplo se marca ejemplo', () => {
  const raw = { id: 'c1', type: 'gpu', brand: 'X', model: 'GPU X',
    reference: 'SKU-9', ean: '4895173619021', source: 'https://example.invalid',
    spec: { length: 249, height: 126, thickness: 50 } };
  const normalized = normalizeSelectorProduct(raw, []);
  assert.equal(normalized.sourceKind, 'central');
  assert.equal(normalized.sku, 'SKU-9');
  assert.equal(normalized.name, 'GPU X'); // no se pierde al normalizar
  assert.equal(normalized.modelState, 'pendiente');
  const sample = normalizeSelectorProduct({ id: 'ejemplo-gpu', type: 'gpu',
    brand: 'Ejemplo', model: 'Gráfica de ejemplo', spec: { length: 249 },
    summary: '249 mm', tags: [], experimental: true, price: null });
  assert.equal(sample.sourceKind, 'ejemplo');
  assert.equal(displayPrice(sample, { now: NOW }), null);
});

test('virtualización: ventana visible pura y acotada', () => {
  const range = visibleRange({ scrollTop: 1000, rowHeight: 50,
    viewportHeight: 500, total: 5469, overscan: 2 });
  assert.deepEqual(range, { start: 18, end: 32, offsetTop: 900,
    totalHeight: 5469 * 50 });
  assert.equal(windowItems(Array.from({ length: 100 }, (_, i) => i),
    visibleRange({ scrollTop: 0, rowHeight: 10, viewportHeight: 30,
      total: 100, overscan: 0 })).length, 3);
  assert.deepEqual(visibleRange({ rowHeight: 0, viewportHeight: 100, total: 5 }),
    { start: 0, end: 0, offsetTop: 0, totalHeight: 0 });
  const end = visibleRange({ scrollTop: 1e9, rowHeight: 50,
    viewportHeight: 500, total: 20, overscan: 4 });
  assert.equal(end.end, 20);
  assert.ok(end.start < 20);
});

test('carga diferida por categoría con caché y deduplicación', async () => {
  let calls = 0;
  const loader = createCategoryLoader({
    loadCategory: async category => {
      calls++;
      await new Promise(r => setTimeout(r, 5));
      return products.filter(p => p.category === category);
    },
  });
  const [a, b] = await Promise.all([loader.load('gpu'), loader.load('gpu')]);
  assert.equal(calls, 1); // en vuelo deduplicado
  assert.equal(a.products.length, 2);
  assert.equal(b.fromCache, false);
  const c = await loader.load('gpu');
  assert.equal(c.fromCache, true);
  assert.equal(calls, 1); // ram nunca se pidió: diferida de verdad
  loader.invalidate('gpu');
  await loader.load('gpu');
  assert.equal(calls, 2);
});

test('fallo del loader no se cachea y se devuelve honesto', async () => {
  let attempts = 0;
  const loader = createCategoryLoader({
    loadCategory: async () => {
      attempts++;
      if (attempts === 1) throw new Error('chunk no disponible');
      return products.filter(p => p.category === 'gpu');
    },
  });
  const failed = await loader.load('gpu');
  assert.equal(failed.ok, false);
  assert.match(failed.error, /chunk/);
  assert.equal((await loader.load('gpu')).ok, true);
});

test('selector: central si disponible, ejemplo honesto si no; store único', async () => {
  let selection = { gpu: 'ejemplo-gpu' };
  const store = {
    get: () => ({ selection: { ...selection } }),
    setPart: (type, id) => { if (id.startsWith('ejemplo')) selection[type] = id; },
  };
  const fallbackCatalog = { listCategory: () => [
    { id: 'ejemplo-gpu', type: 'gpu', brand: 'Ejemplo',
      model: 'Gráfica de ejemplo', spec: {}, summary: 'ejemplo',
      tags: [], experimental: true }] };
  const central = createCatalogSelector({ store, fallbackCatalog,
    loadCategory: async () => products.filter(p => p.category === 'gpu') });
  const opened = await central.openCategory('gpu');
  assert.equal(opened.source, 'central');
  assert.equal(central.searchCategory('gpu', { query: 'SKU-1' }).total, 1);
  assert.equal(central.searchCategory('ram', {}).source, 'sin-cargar');
  // La selección vive en el store, no en el selector:
  assert.equal(central.selection().gpu, 'ejemplo-gpu');
  assert.equal(central.choose('gpu', 'gpu-1').ok, false); // sin modelo en Studio
  assert.equal(central.choose('gpu', 'ejemplo-gpu').ok, true);

  const offline = createCatalogSelector({ store, fallbackCatalog,
    loadCategory: async () => { throw new Error('sin red'); } });
  const fallback = await offline.openCategory('gpu');
  assert.equal(fallback.source, 'ejemplo');
  assert.match(fallback.notice, /piezas de ejemplo/);
  assert.equal(displayPrice(fallback.products[0], { now: NOW }), null);

  const noLoader = createCatalogSelector({ store, fallbackCatalog });
  assert.equal((await noLoader.openCategory('gpu')).source, 'ejemplo');
});

test('índice a escala del catálogo central (5469 fichas sintéticas)', () => {
  const many = Array.from({ length: 5469 }, (_, i) => ({
    id: `synth-${i}`, category: i % 2 ? 'gpu' : 'ram',
    brand: `Marca${i % 40}`, model: `Modelo sintético ${i}`,
    sku: `SYNTH-${i}`, ean: null,
    specs: { length: 200 + (i % 150), connector: i % 3 ? '16-pin' : '8-pin' },
    offers: [], modelState: 'pendiente',
  }));
  const index = createCatalogIndex(many);
  assert.equal(index.size, 5469);
  assert.equal(searchCatalog(index, { query: 'SYNTH-5468' }).results[0].id,
    'synth-5468');
  const filtered = searchCatalog(index, { category: 'gpu',
    filters: { specs: { connector: '16-pin', length: { max: 250 } } },
    limit: 10, now: NOW });
  assert.ok(filtered.total > 10);
  assert.equal(filtered.results.length, 10);
});
