import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {server} from '../server.mjs';

const root = new URL('../', import.meta.url);
const read = (path) => readFile(new URL(path, root), 'utf8');
const site = 'https://piezaclavepc.es';

test('la portada lleva metadatos de búsqueda y datos estructurados válidos', async () => {
  const markup = await read('public/index.html');
  const description = markup.match(/<meta name="description" content="([^"]+)">/)?.[1];
  assert.ok(description, 'meta description');
  assert.ok(description.length >= 120 && description.length <= 160, 'descripción entre 120 y 160 caracteres');
  assert.ok(markup.includes(`<link rel="canonical" href="${site}/">`), 'canonical');
  assert.ok(markup.includes('<meta property="og:title"'), 'Open Graph');
  assert.ok(markup.includes('<meta name="twitter:card" content="summary">'), 'Twitter Card');
  const jsonLd = JSON.parse(markup.match(/<script type="application\/ld\+json">([\s\S]+?)<\/script>/)?.[1] ?? 'null');
  assert.equal(jsonLd['@type'], 'WebApplication');
  assert.equal(jsonLd.name, 'PiezaClave');
  assert.equal(jsonLd.url, site + '/');
  assert.equal(jsonLd.inLanguage, 'es');
});

test('la portada lleva el snippet de Google Tag Manager con el contenedor del sitio', async () => {
  const markup = await read('public/index.html');
  assert.ok(markup.includes("'GTM-MR9J3LQ8'"), 'ID del contenedor en el script de head');
  assert.ok(markup.includes('https://www.googletagmanager.com/gtm.js?id='), 'script gtm.js');
  assert.ok(markup.includes('<noscript><iframe src="https://www.googletagmanager.com/ns.html?id=GTM-MR9J3LQ8"'), 'noscript tras <body>');
  assert.ok(markup.indexOf('googletagmanager') < markup.indexOf('<meta name="theme-color"'), 'GTM antes de los metadatos SEO');
});

test('la portada lleva el script de Google AdSense con el ID de editor del sitio', async () => {
  const markup = await read('public/index.html');
  assert.ok(markup.includes('https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-4781312631766864'), 'script adsbygoogle');
  assert.ok(markup.includes('crossorigin="anonymous"'), 'crossorigin');
});

test('la portada enlaza el favicon como archivo real', async () => {
  const markup = await read('public/index.html');
  assert.ok(markup.includes('<link rel="icon" type="image/svg+xml" href="/favicon.svg">'), 'favicon como archivo');
  assert.ok(!markup.includes('data:image/svg+xml'), 'sin favicon en data URI');
  const favicon = await read('public/favicon.svg');
  assert.ok(favicon.includes("M12 3 21 8v8l-9 5-9-5V8z"), 'favicon con la marca del sitio');
});

test('los recursos de marca y la página 404 se sirven con su tipo de contenido', async () => {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const base = `http://127.0.0.1:${server.address().port}`;
    for (const [path, type] of [
      ['/favicon.svg', 'image/svg+xml'], ['/404.html', 'text/html'],
    ]) {
      const res = await fetch(base + path);
      assert.equal(res.status, 200, path);
      assert.ok(res.headers.get('content-type').startsWith(type), path);
    }
    for (const path of ['/no-existe', '/cpu', '/real-data.js']) {
      const res = await fetch(base + path);
      assert.equal(res.status, 404, path);
      const body = await res.text();
      assert.ok(body.includes('Página no encontrada'), path + ' muestra la página 404');
      assert.ok(body.includes('href="/"'), path + ' enlaza a la portada');
    }
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('el sitemap del repo es válido y el completo se genera en el build', async () => {
  // En producción, scripts/generate-static.mjs sobrescribe el sitemap con
  // todas las categorías y fichas; el del repo es el mínimo de reserva.
  const sitemap = await read('public/sitemap.xml');
  assert.match(sitemap, /<urlset xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9">/);
  assert.match(sitemap, /<loc>https:\/\/piezaclavepc\.es\/<\/loc>/);
  assert.match(sitemap, /<lastmod>\d{4}-\d{2}-\d{2}<\/lastmod>/);
});

test('robots.txt y sitemap.xml existen y se sirven con su tipo de contenido', async () => {
  const robots = await read('public/robots.txt');
  assert.match(robots, /Sitemap: https:\/\/piezaclavepc\.es\/sitemap\.xml/);
  const sitemap = await read('public/sitemap.xml');
  assert.match(sitemap, /<loc>https:\/\/piezaclavepc\.es\/<\/loc>/);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const base = `http://127.0.0.1:${server.address().port}`;
    for (const [path, type] of [['/robots.txt', 'text/plain'], ['/sitemap.xml', 'application/xml']]) {
      const res = await fetch(base + path);
      assert.equal(res.status, 200, path);
      assert.ok(res.headers.get('content-type').startsWith(type), path);
      assert.equal(await res.text(), await read('public' + path));
    }
    assert.equal((await fetch(base + '/no-existe')).status, 404);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('las páginas estáticas generadas se sirven y las rutas heredadas redirigen', async () => {
  const {generateStatic, legacyFeaturedIds, budgetGuides, gpuComparisons} = await import('../scripts/generate-static.mjs');
  const {realProducts} = await import('../public/real-catalog.js');
  const {partPagePath} = await import('../public/builder-common.js');
  const {mkdtemp, readFile} = await import('node:fs/promises');
  const {tmpdir} = await import('node:os');
  const {join} = await import('node:path');
  const {pathToFileURL} = await import('node:url');
  const dir = await mkdtemp(join(tmpdir(), 'piezaclave-seo-'));
  await generateStatic({outDir: pathToFileURL(dir + '/'), today: '2026-12-12', version: '3.14'});
  const redirects = await readFile(join(dir, '_redirects'), 'utf8');
  assert.ok(redirects.includes('/componentes/ / 301'));
  for (const id of legacyFeaturedIds) {
    const part = realProducts.find((p) => p.id === id);
    assert.ok(part, id + ' existe en el catálogo');
    assert.ok(redirects.includes('/componentes/' + id + ' ' + partPagePath(part) + ' 301'), id);
  }
  const sitemap = await readFile(join(dir, 'sitemap.xml'), 'utf8');
  assert.equal(sitemap.match(/<loc>/g).length, 1 + 8 + 1 + budgetGuides.length + 1 + gpuComparisons.length + realProducts.length);
  const serverSource = await read('server.mjs');
  assert.match(serverSource, /\|guias\|comparativas\)/, 'server.mjs reconoce las rutas estáticas /guias/ y /comparativas/');
});
