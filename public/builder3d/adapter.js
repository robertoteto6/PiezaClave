// Adaptador PiezaClave -> visor 3D (Fase 2).
//
// El configurador es la única fuente de verdad: este módulo es puro, no guarda
// estado y solo traduce la selección actual (ids por categoría) a parámetros
// de representación. Nunca inventa datos: cada parámetro procede de un campo
// documentado del catálogo, de la definición estándar de un formato
// (ATX/mATX/Mini-ITX, SFX, M.2 2280...) o se marca explícitamente como
// genérico/ilustrativo en `generic`.
//
// Niveles de fidelidad por pieza:
// - 'parametrizada': dimensiones principales documentadas en el catálogo.
// - 'parcial': parte documentada (formato/límites) y parte genérica.
// - 'ilustrativa': recreación genérica de la categoría.
// - 'exacta-glb': modelo GLB con licencia verificada (ver models.js); el
//   adaptador nunca asigna este nivel, solo lo hace el cargador GLB.

export const BUILDER3D_CATEGORIES = ['cpu', 'gpu', 'board', 'ram', 'ssd', 'psu', 'case', 'cooler'];
export const BUILDER3D_LABELS = {
  cpu: 'Procesador', gpu: 'Tarjeta gráfica', board: 'Placa base', ram: 'Memoria RAM',
  ssd: 'Almacenamiento', psu: 'Fuente', case: 'Caja', cooler: 'Refrigeración',
};
export const FIDELITY_LABELS = {
  parametrizada: 'Parametrizada con datos documentados',
  parcial: 'Parcial: datos documentados + partes genéricas',
  ilustrativa: 'Ilustrativa genérica',
  'exacta-glb': 'Modelo GLB con licencia verificada',
};

// Definiciones estándar de formato (no son medidas del producto concreto):
// placa: alto x ancho nominal del formato; fuente: ancho x alto nominal.
export const BOARD_FORMS = {
  ATX: { heightMm: 305, widthMm: 244 },
  'E-ATX': { heightMm: 305, widthMm: 330 },
  mATX: { heightMm: 244, widthMm: 244 },
  'Mini-ITX': { heightMm: 170, widthMm: 170 },
};
export const PSU_FORMS = {
  ATX: { widthMm: 150, heightMm: 86 },
  SFX: { widthMm: 125, heightMm: 63.5 },
  'SFX-L': { widthMm: 125, heightMm: 63.5 },
};
export const DIMM_LENGTH_MM = 133.35; // longitud estándar de un módulo DIMM de sobremesa

const num = value => (Number.isFinite(value) && value > 0 ? value : null);
const clean = value => (typeof value === 'string' && value.trim() ? value.trim() : null);

// Solo se usa el color si el propio nombre comercial lo declara
// (White/Black/Blanco/Negro). Sin esa palabra, paleta neutra genérica.
export function colorFromName(model) {
  const text = String(model ?? '');
  if (/\b(white|blanco|blanca)\b/i.test(text)) return 'white';
  if (/\b(black|negro|negra)\b/i.test(text)) return 'black';
  if (/\b(grey|gray|gris|silver|plata)\b/i.test(text)) return 'grey';
  return null;
}

// Rasgos que el propio nombre comercial declara (RGB, cristal, mesh...).
// Se registran como «en el nombre comercial», nunca como ficha verificada.
export function traitsFromName(model) {
  const text = String(model ?? '');
  const traits = [];
  if (/\brgb\b|argb/i.test(text)) traits.push('rgb');
  if (/\bmesh\b|malla/i.test(text)) traits.push('mesh');
  if (/cristal|glass|templado|panorám|panoram/i.test(text)) traits.push('glass');
  if (/\blcd\b|pantalla|display/i.test(text)) traits.push('display');
  if (/disipador|heatsink/i.test(text)) traits.push('heatsink');
  if (/perfil bajo|low profile/i.test(text)) traits.push('low-profile');
  return traits;
}

// Ventiladores GPU solo si el nombre lo declara de forma inequívoca
// (Dual/Twin/2X, Triple/Trio/3X, Single Fan). En caso contrario se
// estima por longitud y queda etiquetado genérico.
export function gpuFansFromName(model) {
  const text = String(model ?? '');
  if (/\b(triple|trio|3x)\b/i.test(text)) return 3;
  if (/\b(dual|twin|2x)\b/i.test(text)) return 2;
  if (/\b(?:single|1)[ -]+fan\b/i.test(text)) return 1;
  return null;
}

// Conector de alimentación GPU documentado -> conectores físicos a dibujar.
export function gpuPowerConnectors(connector) {
  switch (connector) {
    case '16-pin': return [{kind: '16-pin', label: '16 pines (tipo exacto no documentado)'}];
    case '3x8-pin': return [1, 2, 3].map(() => ({kind: '8-pin', label: 'PCIe 8 pines'}));
    case '2x8-pin': return [1, 2].map(() => ({kind: '8-pin', label: 'PCIe 8 pines'}));
    case '8+6-pin': return [{kind: '8-pin', label: 'PCIe 8 pines'}, {kind: '6-pin', label: 'PCIe 6 pines'}];
    case '8-pin': return [{kind: '8-pin', label: 'PCIe 8 pines'}];
    case '6-pin': return [{kind: '6-pin', label: 'PCIe 6 pines'}];
    default: return [];
  }
}

function base(part) {
  return {
    type: part.type, id: part.id, brand: part.brand ?? '', model: part.model ?? '',
    label: [part.brand, part.model].filter(Boolean).join(' '),
    reference: part.reference ?? '', colorName: colorFromName(part.model),
    traits: traitsFromName(part.model), verified: [], generic: [], dims: {},
  };
}

const adapters = {
  cpu(part, spec, out) {
    out.socket = clean(spec.socket);
    out.cores = Number.isInteger(spec.cores) ? spec.cores : null;
    out.threads = Number.isInteger(spec.threads) ? spec.threads : null;
    out.tdpW = num(spec.tdpW);
    if (out.socket) out.verified.push('zócalo ' + out.socket);
    if (out.cores) out.verified.push(out.cores + ' núcleos' + (out.threads ? ' / ' + out.threads + ' hilos' : ''));
    if (out.tdpW) out.verified.push('TDP ' + out.tdpW + ' W');
    out.generic.push('tamaño del encapsulado');
    out.fidelity = 'ilustrativa';
    return out;
  },
  gpu(part, spec, out) {
    out.dims = { lengthMm: num(spec.length), heightMm: num(spec.height), thicknessMm: num(spec.thickness) };
    out.connector = clean(spec.connector);
    for (const [key, label] of [['lengthMm', 'longitud'], ['heightMm', 'alto'], ['thicknessMm', 'grosor']]) {
      if (out.dims[key]) out.verified.push(label + ' ' + out.dims[key] + ' mm');
      else out.generic.push(label);
    }
    out.powerConnectors = gpuPowerConnectors(out.connector);
    if (out.connector) out.verified.push(out.connector === 'none'
      ? 'sin conector de alimentación auxiliar'
      : 'alimentación ' + out.powerConnectors.map(c => c.label).join(' + '));
    out.tdpW = num(spec.tdpW);
    // El catálogo no documenta el número de ventiladores: solo se usa si el
    // nombre comercial lo declara (Dual/Triple...); si no, estimación por
    // longitud etiquetada genérica.
    const namedFans = gpuFansFromName(part.model);
    out.fansFromName = namedFans;
    if (namedFans) out.verified.push(namedFans + (namedFans === 1 ? ' ventilador' : ' ventiladores') + ' en el nombre comercial');
    else out.generic.push('número de ventiladores (estimado por longitud)');
    out.generic.push('diseño de carcasa y ventiladores');
    out.fansIllustrative = namedFans ?? ((out.dims.lengthMm ?? 260) >= 290 ? 3 : (out.dims.lengthMm ?? 260) <= 190 ? 1 : 2);
    out.fidelity = out.dims.lengthMm && out.dims.heightMm && out.dims.thicknessMm ? 'parametrizada'
      : out.dims.lengthMm ? 'parcial' : 'ilustrativa';
    return out;
  },
  board(part, spec, out) {
    out.form = clean(spec.form);
    out.socket = clean(spec.socket);
    out.memory = clean(spec.memory);
    out.dimmSlots = Number.isInteger(spec.dimmSlots) ? spec.dimmSlots : null;
    out.nvmeSlots = Number.isInteger(spec.nvmeSlots) ? spec.nvmeSlots : null;
    const form = BOARD_FORMS[out.form];
    out.dims = form ? { ...form } : { heightMm: null, widthMm: null };
    out.sataPorts = Number.isInteger(spec.sataPorts) ? spec.sataPorts : null;
    out.wifi = clean(spec.wifi);
    out.hasWifi = Boolean(out.wifi && !/^sin\b/i.test(out.wifi));
    if (out.form) out.verified.push('formato ' + out.form + (form ? ' (medidas estándar del formato)' : ''));
    if (out.socket) out.verified.push('zócalo ' + out.socket);
    if (out.memory) out.verified.push('memoria ' + out.memory);
    if (out.dimmSlots) out.verified.push(out.dimmSlots + ' ranuras DIMM');
    if (out.nvmeSlots) out.verified.push(out.nvmeSlots + (out.nvmeSlots === 1 ? ' ranura M.2 NVMe' : ' ranuras M.2 NVMe'));
    if (out.sataPorts) out.verified.push(out.sataPorts + ' puertos SATA');
    if (out.hasWifi) out.verified.push(out.wifi + ' integrado');
    out.generic.push('distribución de componentes y disipadores');
    out.fidelity = form ? 'parcial' : 'ilustrativa';
    return out;
  },
  ram(part, spec, out) {
    out.moduleCount = Number.isInteger(spec.moduleCount) ? spec.moduleCount : null;
    out.memory = clean(spec.memory);
    out.dims = { heightMm: num(spec.heightMm), lengthMm: DIMM_LENGTH_MM };
    out.capacityGb = num(spec.capacityGb);
    out.testedMt = num(spec.testedMt);
    out.cas = num(spec.cas);
    if (out.moduleCount) out.verified.push(out.moduleCount + (out.moduleCount === 1 ? ' módulo' : ' módulos'));
    if (out.capacityGb) out.verified.push(out.capacityGb + ' GB' + (out.memory ? ' ' + out.memory : ''));
    if (out.testedMt) out.verified.push(out.testedMt + ' MT/s' + (out.cas ? ' CL' + out.cas : ''));
    if (out.dims.heightMm) out.verified.push('altura ' + out.dims.heightMm + ' mm');
    else out.generic.push('altura del módulo');
    out.generic.push('diseño del disipador');
    out.fidelity = out.moduleCount && out.dims.heightMm ? 'parametrizada' : out.moduleCount ? 'parcial' : 'ilustrativa';
    return out;
  },
  ssd(part, spec, out) {
    out.storage = clean(spec.storage);
    out.capacity = clean(spec.capacity);
    if (out.capacity) out.verified.push('capacidad ' + out.capacity);
    const m2 = /^.*?\b(2230|2242|2260|2280|22110)\b/.exec(out.storage ?? '');
    if (m2) {
      out.kind = 'm2';
      out.dims = { widthMm: 22, lengthMm: Number(m2[1].slice(2)) };
      out.verified.push('formato M.2 ' + m2[1] + ' (22 × ' + out.dims.lengthMm + ' mm)');
    } else if (/SATA 2\.5/.test(out.storage ?? '')) {
      out.kind = 'sata25'; out.dims = { widthMm: 69.85, lengthMm: 100, thicknessMm: 7 };
      out.verified.push('formato SATA de 2,5 pulgadas (medidas estándar)');
    } else if (/SATA 3\.5/.test(out.storage ?? '')) {
      out.kind = 'sata35'; out.dims = { widthMm: 101.6, lengthMm: 147, thicknessMm: 26.1 };
      out.verified.push('formato SATA de 3,5 pulgadas (medidas estándar)');
    } else {
      out.kind = 'generic'; out.generic.push('formato de almacenamiento');
    }
    out.generic.push('diseño de la carcasa/etiqueta');
    out.fidelity = out.kind === 'generic' ? 'ilustrativa' : 'parcial';
    return out;
  },
  psu(part, spec, out) {
    out.form = clean(spec.form);
    out.watts = num(spec.watts);
    const form = PSU_FORMS[out.form];
    out.dims = { lengthMm: num(spec.length), widthMm: form?.widthMm ?? null, heightMm: form?.heightMm ?? null };
    out.modular = clean(spec.modular);
    out.efficiency = clean(spec.efficiency);
    out.atxVersion = clean(spec.atxVersion);
    out.connectors = Array.isArray(spec.connectors) ? spec.connectors.filter(c => typeof c === 'string') : [];
    out.pcie8Count = Number.isInteger(spec.pcie8Count) ? spec.pcie8Count : null;
    if (out.watts) out.verified.push(out.watts + ' W');
    if (out.modular) out.verified.push('cableado ' + out.modular);
    if (out.efficiency) out.verified.push(out.efficiency);
    if (out.atxVersion) out.verified.push('ATX ' + out.atxVersion);
    if (out.connectors.length) out.verified.push('conectores ' + out.connectors.join(', '));
    if (out.dims.lengthMm) out.verified.push('longitud ' + out.dims.lengthMm + ' mm');
    else out.generic.push('longitud');
    if (out.form) out.verified.push('formato ' + out.form + (form ? ' (ancho/alto estándar del formato)' : ''));
    out.generic.push('diseño de la rejilla y posición exacta de sockets');
    out.fidelity = out.dims.lengthMm && form ? 'parametrizada' : out.dims.lengthMm || form ? 'parcial' : 'ilustrativa';
    return out;
  },
  case(part, spec, out) {
    out.forms = Array.isArray(spec.forms) ? spec.forms.filter(f => typeof f === 'string') : [];
    out.limits = {
      maxGpuMm: num(spec.maxGpu), maxCoolerMm: num(spec.maxCooler), maxPsuMm: num(spec.maxPsu),
      maxGpuHeightMm: num(spec.maxGpuHeight), maxGpuThicknessMm: num(spec.maxGpuThickness),
      maxPsuWithBottomFanMm: num(spec.maxPsuWithBottomFan),
    };
    out.radiatorMounts = spec.radiatorMounts && typeof spec.radiatorMounts === 'object' ? spec.radiatorMounts : null;
    out.psuForms = Array.isArray(spec.psuForms) ? spec.psuForms : spec.psuForm ? [spec.psuForm] : [];
    for (const [key, label] of [['maxGpuMm', 'gráfica hasta'], ['maxCoolerMm', 'disipador hasta'], ['maxPsuMm', 'fuente hasta']]) {
      if (out.limits[key]) out.verified.push(label + ' ' + out.limits[key] + ' mm');
    }
    out.driveBays35 = Number.isInteger(spec.driveBays35) ? spec.driveBays35 : null;
    out.driveBays25 = Number.isInteger(spec.driveBays25) ? spec.driveBays25 : null;
    if (out.forms.length) out.verified.push('placas ' + out.forms.join(', '));
    if (out.psuForms.length) out.verified.push('fuente ' + out.psuForms.join(', '));
    if (out.limits.maxGpuHeightMm) out.verified.push('alto de gráfica hasta ' + out.limits.maxGpuHeightMm + ' mm');
    if (out.limits.maxGpuThicknessMm) out.verified.push('grosor de gráfica hasta ' + out.limits.maxGpuThicknessMm + ' mm');
    if (out.driveBays35 !== null || out.driveBays25 !== null) {
      out.verified.push('bahías ' + (out.driveBays35 ?? 0) + '×3,5″ / ' + (out.driveBays25 ?? 0) + '×2,5″');
    }
    if (out.radiatorMounts) {
      const mounts = Object.entries(out.radiatorMounts)
        .filter(([, sizes]) => Array.isArray(sizes) && sizes.length)
        .map(([pos, sizes]) => pos + ' ' + sizes.join('/'));
      if (mounts.length) out.verified.push('radiadores: ' + mounts.join(' · '));
    }
    // El catálogo no documenta las dimensiones externas de ninguna caja:
    // la carcasa es una envolvente ilustrativa dimensionada para contener
    // los límites documentados, nunca la medida real del producto.
    out.generic.push('dimensiones externas y diseño de la carcasa');
    out.generic.push('ventiladores incluidos y su posición exacta');
    out.fidelity = 'parcial';
    return out;
  },
  cooler(part, spec, out) {
    out.sockets = Array.isArray(spec.sockets) ? spec.sockets : [];
    if (Number.isFinite(spec.radiatorClass)) {
      out.kind = 'aio';
      out.radiatorClass = spec.radiatorClass;
      out.dims = {
        lengthMm: num(spec.radiatorLength), widthMm: num(spec.radiatorWidth),
        thicknessMm: num(spec.radiatorThickness), fanThicknessMm: num(spec.radiatorFanThickness),
      };
      out.verified.push('radiador nominal de ' + spec.radiatorClass + ' mm');
      if (out.dims.lengthMm && out.dims.widthMm && out.dims.thicknessMm) {
        out.verified.push('radiador ' + out.dims.lengthMm + ' × ' + out.dims.widthMm + ' × ' + out.dims.thicknessMm + ' mm');
      } else out.generic.push('medidas exactas del radiador');
      // El número/tamaño de ventiladores se deduce de la clase nominal
      // (240 = 2×120, 280 = 2×140, 360 = 3×120, 420 = 3×140).
      const fanSize = spec.radiatorClass % 140 === 0 && spec.radiatorClass !== 420 ? 140
        : spec.radiatorClass === 420 ? 140 : 120;
      out.fans = Math.max(1, Math.round(spec.radiatorClass / fanSize));
      out.fanSizeMm = fanSize;
      if (out.dims.fanThicknessMm) out.verified.push('ventiladores de ' + out.dims.fanThicknessMm + ' mm de grosor');
      out.generic.push('diseño de bomba y tubos');
      out.fidelity = out.dims.lengthMm ? 'parametrizada' : 'parcial';
    } else {
      out.kind = 'air';
      out.dims = { heightMm: num(spec.height) };
      out.ramMaxMm = num(spec.ramMax);
      // Perfil: bajo (down-draft) si la altura documentada es de perfil bajo.
      out.profile = out.dims.heightMm && out.dims.heightMm <= 75 ? 'bajo' : 'torre';
      if (out.dims.heightMm) out.verified.push('altura ' + out.dims.heightMm + ' mm');
      if (out.profile === 'bajo') out.verified.push('perfil bajo (altura documentada)');
      if (out.ramMaxMm) out.verified.push('RAM hasta ' + out.ramMaxMm + ' mm');
      else out.generic.push('altura del disipador');
      out.generic.push('ancho, fondo y ventiladores de la torre');
      out.fidelity = out.dims.heightMm ? 'parcial' : 'ilustrativa';
    }
    return out;
  },
};

export function partToParams(part) {
  if (!part || !adapters[part.type]) return null;
  const out = adapters[part.type](part, part.spec ?? {}, base(part));
  if (out.colorName) out.verified.push('color ' + ({white: 'blanco', black: 'negro', grey: 'gris/plata'}[out.colorName]) + ' en el nombre comercial');
  const traitLabels = {rgb: 'RGB', mesh: 'frontal mesh', glass: 'cristal', display: 'pantalla', heatsink: 'disipador', 'low-profile': 'perfil bajo'};
  for (const trait of out.traits) out.verified.push(traitLabels[trait] + ' en el nombre comercial');
  out.signature = JSON.stringify([out.id, out.dims, out.form, out.moduleCount, out.kind, out.radiatorClass,
    out.colorName, out.limits, out.traits, out.connector, out.fansIllustrative, out.dimmSlots,
    out.nvmeSlots, out.sataPorts, out.hasWifi, out.modular, out.watts, out.capacity,
    out.driveBays35, out.driveBays25, out.profile, out.socket]);
  return out;
}

const CLEARANCE_LABELS = {
  gpu: 'Gráfica frente a la caja', psu: 'Fuente frente a la caja', cooler: 'Disipador frente a la caja',
};
export function clearanceStatus(row) {
  if (!row) return { state: 'unknown', label: 'Sin datos' };
  if (row.status === 'formato') return { state: 'conflict', label: 'Formato de fuente no admitido por la caja' };
  if (row.status === 'radiador') return { state: 'info', label: 'AIO: comprueba las posiciones de radiador de la caja' };
  if (row.marginMm === null || row.marginMm === undefined) {
    return { state: 'unknown', label: 'Medidas no documentadas: no se puede comprobar' };
  }
  if (row.marginMm < 0) return { state: 'conflict', label: 'Supera el límite documentado en ' + Math.abs(row.marginMm) + ' mm' };
  if (row.marginMm === 0) return { state: 'tight', label: 'Sin margen nominal (justo en el límite)' };
  return { state: 'ok', label: row.marginMm + ' mm de margen nominal' };
}

// Traduce la selección del configurador. `getPart(id)` y `clearances`
// (filas de realClearances) vienen del configurador; sin estado propio.
export function selectionToModel(selection, getPart, clearances = []) {
  const parts = {};
  for (const type of BUILDER3D_CATEGORIES) {
    const id = selection?.[type];
    const part = id && id !== '-' ? getPart(id) : null;
    parts[type] = part && part.type === type ? partToParams(part) : null;
  }
  const rows = (clearances ?? []).map(row => ({
    ...row,
    title: (CLEARANCE_LABELS[row.type] ?? row.type) + (row.dimension ? ' (' + row.dimension + ')' : ''),
    ...clearanceStatus(row),
  }));
  const present = BUILDER3D_CATEGORIES.filter(type => parts[type]);
  return {
    parts,
    clearances: rows,
    present,
    missing: BUILDER3D_CATEGORIES.filter(type => !parts[type]),
    fidelityCounts: present.reduce((acc, type) => {
      acc[parts[type].fidelity] = (acc[parts[type].fidelity] ?? 0) + 1;
      return acc;
    }, {}),
  };
}

// Categorías cuyo objeto 3D hay que reconstruir entre dos modelos.
export function diffModels(previous, next) {
  if (!previous) return [...BUILDER3D_CATEGORIES];
  return BUILDER3D_CATEGORIES.filter(type =>
    (previous.parts[type]?.signature ?? null) !== (next.parts[type]?.signature ?? null));
}

// Envolvente ilustrativa de la caja y anclas de montaje, en mm.
// Origen: centro de la caja en planta, suelo y=0. Ejes: x ancho
// (cristal en -x), y alto, z fondo (frontal en +z, trasera en -z).
// La carcasa se dimensiona para contener placa y límites documentados;
// no representa las dimensiones externas reales de la caja elegida.
// Posición del radiador AIO según los montajes documentados de la caja:
// superior si consta (o si no hay datos de montajes), frontal en caso
// contrario. Es la misma regla que usa components.js al dibujarlo.
export function aioMountFor(model) {
  const cooler = model.parts.cooler;
  if (cooler?.kind !== 'aio') return null;
  const mounts = model.parts.case?.radiatorMounts;
  return !mounts || mounts.top?.includes(cooler.radiatorClass) ? 'top' : 'front';
}

export function layoutFor(model) {
  const board = model.parts.board;
  const box = model.parts.case;
  const cooler = model.parts.cooler;
  const boardH = board?.dims.heightMm ?? 305;
  const boardW = board?.dims.widthMm ?? 244;
  const limits = box?.limits ?? {};
  const mount = aioMountFor(model);
  const radLenMm = cooler?.kind === 'aio' ? (cooler.dims.lengthMm ?? cooler.radiatorClass + 32) : 0;
  const gpuLenMm = model.parts.gpu?.dims.lengthMm ?? 0;
  // La envolvente ilustrativa crece lo justo para que ningún ventilador
  // atraviese otra pieza: AIO frontal necesita fondo tras la gráfica y
  // alto sobre el cubrefuente; AIO superior, fondo para el radiador y
  // ancho para desplazarlo hacia el cristal sin tocar la RAM.
  const depthMm = Math.round(Math.max(330, boardW + 105, (limits.maxGpuMm ?? 0) + 78, gpuLenMm + 78,
    mount === 'top' ? radLenMm + 92 : 0,
    mount === 'front' ? Math.max(gpuLenMm + 146, boardW + 172) : 0));
  const heightMm = Math.round(Math.max(440, boardH + 168,
    mount === 'front' ? radLenMm + 148 : 0));
  const ramHeightMm = model.parts.ram?.dims.heightMm ?? 40;
  const aioFrameHalfMm = cooler?.kind === 'aio' ? (cooler.fanSizeMm / 2 - 6) * 1.08 : 0;
  const widthMm = Math.round(Math.max(185, (limits.maxCoolerMm ?? 0) + 62, (cooler?.dims.heightMm ?? 0) + 72,
    mount === 'top' ? 2 * aioFrameHalfMm + ramHeightMm + 58 : 0));
  const trayXMm = widthMm / 2 - 16;          // bandeja de la placa
  const boardFaceXMm = trayXMm - 14;         // cara de la placa hacia el cristal
  const shroudTopMm = 112;                   // cubrefuente ilustrativo
  // La placa se alinea por arriba (E/S trasera junto al ventilador
  // trasero), no por abajo: en mATX/Mini-ITX el socket quedaba a 18 mm
  // del slot PCIe y el ventilador de la torre atravesaba la gráfica.
  const boardBottomMm = heightMm - 48 - boardH;
  const rearZMmm = -depthMm / 2;
  const boardRearZMmm = rearZMmm + 42;
  const cpuYMm = boardBottomMm + boardH - 78;
  return {
    shell: { widthMm, heightMm, depthMm, illustrative: true },
    trayXMm, boardFaceXMm, shroudTopMm, boardBottomMm,
    rearZMmm, frontZMmm: depthMm / 2, boardRearZMmm,
    cpu: { xMm: boardFaceXMm, yMm: cpuYMm, zMm: boardRearZMmm + 82 },
    ramSlotsZMmm: boardRearZMmm + boardW - 62,
    // Slot x16 a distancia fija bajo el socket (como en una placa real),
    // sea cual sea el formato: deja sitio a la torre y a su ventilador.
    gpuSlotYMm: cpuYMm - 88,
    aioMount: mount,
    // Todo lo que mueve ventiladores de otra pieza entra en la firma:
    // si cambia, el visor reconstruye el conjunto y no queda clipping.
    signature: [widthMm, heightMm, depthMm, boardH, boardW, mount ?? '-',
      gpuLenMm, model.parts.gpu?.dims.heightMm ?? 0, model.parts.gpu?.dims.thicknessMm ?? 0,
      ramHeightMm, model.parts.ram?.moduleCount ?? 0,
      cooler?.kind ?? '-', cooler?.dims.heightMm ?? 0, radLenMm, cooler?.fanSizeMm ?? 0].join('x'),
  };
}

/* Colocación de todos los ventiladores con holguras calculadas.
 * components.js dibuja exactamente estas posiciones (misma fuente de
 * verdad) y el test de no-intersección comprueba sus cajas envolventes
 * contra GPU, RAM, placa, cristal y paneles en una matriz de formatos.
 * Eje: dirección del flujo ('x' cristal, 'y' vertical, 'z' frontal). */
const clampMm = (value, lo, hi) => Math.min(hi, Math.max(lo, value));
function fanBox(id, owner, radiusMm, centerMm, axis, depthMm, framed = true, extra = {}) {
  const half = radiusMm * 1.08 + 1;          // marco 2,16·r o anillo
  const sizeMm = [2 * half, 2 * half, 2 * half];
  sizeMm['xyz'.indexOf(axis)] = depthMm + 6; // tornillos/almohadillas
  return {
    id, owner, radiusMm, centerMm, axis, depthMm, framed, sizeMm, ...extra,
    minMm: centerMm.map((c, i) => c - sizeMm[i] / 2),
    maxMm: centerMm.map((c, i) => c + sizeMm[i] / 2),
  };
}

export function fanPlacements(model, L) {
  const P = model.parts;
  const { widthMm: W, heightMm: H, depthMm: D } = L.shell;
  const fans = [];
  const mount = L.aioMount ?? aioMountFor(model);
  // Frontales genéricos de la caja (sustituidos por el AIO si va frontal):
  // radio y reparto para que ni el marco superior toque la tapa ni el
  // inferior el cubrefuente, y con fondo libre tras la gráfica.
  if (mount !== 'front') {
    const count = H >= 460 ? 3 : 2;
    const radius = Math.min(56, (H - 156) / (count * 2.16), (W / 2 - 18) / 1.08);
    const half = radius * 1.08;
    const y0 = L.shroudTopMm + 14 + half, y1 = H - 20 - half;
    // Paso fijo de 130 mm centrado en el hueco (como en un frontal real),
    // sin estirar la separación hasta tapa y cubrefuente.
    const step = Math.min(130, (y1 - y0) / Math.max(1, count - 1));
    const yStart = (y0 + y1) / 2 - step * (count - 1) / 2;
    for (let i = 0; i < count; i++)
      fans.push(fanBox('case-front-' + i, 'case', radius,
        [0, yStart + step * i, D / 2 - 24], 'z', 22));
  }
  // Trasero: desplazado hacia el cristal para no solapar el bloque E/S.
  {
    const radius = Math.min(53, (W / 2 - 18) / 1.08);
    const x = Math.max(-W / 2 + 12 + radius * 1.08,
      Math.min(10, L.boardFaceXMm - 33 - radius * 1.08));
    fans.push(fanBox('case-rear', 'case', radius, [x, H - 110, L.rearZMmm + 36], 'z', 22));
  }
  // Gráfica: sin marco, encastrados bajo la carcasa (parte de la GPU).
  if (P.gpu) {
    const len = P.gpu.dims.lengthMm ?? 260, height = P.gpu.dims.heightMm ?? 125;
    const thick = P.gpu.dims.thicknessMm ?? 50;
    const count = P.gpu.fansIllustrative ?? 2;
    const radius = Math.min(48, height * .37, len / (count * 2.26));
    const cx = L.boardFaceXMm - height / 2 + 14;
    for (let i = 0; i < count; i++)
      fans.push(fanBox('gpu-' + i, 'gpu', radius,
        [cx, L.gpuSlotYMm - thick - 9, L.rearZMmm + 18 + len * (i + .5) / count],
        'y', Math.min(20, thick * .42), false));
  }
  // Fuente: dentro de su carcasa, bajo la rejilla (no sobresale).
  if (P.psu) {
    const width = P.psu.dims.widthMm ?? 150, height = P.psu.dims.heightMm ?? 86;
    const len = P.psu.dims.lengthMm ?? 150;
    fans.push(fanBox('psu', 'psu', Math.min(44, width / 2 - 20),
      [W / 2 - width / 2 - 12, 16 + height - 10, L.rearZMmm + 14 + len / 2], 'y', 16, false));
  }
  const cooler = P.cooler;
  if (cooler?.kind === 'aio') {
    const len = cooler.dims.lengthMm ?? cooler.radiatorClass + 32;
    const width = cooler.dims.widthMm ?? 120;
    const thick = cooler.dims.thicknessMm ?? 27;
    const fanThick = cooler.dims.fanThicknessMm ?? 25;
    const radius = cooler.fanSizeMm / 2 - 6;
    const half = Math.max(radius * 1.08, width / 2);
    if (mount === 'top') {
      // Hacia el cristal hasta librar la RAM; fondo libre tras el
      // ventilador trasero y delante del frontal.
      const ramHeightMm = P.ram?.dims.heightMm ?? 40;
      const x = clampMm(Math.min(-10, L.boardFaceXMm - ramHeightMm - half - 7),
        -W / 2 + half + 11, W / 2 - half - 11);
      const y = H - 34 - (thick + fanThick) / 2;
      const z = clampMm(Math.min(L.frontZMmm - len / 2 - 42, L.cpu.zMm + len / 2 - 60),
        L.rearZMmm + 56 + len / 2, L.frontZMmm - 42 - len / 2);
      for (let i = 0; i < cooler.fans; i++)
        fans.push(fanBox('aio-top-' + i, 'cooler', radius,
          [x, y - thick / 2, z - len / 2 + len * (i + .5) / cooler.fans], 'y', fanThick, true,
          { radiator: { centerMm: [x, y + fanThick / 2, z], horizontal: true } }));
    } else {
      const z = L.frontZMmm - 54 - (thick + fanThick) / 2;
      const y = clampMm(L.cpu.yMm + 30, L.shroudTopMm + len / 2 + 10, H - len / 2 - 20);
      for (let i = 0; i < cooler.fans; i++)
        fans.push(fanBox('aio-front-' + i, 'cooler', radius,
          [0, y - len / 2 + len * (i + .5) / cooler.fans, z - thick / 2], 'z', fanThick, true,
          { radiator: { centerMm: [0, y, z + fanThick / 2], horizontal: false } }));
    }
  } else if (cooler) {
    const height = cooler.dims.heightMm ?? 155;
    const { xMm: bx, yMm: cy, zMm: cz } = L.cpu;
    const gpuTopMm = L.gpuSlotYMm + 6;       // backplate de la gráfica
    if (cooler.profile === 'bajo' || height <= 75) {
      // Down-draft sobre el disipador (no encastrado en él): así libra
      // la RAM en x; si la RAM es más alta que el conjunto, se retrasa
      // en z hasta librar el primer módulo.
      let radius = Math.min(46, (cy - gpuTopMm - 10) / 1.08);
      const sinkOuterXMm = bx - height / 2 - 6 - height * .31;
      const ramHeightMm = P.ram?.dims.heightMm ?? 40;
      const ramClearZMmm = L.ramSlotsZMmm - 4 - cz;
      let centerZ = cz;
      if (bx - ramHeightMm < sinkOuterXMm + 4 && ramClearZMmm < radius * 1.08 + 8) {
        // Mini-ITX con RAM alta: marco menor centrado entre el
        // ventilador trasero y el primer módulo, sin tocar ninguno.
        const loZ = L.rearZMmm + 54, hiZ = L.ramSlotsZMmm - 9;
        radius = Math.min(radius, (hiZ - loZ) / 2 / 1.08);
        centerZ = (loZ + hiZ) / 2;
      }
      fans.push(fanBox('cooler-low', 'cooler', radius,
        [sinkOuterXMm - 7, cy, centerZ], 'x', 16));
    } else {
      // Torre: fondo de aletas limitado por la RAM y ventilador frontal
      // solo si cabe entre aletas y RAM; si no, en aspiración trasera
      // (configuración pull real) librando el ventilador trasero.
      const finHeight = Math.min(152, Math.max(94, height * .92), 2 * (cy - gpuTopMm - 8));
      const ramClearZMmm = L.ramSlotsZMmm - 4 - cz;
      const finDepth = clampMm(2 * (ramClearZMmm - 10), 44, 94);
      const towerZ = cz - Math.max(0, finDepth / 2 + 10 - ramClearZMmm);
      const radius = Math.min(58, finHeight / 2 - 7, (cy - gpuTopMm - 10) / 1.08);
      const frontZ = towerZ + finDepth / 2 + 17;
      const fanZ = frontZ + 16 <= L.ramSlotsZMmm - 4 ? frontZ : towerZ - finDepth / 2 - 17;
      // Marco hacia el cristal lo justo para librar E/S y VRM de la placa.
      const fanX = Math.min(bx - height / 2 - 8, bx - 30 - radius * 1.08);
      fans.push(fanBox('cooler-tower', 'cooler', radius,
        [fanX, cy, fanZ], 'z', 25, true,
        { finHeightMm: finHeight, finDepthMm: finDepth, towerZMmm: towerZ }));
    }
  }
  return fans;
}

// Anclajes ilustrativos compartidos por carcasa GPU, conector del cable y
// cajas de exclusión. Nunca equivalen a la posición real de un fabricante.
export function gpuPowerPorts(params, L) {
  const height = params.dims.heightMm ?? 125;
  let z = L.rearZMmm + 18 + 66;
  return (params.powerConnectors ?? []).map(conn => {
    const widthMm = conn.kind === '16-pin' ? 34 : 24;
    const centerMm = [L.boardFaceXMm - height + 38, L.gpuSlotYMm + 13, z];
    z += widthMm + 8;
    return { ...conn, widthMm, centerMm };
  });
}

// Cajas obstáculo (mm) contra las que ningún ventilador ajeno debe
// intersectar: gráfica con backplate y conectores, módulos RAM, PCB y
// bloque E/S de la placa, cristal, tapa, frontal, trasera y cubrefuente.
export function fanObstacleBoxes(model, L) {
  const P = model.parts;
  const { widthMm: W, heightMm: H, depthMm: D } = L.shell;
  const box = (id, owner, minMm, maxMm) => ({ id, owner, minMm, maxMm });
  const boxes = [
    box('glass', 'case', [-W / 2 + 1, 0, -D / 2], [-W / 2 + 7, H, D / 2]),
    box('top-panel', 'case', [-W / 2, H - 15, -D / 2], [W / 2, H, D / 2]),
    box('front-panel', 'case', [-W / 2, 0, D / 2 - 18], [W / 2, H, D / 2]),
    box('rear-panel', 'case', [-W / 2, 0, -D / 2], [W / 2, H, -D / 2 + 13]),
    box('psu-shroud', 'case', [-W * .46, 0, -D * .45], [W * .46, L.shroudTopMm, D * .45]),
  ];
  if (P.gpu) {
    const len = P.gpu.dims.lengthMm ?? 260, height = P.gpu.dims.heightMm ?? 125;
    const thick = P.gpu.dims.thicknessMm ?? 50;
    const cx = L.boardFaceXMm - height / 2 + 14;
    boxes.push(box('gpu-body', 'gpu',
      [cx - height / 2 - 5, L.gpuSlotYMm - thick - 20, L.rearZMmm + 12],
      [cx + height / 2, L.gpuSlotYMm + 7, L.rearZMmm + 18 + len]));
    gpuPowerPorts(P.gpu, L).forEach((conn, i) => {
      const wMm = conn.widthMm;
      const z = conn.centerMm[2];
      boxes.push(box('gpu-connector-' + i, 'gpu',
        [cx - height / 2 + 10, L.gpuSlotYMm + 5, z - wMm / 2],
        [cx - height / 2 + 38, L.gpuSlotYMm + 21, z + wMm / 2]));
    });
  }
  if (P.ram) {
    const height = P.ram.dims.heightMm ?? 40, count = P.ram.moduleCount ?? 2;
    const start = count === 1 ? 1 : 0, step = count === 2 ? 2 : 1;
    for (let i = 0; i < count; i++) {
      const z = L.ramSlotsZMmm + Math.min(3, start + i * step) * 17;
      boxes.push(box('ram-' + i, 'ram',
        [L.boardFaceXMm - height - 3, L.cpu.yMm - 72, z - 5],
        [L.boardFaceXMm, L.cpu.yMm + 68, z + 5]));
    }
  }
  if (P.board) {
    const boardH = P.board.dims.heightMm ?? 305, boardW = P.board.dims.widthMm ?? 244;
    boxes.push(box('board-pcb', 'board',
      [L.boardFaceXMm, L.boardBottomMm, L.boardRearZMmm],
      [L.boardFaceXMm + 8, L.boardBottomMm + boardH, L.boardRearZMmm + boardW]));
    boxes.push(box('board-io', 'board',
      [L.boardFaceXMm - 26, L.boardBottomMm + boardH - 166, L.boardRearZMmm - 12],
      [L.boardFaceXMm + 6, L.boardBottomMm + boardH - 2, L.boardRearZMmm + 32]));
    boxes.push(box('board-vrm-rear', 'board',
      [L.boardFaceXMm - 24, L.cpu.yMm - 48, L.boardRearZMmm + 14],
      [L.boardFaceXMm, L.cpu.yMm + 56, L.boardRearZMmm + 38]));
    boxes.push(box('board-vrm-top', 'board',
      [L.boardFaceXMm - 22, L.boardBottomMm + boardH - 30, L.cpu.zMm - 46],
      [L.boardFaceXMm, L.boardBottomMm + boardH, L.cpu.zMm + 62]));
  }
  return boxes;
}

// Registro resumido de componentes para documentación y diagnóstico:
// qué piezas están presentes, su fidelidad y qué queda genérico.
export function componentRegistry(model) {
  return BUILDER3D_CATEGORIES.map(type => {
    const part = model?.parts?.[type] ?? null;
    return {
      type, label: BUILDER3D_LABELS[type], present: Boolean(part),
      id: part?.id ?? null, name: part?.label ?? null,
      fidelity: part?.fidelity ?? null,
      dims: part ? {...part.dims} : {},
      traits: part ? [...(part.traits ?? [])] : [],
      colorName: part?.colorName ?? null,
      verified: part ? [...part.verified] : [],
      generic: part ? [...part.generic] : ['sin elegir'],
    };
  });
}
