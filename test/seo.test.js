import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {server} from '../server.mjs';

const root = new URL('../', import.meta.url);
const read = (path) => readFile(new URL(path, root), 'utf8');
const site = 'https://piezaclave.pages.dev';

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

test('robots.txt y sitemap.xml existen y se sirven con su tipo de contenido', async () => {
  const robots = await read('public/robots.txt');
  assert.match(robots, /Sitemap: https:\/\/piezaclave\.pages\.dev\/sitemap\.xml/);
  const sitemap = await read('public/sitemap.xml');
  assert.match(sitemap, /<loc>https:\/\/piezaclave\.pages\.dev\/<\/loc>/);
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
