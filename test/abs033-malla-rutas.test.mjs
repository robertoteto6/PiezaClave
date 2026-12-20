import test from 'node:test';
import assert from 'node:assert/strict';
import {guidedTube} from '../public/builder3d/components.js';

test('la optimización conserva el vértice de un giro menor de dos grados', () => {
  const points=[[0,0,0],[20,0.01,0],[40,0,0]];
  const geometry=guidedTube(points,2,'alta');
  const radial=geometry.parameters.radialSegments, ringSize=radial+1;
  assert.equal(geometry.attributes.position.count,points.length*ringSize);
  const used=new Set(geometry.index.array);
  for(let i=ringSize;i<2*ringSize;i++) assert.ok(used.has(i),`anillo intermedio ${i}`);
  geometry.dispose();
});

test('el tramo recto conserva sus centros y reduce triángulos', () => {
  const points=Array.from({length:101},(_,i)=>[i*4,0,0]);
  const geometry=guidedTube(points,3,'alta');
  assert.equal(geometry.attributes.position.count,points.length*(geometry.parameters.radialSegments+1));
  assert.ok(geometry.index.count/3<200);
  geometry.dispose();
});
