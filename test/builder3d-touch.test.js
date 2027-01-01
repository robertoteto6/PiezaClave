// Gestos táctiles móvil: el scroll de la página no debe quedarse el
// arrastre sobre el canvas (pan-y disparaba pointercancel y cortaba el
// movimiento 3D). Captura solo dentro del escenario; fuera, scroll libre.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../public/builder3d/builder3d.css', import.meta.url), 'utf8');
const viewer = readFileSync(new URL('../public/builder3d/viewer.js', import.meta.url), 'utf8');

test('móvil: escenario y canvas con touch-action none, sin pan-y', () => {
  assert.doesNotMatch(css, /touch-action\s*:\s*pan-y/);
  assert.match(css, /\.b3d-stage canvas\{[^}]*touch-action:none/);
  const mobile = css.slice(css.indexOf('Mobile 2.0'));
  assert.match(mobile, /\.b3d-stage\{[^}]*touch-action:none/);
  assert.match(mobile, /overscroll-behavior:contain/);
});

test('Safari iOS: touchmove no pasivo bloquea scroll/zoom solo con dedos en el visor', () => {
  assert.match(viewer, /addEventListener\('touchmove', event => \{\s*\n\s*if \(pointers\.size\) event\.preventDefault\(\);\s*\n\s*\}, \{ passive: false, signal \}\)/);
  assert.match(viewer, /'gesturestart', 'gesturechange'/);
});

test('pointer capture segura y liberada al terminar el gesto', () => {
  assert.match(viewer, /try \{ stage\.setPointerCapture\(event\.pointerId\); \} catch/);
  assert.match(viewer, /try \{ stage\.releasePointerCapture\(event\.pointerId\); \} catch/);
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
    assert.match(viewer, new RegExp(`addEventListener\\('${type}', endPointer`));
});

test('pellizco: segundo dedo reinicia la línea base sin salto', () => {
  assert.match(viewer, /if \(pointers\.size === 2\) \{ lastPinch = 0; lastCentroid = null; \}/);
});
