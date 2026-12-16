import test from 'node:test';
import assert from 'node:assert/strict';
import { experimentalCatalog, searchParts, facetsFor, assessCandidate } from '../public/builder3d/studio/catalog.js';
import { listBuilds, saveNamedBuild, loadNamedBuild, duplicateBuild,
  renameBuild, deleteBuild, exportBuildJson, importBuildJson, completeness }
  from '../public/builder3d/studio/state.js';
const mem = () => { const m = new Map(); return {
  getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }; };
const state = { selection: { gpu: 'ejemplo-gpu-316-glb', case: 'ejemplo-caja-compacta' },
  prefs: {}, template: 'personalizado' };

test('NS015 búsqueda multitoken sin acentos y facetas', () => {
  assert.equal(searchParts(experimentalCatalog, 'gpu', { query: 'triple grafito' }).length, 2);
  assert.ok(searchParts(experimentalCatalog, 'gpu', { query: 'grafica' }).length >= 4);
  const byFacet = searchParts(experimentalCatalog, 'gpu',
    { facets: { connector: '16-pin', length: '316' } });
  assert.ok(byFacet.every(p => p.spec.connector === '16-pin' && p.spec.length <= 316));
  assert.ok(facetsFor(experimentalCatalog, 'gpu').length >= 2);
  const sorted = searchParts(experimentalCatalog, 'gpu', { sort: 'medida-asc' });
  assert.ok(sorted[0].spec.length <= sorted.at(-1).spec.length);
});
test('NS015 encaje candidata: conflicto, justo y sin datos honestos', () => {
  const sel = { case: 'ejemplo-caja-compacta', board: 'ejemplo-placa' };
  assert.equal(assessCandidate(sel, experimentalCatalog, 'gpu', 'ejemplo-gpu-330').status, 'conflict');
  assert.equal(assessCandidate(sel, experimentalCatalog, 'gpu', 'ejemplo-gpu-249').status, 'ok');
  assert.equal(assessCandidate({}, experimentalCatalog, 'ssd', 'ejemplo-ssd').status, 'unknown');
  assert.equal(assessCandidate({ board: 'ejemplo-placa' }, experimentalCatalog,
    'ram', 'ejemplo-ram-4').status, 'ok');
});
test('NS015 biblioteca: guardar/cargar/duplicar/renombrar/borrar', () => {
  const storage = mem();
  const entry = saveNamedBuild(storage, 'Mi gaming', state);
  assert.equal(listBuilds(storage).length, 1);
  assert.equal(loadNamedBuild(storage, entry.id, experimentalCatalog).selection.gpu,
    'ejemplo-gpu-316-glb');
  duplicateBuild(storage, entry.id);
  assert.equal(listBuilds(storage).length, 2);
  renameBuild(storage, entry.id, 'Renombrado');
  assert.equal(listBuilds(storage).find(b => b.id === entry.id).name, 'Renombrado');
  deleteBuild(storage, entry.id);
  assert.equal(listBuilds(storage).length, 1);
});
test('NS015 export/import JSON y completitud', () => {
  const json = exportBuildJson('Exportado', state);
  const back = importBuildJson(json, experimentalCatalog);
  assert.equal(back.name, 'Exportado');
  assert.equal(importBuildJson('{"app":"otro"}', experimentalCatalog), null);
  assert.equal(importBuildJson('no json', experimentalCatalog), null);
  const done = completeness({ cpu: 'x', gpu: 'y' });
  assert.equal(done.chosen, 2); assert.equal(done.total, 8);
});
