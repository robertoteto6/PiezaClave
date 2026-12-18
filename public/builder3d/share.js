// NS030 · Enlace compartido (corrección regresión NS014, ABS-023).
//
// Antes: el botón «Copiar enlace» del visor solo añadía
// ?calidad=&cableado= a la URL vigente (posiblemente obsoleta o sin
// ?build=) y ningún módulo leía esos parámetros al abrir, así que el
// enlace no restauraba ni siquiera calidad/cableado. El enlace de
// Studio (?build=<base64url> en studio/state.js) sí llevaba el
// estado completo, pero el visor no lo conocía.
//
// Este módulo es puro (sin DOM ni motor) y es la única lógica de
// parámetros de enlace: studio/state.js serializa el estado dentro
// de ?build= y aquí solo se manipula la URL y se leen los parámetros
// heredados calidad/cableado para que los enlaces antiguos del visor
// sigan restaurando al menos eso.
export const SHARE_QUALITIES = Object.freeze(
  ['auto', 'ultra', 'alta', 'media', 'baja']);
export const SHARE_CABLE_MODES = Object.freeze(
  ['standard', 'premium', 'inspection', 'hidden']);
export const SHARE_VIEWS = Object.freeze(
  ['perspective', 'inside', 'front', 'side', 'rear', 'top']);

// Parámetros heredados del visor clásico: ?calidad=&cableado=.
// Solo valores conocidos; cualquier otra cosa se ignora (entrada no
// fiable, mismo criterio que normalizePrefs en studio/state.js).
export function prefsFromSearch(search = '') {
  const params = new URLSearchParams(
    typeof search === 'string' ? search : '');
  const prefs = {};
  const quality = params.get('calidad');
  if (SHARE_QUALITIES.includes(quality)) prefs.quality = quality;
  const cableMode = params.get('cableado');
  if (SHARE_CABLE_MODES.includes(cableMode)) prefs.cableMode = cableMode;
  return prefs;
}

// URL de enlace compartido a partir de la vigente: fija ?build= con
// el estado completo ya codificado por studio/state.js, retira los
// parámetros heredados (calidad/cableado/preset, ya dentro de build)
// y conserva el resto (mobile, debug…), sin tocar el hash.
export function shareHrefWithBuild(href, build) {
  const url = new URL(href);
  if (build) url.searchParams.set('build', build);
  url.searchParams.delete('calidad');
  url.searchParams.delete('cableado');
  url.searchParams.delete('preset');
  return url.href;
}

// Enlace heredado del visor autónomo (sin Studio que aporte el
// estado completo): calidad/cableado, que prefsFromSearch sí lee al
// abrir. Conserva un ?build= vigente si lo hubiera.
export function legacyShareHref(href, { quality, cableMode } = {}) {
  const url = new URL(href);
  if (SHARE_QUALITIES.includes(quality))
    url.searchParams.set('calidad', quality);
  if (SHARE_CABLE_MODES.includes(cableMode))
    url.searchParams.set('cableado', cableMode);
  return url.href;
}
