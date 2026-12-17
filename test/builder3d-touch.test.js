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

test('pellizco NS024 C3: línea base inicializada en el pointerdown', () => {
  // NS023 la ponía a cero y el primer pointermove convertía un pan
  // paralelo en zoom (ABS-013). Ahora se siembra con ambas
  // posiciones en el mismo evento; tres contactos congelan.
  assert.doesNotMatch(viewer, /if \(pointers\.size === 2\) \{ lastPinch = 0/);
  assert.match(viewer, /lastPinch = Math\.hypot\(a\.x - b\.x, a\.y - b\.y\)/);
  assert.match(viewer, /lastCentroid = \{ x: \(a\.x \+ b\.x\) \/ 2/);
});
