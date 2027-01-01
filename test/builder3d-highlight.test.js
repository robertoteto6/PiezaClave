import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyMaterialHighlight, clearMaterialHighlight } from '../public/builder3d/highlight.js';

// Reproduce la estructura de three.js sin WebGL: objetos con material y
// traverse(). Las piezas comparten materiales entre muchas mallas.
function material(hex = 0x171b20, intensity = 1) {
  return {
    emissive: {
      value: hex,
      setHex(value) { this.value = value; },
      getHex() { return this.value; },
    },
    emissiveIntensity: intensity,
  };
}
function mesh(mat) { return { material: mat, children: [], traverse(fn) { fn(this); } }; }
function group(...children) {
  return { children, traverse(fn) { fn(this); for (const child of children) child.traverse(fn); } };
}

test('un material compartido se resalta una vez y se restaura exactamente', () => {
  const shared = material(0x171b20, 1);
  const piece = group(mesh(shared), mesh(shared), mesh(shared));
  const originals = applyMaterialHighlight(piece);
  assert.equal(originals.length, 1, 'deduplica por material, no por malla');
  assert.equal(shared.emissive.getHex(), 0x1d303d);
  assert.equal(shared.emissiveIntensity, .38);
  clearMaterialHighlight(originals);
  assert.equal(shared.emissive.getHex(), 0x171b20, 'vuelve al color original');
  assert.equal(shared.emissiveIntensity, 1, 'vuelve a la intensidad original');
});

test('materiales distintos y arrays de material se restauran todos', () => {
  const dark = material(0x232a31, .7);
  const silver = material(0x8d99a4, 1);
  const piece = group(mesh(dark), mesh([silver, dark]));
  const originals = applyMaterialHighlight(piece);
  assert.deepEqual(originals.map(([, color]) => color), [0x232a31, 0x8d99a4]);
  clearMaterialHighlight(originals);
  assert.equal(dark.emissive.getHex(), 0x232a31);
  assert.equal(dark.emissiveIntensity, .7);
  assert.equal(silver.emissive.getHex(), 0x8d99a4);
});

test('ciclos repetidos no acumulan tinte (bug de selección anterior)', () => {
  const shared = material();
  const piece = group(mesh(shared), mesh(shared));
  for (let cycle = 0; cycle < 4; cycle++) {
    const originals = applyMaterialHighlight(piece);
    clearMaterialHighlight(originals);
    assert.equal(shared.emissive.getHex(), 0x171b20, 'ciclo ' + cycle);
    assert.equal(shared.emissiveIntensity, 1, 'ciclo ' + cycle);
  }
});

test('materiales sin emisivo y listas vacías no rompen', () => {
  const basic = { color: 0x232a31 };
  const piece = group(mesh(basic), mesh(null));
  assert.deepEqual(applyMaterialHighlight(piece), []);
  assert.doesNotThrow(() => clearMaterialHighlight([]));
  assert.doesNotThrow(() => clearMaterialHighlight(undefined));
});
