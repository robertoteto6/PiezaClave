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
