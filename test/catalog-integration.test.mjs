import test from 'node:test';
import assert from 'node:assert/strict';
import { createCentralCatalogLoader, chunkProducts, CENTRAL_CHUNKS }
  from '../push/public/builder3d/studio/catalog-loader.js';
import { representationFor, centralProductToPart, createOverlayCatalog,
  registryDiagnostics, modelingQueue }
  from '../push/public/builder3d/studio/catalog-representation.js';
import { importAssetManifests, assignmentsFromEntries }
  from '../push/public/builder3d/studio/asset-import.js';
import { normalizeCatalogProduct }
  from '../push/public/builder3d/studio/catalog-sync.js';
import { normalizeSelectorProduct, createCatalogSelector }
  from '../push/public/builder3d/studio/catalog-selector.js';

const gpuRaw = { id: 'gpu-real-1', type: 'gpu', brand: 'Marca',
  model: 'Gráfica Real 300', reference: 'SKU-GPU-1',
  ean: '4895173619021', source: 'https://example.invalid/ficha',
  spec: { length: 300, height: 120, thickness: 50, connector: '16-pin' },
  summary: '300 mm' };
const caseRaw = { id: 'case-real-1', type: 'case', brand: 'Marca',
  model: 'Caja Real', reference: 'SKU-CASE-1',
  source: 'https://example.invalid/caja',
  spec: { forms: ['ATX'], maxGpu: 400 }, summary: 'ATX' };
const offer = { productId: 'gpu-real-1', merchant: 'Tienda',
  priceCents: 49900, shippingCents: 0, currency: 'EUR',
  stock: 'in-stock', affiliate: true,
  observedAt: '2026-12-17T00:00:00.000Z',
  expiresAt: '2026-12-25T00:00:00.000Z',
  url: 'https://example.invalid/oferta' };

test('loader real: chunk por categoría + precios una vez, fans sin chunk', async () => {
  const calls = [];
  const loader = createCentralCatalogLoader({
    importModule: async url => {
      calls.push(url);
      if (url.endsWith('price-data.js')) return { publishedPrices: [offer] };
      if (url.endsWith('real-gpu-data.js')) return { default: [gpuRaw] };
      throw new Error('404 ' + url);
    },
  });
  const gpu = await loader.loadCategory('gpu');
  assert.equal(gpu.products.length, 1);
  assert.equal(gpu.offers.length, 1);
  assert.equal(gpu.source, 'central');
  const fans = await loader.loadCategory('fans');
  assert.deepEqual(fans.products, []);
  assert.equal(fans.source, 'sin-chunk-central');
  await assert.rejects(() => loader.loadCategory('cpu'), /404/);
  assert.equal(calls.filter(u => u.endsWith('price-data.js')).length, 1);
  assert.equal(Object.keys(CENTRAL_CHUNKS).length, 8);
});

test('chunkProducts rechaza módulos sin fichas', () => {
  assert.throws(() => chunkProducts({ default: 'x' }, 'gpu'), /sin array/);
  assert.deepEqual(chunkProducts({ default: [gpuRaw] }, 'gpu'), [gpuRaw]);
});

test('selector con loader real: sin ejemplo, precio y representación', async () => {
  const loader = createCentralCatalogLoader({
    importModule: async url => url.endsWith('price-data.js')
      ? { publishedPrices: [offer] } : { default: [gpuRaw] },
  });
  const selector = createCatalogSelector({
    loadCategory: loader.loadCategory,
    now: () => Date.parse('2026-12-18T00:00:00.000Z'),
  });
  const opened = await selector.openCategory('gpu');
  assert.equal(opened.source, 'central');
  const found = selector.searchCategory('gpu', { query: 'SKU-GPU-1' });
  assert.equal(found.total, 1);
  const product = found.results[0];
  assert.equal(product.dimensions.lengthMm.valueMm, 300);
  assert.equal(selector.priceFor(product).totalCents, 49900);
  const rep = representationFor(product);
  assert.equal(rep.kind, 'parametrico');
  assert.match(rep.label, /no es una réplica exacta/);
});

test('representación: caja genérica, GPU sin cotas no paramétrica', () => {
  const caseProduct = normalizeSelectorProduct(caseRaw);
  assert.equal(representationFor(caseProduct).kind, 'generico');
  const bare = normalizeSelectorProduct({ ...gpuRaw, id: 'g2',
    reference: 'SKU-2', spec: {} });
  assert.equal(representationFor(bare).kind, 'sin-representacion');
  assert.equal(centralProductToPart(bare), null);
  const part = centralProductToPart(normalizeSelectorProduct(gpuRaw));
  assert.equal(part.central, true);
  assert.equal(part.spec.length, 300);
  assert.equal(part.price, null);
});

test('overlay: el store acepta la pieza central registrada', () => {
  const base = { listCategories: () => [{ id: 'gpu' }],
    getPart: () => null, listCategory: () => [],
    search: () => [], tagsFor: () => [] };
  const catalog = createOverlayCatalog(base);
  const part = centralProductToPart(normalizeSelectorProduct(gpuRaw));
  assert.equal(catalog.getPart(part.id), null);
  assert.equal(catalog.register(part), true);
  assert.equal(catalog.getPart(part.id).type, 'gpu');
  assert.equal(catalog.listCategory('gpu').length, 1);
});

const manifest = (over = {}) => ({
  schema: 'piezaclave-asset-registry', schemaVersion: '1.0.0',
  assetId: 'gpu-sku-gpu-1', category: 'gpu',
  state: 'especifico-experimental',
  identity: { sku: 'SKU-GPU-1', ean: '4895173619021',
    exactModel: 'Gráfica Real 300', brand: 'Marca' },
  version: '1.0.0',
  glb: { uri: 'models/gpu-sku-gpu-1.glb', sha256: 'a'.repeat(64), bytes: 1000 },
  lods: [{ level: 0, uri: 'models/gpu-sku-gpu-1.glb',
      sha256: 'a'.repeat(64), bytes: 1000, triangles: 50000 },
    { level: 1, uri: 'models/gpu-sku-gpu-1.lod1.glb',
      sha256: 'b'.repeat(64), bytes: 400, triangles: 12000 }],
  envelopeMm: { x: 300, y: 120, z: 50 },
  anchors: [{ id: 'pcie', kind: 'pcie-edge', positionMm: [0, 0, 0],
      normal: [0, -1, 0] },
    { id: 'bracket', kind: 'bracket', positionMm: [-150, 0, 0] },
    { id: 'power', kind: 'power-connector', positionMm: [100, 60, 0] }],
  materials: ['shroud-pbr', 'fan-blades'],
  license: { state: 'pendiente' },
  provenance: { source: 'ABS-015 Codex', author: 'Codex',
    createdAt: '2026-12-18T00:00:00.000Z' },
  ...over,
});

test('importación ABS-015: casa SKU, incremental sin reconstruir', () => {
  const { product } = normalizeCatalogProduct(gpuRaw, []);
  const first = importAssetManifests([manifest()], { products: [product] });
  assert.deepEqual(first.diff.added, ['gpu-sku-gpu-1']);
  assert.equal(first.incidents.length, 0);
  const again = importAssetManifests([manifest()],
    { products: [product], previousEntries: first.entries });
  assert.deepEqual(again.diff.unchanged, ['gpu-sku-gpu-1']);
  assert.equal(again.entries.length, 1);
  const v2 = importAssetManifests([manifest({ version: '1.1.0' })],
    { products: [product], previousEntries: first.entries });
  assert.deepEqual(v2.diff.updated, ['gpu-sku-gpu-1']);
  const assignments = assignmentsFromEntries(v2.entries);
  assert.equal(assignments['gpu-real-1'].assetId, 'gpu-sku-gpu-1');
});

test('importación: discrepancia dimensional = incidencia, no deformación', () => {
  const { product } = normalizeCatalogProduct(gpuRaw, []);
  const bad = manifest({ envelopeMm: { x: 340, y: 120, z: 50 } });
  const result = importAssetManifests([bad], { products: [product] });
  assert.equal(result.incidents.length, 1);
  assert.equal(result.incidents[0].action, 'revision-geometrica-codex');
  assert.equal(result.entries[0].envelopeMm.x, 340);
});

test('importación: sin SKU exacto o licencia comercial falsa = rechazado', () => {
  const { product } = normalizeCatalogProduct(gpuRaw, []);
  const wrong = manifest({ identity: { sku: 'OTRO', ean: null } });
  const r1 = importAssetManifests([wrong], { products: [product] });
  assert.equal(r1.diff.rejected.length, 1);
  assert.equal(r1.entries.length, 0);
  const commercial = manifest({ state: 'autorizado-comercial' });
  const r2 = importAssetManifests([commercial], { products: [product] });
  assert.equal(r2.diff.rejected.length, 1);
});

test('diagnóstico y cola: todas las categorías, global y por categoría', () => {
  const products = [gpuRaw, caseRaw,
    { id: 'cpu-1', type: 'cpu', brand: 'Marca', model: 'CPU Uno',
      reference: 'SKU-CPU', source: 'https://example.invalid/cpu',
      spec: { socket: 'AM5' } }]
    .map(r => normalizeSelectorProduct(r, [offer]));
  const d = registryDiagnostics(products);
  assert.equal(d.totals.products, 3);
  assert.equal(d.totals.parametrico, 1);
  assert.equal(d.totals.generico, 2);
  assert.equal(d.byCategory.case.total, 1);
  assert.equal(d.byBrand.Marca.total, 3);
  const queue = modelingQueue(products, { globalLimit: 2, perCategoryLimit: 1 });
  assert.equal(queue.global.length, 2);
  assert.equal(queue.byCategory.cpu.length, 1);
  assert.equal(queue.byCategory.case.length, 1);
  assert.equal(queue.totalCandidates, 3);
});
