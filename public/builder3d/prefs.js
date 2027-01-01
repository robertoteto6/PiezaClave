// Estado visual compartible del visor.
//
// Un enlace puede abrir el montaje con la calidad, el cableado, la vista, la
// separación y los toggles que tenía quien lo copió, además de enfocar una
// pieza concreta. Los valores desconocidos se ignoran: un enlace antiguo o
// manipulado nunca rompe la escena ni activa estados no documentados.
import { BUILDER3D_CATEGORIES } from './adapter.js';

export const QUALITY_VALUES = Object.freeze(['auto', 'ultra', 'alta', 'media', 'baja']);
export const CABLE_VALUES = Object.freeze(['standard', 'premium', 'hidden']);
export const VIEW_VALUES = Object.freeze(['perspective', 'inside', 'front', 'side', 'rear', 'top']);
const BOOLEAN_KEYS = Object.freeze({
  etiquetas: 'labels', medidas: 'measures', rgb: 'rgb', cristal: 'glass', giro: 'autoRotate',
});
const clamp01 = value => Math.min(1, Math.max(0, value));

export function prefsFromSearch(search = '', base = {}) {
  const params = new URLSearchParams(search);
  const out = { ...base };
  const quality = params.get('calidad');
  if (QUALITY_VALUES.includes(quality)) out.quality = quality;
  const cable = params.get('cableado');
  if (CABLE_VALUES.includes(cable)) out.cableMode = cable;
  const view = params.get('vista');
  if (VIEW_VALUES.includes(view)) out.view = view;
  if (params.has('explosionada')) {
    const value = Number(params.get('explosionada'));
    if (Number.isFinite(value)) out.exploded = clamp01(value / 100);
  }
  for (const [name, key] of Object.entries(BOOLEAN_KEYS)) {
    if (!params.has(name)) continue;
    const value = params.get(name);
    if (value === '1' || value === 'true') out[key] = true;
    else if (value === '0' || value === 'false') out[key] = false;
  }
  return out;
}

export function partFromSearch(search = '') {
  const value = new URLSearchParams(search).get('pieza');
  return BUILDER3D_CATEGORIES.includes(value) ? value : null;
}

export function shareParams({
  quality = 'auto', cableMode = 'standard', view = 'perspective', exploded = 0,
  labels = false, measures = false, rgb = false, glass = true, autoRotate = false,
  part = null,
} = {}) {
  const params = {
    calidad: quality, cableado: cableMode, vista: view,
    explosionada: String(Math.round(clamp01(exploded) * 100)),
    etiquetas: labels ? '1' : '0', medidas: measures ? '1' : '0',
    rgb: rgb ? '1' : '0', cristal: glass ? '1' : '0', giro: autoRotate ? '1' : '0',
  };
  if (part) params.pieza = part;
  return params;
}
