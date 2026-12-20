// NS014 · Estado de aplicación de PiezaClave 3D Studio.
//
// Puro y testeable sin DOM: selección + preferencias, historial
// deshacer/rehacer, serialización para enlace compartible y para
// guardado local. La interfaz (studio.js) solo pinta este estado.
import { STUDIO_CATEGORIES, DEFAULT_SELECTION } from './catalog.js';
import { prefsFromSearch, shareHrefWithBuild, SHARE_VIEWS } from '../share.js';

export const STUDIO_STORAGE_KEY = 'piezaclave-studio-build-v1';
export const WORKSPACES = [
  { id: 'montaje', label: 'Montaje' },
  { id: 'estetica', label: 'Estética' },
  { id: 'inspeccion', label: 'Inspección' },
  { id: 'presupuesto', label: 'Presupuesto' },
];
const CATEGORY_IDS = STUDIO_CATEGORIES.map(c => c.id);

// NS016 P1 · Normalización de preferencias: URL, JSON importado y
// guardado local son entrada no fiable. Solo claves conocidas, con
// tipo y rango validados; cualquier valor raro cae al defecto, nunca
// se propaga al motor (calidad/workspace/modo inventados, exploded
// NaN o 1e9, rgb "false" como cadena, claves extra, etc.).
export const DEFAULT_PREFS = Object.freeze({
  quality: 'auto', glass: true, labels: false, highlight: true, measures: false,
  rgb: false, rgbMode: 'rainbow', rgbColor: '#7fdcff', rgbBrightness: 1,
  rgbZones: { case: true, gpu: true, ram: true, board: true, cooler: true },
  cableMode: 'standard', cableColor: 'negro', cableCombs: true,
  powerOn: true, rearPanel: true, filters: true, screws: true,
  cableTies: 'velcro', exploded: 0, workspace: 'montaje',
  autoRotate: false, connectionPoints: false, panelsOff: false,
  cinematic: false, fanProfile: 'equilibrado', fanFlow: false,
  backdrop: 'estudio', lighting: 'neutra',
});
const ENUMS = {
  quality: ['auto', 'ultra', 'alta', 'media', 'baja'],
  rgbMode: ['rainbow', 'static', 'breathing'],
  cableMode: ['standard', 'premium', 'hidden', 'inspection'],
  cableColor: ['negro', 'blanco', 'rojo', 'azul', 'naranja', 'morado'],
  cableTies: ['velcro', 'brida', 'ninguna'],
  workspace: WORKSPACES.map(w => w.id),
  fanProfile: ['silencioso', 'equilibrado', 'rendimiento', 'parado'],
  backdrop: ['estudio', 'oscuro', 'claro', 'azul'],
  lighting: ['neutra', 'calida', 'fria', 'foto'],
};
const BOOLS = ['glass', 'labels', 'measures', 'rgb', 'autoRotate',
  'connectionPoints', 'panelsOff', 'cinematic', 'fanFlow', 'cableCombs',
  'powerOn', 'rearPanel', 'filters', 'screws'];
const clamp01 = (v, d) => Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : d;
export function normalizePrefs(prefs, base = DEFAULT_PREFS) {
  const src = prefs && typeof prefs === 'object' && !Array.isArray(prefs) ? prefs : {};
  const out = { ...structuredClone(DEFAULT_PREFS), ...structuredClone(base ?? {}) };
  // La base también se valida: nunca se confía en un objeto previo.
  for (const [key, values] of Object.entries(ENUMS))
    out[key] = values.includes(src[key]) ? src[key]
      : values.includes(out[key]) ? out[key] : DEFAULT_PREFS[key];
  for (const key of BOOLS)
    out[key] = typeof src[key] === 'boolean' ? src[key]
      : typeof out[key] === 'boolean' ? out[key] : DEFAULT_PREFS[key];
  out.exploded = clamp01(Number(src.exploded ?? out.exploded), DEFAULT_PREFS.exploded);
  out.rgbBrightness = clamp01(Number(src.rgbBrightness ?? out.rgbBrightness), 1);
  const color = src.rgbColor ?? out.rgbColor;
  out.rgbColor = /^#[0-9a-fA-F]{6}$/.test(color ?? '') ? color.toLowerCase() : '#7fdcff';
  const zones = src.rgbZones && typeof src.rgbZones === 'object' ? src.rgbZones : {};
  out.rgbZones = Object.fromEntries(Object.keys(DEFAULT_PREFS.rgbZones).map(zone => [
    zone, typeof zones[zone] === 'boolean' ? zones[zone]
      : typeof out.rgbZones?.[zone] === 'boolean' ? out.rgbZones[zone] : true]));
  return out;
}
export const TEMPLATE_IDS = ['compacto', 'gaming', 'premium', 'personalizado'];
export const normalizeTemplate = name =>
  TEMPLATE_IDS.includes(name) ? name : 'personalizado';

export function normalizeSelection(selection, catalog) {
  const out = {};
  for (const id of CATEGORY_IDS) {
    const value = selection?.[id];
    const valid = value && value !== '-' && catalog.getPart(value)?.type === id;
    out[id] = valid ? value : (id === 'fans' ? 'ventiladores-auto' : '-');
  }
  return out;
}

export function createStudioState({ catalog, selection, prefs } = {}) {
  let current = {
    selection: normalizeSelection(selection ?? DEFAULT_SELECTION, catalog),
    prefs: normalizePrefs(prefs),
    template: 'personalizado',
  };
  const past = [], future = [];
  const snapshot = () => structuredClone(current);
  function commit(next) {
    past.push(snapshot());
    if (past.length > 60) past.shift();
    future.length = 0;
    current = next;
    return snapshot();
  }
  return {
    get: snapshot,
    canUndo: () => past.length > 0,
    canRedo: () => future.length > 0,
    setPart(type, id) {
      if (!CATEGORY_IDS.includes(type)) return snapshot();
      const selection2 = normalizeSelection(
        { ...current.selection, [type]: id ?? '-' }, catalog);
      if (selection2[type] === current.selection[type]) return snapshot();
      return commit({ ...current, selection: selection2, template: 'personalizado' });
    },
    applyTemplate(name, template) {
      if (!template?.selection) {
        return commit({ ...current, template: normalizeTemplate(name) });
      }
      return commit({ ...current, template: normalizeTemplate(name),
        selection: normalizeSelection(template.selection, catalog),
        prefs: normalizePrefs({ quality: template.quality }, current.prefs) });
    },
    setPrefs(patch) {
      // Las preferencias visuales no ensucian el historial de piezas.
      current = { ...current, prefs: normalizePrefs(patch, current.prefs) };
      return snapshot();
    },
    clearParts() {
      // Vaciar es UNA acción: un solo paso de deshacer lo restaura todo
      // (antes: un commit por ranura, deshacer solo devolvía una pieza).
      const selection2 = normalizeSelection({}, catalog);
      if (CATEGORY_IDS.every(id => selection2[id] === current.selection[id]))
        return snapshot();
      return commit({ ...current, selection: selection2, template: 'personalizado' });
    },
    restore(saved) {
      if (!saved?.selection) return snapshot();
      return commit({ selection: normalizeSelection(saved.selection, catalog),
        prefs: normalizePrefs(saved.prefs, current.prefs),
        template: normalizeTemplate(saved.template) });
    },
    undo() {
      if (!past.length) return snapshot();
      future.push(snapshot());
      current = past.pop();
      return snapshot();
    },
    redo() {
      if (!future.length) return snapshot();
      past.push(snapshot());
      current = future.pop();
      return snapshot();
    },
  };
}

// Vista compartible (NS030/NS014): cámara nominal + pieza
// seleccionada. Opcional y retrocompatible: enlaces v1 antiguos sin
// `view` decodifican igual y los decodificadores antiguos ignoran el
// campo extra. Solo valores conocidos (entrada no fiable).
export function normalizeView(view) {
  if (!view || typeof view !== 'object' || Array.isArray(view)) return null;
  const camera = SHARE_VIEWS.includes(view.camera) ? view.camera : null;
  const selected = CATEGORY_IDS.includes(view.selected) ? view.selected : null;
  return camera || selected ? { camera, selected } : null;
}

// NS030 · Piezas del catálogo central elegidas: viven en el overlay
// en memoria y al recargar/compartir normalizeSelection las
// descartaba (montaje Antec/ARCTIC perdido). Se persisten saneadas
// (identidad + spec documentada, sin precios ni ofertas) y se
// registran en el overlay antes de normalizar la selección.
const cleanSpecValue = v => {
  if (typeof v === 'number') return Number.isFinite(v) ? v : undefined;
  if (typeof v === 'string') return v.slice(0, 80);
  if (typeof v === 'boolean') return v;
  if (Array.isArray(v)) {
    const arr = v.map(cleanSpecValue).filter(x =>
      typeof x === 'number' || typeof x === 'string').slice(0, 12);
    return arr.length ? arr : undefined;
  }
  if (v && typeof v === 'object') {
    const out = {};
    for (const [k, val] of Object.entries(v).slice(0, 12)) {
      const clean = cleanSpecValue(val);
      if (clean !== undefined) out[String(k).slice(0, 40)] = clean;
    }
    return Object.keys(out).length ? out : undefined;
  }
  return undefined;
};
export function sanitizeCentralParts(list) {
  if (!Array.isArray(list)) return [];
  const out = [];
  for (const p of list.slice(0, 16)) {
    if (!p || typeof p.id !== 'string' || !CATEGORY_IDS.includes(p.type)) continue;
    const spec = {};
    for (const [k, v] of Object.entries(p.spec ?? {}).slice(0, 32)) {
      const clean = cleanSpecValue(v);
      if (clean !== undefined) spec[String(k).slice(0, 40)] = clean;
    }
    out.push({ id: p.id.slice(0, 120), type: p.type,
      brand: String(p.brand ?? '').slice(0, 60) || null,
      model: String(p.model ?? p.id).slice(0, 120),
      reference: p.reference ? String(p.reference).slice(0, 60) : null,
      ean: p.ean ? String(p.ean).slice(0, 20) : null,
      summary: p.summary ? String(p.summary).slice(0, 240) : null,
      spec, tags: [], experimental: false, central: true });
  }
  return out;
}
export function registerCentralParts(catalog, list) {
  const parts = sanitizeCentralParts(list);
  for (const part of parts) catalog?.register?.(part);
  return parts;
}

// Enlace compartible: ?build=<base64url(JSON)> (+ preset/debug se
// conservan fuera). Sin precios ni datos personales.
export function encodeBuild(state) {
  const view = normalizeView(state.view);
  const centralParts = sanitizeCentralParts(state.centralParts);
  const json = JSON.stringify({ v: 1, selection: state.selection,
    prefs: normalizePrefs(state.prefs), template: normalizeTemplate(state.template),
    ...(centralParts.length ? { centralParts } : {}),
    ...(view ? { view } : {}) });
  const bytes = new TextEncoder().encode(json);
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function decodeBuild(encoded, catalog) {
  try {
    const base64 = String(encoded).replace(/-/g, '+').replace(/_/g, '/');
    const binary = atob(base64 + '='.repeat((4 - base64.length % 4) % 4));
    const bytes = Uint8Array.from(binary, ch => ch.charCodeAt(0));
    const data = JSON.parse(new TextDecoder().decode(bytes));
    if (data?.v !== 1 || !data.selection) return null;
    const centralParts = registerCentralParts(catalog, data.centralParts);
    return { selection: normalizeSelection(data.selection, catalog),
      prefs: normalizePrefs(data.prefs), template: normalizeTemplate(data.template),
      centralParts, view: normalizeView(data.view) };
  } catch { return null; }
}

// NS030/NS014 · Ida y vuelta completa del enlace compartido.
// shareHref: estado (selección+preferencias+plantilla+vista) dentro
// de ?build= sobre la URL vigente. stateFromShareHref: apertura
// desde URL; sin ?build= válido devuelve null, y los parámetros
// heredados ?calidad=&cableado= del visor clásico prevalecen sobre
// las preferencias de build (eran lo último que copió ese botón).
export function shareHref(href, state) {
  return shareHrefWithBuild(href, encodeBuild(state));
}
export function stateFromShareHref(href, catalog, fallback = null) {
  let url;
  try { url = new URL(href); } catch { return fallback; }
  const decoded = url.searchParams.get('build')
    ? decodeBuild(url.searchParams.get('build'), catalog) : null;
  const legacy = prefsFromSearch(url.search);
  if (!decoded) {
    if (!Object.keys(legacy).length) return fallback;
    // Solo calidad/cableado heredados: se aplican sobre el estado
    // de reserva (guardado local/plantilla), sin borrar la selección.
    return { selection: fallback?.selection ?? null,
      prefs: normalizePrefs({ ...(fallback?.prefs ?? {}), ...legacy }),
      template: fallback?.template ?? 'personalizado',
      view: normalizeView(fallback?.view) };
  }
  return { ...decoded,
    prefs: normalizePrefs({ ...decoded.prefs, ...legacy }) };
}

// Preferencias del visor (viewer.js) -> preferencias Studio: el
// visor usa panels/accessories anidados y Studio panelsOff y claves
// planas; sin este mapeo, cambiar paneles/accesorios en el visor no
// llegaba al store y el enlace compartido perdía ese estado.
export function viewerPrefsToStudio(prefs = {}) {
  const { panels, accessories, labAssets, ...rest } = prefs ?? {};
  return { ...rest,
    ...(typeof panels === 'boolean' ? { panelsOff: !panels } : {}),
    ...(accessories && typeof accessories === 'object'
      ? Object.fromEntries(['powerOn', 'rearPanel', 'filters', 'screws']
          .filter(k => typeof accessories[k] === 'boolean')
          .map(k => [k, accessories[k]]))
      : {}) };
}

export function saveLocal(storage, state) {
  try {
    storage?.setItem(STUDIO_STORAGE_KEY, JSON.stringify(
      { v: 1, selection: state.selection, prefs: normalizePrefs(state.prefs),
        template: normalizeTemplate(state.template),
        centralParts: sanitizeCentralParts(state.centralParts),
        savedAt: new Date().toISOString() }));
    return true;
  } catch { return false; }
}
export function loadLocal(storage, catalog) {
  try {
    const data = JSON.parse(storage?.getItem(STUDIO_STORAGE_KEY) ?? 'null');
    if (data?.v !== 1 || !data.selection) return null;
    const centralParts = registerCentralParts(catalog, data.centralParts);
    return { selection: normalizeSelection(data.selection, catalog),
      prefs: normalizePrefs(data.prefs), template: normalizeTemplate(data.template),
      centralParts };
  } catch { return null; }
}

// Holguras para la ficha/inspección, desde las medidas documentadas
// de las piezas elegidas (sin inventar límites que no consten).
export function clearancesFor(selection, catalog) {
  const box = catalog.getPart(selection.case)?.spec;
  if (!box) return [];
  const gpu = catalog.getPart(selection.gpu)?.spec;
  const cooler = catalog.getPart(selection.cooler)?.spec;
  const psu = catalog.getPart(selection.psu)?.spec;
  const row = (type, sizeMm, limitMm) => ({ type, sizeMm: sizeMm ?? null,
    limitMm: limitMm ?? null,
    marginMm: sizeMm && limitMm ? limitMm - sizeMm : null,
    status: sizeMm && limitMm ? 'medido' : 'no-documentado' });
  return [row('gpu', gpu?.length, box.maxGpu), row('psu', psu?.length, box.maxPsu),
    cooler?.radiatorClass
      ? { type: 'cooler', sizeMm: null, limitMm: null, marginMm: null, status: 'radiador' }
      : row('cooler', cooler?.height, box.maxCooler)];
}

// NS015 · Biblioteca de montajes con nombre (local, sin cuentas ni
// precios): guardar, cargar, duplicar, renombrar, borrar, exportar e
// importar JSON. Puro sobre un storage inyectado, testeable.
export const STUDIO_LIBRARY_KEY = 'piezaclave-studio-library-v1';
export const STUDIO_LIBRARY_LIMIT = 24;
const readLibrary = storage => {
  try {
    const data = JSON.parse(storage?.getItem(STUDIO_LIBRARY_KEY) ?? '[]');
    return Array.isArray(data) ? data.filter(b => b?.id && b?.selection) : [];
  } catch { return []; }
};
const writeLibrary = (storage, list) => {
  try { storage?.setItem(STUDIO_LIBRARY_KEY, JSON.stringify(list)); return true; }
  catch { return false; }
};
export function listBuilds(storage) {
  return readLibrary(storage).map(({ id, name, savedAt, template }) =>
    ({ id, name, savedAt, template }));
}
export function saveNamedBuild(storage, name, state, now = new Date()) {
  const clean = String(name ?? '').trim().slice(0, 60) || 'Montaje sin nombre';
  const existing = readLibrary(storage);
  // NS016 P1: al llegar al límite NO se borra el montaje más antiguo
  // en silencio; se rechaza el guardado y la interfaz avisa.
  if (existing.length >= STUDIO_LIBRARY_LIMIT) return null;
  const entry = { id: 'b' + now.getTime().toString(36) + Math.random().toString(36).slice(2, 6),
    name: clean, savedAt: now.toISOString(), template: normalizeTemplate(state.template),
    selection: state.selection, prefs: normalizePrefs(state.prefs),
    centralParts: sanitizeCentralParts(state.centralParts) };
  return writeLibrary(storage, [entry, ...existing]) ? entry : null;
}
export function loadNamedBuild(storage, id, catalog) {
  const entry = readLibrary(storage).find(b => b.id === id);
  if (!entry) return null;
  const centralParts = registerCentralParts(catalog, entry.centralParts);
  return { name: entry.name, selection: normalizeSelection(entry.selection, catalog),
    prefs: normalizePrefs(entry.prefs), template: normalizeTemplate(entry.template),
    centralParts };
}
export function duplicateBuild(storage, id, now = new Date()) {
  const entry = readLibrary(storage).find(b => b.id === id);
  if (!entry) return null;
  return saveNamedBuild(storage, entry.name + ' (copia)', entry, now);
}
export function renameBuild(storage, id, name) {
  const clean = String(name ?? '').trim().slice(0, 60);
  if (!clean) return false;
  const list = readLibrary(storage);
  const entry = list.find(b => b.id === id);
  if (!entry) return false;
  entry.name = clean;
  return writeLibrary(storage, list);
}
export function deleteBuild(storage, id) {
  const list = readLibrary(storage).filter(b => b.id !== id);
  return writeLibrary(storage, list);
}
export function exportBuildJson(name, state) {
  return JSON.stringify({ app: 'piezaclave-3d-studio', v: 1,
    name: String(name ?? 'Montaje').slice(0, 60),
    selection: state.selection, prefs: normalizePrefs(state.prefs),
    template: normalizeTemplate(state.template),
    centralParts: sanitizeCentralParts(state.centralParts) }, null, 2);
}
export function importBuildJson(text, catalog) {
  try {
    const data = JSON.parse(text);
    if (data?.app !== 'piezaclave-3d-studio' || data?.v !== 1 || !data.selection) return null;
    const centralParts = registerCentralParts(catalog, data.centralParts);
    return { name: String(data.name ?? 'Montaje importado').slice(0, 60),
      selection: normalizeSelection(data.selection, catalog),
      prefs: normalizePrefs(data.prefs), template: normalizeTemplate(data.template),
      centralParts };
  } catch { return null; }
}
export function completeness(selection) {
  const ids = CATEGORY_IDS.filter(id => id !== 'fans');
  const chosen = ids.filter(id => selection?.[id] && selection[id] !== '-').length;
  return { chosen, total: ids.length, pct: Math.round(100 * chosen / ids.length),
    missing: ids.filter(id => !selection?.[id] || selection[id] === '-') };
}

// NS016 P2 · Presets estéticos guardables (solo preferencias visuales,
// sin piezas ni precios): guardar/aplicar/borrar con el mismo límite
// sin borrado silencioso que la biblioteca de montajes.
export const STUDIO_PRESETS_KEY = 'piezaclave-studio-presets-v1';
export const AESTHETIC_PREF_KEYS = ['rgb', 'rgbMode', 'rgbColor',
  'rgbBrightness', 'rgbZones', 'glass', 'labels', 'cableMode',
  'fanProfile', 'fanFlow', 'backdrop', 'lighting', 'autoRotate',
  'powerOn', 'rearPanel', 'filters', 'screws'];
const readPresets = storage => {
  try {
    const data = JSON.parse(storage?.getItem(STUDIO_PRESETS_KEY) ?? '[]');
    return Array.isArray(data) ? data.filter(p => p?.id && p?.prefs) : [];
  } catch { return []; }
};
export function listAestheticPresets(storage) {
  return readPresets(storage).map(({ id, name }) => ({ id, name }));
}
export function saveAestheticPreset(storage, name, prefs, now = new Date()) {
  const existing = readPresets(storage);
  if (existing.length >= STUDIO_LIBRARY_LIMIT) return null;
  const full = normalizePrefs(prefs);
  const entry = { id: 'p' + now.getTime().toString(36) + Math.random().toString(36).slice(2, 6),
    name: String(name ?? '').trim().slice(0, 60) || 'Preset sin nombre',
    prefs: Object.fromEntries(AESTHETIC_PREF_KEYS.map(k => [k, full[k]])) };
  try {
    storage?.setItem(STUDIO_PRESETS_KEY, JSON.stringify([entry, ...existing]));
    return entry;
  } catch { return null; }
}
export function loadAestheticPreset(storage, id) {
  const entry = readPresets(storage).find(p => p.id === id);
  return entry ? normalizePrefs(entry.prefs) : null;
}
export function deleteAestheticPreset(storage, id) {
  try {
    storage?.setItem(STUDIO_PRESETS_KEY,
      JSON.stringify(readPresets(storage).filter(p => p.id !== id)));
    return true;
  } catch { return false; }
}

// NS026 fase 5 · Comparación A/B pura, compartida por escritorio y
// móvil (antes la lógica vivía solo dentro de studio.js y el móvil
// delegaba en escritorio). Guardar/restaurar ya existía (saveLocal/
// loadLocal, biblioteca con nombre, export/import JSON); esto añade
// el A/B mínimo sin segundo almacén: A es una foto de la selección.
export function compareSelections(a, b, catalog) {
  const rows = [];
  for (const category of STUDIO_CATEGORIES) {
    const aId = a?.[category.id] ?? '-';
    const bId = b?.[category.id] ?? '-';
    if (aId === bId) continue;
    rows.push({ type: category.id, label: category.label,
      aId, bId,
      aModel: catalog?.getPart(aId)?.model ?? 'Sin elegir',
      bModel: catalog?.getPart(bId)?.model ?? 'Sin elegir' });
  }
  return { rows, diffs: rows.length, identical: rows.length === 0 };
}
export function createABCompare(catalog) {
  let buildA = null;
  return {
    saveA(selection) {
      buildA = normalizeSelection(selection, catalog);
      return { ...buildA };
    },
    clearA() { buildA = null; },
    hasA: () => buildA !== null,
    getA: () => buildA ? { ...buildA } : null,
    compare(selection) {
      if (!buildA) return null;
      return compareSelections(buildA,
        normalizeSelection(selection, catalog), catalog);
    },
  };
}
