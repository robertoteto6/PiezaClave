import {test} from 'node:test';
import assert from 'node:assert/strict';
import {register} from 'node:module';
import {readFile} from 'node:fs/promises';
import {JSDOM} from 'jsdom';
import {realProducts} from '../public/real-catalog.js';
import {coverExample} from '../public/example-builds.js';

const nowIso = new Date().toISOString();
const expiresIso = new Date(Date.now() + 24 * 3600000).toISOString();
const cpu = realProducts.find((p) => p.id === coverExample.cpu);
const gpu = realProducts.find((p) => p.id === coverExample.gpu);
const ssd = realProducts.find((p) => p.id === coverExample.ssd);

const syntheticPrices = [
  // CPU: PCBox más barato que Beep
  {
    productId: cpu.id, brand: cpu.brand, reference: cpu.reference, zone: 'ES-PENINSULA',
    merchantId: 'pcbox', merchant: 'PCBox', seller: 'PCBox', merchantGroup: 'ticnova',
    currency: 'EUR', priceCents: 18900, shippingCents: 0, vatIncluded: true,
    stock: 'in-stock', condition: 'new', observedAt: nowIso, expiresAt: expiresIso,
    affiliate: true, priceSource: 'feed',
    url: 'https://pdt.tradedoubler.com/click?a(1000000)p(341632)product(50247-cpu1)ttid(3)url(https%3A%2F%2Fwww.pcbox.com%2Fproduct%2Fcpu1)'
  },
  {
    productId: cpu.id, brand: cpu.brand, reference: cpu.reference, zone: 'ES-PENINSULA',
    merchantId: 'beep', merchant: 'Beep', seller: 'Beep', merchantGroup: 'ticnova',
    currency: 'EUR', priceCents: 19450, shippingCents: 0, vatIncluded: true,
    stock: 'in-stock', condition: 'new', observedAt: nowIso, expiresAt: expiresIso,
    affiliate: true, priceSource: 'feed',
    url: 'https://pdt.tradedoubler.com/click?a(1000000)p(347347)product(51903-cpu1)ttid(3)url(https%3A%2F%2Fwww.beep.es%2Fproduct%2Fcpu1)'
  },
  // GPU: empate PCBox y Beep + futura tercera tienda más cara
  {
    productId: gpu.id, brand: gpu.brand, reference: gpu.reference, zone: 'ES-PENINSULA',
    merchantId: 'pcbox', merchant: 'PCBox', seller: 'PCBox', merchantGroup: 'ticnova',
    currency: 'EUR', priceCents: 31900, shippingCents: 0, vatIncluded: true,
    stock: 'in-stock', condition: 'new', observedAt: nowIso, expiresAt: expiresIso,
    affiliate: true, priceSource: 'feed',
    url: 'https://pdt.tradedoubler.com/click?a(1000000)p(341632)product(50247-gpu1)ttid(3)url(https%3A%2F%2Fwww.pcbox.com%2Fproduct%2Fgpu1)'
  },
  {
    productId: gpu.id, brand: gpu.brand, reference: gpu.reference, zone: 'ES-PENINSULA',
    merchantId: 'beep', merchant: 'Beep', seller: 'Beep', merchantGroup: 'ticnova',
    currency: 'EUR', priceCents: 31900, shippingCents: 0, vatIncluded: true,
    stock: 'in-stock', condition: 'new', observedAt: nowIso, expiresAt: expiresIso,
    affiliate: true, priceSource: 'feed',
    url: 'https://pdt.tradedoubler.com/click?a(1000000)p(347347)product(51903-gpu1)ttid(3)url(https%3A%2F%2Fwww.beep.es%2Fproduct%2Fgpu1)'
  },
  {
    productId: gpu.id, brand: gpu.brand, reference: gpu.reference, zone: 'ES-PENINSULA',
    merchantId: 'futura-tienda', merchant: 'Futura Tienda', seller: 'Futura Tienda',
    currency: 'EUR', priceCents: 32500, shippingCents: 395, vatIncluded: true,
    stock: 'in-stock', condition: 'new', observedAt: nowIso, expiresAt: expiresIso,
    affiliate: false, priceSource: 'feed',
    url: 'https://tienda-futura.es/producto/gpu1'
  },
  // SSD: solo PCBox con envío 3,90 €
  {
    productId: ssd.id, brand: ssd.brand, reference: ssd.reference, zone: 'ES-PENINSULA',
    merchantId: 'pcbox', merchant: 'PCBox', seller: 'PCBox', merchantGroup: 'ticnova',
    currency: 'EUR', priceCents: 4600, shippingCents: 390, vatIncluded: true,
    stock: 'in-stock', condition: 'new', observedAt: nowIso, expiresAt: expiresIso,
    affiliate: true, priceSource: 'feed',
    url: 'https://pdt.tradedoubler.com/click?a(1000000)p(341632)product(50247-ssd1)ttid(3)url(https%3A%2F%2Fwww.pcbox.com%2Fproduct%2Fssd1)'
  }
];

const loaderSource = `
export async function load(url, context, nextLoad) {
  if (/\\/public\\/price-data\\.js(?:\\?.*)?$/.test(url)) {
    return {
      format: 'module',
      shortCircuit: true,
      source: 'export const publishedPrices = Object.freeze(' + ${JSON.stringify(JSON.stringify(syntheticPrices))} + ');'
    };
  }
  return nextLoad(url, context);
}
`;
register('data:text/javascript,' + encodeURIComponent(loaderSource), import.meta.url);

const markup = await readFile(new URL('../public/index.html', import.meta.url), 'utf8');

test('la interfaz muestra precios de PCBox, compara con Beep y futuras tiendas y marca afiliados', async (t) => {
  const dom = new JSDOM(markup, {url: 'https://piezaclavepc.es/'});
  dom.window.dataLayer = [];
  const names = ['window', 'document', 'location', 'history', 'navigator', 'localStorage', 'confirm'];
  const old = Object.fromEntries(names.map((key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  for (const key of names) Object.defineProperty(globalThis, key, {
    configurable: true, value: key === 'confirm' ? () => true : dom.window[key]
  });
  const DialogProto = dom.window.HTMLDialogElement.prototype;
  DialogProto.showModal ??= function () { this.setAttribute('open', ''); };
  DialogProto.close ??= function () { this.removeAttribute('open'); };
  t.after(() => {
    for (const key of names) if (old[key]) Object.defineProperty(globalThis, key, old[key]); else delete globalThis[key];
    dom.window.close();
  });

  await import('../public/app.js?ui-price-test');
  const pkg = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));
  const m = pkg.version.match(/^(\d+)\.(\d{1,2})\.0$/);
  const release = m[1] + '.' + m[2].padStart(2, '0');
  const {loadPublishedPrices} = await import('../public/price-view.js?v=' + release);
  await loadPublishedPrices();
  // La app pinta los precios tras su propia carga: se espera a verlos, no un turno fijo.
  for (let i = 0; i < 200 && document.querySelector('#real-slot-cpu .real-slot-price')?.hidden !== false; i++)
    await new Promise((resolve) => setTimeout(resolve, 10));

  // 1. Casillas del montaje («Piezas de mi PC») muestran el mejor precio y tienda.
  const cpuSlotPrice = document.querySelector('#real-slot-cpu .real-slot-price');
  assert.equal(cpuSlotPrice.hidden, false);
  assert.match(cpuSlotPrice.textContent, /189,00\s*€ · PCBox \(\+1\)/);
  const ssdSlotPrice = document.querySelector('#real-slot-ssd .real-slot-price');
  assert.equal(ssdSlotPrice.hidden, false);
  assert.match(ssdSlotPrice.textContent, /46,00\s*€ · PCBox/);
  const ramSlotPrice = document.querySelector('#real-slot-ram .real-slot-price');
  assert.equal(ramSlotPrice.hidden, false);
  assert.equal(ramSlotPrice.textContent, 'Sin oferta ahora', 'la casilla dice qué pieza falta en el total');

  // 2. Subtotal del montaje suma las 3 piezas con oferta vigente (189,00 + 319,00 + 49,90 = 557,90 €).
  const buildPrice = document.querySelector('#real-build-price').textContent;
  assert.match(buildPrice, /^Subtotal: 557,90\s*€ 5 piezas sin precio · Envío 3,90\s*€$/);
  assert.match(document.querySelector('#real-price-detail').textContent, /^Con precio: 3\. Sin oferta: 5\. .*un envío por tienda.*$/);

  // 3. Resumen del montaje muestra texto rico por pieza y diálogo PCBox vs Beep.
  const summaryRows = [...document.querySelectorAll('#real-summary .real-summary-row')];
  const cpuRow = summaryRows.find((row) => row.textContent.includes(cpu.reference));
  assert.match(cpuRow.querySelector('.real-price-state').textContent, /189,00\s*€ en PCBox \(envío gratis\) · Comparar 2 tiendas/);
  const cpuPriceBtn = cpuRow.querySelector('.real-price-action');
  assert.equal(cpuPriceBtn.textContent, 'Comparar precios');
  assert.match(cpuPriceBtn.getAttribute('aria-label'), /\(2 tiendas\)$/);

  cpuPriceBtn.click();
  const dialog = document.querySelector('#real-price-dialog');
  assert.equal(dialog.hasAttribute('open'), true);
  const openEvents = (dom.window.dataLayer || []).filter((e) => e?.event === 'price_compare_opened');
  assert.deepEqual(openEvents, [{event: 'price_compare_opened', part_id: cpu.id, part_type: cpu.type, origin: 'builder'}]);
  document.querySelector('#real-price-close').click();
  assert.equal(dialog.hasAttribute('open'), false, 'cerrar el diálogo sin form submit');
  cpuPriceBtn.click();
  assert.equal(dialog.hasAttribute('open'), true);
  assert.match(document.querySelector('#real-price-message').textContent, /Menor coste total en PCBox/);
  assert.doesNotMatch(document.querySelector('#real-price-message').textContent, /Ticnova/);
  const offers = [...document.querySelectorAll('#real-price-offers .real-price-offer')];
  assert.equal(offers.length, 2);
  assert.equal(offers[0].dataset.best, 'true');
  assert.match(offers[0].textContent, /PCBox/);
  assert.match(offers[0].textContent, /Menor total/);
  assert.match(offers[0].textContent, /Feed de tienda/);
  assert.match(offers[0].textContent, /Enlace de afiliado/);
  const pcboxLink = offers[0].querySelector('a.real-price-offer-link');
  assert.equal(pcboxLink.getAttribute('rel'), 'sponsored noopener noreferrer');
  assert.match(pcboxLink.getAttribute('aria-label'), /Ver oferta en PCBox, enlace de afiliado/);
  assert.match(offers[1].textContent, /Beep/);
  assert.match(offers[1].textContent, /\+5,50\s*€/);
  assert.match(offers[0].textContent, /Vendido por PCBox/);
  assert.match(offers[1].textContent, /Vendido por Beep/);
  assert.doesNotMatch(dialog.textContent, /Ticnova/);
  const amazonBox = document.querySelector('#real-price-amazon');
  assert.equal(amazonBox.hidden, true, 'con ofertas verificadas el diálogo compara solo ofertas verificadas');

  // 3b. Pieza sin ofertas verificadas: lista vacía, pero Amazon sigue accesible por separado.
  const ramRow = summaryRows.find((row) => row.querySelector('.real-summary-category')?.textContent === 'Memoria RAM');
  ramRow.querySelector('.real-price-action').click();
  assert.equal(document.querySelector('#real-price-offers').hidden, true);
  assert.equal(amazonBox.hidden, false);
  assert.match(amazonBox.textContent, /Sin precio ni stock verificados · Enlace de afiliado/);
  const dialogAmazonLink = amazonBox.querySelector('a.real-amazon-action');
  assert.ok(dialogAmazonLink, 'Amazon disponible sin ofertas de feed');
  assert.equal(dialogAmazonLink.getAttribute('rel'), 'sponsored noopener noreferrer');
  assert.match(dialogAmazonLink.href, /^https:\/\/www\.amazon\.es\/.+tag=piezaclave-21$/);
  assert.equal(document.querySelector('#real-affiliate-note').hidden, false);

  // 4. GPU con empate PCBox/Beep y tercera tienda futura.
  const gpuRow = summaryRows.find((row) => row.textContent.includes(gpu.reference));
  assert.match(gpuRow.querySelector('.real-price-state').textContent, /319,00\s*€ en Beep y PCBox \(envío gratis\) · Comparar 3 tiendas/);
  gpuRow.querySelector('.real-price-action').click();
  const gpuOffers = [...document.querySelectorAll('#real-price-offers .real-price-offer')];
  assert.equal(gpuOffers.length, 3);
  assert.equal(gpuOffers[0].dataset.best, 'true');
  assert.equal(gpuOffers[1].dataset.best, 'true');
  assert.equal(gpuOffers[2].dataset.best, undefined);
  assert.match(gpuOffers[2].textContent, /Futura Tienda/);
  assert.match(gpuOffers[2].textContent, /\+9,95\s*€/);
  assert.equal(gpuOffers[2].querySelector('a.real-price-offer-link').getAttribute('rel'), 'noopener noreferrer');

  // 5. Tarjeta del catálogo refleja el mejor precio y tienda al buscar la CPU.
  const search = document.querySelector('#real-search');
  search.value = cpu.reference;
  search.dispatchEvent(new dom.window.Event('input', {bubbles: true}));
  const cpuCard = [...document.querySelectorAll('#real-parts .real-card')]
    .find((card) => card.dataset.reference === cpu.reference);
  assert.ok(cpuCard, 'tarjeta de CPU encontrada');
  assert.match(cpuCard.querySelector('.real-price-state').textContent, /189,00\s*€ en PCBox \(envío gratis\) · Comparar 2 tiendas/);
  assert.equal(cpuCard.querySelector('.real-price-state').dataset.priceState, 'compared');
  assert.equal(cpuCard.querySelector('.real-price-action').textContent, 'Comparar precios');
  assert.match(cpuCard.querySelector('.real-price-action').getAttribute('aria-label'), /\(2 tiendas\)$/);

  // 6. Aviso de afiliación en el pie cubre Amazon EU y TradeDoubler (PCBox y Beep).
  const disclosure = document.querySelector('footer .affiliate-disclosure').textContent;
  assert.match(disclosure, /Programa de Afiliados de Amazon EU/);
  assert.match(disclosure, /TradeDoubler \(PCBox, Beep y MediaMarkt\)/);
  assert.match(disclosure, /Propelbon \(Neobyte\)/);

  // 7. Lista de compra: mejor oferta por pieza, total parcial y piezas sin oferta aparte.
  document.querySelector('#shopping-open').click();
  const list = document.querySelector('#shopping-list');
  assert.ok(list.classList.contains('dc-modal-open'));
  const deadline = Date.now() + 3000;
  while (!list.querySelector('.shopping-item') && Date.now() < deadline) await new Promise((resolve) => setTimeout(resolve, 10));
  const item = (slot) => list.querySelector('.shopping-item[data-slot="' + slot + '"]');
  assert.equal(list.querySelectorAll('.shopping-item').length, 8);
  assert.match(list.querySelector('.shopping-summary').textContent, /Total parcial557,90\s*€No incluye: 5 piezas sin oferta\./);
  const cpuLink = item('cpu').querySelector('a.real-price-offer-link');
  assert.equal(cpuLink.textContent, 'Comprar');
  assert.equal(cpuLink.rel, 'sponsored noopener noreferrer');
  assert.equal(cpuLink.dataset.origin, 'shopping_list');
  assert.match(cpuLink.getAttribute('aria-label'), /Ver oferta en PCBox, enlace de afiliado/);
  const group = item('cpu').closest('.shopping-group');
  assert.equal(group.querySelector('h3').textContent, 'PCBox');
  assert.match(group.textContent, /Enlaces de afiliado/);
  assert.ok(item('cpu').querySelector('.real-price-action'), 'compara cuando hay varias tiendas');
  assert.equal(item('ssd').querySelector('.real-price-action'), null, 'con una sola tienda no ofrece comparar');
  assert.match(item('ram').closest('.shopping-group').textContent, /^Sin oferta ahoraNo están en el total/);
  assert.ok(item('ram').querySelector('a.real-amazon-action'));
  [...item('ram').querySelectorAll('button')].find((b) => b.textContent === 'Ver alternativas').click();
  assert.equal(list.classList.contains('dc-modal-open'), false);
  assert.equal(document.querySelector('#real-quick-filter-label').textContent, 'Memoria RAM');
  assert.equal(document.querySelector('#real-quick-search-results').hidden, false, 'el buscador queda abierto');
});
