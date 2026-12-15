// Marathon NS010: regresión del controlador automático de calidad.
// Auto→auto no debe resetear la resolución dinámica ni reconstruir dos veces.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const viewer = readFileSync(new URL('../public/builder3d/viewer.js', import.meta.url), 'utf8');

test('setQuality auto→auto conserva qualityFactor adaptado', () => {
  assert.match(viewer, /if \(!\(value === 'auto' && wasAuto\)\)\s*\n\s*qualityFactor =/);
});

test('controlador automático no duplica rebuildForQuality tras setQuality', () => {
  const block = viewer.slice(viewer.indexOf('nextAutoQuality(autoLevel'));
  assert.doesNotMatch(block.slice(0, 600), /setQuality\('auto'\);\s*\n\s*rebuildForQuality/);
});

test('setQuality solo recompila materiales si cambian las sombras', () => {
  assert.match(viewer, /const shadowsWereEnabled = renderer\.shadowMap\.enabled;/);
  assert.match(viewer, /if \(renderer\.shadowMap\.enabled !== shadowsWereEnabled\)/);
  assert.doesNotMatch(viewer, /applyQualityLevel\(\);\s*\n\s*scene\.traverse/);
});

test('updateLabels cachea texto y tamaño de etiqueta por chip', () => {
  assert.match(viewer, /chip\.dataset\.labelText !== labelKey/);
  assert.doesNotMatch(viewer, /cw: Math\.min\(chip\.offsetWidth/);
});

test('volver de pestaña oculta no degrada la calidad automática', () => {
  assert.match(viewer, /if \(!visible \|\| document\.hidden \|\| lost\) \{[\s\S]{0,300}lastFrame = lastFps = performance\.now\(\); frames = 0;/);
});

test('contexto restaurado marca también materiales en array', () => {
  assert.match(viewer, /webglcontextrestored[\s\S]{0,300}\[\]\.concat\(o\.material \?\? \[\]\)/);
  assert.doesNotMatch(viewer, /o\.material\.needsUpdate/);
});

const models = readFileSync(new URL('../public/builder3d/models.js', import.meta.url), 'utf8');

test('descargas GLB simultáneas del mismo activo se deduplican', () => {
  assert.match(models, /const inFlight = new Map\(\);/);
  assert.match(models, /let flight = inFlight\.get\(entry\.sha256\);/);
  assert.match(models, /if \(--flight\.refs === 0\) flight\.controller\.abort\(\);/);
});

test('clonar ventiladores no depende de seguir en la caché LRU', () => {
  assert.match(models, /clone: item => localFromGlb\(item\.parsed,/);
  assert.doesNotMatch(models, /Activo no cacheado para clonar/);
});

test('cerrar el visor libera la caché GLB y auto adapta con ventiladores', () => {
  assert.match(viewer, /disposeShared\(\); clearGlbCache\(\);/);
  assert.match(viewer, /animating \|\| pointers\.size \|\| continuous/);
});
