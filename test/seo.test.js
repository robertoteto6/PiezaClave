import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {writeFavicons} from '../scripts/favicon.mjs';
import {writeOgImage} from '../scripts/og-image.mjs';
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
  assert.ok(markup.includes('<meta name="robots" content="max-image-preview:large">'), 'permite vista previa grande de imágenes');
  assert.doesNotMatch(markup, /name="google-site-verification"/i, 'la verificación de Search Console va por DNS TXT, no en el HTML');
  assert.ok(markup.includes('<meta property="og:title"'), 'Open Graph');
  assert.ok(markup.includes('<meta name="twitter:card" content="summary_large_image">'), 'Twitter Card');
  const title = markup.match(/<title>([^<]+)<\/title>/)?.[1] ?? '';
  assert.ok(title.length <= 65, 'título sin truncar en resultados: ' + title.length);
  assert.ok(title.startsWith('Configurador de PC gaming'), 'la búsqueda principal abre el título');
  assert.ok(markup.includes(`<meta property="og:title" content="${title}">`), 'og:title = título');
  assert.ok(markup.includes(`<meta name="twitter:title" content="${title}">`), 'twitter:title = título');
  assert.ok(markup.includes(`<meta property="og:description" content="${description}">`), 'og:description = meta');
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
  assert.equal(byType.Organization.logo, site + '/favicon.png');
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

test('la portada carga AdSense directo tras Consent Mode (no en GTM)', async () => {
  const markup = await read('public/index.html');
  assert.ok(markup.includes('https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-4781312631766864'), 'script adsbygoogle directo');
  assert.ok(markup.indexOf("gtag('consent','default'") < markup.indexOf('adsbygoogle.js'), 'el consent default precede a AdSense');
  assert.ok(markup.includes("gtag('consent','default'"), 'defaults de Consent Mode antes de GTM');
  assert.ok(markup.indexOf("gtag('consent','default'") < markup.indexOf('googletagmanager.com/gtm.js'),
    'el consent default precede al snippet de GTM');
  assert.ok(markup.includes('localStorage.getItem(\'piezaclave-consent-v1\')'), 'la elección guardada ajusta los defaults');
});

test('la portada enlaza el favicon como archivo real', async () => {
  const markup = await read('public/index.html');
  const notFound = await read('public/404.html');
  // Google Search recomienda ICO/PNG cuadrado múltiplo de 48 px y URL estable
  // (sin SVG que envuelva un WebP base64 ni parámetros ?v= cambiantes).
  for (const [label, html] of [['portada', markup], ['404', notFound]]) {
    assert.ok(html.includes('<link rel="icon" href="/favicon.ico" sizes="48x48">'), label + ': favicon ICO 48x48');
    assert.ok(html.includes('<link rel="icon" type="image/png" sizes="192x192" href="/favicon.png">'), label + ': favicon PNG 192x192');
    assert.ok(html.includes('<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png">'), label + ': apple-touch-icon PNG 180x180');
    assert.ok(!html.includes('favicon.svg'), label + ': sin favicon.svg con WebP embebido en el head');
    assert.doesNotMatch(html, /href="\/(?:favicon\.(?:ico|png)|apple-touch-icon\.png)\?/, label + ': URLs de favicon estables sin ?v=');
  }
  assert.ok(markup.includes('<link rel="preload" href="/torre-tematica.svg" as="image" type="image/svg+xml" fetchpriority="high" media="(min-width:700.1px)">'), 'la portada precarga la torre con colores temáticos');
  assert.ok(markup.includes('<link rel="preload" href="/torre-movil.webp" as="image" type="image/webp" media="(max-width:700px)">'), 'el móvil precarga solo la torre ligera');
  assert.ok(!markup.includes('data:image/svg+xml'), 'sin favicon en data URI');
  const logo = await read('public/logo.svg');
  assert.ok(logo.includes('data:image/webp;base64,') && !logo.includes('M12 3 21 8'), 'logo con el monograma PC sin fondo');
  const wordmark = await read('public/logo-wordmark.svg');
  assert.ok(wordmark.includes('data:image/webp;base64,'), 'wordmark sin fondo');
  assert.ok(markup.includes('/logo.svg?v=real3'), 'monograma real en cabecera');
  assert.ok(markup.includes('/logo-wordmark.svg?v=real3'), 'wordmark real en cabecera');
  assert.ok(markup.includes('og-piezaclave.png'), 'og PNG de marca');
  assert.ok(markup.includes('og:image:width" content="1200"'), 'og ancho');
});

test('la portada y las páginas generadas instalan la misma PWA desde la raíz', async t => {
  const {guidesIndexPage} = await import('../scripts/generate-static.mjs');
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  const base = 'http://127.0.0.1:' + server.address().port;
  const response = await fetch(base + '/manifest.webmanifest');
  assert.match(response.headers.get('content-type'), /^application\/manifest\+json/);
  const manifest = await response.json();
  assert.equal(manifest.name, 'PiezaClave');
  assert.equal(manifest.display, 'standalone');
  for (const key of ['id', 'start_url', 'scope']) assert.equal(manifest[key], '/');
  const home = await read('public/index.html');
  const version = home.match(/src="\/app\.js\?v=([\d.]+)"/)[1];
  for (const html of [home, guidesIndexPage(version)]) {
    assert.ok(html.includes('<link rel="manifest" href="/manifest.webmanifest">'));
    assert.ok(html.includes('<meta name="apple-mobile-web-app-capable" content="yes">'));
    assert.ok(html.includes('<meta name="apple-mobile-web-app-title" content="' + manifest.short_name + '">'));
    assert.ok(html.includes('src="/pwa.js?v=' + version + '"'));
  }
  for (const size of [180, 192, 512]) {
    const src = size === 180 ? '/apple-touch-icon.png' : manifest.icons.find(icon => icon.sizes === size + 'x' + size).src;
    const icon = await fetch(base + src);
    assert.match(icon.headers.get('content-type'), /^image\/png/);
    const bytes = Buffer.from(await icon.arrayBuffer());
    assert.equal(bytes.readUInt32BE(16), size, src);
    assert.equal(bytes.readUInt32BE(20), size, src);
  }
});

test('el build genera favicon PNG e ICO válidos para buscadores', async () => {
  const {writeFile} = await import('node:fs/promises');
  const dir = await mkdtemp(tmpdir() + '/piezaclave-favicon-');
  await writeFavicons(new URL('file://' + dir + '/'), writeFile);
  await writeOgImage(new URL('file://' + dir + '/'), writeFile);
  const og = await readFile(dir + '/og-piezaclave.png');
  assert.deepEqual([...og.subarray(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 'og firma PNG');
  assert.equal(og.readUInt32BE(16), 1200, 'og ancho 1200');
  assert.equal(og.readUInt32BE(20), 630, 'og alto 630');
  const png = await readFile(dir + '/favicon.png');
  assert.deepEqual([...png.subarray(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 'firma PNG');
  assert.equal(png.readUInt32BE(16), 192, 'ancho 192 (múltiplo de 48)');
  assert.equal(png.readUInt32BE(20), 192, 'alto 192 (múltiplo de 48)');
  const apple = await readFile(dir + '/apple-touch-icon.png');
  assert.deepEqual([...apple.subarray(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 'firma apple-touch-icon PNG');
  assert.equal(apple.readUInt32BE(16), 180, 'apple-touch-icon ancho 180');
  assert.equal(apple.readUInt32BE(20), 180, 'apple-touch-icon alto 180');
  const ico = await readFile(dir + '/favicon.ico');
  assert.deepEqual([...ico.subarray(0, 4)], [0, 0, 1, 0], 'cabecera ICO');
  assert.equal(ico[6], 48, 'ICO de 48x48');
});

test('los recursos de marca y la página 404 se sirven con su tipo de contenido', async () => {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const base = `http://127.0.0.1:${server.address().port}`;
    for (const [path, type] of [
      ['/favicon.svg', 'image/svg+xml'], ['/logo.svg', 'image/svg+xml'], ['/logo-wordmark.svg', 'image/svg+xml'], ['/og-piezaclave.svg', 'image/svg+xml'], ['/404.html', 'text/html'],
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
  // todas las categorías y fichas; el del repo es el mínimo de reserva sin
  // URL heredadas que redirigen.
  const sitemap = await read('public/sitemap.xml');
  assert.match(sitemap, /<urlset xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9">/);
  assert.match(sitemap, /<loc>https:\/\/piezaclavepc\.es\/<\/loc>/);
  assert.match(sitemap, /<lastmod>\d{4}-\d{2}-\d{2}<\/lastmod>/);
  assert.ok(!sitemap.includes('/componentes/'), 'el sitemap de reserva no anuncia rutas heredadas 301');
  for (const path of ['/procesadores/', '/tarjetas-graficas/', '/placas-base/', '/memoria-ram/', '/almacenamiento/', '/fuentes-de-alimentacion/', '/cajas/', '/disipadores/', '/guias/', '/comparativas/', '/privacidad/', '/sobre-nosotros/', '/contacto/', '/aviso-legal/', '/afiliacion/', '/cookies/']) {
    assert.ok(sitemap.includes(`<loc>${site}${path}</loc>`), 'ruta canónica en sitemap de reserva: ' + path);
  }
});

test('Cloudflare Pages bloquea la indexación del espejo .pages.dev sin afectar al dominio', async () => {
  const headers = (await read('public/_headers')).replace(/\r\n/g, '\n');
  assert.match(headers, /^https:\/\/:project\.pages\.dev\/\*\n {2}X-Robots-Tag: noindex$/m, 'noindex para .pages.dev');
  const globalBlock = headers.match(/^\/\*\n((?: {2}[^\n]+\n)+)/m)?.[1] ?? '';
  assert.doesNotMatch(globalBlock, /X-Robots-Tag:\s*noindex/i, 'el dominio principal sigue siendo indexable');
});

test('robots.txt, ads.txt y sitemap.xml existen y se sirven con su tipo de contenido', async () => {
  const robots = await read('public/robots.txt');
  assert.match(robots, /Sitemap: https:\/\/piezaclavepc\.es\/sitemap\.xml/);
  const ads = await read('public/ads.txt');
  assert.equal(ads, 'google.com, pub-4781312631766864, DIRECT, f08c47fec0942fa0\n');
  const sitemap = await read('public/sitemap.xml');
  assert.match(sitemap, /<loc>https:\/\/piezaclavepc\.es\/<\/loc>/);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const base = `http://127.0.0.1:${server.address().port}`;
    for (const [path, type] of [['/robots.txt', 'text/plain'], ['/ads.txt', 'text/plain'], ['/sitemap.xml', 'application/xml']]) {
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
  const {generateStatic, legacyFeaturedIds, budgetGuides, valueGuides, resolutionGuides, usageGuides, howToGuides, gpuComparisons} = await import('../scripts/generate-static.mjs');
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
  assert.equal(sitemap.match(/<loc>/g).length, 1 + 8 + 1 + budgetGuides.length + valueGuides.length + resolutionGuides.length + usageGuides.length + howToGuides.length + 1 + gpuComparisons.length + 1 + 1 + 5 + realProducts.length);
  const sampleCategory = await readFile(join(dir, 'procesadores', 'index.html'), 'utf8');
  assert.ok(sampleCategory.includes('<meta name="robots" content="max-image-preview:large">'), 'las estáticas declaran max-image-preview:large');
  assert.doesNotMatch(sampleCategory, /name="google-site-verification"/i, 'las estáticas no llevan verificación HTML de Search Console');
  assert.ok(sampleCategory.includes('<link rel="icon" href="/favicon.ico" sizes="48x48">'), 'las estáticas enlazan favicon.ico 48x48');
  assert.ok(sampleCategory.includes('<link rel="icon" type="image/png" sizes="192x192" href="/favicon.png">'), 'las estáticas enlazan favicon.png 192x192');
  assert.ok(sampleCategory.includes('<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png">'), 'las estáticas enlazan apple-touch-icon.png 180x180');
  assert.ok(!sampleCategory.includes('favicon.svg'), 'las estáticas no enlazan favicon.svg');
  const serverSource = await read('server.mjs');
  assert.match(serverSource, /\|guias\|comparativas\|privacidad\|sobre-nosotros\|contacto\|aviso-legal\|afiliacion\|cookies\)/, 'server.mjs reconoce las rutas estáticas y de confianza');
});

test('canonicals de páginas alternas y sitemap solo con URLs indexables', async () => {
  const {generateStatic, isIndexableSitemapUrl} = await import('../scripts/generate-static.mjs');
  const {mkdtemp, readdir, readFile} = await import('node:fs/promises');
  const {tmpdir} = await import('node:os');
  const {join} = await import('node:path');
  const {pathToFileURL} = await import('node:url');
  const dir = await mkdtemp(join(tmpdir(), 'piezaclave-canonical-'));
  await generateStatic({
    outDir: pathToFileURL(dir + '/'), today: '2026-12-18', version: '3.46',
    now: Date.parse('2026-12-18T20:00:00.000Z'),
  });
  const walk = async (folder) => {
    const entries = await readdir(folder, {withFileTypes: true});
    const files = [];
    for (const entry of entries) {
      const full = join(folder, entry.name);
      if (entry.isDirectory()) files.push(...await walk(full));
      else if (entry.name === 'index.html') files.push(full);
    }
    return files;
  };
  const files = await walk(dir);
  const sitemap = await readFile(join(dir, 'sitemap.xml'), 'utf8');
  const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
  assert.equal(locs.length, files.length + 1, 'sitemap = páginas indexables generadas + portada');
  assert.equal(new Set(locs).size, locs.length, 'sitemap sin URLs duplicadas');
  for (const loc of locs) {
    assert.ok(isIndexableSitemapUrl(loc), 'URL de sitemap indexable y canónica: ' + loc);
    assert.doesNotMatch(loc, /[?#]/, 'sin query ni hash: ' + loc);
    assert.ok(!loc.includes('/componentes/') && !loc.includes('/guias/pc-gaming-600-euros/'), 'sin redirecciones: ' + loc);
  }
  const generated = new Set([site + '/']);
  for (const file of files) {
    const relative = file.slice(dir.length + 1).split('\\').join('/').replace(/index\.html$/, '');
    const url = site + '/' + relative;
    generated.add(url);
    const html = await readFile(file, 'utf8');
    const canonicals = html.match(/<link rel="canonical" href="[^"]+">/g) ?? [];
    assert.equal(canonicals.length, 1, relative + ': un solo canonical');
    assert.equal(canonicals[0], `<link rel="canonical" href="${url}">`, relative + ': canonical propio');
    assert.doesNotMatch(html, /<meta name="robots" content="[^"]*noindex/i, relative + ': indexable');
    assert.ok(locs.includes(url), relative + ': presente en el sitemap');
  }
  for (const loc of locs) assert.ok(generated.has(loc), 'sitemap sin URLs que no sean páginas generadas: ' + loc);

  // Las URLs alternas con parámetros de la portada (/?pieza=..., ?benchmarks=...)
  // apuntan con un único canonical a la portada, no a sí mismas.
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const base = `http://127.0.0.1:${server.address().port}`;
    for (const path of ['/?pieza=ryzen-7600', '/?benchmarks=cpu', '/?montaje-real=1.ryzen-5600', '/']) {
      const res = await fetch(base + path);
      const html = await res.text();
      const canonicals = html.match(/<link rel="canonical" href="[^"]+">/g) ?? [];
      assert.deepEqual(canonicals, [`<link rel="canonical" href="${site}/">`], path + ': canonical a la portada');
    }
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('la portada explica el configurador en texto visible y enlaza categorías, guías y benchmarks', async () => {
  const markup = await read('public/index.html');
  assert.equal(markup.match(/<h1[\s>]/g).length, 1, 'un solo h1');
  const visible = markup.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<[^>]+>/g, ' ');
  for (const phrase of [
    'Configurador de PC gaming',
    'Compara procesador, tarjeta gráfica, placa base y memoria RAM con fichas de datos oficiales',
    'Configura tu PC gaming pieza a pieza',
    'con los precios de tienda del día en cada ficha',
  ]) assert.ok(visible.includes(phrase), 'texto visible: ' + phrase);
  const section = markup.match(/<section class="home-seo"[\s\S]*?<\/section>/)?.[0] ?? '';
  assert.ok(section, 'sección editorial de portada');
  for (const href of [
    '#real-builder', '/procesadores/', '/tarjetas-graficas/', '/placas-base/', '/memoria-ram/',
    '/almacenamiento/', '/fuentes-de-alimentacion/', '/cajas/', '/disipadores/', '/guias/',
    '/guias/pc-gaming-800-euros/', '/guias/pc-gaming-1000-euros/',
    '/guias/pc-gaming-1500-euros/', '/guias/pc-gaming-2000-euros/', '/guias/pc-gaming-2500-euros/',
    '/guias/pc-gaming-1440p/', '/guias/pc-streaming-gaming/', '/guias/pc-gaming-silencioso/',
    '/guias/como-montar-un-pc-paso-a-paso/', '#gaming',
  ]) assert.ok(section.includes(`href="${href}"`), 'enlace interno ' + href);
  // Las anclas enlazadas existen en la propia portada.
  for (const id of ['real-builder', 'catalogo-real', 'gaming']) {
    assert.ok(markup.includes(`id="${id}"`), 'ancla real #' + id);
  }
  assert.ok(markup.includes('href="/comparativas/"'), 'comparativas en la nav inferior');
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

test('guías y categorías diferencian intención y enlazan en contexto', async () => {
  const g = await import('../scripts/generate-static.mjs');
  const {realProducts} = await import('../public/real-catalog.js');
  // Presupuesto: título/meta/summary con resolución y sección de sacrificios
  // con enlace contextual al escalón vecino; FAQ sin repetir la misma
  // pregunta en las cinco guías.
  const faqQuestions = g.budgetGuides.flatMap((guide) => guide.faqs.map(([q]) => q));
  assert.ok(!faqQuestions.includes('¿El presupuesto incluye monitor y periféricos?'),
    'la FAQ repetida en las cinco guías se sustituye por una propia de cada escalón');
  assert.ok(new Set(faqQuestions).size >= 16, 'FAQ mayoritariamente únicas por escalón');
  for (const guide of g.budgetGuides) {
    assert.match(guide.title, /para (1080p|1440p)/, guide.slug + ': título con resolución');
    assert.ok(guide.title.length <= 60 && guide.meta.length <= 155, guide.slug + ': title/meta sin truncar');
    assert.match(guide.summary, /solo la torre/, guide.slug + ': summary aclara que es solo la torre');
    const html = g.guidePage(guide, realProducts, '3.49', {prices: []});
    assert.ok(html.includes('Qué ganas y qué sacrificas en este escalón'), guide.slug + ': sección de sacrificios');
    assert.ok(html.includes('href="/guias/mejor-tarjeta-grafica-calidad-precio/"')
      || html.includes('href="/guias/mejor-procesador-calidad-precio/"')
      || html.includes('href="/guias/pc-gaming-1440p/"'), guide.slug + ': enlace contextual a otra guía');
  }
  // Calidad precio y cómo montar: el summary se ve bajo el H1 y la meta no
  // lleva la muletilla defensiva.
  for (const guide of g.valueGuides) {
    assert.doesNotMatch(guide.meta, /sin precios inventados/, guide.slug);
    const html = g.valueGuidePage(guide, realProducts, '3.49', {prices: []});
    assert.ok(html.includes(`<p class="static-summary">${guide.summary}.</p>`), guide.slug + ': summary visible');
  }
  const howTo = g.howToGuidePage(g.howToGuides[0], '3.49');
  assert.ok(howTo.includes(g.howToGuides[0].summary), 'cómo montar: summary visible');
  // Categorías: H1 con intención, H2 con la pieza y anclas a las secciones.
  for (const [type] of g.categoryPages) {
    const html = g.categoryPage(type, realProducts.filter((p) => p.type === type), '3.49', {prices: []});
    assert.match(html, /<h1>[^<]*(PC gaming|para procesador)<\/h1>/, type + ': H1 con intención');
    assert.ok(html.includes('href="#que-mirar"') && html.includes('id="que-mirar"'), type + ': ancla qué mirar');
    assert.ok(html.includes('href="#todos-los-modelos"') && html.includes('id="todos-los-modelos"'), type + ': ancla modelos');
  }
  const ssd = g.categoryPage('ssd', realProducts.filter((p) => p.type === 'ssd'), '3.49', {prices: []});
  assert.ok(ssd.includes('href="/guias/como-montar-un-pc-paso-a-paso/"'), 'SSD enlaza a cómo montar');
  // Índice de guías: presupuesto antes que cómo montar y tabla de decisión.
  const index = g.guidesIndexPage('3.49');
  assert.ok(index.indexOf('<h2>¿Qué guía te toca') < index.indexOf('<h2>PC gaming por presupuesto</h2>'), 'índice: decisión primero');
  assert.ok(index.indexOf('<h2>PC gaming por presupuesto</h2>') < index.indexOf('<h2>Montar tu PC paso a paso</h2>'), 'índice: presupuesto antes que cómo montar');
  // Títulos de ficha: el sufijo de categoría no empuja el modelo fuera.
  const dup = g.duplicatedTitleIds(realProducts);
  const longTitles = realProducts.filter((part) =>
    g.partTitle(part, {disambiguate: dup.has(part.id)}).length > 60);
  assert.ok(longTitles.length <= 102, 'títulos >60 solo por nombre largo o desambiguación: ' + longTitles.length);
});

test('metas de ficha priorizan specs y enlaces CPU sin query', async () => {
  const g = await import('../scripts/generate-static.mjs');
  const {realProducts} = await import('../public/real-catalog.js');
  const dup = g.duplicatedTitleIds(realProducts);
  let sinSegmento = 0;
  for (const part of realProducts) {
    const meta = g.partMetaDescription(part, {disambiguate: dup.has(part.id)});
    assert.ok(meta.length <= 155, part.id + ': meta ≤155');
    const segments = String(part.summary ?? '').split(' · ').filter(Boolean);
    if (segments.length && !segments.some((x) => meta.includes(x.replace(/[\s,;:]+$/, '')))) sinSegmento++;
  }
  assert.ok(sinSegmento <= 5, 'fichas sin specs en la meta: ' + sinSegmento);
  const cpu = realProducts.find((p) => p.id === 'amd-ryzen-5-5500x3d');
  const html = g.partPage(cpu, realProducts, '3.49', {prices: []});
  assert.ok(html.includes('href="/#gaming-cpu"'), 'benchmarks CPU sin query');
  assert.ok(!html.includes('?benchmarks=cpu'), 'sin enlace follow con parámetros');
});
