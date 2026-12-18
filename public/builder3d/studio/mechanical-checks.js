// NS029 · Motor puro de comprobaciones mecánicas (estructura ABS018).
// Cada comprobación devuelve compatible / incompatible / desconocido
// con su evidencia. Sin dato declarado no hay aprobado: desconocido.
// Las estimaciones (isEstimate) nunca restringen ni aprueban encaje.

export const MECHANICAL_CHECKS_VERSION = '1.0.0';
export const ABS018_STRUCTURE = Object.freeze({
  id: 'ABS018', version: '1.0',
  statuses: Object.freeze(['compatible', 'incompatible', 'desconocido']),
  fields: Object.freeze(['id', 'label', 'status', 'detail', 'evidence']),
});

// Formatos de placa: dimensiones estándar declaradas (mm).
export const BOARD_FORMS = Object.freeze({
  atx: Object.freeze({ label: 'ATX', widthMm: 305, depthMm: 244, expansionSlots: 7 }),
  matx: Object.freeze({ label: 'Micro-ATX', widthMm: 244, depthMm: 244, expansionSlots: 4 }),
  itx: Object.freeze({ label: 'Mini-ITX', widthMm: 170, depthMm: 170, expansionSlots: 1 }),
  eatx: Object.freeze({ label: 'E-ATX', widthMm: 305, depthMm: 330, expansionSlots: 7 }),
});
export const PSU_FORMS = Object.freeze(['atx', 'sfx', 'sfx-l', 'tfx']);

const num = v => (Number.isFinite(v) && v > 0 ? v : null);
const isEstimate = v => v != null && typeof v === 'object' && v.isEstimate === true;
// Valor utilizable como restricción: número real declarado. Una
// estimación devuelve null (no constriñe) y se anota en el detalle.
const hardNum = v => (isEstimate(v) ? null : num(v));

const check = (id, label, status, detail, evidence = {}) => ({
  structure: ABS018_STRUCTURE.id, id, label, status, detail, evidence,
});

// Compara un valor contra un límite máximo declarado.
export function compareLimit(value, limit, { label = 'medida', unit = 'mm', allowZero = false } = {}) {
  const pick = x => (allowZero && Number.isFinite(x) && x >= 0 && !isEstimate(x) ? x : hardNum(x));
  const v = pick(value), l = pick(limit);
  if (v == null || l == null)
    return { status: 'desconocido', margin: null,
      detail: `${label}: falta ${v == null ? 'valor declarado' : 'límite declarado'}`
        + (isEstimate(value) || isEstimate(limit) ? ' (una estimación no constriñe)' : '') };
  return v <= l
    ? { status: 'compatible', margin: l - v, detail: `${label} ${v} ${unit} ≤ ${l} ${unit} (margen ${l - v})` }
    : { status: 'incompatible', margin: l - v, detail: `${label} ${v} ${unit} > ${l} ${unit} (excede ${v - l})` };
}

// Separadores: solo se valida si caja y placa declaran posiciones
// [x,y] en mm; cada agujero de placa debe tener separador coincidente
// (tolerancia 1 mm) y no debe sobrar separador bajo la placa sin
// agujero (riesgo de corto). Sin posiciones: desconocido.
export function checkStandoffs(boardHolesMm, caseStandoffsMm, toleranceMm = 1) {
  const valid = a => Array.isArray(a) && a.length > 0
    && a.every(p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite));
  if (!valid(boardHolesMm) || !valid(caseStandoffsMm))
    return check('separadores', 'Separadores de placa', 'desconocido',
      'Faltan posiciones declaradas de agujeros o separadores');
  const near = (p, list) => list.some(q => Math.hypot(p[0] - q[0], p[1] - q[1]) <= toleranceMm);
  const missing = boardHolesMm.filter(p => !near(p, caseStandoffsMm));
  const extra = caseStandoffsMm.filter(p => !near(p, boardHolesMm));
  if (missing.length || extra.length)
    return check('separadores', 'Separadores de placa', 'incompatible',
      `${missing.length} agujeros sin separador, ${extra.length} separadores sin agujero (riesgo de corto)`,
      { missing, extra });
  return check('separadores', 'Separadores de placa', 'compatible',
    `${boardHolesMm.length} separadores coinciden con los agujeros`, {});
}

// build: { case:{boardForms, maxGpuLengthMm, maxCoolerHeightMm,
//   maxPsuLengthMm, psuForms, radiatorMounts:{frontal:[240,360]},
//   fanMounts:{frontal:[120,140]}, driveBays35, driveBays25,
//   expansionSlots, standoffsMm, gpuSlotsAvailable,
//   frontRadiatorClearanceMm, topRadiatorClearanceMm },
//  board:{form, dimmSlots, m2Slots, sataPorts, holesMm},
//  gpu:{lengthMm, thicknessMm, occupiedSlots, powerConnectorSide,
//       connectorClearanceMm}, cooler:{heightMm, ramClearanceMm},
//  psu:{form, lengthMm}, radiator:{classMm, face, thicknessMm,
//       fanThicknessMm}, fans:[{sizeMm, face}], ram:{modules, heightMm},
//  drives:{count35, count25, m2Count, sataCount} }
export function checkMechanical(build = {}) {
  const c = build.case ?? {}, b = build.board ?? {}, gpu = build.gpu ?? {};
  const cooler = build.cooler ?? {}, psu = build.psu ?? {};
  const rad = build.radiator ?? {}, ram = build.ram ?? {}, drives = build.drives ?? {};
  const out = [];
  const push = (id, label, r) => out.push(check(id, label, r.status, r.detail,
    r.margin != null ? { margin: r.margin } : {}));

  // Formato de placa vs caja.
  if (!BOARD_FORMS[b.form] || !Array.isArray(c.boardForms))
    out.push(check('formato-placa', 'Formato de placa', 'desconocido',
      'Falta formato de placa o lista de formatos admitidos por la caja'));
  else out.push(check('formato-placa', 'Formato de placa',
    c.boardForms.includes(b.form) ? 'compatible' : 'incompatible',
    `${BOARD_FORMS[b.form].label} (${BOARD_FORMS[b.form].widthMm}×${BOARD_FORMS[b.form].depthMm} mm)`
    + (c.boardForms.includes(b.form) ? ' admitida por la caja' : ' no admitida por la caja')));

  out.push(checkStandoffs(b.holesMm, c.standoffsMm));
  push('gpu-largo', 'Largo de gráfica', compareLimit(gpu.lengthMm, c.maxGpuLengthMm, { label: 'gráfica' }));
  push('disipador-alto', 'Alto de disipador', compareLimit(cooler.heightMm, c.maxCoolerHeightMm, { label: 'disipador' }));
  // NS029 ciclo 04:40 (P0 Core): el alto no basta. Fondo de torre
  // frente a la distancia socket->panel trasero declarada: sin
  // fondo o sin distancia, desconocido (nunca aprobado por omision).
  push('disipador-fondo', 'Fondo de disipador al panel trasero',
    compareLimit(
      hardNum(cooler.depthMm) ? cooler.depthMm / 2 : null,
      cooler.socketToRearMm,
      { label: 'semifondo de torre al panel trasero' }));

  // Ocupación de ranuras de la GPU vs ranuras disponibles.
  const occ = hardNum(gpu.occupiedSlots)
    ?? (hardNum(gpu.thicknessMm) ? Math.ceil(gpu.thicknessMm / 20.32) : null);
  push('gpu-ranuras', 'Ranuras ocupadas por la gráfica',
    compareLimit(occ, c.gpuSlotsAvailable ?? c.expansionSlots, { label: 'ocupación', unit: 'ranuras' }));

  // Holgura del conector de alimentación de la GPU (lateral/superior).
  if (gpu.powerConnectorSide == null)
    out.push(check('gpu-conector', 'Holgura del conector de gráfica', 'desconocido',
      'Posición del conector de alimentación no declarada'));
  else push('gpu-conector', 'Holgura del conector de gráfica',
    compareLimit(gpu.connectorClearanceNeededMm, gpu.connectorClearanceMm,
      { label: `holgura conector ${gpu.powerConnectorSide}` }));

  // Fuente: formato y largo.
  if (!PSU_FORMS.includes(psu.form) || !Array.isArray(c.psuForms))
    out.push(check('fuente-formato', 'Formato de fuente', 'desconocido',
      'Falta formato de fuente o de formatos admitidos por la caja'));
  else out.push(check('fuente-formato', 'Formato de fuente',
    c.psuForms.includes(psu.form) ? 'compatible' : 'incompatible',
    `Fuente ${psu.form.toUpperCase()} ${c.psuForms.includes(psu.form) ? 'admitida' : 'no admitida'} por la caja`));
  push('fuente-largo', 'Largo de fuente', compareLimit(psu.lengthMm, c.maxPsuLengthMm, { label: 'fuente' }));

  // Radiador: banco declarado en esa cara + grosor total con ventiladores.
  if (rad.classMm == null && rad.face == null)
    out.push(check('radiador', 'Radiador', 'desconocido', 'Sin radiador declarado'));
  else {
    const mounts = c.radiatorMounts?.[rad.face];
    if (!Array.isArray(mounts))
      out.push(check('radiador', 'Radiador', 'desconocido',
        `La caja no declara bancos de radiador en ${rad.face ?? '(cara sin declarar)'}`));
    else if (!mounts.includes(rad.classMm))
      out.push(check('radiador', 'Radiador', 'incompatible',
        `Radiador ${rad.classMm} no admitido en ${rad.face} (admitidos: ${mounts.join('/')})`));
    else {
      const total = hardNum(rad.thicknessMm) && hardNum(rad.fanThicknessMm)
        ? rad.thicknessMm + rad.fanThicknessMm : null;
      const clearance = rad.face === 'frontal' ? c.frontRadiatorClearanceMm
        : rad.face === 'superior' ? c.topRadiatorClearanceMm : null;
      const r = compareLimit(total, clearance, { label: 'radiador+ventiladores' });
      out.push(check('radiador', 'Radiador',
        r.status === 'incompatible' ? 'incompatible' : r.status,
        `Banco ${rad.classMm} en ${rad.face} declarado; ${r.detail}`));
    }
  }

  // Ventiladores por cara.
  const fans = Array.isArray(build.fans) ? build.fans : [];
  if (fans.length === 0)
    out.push(check('ventiladores', 'Ventiladores', 'desconocido', 'Sin ventiladores declarados'));
  else {
    let status = 'compatible', detail = `${fans.length} ventiladores con banco declarado`;
    for (const f of fans) {
      const mounts = c.fanMounts?.[f.face];
      if (!Array.isArray(mounts)) { status = 'desconocido'; detail = `Caja sin bancos declarados en ${f.face}`; break; }
      if (!mounts.includes(f.sizeMm)) { status = 'incompatible'; detail = `Ventilador ${f.sizeMm} mm sin banco en ${f.face}`; break; }
    }
    out.push(check('ventiladores', 'Ventiladores', status, detail));
  }

  // Bahías y bancos.
  push('bahias-35', 'Bahías 3,5″', compareLimit(drives.count35, c.driveBays35, { label: 'unidades 3,5″', unit: 'bahías', allowZero: true }));
  push('bahias-25', 'Bahías 2,5″', compareLimit(drives.count25, c.driveBays25, { label: 'unidades 2,5″', unit: 'bahías', allowZero: true }));
  push('bancos-ram', 'Bancos de memoria', compareLimit(ram.modules, b.dimmSlots, { label: 'módulos RAM', unit: 'bancos', allowZero: true }));
  push('bancos-m2', 'Ranuras M.2', compareLimit(drives.m2Count, b.m2Slots, { label: 'unidades M.2', unit: 'ranuras', allowZero: true }));
  push('puertos-sata', 'Puertos SATA', compareLimit(drives.sataCount, b.sataPorts, { label: 'unidades SATA', unit: 'puertos', allowZero: true }));

  // Holgura RAM bajo disipador/radiador.
  push('holgura-ram', 'Holgura de memoria',
    compareLimit(ram.heightMm, cooler.ramClearanceMm, { label: 'alto RAM bajo disipador' }));

  const status = out.some(x => x.status === 'incompatible') ? 'incompatible'
    : out.some(x => x.status === 'desconocido') ? 'desconocido' : 'compatible';
  return {
    structure: ABS018_STRUCTURE.id, status, checks: out,
    counts: {
      compatible: out.filter(x => x.status === 'compatible').length,
      incompatible: out.filter(x => x.status === 'incompatible').length,
      desconocido: out.filter(x => x.status === 'desconocido').length,
    },
  };
}

// Fixture sintético de laboratorio (medidas ficticias de ejemplo).
export const SYNTHETIC_MECHANICAL_FIXTURE = Object.freeze({
  case: {
    boardForms: ['atx', 'matx', 'itx'], maxGpuLengthMm: 330,
    maxCoolerHeightMm: 165, maxPsuLengthMm: 200, psuForms: ['atx'],
    radiatorMounts: { frontal: [240, 360], superior: [240] },
    fanMounts: { frontal: [120, 140], trasera: [120] },
    driveBays35: 2, driveBays25: 2, expansionSlots: 7,
    frontRadiatorClearanceMm: 60,
    standoffsMm: [[0, 0], [200, 0], [0, 150], [200, 150]],
  },
  board: { form: 'atx', dimmSlots: 4, m2Slots: 2, sataPorts: 6,
    holesMm: [[0, 0], [200, 0], [0, 150], [200, 150]] },
  gpu: { lengthMm: 300, thicknessMm: 55, powerConnectorSide: 'superior',
    connectorClearanceNeededMm: 35, connectorClearanceMm: 45 },
  cooler: { heightMm: 155, ramClearanceMm: 45, depthMm: 88, socketToRearMm: 90 },
  psu: { form: 'atx', lengthMm: 160 },
  radiator: { classMm: 360, face: 'frontal', thicknessMm: 30, fanThicknessMm: 25 },
  fans: [{ sizeMm: 120, face: 'trasera' }],
  ram: { modules: 2, heightMm: 40 },
  drives: { count35: 1, count25: 1, m2Count: 1, sataCount: 2 },
});
