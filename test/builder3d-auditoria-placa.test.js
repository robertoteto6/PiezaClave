import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Auditoría captura móvil 15/12: la «placa metálica» era la ventana de
// aletas plateada del backplate GPU quemada por la luz.
test('auditoría: backplate GPU oscuro, RAM opaca, encuadre y resolución móvil', () => {
  const components = readFileSync(new URL('../public/builder3d/components.js', import.meta.url), 'utf8');
  assert.match(components, /Backplate oscuro mate/);
  assert.doesNotMatch(components, /finStack\(g, \[height \* \.48, 5, len \* \.3\][\s\S]{0,120}M\.silver\(\)\)/);
  assert.match(components, /Sin etiqueta en el canto/);
  const viewer = readFileSync(new URL('../public/builder3d/viewer.js', import.meta.url), 'utf8');
  assert.match(viewer, /stage\.clientWidth < 600 \? \.9 : 1/);
  assert.match(viewer, /softwareGL \? \.5 : \.68/);
  assert.match(viewer, /camera\.aspect < 1 \? \.54 : \.46/);
});
