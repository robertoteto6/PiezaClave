import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, readFile, readdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {realProducts} from '../public/real-catalog.js';
import {categoryPages, partPath, categoryPath, partPage, sitemapXml, redirectsFile, legacyFeaturedIds, generateStatic} from '../scripts/generate-static.mjs';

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
  assert.equal(locs, 1 + 8 + realProducts.length);
  assert.ok(xml.includes('<loc>https://piezaclavepc.es/tarjetas-graficas/</loc>'));
  assert.ok(xml.includes(`<loc>https://piezaclavepc.es${partPath(realProducts[0])}</loc>`));
});

test('la generación escribe una página por categoría y ficha', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'piezaclave-static-'));
  const outDir = pathToFileURL(dir + '/');
  const pages = await generateStatic({outDir, today: '2026-12-12', version: '3.11'});
  assert.equal(pages, 8 + realProducts.length);
  const gpu = realProducts.filter((p) => p.type === 'gpu');
  const category = await readFile(join(dir, 'tarjetas-graficas', 'index.html'), 'utf8');
  assert.equal(category.match(/<li><a href="\/tarjetas-graficas\//g).length, gpu.length);
  const sample = gpu[0];
  const ficha = await readFile(join(dir, 'tarjetas-graficas', sample.id, 'index.html'), 'utf8');
  assert.ok(ficha.includes(sample.brand + ' ' + sample.model.replaceAll('&', '&amp;')));
  const sitemap = await readFile(join(dir, 'sitemap.xml'), 'utf8');
  assert.equal(sitemap.match(/<loc>/g).length, 1 + 8 + realProducts.length);
  const entries = await readdir(dir);
  assert.equal(entries.length, 10, '8 directorios de categoría, el sitemap y las redirecciones');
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
