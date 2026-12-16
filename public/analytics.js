// Consentimiento (Consent Mode v2) y eventos mínimos para GTM.
//
// El script de <head> fija los defaults de consentimiento antes de que cargue
// GTM (denegado salvo elección guardada); este módulo muestra el banner,
// actualiza el consentimiento al elegir y publica los eventos del embudo en
// dataLayer. GA4 vive en GTM y AdSense carga directo tras estos defaults;
// ambos respetan el consentimiento granular: ver docs/GTM.md.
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
]);
const PARAM_TEXT = /^[a-z0-9][a-z0-9_\-:/ ]{0,63}$/i;
const EVENT_NAME = /^[a-z][a-z0-9_]{2,63}$/;

export function sanitizeAnalyticsParams(params = {}) {
  const clean = {};
  if (!params || typeof params !== 'object') return clean;
  for (const [key, value] of Object.entries(params)) {
    if (!ALLOWED_PARAMS.has(key)) continue;
    if (typeof value === 'string') {
      const text = value.trim();
      if (PARAM_TEXT.test(text)) clean[key] = text;
    } else if (typeof value === 'boolean') {
      clean[key] = value;
    } else if (Number.isInteger(value) && Math.abs(value) <= 100000) {
      clean[key] = value;
    }
  }
  return clean;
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

export function consentUpdateForPreferences(prefs) {
  const normalized = normalizeConsentPrefs(prefs) ?? {analytics: false, ads: false};
  const analytics = normalized.analytics ? 'granted' : 'denied';
  const ads = normalized.ads ? 'granted' : 'denied';
  return {
    analytics_storage: analytics,
    ad_storage: ads,
    ad_user_data: ads,
    ad_personalization: ads,
  };
}

function readStoredConsent() {
  try {
    const raw = localStorage.getItem(consentStorageKey);
    if (!raw) return null;
    return normalizeConsentPrefs(raw.startsWith('{') ? JSON.parse(raw) : raw);
  } catch { return null; }
}

export function applyConsentPreferences(prefs) {
  const normalized = normalizeConsentPrefs(prefs) ?? {analytics: false, ads: false};
  try { localStorage.setItem(consentStorageKey, JSON.stringify(normalized)); } catch { /* solo esta sesión */ }
  try {
    if (typeof window !== 'undefined' && typeof window.gtag === 'function') {
      window.gtag('consent', 'update', consentUpdateForPreferences(normalized));
    }
  } catch { /* el evento de elección sigue registrándose abajo */ }
  trackEvent('consent_choice', {
    choice: normalized.analytics && normalized.ads ? 'accepted'
      : (!normalized.analytics && !normalized.ads ? 'rejected' : 'custom'),
    consent_analytics: normalized.analytics,
    consent_ads: normalized.ads,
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
      lastConsentTrigger = button;
      prefillConsentConfig();
      banner.hidden = false;
      banner.querySelector('[data-consent-choice="granted"]')?.focus();
    });
  });
  const configureButton = banner.querySelector('[data-consent-configure]');
  const configPanel = document.getElementById('consent-config');
  const analyticsBox = banner.querySelector('[data-consent-analytics]');
  const adsBox = banner.querySelector('[data-consent-ads]');
  function prefillConsentConfig() {
    const stored = readStoredConsent();
    if (stored && analyticsBox && adsBox) {
      analyticsBox.checked = stored.analytics;
      adsBox.checked = stored.ads;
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
  if (!readStoredConsent()) {
    banner.hidden = false;
    // Denominador del consent rate: avisos mostrados, no solo elecciones.
    trackEvent('consent_banner_shown', {source: 'banner'});
  }
}

// Clics en enlaces marcados con data-analytics-event (p. ej. Amazon): los
// parámetros viajan en atributos data-* acotados a la lista cerrada.
export function initTrackedClicks() {
  if (trackedClicksReady || typeof document === 'undefined') return;
  trackedClicksReady = true;
  document.addEventListener('click', (event) => {
    const element = event.target?.closest?.('[data-analytics-event]');
    if (!element) return;
    trackEvent(element.dataset.analyticsEvent, {
      part_id: element.dataset.partId,
      part_type: element.dataset.partType,
      link_kind: element.dataset.linkKind,
    });
  });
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
  trackEvent('tab_session_start', {source: type});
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
  // Errores y sesión no necesitan el DOM: se registran ya, para no perder
  // los fallos de los primeros scripts ni desplazar el inicio de sesión.
  initErrorTracking();
  initSessionStart();
  const start = () => { initConsentBanner(); initTrackedClicks(); initWebVitals(); initScrollDepth(); initHashNavigation(); };
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, {once: true});
  } else {
    start();
  }
}
