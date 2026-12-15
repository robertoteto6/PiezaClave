import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {JSDOM} from 'jsdom';
import * as core from '../public/real-catalog-core.js?v=3.25';

const markup = await readFile(new URL('../public/index.html', import.meta.url), 'utf8');

function initDom(context) {
  const dom = new JSDOM(markup, {url: 'https://configurador.test/#real-builder'});
  const names = ['document', 'location', 'history', 'navigator', 'localStorage', 'confirm'];
  const old = Object.fromEntries(names.map((key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  for (const key of names) Object.defineProperty(globalThis, key, {
    configurable: true, value: key === 'confirm' ? () => true : dom.window[key]
  });
  context.after(() => {
    for (const key of names) if (old[key]) Object.defineProperty(globalThis, key, old[key]); else delete globalThis[key];
    dom.window.close();
  });
  return dom;
}

async function waitFor(fn, timeout = 4000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    if (fn()) return;
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
  assert.fail('tiempo de espera agotado esperando la carga diferida');
}

test('enfocar la búsqueda no descarga el catálogo; sin categoría espera a dos caracteres', async (t) => {
  const dom = initDom(t);
  await import('../public/app.js?prefetch');
  const q = (selector) => document.querySelector(selector);
  assert.equal(core.isFullCatalogLoaded(), false, 'sin catálogo completo al arrancar');

  q('#real-search').focus();
  q('#real-brand').focus();
  q('#real-quick-search-input').focus();
  await new Promise((resolve) => setTimeout(resolve, 20));
  assert.equal(core.isFullCatalogLoaded(), false, 'enfocar no descarga todo');
  assert.equal(core.isChunkLoaded('gpu'), false, 'enfocar no carga chunks');

  const search = q('#real-search');
  search.value = 'r';
  search.dispatchEvent(new dom.window.Event('input', {bubbles: true}));
  await new Promise((resolve) => setTimeout(resolve, 20));
  assert.equal(core.isFullCatalogLoaded(), false, 'una letra todavía no descarga todo');
  assert.equal(core.isChunkLoaded('gpu'), false, 'una letra no carga chunks');

  const category = q('#real-category');
  category.value = 'gpu';
  category.dispatchEvent(new dom.window.Event('change', {bubbles: true}));
  await waitFor(() => core.isTypeLoaded('gpu') && core.isImagesLoaded('gpu'));
  assert.equal(core.isChunkLoaded('board'), false, 'solo se carga la categoría elegida');
  assert.equal(core.isChunkLoaded('psu'), false, 'solo se carga la categoría elegida');
  assert.equal(core.isFullCatalogLoaded(), false);

  const quick = q('#real-quick-search-input');
  quick.value = 'rt';
  quick.dispatchEvent(new dom.window.Event('input', {bubbles: true}));
  await waitFor(() => core.isFullCatalogLoaded());
});
