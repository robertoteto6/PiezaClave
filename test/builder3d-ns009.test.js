// NS009 / PCM-017: registro, holguras de ventilador, conectores,
// apoyos y diagnóstico individual. Los binarios PCM-016/017 aún no
// están en web: estos tests no declaran descarga ni render.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  GLB_ASSETS, GLB_REGISTRY, GLB_LOD1, FAN_PROFILES, CONNECTOR_PROFILES,
  CHASSIS_SUPPORTS, PCM017, fanFit, selectFanProfile, fanDiagnostic,
  validateConnectorProfile, chassisSupport, requestedGlbAssets,
} from '../public/builder3d/models.js';

const placement = (frame, depth = 25, axis = 'z') => ({
  id: 'case-rear', owner: 'case', axis, depthMm: depth,
  sizeMm: axis === 'z' ? [frame, frame, depth + 6] : [depth + 6, frame, frame],
  centerMm: [0, 0, 0], minMm: [0, 0, 0], maxMm: [0, 0, 0] });

test('PCM-017 registrado: 60 activos, 190 total, LOD1 por perfil', () => {
  assert.equal(PCM017.assets, 60);
  assert.equal(Object.keys(GLB_ASSETS).length, 190);
  const pro = Object.values(GLB_ASSETS).filter(a => a.id.startsWith('pro_'));
  assert.equal(pro.length, 60);
  assert.equal(pro.reduce((n, a) => n + a.bytes, 0), 13837952);
  for (const id of ['pro_axis', 'pro_force', 'pro_prism', 'pro_vault',
    'pro_wide', 'pro_snow', 'pro_reverse', 'pro_slim', 'pro_thick',
    'pro_lcd', 'pro_dual249', 'pro_triple316', 'pro_ice330', 'pro_dimm',
    'pro_pump', 'pro_rad240', 'pro_rad360', 'pro_tower', 'pro_atx',
    'pro_atx24', 'pro_eps', 'pro_pcie', 'pro_gpu16', 'pro_satap',
    'pro_satad', 'pro_pwm', 'pro_argb', 'pro_rgb', 'pro_usb', 'pro_audio'])
    assert.equal(GLB_LOD1[id + '@1.0']?.id, id + '__lod1', id);
  assert.equal(new Set(pro.map(a => a.url)).size, 60);
  assert.ok(pro.every(a => /^[a-f0-9]{64}$/.test(a.sha256) && a.commercialUse));
});

test('Axis 120 no se fuerza en marco trasero procedural 116,48', () => {
  const rear = placement(116.48);
  const fit = fanFit('pro_axis', rear);
  assert.equal(fit.ok, false);
  assert.match(fit.reason, /120x25>116\.48/);
  assert.equal(selectFanProfile(rear), null);
  assert.equal(fanFit('pro_axis', placement(123)).ok, true);
  assert.equal(selectFanProfile(placement(123)), 'pro_axis');
  assert.equal(selectFanProfile(placement(123, 25), { rgb: true }), 'pro_prism');
});

test('15/25/30 mm y 140 son colocaciones diferenciadas', () => {
  assert.equal(FAN_PROFILES.pro_slim.size[2], 15);
  assert.equal(FAN_PROFILES.pro_thick.size[2], 30);
  assert.equal(FAN_PROFILES.pro_wide.pitchMm, 125);
  assert.equal(FAN_PROFILES.pro_axis.pitchMm, 105);
  assert.equal(selectFanProfile(placement(123, 15)), 'pro_slim');
  assert.equal(selectFanProfile(placement(123, 30)), 'pro_thick');
  assert.equal(selectFanProfile(placement(143, 25)), 'pro_wide');
  assert.equal(FAN_PROFILES.pro_reverse.spin, 1);
  assert.equal(FAN_PROFILES.pro_axis.spin, -1);
});

test('once conectores PCM-017 coinciden con CABLE_SPECS', () => {
  assert.equal(Object.keys(CONNECTOR_PROFILES).length, 11);
  for (const id of Object.keys(CONNECTOR_PROFILES))
    assert.equal(validateConnectorProfile(id).ok, true, id);
  assert.equal(validateConnectorProfile('pro_gpu16').profile.minBendMm, 35);
});

test('SUPPORTS: seis chasis, centros Y=0 iguales LOD0/LOD1', () => {
  assert.deepEqual(Object.keys(CHASSIS_SUPPORTS).sort(),
    ['air', 'core', 'line', 'max', 'nano', 'vista']);
  for (const id of Object.keys(CHASSIS_SUPPORTS)) {
    const a = chassisSupport(id, 0), b = chassisSupport(id, 1);
    assert.equal(a.centersMm.length, 4, id);
    assert.ok(a.centersMm.every(c => c[1] === 0), id);
    assert.deepEqual(a.centersMm, b.centersMm, id);
    assert.deepEqual(a.footprintXZmm, b.footprintXZmm, id);
  }
});

test('registro pro seleccionable y caja con Axis + fallback publicado', () => {
  for (const id of ['ejemplo-gpu-249-pro-glb', 'ejemplo-gpu-316-pro-glb',
    'ejemplo-gpu-330-pro-glb', 'ejemplo-ram-pro017-glb',
    'ejemplo-torre-pro-glb', 'ejemplo-placa-atx-pro-glb',
    'ejemplo-aio240-pro-glb', 'ejemplo-aio360-pro-glb'])
    assert.ok(GLB_REGISTRY[id], id);
  const air = requestedGlbAssets('ejemplo-caja-air-glb', 1);
  assert.deepEqual(air.map(a => a.assetId),
    ['case_air__black__lod1', 'pro_axis__lod1', 'fan_120__grafito__lod1']);
  const aio = requestedGlbAssets('ejemplo-aio360-pro-glb', 0);
  assert.deepEqual(aio.map(a => a.assetId),
    ['pro_pump', 'pro_rad360', 'pro_axis', 'fan_120__grafito']);
});

test('diagnóstico individual de ventilador con fit y fallback', () => {
  const d = fanDiagnostic({ placementId: 'case-rear', owner: 'case',
    rendered: 'procedural', requested: 'pro_axis', requestedLod: 1,
    placement: placement(116.48),
    fallbackReason: 'adapter-incompatible envelope' });
  assert.equal(d.placementId, 'case-rear');
  assert.equal(d.fit.ok, false);
  assert.equal(d.fallback.code, 'adapter-incompatible');
});

test('visor: fans, fase LOD, RGB off original y cable16 por LOD', () => {
  const viewer = readFileSync(new URL('../public/builder3d/viewer.js', import.meta.url), 'utf8');
  assert.match(viewer, /function fanDiagnostics\(\)/);
  assert.match(viewer, /fans: fanDiagnostics\(\)/);
  assert.match(viewer, /rotorState/);
  assert.match(viewer, /glbBaseColor/);
  // NS011 añadió rightsContext a la llamada; la regex anterior quedó obsoleta.
  assert.match(viewer, /tryLoadGlbCable16\(seat\.posMm, seat\.bottomMm, \{ lod: currentLod\(\),\s*\n\s*rightsContext: RIGHTS_CONTEXT \}\)/);
  assert.match(viewer, /chassisSupport\(layout\.chassisId/);
});

test('fallback procedural baja: 9 palas, tornillos y estator', () => {
  const comp = readFileSync(new URL('../public/builder3d/components.js', import.meta.url), 'utf8');
  assert.match(comp, /const blades = 9;/);
  assert.doesNotMatch(comp, /detail === 'baja' \? 7 : 9/);
  assert.match(comp, /fanDiagnostic/);
});
