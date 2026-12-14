import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, readFile, readdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {realProducts, realChecks, parseRealBuildCode} from '../public/real-catalog.js';
import {categoryPages, categoryEditorial, budgetGuides, gpuComparisons, partPath, categoryPath, partPage, sitemapXml, redirectsFile, legacyFeaturedIds, generateStatic} from '../scripts/generate-static.mjs';

test('cada ficha tiene una URL única y segura bajo su categoría', () => {
  const paths = realProducts.map(partPath);
  assert.equal(new Set(paths).size, realProducts.length);
  for (const path of paths) assert.match(path, /^\/[a-z-]+\/[a-z0-9-]+\/$/);
  assert.equal(categoryPages.length, 8);
});

test('la ficha estática lleva canonical, especificaciones, aviso y datos estructurados sin ofertas', () => {
  const part = realProducts.find((p) => p.ean?.length === 13);
  const html = partPage(part, '3.11');
  assert.ok(html.includes(`<link rel="canonical" href="https://piezaclavepc.es${partPath(part)}">`), 'canonical');
  assert.ok(html.includes('Programa de Afiliados de Amazon EU'), 'aviso de afiliación');
  assert.ok(html.includes('tag=piezaclave-21'), 'enlace de afiliado con el ID');
  assert.ok(html.includes('rel="sponsored noopener noreferrer"'), 'enlace patrocinado');
  assert.ok(html.includes(`/?pieza=${part.id}#catalogo-real`), 'CTA al configurador');
  const parsed = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]+?)<\/script>/)[1]);
  const jsonLd = (Array.isArray(parsed) ? parsed : [parsed]).find((item) => item['@type'] === 'Product');
  assert.ok(jsonLd, 'Product en los datos estructurados');
  assert.equal(jsonLd.mpn, part.reference);
  assert.equal(jsonLd.gtin13, part.ean);
  assert.equal(jsonLd.offers, undefined, 'sin precio ni disponibilidad inventados');
});

test('la ficha estática escapa el contenido del catálogo', () => {
  const part = {...realProducts[0], model: '<script>alert(1)</script>', summary: 'a & b'};
  const html = partPage(part, '3.11');
  assert.ok(!html.includes('<script>alert(1)</script>'));
  assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
});

test('el sitemap generado incluye home, categorías y todas las fichas', () => {
  const xml = sitemapXml(realProducts, '2026-12-12');
  const locs = xml.match(/<loc>/g).length;
  assert.equal(locs, 1 + 8 + 1 + budgetGuides.length + 1 + gpuComparisons.length + realProducts.length);
  assert.ok(xml.includes('<loc>https://piezaclavepc.es/tarjetas-graficas/</loc>'));
  assert.ok(xml.includes(`<loc>https://piezaclavepc.es${partPath(realProducts[0])}</loc>`));
});

test('la generación escribe una página por categoría y ficha', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'piezaclave-static-'));
  const outDir = pathToFileURL(dir + '/');
  const pages = await generateStatic({outDir, today: '2026-12-12', version: '3.11'});
  assert.equal(pages, 8 + 1 + budgetGuides.length + 1 + gpuComparisons.length + realProducts.length);
  const gpu = realProducts.filter((p) => p.type === 'gpu');
  const category = await readFile(join(dir, 'tarjetas-graficas', 'index.html'), 'utf8');
  // Listado completo por marca más los destacados editoriales, que se repiten a propósito.
  assert.equal(category.match(/<li><a href="\/tarjetas-graficas\//g).length,
    gpu.length + categoryEditorial.gpu.featured.length);
  const sample = gpu[0];
  const ficha = await readFile(join(dir, 'tarjetas-graficas', sample.id, 'index.html'), 'utf8');
  assert.ok(ficha.includes(sample.brand + ' ' + sample.model.replaceAll('&', '&amp;')));
  const sitemap = await readFile(join(dir, 'sitemap.xml'), 'utf8');
  assert.equal(sitemap.match(/<loc>/g).length, 1 + 8 + 1 + budgetGuides.length + 1 + gpuComparisons.length + realProducts.length);
  const entries = await readdir(dir);
  assert.equal(entries.length, 12, '8 categorías, guías, comparativas, sitemap y redirecciones');
  const guidesIndex = await readFile(join(dir, 'guias', 'index.html'), 'utf8');
  assert.ok(guidesIndex.includes('Guías de montaje de PC gaming por presupuesto'));
  for (const guide of budgetGuides) {
    const guideHtml = await readFile(join(dir, 'guias', guide.slug, 'index.html'), 'utf8');
    assert.ok(guideHtml.includes(guide.budget), guide.slug);
  }
  assert.ok(categoryPath('gpu') === '/tarjetas-graficas/');
});

test('las rutas heredadas de fichas destacadas redirigen a su URL con categoría', () => {
  const redirects = redirectsFile(realProducts);
  assert.ok(redirects.startsWith('/componentes/ / 301\n'));
  assert.equal(redirects.trim().split('\n').length, 1 + legacyFeaturedIds.length * 2);
  for (const id of legacyFeaturedIds) {
    const part = realProducts.find((p) => p.id === id);
    assert.ok(part, id);
    assert.ok(redirects.includes('/componentes/' + id + ' ' + partPath(part) + ' 301'));
  }
});

test('las fichas solo informativas no prometen añadir al montaje', () => {
  const informative = realProducts.find((p) => p.browseOnly);
  const selectable = realProducts.find((p) => !p.browseOnly);
  assert.ok(partPage(informative, '3.14').includes('>Ver en el catálogo</a>'));
  assert.ok(!partPage(informative, '3.14').includes('Añadir a mi montaje'));
  assert.ok(partPage(selectable, '3.14').includes('>Añadir a mi montaje</a>'));
});

test('los títulos duplicados se desambiguan con la referencia', async () => {
  const {duplicatedTitleIds} = await import('../scripts/generate-static.mjs');
  const duplicated = duplicatedTitleIds(realProducts);
  assert.ok(duplicated.size > 0);
  const part = realProducts.find((p) => duplicated.has(p.id));
  const html = partPage(part, '3.14', {disambiguate: true});
  assert.ok(html.includes(`<title>${part.brand} ${part.model} (${part.reference}) — `));
});

test('el lastmod del sitemap no cambia en cada despliegue', () => {
  const xml = sitemapXml(realProducts, '2026-12-12');
  const ficha = xml.match(new RegExp('<loc>https://piezaclavepc\\.es/tarjetas-graficas/[^<]+</loc><lastmod>([^<]+)</lastmod>'));
  assert.ok(ficha);
  assert.notEqual(ficha[1], '2026-12-12');
});

test('la ficha lleva BreadcrumbList, og:type product y descripción acotada', () => {
  const part = realProducts.find((p) => p.ean?.length === 13);
  const html = partPage(part, '3.11');
  const parsed = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]+?)<\/script>/)[1]);
  const breadcrumb = parsed.find((item) => item['@type'] === 'BreadcrumbList');
  assert.ok(breadcrumb, 'BreadcrumbList presente');
  assert.equal(breadcrumb.itemListElement.length, 3);
  assert.equal(breadcrumb.itemListElement[2].item, `https://piezaclavepc.es${partPath(part)}`);
  assert.ok(html.includes('<meta property="og:type" content="product">'));
  const description = html.match(/name="description" content="(.*?)"/)[1];
  assert.ok(description.length <= 155, 'descripción ≤155: ' + description.length);
});

test('la ficha enlaza componentes relacionados de la misma marca', () => {
  const part = realProducts.find((p) => p.brand === 'MSI' && p.type === 'gpu');
  const related = realProducts
    .filter((other) => other.brand === part.brand && other.type === part.type && other.id !== part.id)
    .slice(0, 8);
  const html = partPage(part, '3.11', {related});
  assert.ok(html.includes('static-related'));
  for (const rel of related) assert.ok(html.includes(`href="${partPath(rel)}"`), rel.id);
});

test('el enlazado interno circular reparte los enlaces entrantes', async () => {
  const {relatedByPartId} = await import('../scripts/generate-static.mjs');
  const related = relatedByPartId(realProducts);
  const inbound = new Map(realProducts.map((part) => [part.id, 0]));
  for (const list of related.values()) {
    assert.ok(list.length <= 8);
    for (const rel of list) inbound.set(rel.id, inbound.get(rel.id) + 1);
  }
  // En grupos grandes cada ficha recibe exactamente 8: ni concentración en
  // los primeros modelos ni fichas sin ningún enlace relacionado.
  const groupSizes = new Map();
  for (const part of realProducts) {
    const key = part.brand + '|' + part.type;
    groupSizes.set(key, (groupSizes.get(key) ?? 0) + 1);
  }
  for (const part of realProducts) {
    if (groupSizes.get(part.brand + '|' + part.type) > 8) {
      assert.equal(inbound.get(part.id), 8, part.id);
    }
    assert.ok(!related.get(part.id).some((rel) => rel.id === part.id), 'sin autoenlace: ' + part.id);
  }
});

test('la ficha con ASIN verificado enlaza directo a Amazon y sin ASIN busca', () => {
  const withAsin = realProducts.find((part) => part.id === 'ryzen-7600');
  assert.ok(partPage(withAsin, '3.11').includes('https://www.amazon.es/dp/B0BMQJWBDM?tag=piezaclave-21'));
  const withoutAsin = realProducts.find((part) => part.ean && part.id !== 'ryzen-7600'
    && !partPage(part, '3.11').includes('/dp/'));
  assert.ok(withoutAsin, 'hay fichas sin ASIN');
  assert.ok(partPage(withoutAsin, '3.11').includes('https://www.amazon.es/s?k='));
});

test('la categoría lleva BreadcrumbList y el encabezado de relacionados concuerda', async () => {
  const {categoryPage} = await import('../scripts/generate-static.mjs');
  const gpu = realProducts.filter((part) => part.type === 'gpu');
  const html = categoryPage('gpu', gpu, '3.11');
  const parsed = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]+?)<\/script>/)[1]);
  const breadcrumb = parsed.find((item) => item['@type'] === 'BreadcrumbList');
  assert.ok(breadcrumb, 'BreadcrumbList en categoría');
  assert.equal(breadcrumb.itemListElement.length, 2);
  assert.equal(breadcrumb.itemListElement[1].item, 'https://piezaclavepc.es/tarjetas-graficas/');
  const part = gpu.find((item) => item.brand === 'ASUS');
  const related = gpu.filter((other) => other.brand === 'ASUS' && other.id !== part.id).slice(0, 8);
  assert.ok(partPage(part, '3.11', {related}).includes('<h2>Otras tarjetas gráficas de ASUS</h2>'));
  const board = realProducts.find((item) => item.type === 'board' && item.brand === 'MSI');
  const boardRelated = realProducts
    .filter((other) => other.type === 'board' && other.brand === 'MSI' && other.id !== board.id).slice(0, 8);
  assert.ok(partPage(board, '3.11', {related: boardRelated}).includes('<h2>Otras placas base de MSI</h2>'));
});

test('la meta descripción corta en límite de frase y no deja palabras colgando', async () => {
  const {metaDescription} = await import('../scripts/generate-static.mjs');
  const bySentence = metaDescription('Nombre (REF): especificaciones verificadas. '
    + 'Resumen con datos del fabricante y detalle suficiente para la ficha. '
    + 'Compáralo y añádelo a tu montaje en PiezaClave con el resto del catálogo.');
  assert.ok(bySentence.length <= 155);
  assert.ok(bySentence.endsWith('.'), bySentence);
  const long = metaDescription('Palabra '.repeat(30) + 'de la ficha');
  assert.ok(long.length <= 155);
  assert.ok(!/\b(de|la|el|y|en|con)…$/.test(long), long);
  // Punto final justo en el límite max - 1 y texto sin espacios.
  const exactSentence = 'A'.repeat(154) + '. Siguiente frase.';
  assert.equal(metaDescription(exactSentence), 'A'.repeat(154) + '.');
  const noSpaces = metaDescription('x'.repeat(200));
  assert.equal(noSpaces.length, 155);
  assert.ok(noSpaces.endsWith('…'));
});

test('los disipadores relacionados agrupan aire con aire y líquidas por radiador', async () => {
  const {relatedByPartId} = await import('../scripts/generate-static.mjs');
  const related = relatedByPartId(realProducts);
  const coolerClass = (p) => p.spec?.radiatorClass
    ? `AIO-${p.spec.radiatorClass}`
    : (p.spec?.height ? 'aire' : (p.spec?.sockets?.[0] ?? ''));
  const coolers = realProducts.filter((p) => p.type === 'cooler');
  const counts = new Map();
  for (const c of coolers) {
    const k = c.brand + '|' + coolerClass(c);
    counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  let checked = 0;
  for (const c of coolers) {
    const cls = coolerClass(c);
    const list = related.get(c.id);
    assert.equal(new Set(list.map((p) => p.id)).size, list.length, 'sin duplicados: ' + c.id);
    if (counts.get(c.brand + '|' + cls) > 8) {
      checked++;
      const sameClass = list.filter((rel) => coolerClass(rel) === cls).length;
      assert.ok(sameClass >= 6, `${c.id} (${cls}) solo enlaza ${sameClass}/8 de su clase`);
    }
  }
  assert.ok(checked > 100, 'cubre grupos grandes de disipadores: ' + checked);
});

test('cada categoría lleva editorial, FAQ visible y FAQPage coincidente', async () => {
  const {categoryPage, categoryEditorial} = await import('../scripts/generate-static.mjs');
  for (const [type] of categoryPages) {
    const parts = realProducts.filter((part) => part.type === type);
    const html = categoryPage(type, parts, '3.11');
    const ed = categoryEditorial[type];
    assert.ok(ed, 'editorial de ' + type);
    assert.ok(html.includes('Qué mirar al elegir'), type);
    assert.ok(html.includes('Preguntas frecuentes'), type);
    assert.ok(html.includes('href="/#real-builder"'), type);
    assert.ok(html.includes('href="/#catalogo-real"'), type);
    if (type === 'cpu') {
      assert.ok(html.includes('href="/?benchmarks=cpu#gaming"'), type + ': enlace a benchmarks CPU');
    } else if (type === 'gpu') {
      assert.ok(html.includes('href="/#gaming"'), type + ': enlace a benchmarks GPU');
    }
    assert.match(html, /<section class="static-brand">\s*<h3>/, type + ': marcas en h3');
    assert.doesNotMatch(html, /<section class="static-brand">\s*<h2>/, type + ': sin h2 en marcas');
    const parsed = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]+?)<\/script>/)[1]);
    const faq = parsed.find((item) => item['@type'] === 'FAQPage');
    assert.ok(faq, 'FAQPage en ' + type);
    assert.equal(faq.mainEntity.length, ed.faqs.length);
    const faqSection = html.match(/<section class="static-editorial static-faq">([\s\S]+?)<\/section>/)?.[1] ?? '';
    const escHtml = (value) => String(value)
      .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;').replaceAll("'", '&#39;');
    for (const [q, a] of ed.faqs) {
      assert.ok(faqSection.includes(`<h3>${escHtml(q)}</h3>`), type + ': ' + q);
      assert.ok(faqSection.includes(`<p>${escHtml(a)}</p>`), type + ': respuesta visible de ' + q);
    }
    for (const id of ed.featured) {
      const part = parts.find((item) => item.id === id);
      assert.ok(part, type + ': destacado existe ' + id);
      assert.ok(html.includes('href="' + partPath(part) + '"'), type + ': enlace a ' + id);
    }
    const meta = html.match(/<meta name="description" content="([^"]+)">/)[1];
    assert.ok(meta.length <= 155, type + ': meta ' + meta.length);
  }
});

test('el sufijo de marca solo va en títulos de ficha que caben en 60 caracteres y no hay duplicados', async () => {
  const {partTitle, duplicatedTitleIds} = await import('../scripts/generate-static.mjs');
  const duplicated = duplicatedTitleIds(realProducts);
  const titles = realProducts.map((part) => partTitle(part, {disambiguate: duplicated.has(part.id)}));
  assert.equal(new Set(titles).size, titles.length, '0 títulos duplicados tras el recorte');
  for (const title of titles) {
    if (title.endsWith(' | PiezaClave')) {
      assert.ok(title.length <= 60, 'con sufijo cabe: ' + title);
    } else {
      assert.ok((title + ' | PiezaClave').length > 60, 'sin sufijo solo si no cabía: ' + title);
    }
  }
});

test('las guías por presupuesto usan piezas reales compatibles, sin precios y con FAQ', async () => {
  const {guidePage, guidesIndexPage, guidePath, guideSelection} = await import('../scripts/generate-static.mjs');
  const escHtml = (value) => String(value)
    .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;').replaceAll("'", '&#39;');
  assert.equal(budgetGuides.length, 3);
  for (const guide of budgetGuides) {
    assert.ok(guide.meta.length <= 155, guide.slug + ': meta fuente sin truncar (' + guide.meta.length + ')');
    assert.ok(guide.summary && guide.summary.includes(','), guide.slug + ': resumen completo para /guias/');
    const html = guidePage(guide, realProducts, '3.11');
    assert.ok(html.includes('orientativo'), guide.slug + ': presupuesto orientativo declarado');
    assert.ok(html.includes('href="/#real-builder"'), guide.slug + ': CTA al configurador');
    assert.ok(html.includes('<meta property="og:type" content="article">'), guide.slug + ': og:type article');
    const buildHref = html.match(/href="(\/\?montaje-real=[^"]+)"/)?.[1];
    assert.ok(buildHref, guide.slug + ': enlace precargado al configurador');
    const code = new URL('https://piezaclavepc.es' + buildHref).searchParams.get('montaje-real');
    const parsedBuild = parseRealBuildCode(code);
    assert.ok(parsedBuild, guide.slug + ': código de montaje válido');
    const selection = guideSelection(guide, realProducts);
    assert.deepEqual(parsedBuild, selection, guide.slug + ': montaje precargado coincide');
    const checks = realChecks(selection);
    assert.deepEqual(checks.issues, [], guide.slug + ': sin incompatibilidades');
    assert.ok(!checks.warnings.some((warning) => /RAM|disipador/i.test(warning)),
      guide.slug + ': sin conflictos de RAM/disipador: ' + checks.warnings.join(' | '));
    for (const [id] of guide.parts) {
      const part = realProducts.find((item) => item.id === id);
      assert.ok(part, guide.slug + ': pieza existe ' + id);
      assert.ok(!part.browseOnly, guide.slug + ': pieza seleccionable ' + id);
      assert.ok(html.includes('href="' + partPath(part) + '"'), guide.slug + ': enlace a ' + id);
    }
    const parsed = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]+?)<\/script>/)[1]);
    const article = parsed.find((item) => item['@type'] === 'Article');
    assert.ok(article?.author?.name === 'PiezaClave' && article?.publisher?.name === 'PiezaClave' && article?.dateModified && article?.mainEntityOfPage?.['@id'],
      guide.slug + ': Article completo');
    const faq = parsed.find((item) => item['@type'] === 'FAQPage');
    assert.ok(faq, guide.slug + ': FAQPage');
    assert.equal(faq.mainEntity.length, guide.faqs.length);
    const faqSection = html.match(/<section class="static-editorial static-faq">([\s\S]+?)<\/section>/)?.[1] ?? '';
    for (const [q, a] of guide.faqs) {
      assert.ok(faqSection.includes(`<h3>${escHtml(q)}</h3>`), guide.slug + ': ' + q);
      assert.ok(faqSection.includes(`<p>${escHtml(a)}</p>`), guide.slug + ': respuesta visible de ' + q);
    }
    const list = parsed.find((item) => item['@type'] === 'ItemList');
    assert.equal(list.itemListElement.length, guide.parts.length);
    assert.ok(!JSON.stringify(parsed).includes('offers'), guide.slug + ': sin ofertas inventadas');
    const meta = html.match(/<meta name="description" content="([^"]+)">/)[1];
    assert.ok(meta.length <= 155 && !meta.endsWith('…'), guide.slug + ': meta completa (' + meta.length + ') ' + meta);
    assert.ok(sitemapXml(realProducts, '2026-12-12').includes('<loc>https://piezaclavepc.es' + guidePath(guide) + '</loc>'));
  }
  const index = guidesIndexPage('3.11');
  assert.ok(index.includes('href="/#real-builder"'), 'índice enlaza al configurador');
  for (const guide of budgetGuides) {
    assert.ok(index.includes('href="' + guidePath(guide) + '"'), guide.slug);
    assert.ok(index.includes(escHtml(guide.summary)), guide.slug + ': resumen completo en el índice');
  }
});

test('los títulos de categoría apuntan a la búsqueda grande y caben en 60 caracteres', async () => {
  const {categoryPage} = await import('../scripts/generate-static.mjs');
  const titles = new Set();
  for (const [type] of categoryPages) {
    const html = categoryPage(type, realProducts.filter((part) => part.type === type), '3.11');
    const title = html.match(/<title>([^<]+)<\/title>/)[1];
    assert.ok(title.length <= 60, type + ': ' + title.length + ' ' + title);
    assert.ok(title.endsWith(' | PiezaClave'), type);
    titles.add(title);
  }
  assert.equal(titles.size, 8);
  const gpu = categoryPage('gpu', realProducts.filter((part) => part.type === 'gpu'), '3.11');
  assert.ok(gpu.includes('<title>Tarjetas gráficas'));
  const board = categoryPage('board', realProducts.filter((part) => part.type === 'board'), '3.11');
  assert.ok(board.includes('<title>Placas base'));
});

test('las comparativas usan benchmarks documentados, sin precios y con FAQ visible', async () => {
  const {comparisonPage, comparisonsIndexPage, comparisonPath, comparisonStats} = await import('../scripts/generate-static.mjs');
  const escHtml = (value) => String(value)
    .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;').replaceAll("'", '&#39;');
  assert.equal(gpuComparisons.length, 2);
  for (const comparison of gpuComparisons) {
    assert.ok(comparison.meta.length <= 155, comparison.slug + ': meta fuente sin truncar');
    assert.ok(comparison.title.length <= 60, comparison.slug + ': título cabe');
    const stats = comparisonStats(comparison);
    assert.ok(stats.profiles >= 50, comparison.slug + ': perfiles comunes suficientes (' + stats.profiles + ')');
    assert.ok(stats.resolutions.length >= 2, comparison.slug + ': varias resoluciones');
    const html = comparisonPage(comparison, realProducts, '3.11');
    assert.ok(html.includes(stats.profiles + ' perfiles comunes'), comparison.slug + ': cifra visible de perfiles');
    for (const {resolution, profiles} of stats.resolutions) {
      assert.ok(html.includes('<strong>' + resolution + ':</strong>'), comparison.slug + ': ' + resolution + ' visible');
      assert.ok(html.includes('(' + profiles + ' perfiles)'), comparison.slug + ': conteo ' + resolution);
    }
    assert.ok(html.includes('href="/#real-builder"'), comparison.slug + ': CTA al configurador');
    assert.ok(html.includes('href="/#gaming"'), comparison.slug + ': enlace a benchmarks');
    assert.ok(html.includes('<meta property="og:type" content="article">'), comparison.slug + ': og:type article');
    for (const side of [comparison.a, comparison.b]) {
      const part = realProducts.find((item) => item.id === side.partId);
      assert.ok(part && !part.browseOnly, comparison.slug + ': pieza real seleccionable ' + side.partId);
      assert.ok(html.includes('href="' + partPath(part) + '"'), comparison.slug + ': enlace a ' + side.partId);
    }
    const parsed = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]+?)<\/script>/)[1]);
    const article = parsed.find((item) => item['@type'] === 'Article');
    assert.ok(article?.author?.name === 'PiezaClave' && article?.publisher?.name === 'PiezaClave' && article?.dateModified && article?.mainEntityOfPage?.['@id'],
      comparison.slug + ': Article completo');
    const faqSection = html.match(/<section class="static-editorial static-faq">([\s\S]+?)<\/section>/)?.[1] ?? '';
    for (const [q, a] of comparison.faqs) {
      assert.ok(faqSection.includes(`<h3>${escHtml(q)}</h3>`), comparison.slug + ': ' + q);
      assert.ok(faqSection.includes(`<p>${escHtml(a)}</p>`), comparison.slug + ': respuesta visible de ' + q);
    }
    assert.ok(!JSON.stringify(parsed).includes('offers'), comparison.slug + ': sin ofertas inventadas');
    const meta = html.match(/<meta name="description" content="([^"]+)">/)[1];
    assert.ok(meta.length <= 155 && !meta.endsWith('…'), comparison.slug + ': meta completa');
    assert.ok(sitemapXml(realProducts, '2026-12-12').includes('<loc>https://piezaclavepc.es' + comparisonPath(comparison) + '</loc>'));
  }
  const index = comparisonsIndexPage('3.11');
  for (const comparison of gpuComparisons) {
    assert.ok(index.includes('href="' + comparisonPath(comparison) + '"'), comparison.slug);
    assert.ok(index.includes(escHtml(comparison.summary)), comparison.slug + ': resumen en el índice');
  }
});
