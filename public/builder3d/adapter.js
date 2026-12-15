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

// Fichas contrastadas por referencia, exclusivas del visor. Las posiciones
// exactas de anclaje no se deducen de las medidas de la envolvente.
const popAir = {
  widthMm: 215, heightMm: 454, depthMm: 473.5, frontFans: 2, rearFans: 1,
  front: 'mesh', checked: '2026-12-14',
};
const caseSources = new Map([
  ['FD-C-POA1A-01', { ...popAir, panel: 'steel',
    source: 'https://www.fractal-design.com/products/cases/pop-series/pop-air/pop-air-black-solid/' }],
  ['FD-C-POA1A-02', { ...popAir, panel: 'glass',
    source: 'https://www.fractal-design.com/products/cases/pop-series/pop-air/pop-air-black-tg-clear-tint/' }],
]);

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
    if (part.reference === 'DUAL-RTX5070-O12G') {
      out.source3d = 'https://www.asus.com/motherboards-components/graphics-cards/dual/dual-rtx5070-o12g/';
      out.verified.push('2 ventiladores Axial-tech según ASUS');
      out.fansDocumented = 2;
    }
    const namedFans = gpuFansFromName(part.model);
    out.fansFromName = namedFans;
    if (!out.fansDocumented && namedFans) out.verified.push(namedFans + (namedFans === 1 ? ' ventilador' : ' ventiladores') + ' en el nombre comercial');
    else if (!out.fansDocumented) out.generic.push('número de ventiladores (estimado por longitud)');
    out.generic.push('diseño de carcasa y ventiladores');
    out.fansIllustrative = out.fansDocumented ?? namedFans ?? ((out.dims.lengthMm ?? 260) >= 290 ? 3 : (out.dims.lengthMm ?? 260) <= 190 ? 1 : 2);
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
    // Envolvente exacta declarada en la ficha experimental (caja GLB
    // PCM-013): medidas del activo ilustrativo, no de un producto real.
    if (spec.enclosureDims?.widthMm && spec.enclosureDims?.heightMm && spec.enclosureDims?.depthMm) {
      out.enclosure = { ...spec.enclosureDims, exactShell: true, panel: 'glass',
        frontFans: spec.enclosureDims.layout?.frontFans?.length ?? 3, rearFans: 1, front: 'mesh' };
      out.generic.push('caja ilustrativa Blender de ' + spec.enclosureDims.widthMm + ' × ' +
        spec.enclosureDims.heightMm + ' × ' + spec.enclosureDims.depthMm + ' mm');
    }
    const profile = caseSources.get(part.reference);
    if (profile) {
      out.enclosure = { ...profile };
      out.source3d = profile.source;
      out.verified.push('exterior 215 × 454 × 473,5 mm (ancho × alto × fondo)', 'frontal de malla',
        profile.panel === 'steel' ? 'lateral de acero' : 'lateral de cristal templado',
        '2 Aspect 12 delanteros y 1 trasero de serie');
      out.generic.push('interior, anclajes y diseño de la carcasa');
    } else {
      out.generic.push('dimensiones externas y diseño de la carcasa');
      out.generic.push('ventiladores incluidos y su posición exacta');
    }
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
    out.driveBays35, out.driveBays25, out.profile, out.socket, out.enclosure]);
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
  // Conservar las medidas de ficha incluso si la escena necesita holgura
  // adicional. Solo usar la caja a escala cuando el interior genérico cabe.
  const shell = box?.enclosure;
  const exactShell = shell?.exactShell === true;
  const measured = exactShell || (shell && !mount && boardH + 168 <= shell.heightMm &&
    gpuLenMm + 62 <= shell.depthMm && (cooler?.dims.heightMm ?? 155) + 52 <= shell.widthMm &&
    (model.parts.gpu?.dims.heightMm ?? 125) + 54 <= shell.widthMm);
  const depthMm = measured ? shell.depthMm : Math.round(Math.max(330, boardW + 105, (limits.maxGpuMm ?? 0) + 96, gpuLenMm + 96,
    mount === 'top' ? radLenMm + 126 : 0,
    mount === 'front' ? Math.max(gpuLenMm + 146, boardW + 172) : 0));
  const heightMm = measured ? shell.heightMm : Math.round(Math.max(440, boardH + 168,
    mount === 'front' ? radLenMm + 148 : 0));
  const ramHeightMm = model.parts.ram?.dims.heightMm ?? 40;
  const aioFrameHalfMm = cooler?.kind === 'aio' ? (cooler.fanSizeMm / 2 - 6) * 1.08 : 0;
  const widthMm = measured ? shell.widthMm : Math.round(Math.max(185, (limits.maxCoolerMm ?? 0) + 62, (cooler?.dims.heightMm ?? 0) + 72,
    mount === 'top' ? 2 * aioFrameHalfMm + ramHeightMm + 80 : 0));
  // Caja GLB exacta: bandeja, origen de placa y cubrefuente del activo
  // PCM-013 (layout del manifiesto), no los genéricos del procedural.
  // Layout por perfil PCM-015 si la ficha lo declara (bandeja, placa y
  // cubrefuente propios); sin perfil, constantes del activo PCM-013.
  const profileLayout = exactShell ? shell.layout : null;
  const trayXMm = profileLayout?.trayXMm ?? (exactShell ? 77 : widthMm / 2 - 16);
  const boardFaceXMm = trayXMm - 14;         // cara de la placa hacia el cristal
  const shroudTopMm = profileLayout?.shroudTopMm ?? (exactShell ? 105 : 112);
  // La placa se alinea por arriba (E/S trasera junto al ventilador
  // trasero), no por abajo: en mATX/Mini-ITX el socket quedaba a 18 mm
  // del slot PCIe y el ventilador de la torre atravesaba la gráfica.
  const boardBottomMm = profileLayout?.boardBottomMm ?? (exactShell ? 120 : heightMm - 48 - boardH);
  const rearZMmm = -depthMm / 2;
  const boardRearZMmm = profileLayout?.boardRearZMmm ?? (exactShell ? -210.5 : rearZMmm + 42);
  const cpuYMm = boardBottomMm + boardH - 78;
  return {
    shell: { widthMm, heightMm, depthMm, illustrative: !measured },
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
    signature: [widthMm, heightMm, depthMm, boardH, boardW, mount ?? '-', exactShell ? 'exact' : '-', profileLayout?.chassisId ?? '-',
      model.parts.gpu?.connector, model.parts.ssd?.kind, model.parts.ssd?.dims.lengthMm,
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
  if (P.case && mount !== 'front') {
    if (Array.isArray(P.case.enclosure?.layout?.frontFans)) {
      // Banco frontal del perfil PCM-015 (anclajes front-fan del activo);
      // Vista/Nano no tienen banco frontal y no se inventa ninguno.
      for (const [i, f] of P.case.enclosure.layout.frontFans.entries())
        fans.push(fanBox('case-front-' + i, 'case', f.radiusMm, [f.xMm, f.yMm, f.zMm], 'z', 25, true,
          { flow: 'intake', mount: 'front-bracket', panelGapMm: 12 }));
    } else if (P.case.enclosure?.exactShell) {
      // Anclajes front-fan del GLB case_mid: la cara delantera del marco
      // queda a 12 mm de la malla interior (z=218,5), con espacio real
      // para filtro y soporte; no se pega el ventilador al frontal.
      for (const [i, y] of [114, 234, 354].entries())
        fans.push(fanBox('case-front-' + i, 'case', 54, [0, y, 194], 'z', 25, true,
          { flow: 'intake', mount: 'front-bracket', panelGapMm: 12 }));
    } else {
      const count = P.case?.enclosure?.frontFans ?? (H >= 460 ? 3 : 2);
      const radius = Math.min(56, (H - 156) / (count * 2.16), (W / 2 - 18) / 1.08);
      const half = radius * 1.08;
      const y0 = L.shroudTopMm + 14 + half, y1 = H - 20 - half;
      const step = Math.min(130, (y1 - y0) / Math.max(1, count - 1));
      const yStart = (y0 + y1) / 2 - step * (count - 1) / 2;
      for (let i = 0; i < count; i++)
        fans.push(fanBox('case-front-' + i, 'case', radius,
          [0, yStart + step * i, D / 2 - 40], 'z', 25, true,
          { flow: 'intake', mount: 'front-bracket', panelGapMm: 9 }));
    }
  }
  // Trasero: desplazado hacia el cristal para no solapar el bloque E/S.
  if (P.case) {
    const radius = Math.min(53, (W / 2 - 18) / 1.08);
    const exactTop360 = P.case.enclosure?.exactShell && mount === 'top' &&
      (P.cooler?.dims.lengthMm ?? 0) >= 380;
    const x = exactTop360 ? -25 : Math.max(-W / 2 + 12 + radius * 1.08,
      Math.min(10, L.boardFaceXMm - 33 - radius * 1.08));
    fans.push(fanBox('case-rear', 'case', radius,
      [x, exactTop360 ? H - 150 : H - 110, L.rearZMmm + 34], 'z', 25, true,
      { flow: 'exhaust', mount: 'rear-bracket', panelGapMm: 6 }));
  }
  // Gráfica: sin marco, encastrados bajo la carcasa (parte de la GPU).
  if (P.gpu) {
    const len = P.gpu.dims.lengthMm ?? 260, height = P.gpu.dims.heightMm ?? 125;
    const thick = P.gpu.dims.thicknessMm ?? 50;
    const count = P.gpu.fansIllustrative ?? 2;
    const radius = Math.min(48, height * .37, len / (count * 2.26));
    const cx = L.boardFaceXMm - height / 2;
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
      const exactTop = P.case?.enclosure?.exactShell;
      const z = exactTop && len >= 380 ? -24 : clampMm(
        Math.min(L.frontZMmm - len / 2 - 64, L.cpu.zMm + len / 2 - 60),
        L.rearZMmm + 64 + len / 2, L.frontZMmm - 64 - len / 2);
      for (let i = 0; i < cooler.fans; i++)
        fans.push(fanBox('aio-top-' + i, 'cooler', radius,
          [x, y - thick / 2, z - len / 2 + len * (i + .5) / cooler.fans], 'y', fanThick, true,
          { flow: 'exhaust', mount: 'top-bracket', panelGapMm: 19,
            radiator: { centerMm: [x, y + fanThick / 2, z], horizontal: true } }));
    } else {
      const z = L.frontZMmm - 46 - (thick + fanThick) / 2;
      const y = clampMm(L.cpu.yMm + 30, L.shroudTopMm + len / 2 + 10, H - len / 2 - 20);
      for (let i = 0; i < cooler.fans; i++)
        fans.push(fanBox('aio-front-' + i, 'cooler', radius,
          [0, y - len / 2 + len * (i + .5) / cooler.fans, z - thick / 2], 'z', fanThick, true,
          { flow: 'intake', mount: 'front-bracket', panelGapMm: 28,
            radiator: { centerMm: [0, y, z + fanThick / 2], horizontal: false } }));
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
      const finDepth = clampMm(2 * (ramClearZMmm - 10), 44, (P.gpu?.dims.lengthMm ?? 260) <= 220 ? 56 : 94);
      const towerZ = cz - Math.max(0, finDepth / 2 + 10 - ramClearZMmm);
      const radius = Math.min(58, finHeight / 2 - 7, (cy - gpuTopMm - 10) / 1.08);
      const frontZ = towerZ + finDepth / 2 + 17;
      const fanZ = frontZ + 16 <= L.ramSlotsZMmm - 4 && (P.gpu?.dims.lengthMm ?? 260) > 220 ? frontZ : towerZ - finDepth / 2 - 17;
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
  const count = params.powerConnectors?.length ?? 0;
  // El extremo libre deja sitio a la torre y al radio de salida del mazo.
  let z = L.rearZMmm + 18 + (params.dims.lengthMm ? Math.max(30, params.dims.lengthMm - 22 - 32 * (count - 1)) : 66);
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
    const cx = L.boardFaceXMm - height / 2;
    boxes.push(box('gpu-body', 'gpu',
      [cx - height / 2 - 5, L.gpuSlotYMm - thick - 20, L.rearZMmm + 12],
      [cx + height / 2, L.gpuSlotYMm + 7, L.rearZMmm + 18 + len]));
    gpuPowerPorts(P.gpu, L).forEach((conn, i) => {
      const wMm = conn.widthMm;
      const z = conn.centerMm[2];
      boxes.push(box('gpu-connector-' + i, 'gpu',
        [conn.centerMm[0] - 14, L.gpuSlotYMm + 5, z - wMm / 2],
        [conn.centerMm[0] + 14, L.gpuSlotYMm + 21, z + wMm / 2]));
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
      [L.boardFaceXMm - 18, L.boardBottomMm + boardH - 166, L.boardRearZMmm - 12],
      [L.boardFaceXMm + 6, L.boardBottomMm + boardH - 2, L.boardRearZMmm + 32]));
    boxes.push(box('board-vrm-rear', 'board',
      [L.boardFaceXMm - 24, L.cpu.yMm - 48, L.boardRearZMmm + 14],
      [L.boardFaceXMm, L.cpu.yMm + 56, L.boardRearZMmm + 38]));
    boxes.push(box('board-vrm-top', 'board',
      [L.boardFaceXMm - 22, L.boardBottomMm + boardH - 30, L.cpu.zMm - 15],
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

/* Cableado apoyado/guiado (petición expresa de Gabi: que no flote).
 * cableRoutes() es la única fuente de verdad: components.js dibuja
 * exactamente estas rutas y el test de no-intersección las muestrea
 * contra GPU, RAM, placa, cristal, paneles y ventiladores.
 * Cada cable nace y muere en un conector insertado (fuente modular o
 * mazo fijo en un extremo; placa/gráfica/disco/cabecera en el otro),
 * discurre apoyado en el suelo bajo el cubrefuente, sube por el canal
 * de pasacables junto al borde frontal de la placa (con clips y
 * bridas de velcro), descansa sobre el cubrefuente o cuelga con caída
 * natural entre apoyos, sin atravesar ningún componente.
 * Es genérico: el catálogo no documenta cables ni pasacables; las
 * posiciones de conectores de placa/gráfica coinciden con las que
 * dibujan makeBoard/makeGpu/makePsu/makeStorage. */
export function cableChannelZ(model, L) {
  const boardW = model.parts.board?.dims.widthMm ?? 244;
  const gpu = model.parts.gpu;
  const gpuEndZ = gpu ? L.rearZMmm + 18 + (gpu.dims.lengthMm ?? 260) : -Infinity;
  return Math.min(Math.max(L.boardRearZMmm + boardW + 24, gpuEndZ + 30), L.frontZMmm - 52);
}
export function cableGrommets(model, L) {
  const boardH = model.parts.board?.dims.heightMm ?? 305;
  const atxY = Math.max(L.boardBottomMm + boardH * .52, L.gpuSlotYMm + 38);
  const ys = [L.shroudTopMm + 48, atxY, L.boardBottomMm + boardH - 54]
    .map(y => clampMm(y, L.shroudTopMm + 34, L.shell.heightMm - 44))
    .sort((a, b) => a - b);
  return ys.map(y => ({ xMm: L.trayXMm - 2, yMm: y, zMm: cableChannelZ(model, L) }));
}
// Ranuras del cubrefuente por las que emergen los cables: junto a la
// bandeja (canal de pasacables) y longitudinal bajo la gráfica.
function gpuExit(model, L) {
  // La ranura queda bajo los conectores (como monta un builder real):
  // el mazo sube en vertical pegado a la cara lateral, sin vano diagonal
  // colgando entre el cubrefuente y la gráfica.
  const d = model.parts.gpu.dims;
  const ports = gpuPowerPorts(model.parts.gpu, L);
  const z = ports.length
    ? ports.reduce((sum, c) => sum + c.centerMm[2], 0) / ports.length
    : L.rearZMmm + 18 + (d.lengthMm ?? 260) - 26;
  return [Math.min(L.boardFaceXMm - (d.heightMm ?? 125) - 17, model.parts.case?.driveBays35 > 0 ? -94 : -78), z];
}
export function shroudSlots(model, L) {
  const slots = [{ id: 'tray', centerXMm: L.trayXMm - 22, centerZMmm: cableChannelZ(model, L) + 4, sizeXMm: 32, sizeZMmm: 30 }];
  if (model.parts.gpu?.powerConnectors?.length) {
    const [x, z] = gpuExit(model, L);
    const ports = gpuPowerPorts(model.parts.gpu, L);
    const span = ports.length > 1
      ? ports.at(-1).centerMm[2] - ports[0].centerMm[2] + ports.at(-1).widthMm : 38;
    slots.push({ id: 'gpu', centerXMm: x, centerZMmm: z, sizeXMm: 28, sizeZMmm: Math.max(38, span + 14) });
  }
  if (model.parts.ssd?.kind?.startsWith('sata')) slots.push({ id: 'sata', centerXMm: -14,
    centerZMmm: L.frontZMmm - 160 - (model.parts.ssd.dims.lengthMm ?? 100) / 2, sizeXMm: 22, sizeZMmm: 24 });
  return slots;
}
// Cabeceras de ventilador genéricas que dibuja makeBoard y usan los cables.
export function boardHeaders(model, L) {
  const boardH = model.parts.board?.dims.heightMm ?? 305;
  const boardW = model.parts.board?.dims.widthMm ?? 244;
  const top = L.boardBottomMm + boardH, front = L.boardRearZMmm + boardW;
  return {
    cpuFan: [L.boardFaceXMm - 6, top - 40, L.ramSlotsZMmm - 30],
    sysFanTop: [L.boardFaceXMm - 6, top - 44, front - 5],
    sysFanRear: [L.boardFaceXMm - 6, top - 34, L.boardRearZMmm + 54],
    sysFanBottom: [L.boardFaceXMm - 6, L.boardBottomMm + 8, front - 62],
    frontPanel: [L.boardFaceXMm - 6, L.boardBottomMm + 9, front - (boardW < 190 ? 52 : 58)],
    usb3: [L.boardFaceXMm - 6, L.gpuSlotYMm + 86, front - 18],
    audio: [L.boardFaceXMm - 18, boardH < 190 ? top - 18 : L.boardBottomMm - 8, boardH < 190 ? front - 34 : L.boardRearZMmm + 34],
    argb: [L.boardFaceXMm - 18, boardH < 190 ? top - 18 : L.boardBottomMm - 8, front - 92],
    usb2: [L.boardFaceXMm - 18, boardH < 190 ? top - 18 : L.boardBottomMm - 8, front - 126],
  };
}

const vSub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const vLen = a => Math.hypot(...a);
const vUnit = a => { const l = vLen(a) || 1; return a.map(v => v / l); };

// Densifica la ruta: tramos apoyados rectos; vanos libres con caída
// parabólica (gravedad) proporcional a su proyección horizontal.
function densify(waypoints, sagMm) {
  const points = [];
  for (let i = 0; i < waypoints.length - 1; i++) {
    const a = waypoints[i], b = waypoints[i + 1];
    const span = vSub(b.p, a.p), len = vLen(span);
    const horiz = Math.hypot(span[0], span[2]);
    const sag = a.rest && b.rest ? 0 : Math.min(sagMm, horiz * .16);
    const n = Math.max(2, Math.ceil(len / 16));
    for (let j = i === 0 ? 0 : 1; j <= n; j++) {
      const t = j / n;
      points.push([
        a.p[0] + span[0] * t,
        a.p[1] + span[1] * t - sag * 4 * t * (1 - t),
        a.p[2] + span[2] * t,
      ]);
    }
  }
  return points;
}

export function cableCandidates(model, L, mode = 'standard') {
  const P = model.parts;
  const { widthMm: W, heightMm: H } = L.shell;
  const bx = L.boardFaceXMm, trayX = L.trayXMm, shroud = L.shroudTopMm;
  const boardH = P.board?.dims.heightMm ?? 305, boardW = P.board?.dims.widthMm ?? 244;
  const boardTop = L.boardBottomMm + boardH, boardFront = L.boardRearZMmm + boardW;
  const atxY = Math.max(L.boardBottomMm + boardH * .52, L.gpuSlotYMm + 38);
  const headers = boardHeaders(model, L);
  const grommets = cableGrommets(model, L);
  const gpuLen = P.gpu?.dims.lengthMm ?? 0;
  const gpuEndZ = L.rearZMmm + 18 + gpuLen, gpuTopY = L.gpuSlotYMm + 7;
  // Canal vertical junto a la bandeja, siempre tras el extremo de la
  // gráfica para no atravesarla (gráficas largas tapan el pasacables).
  const channelZ = cableChannelZ(model, L);
  const channelX = trayX - 12;
  const routes = [];
  const add = route => {
    route.style ??= route.id.startsWith('hose') ? 'rubber-hose'
      : route.id.includes('usb3') ? 'flat-ribbon'
      : route.id.startsWith('atx24') || route.id.startsWith('gpu-power') || route.id === 'eps' ? 'braided-sleeved'
      : route.radiusMm <= 2.2 ? 'thin-signal' : 'sleeved';
    route.minBendMm = Math.round(route.radiusMm * 1.7 * 10) / 10;
    if (mode === 'premium' && route.waypoints.length > 5 && !route.id.startsWith('hose')) {
      const p = route.waypoints[Math.floor(route.waypoints.length / 2)].p;
      route.supports = [...(route.supports ?? []), velcro(p[0], p[1], p[2])];
    }
    route.pointsMm = roundPath(densify(route.waypoints, route.sagMm ?? 7));
    delete route.waypoints;
    routes.push(route);
    return route;
  };
  const wp = (p, rest = false) => ({ p, rest });
  // Sockets modulares de la fuente (misma rejilla que dibuja makePsu).
  const psu = P.psu;
  const psuLen = psu?.dims.lengthMm ?? 150, psuW = psu?.dims.widthMm ?? 150, psuH = psu?.dims.heightMm ?? 86;
  const psuCx = W / 2 - psuW / 2 - 12, psuFrontZ = L.rearZMmm + 14 + psuLen;
  const modular = psu && psu.modular && psu.modular !== 'no modular';
  const socket = (row, i) => modular
    ? [psuCx - psuW / 2 + 28 + i * 33, 16 + psuH * (row === 0 ? .68 : .36), psuFrontZ]
    : [psuCx - psuW * .18, 16 + psuH * .5, psuFrontZ];
  const psuConnector = (row, i) => {
    const s = socket(row, i);
    return { posMm: [s[0], s[1], s[2] + 5], sizeMm: [21, 13, 12], dirMm: [0, 0, 1], latch: true };
  };
  // Salida de la fuente: conector insertado, alivio de tensión, bajada
  // al suelo y recorrido apoyado bajo el cubrefuente hasta la ranura.
  const fromPsu = (row, i, floorX, slotPoint) => {
    const s = socket(row, i);
    return [
      wp([s[0], s[1], s[2] + 11]),
      wp([s[0], s[1] - 4, s[2] + 34]),
      wp([floorX, 26, s[2] + 58], true),
      wp([floorX, 26, Math.max(s[2] + 30, slotPoint[2] - 26)], true),
      wp([slotPoint[0], shroud - 26, slotPoint[2]], true),
      wp([slotPoint[0], shroud + 16, slotPoint[2]]),
    ];
  };
  const clip = (x, y, z) => ({ kind: 'clip', posMm: [x, y, z] });
  const velcro = (x, y, z) => ({ kind: 'velcro', posMm: [x, y, z] });
  const comb = (x, y, z, wMm, axis = 'z') => ({ kind: 'comb', posMm: [x, y, z], widthMm: wMm, axis });

  if (psu && P.board) {
    // ATX 24 pines: seis hilos con peine, canal de pasacables con
    // brida y clip, y entrada recta al conector del borde de la placa.
    const runY = Math.max(atxY + 20, P.gpu ? gpuTopY + 36 : 0);
    const slot = [channelX - 4, shroud, channelZ];
    for (let i = 0; i < 6; i++) {
      const dx = (i % 2) * 7 - 3.5, dy = (Math.floor(i / 2) - 1) * 13;
      add({
        id: 'atx24-' + i, label: 'ATX 24 pines', radiusMm: 2.7,
        material: i % 2 ? 'accent' : 'cable', sagMm: 5,
        waypoints: [
          ...fromPsu(0, i < 3 ? 0 : 1, channelX - 16 + dx, [slot[0] + dx, shroud, slot[2]]),
          wp([channelX + dx, grommets[0].yMm, channelZ]),
          wp([channelX + dx, runY + dy, channelZ]),
          wp([bx - 24 + dx, runY + dy, boardFront + 6]),
          wp([bx - 14 + dx, atxY + dy, boardFront - 2]),
          wp([bx - 12 + dx, atxY + dy, boardFront - 3]),
        ],
        supports: i === 0 ? [
          velcro(channelX, grommets[0].yMm, channelZ),
          clip(channelX, runY, channelZ),
          comb(bx - 26, runY, boardFront + 8, 44, 'y'),
          comb(bx - 20, atxY + 26, boardFront - 2, 44, 'y'),
        ] : [],
        connectors: i === 0 ? [
          psuConnector(0, 0), psuConnector(0, 1),
          { posMm: [bx - 12, atxY, boardFront - 14], sizeMm: [18, 52, 15], dirMm: [0, 0, 1], latch: true },
        ] : [],
      });
    }
    // EPS CPU: sube por el canal frontal y recorre el borde superior
    // de la placa apoyado en clips, con caída suave, hasta entrar por
    // arriba en el conector EPS (la trasera la ocupan E/S y ventilador).
    const epsZ = L.boardRearZMmm + 44, topRunY = boardTop + 24;
    add({
      id: 'eps', label: 'EPS CPU 8 pines', radiusMm: 3.6, material: 'cable', sagMm: 3,
      waypoints: [
        ...fromPsu(0, 2, channelX + 1, [channelX - 14, shroud, channelZ + 10]),
        wp([channelX - 10, grommets[1].yMm, channelZ + 8]),
        wp([channelX - 10, topRunY, channelZ + 8]),
        wp([bx - 16, topRunY, boardFront - 30]),
        wp([bx - 16, topRunY, (boardFront + epsZ) / 2]),
        wp([bx - 16, topRunY, epsZ + 46]),
        wp([bx - 13, boardTop + 14, epsZ + 8]),
        wp([bx - 12, boardTop - 12, epsZ + 6]),
      ],
      supports: [
        velcro(channelX - 10, grommets[1].yMm, channelZ + 8),
        clip(channelX - 10, topRunY - 6, channelZ + 8),
        clip(bx - 16, topRunY, boardFront - 90),
        clip(bx - 16, topRunY, epsZ + 70),
        comb(bx - 15, boardTop + 16, epsZ + 12, 24),
      ],
      connectors: [
        psuConnector(0, 2),
        { posMm: [bx - 12, boardTop - 22, epsZ + 6], sizeMm: [16, 19, 23], dirMm: [0, 1, 0], latch: true },
      ],
    });
  }

  if (psu && P.gpu?.powerConnectors?.length) {
    // PCIe / 16 pines (tipo exacto no documentado): emerge de la
    // ranura longitudinal del cubrefuente, sube pegado a la cara
    // lateral de la gráfica (sin tocarla) con caída natural y entra
    // por arriba con radio amplio y peine junto al conector. Los
    // anclajes son los compartidos gpuPowerPorts (carcasa y cable).
    const conns = gpuPowerPorts(P.gpu, L);
    conns.forEach((conn, i) => {
      const wide = conn.kind === '16-pin';
      const wMm = conn.widthMm;
      const connZ = conn.centerMm[2];
      const connX = conn.centerMm[0];
      const [riseX] = gpuExit(model, L);
      // Arco semielíptico sobre la gráfica: tangente vertical en la
      // subida y en la entrada al conector, sin el pico de los puntos
      // sueltos anteriores (en la triple 316 de la caja exacta el codo
      // del ápice medía ~7 mm frente a los 9,2 del validador). La
      // altura escala con el vano subida-conector para que el radio
      // de curvatura del ápice (rx²/ry) se mantenga amplio también en
      // vanos cortos; el peine junto a la subida guía el arco, así que
      // sus puntos van apoyados y sin caída entre ellos.
      const spanMm = connX - riseX;
      const arcRyMm = Math.min(44, Math.max(26, spanMm * .55));
      const arcSteps = Math.max(6, Math.min(10, Math.round(spanMm / 9)));
      const arc = dz => Array.from({ length: arcSteps + 1 }, (_, k) => {
        const t = k / arcSteps, a = Math.PI * (1 - t);
        return wp([
          (riseX + connX) / 2 + spanMm / 2 * Math.cos(a),
          gpuTopY + 24 + arcRyMm * Math.sin(a),
          connZ + dz * (1 - .6 * t),
        ], true);
      });
      const strands = wide ? [[0, 5.4]] : [[-5, 3.1], [5, 3.1]];
      strands.forEach(([dz, r], s) => {
        add({
          id: `gpu-power-${i}-${s}`, label: conn.label ?? 'PCIe', radiusMm: r,
          material: s ? 'accent' : 'cable', sagMm: 3,
          waypoints: [
            ...(P.case?.enclosure?.exactShell ? [
              wp([socket(1, i)[0], socket(1, i)[1], socket(1, i)[2] + 11]),
              wp([socket(1, i)[0] - 12, 34, socket(1, i)[2] + 40], true),
              wp([riseX + 18, 26, connZ + dz - 8], true),
              wp([riseX + 4, shroud - 24, connZ + dz], true),
            ] : fromPsu(1, i, P.case?.driveBays35 > 0 ? Math.min(riseX + 26, -82) : riseX + 26, [riseX, shroud, connZ + dz])),
            wp([riseX + 6, shroud + 24, connZ + dz], true),
            wp([riseX, shroud + 58, connZ + dz], true),
            wp([riseX, gpuTopY + 16, connZ + dz], true),
            ...arc(dz),
          ],
          supports: s === 0 ? [
            velcro(riseX, shroud + 16, connZ),
            comb(riseX, Math.round((shroud + gpuTopY) / 2), connZ, wide ? 36 : 28),
            comb(riseX + 4, gpuTopY + 22, connZ, wide ? 36 : 28),
          ] : [],
          connectors: s === 0 ? [
            psuConnector(1, i),
            { posMm: [connX, gpuTopY + 10, connZ], sizeMm: [22, 19, wMm], dirMm: [0, 1, 0], latch: true,
              name: wide ? 'gpu-terminal-16pin-procedural' : 'gpu-terminal-procedural', kind: conn.kind },
          ] : [],
        });
      });
    });
  }

  if (psu && P.ssd && (P.ssd.kind === 'sata25' || P.ssd.kind === 'sata35')) {
    // SATA: alimentación desde la fuente y datos desde la placa, ambos
    // descansando sobre el cubrefuente hasta los conectores en L del disco.
    const driveLen = P.ssd.dims.lengthMm ?? 100, driveT = P.ssd.dims.thicknessMm ?? 7;
    const cz = L.frontZMmm - 96, cy = shroud + 16 + driveT / 2, rear = cz - driveLen / 2;
    add({
      id: 'sata-power', label: 'Alimentación SATA', radiusMm: 3.4, material: 'cable', sagMm: 3,
      waypoints: [
        ...fromPsu(1, 3, -6, [-14, shroud, rear - 64]),
        wp([-8, shroud + 4, rear - 34], true),
        wp([10, cy, rear - 16], true),
        wp([14, cy, rear - 9]),
      ],
      supports: [velcro(-12, shroud + 12, rear - 52)],
      connectors: [
        psuConnector(1, 3),
        { posMm: [14, cy, rear - 5], sizeMm: [30, 9, 11], dirMm: [0, 0, -1], latch: false },
      ],
    });
    if (P.board) add({
      id: 'sata-data', label: 'Datos SATA', radiusMm: 2.2, material: 'accent', sagMm: 4,
      waypoints: [
        wp([bx - 18, L.boardBottomMm + 34, boardFront - 30]),
        wp([channelX - 18, shroud + 15, channelZ - 6]),
        wp([channelX - 30, shroud + 4, rear - 40], true),
        wp([-24, cy + 3, rear - 18], true),
        wp([-16, cy + 3, rear - 9]),
      ],
      supports: [clip(channelX - 18, shroud + 70, channelZ - 6)],
      connectors: [
        { posMm: [bx - 10, L.boardBottomMm + 34, boardFront - 30], sizeMm: [15, 11, 13], dirMm: [-1, 0, 0], latch: true },
        { posMm: [-16, cy + 3, rear - 5], sizeMm: [16, 8, 11], dirMm: [0, 0, -1], latch: false },
      ],
    });
  }

  if (P.board) {
    // Cabeceras del borde inferior tapadas por la gráfica (mATX): el mazo
    // llega por debajo del disipador GPU, como se monta en real enchufando
    // antes de la gráfica; el terminal queda junto a la cabecera sin
    // atravesar el cuerpo. En Mini-ITX la cabecera queda sobre la GPU y
    // se entra por arriba.
    const gpuThick = P.gpu?.dims.thicknessMm ?? 50;
    const gpuBottomY = L.gpuSlotYMm - gpuThick - 20;
    const headerEndY = (headerY, lift = 0) => !P.gpu ? headerY + lift
      : headerY > gpuTopY - 10 ? gpuTopY + 3.5 + lift * .3
      : headerY + lift > gpuBottomY - 6 ? gpuBottomY - 6 : headerY + lift;
    // Frontal de la caja: mazo fino desde la E/S superior bajando por
    // el canal frontal con clips hasta la cabecera del borde inferior.
    const ioZ = Math.min(L.frontZMmm - 72, Math.max(L.frontZMmm - 88, P.gpu ? gpuEndZ + 36 : 0));
    for (let i = 0; i < 4; i++) {
      const dx = i * 3;
      add({
        id: 'front-panel-' + i, label: 'Frontal de la caja', radiusMm: 1.7,
        material: i === 3 ? 'accent' : 'cable', sagMm: 3,
        waypoints: [
          wp([-W * .16 + dx * 2, H - 21, L.frontZMmm - 72]),
          wp([channelX - 6 + dx, H - 23 - i * 1.5, L.frontZMmm - 72]),
          wp([channelX - 6 + dx, H - 74 - i * 6, ioZ]),
          wp([channelX - 4 + dx, grommets[2].yMm, channelZ + 14]),
          wp([channelX - 4 + dx, grommets[0].yMm, channelZ + 14]),
          // Mini-ITX: la cabecera queda sobre la gráfica y se llega por
          // arriba; en ATX/mATX, pegado al cubrefuente bajo la gráfica.
          ...(headers.frontPanel[1] > gpuTopY - 10 ? [
            wp([channelX - 8 + dx, gpuTopY + 7, channelZ + 10]),
            wp([bx - 24 + dx, gpuTopY + 5, boardFront - 40], true),
          ] : [
            wp([channelX - 8 + dx, shroud + 11 + i * 2, channelZ + 10]),
            wp([bx - 24 + dx, shroud + 11 + i * 2, boardFront - 30]),
            wp([bx - 24 + dx, shroud + 14 + i * 1.2, boardFront - 52]),
          ]),
          wp([headers.frontPanel[0] - 14 + dx, headerEndY(headers.frontPanel[1], i * 3), headers.frontPanel[2]]),
        ],
        supports: i === 0 ? [
          clip(channelX + 9, H - 70, ioZ - 6),
          velcro(channelX + 9, grommets[1].yMm, channelZ + 14),
          clip(channelX + 9, grommets[0].yMm, channelZ + 14),
        ] : [],
        connectors: i === 0 ? [
          { posMm: [-W * .16 + 6, H - 17, L.frontZMmm - 72], sizeMm: [52, 9, 20], dirMm: [0, -1, 0], latch: false },
          { posMm: [headers.frontPanel[0] - 4, headerEndY(headers.frontPanel[1], 4), headers.frontPanel[2]], sizeMm: [11, 13, 42], dirMm: [-1, 0, 0], latch: false },
        ] : [],
      });
    }
    // Ventilador trasero a SYS_FAN por detrás del borde superior de la
    // placa (x tras el PCB), con clip junto a la bandeja.
    const rearFan = fanPlacements(model, L).find(f => f.id === 'case-rear');
    if (rearFan) {
      const [fx, fy, fz] = rearFan.centerMm, fr = rearFan.radiusMm * 1.08;
      add({
        id: 'fan-rear', label: 'Ventilador trasero', radiusMm: 2, material: 'cable', sagMm: 6,
        // Sale hacia el frontal librando el bloque E/S y corre tras el
        // PCB (entre placa y bandeja) hasta la cabecera, como en real.
        waypoints: P.case?.enclosure?.exactShell ? [
          wp([fx + fr - 4, fy + fr, fz + 12]),
          wp([fx + fr + 5, boardTop + 20, fz + 12]),
          wp([headers.sysFanRear[0] - 2, boardTop + 20, headers.sysFanRear[2] - 10], true),
          wp([headers.sysFanRear[0] - 6, boardTop - 25, headers.sysFanRear[2] - 10], true),
          wp([headers.sysFanRear[0] - 6, headers.sysFanRear[1] + 4, headers.sysFanRear[2]], true),
        ] : [
          wp([fx + fr - 6, fy - fr + 12, fz + 18]),
          wp([fx + fr - 6, boardTop + 24, fz + 18]),
        ].concat(P.case?.enclosure?.exactShell ? [] : [
          wp([trayX - 3, boardTop + 24, fz + 20]),
          wp([trayX - 3, headers.sysFanTop[1] + 8, boardFront + 12]),
          wp([bx - 12, headers.sysFanTop[1] + 8, boardFront + 10]),
          wp([headers.sysFanTop[0] - 4, headers.sysFanTop[1] + 6, headers.sysFanTop[2] + 7], true),
        ]),
        supports: P.case?.enclosure?.exactShell ? [clip(fx + fr + 5, boardTop + 20, fz + 12), clip(headers.sysFanRear[0] - 2, boardTop + 20, headers.sysFanRear[2] - 10)] : [clip(fx + fr - 6, boardTop + 20, fz + 18), clip(trayX - 3, boardTop + 20, fz + 20), clip(trayX - 8, headers.sysFanTop[1] + 8, boardFront + 14)],
        connectors: [
          { posMm: P.case?.enclosure?.exactShell ? [fx + fr - 2, fy + fr - 2, fz + 12] : [fx + fr - 2, fy - fr + 10, fz + 12], sizeMm: [10, 8, 10], dirMm: [1, -0.4, 0.4], latch: false },
          { posMm: P.case?.enclosure?.exactShell ? [headers.sysFanRear[0] - 2, headers.sysFanRear[1] + 4, headers.sysFanRear[2]] : [headers.sysFanTop[0] - 2, headers.sysFanTop[1] + 4, headers.sysFanTop[2]], sizeMm: [10, 10, 14], dirMm: [0.4, 0.6, 0], latch: false },
        ],
      });
    }
    // Ventiladores frontales: cada uno baja pegado al canal frontal y
    // el mazo entra en la cabecera inferior con brida.
    const frontFans = fanPlacements(model, L).filter(f => f.id.startsWith('case-front'));
    frontFans.forEach((fan, i) => {
      const [fx, fy, fz] = fan.centerMm, fr = fan.radiusMm * 1.08;
      add({
        id: 'fan-front-' + i, label: 'Ventilador frontal', radiusMm: 2,
        material: i % 2 ? 'accent' : 'cable', sagMm: 6,
        waypoints: [
          wp([fx + fr - 4, Math.max(fy - fr + 14, shroud + 18), fz - 16]),
          wp([channelX + 7, Math.max(fy - fr - 6, shroud + 24), L.frontZMmm - 64]),
          wp([channelX + 7, fy > grommets[1].yMm ? Math.min(grommets[1].yMm, fy - fr - 24) : grommets[1].yMm, channelZ + 20]),
          // Mini-ITX: cabecera sobre la gráfica, llegada por el hueco
          // entre gráfica y RAM; si no, pegado al cubrefuente.
          ...(headers.sysFanBottom[1] > gpuTopY - 20 ? [
            wp([channelX + 7, headers.sysFanBottom[1] + 18 + i * 4, channelZ + 20], true),
            wp([channelX + 7, gpuTopY + 5, channelZ + 20], true),
            wp([bx - 18, gpuTopY + 5, boardFront - 20], true),
          ] : [
            wp([channelX + 7, shroud + 18 + i * 3, channelZ + 20]),
            wp([bx - 18, shroud + 14 + i * 3, boardFront + 4]),
            wp([bx - 20, shroud + 16 + i * 3, boardFront - 56]),
          ]),
          wp([headers.sysFanBottom[0] - 8, headerEndY(headers.sysFanBottom[1], i * 5), headers.sysFanBottom[2]], true),
        ],
        supports: i === 0 ? [
          clip(channelX + 7, grommets[1].yMm, channelZ + 20),
          velcro(channelX + 7, headers.sysFanBottom[1] > gpuTopY - 20
            ? headers.sysFanBottom[1] + 18 : grommets[0].yMm + 16, channelZ + 20),
        ] : [],
        connectors: [
          { posMm: [fx + fr, Math.max(fy - fr + 12, shroud + 18), fz - 14], sizeMm: [10, 8, 10], dirMm: [1, -0.4, -0.4], latch: false },
          ...(i === 0 ? [{ posMm: [headers.sysFanBottom[0] - 3, headerEndY(headers.sysFanBottom[1], 5), headers.sysFanBottom[2]], sizeMm: [10, 12, 15], dirMm: [-1, 0.3, 0], latch: false }] : []),
        ],
      });
    });
  }

  if (mode === 'premium' && P.board && P.case) {
    const io = [W * .28, H - 21, L.frontZMmm - 72];
    const channelRoute = (id, label, radiusMm, header, endLift = 0, material = 'cable') => add({
      id, label, radiusMm, material, sagMm: 3,
      waypoints: [
        wp(io), wp([bx + (radiusMm > 3 ? 5 : 11), H - 26, io[2]]),
        wp([bx + (radiusMm > 3 ? 5 : 11), Math.min(H - 34, Math.max(header[1] + 54, grommets[1].yMm)), channelZ + 24]),
        ...(header[1] < L.gpuSlotYMm - 40 ? [
          wp([bx + 11, shroud + 18, channelZ + 24]),
          wp([header[0], shroud + 7, channelZ + 24]),
          wp([header[0], shroud + 7, header[2]]),
          wp([header[0], header[1] + endLift, header[2]]),
        ] : [
          wp([bx + (radiusMm > 3 ? 5 : 11), header[1] + 22 + endLift, channelZ + 24]),
          wp([bx + 5, header[1] + endLift, channelZ]),
        ]),
      ],
      supports: [clip(bx + (radiusMm > 3 ? 5 : 11), Math.min(H - 40, header[1] + 54), channelZ + 24),
        velcro(bx + (radiusMm > 3 ? 5 : 11), header[1] + 24 + endLift, channelZ + 24)],
      connectors: [
        { posMm: [io[0], io[1] + 4, io[2]], sizeMm: [34, 9, 18], dirMm: [0, -1, 0], latch: false },
        { posMm: header[1] < L.gpuSlotYMm - 40 ? [header[0] - 4, header[1] + endLift, header[2]] : [bx + 1, header[1] + endLift, channelZ], sizeMm: [12, 14, 24], dirMm: [-1, 0, 0], latch: true },
      ],
    });
    channelRoute('front-usb3', 'USB frontal', 4.2, headers.usb3, 6);
    channelRoute('front-audio', 'Audio frontal HD', 1.8, headers.audio, 0, 'accent');
    const argbFans = (P.case?.rgb || P.cooler?.rgb) ? fanPlacements(model, L).filter(f => f.id.startsWith('case-front') || f.id.startsWith('aio-')) : [];
    if (argbFans.length) {
      const fan = argbFans.at(-1);
      add({
        id: 'argb-chain', label: 'ARGB ventiladores', radiusMm: 1.6, material: 'accent', sagMm: 4,
        waypoints: [
          wp([fan.centerMm[0] + fan.radiusMm, fan.centerMm[1] - fan.radiusMm * .7, fan.centerMm[2] - 18]),
          wp([channelX + 7, Math.min(H - 34, Math.max(headers.argb[1] + 70, fan.centerMm[1] - fan.radiusMm - 18)), channelZ + 28]),
          ...(headers.argb[1] < L.gpuSlotYMm - 40 ? [
            wp([channelX + 9, shroud + 25, channelZ + 28]),
            wp([headers.argb[0], shroud + 25, channelZ + 28]),
            wp([headers.argb[0], shroud + 25, headers.argb[2]]),
            wp([headers.argb[0], headers.argb[1], headers.argb[2]]),
          ] : [
            wp([bx + 5, headers.argb[1], channelZ]),
          ]),
        ],
        supports: [velcro(channelX + 7, headers.argb[1] + 28, channelZ + 28)],
        connectors: [
          { posMm: [fan.centerMm[0] + fan.radiusMm + 4, fan.centerMm[1] - fan.radiusMm * .7, fan.centerMm[2] - 18], sizeMm: [10, 8, 12], dirMm: [1, -.4, -.4], latch: false },
          { posMm: headers.argb[1] < L.gpuSlotYMm - 40 ? [headers.argb[0] - 4, headers.argb[1], headers.argb[2]] : [bx + 1, headers.argb[1], channelZ], sizeMm: [10, 10, 16], dirMm: [-1, 0, 0], latch: false },
        ],
      });
    }
    if (P.cooler?.kind === 'aio') add({
      id: 'aio-control-usb', label: 'Control AIO USB', radiusMm: 1.8, material: 'accent', sagMm: 5,
      waypoints: [
        wp([bx - 42, L.cpu.yMm + 34, L.cpu.zMm + 12]),
        wp([bx - 44, L.cpu.yMm + 105, L.cpu.zMm + 12], true),
        wp([bx - 44, L.cpu.yMm + 105, L.cpu.zMm + 72], true),
        wp([bx - 44, L.cpu.yMm + 105, L.cpu.zMm + 188], true),
        wp([channelX + 7, L.cpu.yMm + 105, channelZ + 18], true),
        ...(headers.usb2[1] < L.gpuSlotYMm - 40 ? [
          wp([channelX + 9, shroud + 15, channelZ + 18]),
          wp([headers.usb2[0], shroud + 15, channelZ + 18]),
          wp([headers.usb2[0], shroud + 15, headers.usb2[2]]),
          wp([headers.usb2[0], headers.usb2[1], headers.usb2[2]]),
        ] : [
          wp([bx + 5, headers.usb2[1], channelZ]),
        ]),
      ],
      supports: [clip(channelX + 7, L.cpu.yMm + 60, channelZ + 18)],
      connectors: [
        { posMm: [bx - 42, L.cpu.yMm + 34, L.cpu.zMm + 12], sizeMm: [12, 10, 14], dirMm: [-.5, .5, .5], latch: false },
        { posMm: headers.usb2[1] < L.gpuSlotYMm - 40 ? [headers.usb2[0] - 4, headers.usb2[1], headers.usb2[2]] : [bx + 1, headers.usb2[1], channelZ], sizeMm: [10, 10, 18], dirMm: [-1, 0, 0], latch: false },
      ],
    });
  }
  const cooler = P.cooler;
  if (P.board && cooler?.kind === 'aio') {
    // Bomba a CPU_FAN: tramo corto con caída entre la bomba y la
    // cabecera, sin tocar la RAM (termina antes del primer módulo).
    const { xMm: cx0, yMm: cy0, zMm: cz0 } = L.cpu;
    const exactShell = P.case?.enclosure?.exactShell === true;
    add({
      id: 'aio-pump', label: 'Bomba AIO a CPU_FAN', radiusMm: 2.2, material: 'cable', sagMm: 9,
      // Caja exacta estrecha: tramo bajo, bajo los ventiladores del
      // radiador superior y antes del primer módulo RAM.
      waypoints: exactShell ? [
        wp([cx0 - 38, cy0 + 30, cz0 + 40]),
        wp([cx0 - 20, cy0 + 34, headers.cpuFan[2] - 12]),
        wp([headers.cpuFan[0] - 6, headers.cpuFan[1] + 4, headers.cpuFan[2]]),
      ] : [
        wp([cx0 - 46, cy0 + 38, cz0 + 8]),
        wp([cx0 - 46, cy0 + 48, cz0 + 8]),
        wp([cx0 - 44, cy0 + 56, Math.min(cz0 + 52, headers.cpuFan[2] - 4)]),
        wp([headers.cpuFan[0] - 16, headers.cpuFan[1] + 6, headers.cpuFan[2] - 16]),
        wp([headers.cpuFan[0] - 6, headers.cpuFan[1] + 4, headers.cpuFan[2]]),
      ],
      supports: [exactShell ? clip(cx0 - 20, cy0 + 34, headers.cpuFan[2] - 12)
        : clip(cx0 - 42, cy0 + 58, Math.min(cz0 + 54, headers.cpuFan[2] - 2))],
      connectors: [
        exactShell
          ? { posMm: [cx0 - 38, cy0 + 30, cz0 + 40], sizeMm: [12, 10, 14], dirMm: [0.4, 0.4, 0.6], latch: false }
          : { posMm: [cx0 - 46, cy0 + 36, cz0 + 8], sizeMm: [12, 10, 14], dirMm: [-0.6, 0.6, 0.4], latch: false },
        { posMm: [headers.cpuFan[0] - 3, headers.cpuFan[1] + 3, headers.cpuFan[2]], sizeMm: [10, 11, 15], dirMm: [-0.5, 0.5, -0.4], latch: false },
      ],
    });
    // Ventiladores del radiador: mazo pegado al borde del radiador y
    // bajada por el canal hasta SYS_FAN.
    const aioFans = fanPlacements(model, L).filter(f => f.id.startsWith('aio-'));
    if (aioFans.length) {
      const first = aioFans[0], last = aioFans[aioFans.length - 1];
      const top = L.aioMount !== 'front';
      const topZ = Math.max(channelZ, headers.sysFanTop[2] + 54);
      const start = top
        ? [last.maxMm[0] + 3, last.centerMm[1] + 6, last.centerMm[2] + last.radiusMm * .6]
        : [last.radiusMm, last.centerMm[1] + last.radiusMm * .6, last.centerMm[2] - 16];
      add({
        id: 'aio-fans', label: 'Ventiladores AIO', radiusMm: 2.2, material: 'accent', sagMm: 7,
        waypoints: top ? [
          wp(start),
          wp([channelX - 23, start[1] + 12, topZ + 4]),
          wp([channelX - 16, start[1] + 18, topZ + 4]),
          wp([channelX - 16, headers.sysFanTop[1] + 34, topZ - 42]),
          wp([headers.sysFanTop[0] - 6, headers.sysFanTop[1] + 8, headers.sysFanTop[2] + 18], true),
          wp([headers.sysFanTop[0] - 6, headers.sysFanTop[1] + 8, headers.sysFanTop[2] + 4], true),
        ] : [
          wp(start),
          wp([start[0] + 16, start[1] + 5, Math.min(start[2] + 24, L.frontZMmm - 64)]),
          wp([channelX - 16, start[1] + 12, Math.min(start[2] + 48, channelZ + 4)]),
          wp([channelX - 16, headers.sysFanTop[1] + 34, channelZ + 4]),
          wp([headers.sysFanTop[0] - 10, headers.sysFanTop[1] + 12, headers.sysFanTop[2] + 18]),
          wp([headers.sysFanTop[0] - 6, headers.sysFanTop[1] + 8, headers.sysFanTop[2] + 4]),
        ],
        supports: [
          clip(channelX - 16, Math.min(H - 58, start[1] + 4), channelZ + 4),
          velcro(channelX - 16, headers.sysFanTop[1] + 40, topZ - 40),
        ],
        connectors: [
          { posMm: [start[0] + 3, start[1], start[2]], sizeMm: [10, 8, 12], dirMm: [1, 0.3, 0.3], latch: false },
          { posMm: [headers.sysFanTop[0] - 3, headers.sysFanTop[1] + 6, headers.sysFanTop[2] + 2], sizeMm: [10, 10, 14], dirMm: [-0.4, 0.6, 0.2], latch: false },
        ],
      });
      void first;
    }
  } else if (P.board && cooler) {
    // Ventilador de la torre/perfil bajo a CPU_FAN con caída corta.
    const fan = fanPlacements(model, L).find(f => f.id.startsWith('cooler-'));
    if (fan) {
      const [fx, fy, fz] = fan.centerMm, fr = fan.radiusMm * 1.08;
      const rearTowerFan = fan.towerZMmm != null && fz < fan.towerZMmm - 10;
      add({
        id: 'cooler-fan', label: 'Ventilador CPU a CPU_FAN', radiusMm: 2, material: 'cable', sagMm: 8,
        waypoints: rearTowerFan ? [
          // Sale por la esquina inferior del marco, rodea la torre por el
          // lateral del cristal con clips y entra en CPU_FAN por arriba,
          // sin cruzar aletas ni RAM.
          wp([fx - fr - 6, fy - fr + 12, fz + 16]),
          wp([fx - fr - 14, fy - fr + 6, fan.towerZMmm - 30], true),
          wp([fx - fr - 14, fy + fr + 38, fan.towerZMmm - 34], true),
          wp([bx - 12, fy + fr + 38, Math.min(headers.cpuFan[2] - 34, L.cpu.zMm - 23)], true),
          wp([bx - 12, headers.cpuFan[1] + 6, Math.min(headers.cpuFan[2] - 34, L.cpu.zMm - 23)], true),
          wp([headers.cpuFan[0] - 6, headers.cpuFan[1] + 6, headers.cpuFan[2]], true),
          wp([headers.cpuFan[0] - 6, headers.cpuFan[1] + 3, headers.cpuFan[2]], true),
        ] : [
          wp([fx + fr * .55, fy - fr + 16, fz + 20]),
          wp([bx - 22, fy - fr + 8, fz + 22]),
          wp([headers.cpuFan[0] - 18, headers.cpuFan[1] - 8, headers.cpuFan[2] - 14]),
          wp([headers.cpuFan[0] - 6, headers.cpuFan[1] + 3, headers.cpuFan[2]]),
        ],
        supports: rearTowerFan
          ? [clip(fx - fr - 14, fy, fan.towerZMmm - 32), clip(bx - 40, fy + fr + 20, fan.towerZMmm - 34)]
          : [clip(bx - 34, fy - fr, Math.min(fz + 46, L.ramSlotsZMmm - 24))],
        connectors: [
          rearTowerFan
            ? { posMm: [fx - fr - 4, fy - fr + 12, fz + 14], sizeMm: [10, 8, 10], dirMm: [-0.7, -0.5, 0.3], latch: false }
            : { posMm: [fx + fr * .58, fy - fr + 14, fz + 16], sizeMm: [10, 8, 10], dirMm: [0.7, -0.5, 0.3], latch: false },
          { posMm: [headers.cpuFan[0] - 3, headers.cpuFan[1] + 2, headers.cpuFan[2]], sizeMm: [10, 11, 15], dirMm: [-0.5, 0.4, -0.4], latch: false },
        ],
      });
    }
  }
  if (cooler?.kind === 'aio') {
    // Dos curvas cúbicas por manguera. La salida del depósito queda
    // en el lateral exterior del radiador, fuera del disco del ventilador.
    const rad = fanPlacements(model, L).find(f => f.radiator)?.radiator;
    if (rad && P.case?.enclosure?.exactShell && rad.horizontal) {
      // Caja exacta: las mangueras suben por el hueco entre ventiladores
      // del radiador (lado bandeja, sin tocar RAM ni cristal) hasta el
      // tanque frontal del radiador.
      const [rx, ry, rz] = rad.centerMm, len = cooler.dims.lengthMm ?? cooler.radiatorClass + 32;
      const gapZ = L.ramSlotsZMmm + 86;
      for (const sign of [-1, 1]) {
        const a = [L.cpu.xMm - 38, L.cpu.yMm + sign * 13, L.cpu.zMm + 46];
        const b = [rx + (cooler.dims.widthMm ?? 120) / 2 + 8, ry + 6, rz + len / 2 - 22 + sign * 10];
        const pts = [a,
          [0, L.cpu.yMm + 8 + sign * 6, gapZ - 58],
          [b[0], L.cpu.yMm + 18 + sign * 6, gapZ + 2],
          [b[0], ry - 22, gapZ + 18],
          b];
        // Catmull-Rom uniforme: curvatura continua sin codos de polilínea;
        // los puntos muestreados son exactamente los que dibuja guidedTube.
        const pointsMm = [];
        const ext = [[a[0] + 28, a[1], a[2] - 24], ...pts, [b[0], b[1], b[2] + 34]];
        for (let i = 1; i < ext.length - 2; i++)
          for (let j = i === 1 ? 0 : 1; j <= 12; j++) {
            const t = j / 12, t2 = t * t, t3 = t2 * t;
            const m1 = k => .5 * (ext[i + 1][k] - ext[i - 1][k]);
            const m2 = k => .5 * (ext[i + 2][k] - ext[i][k]);
            pointsMm.push([0, 1, 2].map(k =>
              (2 * t3 - 3 * t2 + 1) * ext[i][k] + (t3 - 2 * t2 + t) * m1(k) +
              (-2 * t3 + 3 * t2) * ext[i + 1][k] + (t3 - t2) * m2(k)));
          }
        routes.push({ id: sign < 0 ? 'hose-0' : 'hose-1', label: 'Circuito AIO', radiusMm: 5.4,
          pointsMm, fittings: [a, b], material: 'cable', style: 'rubber-hose', minBendMm: 9.2, supports: [], connectors: [] });
      }
    } else if (rad) for (const sign of [-1, 1]) {
      const [rx, ry, rz] = rad.centerMm, len = cooler.dims.lengthMm ?? cooler.radiatorClass + 32;
      const edge = rx - (cooler.dims.widthMm ?? 120) / 2;
      const hoseX = Math.max(edge - 9, -W / 2 + 17);
      const a = [L.cpu.xMm - 76, L.cpu.yMm + sign * 13, L.cpu.zMm + 8];
      const b = [hoseX, rad.horizontal ? ry : ry + len * .24 + sign * 12,
        rad.horizontal ? rz + len * .27 - sign * 12 : rz];
      const elbow = [hoseX - 3, Math.min(a[1] + 8, b[1] - 34), b[2] - 45];
      const pointsMm = [a];
      const arc = (u, v, w, end) => {
        for (let j = 1; j <= 18; j++) {
          const t = j / 18, s = 1 - t;
          pointsMm.push(u.map((val, k) => s ** 3 * val + 3 * s * s * t * v[k] + 3 * s * t * t * w[k] + t ** 3 * end[k]));
        }
      };
      arc(a, [a[0] - 60, a[1], a[2]], [elbow[0], elbow[1] - 26, elbow[2] - 40], elbow);
      arc(elbow, [elbow[0], elbow[1] + 13, elbow[2] + 20], [hoseX - 4, b[1], b[2]], b);
      routes.push({ id: sign < 0 ? 'hose-0' : 'hose-1', label: 'Circuito AIO', radiusMm: 5.4,
        pointsMm, fittings: [a, b], material: 'cable', style: 'rubber-hose', minBendMm: 9.2, supports: [], connectors: [] });
    }
  }
  return routes;
}

// El techo y el faldón se construyen y se validan con las mismas piezas.
// Cada corte deja aire de verdad, también por debajo de la cubierta.
export function shroudPanels(model, L) {
  const { widthMm: W, depthMm: D } = L.shell;
  const x = W * .46, z = D * .45, h = L.shroudTopMm;
  let cells = [[-x, x, -z, z]];
  for (const slot of shroudSlots(model, L)) {
    const { centerXMm: cx, centerZMmm: cz, sizeXMm: w, sizeZMmm: d } = slot;
    cells = cells.flatMap(([l, r, a, b]) => {
      const i = clampMm(cx - w / 2, l, r), j = clampMm(cx + w / 2, l, r);
      const k = clampMm(cz - d / 2, a, b), m = clampMm(cz + d / 2, a, b);
      if (i >= j || k >= m) return [[l, r, a, b]];
      return [[l, i, a, b], [j, r, a, b], [i, j, a, k], [i, j, m, b]]
        .filter(([u, v, s, t]) => v > u && t > s);
    });
  }
  const panels = cells.map(([l, r, a, b]) => ({ minMm: [l, h - 3, a], maxMm: [r, h, b] }));
  panels.push({ minMm: [-x, 18, -z], maxMm: [-x + 3, h - 3, z] });
  return panels;
}

// Intersección continua del segmento con la caja dilatada (conservadora en
// las esquinas). Incluye los extremos y el espesor de las caras del tubo.
export function segmentContact(a, b, radius, box) {
  let lo = 0, hi = 1;
  for (let k = 0; k < 3; k++) {
    const min = box.minMm[k] - radius, max = box.maxMm[k] + radius;
    const d = b[k] - a[k];
    if (Math.abs(d) < 1e-9) {
      if (a[k] < min || a[k] > max) return null;
    } else {
      const u = (min - a[k]) / d, v = (max - a[k]) / d;
      lo = Math.max(lo, Math.min(u, v)); hi = Math.min(hi, Math.max(u, v));
      if (lo > hi) return null;
    }
  }
  return [lo, hi];
}

export function cableObstacles(model, L) {
  const P = model.parts, { widthMm: W, heightMm: H, depthMm: D } = L.shell;
  const solids = fanObstacleBoxes(model, L).filter(b => b.id !== 'psu-shroud' && (P.case || b.owner !== 'case'));
  const box = (id, center, size) => solids.push({ id,
    minMm: center.map((v, i) => v - size[i] / 2), maxMm: center.map((v, i) => v + size[i] / 2) });
  if (P.case) {
    for (const panel of shroudPanels(model, L)) solids.push({ ...panel, id: 'shroud' });
    box('floor', [0, 9, 0], [W, 18, D]);
    box('tray', [W / 2 - 8, H / 2, 0], [16, H, D]);
    if (P.case.driveBays35 > 0) box('bay', [-W * .1, 56, D / 2 - 110], [108, 74, 146]);
  }
  const fans = fanPlacements(model, L).filter(f => P[f.owner]);
  for (const fan of fans) solids.push({ ...fan, id: 'fan:' + fan.id });
  if (P.psu) {
    const { widthMm: w = 150, heightMm: h = 86, lengthMm: d = 150 } = P.psu.dims;
    box('psu', [W / 2 - 12 - (w ?? 150) / 2, 16 + (h ?? 86) / 2, L.rearZMmm + 14 + (d ?? 150) / 2],
      [w ?? 150, h ?? 86, d ?? 150]);
  }
  const rad = fans.find(f => f.radiator)?.radiator;
  const cooler = P.cooler, { xMm: x, yMm: y, zMm: z } = L.cpu;
  if (rad) {
    const w = cooler.dims.widthMm ?? 120, t = (cooler.dims.thicknessMm ?? 27) + 6;
    const len = cooler.dims.lengthMm ?? cooler.radiatorClass + 32;
    box('radiator', rad.centerMm, rad.horizontal ? [w, t, len] : [w, len, t]);
    box('pump', [x - 38, y, z], [60, 76, 76]);
  } else if (cooler) {
    const tower = fans.find(f => f.finDepthMm), h = cooler.dims.heightMm ?? 155;
    if (tower) box('tower', [x - h / 2 - 8, y + 8, tower.towerZMmm],
      [h * .86, tower.finHeightMm + 18, tower.finDepthMm + 8]);
    else box('sink', [x - h / 2, y, z], [h, 104, 104]);
  }
  if (P.ssd?.kind?.startsWith('sata')) {
    const d = P.ssd.dims;
    box('drive', [0, L.shroudTopMm + 16 + (d.thicknessMm ?? 7) / 2, L.frontZMmm - 96],
      [d.widthMm ?? 70, d.thicknessMm ?? 7, d.lengthMm ?? 100]);
  }
  return solids;
}

// Redondeo acotado antes de comprobar colisiones. Cada punto se convierte
// exactamente en un anillo de la malla, sin resamplear después del filtro.
function roundPath(points) {
  const out = [points[0]];
  for (let i = 1; i < points.length - 1; i++) {
    const p = points[i], a = vSub(points[i - 1], p), b = vSub(points[i + 1], p);
    if (Math.min(vLen(a), vLen(b)) < .01) continue;
    if (vLen(vSub(vUnit(a), vUnit(b))) > 1.99) { out.push(p); continue; }
    for (const t of [0, .33, .67, 1])
      out.push(p.map((v, k) => v + .58 * ((1 - t) ** 2 * a[k] + t ** 2 * b[k])));
  }
  out.push(points.at(-1));
  return out;
}

export function cableConflict(route, solids) {
  const { pointsMm: pts, radiusMm: r, id } = route;
  if (!(r > 0 && Number.isFinite(r)) || pts.length < 2 ||
      pts.some(p => p.length !== 3 || !p.every(Number.isFinite))) return 'invalid';
  const socket = id === 'fan-rear' ? 'fan:case-rear' :
    id.startsWith('fan-front-') ? 'fan:case-front-' + id.split('-').at(-1) :
    id === 'aio-pump' || id === 'aio-control-usb' ? 'pump' : null;
  for (const solid of solids) {
    const host = solid.id === socket ||
      (id === 'cooler-fan' && solid.id.startsWith('fan:cooler-')) ||
      (id === 'aio-fans' && solid.id.startsWith('fan:aio-'));
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], hit = segmentContact(a, b, r, solid);
      if (!hit) continue;
      // Únicamente la porción en el pequeño alojamiento del propio terminal.
      if (host && hit.every(t => vLen(a.map((v, k) => v + t * (b[k] - v) - pts[0][k])) <= 12)) continue;
      return solid.id;
    }
  }
  return null;
}

export function cableRoutes(model, L, options = {}) {
  return planCables(model, L, options).routes;
}

export function planCables(model, L = layoutFor(model), { mode = 'standard' } = {}) {
  const solids = cableObstacles(model, L);
  const routes = [], omitted = [], groups = new Map();
  for (const route of cableCandidates(model, L, mode)) {
    const group = route.id.replace(/^(hose|atx24|gpu-power-\d+|front-panel|fan-front)-\d+$/, '$1');
    if (!groups.has(group)) groups.set(group, []);
    groups.get(group).push(route);
  }
  for (const [id, bundle] of groups) {
    const reason = !model.parts.case && !['aio-pump','cooler-fan','hose'].includes(id) ? 'case' :
      bundle.map(route => cableConflict(route, solids)).find(Boolean);
    if (reason) omitted.push({ id, reason });
    else routes.push(...bundle);
  }
  return { routes, omitted };
}

// Validación geométrica ilustrativa (no certificación física): complementa
// cableConflict/planCables comprobando cristal, tapa, ranuras del
// cubrefuente, extremos en conector, apoyos sobre la ruta y curvatura.
// Muestreo lineal: guidedTube dibuja la polilínea por los puntos
// certificados, así que validar los segmentos valida la malla.
export function sampleCableCurve(pointsMm, stepMm = 4) {
  const out = [];
  for (let i = 0; i < pointsMm.length - 1; i++) {
    const a = pointsMm[i], b = pointsMm[i + 1];
    const n = Math.max(1, Math.ceil(Math.hypot(...b.map((v, j) => v - a[j])) / stepMm));
    for (let j = i === 0 ? 0 : 1; j <= n; j++)
      out.push(a.map((v, k) => v + (b[k] - v) * j / n));
  }
  return out;
}
const distToBoxMm = (p, b) => Math.hypot(
  Math.max(b.minMm[0] - p[0], 0, p[0] - b.maxMm[0]),
  Math.max(b.minMm[1] - p[1], 0, p[1] - b.maxMm[1]),
  Math.max(b.minMm[2] - p[2], 0, p[2] - b.maxMm[2]));
function distToFanMm(p, fan) {
  const axis = 'xyz'.indexOf(fan.axis);
  const dAxis = Math.abs(p[axis] - fan.centerMm[axis]) - (fan.depthMm + 6) / 2;
  const others = [0, 1, 2].filter(i => i !== axis);
  const dRadial = Math.hypot(p[others[0]] - fan.centerMm[others[0]],
    p[others[1]] - fan.centerMm[others[1]]) - fan.radiusMm * 1.08;
  return Math.hypot(Math.max(dAxis, 0), Math.max(dRadial, 0)) +
    Math.min(Math.max(dAxis, dRadial), 0);
}
const FAN_OWNER = routeId =>
  routeId === 'fan-rear' ? ['case-rear'] :
  routeId.startsWith('fan-front') ? ['case-front'] :
  routeId === 'aio-fans' ? ['aio-'] :
  routeId === 'cooler-fan' || routeId === 'aio-pump' ? ['cooler-'] : [];
export function validateCableRoutes(model, L, routesOrOptions = {}) {
  const routes = Array.isArray(routesOrOptions) ? routesOrOptions : cableRoutes(model, L, routesOrOptions);
  const issues = [];
  const obstacles = fanObstacleBoxes(model, L).filter(b => b.id !== 'psu-shroud');
  const fans = fanPlacements(model, L);
  const slots = shroudSlots(model, L);
  const bundleOf = id => id.replace(/^(hose|atx24|gpu-power-\d+|front-panel|fan-front)-\d+$/, '$1');
  for (const route of routes) {
    const pts = sampleCableCurve(route.pointsMm);
    // Los hilos secundarios comparten el conector dibujado por el mazo.
    const bundleConnectors = routes.filter(r => bundleOf(r.id) === bundleOf(route.id))
      .flatMap(r => r.connectors);
    const ownFan = FAN_OWNER(route.id);
    const inConnector = p => [...bundleConnectors, ...(route.fittings ?? []).map(posMm => ({ posMm, sizeMm: [18, 18, 18] }))].some(c =>
      Math.abs(p[0] - c.posMm[0]) <= c.sizeMm[0] / 2 + route.radiusMm + 9 &&
      Math.abs(p[1] - c.posMm[1]) <= c.sizeMm[1] / 2 + route.radiusMm + 9 &&
      Math.abs(p[2] - c.posMm[2]) <= c.sizeMm[2] / 2 + route.radiusMm + 9);
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      if (p[0] - route.radiusMm <= -L.shell.widthMm / 2 + 6)
        issues.push({ route: route.id, kind: 'glass', detail: p.map(Math.round) });
      if (p[1] + route.radiusMm >= L.shell.heightMm - 4)
        issues.push({ route: route.id, kind: 'top-panel', detail: p.map(Math.round) });
      if (i > 0) {
        const q = pts[i - 1];
        if ((q[1] - L.shroudTopMm) * (p[1] - L.shroudTopMm) < 0) {
          const t = (L.shroudTopMm - q[1]) / (p[1] - q[1]);
          const x = q[0] + (p[0] - q[0]) * t, z = q[2] + (p[2] - q[2]) * t;
          if (!slots.some(s => Math.abs(x - s.centerXMm) <= s.sizeXMm / 2 &&
              Math.abs(z - s.centerZMmm) <= s.sizeZMmm / 2))
            issues.push({ route: route.id, kind: 'shroud', detail: [Math.round(x), Math.round(z)] });
        }
      }
      if (inConnector(p)) continue;
      for (const b of obstacles) {
        if (distToBoxMm(p, b) < route.radiusMm - .6) {
          issues.push({ route: route.id, kind: 'obstacle:' + b.id, detail: p.map(Math.round) });
          break;
        }
      }
      for (const fan of fans) {
        if (ownFan.some(prefix => fan.id.startsWith(prefix))) continue;
        if (distToFanMm(p, fan) < route.radiusMm - .6) {
          issues.push({ route: route.id, kind: 'fan:' + fan.id, detail: p.map(Math.round) });
          break;
        }
      }
    }
    // Extremos en conector: distancia y alineación con la salida.
    for (const [end, p] of [['start', pts[0]], ['end', pts[pts.length - 1]]]) {
      const near = [...bundleConnectors, ...(route.fittings ?? []).map(posMm => ({ posMm, sizeMm: [18, 18, 18] }))] 
        .map(c => ({ c, d: Math.hypot(...p.map((v, j) => v - c.posMm[j])) }))
        .sort((a, b) => a.d - b.d)[0];
      if (!near || near.d > 30)
        issues.push({ route: route.id, kind: 'connector-' + end, detail: near ? Math.round(near.d) : null });
    }
    for (const sup of route.supports) {
      const d = Math.min(...pts.map(p => {
        if (sup.kind !== 'comb') return Math.hypot(...p.map((v, j) => v - sup.posMm[j]));
        const axis = sup.axis === 'y' ? 1 : 2;
        const along = Math.max(Math.abs(p[axis] - sup.posMm[axis]) - (sup.widthMm ?? 28) / 2, 0);
        return Math.hypot(along, ...[0, 1, 2].filter(j => j !== axis)
          .map(j => p[j] - sup.posMm[j]));
      }));
      if (d > 24) issues.push({ route: route.id, kind: 'support:' + sup.kind, detail: Math.round(d), at: sup.posMm.map(Math.round) });
    }
    // Curvatura: circunradio de triples separados ~16 mm.
    const stride = 4;
    for (let i = stride; i + stride < pts.length; i += stride) {
      const a = pts[i - stride], b = pts[i], c = pts[i + stride];
      const ab = Math.hypot(...b.map((v, j) => v - a[j]));
      const bc = Math.hypot(...c.map((v, j) => v - b[j]));
      const ac = Math.hypot(...c.map((v, j) => v - a[j]));
      const area2 = Math.hypot(
        (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]),
        (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]),
        (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
      if (area2 > 1e-6) {
        const bendR = ab * bc * ac / (2 * area2);
        if (bendR < route.radiusMm * 1.7)
          issues.push({ route: route.id, kind: 'bend', detail: Math.round(bendR), at: b.map(Math.round) });
      }
    }
  }
  return issues;
}

// Omisiones honestas sobre planCables: nunca cables a conectores no
// documentados ni excedentes sobre lo que la fuente declara.
export function cablePlan(model, L = layoutFor(model), options = {}) {
  const plan = planCables(model, L, options);
  const P = model.parts, omitted = [...plan.omitted];
  let routes = plan.routes;
  if (!P.psu) omitted.push({ id: 'psu-cables', reason: 'sin fuente' });
  if (!P.board) omitted.push({ id: 'board-cables', reason: 'sin placa' });
  if (P.psu && P.gpu && P.gpu.connector && !(P.gpu.powerConnectors?.length))
    omitted.push({ id: 'gpu-power', reason: 'conector GPU no documentado' });
  const pcie8 = P.psu?.pcie8Count;
  if (pcie8 != null && P.gpu?.powerConnectors?.length) {
    const need = P.gpu.powerConnectors.filter(c => c.kind === '8-pin' || c.kind === '6-pin').length;
    if (need > pcie8) {
      const excess = new Set(P.gpu.powerConnectors.map((c, i) => i)
        .filter(i => ['8-pin', '6-pin'].includes(P.gpu.powerConnectors[i].kind)).slice(pcie8));
      routes = routes.filter(r => {
        const m = r.id.match(/^gpu-power-(\d+)-/);
        return !(m && excess.has(Number(m[1])));
      });
      omitted.push({ id: 'gpu-power-excess', reason: 'fuente declara ' + pcie8 + ' PCIe 8 pines' });
    }
  }
  if (P.board?.sataPorts === 0 && P.ssd?.kind?.startsWith('sata')) {
    routes = routes.filter(r => r.id !== 'sata-data');
    omitted.push({ id: 'sata-data', reason: 'placa sin puertos SATA documentados' });
  }
  return { routes, omitted };
}
