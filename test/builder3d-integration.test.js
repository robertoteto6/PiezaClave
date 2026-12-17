// NS012: aislamiento completo del visor. La integración con la web
// principal queda extraída en docs/builder3d/INTEGRATION-PATCH.md; estas
// pruebas verifican el laboratorio independiente y la interfaz pública.
// Las aserciones de integración futura están documentadas en ese parche.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {spawn} from 'node:child_process';

const read = path => readFile(new URL('../' + path, import.meta.url), 'utf8');

test('la web principal no carga el visor (aislamiento NS012)', async () => {
  const [app, index, style] = await Promise.all([
    read('public/app.js'), read('public/index.html'), read('public/style.css'),
  ]);
  assert.doesNotMatch(app, /builder3d/, 'app.js sin hooks 3D');
  assert.doesNotMatch(index, /builder3d/, 'index.html sin panel 3D');
  assert.doesNotMatch(style, /builder3d/, 'style.css sin estilos del visor');
});

test('interfaz pública versionada e integración de referencia conservadas', async () => {
  const [api, integration, css] = await Promise.all([
    read('public/builder3d/api.js'), read('public/builder3d/integration.js'),
    read('public/builder3d/builder3d.css'),
  ]);
  assert.match(api, /BUILDER3D_API_VERSION = '1\.2\.0'/);
  for (const name of ['createViewer', 'selectionToModel', 'setupBuilder3d', 'publicationGate', 'compileOfficialRegistry', 'compileCommercialRegistry']) {
    assert.ok(api.includes(name), name);
  }
  assert.doesNotMatch(integration, /vendor-three/, 'Three.js diferido');
  assert.match(integration, /await import\('\.\/viewer\.js/, 'carga diferida del visor');
  assert.match(css, /\.builder3d-panel\{/, 'armazón del panel en builder3d.css');
});

test('laboratorio autónomo /builder3d/ sin la web principal', async () => {
  const lab = await read('public/builder3d/index.html');
  // NS014: la página monta Studio; el motor se carga solo ahí dentro.
  assert.match(lab, /await import\('\.\/studio\/studio\.js'\)/);
  const studio = await read('public/builder3d/studio/studio.js');
  assert.match(studio, /from '\.\.\/adapter\.js'/);
  assert.match(studio, /await import\('\.\.\/viewer\.js'\)/, 'NS022 motor diferido');
  assert.doesNotMatch(lab, /app\.js|style\.css/, 'sin dependencias de la home');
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

test('servidor propio del visor sirve el laboratorio sin server.mjs', async t => {
  const server = spawn(process.execPath,
    ['public/builder3d/dev-server.mjs', '0'], {stdio: ['ignore', 'pipe', 'inherit']});
  t.after(() => server.kill());
  const port = await new Promise(resolve => {
    server.stdout.on('data', d => {
      const m = String(d).match(/localhost:(\d+)/);
      if (m) resolve(Number(m[1]));
    });
  });
  const base = 'http://127.0.0.1:' + port;
  for (let i = 0; i < 50; i++) {
    try { if ((await fetch(base + '/builder3d/')).ok) break; } catch { /* arranque */ }
    await new Promise(r => setTimeout(r, 100));
  }
  for (const path of ['/builder3d/', '/builder3d/builder3d.css',
    '/builder3d/api.js', '/builder3d/adapter.js', '/builder3d/viewer.js',
    '/builder3d/models.js', '/builder3d/rights.js', '/builder3d/official.js',
    '/builder3d/studio/studio.js', '/builder3d/studio/catalog.js',
    '/builder3d/studio/state.js', '/builder3d/studio/studio.css']) {
    const response = await fetch(base + path);
    assert.equal(response.status, 200, path);
    await response.text();
  }
  const escape = await fetch(base + '/builder3d/../app.js');
  assert.notEqual(escape.status, 200, 'sin salir del laboratorio');
});
