// NS029 · Motor puro de diagnóstico de cableado.
// Detecta desconectados, conectores incorrectos, rutas incompletas,
// falta de anclaje, intersecciones geométricas y holgura desconocida.
// Regla central: desconocido NO es compatible. Un cable sin datos de
// holgura o de extremos jamás se da por bueno.

export const CABLE_DIAGNOSTICS_VERSION = '1.0.0';

// Tipos de cable y extremos esperados (clases de conector, no marcas).
export const CABLE_KINDS = Object.freeze({
  'atx-24': Object.freeze({ label: 'ATX 24 pines', from: ['psu'], to: ['board-atx-24'] }),
  'eps-8': Object.freeze({ label: 'EPS CPU 8 pines', from: ['psu'], to: ['board-eps-8', 'board-eps-4+4'] }),
  'pcie-8': Object.freeze({ label: 'PCIe 8 pines', from: ['psu'], to: ['gpu-pcie-8', 'gpu-pcie-6+2'] }),
  'pcie-6': Object.freeze({ label: 'PCIe 6 pines', from: ['psu'], to: ['gpu-pcie-6'] }),
  '12v-2x6': Object.freeze({ label: '12V-2x6', from: ['psu-12v-2x6'], to: ['gpu-12v-2x6'] }),
  'sata-power': Object.freeze({ label: 'SATA alimentación', from: ['psu'], to: ['drive-sata-power'] }),
  'sata-data': Object.freeze({ label: 'SATA datos', from: ['board-sata'], to: ['drive-sata-data'] }),
  'usb2-header': Object.freeze({ label: 'USB 2.0 frontal', from: ['board-usb2'], to: ['case-usb2'] }),
  'usb3-header': Object.freeze({ label: 'USB 3.x frontal', from: ['board-usb3'], to: ['case-usb3'] }),
  'usb-c-header': Object.freeze({ label: 'USB-C frontal', from: ['board-usb-c'], to: ['case-usb-c'] }),
  'hd-audio': Object.freeze({ label: 'Audio HD frontal', from: ['board-hd-audio'], to: ['case-hd-audio'] }),
  'pwm-fan': Object.freeze({ label: 'Ventilador PWM', from: ['board-fan-header', 'fan-hub'], to: ['fan-pwm'] }),
  'argb-3pin': Object.freeze({ label: 'ARGB 3 pines 5V', from: ['board-argb-3pin', 'argb-hub'], to: ['argb-device'] }),
  'rgb-4pin': Object.freeze({ label: 'RGB 4 pines 12V', from: ['board-rgb-4pin'], to: ['rgb-device'] }),
  'front-panel': Object.freeze({ label: 'Panel frontal', from: ['board-front-panel'], to: ['case-front-panel'] }),
});

const isVec3 = v => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite);

// Distancia mínima entre dos segmentos 3D (mm). 0 = se tocan/cruzan.
export function segmentSegmentDistance(p1, p2, p3, p4) {
  const sub = (a, b) => a.map((v, i) => v - b[i]);
  const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
  const d1 = sub(p2, p1), d2 = sub(p4, p3), r = sub(p1, p3);
  const a = dot(d1, d1), e = dot(d2, d2), f = dot(d2, r);
  let s, t;
  if (a <= 1e-12 && e <= 1e-12) return Math.hypot(...r);
  if (a <= 1e-12) { s = 0; t = Math.min(1, Math.max(0, f / e)); }
  else {
    const c = dot(d1, r);
    if (e <= 1e-12) { t = 0; s = Math.min(1, Math.max(0, -c / a)); }
    else {
      const b = dot(d1, d2), denom = a * e - b * b;
      s = denom > 1e-12 ? Math.min(1, Math.max(0, (b * f - c * e) / denom)) : 0;
      t = (b * s + f) / e;
      if (t < 0) { t = 0; s = Math.min(1, Math.max(0, -c / a)); }
      else if (t > 1) { t = 1; s = Math.min(1, Math.max(0, (b - c) / a)); }
    }
  }
  const c1 = p1.map((v, i) => v + d1[i] * s);
  const c2 = p3.map((v, i) => v + d2[i] * t);
  return Math.hypot(...sub(c1, c2));
}

// ¿Un segmento atraviesa una caja envolvente {min:[x,y,z],max:[x,y,z]}?
export function segmentIntersectsBox(p, q, box) {
  if (!isVec3(p) || !isVec3(q) || !isVec3(box?.min) || !isVec3(box?.max)) return false;
  let tMin = 0, tMax = 1;
  for (let i = 0; i < 3; i++) {
    const d = q[i] - p[i];
    if (Math.abs(d) < 1e-12) {
      if (p[i] < box.min[i] || p[i] > box.max[i]) return false;
    } else {
      let t1 = (box.min[i] - p[i]) / d, t2 = (box.max[i] - p[i]) / d;
      if (t1 > t2) [t1, t2] = [t2, t1];
      tMin = Math.max(tMin, t1); tMax = Math.min(tMax, t2);
      if (tMin > tMax) return false;
    }
  }
  return true;
}

const segmentsOf = route => {
  const pts = (Array.isArray(route) ? route : []).filter(isVec3);
  const segs = [];
  for (let i = 0; i + 1 < pts.length; i++) segs.push([pts[i], pts[i + 1]]);
  return { pts, segs };
};

// Diagnóstico de un cable.
// cable: { id, kind, from:{connector,connected}, to:{...},
//          routeMm:[[x,y,z],...], anchors:[...], clearanceMm:number|null,
//          minClearanceMm?:number, required?:boolean }
// context: { obstacles:[{id,min,max}], otherCables:[cable...],
//            touchThresholdMm?:number }
export function diagnoseCable(cable, context = {}) {
  const issues = [];
  const add = (code, severity, detail) => issues.push({ code, severity, detail });
  const spec = CABLE_KINDS[cable?.kind] ?? null;
  if (!spec) add('tipo-desconocido', 'desconocido',
    `Tipo de cable no reconocido: ${cable?.kind ?? '(ausente)'}`);

  for (const side of ['from', 'to']) {
    const end = cable?.[side];
    if (!end || end.connected !== true)
      add('desconectado', 'error', `Extremo ${side} sin conectar`);
    else if (spec && !spec[side].includes(end.connector))
      add('conector-incorrecto', 'error',
        `Extremo ${side}: conector ${end.connector ?? '(sin declarar)'} no válido para ${spec.label}; esperado ${spec[side].join(' o ')}`);
    else if (!end.connector)
      add('conector-desconocido', 'desconocido', `Extremo ${side} sin clase de conector declarada`);
  }
  // ARGB 5V en cabecera RGB 12V (y viceversa) ya cae en
  // conector-incorrecto: las clases no se solapan a propósito.

  const { pts, segs } = segmentsOf(cable?.routeMm);
  if (pts.length < 2)
    add('ruta-incompleta', 'error', 'La ruta necesita al menos origen y destino en mm');
  else if (cable.routeComplete === false)
    add('ruta-incompleta', 'error', 'Ruta marcada como incompleta');

  if (!Array.isArray(cable?.anchors) || cable.anchors.length === 0)
    add('sin-anclaje', 'aviso', 'Sin puntos de anclaje/sujeción declarados');

  if (cable?.clearanceMm == null || !Number.isFinite(cable.clearanceMm))
    add('holgura-desconocida', 'desconocido',
      'Holgura no medida: no se puede dar por compatible');
  else if (Number.isFinite(cable.minClearanceMm) && cable.clearanceMm < cable.minClearanceMm)
    add('holgura-insuficiente', 'error',
      `Holgura ${cable.clearanceMm} mm < mínimo ${cable.minClearanceMm} mm`);

  for (const ob of context.obstacles ?? [])
    if (segs.some(([p, q]) => segmentIntersectsBox(p, q, ob)))
      add('interseccion', 'error', `La ruta atraviesa el obstáculo ${ob.id ?? '(sin id)'}`);

  const threshold = Number.isFinite(context.touchThresholdMm) ? context.touchThresholdMm : 1;
  for (const other of context.otherCables ?? []) {
    if (!other || other.id === cable?.id) continue;
    const otherSegs = segmentsOf(other.routeMm).segs;
    const touches = segs.some(([p, q]) =>
      otherSegs.some(([r, s]) => segmentSegmentDistance(p, q, r, s) < threshold));
    if (touches)
      add('interseccion', 'aviso', `La ruta toca o cruza el cable ${other.id ?? '(sin id)'}`);
  }

  const status = issues.some(i => i.severity === 'error') ? 'incompatible'
    : issues.some(i => i.severity === 'desconocido') ? 'desconocido'
    : issues.length ? 'con-avisos' : 'compatible';
  return { id: cable?.id ?? null, kind: cable?.kind ?? null, status, issues };
}

// Diagnóstico de conjunto: el estado global es el peor de los cables
// requeridos. Sin cables requeridos declarados, el resultado es
// desconocido (no se aprueba un montaje vacío).
export function diagnoseCables(cables = [], context = {}) {
  const list = Array.isArray(cables) ? cables : [];
  const results = list.map(c => diagnoseCable(c, {
    ...context, otherCables: list.filter(o => o !== c),
  }));
  const required = results.filter((r, i) => list[i]?.required !== false);
  const status = required.length === 0 ? 'desconocido'
    : required.some(r => r.status === 'incompatible') ? 'incompatible'
    : required.some(r => r.status === 'desconocido') ? 'desconocido'
    : required.some(r => r.status === 'con-avisos') ? 'con-avisos' : 'compatible';
  return {
    status, results,
    counts: {
      total: results.length,
      incompatible: results.filter(r => r.status === 'incompatible').length,
      desconocido: results.filter(r => r.status === 'desconocido').length,
      compatible: results.filter(r => r.status === 'compatible').length,
    },
  };
}

// Fixtures sintéticos de laboratorio.
export const SYNTHETIC_CABLE_FIXTURES = Object.freeze([
  Object.freeze({
    id: 'synth-atx', kind: 'atx-24', required: true,
    from: { connector: 'psu', connected: true },
    to: { connector: 'board-atx-24', connected: true },
    routeMm: [[0, 0, 0], [80, 0, 40], [160, 60, 40]],
    anchors: ['brida-1'], clearanceMm: 12, minClearanceMm: 5,
  }),
  Object.freeze({
    id: 'synth-argb-mal', kind: 'argb-3pin', required: true,
    from: { connector: 'board-rgb-4pin', connected: true },
    to: { connector: 'argb-device', connected: true },
    routeMm: [[0, 100, 0], [50, 100, 0]], anchors: [], clearanceMm: null,
  }),
]);
