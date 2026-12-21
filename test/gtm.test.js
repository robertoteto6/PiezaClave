import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {applyConsentPreferences, consentChoiceFromCmpValues, consentUpdateFor, consentUpdateForPreferences, googleCmpApplies, nextScrollThreshold, normalizeConsentPrefs, sanitizeAnalyticsParams, trackEvent, trackedClickFor, vitalRating} from '../public/analytics.js';
import {budgetGuides, categoryPage, guidePage, partPage} from '../scripts/generate-static.mjs';
import {realProducts} from '../public/real-catalog.js';

const read = (path) => readFile(new URL('../' + path, import.meta.url), 'utf8');

// Los eventos se reparten entre los módulos estáticos de la app: se recorre el
// grafo de imports para no atar la prueba a un único archivo.
async function appGraph() {
  const seen = new Set();
  const queue = ['app.js'];
  const sources = [];
  while (queue.length) {
    const name = queue.pop();
    if (seen.has(name)) continue;
    seen.add(name);
    // analytics.js tiene sus propios eventos y pruebas; aquí se revisan los
    // que publica la interfaz.
    if (name === 'analytics.js') continue;
    const code = await read('public/' + name);
    sources.push(code);
    for (const match of code.matchAll(/(?:from\s+|import\s+)['"]\.\/([^'"]+\.js)(?:\?[^'"]*)?['"]/g)) {
      queue.push(match[1]);
    }
  }
  return sources.join('\n');
}

test('el consentimiento mapea la elección a los cuatro ámbitos de Consent Mode v2', () => {
  assert.deepEqual(consentUpdateFor('granted'), {
    ad_storage: 'granted', analytics_storage: 'granted',
    ad_user_data: 'granted', ad_personalization: 'granted',
  });
  assert.deepEqual(consentUpdateFor('denied'), {
    ad_storage: 'denied', analytics_storage: 'denied',
    ad_user_data: 'denied', ad_personalization: 'denied',
  });
  // Cualquier otro valor (incluido undefined) se trata como denegado.
  assert.equal(consentUpdateFor(undefined).analytics_storage, 'denied');
});

test('preferencias granulares: medición y publicidad van por separado', () => {
  // Formato actual (JSON) y heredado (cadenas) normalizan igual.
  assert.deepEqual(normalizeConsentPrefs({analytics: true, ads: false}), {analytics: true, ads: false});
  assert.deepEqual(normalizeConsentPrefs('granted'), {analytics: true, ads: true});
  assert.deepEqual(normalizeConsentPrefs('denied'), {analytics: false, ads: false});
  assert.equal(normalizeConsentPrefs(''), null);
  assert.equal(normalizeConsentPrefs(undefined), null);
  // Mapeo a Consent Mode: cada categoría manda sobre sus ámbitos.
  assert.deepEqual(consentUpdateForPreferences({analytics: true, ads: false}), {
    analytics_storage: 'granted', ad_storage: 'denied',
    ad_user_data: 'denied', ad_personalization: 'denied',
  });
  assert.deepEqual(consentUpdateForPreferences({analytics: false, ads: true}), {
    analytics_storage: 'denied', ad_storage: 'granted',
    ad_user_data: 'granted', ad_personalization: 'granted',
  });
  // applyConsentPreferences no rompe sin ventana/localStorage (tests en Node).
  assert.equal(applyConsentPreferences({analytics: true, ads: false}), true);
  assert.deepEqual(sanitizeAnalyticsParams({consent_analytics: true, consent_ads: false, choice: 'custom'}),
    {consent_analytics: true, consent_ads: false, choice: 'custom'});
});

test('coordinación con la CMP de Google: sin doble banner y elección mapeada', async () => {
  // Solo aplica si la API TCF responde y gdprApplies es true.
  assert.equal(googleCmpApplies({gdprApplies: true}, true), true);
  assert.equal(googleCmpApplies({gdprApplies: false}, true), false);
  assert.equal(googleCmpApplies({gdprApplies: true}, false), false);
  assert.equal(googleCmpApplies(null, true), false);
  // Enum oficial de getGoogleConsentModeValues: solo 1 es concedido.
  const granted = {adStoragePurposeConsentStatus: 1, adUserDataPurposeConsentStatus: 1,
    adPersonalizationPurposeConsentStatus: 1, analyticsStoragePurposeConsentStatus: 1};
  assert.deepEqual(consentChoiceFromCmpValues(granted),
    {choice: 'accepted', consent_analytics: true, consent_ads: true});
  assert.deepEqual(consentChoiceFromCmpValues({...granted, analyticsStoragePurposeConsentStatus: 2}),
    {choice: 'custom', consent_analytics: false, consent_ads: true});
  assert.deepEqual(consentChoiceFromCmpValues({adStoragePurposeConsentStatus: 2,
    adUserDataPurposeConsentStatus: 2, adPersonalizationPurposeConsentStatus: 2,
    analyticsStoragePurposeConsentStatus: 4}),
    {choice: 'rejected', consent_analytics: false, consent_ads: false});
  assert.equal(consentChoiceFromCmpValues(undefined).choice, 'rejected');
  // El banner propio espera a la CMP y el pie abre su revocación oficial.
  const analytics = await read('public/analytics.js');
  assert.ok(analytics.includes('CONSENT_API_READY'), 'detección por la API oficial de Google');
  assert.ok(analytics.includes('showRevocationMessage'), 'reapertura vía revocación de Google');
  assert.ok(analytics.includes('if (googleCmpActive) return false;'),
    'el banner propio no pisa las señales de la CMP');
});

test('el registro de errores no incluye mensajes ni trazas', async () => {
  const analytics = await read('public/analytics.js');
  assert.ok(analytics.includes("trackEvent('js_error', {source})"), 'evento js_error solo con la clase de error');
  assert.ok(!analytics.includes('event.message'), 'sin mensajes de error en dataLayer');
  assert.ok(analytics.includes("send('window_error')") && analytics.includes("send('unhandled_rejection')"), 'clases acordadas');
});

test('los parámetros de evento salen de una lista cerrada y acotada', () => {
  assert.deepEqual(sanitizeAnalyticsParams({
    part_type: 'gpu', part_id: 'msi-5080-gaming-trio-oc', pieces_count: 8, has_filters: true,
    // Nada de esto puede llegar a GTM: importes, búsqueda libre, nombres ni montaje.
    amountCents: 129900, amount: '1299', search: 'rtx 5080', buildName: 'Mi PC',
    parts: ['a', 'b'], nested: {x: 1},
  }), {part_type: 'gpu', part_id: 'msi-5080-gaming-trio-oc', pieces_count: 8, has_filters: true});
  // Textos con caracteres fuera de lo permitido y números enormes se descartan.
  assert.deepEqual(sanitizeAnalyticsParams({part_id: 'con ñ y €€', pieces_count: 10 ** 9, source: ''}), {});
  assert.deepEqual(sanitizeAnalyticsParams(null), {});
});

test('clics de tienda: un único evento con tienda, pieza, origen y total mostrado', () => {
  const storeLink = {dataset: {
    analyticsEvent: 'store_click', store: 'pcbox', partId: 'msi-5080-gaming-trio-oc',
    partType: 'gpu', origin: 'builder', priceTotalCents: '129999',
  }};
  assert.deepEqual(trackedClickFor(storeLink), {
    event: 'store_click',
    params: {part_id: 'msi-5080-gaming-trio-oc', part_type: 'gpu', store: 'pcbox', origin: 'builder', price_total_cents: 129999},
  });
  // Amazon conserva su evento propio (no se duplica con store_click) y suma tienda/origen.
  const amazon = {dataset: {
    analyticsEvent: 'amazon_click', store: 'amazon', partId: 'ryzen-7600',
    partType: 'cpu', origin: 'part', linkKind: 'direct',
  }};
  assert.deepEqual(trackedClickFor(amazon), {
    event: 'amazon_click',
    params: {part_id: 'ryzen-7600', part_type: 'cpu', link_kind: 'direct', store: 'amazon', origin: 'part'},
  });
  // En páginas estáticas el origen y el slug de guía salen del contexto de página.
  const guideClick = {dataset: {analyticsEvent: 'store_click', store: 'beep', partId: 'x', partType: 'gpu', priceTotalCents: '123456'}};
  assert.deepEqual(trackedClickFor(guideClick, {page_type: 'guide', guide_slug: 'pc-gaming-1000-euros'}), {
    event: 'store_click',
    params: {part_id: 'x', part_type: 'gpu', store: 'beep', origin: 'guide', guide_slug: 'pc-gaming-1000-euros', price_total_cents: 123456},
  });
  assert.equal(trackedClickFor(guideClick, {page_type: 'part'}).params.origin, 'part');
  // Nada fuera de la lista cerrada y ningún precio no entero pasan a dataLayer.
  const dirty = {dataset: {
    analyticsEvent: 'store_click', store: 'pcbox', partId: 'x', partType: 'gpu',
    origin: 'builder', priceTotalCents: '12.5', email: 'a@b.c',
  }};
  assert.deepEqual(trackedClickFor(dirty).params, {part_id: 'x', part_type: 'gpu', store: 'pcbox', origin: 'builder'});
  assert.equal(trackedClickFor({dataset: {}}), null);
});

test('las valoraciones de Web Vitals siguen los umbrales oficiales', () => {
  assert.equal(vitalRating('lcp', 2500), 'good');
  assert.equal(vitalRating('lcp', 2501), 'needs-improvement');
  assert.equal(vitalRating('lcp', 4001), 'poor');
  assert.equal(vitalRating('inp', 200), 'good');
  assert.equal(vitalRating('cls', 0.1), 'good');
  assert.equal(vitalRating('cls', 0.26), 'poor');
  assert.equal(vitalRating('desconocida', 1), null);
  assert.equal(vitalRating('lcp', NaN), null);
  // Los parámetros de web_vitals/scroll_depth pasan la lista cerrada.
  assert.deepEqual(sanitizeAnalyticsParams({metric_name: 'lcp', metric_rating: 'good', metric_value: 2100, scroll_percent: 75}),
    {metric_name: 'lcp', metric_rating: 'good', metric_value: 2100, scroll_percent: 75});
});

test('la profundidad de scroll avanza por umbrales sin repetir', () => {
  const reached = new Set();
  assert.equal(nextScrollThreshold(reached, 10), null);
  assert.equal(nextScrollThreshold(reached, 25), 25);
  reached.add(25);
  assert.equal(nextScrollThreshold(reached, 80), 50);
  reached.add(50); reached.add(75);
  assert.equal(nextScrollThreshold(reached, 100), 90);
  reached.add(90);
  assert.equal(nextScrollThreshold(reached, 100), null);
});

test('sin ventana (Node) trackEvent no rompe ni publica nada', () => {
  assert.equal(trackEvent('part_selected', {part_type: 'gpu'}), typeof window === 'undefined' ? false : trackEvent('part_selected', {part_type: 'gpu'}));
  assert.equal(trackEvent('Nombre Inválido'), false);
  assert.equal(trackEvent('x'), false);
});

test('portada y estáticas comparten el mismo contrato de consentimiento', async () => {
  const [home, generator] = await Promise.all([read('public/index.html'), read('scripts/generate-static.mjs')]);
  const consentSnippet = `gtag('consent','default',{ad_storage:pkAds?'granted':'denied',analytics_storage:pkAnalytics?'granted':'denied',ad_user_data:pkAds?'granted':'denied',ad_personalization:pkAds?'granted':'denied',functionality_storage:'granted',security_storage:'granted',wait_for_update:pkPrefs?0:500})`;
  // En EEE/Reino Unido/Suiza manda la CMP certificada de Google: defaults
  // regionales denegados antes que el global, aunque haya elección guardada.
  const regionSnippet = `gtag('consent','default',{ad_storage:'denied',analytics_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',region:['AT','BE','BG','HR','CY','CZ','DK','EE','FI','FR','DE','GR','HU','IE','IT','LV','LT','LU','MT','NL','PL','PT','RO','SK','SI','ES','SE','IS','LI','NO','GB','CH'],wait_for_update:500})`;
  assert.ok(generator.includes("pkPrefs={analytics:true,ads:true}") && generator.includes('JSON.parse(pkRaw)'),
    'los defaults leen el formato granular y el heredado');
  assert.ok(home.includes(consentSnippet), 'portada: snippet de consentimiento');
  assert.ok(generator.includes(consentSnippet), 'estáticas: el mismo snippet (si cambia uno, cambia el otro)');
  for (const [name, source] of [['portada', home], ['generador', generator]]) {
    assert.ok(source.includes(regionSnippet), name + ': defaults regionales EEE/UK/CH denegados');
    assert.ok(source.indexOf(regionSnippet) < source.indexOf(consentSnippet),
      name + ': el default regional va antes que el global');
  }
  for (const [name, source] of [['portada', home], ['generador', generator]]) {
    assert.ok(source.includes('adsbygoogle.js?client=ca-pub-4781312631766864'), name + ': AdSense directo deliberado');
    assert.ok(source.indexOf("gtag('consent','default'") < source.indexOf('adsbygoogle.js'), name + ': consent default antes de AdSense');
    assert.ok(source.includes('id="consent-banner"'), name + ': aviso de consentimiento');
    assert.ok(source.includes('data-consent-choice="granted"') && source.includes('data-consent-choice="denied"'),
      name + ': botones Aceptar/Rechazar');
    assert.ok(source.includes('data-consent-configure') && source.includes('id="consent-config"'),
      name + ': botón Configurar y panel granular');
    assert.ok(source.includes('data-consent-analytics') && source.includes('data-consent-ads') && source.includes('data-consent-save'),
      name + ': casillas de medición/publicidad y guardado');
    assert.ok(source.includes('data-consent-reopen'), name + ': reapertura desde el pie');
  }
  const page = partPage(realProducts.find((p) => p.image?.medium) ?? realProducts[0], '3.24');
  assert.ok(page.includes('<script type="module" src="/analytics.js?v=3.24"></script>'), 'la ficha carga analytics.js');
  assert.ok(page.indexOf("gtag('consent','default'") < page.indexOf('googletagmanager.com/gtm.js'),
    'la ficha también fija el consentimiento antes de GTM');
  // Contexto de página en dataLayer antes de GTM (segmentación en GA4/GTM).
  assert.ok(home.includes("dataLayer.push({page_type:'home',page_path:'/'})"), 'portada: page_type home y page_path limpio');
  assert.ok(home.indexOf("page_type:'home'") < home.indexOf('googletagmanager.com/gtm.js'), 'portada: el contexto precede a GTM');
  const part = realProducts.find((p) => p.image?.medium) ?? realProducts[0];
  assert.ok(page.includes('"page_type":"part"') && page.includes('"part_id":"' + part.id + '"') && page.includes('"part_type":"' + part.type + '"'),
    'ficha: page_type/part_id/part_type');
  assert.ok(page.includes('"page_path":"/') && page.includes('/' + part.id + '/"'), 'ficha: page_path sin query ni hash');
  const category = categoryPage('gpu', realProducts.filter((p) => p.type === 'gpu'), '3.24');
  assert.ok(category.includes('"page_type":"category"') && category.includes('"part_type":"gpu"'), 'categoría: page_type/part_type');
  const guide = guidePage(budgetGuides[0], realProducts, '3.24');
  assert.ok(guide.includes('"page_type":"guide"') && guide.includes('"guide_slug":"' + budgetGuides[0].slug + '"')
    && guide.includes('"page_path":"/guias/' + budgetGuides[0].slug + '/"'), 'guía: page_type/guide_slug/page_path');
});

test('la app solo publica los eventos acordados y sin datos personales', async () => {
  const app = await appGraph();
  const names = [...app.matchAll(/trackEvent\('([a-z_]+)'/g)].map((m) => m[1]);
  const expected = new Set([
    'part_selected', 'part_removed', 'build_started_empty', 'build_preset_applied',
    'build_saved', 'build_loaded_saved', 'build_exported', 'catalog_no_results', 'catalog_search',
    'gaming_build_applied', 'upgrade_applied', 'benchmark_csv_exported',
    'benchmarks_opened', 'upgrade_opened', 'compare_opened', 'part_compared',
  ]);
  for (const name of names) assert.ok(expected.has(name), 'evento no acordado: ' + name);
  for (const name of expected) assert.ok(names.includes(name), 'falta el evento ' + name);
  const trackLines = app.split('\n').filter((line) => line.includes('trackEvent('));
  assert.ok(app.includes('seconds_since_load'), 'la primera pieza incluye el tiempo desde la carga');
  for (const line of trackLines) {
    assert.ok(!line.includes('amount'), 'sin importes en eventos: ' + line.trim());
    assert.ok(!line.includes('search.value'), 'sin texto de búsqueda en eventos: ' + line.trim());
    assert.ok(!line.includes('entry.name'), 'sin nombres de montajes en eventos: ' + line.trim());
  }
});

test('impresión del aviso y navegación por anclas conocidas van a dataLayer', async () => {
  const analytics = await read('public/analytics.js');
  assert.ok(analytics.includes("trackEvent('consent_banner_shown', {source: 'banner'})"), 'denominador del consent rate');
  assert.ok(analytics.includes("trackEvent('hash_navigation', {source: hash})"), 'evento de navegación por ancla');
  assert.ok(analytics.includes("'gaming-cpu'") && analytics.includes("'real-builder'"), 'anclas conocidas cerradas');
  assert.ok(analytics.includes('KNOWN_HASHES.has(hash)'), 'un hash arbitrario nunca se publica');
  assert.ok(analytics.includes("trackEvent('tab_session_start', {source: type})"), 'inicio de sesión con tipo de navegación');
  assert.ok(analytics.includes("sessionStorage.getItem(sessionStorageKey)") && analytics.includes('piezaclave-analytics-session-v1'),
    'tab_session_start solo una vez por sesión de pestaña');
  assert.ok(analytics.includes('window.PiezaClaveAnalytics = Object.freeze('), 'handle de depuración para consola/Preview');
});

test('las fichas marcan los enlaces de tienda con tienda, pieza, origen y total mostrado', async () => {
  const part = realProducts.find((p) => p.ean?.length === 13);
  const now = Date.parse('2026-12-18T16:00:00.000Z');
  const prices = [{
    productId: part.id, brand: part.brand, reference: part.reference, zone: 'ES-PENINSULA',
    merchantId: 'pcbox', merchant: 'PCBox', seller: 'PCBox', currency: 'EUR',
    priceCents: 129609, shippingCents: 390, vatIncluded: true, stock: 'in-stock', condition: 'new',
    observedAt: '2026-12-18T15:00:00.000Z', expiresAt: '2026-12-19T15:00:00.000Z',
    affiliate: true, priceSource: 'feed', url: 'https://example.test/offer/' + part.id,
    imageUrl: 'https://pcbox.vteximg.com.br/arquivos/ids/123/foto.jpg',
  }];
  const page = partPage(part, '3.46', {prices, now});
  assert.ok(page.includes(`data-analytics-event="store_click" data-store="pcbox" data-part-id="${part.id}" data-part-type="${part.type}" data-origin="part" data-price-total-cents="129999"`),
    'enlace de oferta con tienda, pieza, origen y total con envío');
  assert.ok(page.includes('rel="sponsored noopener noreferrer"'), 'rel sponsored intacto');
  assert.ok(page.includes('data-analytics-event="amazon_click" data-store="amazon" data-part-id="' + part.id + '" data-part-type="' + part.type + '" data-origin="part"'),
    'Amazon conserva amazon_click y añade tienda/origen');
  assert.ok(!page.includes('data-analytics-event="store_click" data-store="amazon"'), 'Amazon no duplica evento');
  // La foto de tienda enlazada a la oferta también lleva el marcado de clic.
  assert.ok(page.includes(`data-analytics-event="store_click" data-store="pcbox" data-part-id="${part.id}" data-part-type="${part.type}" data-origin="part" data-price-total-cents="129999" aria-label="Ver oferta de`),
    'foto de tienda con marcado de clic');
});

test('la app y las páginas cargan una sola vez GTM y analytics, sin eventos duplicados', async () => {
  const home = await read('public/index.html');
  const page = partPage(realProducts.find((p) => p.image?.medium) ?? realProducts[0], '3.46');
  assert.equal((page.match(/googletagmanager\.com\/gtm\.js/g) || []).length, 1, 'un solo snippet de GTM');
  assert.equal((page.match(/\/analytics\.js\?v=/g) || []).length, 1, 'un solo analytics.js');
  assert.equal((home.match(/googletagmanager\.com\/gtm\.js/g) || []).length, 1, 'portada: un solo GTM');
  assert.equal((home.match(/\/analytics\.js/g) || []).length, 1, 'portada: un solo analytics.js');
  const analytics = await read('public/analytics.js');
  assert.ok(analytics.includes("document.addEventListener('click', (event) => {"), 'delegación única de clics');
  assert.ok(analytics.includes('const click = trackedClickFor(element);') && analytics.includes('if (click) trackEvent(click.event, click.params);'),
    'un solo trackEvent por clic');
  const view = await read('public/real-price-view.js');
  assert.ok(view.includes("link.dataset.analyticsEvent = 'store_click'"), 'app: clic de tienda');
  assert.ok(view.includes("link.dataset.origin = dialogOrigin"), 'app: origen del diálogo');
  assert.ok(view.includes('link.dataset.priceTotalCents = String(offer.total)'), 'app: total mostrado');
  const shell = ((await read('public/app.js')) + (await read('public/catalog-cards-view.js'))).replace(/\s+/g, '');
  assert.ok(shell.includes("priceAction(part,'builder')") && shell.includes("priceAction(part,'comparison')"), 'app: orígenes configurador y comparador');
  assert.ok(shell.includes("amazonAction(part,'builder')") && shell.includes("amazonAction(part,'comparison')"), 'app: Amazon con origen');
});

test('los enlaces de Amazon llevan el marcado de evento en la app y en las fichas', async () => {
  const app = await read('public/real-price-view.js');
  const compact = (code) => code.replace(/\s+/g, '');
  assert.ok(compact(app).includes(compact("link.dataset.analyticsEvent='amazon_click'")), 'app: amazon_click');
  assert.ok(compact(app).includes(compact("link.dataset.linkKind=url.includes('/dp/')?'direct':'search'")), 'app: tipo de enlace');
  const withAmazon = realProducts.find((p) => p.type === 'cpu');
  const page = partPage(withAmazon, '3.24');
  assert.ok(page.includes('data-analytics-event="amazon_click"'), 'ficha: amazon_click');
  assert.ok(page.includes('data-part-id="' + withAmazon.id + '"'), 'ficha: identificador de la pieza');
  // Ficha oficial: mismo marcado delegado, en la app (4 puntos) y en la ficha.
  const appShell = (await read('public/app.js')) + (await read('public/saved-builds-view.js')) + (await read('public/comparison-view.js')) + (await read('public/catalog-cards-view.js'));
  assert.ok((appShell.match(/officialLink\(/g) || []).length >= 5, 'app: official_click en catálogo, resumen, comparador y guardados');
  assert.ok(page.includes('data-analytics-event="official_click"'), 'ficha: official_click');
  assert.ok(page.includes('data-analytics-event="part_to_builder"'), 'ficha: clic hacia el configurador');
});
