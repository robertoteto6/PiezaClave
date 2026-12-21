import {test} from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {trackCardFocus} from '../public/card-focus.js';

const markup = `<button id="fuera"></button><dialog><button id="cerrar"></button></dialog><div id="grid"></div>`;
const cards = `<article class="real-card" data-part-id="a"><button class="trial-open"></button></article>
  <article class="real-card" data-part-id="b"><button class="trial-open"></button><button data-price-action="b"></button></article>`;

test('el foco vuelve al mismo control de la misma pieza tras repintar, sin robárselo a otro elemento', t => {
  const dom = new JSDOM(markup);
  globalThis.document = dom.window.document;
  t.after(() => {
    delete globalThis.document;
    dom.window.close();
  });
  const q = s => document.querySelector(s);
  const grid = q('#grid'), dialog = q('dialog');
  const close = () => {dialog.removeAttribute('open'); dialog.dispatchEvent(new dom.window.Event('close'));};
  const {restore} = trackCardFocus([grid]);
  const opener = () => grid.querySelector('[data-part-id="b"] [data-price-action]');

  grid.innerHTML = cards;
  opener().focus();
  dialog.setAttribute('open', '');
  q('#cerrar').focus();
  grid.innerHTML = cards;
  restore();
  assert.equal(document.activeElement, q('#cerrar'), 'con el diálogo abierto no se mueve el foco');
  close();
  assert.equal(document.activeElement, opener(), 'vuelve al botón repintado');

  // Safari: el clic no enfoca el botón, pero sigue siendo el origen.
  opener().blur();
  grid.querySelector('.trial-open').click();
  grid.innerHTML = cards;
  close();
  assert.equal(document.activeElement, grid.querySelector('[data-part-id="a"] .trial-open'));

  q('#fuera').focus();
  grid.innerHTML = cards;
  close();
  assert.equal(document.activeElement, q('#fuera'), 'respeta el foco de otro elemento');
  q('#fuera').blur();
  close();
  assert.equal(document.activeElement, document.body, 'sin origen en una tarjeta no hace nada');
});
