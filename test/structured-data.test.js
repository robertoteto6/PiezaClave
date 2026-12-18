// Auditoría de datos estructurados: el JSON-LD debe decir lo mismo que el
// HTML visible (nombre, imagen, GTIN/MPN, fechas, FAQ) con URLs absolutas,
// sin duplicar entidades y sin inventar ofertas, precios ni reseñas.
// Product va sin offers/review/aggregateRating a propósito (PiezaClave no
// vende ni tiene reseñas), así que no opta a product snippet de Google.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {realProducts, realCheckedOn} from '../public/real-catalog.js';
import {
  categoryPages, categoryPage, partPage, partPath, guidePage, valueGuidePage,
  guidesIndexPage, budgetGuides, valueGuides, resolutionGuides, resolutionGuidePage,
  usageGuides, usageGuidePage, howToGuides, howToGuidePage,
  duplicatedTitleIds, sitemapXml, gpuComparisons,
  guidesUpdatedOn, organizationId, websiteId,
} from '../scripts/generate-static.mjs';

const site = 'https://piezaclavepc.es';
const parseLd = (html) => {
  const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]+?)<\/script>/g)];
  assert.equal(blocks.length, 1, 'un único bloque JSON-LD por página');
  const parsed = JSON.parse(blocks[0][1]);
  return parsed['@graph'] ?? (Array.isArray(parsed) ? parsed : [parsed]);
};
const unesc = (text) => text.replaceAll('&quot;', '"').replaceAll('&#39;', "'")
  .replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&');
const strip = (html) => unesc(html.replace(/<[^>]+>/g, '')).trim();
const h1 = (html) => strip(html.match(/<h1>([\s\S]+?)<\/h1>/)[1]);
const visibleFaq = (html) => {
  const section = html.match(/static-faq">([\s\S]+?)<\/section>/)?.[1] ?? '';
  return [...section.matchAll(/<h3>([\s\S]+?)<\/h3>\s*<p>([\s\S]+?)<\/p>/g)]
    .map((match) => [strip(match[1]), strip(match[2])]);
};
const faqLdPairs = (ld) => ld.find((item) => item['@type'] === 'FAQPage')
  .mainEntity.map((q) => [q.name, q.acceptedAnswer.text]);

function assertAbsoluteUrls(value, where) {
  if (Array.isArray(value)) return value.forEach((item) => assertAbsoluteUrls(item, where));
  if (!value || typeof value !== 'object') return;
  for (const [key, item] of Object.entries(value)) {
    if (['url', 'item', 'image', 'logo', '@id'].includes(key) && typeof item === 'string') {
      assert.match(item, /^https:\/\//, `${where}: ${key} absoluta (${item})`);
    }
    assertAbsoluteUrls(item, where);
  }
}

const gtinChecksumOk = (gtin) => {
  const digits = gtin.split('').map(Number);
  const check = digits.pop();
  let sum = 0;
  digits.reverse().forEach((digit, index) => { sum += digit * (index % 2 ? 1 : 3); });
  return (10 - (sum % 10)) % 10 === check;
};

test('portada: grafo Organization + WebSite + WebApplication coherente', async () => {
  const markup = await readFile(new URL('../public/index.html', import.meta.url), 'utf8');
  const graph = parseLd(markup);
  assert.deepEqual(graph.map((item) => item['@type']),
    ['Organization', 'WebSite', 'WebApplication']);
  const ids = graph.map((item) => item['@id']);
  assert.equal(new Set(ids).size, ids.length, '@id sin duplicados');
  const [org, webSite, app] = graph;
  assert.equal(org['@id'], organizationId);
  assert.equal(org.name, 'PiezaClave');
  assert.equal(org.url, site + '/');
  assert.equal(org.logo, site + '/favicon.png');
  assert.equal(webSite['@id'], websiteId);
  assert.equal(webSite.name, 'PiezaClave');
  assert.equal(webSite.publisher['@id'], organizationId);
  assert.equal(app.publisher['@id'], organizationId);
  assert.equal(app.isPartOf['@id'], websiteId);
  assert.equal(app.description,
    markup.match(/<meta name="description" content="([^"]+)">/)[1],
    'descripción del grafo = meta description');
  assert.ok(!JSON.stringify(graph).includes('"offers"'), 'sin ofertas inventadas');
  assert.ok(!JSON.stringify(graph).includes('aggregateRating'), 'sin reseñas inventadas');
  assertAbsoluteUrls(graph, 'portada');
});

test('fichas: Product y BreadcrumbList coinciden con el HTML visible en todo el catálogo', () => {
  const duplicated = duplicatedTitleIds(realProducts);
  const productIds = new Set();
  for (const part of realProducts) {
    const html = partPage(part, '3.23', {disambiguate: duplicated.has(part.id)});
    const ld = parseLd(html);
    assert.deepEqual(ld.map((item) => item['@type']), ['Product', 'BreadcrumbList'], part.id);
    const [product, breadcrumb] = ld;
    assert.equal(product.name, h1(html), part.id + ': name = h1');
    assert.equal(product.url, site + partPath(part), part.id + ': url canónica');
    assert.equal(product['@id'], product.url + '#product', part.id + ': @id');
    assert.ok(!productIds.has(product['@id']), part.id + ': @id único');
    productIds.add(product['@id']);
    assert.equal(product.brand.name, part.brand, part.id + ': brand');
    assert.equal(product.mpn, part.reference, part.id + ': mpn = referencia visible');
    assert.ok(html.includes('Referencia del fabricante: '), part.id + ': referencia visible');
    // GTIN: solo si hay EAN, con el tipo según longitud y dígito de control válido.
    if (part.ean) {
      const key = part.ean.length === 13 ? 'gtin13' : 'gtin12';
      assert.equal(product[key], part.ean, part.id + ': ' + key);
      assert.ok(gtinChecksumOk(part.ean), part.id + ': dígito de control GTIN');
      assert.ok(html.includes(part.ean), part.id + ': EAN visible en la ficha');
    } else {
      assert.equal(product.gtin13, undefined, part.id + ': sin gtin13 sin EAN');
      assert.equal(product.gtin12, undefined, part.id + ': sin gtin12 sin EAN');
    }
    // Imagen: JSON-LD solo puede llevar la foto Icecat; el HTML puede mostrar
    // además fotos de tienda del feed enlazadas a su oferta, nunca en og:image
    // ni en los datos estructurados.
    const img = html.match(/<img class="static-photo" src="([^"]+)"/)?.[1];
    const icecat = part.image?.src ?? null;
    assert.equal(product.image, icecat ?? undefined, part.id + ': imagen coherente (solo Icecat)');
    if (product.image) assert.ok(html.includes(product.image), part.id + ': imagen en el HTML');
    if (!icecat) assert.ok(!html.includes('<meta property="og:image" content="https://images.icecat.biz'), part.id + ': og:image sin Icecat');
    // Descripción: el resumen visible, tal cual.
    assert.equal(product.description, part.summary, part.id + ': description = resumen');
    assert.equal(strip(html.match(/<p class="static-summary">([\s\S]+?)<\/p>/)[1]),
      product.description, part.id + ': descripción visible');
    // Nada inventado para optar a resultados enriquecidos de producto.
    assert.equal(product.offers, undefined, part.id + ': sin offers');
    assert.equal(product.review, undefined, part.id + ': sin review');
    assert.equal(product.aggregateRating, undefined, part.id + ': sin aggregateRating');
    const crumbs = breadcrumb.itemListElement;
    assert.deepEqual(crumbs.map((item) => item.position), [1, 2, 3], part.id + ': posiciones');
    assert.equal(crumbs[0].name, 'Inicio', part.id + ': miga inicial');
    assert.equal(crumbs.at(-1).name, product.name, part.id + ': última miga = name');
    assert.equal(crumbs.at(-1).item, product.url, part.id + ': última miga = url');
    assertAbsoluteUrls(ld, part.id);
  }
});

test('categorías: CollectionPage = h1, FAQPage = FAQ visible, migas visibles', () => {
  for (const [type, plural] of categoryPages) {
    const parts = realProducts.filter((part) => part.type === type);
    const html = categoryPage(type, parts, '3.23');
    const ld = parseLd(html);
    assert.deepEqual(ld.map((item) => item['@type']),
      ['CollectionPage', 'BreadcrumbList', 'FAQPage'], type);
    const [collection, breadcrumb] = ld;
    assert.equal(collection.name, h1(html), type + ': name = h1');
    assert.equal(collection.name, plural, type + ': name = plural');
    assert.equal(collection['@id'], collection.url, type + ': @id = url');
    assert.equal(collection.isPartOf['@id'], websiteId, type + ': isPartOf WebSite');
    assert.equal(collection.description,
      unesc(html.match(/<meta name="description" content="([^"]+)">/)[1]),
      type + ': description = meta description');
    assert.deepEqual(faqLdPairs(ld), visibleFaq(html), type + ': FAQPage = FAQ visible');
    assert.deepEqual(breadcrumb.itemListElement.map((item) => item.name),
      ['Inicio', plural], type + ': migas');
    assertAbsoluteUrls(ld, type);
  }
});

test('guías: Article, ItemList/HowTo y FAQPage coinciden con lo visible y la fecha declarada', () => {
  const visibleDate = guidesUpdatedOn.split('-').reverse().join('/');
  const guides = [
    ...budgetGuides.map((guide) => [guide, guidePage(guide, realProducts, '3.23'), guide.parts.length]),
    ...valueGuides.map((guide) => [guide, valueGuidePage(guide, realProducts, '3.23'), guide.picks.length]),
    ...resolutionGuides.map((guide) => [guide, resolutionGuidePage(guide, realProducts, '3.23'), guide.builds.length]),
    ...usageGuides.map((guide) => [guide, usageGuidePage(guide, realProducts, '3.23'), guide.builds.length]),
    // La guía de montaje declara HowTo con sus pasos en vez de ItemList de
    // piezas: itemCount es el número de pasos visibles.
    ...howToGuides.map((guide) => [guide, howToGuidePage(guide, '3.23'), guide.steps.length]),
  ];
  for (const [guide, html, itemCount] of guides) {
    const ld = parseLd(html);
    const isHowTo = howToGuides.includes(guide);
    assert.deepEqual(ld.map((item) => item['@type']),
      ['Article', isHowTo ? 'HowTo' : 'ItemList', 'BreadcrumbList', 'FAQPage'], guide.slug);
    const [article, list] = ld;
    assert.equal(article.headline, h1(html), guide.slug + ': headline = h1');
    assert.equal(article.dateModified, guidesUpdatedOn, guide.slug + ': dateModified de guía');
    assert.ok(html.includes('Guía revisada: ' + visibleDate),
      guide.slug + ': fecha de revisión visible');
    // Sin fecha de publicación ni imagen representativa verificadas no se
    // inventan, aunque Google las recomiende para Article.
    assert.equal(article.datePublished, undefined, guide.slug + ': sin datePublished inventada');
    assert.equal(article.image, undefined, guide.slug + ': sin imagen inventada');
    for (const role of ['author', 'publisher']) {
      assert.equal(article[role]['@id'], organizationId, guide.slug + ': ' + role + ' = Organization');
      assert.equal(article[role].name, 'PiezaClave', guide.slug + ': ' + role + '.name');
    }
    if (isHowTo) {
      assert.equal(list.name, h1(html), guide.slug + ': HowTo.name = h1');
      assert.equal(list.step.length, itemCount, guide.slug + ': pasos');
      assert.deepEqual(list.step.map((item) => item.position),
        Array.from({length: itemCount}, (_, index) => index + 1), guide.slug + ': posiciones');
      for (const [index, item] of list.step.entries()) {
        assert.equal(item['@type'], 'HowToStep', guide.slug + ': tipo de paso');
        assert.deepEqual([item.name, item.text], guide.steps[index],
          guide.slug + ': paso declarado = paso de la guía');
        assert.ok(strip(html).includes(item.name), guide.slug + ': paso visible ' + item.name);
        assert.ok(strip(html).includes(item.text), guide.slug + ': texto visible del paso ' + item.name);
      }
    } else {
      assert.equal(list.numberOfItems, itemCount, guide.slug + ': numberOfItems');
      assert.equal(list.itemListElement.length, itemCount, guide.slug + ': elementos');
      assert.deepEqual(list.itemListElement.map((item) => item.position),
        Array.from({length: itemCount}, (_, index) => index + 1), guide.slug + ': posiciones');
      for (const item of list.itemListElement) {
        const path = item.url.slice(site.length);
        assert.ok(html.includes(`href="${path}"`), guide.slug + ': enlace visible a ' + path);
        assert.ok(html.includes('>' + item.name.replaceAll('&', '&amp;') + '</a>')
          || strip(html).includes(item.name), guide.slug + ': nombre visible ' + item.name);
      }
    }
    assert.deepEqual(faqLdPairs(ld), visibleFaq(html), guide.slug + ': FAQPage = FAQ visible');
    assert.ok(!JSON.stringify(ld).includes('"offers"'), guide.slug + ': sin ofertas');
    assertAbsoluteUrls(ld, guide.slug);
  }
});

test('índice de guías: ItemList = enlaces visibles, en el mismo orden', () => {
  const html = guidesIndexPage('3.23');
  const ld = parseLd(html);
  const [collection] = ld;
  assert.equal(collection.name, h1(html), 'name = h1');
  assert.equal(collection.isPartOf['@id'], websiteId, 'isPartOf WebSite');
  const visible = [...html.matchAll(/<li><a href="(\/guias\/[^"]+)">([^<]+)<\/a>/g)]
    .map((match) => [unesc(match[2]), site + match[1]]);
  const listed = collection.mainEntity.itemListElement
    .map((item) => [item.name, item.url]);
  assert.deepEqual(listed, visible, 'ItemList coincide con la lista visible');
  assert.equal(collection.mainEntity.numberOfItems, visible.length);
  assertAbsoluteUrls(ld, 'guias');
});

test('sitemap: lastmod de guías = revisión editorial y de fichas = revisión del catálogo', () => {
  const xml = sitemapXml(realProducts, '2026-12-14');
  const lastmodOf = (path) => xml.match(
    new RegExp('<loc>' + site + path.replaceAll('/', '\\/') + '</loc><lastmod>([^<]+)</lastmod>'))?.[1];
  assert.equal(lastmodOf('/guias/'), guidesUpdatedOn);
  for (const guide of [...budgetGuides, ...valueGuides, ...resolutionGuides, ...usageGuides, ...howToGuides]) {
    assert.equal(lastmodOf('/guias/' + guide.slug + '/'), guidesUpdatedOn, guide.slug);
  }
  assert.equal(lastmodOf('/comparativas/'), guidesUpdatedOn);
  for (const comparison of gpuComparisons) {
    assert.equal(lastmodOf('/comparativas/' + comparison.slug + '/'), guidesUpdatedOn, comparison.slug);
  }
  assert.equal(lastmodOf(partPath(realProducts[0])), realCheckedOn, 'ficha = catálogo');
  assert.equal(xml.match(/<loc>/g).length,
    1 + categoryPages.length + 1 + budgetGuides.length + valueGuides.length + resolutionGuides.length + usageGuides.length + howToGuides.length + 1 + gpuComparisons.length + 1 + realProducts.length,
    'número de URLs: home, categorías, guías, comparativas, privacidad y fichas');
});
