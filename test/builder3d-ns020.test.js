// NS020 · Consolidación: regresiones del tramo reconstruido de
// adapter.js (ciclos 150-153) tras la auditoría crítica. Cubre lo que
// las 166 pruebas NS019 no cubrían: arco PCIe Nano perdido, anclaje
// 12V/ATX Nano con SFX no modular, SATA 2.5" en los 6 chasis y
// Core+GPU316. Sin relajar validadores.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { cablePlan, layoutFor, partToParams,
  validateCableRoutes } from '../public/builder3d/adapter.js';
import { experimentalCatalog } from '../public/builder3d/studio/catalog.js';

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
    fans: 'ventiladores-rgb', case: 'ejemplo-caja-' + ch + '-glb',
    ...AUDIT[ch], ...over };
  const parts = {};
  for (const [type, id] of Object.entries(selection)) {
    if (type === 'fans') continue;
    const part = experimentalCatalog.getPart(id);
    assert.ok(part, id);
    parts[type] = partToParams(structuredClone(part));
  }
  return { parts };
}
const planFor = (ch, over) => {
  const model = auditModel(ch, over), L = layoutFor(model);
  const plan = cablePlan(model, L, { mode: 'premium' });
  return { model, L, plan, issues: validateCableRoutes(model, L, plan.routes) };
};

test('NS020 arco PCIe Nano reaplicado (R40/cy+52, U corta)', () => {
  const adapter = read('public/builder3d/adapter.js');
  assert.match(adapter, /const R = wide \? 48 : 40, cy = gpuTopY \+ \(wide \? 59 : 52\)/);
  const { plan, issues } = planFor('nano');
  assert.deepEqual(plan.omitted, []);
  assert.deepEqual(issues, []);
  const gpu = plan.routes.filter(r => r.id.startsWith('gpu-power'));
  assert.ok(gpu.length >= 2);
  for (const r of gpu) {
    const maxZ = Math.max(...r.pointsMm.map(p => p[2]));
    const connZ = r.pointsMm.at(-1)[2];
    assert.ok(maxZ <= connZ + 112, r.id + ' U llega a connZ+' + Math.round(maxZ - connZ));
  }
});

test('NS020 Nano+GPU249 16-pin: anclaje en socket real, sin issues', () => {
  const { plan, issues } = planFor('nano', { gpu: 'ejemplo-gpu-249-glb' });
  assert.deepEqual(issues, []);
  const route = plan.routes.find(r => r.id === 'gpu-power-0-0');
  assert.ok(route, 'ruta 12V presente');
  const start = route.pointsMm[0];
  const psuConn = route.connectors[0].posMm;
  const dist = Math.hypot(...start.map((v, k) => v - psuConn[k]));
  assert.ok(dist <= 16, 'inicio a ' + dist.toFixed(1) + ' mm del conector PSU');
});

test('NS020 SATA 2.5" en 6 chasis: sin bend, omisiones honestas', () => {
  for (const ch of Object.keys(AUDIT)) {
    const model = auditModel(ch);
    model.parts.ssd = { kind: 'sata25', dims: { lengthMm: 100, thicknessMm: 7 } };
    const L = layoutFor(model);
    const plan = cablePlan(model, L, { mode: 'premium' });
    const issues = validateCableRoutes(model, L, plan.routes);
    assert.deepEqual(issues.filter(i => i.route.startsWith('sata')), [],
      ch + ' ' + JSON.stringify(issues));
    if (['air', 'max', 'line'].includes(ch)) {
      assert.ok(plan.routes.some(r => r.id === 'sata-power'), ch + ' sata-power');
      assert.ok(plan.routes.some(r => r.id === 'sata-data'), ch + ' sata-data');
    } else {
      for (const id of ['sata-power', 'sata-data']) {
        const o = plan.omitted.find(x => x.id === id);
        assert.ok(o && o.reason, ch + ' ' + id + ' omitida con causa');
      }
    }
  }
});

test('NS020 Core+GPU316 y Max+GPU316: gpu-power sin bend', () => {
  for (const ch of ['core', 'max']) {
    const { plan, issues } = planFor(ch, { gpu: 'ejemplo-gpu-316-glb' });
    assert.ok(plan.routes.some(r => r.id === 'gpu-power-0-0'), ch);
    assert.deepEqual(issues.filter(i => i.route.startsWith('gpu-power')), [],
      ch + ' ' + JSON.stringify(issues));
  }
});

test('NS020 márgenes: auditoría 6 chasis sin issues de bend', () => {
  for (const ch of Object.keys(AUDIT)) {
    const { issues } = planFor(ch);
    assert.deepEqual(issues.filter(i => i.kind === 'bend'), [],
      ch + ' ' + JSON.stringify(issues));
  }
});

test('NS020 snapshot dorado de rutas reconstruidas por chasis', () => {
  // Hash de pointsMm redondeados de las rutas del tramo reconstruido:
  // detecta futuras reconstrucciones silenciosas como la de 150-153.
  const golden = {
    air: '061dd460ab717320', vista: '4736d4282e69fa71', max: '056a2309c4625da2',
    line: '9a928b3329df1498', core: 'a69af338ae0c285e', nano: '8ca9efe8cd0da870',
  };
  for (const ch of Object.keys(AUDIT)) {
    const { plan } = planFor(ch);
    const rows = plan.routes
      .filter(r => /^(atx24|eps|gpu-power|sata|front-panel)/.test(r.id))
      .map(r => r.id + ':' + r.pointsMm
        .map(p => p.map(v => Math.round(v)).join(',')).join('|'))
      .join('\n');
    const hash = createHash('sha256').update(rows).digest('hex').slice(0, 16);
    assert.equal(hash, golden[ch], ch + ' rutas reconstruidas cambiaron: ' + hash);
  }
});

import { noctuaRights, NOCTUA_AUTHORIZED_PRODUCTS,
  publicationGate } from '../public/builder3d/rights.js';

test('NS020 Noctua: solo NH-U12A, NH-L12S, NF-A12x25 G2', () => {
  assert.deepEqual([...NOCTUA_AUTHORIZED_PRODUCTS],
    ['NH-U12A', 'NH-L12S', 'NF-A12x25 G2']);
  for (const p of NOCTUA_AUTHORIZED_PRODUCTS) {
    const e = noctuaRights(p, { id: 'noctua__' + p, version: '1.0',
      sha256: 'b'.repeat(64) });
    const gate = publicationGate(e);
    assert.equal(gate.canConvert, true, p + ' conversión GLB');
    assert.equal(gate.experimental, true, p + ' visualización');
    assert.equal(gate.commercial, false, p + ' comercial pendiente');
    assert.equal(gate.aiGeneration, false, p + ' sin IA');
    assert.equal(e.permissions.commercialDisplay, false, p);
    assert.equal(e.permissions.webDistribution, true, p + ' alojamiento');
  }
});

test('NS020 Noctua anti-extrapolación: otros productos bloqueados', () => {
  for (const p of ['NH-D15', 'NH-U12S', 'NF-A12x25', 'NF-A14', 'NH-L9i', '']) {
    assert.equal(noctuaRights(p, { id: 'x', version: '1',
      sha256: 'b'.repeat(64) }), null, p || '(vacío)');
    assert.equal(publicationGate(noctuaRights(p)).commercial, false, p);
  }
  // Sin GLB verificado (sin SHA) tampoco se sirve el autorizado.
  const sinActivo = noctuaRights('NH-U12A');
  assert.equal(publicationGate(sinActivo).experimental, false);
});
