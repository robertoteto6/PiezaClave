// NS013 / PCM-021: adaptador de modelos oficiales, registros separados
// y omisiones premium Vista/Air. Fixture sintético: ningún activo
// comercial real se habilita en estas pruebas.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { compileOfficialRegistry, compileCommercialRegistry,
  registryForLod, inspectCandidate, packOfficialLevel, OFFICIAL_RELEASES,
  OFFICIAL_CATALOG, OFFICIAL_RIGHTS } from '../public/builder3d/official.js';
import { entryAssets, tryLoadGlb, requestedGlbAssets, GLB_REGISTRY }
  from '../public/builder3d/models.js';
import { cablePlan, layoutFor, partToParams, validateCableRoutes }
  from '../public/builder3d/adapter.js';
import { CHASSIS_PROFILES, referenceBuildFor }
  from '../public/builder3d/models.js';

const viewerCommit = '0e9c23af2798420cb48c3cec3914e9563884d70d';
const sourceCommit = 'db4fc68f0c0b496ed56b898eb0a878a872db1118';
const digest = bytes => createHash('sha256').update(bytes).digest('hex');

// Caja M.2 sintética 22×80×4 mm, 12 triángulos, 1 primitiva.
function boxGlb() {
  const [x, y, z] = [0.011, 0.04, 0.002];
  const pos = new Float32Array([
    -x,-y,-z, x,-y,-z, x,y,-z, -x,y,-z, -x,-y,z, x,-y,z, x,y,z, -x,y,z]);
  const idx = new Uint16Array([0,1,2,0,2,3,4,6,5,4,7,6,0,4,5,0,5,1,
    2,6,7,2,7,3,0,3,7,0,7,4,1,5,6,1,6,2]);
  const bin = Buffer.concat([Buffer.from(pos.buffer), Buffer.from(idx.buffer)]);
  const json = Buffer.from(JSON.stringify({
    asset: { version: '2.0', extras: {} }, scene: 0,
    scenes: [{ nodes: [0] }], nodes: [{ mesh: 0, name: 'ssd' }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 }, indices: 1 }] }],
    accessors: [
      { bufferView: 0, componentType: 5126, count: 8, type: 'VEC3',
        min: [-x,-y,-z], max: [x,y,z] },
      { bufferView: 1, componentType: 5123, count: 36, type: 'SCALAR' }],
    bufferViews: [
      { buffer: 0, byteOffset: 0, byteLength: pos.byteLength },
      { buffer: 0, byteOffset: pos.byteLength, byteLength: idx.byteLength }],
    buffers: [{ byteLength: bin.length }],
  }));
  const pad = (b, byte) => Buffer.concat([b,
    Buffer.alloc((4 - b.length % 4) % 4, byte)]);
  const jsonChunk = pad(json, 0x20), binChunk = pad(bin, 0);
  const head = Buffer.alloc(20);
  head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4);
  head.writeUInt32LE(12 + 8 + jsonChunk.length + 8 + binChunk.length, 8);
  head.writeUInt32LE(jsonChunk.length, 12); head.writeUInt32LE(0x4e4f534a, 16);
  const binHead = Buffer.alloc(8);
  binHead.writeUInt32LE(binChunk.length, 0); binHead.writeUInt32LE(0x004e4942, 4);
  return Buffer.concat([head, jsonChunk, binHead, binChunk]);
}

const identity = { manufacturer: 'Synthetic fixture', mpn: 'M2-TEST',
  sku: 'TEST-01', revision: 'A', variant: 'black' };
const license = 'PiezaClave test fixture only';
const evidence = 'https://example.invalid/synthetic-mount-test';
const options = { viewerCommit, territory: 'ES',
  now: Date.parse('2026-12-16T00:00:00Z') };

async function fixtureRelease() {
  const original = boxGlb();
  const sourceSha256 = digest(original);
  const assets = [];
  for (const level of [0, 1]) {
    const { bytes, entry } = await packOfficialLevel(original, { level,
      assetId: 'pcm021-test-ssd', version: '1.0', category: 'ssd', license,
      sourceCommit, dimensionsMm: [22, 80, 4],
      connectors: [{ type: 'm2', positionMm: [0, -40, 0] }] });
    const file = { ...entry, triangles: 12, primitives: 1 };
    const approval = { ...identity, assetId: file.id, version: file.version,
      sha256: file.sha256, rightsHolder: 'Synthetic test data',
      source: evidence, license, licenseEvidence: evidence,
      reviewState: 'autorizado', fidelity: 'official',
      identityVerified: true, geometryVerified: true,
      grantedAt: '2026-12-15', expiresAt: '2027-01-01', territory: 'ES',
      permissions: { experimentalUse: true, commercialDisplay: true,
        webDistribution: true, modification: true, glbConversion: true },
      commercialIdentity: identity, affiliateDisplay: true };
    const report = { decision: 'accept', sha256: file.sha256,
      dimensionPassed: true, museAdapterPassed: true, mountPassed: true,
      sourceSha256, viewerCommit, evidence };
    assets.push({ bytes, entry: { file, rights: approval, report } });
  }
  const catalog = [{ partId: 'pcm021-test-ssd', slot: 'ssd', identity }];
  const release = { ...catalog[0], sourceSha256, physicalEvidence: evidence,
    components: [{ lod0: assets[0].entry, lod1: assets[1].entry }] };
  return { assets, catalog, release };
}

test('registro comercial vacío y separado del experimental', () => {
  assert.deepEqual(OFFICIAL_RELEASES, []);
  assert.deepEqual(OFFICIAL_CATALOG, []);
  assert.deepEqual(OFFICIAL_RIGHTS, []);
  const { registry, rejected } = compileCommercialRegistry(options);
  assert.deepEqual(Object.keys(registry), []);
  assert.deepEqual(rejected, []);
  // El experimental no se hereda: ningún id propio entra en comercial.
  assert.ok(Object.keys(GLB_REGISTRY).length > 0);
  assert.deepEqual(requestedGlbAssets('ejemplo-ssd-2280-glb', 0, registry), []);
});

test('alta sintética: compila, inspecciona y monta en LOD0/LOD1 comercial', async () => {
  const { assets, catalog, release } = await fixtureRelease();
  const { registry, rejected } = compileOfficialRegistry([release], catalog, options);
  assert.deepEqual(rejected, []);
  const requested = [];
  const fetchImpl = async url => {
    const selected = assets.find(a =>
      a.entry.file.url.endsWith(url.pathname.split('/').at(-1)));
    assert.ok(selected);
    requested.push(selected.entry.file.id);
    return new Response(selected.bytes, { headers: {
      'content-type': 'model/gltf-binary',
      'content-length': String(selected.bytes.length) } });
  };
  for (const [lod, asset] of assets.entries()) {
    await inspectCandidate(asset.bytes, asset.entry.file);
    const failures = [];
    const mounted = await tryLoadGlb(
      { type: 'ssd', id: release.partId, kind: 'm2',
        dims: { lengthMm: 80, widthMm: 22 } },
      { layout: { boardRearZMmm: -190, boardFaceXMm: 27, gpuSlotYMm: 90 },
        registry: registryForLod(registry, lod),
        rightsContext: { mode: 'commercial', territory: 'ES' },
        fetchImpl, lod, onReject: m => failures.push(m) });
    assert.ok(mounted, JSON.stringify(failures));
    assert.equal(mounted.userData.fidelity, 'exacta-glb');
    assert.equal(mounted.userData.assetFallbacks.length, 0);
  }
  assert.deepEqual(requested, assets.map(a => a.entry.file.id));
  const compound = { ...assets[0].entry.file, lod1: assets[1].entry.file,
    assets: [assets[0].entry.file, { ...assets[0].entry.file, id: 'secondary' }],
    lod1Assets: [assets[1].entry.file,
      { ...assets[1].entry.file, id: 'secondary__lod1' }] };
  assert.deepEqual(
    entryAssets(registryForLod({ compound }, 1).compound, 1).map(a => a.id),
    ['pcm021-test-ssd__lod1', 'secondary__lod1']);
});

test('rechazos: identidad, derechos, caducidad, duplicados, territorio, hash', async () => {
  const { assets, catalog, release } = await fixtureRelease();
  const negative = [
    r => { r.identity = { ...identity, sku: 'other' }; },
    r => { r.identity = { ...identity, revision: 'B' }; },
    r => { r.components[0].lod0.rights.expiresAt = '2020-01-01'; },
    r => { r.components[0].lod1.rights.affiliateDisplay = false; },
    r => { r.components[0].lod1.report.mountPassed = false; },
    r => { r.components[0].lod1.report.viewerCommit = sourceCommit; },
  ];
  for (const mutate of negative) {
    const entry = structuredClone(release);
    mutate(entry);
    assert.equal(
      compileOfficialRegistry([entry], catalog, options).rejected.length, 1);
  }
  assert.equal(compileOfficialRegistry([release, release], catalog, options)
    .rejected.length, 2);
  assert.equal(compileOfficialRegistry([release], [...catalog, ...catalog],
    options).rejected.length, 1);
  assert.equal(compileOfficialRegistry([release], catalog,
    { ...options, territory: 'FR' }).rejected.length, 1);
  const tampered = Buffer.from(assets[0].bytes);
  tampered[tampered.length - 1] ^= 1;
  await assert.rejects(inspectCandidate(tampered, assets[0].entry.file),
    /Hash differs/);
});

test('premium sin omisiones en los 6 chasis (Vista/Air corregidas)', () => {
  for (const id of Object.keys(CHASSIS_PROFILES)) {
    const reference = referenceBuildFor(id);
    const parts = {};
    for (const [type, part] of Object.entries(reference.parts))
      parts[type] = partToParams(structuredClone(part));
    const model = { parts }, layout = layoutFor(model);
    for (const mode of ['standard', 'premium']) {
      const plan = cablePlan(model, layout, { mode });
      assert.deepEqual(plan.omitted, [], id + ' ' + mode);
      assert.deepEqual(validateCableRoutes(model, layout, plan.routes), [],
        id + ' ' + mode + ' issues');
    }
  }
});

test('visor comercial consume solo registro oficial y etiqueta procedural', async () => {
  const viewer = await readFile(
    new URL('../public/builder3d/viewer.js', import.meta.url), 'utf8');
  assert.match(viewer, /options\.mode === 'commercial'/);
  assert.match(viewer, /registryForLod\(official, lod\)/);
  assert.match(viewer, /!commercial && gpu\?\.powerConnectors/);
  assert.doesNotMatch(viewer, /RIGHTS_CONTEXT/);
});
