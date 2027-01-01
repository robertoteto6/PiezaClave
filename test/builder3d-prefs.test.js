import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  prefsFromSearch, partFromSearch, shareParams,
  QUALITY_VALUES, CABLE_VALUES, VIEW_VALUES,
} from '../public/builder3d/prefs.js';

// El enlace compartido es estado real del visor: debe reproducirse igual y
// nunca aceptar valores que no existan en la interfaz.
test('prefsFromSearch: aplica solo valores conocidos y conserva la base', () => {
  assert.deepEqual(prefsFromSearch('', { quality: 'alta' }), { quality: 'alta' });
  const prefs = prefsFromSearch(
    '?calidad=ultra&cableado=premium&vista=rear&explosionada=40&etiquetas=1&medidas=0&rgb=true&cristal=0&giro=1',
    { quality: 'baja', labels: false, glass: true });
  assert.equal(prefs.quality, 'ultra');
  assert.equal(prefs.cableMode, 'premium');
  assert.equal(prefs.view, 'rear');
  assert.equal(prefs.exploded, .4);
  assert.equal(prefs.labels, true);
  assert.equal(prefs.measures, false);
  assert.equal(prefs.rgb, true);
  assert.equal(prefs.glass, false);
  assert.equal(prefs.autoRotate, true);
});

test('prefsFromSearch: ignora valores desconocidos, vacíos o manipulados', () => {
  const prefs = prefsFromSearch('?calidad=inventada&cableado=oro&vista=orbital&etiquetas=quizá&giro=');
  assert.deepEqual(prefs, {});
  assert.equal(prefsFromSearch('?explosionada=140').exploded, 1);
  assert.equal(prefsFromSearch('?explosionada=-30').exploded, 0);
  assert.equal(prefsFromSearch('?explosionada=texto').exploded, undefined);
  for (const value of QUALITY_VALUES) assert.equal(prefsFromSearch('?calidad=' + value).quality, value);
  for (const value of CABLE_VALUES) assert.equal(prefsFromSearch('?cableado=' + value).cableMode, value);
  for (const value of VIEW_VALUES) assert.equal(prefsFromSearch('?vista=' + value).view, value);
});

test('partFromSearch: solo categorías reales del visor', () => {
  assert.equal(partFromSearch('?pieza=gpu'), 'gpu');
  assert.equal(partFromSearch('?pieza=cooler'), 'cooler');
  assert.equal(partFromSearch('?pieza=inesperada'), null);
  assert.equal(partFromSearch('?pieza=GPU'), null);
  assert.equal(partFromSearch(''), null);
});

test('el enlace copiado reproduce el estado al abrirlo', () => {
  const state = {
    quality: 'media', cableMode: 'hidden', view: 'side', exploded: .4,
    labels: true, measures: true, rgb: false, glass: false, autoRotate: true,
    part: 'ram',
  };
  const params = shareParams(state);
  const search = '?' + new URLSearchParams(params).toString();
  const prefs = prefsFromSearch(search);
  assert.equal(prefs.quality, state.quality);
  assert.equal(prefs.cableMode, state.cableMode);
  assert.equal(prefs.view, state.view);
  assert.equal(prefs.exploded, state.exploded);
  assert.equal(prefs.labels, true);
  assert.equal(prefs.measures, true);
  assert.equal(prefs.rgb, false);
  assert.equal(prefs.glass, false);
  assert.equal(prefs.autoRotate, true);
  assert.equal(partFromSearch(search), 'ram');
});

test('shareParams: sin pieza no inventa una y acota la separación', () => {
  const params = shareParams({ exploded: 4 });
  assert.equal('pieza' in params, false);
  assert.equal(params.explosionada, '100');
  assert.equal(shareParams().calidad, 'auto');
  assert.equal(shareParams().cableado, 'standard');
});
