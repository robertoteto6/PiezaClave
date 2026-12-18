// NS023 · Integración profesional y fidelidad mecánica: manifiestos
// reconciliados (152 = 68 PCM-022 + 82 PCM-023 + 2 Noctua; 154/222
// son doble conteo), roll GPU con eje conocido y signo desconocido,
// asientos lab precision, radiador 280 honesto y paleta PBR.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cablePlan, layoutFor, partToParams, aioMountFor, aioMountState,
  aioRadiatorPlacement, hosePortsFor, labTerminalSeats,
  LAB_TERMINAL_BY_SPEC, GPU_ROLL_EVIDENCE, validateBuildDimensions }
  from '../public/builder3d/adapter.js';
import { experimentalCatalog } from '../public/builder3d/studio/catalog.js';
import { LAB_ASSETS } from '../public/builder3d/lab-assets.js';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const AUDIT = {
  air: { board: 'ejemplo-placa-atx-glb', gpu: 'ejemplo-gpu-330-glb', ram: 'ejemplo-ram-4-glb', psu: 'ejemplo-fuente-150-glb', cooler: 'ejemplo-aio360-glb' },
  vista: { board: 'ejemplo-placa-atx-glb', gpu: 'ejemplo-gpu-330-glb', ram: 'ejemplo-ram-4-glb', psu: 'ejemplo-fuente-150-glb', cooler: 'ejemplo-aio360-glb' },
  max: { board: 'ejemplo-placa-atx-glb', gpu: 'ejemplo-gpu-330-glb', ram: 'ejemplo-ram-4-glb', psu: 'ejemplo-fuente-150-glb', cooler: 'ejemplo-aio360-glb' },
  line: { board: 'ejemplo-placa-atx-glb', gpu: 'ejemplo-gpu-249-glb', ram: 'ejemplo-ram-2-glb', psu: 'ejemplo-fuente-150-glb', cooler: 'ejemplo-aio240-glb' },
  core: { board: 'ejemplo-placa-matx-glb', gpu: 'ejemplo-gpu-249-glb', ram: 'ejemplo-ram-2-glb', psu: 'ejemplo-fuente-150-glb', cooler: 'ejemplo-aio240-glb' },
  nano: { board: 'ejemplo-placa-itx-glb', gpu: 'ejemplo-gpu-228-glb', ram: 'ejemplo-ram-2-glb', psu: 'ejemplo-fuente-sfx-glb', cooler: 'ejemplo-bajo-glb' },
};
function auditModel(ch, over = {}) {
  const selection = { cpu: 'ejemplo-cpu', ssd: 'ejemplo-ssd-2280-glb',
    case: 'ejemplo-caja-' + ch + '-glb', ...AUDIT[ch], ...over };
  const parts = {};
  for (const [type, id] of Object.entries(selection)) {
    const part = experimentalCatalog.getPart(id);
    assert.ok(part, id);
    parts[type] = partToParams(structuredClone(part));
  }
  return { parts };
}

test('NS023 manifiestos: 84 lab = 82 PCM-023 + 2 Noctua, sin duplicados SHA', () => {
  assert.equal(LAB_ASSETS.length, 84);
  assert.equal(new Set(LAB_ASSETS.map(a => a.sha256)).size, 84);
  assert.equal(LAB_ASSETS.filter(a => a.product).length, 2);
  // PCM-022 (68) no duplicado en el registro: 152-84=68 en lab privado.
  assert.ok(!LAB_ASSETS.some(a => a.id.startsWith('cable_')));
});

test('NS023 roll GPU: eje conocido, signo latch desconocido, asiento no cruzado', () => {
  assert.equal(GPU_ROLL_EVIDENCE.axisKnown, true);
  assert.equal(GPU_ROLL_EVIDENCE.latchSignKnown, false);
  assert.equal(GPU_ROLL_EVIDENCE.unknownMatingRoll, 36);
  const models = read('public/builder3d/models.js');
  assert.match(models, /widthAxisMm: \[0, 0, -1\]/);
  assert.doesNotMatch(models, /place\(local, \[\[1, 0, 0\], \[0, 0, 1\], \[0, -1, 0\]\]/);
  assert.match(models, /seatErrorMm > \.5/);
});

test('NS023 asientos lab: terminales precision por ruta en 6 chasis', () => {
  for (const ch of Object.keys(AUDIT)) {
    const model = auditModel(ch), L = layoutFor(model);
    const plan = cablePlan(model, L, { mode: 'premium' });
    const seats = labTerminalSeats(plan.routes);
    const keys = new Set(seats.map(s => s.key));
    assert.ok(keys.has('atx24') && keys.has('eps'), ch + ' atx/eps');
    assert.ok([...keys].some(k => ['gpu16', 'pcie', 'pcie6'].includes(k)), ch + ' gpu');
    for (const s of seats) {
      assert.ok(LAB_ASSETS.some(a => a.key === s.key && a.lod === 0), s.key);
      const dot = s.insertionMm[0] * s.widthAxisMm[0] +
        s.insertionMm[1] * s.widthAxisMm[1] + s.insertionMm[2] * s.widthAxisMm[2];
      assert.ok(Math.abs(dot) < .99, s.id + ' ancho no paralelo a inserción');
    }
    // Sin psu-modular/rgb/front-usbc/harness: sin ruta honesta.
    assert.ok(!keys.has('psu-modular') && !keys.has('harness'), ch);
  }
  assert.equal(LAB_TERMINAL_BY_SPEC['sata-power'], 'satap');
});

test('NS023 radiador 280: solo donde consta banco, conflicto honesto en 6 chasis', () => {
  for (const ch of Object.keys(AUDIT)) {
    const model = auditModel(ch, { cooler: 'ejemplo-aio280' });
    assert.equal(model.parts.cooler.fans, 2, ch);
    assert.equal(model.parts.cooler.fanSizeMm, 140, ch);
    assert.equal(aioMountFor(model), null, ch + ' 280 sin banco declarado');
    assert.equal(aioMountState(model), 'incompatible', ch);
    const L = layoutFor(model);
    assert.equal(aioRadiatorPlacement(model, L), null, ch);
    const { issues } = validateBuildDimensions(model, L);
    assert.ok(issues.some(i => i.kind === 'radiator-mount'), ch);
  }
  // ejemplo-caja declara front 280: montaje frontal 317x140.
  const part = id => partToParams(structuredClone(experimentalCatalog.getPart(id)));
  const model = { parts: { case: part('ejemplo-caja'), cooler: part('ejemplo-aio280'),
    cpu: part('ejemplo-cpu'), board: part('ejemplo-placa-atx-glb'),
    gpu: part('ejemplo-gpu-249-glb'), ram: part('ejemplo-ram-2-glb'),
    psu: part('ejemplo-fuente-150-glb'), ssd: part('ejemplo-ssd-2280-glb') } };
  assert.equal(aioMountFor(model), 'front');
  const L = layoutFor(model);
  const rad = aioRadiatorPlacement(model, L);
  assert.equal(rad.lengthMm, 317);
  assert.equal(rad.widthMm, 140);
  assert.equal(rad.fanCentersMm.length, 2);
  assert.equal(Math.abs(rad.fanCentersMm[1][1] - rad.fanCentersMm[0][1]), 140);
  const ports = hosePortsFor(model, L);
  assert.ok(ports.radiator.every(p => Math.abs(p[0] - rad.centerMm[0]) <= 70),
    'puertos de manguera dentro del tanque 140');
});

test('NS023 mounts desconocidos: sin banco inventado', () => {
  const model = auditModel('air', { cooler: 'ejemplo-aio240-glb' });
  delete model.parts.case.radiatorMounts;
  assert.equal(aioMountFor(model), null);
  assert.equal(aioMountState(model), 'unknown');
  const { issues } = validateBuildDimensions(model, layoutFor(model));
  assert.ok(issues.some(i => i.kind === 'radiator-mount' &&
    /sin datos/.test(i.detail)));
});

test('NS023 Noctua lab: un emplazamiento, comercial bloqueado, NH pendientes', () => {
  const viewer = read('public/builder3d/viewer.js');
  assert.match(viewer, /tryLoadLabAccessory\('noctua-fan'/);
  assert.match(viewer, /commercialDisplay: false/);
  assert.match(viewer, /case-\(front\|bottom\)-/);
  assert.ok(!LAB_ASSETS.some(a => /nh-u12a|nh-l12s/i.test(a.id)));
});

test('NS023 paleta PBR diferenciada y luces con contraste', () => {
  const models = read('public/builder3d/models.js');
  assert.match(models, /metalness = \.9; roughness = \.35; base\.multiplyScalar\(\.75\)/);
  assert.match(models, /envMapIntensity = 1\.9/); // NS028: cristal con reflejo de estudio
  const viewer = read('public/builder3d/viewer.js');
  assert.match(viewer, /environmentIntensity = \.82/); // NS028
  assert.match(viewer, /env.*force/);
  const components = read('public/builder3d/components.js');
  assert.match(components, /anisotropy = 16/); // NS028
  assert.match(components, /pitch 125\/105/);
});

test('NS023 ABS-006 PoC: niveles A/B/C y no escalar si cambian conectores', async () => {
  const { validateAssetIdentity, POC_ASSETS } = await import('../public/builder3d/asset-schema.js');
  for (const a of POC_ASSETS) assert.deepEqual(validateAssetIdentity(a), [], a.sku);
  const bad = { ...POC_ASSETS[1], variantOf: 'gpu-280',
    connectorSignature: '16pin', variantConnectorSignature: '8pin' };
  assert.match(validateAssetIdentity(bad).join(' '), /no escalar/);
  assert.match(validateAssetIdentity({ ...POC_ASSETS[0], rights: {} }).join(' '), /fabricante/);
});

test('NS023 móvil: tutorial no intercepta toques, menú vistas inferior', () => {
  const studio = read('public/builder3d/studio/studio.js');
  const css = read('public/builder3d/studio/studio.css');
  assert.match(studio, /max-width: 860px.*matches\) setTimeout\(showTutorial/);
  assert.match(studio, /data-action = 'views-menu'|dataset.action = 'views-menu'/);
  assert.match(css, /\.studio-cube\{display:none\}/);
  assert.match(css, /\.studio-cube\.open\{display:grid/);
});
