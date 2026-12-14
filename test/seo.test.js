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
  assert.ok(description.length >= 120 && description.length <= 155, 'descripción entre 120 y 155 caracteres, sin truncar');
  assert.ok(markup.includes(`<link rel="canonical" href="${site}/">`), 'canonical');
  assert.ok(markup.includes('<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1">'), 'robots con vista previa amplia');
  assert.ok(markup.includes('<meta property="og:title"'), 'Open Graph');
  assert.ok(markup.includes('<meta name="twitter:card" content="summary_large_image">'), 'Twitter Card grande');
  const title = markup.match(/<title>([^<]+)<\/title>/)?.[1] ?? '';
  assert.ok(title.length <= 65, 'título sin truncar en resultados: ' + title.length);
  assert.ok(title.startsWith('Configurador de PC gaming'), 'la búsqueda principal abre el título');
  assert.ok(markup.includes(`<meta property="og:title" content="${title}">`), 'og:title = título');
  assert.ok(markup.includes(`<meta name="twitter:title" content="${title}">`), 'twitter:title = título');
  assert.ok(markup.includes(`<meta property="og:description" content="${description}">`), 'og:description = meta');
  // og:image en JPEG 1200×630: el SVG anterior lo ignoraban Facebook,
  // WhatsApp y Telegram al compartir el enlace.
  assert.ok(markup.includes(`<meta property="og:image" content="${site}/og-image.jpg">`), 'og:image JPEG');
  assert.ok(markup.includes('<meta property="og:image:type" content="image/jpeg">'), 'og:image:type');
  assert.ok(markup.includes('<meta property="og:image:width" content="1200">'), 'og:image:width');
  assert.ok(markup.includes('<meta property="og:image:height" content="630">'), 'og:image:height');
  assert.ok(markup.includes('<meta property="og:image:alt"'), 'og:image:alt');
  assert.ok(markup.includes(`<meta name="twitter:image" content="${site}/og-image.jpg">`), 'twitter:image = og:image');
  const jsonLd = JSON.parse(markup.match(/<script type="application\/ld\+json">([\s\S]+?)<\/script>/)?.[1] ?? 'null');
  const graph = jsonLd['@graph'];
  assert.ok(Array.isArray(graph), 'JSON-LD con @graph');
  const byType = Object.fromEntries(graph.map((node) => [node['@type'], node]));
  for (const type of ['Organization', 'WebSite', 'WebApplication']) {
    assert.ok(byType[type], type + ' presente');
    assert.equal(byType[type].name, 'PiezaClave', type);
    assert.equal(byType[type].url, site + '/', type);
  }
  assert.equal(byType.WebSite.publisher['@id'], byType.Organization['@id']);
  assert.equal(byType.WebApplication.isPartOf['@id'], byType.WebSite['@id']);
  assert.equal(byType.WebApplication.publisher['@id'], byType.Organization['@id']);
  assert.equal(byType.Organization.logo, site + '/favicon.svg');
  assert.equal(byType.WebApplication.inLanguage, 'es-ES');
  assert.equal(byType.WebApplication.description, description, 'la descripción estructurada es la visible en la meta');
  assert.ok(!JSON.stringify(jsonLd).includes('SearchAction'), 'sin SearchAction: el buscador del catálogo no tiene URL de búsqueda');
  assert.ok(!JSON.stringify(jsonLd).includes('offers'), 'sin ofertas ni precios en datos estructurados');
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
  assert.ok(markup.includes('<link rel="icon" type="image/svg+xml" href="/favicon.svg?v=real1">'), 'favicon como archivo');
  assert.ok(!markup.includes('data:image/svg+xml'), 'sin favicon en data URI');
  const favicon = await read('public/favicon.svg');
  assert.ok(favicon.includes('data:image/jpeg;base64,') && !favicon.includes('M12 3 21 8'), 'favicon con el monograma PC real');
  assert.ok(markup.includes('/logo.svg?v=real1'), 'monograma real en cabecera');
  assert.ok(markup.includes('/logo-wordmark.svg?v=real1'), 'wordmark real en cabecera');
  assert.ok(markup.includes('/og-image.jpg'), 'og con la imagen real en JPEG');
  assert.ok(markup.includes('<link rel="apple-touch-icon" href="/apple-touch-icon.png">'), 'apple-touch-icon PNG (iOS ignora el SVG)');
});

test('los recursos de marca y la página 404 se sirven con su tipo de contenido', async () => {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const base = `http://127.0.0.1:${server.address().port}`;
    for (const [path, type] of [
      ['/favicon.svg', 'image/svg+xml'], ['/logo.svg', 'image/svg+xml'], ['/logo-wordmark.svg', 'image/svg+xml'], ['/og-piezaclave.svg', 'image/svg+xml'], ['/404.html', 'text/html'],
      ['/og-image.jpg', 'image/jpeg'], ['/apple-touch-icon.png', 'image/png'], ['/favicon.ico', 'image/x-icon'],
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
  // Ese mínimo apunta a las URL canónicas vigentes: las antiguas de
  // /componentes/ redirigen con 301 y no deben anunciarse en un sitemap.
  const sitemap = await read('public/sitemap.xml');
  assert.match(sitemap, /<urlset xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9">/);
  assert.match(sitemap, /<loc>https:\/\/piezaclavepc\.es\/<\/loc>/);
  assert.match(sitemap, /<lastmod>\d{4}-\d{2}-\d{2}<\/lastmod>/);
  assert.ok(!sitemap.includes('/componentes/'), 'sin URL heredadas que redirigen');
  for (const path of ['/procesadores/', '/tarjetas-graficas/', '/placas-base/', '/memoria-ram/', '/almacenamiento/', '/fuentes-de-alimentacion/', '/cajas/', '/disipadores/', '/guias/']) {
    assert.ok(sitemap.includes(`<loc>${site}${path}</loc>`), 'sitemap de reserva: ' + path);
  }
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
  const {generateStatic, legacyFeaturedIds, budgetGuides, valueGuides, resolutionGuides, usageGuides, howToGuides} = await import('../scripts/generate-static.mjs');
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
  assert.ok(redirects.includes('/componentes/index.html / 301'), 'índice heredado con .html');
  for (const id of legacyFeaturedIds) {
    const part = realProducts.find((p) => p.id === id);
    assert.ok(part, id + ' existe en el catálogo');
    assert.ok(redirects.includes('/componentes/' + id + ' ' + partPagePath(part) + ' 301'), id);
    assert.ok(redirects.includes('/componentes/' + id + '.html ' + partPagePath(part) + ' 301'), id + ' con .html');
  }
  const sitemap = await readFile(join(dir, 'sitemap.xml'), 'utf8');
  assert.equal(sitemap.match(/<loc>/g).length, 1 + 8 + 1 + budgetGuides.length + valueGuides.length + resolutionGuides.length + usageGuides.length + howToGuides.length + realProducts.length);
  // Categorías y guías (sin foto de producto) comparten la imagen genérica
  // de marca; antes no llevaban og:image y el enlace se compartía sin foto.
  for (const page of ['tarjetas-graficas/index.html', 'guias/index.html']) {
    const html = await readFile(join(dir, page), 'utf8');
    assert.ok(html.includes(`<meta property="og:image" content="${site}/og-image.jpg">`), page + ': og:image de marca');
    assert.ok(html.includes('<meta name="twitter:card" content="summary_large_image">'), page + ': tarjeta grande');
    assert.ok(html.includes('max-image-preview:large'), page + ': robots');
  }
  const serverSource = await read('server.mjs');
  assert.match(serverSource, /\|guias\)/, 'server.mjs reconoce la ruta estática /guias/');
});

test('la portada explica el configurador en texto visible y enlaza categorías, guías y benchmarks', async () => {
  const markup = await read('public/index.html');
  assert.equal(markup.match(/<h1[\s>]/g).length, 1, 'un solo h1');
  const visible = markup.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<[^>]+>/g, ' ');
  for (const phrase of [
    'Configurador de PC gaming',
    'Compara procesador, tarjeta gráfica, placa base y memoria RAM con fichas de datos oficiales',
    'Configura tu PC gaming pieza a pieza',
    'sin publicar precios ni disponibilidad de tienda',
  ]) assert.ok(visible.includes(phrase), 'texto visible: ' + phrase);
  const section = markup.match(/<section class="home-seo"[\s\S]*?<\/section>/)?.[0] ?? '';
  assert.ok(section, 'sección editorial de portada');
  for (const href of [
    '#real-builder', '/procesadores/', '/tarjetas-graficas/', '/placas-base/', '/memoria-ram/',
    '/almacenamiento/', '/fuentes-de-alimentacion/', '/cajas/', '/disipadores/', '/guias/',
    '/guias/pc-gaming-800-euros/', '/guias/pc-gaming-1000-euros/', '/guias/pc-gaming-1500-euros/',
    '/guias/pc-gaming-1440p/', '/guias/pc-streaming-gaming/', '/guias/pc-gaming-silencioso/',
    '/guias/como-montar-un-pc-paso-a-paso/', '#gaming',
  ]) assert.ok(section.includes(`href="${href}"`), 'enlace interno ' + href);
  // Las anclas enlazadas existen en la propia portada y no se enlaza a rutas
  // de trabajos aún no publicados en esta base.
  for (const id of ['real-builder', 'catalogo-real', 'gaming']) {
    assert.ok(markup.includes(`id="${id}"`), 'ancla real #' + id);
  }
  assert.ok(!markup.includes('/comparativas/'), 'sin enlaces a comparativas sin publicar');
  assert.ok(!/pc-gaming-(600|2000)-euros/.test(markup), 'sin enlaces a guías sin publicar');
  const nav = markup.match(/<nav class="category-nav"[\s\S]*?<\/nav>/)?.[0] ?? '';
  assert.ok(nav.includes('<a href="#gaming">Benchmarks de gaming</a>'), 'benchmarks en la nav inferior');
});

test('la página 404 sigue sin indexar y enlaza al configurador, categorías y guías', async () => {
  const markup = await read('public/404.html');
  assert.ok(markup.includes('<meta name="robots" content="noindex">'), 'noindex');
  assert.equal(markup.match(/<h1[\s>]/g).length, 1, 'un solo h1');
  for (const href of ['/', '/#real-builder', '/procesadores/', '/tarjetas-graficas/', '/placas-base/', '/memoria-ram/', '/guias/']) {
    assert.ok(markup.includes(`href="${href}"`), 'enlace 404 ' + href);
  }
});
