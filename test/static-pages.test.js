import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, readFile, readdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {realProducts, realChecks, parseRealBuildCode} from '../public/real-catalog.js';
import {categoryPages, budgetGuides, valueGuides, resolutionGuides, usageGuides, howToGuides, gpuComparisons, partPath, categoryPath, partPage, partTitle, partMetaDescription, partPriceQuote, partEditorialLinks, sitemapXml, isIndexableSitemapUrl, redirectsFile, legacyFeaturedIds, generateStatic, privacyPage, privacyUpdatedOn, trustPages, trustPage, trustUpdatedOn} from '../scripts/generate-static.mjs';
import {guidePrices} from './fixtures/guide-prices.js';

// Sin conflictos. Solo se admiten avisos de velocidad o de USB-C frontal, y solo si
// la guía los explica en el texto de una de las piezas que monta.
const explainedWarnings = [
  [/^El SSD es PCIe 4\.0, .*máximo PCIe 3\.0 documentado/, /limitadas a PCIe 3\.0/],
  [/^La placa no tiene conector interno USB-C frontal/, /USB-C frontal queda sin servicio/],
  [/^El USB-C frontal de la caja admite 10 Gbit\/s/, /USB-C frontal es de 5 Gbit\/s/],
];
function assertGuideChecks({parts, alternatives = {}}, selection, message) {
  const {issues, warnings, count} = realChecks(selection);
  assert.deepEqual({issues, count}, {issues: [], count: 8}, message);
  const text = Object.values(selection)
    .map((id) => parts.find(([own]) => own === id)?.[2] ?? Object.values(alternatives).find(([own]) => own === id)?.[1] ?? '')
    .join(' ');
  for (const warning of warnings) {
    const rule = explainedWarnings.find(([pattern]) => pattern.test(warning));
    assert.ok(rule, message + ': ' + warning);
    assert.match(text, rule[1], message + ': la guía no explica «' + warning + '»');
  }
}

test('cada ficha tiene una URL única y segura bajo su categoría', () => {
  const paths = realProducts.map(partPath);
  assert.equal(new Set(paths).size, realProducts.length);
  for (const path of paths) assert.match(path, /^\/[a-z-]+\/[a-z0-9-]+\/$/);
  assert.equal(categoryPages.length, 8);
});

test('la ficha estática lleva canonical, especificaciones, aviso y datos estructurados', () => {
  const part = realProducts.find((p) => p.ean?.length === 13);
  const html = partPage(part, '3.11', {prices: []});
  assert.ok(html.includes(`<link rel="canonical" href="https://piezaclavepc.es${partPath(part)}">`), 'canonical');
  assert.ok(html.includes('Programa de Afiliados de Amazon EU'), 'aviso de afiliación');
  assert.ok(html.includes('tag=piezaclave-21'), 'enlace de afiliado con el ID');
  assert.ok(html.includes('rel="sponsored noopener noreferrer"'), 'enlace patrocinado');
  assert.ok(html.includes(`href="/?anadir=${part.id}"`), 'CTA que añade la pieza');
  const parsed = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]+?)<\/script>/)[1]);
  const jsonLd = (Array.isArray(parsed) ? parsed : [parsed]).find((item) => item['@type'] === 'WebPage');
  assert.ok(jsonLd, 'sin oferta vigente, WebPage');
  assert.ok(!JSON.stringify(parsed).includes('"Product"'), 'sin Product que Google daría por inválido');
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
  assert.equal(locs, 1 + 8 + 1 + budgetGuides.length + valueGuides.length + resolutionGuides.length + usageGuides.length + howToGuides.length + 1 + gpuComparisons.length + 1 + trustPages.length + realProducts.length);
  assert.ok(xml.includes('<loc>https://piezaclavepc.es/tarjetas-graficas/</loc>'));
  assert.ok(xml.includes(`<loc>https://piezaclavepc.es${partPath(realProducts[0])}</loc>`));
});

test('el sitemap anuncia solo las fotos Icecat, nunca las de tienda', () => {
  const xml = sitemapXml(realProducts, '2026-12-17');
  assert.ok(xml.includes('xmlns:image="http://www.google.com/schemas/sitemap-image/1.1"'));
  const withIcecat = realProducts.filter((p) => p.image?.source === 'icecat' && p.image.src?.startsWith('https://images.icecat.biz/'));
  assert.ok(withIcecat.length > 1000, 'fichas con foto Icecat: ' + withIcecat.length);
  assert.equal(xml.match(/<image:image>/g).length, withIcecat.length);
  assert.equal(xml.match(/<image:loc>https:\/\/images\.icecat\.biz\//g).length, withIcecat.length);
  const sample = withIcecat[0];
  assert.ok(xml.includes(`<loc>https://piezaclavepc.es${partPath(sample)}</loc>`));
  assert.ok(xml.includes(`<image:loc>${sample.image.src}</image:loc>`));
  assert.ok(xml.includes('<image:title>'));
  // Ningún host de tienda/feed en el sitemap de imágenes.
  for (const host of ['vtexassets', 'pcbox', 'beep', 'mediamarkt', 'neobyte', 'aussar']) {
    assert.ok(!xml.toLowerCase().includes(host), host);
  }
  const without = realProducts.find((p) => !p.image?.src);
  const line = xml.split('\n').find((l) => l.includes(`<loc>https://piezaclavepc.es${partPath(without)}</loc>`));
  assert.ok(line && !line.includes('<image:image>'), 'ficha sin Icecat sin imagen');
});

test('la generación escribe una página por categoría y ficha', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'piezaclave-static-'));
  const outDir = pathToFileURL(dir + '/');
  const warnings = [];
  const guideNow = Date.parse('2026-12-18T16:00:00.000Z');
  const pages = await generateStatic({
    outDir, today: '2026-12-12', version: '3.11', now: guideNow, prices: guidePrices, warn: (message) => warnings.push(message),
  });
  assert.equal(pages, 8 + 1 + budgetGuides.length + valueGuides.length + resolutionGuides.length + usageGuides.length + howToGuides.length + 1 + gpuComparisons.length + 1 + trustPages.length + realProducts.length);
  // La fixture solo lleva precios de las guías: los ejemplos se prueban aparte.
  assert.deepEqual(warnings.filter((message) => message.includes('[ALERTA guias]')), [], 'sin alertas de guías con el snapshot de producción');
  const gpu = realProducts.filter((p) => p.type === 'gpu');
  const category = await readFile(join(dir, 'tarjetas-graficas', 'index.html'), 'utf8');
  // Listado completo por marca y el enlace a la propia categoría en la nav
  // inferior. Las ofertas con foto van aparte, en #ofertas.
  assert.equal(category.match(/<li><a href="\/tarjetas-graficas\//g).length,
    gpu.length + 1);
  const sample = gpu[0];
  const ficha = await readFile(join(dir, 'tarjetas-graficas', sample.id, 'index.html'), 'utf8');
  assert.ok(ficha.includes(sample.brand + ' ' + sample.model.replaceAll('&', '&amp;')));
  const sitemap = await readFile(join(dir, 'sitemap.xml'), 'utf8');
  assert.equal(sitemap.match(/<loc>/g).length, 1 + 8 + 1 + budgetGuides.length + valueGuides.length + resolutionGuides.length + usageGuides.length + howToGuides.length + 1 + gpuComparisons.length + 1 + trustPages.length + realProducts.length);
  const entries = await readdir(dir);
  assert.equal(entries.length, 18 + trustPages.length, '8 categorías, guías, comparativas, privacidad, páginas de confianza, buscador, tres iconos y og:image del build, sitemap y redirecciones');
  const guidesIndex = await readFile(join(dir, 'guias', 'index.html'), 'utf8');
  assert.ok(guidesIndex.includes('<h1>Guías de PC gaming</h1>'));
  for (const guide of budgetGuides) {
    const guideHtml = await readFile(join(dir, 'guias', guide.slug, 'index.html'), 'utf8');
    assert.ok(guideHtml.includes(guide.budget), guide.slug);
  }
  for (const guide of valueGuides) {
    const guideHtml = await readFile(join(dir, 'guias', guide.slug, 'index.html'), 'utf8');
    assert.ok(guideHtml.includes('<h1>' + guide.heading + '</h1>'), guide.slug);
    assert.ok(guidesIndex.includes('href="/guias/' + guide.slug + '/"'), guide.slug + ' en el índice');
  }
  for (const guide of [...resolutionGuides, ...usageGuides, ...howToGuides]) {
    const guideHtml = await readFile(join(dir, 'guias', guide.slug, 'index.html'), 'utf8');
    assert.ok(guideHtml.includes('<h1>' + guide.heading), guide.slug);
    assert.ok(guidesIndex.includes('href="/guias/' + guide.slug + '/"'), guide.slug + ' en el índice');
  }
  assert.ok(categoryPath('gpu') === '/tarjetas-graficas/');
});

test('las rutas heredadas de fichas destacadas redirigen a su URL con categoría', () => {
  const redirects = redirectsFile(realProducts);
  assert.ok(redirects.startsWith('/componentes/ / 301\n'));
  assert.equal(redirects.trim().split('\n').length, 1 + legacyFeaturedIds.length * 2 + 2);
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
  // Todas las fichas, también las de grupos marca+categoría pequeños que
  // completan con otras marcas, quedan con exactamente 8 relacionados
  // salientes y 8 entrantes: ni concentración en los primeros modelos ni
  // fichas huérfanas de enlazado relacionado.
  for (const part of realProducts) {
    const list = related.get(part.id);
    assert.equal(list.length, 8, 'salientes: ' + part.id);
    assert.equal(inbound.get(part.id), 8, 'entrantes: ' + part.id);
    assert.equal(new Set(list.map((rel) => rel.id)).size, list.length,
      'sin duplicados: ' + part.id);
    assert.ok(list.every((rel) => rel.type === part.type),
      'misma categoría: ' + part.id);
    assert.ok(!list.some((rel) => rel.id === part.id), 'sin autoenlace: ' + part.id);
  }
  // La única RAM Gigabyte completaba con cero relacionados; ahora enlaza
  // a ocho DDR5 de otras marcas y el encabezado no atribuye la lista a
  // Gigabyte.
  const sole = realProducts.find((part) => part.id === 'gigabyte-aorus-rgb-32-6000-cl40');
  assert.ok(related.get(sole.id).every((rel) => rel.brand !== sole.brand));
  const soleHtml = partPage(sole, '3.11', {related: related.get(sole.id)});
  assert.ok(soleHtml.includes('<h2>Otros módulos de memoria RAM</h2>'),
    'encabezado sin marca con relacionados de otras marcas');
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

test('las refrigeraciones relacionadas agrupan aire con aire y líquidas por radiador', async () => {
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
  assert.ok(checked > 100, 'cubre grupos grandes de refrigeración: ' + checked);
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
      assert.ok(html.includes('href="/#gaming-cpu"'), type + ': enlace a benchmarks CPU');
    } else if (type === 'gpu') {
      assert.ok(html.includes('href="/#gaming"'), type + ': enlace a benchmarks GPU');
    }
    // Enlazado categoría↔guías: las ocho enlazan al índice de guías con
    // texto que cubre presupuesto y calidad precio, y la que tiene guía
    // «mejor X calidad precio» propia enlaza además a ella; ninguna otra
    // categoría enlaza a una guía calidad precio ajena.
    assert.ok(html.includes('<a href="/guias/">guías de montaje por presupuesto, resolución, uso y calidad precio</a>'),
      type + ': enlace al índice de guías');
    if (type === 'cpu' || type === 'gpu') {
      assert.ok(html.includes('href="/guias/pc-gaming-1440p/"'), type + ': enlace a la guía 1440p');
    } else {
      assert.ok(!html.includes('href="/guias/pc-gaming-1440p/"'), type + ': sin enlace a la guía 1440p');
    }
    const ownGuide = valueGuides.find((guide) => guide.type === type);
    if (ownGuide) {
      assert.ok(html.includes('href="/guias/' + ownGuide.slug + '/"'), type + ': enlace a su guía calidad precio');
    } else {
      assert.ok(!html.includes('href="/guias/mejor-'), type + ': sin guía calidad precio ajena');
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

test('la ficha enlaza a benchmarks, comparativas de GPU y guías donde forma parte del montaje', async () => {
  const {guidePath, comparisonPath} = await import('../scripts/generate-static.mjs');
  const cpu = realProducts.find((part) => part.id === 'ryzen-5500');
  const cpuHtml = partPage(cpu, '3.11');
  assert.ok(cpuHtml.includes('<h2>Guías y benchmarks</h2>'));
  assert.ok(cpuHtml.includes('href="/#gaming-cpu"'), 'benchmarks CPU');
  const cpuGuides = budgetGuides.filter((guide) => guide.parts.some(([id]) => id === cpu.id));
  assert.ok(cpuGuides.length > 0, 'CPU en al menos una guía');
  for (const guide of cpuGuides) assert.ok(cpuHtml.includes(`href="${guidePath(guide)}"`), guide.slug);
  const cpu1440 = realProducts.find((part) => part.id === 'ryzen-5600');
  const cpu1440Html = partPage(cpu1440, '3.11');
  assert.ok(cpu1440Html.includes('href="/guias/pc-gaming-1440p/"'), 'ryzen-5600 enlaza a guía 1440p');
  const cpuUsage = realProducts.find((part) => part.id === 'ryzen-7600');
  const cpuUsageHtml = partPage(cpuUsage, '3.11');
  assert.ok(cpuUsageHtml.includes('href="/guias/pc-streaming-gaming/"'), 'ryzen-7600 enlaza a guía streaming');
  assert.ok(cpuUsageHtml.includes('href="/guias/pc-gaming-silencioso/"'), 'ryzen-7600 enlaza a guía silencioso');

  const gpu = realProducts.find((part) => part.id === 'inno3d-5070-twin-x2');
  const gpuHtml = partPage(gpu, '3.11');
  assert.ok(gpuHtml.includes('href="/#gaming"'), 'benchmarks GPU');
  assert.ok(gpuHtml.includes('href="/comparativas/rtx-5070-vs-rx-9070-xt/"'), 'RTX 5070 enlaza a su comparativa');
  assert.ok(gpuHtml.includes('href="/comparativas/rtx-5070-vs-rx-9070/"'), 'RTX 5070 enlaza también a la comparativa contra la RX 9070');
  const gpuGuides = budgetGuides.filter((guide) => guide.parts.some(([id]) => id === gpu.id));
  assert.ok(gpuGuides.length > 0, 'GPU en al menos una guía');
  for (const guide of gpuGuides) assert.ok(gpuHtml.includes(`href="${guidePath(guide)}"`), guide.slug);

  // Alternativa de una guía de resolución y modelo de guía de uso.
  const alt1440 = realProducts.find((part) => part.id === 'gigabyte-rx9070-gaming-oc');
  assert.ok(partEditorialLinks(alt1440).some(([href]) => href === '/guias/pc-gaming-1440p/'),
    'alternativa en guía 1440p enlazada');
  assert.ok(partEditorialLinks(alt1440).some(([href]) => href === '/comparativas/rtx-5070-vs-rx-9070/'),
    'RX 9070 enlaza a su comparativa contra la RTX 5070');
  assert.ok(!partEditorialLinks(alt1440).some(([href]) => href === '/comparativas/rtx-5070-vs-rx-9070-xt/'),
    'RX 9070 no se enlaza como RX 9070 XT');
  const quietCase = realProducts.find((part) => part.id === 'bequiet-pure-base-501-black');
  assert.ok(partEditorialLinks(quietCase).some(([href]) => href === '/guias/pc-gaming-silencioso/'),
    'caja de guía silenciosa enlazada');

  // Comparativas de GPU: coinciden por chip y VRAM exactos, sin mezclar 8 GB ni Ti.
  const other5070 = realProducts.find((part) => part.id === 'msi-5070-ventus-oc');
  assert.ok(partEditorialLinks(other5070).some(([href]) => href === '/comparativas/rtx-5070-vs-rx-9070-xt/'),
    'otra RTX 5070 enlaza a la comparativa de su chip');
  const gpu5070Ti = realProducts.find((part) => part.id === 'msi-5070ti-ventus-oc');
  assert.ok(partEditorialLinks(gpu5070Ti).some(([href]) => href === '/comparativas/rtx-5080-vs-rtx-5070-ti/'),
    'RTX 5070 Ti enlaza a su comparativa contra la RTX 5080');
  assert.ok(!partEditorialLinks(gpu5070Ti).some(([href]) => href === '/comparativas/rtx-5070-vs-rx-9070-xt/'),
    'RTX 5070 Ti no se enlaza como RTX 5070');
  const gpu5060Ti16 = realProducts.find((part) => part.id === 'msi-5060ti-ventus-oc-plus');
  assert.ok(partEditorialLinks(gpu5060Ti16).some(([href]) => href === '/comparativas/rtx-5060-ti-16gb-vs-rx-9060-xt-16gb/'),
    'RTX 5060 Ti 16 GB enlaza a su comparativa');
  const gpu5060Ti8 = realProducts.find((part) => part.id === 'msi-5060ti-ventus-oc-plus-8g');
  assert.ok(!partEditorialLinks(gpu5060Ti8).some(([href]) => href.startsWith('/comparativas/')),
    'RTX 5060 Ti 8 GB no se enlaza a la comparativa de 16 GB');
  const gpu9060Xt8 = realProducts.find((part) => part.id === 'gigabyte-rx9060xt-gaming-oc-8g');
  assert.ok(!partEditorialLinks(gpu9060Xt8).some(([href]) => href.startsWith('/comparativas/')),
    'RX 9060 XT 8 GB no se enlaza a la comparativa de 16 GB');

  const inAnyGuide = (part) => [
    ...budgetGuides.filter((guide) => guide.parts.some(([id]) => id === part.id)
      || Object.values(guide.alternatives ?? {}).some(([altId]) => altId === part.id)),
    ...[...resolutionGuides, ...usageGuides].filter((guide) =>
      guide.builds.some((build) => build.parts.some(([id]) => id === part.id)
        || build.alternative?.[0] === part.id
        || Object.values(build.alternatives ?? {}).some(([altId]) => altId === part.id))),
  ].map((guide) => guidePath(guide));

  const repeated = realProducts.find((part) => part.type !== 'cpu' && part.type !== 'gpu'
    && inAnyGuide(part).length > 1);
  assert.ok(repeated, 'pieza repetida en varias guías');
  assert.deepEqual(partEditorialLinks(repeated).map(([href]) => href), inAnyGuide(repeated));

  const plain = realProducts.find((part) => part.type === 'case' && inAnyGuide(part).length === 0);
  assert.ok(plain, 'caja fuera de guías');
  assert.deepEqual(partEditorialLinks(plain), []);
  assert.ok(!partPage(plain, '3.11').includes('<h2>Guías y benchmarks</h2>'));

  const validComparisons = new Set(gpuComparisons.map((c) => comparisonPath(c)));
  for (const part of realProducts) {
    const links = partEditorialLinks(part);
    assert.equal(new Set(links.map(([href]) => href)).size, links.length, part.id + ': sin enlaces duplicados');
    if (part.type === 'cpu') assert.ok(links.some(([href]) => href === '/#gaming-cpu'), part.id);
    if (part.type === 'gpu') assert.ok(links.some(([href]) => href === '/#gaming'), part.id);
    for (const [href] of links) {
      if (href.startsWith('/comparativas/')) {
        assert.equal(part.type, 'gpu', part.id + ': solo GPU enlaza a comparativas de GPU');
        assert.ok(validComparisons.has(href), part.id + ': comparativa existente ' + href);
      }
    }
  }
});

test('la ficha estructura hero, especificaciones divididas y jerarquía de acciones', async () => {
  const withPhoto = realProducts.find((part) => part.id === 'asus-5070-dual-oc');
  const html = partPage(withPhoto, '3.25');
  assert.ok(html.includes('<section class="part-hero">'), 'hero presente');
  assert.ok(html.includes('class="part-media'), 'contenedor de foto');
  assert.ok(html.includes('class="button part-cta"'), 'CTA principal destacada');
  assert.ok(html.includes('class="button part-amz"'), 'CTA secundaria de Amazon diferenciada');
  assert.ok(html.includes('<dl class="real-spec-grid part-spec-main">'), 'lo importante a la vista');
  assert.ok(html.includes('<summary>Ver todos los datos</summary>'), 'el resto, plegado');
  assert.ok(html.includes('<p class="part-note">'), 'nota aclaratoria junto a las acciones');
  const hero = html.match(/<section class="part-hero">([\s\S]+?)<\/section>/)[1];
  const summary = hero.match(/<p class="static-summary">([^<]+)</)[1];
  assert.equal(hero.split(summary).length, 2, 'el resumen, una sola vez');
  assert.ok(!hero.includes('<dl'), 'los datos sueltos van en Especificaciones, no repetidos arriba');
  assert.ok(!hero.includes('Referencia del fabricante'), 'referencia fuera del hero');
  assert.ok(!hero.includes('EAN'), 'EAN fuera del hero');
  assert.ok(html.includes(`<p class="static-evidence">Ficha revisada:`), 'evidencia al pie');
  assert.ok(html.match(/<p class="static-evidence">[^<]*Referencia del fabricante: /), 'referencia discreta al pie');

  const informative = realProducts.find((part) => part.browseOnly);
  const infoHtml = partPage(informative, '3.25');
  assert.ok(infoHtml.includes('Solo consulta'), 'etiqueta de solo consulta en fichas informativas');
  assert.ok(infoHtml.includes('Ficha solo informativa'), 'nota de ficha solo informativa');
});

test('las guías por presupuesto usan piezas reales compatibles, precios observados y benchmarks documentados', async () => {
  const {guidePage, guidesIndexPage, guidePath, guideSelection, resolutionBenchmark} = await import('../scripts/generate-static.mjs');
  const {games} = await import('../public/gaming-data.js');
  const {campaigns} = await import('../public/gaming-campaigns.js');
  const guideNow = Date.parse('2026-12-18T16:00:00.000Z');
  const publishedPrices = guidePrices;
  const {pricesFor} = await import('../public/price-view.js');
  const escHtml = (value) => String(value)
    .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;').replaceAll("'", '&#39;');
  assert.equal(budgetGuides.length, 5);
  assert.deepEqual(budgetGuides.map((guide) => guide.slug), [
    'pc-gaming-800-euros', 'pc-gaming-1000-euros', 'pc-gaming-1500-euros',
    'pc-gaming-2000-euros', 'pc-gaming-2500-euros',
  ]);
  for (const guide of budgetGuides) {
    assert.ok(guide.meta.length <= 155, guide.slug + ': meta fuente sin truncar (' + guide.meta.length + ')');
    assert.ok(guide.summary && guide.summary.includes(','), guide.slug + ': resumen completo para /guias/');
    const budgetCents = Number(guide.budget.replace(/[^\d]/g, '')) * 100;
    const html = guidePage(guide, realProducts, '3.11', {now: guideNow, prices: guidePrices});
    assert.ok(html.includes('orientativo'), guide.slug + ': presupuesto orientativo declarado');
    assert.ok(html.includes('<p class="static-summary">' + escHtml(guide.summary) + '</p>'), guide.slug + ': resumen visible');
    assert.ok(html.includes('href="/#real-builder"'), guide.slug + ': CTA al configurador');
    assert.ok(html.includes('href="/#catalogo-real"'), guide.slug + ': enlace al catálogo real');
    assert.ok(html.includes('href="/#gaming"'), guide.slug + ': enlace a benchmarks');
    assert.ok(html.includes('href="/#gaming-cpu"'), guide.slug + ': enlace a benchmarks de CPU');
    assert.ok(html.includes('<meta property="og:type" content="article">'), guide.slug + ': og:type article');
    const buildHref = html.match(/href="(\/\?montaje-real=[^"]+)"/)?.[1];
    assert.ok(buildHref, guide.slug + ': enlace precargado al configurador');
    const code = new URL('https://piezaclavepc.es' + buildHref).searchParams.get('montaje-real');
    const parsedBuild = parseRealBuildCode(code);
    assert.ok(parsedBuild, guide.slug + ': código de montaje válido');
    const selection = guideSelection(guide, realProducts);
    assert.deepEqual(parsedBuild, selection, guide.slug + ': montaje precargado coincide');
    assertGuideChecks(guide, selection, guide.slug + ': montaje compatible');
    for (const [id, role, why] of guide.parts) {
      const part = realProducts.find((item) => item.id === id);
      assert.ok(part, guide.slug + ': pieza existe ' + id);
      assert.ok(!part.browseOnly, guide.slug + ': pieza seleccionable ' + id);
      const live = pricesFor(part, publishedPrices, guideNow);
      assert.ok(live.ranked.length > 0, guide.slug + ': precio vivo completo ' + id);
      assert.ok(html.includes('href="' + partPath(part) + '"'), guide.slug + ': enlace a ' + id);
      assert.ok(html.includes('href="' + categoryPath(part.type) + '"'), guide.slug + ': enlace a categoría ' + part.type);
      assert.ok(html.includes('<strong>' + escHtml(role) + ':</strong>'), guide.slug + ': rol visible ' + id);
      assert.ok(html.includes(escHtml(why)), guide.slug + ': justificación visible ' + id);
      const alt = guide.alternatives?.[id];
      assert.ok(alt, guide.slug + ': alternativa por pieza ' + id);
      const altPart = realProducts.find((item) => item.id === alt[0]);
      assert.ok(altPart && !altPart.browseOnly, guide.slug + ': alternativa seleccionable ' + alt[0]);
      assert.equal(altPart.type, part.type, guide.slug + ': alternativa de la misma categoría ' + id);
      const altLive = pricesFor(altPart, publishedPrices, guideNow);
      assert.ok(altLive.ranked.length > 0 || altLive.unranked.length > 0, guide.slug + ': alternativa con precio vivo ' + alt[0]);
      assert.ok(html.includes('href="' + partPath(altPart) + '"'), guide.slug + ': enlace a alternativa ' + alt[0]);
      assert.ok(html.includes(escHtml(alt[1])), guide.slug + ': justificación de alternativa ' + id);
      const swapped = {...selection, [part.type]: altPart.id};
      assertGuideChecks(guide, swapped, guide.slug + ': alternativa compatible ' + alt[0]);
    }
    // Benchmarks documentados: la campaña citada y cada cifra visible coinciden con gaming-data.
    assert.ok(guide.benchmarkCampaign && guide.benchmarkResolution && guide.benchmarkGpu && guide.benchmarks?.length,
      guide.slug + ': benchmark declarado');
    const campaign = campaigns[guide.benchmarkCampaign];
    assert.ok(html.includes(escHtml(campaign.title)), guide.slug + ': campaña citada');
    assert.ok(html.includes(escHtml(campaign.cpu)), guide.slug + ': equipo de la campaña citado');
    for (const example of guide.benchmarks) {
      const bench = resolutionBenchmark(guide, example);
      const game = games.find((item) => item.campaign === guide.benchmarkCampaign && item.name === example[0]);
      const profile = game.profiles.find(([res, settings]) =>
        res === guide.benchmarkResolution && settings === example[1]);
      const row = profile[2].find(([gpu]) => gpu === guide.benchmarkGpu);
      assert.equal(bench.fps, row[1], guide.slug + ': FPS de ' + example[0]);
      assert.equal(bench.low, row[2], guide.slug + ': métrica de fluidez de ' + example[0]);
      const fps = bench.fps.toLocaleString('es-ES', {minimumFractionDigits: 1, maximumFractionDigits: 1});
      assert.ok(html.includes(escHtml(example[0]) + ' (' + escHtml(example[1]) + '): ' + fps + ' FPS medios'),
        guide.slug + ': cifra visible de ' + example[0]);
    }
    // Precio total mezclando tiendas, con un envío por tienda y fecha de observación.
    assert.ok(html.includes('<h2>Precio total del montaje con envío (mezclando tiendas)</h2>'), guide.slug + ': sección de precios');
    for (const store of ['PCBox', 'Beep', 'Neobyte']) {
      assert.ok(html.includes('<strong>' + store + ':</strong>'), guide.slug + ': tienda ' + store);
    }
    assert.ok(html.includes('8 de 8 piezas'), guide.slug + ': total completo 8/8');
    assert.ok(!html.includes('Total no disponible'), guide.slug + ': sin piezas pendientes');
    assert.ok(html.includes('Fecha de observación:'), guide.slug + ': fecha de observación');
    assert.ok(html.includes('Detalle por pieza y tienda elegida'), guide.slug + ': detalle por pieza');
    assert.ok(html.includes('un envío por tienda, no por pieza'), guide.slug + ': criterio de envío único por tienda');
    const totalCents = Number(html.match(/data-total-cents="(\d+)"/)?.[1]);
    assert.ok(totalCents > 0, guide.slug + ': total visible en céntimos');
    assert.ok(totalCents <= budgetCents * 1.02 && totalCents >= budgetCents * 0.85,
      guide.slug + ': total ' + totalCents / 100 + ' € coherente con ' + guide.budget);
    const parsed = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]+?)<\/script>/)[1]);
    const article = parsed.find((item) => item['@type'] === 'Article');
    assert.ok(article?.author?.name === 'PiezaClave' && article?.publisher?.name === 'PiezaClave' &&
      article?.dateModified && article?.mainEntityOfPage?.['@id'] &&
      article?.isPartOf?.['@id'] && article?.articleSection,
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
    assert.ok(index.toLowerCase().includes(escHtml(guide.summary).toLowerCase()), guide.slug + ': resumen completo en el índice');
  }
});

test('las guías suman el total mezclando tiendas con un envío por tienda, fechan la observación y explican piezas sin precio', async () => {
  const {guidePage} = await import('../scripts/generate-static.mjs');
  const guide = budgetGuides.find((item) => item.slug === 'pc-gaming-1000-euros');
  const now = Date.parse('2026-12-18T16:00:00.000Z');
  const observedAtPcbox = '2026-12-18T14:00:00.000Z';
  const expiresAtPcbox = '2026-12-20T14:00:00.000Z';
  const observedAtBeep = '2026-12-17T15:00:00.000Z';
  const expiresAtBeep = '2026-12-19T15:00:00.000Z';
  const byId = new Map(realProducts.map((part) => [part.id, part]));
  const offer = (productId, merchantId, merchant, priceCents, shippingCents,
    observedAt = observedAtPcbox, expiresAt = expiresAtPcbox) => {
    const part = byId.get(productId);
    return {
      productId: part.id, brand: part.brand, reference: part.reference, zone: 'ES-PENINSULA',
      merchantId, merchant, seller: merchant, currency: 'EUR', priceCents, shippingCents,
      vatIncluded: true, stock: 'in-stock', condition: 'new', observedAt, expiresAt,
      affiliate: true, priceSource: 'feed', url: `https://example.test/${merchantId}/${part.id}`,
    };
  };
  const parts = guide.parts.map(([id]) => byId.get(id));
  const prices = [];
  let pcboxProduct = 0;
  parts.forEach((part, index) => {
    const priceCents = 10000 + index * 1000;
    pcboxProduct += priceCents;
    prices.push(offer(part.id, 'pcbox', 'PCBox', priceCents, 390));
  });
  // Beep solo mejora la primera pieza; el resto de sus ofertas son más caras
  // y su observación es más antigua: el total debe mostrar la fecha más antigua.
  prices.push(offer(parts[0].id, 'beep', 'Beep', 5000, 590, observedAtBeep, expiresAtBeep));
  parts.slice(1).forEach((part, index) => {
    prices.push(offer(part.id, 'beep', 'Beep', 15000 + index * 1000, 590, observedAtBeep, expiresAtBeep));
  });
  prices.push(offer(parts[1].id, 'neobyte', 'Neobyte', 90000, 590));
  // Una tienda sin programa aprobado no debe aparecer en la guía.
  prices.push(offer(parts[1].id, 'awin', 'TiendaNoAprobada', 1, 0));
  const expectedTotal = pcboxProduct - 10000 + 5000 + 390 + 590;
  const eur = new Intl.NumberFormat('es-ES', {style: 'currency', currency: 'EUR'});
  const html = guidePage(guide, realProducts, '3.11', {prices, now});
  assert.ok(html.includes('<h2>Precio total del montaje con envío (mezclando tiendas)</h2>'),
    'sección de precio total mezclando tiendas');
  assert.ok(html.includes('un envío por tienda, no por pieza'), 'un envío por tienda, no por pieza');
  assert.ok(html.includes(
    `<span data-total-cents="${expectedTotal}" data-observed-at="${observedAtBeep}">${eur.format(expectedTotal / 100)} con envío</span>`),
  'total mezclado en céntimos con la fecha de observación más antigua');
  assert.ok(html.includes(`${eur.format(expectedTotal / 100)} con envío`), 'total con envío');
  assert.ok(html.includes(
    `<strong>PCBox:</strong> 7 piezas · ${eur.format(980)} de producto + un envío de ${eur.format(3.9)} = ${eur.format(983.9)}. Fecha de observación: 18/12/2026, 15:00.`),
  'envío de PCBox una sola vez para las 7 piezas');
  assert.ok(html.includes(
    `<strong>Beep:</strong> 1 pieza · ${eur.format(50)} de producto + un envío de ${eur.format(5.9)} = ${eur.format(55.9)}. Fecha de observación: 17/12/2026, 16:00.`),
  'envío de Beep una sola vez y fecha propia');
  assert.ok(html.includes('<strong>Neobyte:</strong> Sin piezas asignadas'), 'tienda no usada explicada');
  assert.ok(!html.includes('<strong>MediaMarkt:</strong>'), 'tienda sin ofertas para estas piezas no se nombra');
  const withMediaMarkt = guidePage(guide, realProducts, '3.11', {now,
    prices: [...prices, offer(parts[1].id, 'mediamarkt', 'MediaMarkt', 6000, 0)]});
  assert.ok(withMediaMarkt.includes(`data-total-cents="${expectedTotal - 11000 + 6000}"`), 'MediaMarkt cuenta en el total');
  assert.ok(withMediaMarkt.includes('<strong>MediaMarkt:</strong> 1 pieza'), 'y sale en el desglose');
  assert.ok(html.includes('Total del montaje (8 de 8 piezas):'), 'total completo 8/8');
  assert.ok(html.includes('Detalle por pieza y tienda elegida'), 'detalle por pieza');
  assert.ok(html.includes(`<strong>Beep</strong> · ${eur.format(50)} de producto`), 'pieza asignada a Beep');
  assert.ok(html.includes('Fecha de observación: 17/12/2026, 16:00.'), 'fecha más antigua en el total');
  assert.ok(!html.includes('TiendaNoAprobada'), 'tienda sin programa aprobado excluida');

  const lastPart = parts.at(-1);
  const noOffer = prices.filter((row) => row.productId !== lastPart.id);
  const missingHtml = guidePage(guide, realProducts, '3.11', {prices: noOffer, now});
  assert.ok(missingHtml.includes('Total no disponible:</strong> faltan 1 de 8 piezas'));
  assert.ok(missingHtml.includes(`Sin precio verificado en PCBox, Beep, Neobyte ni MediaMarkt:</strong> <a href="${partPath(lastPart)}">`),
    'pieza sin oferta explicada y enlazada');
  assert.ok(!missingHtml.includes('data-total-cents='), 'sin total inventado con una pieza ausente');

  const pendingShipping = prices.map((row) => row.productId === lastPart.id
    ? {...row, shippingCents: null} : row);
  const pendingHtml = guidePage(guide, realProducts, '3.11', {prices: pendingShipping, now});
  assert.ok(pendingHtml.includes('Con precio pero sin envío confirmado en PCBox, Beep, Neobyte ni MediaMarkt:'),
    'pieza con envío pendiente explicada');
  assert.ok(!pendingHtml.includes('data-total-cents='), 'sin total sin envío confirmado');
  assert.ok(pendingHtml.includes('+ envío por confirmar'), 'envío pendiente visible');

  const emptyHtml = guidePage(guide, realProducts, '3.11', {prices: [], now});
  assert.ok(emptyHtml.includes('Total no disponible:</strong> faltan 8 de 8 piezas'));
  assert.ok(emptyHtml.includes('Sin precio verificado en PCBox, Beep, Neobyte ni MediaMarkt:'));
  for (const part of parts) {
    assert.ok(emptyHtml.includes(`<a href="${partPath(part)}">${part.brand} ${part.model}</a>`),
      'pieza enlazada como sin precio ' + part.id);
  }
});

test('el build avisa cuando una guía no llega a 8/8 o se sale del rango de presupuesto', async () => {
  const {guidePriceAlerts} = await import('../scripts/generate-static.mjs');
  const now = Date.parse('2026-12-18T16:00:00.000Z');
  const guide = budgetGuides.find((item) => item.slug === 'pc-gaming-800-euros');
  const byId = new Map(realProducts.map((part) => [part.id, part]));
  const observedAt = '2026-12-18T15:00:00.000Z';
  const expiresAt = '2026-12-20T15:00:00.000Z';
  const offer = (productId, priceCents) => {
    const part = byId.get(productId);
    return {
      productId: part.id, brand: part.brand, reference: part.reference, zone: 'ES-PENINSULA',
      merchantId: 'pcbox', merchant: 'PCBox', seller: 'PCBox', currency: 'EUR', priceCents,
      shippingCents: 0, vatIncluded: true, stock: 'in-stock', condition: 'new', observedAt,
      expiresAt, affiliate: true, priceSource: 'feed', url: 'https://example.test/' + part.id,
    };
  };
  assert.deepEqual(guidePriceAlerts({now, prices: guidePrices}), [], 'sin avisos con el snapshot de producción');
  const incomplete = guidePriceAlerts({prices: [], now});
  assert.ok(incomplete.some((message) =>
    message.includes('[ALERTA guias]') && message.includes('pc-gaming-800-euros') && message.includes('8/8')),
  'aviso por guía incompleta');
  const outside = guidePriceAlerts({prices: guide.parts.map(([id]) => offer(id, 200000)), now});
  assert.ok(outside.some((message) =>
    message.includes('[ALERTA guias]') && message.includes('pc-gaming-800-euros')
      && message.includes('fuera del rango de presupuesto')),
  'aviso por presupuesto fuera de rango');
  const over = guidePriceAlerts({prices: guide.parts.map(([id]) => offer(id, 10100)), now});
  assert.ok(over.some((message) => message.includes('808,00 €')), 'ocho euros por encima también avisan');
  assert.equal(outside.filter((message) => message.includes('rango de presupuesto')).length, 1,
    'solo avisa por presupuesto la guía cuyas piezas están todas cubiertas');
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

test('las guías calidad precio usan modelos reales por gama, sin precios y con FAQ', async () => {
  const {valueGuidePage, guidesIndexPage, guidePath} = await import('../scripts/generate-static.mjs');
  const escHtml = (value) => String(value)
    .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;').replaceAll("'", '&#39;');
  assert.deepEqual(valueGuides.map((guide) => guide.slug),
    ['mejor-tarjeta-grafica-calidad-precio', 'mejor-procesador-calidad-precio', 'mejor-placa-base-calidad-precio',
      'mejor-memoria-ram-calidad-precio', 'mejor-caja-pc-calidad-precio', 'mejor-disipador-cpu-calidad-precio',
      'mejor-fuente-de-alimentacion-calidad-precio']);
  for (const guide of valueGuides) {
    assert.ok(guide.meta.length <= 155, guide.slug + ': meta fuente sin truncar (' + guide.meta.length + ')');
    assert.ok(guide.summary && guide.summary.includes(','), guide.slug + ': resumen propio para /guias/');
    assert.ok(guide.title.length <= 60, guide.slug + ': título ' + guide.title.length);
    const html = valueGuidePage(guide, realProducts, '3.11');
    assert.ok(html.includes('<h1>' + escHtml(guide.heading) + '</h1>'), guide.slug + ': h1');
    // La metodología se declara: gama y uso, no un precio del día.
    assert.ok(html.includes('precios de tienda'), guide.slug + ': precios de tienda declarados');
    assert.ok(html.includes('precio del día'), guide.slug + ': remite al precio real de tienda');
    // Sin cifras en euros en el contenido propio (los enlaces a las guías
    // por presupuesto de «Otras guías» sí llevan su presupuesto orientativo).
    assert.ok(!/\d+\s*€/.test(html.split('<h2>Otras guías</h2>')[0]), guide.slug + ': ninguna cifra en euros');
    assert.ok(html.includes('href="/#real-builder"'), guide.slug + ': CTA al configurador');
    assert.ok(html.includes('href="/#catalogo-real"'), guide.slug + ': enlace al catálogo');
    assert.ok(html.includes('href="' + categoryPath(guide.type) + '"'), guide.slug + ': enlace a su categoría');
    if (guide.type === 'cpu' || guide.type === 'gpu') {
      assert.ok(html.includes(guide.type === 'cpu' ? 'href="/#gaming-cpu"' : 'href="/#gaming"'),
        guide.slug + ': enlace a benchmarks');
    } else {
      // Fuera de CPU/GPU los benchmarks de gaming no miden la pieza: la
      // guía no debe prometer esa comparación.
      assert.ok(!html.includes('Ver benchmarks de gaming'), guide.slug + ': sin botón de benchmarks');
    }
    assert.ok(html.includes('<meta property="og:type" content="article">'), guide.slug + ': og:type article');
    for (const [id, tier, why] of guide.picks) {
      const part = realProducts.find((item) => item.id === id);
      assert.ok(part, guide.slug + ': modelo existe ' + id);
      assert.equal(part.type, guide.type, guide.slug + ': modelo de su categoría ' + id);
      assert.ok(!part.browseOnly, guide.slug + ': modelo seleccionable ' + id);
      assert.ok(html.includes('href="' + partPath(part) + '"'), guide.slug + ': enlace a ' + id);
      assert.ok(html.includes('<strong>' + escHtml(tier) + ':</strong>'), guide.slug + ': gama visible de ' + id);
      assert.ok(html.includes(escHtml(why)), guide.slug + ': justificación visible de ' + id);
    }
    for (const criterion of guide.criteria) {
      assert.ok(html.includes('<li>' + escHtml(criterion) + '</li>'), guide.slug + ': criterio visible');
    }
    const parsed = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]+?)<\/script>/)[1]);
    const article = parsed.find((item) => item['@type'] === 'Article');
    assert.ok(article?.author?.name === 'PiezaClave' && article?.publisher?.name === 'PiezaClave' && article?.dateModified && article?.mainEntityOfPage?.['@id'],
      guide.slug + ': Article completo');
    const breadcrumb = parsed.find((item) => item['@type'] === 'BreadcrumbList');
    assert.equal(breadcrumb.itemListElement[2].item, 'https://piezaclavepc.es' + guidePath(guide));
    const faq = parsed.find((item) => item['@type'] === 'FAQPage');
    assert.ok(faq, guide.slug + ': FAQPage');
    assert.equal(faq.mainEntity.length, guide.faqs.length);
    const faqSection = html.match(/<section class="static-editorial static-faq">([\s\S]+?)<\/section>/)?.[1] ?? '';
    for (const [q, a] of guide.faqs) {
      assert.ok(faqSection.includes(`<h3>${escHtml(q)}</h3>`), guide.slug + ': ' + q);
      assert.ok(faqSection.includes(`<p>${escHtml(a)}</p>`), guide.slug + ': respuesta visible de ' + q);
    }
    const list = parsed.find((item) => item['@type'] === 'ItemList');
    assert.equal(list.itemListElement.length, guide.picks.length);
    assert.ok(!JSON.stringify(parsed).includes('offers'), guide.slug + ': sin ofertas inventadas');
    const meta = html.match(/<meta name="description" content="([^"]+)">/)[1];
    assert.ok(meta.length <= 155 && !meta.endsWith('…'), guide.slug + ': meta completa (' + meta.length + ') ' + meta);
    assert.ok(sitemapXml(realProducts, '2026-12-12').includes('<loc>https://piezaclavepc.es' + guidePath(guide) + '</loc>'));
    // Un id que desaparezca del catálogo debe romper la generación, no
    // publicar una guía con un enlace muerto.
    assert.throws(
      () => valueGuidePage({...guide, picks: [['modelo-que-no-existe', 'Gama', 'Motivo']]}, realProducts, '3.11'),
      /fuera del catálogo/, guide.slug + ': id desconocido rompe la generación');
  }
  const index = guidesIndexPage('3.11');
  const indexMeta = index.match(/<meta name="description" content="([^"]+)">/)[1];
  assert.ok(indexMeta.length <= 155 && !indexMeta.endsWith('…'), 'índice: meta completa (' + indexMeta.length + ')');
  for (const guide of valueGuides) {
    assert.ok(index.includes('href="' + guidePath(guide) + '"'), guide.slug + ' en el índice');
    assert.ok(index.toLowerCase().includes(escHtml(guide.summary).toLowerCase()), guide.slug + ': resumen completo en el índice');
  }
});

test('las fichas enlazan a la guía calidad precio de su categoría y solo las recomendadas dicen que salen en ella', async () => {
  const {valueGuidePickForPart, guidePath} = await import('../scripts/generate-static.mjs');
  const escHtml = (value) => String(value)
    .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;').replaceAll("'", '&#39;');
  const pickIds = new Set(valueGuides.flatMap((guide) => guide.picks.map(([id]) => id)));
  assert.equal(pickIds.size, valueGuides.reduce((total, guide) => total + guide.picks.length, 0),
    'ningún modelo recomendado en dos guías');
  for (const guide of valueGuides) {
    for (const [id, tier] of guide.picks) {
      const part = realProducts.find((item) => item.id === id);
      const pick = valueGuidePickForPart(part);
      assert.equal(pick.guide.slug, guide.slug, id + ': guía de la ficha');
      assert.equal(pick.tier, tier, id + ': gama en la guía');
      const html = partPage(part, '3.11');
      assert.ok(html.includes('<h2>Este modelo en la guía calidad precio</h2>'), id + ': sección visible');
      assert.ok(html.includes('«' + escHtml(tier) + '»'), id + ': gama visible en la ficha');
      // Un solo enlace a la guía en la ficha: la sección contextual no se
      // duplica con el pie ni con relacionados.
      assert.equal(html.split('href="' + guidePath(guide) + '"').length - 1, 1, id + ': un enlace a su guía');
      assert.ok(!/\d+\s*€/.test(html.split('<h2>Este modelo en la guía calidad precio</h2>')[1].split('</section>')[0]),
        id + ': sección sin cifras en euros');
    }
  }
  // Una ficha no recomendada enlaza una vez a la guía de su categoría, sin
  // la sección que dice que el modelo sale en ella.
  for (const guide of valueGuides) {
    const other = realProducts.find((part) => part.type === guide.type && !pickIds.has(part.id));
    assert.equal(valueGuidePickForPart(other), null, other.id + ': sin guía asignada');
    const html = partPage(other, '3.11');
    assert.ok(!html.includes('Este modelo en la guía calidad precio'), other.id + ': sin sección');
    assert.deepEqual(html.match(/href="\/guias\/mejor-[^"]*"/g), [`href="${guidePath(guide)}"`], other.id + ': solo la guía de su categoría');
  }
  // Todas las fichas llevan a la guía de montaje, también sin guía de su categoría.
  const ssd = partPage(realProducts.find((part) => part.type === 'ssd'), '3.11');
  assert.ok(ssd.includes('href="/guias/como-montar-un-pc-paso-a-paso/"'));
  assert.ok(!ssd.includes('href="/guias/mejor-'));
});

test('la meta de cada ficha cabe en 155 sin truncar y es única', async () => {
  const {partMetaDescription} = await import('../scripts/generate-static.mjs');
  const metas = realProducts.map(partMetaDescription);
  assert.equal(new Set(metas).size, metas.length, 'metas únicas');
  for (const [index, meta] of metas.entries()) {
    assert.ok(meta.length <= 155, realProducts[index].id + ': ' + meta.length);
    assert.ok(!meta.endsWith('…'), realProducts[index].id + ': sin truncar: ' + meta);
  }
  const informative = realProducts.find((part) => part.browseOnly);
  assert.ok(partMetaDescription(informative).endsWith('Compáralo en el catálogo de PiezaClave.'),
    'la ficha solo informativa no promete añadir al montaje en la meta');
  const selectable = realProducts.find((part) => !part.browseOnly);
  assert.ok(partMetaDescription(selectable).includes('añádelo a tu montaje'));
  // Solo promete benchmarks la pieza medida en una campaña documentada:
  // 5500X3D y 9800X3D constan; la RTX 2060 no, y no debe afirmarlos.
  for (const id of ['amd-ryzen-5-5500x3d', 'ryzen-9800x3d']) {
    const part = realProducts.find((candidate) => candidate.id === id);
    assert.ok(part, id + ': ficha SEO presente');
    assert.ok(partTitle(part).includes('benchmarks y ficha verificada'), id + ': título');
    assert.ok(partMetaDescription(part).includes('benchmarks documentados'), id + ': meta');
  }
  const sinBenchmarks = realProducts.find((candidate) => candidate.id === 'nvidia-geforce-rtx-2060');
  assert.ok(sinBenchmarks, 'nvidia-geforce-rtx-2060: ficha SEO presente');
  assert.ok(!partTitle(sinBenchmarks).includes('benchmarks'), 'RTX 2060: título sin benchmarks');
  assert.ok(!partMetaDescription(sinBenchmarks).includes('benchmarks'), 'RTX 2060: meta sin benchmarks');
});

test('los nombres visibles duplicados se desambiguan con la referencia', async () => {
  const {partDisplayName, duplicatedTitleIds, categoryPage} = await import('../scripts/generate-static.mjs');
  const duplicated = duplicatedTitleIds(realProducts);
  const names = realProducts.map((part) => partDisplayName(part, duplicated.has(part.id)));
  assert.equal(new Set(names).size, names.length, 'h1 únicos en todo el catálogo');
  const part = realProducts.find((item) => duplicated.has(item.id));
  const displayName = partDisplayName(part, true);
  assert.ok(displayName.endsWith(' (' + part.reference + ')'));
  const html = partPage(part, '3.23', {disambiguate: true, duplicatedIds: duplicated});
  assert.ok(html.includes('<h1>' + displayName.replaceAll('&', '&amp;') + '</h1>'), 'h1 desambiguado');
  const parsed = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]+?)<\/script>/)[1]);
  const page = parsed.find((item) => item.url === 'https://piezaclavepc.es' + partPath(part));
  assert.equal(page.name, displayName, 'name coincide con el h1');
  const breadcrumb = parsed.find((item) => item['@type'] === 'BreadcrumbList');
  assert.equal(breadcrumb.itemListElement.at(-1).name, displayName, 'miga final coincide con el h1');
  const category = categoryPage(part.type, realProducts.filter((item) => item.type === part.type), '3.23');
  const {JSDOM} = await import('jsdom');
  const link = JSDOM.fragment(category).querySelector('.static-brand a[href="' + partPath(part) + '"]');
  assert.equal(link.textContent, displayName, 'el enlace de categoría desambigua el texto');
  assert.equal(link.dataset.ref, part.reference, 'la búsqueda de categoría conserva la referencia');
});

test('CollectionPage se llama como el h1 visible de categoría y guías', async () => {
  const {categoryPage, guidesIndexPage} = await import('../scripts/generate-static.mjs');
  for (const [type, plural] of categoryPages) {
    const html = categoryPage(type, realProducts.filter((part) => part.type === type), '3.23');
    const parsed = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]+?)<\/script>/)[1]);
    const collection = parsed.find((item) => item['@type'] === 'CollectionPage');
    assert.ok(html.includes('<h1>' + collection.name + '</h1>'), type + ': name = h1 con intención');
    assert.ok(collection.name.startsWith(plural) || collection.name.startsWith('SSD'), type + ': h1 parte del plural');
  }
  const guides = guidesIndexPage('3.23');
  const parsedGuides = JSON.parse(guides.match(/<script type="application\/ld\+json">([\s\S]+?)<\/script>/)[1]);
  const collection = parsedGuides.find((item) => item['@type'] === 'CollectionPage');
  assert.ok(guides.includes('<h1>' + collection.name + '</h1>'), 'guías: name = h1');
});

test('la guía 1440p monta tres niveles compatibles con precios observados, alternativas y benchmarks documentados', async () => {
  const {resolutionGuidePage, resolutionBenchmark, guidesIndexPage, guidePath, guideSelection} =
    await import('../scripts/generate-static.mjs');
  const {games} = await import('../public/gaming-data.js');
  const {campaigns} = await import('../public/gaming-campaigns.js');
  const guideNow = Date.parse('2026-12-18T16:00:00.000Z');
  const escHtml = (value) => String(value)
    .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;').replaceAll("'", '&#39;');
  assert.deepEqual(resolutionGuides.map((guide) => guide.slug), ['pc-gaming-1440p']);
  const guide = resolutionGuides[0];
  assert.ok(guide.meta.length <= 155, 'meta fuente sin truncar (' + guide.meta.length + ')');
  assert.ok(guide.summary && guide.summary.includes(','), 'resumen propio para /guias/');
  assert.ok(guide.title.length <= 60, 'título ' + guide.title.length);
  assert.equal(guide.builds.length, 3);
  const html = resolutionGuidePage(guide, realProducts, '3.23', {now: guideNow, prices: guidePrices});
  assert.ok(html.includes('<h1>PC gaming para 1440p: montajes recomendados</h1>'), 'h1');
  assert.ok(html.includes('<p class="static-summary">' + escHtml(guide.summary) + '</p>'), 'resumen visible');
  assert.ok(html.includes('<meta property="og:type" content="article">'), 'og:type article');
  assert.ok(html.includes('precios de tienda'), 'precios de tienda declarados');
  // Enlaces a guías presupuesto y calidad precio, benchmarks y configurador.
  for (const other of [...budgetGuides, ...valueGuides]) {
    assert.ok(html.includes('href="' + guidePath(other) + '"'), 'enlace a ' + other.slug);
  }
  assert.ok(html.includes('href="/#gaming"'), 'enlace a benchmarks');
  assert.ok(html.includes('href="/#real-builder"'), 'CTA al configurador');
  assert.ok(html.includes('href="/#catalogo-real"'), 'enlace al catálogo');
  assert.ok(html.includes('href="/#gaming-cpu"'), 'enlace a benchmarks de CPU');
  // La campaña citada se nombra con su equipo: las cifras no se presentan
  // como promesa del montaje exacto.
  const campaign = campaigns['cb-parcours-2026'];
  assert.ok(html.includes(escHtml(campaign.title)), 'campaña citada');
  assert.ok(html.includes(escHtml(campaign.cpu)), 'equipo de la campaña citado');
  assert.ok(html.includes('no una promesa de estos montajes exactos'), 'cifras no prometidas');
  const buildHrefs = [...html.matchAll(/href="(\/\?montaje-real=[^"]+)"/g)].map((match) => match[1]);
  assert.equal(buildHrefs.length, guide.builds.length, 'un montaje precargado por nivel');
  guide.builds.forEach((build, index) => {
    assert.ok(html.includes('<h2>' + escHtml(build.name) + '</h2>'), build.name + ': nivel visible');
    const code = new URL('https://piezaclavepc.es' + buildHrefs[index]).searchParams.get('montaje-real');
    const selection = guideSelection({slug: guide.slug, parts: build.parts}, realProducts);
    assert.deepEqual(parseRealBuildCode(code), selection, build.name + ': montaje precargado coincide');
    assertGuideChecks(build, selection, build.name + ': montaje compatible');
    for (const [id, role, why] of build.parts) {
      const part = realProducts.find((item) => item.id === id);
      assert.ok(part, build.name + ': pieza existe ' + id);
      assert.ok(!part.browseOnly, build.name + ': pieza seleccionable ' + id);
      assert.ok(html.includes('href="' + partPath(part) + '"'), build.name + ': enlace a ' + id);
      assert.ok(html.includes('href="' + categoryPath(part.type) + '"'), build.name + ': enlace a categoría ' + part.type);
      assert.ok(html.includes('<strong>' + escHtml(role) + ':</strong>'), build.name + ': rol visible ' + id);
      assert.ok(html.includes(escHtml(why)), build.name + ': justificación visible ' + id);
      const alt = build.alternatives?.[id];
      assert.ok(alt, build.name + ': alternativa por pieza ' + id);
      const altPart = realProducts.find((item) => item.id === alt[0]);
      assert.ok(altPart && !altPart.browseOnly, build.name + ': alternativa seleccionable ' + alt[0]);
      assert.equal(altPart.type, part.type, build.name + ': alternativa de la misma categoría ' + id);
      assert.ok(html.includes('href="' + partPath(altPart) + '"'), build.name + ': enlace a la alternativa ' + alt[0]);
      assert.ok(html.includes(escHtml(alt[1])), build.name + ': alternativa justificada ' + alt[0]);
      const swapped = {...selection, [part.type]: altPart.id};
      assertGuideChecks(build, swapped, build.name + ': alternativa compatible ' + alt[0]);
    }
    assert.ok(html.includes('<h2>Precio total del montaje con envío (mezclando tiendas): ' + escHtml(build.name) + '</h2>'),
      build.name + ': sección de precios del nivel');
    for (const store of ['PCBox', 'Beep', 'Neobyte']) {
      assert.ok(html.includes('<strong>' + store + ':</strong>'), build.name + ': tienda ' + store);
    }
    assert.ok(html.includes('8 de 8 piezas'), build.name + ': total completo 8/8');
    assert.ok(!html.includes('Total no disponible'), build.name + ': sin piezas pendientes');
    assert.ok(html.includes('Fecha de observación:'), build.name + ': fecha de observación');
    assert.ok(html.includes('Detalle por pieza y tienda elegida'), build.name + ': detalle por pieza');
    assert.ok(html.includes('un envío por tienda, no por pieza'), build.name + ': un envío por tienda');
    assert.ok(html.includes('data-total-cents="'), build.name + ': total en céntimos');
    if (build.alternative) {
      const part = realProducts.find((item) => item.id === build.alternative[0]);
      assert.ok(part && !part.browseOnly, build.name + ': alternativa seleccionable');
      assert.ok(html.includes('href="' + partPath(part) + '"'), build.name + ': enlace a la alternativa');
      assert.ok(html.includes(escHtml(build.alternative[1])), build.name + ': alternativa justificada');
    }
    // Cada cifra visible coincide con la fila documentada de su campaña.
    for (const example of build.benchmarks) {
      const bench = resolutionBenchmark(build, example);
      const game = games.find((item) => item.campaign === 'cb-parcours-2026' && item.name === example[0]);
      const profile = game.profiles.find(([res, settings]) => res === '1440p' && settings === example[1]);
      const row = profile[2].find(([gpu]) => gpu === build.benchmarkGpu);
      assert.equal(bench.fps, row[1], build.name + ': FPS de ' + example[0]);
      assert.equal(bench.low, row[2], build.name + ': percentil de ' + example[0]);
      const fps = bench.fps.toLocaleString('es-ES', {minimumFractionDigits: 1, maximumFractionDigits: 1});
      assert.ok(html.includes(escHtml(example[0]) + ' (' + escHtml(example[1]) + '): ' + fps + ' FPS medios'),
        build.name + ': cifra visible de ' + example[0]);
    }
  });
  assert.throws(
    () => resolutionBenchmark(guide.builds[0], ['Juego inventado', 'Ultra']),
    /sin dato documentado/, 'una cifra sin campaña rompe la generación');
  const parsed = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]+?)<\/script>/)[1]);
  const article = parsed.find((item) => item['@type'] === 'Article');
  assert.ok(article?.author?.name === 'PiezaClave' && article?.publisher?.name === 'PiezaClave' &&
    article?.dateModified && article?.mainEntityOfPage?.['@id'], 'Article completo');
  const breadcrumb = parsed.find((item) => item['@type'] === 'BreadcrumbList');
  assert.equal(breadcrumb.itemListElement[2].item, 'https://piezaclavepc.es/guias/pc-gaming-1440p/');
  const faq = parsed.find((item) => item['@type'] === 'FAQPage');
  assert.equal(faq.mainEntity.length, guide.faqs.length);
  const faqSection = html.match(/<section class="static-editorial static-faq">([\s\S]+?)<\/section>/)?.[1] ?? '';
  for (const [q, a] of guide.faqs) {
    assert.ok(faqSection.includes(`<h3>${escHtml(q)}</h3>`), q);
    assert.ok(faqSection.includes(`<p>${escHtml(a)}</p>`), 'respuesta visible de ' + q);
  }
  const list = parsed.find((item) => item['@type'] === 'ItemList');
  assert.equal(list.itemListElement.length, new Set(guide.builds.flatMap((b) => b.parts.map(([id]) => id))).size, 'ItemList = piezas canónicas únicas');
  assert.ok(list.itemListElement.every((item) => !item.url.includes('?')), 'ItemList sin URLs con query');
  assert.ok(!JSON.stringify(parsed).includes('offers'), 'sin ofertas inventadas');
  const meta = html.match(/<meta name="description" content="([^"]+)">/)[1];
  assert.ok(meta.length <= 155 && !meta.endsWith('…'), 'meta completa (' + meta.length + ')');
  assert.ok(sitemapXml(realProducts, '2026-12-14')
    .includes('<loc>https://piezaclavepc.es/guias/pc-gaming-1440p/</loc>'), 'en el sitemap');
  const index = guidesIndexPage('3.23');
  assert.ok(index.includes('href="/guias/pc-gaming-1440p/"'), 'en el índice de guías');
  assert.ok(index.toLowerCase().includes(escHtml(guide.summary).toLowerCase()), 'resumen completo en el índice');
  const indexMeta = index.match(/<meta name="description" content="([^"]+)">/)[1];
  assert.ok(indexMeta.length <= 155 && !indexMeta.endsWith('…'), 'meta del índice completa');
});

test('la guía de streaming monta dos niveles compatibles con NVENC declarado y benchmarks documentados', async () => {
  const {usageGuidePage, resolutionBenchmark, guidesIndexPage, guidePath, guideSelection} =
    await import('../scripts/generate-static.mjs');
  const {games} = await import('../public/gaming-data.js');
  const {campaigns} = await import('../public/gaming-campaigns.js');
  const escHtml = (value) => String(value)
    .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;').replaceAll("'", '&#39;');
  assert.deepEqual(usageGuides.map((guide) => guide.slug), ['pc-streaming-gaming', 'pc-gaming-silencioso']);
  const guide = usageGuides[0];
  assert.ok(guide.meta.length <= 155, 'meta fuente sin truncar (' + guide.meta.length + ')');
  assert.ok(guide.summary && guide.summary.includes(','), 'resumen propio para /guias/');
  assert.ok(guide.title.length <= 60, 'título ' + guide.title.length);
  assert.equal(guide.builds.length, 2);
  const html = usageGuidePage(guide, realProducts, '3.23');
  assert.ok(html.includes('<h1>PC para streaming y gaming: montajes recomendados</h1>'), 'h1');
  assert.ok(html.includes('<meta property="og:type" content="article">'), 'og:type article');
  assert.ok(html.includes('precios de tienda'), 'precios de tienda declarados');
  assert.ok(!/\d+\s*€/.test(html.split('<h2>Otras guías</h2>')[0]), 'ninguna cifra en euros propia');
  // El codificador no consta en las fichas: se declara y se enlaza la
  // fuente oficial de NVIDIA en vez de atribuirlo al catálogo.
  assert.ok(html.includes('NVENC de 9.ª generación con codificación AV1'), 'codificador declarado');
  assert.ok(html.includes('las fichas de PiezaClave no documentan el bloque de codificación'),
    'ausencia en ficha declarada');
  assert.ok(html.includes('href="https://www.nvidia.com/en-eu/geforce/graphics-cards/50-series/rtx-5060-family/"'),
    'fuente oficial RTX 5060 enlazada');
  assert.ok(html.includes('href="https://www.nvidia.com/en-eu/geforce/graphics-cards/50-series/rtx-5070-family/"'),
    'fuente oficial RTX 5070 enlazada');
  // Criterios pedidos: hardware frente a CPU, RAM y doble monitor.
  for (const phrase of ['Codificador por hardware primero', '32 GB de RAM como base', 'Doble monitor']) {
    assert.ok(html.includes(phrase), 'criterio visible: ' + phrase);
  }
  for (const other of [...budgetGuides, ...valueGuides, ...resolutionGuides, ...howToGuides]) {
    assert.ok(html.includes('href="' + guidePath(other) + '"'), 'enlace a ' + other.slug);
  }
  assert.ok(html.includes('href="/#gaming"'), 'enlace a benchmarks');
  assert.ok(html.includes('href="/#real-builder"'), 'CTA al configurador');
  assert.ok(html.includes('no una promesa de estos montajes exactos'), 'cifras no prometidas');
  const buildHrefs = [...html.matchAll(/href="(\/\?montaje-real=[^"]+)"/g)].map((match) => match[1]);
  assert.equal(buildHrefs.length, guide.builds.length, 'un montaje precargado por nivel');
  guide.builds.forEach((build, index) => {
    assert.ok(html.includes('<h2>' + escHtml(build.name) + '</h2>'), build.name + ': nivel visible');
    const code = new URL('https://piezaclavepc.es' + buildHrefs[index]).searchParams.get('montaje-real');
    const selection = guideSelection({slug: guide.slug, parts: build.parts}, realProducts);
    assert.deepEqual(parseRealBuildCode(code), selection, build.name + ': montaje precargado coincide');
    assert.deepEqual(realChecks(selection), {issues: [], warnings: [], count: 8},
      build.name + ': realChecks sin issues ni warnings');
    for (const [id, role, why] of build.parts) {
      const part = realProducts.find((item) => item.id === id);
      assert.ok(part, build.name + ': pieza existe ' + id);
      assert.ok(!part.browseOnly, build.name + ': pieza seleccionable ' + id);
      assert.ok(html.includes('href="' + partPath(part) + '"'), build.name + ': enlace a ' + id);
      assert.ok(html.includes('<strong>' + escHtml(role) + ':</strong>'), build.name + ': rol visible ' + id);
      assert.ok(html.includes(escHtml(why)), build.name + ': justificación visible ' + id);
    }
    // Cada cifra visible coincide con la fila documentada de su campaña y
    // resolución, y la campaña se cita con su equipo.
    const campaign = campaigns[build.benchmarkCampaign];
    assert.ok(html.includes(escHtml(campaign.title)), build.name + ': campaña citada');
    assert.ok(html.includes(escHtml(campaign.cpu)), build.name + ': equipo de la campaña citado');
    for (const example of build.benchmarks) {
      const bench = resolutionBenchmark(build, example);
      const game = games.find((item) => item.campaign === build.benchmarkCampaign && item.name === example[0]);
      const profile = game.profiles.find(([res, settings]) =>
        res === build.benchmarkResolution && settings === example[1]);
      const row = profile[2].find(([gpu]) => gpu === build.benchmarkGpu);
      assert.equal(bench.fps, row[1], build.name + ': FPS de ' + example[0]);
      assert.equal(bench.low, row[2], build.name + ': percentil de ' + example[0]);
      const fps = bench.fps.toLocaleString('es-ES', {minimumFractionDigits: 1, maximumFractionDigits: 1});
      assert.ok(html.includes(escHtml(example[0]) + ' (' + escHtml(example[1]) + '): ' + fps + ' FPS medios'),
        build.name + ': cifra visible de ' + example[0]);
    }
  });
  assert.throws(
    () => resolutionBenchmark(guide.builds[0], ['Juego inventado', 'Ultra']),
    /sin dato documentado/, 'una cifra sin campaña rompe la generación');
  const parsed = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]+?)<\/script>/)[1]);
  const article = parsed.find((item) => item['@type'] === 'Article');
  assert.ok(article?.author?.name === 'PiezaClave' && article?.publisher?.name === 'PiezaClave' &&
    article?.dateModified && article?.mainEntityOfPage?.['@id'], 'Article completo');
  const breadcrumb = parsed.find((item) => item['@type'] === 'BreadcrumbList');
  assert.equal(breadcrumb.itemListElement[2].item, 'https://piezaclavepc.es/guias/pc-streaming-gaming/');
  const faq = parsed.find((item) => item['@type'] === 'FAQPage');
  assert.equal(faq.mainEntity.length, guide.faqs.length);
  const faqSection = html.match(/<section class="static-editorial static-faq">([\s\S]+?)<\/section>/)?.[1] ?? '';
  for (const [q, a] of guide.faqs) {
    assert.ok(faqSection.includes(`<h3>${escHtml(q)}</h3>`), q);
    assert.ok(faqSection.includes(`<p>${escHtml(a)}</p>`), 'respuesta visible de ' + q);
  }
  const list = parsed.find((item) => item['@type'] === 'ItemList');
  assert.equal(list.itemListElement.length, new Set(guide.builds.flatMap((b) => b.parts.map(([id]) => id))).size, 'ItemList = piezas canónicas únicas');
  assert.ok(list.itemListElement.every((item) => !item.url.includes('?')), 'ItemList sin URLs con query');
  assert.ok(!JSON.stringify(parsed).includes('offers'), 'sin ofertas inventadas');
  const meta = html.match(/<meta name="description" content="([^"]+)">/)[1];
  assert.ok(meta.length <= 155 && !meta.endsWith('…'), 'meta completa (' + meta.length + ')');
  assert.ok(sitemapXml(realProducts, '2026-12-14')
    .includes('<loc>https://piezaclavepc.es/guias/pc-streaming-gaming/</loc>'), 'en el sitemap');
  const index = guidesIndexPage('3.23');
  assert.ok(index.includes('href="/guias/pc-streaming-gaming/"'), 'en el índice de guías');
  assert.ok(index.toLowerCase().includes(escHtml(guide.summary).toLowerCase()), 'resumen completo en el índice');
  const indexMeta = index.match(/<meta name="description" content="([^"]+)">/)[1];
  assert.ok(indexMeta.length <= 155 && !indexMeta.endsWith('…'), 'meta del índice completa');
});

test('la guía silenciosa razona por TDP y tamaños sin cifras de ruido inventadas', async () => {
  const {usageGuidePage, resolutionGuidePage, howToGuidePage, valueGuidePage, guidePage,
    categoryPage, resolutionBenchmark, guidesIndexPage, guidePath, guideSelection} =
    await import('../scripts/generate-static.mjs');
  const {games} = await import('../public/gaming-data.js');
  const {campaigns} = await import('../public/gaming-campaigns.js');
  const escHtml = (value) => String(value)
    .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;').replaceAll("'", '&#39;');
  const guide = usageGuides.find((item) => item.slug === 'pc-gaming-silencioso');
  assert.ok(guide, 'guía silenciosa registrada');
  assert.ok(guide.meta.length <= 155, 'meta fuente sin truncar (' + guide.meta.length + ')');
  assert.ok(guide.summary && guide.summary.includes(','), 'resumen propio para /guias/');
  assert.ok(guide.title.length <= 60, 'título ' + guide.title.length);
  assert.equal(guide.builds.length, 2);
  const html = usageGuidePage(guide, realProducts, '3.23');
  assert.ok(html.includes('<h1>PC gaming silencioso: montajes recomendados</h1>'), 'h1');
  assert.ok(html.includes('<meta property="og:type" content="article">'), 'og:type article');
  assert.ok(html.includes('precios de tienda'), 'precios de tienda declarados');
  assert.ok(!/\d+\s*€/.test(html.split('<h2>Otras guías</h2>')[0]), 'ninguna cifra en euros propia');
  // El catálogo no documenta dBA: ni una cifra de ruido ni promesa de
  // silencio de un modelo; la ausencia se declara en el HTML visible.
  assert.ok(!/\d+(?:[.,]\d+)?\s*dB/i.test(html.replace(/<[^>]+>/g, ' ')), 'ninguna cifra de ruido');
  for (const phrase of [
    'no documenta el ruido en dBA de forma sistemática',
    'no promete un nivel de ruido',
    'Curvas de ventilador',
    'Refrigeración grande, ventiladores lentos',
    'modo pasivo o semipasivo',
    'undervolt',
    'coil whine',
  ]) {
    assert.ok(html.includes(phrase), 'criterio o límite visible: ' + phrase);
  }
  // Enlaces salientes y recíprocos: resto de guías, benchmarks,
  // configurador y categorías que deciden el ruido.
  for (const other of [...budgetGuides, ...valueGuides, ...resolutionGuides, ...howToGuides,
    usageGuides[0]]) {
    assert.ok(html.includes('href="' + guidePath(other) + '"'), 'enlace a ' + other.slug);
  }
  assert.ok(html.includes('href="/#gaming"'), 'enlace a benchmarks');
  assert.ok(html.includes('href="/#real-builder"'), 'CTA al configurador');
  const reciprocal = [
    guidePage(budgetGuides[0], realProducts, '3.23'),
    valueGuidePage(valueGuides[0], realProducts, '3.23'),
    resolutionGuidePage(resolutionGuides[0], realProducts, '3.23'),
    usageGuidePage(usageGuides[0], realProducts, '3.23'),
    howToGuidePage(howToGuides[0], '3.23'),
    ...['cooler', 'case', 'psu', 'gpu'].map((type) =>
      categoryPage(type, realProducts.filter((part) => part.type === type), '3.23')),
  ];
  for (const page of reciprocal) {
    assert.ok(page.includes('href="/guias/pc-gaming-silencioso/"'), 'enlace recíproco a la guía');
  }
  assert.ok(html.includes('no una promesa de estos montajes exactos'), 'cifras no prometidas');
  const buildHrefs = [...html.matchAll(/href="(\/\?montaje-real=[^"]+)"/g)].map((match) => match[1]);
  assert.equal(buildHrefs.length, guide.builds.length, 'un montaje precargado por nivel');
  guide.builds.forEach((build, index) => {
    assert.ok(html.includes('<h2>' + escHtml(build.name) + '</h2>'), build.name + ': nivel visible');
    const code = new URL('https://piezaclavepc.es' + buildHrefs[index]).searchParams.get('montaje-real');
    const selection = guideSelection({slug: guide.slug, parts: build.parts}, realProducts);
    assert.deepEqual(parseRealBuildCode(code), selection, build.name + ': montaje precargado coincide');
    assert.deepEqual(realChecks(selection), {issues: [], warnings: [], count: 8},
      build.name + ': realChecks sin issues ni warnings');
    for (const [id, role, why] of build.parts) {
      const part = realProducts.find((item) => item.id === id);
      assert.ok(part, build.name + ': pieza existe ' + id);
      assert.ok(!part.browseOnly, build.name + ': pieza seleccionable ' + id);
      assert.ok(html.includes('href="' + partPath(part) + '"'), build.name + ': enlace a ' + id);
      assert.ok(html.includes('<strong>' + escHtml(role) + ':</strong>'), build.name + ': rol visible ' + id);
      assert.ok(html.includes(escHtml(why)), build.name + ': justificación visible ' + id);
    }
    const campaign = campaigns[build.benchmarkCampaign];
    assert.ok(html.includes(escHtml(campaign.title)), build.name + ': campaña citada');
    assert.ok(html.includes(escHtml(campaign.cpu)), build.name + ': equipo de la campaña citado');
    for (const example of build.benchmarks) {
      const bench = resolutionBenchmark(build, example);
      const game = games.find((item) => item.campaign === build.benchmarkCampaign && item.name === example[0]);
      const profile = game.profiles.find(([res, settings]) =>
        res === build.benchmarkResolution && settings === example[1]);
      const row = profile[2].find(([gpu]) => gpu === build.benchmarkGpu);
      assert.equal(bench.fps, row[1], build.name + ': FPS de ' + example[0]);
      assert.equal(bench.low, row[2], build.name + ': percentil de ' + example[0]);
      const fps = bench.fps.toLocaleString('es-ES', {minimumFractionDigits: 1, maximumFractionDigits: 1});
      assert.ok(html.includes(escHtml(example[0]) + ' (' + escHtml(example[1]) + '): ' + fps + ' FPS medios'),
        build.name + ': cifra visible de ' + example[0]);
    }
  });
  const parsed = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]+?)<\/script>/)[1]);
  const article = parsed.find((item) => item['@type'] === 'Article');
  assert.ok(article?.author?.name === 'PiezaClave' && article?.publisher?.name === 'PiezaClave' &&
    article?.dateModified && article?.mainEntityOfPage?.['@id'], 'Article completo');
  const breadcrumb = parsed.find((item) => item['@type'] === 'BreadcrumbList');
  assert.equal(breadcrumb.itemListElement[2].item, 'https://piezaclavepc.es/guias/pc-gaming-silencioso/');
  const faq = parsed.find((item) => item['@type'] === 'FAQPage');
  assert.equal(faq.mainEntity.length, guide.faqs.length);
  const faqSection = html.match(/<section class="static-editorial static-faq">([\s\S]+?)<\/section>/)?.[1] ?? '';
  for (const [q, a] of guide.faqs) {
    assert.ok(faqSection.includes(`<h3>${escHtml(q)}</h3>`), q);
    assert.ok(faqSection.includes(`<p>${escHtml(a)}</p>`), 'respuesta visible de ' + q);
  }
  const list = parsed.find((item) => item['@type'] === 'ItemList');
  assert.equal(list.itemListElement.length, new Set(guide.builds.flatMap((b) => b.parts.map(([id]) => id))).size, 'ItemList = piezas canónicas únicas');
  assert.ok(list.itemListElement.every((item) => !item.url.includes('?')), 'ItemList sin URLs con query');
  assert.ok(!JSON.stringify(parsed).includes('offers'), 'sin ofertas inventadas');
  const meta = html.match(/<meta name="description" content="([^"]+)">/)[1];
  assert.ok(meta.length <= 155 && !meta.endsWith('…'), 'meta completa (' + meta.length + ')');
  assert.ok(sitemapXml(realProducts, '2026-12-14')
    .includes('<loc>https://piezaclavepc.es/guias/pc-gaming-silencioso/</loc>'), 'en el sitemap');
  const index = guidesIndexPage('3.23');
  assert.ok(index.includes('href="/guias/pc-gaming-silencioso/"'), 'en el índice de guías');
  assert.ok(index.toLowerCase().includes(escHtml(guide.summary).toLowerCase()), 'resumen completo en el índice');
  const indexMeta = index.match(/<meta name="description" content="([^"]+)">/)[1];
  assert.ok(indexMeta.length <= 155 && !indexMeta.endsWith('…'), 'meta del índice completa');
});

test('la generación rechaza ids duplicados, categorías sin página y guías con dos piezas del mismo tipo', async () => {
  const {guideSelection} = await import('../scripts/generate-static.mjs');
  const dir = await mkdtemp(join(tmpdir(), 'piezaclave-static-'));
  const outDir = pathToFileURL(dir + '/');
  await assert.rejects(
    generateStatic({outDir, products: [realProducts[0], realProducts[0]], today: '2026-12-14', version: '3.23'}),
    /Id de ficha duplicado/);
  await assert.rejects(
    generateStatic({outDir, products: [{...realProducts[0], type: 'otro'}], today: '2026-12-14', version: '3.23'}),
    /Categoría sin página estática/);
  const cpus = realProducts.filter((part) => part.type === 'cpu').slice(0, 2);
  assert.throws(
    () => guideSelection({slug: 'prueba', parts: cpus.map((part) => [part.id])}, realProducts),
    /dos piezas de la categoría cpu/);
});

test('la guía de montaje paso a paso enlaza guías, categorías y benchmarks sin precios', async () => {
  const {howToGuidePage, guidesIndexPage, guidePath} = await import('../scripts/generate-static.mjs');
  const escHtml = (value) => String(value)
    .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;').replaceAll("'", '&#39;');
  assert.deepEqual(howToGuides.map((guide) => guide.slug), ['como-montar-un-pc-paso-a-paso']);
  const guide = howToGuides[0];
  assert.ok(guide.meta.length <= 155, 'meta fuente sin truncar (' + guide.meta.length + ')');
  assert.ok(guide.summary && guide.summary.includes(','), 'resumen propio para /guias/');
  assert.ok(guide.title.length <= 60, 'título ' + guide.title.length);
  const html = howToGuidePage(guide, '3.23');
  assert.ok(html.includes('<h1>Cómo montar un PC paso a paso</h1>'), 'h1');
  assert.ok(html.includes('<meta property="og:type" content="article">'), 'og:type article');
  assert.ok(html.includes('precios de tienda'), 'precios de tienda declarados');
  // Sin cifras en euros en el contenido propio (los enlaces a las guías
  // por presupuesto sí llevan su presupuesto orientativo).
  assert.ok(!/\d+\s*€/.test(html.split('<h2>Otras guías</h2>')[0].replace(/por [\d.]+ €/g, '')),
    'ninguna cifra en euros propia');
  // Secciones y contenido visible completo, escapado.
  for (const heading of ['Antes de montar: elegir piezas compatibles', 'Herramientas y preparación',
    'Orden de montaje recomendado', 'Errores comunes al montar un PC',
    'Primera puesta en marcha: BIOS, XMP/EXPO y sistema']) {
    assert.ok(html.includes('<h2>' + heading + '</h2>'), 'sección visible: ' + heading);
  }
  for (const text of [...guide.intro, ...guide.compatibility, ...guide.tools]) {
    assert.ok(html.includes(escHtml(text)), 'texto visible: ' + text.slice(0, 40));
  }
  for (const [name, text] of [...guide.steps, ...guide.mistakes, ...guide.firstBoot]) {
    assert.ok(html.includes(escHtml(name)) && html.includes(escHtml(text)), 'paso visible: ' + name);
  }
  assert.ok(html.includes('<ol class="assembly-steps"'), 'orden de montaje en lista ordenada');
  // Enlaces: configurador, benchmarks, guías presupuesto/calidad precio/
  // 1440p en el cuerpo, las 8 categorías y todas las guías en «Otras guías».
  assert.ok(html.includes('href="/#real-builder"'), 'CTA al configurador');
  assert.ok(html.includes('href="/#gaming"'), 'enlace a benchmarks');
  assert.ok(html.includes('href="/#gaming-cpu"'), 'enlace a benchmarks CPU');
  for (const other of [...budgetGuides, ...resolutionGuides, ...usageGuides, ...valueGuides]) {
    assert.ok(html.includes('href="' + guidePath(other) + '"'), 'enlace a ' + other.slug);
  }
  for (const [type] of categoryPages) {
    assert.ok(html.includes('href="' + categoryPath(type) + '"'), 'enlace a categoría ' + type);
  }
  // Comparativas ya publicadas (nav inferior).
  assert.ok(html.includes('href="/comparativas/"'), 'comparativas en la nav inferior');
  const parsed = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]+?)<\/script>/)[1]);
  const article = parsed.find((item) => item['@type'] === 'Article');
  assert.ok(article?.author?.name === 'PiezaClave' && article?.publisher?.name === 'PiezaClave' &&
    article?.dateModified && article?.mainEntityOfPage?.['@id'], 'Article completo');
  const howTo = parsed.find((item) => item['@type'] === 'HowTo');
  assert.equal(howTo.step.length, guide.steps.length, 'HowTo con todos los pasos');
  const breadcrumb = parsed.find((item) => item['@type'] === 'BreadcrumbList');
  assert.equal(breadcrumb.itemListElement[2].item,
    'https://piezaclavepc.es/guias/como-montar-un-pc-paso-a-paso/');
  const faq = parsed.find((item) => item['@type'] === 'FAQPage');
  assert.equal(faq.mainEntity.length, guide.faqs.length);
  const faqSection = html.match(/<section class="static-editorial static-faq">([\s\S]+?)<\/section>/)?.[1] ?? '';
  for (const [q, a] of guide.faqs) {
    assert.ok(faqSection.includes(`<h3>${escHtml(q)}</h3>`), q);
    assert.ok(faqSection.includes(`<p>${escHtml(a)}</p>`), 'respuesta visible de ' + q);
  }
  assert.ok(!JSON.stringify(parsed).includes('offers'), 'sin ofertas inventadas');
  const meta = html.match(/<meta name="description" content="([^"]+)">/)[1];
  assert.ok(meta.length <= 155 && !meta.endsWith('…'), 'meta completa (' + meta.length + ')');
  assert.ok(sitemapXml(realProducts, '2026-12-14')
    .includes('<loc>https://piezaclavepc.es/guias/como-montar-un-pc-paso-a-paso/</loc>'),
    'en el sitemap');
  const index = guidesIndexPage('3.23');
  assert.ok(index.includes('href="/guias/como-montar-un-pc-paso-a-paso/"'), 'en el índice de guías');
  assert.ok(index.toLowerCase().includes(escHtml(guide.summary).toLowerCase()), 'resumen completo en el índice');
  const indexMeta = index.match(/<meta name="description" content="([^"]+)">/)[1];
  assert.ok(indexMeta.length <= 155 && !indexMeta.endsWith('…'), 'meta del índice completa');
});


test('las comparativas usan benchmarks documentados, sin precios y con FAQ visible', async () => {
  const {comparisonPage, comparisonsIndexPage, comparisonPath, comparisonStats, guidesUpdatedOn} = await import('../scripts/generate-static.mjs');
  const escHtml = (value) => String(value)
    .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;').replaceAll("'", '&#39;');
  assert.equal(gpuComparisons.length, 10);
  for (const comparison of gpuComparisons) {
    assert.ok(comparison.meta.length <= 155, comparison.slug + ': meta fuente sin truncar');
    assert.ok(comparison.title.length <= 60, comparison.slug + ': título cabe');
    const stats = comparisonStats(comparison);
    assert.ok(stats.profiles >= 50, comparison.slug + ': perfiles comunes suficientes (' + stats.profiles + ')');
    assert.ok(stats.totalProfiles >= stats.profiles, comparison.slug + ': total de perfiles coherente');
    assert.ok(stats.resolutions.length >= 2, comparison.slug + ': varias resoluciones');
    const html = comparisonPage(comparison, realProducts, '3.11');
    const profileSummary = stats.totalProfiles > stats.profiles
      ? stats.profiles + ' perfiles resumidos de ' + stats.totalProfiles + ' perfiles comunes'
      : stats.profiles + ' perfiles comunes';
    assert.ok(html.includes(profileSummary), comparison.slug + ': cifra visible de perfiles');
    const expectedPct = (ratio) => {
      const diff = Math.round((ratio >= 1 ? ratio - 1 : 1 / ratio - 1) * 100);
      if (diff === 0) return 'rendimiento equivalente';
      return escHtml(ratio > 1 ? comparison.b.label : comparison.a.label) + ' un ' + diff + ' % por delante';
    };
    for (const {resolution, profiles, ratio} of stats.resolutions) {
      assert.ok(html.includes('<strong>' + resolution + ':</strong> ' + expectedPct(ratio)), comparison.slug + ': porcentaje ' + resolution);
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
    assert.ok(!html.includes('No especificado W'), comparison.slug + ': sin datos de potencia huérfanos');
    const parsed = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]+?)<\/script>/)[1]);
    const article = parsed.find((item) => item['@type'] === 'Article');
    assert.ok(article?.author?.name === 'PiezaClave' && article?.publisher?.name === 'PiezaClave'
      && article?.dateModified === guidesUpdatedOn && article?.mainEntityOfPage?.['@id'],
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
  }
});

test('fichas con oferta vigente: título y meta con precio desde, tienda y fecha; sin precio si caduca', () => {
  const part = realProducts.find((p) => p.id === 'ryzen-7800x3d');
  const now = Date.parse('2026-12-18T18:00:00.000Z');
  const prices = [
    {
      productId: part.id, brand: part.brand, reference: part.reference, zone: 'ES-PENINSULA',
      merchantId: 'beep', merchant: 'Beep', seller: 'Beep', merchantGroup: 'ticnova',
      currency: 'EUR', priceCents: 28900, shippingCents: 390, vatIncluded: true,
      stock: 'in-stock', condition: 'new', observedAt: '2026-12-18T15:00:00.000Z',
      expiresAt: '2026-12-19T15:00:00.000Z', affiliate: true, priceSource: 'feed',
      url: 'https://example.test/beep/' + part.id,
    },
    {
      productId: part.id, brand: part.brand, reference: part.reference, zone: 'ES-PENINSULA',
      merchantId: 'pcbox', merchant: 'PCBox', seller: 'PCBox', merchantGroup: 'ticnova',
      currency: 'EUR', priceCents: 30100, shippingCents: 0, vatIncluded: true,
      stock: 'in-stock', condition: 'new', observedAt: '2026-12-18T16:00:00.000Z',
      expiresAt: '2026-12-19T16:00:00.000Z', affiliate: true, priceSource: 'feed',
      url: 'https://example.test/pcbox/' + part.id,
    },
  ];
  const quote = partPriceQuote(part, {prices, now});
  assert.deepEqual({priceCents: quote.priceCents, merchant: quote.merchant, date: quote.date},
    {priceCents: 28900, merchant: 'Beep', date: '18/12/2026'});
  const html = partPage(part, '3.46', {prices, now});
  const title = html.match(/<title>([^<]+)<\/title>/)[1];
  const description = html.match(/<meta name="description" content="([^"]+)">/)[1];
  assert.ok(title.includes(`— ${quote.amount} en Beep`), 'título con precio y tienda: ' + title);
  assert.ok(!title.includes('18/12/2026'), 'la fecha queda en la meta, no en el título');
  assert.ok(description.includes(`Precio desde ${quote.amount} en Beep (18/12/2026).`), 'meta con precio, tienda y fecha');
  assert.ok(description.length <= 155, 'meta ≤155: ' + description.length);
  const parsed = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]+?)<\/script>/)[1]);
  const product = parsed.find((item) => item['@type'] === 'Product');
  assert.equal(product.offers.lowPrice, '289.00', 'JSON-LD con el mismo «precio desde» del título');

  // Al caducar la oferta el título y la meta vuelven al formato base y la
  // sección de precios desaparece; nunca queda un precio viejo.
  const expired = partPage(part, '3.46', {prices, now: Date.parse('2026-12-19T16:00:01.000Z')});
  const expiredTitle = expired.match(/<title>([^<]+)<\/title>/)[1];
  const expiredDescription = expired.match(/<meta name="description" content="([^"]+)">/)[1];
  assert.ok(!expiredTitle.includes('precio desde') && !expiredTitle.includes('289,00'), 'sin precio caducado en título');
  assert.ok(!expiredDescription.includes('Precio desde') && !expiredDescription.includes('289,00'), 'sin precio caducado en meta');
  assert.equal(expiredTitle, partTitle(part));
  assert.equal(expiredDescription, partMetaDescription(part));
  assert.ok(!expired.includes('class="part-prices"'), 'sección de precios caducada oculta');
  const expiredParsed = JSON.parse(expired.match(/<script type="application\/ld\+json">([\s\S]+?)<\/script>/)[1]);
  assert.ok(!expiredParsed.some((item) => item['@type'] === 'Product'), 'JSON-LD sin Product al caducar');
});

test('títulos y metas con precio son únicos, caben y solo aparecen con oferta vigente', async () => {
  const {publishedPrices} = await import('../public/price-data.js');
  const {duplicatedTitleIds} = await import('../scripts/generate-static.mjs');
  const now = Date.parse('2026-12-18T20:00:00.000Z');
  const duplicated = duplicatedTitleIds(realProducts);
  const titles = new Set();
  const metas = new Set();
  let priced = 0;
  for (const part of realProducts) {
    const quote = partPriceQuote(part, {prices: publishedPrices, now});
    const title = partTitle(part, {disambiguate: duplicated.has(part.id), price: quote});
    const meta = partMetaDescription(part, {disambiguate: duplicated.has(part.id), price: quote});
    assert.ok(!titles.has(title), 'título duplicado: ' + part.id);
    assert.ok(!metas.has(meta), 'meta duplicada: ' + part.id);
    titles.add(title);
    metas.add(meta);
    assert.ok(meta.length <= 155 && !meta.endsWith('…'), part.id + ': meta ≤155 (' + meta.length + ') ' + meta);
    if (quote) {
      priced++;
      assert.ok(title.includes(`— ${quote.amount} en ${quote.merchant}`), part.id + ': título con precio');
      assert.ok(meta.includes(`Precio desde ${quote.amount} en ${quote.merchant} (${quote.date}).`), part.id + ': meta con precio');
      if (title.endsWith(' | PiezaClave')) assert.ok(title.length <= 60, part.id + ': sufijo cabe');
    } else {
      assert.ok(!/— [\d.,]+ € en /.test(title) && !meta.includes('Precio desde'), part.id + ': sin precio sin oferta');
    }
  }
  assert.ok(priced > 100, 'hay fichas con oferta vigente en el snapshot: ' + priced);
});

test('categorías y portada enlazan a fichas con impresiones y precio vigente', async () => {
  const {publishedPrices} = await import('../public/price-data.js');
  const {categoryPage} = await import('../scripts/generate-static.mjs');
  const now = Date.parse('2026-12-18T20:00:00.000Z');
  for (const [type] of categoryPages) {
    const parts = realProducts.filter((part) => part.type === type);
    const html = categoryPage(type, parts, '3.46', {prices: publishedPrices, now});
    const shop = html.match(/<section class="guide-build shop" id="ofertas"[\s\S]+?<\/section>/)[0];
    const cards = shop.match(/<li [^>]*>/g);
    const picks = cards.filter((card) => card.includes('data-pick'));
    assert.ok(picks.length >= 3 && picks.length <= 8, type + ': recomendadas ' + picks.length);
    assert.ok(picks.every((card) => !card.includes('hidden')), type + ': las recomendadas se ven sin JS');
    assert.ok(cards.filter((card) => !card.includes('data-pick')).every((card) => card.includes('hidden')), type + ': el resto, al filtrar');
    assert.equal(shop.match(/con envío en /g).length >= cards.length, true, type + ': precio total en cada tarjeta');
    // Sin ofertas vigentes no hay sección con precios caducados.
    assert.ok(!categoryPage(type, parts, '3.46', {prices: [], now}).includes('id="ofertas"'), type + ': sin sección sin ofertas');
  }
  const home = await readFile(new URL('../public/index.html', import.meta.url), 'utf8');
  const homeTargets = [
    '/tarjetas-graficas/gigabyte-5080-gaming-oc/', '/tarjetas-graficas/asus-tuf-5080-o16g/',
    '/tarjetas-graficas/zotac-5080-solid-core-oc/', '/placas-base/asrock-b850-steel-legend-wifi/',
    '/placas-base/asrock-b650-pro-rs/', '/placas-base/asus-tuf-b850-plus-wifi/',
    '/cajas/nzxt-h5-flow-2024-white/', '/cajas/lianli-lancool-216-black/', '/cajas/fractal-north-xl-black-tg/',
  ];
  for (const path of homeTargets) {
    assert.ok(home.includes(`href="${path}"`), 'portada enlaza ' + path);
    const id = path.split('/').filter(Boolean).at(-1);
    const part = realProducts.find((item) => item.id === id);
    assert.ok(part, 'ficha objetivo existe: ' + id);
    assert.ok(partPriceQuote(part, {prices: publishedPrices, now}), 'ficha objetivo con precio vigente: ' + id);
  }
});

test('sitemap solo con URLs canónicas e indexables', () => {
  const xml = sitemapXml(realProducts, '2026-12-18');
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  assert.equal(new Set(locs).size, locs.length, 'sin URLs duplicadas');
  for (const loc of locs) {
    assert.ok(isIndexableSitemapUrl(loc), 'URL indexable: ' + loc);
    assert.doesNotMatch(loc, /[?#]/, 'sin query ni hash: ' + loc);
    assert.ok(!loc.includes('/componentes/'), 'sin rutas heredadas 301: ' + loc);
    assert.ok(!loc.includes('/guias/pc-gaming-600-euros/'), 'sin redirección de guía: ' + loc);
  }
  for (const bad of [
    'https://piezaclavepc.es/?pieza=ryzen-7600',
    'https://piezaclavepc.es/tarjetas-graficas/#gaming',
    'https://piezaclavepc.es/componentes/ryzen-7600',
    'https://piezaclavepc.es/guias/pc-gaming-600-euros/',
    'http://piezaclavepc.es/',
  ]) assert.equal(isIndexableSitemapUrl(bad), false, 'fuera del sitemap: ' + bad);
});

test('la ficha estática muestra la comparativa de precios PCBox/Beep y la declara en JSON-LD', () => {
  const cpu = realProducts.find((p) => p.id === 'ryzen-7800x3d');
  const now = Date.parse('2026-12-15T18:00:00.000Z');
  const samplePrices = [
    {
      productId: cpu.id, brand: cpu.brand, reference: cpu.reference, zone: 'ES-PENINSULA',
      merchantId: 'pcbox', merchant: 'PCBox', seller: 'PCBox', merchantGroup: 'ticnova',
      currency: 'EUR', priceCents: 33120, shippingCents: 0, vatIncluded: true,
      stock: 'in-stock', condition: 'new', observedAt: '2026-12-15T12:00:00.000Z',
      expiresAt: '2026-12-17T00:00:00.000Z', affiliate: true, priceSource: 'feed',
      url: 'https://pdt.tradedoubler.com/click?a(1000000)p(341632)product(50247-1)ttid(3)url(https%3A%2F%2Fwww.pcbox.com%2Fproduct%2F7800x3d)'
    },
    {
      productId: cpu.id, brand: cpu.brand, reference: cpu.reference, zone: 'ES-PENINSULA',
      merchantId: 'beep', merchant: 'Beep', seller: 'Beep', merchantGroup: 'ticnova',
      currency: 'EUR', priceCents: 34048, shippingCents: 0, vatIncluded: true,
      stock: 'in-stock', condition: 'new', observedAt: '2026-12-15T12:00:00.000Z',
      expiresAt: '2026-12-17T00:00:00.000Z', affiliate: true, priceSource: 'feed',
      url: 'https://pdt.tradedoubler.com/click?a(1000000)p(347347)product(51903-1)ttid(3)url(https%3A%2F%2Fwww.beep.es%2Fproduct%2F7800x3d)'
    }
  ];
  const html = partPage(cpu, '3.26', {prices: samplePrices, now});
  assert.ok(html.includes('<section class="part-prices" id="precios"'), 'sección de precios');
  assert.ok(html.includes('Menor total'), 'etiqueta de menor total');
  assert.ok(html.includes('331,20'), 'precio PCBox');
  assert.ok(html.includes('340,48'), 'precio Beep');
  assert.ok(html.includes('+9,28'), 'diferencia frente al menor total');
  assert.ok(!html.includes('Ticnova'), 'sin mención al grupo en la ficha');
  assert.ok(html.includes('Vendido por PCBox'), 'vendedor PCBox');
  assert.ok(html.includes('Vendido por Beep'), 'vendedor Beep');
  assert.ok(html.includes('rel="sponsored noopener noreferrer"'), 'rel sponsored');
  assert.ok(html.includes('data-analytics-event="store_click" data-store="pcbox" data-part-id="' + cpu.id + '" data-part-type="cpu" data-origin="part" data-price-total-cents="33120"'), 'enlace PCBox con medición');
  assert.ok(html.includes('aria-label="Ver oferta en PCBox, enlace de afiliado (abre otra pestaña)">Ver oferta en PCBox</a>'), 'enlace PCBox');
  assert.ok(html.includes('data-analytics-event="store_click" data-store="beep" data-part-id="' + cpu.id + '" data-part-type="cpu" data-origin="part" data-price-total-cents="34048"'), 'enlace Beep con medición');
  assert.ok(html.includes('aria-label="Ver oferta en Beep, enlace de afiliado (abre otra pestaña)">Ver oferta en Beep</a>'), 'enlace Beep');
  const parsed = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]+?)<\/script>/)[1]);
  const product = parsed.find((item) => item['@type'] === 'Product');
  assert.deepEqual([product.offers.lowPrice, product.offers.highPrice, product.offers.offerCount], ['331.20', '340.48', 2]);
  assert.deepEqual(product.offers.offers.map((offer) => offer.seller.name), ['PCBox', 'Beep']);

  // Con ofertas caducadas no se muestra la sección de precios.
  const expiredHtml = partPage(cpu, '3.26', {prices: samplePrices, now: Date.parse('2026-12-17T00:00:01.000Z')});
  assert.ok(!expiredHtml.includes('class="part-prices"'), 'ofertas caducadas ocultas');
});

test('la ficha estática muestra galería Icecat + tiendas deduplicada, sin foto de tienda en og ni JSON-LD', () => {
  const part = realProducts.find((p) => p.image?.src && p.ean?.length === 13);
  assert.ok(part, 'ficha con foto Icecat');
  const now = Date.parse('2026-12-16T12:00:00.000Z');
  const row = (merchantId, merchant, imageUrl, priceCents) => ({
    productId: part.id, brand: part.brand, reference: part.reference, zone: 'ES-PENINSULA',
    merchantId, merchant, seller: merchant, currency: 'EUR', priceCents, shippingCents: 0,
    vatIncluded: true, stock: 'in-stock', condition: 'new',
    observedAt: '2026-12-16T11:00:00.000Z', expiresAt: '2026-12-17T11:00:00.000Z',
    url: 'https://pdt.tradedoubler.com/click?x=' + merchantId, imageUrl
  });
  const prices = [
    row('pcbox', 'PCBox', 'https://pcbox.vteximg.com.br/arquivos/ids/123/foto.jpg?v=1', 9000),
    row('beep', 'Beep', 'https://beepes.vteximg.com.br/arquivos/ids/123/foto.jpg?v=2', 9100),
    row('mediamarkt', 'MediaMarkt', 'https://assets.mmsrg.com/isr/1/c1/-/ASSET_MMS_1/fee_786_587_png', 9200)
  ];
  const html = partPage(part, '3.34', {prices, now});
  assert.ok(html.includes('part-gallery'), 'galería visible');
  const icecatPhotos = 1 + (part.image.gallery?.length ?? 0);
  assert.equal((html.match(/part-gallery-radio/g) || []).length, icecatPhotos + 2,
    'galería Icecat + PCBox + MediaMarkt; Beep deduplicada');
  assert.ok(html.includes('Foto 1 de ' + (icecatPhotos + 2)) && html.includes('(Icecat)'), 'primera foto Icecat');
  assert.ok(html.includes('Foto: PCBox') && html.includes('Foto: MediaMarkt'), 'fuente por foto');
  assert.ok(html.includes('rel="sponsored noopener noreferrer"'), 'foto de tienda enlazada a la oferta');
  assert.ok(html.includes(`<meta property="og:image" content="${part.image.medium || part.image.src}">`), 'og:image solo Icecat');
  const parsed = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]+?)<\/script>/)[1]);
  const jsonLd = (Array.isArray(parsed) ? parsed : [parsed]).find((item) => item['@type'] === 'Product');
  assert.equal(jsonLd.image, part.image.src, 'JSON-LD solo Icecat');
  assert.ok(!JSON.stringify(jsonLd).includes('vteximg'), 'sin foto de tienda en JSON-LD');
  // Preconnect al host de la foto principal (Icecat) y dns-prefetch a los
  // demás hosts de la galería; Beep deduplicada no aporta host.
  assert.ok(html.includes('<link rel="preconnect" href="https://images.icecat.biz">'), 'preconnect Icecat');
  assert.ok(html.includes('<link rel="dns-prefetch" href="https://pcbox.vteximg.com.br">'), 'dns-prefetch PCBox');
  assert.ok(html.includes('<link rel="dns-prefetch" href="https://assets.mmsrg.com">'), 'dns-prefetch MediaMarkt');
  assert.ok(!html.includes('beepes.vteximg.com.br">'), 'sin dns-prefetch al host deduplicado de Beep');
  assert.ok(html.includes('sizes="(max-width: 780px) and (min-resolution: 2dppx) 160px, (max-width: 400px) calc(100vw - 92px), (max-width: 492px) calc(92vw - 60px), (max-width: 780px) 392px, 352px"'), 'sizes del hueco real');
  // Sin ofertas vigentes caducan las fotos de tienda; queda la galería Icecat.
  const expired = partPage(part, '3.34', {prices, now: Date.parse('2026-12-18T12:00:00.000Z')});
  assert.equal((expired.match(/part-gallery-radio/g) || []).length,
    icecatPhotos > 1 ? icecatPhotos : 0, 'solo fotos Icecat sin ofertas');
  assert.ok(!expired.includes('Foto: PCBox'), 'fotos de tienda caducan con la oferta');
  assert.ok(expired.includes('Foto: Icecat'));
});

test('la ficha con foto solo de tienda preconecta con el host de la tienda', () => {
  const part = realProducts.find((p) => !p.image?.src && p.ean?.length === 13);
  assert.ok(part, 'ficha sin foto Icecat');
  const now = Date.parse('2026-12-16T12:00:00.000Z');
  const row = (merchantId, merchant, imageUrl, priceCents) => ({
    productId: part.id, brand: part.brand, reference: part.reference, zone: 'ES-PENINSULA',
    merchantId, merchant, seller: merchant, currency: 'EUR', priceCents, shippingCents: 0,
    vatIncluded: true, stock: 'in-stock', condition: 'new',
    observedAt: '2026-12-16T11:00:00.000Z', expiresAt: '2026-12-17T11:00:00.000Z',
    url: 'https://pdt.tradedoubler.com/click?x=' + merchantId, imageUrl
  });
  const beep = partPage(part, '3.34', {prices: [
    row('beep', 'Beep', 'https://beepes.vteximg.com.br/arquivos/ids/456/foto.jpg?v=1', 9000)
  ], now});
  assert.ok(beep.includes('Foto: Beep'), 'foto de tienda visible');
  assert.ok(beep.includes('<link rel="preconnect" href="https://beepes.vteximg.com.br">'), 'preconnect al host de Beep');
  assert.ok(!beep.includes('images.icecat.biz'), 'sin preconnect Icecat sin foto Icecat');
  assert.ok(beep.includes('property="og:image" content="https://piezaclavepc.es/og-piezaclave.png"'), 'og de marca, nunca de tienda');
  assert.ok(!beep.includes('og:image" content="https://beepes'), 'sin og:image de tienda');
  const mediamarkt = partPage(part, '3.34', {prices: [
    row('mediamarkt', 'MediaMarkt', 'https://assets.mmsrg.com/isr/1/c1/-/ASSET_MMS_2/fee_786_587_png', 9000),
    row('pcbox', 'PCBox', 'https://pcbox.vteximg.com.br/arquivos/ids/789/foto.jpg?v=1', 9100)
  ], now});
  assert.ok(mediamarkt.includes('<link rel="preconnect" href="https://assets.mmsrg.com">'), 'preconnect al primer host de tienda');
  assert.ok(mediamarkt.includes('<link rel="dns-prefetch" href="https://pcbox.vteximg.com.br">'), 'dns-prefetch al segundo host');
});


test('la política de privacidad existe, enlaza desde el pie y está registrada en todas partes', async () => {
  const html = privacyPage('3.41');
  assert.ok(html.includes('<h1>Política de privacidad</h1>'), 'h1');
  assert.ok(html.includes('<link rel="canonical" href="https://piezaclavepc.es/privacidad/">'), 'canonical');
  const description = html.match(/name="description" content="(.*?)"/)[1];
  assert.ok(description.length <= 155, 'descripción ≤155: ' + description.length);
  for (const texto of ['Roberto Muñoz Plaza', 'robertomunozpl10@gmail.com', 'Google Analytics 4', 'Consent Mode', 'Google AdSense', 'TCF de IAB Europe', 'Amazon', 'TradeDoubler', 'Propelbon', 'Agencia Española de Protección de Datos', 'almacenamiento local']) {
    assert.ok(html.includes(texto), 'contenido: ' + texto);
  }
  assert.ok(html.includes('href="/privacidad/">Política de privacidad</a>'), 'enlace en el pie estático');
  const index = await readFile(new URL('../public/index.html', import.meta.url), 'utf8');
  assert.ok(index.includes('href="/privacidad/">Política de privacidad</a>'), 'enlace en el pie de portada');
  const server = await readFile(new URL('../server.mjs', import.meta.url), 'utf8');
  assert.match(server, /\|privacidad\|/, 'server.mjs reconoce /privacidad/');
  const gitignore = await readFile(new URL('../.gitignore', import.meta.url), 'utf8');
  assert.ok(gitignore.includes('public/privacidad/'), '.gitignore cubre lo generado');
  const xml = sitemapXml(realProducts, '2026-12-17');
  assert.ok(xml.includes(`<loc>https://piezaclavepc.es/privacidad/</loc><lastmod>${privacyUpdatedOn}</lastmod>`), 'en el sitemap con su lastmod');
  const parsed = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]+?)<\/script>/)[1]);
  assert.ok(parsed.some((item) => item['@type'] === 'WebPage'), 'WebPage en JSON-LD');
  assert.ok(parsed.some((item) => item['@type'] === 'BreadcrumbList'), 'BreadcrumbList en JSON-LD');
});

test('las páginas de confianza existen, enlazan desde el pie y están registradas en todas partes', async () => {
  assert.deepEqual(trustPages.map((page) => page.slug),
    ['sobre-nosotros', 'contacto', 'aviso-legal', 'afiliacion', 'cookies']);
  const index = await readFile(new URL('../public/index.html', import.meta.url), 'utf8');
  const server = await readFile(new URL('../server.mjs', import.meta.url), 'utf8');
  const gitignore = await readFile(new URL('../.gitignore', import.meta.url), 'utf8');
  const xml = sitemapXml(realProducts, '2026-12-28');
  for (const page of trustPages) {
    const html = trustPage(page, '3.49');
    assert.ok(html.includes('<h1>' + page.name + '</h1>'), page.slug + ' h1');
    assert.equal((html.match(/<h1>/g) ?? []).length, 1, page.slug + ' un solo h1');
    assert.ok(html.includes('<link rel="canonical" href="https://piezaclavepc.es/' + page.slug + '/">'), page.slug + ' canonical');
    const description = html.match(/name="description" content="(.*?)"/)[1];
    assert.ok(description.length <= 155, page.slug + ' descripción ≤155: ' + description.length);
    assert.ok(html.includes('href="/' + page.slug + '/">' + page.name.replace(' y transparencia', '') + '</a>')
      || html.includes('href="/' + page.slug + '/">'), page.slug + ' enlace en el pie estático');
    assert.ok(index.includes('href="/' + page.slug + '/">'), page.slug + ' enlace en el pie de portada');
    assert.ok(server.includes(page.slug), page.slug + ' en server.mjs');
    assert.ok(gitignore.includes('public/' + page.slug + '/'), page.slug + ' en .gitignore');
    assert.ok(xml.includes('<loc>https://piezaclavepc.es/' + page.slug + '/</loc><lastmod>' + trustUpdatedOn + '</lastmod>'),
      page.slug + ' en el sitemap con su lastmod');
    const parsed = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]+?)<\/script>/)[1]);
    assert.ok(parsed.some((item) => ['WebPage', 'AboutPage', 'ContactPage'].includes(item['@type'])), page.slug + ' JSON-LD');
    assert.ok(parsed.some((item) => item['@type'] === 'BreadcrumbList'), page.slug + ' BreadcrumbList');
    // Sin datos personales más allá de los ya públicos en privacidad.
    assert.ok(!/\b\d{8}[A-Z]\b/.test(html), page.slug + ' sin DNI/NIF');
  }
  const sobre = trustPage(trustPages[0], '3.49');
  for (const texto of ['compatibilidad', 'benchmarks', 'feeds autorizados', 'no compra posiciones', 'Roberto Muñoz Plaza']) {
    assert.ok(sobre.toLowerCase().includes(texto.toLowerCase()), 'sobre: ' + texto);
  }
  const afiliacion = trustPage(trustPages[3], '3.49');
  for (const texto of ['sin coste adicional', 'orden de las ofertas', 'Amazon', 'AdSense']) {
    assert.ok(afiliacion.includes(texto), 'afiliación: ' + texto);
  }
  assert.ok(trustPage(trustPages[1], '3.49').includes('mailto:robertomunozpl10@gmail.com'), 'contacto con correo');
  const cookies = trustPage(trustPages[4], '3.49');
  const cookiesBody = cookies.match(/<section class="static-editorial">([\s\S]+?)<\/section>/)[1];
  assert.ok(cookiesBody.includes('data-consent-reopen'), 'cookies permite reabrir el consentimiento desde el contenido, no solo el pie');
  for (const texto of ['_ga', '__gads', '__gpi', 'IDE', '13 meses', 'almacenamiento de sesión']) {
    assert.ok(cookiesBody.includes(texto), 'cookies detalla ' + texto);
  }
  assert.ok(afiliacion.includes('envío por confirmar'), 'afiliación explica ofertas sin envío declarado');
  assert.ok(sobre.includes('páginas estáticas cuando estas se regeneran'), 'sobre matiza caducidad en estáticas');
});

test('las FAQ de RTX 5070 vs RX 9070 coinciden con los benchmarks y las fichas', async () => {
  const {comparisonStats} = await import('../scripts/generate-static.mjs');
  const comparison = gpuComparisons.find((item) => item.slug === 'rtx-5070-vs-rx-9070');
  assert.ok(comparison, 'comparativa registrada');
  const {resolutions} = comparisonStats(comparison);
  const byRes = Object.fromEntries(resolutions.map(({resolution, ratio}) => [resolution, ratio]));
  for (const resolution of ['1440p', 'UWQHD', '4K']) {
    assert.ok(byRes[resolution] > 1, 'la RX 9070 va por delante en ' + resolution);
  }
  assert.ok(resolutions.every(({ratio}) => ratio <= byRes['4K']), 'la mayor ventaja de la RX 9070 es en 4K');
  const psuFaq = comparison.faqs.find(([q]) => q.includes('fuente'))[1];
  const nvidia = realProducts.find((part) => part.id === comparison.a.partId);
  const amd = realProducts.find((part) => part.id === comparison.b.partId);
  assert.ok(psuFaq.includes(nvidia.spec.psuMin + ' W'), 'fuente de la RTX 5070 según su ficha');
  assert.ok(psuFaq.includes(amd.spec.psuMin + ' W'), 'fuente de la RX 9070 según su ficha');
});

test('las guías empiezan por el total, el botón y las piezas con foto y precio', async () => {
  const {guidePage} = await import('../scripts/generate-static.mjs');
  const now = Date.parse('2026-12-18T16:00:00.000Z');
  for (const guide of budgetGuides) {
    const html = guidePage(guide, realProducts, '3.49', {now, prices: guidePrices});
    const block = html.match(/<section class="guide-build"[\s\S]+?<\/section>/)[0];
    assert.ok(html.indexOf(block) < html.indexOf('static-editorial'), guide.slug + ': antes que el texto');
    assert.ok(block.includes('>Usar este PC</a>') && block.includes('href="/?montaje-real='), guide.slug + ': botón');
    const total = Number(html.match(/data-total-cents="(\d+)"/)[1]);
    const eur = new Intl.NumberFormat('es-ES', {style: 'currency', currency: 'EUR'}).format(total / 100);
    assert.ok(block.includes('<strong class="guide-total">' + eur + '</strong>'), guide.slug + ': mismo total que el desglose');
    assert.equal(block.match(/<li>/g).length, guide.parts.length);
    assert.equal(block.match(/<a class="guide-price"/g).length, guide.parts.length, guide.slug + ': precio en cada pieza');
    // Las fotos de tienda solo salen enlazadas a su oferta (docs/PERMISOS.md).
    for (const [, link, src] of block.matchAll(/<a class="guide-photo photo-tile" ([^>]*)><img src="([^"]+)"/g))
      assert.ok(src.startsWith('https://images.icecat.biz/') || link.includes('rel="sponsored noopener noreferrer"'), src);
    const empty = guidePage(guide, realProducts, '3.49', {prices: [], now}).match(/<section class="guide-build"[\s\S]+?<\/section>/)[0];
    assert.ok(empty.includes('Sin precios ahora') && !/\d €/.test(empty), guide.slug + ': sin ofertas no inventa precios');
  }
});

test('la ficha enseña FPS solo con pruebas de esa gráfica y nombra lo que falta una sola vez', async () => {
  const {gpuSummaryOf} = await import('../public/part-facts.js');
  const gpus = realProducts.filter((part) => part.type === 'gpu');
  const measured = gpus.find((part) => part.id === 'asus-5070-dual-oc');
  const html = partPage(measured, '3.49', {prices: []});
  for (const [game, fps] of gpuSummaryOf(measured).games)
    assert.ok(html.includes(`<span>${game}</span><strong>${fps} FPS</strong>`), game);
  const unknown = gpus.find((part) => !gpuSummaryOf(part)?.games.length);
  assert.ok(!partPage(unknown, '3.49', {prices: []}).includes('fps-box'), 'sin pruebas no hay cifras');
  for (const [type] of categoryPages) {
    const part = realProducts.find((item) => item.type === type && !item.ean);
    if (!part) continue;
    const page = partPage(part, '3.49', {prices: []});
    assert.ok(!page.includes('No especificado') && !page.includes('<dd>No aplica</dd>'), part.id);
    assert.match(page, /Sin dato en nuestra ficha: [^<]*EAN/, part.id);
  }
});

test('las guías «mejor X» dan una parecida con precio para lo que hoy no tiene oferta', async () => {
  const {valueGuidePage} = await import('../scripts/generate-static.mjs');
  const now = Date.parse('2026-12-26T10:00:00Z');
  const offer = (productId, priceCents) => {
    const part = realProducts.find(({id}) => id === productId);
    return {
      productId, brand: part.brand, reference: part.reference, zone: 'ES-PENINSULA', merchantId: 'neobyte', merchant: 'Neobyte', seller: 'Neobyte',
      currency: 'EUR', priceCents, shippingCents: 590, vatIncluded: true, stock: 'in-stock', condition: 'new', affiliate: true, priceSource: 'feed',
      url: 'https://www.neobyte.es/pieza.html', observedAt: new Date(now - 3600000).toISOString(), expiresAt: new Date(now + 3600000).toISOString(),
    };
  };
  const guide = valueGuides.find(({type}) => type === 'gpu');
  const prices = [offer('gigabyte-rx9070-gaming-oc', 99900)];
  const html = valueGuidePage(guide, realProducts, '3.49', {prices, now});
  const card = html.match(/<li>(?:(?!<\/li>)[\s\S])*sapphire-pulse-rx9070\/"[\s\S]*?<\/li>/)[0];
  assert.ok(card.includes('Sin oferta ahora') && card.includes('Pieza parecida con precio'), 'la recomendada sigue siendo la recomendada');
  assert.ok(card.includes('/tarjetas-graficas/gigabyte-rx9070-gaming-oc/') && card.includes('999,00'));
  assert.equal(html.match(/class="guide-alt"/g).length, 1, 'sin parecida con oferta no se inventa ninguna');
  assert.ok(!valueGuidePage(guide, realProducts, '3.49', {prices: [], now}).includes('guide-alt'));
});

test('si una pieza de la guía se queda sin oferta, el total usa una parecida y lo dice', async () => {
  const {guidePage, guideBuildStatus} = await import('../scripts/generate-static.mjs');
  const now = Date.parse('2026-12-18T16:00:00.000Z');
  const guide = budgetGuides.find(({slug}) => slug === 'pc-gaming-800-euros');
  const ids = guide.parts.map(([id]) => id);
  const ram = ids.find((id) => realProducts.find((part) => part.id === id).type === 'ram');
  const prices = guidePrices.filter(({productId}) => productId !== ram);
  const parts = ids.map((id) => realProducts.find((part) => part.id === id));
  const {standIns, selection, best} = guideBuildStatus(parts, {prices, now});
  assert.deepEqual([...standIns.keys()], [ram]);
  // La sustitución no añade avisos a los que ya tenía el montaje recomendado.
  assert.deepEqual(realChecks(selection), realChecks(Object.fromEntries(parts.map((part) => [part.type, part.id]))));
  const html = guidePage(guide, realProducts, '3.49', {now, prices});
  const block = html.match(/<section class="guide-build"[\s\S]+?<\/section>/)[0];
  const eur = new Intl.NumberFormat('es-ES', {style: 'currency', currency: 'EUR'}).format(best.total / 100);
  assert.ok(block.includes('<strong class="guide-total">' + eur + '</strong>'));
  assert.ok(block.includes('incluye 1 pieza parecida porque la recomendada no tiene precio ahora'));
  assert.ok(block.includes('Sin oferta ahora') && block.includes('Pieza parecida con precio'));
  assert.ok(html.includes('El total que encabeza la guía cuenta en su lugar con piezas parecidas.'), 'el desglose no lo contradice');
  assert.equal(block.match(/<a class="guide-price"/g).length, guide.parts.length);
  // El botón carga las piezas que suma el total, no la que no se puede comprar.
  const swapped = standIns.get(ram).id;
  const link = block.match(/href="\/\?montaje-real=([^"#]+)/)[1];
  assert.equal(parseRealBuildCode(decodeURIComponent(link)).ram, swapped);
  // Sin ninguna memoria con precio no hay parecida: ni total ni cambio de enlace.
  const none = guideBuildStatus(parts, {
    prices: prices.filter(({productId}) => realProducts.find((part) => part.id === productId)?.type !== 'ram'),
    now,
  });
  assert.equal(none.best, null);
  assert.equal(none.selection, null);
});
