// Consentimiento (Consent Mode v2) y eventos mínimos para GTM.
//
// El script de <head> fija los defaults de consentimiento antes de que cargue
// GTM: denegados en EEE/Reino Unido/Suiza (ahí manda la CMP certificada de
// Google, Privacidad y mensajería) y según la elección guardada en el resto.
// Como el default regional denegado manda sobre el global, el <head> reaplica
// enseguida un update solo de medición si la elección guardada concede
// analytics (publicidad siempre denegada ahí: en EEE la concede la CMP con
// su cadena TCF y fuera se reaplica al confirmar la región); sin ese update
// el page_view de configuración y el view_item de la ficha se descartaban
// hasta que este módulo reaplicaba la elección guardada 1,5 s después.
// Este módulo muestra el banner propio solo cuando la CMP de Google no
// aplica, para no enseñar dos avisos; si la CMP aplica, ella actualiza los
// cuatro ámbitos (publicidad y medición) y el botón del pie abre su flujo de
// revocación. GA4 vive en GTM y AdSense carga directo tras estos defaults:
// ver docs/GTM.md.
//
// Privacidad por diseño: solo salen parámetros de una lista cerrada, con
// valores acotados. Nunca se envían importes personales, texto de búsqueda,
// nombres de montajes guardados ni el contenido del montaje.

export const consentStorageKey = 'piezaclave-consent-v1';

const ALLOWED_PARAMS = new Set([
  'part_type', 'part_id', 'source', 'preset_id', 'format', 'metric',
  'link_kind', 'choice', 'consent_analytics', 'consent_ads', 'pieces_count', 'changes_count', 'games_count',
  'has_filters', 'page_type', 'page_path', 'guide_slug', 'comparison_slug', 'metric_name', 'metric_rating', 'metric_value',
  'scroll_percent', 'seconds_since_load', 'query_length', 'results_count',
  'store', 'origin', 'price_total_cents',
  'utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term',
]);
const UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'];
const UTM_SET = new Set(UTM_KEYS);
export const utmStorageKey = 'piezaclave-utm-v1';
const MAX_PARAM_INT = 100000000;
const PARAM_TEXT = /^[a-z0-9][a-z0-9_\-:/ ]{0,63}$/i;
const UTM_VALUE = /^[a-z0-9][a-z0-9_.\- ]{0,63}$/i;
const EVENT_NAME = /^[a-z][a-z0-9_]{2,63}$/;

export function sanitizeAnalyticsParams(params = {}) {
  const clean = {};
  if (!params || typeof params !== 'object') return clean;
  for (const [key, value] of Object.entries(params)) {
    if (!ALLOWED_PARAMS.has(key)) continue;
    if (typeof value === 'string') {
      const text = value.trim();
      if ((UTM_SET.has(key) ? UTM_VALUE : PARAM_TEXT).test(text)) clean[key] = text;
    } else if (UTM_SET.has(key)) {
      continue;
    } else if (typeof value === 'boolean') {
      clean[key] = value;
    } else if (Number.isInteger(value) && Math.abs(value) <= MAX_PARAM_INT) {
      clean[key] = value;
    }
  }
  return clean;
}

export function sanitizeUtms(search = '') {
  const raw = {};
  try {
    const params = new URLSearchParams(search);
    for (const key of UTM_KEYS) {
      const val = params.get(key);
      if (val !== null) raw[key] = val;
    }
  } catch { return {}; }
  return sanitizeAnalyticsParams(raw);
}

let pendingUtms = {};
let utmsFlushed = false;
let analyticsConsentGranted = false;

export function syncSessionUtms(consented) {
  analyticsConsentGranted = consented === true;
  if (!analyticsConsentGranted) {
    pendingUtms = {};
    utmsFlushed = false;
    try { window.sessionStorage?.removeItem(utmStorageKey); } catch { /* ignorar */ }
    return {};
  }
  if (typeof window === 'undefined' || utmsFlushed) return {};
  let utms;
  try {
    if (Object.keys(pendingUtms).length) {
      utms = pendingUtms;
      window.sessionStorage.setItem(utmStorageKey, JSON.stringify(utms));
    } else {
      const raw = window.sessionStorage.getItem(utmStorageKey);
      utms = raw ? sanitizeAnalyticsParams(JSON.parse(raw)) : {};
    }
  } catch { utms = pendingUtms; }
  if (Object.keys(utms).length) {
    utmsFlushed = true;
    try {
      window.dataLayer = window.dataLayer || [];
      window.dataLayer.push({...utms});
    } catch { /* sin dataLayer no se rompe la página */ }
  }
  return utms;
}

export function initSessionUtms({consented = analyticsConsentGranted} = {}) {
  if (typeof window === 'undefined') return {};
  const incoming = sanitizeUtms(window.location?.search ?? '');
  if (Object.keys(incoming).length) pendingUtms = incoming;
  return consented ? syncSessionUtms(true) : {};
}

export function trackEvent(name, params = {}) {
  if (!EVENT_NAME.test(name ?? '') || typeof window === 'undefined') return false;
  try {
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({event: name, ...sanitizeAnalyticsParams(params)});
    return true;
  } catch { return false; }
}

export function consentUpdateFor(choice) {
  const value = choice === 'granted' ? 'granted' : 'denied';
  return {
    ad_storage: value,
    analytics_storage: value,
    ad_user_data: value,
    ad_personalization: value,
  };
}

// Preferencias granulares: medición y publicidad por separado. El formato
// guardado es JSON {"analytics":bool,"ads":bool}; se aceptan las cadenas
// heredadas 'granted'/'denied' de la primera versión del aviso.
export function normalizeConsentPrefs(value) {
  if (value === 'granted') return {analytics: true, ads: true};
  if (value === 'denied') return {analytics: false, ads: false};
  if (value && typeof value === 'object') {
    return {analytics: value.analytics === true, ads: value.ads === true};
  }
  return null;
}

export function consentUpdateForPreferences(prefs, {allowAds = true} = {}) {
  const normalized = normalizeConsentPrefs(prefs) ?? {analytics: false, ads: false};
  const analytics = normalized.analytics ? 'granted' : 'denied';
  const ads = allowAds && normalized.ads ? 'granted' : 'denied';
  return {
    analytics_storage: analytics,
    ad_storage: ads,
    ad_user_data: ads,
    ad_personalization: ads,
  };
}

// Coordinación con la CMP certificada de Google (Privacidad y mensajería).
// La CMP solo aplica a visitas del EEE, Reino Unido y Suiza; se detecta con
// su API oficial: callbackQueue con CONSENT_API_READY y el gdprApplies de la
// API TCF (__tcfapi). Sin mensaje publicado o fuera de esas regiones, el
// banner propio sigue siendo el único aviso, como hasta ahora.
export function googleCmpApplies(tcData, success) {
  return success === true && tcData?.gdprApplies === true;
}

// Solo ocultamos el banner propio si la CMP de Google realmente mostró su UI
// o ya guarda una cadena TCF: si gdprApplies es true sin mensaje publicado,
// el usuario quedaría bloqueado sin poder aceptar ni rechazar medición.
export function googleCmpReadyForUi(tcData, success) {
  return googleCmpApplies(tcData, success)
    && (tcData?.eventStatus === 'cmpuishown'
      || tcData?.eventStatus === 'useractioncomplete'
      || (typeof tcData?.tcString === 'string' && tcData.tcString.length > 0));
}

// Valores de Consent Mode que devuelve googlefc.getGoogleConsentModeValues()
// (enum oficial: 0 desconocido, 1 concedido, 2 denegado, 3 no aplica,
// 4 no configurado). Solo el 1 cuenta como concedido.
export function consentChoiceFromCmpValues(values) {
  const analytics = values?.analyticsStoragePurposeConsentStatus === 1;
  const ads = values?.adStoragePurposeConsentStatus === 1
    && values?.adUserDataPurposeConsentStatus === 1
    && values?.adPersonalizationPurposeConsentStatus === 1;
  return {
    choice: analytics && ads ? 'accepted' : (!analytics && !ads ? 'rejected' : 'custom'),
    consent_analytics: analytics,
    consent_ads: ads,
  };
}

let googleCmpActive = false;
// null = región sin confirmar (no concede publicidad), true = EEE/UK/CH, false = fuera de EEE.
let eeaRegion = null;
let googleCmpChoiceTracked = false;

function readStoredConsent() {
  try {
    const raw = localStorage.getItem(consentStorageKey);
    if (!raw) return null;
    return normalizeConsentPrefs(raw.startsWith('{') ? JSON.parse(raw) : raw);
  } catch { return null; }
}

// Eventos de carga que GTM descarta si analytics_storage aún está denegado
// (primera visita): page_view propio, tab_session_start, consent_banner_shown
// y view_item se encolan y se emiten una sola vez cuando se concede la
// medición en esta misma página. Si la medición ya estaba concedida al
// cargar (elección guardada, reaplicada en el <head> antes de GTM), el
// page_view de configuración y los eventos iniciales ya cuentan: no se
// encola ni se reemite nada, para no duplicar.
let analyticsGrantedAtLoad = null;
const queuedConsentEvents = [];
const sentConsentEvents = new Set();

function wasAnalyticsGrantedAtLoad() {
  if (analyticsGrantedAtLoad === null) {
    analyticsGrantedAtLoad = readStoredConsent()?.analytics === true;
  }
  return analyticsGrantedAtLoad;
}

function queueConsentEvent(name, params) {
  if (sentConsentEvents.has(name) || queuedConsentEvents.some((e) => e.name === name)) return false;
  queuedConsentEvents.push({name, params});
  return true;
}

function emitConsentEvent(name, params) {
  if (sentConsentEvents.has(name)) return false;
  sentConsentEvents.add(name);
  return trackEvent(name, params);
}

function trackOrQueueConsentEvent(name, params) {
  return wasAnalyticsGrantedAtLoad() ? emitConsentEvent(name, params) : queueConsentEvent(name, params);
}

// page_view propio de recuperación: solo si al cargar no había medición
// concedida (el de configuración de GTM se descartó). Requiere en GTM un
// activador de evento personalizado «page_view» con su tag de GA4.
export function initPageViewRecovery() {
  if (typeof window === 'undefined' || wasAnalyticsGrantedAtLoad()) return false;
  const ctx = pageContextFromDataLayer();
  return queueConsentEvent('page_view', {
    page_type: ctx.page_type, part_id: ctx.part_id, part_type: ctx.part_type,
    guide_slug: ctx.guide_slug, comparison_slug: ctx.comparison_slug,
  });
}

function flushQueuedConsentEvents() {
  if (typeof window === 'undefined') return false;
  // Por si el consentimiento llega antes que los init de carga.
  initPageViewRecovery();
  initViewItem();
  let flushed = false;
  while (queuedConsentEvents.length) {
    const {name, params} = queuedConsentEvents.shift();
    flushed = emitConsentEvent(name, params) || flushed;
  }
  return flushed;
}

export function applyConsentPreferences(prefs) {
  // Con la CMP de Google activa, los ámbitos los manda ella: una elección del
  // banner propio no debe pisar sus señales ni conceder publicidad sin la
  // cadena TCF que exige AdSense en el EEE.
  if (googleCmpActive) return false;
  wasAnalyticsGrantedAtLoad();
  const normalized = normalizeConsentPrefs(prefs) ?? {analytics: false, ads: false};
  const allowAds = eeaRegion === false;
  const effectiveAds = allowAds && normalized.ads;
  try { localStorage.setItem(consentStorageKey, JSON.stringify({analytics: normalized.analytics, ads: effectiveAds})); } catch { /* solo esta sesión */ }
  syncSessionUtms(normalized.analytics);
  try {
    if (typeof window !== 'undefined' && typeof window.gtag === 'function') {
      window.gtag('consent', 'update', consentUpdateForPreferences(normalized, {allowAds}));
    }
  } catch { /* el evento de elección sigue registrándose abajo */ }
  // Tras el update de consentimiento: los eventos de carga encolados ya
  // pasan el requisito analytics_storage de GTM. Solo una vez por página;
  // rechazar no los descarta (si luego se acepta desde el pie, se emiten).
  if (normalized.analytics) flushQueuedConsentEvents();
  trackEvent('consent_choice', {
    choice: normalized.analytics && effectiveAds ? 'accepted'
      : (!normalized.analytics && !effectiveAds ? 'rejected' : 'custom'),
    consent_analytics: normalized.analytics,
    consent_ads: effectiveAds,
  });
  return true;
}

export function applyConsentChoice(choice) {
  const normalized = normalizeConsentPrefs(choice);
  if (!normalized) return false;
  return applyConsentPreferences(normalized);
}

let consentReady = false;
let trackedClicksReady = false;
let lastConsentTrigger = null;

export function initConsentBanner() {
  if (consentReady || typeof document === 'undefined') return;
  const banner = document.getElementById('consent-banner');
  if (!banner) return;
  consentReady = true;
  banner.querySelectorAll('[data-consent-choice]').forEach((button) => {
    button.addEventListener('click', () => {
      applyConsentChoice(button.dataset.consentChoice);
      banner.hidden = true;
      lastConsentTrigger?.focus?.();
      lastConsentTrigger = null;
    });
  });
  document.querySelectorAll('[data-consent-reopen]').forEach((button) => {
    button.addEventListener('click', () => {
      // Con la CMP activa, cambiar la elección es su flujo de revocación
      // oficial; el banner propio solo reabre fuera de su ámbito.
      if (googleCmpActive && typeof window.googlefc?.showRevocationMessage === 'function') {
        try {
          window.googlefc.callbackQueue.push(window.googlefc.showRevocationMessage);
          return;
        } catch { /* cae al banner propio */ }
      }
      lastConsentTrigger = button;
      prefillConsentConfig();
      banner.hidden = false;
      banner.querySelector('[data-consent-choice="granted"]')?.focus();
    });
  });
  const acceptButton = banner.querySelector('[data-consent-choice="granted"]');
  const introText = banner.querySelector('p');
  const configureButton = banner.querySelector('[data-consent-configure]');
  const configPanel = document.getElementById('consent-config');
  const analyticsBox = banner.querySelector('[data-consent-analytics]');
  const adsBox = banner.querySelector('[data-consent-ads]');
  const adsText = adsBox?.closest('label')?.querySelector('span');
  const defaultAccept = acceptButton?.textContent ?? '';
  const defaultIntro = introText?.textContent ?? '';
  const defaultAdsText = adsText?.textContent ?? '';
  function syncBannerMode() {
    const allowAds = eeaRegion === false;
    if (acceptButton) acceptButton.textContent = allowAds ? defaultAccept : 'Aceptar medición';
    if (introText) {
      introText.textContent = allowAds ? defaultIntro
        : 'Cookies de medición. En tu región la publicidad personalizada solo se activa mediante la CMP certificada de Google; aquí solo aceptas o rechazas la medición de uso. Tu elección se guarda solo en este navegador y puedes cambiarla cuando quieras desde «Privacidad y cookies».';
    }
    if (adsBox) {
      adsBox.disabled = !allowAds;
      if (!allowAds) adsBox.checked = false;
    }
    if (adsText) {
      adsText.textContent = allowAds ? defaultAdsText
        : 'Publicidad personalizada. Desactivada sin la CMP certificada de Google en EEE/UK/CH.';
    }
  }
  function prefillConsentConfig() {
    syncBannerMode();
    const stored = readStoredConsent();
    if (stored && analyticsBox && adsBox) {
      analyticsBox.checked = stored.analytics;
      adsBox.checked = eeaRegion === false ? stored.ads : false;
    }
  }
  configureButton?.addEventListener('click', () => {
    if (!configPanel) return;
    const opening = configPanel.hidden;
    configPanel.hidden = !opening;
    configureButton.setAttribute('aria-expanded', String(opening));
    if (opening) analyticsBox?.focus();
  });
  banner.querySelector('[data-consent-save]')?.addEventListener('click', () => {
    applyConsentPreferences({analytics: analyticsBox?.checked === true, ads: adsBox?.checked === true});
    banner.hidden = true;
    lastConsentTrigger?.focus?.();
    lastConsentTrigger = null;
  });
  prefillConsentConfig();
  // Sin doble banner: el aviso propio espera a saber si la CMP de Google
  // aplica a esta visita. Si aplica, no se muestra nunca; si no aplica o la
  // CMP no responde en 1,5 s (mensaje sin publicar, bloqueador, fuera del
  // EEE), se muestra solo para medición mientras eeaRegion !== false.
  let cmpDetermined = false;
  let ownBannerShown = false;
  const showOwnBannerIfNeeded = () => {
    if (googleCmpActive || ownBannerShown) return;
    syncBannerMode();
    const stored = readStoredConsent();
    if (stored) {
      try {
        window.gtag?.('consent', 'update', consentUpdateForPreferences(stored, {allowAds: eeaRegion === false}));
      } catch { /* los defaults ya protegen */ }
      syncSessionUtms(stored.analytics === true);
      return;
    }
    ownBannerShown = true;
    banner.hidden = false;
    // Denominador del consent rate: avisos mostrados, no solo elecciones.
    // Se encola: emitido antes de elegir, GTM lo descartaría por
    // analytics_storage denegado y nunca llegaría a GA4.
    trackOrQueueConsentEvent('consent_banner_shown', {source: 'banner'});
  };
  const fallbackTimer = setTimeout(() => {
    if (!cmpDetermined) showOwnBannerIfNeeded();
  }, 1500);
  try {
    window.googlefc = window.googlefc || {};
    window.googlefc.callbackQueue = window.googlefc.callbackQueue || [];
    window.googlefc.callbackQueue.push({
      CONSENT_API_READY: () => {
        if (typeof window.__tcfapi !== 'function') return;
        window.__tcfapi('addEventListener', 0, (tcData, success) => {
          if (googleCmpApplies(tcData, success)) {
            eeaRegion = true;
            syncBannerMode();
            if (!googleCmpReadyForUi(tcData, success)) return;
            googleCmpActive = true;
            cmpDetermined = true;
            clearTimeout(fallbackTimer);
            banner.hidden = true;
            let cmpChoice = null;
            try {
              cmpChoice = consentChoiceFromCmpValues(window.googlefc.getGoogleConsentModeValues?.());
            } catch { /* la medición no debe romper el consentimiento */ }
            if (cmpChoice && (tcData.eventStatus === 'useractioncomplete' || (typeof tcData.tcString === 'string' && tcData.tcString.length > 0))) {
              syncSessionUtms(cmpChoice.consent_analytics);
              // Misma recuperación que con el aviso propio: si la CMP concede
              // medición (elección nueva o cadena guardada), los eventos de
              // carga encolados se emiten una vez, ya con consentimiento.
              if (cmpChoice.consent_analytics) flushQueuedConsentEvents();
            }
            // Elección hecha en la CMP: mismo evento que el banner propio
            // para no romper el consent_rate. Solo en la acción del usuario,
            // no al cargar con una elección anterior.
            if (cmpChoice && tcData.eventStatus === 'useractioncomplete' && !googleCmpChoiceTracked) {
              googleCmpChoiceTracked = true;
              try {
                trackEvent('consent_choice', {...cmpChoice, source: 'google_cmp'});
              } catch { /* la medición no debe romper el consentimiento */ }
            }
          } else if (success) {
            eeaRegion = false;
            cmpDetermined = true;
            clearTimeout(fallbackTimer);
            syncBannerMode();
            showOwnBannerIfNeeded();
          }
        });
      },
    });
  } catch { /* sin API de Google manda el temporizador de reserva */ }
}

// Contexto de página publicado en dataLayer antes de GTM (page_type, path,
// guide_slug...): permite completar el origen de un clic en páginas estáticas
// sin duplicar atributos en cada enlace.
function pageContextFromDataLayer() {
  if (typeof window === 'undefined' || !Array.isArray(window.dataLayer)) return {};
  let context = {};
  for (const entry of window.dataLayer) {
    if (entry && typeof entry === 'object' && typeof entry.page_type === 'string') {
      context = {...context, ...sanitizeAnalyticsParams(entry)};
    }
  }
  return context;
}

const ORIGIN_BY_PAGE_TYPE = {part: 'part', guide: 'guide', comparison: 'comparison'};

// Clics en enlaces de tienda y Amazon: los parámetros viajan en atributos
// data-* acotados a la lista cerrada. El precio total solo se envía cuando la
// página muestra uno observado (nunca se estima); Amazon no publica precio.
export function trackedClickFor(element, context = pageContextFromDataLayer()) {
  const event = element?.dataset?.analyticsEvent;
  if (!event) return null;
  const dataset = element.dataset ?? {};
  const origin = dataset.origin || ORIGIN_BY_PAGE_TYPE[context.page_type];
  const guideSlug = dataset.guideSlug || (origin === 'guide' ? context.guide_slug : undefined);
  const params = {
    part_id: dataset.partId,
    part_type: dataset.partType,
    link_kind: dataset.linkKind,
    store: dataset.store,
    origin,
    guide_slug: guideSlug,
  };
  if (/^\d+$/.test(dataset.priceTotalCents ?? '')) {
    params.price_total_cents = Number(dataset.priceTotalCents);
  }
  return {event, params: sanitizeAnalyticsParams(params)};
}

export function initTrackedClicks() {
  if (trackedClicksReady || typeof document === 'undefined') return;
  trackedClicksReady = true;
  const handle = (event) => {
    const element = event.target?.closest?.('[data-analytics-event]');
    if (!element) return;
    const click = trackedClickFor(element);
    if (click) trackEvent(click.event, click.params);
  };
  document.addEventListener('click', handle);
  document.addEventListener('auxclick', (event) => {
    if (event.button === 1 && event.target?.closest?.('a[data-analytics-event]')) handle(event);
  });
}

export function initViewItem() {
  const ctx = pageContextFromDataLayer();
  if (ctx.page_type !== 'part' || !ctx.part_id || !ctx.part_type) return false;
  // Sin medición concedida al cargar se encola y sale al concederla; con
  // ella concedida sale al momento y no se reemite al reaplicar la elección.
  return trackOrQueueConsentEvent('view_item', {part_id: ctx.part_id, part_type: ctx.part_type});
}

// Umbrales oficiales de Core Web Vitals (bueno / necesita mejora / pobre).
const VITAL_THRESHOLDS = {
  lcp: [2500, 4000], fcp: [1800, 3000], inp: [200, 500], cls: [0.1, 0.25],
};

export function vitalRating(metric, value) {
  const thresholds = VITAL_THRESHOLDS[metric];
  if (!thresholds || !Number.isFinite(value)) return null;
  if (value <= thresholds[0]) return 'good';
  return value <= thresholds[1] ? 'needs-improvement' : 'poor';
}

const sentVitals = new Set();
function sendVital(name, value) {
  if (sentVitals.has(name)) return;
  const rating = vitalRating(name, value);
  if (!rating) return;
  sentVitals.add(name);
  trackEvent('web_vitals', {
    metric_name: name,
    metric_rating: rating,
    // Entero para el parámetro: milisegundos (cls va en milésimas).
    metric_value: Math.round(name === 'cls' ? value * 1000 : value),
  });
}

let vitalsReady = false;

// Medición de campo con PerformanceObserver. FCP se emite en cuanto se
// conoce; LCP, CLS e INP solo tienen valor final al salir de la página, así
// que se emiten en pagehide (el tag de GA4 debe usar transporte beacon para
// no perderlos: ver docs/GTM.md). Sin soporte (Safari antiguo) no hace nada.
export function initWebVitals() {
  if (vitalsReady || typeof window === 'undefined' || typeof PerformanceObserver === 'undefined') return;
  vitalsReady = true;
  const flushOnExit = (send) => window.addEventListener('pagehide', send, {once: true});
  try {
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if (entry.name === 'first-contentful-paint') sendVital('fcp', entry.startTime);
      }
    }).observe({type: 'paint', buffered: true});
  } catch { /* sin paint observers */ }
  // En pagehide el observer puede no haber entregado aún los entries
  // acumulados: se drenan con takeRecords() antes de emitir el valor final.
  const asEntries = (list) => (typeof list.getEntries === 'function' ? list.getEntries() : Array.from(list));
  try {
    let lcp = 0;
    const processLcp = (entries) => {
      for (const entry of entries) lcp = Math.max(lcp, entry.startTime);
    };
    const lcpObserver = new PerformanceObserver((list) => processLcp(asEntries(list)));
    lcpObserver.observe({type: 'largest-contentful-paint', buffered: true});
    flushOnExit(() => { processLcp(asEntries(lcpObserver.takeRecords())); if (lcp > 0) sendVital('lcp', lcp); });
  } catch { /* sin LCP */ }
  try {
    let cls = 0;
    const processCls = (entries) => {
      for (const entry of entries) {
        if (!entry.hadRecentInput) cls += entry.value;
      }
    };
    const clsObserver = new PerformanceObserver((list) => processCls(asEntries(list)));
    clsObserver.observe({type: 'layout-shift', buffered: true});
    flushOnExit(() => { processCls(asEntries(clsObserver.takeRecords())); if (cls > 0) sendVital('cls', cls); });
  } catch { /* sin CLS */ }
  try {
    let inp = 0;
    const processInp = (entries) => {
      for (const entry of entries) {
        // Solo interacciones discretas: las continuas (scroll, arrastre) llevan interactionId 0 y no cuentan para INP.
        if (entry.interactionId && entry.duration > inp) inp = entry.duration;
      }
    };
    const inpObserver = new PerformanceObserver((list) => processInp(asEntries(list)));
    inpObserver.observe({type: 'event', buffered: true});
    flushOnExit(() => { processInp(asEntries(inpObserver.takeRecords())); if (inp > 0) sendVital('inp', inp); });
  } catch { /* sin INP */ }
}

export function nextScrollThreshold(reached, percent) {
  for (const threshold of [25, 50, 75, 90]) {
    if (percent >= threshold && !reached.has(threshold)) return threshold;
  }
  return null;
}

let scrollReady = false;
const reachedScroll = new Set();
let scrollTicking = false;

// Profundidad de scroll (25/50/75/90 %) una sola vez por umbral y página.
// En páginas que caben en el viewport no se emite nada.
export function initScrollDepth() {
  if (scrollReady || typeof document === 'undefined' || typeof window === 'undefined') return;
  scrollReady = true;
  const measure = () => {
    scrollTicking = false;
    const root = document.documentElement;
    const max = root.scrollHeight - window.innerHeight;
    if (!(max > 0)) return;
    const percent = Math.min(100, Math.round(((window.scrollY || root.scrollTop) / max) * 100));
    let threshold;
    while ((threshold = nextScrollThreshold(reachedScroll, percent)) !== null) {
      reachedScroll.add(threshold);
      trackEvent('scroll_depth', {scroll_percent: threshold});
    }
  };
  const onScroll = () => {
    if (scrollTicking) return;
    scrollTicking = true;
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(measure);
    else measure();
  };
  window.addEventListener('scroll', onScroll, {passive: true});
  measure();
}

// Anclas propias de la app (secciones del configurador y del contenido).
// Lista cerrada: un hash arbitrario de un enlace externo nunca se publica.
const KNOWN_HASHES = new Set([
  'real-builder', 'catalogo-real', 'real-presets-title', 'real-build-title',
  'real-summary-title', 'real-comparison', 'personal-budget', 'gaming',
  'gaming-cpu', 'contenido',
]);
const sentHashes = new Set();
let hashReady = false;

export function initHashNavigation() {
  if (hashReady || typeof window === 'undefined') return;
  hashReady = true;
  const send = () => {
    const hash = window.location.hash.replace(/^#/, '');
    if (!KNOWN_HASHES.has(hash) || sentHashes.has(hash)) return;
    sentHashes.add(hash);
    trackEvent('hash_navigation', {source: hash});
  };
  window.addEventListener('hashchange', send);
  send();
}

let sessionReady = false;
const sessionStorageKey = 'piezaclave-analytics-session-v1';

// Inicio de sesión con su tipo de navegación (navigate/reload/back_forward),
// una sola vez por sesión de pestaña (sessionStorage): sin la guarda, cada
// página estática de la misma visita emitiría otro tab_session_start.
export function initSessionStart() {
  if (sessionReady || typeof window === 'undefined') return;
  sessionReady = true;
  try {
    if (window.sessionStorage.getItem(sessionStorageKey)) return;
    window.sessionStorage.setItem(sessionStorageKey, '1');
  } catch { /* sin sessionStorage se emite en cada carga, como antes */ }
  let type = 'navigate';
  try {
    type = window.performance?.getEntriesByType?.('navigation')?.[0]?.type || 'navigate';
  } catch { /* se queda el valor por defecto */ }
  trackOrQueueConsentEvent('tab_session_start', {source: type});
}

let errorsReady = false;
const sentErrors = new Set();

// Errores JS visibles en la capa de datos, sin mensajes ni trazas (pueden
// contener rutas o datos): solo la clase de error, una vez por tipo y página.
export function initErrorTracking() {
  if (errorsReady || typeof window === 'undefined') return;
  errorsReady = true;
  const send = (source) => {
    if (sentErrors.has(source)) return;
    sentErrors.add(source);
    trackEvent('js_error', {source});
  };
  window.addEventListener('error', (event) => {
    if (event.target === window) send('window_error');
  });
  window.addEventListener('unhandledrejection', () => send('unhandled_rejection'));
}

// Handle de depuración para consola y Vista previa de GTM (sin datos extra:
// las mismas funciones ya usadas por la app).
if (typeof window !== 'undefined') {
  window.PiezaClaveAnalytics = Object.freeze({
    trackEvent,
    applyConsentChoice,
    applyConsentPreferences,
    getConsentPreferences: readStoredConsent,
  });
}

if (typeof document !== 'undefined') {
  // Errores, UTM de sesión y arranque no necesitan el DOM.
  initErrorTracking();
  initSessionUtms();
  initPageViewRecovery();
  initSessionStart();
  initViewItem();
  const start = () => { initConsentBanner(); initTrackedClicks(); initWebVitals(); initScrollDepth(); initHashNavigation(); };
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, {once: true});
  } else {
    start();
  }
}
