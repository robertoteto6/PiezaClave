import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeCatalogProduct, dimensionCompleteness, assignModelState,
  compareEnvelope, diffCatalogSync, exportDimensionalSpecs,
  dimensionalCoverage, catalogCacheKey, reliableDimension,
} from '../public/builder3d/studio/catalog-sync.js';

const gpu = { id: 'x-gpu', type: 'gpu', brand: 'X', model: 'GPU X',
  reference: 'SKU-1', ean: '4895173619021', source: 'https://example.invalid/ficha',
  spec: { length: 249, height: 126, thickness: 50.6, connector: '16-pin' } };
const offer = { productId: 'x-gpu', merchant: 'PCBox', priceCents: 49900,
  shippingCents: 0, currency: 'EUR', stock: 'in-stock', affiliate: true,
  url: 'https://example.invalid/oferta', observedAt: '2026-12-16T05:10:16.000Z' };

test('normaliza identidad, dimensiones y oferta sin inventar peso/fecha', () => {
  const { ok, product, issues } = normalizeCatalogProduct(gpu, [offer]);
  assert.equal(ok, true);
  assert.equal(product.sku, 'SKU-1');
  assert.equal(product.ean, '4895173619021');
  assert.equal(product.dimensions.lengthMm.valueMm, 249);
  assert.equal(product.dimensions.widthMm.valueMm, null);
  assert.equal(product.weightG, null);
  assert.equal(product.updatedAt, null);
  assert.ok(issues.some(i => i.includes('peso')));
  assert.equal(product.offers[0].availability, 'en-stock');
  assert.equal(dimensionCompleteness(product).status, 'completa');
});

test('EAN inválido se rechaza como identidad y se registra', () => {
  const { product, issues } = normalizeCatalogProduct({ ...gpu, ean: '1234567890123' });
  assert.equal(product.ean, null);
  assert.ok(issues.some(i => i.includes('checksum')));
});

test('categoría sin cotas en catálogo: desconocido, no estándar inventado', () => {
  const { product } = normalizeCatalogProduct({ id: 'b1', type: 'board',
    brand: 'B', model: 'Placa', reference: 'B-1', source: 'https://example.invalid',
    spec: { form: 'ATX', socket: 'AM5' } });
  assert.equal(dimensionCompleteness(product).status, 'sin-dimensiones-en-catalogo');
  assert.equal(product.dimensions.lengthMm.valueMm, null);
});

test('estado específico exige SKU/EAN exacto; compartido exige variante verificada', () => {
  const { product } = normalizeCatalogProduct(gpu);
  assert.equal(assignModelState(product,
    { state: 'especifico-sku', assetId: 'a1', assetSku: 'OTRO' }).ok, false);
  assert.equal(assignModelState(product,
    { state: 'especifico-sku', assetId: 'a1', assetSku: 'SKU-1' }).ok, true);
  assert.equal(assignModelState(product,
    { state: 'compartido-variantes', assetId: 'a2' }).ok, false);
  assert.equal(assignModelState(product,
    { state: 'compartido-variantes', assetId: 'a2', variantsVerified: ['x-gpu'] }).ok, true);
});

test('discrepancia GLB vs catálogo genera incidencia, no deformación', () => {
  const { product } = normalizeCatalogProduct(gpu);
  const r = compareEnvelope(product, { x: 260, y: 126, z: 50.6 });
  assert.equal(r.status, 'con-discrepancias');
  assert.equal(r.incidents[0].action, 'revision-geometrica-codex');
  assert.equal(compareEnvelope(product, { x: 249.5, y: 126, z: 50.6 }).status, 'coincide');
});

test('sync: precio no regenera 3D; dimensión marca revisión geométrica', () => {
  const a = normalizeCatalogProduct(gpu, [offer]).product;
  const b = normalizeCatalogProduct(gpu,
    [{ ...offer, priceCents: 47900 }]).product;
  const c = normalizeCatalogProduct(
    { ...gpu, spec: { ...gpu.spec, length: 255 } }, [offer]).product;
  assert.deepEqual(diffCatalogSync([a], [b]).commerceOnly, ['x-gpu']);
  assert.deepEqual(diffCatalogSync([a], [b]).regenerate3d, []);
  assert.deepEqual(diffCatalogSync([a], [c]).geometryReview, ['x-gpu']);
  assert.deepEqual(diffCatalogSync([a], []).removed, ['x-gpu']);
  assert.deepEqual(diffCatalogSync([], [a]).added, ['x-gpu']);
});

test('exportador Blender: índices id/SKU/EAN, desconocidos y procedencia', () => {
  const { product } = normalizeCatalogProduct(gpu, [offer]);
  const out = exportDimensionalSpecs([product],
    { generatedAt: '2026-12-18T00:00:00.000Z', catalogRef: 'main@721e331' });
  assert.equal(out.bySku['SKU-1'], 'x-gpu');
  assert.equal(out.byEan['4895173619021'], 'x-gpu');
  assert.equal(out.byId['x-gpu'].dimensionsMm.widthMm.value, null);
  assert.equal(out.byId['x-gpu'].dimensionsMm.lengthMm.reliable, false);
  assert.equal(reliableDimension({ valueMm: 10, provenance: 'fabricante' }), true);
  assert.equal(reliableDimension({ valueMm: 10, provenance: 'estimacion' }), false);
});

test('cobertura y clave de caché versionada', () => {
  const { product } = normalizeCatalogProduct(gpu, [offer]);
  const cov = dimensionalCoverage([product]);
  assert.equal(cov.gpu.completa, 1);
  assert.equal(cov.gpu.conOferta, 1);
  assert.ok(catalogCacheKey({ chunk: 'gpu', contentHash: 'a'.repeat(64) })
    .includes(':gpu:'));
  assert.equal(catalogCacheKey({ chunk: 'gpu', contentHash: 'no' }), null);
});
