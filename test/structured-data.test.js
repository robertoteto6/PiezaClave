// Auditoría de datos estructurados: el JSON-LD debe decir lo mismo que el
// HTML visible (nombre, imagen, GTIN/MPN, fechas, FAQ) con URLs absolutas,
// sin duplicar entidades y sin inventar ofertas, precios ni reseñas.
// Google exige offers, review o aggregateRating en cada Product: solo hay Product
// con oferta vigente; sin ella la ficha se declara WebPage.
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
  comparisonPage, comparisonsIndexPage, privacyPage,
} from '../scripts/generate-static.mjs';
import {publishedPrices} from '../public/price-data.js';
import {pricesFor} from '../public/price-view.js';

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

// Momento en que siguen vigentes las ofertas guardadas en el repositorio.
const pricesNow = Math.max(...publishedPrices.map((row) => Date.parse(row.observedAt)));
const eur = new Intl.NumberFormat('es-ES', {style: 'currency', currency: 'EUR'});
const visibleOffers = (html) => [...html.matchAll(/<li class="part-offer"[\s\S]+?<\/li>/g)].map(([item]) => ({
  seller: strip(item.match(/<small>Vendido por ([\s\S]+?)<\/small>/)[1]),
  price: strip(item.match(/<dt>Producto \(IVA incluido\)<\/dt><dd>([\s\S]+?)<\/dd>/)[1]),
}));

test('fichas: Product solo con ofertas vigentes e iguales a las visibles; sin oferta, WebPage', () => {
  const duplicated = duplicatedTitleIds(realProducts);
  const seen = {una: 0, varias: 0, sinOferta: 0, conFoto: 0, sinFoto: 0};
  for (const part of realProducts) {
    const html = partPage(part, '3.23', {disambiguate: duplicated.has(part.id), prices: publishedPrices, now: pricesNow});
    const ld = parseLd(html);
    const [item, breadcrumb] = ld;
    const {ranked, unranked} = pricesFor(part, publishedPrices, pricesNow);
    const count = ranked.length + unranked.length;
    assert.deepEqual(ld.map((entry) => entry['@type']), [count ? 'Product' : 'WebPage', 'BreadcrumbList'], part.id);
    assert.equal(item.name, h1(html), part.id + ': name = h1');
    assert.equal(item.url, site + partPath(part), part.id + ': url canónica');
    assert.equal(item.description, part.summary, part.id + ': description = resumen');
    assert.equal(strip(html.match(/<p class="static-summary">([\s\S]+?)<\/p>/)[1]),
      item.description, part.id + ': descripción visible');
    const icecat = part.image?.src;
    assert.ok(html.includes('Referencia del fabricante: '), part.id + ': referencia visible');
    const raw = JSON.stringify(ld);
    assert.ok(!/"review"|aggregateRating|amazon/i.test(raw), part.id + ': sin reseñas ni Amazon');
    assert.ok(!/tradedoubler|propelbon|vteximg|mmsrg|neobyte\.es/.test(raw), part.id + ': sin enlaces de afiliado ni fotos de tienda');
    if (count) {
      seen[count > 1 ? 'varias' : 'una']++;
      seen[icecat ? 'conFoto' : 'sinFoto']++;
      assert.equal(item['@id'], item.url + '#product', part.id + ': @id');
      assert.equal(item.brand.name, part.brand, part.id + ': brand');
      assert.equal(item.mpn, part.reference, part.id + ': mpn = referencia visible');
      // GTIN: solo si hay EAN, con el tipo según longitud y dígito de control válido.
      if (part.ean) {
        const key = part.ean.length === 13 ? 'gtin13' : 'gtin12';
        assert.equal(item[key], part.ean, part.id + ': ' + key);
        assert.ok(gtinChecksumOk(part.ean), part.id + ': dígito de control GTIN');
        assert.ok(html.includes(part.ean), part.id + ': EAN visible en la ficha');
      } else {
        assert.equal(item.gtin13 ?? item.gtin12, undefined, part.id + ': sin GTIN sin EAN');
      }
      // Solo la foto de Icecat: las de tienda no están autorizadas para esto.
      assert.equal(item.image, icecat, part.id + ': imagen coherente (solo Icecat)');
      const {offers} = item;
      assert.equal(offers['@type'], 'AggregateOffer', part.id);
      assert.equal(offers.priceCurrency, 'EUR', part.id);
      assert.equal(offers.offerCount, count, part.id + ': número de tiendas');
      assert.equal(offers.url, item.url, part.id + ': oferta en la ficha');
      const amounts = offers.offers.map((offer) => Number(offer.price));
      assert.ok(amounts.every((amount) => amount > 0), part.id + ': precios positivos');
      assert.equal(Number(offers.lowPrice), Math.min(...amounts), part.id + ': lowPrice');
      assert.equal(Number(offers.highPrice), Math.max(...amounts), part.id + ': highPrice');
      assert.deepEqual(offers.offers.map((offer) => ({seller: offer.seller.name, price: strip(eur.format(offer.price))})),
        visibleOffers(html), part.id + ': tiendas y precios = «Comparar precios»');
      assert.ok(html.match(/<title>([^<]+)<\/title>/)[1].includes('— ' + eur.format(offers.lowPrice) + ' en '),
        part.id + ': lowPrice = precio del título');
      for (const offer of offers.offers) {
        assert.match(offer.price, /^\d+\.\d\d$/, part.id + ': precio con punto decimal');
        assert.equal(offer.availability, 'https://schema.org/InStock', part.id);
        assert.equal(offer.url, item.url, part.id);
      }
    } else {
      seen.sinOferta++;
      assert.ok(!/"Product"|"offers"|"price"/.test(raw), part.id + ': sin Product ni precio');
      assert.equal(item.primaryImageOfPage?.url, icecat, part.id + ': imagen (solo Icecat)');
    }
    const crumbs = breadcrumb.itemListElement;
    assert.deepEqual(crumbs.map((entry) => entry.position), [1, 2, 3], part.id + ': posiciones');
    assert.equal(crumbs[0].name, 'Inicio', part.id + ': miga inicial');
    assert.equal(crumbs.at(-1).name, item.name, part.id + ': última miga = name');
    assert.equal(crumbs.at(-1).item, item.url, part.id + ': última miga = url');
    assertAbsoluteUrls(ld, part.id);
  }
  for (const [kind, total] of Object.entries(seen)) assert.ok(total > 0, 'caso cubierto: ' + kind);
});

test('una oferta caducada deja la ficha sin Product; sin envío confirmado, el precio es el del producto', () => {
  const part = realProducts.find((item) => item.image?.src && item.ean);
  const row = {
    productId: part.id, brand: part.brand, reference: part.reference, zone: 'ES-PENINSULA',
    merchantId: 'pcbox', merchant: 'PCBox', seller: 'PC<Box>', currency: 'EUR', priceCents: 17491, shippingCents: null,
    vatIncluded: true, stock: 'in-stock', condition: 'new', url: 'https://example.test/a',
    observedAt: '2026-12-22T00:00:00.000Z', expiresAt: '2026-12-23T12:00:00.000Z',
  };
  const typeAt = (at, prices = [row]) => parseLd(partPage(part, '3.23', {prices, now: Date.parse(at)}))[0];
  const live = typeAt('2026-12-23T11:59:59.000Z');
  assert.equal(live.offers.lowPrice, '174.91');
  assert.equal(live.offers.offers[0].seller.name, 'PC<Box>', 'el valor se escapa y se recupera igual');
  assert.equal(typeAt('2026-12-23T12:00:00.000Z')['@type'], 'WebPage', 'caducada');
  assert.equal(typeAt('2026-12-23T11:00:00.000Z', [{...row, stock: 'unknown'}])['@type'], 'WebPage', 'sin stock declarado');
  // El envío nunca se suma al precio del producto.
  assert.equal(typeAt('2026-12-23T11:00:00.000Z', [{...row, shippingCents: 590}]).offers.lowPrice, '174.91');
});

test('migas en comparativas, privacidad e índices: terminan en la URL canónica', () => {
  const pages = [
    guidesIndexPage('3.23'), comparisonsIndexPage('3.23'), privacyPage('3.23'),
    ...gpuComparisons.map((comparison) => comparisonPage(comparison, realProducts, '3.23')),
    ...categoryPages.map(([type]) => categoryPage(type, realProducts.filter((part) => part.type === type), '3.23')),
  ];
  for (const html of pages) {
    const canonical = html.match(/<link rel="canonical" href="([^"]+)">/)[1];
    const crumbs = parseLd(html).find((item) => item['@type'] === 'BreadcrumbList')?.itemListElement;
    assert.equal(crumbs?.at(-1).item, canonical, canonical + ': última miga = canónica');
    assert.equal(crumbs[0].item, site + '/', canonical + ': empieza en Inicio');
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
    ...resolutionGuides.map((guide) => [guide, resolutionGuidePage(guide, realProducts, '3.23'), new Set(guide.builds.flatMap((b) => b.parts.map(([id]) => id))).size]),
    ...usageGuides.map((guide) => [guide, usageGuidePage(guide, realProducts, '3.23'), new Set(guide.builds.flatMap((b) => b.parts.map(([id]) => id))).size]),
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
    assert.equal(article.image, 'https://piezaclavepc.es/og-piezaclave.png', guide.slug + ': image = og:image de marca');
    assert.ok(html.includes('property="og:image" content="' + article.image + '"'), guide.slug + ': image visible en og:image');
    assert.equal(article.isPartOf['@id'], 'https://piezaclavepc.es/#website', guide.slug + ': isPartOf WebSite');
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
  const visible = [...html.matchAll(/<li><a href="(\/guias\/[^"]+)">(?:<span class="duel-thumbs"[^]*?<\/span>)?<strong>([^<]+)<\/strong>/g)]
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
    1 + categoryPages.length + 1 + budgetGuides.length + valueGuides.length + resolutionGuides.length + usageGuides.length + howToGuides.length + 1 + gpuComparisons.length + 1 + 1 + 5 + realProducts.length,
    'número de URLs: home, categorías, guías, comparativas, privacidad y fichas');
});
