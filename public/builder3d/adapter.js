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
  parametrizada: 'Medidas del fabricante',
  parcial: 'Medidas del fabricante; aspecto orientativo',
  ilustrativa: 'Aspecto y medidas orientativos',
  'exacta-glb': 'Medidas del fabricante',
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
  // NS019 ciclo111: nombres de ejemplo en espanol (doble/triple):
  // sin 'doble' la 249/228 caian a procedural por ventiladores.
  if (/\b(dual|doble|twin|2x)\b/i.test(text)) return 2;
  if (/\b(?:single|1)[ -]+fan\b/i.test(text) || /\bun ventilador\b/i.test(text)) return 1;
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
      out.dims = { heightMm: num(spec.height), widthMm: num(spec.width), depthMm: num(spec.depth) };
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

// HUD comercial de holguras: límites del motor (ficha de la caja),
// nunca valores manuales. Estado encaja/justo/incompatible/sin datos.
export function clearanceHud(model) {
  const P = model?.parts ?? {}, limits = P.case?.limits ?? {};
  const row = (type, label, value, limit) => {
    if (!value || !limit) return { type, label, state: 'unknown',
      text: 'Sin datos suficientes para comprobarlo' };
    const margin = Math.round(limit - value);
    return { type, label, valueMm: value, limitMm: limit, marginMm: margin,
      state: margin < 0 ? 'conflict' : margin <= 5 ? 'tight' : 'ok',
      text: margin < 0 ? `Supera el límite en ${-margin} mm`
        : margin <= 5 ? `Encaja justo (${margin} mm de margen)`
        : `Encaja (${margin} mm de margen)` };
  };
  const rows = [
    row('gpu', 'Gráfica (largo)', P.gpu?.dims.lengthMm, limits.maxGpuMm),
    row('gpu', 'Gráfica (alto)', P.gpu?.dims.heightMm, limits.maxGpuHeightMm),
    row('cooler', 'Disipador (alto)', P.cooler?.kind === 'air' ? P.cooler.dims.heightMm : null, limits.maxCoolerMm),
    row('psu', 'Fuente (largo)', P.psu?.dims.lengthMm, limits.maxPsuMm),
    row('ram', 'Memoria (alto)', P.ram?.dims.heightMm, limits.maxRamMm),
  ].filter(r => P[r.type]);
  if (P.cooler?.kind === 'aio') {
    const mounts = P.case?.radiatorMounts;
    const supported = mounts ? Object.values(mounts).flat().includes(P.cooler.radiatorClass) : null;
    rows.push({ type: 'cooler', label: 'Radiador ' + P.cooler.radiatorClass + ' mm',
      state: supported === null ? 'unknown' : supported ? 'ok' : 'conflict',
      text: supported === null ? 'Sin datos suficientes para comprobarlo'
        : supported ? 'Montaje documentado en la caja' : 'Sin montaje documentado en la caja' });
  }
  return rows;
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
    fanStyle: selection?.fans ?? null, // NS030 perfil ventiladores seleccionable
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
  const changed = BUILDER3D_CATEGORIES.filter(type =>
    (previous.parts[type]?.signature ?? null) !== (next.parts[type]?.signature ?? null));
  // NS030 diag11: el perfil de ventiladores no es una pieza del modelo
  // (fanStyle), pero pinta caja y AIO; sin esto elegir marrón/crema no
  // reconstruía nada y la selección no se veía.
  if ((previous.fanStyle ?? null) !== (next.fanStyle ?? null))
    for (const type of ['case', 'cooler'])
      if (!changed.includes(type)) changed.push(type);
  return changed;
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
  // NS023: sin datos de montajes no se inventa banco superior; el
  // estado es desconocido y validateBuildDimensions lo declara.
  if (!mounts) return null;
  if (mounts.top?.includes(cooler.radiatorClass)) return 'top';
  if (mounts.front?.includes(cooler.radiatorClass)) return 'front';
  return null; // sin banco compatible: no se inventa radiador en el frontal
}
export function aioMountState(model) {
  const cooler = model?.parts?.cooler;
  if (cooler?.kind !== 'aio') return null;
  if (!model.parts.case?.radiatorMounts) return 'unknown';
  return aioMountFor(model) ?? 'incompatible';
}


/* Mecánica de cables por tipo (auditoría 15/12, NS007): sección real
 * aprox. del mazo [ancho, alto] mm, forma, hilos en que se dibuja,
 * radio mínimo de curvatura absoluto y tramo recto libre tras el
 * conector. Sustituye al genérico radiusMm*1.7: un 12V-2x6 no se
 * dobla como un PWM ni un SATA plano como un mazo mallado. Valores
 * conservadores de montaje, no certificación. */
export const CABLE_SPECS = Object.freeze({
  atx24:       { sectionMm: [24, 12], shape: 'mallado', strands: 6, minBendMm: 20, connectorClearanceMm: 12 },
  eps:         { sectionMm: [16, 9],  shape: 'mallado', minBendMm: 18, connectorClearanceMm: 12 },
  pcie8:       { sectionMm: [16, 9],  shape: 'mallado', strands: 2, minBendMm: 18, connectorClearanceMm: 12 },
  pcie6:       { sectionMm: [13, 9],  shape: 'mallado', strands: 2, minBendMm: 16, connectorClearanceMm: 12 },
  gpu16:       { sectionMm: [18, 9],  shape: 'mallado', minBendMm: 35, connectorClearanceMm: 35 },
  'sata-power':{ sectionMm: [15, 4],  shape: 'plano',   minBendMm: 15, connectorClearanceMm: 12 },
  'sata-data': { sectionMm: [8, 2.5], shape: 'plano',   minBendMm: 12, connectorClearanceMm: 10 },
  usb3:        { sectionMm: [18, 5],  shape: 'plano',   minBendMm: 20, connectorClearanceMm: 16 },
  usb2:        { sectionMm: [9, 3.5], shape: 'plano',   minBendMm: 10, connectorClearanceMm: 8 },
  audio:       { sectionMm: [9, 3.5], shape: 'plano',   minBendMm: 10, connectorClearanceMm: 8 },
  'front-panel':{ sectionMm: [10, 3], shape: 'plano', strands: 4,   minBendMm: 10, connectorClearanceMm: 8 },
  pwm:         { sectionMm: [9, 3],   shape: 'plano',   minBendMm: 10, connectorClearanceMm: 8 },
  rgb:         { sectionMm: [10, 3],  shape: 'plano',   minBendMm: 10, connectorClearanceMm: 8 },
  argb:        { sectionMm: [9, 3],   shape: 'plano',   minBendMm: 10, connectorClearanceMm: 8 },
  'aio-pump':  { sectionMm: [9, 3],   shape: 'plano',   minBendMm: 10, connectorClearanceMm: 8 },
  hose:        { sectionMm: [11, 11], shape: 'redondo', minBendMm: 30, connectorClearanceMm: 24 },
});
export function cableSpecFor(route) {
  const id = route.id ?? '';
  if (id.startsWith('atx24')) return 'atx24';
  if (id === 'eps') return 'eps';
  if (id.startsWith('gpu-power')) return route.connectorKind === '16-pin' ? 'gpu16'
    : route.connectorKind === '6-pin' ? 'pcie6' : 'pcie8';
  if (id === 'sata-power') return 'sata-power';
  if (id === 'sata-data') return 'sata-data';
  if (id === 'front-usb3') return 'usb3';
  if (id === 'front-audio') return 'audio';
  if (id === 'aio-control-usb') return 'usb2';
  if (id.startsWith('front-panel')) return 'front-panel';
  if (id === 'argb-chain') return 'argb';
  if (id === 'aio-pump') return 'aio-pump';
  if (id.startsWith('hose')) return 'hose';
  return 'pwm';
}

/* Perfil detallado PCM-017 compatible por spec (models.js guarda el
 * perfil completo y el GLB; aquí solo la identidad para que la ruta
 * declare qué terminal detallado le corresponde en vez de «genérico»).
 * Solo specs con sección/bend/holgura idénticos a CABLE_SPECS: pcie6,
 * usb3, front-panel, aio-pump y hose no tienen perfil compatible y
 * quedan genéricos honestos, sin reutilizar un perfil parecido. */
export const CONNECTOR_ASSET_BY_SPEC = Object.freeze({
  atx24: 'pro_atx24', eps: 'pro_eps', pcie8: 'pro_pcie', gpu16: 'pro_gpu16',
  'sata-power': 'pro_satap', 'sata-data': 'pro_satad', pwm: 'pro_pwm',
  argb: 'pro_argb', rgb: 'pro_rgb', usb2: 'pro_usb', audio: 'pro_audio' });
/* NS023 laboratorio privado PCM-023: terminal precision por spec.
 * Solo metadatos de correspondencia; los GLB viven fuera de public/
 * y el loader (models.js) aplica puerta de derechos + SHA-256.
 * psu-modular/rgb/front-usbc/harness quedan fuera: sin ruta/spec
 * honesta hoy (no inventar pinout ni intercambiabilidad modular).
 * Roll GPU: el eje está fijado por la huella del socket (ancho del
 * terminal paralelo al largo del socket); el signo del latch sigue
 * desconocido (unknownMatingRoll, ORIENTACIONES.json) y no se
 * declara resuelto. */
export const LAB_TERMINAL_BY_SPEC = Object.freeze({
  atx24: 'atx24', eps: 'eps', pcie8: 'pcie', pcie6: 'pcie6',
  gpu16: 'gpu16', 'sata-power': 'satap', 'sata-data': 'satad',
  usb3: 'usb3', usb2: 'usb', audio: 'audio',
  'front-panel': 'front-panel', pwm: 'pwm', argb: 'argb',
  'aio-pump': 'aio-pump' });
export const GPU_ROLL_EVIDENCE = Object.freeze({
  axisKnown: true, latchSignKnown: false, unknownMatingRoll: 36,
  note: 'ancho terminal paralelo al largo del socket; signo latch sin referencia de llave' });
/* Asientos lab por ruta: extremo dispositivo/cabecera (último
 * conector), ambos en sata-data. Inserción = -dirMm (dirMm es la
 * salida del cable); eje de ancho = dimensión mayor del conector
 * procedural, salvo GPU (ancho a lo largo de z, huella del socket). */
export function labTerminalSeats(routes) {
  const seats = [];
  for (const route of routes ?? []) {
    const key = LAB_TERMINAL_BY_SPEC[route.spec ?? cableSpecFor(route)];
    if (!key || !route.connectors?.length) continue;
    const idxs = route.id === 'sata-data'
      ? route.connectors.map((_, i) => i)
      : [route.connectors.length - 1];
    for (const idx of idxs) {
      const conn = route.connectors[idx];
      const dir = conn.dirMm ?? [0, 1, 0];
      const len = Math.hypot(...dir) || 1;
      const exit = dir.map(v => v / len);
      const size = conn.sizeMm ?? [10, 10, 10];
      let widthAxis;
      if (route.id.startsWith('gpu-power')) widthAxis = [0, 0, -1];
      else {
        const axis = size.indexOf(Math.max(...size));
        widthAxis = [0, 0, 0]; widthAxis[axis] = 1;
        if (Math.abs(widthAxis[0] * exit[0] + widthAxis[1] * exit[1] +
            widthAxis[2] * exit[2]) > .9) {
          const alt = size.indexOf(Math.max(...size.filter((_, i) => i !== axis)));
          widthAxis = [0, 0, 0]; widthAxis[alt] = 1;
        }
      }
      seats.push({ id: 'lab-seat-' + route.id + '-' + idx, routeId: route.id,
        key, posMm: [...conn.posMm],
        insertionMm: exit.map(v => -v), widthAxisMm: widthAxis,
        proceduralName: conn.name ?? null });
    }
  }
  return seats;
}
const TERMINAL_TITLES = { atx24: 'ATX 24', eps: 'EPS 4+4', pcie8: 'PCIe 6+2',
  gpu16: 'GPU 12V-2x6', 'sata-power': 'SATA · alimentación',
  'sata-data': 'SATA · datos', pwm: 'PWM', argb: 'ARGB', rgb: 'RGB',
  usb2: 'USB interno', audio: 'Audio frontal' };
export function terminalProfileForSpec(spec) {
  const assetId = CONNECTOR_ASSET_BY_SPEC[spec];
  if (!assetId || !CABLE_SPECS[spec]) return null;
  return { assetId, spec, title: TERMINAL_TITLES[spec], axis: '+Z',
    detailed: true, sectionMm: [...CABLE_SPECS[spec].sectionMm],
    minBendMm: CABLE_SPECS[spec].minBendMm,
    connectorClearanceMm: CABLE_SPECS[spec].connectorClearanceMm };
}
// Origen/destino en español natural para inspección en Studio.
// Sin pinouts: solo extremos que la ruta realmente conecta.
export function routeEndpoints(route, model = null) {
  const id = route?.id ?? '';
  const modular = model?.parts?.psu?.modular &&
    model.parts.psu.modular !== 'no modular';
  const psu = modular ? 'Fuente modular' : 'Fuente';
  if (id.startsWith('atx24')) return { from: psu, to: 'Placa base · ATX 24' };
  if (id === 'eps') return { from: psu, to: 'Placa base · EPS CPU' };
  if (id.startsWith('gpu-power')) return { from: psu,
    to: 'Tarjeta gráfica · ' + (route.connectorKind === '16-pin'
      ? '12V-2x6' : route.connectorKind === '6-pin' ? 'PCIe 6 pines' : 'PCIe 8 pines') };
  if (id === 'sata-power') return { from: psu, to: 'Disco SATA · alimentación' };
  if (id === 'sata-data') return { from: 'Placa base · SATA', to: 'Disco SATA · datos' };
  if (id.startsWith('front-panel')) return { from: 'Caja · panel frontal', to: 'Placa base · panel frontal' };
  if (id === 'fan-rear') return { from: 'Ventilador trasero', to: 'Placa base · SYS_FAN' };
  if (id.startsWith('fan-front')) return { from: 'Ventilador frontal', to: 'Placa base · SYS_FAN' };
  if (id.startsWith('fan-bottom')) return { from: 'Ventilador inferior', to: 'Placa base · SYS_FAN' };
  if (id === 'front-usb3') return { from: 'Caja · USB frontal', to: 'Placa base · USB interno' };
  if (id === 'front-audio') return { from: 'Caja · audio frontal', to: 'Placa base · audio frontal' };
  if (id === 'argb-chain') return { from: 'Ventiladores ARGB', to: 'Placa base · ARGB' };
  if (id === 'aio-control-usb') return { from: 'Bomba AIO · USB', to: 'Placa base · USB interno' };
  if (id === 'aio-pump') return { from: 'Bomba AIO', to: 'Placa base · CPU_FAN' };
  if (id === 'aio-fans') return { from: 'Ventiladores del radiador', to: 'Placa base · SYS_FAN' };
  if (id === 'cooler-fan') return { from: 'Ventilador CPU', to: 'Placa base · CPU_FAN' };
  if (id.startsWith('hose')) return { from: 'Bomba AIO', to: 'Radiador AIO' };
  return { from: route?.label ?? 'Origen', to: 'Destino' };
}

/* Radio de colisión desde la sección real, no solo del hilo dibujado:
 * en un mazo de un hilo manda el semigrosor de la sección (EPS
 * 16x9 -> 4,5 mm, no los 3,6 del tubo) si supera al radio de render;
 * el ancho de la sección va en el plano del apoyo/codo, no normal a
 * él, así que no se usa como radio (sería la diagonal). En mazos
 * dibujados por hilos (ATX24 x6, PCIe x2, frontal x4) cada hilo ya
 * lleva su radio y la sección es la del conjunto. */
export function cableCollisionRadiusMm(route) {
  if (Number.isFinite(route?.collisionRadiusMm) && route.collisionRadiusMm > 0)
    return route.collisionRadiusMm;
  const spec = CABLE_SPECS[route?.spec ?? cableSpecFor(route ?? {})];
  const radius = route?.radiusMm ?? 2;
  if (!spec || (spec.strands ?? 1) > 1) return radius;
  return Math.max(radius, Math.min(...spec.sectionMm) / 2);
}

/* Volumen terminal exento en los validadores (NS007): solo la
 * inserción/salida dentro de la caja del conector de ese extremo,
 * con presupuesto de arco fijo. Nunca todo el sólido anfitrión
 * (fuente/ventilador/bomba) ni connectorClearanceMm+18 de arco: la
 * holgura recta del 12V-2x6 (35 mm) no es profundidad de inserción. */
export const TERMINAL_EXEMPT_MM = Object.freeze({ start: 18, end: 12 });

/* Geometría de chasis PCM-015 que el GLB realmente dibuja (perfil en
 * models.js): cubrefuente (0 = doble cámara / SFX frontal, sin
 * cubrefuente inventado), slot PCIe y caja de la fuente con su cara
 * modular. Render y validadores comparten esta tabla. */
export const CHASSIS_LAYOUT = Object.freeze({
  air:   { shroudTopMm: 112, slotYMm: 260, slotCount: 7, psuMount: 'shroud', boardForm: 'ATX', psuForm: 'ATX',
           maxGpuMm: 370, maxCoolerMm: 170, maxPsuLengthMm: null,
           psuBoxMm: { centerMm: [0, 65, -164], sizeMm: [150, 86, 150] } },
  vista: { shroudTopMm: 0, slotYMm: 245, slotCount: 7, psuMount: 'rear-chamber', boardForm: 'ATX', psuForm: 'ATX',
           maxGpuMm: 390, maxCoolerMm: 161, maxPsuLengthMm: null,
           psuBoxMm: { centerMm: [102, 154, -183], sizeMm: [86, 150, 150] } },
  // Nano: placa Mini-ITX, disipador hasta 128 y jaula SFX frontal de
  // 100 mm de fondo; una ATX de 150 no es una SFX y no se deforma.
  nano:  { shroudTopMm: 0, slotYMm: 71, slotCount: 3, psuMount: 'front-top', boardForm: 'Mini-ITX', psuForm: 'SFX',
           maxGpuMm: 259, maxCoolerMm: 128, maxPsuLengthMm: 100,
           psuBoxMm: { centerMm: [4, 167, 139], sizeMm: [125, 100, 63.5] } },
  line:  { shroudTopMm: 112, slotYMm: 262, slotCount: 7, psuMount: 'shroud', boardForm: 'ATX', psuForm: 'ATX',
           maxGpuMm: 378, maxCoolerMm: 173, maxPsuLengthMm: null,
           psuBoxMm: { centerMm: [0, 65, -168], sizeMm: [150, 86, 150] } },
  max:   { shroudTopMm: 120, slotYMm: 288, slotCount: 7, psuMount: 'shroud', boardForm: 'ATX', psuForm: 'ATX',
           maxGpuMm: 482, maxCoolerMm: 199, maxPsuLengthMm: null,
           psuBoxMm: { centerMm: [0, 65, -220], sizeMm: [150, 86, 150] } },
  core:  { shroudTopMm: 112, slotYMm: 198, slotCount: 4, psuMount: 'shroud', boardForm: 'mATX', psuForm: 'ATX',
           maxGpuMm: 316, maxCoolerMm: 164, maxPsuLengthMm: null,
           psuBoxMm: { centerMm: [0, 65, -137], sizeMm: [150, 86, 150] } },
});

// Caja de la fuente con sus dimensiones reales orientadas por montaje,
// anclada a la cara fija del chasis (trasera en cubrefuente/cámara,
// techo+frontal en la jaula SFX). Sin fuente o sin medidas, la caja
// de referencia del perfil. Una ATX en Nano se dibuja ATX (y la
// validación la marca incompatible), nunca encogida a SFX.
function psuBoxFor(chassis, dims) {
  const { widthMm: w, heightMm: h, lengthMm: l } = dims ?? {};
  if (!chassis || !(w > 0 && h > 0 && l > 0)) return chassis?.psuBoxMm ?? null;
  const [cx, cy, cz] = chassis.psuBoxMm.centerMm, [sx, sy, sz] = chassis.psuBoxMm.sizeMm;
  if (chassis.psuMount === 'front-top')
    return { centerMm: [cx, cy + sy / 2 - l / 2, cz + sz / 2 - h / 2], sizeMm: [w, l, h] };
  if (chassis.psuMount === 'rear-chamber')
    return { centerMm: [cx, cy, cz - sz / 2 + l / 2], sizeMm: [h, w, l] };
  return { centerMm: [cx, cy - sy / 2 + h / 2, cz - sz / 2 + l / 2], sizeMm: [w, h, l] };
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
  const chassisId = profileLayout?.chassisId ?? null;
  const chassis = chassisId ? CHASSIS_LAYOUT[chassisId] : null;
  const trayXMm = profileLayout?.trayXMm ?? (exactShell ? 77 : widthMm / 2 - 16);
  const boardFaceXMm = trayXMm - 14;         // cara de la placa hacia el cristal
  // shroud 0 es un dato (Vista/Nano sin cubrefuente), no un hueco que
  // rellenar con 24: el perfil del chasis manda sobre cualquier
  // shroudTopMm heredado de la ficha de ejemplo.
  const shroudTopMm = chassis ? chassis.shroudTopMm
    : profileLayout?.shroudTopMm ?? (exactShell ? 105 : 112);
  const hasShroud = shroudTopMm >= 40;
  const psuDims = model.parts.psu?.dims ?? {};
  const psuBoxMm = chassis ? psuBoxFor(chassis, psuDims) : {
    centerMm: [widthMm / 2 - (psuDims.widthMm ?? 150) / 2 - 12,
      16 + (psuDims.heightMm ?? 86) / 2,
      -depthMm / 2 + 14 + (psuDims.lengthMm ?? 150) / 2],
    sizeMm: [psuDims.widthMm ?? 150, psuDims.heightMm ?? 86, psuDims.lengthMm ?? 150],
  };
  const psuMount = chassis?.psuMount ?? 'shroud';
  // La placa se alinea por arriba (E/S trasera junto al ventilador
  // trasero), no por abajo: en mATX/Mini-ITX el socket quedaba a 18 mm
  // del slot PCIe y el ventilador de la torre atravesaba la gráfica.
  const boardBottomMm = profileLayout?.boardBottomMm ?? (exactShell ? 120 : heightMm - 48 - boardH);
  const rearZMmm = -depthMm / 2;
  const boardRearZMmm = profileLayout?.boardRearZMmm ?? (exactShell ? -210.5 : rearZMmm + 42);
  const cpuYMm = boardBottomMm + boardH - 78;
  return {
    shell: { widthMm, heightMm, depthMm, illustrative: !measured },
    trayXMm, boardFaceXMm, shroudTopMm, hasShroud, chassisId, psuBoxMm, psuMount, boardBottomMm,
    rearZMmm, frontZMmm: depthMm / 2, boardRearZMmm,
    cpu: { xMm: boardFaceXMm, yMm: cpuYMm, zMm: boardRearZMmm + 82 },
    ramSlotsZMmm: boardRearZMmm + boardW - 62,
    // Slot x16 a distancia fija bajo el socket (como en una placa real),
    // sea cual sea el formato: deja sitio a la torre y a su ventilador.
    gpuSlotYMm: chassis ? chassis.slotYMm : cpuYMm - 88,
    slotCount: chassis?.slotCount ?? 7,
    aioMount: mount,
    // Todo lo que mueve ventiladores de otra pieza entra en la firma:
    // si cambia, el visor reconstruye el conjunto y no queda clipping.
    signature: [widthMm, heightMm, depthMm, boardH, boardW, mount ?? '-', exactShell ? 'exact' : '-', chassisId ?? '-', shroudTopMm, psuMount,
      model.parts.gpu?.connector, model.parts.ssd?.kind, model.parts.ssd?.dims.lengthMm,
      gpuLenMm, model.parts.gpu?.dims.heightMm ?? 0, model.parts.gpu?.dims.thicknessMm ?? 0,
      ramHeightMm, model.parts.ram?.moduleCount ?? 0,
      cooler?.kind ?? '-', cooler?.dims.heightMm ?? 0, radLenMm, cooler?.fanSizeMm ?? 0,
      model.parts.psu?.form ?? '-', psuDims.lengthMm ?? 0, psuDims.widthMm ?? 0,
      psuDims.heightMm ?? 0].join('x'),
  };
}

/* Validación dimensional previa al cableado (NS007): compara las
 * piezas con los límites/formas declarados de la caja o, en chasis
 * PCM-015, con su perfil (Nano: cooler <=128, fuente SFX de <=100,
 * placa Mini-ITX). Sin dato no hay incompatibilidad inventada. Cada
 * issue nombra los prefijos de ruta que dependen de esa pieza para
 * que planCables las omita documentadas en vez de cablear un montaje
 * que no cabe o deformar la pieza hasta que quepa. */
const BOARD_FORM_ALLOWANCE = { ATX: ['ATX', 'mATX', 'Mini-ITX'],
  'E-ATX': ['E-ATX', 'ATX', 'mATX', 'Mini-ITX'], mATX: ['mATX', 'Mini-ITX'],
  'Mini-ITX': ['Mini-ITX'] };
const PSU_ROUTES = ['atx24', 'eps', 'gpu-power', 'sata-power'];
export function validateBuildDimensions(model, L = layoutFor(model)) {
  const P = model.parts, issues = [];
  const chassis = L.chassisId ? CHASSIS_LAYOUT[L.chassisId] : null;
  const limits = P.case?.limits ?? {};
  const add = (part, kind, detail, routes, actualMm = null, limitMm = null) =>
    issues.push({ part, kind, detail, routes, actualMm, limitMm });
  if (P.board?.form) {
    const allowed = P.case?.forms?.length ? P.case.forms
      : chassis ? BOARD_FORM_ALLOWANCE[chassis.boardForm] : null;
    if (allowed && !allowed.includes(P.board.form))
      add('board', 'board-form',
        'placa ' + P.board.form + ' no admitida (admite ' + allowed.join(', ') + ')', ['*']);
  }
  const maxGpuMm = limits.maxGpuMm ?? chassis?.maxGpuMm ?? null;
  if (P.gpu?.dims.lengthMm && maxGpuMm && P.gpu.dims.lengthMm > maxGpuMm)
    add('gpu', 'gpu-length', 'GPU ' + P.gpu.dims.lengthMm + ' mm supera límite ' + maxGpuMm + ' mm',
      ['gpu-power', 'front-panel'], P.gpu.dims.lengthMm, maxGpuMm);
  if (P.gpu?.dims.heightMm && limits.maxGpuHeightMm && P.gpu.dims.heightMm > limits.maxGpuHeightMm)
    add('gpu', 'gpu-height', 'GPU ' + P.gpu.dims.heightMm + ' mm de alto supera límite ' +
      limits.maxGpuHeightMm + ' mm', ['gpu-power'], P.gpu.dims.heightMm, limits.maxGpuHeightMm);
  if (P.gpu?.dims.thicknessMm && limits.maxGpuThicknessMm &&
      P.gpu.dims.thicknessMm > limits.maxGpuThicknessMm)
    add('gpu', 'gpu-thickness', 'GPU ' + P.gpu.dims.thicknessMm + ' mm de grosor supera límite ' +
      limits.maxGpuThicknessMm + ' mm', ['gpu-power'], P.gpu.dims.thicknessMm, limits.maxGpuThicknessMm);
  const maxCoolerMm = limits.maxCoolerMm ?? chassis?.maxCoolerMm ?? null;
  if (P.cooler?.kind === 'air' && P.cooler.dims.heightMm && maxCoolerMm &&
      P.cooler.dims.heightMm > maxCoolerMm)
    add('cooler', 'cooler-height', 'disipador ' + P.cooler.dims.heightMm +
      ' mm supera límite ' + maxCoolerMm + ' mm', ['cooler-fan'],
      P.cooler.dims.heightMm, maxCoolerMm);
  if (P.cooler?.kind === 'aio' &&
      (!P.case?.radiatorMounts ||
       !Object.values(P.case.radiatorMounts).flat().includes(P.cooler.radiatorClass)))
    // Sin banco (o sin datos, NS023) no se inventa radiador: la bomba
    // queda sin montar (ciclo124, sin fantasma) y mangueras/cables
    // de bomba se ocultan con esta causa en la UI existente.
    add('cooler', 'radiator-mount', 'radiador ' + P.cooler.radiatorClass +
      (P.case?.radiatorMounts
        ? ' sin banco compatible en esta caja: no se monta la bomba, '
        : ' sin datos de banco en esta caja: no se monta la bomba, ') +
      'sin radiador ni mangueras', ['aio-pump', 'aio-fans', 'hose', 'cooler-fan', 'aio-control-usb'],
      P.cooler.radiatorClass, null);
  if (P.ram?.dims.heightMm && P.cooler?.ramMaxMm && P.ram.dims.heightMm > P.cooler.ramMaxMm)
    add('ram', 'ram-height', 'RAM ' + P.ram.dims.heightMm + ' mm supera holgura del disipador ' +
      P.cooler.ramMaxMm + ' mm', ['cooler-fan'], P.ram.dims.heightMm, P.cooler.ramMaxMm);
  if (P.psu?.form) {
    const allowed = P.case?.psuForms?.length ? P.case.psuForms
      : chassis ? [chassis.psuForm] : null;
    // SFX-L comparte cara SFX; su fondo lo juzga el límite de longitud.
    const formOk = !allowed || allowed.includes(P.psu.form) ||
      (P.psu.form === 'SFX-L' && allowed.includes('SFX'));
    if (!formOk)
      add('psu', 'psu-form', 'fuente ' + P.psu.form + ' no admitida (admite ' +
        allowed.join(', ') + ')', PSU_ROUTES);
  }
  const maxPsuMm = limits.maxPsuMm ?? chassis?.maxPsuLengthMm ?? null;
  if (P.psu?.dims.lengthMm && maxPsuMm && P.psu.dims.lengthMm > maxPsuMm)
    add('psu', 'psu-length', 'fuente ' + P.psu.dims.lengthMm + ' mm supera límite ' +
      maxPsuMm + ' mm', PSU_ROUTES, P.psu.dims.lengthMm, maxPsuMm);
  // Envolvente del chasis exacto: sobresalir es incompatibilidad
  // aunque no haya límite declarado (misma regla que el aviso del
  // visor). No duplica un issue ya registrado para esa pieza.
  if (chassis || P.case?.enclosure?.exactShell) {
    const shell = L.shell, seen = part => issues.some(i => i.part === part);
    const boardH = P.board?.dims.heightMm, boardW = P.board?.dims.widthMm;
    if (P.board && !seen('board') && ((boardH && L.boardBottomMm + boardH > shell.heightMm + 1) ||
        (boardW && L.boardRearZMmm + boardW > shell.depthMm / 2 + 1)))
      add('board', 'board-envelope', 'la placa sobresale de la envolvente del chasis', ['*']);
    if (P.gpu?.dims.lengthMm && !seen('gpu') &&
        L.rearZMmm + 18 + P.gpu.dims.lengthMm > shell.depthMm / 2 + 1)
      add('gpu', 'gpu-envelope', 'la gráfica no cabe en el fondo de la caja',
        ['gpu-power', 'front-panel'], P.gpu.dims.lengthMm, null);
    if (P.cooler?.kind === 'air' && P.cooler.dims.heightMm && !seen('cooler') &&
        L.boardFaceXMm - P.cooler.dims.heightMm < -shell.widthMm / 2 + 2)
      add('cooler', 'cooler-envelope', 'el disipador supera el ancho útil hasta el cristal',
        ['cooler-fan'], P.cooler.dims.heightMm, null);
    // NS029 ciclo 04:40 (P0 Core): el alto no basta; una torre
    // ancha/profunda puede cruzar el panel trasero aunque
    // heightMm <= limite. Fondo declarado centrado en el socket:
    // si su cara trasera sale del panel, incompatible honesto.
    // Sin fondo declarado no se inventa: queda desconocido.
    if (P.cooler?.kind === 'air' && P.cooler.dims.depthMm && !seen('cooler') &&
        L.cpu.zMm - P.cooler.dims.depthMm / 2 < L.rearZMmm + 2)
      add('cooler', 'cooler-rear-envelope',
        'el fondo del disipador (' + P.cooler.dims.depthMm +
        ' mm) cruza el panel trasero desde el socket',
        ['cooler-fan'], P.cooler.dims.depthMm, null);
    if (P.psu && !seen('psu')) {
      const [pcx, pcy, pcz] = L.psuBoxMm.centerMm, [psx, psy, psz] = L.psuBoxMm.sizeMm;
      if (Math.abs(pcx) + psx / 2 > shell.widthMm / 2 + 1 || pcy + psy / 2 > shell.heightMm + 1 ||
          pcy - psy / 2 < -1 || Math.abs(pcz) + psz / 2 > shell.depthMm / 2 + 1)
        add('psu', 'psu-envelope', 'la fuente queda fuera de la envolvente del chasis', PSU_ROUTES);
    }
  }
  return { ok: issues.length === 0, issues };
}

/* Colocación de todos los ventiladores con holguras calculadas.
 * components.js dibuja exactamente estas posiciones (misma fuente de
 * verdad) y el test de no-intersección comprueba sus cajas envolventes
 * contra GPU, RAM, placa, cristal y paneles en una matriz de formatos.
 * Eje: dirección del flujo ('x' cristal, 'y' vertical, 'z' frontal). */
const clampMm = (value, lo, hi) => Math.min(hi, Math.max(lo, value));
function fanBox(id, owner, radiusMm, centerMm, axis, depthMm, framed = true, extra = {}) {
  const half = Math.min(radiusMm * 1.08 + 1, radiusMm + 6); // marco nominal: 140 a pitch 140 no se solapa
  const sizeMm = [2 * half, 2 * half, 2 * half];
  sizeMm['xyz'.indexOf(axis)] = depthMm + 6; // tornillos/almohadillas
  return {
    id, owner, radiusMm, centerMm, axis, depthMm, framed, sizeMm, ...extra,
    minMm: centerMm.map((c, i) => c - sizeMm[i] / 2),
    maxMm: centerMm.map((c, i) => c + sizeMm[i] / 2),
  };
}

/* Colocación del radiador AIO: única fuente para ventiladores,
 * racores procedurales (components.js), puertos GLB (models.js) y
 * mangueras. Los ventiladores van a pitch real del tamaño (120 mm en
 * un 360: centros a 120, no a len/3=132, que metía el marco trasero
 * sobre el racor del tanque). En frontal con banco documentado
 * (frontFans del perfil, p. ej. Air 3×120 en y=135/255/375) el
 * radiador se centra en el banco y sus ventiladores ocupan esos
 * anclajes; antes el centro genérico (y=279,5) desalineaba banco,
 * ventiladores y racores y la caja GLB caía a procedural. */
export function aioRadiatorPlacement(model, L) {
  const P = model.parts, cooler = P.cooler;
  if (cooler?.kind !== 'aio') return null;
  const { widthMm: W, heightMm: H } = L.shell;
  const mount = L.aioMount ?? aioMountFor(model);
  // NS018 auditoría: sin banco documentado (Core/Line AIO240) no se
  // inventa un radiador frontal enorme; la bomba queda y el aviso de
  // incompatibilidad explica la omisión de radiador/mangueras.
  if (mount !== 'top' && mount !== 'front') return null;
  // NS023: un 280 es 2x140 (ancho 140, largo ~317 como 240->277 y
  // 360->397); los defaults de 120 dibujaban un 312x120 falso.
  const len = cooler.dims.lengthMm ??
    cooler.radiatorClass + (cooler.fanSizeMm === 140 ? 37 : 32);
  const width = cooler.dims.widthMm ?? cooler.fanSizeMm ?? 120;
  const thick = cooler.dims.thicknessMm ?? 27;
  const fanThick = cooler.dims.fanThicknessMm ?? 25;
  const pitch = cooler.fanSizeMm ?? 120;
  const mid = (cooler.fans - 1) / 2;
  if (mount === 'top') {
    const half = Math.max((cooler.fanSizeMm / 2 - 6) * 1.08, width / 2);
    const ramHeightMm = P.ram?.dims.heightMm ?? 40;
    const x = clampMm(Math.min(-10, L.boardFaceXMm - ramHeightMm - half - 7),
      -W / 2 + half + 11, W / 2 - half - 11);
    const y = H - 18 - (thick + fanThick) / 2;
    const exactTop = P.case?.enclosure?.exactShell;
    const z = exactTop && len >= 380 ? -24 : clampMm(
      Math.min(L.frontZMmm - len / 2 - 64, L.cpu.zMm + len / 2 - 60),
      L.rearZMmm + 64 + len / 2, L.frontZMmm - 64 - len / 2);
    return { mount, horizontal: true, centerMm: [x, y + fanThick / 2, z],
      fanCenterMm: [x, y - thick / 2, z], lengthMm: len, widthMm: width,
      thicknessMm: thick, fanThicknessMm: fanThick,
      fanCentersMm: Array.from({ length: cooler.fans }, (_, i) =>
        [x, y - thick / 2, z + (i - mid) * pitch]) };
  }
  const z = L.frontZMmm - 46 - (thick + fanThick) / 2;
  const bankAll = P.case?.enclosure?.layout?.frontFans;
  // NS023: banco solo si pitch y diámetro coinciden (un banco 2x120
  // no admite un 280) y subconjunto contiguo centrado en bancos de 3.
  let bank = null;
  if (Array.isArray(bankAll) && bankAll.length >= cooler.fans) {
    const start = Math.floor((bankAll.length - cooler.fans) / 2);
    const sub = bankAll.slice(start, start + cooler.fans);
    const pitchOk = sub.every((f, i) => i === 0 ||
      Math.abs((f.yMm - sub[i - 1].yMm) - pitch) <= 2);
    const diaOk = sub.every(f =>
      Math.abs((f.radiusMm + 6) * 2 - (cooler.fanSizeMm ?? 120)) <= 4);
    if (pitchOk && diaOk) bank = sub;
  }
  const onBank = Boolean(bank);
  const x = onBank ? bank.reduce((sum, f) => sum + f.xMm, 0) / bank.length : 0;
  const y = onBank ? bank.reduce((sum, f) => sum + f.yMm, 0) / bank.length
    : clampMm(L.cpu.yMm + 30, L.shroudTopMm + len / 2 + 10, H - len / 2 - 20);
  return { mount: mount ?? 'front', horizontal: false,
    centerMm: [x, y, z + fanThick / 2], fanCenterMm: [x, y, z - thick / 2],
    lengthMm: len, widthMm: width, thicknessMm: thick,
    fanThicknessMm: fanThick, onBank,
    fanCentersMm: Array.from({ length: cooler.fans }, (_, i) => onBank
      ? [bank[i].xMm, bank[i].yMm, z - thick / 2]
      : [x, y + (i - mid) * pitch, z - thick / 2]) };
}


/* NS019 ciclo15: geometría trasera E/S vs pila PCIe, fuente única
 * para overlay GLB (models.js) y procedural (components.js). Antes
 * el escudo E/S (156 mm) y las 7 tapas PCIe se solapaban 26x32 mm
 * en los 6 chasis y las tapas, más exteriores en z, tapaban los
 * puertos inferiores; Nano/Core dibujaban 7 tapas con 3/4 ranuras
 * reales del perfil. Ahora: nº de tapas del chasis y escudo que
 * termina 10 mm por encima de la pila, puertos repartidos dentro. */
export function rearIoSlotLayout(L, boardH = 305) {
  const count = L.slotCount ?? 7;
  const ys = Array.from({ length: count }, (_, i) => L.gpuSlotYMm + 28 - i * 21);
  const slotTop = ys[0] + 6.5, slotBottom = ys[ys.length - 1] - 6.5;
  const boardTop = L.boardBottomMm + boardH;
  const ioTop = boardTop - 4;
  const ioBottom = Math.max(boardTop - 160, slotTop + 10);
  const ioH = ioTop - ioBottom;
  return {
    io: { x: L.boardFaceXMm - 2, y: (ioTop + ioBottom) / 2, w: 46, h: ioH,
      top: ioTop, bottom: ioBottom,
      rows: Array.from({ length: 5 }, (_, i) => ioTop - 22 - i * (ioH - 44) / 4) },
    slots: { x: L.boardFaceXMm - 58, w: 118, count, ys,
      top: slotTop, bottom: slotBottom,
      backH: slotTop - slotBottom + 16, backY: (slotTop + slotBottom) / 2 },
  };
}

/* Puertos de manguera: única fuente de verdad. Procedural = convención
 * medida del GLB (PCM-022): bomba [cpu.x-44, cpu.y±13, cpu.z+46] con
 * salida +Z; radiador horizontal [rad.x±28, rad.y-13,5, rad.z-len/2+10]
 * salida -Y; vertical [rad.x±22, rad.y+len/2-10, rad.z-13,5] salida -Z.
 * Si el GLB renderizado aporta hosePortsMm válido se usa tal cual
 * (ordenado bomba por y, radiador por x para emparejar sin cruces);
 * nunca se mezclan anclajes renderizados con procedurales. */
export function hosePortsFor(model, L, renderedHosePorts = null) {
  const cooler = model?.parts?.cooler;
  if (cooler?.kind !== 'aio' || !L) return null;
  const rad = aioRadiatorPlacement(model, L);
  if (!rad) return null;
  const valid = list => Array.isArray(list) && list.length === 2 &&
    list.every(q => Array.isArray(q) && q.length === 3 && q.every(Number.isFinite));
  const dirs = { pumpDirMm: [0, 0, 1],
    radiatorDirMm: rad.horizontal ? [0, -1, 0] : [0, 0, -1] };
  if (valid(renderedHosePorts?.pump) && valid(renderedHosePorts?.radiator)) {
    return { pump: [...renderedHosePorts.pump].sort((a, b) => a[1] - b[1]).map(q => [...q]),
      radiator: [...renderedHosePorts.radiator].sort((a, b) => a[0] - b[0]).map(q => [...q]),
      ...dirs, source: 'glb', horizontal: rad.horizontal, mount: rad.mount,
      radiatorCenterMm: [...rad.centerMm] };
  }
  const { xMm: cx, yMm: cy, zMm: cz } = L.cpu;
  const [rx, ry, rz] = rad.centerMm, len = rad.lengthMm;
  return {
    pump: [-1, 1].map(sign => [cx - 44, cy + sign * 13, cz + 46]),
    // NS023: offsets proporcionales al ancho (140 -> tanque mayor).
    // NS030 P0: el offset fijo de 13,5 mm era la mitad de un radiador
    // de 27 mm; con el LF III de 38 mm el racor quedaba 5 mm dentro
    // del tanque y la entrada vertical cruzaba la caja del radiador
    // más allá de la exención terminal. El asiento va en la cara del
    // tanque según el grosor real documentado (+1 mm de racor).
    radiator: rad.horizontal
      ? [-1, 1].map(sign => [rx + sign * rad.widthMm * .233, ry - Math.max(13.5, rad.thicknessMm / 2), rz - len / 2 + 10])
      : [-1, 1].map(sign => [rx + sign * rad.widthMm * .183, ry + len / 2 - 10, rz - Math.max(13.5, rad.thicknessMm / 2)]),
    ...dirs, source: 'procedural', horizontal: rad.horizontal,
    mount: rad.mount, radiatorCenterMm: [...rad.centerMm] };
}

export function fanPlacements(model, L) {
  const P = model.parts;
  const { widthMm: W, heightMm: H, depthMm: D } = L.shell;
  const fans = [];
  const mount = L.aioMount ?? aioMountFor(model);
  // Frontales genéricos de la caja (sustituidos por el AIO si va frontal):
  // radio y reparto para que ni el marco superior toque la tapa ni el
  // inferior el cubrefuente, y con fondo libre tras la gráfica.
  const aioRad = aioRadiatorPlacement(model, L);
  const occupiedFront = mount === 'front' && aioRad
    ? aioRad.fanCentersMm : [];
  const frontOccupied = (x, y) => occupiedFront.some(([fx, fy]) =>
    Math.abs(fx - x) < 44 && Math.abs(fy - y) < (P.cooler?.fanSizeMm ?? 120) * .75);
  if (P.case) {
    if (Array.isArray(P.case.enclosure?.layout?.frontFans)) {
      // Banco frontal del perfil PCM-015 (anclajes front-fan del activo);
      // Vista/Nano no tienen banco frontal y no se inventa ninguno.
      for (const [i, f] of P.case.enclosure.layout.frontFans.entries()) {
        if (frontOccupied(f.xMm, f.yMm)) continue;
        fans.push(fanBox('case-front-' + i, 'case', f.radiusMm, [f.xMm, f.yMm, f.zMm], 'z', 25, true,
          { flow: 'intake', mount: 'front-bracket', panelGapMm: 12 }));
      }
    } else if (P.case.enclosure?.exactShell) {
      // Anclajes front-fan del GLB case_mid: la cara delantera del marco
      // queda a 12 mm de la malla interior (z=218,5), con espacio real
      // para filtro y soporte; no se pega el ventilador al frontal.
      for (const [i, y] of [114, 234, 354].entries()) {
        if (frontOccupied(0, y)) continue;
        fans.push(fanBox('case-front-' + i, 'case', 54, [0, y, 194], 'z', 25, true,
          { flow: 'intake', mount: 'front-bracket', panelGapMm: 12 }));
      }
    } else {
      const count = P.case?.enclosure?.frontFans ?? (H >= 460 ? 3 : 2);
      const radius = Math.min(56, (H - 156) / (count * 2.16), (W / 2 - 18) / 1.08);
      const half = radius * 1.08;
      const y0 = L.shroudTopMm + 14 + half, y1 = H - 20 - half;
      const step = Math.min(130, (y1 - y0) / Math.max(1, count - 1));
      const yStart = (y0 + y1) / 2 - step * (count - 1) / 2;
      for (let i = 0; i < count; i++) {
        if (frontOccupied(0, yStart + step * i)) continue;
        fans.push(fanBox('case-front-' + i, 'case', radius,
          [0, yStart + step * i, D / 2 - 40], 'z', 25, true,
          { flow: 'intake', mount: 'front-bracket', panelGapMm: 9 }));
      }
    }
  }
  // Trasero: desplazado hacia el cristal para no solapar el bloque E/S.
  if (P.case) {
    const radius = Math.min(53, (W / 2 - 18) / 1.08);
    const exactTop360 = P.case.enclosure?.exactShell && mount === 'top' &&
      (P.cooler?.dims.lengthMm ?? 0) >= 380;
    const x0 = exactTop360 ? -25 : Math.max(-W / 2 + 12 + radius * 1.08,
      Math.min(10, L.boardFaceXMm - 33 - radius * 1.08));
    // NS019 ciclo98: en Vista (doble cámara ancha, boardFace baja) el
    // disco de rejilla trasera solapaba el escudo E/S (x7..28). El
    // ventilador trasero queda a la izquierda del escudo con holgura.
    const x = Math.max(-W / 2 + 12 + radius * 1.08,
      Math.min(x0, L.boardFaceXMm - 25 - radius * 1.08 - 4));
    fans.push(fanBox('case-rear', 'case', radius,
      [x, exactTop360 ? H - 150 : H - 110, L.rearZMmm + 34], 'z', 25, true,
      { flow: 'exhaust', mount: 'rear-bracket', panelGapMm: 6 }));
    // NS019 ciclo99: doble cámara (Vista) sin cubrefuente: banco
    // inferior de admisión 3x120 sobre el suelo de la cámara
    // principal, como la caja panorámica real; antes la cámara bajo
    // la GPU era un vacío y el antisag bajaba hasta el suelo pelado.
    if (L.psuMount === 'rear-chamber') {
      const bx2 = Math.max(-W / 2 + 66, L.boardFaceXMm - 116);
      for (let i = 0; i < 3; i++)
        fans.push(fanBox('case-bottom-' + i, 'case', 54,
          [bx2, 15, L.rearZMmm + 100 + i * 120], 'y', 25, true,
          { flow: 'intake', mount: 'bottom-bracket', panelGapMm: 2 }));
    }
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
    // Ventilador dentro de la caja de fuente que se dibuja (psuBoxMm):
    // superior bajo el cubrefuente, lateral en la cámara trasera Vista
    // y frontal en la jaula SFX de Nano.
    const { centerMm: pc, sizeMm: ps } = L.psuBoxMm;
    if (L.psuMount === 'front-top')
      fans.push(fanBox('psu', 'psu', Math.min(42, ps[0] / 2 - 20),
        [pc[0], pc[1], pc[2] + ps[2] / 2 - 9], 'z', 16, false));
    else if (L.psuMount === 'rear-chamber')
      fans.push(fanBox('psu', 'psu', Math.min(40, ps[1] / 2 - 28),
        [pc[0] - ps[0] / 2 + 9, pc[1], pc[2]], 'x', 16, false));
    else
      fans.push(fanBox('psu', 'psu', Math.min(44, ps[0] / 2 - 20),
        [pc[0], pc[1] + ps[1] / 2 - 10, pc[2]], 'y', 16, false));
  }
  const cooler = P.cooler;
  if (cooler?.kind === 'aio' && aioRad) {
    const radius = cooler.fanSizeMm / 2 - 6;
    aioRad.fanCentersMm.forEach((centerMm, i) => {
      fans.push(fanBox((aioRad.horizontal ? 'aio-top-' : 'aio-front-') + i,
        'cooler', radius, centerMm, aioRad.horizontal ? 'y' : 'z',
        aioRad.fanThicknessMm, true,
        { flow: aioRad.horizontal ? 'exhaust' : 'intake',
          mount: aioRad.horizontal ? 'top-bracket' : 'front-bracket',
          panelGapMm: aioRad.horizontal ? 19 : 28,
          radiator: { centerMm: aioRad.centerMm, horizontal: aioRad.horizontal } }));
    });
  } else if (cooler && cooler.kind !== 'aio') {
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
export function gpuPowerPorts(params, L, renderedPorts = null) {
  const height = params.dims.heightMm ?? 125;
  const count = params.powerConnectors?.length ?? 0;
  // El extremo libre deja sitio a la torre y al radio de salida del mazo.
  let z = L.rearZMmm + 18 + (params.dims.lengthMm ? Math.max(30, params.dims.lengthMm - 22 - 32 * (count - 1)) : 66);
  return (params.powerConnectors ?? []).map((conn, i) => {
    const widthMm = conn.kind === '16-pin' ? 34 : 24;
    const centerMm = [L.boardFaceXMm - height + 38, L.gpuSlotYMm + 13, z];
    z += widthMm + 8;
    // Puerto procedural: caja de components.js centrada en centerMm,
    // 15 mm de alto; su cara superior es el asiento del terminal.
    const procedural = { ...conn, widthMm, centerMm,
      socketTopMm: L.gpuSlotYMm + 20.5, footprintMm: [26, widthMm],
      source: 'procedural' };
    // Puerto renderizado (GLB): ancla y envolvente reales del activo
    // cargado (models.js), nunca la posición genérica. Solo se acepta
    // si tipo y orden coinciden; si no, queda el procedural honesto.
    const rendered = renderedPorts?.[i];
    if (!rendered || rendered.kind !== conn.kind ||
        !Array.isArray(rendered.centerMm) || !Number.isFinite(rendered.socketTopMm) ||
        !Array.isArray(rendered.footprintMm)) return procedural;
    return { ...procedural, centerMm: [...rendered.centerMm],
      socketTopMm: rendered.socketTopMm,
      footprintMm: [...rendered.footprintMm],
      widthMm: rendered.footprintMm[1],
      source: rendered.source ?? 'glb' };
  });
}
// Terminal de cable asentado en el puerto: inserción de 8 mm dentro
// de la carcasa del puerto y huella no mayor que la del puerto, para
// que no flote ni sobresalga lateralmente del socket renderizado.
export function gpuTerminalSeat(port) {
  const insertionMm = 8, heightMm = 19;
  const sizeMm = [Math.min(22, port.footprintMm[0]), heightMm,
    Math.min(port.widthMm, port.footprintMm[1])];
  const posMm = [port.centerMm[0],
    port.socketTopMm - insertionMm + heightMm / 2, port.centerMm[2]];
  return { posMm, sizeMm, insertionMm,
    topMm: posMm[1] + heightMm / 2, bottomMm: posMm[1] - heightMm / 2 };
}

// Cajas obstáculo (mm) contra las que ningún ventilador ajeno debe
// intersectar: gráfica con backplate y conectores, módulos RAM, PCB y
// bloque E/S de la placa, cristal, tapa, frontal, trasera y cubrefuente.
export function fanObstacleBoxes(model, L, renderedPorts = null) {
  const P = model.parts;
  const { widthMm: W, heightMm: H, depthMm: D } = L.shell;
  const box = (id, owner, minMm, maxMm) => ({ id, owner, minMm, maxMm });
  const boxes = [
    box('glass', 'case', [-W / 2 + 1, 0, -D / 2], [-W / 2 + 7, H, D / 2]),
    box('top-panel', 'case', [-W / 2, H - 15, -D / 2], [W / 2, H, D / 2]),
    box('front-panel', 'case', [-W / 2, 0, D / 2 - 18], [W / 2, H, D / 2]),
    box('rear-panel', 'case', [-W / 2, 0, -D / 2], [W / 2, H, -D / 2 + 13]),
  ];
  if (L.hasShroud)
    boxes.push(box('psu-shroud', 'case', [-W * .46, 0, -D * .45], [W * .46, L.shroudTopMm, D * .45]));
  if (P.gpu) {
    const len = P.gpu.dims.lengthMm ?? 260, height = P.gpu.dims.heightMm ?? 125;
    const thick = P.gpu.dims.thicknessMm ?? 50;
    const cx = L.boardFaceXMm - height / 2;
    // La carcasa de la GPU se detiene antes de la cara de la placa
    // (queda el canal de cables de cabeceras entre carcasa y PCB);
    // el backplate sí llega a la placa, solo sobre el slot.
    boxes.push(box('gpu-body', 'gpu',
      [cx - height / 2 - 5, L.gpuSlotYMm - thick - 20, L.rearZMmm + 12],
      [L.boardFaceXMm - 14, L.gpuSlotYMm + 7, L.rearZMmm + 18 + len]));
    // Obstáculo del conector en su puerto real: si el GLB renderizado
    // aporta ancla, la caja sigue esa ancla (no la procedural), o la
    // ruta asentada en el socket colisiona con una caja fantasma.
    gpuPowerPorts(P.gpu, L, renderedPorts?.gpu).forEach((conn, i) => {
      const wMm = conn.widthMm;
      const z = conn.centerMm[2];
      const top = conn.socketTopMm ?? L.gpuSlotYMm + 21;
      boxes.push(box('gpu-connector-' + i, 'gpu',
        [conn.centerMm[0] - 14, top - 16, z - wMm / 2],
        [conn.centerMm[0] + 14, top, z + wMm / 2]));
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
  // NS017: mínimo borde+58 para que el arco ATX tenga radio real
  // también con GPU corta (con +24 el codo quedaba en ~17 mm).
  return Math.min(Math.max(L.boardRearZMmm + boardW + 58, gpuEndZ + 30), L.frontZMmm - 52);
}
export function cableGrommets(model, L) {
  // Nano (SFX frontal) no cruza la bandeja: sin pasacables inventados
  // pegados a la jaula de la fuente.
  if (L.psuMount === 'front-top') return [];
  const boardH = model.parts.board?.dims.heightMm ?? 305;
  const atxY = Math.max(L.boardBottomMm + boardH * .52, L.gpuSlotYMm + 38);
  const low = L.hasShroud ? L.shroudTopMm + 48 : L.boardBottomMm + 24;
  const ys = [low, atxY, L.boardBottomMm + boardH - 54]
    .map(y => clampMm(y, (L.hasShroud ? L.shroudTopMm + 34 : 44), L.shell.heightMm - 44))
    .sort((a, b) => a - b);
  return ys.map(y => ({ xMm: L.trayXMm - 2, yMm: y, zMm: cableChannelZ(model, L) }));
}

// Rejilla ilustrativa de la fuente girada en la cámara trasera. La
// carcasa modular mide 21 mm de ancho, por lo que un paso de 16 solapa.
export function rearPsuSocket(L, row, column) {
  const { centerMm: [x, y, z], sizeMm: [width, height, depth] } = L.psuBoxMm;
  const pitch = Math.min(24, width / 4);
  return [x + (column - 1.5) * pitch,
    y + (row === 0 ? 1 : -1) * Math.max(0, Math.min(32, height / 2 - 11)),
    z + depth / 2];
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
  if (!L.hasShroud) return [];   // sin cubrefuente no hay ranuras falsas
  const slots = [{ id: 'tray', centerXMm: L.trayXMm - 22, centerZMmm: cableChannelZ(model, L) + 4, sizeXMm: 36, sizeZMmm: 44 }];
  if (model.parts.gpu?.powerConnectors?.length) {
    const [x, z] = gpuExit(model, L);
    const ports = gpuPowerPorts(model.parts.gpu, L);
    const span = ports.length > 1
      ? ports.at(-1).centerMm[2] - ports[0].centerMm[2] + ports.at(-1).widthMm : 38;
    // NS019m: ranura centrada en la emergencia real de los mazos
    // (connZ+28 PCIe / +38 12V-2x6), no desplazada hacia el frontal:
    // en la captura Air el hueco quedaba vacío a un lado y los cables
    // atravesaban la tapa sólida del cubrefuente.
    const emergeZ = ports.reduce((sum, c) =>
      sum + c.centerMm[2] + (c.kind === '16-pin' ? 38 : 28), 0) / ports.length;
    slots.push({ id: 'gpu', centerXMm: x, centerZMmm: emergeZ, sizeXMm: 34, sizeZMmm: Math.max(64, span + 48) });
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
    // ciclo106: con perfil bajo la cabecera a top-40 quedaba bajo la
    // huella del disipador (ruta cooler-fan omitida por 'sink' en
    // Nano al declarar height 44,5); CPU_FAN al borde superior.
    cpuFan: [L.boardFaceXMm - 6,
      model.parts.cooler?.profile === 'bajo' ? top - 16 : top - 40,
      // y tras el VRM superior (su caja llega a cpu.z+62)
      model.parts.cooler?.profile === 'bajo' ? L.cpu.zMm - 32 : L.ramSlotsZMmm - 30],
    sysFanTop: [L.boardFaceXMm - 6, top - 44, front - 5],
    sysFanRear: [L.boardFaceXMm - 6, top - 34, L.boardRearZMmm + 54],
    sysFanBottom: [L.boardFaceXMm - 6, L.boardBottomMm + 8, front - 62],
    frontPanel: [L.boardFaceXMm - 6, L.boardBottomMm + 9, front - (boardW < 190 ? 52 : 58)],
    // USB3 de borde frontal bajo los DIMM (como en una placa real):
    // a la altura de la RAM la cabecera quedaba tras el último módulo.
    usb3: [L.boardFaceXMm - 6, boardH < 190 ? L.gpuSlotYMm + 86 : L.boardBottomMm + boardH * .42, front - 18],
    audio: [L.boardFaceXMm - 18, boardH < 190 ? top - 18 : L.boardBottomMm + 2, boardH < 190 ? front - 14 : L.boardRearZMmm + 34], // NS030 maratón: front-34 caía dentro de la caja de ram-1 (ITX) y la ruta se omitía
    argb: [L.boardFaceXMm - 18, boardH < 190 ? top - 18 : L.boardBottomMm + 2, front - 92],
    usb2: [L.boardFaceXMm - 18, boardH < 190 ? top - 18 : L.boardBottomMm + 2, front - 126],
  };
}

const vSub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const vLen = a => Math.hypot(...a);
const vUnit = a => { const l = vLen(a) || 1; return a.map(v => v / l); };

// Densifica la ruta: tramos apoyados rectos; solo los vanos libres
// largos cuelgan con caída parabólica suave. Aplicar la caída a cada
// tramo entre waypoints guía creaba una ondulación (joroba en cada
// waypoint, valle en cada tramo) en recorridos apoyados como el EPS
// superior: un cable sujeto con clips va recto, no serpentea.
function densify(waypoints, sagMm) {
  const points = [];
  for (let i = 0; i < waypoints.length - 1; i++) {
    const a = waypoints[i], b = waypoints[i + 1];
    const span = vSub(b.p, a.p), len = vLen(span);
    const horiz = Math.hypot(span[0], span[2]);
    const sag = a.arc || b.arc || a.rest || b.rest || horiz < 90
      ? 0 : Math.min(sagMm, horiz * .07);
    const n = Math.max(2, Math.ceil(len / 16));
    for (let j = i === 0 ? 0 : 1; j <= n; j++) {
      const t = j / n;
      const q = [
        a.p[0] + span[0] * t,
        a.p[1] + span[1] * t - sag * 4 * t * (1 - t),
        a.p[2] + span[2] * t,
      ];
      if (!points.length || Math.hypot(...q.map((v, k) => v - points.at(-1)[k])) > 1)
        points.push(q);
    }
  }
  return points;
}

// Filete circular sobre los waypoints (antes de densificar): cada
// codo se sustituye por un arco tangente del radio mínimo del tipo,
// recortado por los vanos vecinos y el tramo recto del conector.
function filletWaypoints(waypoints, radiusMm, clearanceMm) {
  let pts = waypoints.filter((w, i) => i === 0 ||
    Math.hypot(...w.p.map((v, k) => v - waypoints[i - 1].p[k])) > .01);
  // Waypoints a <14 mm de un vecino crean codos imposibles de
  // filetear al radio del tipo: se fusionan (la ruta resultante
  // sigue pasando el chequeo de colisiones completo).
  for (let i = 1; i < pts.length - 1; i++) {
    if (pts[i].arc) continue;
    const d0 = Math.hypot(...pts[i].p.map((v, k) => v - pts[i - 1].p[k]));
    const d1 = Math.hypot(...pts[i + 1].p.map((v, k) => v - pts[i].p[k]));
    if (Math.min(d0, d1) < 14) { pts.splice(i, 1); i--; }
  }
  if (pts.length < 3) return pts;
  const R = radiusMm * 1.9;
  const segLen = i => Math.hypot(...pts[i + 1].p.map((v, k) => v - pts[i].p[k]));
  const arcPos = [0];
  for (let i = 1; i < pts.length; i++) arcPos[i] = arcPos[i - 1] + segLen(i - 1);
  const total = arcPos.at(-1);
  const deflectionAt = i => {
    const u = vUnit(vSub(pts[i - 1].p, pts[i].p)), v = vUnit(vSub(pts[i + 1].p, pts[i].p));
    const cos = Math.max(-1, Math.min(1, u[0] * v[0] + u[1] * v[1] + u[2] * v[2]));
    return Math.PI - Math.acos(cos);
  };
  // Recortes en dos pasadas: dos codos vecinos no pueden comerse más
  // que el tramo que comparten; si se solapan, la polilínea retrocede
  // sobre sí misma (ATX24 en Vista: bend fantasma de 3 mm en el
  // emerge de la cámara trasera). Se escalan proporcionalmente.
  const trims = new Array(pts.length).fill(0);
  for (let i = 1; i < pts.length - 1; i++) {
    if (pts[i].arc) continue;
    const deflection = deflectionAt(i);
    if (deflection < .12) continue;
    let trim = Math.min(R * Math.tan(deflection / 2), R * 1.8,
      segLen(i - 1) * (radiusMm >= 35 ? .66 : radiusMm >= 18 ? .66 : .82),
      segLen(i) * (radiusMm >= 35 ? .66 : radiusMm >= 18 ? .66 : .82));
    if (arcPos[i] > clearanceMm) trim = Math.min(trim, arcPos[i] - clearanceMm + R * .4);
    if (total - arcPos[i] > clearanceMm)
      trim = Math.min(trim, total - arcPos[i] - clearanceMm + R * .4);
    trims[i] = Math.max(0, trim);
  }
  for (let i = 1; i < pts.length - 2; i++) {
    const seg = segLen(i), sum = trims[i] + trims[i + 1];
    if (sum > seg * .98 && sum > 0) {
      const k = seg * .98 / sum; trims[i] *= k; trims[i + 1] *= k;
    }
  }
  const out = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const p = pts[i].p;
    const u = vUnit(vSub(pts[i - 1].p, p)), v = vUnit(vSub(pts[i + 1].p, p));
    const deflection = deflectionAt(i);
    if (pts[i].arc || deflection < .12) { out.push(pts[i]); continue; }
    const trim = trims[i];
    if (trim < 1) { out.push(pts[i]); continue; }
    const effR = trim / Math.tan(deflection / 2);
    const a = p.map((val, j) => val + u[j] * trim);
    const b = p.map((val, j) => val + v[j] * trim);
    const bis = vUnit([u[0] + v[0], u[1] + v[1], u[2] + v[2]]);
    const center = p.map((val, j) => val + bis[j] * effR / Math.cos(deflection / 2));
    const steps = Math.max(3, Math.ceil(deflection / .28));
    for (let t = 0; t <= steps; t++) {
      const f = t / steps, sin = Math.sin(deflection) || 1;
      const ra = vSub(a, center), rb = vSub(b, center);
      const wa = Math.sin((1 - f) * deflection) / sin, wb = Math.sin(f * deflection) / sin;
      out.push({ p: center.map((val, j) => val + ra[j] * wa + rb[j] * wb),
        rest: t === 0 ? pts[i - 1].rest : t === steps ? pts[i + 1].rest : true });
    }
  }
  out.push(pts.at(-1));
  return out;
}

/* Curva de manguera AIO NS018: salida recta de la bomba en +Z (24 mm,
 * el clearance del racor), arco de radio 40/34 mm hacia el cristal
 * que gira sin cruzar el plano de la RAM, Bezier con tangente
 * continua hasta el corredor del radiador y entrada por el racor
 * real con su tangente (-Y superior / +Z frontal). El filete
 * genérico de waypoints concentraba el giro (radio 16-29 mm <
 * minBend 30) y la aproximación recta tocaba las esquinas expandidas
 * de los ventiladores trasero/superior; esta curva densa mantiene
 * radio >= 30 sin relajar ningún validador. */
export function hoseCurvePoints(ports, i, opts = {}) {
  const a = ports.pump[i], b = ports.radiator[i];
  const addV = (u, v) => u.map((x, k) => x + v[k]);
  const subV = (u, v) => u.map((x, k) => x - v[k]);
  const mulV = (u, f) => u.map(x => x * f);
  const unitV = u => mulV(u, 1 / (Math.hypot(...u) || 1));
  const out = [[...a]];
  const cubic = (p0, c1, c2, p3, n = Math.max(6, Math.ceil(Math.hypot(...subV(p3, p0)) / 6))) => {
    for (let j = 1; j <= n; j++) {
      const t = j / n, s = 1 - t;
      out.push([0, 1, 2].map(k =>
        s * s * s * p0[k] + 3 * s * s * t * c1[k] +
        3 * s * t * t * c2[k] + t * t * t * p3[k]));
    }
  };
  const R = ports.horizontal ? (i ? 35 : 33) : (i ? 36 : 32), cx = a[0] - R, cz = a[2] + (ports.horizontal ? ((opts.ramHeightMm ?? 0) >= 52 ? 10 : 18) : 6); // NS030 ABS-023: arco temprano frontal, el puerto GLB (+6 x) cruzaba ram-0: arco pegado, menos bucle hacia cristal sobre RAM (bend>=30 intacto)
  if (ports.horizontal) out.push([a[0], a[1], a[2] + 12], [a[0], a[1], cz]);
  // NS030 P0: en superior con racor no trasero la subida de 28 mm
  // metía la manguera alta (puerto bomba cy+13) dentro de la caja
  // expandida de los ventiladores del radiador; 14 mm la mantiene
  // bajo el marco hasta pasar tras él.
  const endDeg = ports.horizontal ? 155 : 70, rise = ports.horizontal ? (b[2] < -190 ? (i ? 28 : 36) : 14) : 12;
  if (ports.horizontal) for (let d = 6; d <= endDeg; d += 6) {
    const t = d * Math.PI / 180;
    out.push([cx + R * Math.cos(t), a[1] + rise * d / endDeg, cz + R * Math.sin(t)]);
  }
  let arcEnd = out[out.length - 1]; const th = endDeg * Math.PI / 180;
  const tangent = unitV([-Math.sin(th), rise / (R * th), Math.cos(th)]);
  if (!ports.horizontal) {
    // NS030 diag7: salida frontal en diagonal hacia el cristal. El
    // puerto de bomba queda a ~1,5 mm de la cara de ram-1 en la
    // compacta y salir recto en +Z metia la manguera en la caja
    // expandida del modulo (hose omitido, 6/198). El racor es
    // articulado: apunta cristal-frontal y la curva entra en el
    // arco sin cruzar el plano de la RAM. El racor procedural se
    // orienta con esta misma tangente (components.js).
    const exitEnd = [cx + R * Math.cos(th), a[1] + rise, cz + R * Math.sin(th)];
    // En el vano frontal 360, un control más corto evita comprimir
    // el giro junto a la bomba; 240/280 conservan su corredor previo.
    const longFront = opts.radiatorClass === 360;
    cubic(a, addV(a, longFront ? [-12, 0, 16] : [-24, 0, 12]),
      subV(exitEnd, mulV(tangent, longFront ? 28 : 36)), exitEnd);
    arcEnd = exitEnd;
  }
  if (ports.horizontal && opts.rearApproach) {
    // Rodear el banco y llegar en vertical a cada racor. Cuando el
    // corredor lateral es estrecho, bajar bajo el banco antes de subir.
    // El lado derecho vuelve hacia el racor un poco más tarde para
    // mantener el radio mínimo con el desplazamiento del puerto GLB.
    const profiles = opts.rearApproach === 'below' ? [
      { offset: [-23.80, -60.03, 18.04], direction: [.030, .466, -.568], handles: [55.29, 50.34, 25.08, 15.51] },
      { offset: [-46.84, -38.39, 25.52], direction: [-.006, .388, -1.352], handles: [29.06, 16.63, 30.85, 47.10] },
    ] : [
      { offset: [-30.23, -49.74, 6.36], direction: [.475, .629, -.831], handles: [44.77, 41.93, 22.73, 15.06] },
      { offset: [44.09, -39.41, 22.03], direction: [-.087, 1.009, -1.732], handles: [76.61, 48.76, 43.22, 20.40] },
    ];
    const side = profiles[i];
    const mid = addV(b, side.offset), direction = unitV(side.direction);
    const [exit, approach, depart, entry] = side.handles;
    const exitDirection = unitV(subV(arcEnd, out.at(-2)));
    cubic(arcEnd, addV(arcEnd, mulV(exitDirection, exit)), subV(mid, mulV(direction, approach)), mid, 20);
    cubic(mid, addV(mid, mulV(direction, depart)), subV(b, [0, entry, 0]), b, 20);
    return out;
  }
  if (ports.horizontal) {
    // Punto medio en la ventana entre las esquinas expandidas del
    // ventilador trasero (abajo) y el superior (arriba): se cruza
    // hacia atrás en diagonal y se entra vertical al racor.
    // NS029 P0 AIO: el corredor anterior (mid a b.y-38, b.z+6)
    // entraba en la envolvente del ventilador trasero (caja GLB +
    // AIO360 superior: tubo a y=366 con el ventilador hasta y=378
    // en z=-183) y el validador omitia AMBOS tubos: radiador sin
    // mangueras en captura. Ahora el tubo sube por delante del
    // ventilador trasero y cruza por encima de su borde superior
    // (mid a b.y-16 y b.z+40, fuera de la caja expandida) antes de
    // bajar vertical al racor. Sin relajar validadores.
    // NS030: corredor 8 mm hacia el cristal, fuera de la caja de bomba
    // NS030 P0 (Antec CX300 + LF III 240 superior, reproducido por
    // ChatGPT en diag2): el racor queda ~9 mm tras el borde trasero
    // del ventilador aio-top-0 y el corredor anterior (mid a b.y-38,
    // b.z+6, subida diagonal) cruzaba la esquina expandida de ese
    // ventilador: planCables omitía hose entero (21 recorridos, 1
    // omitido). El tubo real baja del tanque por detrás del marco y
    // gira hacia la bomba por debajo del ventilador: mid retrasado
    // a b.z-4 y bajo a b.y-52, llegada casi horizontal en -Z y
    // subida vertical al racor en el hueco entre ambos ventiladores.
    // NS030 diag7 (fases 3-4): la entrada anterior concentraba el
    // giro de 90 grados en ~15 mm de arco (bend medido 13-18 mm <
    // minBend 30 en 84 issues de la auditoría 198): pliegue visible
    // junto al racor. Sin relajar validadores:
    // - Racor no trasero (240 superior, CX300): llegada horizontal
    //   baja (b.y-64) por debajo del marco y filete circular R36
    //   hasta la vertical del racor; el giro se reparte en 57 mm.
    // - Racor trasero (360 superior): el ventilador trasero y el
    //   cilindro expandido del aio-top dejan una ventana estrecha;
    //   la llegada pasa a diagonal ascendente (dirM con +Y) y el
    //   segundo cubic reparte el giro con controles largos en vez
    //   de doblar en el punto medio.
    if (b[2] < -190) {
      const midF = [b[0] - 8, b[1] - 36, b[2] + 6], endF = [b[0], b[1] - 2, b[2]];
      const dirM = unitV([-2, 3, -14]); // diagonal ascendente sobre el ventilador trasero
      if (a[2] - b[2] <= 60) {
        // Si bomba y racor están próximos en profundidad, una curva
        // directa reparte el giro sin el codo estrecho del punto medio.
        cubic(arcEnd, addV(arcEnd, mulV(tangent, 32)), subV(endF, [0, 80, 0]), endF);
      } else {
        cubic(arcEnd, addV(arcEnd, mulV(tangent, 36)), subV(midF, mulV(dirM, 72)), midF);
        cubic(midF, addV(midF, mulV(dirM, 12)), subV(endF, [0, 40, 0]), endF);
      }
    } else {
      // NS030 diag11 (test4 ABS-023): hose-1 approach a b.x-8 obligaba
      // a volver +X tras el arco (gancho, bend 27<30 en caja exacta
      // 249/240); b.x-16 mantiene el corredor hacia el cristal y el
      // filete reparte el retorno al racor. Sin relajar validadores.
      const approach = [b[0] - (i ? 16 : 8), b[1] - 64, b[2] + 36];
      const dirA = unitV([-2, 2, -16]);
      cubic(arcEnd, addV(arcEnd, mulV(tangent, 44)), subV(approach, mulV(dirA, 48)), approach);
      for (let d = 9; d <= 90; d += 9) {
        const t = d * Math.PI / 180;
        out.push([approach[0] + (b[0] - approach[0]) * d / 90,
          b[1] - 28 - 36 * Math.cos(t), b[2] + 36 - 36 * Math.sin(t)]);
      }
    }
  } else {
    const P = [b[0], b[1] - 46, b[2] - 92], Q = [b[0], b[1], b[2] - 48];
    const dirPQ = unitV(subV(Q, P));
    const startF = subV(Q, mulV(dirPQ, 34)), endF = addV(Q, [0, 0, 34]);
    cubic(arcEnd, addV(arcEnd, mulV(tangent, 64)), subV(startF, mulV(dirPQ, 72)), startF);
    cubic(startF, addV(startF, mulV(dirPQ, 24)), subV(endF, [0, 0, 24]), endF);
  }
  out.push([...b]);
  return out;
}

export function cableCandidates(model, L, mode = 'standard', options = {}) {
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
  // NS018 auditoría router: con AIO frontal el canal genérico queda
  // dentro de la envolvente de los ventiladores del radiador (Air:
  // canal z=137, ventiladores z=140..171) y EPS/audio/control/USB
  // nacían atravesándolos. El corredor útil es entre el extremo de
  // la gráfica y la cara trasera de esos ventiladores.
  const frontAioFans = fanPlacements(model, L).filter(f => f.id.startsWith('aio-front'));
  const frontFanRearZ = frontAioFans.length
    ? Math.min(...frontAioFans.map(f => f.minMm[2])) : null;
  const frontCorridorZ = frontFanRearZ != null
    ? Math.min(channelZ, frontFanRearZ - 12) : channelZ;
  const routes = [];
  const add = route => {
    route.style ??= route.id.startsWith('hose') ? 'rubber-hose'
      : route.id.includes('usb3') ? 'flat-ribbon'
      : route.id.startsWith('atx24') || route.id.startsWith('gpu-power') || route.id === 'eps' ? 'braided-sleeved'
      : route.radiusMm <= 2.2 ? 'thin-signal' : 'sleeved';
    route.spec = cableSpecFor(route);
    const spec = CABLE_SPECS[route.spec];
    route.sectionMm = [...spec.sectionMm];
    route.shape = spec.shape;
    route.collisionRadiusMm = cableCollisionRadiusMm(route);
    route.minBendMm = spec.minBendMm;
    route.connectorClearanceMm = spec.connectorClearanceMm;
    // Inspección Studio: origen/destino naturales y perfil detallado
    // compatible (o null honesto si solo hay terminal genérico).
    const endpoints = routeEndpoints(route, model);
    route.from ??= endpoints.from;
    route.to ??= endpoints.to;
    route.terminalProfile = terminalProfileForSpec(route.spec);
    // ciclo150: sin brida premium por hebra secundaria de mazo:
    // ATX salia con 6 mangas escalonadas cada 13 mm (la dedup de
    // apoyos a 9 mm no las fusiona) y la hebra 0 ya lleva
    // velcro+clip+peine de conjunto.
    const secondaryStrand = /^atx24-/.test(route.id) ||
      /^front-panel-[1-9]/.test(route.id) || /^gpu-power-\d+-1$/.test(route.id);
    if (mode === 'premium' && route.waypoints.length > 5 &&
        !route.id.startsWith('hose') && !secondaryStrand) {
      // Brida premium solo donde el mazo va apoyado (canal/cubrefuente),
      // nunca una estrella flotante a mitad de un vano libre.
      const p = route.waypoints[Math.floor(route.waypoints.length / 2)].p;
      // NS029: no duplicar una fijación ya existente en el mismo
      // punto (EPS premium: velcro sobre el clip del canal, dos
      // mangas concéntricas leídas como brida suelta).
      const alreadyFixed = (route.supports ?? []).some(sup =>
        Math.hypot(sup.posMm[0] - p[0], sup.posMm[1] - p[1], sup.posMm[2] - p[2]) < 12);
      if (!alreadyFixed && (p[0] > trayX - 34 || p[1] < shroud + 34))
        route.supports = [...(route.supports ?? []), velcro(p[0], p[1], p[2])];
    }
    route.pointsMm ??= densify(
      filletWaypoints(route.waypoints, spec.minBendMm, spec.connectorClearanceMm),
      route.sagMm ?? 7);
    // Apoyos pegados al cable real (tras filete y caída), nunca
    // flotantes donde el waypoint original ya no pasa. Excepción
    // bundleCenter: la posición ya viene calculada sobre el eje del
    // mazo (centro entre hebras) con la misma curva de la ruta;
    // pegarla a la hebra 0 descentraría el peine media separación.
    route.supports = (route.supports ?? []).map(sup => {
      if (sup.bundleCenter) return sup;
      let best = route.pointsMm[0], bd = Infinity;
      for (const q of route.pointsMm) {
        const d = Math.hypot(...q.map((v, k) => v - sup.posMm[k]));
        if (d < bd) { bd = d; best = q; }
      }
      return { ...sup, posMm: [...best] };
    });
    // NS029 auditoría bridas: dos fijaciones a <9 mm en la misma
    // ruta se dibujan como mangas concéntricas (fan-front-0:
    // clip+velcro a 2 mm cuando dropY cae junto a lowY). Se
    // conserva la primera; el peine de mazo no se descarta por
    // proximidad a una brida porque cumple otra función.
    route.supports = route.supports.filter((sup, i) =>
      sup.kind === 'comb' || !route.supports.slice(0, i).some(prev =>
        prev.kind !== 'comb' &&
        Math.hypot(...sup.posMm.map((v, k) => v - prev.posMm[k])) < 9));
    delete route.waypoints;
    routes.push(route);
    return route;
  };
  const wp = (p, rest = false, arc = false) => ({ p, rest, arc });
  // Sockets modulares de la fuente sobre la cara modular real de
  // psuBoxMm (frontal bajo cubrefuente / frontal en cámara trasera
  // Vista / inferior en la jaula SFX frontal de Nano): misma rejilla
  // que dibuja makePsu.
  const psu = P.psu;
  const psuBox = L.psuBoxMm, [pcx, pcy, pcz] = psuBox.centerMm, [psx, psy, psz] = psuBox.sizeMm;
  const modular = psu && psu.modular && psu.modular !== 'no modular';
  const socketDir = L.psuMount === 'front-top' ? [0, -1, 0] : [0, 0, 1];
  const socket = (row, i) => {
    // Rejilla sobre la cara modular real: con una fuente menor que la
    // de referencia ningún socket queda fuera de su carcasa.
    const clampFace = (v, c, size) => size > 24
      ? clampMm(v, c - size / 2 + 11, c + size / 2 - 11) : c;
    if (!modular) return L.psuMount === 'front-top'
      ? [pcx - psx * .18, pcy - psy / 2, pcz] : [pcx - psx * .18, pcy, pcz + psz / 2];
    if (L.psuMount === 'front-top')
      return [clampFace(pcx - 36 + i * 24, pcx, psx), pcy - psy / 2,
        clampFace(pcz + (row === 0 ? 14 : -14), pcz, psz)];
    if (L.psuMount === 'rear-chamber') return rearPsuSocket(L, row, i);
    return [clampFace(pcx - psx / 2 + 28 + i * 33, pcx, psx),
      clampFace(pcy + psy * (row === 0 ? .18 : -.14), pcy, psy), pcz + psz / 2];
  };
  const psuConnector = (row, i) => {
    const s = socket(row, i);
    return { posMm: s.map((v, k) => v + socketDir[k] * 5),
      sizeMm: L.psuMount === 'front-top' ? [21, 12, 13] : [21, 13, 12],
      dirMm: socketDir, latch: true };
  };
  // Salida de la fuente hasta el punto de emergencia en la cámara
  // principal: bajo el cubrefuente y por su ranura, por la cámara
  // trasera cruzando la bandeja en un pasacables (Vista) o bajando
  // desde la jaula SFX frontal (Nano).
  const fromPsu = (row, i, floorX, slotPoint, { direct = false, floorZ = null, verticalSlot = false } = {}) => {
    const s = socket(row, i);
    const exit = s.map((v, k) => v + socketDir[k] * 11);
    if (L.psuMount === 'rear-chamber') {
      const crossY = slotPoint[1];
      return [
        wp(exit),
        // ciclo146: cruza la bandeja en la z real de emergencia de
        // cada hebra ATX (abierta en z), no en una z comun que la
        // obligaba a un jog lateral al salir de la camara trasera.
        wp([s[0], crossY, slotPoint[2] - 90], true),
        wp([s[0], crossY, slotPoint[2]], true),
        wp(slotPoint, true),
      ];
    }
    if (L.psuMount === 'front-top') {
      return [
        wp(exit),
        wp([slotPoint[0], exit[1], slotPoint[2]], true),
        wp(slotPoint, true),
      ];
    }
    if (verticalSlot) return [
      wp(exit),
      wp([floorX, 36, floorZ], true),
      wp([slotPoint[0], shroud - 30, slotPoint[2]], true),
      wp([slotPoint[0], shroud + 30, slotPoint[2]], true),
    ];
    return direct ? [
      wp(exit),
      wp([slotPoint[0], shroud + 24, slotPoint[2]], true),
    ] : [
      wp(exit),
      wp([floorX, 26, floorZ ?? slotPoint[2] - 18], true),
      wp([slotPoint[0], shroud + 24, slotPoint[2]], true),
    ];
  };
  const clip = (x, y, z, axis = null) =>
    ({ kind: 'clip', posMm: [x, y, z], ...(axis ? { axis } : {}) });
  // axis: eje mundial del ancho del mazo (separación entre hebras);
  // el render orienta peine/brida con él, no con un giro arbitrario.
  const velcro = (x, y, z, axis = null) =>
    ({ kind: 'velcro', posMm: [x, y, z], ...(axis ? { axis } : {}) });
  // depthMm: profundidad interior real del peine (grosor del mazo),
  // no el semiancho de sección: con eso el peine era un marco
  // flotante de ~24 mm alrededor de un mazo de ~7 mm.
  const comb = (x, y, z, wMm, axis = 'z', depthMm = null, bundleCenter = false) =>
    ({ kind: 'comb', posMm: [x, y, z], widthMm: wMm, axis,
      ...(depthMm ? { depthMm } : {}),
      ...(bundleCenter ? { bundleCenter: true } : {}) });

  if (psu && P.board) {
    // ATX 24 pines: seis hilos con peine, canal de pasacables con
    // brida y clip, y entrada al conector del borde de la placa.
    // Vista emerge cruzando la bandeja en el pasacables bajo; Nano
    // baja de la jaula SFX y corre por el canal tras la placa.
    const runY = Math.max(atxY + 20, P.gpu ? gpuTopY + 36 : 0);
    const slot = [channelX - 4, shroud, channelZ];
    for (let i = 0; i < 6; i++) {
      const dx = (i % 2) * 7 - 3.5, dy = (Math.floor(i / 2) - 1) * 8.5; // ciclo150: envolvente 22,1, filas con los dientes del peine
      // ciclo146: las 6 hebras comparten z en el canal y el mazo
      // 24x12 leia como columna estrecha de frente. Se abren en z
      // (+-7, envolvente ~19x12 con r2,55) en canal/emergencia y
      // convergen en el arco al conector, sin moverlo.
      const dz = (i % 3 - 1) * 7;
      const emerge = L.psuMount === 'rear-chamber'
        ? [channelX + dx, grommets[0].yMm, channelZ + dz]
        : L.psuMount === 'front-top' ? [trayX - 8 + dx, runY + dy + 36, boardFront + 28]
        : [slot[0] + dx, shroud, slot[2] + dz];
      add({
        id: 'atx24-' + i, label: 'ATX 24 pines', radiusMm: 2.55,
        material: i % 2 ? 'accent' : 'cable', sagMm: 9,
        waypoints: L.psuMount === 'front-top' ? [
          // Nano: baja de la jaula SFX, corre sobre la gráfica y entra
          // de frente en el conector con tramo recto final.
          // NS020: base en el socket real, no en la rejilla cruda
          // (con SFX no modular el ATX nacia lejos del conector).
          wp([socket(0, i < 3 ? 0 : 1)[0] + dx, pcy - psy / 2 - 11,
            socket(0, i < 3 ? 0 : 1)[2]]),
          wp([socket(0, i < 3 ? 0 : 1)[0] + dx, pcy - psy / 2 - 11, 120 + dx], true),
          // NS019m: curva en S pegada a la bandeja (x cierra hacia
          // trayX-8 tras la cara de la placa y solo vuelve al conector
          // pasado el borde frontal); antes la diagonal cruzaba sobre
          // placa/RAM/GPU y dos codos fileteaban bajo el bend ATX.
          ...Array.from({ length: 33 }, (_, k) => {
            const t = k / 32, sx = socket(0, i < 3 ? 0 : 1)[0] + dx;
            const sm = u => { const v = Math.max(0, Math.min(1, u)); return (1 - Math.cos(Math.PI * v)) / 2; };
            const xTray = trayX - 18 + dx, xEnd = bx - 12 + dx;
            const x = t < .55
              ? sx + (xTray - sx) * sm(t / .55)
              : xTray + (xEnd - xTray) * sm((t - .55) / .45);
            return wp([x,
              pcy - psy / 2 - 11 + (atxY + dy - (pcy - psy / 2 - 11)) * sm((t - .2) / .55),
              120 + dx + (boardFront - 3 - 120 - dx) * t], true, true);
          }),
        ] : [
          ...fromPsu(0, L.psuMount === 'rear-chamber' ? (i < 3 ? 2 : 3) : (i < 3 ? 0 : 1), channelX - 16 + dx, emerge),
          ...([
            ...(L.psuMount === 'rear-chamber'
              // Subida vertical por el canal tras emerger de la cámara
              // trasera: sin ella el mazo gira en diagonal al arco.
              ? [wp([channelX + dx, atxY + dy - 48, channelZ + dz], true)]
              : [wp([channelX + dx, Math.max(grommets[0]?.yMm ?? shroud + 48, shroud + 48), channelZ + dz])]),
            // Arco amplio y/z (R30) del canal vertical a la entrada
            // frontal del conector, con x cerrando hacia la placa.
            ...Array.from({ length: 9 }, (_, k) => {
              const a = k / 8 * Math.PI / 2;
              return wp([
                channelX + dx + (bx - 12 - channelX) * Math.sin(a) ** 3,
                atxY + dy - 48 + 48 * Math.sin(a),
                channelZ + dz * Math.cos(a) - Math.min(48, channelZ - boardFront - 8) * (1 - Math.cos(a)),
              ], true, true);
            }),
          ]),
          wp([bx - 12 + dx, atxY + dy, boardFront - 3], true),
        ],
        supports: i === 0 ? [
          ...(grommets[0] ? [velcro(channelX, grommets[0].yMm, channelZ, 'z')] : []),
          clip(channelX, atxY - 72, channelZ, 'z'),
          comb(bx - 8, atxY, boardFront + 14, 23, 'y', 12), // peine ATX 24x12 de la seccion
        ] : [],
        connectors: i === 0 ? [
          L.psuMount === 'rear-chamber' ? psuConnector(0, 2) : psuConnector(0, 0),
          L.psuMount === 'rear-chamber' ? psuConnector(0, 3) : psuConnector(0, 1),
          { posMm: [bx - 12, atxY, boardFront - 14], sizeMm: [18, 52, 15], dirMm: [0, 0, 1], latch: true },
        ] : [],
      });
    }
    // EPS CPU: sube por el canal frontal y recorre el borde superior
    // de la placa en línea recta, pegado a la bandeja y sujeto con
    // clips atornillados a ella, hasta bajar en vertical al conector
    // EPS (la trasera la ocupan E/S y ventilador). Sin waypoint
    // intermedio ni subida previa al conector: eso, con la caída por
    // tramos, hacía el bucle ondulado sobre placa/RAM que vio Gabi.
    // NS029 defecto captura: a boardTop+24 el EPS y el cable del
    // ventilador trasero corrían en paralelo a 4 mm en x (radios
    // 3,6+2: se interpenetraban) y 24 mm sobre el borde de la placa,
    // con vanos de >200 mm entre clips: se leía un único cable negro
    // flotando sobre el disipador. Ahora el EPS abraza el borde
    // superior a +18 (a +14 el codo de bajada al conector caía a
    // radio 17 < minBend 18; pegarlo a la bandeja, trayX-12, hacía
    // que la bajada diagonal rozara la esquina del PCB) y el PWM
    // trasero corre a +24 por el lado del cristal (ver fan-rear):
    // 6 mm en y y 4 en x, 7,2 entre ejes > 3,6+2, con clips
    // intermedios en ambos recorridos
    // (mismo clip a bandeja ya existente, sin anclajes nuevos).
    const sideLane = options.epsShroudLane && L.psuMount === 'shroud';
    const epsZ = L.boardRearZMmm + 44, topRunY = Math.min(boardTop + (sideLane ? 19 : 18), H - 30);
    const epsTopX = trayX - (sideLane ? 27 : 18);
    const epsLaneX = trayX - (sideLane ? 41 : 6), epsLaneZ = frontCorridorZ - (sideLane ? 1 : 0);
    // Cruza el cubrefuente por el centro de la ranura de bandeja;
    // el corredor AIO puede desplazarse respecto a ese hueco.
    const epsEmerge = L.psuMount === 'rear-chamber'
      ? [channelX - 10, grommets.at(-1).yMm, channelZ]
      : L.psuMount === 'front-top' ? [trayX - 8, topRunY, boardFront + 28]
      : sideLane ? [trayX - 34, shroud, channelZ - 7]
      : options.epsCentered ? [trayX - 22, shroud, channelZ + 4]
      : [channelX - 14, shroud, frontCorridorZ + 2];
    const epsSource = L.psuMount === 'rear-chamber' ? fromPsu(1, 1, channelX + 1, epsEmerge)
      : sideLane ? fromPsu(0, 2, epsEmerge[0] - 18, epsEmerge, { floorZ: epsEmerge[2] - 2, verticalSlot: true })
      : fromPsu(0, 2, channelX + 1, epsEmerge);
    add({
      id: 'eps', label: 'EPS CPU 8 pines', radiusMm: 3.6, material: 'cable', sagMm: 0,
      waypoints: [
        ...epsSource,
        ...(L.psuMount === 'front-top' ? [] : L.psuMount === 'rear-chamber' ? [
          // NS029 04:40 (Vista): sin subida vertical el EPS cruzaba
          // en diagonal flotante desde el pasacables de la camara
          // trasera hasta el borde superior. Sube pegado al canal
          // y luego recorre el borde como en el resto de chasis.
          wp([epsTopX, topRunY, channelZ], true),
          wp([epsTopX, topRunY, boardFront - 40], true),
        ] : [
          wp([epsLaneX, Math.max(grommets[1]?.yMm ?? shroud + 60, shroud + 60), epsLaneZ], true),
          wp([epsLaneX, topRunY, epsLaneZ], true),
          wp([epsTopX, topRunY, boardFront - 40], true),
        ]),
        wp([epsTopX, topRunY, epsZ + (options.epsRoundTop ? 10 : 6)], true),
        wp([bx - 10, boardTop - 12, epsZ + 6], true),
      ],
      supports: [
        ...(grommets[1] && L.psuMount === 'shroud'
          ? [velcro(epsLaneX, grommets[1].yMm, epsLaneZ)] : []),
        ...(L.psuMount === 'shroud' ? [clip(epsLaneX, topRunY, epsLaneZ),
          clip((epsLaneX + epsTopX) / 2, topRunY, (epsLaneZ + boardFront - 40) / 2)] : []),
        // NS029: clips del recorrido superior cada <=~80 mm; sin
        // ellos el vano canal->primer clip superaba 200 mm en ATX.
        clip(epsTopX, topRunY, boardFront - 40),
        clip(epsTopX, topRunY, (boardFront - 40 + epsZ + 44) / 2),
        clip(epsTopX, topRunY, epsZ + 44),
      ],
      connectors: [
        L.psuMount === 'rear-chamber' ? psuConnector(1, 1) : psuConnector(0, 2),
        { posMm: [bx - 12, boardTop - 22, epsZ + 6], sizeMm: [16, 19, 23], dirMm: [0, 1, 0], latch: true },
      ],
    });
  }

  if (psu && P.gpu?.powerConnectors?.length) {
    // PCIe / 16 pines: emerge de la ranura del cubrefuente (o cruza la
    // bandeja en Vista, o baja de la jaula SFX en Nano), sube pegado a
    // la cara lateral con desplazamiento en z y entra por arriba con
    // un arco 3D de radio >= spec (35 mm en 12V-2x6) y tramo recto
    // vertical de salida >= connectorClearanceMm. Un semicírculo en
    // el plano x/y no da ese radio en el vano lateral disponible.
    const conns = gpuPowerPorts(P.gpu, L, options.renderedPorts?.gpu);
    conns.forEach((conn, i) => {
      const wide = conn.kind === '16-pin';
      const wMm = conn.widthMm;
      const connZ = conn.centerMm[2];
      const connX = conn.centerMm[0];
      const seat = gpuTerminalSeat(conn);
      const [riseX] = gpuExit(model, L);
      const footZ = L.psuMount === 'shroud' && conns.length > 1 && i ? -28 : 0; // ciclo153: pies escalonados en z, rompe paralelismo
      const riseZ0 = dz => Math.min(connZ + dz + footZ + (wide ? 38 : 28), L.frontZMmm - 106);
      // Radiador frontal: acercar el extremo alto del arco al puerto
      // evita la esquina del ventilador sin excluirlo de colisiones.
      const riseZ1 = dz => Math.min(connZ + dz + footZ + (wide ? (frontAioFans.length ? 42 : 52) : 38), L.frontZMmm - 92);
      const arc = dz => {
        // Media elipse 3D: tangente vertical en subida y en bajada al
        // conector, radio minimo >= spec en todo el arco.
        // 12V sin asa, extremos a 25 sobre la grafica y apice 64
        // (ciclo112: antes 104); PCIe apice 48.
        const p0 = [riseX, gpuTopY + (wide ? 25 : 26), riseZ1(dz)]; // NS020 extremos 23: bend Core+316
        const p3 = [connX, gpuTopY + (wide ? 25 : 26), connZ + dz * .4];
        const center = p0.map((v, j) => (v + p3[j]) / 2);
        const axisA = p0.map((v, j) => j === 1 ? 0 : (v - p3[j]) / 2);
        const height = wide ? Math.max(34, Math.min(42, Math.hypot(...axisA))) : 22; // NS020 elipse ~circular: bend 35 en Core 249 y 316
        return Array.from({ length: 25 }, (_, k) => {
          const a = k / 24 * Math.PI;
          return wp(center.map((v, j) => v + axisA[j] * Math.cos(a) +
            (j === 1 ? height * Math.sin(a) : 0)), true, true);
        });
      };
      // Subida con barriga suave hacia el cristal y comba en z:
      // sin ella el mazo lee como pilar
      // recto (Max) o piernas gemelas (dos 8-pin).
      const riseY0 = L.psuMount === 'rear-chamber'
        ? grommets[0].yMm - (options.rearGpuLowerLane ? 28 : 0) : shroud + 24;
      const riseY1 = gpuTopY + (wide ? 25 : 26);
      // NS030: la barriga hacia el cristal se topa con la holgura
      // real al cristal; en premium/genérica (riseX=-94, cristal a
      // -109/-110) la comba de 13-14 mm cruzaba el cristal y
      // planCables omitía ambos mazos GPU de la plantilla premium.
      const glassInnerX = -L.shell.widthMm / 2 + 7;
      const belly = Math.min((wide ? 14 : 13) * (i ? .5 : 1),
        Math.max(4, (riseY1 - riseY0) * .09),
        Math.max(2, riseX - glassInnerX - 9)); // ciclo153: segundo mazo comba la mitad
      const zBowCap = Math.max(10, L.frontZMmm - 64 - riseZ1(0));
      const zBow = Math.min(options.rearGpuLowerLane ? 44 + i * 12 : 18, zBowCap);
      const risePoint = (dz, t) => {
        // fase de comba asimetrica por mazo: warp de fase contrario
        // en cada 8-pin para que no se comben como piernas gemelas.
        const phase = Math.max(0, Math.min(1,
          t + (i ? .14 : -.14) * Math.sin(Math.PI * t)));
        const bow = Math.sin(Math.PI * phase) ** 1.5; // tangente suave en pies
        // dos 8-pin no emergen en el mismo plano x: el segundo
        // nace 12 mm mas hacia el cristal y converge al subir.
        const x0 = L.psuMount === 'rear-chamber' ? channelX
          : Math.max(riseX - (L.psuMount === 'shroud' && i ? 12 : 0),
            glassInnerX + 10); // NS030: pie del 2º mazo fuera del cristal
        const z0 = L.psuMount === 'rear-chamber' ? channelZ : riseZ0(dz);
        return [
          x0 + (riseX - x0) * t * t * (3 - 2 * t) - belly * Math.sin(Math.PI * t) ** 2,
          riseY0 + (riseY1 - riseY0) * t * t * (2 - t), // sale horizontal de la ranura, llega vertical al arco
          z0 + (riseZ1(dz) - z0) * t * t * (3 - 2 * t) + zBow * bow,
        ];
      };
      const rise = dz => Array.from({ length: 13 }, (_, k) =>
        wp(risePoint(dz, k / 12), true, k >= 3)); // pie fileteable: giro desde el pasacables
      // Nano: U Nano menos profunda, aproximacion frontal y codo de radio
      // amplio en el plano y/z hasta el tramo recto del conector.
      const frontArc = dz => {
        // NS020: reaplica el arco PCIe Nano del ciclo112-121 perdido en
        // la reconstruccion 150-153 (frontArc R40/cy+52, U mas corta);
        // el 12V conserva R48/cy+59 por su bend de 35.
        const R = wide ? 48 : 40, cy = gpuTopY + (wide ? 59 : 52), cz = connZ + R;
        return Array.from({ length: 13 }, (_, k) => {
          const a = -1.35 + k / 12 * (Math.PI / 2 + 1.35);
          const t = Math.max(0, Math.min(1, (k / 12 - .35) / .65));
          const smooth = t * t * (3 - 2 * t);
          return wp([-84 + (connX + 84) * smooth, cy + R * Math.cos(a),
            cz - R * Math.sin(a) + dz * .4], true, true);
        });
      };
      // mazo PCIe 7,0x3,4 (2 hebras r1,7, dz +-1,8); 12V plano r4,2.
      const strands = wide ? [[0, 4.2]] : [[-1.8, 1.7], [1.8, 1.7]];
      // Nano: PCIe por la columna central de la jaula SFX (ciclo110,
      // bend holgado); 12V por la derecha. Vista camara trasera i+2.
      const psuCol = L.psuMount === 'rear-chamber' ? (i + 2) % 4
        : L.psuMount === 'front-top' ? (wide ? 2 : 1) : i;
      strands.forEach(([dz, r], s) => {
        const emerge = L.psuMount === 'rear-chamber'
          ? [channelX, riseY0, channelZ]
          : L.psuMount === 'front-top' ? [-84, gpuTopY + 28, connZ + 83]
          : risePoint(dz, 0);
        // fijaciones escalonadas entre los dos 8-pin: el segundo
        // mazo lleva brida + peine alto, sin peine bajo (peldanos).
        const combAt = t => {
          const p = risePoint(0, t);
          return comb(p[0], p[1], p[2], wide ? 24 : 20, 'z', 9.5, true);
        };
        add({
          id: `gpu-power-${i}-${s}`, label: conn.label ?? 'PCIe', radiusMm: r, connectorKind: conn.kind,
          material: s ? 'accent' : 'cable', sagMm: 0,
          waypoints: L.psuMount === 'front-top' ? [
            ...Array.from({ length: 17 }, (_, k) => {
              const a = k / 16 * Math.PI;
              // NS020: nace en el socket real (modular o no), no en la
              // rejilla cruda: con SFX no modular el mazo 12V nacia a
              // 25 mm del conector dibujado.
              const s = socket(1, psuCol);
              const p0 = [s[0], s[1] - 11, s[2]];
              const p3 = wide ? [-84, gpuTopY + 70, connZ + 94]
                : [-84, gpuTopY + 61, connZ + 79];
              const center = p0.map((v, j) => (v + p3[j]) / 2);
              const axisA = p0.map((v, j) => (v - p3[j]) / 2);
              return wp(center.map((v, j) => v + axisA[j] * Math.cos(a) +
                (j === 1 ? -(wide && !modular ? 24 : 38) * Math.sin(a) : 0)), true, true); // NS020 comba segun bend
            }),
            ...frontArc(dz),
            wp([connX, seat.topMm - 2, connZ + dz * .4], true),
          ] : [
            // NS030: con bahía 3,5" el tramo bajo cruza por detrás
            // de la jaula y sube por el corredor del cristal; el
            // punto de suelo genérico (riseX+30) caía dentro de la
            // jaula y el mazo se omitía en la caja genérica.
            ...fromPsu(1, psuCol,
              model.parts.case?.driveBays35 > 0 ? riseX + 6 : riseX + 30,
              emerge,
              model.parts.case?.driveBays35 > 0
                ? { floorZ: L.frontZMmm - 207 } : {}),
            ...rise(dz),
            ...arc(dz),
            wp([connX, seat.topMm - 2, connZ + dz * .4], true),
          ],
          supports: s === 0 ? (L.psuMount === 'front-top' ? [
            velcro(connX, gpuTopY + 60, connZ + 20),
            comb(...frontArc(0)[6].p, wide ? 24 : 20, 'z', 9.5, true),
            comb(...frontArc(0)[10].p, wide ? 24 : 20, 'z', 9.5, true),
          ] : [
            velcro(...risePoint(0, .07)),
            // Vista: un solo peine arriba (barrida continua x/z
            // desde el pasacables, sin peine en el tramo bajo).
            ...(i || L.psuMount === 'rear-chamber' ? [] : [combAt(5 / 12)]),
            combAt(i ? 7 / 12 : 8 / 12), // peines superiores escalonados
          ]) : [],
          connectors: s === 0 ? [
            psuConnector(1, psuCol),
            { posMm: seat.posMm, sizeMm: seat.sizeMm, dirMm: [0, 1, 0], latch: true,
              socketTopMm: conn.socketTopMm, insertionMm: seat.insertionMm,
              portSource: conn.source,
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
    const sataCol = L.psuMount === 'rear-chamber' ? 0 : 3;
    const sataRow = L.psuMount === 'rear-chamber' && P.gpu?.powerConnectors?.length >= 3 ? 0 : 1;
    add({
      id: 'sata-power', label: 'Alimentación SATA', radiusMm: 3.4, material: 'cable', sagMm: 3,
      waypoints: [
        ...fromPsu(sataRow, sataCol, -6, [-14, shroud, rear - 64]),
        wp([-8, shroud + 15, rear - 34], true),
        wp([10, cy, rear - 16], true),
        wp([14, cy, rear - 9]),
      ],
      supports: [velcro(-12, shroud + 12, rear - 52)],
      connectors: [
        psuConnector(sataRow, sataCol),
        { posMm: [14, cy, rear - 5], sizeMm: [30, 9, 11], dirMm: [0, 0, -1], latch: false },
      ],
    });
    if (P.board) add({
      id: 'sata-data', label: 'Datos SATA', radiusMm: 2.2, material: 'accent', sagMm: 4,
      waypoints: [
        wp([bx - 18, L.boardBottomMm + 34, boardFront - 30]),
        // NS020: diagonal larga sobre el cubrefuente; el rodeo por el
        // canal obligaba a un codo de 7 mm (spec 12) en Air.
        wp([channelX - 44, shroud + 18, rear - 72], true),
        wp([channelX - 52, shroud + 8, rear - 40], true),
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
    // Cabeceras del borde inferior bajo la gráfica: el terminal entra
    // por el canal entre carcasa GPU y PCB (la carcasa se detiene
    // 14 mm antes de la placa); el mazo corre bajo el disipador GPU
    // sobre el cubrefuente o el suelo, sin atravesar el cuerpo.
    const gpuThick = P.gpu?.dims.thicknessMm ?? 50;
    const gpuBottomY = L.gpuSlotYMm - gpuThick - 20;
    const lowY = clampMm(gpuBottomY - 10, L.hasShroud ? shroud + 6 : 26,
      L.hasShroud ? shroud + 20 : 120);
    const headerEndY = (headerY, lift = 0) => !P.gpu ? headerY + lift
      : headerY > gpuTopY - 10 ? gpuTopY + 3.5 + lift * .3
      : headerY + lift;
    const ioZ = Math.min(L.frontZMmm - 72, Math.max(L.frontZMmm - 88, P.gpu ? gpuEndZ + 36 : 0));
    const gromY = (idx, fallback) => grommets[idx]?.yMm ?? fallback;
    for (let i = 0; i < 4; i++) {
      const dx = i * 3;
      const head = headers.frontPanel;
      add({
        id: 'front-panel-' + i, label: 'Frontal de la caja', radiusMm: 1.7,
        material: i === 3 ? 'accent' : 'cable', sagMm: 2,
        waypoints: L.psuMount === 'front-top' ? [
          // Nano: baja por la cara frontal (delante de la jaula SFX),
          // corre sobre la gráfica y entra en la cabecera por el
          // canal carcasa-PCB.
          wp([-W * .16 + dx * 2, H - 21, L.frontZMmm - 21]),
          // ciclo151: comba sin^2 escalonada por hebra en bajada y
          // tramo bajo; la L recta cerraba el marco Nano. Esquina
          // original fileteada intacta, extremos sin mover.
          ...Array.from({ length: 7 }, (_, k) => {
            const t = k / 6, s2 = Math.sin(Math.PI * t) ** 2;
            return wp([-W * .36 + dx - (2.5 + i * .75) * s2,
              H - 60 + (head[1] + i * 2 + 28 - (H - 60)) * t,
              L.frontZMmm - 24], true, true);
          }),
          wp([-W * .36 + dx, head[1] + i * 2, L.frontZMmm - 24]),
          ...Array.from({ length: 7 }, (_, k) => {
            const t = (k + 1) / 10, s2 = Math.sin(Math.PI * t) ** 2;
            return wp([-W * .36 + dx,
              head[1] + i * 2 + (2 + i * .5) * s2,
              L.frontZMmm - 24 + (gpuEndZ + 14 - (L.frontZMmm - 24)) * t], true, true);
          }),
          wp([-W * .36 + dx, head[1] + i * 2, gpuEndZ + 14]),
          wp([bx - 8, head[1] + i * 2, gpuEndZ + 14], true),
          head[1] > gpuTopY - 10 ? wp([bx - 4, gpuTopY + 4, head[2] + 18], true)
            : wp([bx - 8, headerEndY(head[1], i * 3), head[2] - 6 + dx], true),
        ] : [
          wp([-W * .16 + dx * 2, H - 21, L.frontZMmm - 21], true),
          wp([trayX - 7 + dx * .3, H - 23 - i * 1.5, L.frontZMmm - 21], true),
          wp([trayX - 7 + dx * .3, lowY + 34 + i * 3, L.frontZMmm - 21], true),
          wp([trayX - 7 + dx * .3, lowY + 30 + i * 3, channelZ + 14], true),
          ...(head[1] > gpuTopY - 10 ? [
            wp([channelX - 8 + dx, gpuTopY + 14, channelZ + 10]),
            wp([bx - 4, gpuTopY + 6, boardFront + 24], true),
          ] : [
            wp([channelX - 8 + dx, lowY + i * 2, channelZ + 10], true),
            wp([bx - 8, lowY + i * 2, boardFront - 20], true),
            wp([bx - 8, headerEndY(head[1], i * 3), head[2] + 30 - dx], true),
          ]),
          head[1] > gpuTopY - 10 ? wp([bx - 4, gpuTopY + 4, head[2] + 18], true)
            : wp([bx - 8, headerEndY(head[1], i * 3), head[2] - 6 + dx], true),
        ],
        supports: i === 0 ? [
          clip(trayX - 7, H - 150, L.frontZMmm - 21),
          velcro(channelX - 4, lowY + 30, channelZ + 14),
        ] : [],
        connectors: i === 0 ? [
          { posMm: [-W * .16 + 6, H - 17, L.frontZMmm - 21], sizeMm: [52, 9, 20], dirMm: [0, -1, 0], latch: false },
          { posMm: [head[0] - 4, headerEndY(head[1], 4), head[2]], sizeMm: [11, 13, 42], dirMm: [-1, 0, 0], latch: false },
        ] : [],
      });
    }
    // Ventilador trasero a SYS_FAN: sale por la esquina del marco,
    // sube pegado a la bandeja (a la derecha de la torre) y corre
    // sobre el borde superior de la placa hasta la cabecera.
    const rearFan = fanPlacements(model, L).find(f => f.id === 'case-rear');
    if (rearFan) {
      const [fx, fy, fz] = rearFan.centerMm, fr = rearFan.radiusMm * 1.08;
      const rearStartX = Math.min(fx + fr + 6, bx - 30); // ciclo98: fuera del marco tras desplazar el ventilador
      // NS030: si x queda topada por la placa (premium bx-30), el
      // nacimiento debe salir por encima del marco; a fy+fr+2 el
      // filete cortaba la esquina del sólido del ventilador y
      // planCables omitía fan-rear en la plantilla premium.
      const frameHalfX = (rearFan.sizeMm?.[0] ?? fr * 2) / 2;
      const rearStartY = fy + fr - 8 + (rearStartX < fx + frameHalfX ? 22 : 0); // NS030: nacimiento dentro del marco = salir por arriba
      // NS018: el cable corre por el lado del cristal de la placa;
      // pegado a la bandeja (Vista x=36) atravesaba el PCB (x=32..40).
      const exitX = Math.min(bx - 8, Math.min(trayX - 8, Math.max(fx + fr + 8, bx - 6)));
      const head = headers.sysFanTop;
      // NS029 defecto captura: el recorrido superior iba a
      // boardTop+24 en paralelo e interpenetrando el EPS (misma y,
      // 4 mm en x, radios 2+3,6) y con un único clip en cada extremo
      // de un vano de >200 mm sobre el disipador: se leía un único
      // cable negro flotando. Bajarlo a +5 no es viable sin cruzar
      // el bloque E/S (case_mid, trasero bajo) o el marco trasero
      // (Vista, trasero alto), así que se conserva la altura que
      // libra ambos, el EPS baja a +18 (7,2 mm entre ejes) y este
      // recorrido gana clips intermedios del mismo tipo ya usado
      // (pata a la bandeja en supportMesh), sin anclajes nuevos.
      const rearRunY = Math.min(boardTop + 24, H - 20); // tope tapa: a H-30 la diagonal cruzaba el bloque E/S en case_mid
      add({
        id: 'fan-rear', label: 'Ventilador trasero', radiusMm: 2, material: 'cable', sagMm: 0,
        waypoints: [
          wp([rearStartX, rearStartY, fz - 10]),
          ...(boardTop + 5 > fy + fr + 16 ? [wp([rearStartX, boardTop + 5, fz - 10])] : []),
          wp([exitX, rearRunY, fz - 6], true),
          wp([exitX, rearRunY, head[2] + 26], true),
          // NS029 04:40: el tramo final bajaba en vertical junto a
          // la cabecera y terminaba 7 mm mas alla del borde frontal
          // de la placa, con el conector en el aire. Ahora entra
          // desde el lado del cristal (-x, lado de los pines) y
          // asienta sobre la cabecera.
          wp([head[0] - 16, head[1] + 20, head[2] + 12], true),
          wp([head[0] - 7, head[1] + 4, head[2] + 2], true),
        ],
        supports: [clip(exitX, rearRunY - 4, fz - 6),
          clip(exitX, rearRunY, fz - 6 + (head[2] + 26 - (fz - 6)) / 3),
          clip(exitX, rearRunY, fz - 6 + (head[2] + 26 - (fz - 6)) * 2 / 3),
          clip(exitX, rearRunY, head[2] + 26)],
        connectors: [
          { posMm: [rearStartX + 2, rearStartY - 2, fz - 8], sizeMm: [10, 8, 10], dirMm: [1, 0.4, -0.4], latch: false },
          { posMm: [head[0] - 3, head[1] + 5, head[2]], sizeMm: [10, 10, 14], dirMm: [-0.4, 0.6, 0], latch: false },
        ],
      });
    }
    // Ventiladores frontales: cada uno baja pegado al canal frontal
    // (sin subir al pasacables si nace bajo) y entra en la cabecera
    // inferior bajo la gráfica.
    const frontFans = fanPlacements(model, L).filter(f => f.id.startsWith('case-front'));
    frontFans.forEach((fan, i) => {
      const [fx, fy, fz] = fan.centerMm, fr = fan.radiusMm * 1.08;
      const head = headers.sysFanBottom;
      const dropY = Math.max(lowY + 8 + i * 3, Math.min(fy - fr - 10, gromY(1, fy)));
      const laneX = channelX + (options.roundFrontFanDrop ? 2 : 7);
      const dropZ = Math.min(channelZ + 20, L.frontZMmm - 64) +
        (options.roundFrontFanDrop ? (i === 0 ? 10 : -10) : 0);
      const middleZ = options.roundFrontFanDrop ? dropZ : Math.min(channelZ + 90, L.frontZMmm - 80);
      add({
        id: 'fan-front-' + i, label: 'Ventilador frontal', radiusMm: 2,
        material: i % 2 ? 'accent' : 'cable', sagMm: 3,
        waypoints: [
          wp([fx + fr - 2, Math.max(fy - fr + 14, lowY + 10), fz - 16]),
          wp([laneX, Math.max(fy - fr - 4, lowY + 12), L.frontZMmm - 64], true),
          // NS029 04:40 (Max): la bajada en un solo tramo recto
          // dibujaba bucles rectangulares rigidos flotando junto a
          // la bandeja. Descenso en dos tramos con clip intermedio
          // en el canal (mismo clip ya usado en fan-front-0).
          wp([laneX, Math.max(dropY, fy - fr - 70), middleZ], true),
          wp([laneX, dropY, dropZ], true),
          ...(head[1] > gpuTopY - 20 ? [
            wp([channelX + 7, gpuTopY + 14 + i * 3, channelZ + 20], true),
            wp([bx - 4, gpuTopY + 6, boardFront + 24], true),
          ] : [
            wp([laneX, lowY + 2 + i * 3, options.roundFrontFanDrop ? dropZ : channelZ + 20], true),
            wp([bx - 8, lowY + 2 + i * 3, boardFront - 20], true),
            wp([bx - 8, headerEndY(head[1], i * 4), head[2] + 28], true),
          ]),
          head[1] > gpuTopY - 20 ? wp([bx - 4, gpuTopY + 4, head[2] + 18], true)
            : wp([bx - 8, headerEndY(head[1], i * 4), head[2]], true),
        ],
        supports: [
          clip(laneX, Math.max(dropY, fy - fr - 70), middleZ),
          ...(i === 0 ? [clip(laneX, dropY, channelZ + 20),
            velcro(laneX, lowY + 16, channelZ + 20)] : []),
        ],
        connectors: [
          { posMm: [fx + fr, Math.max(fy - fr + 12, lowY + 10), fz - 14], sizeMm: [10, 8, 10], dirMm: [1, -0.4, -0.4], latch: false },
          ...(i === 0 ? [{ posMm: [head[0] - 3, headerEndY(head[1], 4), head[2]], sizeMm: [10, 12, 15], dirMm: [-1, 0.3, 0], latch: false }] : []),
        ],
      });
    });
    // NS019 ciclo99: banco inferior Vista: cada ventilador sale por
    // su esquina del lado de la bandeja, corre sobre el suelo junto
    // a la bandeja y entra en SYS_FAN inferior bajo la gráfica.
    const bottomFans = fanPlacements(model, L).filter(f => f.id.startsWith('case-bottom'));
    bottomFans.forEach((fan, i) => {
      const [fx, , fz] = fan.centerMm, fr = fan.radiusMm * 1.08;
      const head = headers.sysFanBottom, laneY = 30 + i * 2; // ciclo100: carril pegado al marco del banco (antes flotaba a 36-42 y serpenteaba sobre los rotores)
      add({
        id: 'fan-bottom-' + i, label: 'Ventilador inferior', radiusMm: 2,
        material: i % 2 ? 'accent' : 'cable', sagMm: 0,
        waypoints: [
          wp([fx + fr - 4, 29, fz + fr - 14]),
          wp([bx - 14, laneY, fz + fr + 6], true),
          wp([bx - 14, laneY, head[2] + 24], true),
          wp([bx - 8, headerEndY(head[1], i * 3), head[2] + 16], true),
          wp([bx - 8, headerEndY(head[1], i * 3), head[2]], true),
        ],
        supports: [velcro(bx - 14, laneY + 3, head[2] + 24)], // ciclo100: cada cable inferior sujeto, no solo el primero
        connectors: [
          { posMm: [fx + fr, 30, fz + fr - 12], sizeMm: [10, 8, 10], dirMm: [1, .3, .4], latch: false },
          ...(i === 0 ? [{ posMm: [head[0] - 3, headerEndY(head[1], 4), head[2]], sizeMm: [10, 12, 15], dirMm: [-1, 0.3, 0], latch: false }] : []),
        ],
      });
    });
  }

  if (mode === 'premium' && P.board && P.case) {
    // NS030 maratón: con radiador frontal alto (280 en genérica) el
    // I/O a H-21 nacía dentro de la esquina del radiador; el módulo
    // frontal real va en el borde superior, por encima de él.
    const io = frontAioFans.length
      ? [W * .28, H - 18, L.frontZMmm - 24]
      : [W * .28, H - 21, L.frontZMmm - 30];
    // NS013: omisiones premium Vista/Air. El I/O frontal de Vista nace
    // tras la bandeja (doble cámara): bajar por la cámara trasera y
    // cruzar solo por el pasacables, nunca atravesando la bandeja. La
    // carrera baja va apoyada (rest, sin caída sobre el cubrefuente) y
    // a una altura que también respeta el suelo sin cubrefuente
    // (Vista shroud=0: antes corría a y=7 dentro del suelo). El
    // extremo asienta en la cabecera real, no en el canal.
    const channelRoute = (id, label, radiusMm, header, endLift = 0, material = 'cable') => {
      const laneX = bx + (radiusMm > 3 ? 5 : 11);
      const low = header[1] < L.gpuSlotYMm - 40;
      const runY = Math.max(shroud + 7, 28, Math.min(header[1] + 16, L.gpuSlotYMm - 75));
      const grommet = grommets.length ? grommets.reduce((best, g) =>
        Math.abs(g.yMm - header[1]) < Math.abs(best.yMm - header[1]) ? g : best)
        : null;
      const behindTray = io[0] > trayX + 16 && grommet;
      const descentY = Math.min(H - 34,
        Math.max(header[1] + 54, grommets[1]?.yMm ?? header[1] + 54));
      // Nano (SFX frontal superior): bajar por delante de la fuente,
      // no por el canal que la atraviesa.
      const descentZ = L.psuMount === 'front-top'
        ? L.psuBoxMm.centerMm[2] - L.psuBoxMm.sizeMm[2] / 2 - 24
        // NS030 maratón: con radiador frontal la bajada a channelZ+24
        // cruzaba su esquina superior (genérica+AIO280: front-usb3 y
        // front-audio omitidos por 'radiator'); bajar por el corredor
        // tras los ventiladores del radiador.
        : frontAioFans.length ? frontCorridorZ : channelZ + 24;
      return add({
        id, label, radiusMm, material, sagMm: 3,
        waypoints: [
          wp(io),
          ...(behindTray ? [
            wp([Math.min(io[0] - 4, trayX + 34), H - 76, io[2] - 34], true),
            wp([Math.min(io[0] - 4, trayX + 34), grommet.yMm, channelZ], true),
            // Cruce de bandeja en diagonal suave por el pasacables
            // hasta la altura de la cabecera, sin codo corto en el canal.
            wp([laneX, header[1] + 30, channelZ], true),
          ] : [
            // NS030 maratón: con radiador frontal, salir del I/O en
            // horizontal sobre el radiador antes de bajar al canal;
            // la diagonal directa rozaba su esquina superior.
            ...(frontAioFans.length ? [wp([Math.min(laneX + 8, trayX - 14), io[1] - 7, io[2] - 18], true)] : []),
            wp([laneX, H - 26, descentZ], true),
            // Sin pasacables (Nano, SFX frontal) no hay grommet que leer.
            wp([laneX, descentY, descentZ], true),
          ]),
          ...(low ? [
            wp([laneX, runY + 11, frontCorridorZ], true),
            wp([header[0], runY, frontCorridorZ], true),
            wp([header[0], runY, header[2]], true),
            wp([header[0], header[1] + endLift, header[2]], true),
          ] : [
            // Cabecera de borde frontal: el enchufe entra desde el
            // frente (+z), no atravesando el PCB desde la bandeja. En
            // Nano el audio va tras la RAM: entra desde atrás (-z).
            ...(behindTray ? [] : [wp([laneX, header[1] + 22 + endLift, descentZ], true)]),
            ...(L.psuMount === 'front-top' && id === 'front-audio' ? [
              wp([bx - 32, header[1] + 22 + endLift, header[2]], true),
              wp([bx - 32, header[1] + endLift, header[2]], true),
            ] : id === 'front-usb3' ? [
              // Entrada frontal recta pegada a la cara de la placa,
              // por el lado de la bandeja de la gráfica y bajo la RAM.
              wp([bx - 10, header[1] + endLift, header[2] + 38], true),
              wp([bx - 10, header[1] + endLift, header[2]], true),
            ] : [
              wp([bx - 16, header[1] + endLift, header[2] + 34], true),
              wp([bx - 16, header[1] + endLift, header[2]], true),
            ]),
          ]),
        ],
        supports: [clip(laneX, Math.min(H - 40, header[1] + 54), frontCorridorZ),
          velcro(laneX, header[1] + 24 + endLift, frontCorridorZ)],
        connectors: [
          { posMm: [io[0], io[1] + 4, io[2]], sizeMm: [34, 9, 18], dirMm: [0, -1, 0], latch: false },
          { posMm: low ? [header[0] - 4, header[1] + endLift, header[2]]
              : [bx - (L.psuMount === 'front-top' && id === 'front-audio' ? 32 : 16),
                  header[1] + endLift, header[2] - 4],
            sizeMm: [12, 14, 24], dirMm: low ? [-1, 0, 0] : [0, 0, -1], latch: true },
        ],
      });
    };
    // Cinta plana USB3: radio de tubo 2,6 (sección 18×5), no un mazo redondo.
    channelRoute('front-usb3', 'USB frontal', 2.6, headers.usb3, 6);
    channelRoute('front-audio', 'Audio frontal HD', 1.8, headers.audio, 0, 'accent');
    const argbFans = (P.case?.rgb || P.cooler?.rgb) ? fanPlacements(model, L).filter(f => f.id.startsWith('case-front') || f.id.startsWith('aio-')) : [];
    if (argbFans.length) {
      const fan = argbFans.at(-1);
      add({
        id: 'argb-chain', label: 'ARGB ventiladores', radiusMm: 1.6, material: 'accent', sagMm: 4,
        waypoints: [
          wp([fan.centerMm[0] + fan.radiusMm, fan.centerMm[1] - fan.radiusMm * .7, fan.centerMm[2] - 18]),
          wp([channelX + 7, Math.min(H - 34, Math.max(headers.argb[1] + 70, fan.centerMm[1] - fan.radiusMm - 18)), frontCorridorZ]),
          ...(headers.argb[1] < L.gpuSlotYMm - 40 ? [
            wp([channelX + 9, Math.max(shroud + 25, 34, headers.argb[1] + 9), frontCorridorZ], true),
            wp([headers.argb[0], Math.max(shroud + 25, 34, headers.argb[1] + 9), frontCorridorZ], true),
            wp([headers.argb[0], Math.max(shroud + 25, 34, headers.argb[1] + 9), headers.argb[2]], true),
            wp([headers.argb[0], headers.argb[1], headers.argb[2]], true),
          ] : [
            wp([headers.argb[0] + 9, headers.argb[1], headers.argb[2]], true),
            wp([headers.argb[0], headers.argb[1], headers.argb[2]], true),
          ]),
        ],
        supports: [velcro(channelX + 7, headers.argb[1] + 28, frontCorridorZ)],
        connectors: [
          { posMm: [fan.centerMm[0] + fan.radiusMm + 4, fan.centerMm[1] - fan.radiusMm * .7, fan.centerMm[2] - 18], sizeMm: [10, 8, 12], dirMm: [1, -.4, -.4], latch: false },
          { posMm: [headers.argb[0] - 4, headers.argb[1], headers.argb[2]], sizeMm: [10, 10, 16], dirMm: [-1, 0, 0], latch: false },
        ],
      });
    }
    if (P.cooler?.kind === 'aio') add({
      id: 'aio-control-usb', label: 'Control AIO USB', radiusMm: 1.8, material: 'accent', sagMm: 5,
      waypoints: [
        wp([bx - 42, L.cpu.yMm + 34, L.cpu.zMm + 12]),
        wp([bx - 44, L.cpu.yMm + 105, L.cpu.zMm + 12], true),
        wp([bx - 44, L.cpu.yMm + 105, L.cpu.zMm + 72], true),
        wp([bx - 44, L.cpu.yMm + 105, Math.min(L.cpu.zMm + 188, frontCorridorZ)], true),
        wp([channelX + 7, L.cpu.yMm + 105, frontCorridorZ], true),
        ...(headers.usb2[1] < L.gpuSlotYMm - 40 ? [
          wp([channelX + 9, Math.max(shroud + 15, 30, headers.usb2[1] + 4), frontCorridorZ], true),
          wp([headers.usb2[0], Math.max(shroud + 15, 30, headers.usb2[1] + 4), frontCorridorZ], true),
          wp([headers.usb2[0], Math.max(shroud + 15, 30, headers.usb2[1] + 4), headers.usb2[2]], true),
          wp([headers.usb2[0], headers.usb2[1], headers.usb2[2]], true),
        ] : [
          wp([headers.usb2[0], headers.usb2[1] + 26, headers.usb2[2]], true),
          wp([headers.usb2[0], headers.usb2[1], headers.usb2[2]], true),
        ]),
      ],
      supports: [clip(channelX + 7, L.cpu.yMm + 60, frontCorridorZ)],
      connectors: [
        { posMm: [bx - 42, L.cpu.yMm + 34, L.cpu.zMm + 12], sizeMm: [12, 10, 14], dirMm: [-.5, .5, .5], latch: false },
        { posMm: [headers.usb2[0] - 4, headers.usb2[1], headers.usb2[2]], sizeMm: [10, 10, 18], dirMm: [-1, 0, 0], latch: false },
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
        id: 'aio-fans', label: 'Ventiladores AIO', radiusMm: 2.2, material: 'accent', sagMm: 2,
        // NS030 diag7: la ruta superior anterior subia a sysFanTop+68
        // y volvia sobre si misma (horquilla con bend 3-9 mm < 10 en
        // 24 issues, bucle fino visible sobre el radiador). Ahora baja
        // en diagonal continua pegada al borde del radiador hasta el
        // canal, sin pico ni retorno.
        waypoints: top ? [
          wp(start),
          wp([channelX - 16, start[1] + 6, start[2] - 34]),
          wp([headers.sysFanTop[0] - 6, headers.sysFanTop[1] + 40, headers.sysFanTop[2] + 52]),
          wp([headers.sysFanTop[0] - 6, headers.sysFanTop[1] + 8, headers.sysFanTop[2] + 24], true),
          wp([headers.sysFanTop[0] - 6, headers.sysFanTop[1] + 8, headers.sysFanTop[2] + 4], true),
        ] : [
          // NS018: mazo por el canal del lado de la bandeja, por
          // detrás de los ventiladores del radiador; cruzar en
          // diagonal a channelX-16 atravesaba el ventilador superior.
          wp(start),
          wp([trayX - 6, start[1] + 5, frontCorridorZ], true),
          wp([trayX - 6, headers.sysFanTop[1] + 34, frontCorridorZ], true),
          wp([headers.sysFanTop[0] - 6, headers.sysFanTop[1] + 12, headers.sysFanTop[2] + 28], true),
          wp([headers.sysFanTop[0] - 6, headers.sysFanTop[1] + 8, headers.sysFanTop[2] + 4], true),
        ],
        supports: top ? [
          clip(channelX - 16, Math.min(H - 58, start[1] + 4), channelZ + 4),
          velcro(channelX - 16, headers.sysFanTop[1] + 40, topZ - 40),
        ] : [clip(trayX - 6, start[1] + 5, frontCorridorZ),
          velcro(trayX - 6, headers.sysFanTop[1] + 34, frontCorridorZ)],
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
      // Sin hueco junto al cristal (Nano: torre más alta que el límite
      // del chasis), el cable rodea por el lado de la placa, bajo la
      // torre y sobre la gráfica, hasta CPU_FAN.
      const boardSide = rearTowerFan && fx - fr - 14 < -W / 2 + 18;
      add({
        id: 'cooler-fan', label: 'Ventilador CPU a CPU_FAN', radiusMm: 2, material: 'cable', sagMm: 3,
        waypoints: fan.id === 'cooler-low' ? [
          // ciclo106: sale por la cara exterior del ventilador
          // down-draft, sube a la izquierda del bloque y entra en
          // CPU_FAN del borde superior sin cruzar el disipador.
          // NS029 04:40 (Nano): el conector nacia 20 mm hacia el
          // cristal de la cara del marco, colgando bajo el
          // ventilador. Nace en el borde inferior-trasero del marco.
          wp([fx - 9, fy - fr - 4, fz - fr * .55]),
          wp([fx - fr - 14, fy - fr - 2, fz - 20], true),
          wp([fx - fr - 12, fy + fr + 22, fz - 14], true),
          wp([bx - 30, headers.cpuFan[1] + 18, headers.cpuFan[2] - 2], true), // delante del ventilador trasero
          wp([headers.cpuFan[0] - 12, headers.cpuFan[1] + 8, headers.cpuFan[2] - 4], true),
          wp([headers.cpuFan[0] - 6, headers.cpuFan[1] + 3, headers.cpuFan[2]], true),
        ] : boardSide ? [
          wp([fx + fr - 2, fy - fr + 14, fz + 10]),
          wp([bx - 12, gpuTopY + 10, fz + 10], true),
          wp([bx - 12, headers.cpuFan[1] + 8, fz + 10], true),
          wp([headers.cpuFan[0] - 6, headers.cpuFan[1] + 6, headers.cpuFan[2]], true),
          wp([headers.cpuFan[0] - 6, headers.cpuFan[1] + 3, headers.cpuFan[2]], true),
        ] : rearTowerFan ? [
          // Sale por la esquina inferior del marco, rodea la torre por el
          // lateral del cristal con clips y entra en CPU_FAN por arriba,
          // sin cruzar aletas ni RAM.
          wp([fx - fr - 6, fy - fr + 12, fz + 16]),
          wp([fx - fr - 14, fy - fr + 6, fan.towerZMmm - 30], true),
          wp([fx - fr - 14, fy + fr + 38, fan.towerZMmm - 34], true),
          wp([bx - 12, fy + fr + 38, Math.min(headers.cpuFan[2] - 34, L.cpu.zMm - 23)], true),
          wp([bx - 12, headers.cpuFan[1] - 2, Math.min(headers.cpuFan[2] - 34, L.cpu.zMm - 23)], true),
          wp([headers.cpuFan[0] - 6, headers.cpuFan[1] + 6, headers.cpuFan[2]], true),
          wp([headers.cpuFan[0] - 6, headers.cpuFan[1] + 3, headers.cpuFan[2]], true),
        ] : [
          // NS029 04:40 (Core/Air): el cable nacia frente a la cara
          // del marco y el conector colgaba en el aire frente a
          // placa/RAM. Nace en el borde inferior de la cara del
          // marco, corre pegado a la placa tras la RAM y sube a
          // CPU_FAN entrando desde el cristal.
          wp([fx + fr * .4, fy - fr - 11, fz + 15]),
          wp([bx - 22, fy - fr - 9, fz + 16], true),
          wp([bx - 22, headers.cpuFan[1] - 6, headers.cpuFan[2] - 10], true),
          wp([headers.cpuFan[0] - 7, headers.cpuFan[1] + 3, headers.cpuFan[2]], true),
        ],
        supports: fan.id === 'cooler-low'
          ? [clip(fx - fr - 12, fy + fr + 22, fz - 14)]
          : boardSide
          ? [clip(bx - 12, gpuTopY + 10, fz + 10), clip(bx - 12, headers.cpuFan[1] + 8, fz + 10)]
          : rearTowerFan
          ? [clip(fx - fr - 14, fy, fan.towerZMmm - 32), clip(bx - 40, fy + fr + 20, fan.towerZMmm - 34)]
          : [clip(bx - 34, fy - fr, Math.min(fz + 46, L.ramSlotsZMmm - 24))],
        connectors: [
          fan.id === 'cooler-low'
            ? { posMm: [fx - 9, fy - fr - 1, fz - fr * .55], sizeMm: [10, 8, 10], dirMm: [-0.4, -0.6, -0.3], latch: false }
            : boardSide
            ? { posMm: [fx + fr, fy - fr + 12, fz + 10], sizeMm: [10, 8, 10], dirMm: [0.7, -0.5, 0.3], latch: false }
            : rearTowerFan
            ? { posMm: [fx - fr - 4, fy - fr + 12, fz + 14], sizeMm: [10, 8, 10], dirMm: [-0.7, -0.5, 0.3], latch: false }
            : { posMm: [fx + fr * .4, fy - fr - 1, fz + 14], sizeMm: [10, 8, 10], dirMm: [0.5, -0.6, 0.3], latch: false },
          { posMm: [headers.cpuFan[0] - 3, headers.cpuFan[1] + 2, headers.cpuFan[2]], sizeMm: [10, 11, 15], dirMm: [-0.5, 0.4, -0.4], latch: false },
        ],
      });
    }
  }
  if (cooler?.kind === 'aio') {
    /* Mangueras NS018: salen/entran por hosePortsFor (procedural =
     * convención GLB; renderizado si el GLB lo aporta), con tangente
     * de salida en bomba (+Z) y radiador (-Y superior / -Z frontal) y
     * corredor que no cruza DIMM: bucle frontal hacia el cristal,
     * subida tras la RAM (superior) o avance lateral sobre la GPU
     * (frontal). Antes: Vista cruzaba RAM-0 y Max/Air terminaban a
     * 358/53-116 mm de los racores reales. Filete al minBend de la
     * manguera (30 mm) sin relajar validadores. */
    const ports = hosePortsFor(model, L, options.renderedPorts?.cooler ?? null);
    if (ports) for (let i = 0; i < 2; i++) {
      const a = ports.pump[i], b = ports.radiator[i];
      add({ id: 'hose-' + i, label: 'Circuito AIO', radiusMm: 5, // NS019c15: Ø10 goma, no tubo Ø10,8 mallado sobre RAM
        material: 'cable', style: 'rubber-hose', sagMm: 0,
        waypoints: [wp(a, true), wp(b, true)],
        pointsMm: hoseCurvePoints(ports, i, { ramHeightMm: P.ram?.dims.heightMm ?? 0,
          radiatorClass: P.cooler?.radiatorClass }),
        fittings: [a, b], supports: [], connectors: [],
        hosePortsSource: ports.source });
    }
  }
  return routes;
}

// El techo y el faldón se construyen y se validan con las mismas piezas.
// Cada corte deja aire de verdad, también por debajo de la cubierta.
export function shroudPanels(model, L) {
  if (!L.hasShroud) return [];   // Vista/Nano: doble cámara / SFX, sin losa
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

export function cableObstacles(model, L, renderedPorts = null) {
  const P = model.parts, { widthMm: W, heightMm: H, depthMm: D } = L.shell;
  const solids = fanObstacleBoxes(model, L, renderedPorts).filter(b => b.id !== 'psu-shroud' && (P.case || b.owner !== 'case'));
  const box = (id, center, size) => solids.push({ id,
    minMm: center.map((v, i) => v - size[i] / 2), maxMm: center.map((v, i) => v + size[i] / 2) });
  if (P.case) {
    for (const panel of shroudPanels(model, L)) solids.push({ ...panel, id: 'shroud' });
    box('floor', [0, 9, 0], [W, 18, D]);
    // Bandeja real en trayXMm (la que se dibuja), con huecos solo en
    // los pasacables: cruzarla fuera de un grommet es colisión.
    let cells = [[0, H, -D / 2, D / 2]];
    for (const g of cableGrommets(model, L)) {
      cells = cells.flatMap(([y0, y1, z0, z1]) => {
        const a = clampMm(g.yMm - 34, y0, y1), b = clampMm(g.yMm + 34, y0, y1);
        const c = clampMm(g.zMm - 19, z0, z1), d = clampMm(g.zMm + 19, z0, z1);
        if (a >= b || c >= d) return [[y0, y1, z0, z1]];
        return [[y0, a, z0, z1], [b, y1, z0, z1], [a, b, z0, c], [a, b, d, z1]]
          .filter(([u, v, w2, t]) => v > u && t > w2);
      });
    }
    for (const [y0, y1, z0, z1] of cells)
      solids.push({ id: 'tray', minMm: [L.trayXMm, y0, z0], maxMm: [L.trayXMm + 12, y1, z1] });
    if (P.case.driveBays35 > 0) box('bay', [-W * .1, 56, D / 2 - 110], [108, 74, 146]);
  }
  const fans = fanPlacements(model, L).filter(f => P[f.owner]);
  for (const fan of fans) solids.push({ ...fan, id: 'fan:' + fan.id });
  if (P.psu) box('psu', L.psuBoxMm.centerMm, L.psuBoxMm.sizeMm);
  const rad = fans.find(f => f.radiator)?.radiator;
  const cooler = P.cooler, { xMm: x, yMm: y, zMm: z } = L.cpu;
  if (rad) {
    const w = cooler.dims.widthMm ?? 120, t = (cooler.dims.thicknessMm ?? 27) + 6;
    const len = cooler.dims.lengthMm ?? cooler.radiatorClass + 32;
    box('radiator', rad.centerMm, rad.horizontal ? [w, t, len] : [w, len, t]);
    box('pump', [x - 38, y, z], [60, 76, 76]);
  } else if (cooler?.kind === 'aio') {
    // Sin banco: bomba fantasma translúcida (prueba visual), no un
    // sólido que los cables deban esquivar.
  } else if (cooler) {
    const tower = fans.find(f => f.finDepthMm), h = cooler.dims.heightMm ?? 155;
    if (tower) box('tower', [x - h / 2 - 8, y + 8, tower.towerZMmm],
      [h * .86, tower.finHeightMm + 18, tower.finDepthMm + 8]);
    else box('sink', [x - h / 2, y, z], [h, 104, 104]);
  }
  if (P.ssd?.kind?.startsWith('sata')) {
    const d = P.ssd.dims;
    box('drive', [0, (L.hasShroud ? L.shroudTopMm + 16 : 24) + (d.thicknessMm ?? 7) / 2, L.frontZMmm - 96],
      [d.widthMm ?? 70, d.thicknessMm ?? 7, d.lengthMm ?? 100]);
  }
  return solids;
}

// Filete circular de esquinas con el radio mínimo del tipo de cable
// (CABLE_SPECS): cada codo se sustituye por un arco tangente de ese
// radio (con margen por el remuestreo del validador), recortado por
// la distancia a codos vecinos y por el tramo recto tras el conector.
// Cada punto resultante es un anillo exacto de la malla guiada.
function roundPath(points, radiusMm = 10, clearanceMm = 8) {
  const pts = points.filter((p, i) => i === 0 ||
    Math.hypot(...p.map((v, k) => v - points[i - 1][k])) > .01);
  if (pts.length < 3) return pts;
  const arcLen = [0];
  for (let i = 1; i < pts.length; i++)
    arcLen.push(arcLen[i - 1] + Math.hypot(...pts[i].map((v, k) => v - pts[i - 1][k])));
  const total = arcLen.at(-1);
  const corners = [];
  for (let i = 1; i < pts.length - 1; i++) {
    const u = vUnit(vSub(pts[i - 1], pts[i])), v = vUnit(vSub(pts[i + 1], pts[i]));
    const cos = Math.max(-1, Math.min(1, u[0] * v[0] + u[1] * v[1] + u[2] * v[2]));
    const deflection = Math.PI - Math.acos(cos);
    if (deflection < .16) continue;
    corners.push({ i, u, v, deflection, s: arcLen[i] });
  }
  if (!corners.length) return pts;
  const R = radiusMm * 1.42; // NS017: margen tras remuestreo validador
  corners.forEach((c, k) => {
    const prevS = k ? corners[k - 1].s : 0, nextS = k < corners.length - 1 ? corners[k + 1].s : total;
    let trim = R * Math.tan(c.deflection / 2);
    trim = Math.min(trim, (c.s - prevS) * .49, (nextS - c.s) * .49);
    // No comerse el tramo recto de salida del conector.
    if (c.s > clearanceMm) trim = Math.min(trim, c.s - clearanceMm + R * .4);
    if (total - c.s > clearanceMm) trim = Math.min(trim, total - c.s - clearanceMm + R * .4);
    c.trim = Math.max(0, trim);
    c.s0 = c.s - c.trim; c.s1 = c.s + c.trim;
    const effR = c.trim / Math.tan(c.deflection / 2);
    const p = pts[c.i];
    const a = p.map((val, j) => val + c.u[j] * c.trim);
    const b = p.map((val, j) => val + c.v[j] * c.trim);
    const bis = vUnit([c.u[0] + c.v[0], c.u[1] + c.v[1], c.u[2] + c.v[2]]);
    const center = p.map((val, j) => val + bis[j] * effR / Math.cos(c.deflection / 2));
    const steps = Math.max(3, Math.ceil(c.deflection / .3));
    c.arc = Array.from({ length: steps + 1 }, (_, t) => {
      const f = t / steps;
      // Slerp entre los radios centro->a y centro->b.
      const ra = vSub(a, center), rb = vSub(b, center);
      const sin = Math.sin(c.deflection) || 1;
      const wa = Math.sin((1 - f) * c.deflection) / sin, wb = Math.sin(f * c.deflection) / sin;
      return center.map((val, j) => val + ra[j] * wa + rb[j] * wb);
    });
  });
  const out = [];
  let ci = 0;
  for (let i = 0; i < pts.length; i++) {
    while (ci < corners.length && arcLen[i] > corners[ci].s1) ci++;
    const c = corners[ci];
    if (c && arcLen[i] >= c.s0 && arcLen[i] <= c.s1) {
      if (!c.inserted) { c.inserted = true; out.push(...c.arc); }
      continue;
    }
    out.push(pts[i]);
  }
  if (Math.hypot(...out.at(-1).map((v, k) => v - pts.at(-1)[k])) > .01) out.push(pts.at(-1));
  return out;
}

/* Cajas terminales de un extremo: conectores del mazo (los hilos
 * secundarios comparten el conector dibujado) y racores, cercanos a
 * ese extremo. Es el único volumen exento de colisión. */
function terminalBoxes(route, bundleConnectors, endPoint, budgetMm) {
  const boxes = [...(bundleConnectors ?? route.connectors ?? []),
    ...(route.fittings ?? []).map(posMm => ({ posMm, sizeMm: [18, 18, 18] }))];
  return boxes.filter(c => Math.hypot(...[0, 1, 2].map(k =>
    Math.max(Math.abs(endPoint[k] - c.posMm[k]) - c.sizeMm[k] / 2, 0))) <= budgetMm);
}
// +3 mm de bota/salida del terminal sobre la caja del conector; el
// volumen sigue siendo el del conector, no el del sólido anfitrión.
const inTerminalBox = (point, boxes, radiusMm) => boxes.some(c =>
  [0, 1, 2].every(k => Math.abs(point[k] - c.posMm[k]) <= c.sizeMm[k] / 2 + radiusMm + 3));

export function cableConflict(route, solids, bundleConnectors = null) {
  const pts = route.pointsMm, r = cableCollisionRadiusMm(route);
  if (!(r > 0 && Number.isFinite(r)) || !Array.isArray(pts) || pts.length < 2 ||
      pts.some(p => p.length !== 3 || !p.every(Number.isFinite))) return 'invalid';
  // Auditoría NS007: antes hostStart/hostEnd eximían todo el sólido
  // anfitrión (fuente, marco de ventilador, conector GPU) durante
  // connectorClearanceMm+18/+12 de arco (53 mm en 12V-2x6). Ahora la
  // exención exige a la vez presupuesto de arco terminal fijo y que
  // el tramo en contacto esté dentro de la caja del conector de ese
  // extremo; fuera de ese volumen, el anfitrión colisiona como todo.
  const arcFromStart = [0], arcFromEnd = new Array(pts.length).fill(0);
  for (let i = 1; i < pts.length; i++)
    arcFromStart[i] = arcFromStart[i - 1] + vLen(vSub(pts[i], pts[i - 1]));
  for (let i = pts.length - 2; i >= 0; i--)
    arcFromEnd[i] = arcFromEnd[i + 1] + vLen(vSub(pts[i + 1], pts[i]));
  const startBoxes = terminalBoxes(route, bundleConnectors, pts[0], TERMINAL_EXEMPT_MM.start);
  const endBoxes = terminalBoxes(route, bundleConnectors, pts.at(-1), TERMINAL_EXEMPT_MM.end);
  for (const solid of solids) {
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], hit = segmentContact(a, b, r, solid);
      if (!hit) continue;
      const segLen = vLen(vSub(b, a));
      const hitPoints = hit.map(t => a.map((v, k) => v + (b[k] - v) * t));
      const exemptStart = hit.every(t => arcFromStart[i - 1] + t * segLen <= TERMINAL_EXEMPT_MM.start) &&
        hitPoints.every(point => inTerminalBox(point, startBoxes, r));
      const exemptEnd = hit.every(t => arcFromEnd[i] + (1 - t) * segLen <= TERMINAL_EXEMPT_MM.end) &&
        hitPoints.every(point => inTerminalBox(point, endBoxes, r));
      if (!exemptStart && !exemptEnd) return solid.id;
    }
  }
  return null;
}

export function cableRoutes(model, L, options = {}) {
  return planCables(model, L, options).routes;
}

// Distancia mínima entre dos segmentos finitos, para evitar que una
// alternativa EPS aceptada contra sólidos atraviese otro cable visible.
function segmentDistanceMm(p0, p1, q0, q1) {
  const u = vSub(p1, p0), v = vSub(q1, q0), w = vSub(p0, q0);
  const dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);
  const a = dot(u, u), b = dot(u, v), c = dot(v, v), d = dot(u, w), e = dot(v, w);
  if (a < 1e-12 && c < 1e-12) return vLen(w);
  if (a < 1e-12) return vLen(vSub(w, v.map(x => x * clampMm(e / c, 0, 1))));
  if (c < 1e-12) return vLen(w.map((x, i) => x + u[i] * clampMm(-d / a, 0, 1)));
  const den = a * c - b * b;
  let s = den > 1e-12 ? clampMm((b * e - c * d) / den, 0, 1) : 0;
  let t = clampMm((b * s + e) / c, 0, 1);
  s = clampMm((b * t - d) / a, 0, 1);
  t = clampMm((b * s + e) / c, 0, 1);
  return vLen(w.map((x, i) => x + s * u[i] - t * v[i]));
}
export function cablePathsTouch(a, b) {
  const clearance = cableCollisionRadiusMm(a) + cableCollisionRadiusMm(b);
  for (let i = 1; i < a.pointsMm.length; i++) {
    const start = a.pointsMm[i - 1], end = a.pointsMm[i];
    const bounds = { minMm: start.map((v, k) => Math.min(v, end[k])),
      maxMm: start.map((v, k) => Math.max(v, end[k])) };
    for (let j = 1; j < b.pointsMm.length; j++) {
      const from = b.pointsMm[j - 1], to = b.pointsMm[j];
      if (segmentContact(from, to, clearance, bounds) &&
          segmentDistanceMm(start, end, from, to) < clearance) return true;
    }
  }
  return false;
}

export function planCables(model, L = layoutFor(model), { mode = 'standard', renderedPorts = null } = {}) {
  // Dimensiones antes que cableado: un montaje incompatible no se
  // cablea como si cupiera; las rutas dependientes se omiten con la
  // incompatibilidad documentada y el resto sigue su curso.
  const incompatibilities = validateBuildDimensions(model, L).issues;
  const blockedBy = groupId => incompatibilities.find(issue =>
    issue.routes.some(prefix => prefix === '*' || groupId.startsWith(prefix)));
  const solids = cableObstacles(model, L, renderedPorts);
  const routes = [], omitted = [], groups = new Map();
  for (const route of cableCandidates(model, L, mode, { renderedPorts })) {
    const group = route.id.replace(/^(hose|atx24|gpu-power-\d+|front-panel|fan-front|fan-bottom)-\d+$/, '$1');
    if (!groups.has(group)) groups.set(group, []);
    groups.get(group).push(route);
  }
  for (const [id, bundle] of groups) {
    const blocked = blockedBy(id);
    const bundleConnectors = bundle.flatMap(route => route.connectors ?? []);
    let detail = null;
    let reason = blocked ? 'dimension:' + blocked.kind
      : !model.parts.case && !['aio-pump','cooler-fan','hose'].includes(id) ? 'case'
      : bundle.map(route => cableConflict(route, solids, bundleConnectors)).find(Boolean);
    // Probar primero la salida centrada. Si su diagonal comparte espacio
    // con otro mazo, usar el borde interior del mismo pasacables y cruzar
    // perpendicularmente por el cubrefuente.
    if (id === 'eps' && reason === 'shroud') {
      for (const candidate of [{ epsCentered: true }, { epsShroudLane: true }]) {
        const alternative = cableCandidates(model, L, mode, { renderedPorts, ...candidate })
          .find(route => route.id === 'eps');
        if (!alternative || cableConflict(alternative, solids, alternative.connectors) ||
            (candidate.epsShroudLane && validateCableRoutes(model, L, [alternative], { renderedPorts }).length))
          continue;
        let crossed = null;
        for (const [otherId, other] of groups) {
          if (otherId === id || blockedBy(otherId)) continue;
          const connectors = other.flatMap(r => r.connectors ?? []);
          if (other.some(r => cableConflict(r, solids, connectors))) continue;
          crossed = other.find(r => cablePathsTouch(alternative, r));
          if (crossed) break;
        }
        if (crossed) {
          reason = 'cable:' + crossed.id;
          detail = 'La ruta cruza otro cable del montaje';
        }
        else {
          bundle.splice(0, bundle.length, alternative);
          reason = null;
          break;
        }
      }
    }
    if (reason) omitted.push(blocked
      ? { id, reason, detail: blocked.detail } : detail ? { id, reason, detail } : { id, reason });
    else routes.push(...bundle);
  }
  // En doble cámara se pueden usar carriles distintos dentro del mismo
  // pasacables. El mazo inferior solo sustituye al original completo si
  // todos sus conductores tienen espacio, incluidas las otras rutas.
  const gpuGroups = [...groups.keys()].filter(id => id.startsWith('gpu-power-'));
  const obstructedGpu = omitted.filter(o => gpuGroups.includes(o.id));
  if (L.psuMount === 'rear-chamber' && L.psuBoxMm.sizeMm[0] >= 84 &&
      model.parts.psu?.modular && model.parts.psu.modular !== 'no modular' &&
      gpuGroups.length === 2 && obstructedGpu.length &&
      obstructedGpu.every(o => o.reason === 'gpu-body')) {
    const alternatives = cableCandidates(model, L, mode, { renderedPorts, rearGpuLowerLane: true });
    const bundles = gpuGroups.map(id => alternatives.filter(r => r.id.startsWith(id + '-')));
    const gpuRoutes = bundles.flat();
    const otherRoutes = routes.filter(r => !r.id.startsWith('gpu-power-'));
    const clear = bundles.every((bundle, i) => bundle.length === groups.get(gpuGroups[i]).length &&
      bundle.every(route => !cableConflict(route, solids, bundle.flatMap(r => r.connectors)) &&
        otherRoutes.every(other => !cablePathsTouch(route, other)) &&
        (i === 0 || bundles[0].every(other => !cablePathsTouch(route, other)))));
    if (clear && !validateCableRoutes(model, L, gpuRoutes, { renderedPorts }).length) {
      const byId = new Map([...otherRoutes, ...gpuRoutes].map(r => [r.id, r]));
      routes.length = 0;
      for (const bundle of groups.values())
        for (const route of bundle)
          if (byId.has(route.id)) routes.push(byId.get(route.id));
      for (const omission of obstructedGpu) omitted.splice(omitted.indexOf(omission), 1);
    }
  }
  const canReplace = (original, candidates, preserveExistingContacts = false) =>
    original.length === candidates.length && candidates.every((route, i) =>
    original[i].id === route.id && !cableConflict(route, solids) &&
    candidates.slice(0, i).every((other, j) => !cablePathsTouch(route, other) ||
      (preserveExistingContacts && cablePathsTouch(original[i], original[j]))) &&
    routes.every(other => original.includes(other) || !cablePathsTouch(route, other) ||
      (preserveExistingContacts && cablePathsTouch(original[i], other)))) &&
    !validateCableRoutes(model, L, candidates, { renderedPorts }).length;
  const eps = routes.find(r => r.id === 'eps');
  if (eps && validateCableRoutes(model, L, [eps], { renderedPorts }).some(issue => issue.kind === 'bend')) {
    const alternative = cableCandidates(model, L, mode, { renderedPorts, epsRoundTop: true })
      .find(route => route.id === 'eps');
    if (alternative && canReplace([eps], [alternative], true))
      routes[routes.indexOf(eps)] = alternative;
  }
  const frontFans = routes.filter(r => r.id.startsWith('fan-front-'));
  if (frontFans.length > 1 &&
      validateCableRoutes(model, L, frontFans, { renderedPorts }).some(issue => issue.kind === 'bend')) {
    // Los pasos de descenso invertían Z en poco espacio. Alinear el
    // descenso con su pie redondea el giro sin desplazar los terminales.
    const alternatives = cableCandidates(model, L, mode, { renderedPorts, roundFrontFanDrop: true })
      .filter(route => frontFans.some(fan => fan.id === route.id));
    if (canReplace(frontFans, alternatives, true))
      alternatives.forEach((route, i) => { routes[routes.indexOf(frontFans[i])] = route; });
  }
  const hoses = routes.filter(r => r.id.startsWith('hose-'));
  if (hoses.length === 2 && L.aioMount === 'top') {
    const ports = hosePortsFor(model, L, renderedPorts?.cooler);
    const rearReach = ports && ports.pump.every((p, i) => p[2] - ports.radiator[i][2] > 60);
    if (rearReach && validateCableRoutes(model, L, hoses, { renderedPorts }).some(issue => issue.kind === 'bend')) {
      for (const rearApproach of ['lateral', 'below']) {
        const alternatives = hoses.map((r, i) => ({ ...r, pointsMm: hoseCurvePoints(ports, i, {
          rearApproach, ramHeightMm: model.parts.ram?.dims.heightMm ?? 0,
        }) }));
        if (canReplace(hoses, alternatives)) {
          alternatives.forEach((route, i) => { routes[routes.indexOf(hoses[i])] = route; });
          break;
        }
      }
    }
  }
  return { routes, omitted, incompatibilities };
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
export function validateCableRoutes(model, L, routesOrOptions = {}, options = {}) {
  const routes = Array.isArray(routesOrOptions) ? routesOrOptions : cableRoutes(model, L, routesOrOptions);
  const issues = [];
  // Mismos sólidos que dibuja el visor y que usa cableConflict:
  // bandeja con pasacables, cubrefuente (si existe), fuente, torre.
  const validationOptions = Array.isArray(routesOrOptions) ? options : routesOrOptions;
  const obstacles = cableObstacles(model, L, validationOptions?.renderedPorts ?? null).filter(b => !b.id.startsWith('fan:'));
  const fans = fanPlacements(model, L);
  const slots = shroudSlots(model, L);
  const bundleOf = id => id.replace(/^(hose|atx24|gpu-power-\d+|front-panel|fan-front|fan-bottom)-\d+$/, '$1');
  for (const route of routes) {
    const pts = sampleCableCurve(route.pointsMm);
    const arcPos = [0];
    for (let i = 1; i < pts.length; i++)
      arcPos[i] = arcPos[i - 1] + Math.hypot(...pts[i].map((v, j) => v - pts[i - 1][j]));
    const totalArc = arcPos.at(-1);
    const clearance = route.connectorClearanceMm ?? 12;
    // Los hilos secundarios comparten el conector dibujado por el mazo.
    const bundleConnectors = routes.filter(r => bundleOf(r.id) === bundleOf(route.id))
      .flatMap(r => r.connectors);
    const connectors = [...bundleConnectors,
      ...(route.fittings ?? []).map(posMm => ({ posMm, sizeMm: [18, 18, 18] }))];
    const collisionR = cableCollisionRadiusMm(route);
    // Auditoría NS007: antes inConnector eximía cualquier punto del
    // recorrido dentro de cualquier conector del mazo (+3 mm) y
    // hostAt todo el sólido anfitrión durante clearance+18/+12.
    // Ahora solo exime el volumen terminal de ese extremo: caja del
    // conector (+3 de bota) y presupuesto de arco fijo, igual que
    // cableConflict. Un paso a mitad de ruta por un conector ajeno
    // o por la fuente/bomba ya no queda tapado.
    const startBoxes = terminalBoxes(route, bundleConnectors, pts[0], TERMINAL_EXEMPT_MM.start);
    const endBoxes = terminalBoxes(route, bundleConnectors, pts.at(-1), TERMINAL_EXEMPT_MM.end);
    const inTerminal = (p, i) =>
      (arcPos[i] <= TERMINAL_EXEMPT_MM.start && inTerminalBox(p, startBoxes, collisionR)) ||
      (totalArc - arcPos[i] <= TERMINAL_EXEMPT_MM.end && inTerminalBox(p, endBoxes, collisionR));
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      if (p[0] - collisionR <= -L.shell.widthMm / 2 + 6)
        issues.push({ route: route.id, kind: 'glass', detail: p.map(Math.round) });
      if (p[1] + collisionR >= L.shell.heightMm - 4)
        issues.push({ route: route.id, kind: 'top-panel', detail: p.map(Math.round) });
      if (i > 0 && L.hasShroud) {
        const q = pts[i - 1];
        if ((q[1] - L.shroudTopMm) * (p[1] - L.shroudTopMm) < 0) {
          const t = (L.shroudTopMm - q[1]) / (p[1] - q[1]);
          const x = q[0] + (p[0] - q[0]) * t, z = q[2] + (p[2] - q[2]) * t;
          if (!slots.some(s => Math.abs(x - s.centerXMm) <= s.sizeXMm / 2 &&
              Math.abs(z - s.centerZMmm) <= s.sizeZMmm / 2))
            issues.push({ route: route.id, kind: 'shroud', detail: [Math.round(x), Math.round(z)] });
        }
      }
      if (inTerminal(p, i)) continue;
      for (const b of obstacles) {
        if (distToBoxMm(p, b) < collisionR - .6) {
          issues.push({ route: route.id, kind: 'obstacle:' + b.id, detail: p.map(Math.round) });
          break;
        }
      }
      for (const fan of fans) {
        if (distToFanMm(p, fan) < collisionR - .6) {
          issues.push({ route: route.id, kind: 'fan:' + fan.id, detail: p.map(Math.round) });
          break;
        }
      }
    }
    // Extremos en conector: distancia a la carcasa del conector
    // (no a su centro), tolerancia <= 12 mm.
    for (const [end, p] of [['start', pts[0]], ['end', pts[pts.length - 1]]]) {
      const near = connectors.map(c => ({ c, d: distToBoxMm(p,
        { minMm: c.posMm.map((v, j) => v - c.sizeMm[j] / 2),
          maxMm: c.posMm.map((v, j) => v + c.sizeMm[j] / 2) }) }))
        .sort((a, b) => a.d - b.d)[0];
      if (!near || near.d > 12)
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
      if (d > 14) issues.push({ route: route.id, kind: 'support:' + sup.kind, detail: Math.round(d), at: sup.posMm.map(Math.round) });
    }
    // Curvatura por tipo (CABLE_SPECS): radio local en cada vértice
    // de la polilínea dibujada (longitud media de los segmentos
    // entre el cambio de dirección), fuera del tramo recto tras el
    // conector. El circunradio de triples remuestreados subestima el
    // radio en las transiciones recta-arco.
    const rp = [route.pointsMm[0]], rArc = [0];
    {
      const stepMm = Math.max(12, Math.min(20, (route.minBendMm ?? 10) * .8));
      let acc = 0, next = stepMm;
      for (let i = 1; i < route.pointsMm.length; i++) {
        const a = route.pointsMm[i - 1], b = route.pointsMm[i];
        const len = Math.hypot(...b.map((v, j) => v - a[j]));
        while (acc + len >= next && len > 0) {
          const t = (next - acc) / len;
          rp.push(a.map((v, j) => v + (b[j] - v) * t)); rArc.push(next);
          next += stepMm;
        }
        acc += len;
      }
      rp.push(route.pointsMm.at(-1)); rArc.push(acc);
    }
    for (let i = 1; i < rp.length - 1; i++) {
      if (rArc[i] < clearance || rArc.at(-1) - rArc[i] < clearance) continue;
      const a = rp[i].map((v, j) => v - rp[i - 1][j]);
      const b = rp[i + 1].map((v, j) => v - rp[i][j]);
      const la = Math.hypot(...a), lb = Math.hypot(...b);
      if (la < 1 || lb < 1) continue;
      const cos = Math.max(-1, Math.min(1,
        (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / (la * lb)));
      const angle = Math.acos(cos);
      if (angle > .02) {
        const bendR = ((la + lb) / 2) / angle;
        if (bendR < (route.minBendMm ?? 10))
          issues.push({ route: route.id, kind: 'bend', detail: Math.round(bendR), at: rp[i].map(Math.round) });
      }
    }
  }
  return issues;
}

// Omisiones honestas sobre planCables: nunca cables a conectores no
// documentados ni excedentes sobre lo que la fuente declara.
export function cablePlan(model, L = layoutFor(model), options = {}) {
  const plan = planCables(model, L, options);
  const incompatibilities = plan.incompatibilities ?? [];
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
  return { routes, omitted, incompatibilities };
}

// NS019 ciclo139 (auditoria rendimiento P0-2.3): firma anti-rebuild
// redundante. Solo entran los datos que cablePlan/makeCables consumen
// de verdad (geometria del layout completa, campos de pieza que mueven
// rutas/obstaculos/omisiones y opciones de dibujo); color, nombre,
// capacidad, vatios o velocidad RAM no reconstruyen el cableado. Los
// puertos renderizados se firman exactos y solo gpu/cooler, que son
// los unicos que cablePlan consume: redondearlos podria dejar un
// terminal desasentado por ahorrar un rebuild.
function canonicalCableValue(value) {
  if (Array.isArray(value)) return value.map(canonicalCableValue);
  if (value && typeof value === 'object')
    return Object.fromEntries(Object.keys(value).sort()
      .filter(key => value[key] !== undefined)
      .map(key => [key, canonicalCableValue(value[key])]));
  if (typeof value === 'number')
    return Object.is(value, -0) ? 0 : Number.isFinite(value) ? value : String(value);
  return value ?? null;
}
function stripPortSource(value) {
  if (Array.isArray(value)) return value.map(stripPortSource);
  if (value && typeof value === 'object')
    return Object.fromEntries(Object.entries(value)
      .filter(([key]) => key !== 'source')
      .map(([key, v]) => [key, stripPortSource(v)]));
  return value ?? null;
}
export function cableBuildSignature(model, L = layoutFor(model), options = {}) {
  const P = model?.parts ?? {};
  const pick = (part, keys) => part
    ? Object.fromEntries(keys.filter(key => part[key] !== undefined)
      .map(key => [key, part[key]])) : null;
  const { signature: _layoutSignature, ...layoutGeometry } = L ?? {};
  return JSON.stringify(canonicalCableValue({
    layout: layoutGeometry,
    parts: {
      case: pick(P.case, ['dims', 'forms', 'limits', 'radiatorMounts',
        'psuForms', 'driveBays35', 'driveBays25', 'enclosure', 'rgb']),
      board: pick(P.board, ['dims', 'form', 'dimmSlots', 'nvmeSlots',
        'sataPorts', 'hasWifi']),
      cpu: P.cpu ? { present: true } : null,
      ram: pick(P.ram, ['dims', 'moduleCount']),
      ssd: pick(P.ssd, ['dims', 'kind']),
      gpu: pick(P.gpu, ['dims', 'connector', 'powerConnectors',
        'fansIllustrative']),
      psu: pick(P.psu, ['dims', 'form', 'modular', 'pcie8Count',
        'connectors']),
      // ramMaxMm omite cooler-fan si la RAM lo supera; traits no
      // se consume en cablePlan y solo reducia skips.
      cooler: pick(P.cooler, ['dims', 'kind', 'radiatorClass', 'fans',
        'fanSizeMm', 'profile', 'ramMaxMm', 'rgb']),
    },
    detail: options.detail ?? 'alta',
    mode: options.mode ?? 'standard',
    connectionPoints: Boolean(options.connectionPoints),
    cableStyle: {
      color: options.cableStyle?.color ?? null,
      combs: options.cableStyle?.combs ?? null,
      ties: options.cableStyle?.ties ?? null,
    },
    isolateRouteId: options.isolateRouteId ?? null,
    // source (glb:<id>) es metadata, no geometria: LOD0/LOD1 con
    // anclas identicas no reconstruye.
    renderedPorts: {
      gpu: stripPortSource(options.renderedPorts?.gpu),
      cooler: stripPortSource(options.renderedPorts?.cooler),
    },
    lod: options.lod ?? null,
    commercial: Boolean(options.commercial),
  }));
}
