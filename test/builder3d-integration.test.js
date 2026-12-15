import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const read = path => readFile(new URL('../' + path, import.meta.url), 'utf8');

test('el configurador no carga Three.js hasta abrir la vista 3D', async () => {
  const [app, integration, index] = await Promise.all([
    read('public/app.js'), read('public/builder3d/integration.js'), read('public/index.html'),
  ]);
  assert.doesNotMatch(app, /vendor-three|from '\.\/builder3d\/viewer/);
  assert.doesNotMatch(integration, /vendor-three/);
  assert.match(integration, /await import\('\.\/viewer\.js\?v=3\.24'\)/, 'carga diferida del visor');
  assert.doesNotMatch(index, /builder3d\/viewer|vendor-three/, 'sin precarga 3D en la home');
  assert.match(index, /id="builder3d-open"/);
  assert.match(index, /id="builder3d-tab-3d"/, 'pestaña móvil Vista 3D');
});

test('sincronización por el único punto de cambio, sin estado paralelo', async () => {
  const [app, integration] = await Promise.all([
    read('public/app.js'), read('public/builder3d/integration.js'),
  ]);
  assert.match(app, /builder3d\?\.notify\(\)/, 'notify dentro de setSelection');
  assert.equal((app.match(/builder3d\?\.notify\(\)/g) ?? []).length, 1, 'un solo enganche');
  assert.match(app, /getSelection:\(\)=>chosen/, 'lee la selección real');
  assert.doesNotMatch(integration, /localStorage\.setItem\([^,]*selection/i, 'no persiste selección paralela');
});

test('pan con botón derecho usa buttons, no button (bug Fase 1)', async () => {
  const viewer = await read('public/builder3d/viewer.js');
  assert.match(viewer, /event\.buttons & 2/);
  assert.doesNotMatch(viewer, /event\.button === 2\) \{ pan/);
});

test('destroy libera renderer, observers y listeners', async () => {
  const viewer = await read('public/builder3d/viewer.js');
  for (const token of ['abort.abort()', 'resizeObserver.disconnect()',
    'intersectionObserver.disconnect()', 'renderer.dispose()',
    'renderer.forceContextLoss', 'disposeShared()', 'cancelAnimationFrame']) {
    assert.ok(viewer.includes(token), token);
  }
});

test('el servidor sirve los módulos del visor', async t => {
  const {server} = await import('../server.mjs');
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  const base = 'http://127.0.0.1:' + server.address().port;
  for (const path of ['/builder3d/', '/builder3d/builder3d.css',
    '/builder3d/integration.js', '/builder3d/adapter.js', '/builder3d/viewer.js',
    '/builder3d/components.js', '/builder3d/models.js', '/builder3d/glb-parse.js',
    '/builder3d/highlight.js', '/builder3d/prefs.js', '/builder3d/vendor-three.module.min.js']) {
    const response = await fetch(base + path);
    assert.equal(response.status, 200, path);
    await response.text();
  }
});
