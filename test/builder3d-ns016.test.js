// NS016 · P1 defectos de auditoría + P2 estética/ventiladores/presets.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { experimentalCatalog as catalog, STUDIO_TEMPLATES,
  assessCandidate } from '../public/builder3d/studio/catalog.js';
import { createStudioState, normalizePrefs, encodeBuild, decodeBuild,
  saveLocal, loadLocal, saveNamedBuild, listBuilds, duplicateBuild,
  importBuildJson, exportBuildJson, STUDIO_LIBRARY_LIMIT,
  saveAestheticPreset, loadAestheticPreset, listAestheticPresets,
  deleteAestheticPreset } from '../public/builder3d/studio/state.js';

const mem = () => { const m = new Map(); return {
  getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }; };
const studioSrc = readFileSync(new URL(
  '../public/builder3d/studio/studio.js', import.meta.url), 'utf8');
const viewerSrc = readFileSync(new URL(
  '../public/builder3d/viewer.js', import.meta.url), 'utf8');

test('NS016 prefs: URL/JSON/local no fiables se normalizan', () => {
  const bad = { quality: 'ultra-max', workspace: 'hack', rgb: 'false',
    rgbMode: 'strobe', rgbColor: 'red;}', rgbBrightness: 99,
    exploded: Number.NaN, cableMode: 'invisible', glass: 1,
    fanProfile: 'turbo', backdrop: 'url(x)', lighting: 'laser',
    rgbZones: { gpu: false, evil: true }, extra: 'x', __proto__: {} };
  const p = normalizePrefs(bad);
  assert.equal(p.quality, 'auto');
  assert.equal(p.workspace, 'montaje');
  assert.equal(p.rgb, false);
  assert.equal(p.rgbMode, 'rainbow');
  assert.equal(p.rgbColor, '#7fdcff');
  assert.equal(p.rgbBrightness, 1);
  assert.equal(p.exploded, 0);
  assert.equal(p.cableMode, 'standard');
  assert.equal(p.glass, true);
  assert.equal(p.fanProfile, 'equilibrado');
  assert.equal(p.backdrop, 'estudio');
  assert.equal(p.rgbZones.gpu, false);
  assert.equal('evil' in p.rgbZones, false);
  assert.equal('extra' in p, false);
  // Valores válidos se conservan, rangos se recortan.
  const ok = normalizePrefs({ quality: 'alta', exploded: 2,
    rgbBrightness: -1, rgbColor: '#AABBCC', workspace: 'estetica' });
  assert.equal(ok.quality, 'alta');
  assert.equal(ok.exploded, 1);
  assert.equal(ok.rgbBrightness, 0);
  assert.equal(ok.rgbColor, '#aabbcc');
  assert.equal(ok.workspace, 'estetica');
});

test('NS016 prefs: enlace, local e importación pasan por normalización', () => {
  const store = createStudioState({ catalog });
  const encoded = encodeBuild({ ...store.get(),
    prefs: { ...store.get().prefs, quality: 'inventada', exploded: 50 } });
  const decoded = decodeBuild(encoded, catalog);
  assert.equal(decoded.prefs.quality, 'auto');
  assert.equal(decoded.prefs.exploded, 1);
  const storage = mem();
  storage.setItem('piezaclave-studio-build-v1', JSON.stringify(
    { v: 1, selection: store.get().selection,
      prefs: { workspace: 'nope', rgb: 'sí' }, template: 'inventada' }));
  const local = loadLocal(storage, catalog);
  assert.equal(local.prefs.workspace, 'montaje');
  assert.equal(local.prefs.rgb, false);
  assert.equal(local.template, 'personalizado');
  const imported = importBuildJson(JSON.stringify(
    { app: 'piezaclave-3d-studio', v: 1, name: 'X',
      selection: store.get().selection, prefs: { fanProfile: 'parado' } }), catalog);
  assert.equal(imported.prefs.fanProfile, 'parado');
  assert.equal(saveLocal(storage, store.get()), true);
  assert.match(exportBuildJson('X', store.get()), /piezaclave-3d-studio/);
});

test('NS016 biblioteca: límite 24 sin borrar montajes en silencio', () => {
  const storage = mem();
  const store = createStudioState({ catalog });
  for (let i = 0; i < STUDIO_LIBRARY_LIMIT; i++)
    assert.ok(saveNamedBuild(storage, 'M' + i, store.get(),
      new Date(1700000000000 + i * 1000)));
  assert.equal(listBuilds(storage).length, 24);
  assert.equal(saveNamedBuild(storage, 'extra', store.get()), null);
  assert.equal(listBuilds(storage).length, 24);
  assert.ok(listBuilds(storage).some(b => b.name === 'M0'));
  const first = listBuilds(storage)[0];
  assert.equal(duplicateBuild(storage, first.id), null);
  assert.equal(listBuilds(storage).length, 24);
});

test('NS016 RGB apagado prevalece sobre ventiladores con luz', () => {
  assert.doesNotMatch(studioSrc, /setRgb\(prefs\.rgb \|\|/);
  assert.match(studioSrc, /viewer\.setRgb\(prefs\.rgb\);/);
  assert.match(viewerSrc, /rgbZones\[material\.userData\.rgbZone\] === false/);
});

test('NS016 restauración completa de preferencias en applyPrefs', () => {
  for (const call of ['setExploded(prefs.exploded, false)',
    'setConnectionPoints(prefs.connectionPoints)',
    'setPanels(!prefs.panelsOff)', 'setCinematic(prefs.cinematic)',
    'setAutoRotate(prefs.cinematic || prefs.autoRotate)', 'setFanProfile(prefs.fanProfile)',
    'setBackdrop(prefs.backdrop)', 'setLighting(prefs.lighting)',
    'setRgbStyle({ mode: prefs.rgbMode'])
    assert.ok(studioSrc.includes(call), call);
});

test('NS016 vaciar montaje es un solo paso de deshacer', () => {
  const store = createStudioState({ catalog });
  const before = store.get().selection;
  store.clearParts();
  assert.equal(store.get().selection.gpu, '-');
  store.undo();
  assert.deepEqual(store.get().selection, before);
  assert.match(studioSrc, /store\.clearParts\(\)/);
});

test('NS016 plantillas sin conflictos de encaje documentados', () => {
  for (const [name, template] of Object.entries(STUDIO_TEMPLATES)) {
    if (!template.selection) continue;
    for (const type of Object.keys(template.selection)) {
      const fit = assessCandidate(template.selection, catalog, type,
        template.selection[type]);
      assert.notEqual(fit.status, 'conflict',
        name + '/' + type + ': ' + fit.reasons.join(' · '));
    }
  }
});

test('NS016 presets estéticos guardables sin borrado silencioso', () => {
  const storage = mem();
  const entry = saveAestheticPreset(storage, 'Sobrio',
    { rgb: false, backdrop: 'oscuro', lighting: 'foto', quality: 'ultra' });
  assert.ok(entry);
  const loaded = loadAestheticPreset(storage, entry.id);
  assert.equal(loaded.backdrop, 'oscuro');
  assert.equal(loaded.lighting, 'foto');
  // El preset no arrastra calidad ni piezas: solo estética.
  assert.equal(loaded.quality, 'auto');
  assert.equal(listAestheticPresets(storage).length, 1);
  assert.equal(deleteAestheticPreset(storage, entry.id), true);
  assert.equal(listAestheticPresets(storage).length, 0);
});

test('NS016 P2 motor: zonas, perfil ventiladores, fondo e iluminación', () => {
  for (const name of ['setRgbStyle', 'setFanProfile', 'setBackdrop',
    'setLighting']) assert.ok(viewerSrc.includes('function ' + name), name);
  assert.match(viewerSrc, /silencioso: \.45/);
  assert.match(studioSrc, /no es una simulación térmica/);
});
