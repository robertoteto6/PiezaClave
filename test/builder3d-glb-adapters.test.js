import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {selectionToModel, layoutFor, planCables, validateCableRoutes} from '../public/builder3d/adapter.js';
import {GLB_ASSETS, GLB_REGISTRY, entryAssets, lodForQuality, tryLoadGlb,
  glbCacheStats, clearGlbCache} from '../public/builder3d/models.js';

// Night Shift 003: biblioteca PCM-013 completa (19 GLB). Los binarios
// pueden no estar en la rama (transporte binario pendiente, ver
// docs/builder3d/ASSET-TRANSFER-REQUEST.json): los tests con fichero
// real se saltan por activo ausente y el fallback procedural cubre el
// hueco. Nunca se adjudica una pieza real del catálogo.
const part = (id, type, model, spec) => ({id, type, model, spec});
const SAMPLES = {
  cpu: part('ejemplo-cpu', 'cpu', 'CPU AM5', {socket: 'AM5', cores: 6, threads: 12, tdpW: 65}),
  gpu330: part('ejemplo-gpu-330-glb', 'gpu', 'GPU Triple 330 mm White GLB',
    {length: 330, height: 140, thickness: 62, connector: '2x8-pin'}),
  gpu316: part('ejemplo-gpu-316-glb', 'gpu', 'GPU Triple 316 mm GLB',
    {length: 316, height: 110, thickness: 55, connector: '16-pin'}),
  board: part('ejemplo-placa-atx-glb', 'board', 'Placa ATX GLB',
    {socket: 'AM5', memory: 'DDR5', form: 'ATX', dimmSlots: 4, nvmeSlots: 3, sataPorts: 6}),
  ram4: part('ejemplo-ram-4-glb', 'ram', 'RAM 4 módulos GLB',
    {memory: 'DDR5', moduleCount: 4, heightMm: 40, capacityGb: 64}),
  ssd: part('ejemplo-ssd-2280-glb', 'ssd', 'SSD M.2 2280 GLB', {storage: 'NVMe 2280', capacity: '1 TB'}),
  psu: part('ejemplo-fuente-150-glb', 'psu', 'Fuente ATX 750 W GLB',
    {watts: 750, form: 'ATX', length: 150, modular: 'modular', connectors: ['8-pin', '16-pin']}),
  caseGlb: part('ejemplo-caja-glb', 'case', 'Caja Mesh GLB',
    {forms: ['ATX', 'mATX'], psuForm: 'ATX', maxGpu: 380, maxCooler: 170, maxPsu: 170,
     radiatorMounts: {front: [240, 360], top: [240, 360], rear: [120]},
     enclosureDims: {widthMm: 230, heightMm: 470, depthMm: 465}}),
  tower: part('ejemplo-torre-glb', 'cooler', 'Torre 158 mm GLB', {sockets: ['AM5'], height: 158}),
  aio360: part('ejemplo-aio360-glb', 'cooler', 'AIO 360 GLB',
    {sockets: ['AM5'], radiatorClass: 360, radiatorLength: 397, radiatorWidth: 120,
     radiatorThickness: 27, radiatorFanThickness: 25}),
};
const byId = new Map(Object.values(SAMPLES).map(p => [p.id, p]));
const FULL = {cpu: 'ejemplo-cpu', gpu: 'ejemplo-gpu-330-glb', board: 'ejemplo-placa-atx-glb',
  ram: 'ejemplo-ram-4-glb', ssd: 'ejemplo-ssd-2280-glb', psu: 'ejemplo-fuente-150-glb',
  case: 'ejemplo-caja-glb', cooler: 'ejemplo-aio360-glb'};
const modelOf = sel => selectionToModel(sel, id => byId.get(id));

async function localFetch(url) {
  const name = String(url).split('/').pop();
  try {
    const bytes = await readFile(new URL('../public/builder3d/models/' + name, import.meta.url));
    return new Response(bytes, {headers: {'content-length': String(bytes.length)}});
  } catch { return new Response('no', {status: 404}); }
}
async function assetPresent(entry) {
  try {
    const bytes = await readFile(new URL('../public/builder3d/' + entry.url.slice(2), import.meta.url));
    return createHash('sha256').update(bytes).digest('hex') === entry.sha256;
  } catch { return false; }
}

test('catálogo PCM-013+014+015+016+017: 190 activos con hash, licencia y presupuesto', () => {
  const assets = Object.values(GLB_ASSETS);
  assert.equal(assets.length, 190); // NS030 ABS-023: valor verificado
  assert.equal(assets.reduce((s, a) => s + a.bytes, 0), 72696932); // NS030 ABS-023 verificado
  for (const a of assets) {
    assert.match(a.sha256, /^[a-f0-9]{64}$/);
    assert.match(a.sourceCommit, /^[a-f0-9]{40}$/);
    assert.equal(a.commercialUse, true);
    assert.equal(a.redistribution, true);
    assert.equal(a.productReviewed, undefined);
    assert.match(a.url, /^\.\/models\/[a-z0-9_.-]+\.glb$/);
  }
  // La dual 1.0 está catalogada pero no registrada (la sustituye la 1.1).
  assert.ok(!Object.values(GLB_REGISTRY).some(e => e.id === 'gpu_2fan-249__grafito' && e.version === '1.0'));
});

test('LOD por calidad, dispositivo y distancia', () => {
  assert.equal(lodForQuality('alta', {mobile: true, distanceM: 2}), 0);
  assert.equal(lodForQuality('media'), 1);
  assert.equal(lodForQuality('baja'), 1);
  assert.equal(lodForQuality('auto', {mobile: false, distanceM: 1}), 0);
  assert.equal(lodForQuality('auto', {mobile: true, distanceM: 1}), 1);
  assert.equal(lodForQuality('auto', {mobile: false, distanceM: 1.6}), 1);
  const dual = GLB_REGISTRY['ejemplo-gpu-249-glb'];
  assert.equal(entryAssets(dual, 0)[0].version, '1.1');
  assert.match(entryAssets(dual, 1)[0].id, /lod1/);
  assert.ok(entryAssets(dual, 1)[0].bytes < entryAssets(dual, 0)[0].bytes);
  // PCM-014: LOD1 también en secundarios de compuestos.
  assert.deepEqual(entryAssets(GLB_REGISTRY['ejemplo-aio360-glb'], 1).map(a => a.id),
    ['aio_pump-72__grafito__lod1', 'radiator_360__grafito__lod1', 'fan_120__grafito__lod1']);
  assert.deepEqual(entryAssets(GLB_REGISTRY['ejemplo-caja-glb'], 1).map(a => a.id),
    ['case_mid__grafito__lod1', 'pro_axis__lod1', 'fan_120__grafito__lod1']); // NS030: pro_axis secundario legítimo
  // Carga diferida: ningún montaje descarga la biblioteca entera.
  for (const entry of Object.values(GLB_REGISTRY))
    assert.ok(entryAssets(entry, 0).reduce((s, a) => s + a.bytes, 0) < 3_000_000);
});

test('adaptadores GLB por categoría con ficheros reales presentes', async () => {
  clearGlbCache();
  const model = modelOf(FULL), layout = layoutFor(model);
  assert.deepEqual([layout.shell.widthMm, layout.shell.heightMm, layout.shell.depthMm], [230, 470, 465]);
  let checked = 0;
  for (const type of ['gpu', 'board', 'ram', 'ssd', 'psu', 'case', 'cooler']) {
    const params = model.parts[type];
    const entry = GLB_REGISTRY[params.id];
    const present = await Promise.all(entryAssets(entry, 0).map(assetPresent));
    if (!present.every(Boolean)) continue; // binario pendiente de transferencia
    let rejected = null;
    const group = await tryLoadGlb(params, {layout, model, fetchImpl: localFetch, lod: 0,
      onReject: m => rejected = m});
    assert.ok(group, type + ' aceptado: ' + rejected);
    assert.equal(group.userData.glb, true);
    assert.equal(group.userData.fidelity, 'ilustrativa');
    assert.match(group.userData.disclaimer, /Recreación ilustrativa/);
    let meshes = 0;
    group.traverse(o => { if (o.isMesh) meshes++; });
    assert.ok(meshes > 0, type + ' con mallas');
    checked++;
  }
  assert.ok(checked >= 4, 'al menos 4 categorías con binario local: ' + checked);
  assert.ok(glbCacheStats().bytes <= glbCacheStats().maxBytes);
});

test('parámetros que no coinciden caen al procedural (sin adjudicar)', async () => {
  const model = modelOf(FULL), layout = layoutFor(model);
  const wrong = {...model.parts.gpu, dims: {...model.parts.gpu.dims, lengthMm: 300}};
  let rejected = null;
  const group = await tryLoadGlb(wrong, {layout, model, fetchImpl: localFetch, lod: 1,
    onReject: m => rejected = m});
  assert.equal(group, null);
  assert.ok(rejected);
  // Referencia no registrada: ni siquiera se descarga.
  let downloads = 0;
  const none = await tryLoadGlb({...model.parts.gpu, id: 'pieza-real-catalogo'},
    {layout, model, fetchImpl: async () => { downloads++; return new Response('x'); }});
  assert.equal(none, null);
  assert.equal(downloads, 0);
});

test('cableado sin omisiones en la caja GLB exacta (AIO 360 y torre)', () => {
  for (const sel of [FULL, {...FULL, cooler: 'ejemplo-torre-glb', gpu: 'ejemplo-gpu-316-glb'}]) {
    const model = modelOf(sel), layout = layoutFor(model);
    const plan = planCables(model, layout);
    assert.deepEqual(plan.omitted, []);
    const issues = validateCableRoutes(model, layout)
      .filter(i => i.kind !== 'bend');
    assert.deepEqual(issues, []);
  }
});
