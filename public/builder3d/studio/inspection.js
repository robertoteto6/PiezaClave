// NS026 fase 5 · Inspección pura: guía de conexiones desde las rutas
// existentes del motor, airflow visual ilustrativo y resumen del
// registro mecánico provisional. Sin DOM ni motor: consume lo que
// viewer.getWiring()/getFans() ya exponen; no inventa rutas, caudales
// ni temperaturas. La UI (escritorio y móvil) pinta estas filas.

import {
  entries as MECHANICAL_ENTRIES, MECHANICAL_REGISTRY_VERSION,
  MECHANICAL_SOURCE,
} from '../mechanical-registry.js';

export const AIRFLOW_DISCLAIMER =
  'Flujo de aire ilustrativo: orienta sobre entrada/salida según el ' +
  'emplazamiento; no es una simulación térmica ni de caudal y no ' +
  'predice temperaturas.';

const CABLE_LABELS = {
  'atx24': 'Alimentación principal de la placa',
  'eps': 'Alimentación del procesador',
  'gpu-power': 'Alimentación de la gráfica',
  'gpu-power-excess': 'Alimentación de la gráfica',
  'sata-power': 'Alimentación SATA', 'sata-data': 'Datos SATA',
  'front-panel': 'Frontal de la caja', 'front-usb3': 'USB frontal',
  'front-audio': 'Audio frontal', 'fan-rear': 'Ventilador trasero',
  'fan-front': 'Ventilador frontal', 'argb-chain': 'Luz de los ventiladores',
  'aio-control-usb': 'Control de la refrigeración líquida',
  'aio-pump': 'Bomba de la refrigeración líquida',
  'aio-fans': 'Ventiladores del radiador',
  'cooler-fan': 'Ventilador del disipador',
  'hose': 'Mangueras del circuito líquido',
  'psu-cables': 'Cables de la fuente', 'board-cables': 'Cables de la placa',
};
export const cableGroupOf = id => String(id ?? '').replace(/-\d+$/, '');
export const cableLabelFor = id =>
  CABLE_LABELS[cableGroupOf(id)] ?? CABLE_LABELS[String(id ?? '')] ??
  'Cable del montaje';

// Guía de conexiones: una fila por grupo de ruta real del motor, con
// origen → destino solo si el motor los documenta (si no, se dice
// «sin documentar», nunca se adivina el conector). Las rutas omitidas
// se listan con su causa: omitido honesto > cable fingido.
export function cableGuide(wiring) {
  const routes = Array.isArray(wiring?.routeStyles) ? wiring.routeStyles
    : Array.isArray(wiring?.routes) ? wiring.routes : [];
  const omitted = Array.isArray(wiring?.omitted) ? wiring.omitted : [];
  const seen = new Set();
  const rows = [];
  for (const route of routes) {
    const group = cableGroupOf(route?.id);
    if (!group || seen.has(group)) continue;
    seen.add(group);
    rows.push({
      group, label: route.label ?? cableLabelFor(route.id),
      from: route.from ?? null, to: route.to ?? null,
      routeText: (route.from ?? 'Origen sin documentar') + ' → ' +
        (route.to ?? 'Destino sin documentar'),
      sectionMm: Array.isArray(route.sectionMm) ? route.sectionMm : null,
      minBendMm: Number.isFinite(route.minBendMm) ? route.minBendMm : null,
      supports: Number.isFinite(route.supports) ? route.supports : null,
      status: 'conectado',
    });
  }
  const omittedRows = omitted.map(item => ({
    group: cableGroupOf(item?.id), label: cableLabelFor(item?.id),
    cause: String(item?.detail ?? '').trim() ||
      'sin recorrido seguro con estas piezas',
    status: 'omitido',
  }));
  return {
    rows, omitted: omittedRows,
    connectionMarkers: wiring?.connectionMarkers ?? 0,
    summary: rows.length + ' conexiones con recorrido, ' +
      omittedRows.length + ' omitidas',
    note: 'Guía desde las rutas calculadas por el motor; la vista ' +
      'Trasera muestra el canal tras la bandeja y sus sujeciones.',
  };
}

const fanLabel = id => {
  const raw = String(id ?? '');
  const num = raw.match(/(\d+)$/);
  const suffix = num ? ' ' + (Number(num[1]) + 1) : '';
  if (/front|frontal/.test(raw)) return 'Ventilador frontal' + suffix;
  if (/rear|traser/.test(raw)) return 'Ventilador trasero' + suffix;
  if (/top|superior/.test(raw)) return 'Ventilador superior' + suffix;
  if (/bottom|inferior/.test(raw)) return 'Ventilador inferior' + suffix;
  if (/gpu/.test(raw)) return 'Ventilador de la gráfica' + suffix;
  if (/radiator|aio/.test(raw)) return 'Ventilador del radiador' + suffix;
  if (/cooler|cpu/.test(raw)) return 'Ventilador del disipador' + suffix;
  if (/psu|fuente/.test(raw)) return 'Ventilador de la fuente' + suffix;
  return 'Ventilador del montaje' + suffix;
};
const flowOf = id => {
  const raw = String(id ?? '');
  if (/front|frontal|bottom|inferior/.test(raw))
    return { direction: 'entrada', text: 'entrada de aire' };
  if (/rear|traser|top|superior/.test(raw))
    return { direction: 'salida', text: 'salida de aire' };
  if (/gpu/.test(raw))
    return { direction: 'interno', text: 'hacia el disipador de la gráfica' };
  if (/cooler|cpu|radiator|aio/.test(raw))
    return { direction: 'interno', text: 'a través del disipador/radiador' };
  return { direction: 'desconocido', text: 'flujo según emplazamiento' };
};

// Airflow visual: clasifica por emplazamiento, sin caudal ni grados.
// El «balance» cuenta ventiladores, no CFM: se etiqueta como conteo.
export function airflowGuide(fans) {
  const rows = (Array.isArray(fans) ? fans : []).map(fan => {
    const id = fan?.placementId ?? fan?.id ?? '';
    const flow = flowOf(id);
    return { placementId: id, label: fanLabel(id),
      direction: flow.direction, text: flow.text };
  });
  const count = d => rows.filter(r => r.direction === d).length;
  return {
    rows, disclaimer: AIRFLOW_DISCLAIMER, illustrative: true,
    counts: { entrada: count('entrada'), salida: count('salida'),
      interno: count('interno'), desconocido: count('desconocido') },
    balanceText: rows.length
      ? count('entrada') + ' de entrada y ' + count('salida') +
        ' de salida (conteo de ventiladores, no caudal)'
      : 'Sin ventiladores en el montaje actual.',
  };
}

// Registro mecánico provisional (ABS-016): resumen honesto para UI y
// docs. Provisional = pendiente de verificación primaria; las
// estimaciones/vacíos nunca son constraint (lo impone el registro).
export function mechanicalProvisionalSummary(list = MECHANICAL_ENTRIES) {
  const byClass = { A: 0, B: 0, C: 0 };
  let constraints = 0, pending = 0;
  for (const entry of list) {
    if (byClass[entry.class] !== undefined) byClass[entry.class]++;
    if (entry.constraint) constraints++;
    if (entry.value === null) pending++;
  }
  return {
    version: MECHANICAL_REGISTRY_VERSION, source: MECHANICAL_SOURCE,
    provisional: true, total: list.length, byClass, constraints,
    nonConstraints: list.length - constraints, pendingValues: pending,
    note: 'Registro provisional pendiente de verificación primaria ' +
      'contra norma/datasheet; estimaciones y vacíos no bloquean ' +
      'compatibilidad ni fuerzan geometría.',
  };
}

// NS029 · Perfiles de luz por uso. Los id internos son los de
// siempre (compatibilidad con preferencias guardadas); la etiqueta
// es la que ve el usuario en escritorio y móvil.
export const LIGHTING_PROFILES = [
  { id: 'neutra', label: 'Estudio', hint: 'Equilibrada, para mirar el conjunto' },
  { id: 'fria', label: 'Interior', hint: 'Refuerza placa, gráfica y cables tras el cristal' },
  { id: 'calida', label: 'RGB', hint: 'Sala tenue; enciende la luz de las piezas' },
  { id: 'foto', label: 'Inspección', hint: 'Blanco plano y neutro, sin tinte' },
];

// NS029 · Diagnóstico de modelos en texto honesto: qué se dibuja con
// GLB (con su versión de archivo si el motor la trae) y qué es
// procedural, pendiente o con sustitución. No afirma fidelidad.
export function modelDiagnosticSummary(components) {
  const rows = Object.values(components ?? {}).map(c => {
    const assets = Array.isArray(c?.assets) ? c.assets : [];
    const versions = [...new Set(assets.map(a =>
      String(a).match(/__v([0-9.]+)\.glb$/)?.[1]).filter(Boolean))];
    const state = c?.pending ? 'cargando GLB'
      : c?.rendered === 'glb' ? 'GLB' + (versions.length ? ' v' + versions.join('/') : '')
      : 'procedural';
    return { type: c?.type ?? '', label: c?.label ?? c?.type ?? 'Pieza',
      state, fallbackReason: c?.fallbackReason ?? null,
      text: (c?.label ?? c?.type ?? 'Pieza') + ' · ' + state +
        (c?.fallbackReason ? ' · sustitución: ' + c.fallbackReason : '') };
  });
  const glb = rows.filter(r => r.state.startsWith('GLB')).length;
  return { rows, glb, total: rows.length,
    summary: glb + ' de ' + rows.length + ' piezas con modelo GLB; ' +
      'el resto es representación procedural ilustrativa.' };
}
