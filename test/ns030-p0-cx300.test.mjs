// NS030 P0 reproducido por ChatGPT en diag2: Antec CX300 ARGB blanca
// + ARCTIC Liquid Freezer III 240 A-RGB negra (ACFRE00142A) + GPU
// triple grafito 316 + placa ATX WiFi premium + RAM 2 módulos,
// cableado Premium, Ultra. Resultado diag2: sin tubos, hose omitido
// por fan:aio-top-0 (21 recorridos, 1 omitido). Fichas reales tal
// como las sirve la preview pública (real-case-data.js /
// real-cooler-data.js, 18/12/2026).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { experimentalCatalog } from '../public/builder3d/studio/catalog.js';
import { selectionToModel, layoutFor, planCables, hosePortsFor,
  validateCableRoutes } from '../public/builder3d/adapter.js';
import { createCatalogIndex, normalizeSelectorProduct, searchCatalog,
  catalogFacets } from '../public/builder3d/studio/catalog-selector.js';

const caseReal = { id: 'antec-cx300-argb-white', type: 'case',
  brand: 'Antec', model: 'CX300 ARGB blanca',
  reference: '0-761345-10151-6', ean: '0761345101516',
  spec: { forms: ['ATX', 'mATX', 'Mini-ITX'], psuForm: 'ATX',
    maxPsu: 245, maxGpu: 420, maxCooler: 170, driveBays35: 2,
    driveBays25: 3,
    radiatorMounts: { top: [120, 240, 360], side: [120, 240] } } };
const coolerReal = { id: 'arctic-liquid-freezer-iii-240-argb-black',
  type: 'cooler', brand: 'ARCTIC',
  model: 'Liquid Freezer III 240 A-RGB negra',
  reference: 'ACFRE00142A', ean: '4895213704502',
  spec: { sockets: ['AM4', 'AM5', 'LGA1700', 'LGA1851'],
    radiatorClass: 240, radiatorLength: 277, radiatorWidth: 120,
    radiatorThickness: 38, radiatorFanThickness: 25,
    radiatorStack: 66 } };
const real = { [caseReal.id]: caseReal, [coolerReal.id]: coolerReal };
const sel = { cpu: 'ejemplo-cpu', gpu: 'ejemplo-gpu-316-pro-glb',
  board: 'ejemplo-placa-atx-pro-glb', ram: 'ejemplo-ram-2-glb',
  ssd: 'ejemplo-ssd-2280-glb', psu: 'ejemplo-fuente-150-glb',
  case: caseReal.id, cooler: coolerReal.id, fans: 'ventiladores-rgb' };
const model = selectionToModel(sel,
  id => real[id] ?? experimentalCatalog.getPart(id));
const L = layoutFor(model);

test('P0 CX300+LF III 240: ambos tubos planificados, 0 omitidos', () => {
  for (const mode of ['premium', 'standard']) {
    const plan = planCables(model, L, { mode });
    assert.deepEqual(plan.omitted, [], mode);
    assert.deepEqual(plan.routes.filter(r => r.id.startsWith('hose-'))
      .map(r => r.id), ['hose-0', 'hose-1'], mode);
    const issues = validateCableRoutes(model, L, plan.routes)
      .filter(i => String(i.id ?? '').startsWith('hose'));
    assert.deepEqual(issues, [], mode + ' issues hose');
  }
});

test('P0: racor en la cara del tanque según grosor real (38 mm)', () => {
  const ports = hosePortsFor(model, L);
  // centro radiador y=436, grosor 38: asiento y=436-19=417
  for (const p of ports.radiator) assert.equal(Math.round(p[1]), 417);
});

test('filtro módulos RAM sobre catálogo central', () => {
  const ram = [1, 2, 2, 4].map((n, i) => normalizeSelectorProduct({
    id: 'ram-' + i, type: 'ram', brand: 'X', model: 'Kit ' + n,
    reference: 'R' + i, spec: { capacityGb: 32, moduleCount: n } }));
  const idx = createCatalogIndex(ram);
  const two = searchCatalog(idx, { category: 'ram',
    filters: { specs: { moduleCount: { eq: '2' } } } });
  assert.equal(two.total, 2);
  const facets = catalogFacets(idx,
    { category: 'ram', specKeys: ['moduleCount'] });
  assert.deepEqual(facets.specs.moduleCount.map(v => v.value).sort(),
    ['1', '2', '4']);
});

test('botón diagnóstico en Studio escritorio y móvil', () => {
  const studio = readFileSync(new URL(
    '../public/builder3d/studio/studio.js', import.meta.url), 'utf8');
  const mobile = readFileSync(new URL(
    '../public/builder3d/studio/mobile-shell.js', import.meta.url), 'utf8');
  assert.match(studio, /export-diagnostic/);
  assert.match(studio, /viewer\?\.exportDiagnostic/);
  assert.match(mobile, /Exportar diagnóstico/);
  assert.match(mobile, /viewer\?\.exportDiagnostic/);
  // facetas aplicadas a la búsqueda central
  assert.match(studio, /filters: \{ specs: facetSpecs \}/);
});
