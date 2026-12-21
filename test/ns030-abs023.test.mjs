// NS030 · Frente B ABS-023: regresión NS014 (enlace compartido) +
// gate de derechos glb:150. Lógica real importada de la copia plana
// work-final (estado NS030 ae18f14 + corrección), sin duplicarla.
// Ejecutar: node --test tests-ns014.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { experimentalCatalog as catalog } from '../public/builder3d/studio/catalog.js';
import {
  createStudioState, encodeBuild, decodeBuild, shareHref,
  stateFromShareHref, viewerPrefsToStudio, normalizePrefs,
} from '../public/builder3d/studio/state.js';
import { prefsFromSearch, legacyShareHref } from '../public/builder3d/share.js';
import {
  GLB_ASSETS, assertEntryUsable, registeredDeploymentGate,
} from '../public/builder3d/models.js';
import { ownGlbRights, deploymentGate } from '../public/builder3d/rights.js';

const BASE = 'https://preview.example/builder3d/?mobile=1&debug=1';

function sampleState() {
  const store = createStudioState({ catalog });
  store.setPart('gpu', 'ejemplo-gpu-249-glb');
  store.setPart('case', 'ejemplo-caja-glb');
  store.setPrefs({ quality: 'alta', cableMode: 'premium', rgb: true,
    glass: false, panelsOff: true, powerOn: false, exploded: .5,
    workspace: 'estetica', lighting: 'calida' });
  return { ...store.get(), view: { camera: 'rear', selected: 'gpu' } };
}

test('NS014 ida y vuelta: estado -> URL ?build= -> estado -> misma URL', () => {
  const state = sampleState();
  const href = shareHref(BASE, state);
  const url = new URL(href);
  assert.ok(url.searchParams.get('build'), 'lleva build completo');
  assert.equal(url.searchParams.get('mobile'), '1', 'conserva mobile');
  assert.equal(url.searchParams.get('debug'), '1', 'conserva debug');
  assert.equal(url.searchParams.get('calidad'), null);
  assert.equal(url.searchParams.get('cableado'), null);

  const restored = stateFromShareHref(href, catalog);
  assert.deepEqual(restored.selection, state.selection);
  assert.deepEqual(restored.prefs, normalizePrefs(state.prefs));
  assert.equal(restored.prefs.quality, 'alta');
  assert.equal(restored.prefs.cableMode, 'premium');
  assert.equal(restored.template, state.template);
  assert.deepEqual(restored.view, { camera: 'rear', selected: 'gpu' });

  // Segunda vuelta idéntica (URL estable, sin deriva de estado).
  assert.equal(shareHref(href, restored), href);
});

test('NS014 enlace Studio antiguo sin view sigue abriendo', () => {
  const state = sampleState();
  const { view, ...sinVista } = state;
  const href = BASE + '&build=' + encodeBuild(sinVista);
  const restored = stateFromShareHref(href, catalog);
  assert.deepEqual(restored.selection, state.selection);
  assert.equal(restored.view, null);
});

test('NS014 heredado calidad/cableado: se lee al abrir y no borra selección', () => {
  assert.deepEqual(prefsFromSearch('?calidad=baja&cableado=hidden'),
    { quality: 'baja', cableMode: 'hidden' });
  assert.deepEqual(prefsFromSearch('?calidad=inventada&cableado=x'), {});
  const href = legacyShareHref(BASE, { quality: 'media', cableMode: 'inspection' });
  const fallback = sampleState();
  const restored = stateFromShareHref(href, catalog, fallback);
  assert.deepEqual(restored.selection, fallback.selection);
  assert.equal(restored.prefs.quality, 'media');
  assert.equal(restored.prefs.cableMode, 'inspection');
  // Heredados prevalecen también sobre un ?build= vigente.
  const conBuild = shareHref(BASE, fallback) + '&calidad=ultra';
  assert.equal(stateFromShareHref(conBuild, catalog).prefs.quality, 'ultra');
});

test('NS014 URL sin estado devuelve el fallback; build corrupto no rompe', () => {
  const fallback = sampleState();
  assert.equal(stateFromShareHref(BASE, catalog, fallback), fallback);
  assert.equal(stateFromShareHref(BASE + '&build=%%%basura', catalog, fallback),
    fallback);
  assert.equal(stateFromShareHref('no-es-url', catalog, fallback), fallback);
  assert.equal(decodeBuild('%%%', catalog), null);
});

test('NS014 vista inválida se descarta, no se propaga', () => {
  const state = { ...sampleState(), view: { camera: 'orbital', selected: 'x' } };
  const restored = stateFromShareHref(shareHref(BASE, state), catalog);
  assert.equal(restored.view, null);
});

test('NS014 prefs del visor llegan al store (panels/accessories)', () => {
  const mapped = viewerPrefsToStudio({ quality: 'alta', cableMode: 'hidden',
    panels: false, labAssets: true,
    accessories: { powerOn: false, rearPanel: true, filters: 'sí' } });
  assert.equal(mapped.panelsOff, true);
  assert.equal(mapped.powerOn, false);
  assert.equal(mapped.rearPanel, true);
  assert.equal('filters' in mapped, false, 'no booleanos fuera');
  assert.equal('labAssets' in mapped, false, 'lab no entra al enlace');
  assert.equal('panels' in mapped, false);
  const store = createStudioState({ catalog });
  store.setPrefs(mapped);
  assert.equal(store.get().prefs.panelsOff, true);
  assert.equal(store.get().prefs.powerOn, false);
});

test('NS014 cableado real: visor y shells usan la lógica compartida', async () => {
  const viewer = readFileSync(new URL('../public/builder3d/viewer.js', import.meta.url), 'utf8');
  assert.match(viewer, /prefsFromSearch\(location\.search\)/);
  assert.match(viewer, /options\.onShareUrl\?\.\(\)/);
  for (const shell of ['studio/studio.js', 'studio/mobile-shell.js']) {
    const src = readFileSync(new URL('../public/builder3d/' + shell, import.meta.url), 'utf8');
    assert.match(src, /stateFromShareHref\(location\.href/, shell);
    assert.match(src, /shareHref\(location\.href/, shell);
    assert.match(src, /onShareUrl:/, shell);
    assert.match(src, /viewerPrefsToStudio\(p/, shell);
  }
  // La copia plana de NS030 no tenía estos módulos. El repositorio los
  // conserva con sus pruebas, pero las entradas publicadas no los cargan.
  const { metafile } = await build({
    absWorkingDir: fileURLToPath(new URL('../public/builder3d/', import.meta.url)),
    entryPoints: ['viewer.js', 'studio/studio.js', 'studio/mobile-shell.js'],
    outdir: 'dist', bundle: true, format: 'esm', write: false, metafile: true,
  });
  assert.ok(Object.hasOwn(metafile.inputs, 'share.js'));
  for (const legacy of ['prefs.js', 'highlight.js'])
    assert.ok(!Object.hasOwn(metafile.inputs, legacy), legacy);
});

test('glb:150 redistribution=false bloquea aunque rights autorice experimental', () => {
  const sha = 'a'.repeat(64);
  const fixture = { id: 'fixture-sintetico', version: '1.0', sha256: sha,
    url: './models/fixture.glb', license: 'fixture',
    sourceCommit: 'b'.repeat(40), commercialUse: false,
    redistribution: false, rights: ownGlbRights({ id: 'fixture-sintetico', version: '1.0', sha256: sha }) };
  assert.throws(() => assertEntryUsable(fixture),
    /redistribution\/commercialUse=false/);
  assert.throws(() => assertEntryUsable(fixture, { mode: 'commercial' }),
    /Derechos: activo bloqueado/);
  const gate = deploymentGate([fixture], { mode: 'experimental', territory: 'ES' });
  assert.equal(gate.ok, false);
  assert.equal(gate.blocked.length, 1);
  // Sin rights sigue bloqueado por procedencia desconocida.
  const { rights, ...sinRights } = fixture;
  assert.throws(() => assertEntryUsable({ ...sinRights, redistribution: true }),
    /procedencia desconocida/);
});

test('glb:150 registro real intacto: experimental ok, comercial 190/190 bloqueado', () => {
  assert.equal(Object.keys(GLB_ASSETS).length, 190);
  assert.deepEqual(registeredDeploymentGate({ mode: 'experimental' }),
    { ok: true, mode: 'experimental', checked: 190, blocked: [] });
  const commercial = registeredDeploymentGate({ mode: 'commercial' });
  assert.equal(commercial.ok, false);
  assert.equal(commercial.checked, 190);
  assert.equal(commercial.blocked.length, 190);
});
// NS030 ABS-023: regresión sesión real de Gabriel (Air + AIO360 GLB
// sin tubos). Puertos GLB reales derivados de meta+place() de
// models.js adaptAio: bomba [bx-38, cy±13, cz+46] (procedural bx-44),
// radiador frontal [rx±22, ry+188.5, rz-13.5].


import { experimentalCatalog, DEFAULT_SELECTION } from '../public/builder3d/studio/catalog.js';
import { selectionToModel, layoutFor, planCables, aioRadiatorPlacement }
  from '../public/builder3d/adapter.js';
const getPart = id => experimentalCatalog.getPart(id);
for (const cooler of ['ejemplo-aio360-glb', 'ejemplo-aio360-pro-glb'])
  for (const ram of ['ejemplo-ram-2', 'ejemplo-ram-4'])
    test(`Air+AIO360 GLB monta 2 tubos (${cooler}, ${ram})`, () => {
      const sel = { ...DEFAULT_SELECTION, case: 'ejemplo-caja-air-glb',
        gpu: 'ejemplo-gpu-316-pro-glb', cooler, ram };
      const model = selectionToModel(sel, getPart), L = layoutFor(model);
      const rad = aioRadiatorPlacement(model, L);
      const { xMm: bx, yMm: cy, zMm: cz } = L.cpu, [rx, ry, rz] = rad.centerMm;
      const renderedPorts = { cooler: {
        pump: [-1, 1].map(s => [bx - 38, cy + s * 13, cz + 46]),
        radiator: [-1, 1].map(s => [rx + s * 22, ry + 188.5, rz - 13.5]) } };
      const plan = planCables(model, L, { mode: 'standard', renderedPorts });
      assert.equal(plan.routes.filter(r => r.id.startsWith('hose')).length, 2,
        JSON.stringify(plan.omitted));
    });
