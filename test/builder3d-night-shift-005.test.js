import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { selectionToModel, layoutFor, fanPlacements, cablePlan, validateCableRoutes } from '../public/builder3d/adapter.js';
import { GLB_ASSETS, GLB_LOD1, GLB_REGISTRY, CHASSIS_PROFILES, chassisProfile, checkChassisFit, mpnEntry, lodVariant, entryAssets } from '../public/builder3d/models.js';
import { mergeStatic } from '../public/builder3d/components.js';
import * as THREE from '../public/builder3d/vendor-three.module.min.js';

// Night Shift 005: realismo mecánico, cableado premium y PCM-014.
const part = (id, type, model, spec) => ({ id, type, model, spec });
function modelOf({ form = 'ATX', exact = true, cooler = 'aio', gpuLen = 330, connector = '2x8-pin' } = {}) {
  const parts = {
    cpu: part('cpu', 'cpu', 'CPU', { socket: 'AM5' }),
    gpu: part('gpu', 'gpu', 'GPU', { length: gpuLen, height: 140, thickness: 62, connector }),
    board: part('board', 'board', 'Placa', { socket: 'AM5', memory: 'DDR5', form, dimmSlots: 4, sataPorts: 4 }),
    ram: part('ram', 'ram', 'RAM', { memory: 'DDR5', moduleCount: 4, heightMm: 44 }),
    ssd: part('ssd', 'ssd', 'SSD', { storage: 'NVMe 2280' }),
    psu: part('psu', 'psu', 'Fuente', { watts: 750, form: 'ATX', length: 150, modular: 'modular' }),
    case: part('case', 'case', 'Caja', {
      forms: ['ATX', 'mATX', 'Mini-ITX'], maxGpu: 405, maxCooler: 170, maxPsu: 170,
      radiatorMounts: { top: [240, 360], front: [240, 360] },
      ...(exact ? { enclosureDims: { widthMm: 230, heightMm: 470, depthMm: 465 } } : {}),
    }),
    cooler: cooler === 'aio'
      ? part('cooler', 'cooler', 'AIO 360', { sockets: ['AM5'], radiatorClass: 360, radiatorLength: 397, radiatorWidth: 120, radiatorThickness: 27, radiatorFanThickness: 25 })
      : part('cooler', 'cooler', 'Torre', { sockets: ['AM5'], height: 158 }),
  };
  const byId = new Map(Object.values(parts).map(p => [p.id, p]));
  return selectionToModel(Object.fromEntries(Object.entries(parts).map(([t, p]) => [t, p.id])), id => byId.get(id));
}

test('ventiladores frontales separados del panel con pila filtro/soporte', () => {
  for (const exact of [true, false]) {
    const model = modelOf({ exact, cooler: 'air' });
    const layout = layoutFor(model);
    const fronts = fanPlacements(model, layout).filter(p => p.id.startsWith('case-front'));
    assert.ok(fronts.length >= 2);
    for (const fan of fronts) {
      assert.equal(fan.depthMm, 25);
      assert.ok(fan.panelGapMm >= 9, 'hueco panel-ventilador ' + fan.panelGapMm);
      assert.equal(fan.flow, 'intake');
      assert.equal(fan.mount, 'front-bracket');
    }
    const rear = fanPlacements(model, layout).find(p => p.id === 'case-rear');
    assert.equal(rear.flow, 'exhaust');
    assert.ok(rear.panelGapMm >= 6);
  }
  const components = readFileSync(new URL('../public/builder3d/components.js', import.meta.url), 'utf8');
  assert.match(components, /front-filter/);
  assert.match(components, /front-bracket/);
  assert.match(components, /rear-bracket/);
});

test('cableado premium sin omisiones en matriz representativa', () => {
  for (const form of ['ATX', 'mATX', 'Mini-ITX']) {
    for (const cooler of ['air', 'aio']) {
      const model = modelOf({ form, exact: form === 'ATX', cooler });
      const layout = layoutFor(model);
      const plan = cablePlan(model, layout, { mode: 'premium' });
      assert.deepEqual(plan.omitted, [], form + '/' + cooler);
      assert.ok(plan.routes.some(r => r.id === 'front-usb3' && r.style === 'flat-ribbon'));
      assert.ok(plan.routes.some(r => r.id === 'front-audio'));
      assert.ok(plan.routes.every(r => r.minBendMm > 0 && r.style));
      const issues = validateCableRoutes(model, layout, { mode: 'premium' }).filter(i => i.kind !== 'bend');
      assert.deepEqual(issues, [], form + '/' + cooler);
    }
  }
});

test('PCM-014: 41 LOD1 registrados, fan 140 incluido, ultra intacto', () => {
  assert.equal(Object.keys(GLB_LOD1).filter(k=>!k.startsWith('pf_')&&(!k.startsWith('case_')||k.includes('case_mid'))).length, 41); // NS030 ABS-023 verificado
  assert.equal(lodVariant(GLB_ASSETS['fan_140__grafito@1.0'], 1).id, 'fan_140__grafito__lod1');
  assert.equal(lodVariant(GLB_ASSETS['fan_140__grafito@1.0'], 0).id, 'fan_140__grafito');
  for (const lod1 of Object.values(GLB_LOD1).filter(a=>a.sourceCommit.startsWith('59c4b9f'))) {
    assert.match(lod1.url, /__lod1__v1\.0\.glb$/);
  }
});

test('mergeStatic agrupa por firma de material sin tocar rotores', () => {
  const group = new THREE.Group();
  const mat = () => new THREE.MeshStandardMaterial({ color: 0x222222, roughness: .6, metalness: .4 });
  for (let i = 0; i < 12; i++) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(.01, .01, .01), mat());
    mesh.position.x = i * .02;
    group.add(mesh);
  }
  const rotor = new THREE.Group(); rotor.name = 'rotor';
  rotor.add(new THREE.Mesh(new THREE.BoxGeometry(.02, .02, .005), mat()));
  group.add(rotor);
  mergeStatic(group);
  let meshes = 0;
  group.traverse(o => { if (o.isMesh) meshes++; });
  assert.equal(meshes, 2);
});

test('visor: modos de cableado, inspección, diagnóstico y exportación', () => {
  const viewer = readFileSync(new URL('../public/builder3d/viewer.js', import.meta.url), 'utf8');
  for (const needle of ['setCableMode', 'connectionPoints', 'setPanels', 'setCinematic',
    'exportImage', 'exportDiagnostic', 'tryLoadGlbCable16', 'frameTimeMs'])
    assert.match(viewer, new RegExp(needle));
});

test('PCM-015: seis chasis LOD0/LOD1 con perfiles individuales', () => {
  assert.deepEqual(Object.keys(CHASSIS_PROFILES), ['air','vista','nano','line','max','core']);
  for (const [id, profile] of Object.entries(CHASSIS_PROFILES)) {
    const entry = GLB_REGISTRY['ejemplo-caja-' + id + '-glb'];
    assert.ok(entry, id);
    assert.equal(entry.category, 'case');
    assert.equal(entry.lod1.id, entry.id + '__lod1');
    assert.equal(lodVariant(entry, 0).id, entry.id);
    assert.equal(entryAssets(entry, 1)[0].id, entry.id + '__lod1');
    assert.equal(chassisProfile(id), profile);
    assert.ok(profile.limits.gpu > 0 && profile.banks.length >= 1);
  }
  assert.equal(chassisProfile('nano').form, 'Mini-ITX');
  assert.equal(chassisProfile('nano').psuType, 'SFX');
  assert.equal(chassisProfile('core').form, 'mATX');
  assert.notEqual(chassisProfile('vista').tray, chassisProfile('air').tray);
});

test('compatibilidad chasis sin deformar y MPN solo revisado', () => {
  assert.equal(checkChassisFit(chassisProfile('air'), { gpuMm: 249, coolerMm: 158, boardForm: 'ATX', psuType: 'ATX' }).ok, true);
  assert.equal(checkChassisFit(chassisProfile('nano'), { gpuMm: 330 }).ok, false);
  assert.equal(checkChassisFit(chassisProfile('nano'), { boardForm: 'ATX', psuType: 'ATX' }).issues.length, 2);
  assert.equal(mpnEntry('ejemplo-caja-air-glb'), null);
});
