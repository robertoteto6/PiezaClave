import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {JSDOM} from 'jsdom';
import {applyConsentPreferences, consentChoiceFromCmpValues, consentUpdateFor, consentUpdateForPreferences, googleCmpApplies, googleCmpReadyForUi, nextScrollThreshold, normalizeConsentPrefs, sanitizeAnalyticsParams, sanitizeUtms, trackEvent, trackedClickFor, utmStorageKey, vitalRating} from '../public/analytics.js';
import {budgetGuides, categoryPage, comparisonsIndexPage, guidePage, partPage, privacyPage} from '../scripts/generate-static.mjs';
import {realProducts} from '../public/real-catalog.js';

const read = (path) => readFile(new URL('../' + path, import.meta.url), 'utf8');

// Los eventos se reparten entre los módulos estáticos de la app: se recorre el
// grafo de imports para no atar la prueba a un único archivo.
async function appGraph() {
  const seen = new Set();
  // Los ejemplos y el presupuesto libre se cargan aparte.
  const queue = ['app.js', 'presets-view.js', 'budget-start-view.js'];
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
  assert.ok(analytics.includes('CONSENT_MODE_DATA_READY'), 'relee la decisión cuando la CMP publica sus datos');
  // Si gdprApplies es true pero la CMP no mostró UI ni guarda tcString, no se
  // oculta el aviso propio (bloqueo detectado en producción el 2026-12-21).
  assert.equal(googleCmpReadyForUi({gdprApplies: true, eventStatus: 'tcloaded', tcString: ''}, true), false);
  assert.equal(googleCmpReadyForUi({gdprApplies: true, eventStatus: 'cmpuishown'}, true), true);
  assert.equal(googleCmpReadyForUi({gdprApplies: true, eventStatus: 'useractioncomplete'}, true), true);
  assert.equal(googleCmpReadyForUi({gdprApplies: true, eventStatus: 'tcloaded', tcString: 'CQ123'}, true), true);
  assert.equal(googleCmpReadyForUi({gdprApplies: false, eventStatus: 'cmpuishown'}, true), false);
  // La etiqueta de Google escribe 'tcunavailable' en el objeto compartido si la CMP falla.
  assert.equal(googleCmpReadyForUi({gdprApplies: true, eventStatus: 'tcloaded', tcString: 'tcunavailable'}, true), false);
  assert.deepEqual(consentUpdateForPreferences({analytics: true, ads: true}, {allowAds: false}), {
    analytics_storage: 'granted', ad_storage: 'denied',
    ad_user_data: 'denied', ad_personalization: 'denied',
  });
});

test('EEE sin UI de CMP de Google: desbloquea el aviso propio solo para medición y aclara el botón', async (t) => {
  const home = await read('public/index.html');
  const dom = new JSDOM(home, {url: 'https://piezaclavepc.es/'});
  const keys = ['window', 'document', 'location', 'localStorage', 'sessionStorage', 'setTimeout', 'clearTimeout'];
  const old = Object.fromEntries(keys.map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
  const timers = [];
  const fakeSetTimeout = (fn) => { timers.push(fn); return timers.length; };
  const fakeClearTimeout = (id) => { timers[id - 1] = null; };
  dom.window.dataLayer = [];
  dom.window.gtag = (...args) => dom.window.dataLayer.push(args);
  dom.window.googlefc = {callbackQueue: []};
  dom.window.__tcfapi = (cmd, _v, cb) => {
    if (cmd === 'addEventListener') cb({gdprApplies: true, eventStatus: 'tcloaded', tcString: ''}, true);
  };
  const globals = {
    window: dom.window, document: dom.window.document, location: dom.window.location,
    localStorage: dom.window.localStorage, sessionStorage: dom.window.sessionStorage,
    setTimeout: fakeSetTimeout, clearTimeout: fakeClearTimeout,
  };
  for (const [k, v] of Object.entries(globals)) Object.defineProperty(globalThis, k, {configurable: true, value: v});
  t.after(() => {
    for (const k of keys) if (old[k]) Object.defineProperty(globalThis, k, old[k]); else delete globalThis[k];
    dom.window.close();
  });
  const mod = await import('../public/analytics.js?eea-no-cmp=' + Date.now());
  mod.initConsentBanner();
  for (const item of dom.window.googlefc.callbackQueue) item?.CONSENT_API_READY?.();
  const banner = dom.window.document.getElementById('consent-banner');
  const acceptBtn = dom.window.document.querySelector('[data-consent-choice="granted"]');
  const adsBox = dom.window.document.querySelector('[data-consent-ads]');
  assert.equal(banner.hidden, true, 'sigue esperando durante el temporizador');
  for (const fn of timers) fn?.();
  assert.equal(banner.hidden, false, 'sin UI ni tcString el aviso propio se muestra para no bloquear');
  assert.equal(acceptBtn.textContent, 'Aceptar medición', 'no promete aceptar todo en EEE sin CMP');
  assert.equal(adsBox.disabled, true, 'casilla de publicidad deshabilitada sin CMP');
  assert.match(banner.querySelector('p').textContent, /cookies para medir cómo se usa la web\?/);
  // Primera visita: tab_session_start y consent_banner_shown están
  // encolados, no emitidos con analytics_storage denegado (GTM los
  // descartaría y no llegarían a GA4).
  for (const name of ['tab_session_start', 'consent_banner_shown']) {
    assert.equal(dom.window.dataLayer.some((e) => e?.event === name), false, name + ' encolado antes de elegir');
  }
  assert.equal(dom.window.sessionStorage.getItem('piezaclave-analytics-session-v1'), null,
    'la sesión no se marca hasta emitir tab_session_start: si no, se perdería al aceptar en otra página');
  acceptBtn.click();
  assert.equal(dom.window.sessionStorage.getItem('piezaclave-analytics-session-v1'), '1');
  assert.equal(dom.window.dataLayer.some((e) => e?.event === 'page_view'), false,
    'sin page_view propio: la etiqueta de Google ya lo envía y GA4 lo reprocesa al aceptar');
  for (const name of ['tab_session_start', 'consent_banner_shown']) {
    assert.equal(dom.window.dataLayer.filter((e) => e?.event === name).length, 1, name + ' emitido una vez al aceptar medición');
  }
  const flushedOrder = dom.window.dataLayer.filter((e) => e?.event).map((e) => e.event);
  assert.ok(flushedOrder.indexOf('tab_session_start') < flushedOrder.indexOf('consent_choice'),
    'eventos encolados antes que consent_choice');
  const updates = dom.window.dataLayer.filter((e) => Array.isArray(e) && e[0] === 'consent' && e[1] === 'update');
  assert.equal(updates.length, 1);
  assert.deepEqual(updates[0][2], {
    analytics_storage: 'granted', ad_storage: 'denied',
    ad_user_data: 'denied', ad_personalization: 'denied',
  }, 'sin TCF concede solo analítica, nunca publicidad');
  assert.deepEqual(JSON.parse(dom.window.localStorage.getItem('piezaclave-consent-v1')), {analytics: true, ads: false});
  const choice = dom.window.dataLayer.find((e) => e?.event === 'consent_choice');
  assert.deepEqual(choice, {event: 'consent_choice', choice: 'custom', consent_analytics: true, consent_ads: false});
  // Reapertura manual funciona sin quedarse muerta y reaplicar la elección
  // no duplica los eventos de carga ya emitidos.
  dom.window.document.querySelector('[data-consent-reopen]').click();
  assert.equal(banner.hidden, false, 'Privacidad y cookies reabre el aviso propio');
  acceptBtn.click();
  for (const name of ['tab_session_start', 'consent_banner_shown']) {
    assert.equal(dom.window.dataLayer.filter((e) => e?.event === name).length, 1, name + ' sin duplicar al reaplicar');
  }
});

test('elección guardada ads:true nunca concede publicidad en EEE ni antes de TCF', async (t) => {
  const home = await read('public/index.html');
  const keys = ['window', 'document', 'location', 'localStorage', 'sessionStorage', 'setTimeout', 'clearTimeout'];
  const old = Object.fromEntries(keys.map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
  t.after(() => {
    for (const k of keys) if (old[k]) Object.defineProperty(globalThis, k, old[k]); else delete globalThis[k];
  });
  for (const [label, storedValue, tcfResponse] of [
    ['EEE sin CMP con JSON ads:true', JSON.stringify({analytics: true, ads: true}), {gdprApplies: true, eventStatus: 'tcloaded', tcString: ''}],
    ['TCF sin respuesta con granted heredado', 'granted', null],
  ]) {
    const dom = new JSDOM(home, {url: 'https://piezaclavepc.es/'});
    const timers = [];
    dom.window.localStorage.setItem('piezaclave-consent-v1', storedValue);
    dom.window.dataLayer = [];
    dom.window.gtag = (...args) => dom.window.dataLayer.push(args);
    dom.window.googlefc = {callbackQueue: []};
    if (tcfResponse) {
      dom.window.__tcfapi = (cmd, _v, cb) => { if (cmd === 'addEventListener') cb(tcfResponse, true); };
    }
    const globals = {
      window: dom.window, document: dom.window.document, location: dom.window.location,
      localStorage: dom.window.localStorage, sessionStorage: dom.window.sessionStorage,
      setTimeout: (fn) => { timers.push(fn); return timers.length; },
      clearTimeout: (id) => { timers[id - 1] = null; },
    };
    for (const [k, v] of Object.entries(globals)) Object.defineProperty(globalThis, k, {configurable: true, value: v});
    const mod = await import('../public/analytics.js?stored-ads-' + Math.random());
    mod.initConsentBanner();
    for (const item of dom.window.googlefc.callbackQueue) item?.CONSENT_API_READY?.();
    for (const fn of timers) fn?.();
    const updates = dom.window.dataLayer.filter((e) => Array.isArray(e) && e[0] === 'consent' && e[1] === 'update');
    assert.equal(updates.length, 1, label);
    assert.deepEqual(updates[0][2], {
      analytics_storage: 'granted', ad_storage: 'denied',
      ad_user_data: 'denied', ad_personalization: 'denied',
    }, label);
    assert.equal(dom.window.localStorage.getItem('piezaclave-consent-v1'), storedValue, label + ': no sobreescribe elección guardada');
    dom.window.close();
  }
  // Fuera de EEE confirmado (gdprApplies: false), ads:true sí se concede y el botón vuelve a "Aceptar todo".
  const domNonEea = new JSDOM(home, {url: 'https://piezaclavepc.es/'});
  const timers = [];
  domNonEea.window.localStorage.setItem('piezaclave-consent-v1', JSON.stringify({analytics: true, ads: true}));
  domNonEea.window.dataLayer = [];
  domNonEea.window.gtag = (...args) => domNonEea.window.dataLayer.push(args);
  domNonEea.window.googlefc = {callbackQueue: []};
  domNonEea.window.__tcfapi = (cmd, _v, cb) => { if (cmd === 'addEventListener') cb({gdprApplies: false}, true); };
  for (const [k, v] of Object.entries({
    window: domNonEea.window, document: domNonEea.window.document, location: domNonEea.window.location,
    localStorage: domNonEea.window.localStorage, sessionStorage: domNonEea.window.sessionStorage,
    setTimeout: (fn) => { timers.push(fn); return timers.length; },
    clearTimeout: (id) => { timers[id - 1] = null; },
  })) Object.defineProperty(globalThis, k, {configurable: true, value: v});
  const modNonEea = await import('../public/analytics.js?non-eea-' + Date.now());
  modNonEea.initConsentBanner();
  for (const item of domNonEea.window.googlefc.callbackQueue) item?.CONSENT_API_READY?.();
  const nonEeaUpdates = domNonEea.window.dataLayer.filter((e) => Array.isArray(e) && e[0] === 'consent' && e[1] === 'update');
  assert.deepEqual(nonEeaUpdates[0][2], {
    analytics_storage: 'granted', ad_storage: 'granted',
    ad_user_data: 'granted', ad_personalization: 'granted',
  });
  assert.equal(domNonEea.window.document.querySelector('[data-consent-choice="granted"]').textContent, 'Aceptar todo');
  assert.equal(domNonEea.window.document.querySelector('[data-consent-ads]').disabled, false);
  domNonEea.window.close();
});

test('UTM de sesión: se sanean, no se guardan ni publican antes del consentimiento y se borran al rechazar', async (t) => {
  assert.deepEqual(
    sanitizeUtms('?utm_source=newsletter&utm_medium=email&utm_campaign=guia_1000.v2&utm_content=a@b.c&utm_term=https://evil.test&extra=1'),
    {utm_source: 'newsletter', utm_medium: 'email', utm_campaign: 'guia_1000.v2'},
  );
  assert.deepEqual(sanitizeAnalyticsParams({utm_source: '+34600111222', utm_medium: 123, utm_campaign: 'ok-camp'}),
    {utm_campaign: 'ok-camp'});
  const keys = ['window', 'document', 'location', 'localStorage', 'sessionStorage'];
  const old = Object.fromEntries(keys.map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
  const setGlobals = (dom) => {
    for (const k of keys) Object.defineProperty(globalThis, k, {configurable: true, value: dom.window[k]});
  };
  t.after(() => {
    for (const k of keys) if (old[k]) Object.defineProperty(globalThis, k, old[k]); else delete globalThis[k];
  });
  // 1. Antes del consentimiento: nada en sessionStorage, cookie ni dataLayer.
  const dom1 = new JSDOM('<!doctype html><html><body></body></html>', {
    url: 'https://piezaclavepc.es/?utm_source=test_src&utm_medium=test_med&utm_campaign=test_cmp',
  });
  dom1.window.dataLayer = [];
  setGlobals(dom1);
  const mod = await import('../public/analytics.js?utm-test=' + Date.now());
  assert.deepEqual(mod.initSessionUtms(), {});
  assert.equal(dom1.window.sessionStorage.getItem(utmStorageKey), null, 'sin sessionStorage antes de consentir');
  assert.equal(dom1.window.document.cookie, '', 'sin cookies nuevas');
  assert.equal(dom1.window.dataLayer.some((e) => e?.utm_source), false, 'sin UTM en dataLayer antes de consentir');
  // 2. Al conceder medición, se guardan en sessionStorage (sin cookies) y se publican en dataLayer.
  mod.applyConsentPreferences({analytics: true, ads: false});
  const stored = JSON.parse(dom1.window.sessionStorage.getItem(utmStorageKey));
  assert.deepEqual(stored, {utm_source: 'test_src', utm_medium: 'test_med', utm_campaign: 'test_cmp'});
  assert.equal(dom1.window.document.cookie, '', 'sin cookies nuevas tras consentir');
  assert.deepEqual(dom1.window.dataLayer.find((e) => e?.utm_source), stored);
  dom1.window.close();
  // 3. Siguiente navegación sin query: con consentimiento recupera UTM de sessionStorage; al rechazar se borran.
  const dom2 = new JSDOM('<!doctype html><html><body></body></html>', {url: 'https://piezaclavepc.es/procesadores/ryzen-5600/'});
  dom2.window.sessionStorage.setItem(utmStorageKey, JSON.stringify(stored));
  dom2.window.dataLayer = [];
  setGlobals(dom2);
  const mod2 = await import('../public/analytics.js?utm-page2-' + Date.now());
  assert.deepEqual(mod2.initSessionUtms(), {}, 'espera confirmación de consentimiento en la nueva página');
  assert.equal(dom2.window.dataLayer.some((e) => e?.utm_source), false);
  assert.deepEqual(mod2.initSessionUtms({consented: true}), stored);
  assert.deepEqual(dom2.window.dataLayer.find((e) => e?.utm_source), stored);
  mod2.applyConsentPreferences({analytics: false, ads: false});
  assert.equal(dom2.window.sessionStorage.getItem(utmStorageKey), null);
  dom2.window.close();
  // 4. Si el usuario rechaza tras aterrizar con UTM, aceptarlo después no resucita esos UTM rechazados.
  const dom3 = new JSDOM('<!doctype html><html><body></body></html>', {url: 'https://piezaclavepc.es/?utm_source=rejected_src'});
  dom3.window.dataLayer = [];
  setGlobals(dom3);
  const mod3 = await import('../public/analytics.js?utm-reject-' + Date.now());
  mod3.applyConsentPreferences({analytics: false, ads: false});
  mod3.applyConsentPreferences({analytics: true, ads: false});
  assert.equal(dom3.window.sessionStorage.getItem(utmStorageKey), null);
  assert.equal(dom3.window.dataLayer.some((e) => e?.utm_source), false);
  dom3.window.close();
});

test('view_item, select_item, price_compare_opened y auxclick; sin generate_lead ni form_submit espurio', async (t) => {
  const part = realProducts.find((p) => p.image?.medium) ?? realProducts[0];
  const html = partPage(part, '3.47');
  const dom = new JSDOM(html, {url: 'https://piezaclavepc.es/procesadores/' + part.id + '/'});
  const keys = ['window', 'document', 'location', 'localStorage', 'sessionStorage'];
  const old = Object.fromEntries(keys.map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
  for (const k of keys) Object.defineProperty(globalThis, k, {configurable: true, value: dom.window[k]});
  t.after(() => {
    for (const k of keys) if (old[k]) Object.defineProperty(globalThis, k, old[k]); else delete globalThis[k];
    dom.window.close();
  });
  dom.window.dataLayer = [{page_type: 'part', page_path: '/procesadores/' + part.id + '/', part_id: part.id, part_type: part.type}];
  const mod = await import('../public/analytics.js?view-item-test=' + Date.now());
  // Primera visita sin medición concedida: view_item (y
  // tab_session_start) quedan encolados al cargar la ficha, no emitidos con
  // analytics_storage denegado, y se deduplican en la cola.
  assert.equal(mod.initViewItem(), false, 'view_item solo una vez por ficha');
  for (const name of ['tab_session_start', 'view_item']) {
    assert.equal(dom.window.dataLayer.some((e) => e?.event === name), false, name + ' encolado antes del consentimiento');
  }
  // Rechazar no descarta la cola ni emite nada; aceptar después (p. ej.
  // desde «Privacidad y cookies») emite cada evento una sola vez.
  mod.applyConsentPreferences({analytics: false, ads: false});
  assert.equal(dom.window.dataLayer.some((e) => e?.event === 'view_item'), false, 'sin view_item al rechazar');
  mod.applyConsentPreferences({analytics: true, ads: false});
  const viewEvents = dom.window.dataLayer.filter((e) => e?.event === 'view_item');
  assert.deepEqual(viewEvents, [{event: 'view_item', part_id: part.id, part_type: part.type}]);
  assert.equal(dom.window.dataLayer.some((e) => e?.event === 'page_view'), false, 'sin page_view propio');
  assert.equal(dom.window.dataLayer.filter((e) => e?.event === 'tab_session_start').length, 1);
  mod.applyConsentPreferences({analytics: true, ads: false});
  assert.equal(mod.initViewItem(), false, 'view_item no se reemite al reaplicar');
  for (const name of ['tab_session_start', 'view_item']) {
    assert.equal(dom.window.dataLayer.filter((e) => e?.event === name).length, 1, name + ' sin duplicar');
  }
  // auxclick con botón central en enlace de Amazon emite un único amazon_click.
  mod.initTrackedClicks();
  const amazonLink = dom.window.document.querySelector('[data-analytics-event="amazon_click"]');
  amazonLink.dispatchEvent(new dom.window.MouseEvent('auxclick', {button: 1, bubbles: true}));
  const amzEvents = dom.window.dataLayer.filter((e) => e?.event === 'amazon_click');
  assert.equal(amzEvents.length, 1);
  assert.equal(amzEvents[0].store, 'amazon');
  assert.equal(amzEvents[0].origin, 'part');
  // GTM fusiona cada entrada con las anteriores: lo que leería una variable de
  // capa de datos al dispararse cada evento no debe venir del evento anterior.
  dom.window.document.body.insertAdjacentHTML('beforeend', '<a id="tienda" data-analytics-event="store_click" data-store="pcbox" data-part-id="otra" data-part-type="gpu" data-price-total-cents="12345"></a>');
  dom.window.document.getElementById('tienda').click();
  amazonLink.dispatchEvent(new dom.window.MouseEvent('auxclick', {button: 1, bubbles: true}));
  mod.trackEvent('scroll_depth', {scroll_percent: 25});
  const seen = {};
  const merged = {};
  for (const entry of dom.window.dataLayer) {
    Object.assign(merged, entry);
    if (entry.event) seen[entry.event] = {...merged};
  }
  assert.equal(seen.store_click.price_total_cents, 12345);
  assert.equal(seen.amazon_click.price_total_cents, undefined, 'Amazon no hereda el precio de la tienda anterior');
  assert.equal(seen.scroll_depth.store, undefined);
  assert.equal(seen.scroll_depth.part_id, part.id, 'vuelve a la pieza de la página');
  // Páginas índice con page_type explícito.
  assert.ok(comparisonsIndexPage('3.47').includes('"page_type":"comparisons"'), 'comparativas index: page_type');
  assert.ok(privacyPage('3.47').includes('"page_type":"privacy"'), 'privacidad: page_type');
  // select_item marcado en catálogo, buscador rápido y visor de fotos.
  const [cards, quick, photo, priceView, home, analytics] = await Promise.all([
    read('public/catalog-cards-view.js'),
    read('public/quick-search-view.js'),
    read('public/real-photo-view.js'),
    read('public/real-price-view.js'),
    read('public/index.html'),
    read('public/analytics.js'),
  ]);
  assert.ok(cards.includes("link.dataset.analyticsEvent = 'select_item'") && cards.includes("link.dataset.origin = 'catalog'"));
  assert.ok(quick.includes("details.dataset.analyticsEvent = 'select_item'") && quick.includes("details.dataset.origin = 'quick_search'"));
  assert.ok(photo.includes("a.dataset.analyticsEvent = 'select_item'"));
  assert.ok(priceView.includes("trackEvent('price_compare_opened', {part_id: part.id, part_type: part.type, origin})"));
  assert.ok(!home.match(/<dialog[^>]*id="real-price-dialog"[\s\S]*?<form method="dialog">/), 'sin form method=dialog que dispare form_submit');
  assert.ok(home.includes('id="real-price-close"') && priceView.includes("#real-price-close"));
  assert.ok(!analytics.includes('generate_lead') && !cards.includes('generate_lead') && !priceView.includes('generate_lead'));
});

test('con la CMP de Google activa: cola emitida una vez, sin page_view propio y sin perder la elección propia', async (t) => {
  const part = realProducts.find((p) => p.image?.medium) ?? realProducts[0];
  const keys = ['window', 'document', 'location', 'localStorage', 'sessionStorage', 'setTimeout', 'clearTimeout'];
  const old = Object.fromEntries(keys.map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
  t.after(() => {
    for (const k of keys) if (old[k]) Object.defineProperty(globalThis, k, old[k]); else delete globalThis[k];
  });
  for (const [label, stored, status, expectedViews] of [
    ['cadena guardada que concede medición', null, 1, 1],
    ['elección propia posterior a una CMP que deniega', JSON.stringify({analytics: true, ads: false}), 2, 1],
    ['CMP que deniega sin elección propia', null, 2, 0],
  ]) {
    const dom = new JSDOM(partPage(part, '3.49'), {url: 'https://piezaclavepc.es/procesadores/' + part.id + '/'});
    if (stored) dom.window.localStorage.setItem('piezaclave-consent-v1', stored);
    dom.window.dataLayer = [{page_type: 'part', part_id: part.id, part_type: part.type}];
    dom.window.googlefc = {callbackQueue: [], getGoogleConsentModeValues: () => ({analyticsStoragePurposeConsentStatus: status})};
    dom.window.__tcfapi = (cmd, _v, cb) => {
      const data = {gdprApplies: true, eventStatus: 'tcloaded', tcString: 'CQ123'};
      if (cmd === 'addEventListener') { cb(data, true); cb(data, true); }
    };
    const globals = {
      window: dom.window, document: dom.window.document, location: dom.window.location,
      localStorage: dom.window.localStorage, sessionStorage: dom.window.sessionStorage,
      setTimeout: () => 1, clearTimeout: () => {},
    };
    for (const [k, v] of Object.entries(globals)) Object.defineProperty(globalThis, k, {configurable: true, value: v});
    const mod = await import('../public/analytics.js?cmp-active-' + Math.random());
    mod.initConsentBanner();
    for (const item of dom.window.googlefc.callbackQueue) item?.CONSENT_API_READY?.();
    const count = (name) => dom.window.dataLayer.filter((e) => e?.event === name).length;
    assert.equal(count('page_view'), 0, label + ': la etiqueta de Google ya envía page_view');
    assert.equal(count('view_item'), expectedViews, label + ': view_item una vez');
    assert.equal(dom.window.localStorage.getItem('piezaclave-consent-v1'), stored,
      label + ': la elección propia sigue para el <head> de la próxima página');
    dom.window.close();
  }
});

// Portada con una CMP de Google simulada. `cmp.status` es el valor de medición
// (undefined: la API de Consent Mode no existe, como en producción) y
// `cmp.emit` envía a la web los estados TCF que daría la CMP.
async function homeWithCmp(t, {status, stored = null, tcData = {eventStatus: 'tcloaded', tcString: 'CQ123'}, revocation} = {}) {
  const keys = ['window', 'document', 'location', 'localStorage', 'sessionStorage', 'setTimeout', 'clearTimeout'];
  const old = Object.fromEntries(keys.map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
  const dom = new JSDOM(await read('public/index.html'), {url: 'https://piezaclavepc.es/'});
  const {window} = dom;
  const timers = new Map();
  const cmp = {status, display: 'hidden', revocations: 0};
  if (stored) window.localStorage.setItem('piezaclave-consent-v1', JSON.stringify(stored));
  window.dataLayer = [];
  window.gtag = (...args) => window.dataLayer.push(args);
  window.googlefc = {callbackQueue: []};
  cmp.setStatus = (value) => {
    window.googlefc.getGoogleConsentModeValues = () => ({
      analyticsStoragePurposeConsentStatus: value, adStoragePurposeConsentStatus: value,
      adUserDataPurposeConsentStatus: value, adPersonalizationPurposeConsentStatus: value,
    });
  };
  if (status !== undefined) cmp.setStatus(status);
  if (revocation) {
    window.googlefc.showRevocationMessage = () => { cmp.revocations += 1; revocation(cmp); };
  }
  const listeners = [];
  cmp.emit = (data) => { for (const cb of listeners) cb({gdprApplies: true, ...data}, true); };
  window.__tcfapi = (cmd, _v, cb) => {
    if (cmd === 'ping') cb({displayStatus: cmp.display});
    if (cmd === 'addEventListener') { listeners.push(cb); cb({gdprApplies: true, ...tcData}, true); }
  };
  let id = 0;
  const globals = {
    window, document: window.document, location: window.location,
    localStorage: window.localStorage, sessionStorage: window.sessionStorage,
    setTimeout: (fn) => { timers.set(++id, fn); return id; }, clearTimeout: (n) => { timers.delete(n); },
  };
  for (const [k, v] of Object.entries(globals)) Object.defineProperty(globalThis, k, {configurable: true, value: v});
  t.after(() => {
    for (const k of keys) if (old[k]) Object.defineProperty(globalThis, k, old[k]); else delete globalThis[k];
    window.close();
  });
  const mod = await import('../public/analytics.js?cmp-home-' + Math.random());
  mod.initConsentBanner();
  const ready = (key) => { for (const item of window.googlefc.callbackQueue) item?.[key]?.(); };
  ready('CONSENT_API_READY');
  const $ = (selector) => window.document.querySelector(selector);
  return {
    cmp, ready, $, banner: $('#consent-banner'),
    runTimers: () => { const due = [...timers.values()]; timers.clear(); for (const fn of due) fn(); },
    saved: () => JSON.parse(window.localStorage.getItem('piezaclave-consent-v1')),
    updates: () => window.dataLayer.filter((e) => Array.isArray(e) && e[1] === 'update').map((e) => e[2]),
    events: (name) => window.dataLayer.filter((e) => e?.event === name),
  };
}

test('CMP con tcString que deniega + Aceptar medición: concede solo la medición y no toca la publicidad', async (t) => {
  const page = await homeWithCmp(t, {status: 2});
  page.runTimers();
  assert.equal(page.banner.hidden, true, 'si la CMP ya registró un rechazo no se vuelve a preguntar');
  assert.deepEqual(page.updates(), [], 'sin elección propia no se concede nada');
  page.$('[data-consent-reopen]').click();
  assert.equal(page.banner.hidden, false, 'sin mensaje de revocación se abre el aviso propio');
  page.$('[data-consent-choice="granted"]').click();
  assert.equal(page.banner.hidden, true);
  assert.deepEqual(page.updates(), [{analytics_storage: 'granted'}], 'las señales de publicidad de la CMP no se pisan');
  assert.deepEqual(page.saved(), {analytics: true, ads: false});
  assert.deepEqual(page.events('consent_choice'),
    [{event: 'consent_choice', choice: 'custom', consent_analytics: true, consent_ads: false}]);
  assert.equal(page.events('tab_session_start').length, 1, 'salen los eventos de carga en cola');
  // La CMP repone su denegación cuando publica sus datos: la elección propia, posterior, se reaplica.
  page.ready('CONSENT_MODE_DATA_READY');
  assert.deepEqual(page.updates().at(-1), {analytics_storage: 'granted'});
  // Y también se puede retirar.
  page.$('[data-consent-reopen]').click();
  assert.equal(page.$('[data-consent-analytics]').checked, true);
  page.$('[data-consent-choice="denied"]').click();
  assert.deepEqual(page.updates().at(-1), {analytics_storage: 'denied'});
  assert.deepEqual(page.saved(), {analytics: false, ads: false});
});

test('CMP con tcString pero sin dato de medición (estado de producción): el aviso propio la pide', async (t) => {
  const page = await homeWithCmp(t, {});
  assert.equal(page.banner.hidden, true, 'espera por si la CMP publica su decisión');
  page.runTimers();
  assert.equal(page.banner.hidden, false, 'nadie más puede conceder la medición');
  assert.deepEqual(page.updates(), []);
  // Un mensaje de Google que llega tarde y no gestiona la medición no la deja sin preguntar.
  page.cmp.emit({eventStatus: 'cmpuishown', tcString: ''});
  assert.equal(page.banner.hidden, true, 'sin doble aviso');
  page.cmp.emit({eventStatus: 'useractioncomplete', tcString: 'CQ456'});
  page.runTimers();
  assert.equal(page.banner.hidden, false, 'tras el mensaje de Google se vuelve a ofrecer la medición');
  page.$('[data-consent-choice="granted"]').click();
  assert.deepEqual(page.updates(), [{analytics_storage: 'granted'}]);
  assert.equal(page.events('consent_banner_shown').length, 1);
});

test('la decisión tardía de la CMP retira el aviso propio y no reaparece', async (t) => {
  const page = await homeWithCmp(t, {status: 0});
  page.runTimers();
  assert.equal(page.banner.hidden, false);
  page.cmp.setStatus(1);
  page.ready('CONSENT_MODE_DATA_READY');
  assert.equal(page.banner.hidden, true);
  assert.equal(page.events('tab_session_start').length, 1, 'medición concedida por la CMP: sale la cola');
  assert.equal(page.events('consent_choice').length, 0, 'una decisión ya guardada no es una elección nueva');
});

test('«Privacidad y cookies» con CMP activa: su mensaje si existe y, si no aparece, el aviso propio', async (t) => {
  const page = await homeWithCmp(t, {status: 2, stored: {analytics: true, ads: false}, revocation: () => {}});
  page.$('[data-consent-reopen]').click();
  assert.equal(page.cmp.revocations, 1);
  assert.equal(page.banner.hidden, true, 'da tiempo al mensaje de Google');
  page.runTimers();
  assert.equal(page.banner.hidden, false, 'sin mensaje publicado el botón no se queda sin hacer nada');
  page.$('[data-consent-choice="granted"]').click();
  // Con mensaje visible manda la CMP y su elección, más reciente, sustituye a la propia.
  page.cmp.display = 'visible';
  page.$('[data-consent-reopen]').click();
  page.cmp.emit({eventStatus: 'cmpuishown', tcString: ''});
  page.runTimers();
  assert.equal(page.banner.hidden, true, 'sin doble aviso');
  page.cmp.emit({eventStatus: 'useractioncomplete', tcString: 'CQ456'});
  assert.equal(page.saved(), null, 'el rechazo en la CMP borra la aceptación propia anterior');
  assert.deepEqual(page.events('consent_choice').at(-1),
    {event: 'consent_choice', choice: 'rejected', consent_analytics: false, consent_ads: false, source: 'google_cmp'});
  page.runTimers();
  assert.equal(page.banner.hidden, true, 'tras elegir en la CMP no se vuelve a preguntar');
});

test('con medición ya concedida al cargar no se reemiten page_view ni view_item', async (t) => {
  const part = realProducts.find((p) => p.image?.medium) ?? realProducts[0];
  const dom = new JSDOM(partPage(part, '3.49'), {url: 'https://piezaclavepc.es/procesadores/' + part.id + '/'});
  const keys = ['window', 'document', 'location', 'localStorage', 'sessionStorage'];
  const old = Object.fromEntries(keys.map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
  dom.window.localStorage.setItem('piezaclave-consent-v1', JSON.stringify({analytics: true, ads: false}));
  dom.window.dataLayer = [{page_type: 'part', page_path: '/procesadores/' + part.id + '/', part_id: part.id, part_type: part.type}];
  for (const k of keys) Object.defineProperty(globalThis, k, {configurable: true, value: dom.window[k]});
  t.after(() => {
    for (const k of keys) if (old[k]) Object.defineProperty(globalThis, k, old[k]); else delete globalThis[k];
    dom.window.close();
  });
  const mod = await import('../public/analytics.js?granted-at-load=' + Date.now());
  // El <head> reaplicó analytics concedido antes de GTM: el page_view de
  // configuración ya cuenta, así que no hay page_view propio; view_item y
  // tab_session_start salen al cargar, una vez.
  assert.equal(dom.window.dataLayer.some((e) => e?.event === 'page_view'), false, 'sin page_view propio');
  assert.deepEqual(dom.window.dataLayer.filter((e) => e?.event === 'view_item'),
    [{event: 'view_item', part_id: part.id, part_type: part.type}]);
  assert.equal(dom.window.dataLayer.filter((e) => e?.event === 'tab_session_start').length, 1);
  mod.applyConsentPreferences({analytics: true, ads: false});
  assert.equal(dom.window.dataLayer.some((e) => e?.event === 'page_view'), false, 'reaplicar no crea page_view');
  assert.equal(dom.window.dataLayer.filter((e) => e?.event === 'view_item').length, 1, 'view_item sin duplicar');
  assert.equal(dom.window.dataLayer.filter((e) => e?.event === 'tab_session_start').length, 1, 'tab_session_start sin duplicar');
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
  // El default regional denegado manda sobre el global: sin reaplicar la
  // elección guardada con un update en el propio <head>, analytics quedaba
  // denegado hasta 1,5 s después y GTM descartaba view_item. El update
  // concede solo la medición guardada y no toca los defaults de publicidad.
  const updateSnippet = `if(pkAnalytics)gtag('consent','update',{analytics_storage:'granted'})`;
  for (const [name, source] of [['portada', home], ['generador', generator]]) {
    assert.ok(source.includes(regionSnippet), name + ': defaults regionales EEE/UK/CH denegados');
    assert.ok(source.indexOf(regionSnippet) < source.indexOf(consentSnippet),
      name + ': el default regional va antes que el global');
    assert.ok(source.includes(updateSnippet), name + ': update de medición guardada tras los defaults');
    assert.ok(source.indexOf(consentSnippet) < source.indexOf(updateSnippet),
      name + ': el update va tras los dos defaults');
    assert.ok(source.indexOf(updateSnippet) < source.indexOf('googletagmanager.com/gtm.js'),
      name + ': el update precede a GTM');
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
  assert.ok(page.includes(updateSnippet) && page.indexOf(updateSnippet) < page.indexOf('googletagmanager.com/gtm.js'),
    'la ficha reaplica la medición guardada antes de GTM');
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
    'price_compare_opened',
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
  assert.ok(analytics.includes("trackOrQueueConsentEvent('consent_banner_shown', {source: 'banner'})"), 'aviso mostrado, encolado hasta conceder medición');
  assert.ok(!analytics.includes("ConsentEvent('page_view'"), 'sin page_view propio: duplicaría el de la etiqueta de Google');
  assert.ok(analytics.includes('if (normalized.analytics) flushQueuedConsentEvents();'),
    'la cola se emite tras conceder medición en applyConsentPreferences');
  assert.ok(analytics.includes("trackEvent('hash_navigation', {source: hash})"), 'evento de navegación por ancla');
  assert.ok(analytics.includes("'gaming-cpu'") && analytics.includes("'real-builder'"), 'anclas conocidas cerradas');
  assert.ok(analytics.includes('KNOWN_HASHES.has(hash)'), 'un hash arbitrario nunca se publica');
  assert.ok(analytics.includes("trackOrQueueConsentEvent('tab_session_start', {source: type})"), 'inicio de sesión con tipo de navegación, encolado sin consentimiento');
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
  assert.ok(analytics.includes("document.addEventListener('click', handle);"), 'delegación única de clics');
  assert.ok(analytics.includes('const click = trackedClickFor(element);') && analytics.includes('if (click) trackEvent(click.event, click.params);'),
    'un solo trackEvent por clic');
  const view = await read('public/real-price-view.js');
  assert.ok(view.includes("link.dataset.analyticsEvent = 'store_click'"), 'app: clic de tienda');
  assert.ok(view.includes("link.dataset.origin = dialogOrigin"), 'app: origen del diálogo');
  assert.ok(view.includes('link.dataset.priceTotalCents = String(offer.total)'), 'app: total mostrado');
  const shell = ((await read('public/app.js')) + (await read('public/build-summary-view.js')) + (await read('public/catalog-cards-view.js'))).replace(/\s+/g, '');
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
  const appShell = (await read('public/app.js')) + (await read('public/build-summary-view.js')) + (await read('public/saved-builds-view.js')) + (await read('public/comparison-view.js')) + (await read('public/catalog-cards-view.js'));
  assert.ok((appShell.match(/officialLink\(/g) || []).length >= 5, 'app: official_click en catálogo, resumen, comparador y guardados');
  assert.ok(page.includes('data-analytics-event="official_click"'), 'ficha: official_click');
  assert.ok(page.includes('data-analytics-event="part_to_builder"'), 'ficha: clic hacia el configurador');
});
