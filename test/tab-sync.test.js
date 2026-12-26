import test from 'node:test';
import assert from 'node:assert/strict';
import {loadFullCatalog, serializeRealBuildCode} from '../public/real-catalog-core.js?v=3.49';
import {syncTabs} from '../public/tab-sync.js';
import {fixedBuilds} from './fixtures/fixed-builds.js';

// Una pestaña con su copia en memoria; `store` es el navegador, común a todas.
async function tab(t, {busy = false, stored, chosen = fixedBuilds.am5} = {}) {
  await loadFullCatalog({withImages: false});
  const store = new Map([['build', JSON.stringify(fixedBuilds.am5)]]),
    before = {};
  for (const [name, value] of Object.entries({
    localStorage: {getItem: key => store.get(key) ?? null},
    window: new globalThis.EventTarget(),
    document: new globalThis.EventTarget()
  })) {
    before[name] = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, {value, configurable: true, writable: true});
  }
  t.after(() => {
    for (const [name, old] of Object.entries(before)) old ? Object.defineProperty(globalThis, name, old) : delete globalThis[name];
  });
  const state = {chosen, saved: [], busy};
  const check = syncTabs({
    stored,
    buildKey: 'build',
    savedKey: 'saved',
    getChosen: () => state.chosen,
    setSelection: next => (state.chosen = next),
    isBusy: () => state.busy,
    savedBuilds: {getSaved: () => state.saved, replaceSaved: list => (state.saved = list)}
  });
  return {store, state, check};
}

test('una pestaña recoge las piezas y los montajes guardados en otra', async t => {
  const {store, state, check} = await tab(t);
  const saved = [{name: 'Desde la otra', code: serializeRealBuildCode(fixedBuilds.am4)}];
  store.set('build', JSON.stringify({...fixedBuilds.am5, cooler: 'arctic-freezer36-co'}));
  store.set('saved', JSON.stringify(saved));
  await check();
  assert.equal(state.chosen.cooler, 'arctic-freezer36-co');
  assert.deepEqual(state.saved, saved);
});

test('sin cambios en el navegador manda lo que hay en pantalla', async t => {
  // Como cuando no queda sitio para guardar.
  const {state, check} = await tab(t);
  state.chosen = fixedBuilds.am4;
  await check();
  assert.equal(state.chosen, fixedBuilds.am4);
});

test('mientras se prueba una mejora espera, y después recoge el cambio', async t => {
  const {store, state, check} = await tab(t, {busy: true});
  store.set('build', JSON.stringify(fixedBuilds.am4));
  await check();
  assert.equal(state.chosen, fixedBuilds.am5);
  state.busy = false;
  await check();
  assert.deepEqual(state.chosen, fixedBuilds.am4);
});

test('lo que no es un montaje no cambia nada', async t => {
  const {store, state, check} = await tab(t);
  store.set('build', '{roto');
  store.set('saved', 'null');
  await check();
  assert.equal(state.chosen, fixedBuilds.am5);
  assert.deepEqual(state.saved, []);
});

test('recoge también lo que cambió mientras se cargaba el módulo', async t => {
  const {state} = await tab(t, {chosen: fixedBuilds.am4, stored: {build: JSON.stringify(fixedBuilds.am4), saved: null}});
  await new Promise(resolve => setTimeout(resolve));
  assert.deepEqual(state.chosen, fixedBuilds.am5);
});
