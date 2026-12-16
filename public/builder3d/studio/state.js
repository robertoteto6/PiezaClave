// NS014 · Estado de aplicación de PiezaClave 3D Studio.
//
// Puro y testeable sin DOM: selección + preferencias, historial
// deshacer/rehacer, serialización para enlace compartible y para
// guardado local. La interfaz (studio.js) solo pinta este estado.
import { STUDIO_CATEGORIES, DEFAULT_SELECTION } from './catalog.js';

export const STUDIO_STORAGE_KEY = 'piezaclave-studio-build-v1';
export const WORKSPACES = [
  { id: 'montaje', label: 'Montaje' },
  { id: 'estetica', label: 'Estética' },
  { id: 'inspeccion', label: 'Inspección' },
  { id: 'presupuesto', label: 'Presupuesto' },
];
const CATEGORY_IDS = STUDIO_CATEGORIES.map(c => c.id);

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
    prefs: { quality: 'auto', glass: true, labels: false, measures: false,
      rgb: false, rgbMode: 'rainbow', cableMode: 'standard',
      exploded: 0, workspace: 'montaje', ...(prefs ?? {}) },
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
        return commit({ ...current, template: name });
      }
      return commit({ ...current, template: name,
        selection: normalizeSelection(template.selection, catalog),
        prefs: { ...current.prefs, quality: template.quality ?? current.prefs.quality } });
    },
    setPrefs(patch) {
      // Las preferencias visuales no ensucian el historial de piezas.
      current = { ...current, prefs: { ...current.prefs, ...patch } };
      return snapshot();
    },
    restore(saved) {
      if (!saved?.selection) return snapshot();
      return commit({ selection: normalizeSelection(saved.selection, catalog),
        prefs: { ...current.prefs, ...(saved.prefs ?? {}) },
        template: saved.template ?? 'personalizado' });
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

// Enlace compartible: ?build=<base64url(JSON)> (+ preset/debug se
// conservan fuera). Sin precios ni datos personales.
export function encodeBuild(state) {
  const json = JSON.stringify({ v: 1, selection: state.selection,
    prefs: state.prefs, template: state.template });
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
    return { selection: normalizeSelection(data.selection, catalog),
      prefs: data.prefs ?? {}, template: data.template ?? 'personalizado' };
  } catch { return null; }
}

export function saveLocal(storage, state) {
  try {
    storage?.setItem(STUDIO_STORAGE_KEY, JSON.stringify(
      { v: 1, selection: state.selection, prefs: state.prefs,
        template: state.template, savedAt: new Date().toISOString() }));
    return true;
  } catch { return false; }
}
export function loadLocal(storage, catalog) {
  try {
    const data = JSON.parse(storage?.getItem(STUDIO_STORAGE_KEY) ?? 'null');
    if (data?.v !== 1 || !data.selection) return null;
    return { selection: normalizeSelection(data.selection, catalog),
      prefs: data.prefs ?? {}, template: data.template ?? 'personalizado' };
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
  const entry = { id: 'b' + now.getTime().toString(36) + Math.random().toString(36).slice(2, 6),
    name: clean, savedAt: now.toISOString(), template: state.template ?? 'personalizado',
    selection: state.selection, prefs: state.prefs };
  const list = [entry, ...readLibrary(storage)].slice(0, 24);
  return writeLibrary(storage, list) ? entry : null;
}
export function loadNamedBuild(storage, id, catalog) {
  const entry = readLibrary(storage).find(b => b.id === id);
  if (!entry) return null;
  return { name: entry.name, selection: normalizeSelection(entry.selection, catalog),
    prefs: entry.prefs ?? {}, template: entry.template ?? 'personalizado' };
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
    selection: state.selection, prefs: state.prefs,
    template: state.template ?? 'personalizado' }, null, 2);
}
export function importBuildJson(text, catalog) {
  try {
    const data = JSON.parse(text);
    if (data?.app !== 'piezaclave-3d-studio' || data?.v !== 1 || !data.selection) return null;
    return { name: String(data.name ?? 'Montaje importado').slice(0, 60),
      selection: normalizeSelection(data.selection, catalog),
      prefs: data.prefs ?? {}, template: data.template ?? 'personalizado' };
  } catch { return null; }
}
export function completeness(selection) {
  const ids = CATEGORY_IDS.filter(id => id !== 'fans');
  const chosen = ids.filter(id => selection?.[id] && selection[id] !== '-').length;
  return { chosen, total: ids.length, pct: Math.round(100 * chosen / ids.length),
    missing: ids.filter(id => !selection?.[id] || selection[id] === '-') };
}
