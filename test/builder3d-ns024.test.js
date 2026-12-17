// NS024 · Safe Recovery & Mobile Integration (ABS-013 C0–C5).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mobileShellEnabled, budgetSummary } from '../public/builder3d/studio/mobile-shell.js';
import {
  dprForBudget, frameWindowStats, createFramePolicy, createAssetCache,
  PIXEL_BUDGET_ACTIVE,
} from '../public/builder3d/studio/frame-policy.js';

const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('C0 bandera reversible: escritorio por defecto, ?mobile manda', () => {
  assert.equal(mobileShellEnabled(''), false);
  assert.equal(mobileShellEnabled('?mobile=1'), true);
  assert.equal(mobileShellEnabled('?mobile=0', { getItem: () => '1' }), false);
  assert.equal(mobileShellEnabled('', { getItem: () => '1' }), true);
  const index = read('public/builder3d/index.html');
  assert.match(index, /mountStudio/);
  assert.match(index, /mobileShellEnabled/);
});

test('C1 una escena/un almacén: shell sin segundo motor ni RAF propio', () => {
  const shell = read('public/builder3d/studio/mobile-shell.js');
  assert.equal((shell.match(/createViewer\(/g) ?? []).length, 1);
  assert.equal((shell.match(/createStudioState\(/g) ?? []).length, 1);
  assert.doesNotMatch(shell, /requestAnimationFrame/);
  assert.doesNotMatch(shell, /\._internals/);
  // Sin la siembra estacionaria del prototipo: la corrección vive
  // en el motor (C3), no duplicada en el shell.
  assert.doesNotMatch(shell, /dispatchEvent\(new PointerEvent\('pointermove'/);
});

test('C2 controles >=44, safe-area, dvh e input 16px en CSS acotado', () => {
  const css = read('public/builder3d/studio/mobile.css');
  assert.match(css, /min-width:44px;min-height:44px/);
  assert.match(css, /env\(safe-area-inset-top\)/);
  assert.match(css, /100dvh/);
  assert.match(css, /font-size:16px/);
  assert.doesNotMatch(css, /^\*\{/m); // sin reglas globales
});

test('C3 lastPinch/lastCentroid se inicializan en pointerdown', () => {
  const viewer = read('public/builder3d/viewer.js');
  assert.match(viewer, /NS024 C3/);
  assert.match(viewer, /lastPinch = Math\.hypot\(a\.x - b\.x, a\.y - b\.y\)/);
  assert.match(viewer, /lastCentroid = \{ x: \(a\.x \+ b\.x\) \/ 2/);
  assert.doesNotMatch(viewer, /if \(pointers\.size === 2\) \{ lastPinch = 0/);
  assert.match(viewer, /Tres contactos: congelar/);
  assert.match(viewer, /zoomStep, panStep/);
});

test('C4 paridad: escritorio alcanzable y funciones preservadas', () => {
  const shell = read('public/builder3d/studio/mobile-shell.js');
  for (const word of ['Biblioteca', 'plantillas', 'fotografía', 'A/B', 'cableado avanzado'])
    assert.match(shell, new RegExp(word));
  assert.match(shell, /exportBuildJson/);
  assert.match(shell, /aria-live="polite"/);
});

test('BudgetSelector: missing explícito, sin sumar divisas', () => {
  assert.deepEqual(budgetSummary([{ price: 10 }, { price: null }, null]),
    { pieces: 2, missing: 1, total: 10, currency: 'EUR', mixedCurrencies: false });
  const mixed = budgetSummary([{ price: 10, currency: 'EUR' }, { price: 5, currency: 'GBP' }]);
  assert.equal(mixed.total, null);
  assert.equal(mixed.mixedCurrencies, true);
});

test('C5 FramePolicy: presupuesto DPR y bajada tras dos ventanas malas', () => {
  const dpr = dprForBudget(390, 844);
  assert.ok(390 * 844 * dpr * dpr <= PIXEL_BUDGET_ACTIVE + 1);
  const stats = frameWindowStats([8, 8, 8, 30]);
  assert.ok(stats.medianFps > 100 && stats.p1Fps < 40);
  const policy = createFramePolicy();
  const bad = Array(60).fill(30);
  assert.equal(policy.observe(bad, { now: 0 }).action, 'none');
  const down = policy.observe(bad, { now: 1000 });
  assert.equal(down.action, 'scale');
  assert.equal(down.scale, .9);
  // Manual y gesto nunca se tocan.
  assert.equal(createFramePolicy({ manual: true }).observe(bad).reason, 'manual');
  assert.equal(policy.observe(bad, { gesturing: true }).reason, 'gesto');
});

test('C5 caché LRU: solo expulsa referencias a cero', () => {
  const cache = createAssetCache({ budgetBytes: 100 });
  cache.acquire('a', 60); cache.release('a');
  cache.acquire('b', 60); // fijada
  assert.deepEqual(cache.evict(), ['a']);
  assert.equal(cache.stats().pinned, 1);
});

test('api 1.3.0 reexporta helpers y shell por la fachada', () => {
  const api = read('public/builder3d/api.js');
  assert.match(api, /BUILDER3D_API_VERSION = '1\.3\.0'/);
  for (const name of ['mountMobileShell', 'createStudioState', 'assessCandidate', 'createFramePolicy'])
    assert.match(api, new RegExp(name));
});
