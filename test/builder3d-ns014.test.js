// NS014 · PiezaClave 3D Studio: catálogo, estado, enlaces,
// persistencia, interfaz sin jerga y aislamiento del laboratorio.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { transformSync } from 'esbuild';
import { experimentalCatalog, createCatalogProvider, STUDIO_TEMPLATES,
  STUDIO_CATEGORIES } from '../public/builder3d/studio/catalog.js';
import { createStudioState, encodeBuild, decodeBuild, saveLocal,
  loadLocal, clearancesFor, WORKSPACES } from '../public/builder3d/studio/state.js';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('catálogo: 9 categorías, búsqueda y filtros sin precios inventados', () => {
  assert.deepEqual(STUDIO_CATEGORIES.map(c => c.id),
    ['cpu', 'gpu', 'board', 'ram', 'ssd', 'psu', 'case', 'cooler', 'fans']);
  for (const category of STUDIO_CATEGORIES) {
    assert.ok(experimentalCatalog.listCategory(category.id).length >= 1, category.id);
  }
  assert.ok(experimentalCatalog.search('gpu', '316').length >= 2);
  assert.ok(experimentalCatalog.search('gpu', '', 'blanca').every(p =>
    p.tags.includes('blanca')));
  assert.equal(experimentalCatalog.search('gpu', 'no-existe-esto').length, 0);
  for (const category of STUDIO_CATEGORIES) {
    for (const candidate of experimentalCatalog.listCategory(category.id)) {
      assert.equal(candidate.price, null, candidate.id);
      assert.equal(candidate.offer, null, candidate.id);
      assert.doesNotMatch(candidate.model + candidate.summary,
        /PCM-|\bGLB\b|\bLOD\b|procedural|Blender/i, candidate.id);
    }
  }
  // Proveedor sustituible: otro catálogo con la misma forma funciona.
  const custom = createCatalogProvider([
    { id: 'x1', type: 'gpu', model: 'Gráfica X', summary: '200 mm', tags: [], spec: {} },
    { id: 'x1', type: 'gpu', model: 'Duplicada', summary: '', tags: [], spec: {} },
  ]);
  assert.equal(custom.listCategory('gpu').length, 1);
  assert.equal(custom.getPart('x1').model, 'Gráfica X');
});

test('estado: sustituir, quitar, deshacer/rehacer y plantillas', () => {
  const store = createStudioState({ catalog: experimentalCatalog });
  const initialGpu = store.get().selection.gpu;
  store.setPart('gpu', 'ejemplo-gpu-249-glb');
  assert.equal(store.get().selection.gpu, 'ejemplo-gpu-249-glb');
  assert.equal(store.get().template, 'personalizado');
  store.undo();
  assert.equal(store.get().selection.gpu, initialGpu);
  store.redo();
  assert.equal(store.get().selection.gpu, 'ejemplo-gpu-249-glb');
  store.setPart('gpu', '-');
  assert.equal(store.get().selection.gpu, '-');
  store.setPart('gpu', 'id-inventado');
  assert.equal(store.get().selection.gpu, '-');
  store.applyTemplate('premium', STUDIO_TEMPLATES.premium);
  assert.equal(store.get().template, 'premium');
  assert.equal(store.get().selection.case, 'ejemplo-caja-glb');
  assert.equal(store.get().prefs.quality, 'ultra');
  // Las preferencias no ensucian el historial de piezas.
  const undoable = store.canUndo();
  store.setPrefs({ workspace: 'estetica' });
  assert.equal(store.canUndo(), undoable);
  assert.deepEqual(WORKSPACES.map(w => w.id),
    ['montaje', 'estetica', 'inspeccion', 'presupuesto']);
});

test('enlace compartible y guardado local: ida y vuelta, basura fuera', () => {
  const store = createStudioState({ catalog: experimentalCatalog });
  store.setPart('ram', 'ejemplo-ram-4-glb');
  store.setPrefs({ workspace: 'inspeccion', rgb: true });
  const decoded = decodeBuild(encodeBuild(store.get()), experimentalCatalog);
  assert.equal(decoded.selection.ram, 'ejemplo-ram-4-glb');
  assert.equal(decoded.prefs.workspace, 'inspeccion');
  assert.equal(decodeBuild('%%%no-vale%%%', experimentalCatalog), null);
  const memory = new Map();
  const storage = { getItem: k => memory.get(k) ?? null,
    setItem: (k, v) => memory.set(k, v) };
  assert.equal(saveLocal(storage, store.get()), true);
  assert.equal(loadLocal(storage, experimentalCatalog).selection.ram,
    'ejemplo-ram-4-glb');
  memory.set('piezaclave-studio-build-v1', '{roto');
  assert.equal(loadLocal(storage, experimentalCatalog), null);
});

test('holguras desde medidas documentadas, sin inventar límites', () => {
  const rows = clearancesFor(STUDIO_TEMPLATES.gaming.selection, experimentalCatalog);
  const gpu = rows.find(r => r.type === 'gpu');
  assert.equal(gpu.sizeMm, 316);
  assert.ok(gpu.limitMm >= 316);
  assert.equal(gpu.marginMm, gpu.limitMm - 316);
  const empty = clearancesFor({ case: '-' }, experimentalCatalog);
  assert.deepEqual(empty, []);
});

test('interfaz Studio: espacios, sin jerga, móvil 44px y aislamiento', () => {
  const index = read('public/builder3d/index.html');
  const studio = read('public/builder3d/studio/studio.js');
  const css = read('public/builder3d/studio/studio.css');
  assert.match(index, /PiezaClave 3D Studio/);
  assert.match(index, /studio\/studio\.js/);
  assert.doesNotMatch(index, /<select id="(gpu|cooler|ram|board|psu|case)"/);
  for (const label of ['Montaje', 'Estética', 'Inspección', 'Presupuesto']) {
    assert.match(read('public/builder3d/studio/state.js'), new RegExp(label));
  }
  const { code: executableStudio } = transformSync(studio, { legalComments: 'none' });
  assert.doesNotMatch(executableStudio, /PCM-0|Blender|procedural/i);
  assert.match(studio, /sin datos comerciales|Sin precio/);
  assert.match(studio, /chrome: 'minimal'/);
  assert.match(css, /@media\(max-width:860px\)/);
  assert.match(css, /min-height:44px/);
  assert.match(css, /safe-area-inset-bottom/);
  assert.match(css, /studio-sheet-open/);
  assert.match(css, /overflow-x:hidden/);
  // Nada de recursos 3D fuera del apartado: la página solo carga Studio.
  assert.doesNotMatch(index, /vendor-three|models\//);
  const api = read('public/builder3d/api.js');
  assert.match(api, /BUILDER3D_API_VERSION = '1\.3\.0'/);
  assert.match(api, /mountStudio/);
});
