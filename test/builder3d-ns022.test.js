// NS022 rendimiento: arranque progresivo y render bajo demanda.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { initialAutoQuality, yieldToMain } from '../public/builder3d/models.js';
const viewer = readFileSync(new URL('../public/builder3d/viewer.js', import.meta.url), 'utf8');
const studio = readFileSync(new URL('../public/builder3d/studio/studio.js', import.meta.url), 'utf8');
test('software WebGL arranca en baja, móvil GPU en media, escritorio en alta', () => {
  assert.equal(initialAutoQuality({ software: true }), 'baja');
  assert.equal(initialAutoQuality({ mobile: true }), 'media');
  assert.equal(initialAutoQuality({}), 'alta');
});
test('yieldToMain cede el hilo', async () => { await yieldToMain(); });
test('motor diferido tras primer pintado y sin render continuo en software', () => {
  assert.match(studio, /await import\('\.\.\/viewer\.js'\)/);
  assert.doesNotMatch(studio, /^import \{ createViewer \}/m);
  assert.match(viewer, /!softwareGL && \(spinning \|\| rgbAnimated\)/);
  assert.match(viewer, /antialias: !softwareProbe/);
  assert.match(viewer, /loadThrottle/);
  assert.match(viewer, /placeholder: true/);
});
