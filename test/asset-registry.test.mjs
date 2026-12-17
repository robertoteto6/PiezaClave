import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ASSET_STATES, canTransition, transitionAssetState,
  validateRegistryEntry, validateCommercialLicense,
  validateSharedGeometry, validateAssetManifest, selectLod,
  PARAMETRIC_FAMILIES, validateFamilyDefinition,
  validateParametricInstance, createLifecycleRegistry,
} from '../push/public/builder3d/studio/asset-registry.js';

const NOW = Date.parse('2026-12-18T00:00:00.000Z');
const product = { id: 'x-gpu', sku: 'SKU-1', ean: '4895173619021',
  brand: 'X', model: 'GPU X' };
const base = { id: 'asset-1', category: 'gpu',
  state: 'pendiente-investigacion', product };
const specific = { ...base, state: 'pendiente-modelado',
  assetIdentity: { sku: 'SKU-1', ean: '4895173619021', exactModel: 'GPU X' } };
const validation = { envelopeChecked: true, anchorsChecked: true,
  evidenceRef: 'informe-validacion-1', checkedAt: '2026-12-17T00:00:00.000Z' };
const license = { state: 'autorizado', licensor: 'Fabricante X',
  evidenceRef: 'correo-autorizacion-1', scope: ['commercial'],
  coversSkus: ['SKU-1'], grantedAt: '2026-12-01T00:00:00.000Z' };

test('estados del addendum y sin atajos de transición', () => {
  assert.deepEqual([...ASSET_STATES], [
    'pendiente-investigacion', 'pendiente-modelado', 'generico-ilustrativo',
    'parametrico-dimensional', 'especifico-experimental',
    'especifico-validado', 'autorizado-comercial']);
  assert.equal(canTransition('pendiente-modelado', 'autorizado-comercial'), false);
  assert.equal(canTransition('especifico-experimental', 'autorizado-comercial'), false);
  assert.equal(canTransition('especifico-validado', 'autorizado-comercial'), true);
  assert.equal(canTransition('pendiente-investigacion', 'especifico-validado'), false);
});

test('camino completo hasta comercial con licencia documentada', () => {
  let e = transitionAssetState(base, 'pendiente-modelado', {}, { now: NOW }).entry;
  e = transitionAssetState(e, 'especifico-experimental',
    { assetIdentity: specific.assetIdentity }, { now: NOW }).entry;
  const noValidation = transitionAssetState(e, 'especifico-validado', {}, { now: NOW });
  assert.equal(noValidation.ok, false);
  e = transitionAssetState(e, 'especifico-validado', { validation }, { now: NOW }).entry;
  const noLicense = transitionAssetState(e, 'autorizado-comercial', {}, { now: NOW });
  assert.equal(noLicense.ok, false);
  assert.ok(noLicense.errors.some(x => x.includes('licencia')));
  const done = transitionAssetState(e, 'autorizado-comercial', { license }, { now: NOW });
  assert.equal(done.ok, true);
  assert.equal(done.entry.history.length, 4);
  assert.equal(e.state, 'especifico-validado'); // inmutable
});

test('específico exige SKU/EAN exacto; contradicción es error', () => {
  const wrong = { ...specific, state: 'especifico-experimental',
    assetIdentity: { sku: 'OTRO', exactModel: 'GPU X' } };
  assert.equal(validateRegistryEntry(wrong, { now: NOW }).ok, false);
  const byEan = { ...specific, state: 'especifico-experimental',
    assetIdentity: { ean: '4895173619021', exactModel: 'GPU X' } };
  assert.equal(validateRegistryEntry(byEan, { now: NOW }).ok, true);
  const badEan = { ...byEan,
    assetIdentity: { ean: '1234567890123', exactModel: 'GPU X' } };
  assert.equal(validateRegistryEntry(badEan, { now: NOW }).ok, false);
});

test('genérico nunca réplica ni con identidad exacta prestada', () => {
  const generic = { ...base, state: 'generico-ilustrativo',
    presentation: 'ilustrativo' };
  assert.equal(validateRegistryEntry(generic, { now: NOW }).ok, true);
  assert.equal(validateRegistryEntry(
    { ...generic, isReplica: true }, { now: NOW }).ok, false);
  assert.equal(validateRegistryEntry(
    { ...generic, replicaOf: 'x-gpu' }, { now: NOW }).ok, false);
  assert.equal(validateRegistryEntry({ ...generic,
    assetIdentity: { sku: 'SKU-1' } }, { now: NOW }).ok, false);
});

test('compartir geometría exige justificación, evidencia y variantes verificadas', () => {
  assert.equal(validateSharedGeometry(null).ok, true);
  assert.equal(validateSharedGeometry({ sharedWith: ['y-gpu'] }).ok, false);
  assert.equal(validateSharedGeometry({ sharedWith: ['y-gpu'],
    justification: 'misma carcasa y PCB según ficha del fabricante',
    evidenceRef: 'ficha-fabricante', verifiedProductIds: [] }).ok, false);
  assert.equal(validateSharedGeometry({ sharedWith: ['y-gpu'],
    justification: 'misma carcasa y PCB según ficha del fabricante',
    evidenceRef: 'ficha-fabricante', verifiedProductIds: ['y-gpu'] }).ok, true);
});

test('licencia comercial: alcance, SKU cubierto y caducidad', () => {
  assert.equal(validateCommercialLicense(license, { sku: 'SKU-1', now: NOW }).ok, true);
  assert.equal(validateCommercialLicense(
    { ...license, scope: ['public'] }, { sku: 'SKU-1', now: NOW }).ok, false);
  assert.equal(validateCommercialLicense(license, { sku: 'OTRO', now: NOW }).ok, false);
  assert.equal(validateCommercialLicense(
    { ...license, expiresAt: '2026-01-01T00:00:00.000Z' },
    { sku: 'SKU-1', now: NOW }).ok, false);
  assert.equal(validateCommercialLicense(
    { ...license, evidenceRef: null }, { sku: 'SKU-1', now: NOW }).ok, false);
});

test('paramétrico solo desde cotas fiables de familia definida', () => {
  const entry = { ...base, state: 'parametrico-dimensional',
    familyId: 'gpu-doble-ventilador',
    parameters: {
      lengthMm: { value: 249, provenance: 'fabricante' },
      heightMm: { value: 126, provenance: 'verificado' },
      thicknessMm: { value: 50.6, provenance: 'fabricante' },
      connector: '16-pin',
    } };
  assert.equal(validateRegistryEntry(entry, { now: NOW }).ok, true);
  const estimated = structuredClone(entry);
  estimated.parameters.lengthMm.provenance = 'estimacion';
  assert.equal(validateRegistryEntry(estimated, { now: NOW }).ok, false);
  assert.equal(validateParametricInstance('familia-inventada', {}).ok, false);
  assert.ok(Object.keys(PARAMETRIC_FAMILIES).length >= 10);
  for (const fam of Object.values(PARAMETRIC_FAMILIES))
    assert.equal(validateFamilyDefinition(fam).ok, true, fam.id);
  assert.equal(validateFamilyDefinition({ id: 'x', category: 'gpu',
    parameters: { a: { unit: 'parsecs' } }, anchors: ['inventado'] }).ok, false);
});

const manifest = {
  schema: 'piezaclave-asset-registry', schemaVersion: '1.0.0',
  assetId: 'asset-1', category: 'gpu', state: 'especifico-experimental',
  version: '0.2.0',
  identity: { sku: 'SKU-1', ean: '4895173619021', exactModel: 'GPU X' },
  glb: { uri: 'assets/gpu-x/lod0.glb', sha256: 'a'.repeat(64), bytes: 123456 },
  lods: [
    { level: 0, uri: 'assets/gpu-x/lod0.glb', sha256: 'a'.repeat(64),
      bytes: 123456, triangles: 120000 },
    { level: 1, uri: 'assets/gpu-x/lod1.glb', sha256: 'b'.repeat(64),
      bytes: 40000, triangles: 30000 },
  ],
  envelopeMm: { x: 249, y: 126, z: 50.6 },
  anchors: [
    { id: 'pcie', kind: 'pcie-edge', positionMm: [40, 0, 0] },
    { id: 'bracket', kind: 'bracket', positionMm: [0, 60, 0] },
    { id: 'power', kind: 'power-connector', positionMm: [200, 126, 20] },
  ],
  license: { state: 'pendiente', scope: [], evidenceRef: null },
  provenance: { source: 'modelado propio documentado' },
};

test('contrato de manifiesto GLB/LOD/anclajes/licencia', () => {
  assert.equal(validateAssetManifest(manifest, { product, now: NOW }).ok, true);
  assert.equal(validateAssetManifest(
    { ...manifest, glb: { ...manifest.glb, uri: 'modelo.obj' } }).ok, false);
  assert.equal(validateAssetManifest(
    { ...manifest, lods: [manifest.lods[1]] }).ok, false); // sin LOD 0
  assert.equal(validateAssetManifest({ ...manifest,
    lods: [...manifest.lods, manifest.lods[0]] }).ok, false); // duplicado
  assert.equal(validateAssetManifest({ ...manifest,
    anchors: [{ id: 'a', kind: 'inventado', positionMm: [0, 0, 0] }] }).ok, false);
  assert.equal(validateAssetManifest(manifest,
    { product: { ...product, sku: 'OTRO', ean: null } }).ok, false);
  const commercial = { ...manifest, state: 'autorizado-comercial', license };
  assert.equal(validateAssetManifest(commercial, { product, now: NOW }).ok, true);
  assert.equal(validateAssetManifest(
    { ...commercial, license: { state: 'pendiente' } },
    { product, now: NOW }).ok, false);
  assert.equal(selectLod(manifest, { maxTriangles: 50000 }).level, 1);
  assert.equal(selectLod(manifest).level, 0);
  assert.equal(selectLod({ lods: [] }), null);
});

test('registro en memoria: transición solo si valida', () => {
  const reg = createLifecycleRegistry([specific], { now: NOW });
  assert.equal(reg.bySku('SKU-1').id, 'asset-1');
  assert.equal(reg.countsByState()['pendiente-modelado'], 1);
  assert.equal(reg.transition('asset-1', 'autorizado-comercial',
    { license }, { now: NOW }).ok, false);
  assert.equal(reg.get('asset-1').state, 'pendiente-modelado');
  assert.equal(reg.transition('asset-1', 'especifico-experimental',
    {}, { now: NOW }).ok, true);
  assert.equal(reg.get('asset-1').state, 'especifico-experimental');
});
