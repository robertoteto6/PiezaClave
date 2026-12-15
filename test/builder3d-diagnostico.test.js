// NS008: diagnóstico por componente GLB/procedural.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  assetDiagnostic, classifyGlbFallback, componentDiagnostic,
  glbEntryFor, requestedGlbAssets,
} from '../public/builder3d/models.js';

test('activo diagnosticado con id, versión, LOD, SHA y origen', () => {
  const [gpu] = requestedGlbAssets('ejemplo-gpu-249-glb', 0);
  assert.equal(gpu.assetId, 'gpu_2fan-249__grafito');
  assert.equal(gpu.version, '1.1');
  assert.equal(gpu.lod, 0);
  assert.match(gpu.sha256, /^[0-9a-f]{64}$/);
  assert.match(gpu.sourceCommit, /^[0-9a-f]{40}$/);
  const [lod1] = requestedGlbAssets('ejemplo-gpu-249-glb', 1);
  assert.equal(lod1.lod, 1);
  assert.notEqual(lod1.assetId, gpu.assetId);
});

test('estados: GLB, pendiente, fallback y sin registro', () => {
  const requested = requestedGlbAssets('ejemplo-ram-lpx-glb', 1);
  assert.ok(requested.length, 'PCM-016 RAM registrada');
  const pending = componentDiagnostic({ type: 'ram', partId: 'ejemplo-ram-lpx-glb',
    requestedAssets: requested, requestedLod: 1, pending: true });
  assert.equal(pending.state, 'procedural-pending-glb');
  assert.equal(pending.assetId, requested[0].assetId);

  const fallback = componentDiagnostic({ type: 'ram', partId: 'ejemplo-ram-lpx-glb',
    requestedAssets: requested, requestedLod: 1,
    fallbackReason: 'Respuesta GLB inválida' });
  assert.equal(fallback.state, 'procedural-fallback');
  assert.equal(fallback.fallback.code, 'asset-not-published');

  const glb = componentDiagnostic({ type: 'gpu', rendered: 'glb',
    assets: requestedGlbAssets('ejemplo-gpu-330-glb', 0),
    fallbackReason: 'Respuesta GLB inválida' });
  assert.equal(glb.state, 'glb');
  assert.equal(glb.fallback, null);
  assert.equal(glb.lod, 0);

  const none = componentDiagnostic({ type: 'gpu', partId: 'sin-registro' });
  assert.equal(none.state, 'procedural-no-glb-registered');
  assert.equal(glbEntryFor('sin-registro'), null);
});

test('clasificación de motivos de fallback', () => {
  assert.equal(classifyGlbFallback('SHA-256 no coincide').code, 'asset-integrity');
  assert.equal(classifyGlbFallback('Ventiladores GPU incompatibles').code, 'adapter-incompatible');
  assert.equal(classifyGlbFallback('abortado').code, 'load-cancelled');
  assert.equal(classifyGlbFallback(''), null);
  assert.equal(assetDiagnostic(null), null);
});

test('visor expone components y línea de diagnóstico en modo debug', () => {
  const viewer = readFileSync(new URL('../public/builder3d/viewer.js', import.meta.url), 'utf8');
  assert.match(viewer, /components: componentDiagnostics\(\)/);
  assert.match(viewer, /Diagnóstico: ' \+ d\.state/);
  assert.match(viewer, /glbPending\.add\(type\)/);
  assert.match(viewer, /glbPending\.delete\(type\)/);
});
