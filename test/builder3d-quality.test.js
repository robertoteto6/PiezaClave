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
  assert.equal(initialAutoQuality({ software: true }), 'media');
  assert.equal(initialAutoQuality({ cores: 4 }), 'media');
});

test('visor: caché de sombras, ensamblaje y niveles en la UI', () => {
  const viewer = readFileSync(new URL('../public/builder3d/viewer.js', import.meta.url), 'utf8');
  assert.match(viewer, /shadowMap\.autoUpdate = false/);
  assert.match(viewer, /playAssembly/);
  assert.match(viewer, /\['ultra', 'Ultra'\]/);
  assert.match(viewer, /nextAutoQuality/);
  const index = readFileSync(new URL('../public/builder3d/index.html', import.meta.url), 'utf8');
  for (const preset of ['compacto', 'premium', 'movil']) assert.match(index, new RegExp(preset));
  assert.match(index, /no configuraciones comerciales certificadas/);
});
