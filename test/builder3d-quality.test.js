import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  QUALITY_LEVELS, lodForQuality, nextAutoQuality, initialAutoQuality,
} from '../public/builder3d/models.js';

// Night Shift 004: calidad ULTRA/ALTA/MEDIA/BAJA + auto con histéresis.
test('calidad: niveles y LOD por nivel', () => {
  assert.deepEqual([...QUALITY_LEVELS], ['ultra', 'alta', 'media', 'baja']);
  assert.equal(lodForQuality('ultra'), 0);
  assert.equal(lodForQuality('alta'), 0);
  assert.equal(lodForQuality('media'), 1);
  assert.equal(lodForQuality('baja'), 1);
  // La distancia degrada en auto, nunca mejora sobre el nivel elegido.
  assert.equal(lodForQuality('auto', { distanceM: 2 }), 1);
  assert.equal(lodForQuality('ultra', { distanceM: 2 }), 0);
});

test('auto: histéresis sin oscilación y saltos de un nivel', () => {
  assert.equal(nextAutoQuality('alta', 40), 'alta');
  assert.equal(nextAutoQuality('alta', 20), 'media');
  assert.equal(nextAutoQuality('media', 20), 'baja');
  assert.equal(nextAutoQuality('baja', 10), 'baja');
  assert.equal(nextAutoQuality('media', 60), 'alta');
  assert.equal(nextAutoQuality('alta', 60), 'ultra');
  assert.equal(nextAutoQuality('ultra', 60), 'ultra');
  assert.equal(nextAutoQuality('alta', 0), 'alta');
  // En móvil/software el techo es alta (sin ultra).
  assert.equal(nextAutoQuality('alta', 60, { mobile: true }), 'alta');
  assert.equal(nextAutoQuality('alta', 60, { software: true }), 'alta');
});

test('auto: nivel inicial según dispositivo', () => {
  assert.equal(initialAutoQuality({}), 'alta');
  assert.equal(initialAutoQuality({ mobile: true }), 'media');
  assert.equal(initialAutoQuality({ software: true }), 'baja'); // NS022: WebGL software arranca en baja
  assert.equal(initialAutoQuality({ cores: 4 }), 'media');
});

test('visor: caché de sombras, ensamblaje y niveles en la UI', () => {
  const viewer = readFileSync(new URL('../public/builder3d/viewer.js', import.meta.url), 'utf8');
  assert.match(viewer, /shadowMap\.autoUpdate = false/);
  assert.match(viewer, /playAssembly/);
  assert.match(viewer, /\['ultra', 'Ultra'\]/);
  assert.match(viewer, /nextAutoQuality/);
  // NS014: las plantillas viven en studio/catalog.js (index.html solo monta Studio).
  const catalog = readFileSync(new URL('../public/builder3d/studio/catalog.js', import.meta.url), 'utf8');
  for (const preset of ['compacto', 'premium', 'movil']) assert.match(catalog, new RegExp(preset));
  assert.match(catalog, /comerciales certificadas/);
});

test('visor: enlace compartido real, resaltado por material y etiquetas sin trabajo por fotograma', () => {
  const viewer = readFileSync(new URL('../public/builder3d/viewer.js', import.meta.url), 'utf8');
  // NS030/NS014: heredados calidad/cableado se leen al abrir y el
  // botón copia el enlace completo que aporta el anfitrión.
  assert.match(viewer, /prefsFromSearch\(location\.search\)/);
  assert.match(viewer, /options\.onShareUrl\?\.\(\)/);
  const state = readFileSync(new URL('../public/builder3d/studio/state.js', import.meta.url), 'utf8');
  assert.match(state, /export function shareHref\(/);
  assert.match(state, /export function stateFromShareHref\(/);
  // El resaltado se guarda por material (no por malla) y se restaura entero.
  assert.match(viewer, /seen\.has\(material\)/);
  assert.match(viewer, /highlighted\.push\(\{ material,/);
  assert.match(viewer, /function clearHighlight\(\)/);
  assert.doesNotMatch(viewer, /oldEmissive/);
  // Etiquetas solo tras render real (dirty/animating/continuous).
  assert.match(viewer, /\(dirty \|\| animating \|\| continuous\) && !idleSpin/);
});
