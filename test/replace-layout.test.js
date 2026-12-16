import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const css = await readFile(new URL('../public/style.css', import.meta.url), 'utf8');

test('la columna de comparar no puede dejar sin sitio al nombre de la pieza actual', () => {
  const block = css.match(/@container real-browser \(min-width:38rem\)\{([\s\S]+?)\n\}/)?.[1];
  assert.ok(block, 'regla de contenedor de .real-browser');
  const columns = block.match(/\.real-replace-current\{grid-template-columns:([^;]+);/)?.[1];
  assert.ok(columns, 'columnas de .real-replace-current en escritorio');
  assert.doesNotMatch(columns, /(^|\s)max-content(\s|;|$)/, 'la columna de comparar no usa max-content sin límite');
  assert.match(columns, /minmax\(0,1fr\) minmax\(0,/, 'la pieza actual conserva su columna flexible y la de comparar tiene tope');
});

test('la nota de restricción de comparar puede envolverse dentro de su columna', () => {
  const rule = css.match(/#real-replace-compare-note\{([^}]+)\}/)?.[1];
  assert.ok(rule, 'regla para #real-replace-compare-note');
  assert.match(rule, /min-width:0/, 'la nota puede encogerse');
  assert.match(rule, /overflow-wrap:anywhere/, 'la nota envuelve su texto');
});
