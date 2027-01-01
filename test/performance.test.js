import {test} from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFile,readdir} from 'node:fs/promises';
import {get as httpGet} from 'node:http';
import {gunzipSync,gzipSync,brotliDecompressSync} from 'node:zlib';
import {realProducts} from '../public/real-catalog.js';
import {partPage, categoryPage, guidePage, valueGuidePage, resolutionGuidePage, usageGuidePage, howToGuidePage, guidesIndexPage, budgetGuides, valueGuides, resolutionGuides, usageGuides, howToGuides} from '../scripts/generate-static.mjs';
import {server} from '../server.mjs';

const read = (path) => readFile(new URL('../' + path, import.meta.url), 'utf8');

// Reglas CSS con su contexto (@media) y cuerpo normalizados, para contrastar
// public/static.css con public/style.css sin depender del formato.
function cssRules(css) {
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const rules = [];
  const walk = (text, context) => {
    let i = 0;
    while (i < text.length) {
      const open = text.indexOf('{', i);
      if (open < 0) break;
      const selector = text.slice(i, open).trim().replace(/\s+/g, ' ');
      let depth = 1;
      let j = open + 1;
      while (j < text.length && depth) {
        if (text[j] === '{') depth++;
        else if (text[j] === '}') depth--;
        j++;
      }
      const body = text.slice(open + 1, j - 1);
      if (selector.startsWith('@media') || selector.startsWith('@supports') || selector.startsWith('@container')) {
        walk(body, selector);
      } else if (selector) {
        rules.push({context, selector, body: body.trim().replace(/\s+/g, ' ')});
      }
      i = j;
    }
  };
  walk(clean, '');
  return rules;
}

// Selectores de una lista separada por comas de primer nivel (sin partir
// dentro de :is()/:not()).
function selectorParts(selector) {
  const parts = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < selector.length; i++) {
    if (selector[i] === '(') depth++;
    else if (selector[i] === ')') depth--;
    else if (selector[i] === ',' && depth === 0) {
      parts.push(selector.slice(start, i).trim());
      start = i + 1;
    }
  }
  parts.push(selector.slice(start).trim());
  return parts;
}

test('las estáticas cargan static.css y ningún JS de la app', async () => {
  const conFoto = realProducts.find((p) => p.image?.medium);
  const sinFoto = realProducts.find((p) => !p.image);
  const pages = {
    fichaConFoto: partPage(conFoto, '3.23'),
    fichaSinFoto: partPage(sinFoto, '3.23', {prices: []}),
    categoria: categoryPage('gpu', realProducts.filter((p) => p.type === 'gpu'), '3.23'),
    guia: guidePage(budgetGuides[0], realProducts, '3.23'),
    guiaCalidadPrecio: valueGuidePage(valueGuides[0], realProducts, '3.23'),
    guiaResolucion: resolutionGuidePage(resolutionGuides[0], realProducts, '3.23'),
    ...Object.fromEntries(usageGuides.map((guide) =>
      ['guiaUso:' + guide.slug, usageGuidePage(guide, realProducts, '3.23')])),
    guiaMontaje: howToGuidePage(howToGuides[0], '3.23'),
    indiceGuias: guidesIndexPage('3.23'),
  };
  for (const [name, html] of Object.entries(pages)) {
    assert.ok(html.includes('<link rel="stylesheet" href="/static.css?v=3.23">'), name + ': static.css');
    assert.ok(!html.includes('/style.css'), name + ': sin la hoja completa del configurador');
    assert.ok(!html.includes('/app.js'), name + ': sin JS de la app');
    assert.ok(html.includes('googletagmanager.com/gtm.js'), name + ': GTM sigue presente');
    assert.ok(html.includes('<script async src="https://pagead2.googlesyndication.com/'), name + ': AdSense directo async sigue presente');
    assert.ok(html.indexOf("gtag('consent','default'") < html.indexOf('adsbygoogle.js'), name + ': Consent Mode por defecto antes de AdSense');
    assert.ok(html.includes("gtag('consent','default'") && html.indexOf("gtag('consent','default'") < html.indexOf('googletagmanager.com/gtm.js'),
      name + ': Consent Mode por defecto antes de GTM');
    assert.ok(html.includes('<script type="module" src="/analytics.js'), name + ': módulo de consentimiento/analytics');
    assert.ok(html.includes('id="consent-banner"') && html.includes('data-consent-reopen'), name + ': aviso y reapertura de consentimiento');
    const jsonLd = html.match(/<script type="application\/ld\+json">([\s\S]+?)<\/script>/)[1];
    assert.ok(!jsonLd.includes('\n'), name + ': JSON-LD compacto');
    assert.doesNotThrow(() => JSON.parse(jsonLd), name + ': JSON-LD parseable');
  }
  // Preconnect solo donde hay foto de Icecat que cargar, y antes de GTM.
  assert.ok(pages.fichaConFoto.includes('<link rel="preconnect" href="https://images.icecat.biz">'), 'preconnect Icecat con foto');
  assert.ok(pages.fichaConFoto.indexOf('rel="preconnect"') < pages.fichaConFoto.indexOf('Google Tag Manager'), 'preconnect antes que GTM');
  for (const name of Object.keys(pages)) {
    if (name === 'fichaConFoto') continue;
    assert.ok(!pages[name].includes('rel="preconnect"'), name + ': sin preconnect innecesario');
  }
  // La foto principal reserva su hueco (sin CLS) y declara su ancho real de
  // presentación: columna de 380px menos el padding de .part-media en
  // escritorio (352px) y media topada en 420px hasta 780px (392px). Con
  // 520px el navegador descargaba la Icecat completa en vez de la medium.
  assert.ok(pages.fichaConFoto.includes('width="1200" height="900"'), 'dimensiones reservadas');
  assert.ok(pages.fichaConFoto.includes('loading="eager" fetchpriority="high"'), 'foto principal prioritaria');
  assert.ok(pages.fichaConFoto.includes('sizes="(max-width: 780px) and (min-resolution: 2dppx) 160px, (max-width: 400px) calc(100vw - 92px), (max-width: 492px) calc(92vw - 60px), (max-width: 780px) 392px, 352px"'), 'sizes acorde al hueco real');
  assert.ok(pages.fichaConFoto.includes('/img/gallery_lows/') && pages.fichaConFoto.includes(' 200w, '), 'candidato gallery_lows 200w en srcset');
  assert.ok(pages.fichaConFoto.includes(' 500w, ') && pages.fichaConFoto.includes(' 1600w"'), 'candidatos medium y completa en srcset');
});

test('static.css es el subconjunto fiel de style.css que usan las estáticas', async () => {
  const [staticCss, fullCss] = await Promise.all([read('public/static.css'), read('public/style.css')]);
  assert.ok(Buffer.byteLength(staticCss) < 37000, 'static.css acotado: ' + Buffer.byteLength(staticCss)); // 37 KB (8 KB en gzip) desde el buscador, las ofertas por precio, las comparativas, los pasos de montaje, las parecidas con precio de las guías y el visor de fotos
  assert.ok(Buffer.byteLength(staticCss) < Buffer.byteLength(fullCss) / 7, 'mucho menor que style.css');
  const full = cssRules(fullCss);
  // Equivalencias al recortar listas de selectores compartidas con la app.
  const equivalent = new Map([['.top-nav svg', ':is(.top-nav,.build-start,.real-builder-check) svg']]);
  for (const rule of cssRules(staticCss)) {
    const found = full.some((candidate) =>
      candidate.context === rule.context &&
      candidate.body === rule.body &&
      selectorParts(rule.selector).every((part) =>
        selectorParts(candidate.selector).includes(part) ||
        candidate.selector === equivalent.get(part)));
    assert.ok(found, 'regla divergente o ausente en style.css: ' + rule.context + ' ' + rule.selector);
  }
  // Toda clase del HTML estático tiene regla en static.css, salvo las que
  // heredan de su contenedor y no tienen regla propia ni en style.css.
  const sinReglaPropia = new Set(['image-credit', 'static-faq', 'static-related']);
  const conFoto = realProducts.find((p) => p.image?.medium && p.launchPrice) ?? realProducts.find((p) => p.image?.medium);
  const conPrecio = realProducts.find((p) => p.id === 'ryzen-7800x3d');
  const pages = [
    partPage(conFoto, '3.23'),
    partPage(conPrecio, '3.26'),
    categoryPage('gpu', realProducts.filter((p) => p.type === 'gpu'), '3.23'),
    guidePage(budgetGuides[0], realProducts, '3.23'),
    ...valueGuides.map((guide) => valueGuidePage(guide, realProducts, '3.23')),
    ...resolutionGuides.map((guide) => resolutionGuidePage(guide, realProducts, '3.23')),
    ...usageGuides.map((guide) => usageGuidePage(guide, realProducts, '3.23')),
    ...howToGuides.map((guide) => howToGuidePage(guide, '3.23')),
    guidesIndexPage('3.23'),
  ];
  const classes = new Set(pages.flatMap((html) =>
    [...html.matchAll(/class="([^"]+)"/g)].flatMap((m) => m[1].split(' '))));
  for (const name of classes) {
    if (sinReglaPropia.has(name)) continue;
    assert.ok(new RegExp('\\.' + name + '(?![\\w-])').test(staticCss), 'clase sin regla en static.css: ' + name);
  }
});

test('ningún selector CSS empieza por comilla en style.css ni static.css', async () => {
  // Una comilla suelta delante del selector invalida la regla entera en el
  // navegador sin que falle nada más (pasó con la pastilla «N fotos» y con
  // .part-figure en v3.33). Las comillas de atributo ([x="y"]) son válidas.
  for (const name of ['public/style.css', 'public/static.css']) {
    const css = await read(name);
    for (const rule of cssRules(css)) {
      for (const part of selectorParts(rule.selector)) {
        assert.ok(!/^["']/.test(part), name + ': selector inválido con comilla inicial: ' + part);
      }
    }
  }
  const [staticCss, fullCss] = await Promise.all([read('public/static.css'), read('public/style.css')]);
  assert.ok(fullCss.includes('.real-photo-zoom span.real-photo-count{width:auto;height:26px;padding:0 10px;font-size:.78rem;font-weight:700;white-space:nowrap}'), 'pastilla «N fotos» válida y sin salto de línea');
  assert.ok(fullCss.includes('.part-figure{margin:0}'), '.part-figure válida en style.css');
  assert.ok(staticCss.includes('.part-figure{margin:0}'), '.part-figure válida en static.css');
});

test('el servidor local sirve static.css', async (t) => {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  const response = await fetch('http://127.0.0.1:' + server.address().port + '/static.css');
  assert.equal(response.status, 200, '/static.css debe servirse (¿falta en server.mjs?)');
  assert.match(response.headers.get('content-type'), /text\/css/);
  await response.text();
});

test('la home precarga los módulos del grafo estático inicial', async () => {
  const html = await read('public/index.html');
  const version = html.match(/\/style\.css\?v=([0-9.]+)/)[1];
  const preloaded = [...html.matchAll(/<link rel="modulepreload" href="\/([^"?]+)\?v=([0-9.]+)"[^>]*>/g)]
    .map((m) => [m[1], m[2]]);
  assert.ok(preloaded.length > 0, 'hay modulepreload');
  for (const [name, v] of preloaded) assert.equal(v, version, name + ': misma versión que el resto');
  // Grafo real: nivel 0 app.js, nivel 1 sus imports directos, nivel 2 los
  // datos que el navegador no descubriría hasta parsear el nivel 1.
  const importsOf = async (name) => {
    const code = await read('public/' + name);
    return [...code.matchAll(/(?:from\s+|import\s+)['"]\.\/([^'"]+\.js)(?:\?[^'"]*)?['"]/g)].map((m) => m[1]);
  };
  const level1 = new Set(await importsOf('app.js'));
  const level2 = new Set();
  for (const name of level1) {
    for (const dep of await importsOf(name)) {
      if (dep !== 'app.js' && !level1.has(dep)) level2.add(dep);
    }
  }
  const expected = new Set([...level1, ...level2]);
  assert.deepEqual(preloaded.map(([name]) => name).sort(), [...expected].sort(),
    'modulepreload = imports directos y de segundo nivel del grafo');
});

test('el grafo estático inicial no incluye catálogo pesado ni benchmarks y pesa menos de 150 KB en gzip', async () => {
  const html = await read('public/index.html');
  const heavyModules = [
    'price-data.js',
    'real-catalog.js',
    'real-cpu-data.js',
    'real-gpu-data.js',
    'real-board-data.js',
    'real-ram-data.js',
    'real-ssd-data.js',
    'real-psu-data.js',
    'real-case-data.js',
    'real-cooler-data.js',
    'real-image-data.js',
    'real-image-cpu-data.js',
    'real-image-gpu-data.js',
    'real-image-board-data.js',
    'real-image-ram-data.js',
    'real-image-ssd-data.js',
    'real-image-psu-data.js',
    'real-image-case-data.js',
    'real-image-cooler-data.js',
    'gaming.js',
    'gaming-data.js',
    'gaming-campaigns.js',
    'cpu-gaming.js',
  ];
  const staticImportsOf = async (name) => {
    const code = await read('public/' + name);
    return {
      code,
      deps: [...code.matchAll(/(?:from\s+|import\s+)['"]\.\/([^'"]+\.js)(?:\?[^'"]*)?['"]/g)].map((m) => m[1]),
    };
  };
  const seen = new Set();
  const queue = ['app.js'];
  let transferBytes = 0;
  while (queue.length) {
    const name = queue.pop();
    if (seen.has(name)) continue;
    seen.add(name);
    const {code, deps} = await staticImportsOf(name);
    transferBytes += gzipSync(code).length;
    for (const dep of deps) {
      if (!seen.has(dep)) queue.push(dep);
    }
  }
  const preloaded = [...html.matchAll(/<link rel="modulepreload" href="\/([^"?]+)(?:\?[^"]*)?"/g)].map((m) => m[1]);
  for (const mod of heavyModules) {
    assert.equal(seen.has(mod), false, mod + ' fuera del grafo estático inicial');
    assert.equal(preloaded.includes(mod), false, mod + ' fuera de modulepreload');
  }
  // Se mide en gzip, módulo a módulo, porque es lo que descarga el usuario:
  // el tamaño sin comprimir subía 3-4 KB por cada módulo separado de app.js
  // solo por el formato de Prettier. Partíamos de 110,7 KB antes de separar el
  // resumen del montaje. El catálogo pesado y los benchmarks siguen fuera del
  // grafo inicial; la lista de arriba lo garantiza.
  // 150 KB: margen amplio para evitar falsos positivos por cambios pequeños de
  // datos verificados o UX (actual ~118 KB), manteniendo un tope que frene
  // filtraciones accidentales de módulos pesados junto a la lista heavyModules.
  assert.ok(transferBytes < 150_000, 'grafo estático inicial < 150 KB en gzip (actual: ' + transferBytes + ' B)');
});

test('la exportación sin conexión no conserva resource hints', async () => {
  execFileSync(process.execPath, ['scripts/build.mjs'], {cwd: new URL('../', import.meta.url)});
  const html = await read('dist/PiezaClave.html');
  assert.doesNotMatch(html, /rel="(?:preload|modulepreload|preconnect)"/);
  assert.ok(!html.includes('Módulos de datos de segundo nivel'), 'sin comentario huérfano de modulepreload');
  assert.ok(!html.includes('href="/favicon.svg'), 'sin favicon externo en la portátil');
  assert.ok(!html.includes('googletagmanager.com'), 'sin GTM en la portátil');
  assert.ok(!html.includes('<section class="consent-banner"'), 'sin aviso de consentimiento en la portátil');
  assert.ok(!html.includes('href="/favicon.ico'), 'sin favicon ICO externo en la portátil');
  assert.ok(!html.includes('href="/favicon.png'), 'sin favicon PNG externo en la portátil');
  assert.ok(!html.includes('href="/apple-touch-icon.png'), 'sin apple-touch externo en la portátil');
  assert.doesNotMatch(html, /manifest\.webmanifest|apple-mobile-web-app|\/pwa\.js|\/sw\.js/, 'sin instalación PWA en la portátil');
  assert.ok(!html.includes('logo-fondo'), 'sin fondo PIEZACLAVE en la portátil: vuelve la torre');
  assert.ok(!html.includes('src="/logo.svg'), 'sin logo de cabecera externo en la portátil');
  assert.ok(!html.includes('src="/logo-wordmark.svg'), 'sin wordmark externo en la portátil');
  assert.ok(html.includes('data:image/svg+xml;base64,'), 'logo de cabecera incrustado en la portátil');
  assert.doesNotMatch(html, /href="\/(?:sobre-nosotros|contacto|aviso-legal|afiliacion|cookies|privacidad)\/"/, 'sin enlaces de confianza rotos en file:///');
  assert.ok(html.includes('href="https://piezaclavepc.es/sobre-nosotros/"'), 'confianza enlaza a la web en la portátil');
});

test('las cabeceras de Cloudflare Pages cachean los recursos estáticos y revalidan el HTML', async () => {
  const headers = (await read('public/_headers')).replace(/\r\n/g, '\n');
  assert.match(headers, /^\/\*\n {2}Cache-Control: public, max-age=0, must-revalidate\n {2}X-Content-Type-Options: nosniff\n/m);
  // Una regla por bloque: la ruta y sus cabeceras. También cuentan las que empiezan por https://.
  const rules = headers.split('\n').filter((line) => /^(?:\/|https:\/\/)/.test(line));
  const cached = [...headers.matchAll(/^(\/[^\n]+)\n((?: {2}[^\n]*\n?)+)/gm)]
    .filter(([, path, body]) => path !== '/*' && /Cache-Control/i.test(body));
  const immutable = cached.map(([, path, body]) => {
    assert.match(body, /^ {2}! Cache-Control\n {2}Cache-Control: public, max-age=31536000, immutable\n?$/, path);
    assert.match(path, /^\/[^*]+\*$/, path);
    return path.slice(0, -1);
  }).sort();
  const entries = await readdir(new URL('../public/', import.meta.url), {withFileTypes: true});
  // favicon.png, favicon.ico y apple-touch-icon.png los genera el build
  // (scripts/favicon.mjs) y no se versionan, pero sus reglas también cuentan.
  const generated = ['/apple-touch-icon.png', '/favicon.ico', '/favicon.png', '/og-piezaclave.png'];
  const assets = [...new Set([
    ...entries
      .filter((entry) => entry.isFile() && /\.(?:js|css|svg|webp|woff2|png|ico)$/.test(entry.name))
      .map((entry) => '/' + entry.name),
    ...generated
  ])].sort();
  const isCode = (name) => /\.(?:js|css)$/.test(name);
  assert.deepEqual(immutable, assets.filter((name) => !isCode(name)), 'solo las imágenes y fuentes tienen regla propia; JS y CSS se revalidan con la de /*');
  assert.ok(rules.length <= 100, 'límite de reglas de Cloudflare Pages');
  assert.ok(!immutable.includes('/index.html') && !immutable.includes('/404.html'), 'el HTML no es inmutable');
});

const httpRequest = (url, headers = {}) => new Promise((resolve, reject) => {
  const request = httpGet(url, {headers}, (response) => {
    const chunks = [];
    response.on('data', (chunk) => chunks.push(chunk));
    response.on('end', () => resolve({
      status: response.statusCode, headers: response.headers, body: Buffer.concat(chunks)
    }));
  });
  request.on('error', reject);
});

test('el servidor local cachea, comprime y responde 304 con ETag', async (t) => {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  const base = 'http://127.0.0.1:' + server.address().port;
  const gz = await httpRequest(base + '/app.js?v=3.26', {'Accept-Encoding': 'gzip'});
  assert.equal(gz.status, 200);
  assert.equal(gz.headers['content-encoding'], 'gzip');
  assert.equal(gz.headers['vary'], 'Accept-Encoding');
  assert.equal(gz.headers['cache-control'], 'public, max-age=0, must-revalidate');
  assert.ok(gz.headers.etag);
  assert.match(gunzipSync(gz.body).toString('utf8'), /^import /);
  const br = await httpRequest(base + '/style.css?v=3.26', {'Accept-Encoding': 'br'});
  assert.equal(br.status, 200);
  assert.equal(br.headers['content-encoding'], 'br');
  assert.match(brotliDecompressSync(br.body).toString('utf8'), /\.brand-mark/);
  const cached = await httpRequest(base + '/app.js?v=3.26', {'If-None-Match': gz.headers.etag});
  assert.equal(cached.status, 304);
  assert.equal(cached.body.length, 0);
  assert.equal(cached.headers.etag, gz.headers.etag);
  const weak = await httpRequest(base + '/app.js?v=3.26', {'If-None-Match': 'W/' + gz.headers.etag});
  assert.equal(weak.status, 304);
  const any = await httpRequest(base + '/app.js?v=3.26', {'If-None-Match': '*'});
  assert.equal(any.status, 304);
  const rejectedBr = await httpRequest(base + '/style.css?v=3.26', {'Accept-Encoding': 'br;q=0, gzip'});
  assert.equal(rejectedBr.headers['content-encoding'], 'gzip');
  const html = await httpRequest(base + '/');
  assert.equal(html.status, 200);
  assert.equal(html.headers['cache-control'], 'public, max-age=0, must-revalidate');
  assert.equal(html.headers['content-encoding'], undefined, 'sin compresión si no se solicita');
  const prices = await httpRequest(base + '/price-data.js?v=3.26');
  assert.equal(prices.status, 200);
  assert.equal(prices.headers['cache-control'], 'public, max-age=0, must-revalidate');
  assert.ok(prices.headers.etag);
  const pricesCached = await httpRequest(base + '/price-data.js?v=3.26', {'If-None-Match': prices.headers.etag});
  assert.equal(pricesCached.status, 304);
  const svg = await httpRequest(base + '/logo.svg?v=real3', {'Accept-Encoding': 'gzip'});
  assert.equal(svg.headers['content-encoding'], 'gzip');
  assert.equal(svg.headers['cache-control'], 'public, max-age=31536000, immutable');
});
