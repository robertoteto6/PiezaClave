import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

// Regresiones de la iteración profunda por zonas (preview, PR #341).
const components = await readFile(new URL('../public/builder3d/components.js', import.meta.url), 'utf8');
const viewer = await readFile(new URL('../public/builder3d/viewer.js', import.meta.url), 'utf8');

test('las fábricas reciben (params, layout, model, detail): el nivel bajo aplica', () => {
  for (const name of ['makeCase', 'makeBoard', 'makeCpu', 'makeGpu', 'makeRam',
    'makeCooler', 'makePsu', 'makeStorage']) {
    assert.match(components, new RegExp(`function ${name}\\(params, L, model, detail\\)`), name);
  }
  assert.match(components, /FACTORIES\[params\.type\]\(params, layout, model, detail\)/);
});

test('aletas instanciadas: una pila es un draw call, no uno por aleta', () => {
  assert.match(components, /new THREE\.InstancedMesh/);
  assert.match(components, /mesh\.setMatrixAt\(i, matrix\)/);
});

test('rejilla perforada legible y ventiladores visibles tras ella', () => {
  // NS028: alma mas fina de malla (.45) y tesela de 52 mm (ciclo96).
  assert.match(components, /alphaTest: \.45/);
  assert.match(components, /wMm \/ 52/);
  assert.match(components, /bladeTone/);
});

test('cubrefuente con logo real y ventana de fuente documentada', () => {
  assert.match(components, /logo-wordmark\.svg\?v=real2/);
  assert.match(components, /model\?\.parts\?\.psu/);
  assert.doesNotMatch(components, /PIEZA.*CLAVE.*fillText/);
});

test('cambiar la calidad reconstruye geometría y cableado', () => {
  assert.match(viewer, /detailLevel\(\) !== previousDetail/);
  assert.match(viewer, /nextCables = makeCables\(layout, model, detailLevel\(\), buildOptions\)/);
});
