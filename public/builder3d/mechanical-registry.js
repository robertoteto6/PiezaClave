// NS024 · Registro mecánico central versionado (ABS-016).
//
// Fuente única para Blender, Three.js y compatibilidad: este módulo es
// la verdad; docs/builder3d/standards_mm.json es su exportación
// blenderStandardsMm() serializada (el test exige igualdad exacta).
//
// Clasificación por entrada (no confundir con la fidelidad A/B/C de
// asset-schema.js, que describe activos, no datos mecánicos; por eso
// no se importa: solo se sigue su convención de anclas posMm[3]):
//   A estandar-verificado · B fabricante · C estimacion | pendiente
// Toda la hornada ABS-016 está pendiente de verificación primaria:
// la clase dice el tipo de fuente declarada, no que ya la hayamos
// contrastado contra la norma o el datasheet original.
//
// Reglas duras (validateMechanicalRegistry las impone):
// - unidad siempre mm; conteos/roscas van dentro de value.
// - tolerancia solo si está documentada: toleranceMm null en caso
//   contrario. No inventar tolerancias de fabricación.
// - estimacion/pendiente => constraint:false. Nunca bloquean
//   compatibilidad ni fuerzan geometría; son referencia visual.
// - críticas: toleranceBudgetMm (presupuesto de asiento/alineación
//   al medir en Blender/Three, no tolerancia de fabricación) <= 1 mm,
//   y si hay toleranceMm documentada también debe ser <= 1 mm.
// - value null solo en entradas pendiente (vacío honesto).

export const MECHANICAL_REGISTRY_VERSION = '1.0.0';
export const MECHANICAL_REGISTRY_ID = 'piezaclave-mechanical-registry';
export const MECHANICAL_SOURCE =
  'ABS-016 Gemini 17/12/2026 pendiente verificación primaria';

export const MECHANICAL_CLASSES = Object.freeze({
  A: Object.freeze(['estandar-verificado']),
  B: Object.freeze(['fabricante']),
  C: Object.freeze(['estimacion', 'pendiente']),
});
export const EMPTY_KINDS = Object.freeze(
  ['hole', 'slot', 'io', 'mount', 'socket', 'port_g14']);

const VALIDATION_BY_CLASSIFICATION = Object.freeze({
  'estandar-verificado': 'pendiente-verificacion-primaria',
  'fabricante': 'pendiente-verificacion-primaria',
  'estimacion': 'estimacion-no-validada',
  'pendiente': 'pendiente-dato',
});

// Constructor interno: rellena los campos comunes para que cada
// entrada literal solo declare lo que la distingue.
function e({ id, cls, classification, value, applicability,
  exceptions = [], constraint, critical = false, toleranceMm = null,
  keepout = null, emptyKind = null, notes = null }) {
  return Object.freeze({
    id,
    class: cls,
    classification,
    unit: 'mm',
    value: value === null ? null : Object.freeze(value),
    toleranceMm,
    critical,
    toleranceBudgetMm: critical ? 1 : null,
    source: MECHANICAL_SOURCE,
    sourceVersion: 'ABS-016',
    validationState: VALIDATION_BY_CLASSIFICATION[classification],
    applicability,
    exceptions: Object.freeze([...exceptions]),
    constraint: constraint ?? (cls !== 'C'),
    keepout: keepout === null ? null : Object.freeze(keepout),
    emptyKind,
    notes,
  });
}

export const entries = Object.freeze([
  // ---- USB-C -------------------------------------------------------
  e({ id: 'usb-c.receptacle.shell', cls: 'A',
    classification: 'estandar-verificado', critical: true,
    value: { widthMm: 8.34, heightMm: 2.56, shellDepthMm: 6.20 },
    applicability: 'Receptáculo USB-C genérico, boca y fondo de shell.',
    exceptions: ['El cuerpo trasero varía por fabricante; ver entrada HRO.'],
    emptyKind: 'socket' }),
  e({ id: 'usb-c.receptacle.tongue', cls: 'A',
    classification: 'estandar-verificado', critical: true,
    value: { widthMm: 6.69, heightMm: 0.70, depthMm: 4.45, contactPitchMm: 0.5 },
    applicability: 'Lengüeta central del receptáculo USB-C y paso de contactos.',
    emptyKind: 'socket' }),
  e({ id: 'usb-c.plug', cls: 'A', classification: 'estandar-verificado',
    critical: true,
    value: { widthMm: 8.25, heightMm: 2.40, depthMm: 6.65 },
    applicability: 'Plug USB-C, parte metálica que entra en el receptáculo.',
    emptyKind: 'socket' }),
  e({ id: 'usb-c.plug.overmould', cls: 'A',
    classification: 'estandar-verificado',
    value: { widthMm: 12.85, heightMm: 7 },
    applicability: 'Sobremolde del plug USB-C de referencia ABS-016.',
    exceptions: ['El sobremolde real varía por cable; no es interfaz.'],
    constraint: false, emptyKind: 'io',
    keepout: { type: 'panel-clearance', widthMm: 12.85, heightMm: 7 } }),
  e({ id: 'usb-c.panel-cutout', cls: 'C', classification: 'estimacion',
    value: { widthMm: 12.95, heightMm: 7.1 },
    applicability: 'Recorte de panel sugerido para el sobremolde de referencia.',
    exceptions: ['Derivado del sobremolde de referencia; revisar por cable.'],
    emptyKind: 'io',
    keepout: { type: 'panel-cutout', widthMm: 12.95, heightMm: 7.1 } }),
  e({ id: 'usb-c.centres.min', cls: 'C', classification: 'estimacion',
    value: { minCentreHorizontalMm: 13.35, minCentreVerticalMm: 7.50 },
    applicability: 'Distancia mínima entre centros de USB-C adyacentes.',
    exceptions: ['Recomendación de holgura, no norma de interfaz.'],
    emptyKind: 'io',
    keepout: { type: 'centre-spacing', horizontalMm: 13.35, verticalMm: 7.50 } }),
  e({ id: 'usb-c.receptacle.hro', cls: 'B', classification: 'fabricante',
    value: { widthMm: 8.94, heightMm: 7.35, depthMm: 3.26 },
    applicability: 'Receptáculo USB-C concreto de HRO (envolvente de pieza).',
    exceptions: ['No extrapolar a otros receptáculos USB-C.'],
    emptyKind: 'socket' }),

  // ---- USB-A y cabeceras frontales ---------------------------------
  e({ id: 'usb-a.opening', cls: 'C', classification: 'estimacion',
    value: { widthMm: 13.1, heightMm: 5.7, approximate: true },
    applicability: 'Apertura visible USB-A, valor aproximado ABS-016.',
    emptyKind: 'io' }),
  e({ id: 'usb-a.shell', cls: 'C', classification: 'estimacion',
    value: { widthMm: 12, heightMm: 4.5, approximate: true },
    applicability: 'Shell USB-A aproximado; varía por fabricante.',
    emptyKind: 'socket' }),
  e({ id: 'usb-a.panel-cutout', cls: 'C', classification: 'estimacion',
    value: { widthMm: 13.5, heightMm: 5.9, approximate: true },
    applicability: 'Recorte de panel USB-A sugerido, aproximado.',
    emptyKind: 'io',
    keepout: { type: 'panel-cutout', widthMm: 13.5, heightMm: 5.9 } }),
  e({ id: 'usb-a.centres.min', cls: 'C', classification: 'estimacion',
    value: { minCentreMm: 15, alternativeMinCentreMm: 16 },
    applicability: 'Distancia mínima entre centros USB-A según ABS-016.',
    exceptions: ['ABS-016 da 15/16 sin asignar eje; no asumir orientación.'],
    emptyKind: 'io',
    keepout: { type: 'centre-spacing', minMm: 15, alternativeMinMm: 16 } }),
  e({ id: 'usb.header.usb3', cls: 'A', classification: 'estandar-verificado',
    critical: true,
    value: { pitchMm: 2, pins: 19 },
    applicability: 'Cabecera interna USB 3.x de placa (19 pines).',
    emptyKind: 'socket' }),
  e({ id: 'usb.header.usb2', cls: 'A', classification: 'estandar-verificado',
    critical: true,
    value: { pitchMm: 2.54, pins: 9 },
    applicability: 'Cabecera interna USB 2.0 de placa (9 pines).',
    emptyKind: 'socket' }),

  // ---- Audio --------------------------------------------------------
  e({ id: 'audio.jack-3.5', cls: 'C', classification: 'pendiente',
    value: { plugDiameterMm: 3.50, referenceDiameterMm: 3.60,
      panelHoleDiameterMm: null },
    applicability: 'Jack de audio 3,5 mm; taladro de panel pendiente.',
    exceptions: ['No derivar el taladro de 3,50/3,60 sin verificar.'],
    emptyKind: 'hole' }),

  // ---- Placas base e I/O --------------------------------------------
  e({ id: 'motherboard.atx', cls: 'A', classification: 'estandar-verificado',
    critical: true,
    value: { lengthMm: 305, widthMm: 244, expansionSlots: 7,
      mountingHoles: Object.freeze(['A', 'C', 'F', 'G', 'H', 'J', 'K', 'L', 'M']) },
    applicability: 'Placa ATX; letras de taladro según nomenclatura ATX.',
    exceptions: ['Posiciones XY de cada letra pendientes de la tabla primaria; no inventar coordenadas.'],
    emptyKind: 'mount',
    keepout: { type: 'board-outline', lengthMm: 305, widthMm: 244 } }),
  e({ id: 'motherboard.matx', cls: 'A', classification: 'estandar-verificado',
    critical: true,
    value: { lengthMm: 244, widthMm: 244, variantDepthMm: 205,
      expansionSlots: 4,
      mountingHoles: Object.freeze(['B', 'C', 'F', 'H', 'J', 'L', 'M', 'R', 'S']) },
    applicability: 'Placa micro-ATX y variante de fondo reducido.',
    exceptions: ['La variante de 205 puede no poblar todos los taladros; verificar por placa.'],
    emptyKind: 'mount',
    keepout: { type: 'board-outline', lengthMm: 244, widthMm: 244 } }),
  e({ id: 'motherboard.itx', cls: 'A', classification: 'estandar-verificado',
    critical: true,
    value: { lengthMm: 170, widthMm: 170,
      mountingHoles: Object.freeze(['C', 'F', 'H', 'J']) },
    applicability: 'Placa Mini-ITX.',
    emptyKind: 'mount',
    keepout: { type: 'board-outline', lengthMm: 170, widthMm: 170 } }),
  e({ id: 'motherboard.io-shield', cls: 'A',
    classification: 'estandar-verificado', critical: true,
    value: { widthMm: 158.75, heightMm: 44.45,
      panelThicknessRangeMm: Object.freeze([0.94, 1.32]),
      cornerRadiusMaxMm: 0.99, keepoutMm: 2.54 },
    applicability: 'Ventana I/O trasera y escudo I/O de placa.',
    emptyKind: 'io',
    keepout: { type: 'io-window', widthMm: 158.75, heightMm: 44.45, marginMm: 2.54 } }),
  e({ id: 'motherboard.io-shield.unlabelled', cls: 'C',
    classification: 'pendiente',
    value: { unlabelledMm: Object.freeze([3.81, 11.30]) },
    applicability: 'Datos ABS-016 junto al escudo I/O (3,81 y cara 11,30) sin etiqueta confirmada.',
    exceptions: ['No usar hasta identificar qué cota es cada valor.'],
    emptyKind: 'io' }),
  e({ id: 'motherboard.standoff', cls: 'B', classification: 'fabricante',
    critical: true,
    value: { minHeightMm: 6.5, squareMm: Object.freeze([10, 10]),
      protrusionMm: 2.49, keepoutDiameterMm: 10.16, holeDiameterMm: 3.96,
      threads: Object.freeze(['#6-32', 'M3']) },
    applicability: 'Separador de placa: altura mínima, huella, protuberancia, keepout, taladro y roscas.',
    exceptions: ['Fabricante concreto no nombrado en ABS-016; verificar datasheet antes de fijar geometría.'],
    emptyKind: 'hole',
    keepout: { type: 'standoff-clearance', diameterMm: 10.16 } }),

  // ---- Fuentes --------------------------------------------------------
  e({ id: 'psu.atx', cls: 'A', classification: 'estandar-verificado',
    value: { widthMm: 150, heightMm: 86, depthMm: 140 },
    applicability: 'Fuente ATX, envolvente nominal.',
    exceptions: ['El fondo real crece en unidades largas; 140 es nominal.'],
    constraint: false, emptyKind: 'mount',
    keepout: { type: 'psu-envelope', widthMm: 150, heightMm: 86, depthMm: 140 } }),
  e({ id: 'psu.sfx', cls: 'A', classification: 'estandar-verificado',
    value: { widthMm: 125, heightMm: 63.5, depthMm: 100 },
    applicability: 'Fuente SFX, envolvente nominal.',
    constraint: false, emptyKind: 'mount',
    keepout: { type: 'psu-envelope', widthMm: 125, heightMm: 63.5, depthMm: 100 } }),
  e({ id: 'psu.sfx-l', cls: 'B', classification: 'fabricante',
    value: { depthRangeMm: Object.freeze([125, 130]) },
    applicability: 'SFX-L según SilverStone; fondo alargado frente a SFX.',
    exceptions: ['No oficial: no es norma; resto de cotas no dadas en ABS-016, no asumirlas.'],
    constraint: false, emptyKind: 'mount' }),
  e({ id: 'psu.mounting-holes', cls: 'C', classification: 'pendiente',
    value: null,
    applicability: 'Patrón de taladros de fijación de fuente, pendiente.',
    exceptions: ['Vacío honesto: no colocar tornillos PSU por estimación.'],
    emptyKind: 'hole' }),

  // ---- PCIe -----------------------------------------------------------
  e({ id: 'pcie.slot-pitch', cls: 'A', classification: 'estandar-verificado',
    critical: true,
    value: { pitchMm: 20.32 },
    applicability: 'Paso entre slots de expansión PCIe.',
    emptyKind: 'slot' }),
  e({ id: 'pcie.card.full', cls: 'A', classification: 'estandar-verificado',
    value: { lengthMm: 312, heightMm: 111.15 },
    applicability: 'Tarjeta PCIe de longitud completa, envolvente de referencia.',
    exceptions: ['Las GPU reales exceden esta envolvente; no usar como límite de compatibilidad.'],
    constraint: false, emptyKind: 'slot',
    keepout: { type: 'card-envelope', lengthMm: 312, heightMm: 111.15 } }),
  e({ id: 'pcie.contact-reference', cls: 'C', classification: 'pendiente',
    value: { contactReferenceMm: 1 },
    applicability: 'Dato ABS-016 «contacto 1» junto a la tarjeta PCIe, sin etiqueta confirmada.',
    exceptions: ['No usar hasta identificar la cota.'],
    emptyKind: 'slot' }),
  e({ id: 'pcie.bracket', cls: 'C', classification: 'pendiente',
    value: { heightMm: 120.02 },
    applicability: 'Altura de bracket PCIe según ABS-016, pendiente de verificar.',
    exceptions: ['No fijar bracket ni recortes traseros con este valor aún.'],
    emptyKind: 'slot' }),

  // ---- Almacenamiento -------------------------------------------------
  e({ id: 'ssd.2.5', cls: 'A', classification: 'estandar-verificado',
    critical: true,
    value: { widthMm: 69.85, maxWidthMm: 70.10,
      lengthVariantsMm: Object.freeze([100.45, 100.50]),
      heightVariantsMm: Object.freeze([5, 7, 9.5, 12.7, 15, 19.05]),
      thread: 'M3', holeSpacingMm: 61.72,
      holeOffsetsMm: Object.freeze([14, 90.6]) },
    applicability: 'SSD/HDD 2,5": ancho, largos, alturas, rosca M3 y taladros.',
    exceptions: ['Elegir variante de largo/alto por unidad; no mezclar.'],
    emptyKind: 'mount',
    keepout: { type: 'drive-envelope', widthMm: 70.10 } }),
  e({ id: 'hdd.3.5.thread', cls: 'A', classification: 'estandar-verificado',
    value: { thread: '#6-32' },
    applicability: 'Rosca de fijación de disco 3,5".',
    exceptions: ['ABS-016 no da envolvente ni patrón de taladros 3,5"; pendientes.'],
    emptyKind: 'hole' }),
  e({ id: 'm2.screw', cls: 'A', classification: 'estandar-verificado',
    critical: true,
    value: { thread: 'M2x0.4' },
    applicability: 'Tornillo de retención M.2.',
    emptyKind: 'mount' }),

  // ---- Ventiladores y radiadores --------------------------------------
  e({ id: 'fan.120', cls: 'A', classification: 'estandar-verificado',
    critical: true,
    value: { frameMm: 120, holePitchMm: 105 },
    applicability: 'Ventilador 120: paso cuadrado de taladros.',
    emptyKind: 'hole',
    keepout: { type: 'fan-frame', frameMm: 120, holePitchMm: 105 } }),
  e({ id: 'fan.140', cls: 'A', classification: 'estandar-verificado',
    critical: true,
    value: { frameMm: 140, holePitchMm: 124.5 },
    applicability: 'Ventilador 140: paso cuadrado de taladros.',
    emptyKind: 'hole',
    keepout: { type: 'fan-frame', frameMm: 140, holePitchMm: 124.5 } }),
  e({ id: 'fan.80', cls: 'C', classification: 'pendiente', value: null,
    applicability: 'Paso de taladros de ventilador 80, pendiente.',
    emptyKind: 'hole' }),
  e({ id: 'fan.92', cls: 'C', classification: 'pendiente', value: null,
    applicability: 'Paso de taladros de ventilador 92, pendiente.',
    emptyKind: 'hole' }),
  e({ id: 'radiator.fan-gap', cls: 'C', classification: 'pendiente',
    value: null,
    applicability: 'Separación entre ventiladores en radiador, pendiente.',
    exceptions: ['No deducir del paso de taladros sin verificar por radiador.'],
    emptyKind: 'mount' }),

  // ---- Refrigeración líquida ------------------------------------------
  e({ id: 'pump.d5', cls: 'B', classification: 'fabricante',
    value: { widthMm: 65, depthMm: 65, heightMm: 57, topIncluded: false },
    applicability: 'Bomba D5 sin top, envolvente nominal.',
    exceptions: ['Con top la envolvente crece y varía por fabricante.'],
    constraint: false, emptyKind: 'mount',
    keepout: { type: 'pump-envelope', widthMm: 65, depthMm: 65, heightMm: 57 } }),
  e({ id: 'pump.ddc', cls: 'B', classification: 'fabricante',
    value: { widthMm: 62, depthMm: 62, heightMm: 38,
      withTopRangeMm: Object.freeze({
        min: Object.freeze([90, 62, 38]), max: Object.freeze([91, 70, 40]) }) },
    applicability: 'Bomba DDC y envolvente con top según fabricante.',
    exceptions: ['El top varía; usar el rango, no un valor único.'],
    constraint: false, emptyKind: 'mount',
    keepout: { type: 'pump-envelope', widthMm: 62, depthMm: 62, heightMm: 38 } }),
  e({ id: 'reservoir.diameters', cls: 'C', classification: 'estimacion',
    value: { marketDiametersMm: Object.freeze([50, 60, 65]) },
    applicability: 'Diámetros de depósito habituales de mercado, sin norma.',
    exceptions: ['Sin norma: cada depósito manda con su ficha.'],
    emptyKind: 'mount' }),
  e({ id: 'fitting.g14.thread', cls: 'A',
    classification: 'estandar-verificado', critical: true,
    value: { standard: 'ISO 228 (G)', threadsPerInch: 19,
      majorDiameterMm: 13.157, minorDiameterMm: 11.445, drillMm: 11.8,
      seal: 'o-ring', modelHelix: false },
    applicability: 'Rosca G1/4 de fitting: diámetros, broca y sellado por O-ring.',
    exceptions: ['Sella el O-ring, no la rosca: no modelar hélice.'],
    emptyKind: 'port_g14',
    keepout: { type: 'g14-port', majorDiameterMm: 13.157 } }),
  e({ id: 'fitting.g14.pitch-abs016', cls: 'C', classification: 'pendiente',
    value: { pitchMm: 12.301 },
    applicability: 'Paso G1/4 tal como lo da ABS-016, pendiente de verificar.',
    exceptions: ['Probable error del dato ABS-016: no usar como constraint ni para modelar rosca.'],
    emptyKind: 'port_g14',
    notes: 'Valor transcrito tal cual de ABS-016 a propósito, marcado pendiente.' }),
  e({ id: 'tube.flexible.sizes', cls: 'C', classification: 'estimacion',
    value: { innerOuterPairsMm: Object.freeze([
      Object.freeze([8, 10]), Object.freeze([10, 13]),
      Object.freeze([10, 16]), Object.freeze([13, 19])]) },
    applicability: 'Tubo flexible: pares diámetro interior/exterior de mercado.',
    exceptions: ['Tamaños de mercado sin norma citada en ABS-016.'],
    emptyKind: null }),
  e({ id: 'tube.rigid.sizes', cls: 'C', classification: 'estimacion',
    value: { outerDiametersMm: Object.freeze([12, 14, 16]) },
    applicability: 'Tubo rígido: diámetros exteriores de mercado.',
    exceptions: ['Tamaños de mercado sin norma citada en ABS-016.'],
    emptyKind: null }),
  e({ id: 'tube.bend-radius', cls: 'C', classification: 'estimacion',
    value: { generalEstimateFactorRange: Object.freeze([2, 3]),
      rigidMinFactor: 3, softMinFactor: null },
    applicability: 'Radio de curvatura como múltiplo del diámetro exterior.',
    exceptions: ['Estimación sin norma; el tubo blando no tiene norma en ABS-016.'],
    emptyKind: null }),
]);

const BY_ID = new Map(entries.map(entry => [entry.id, entry]));

/** Entrada por id estable, o null si no existe (nunca inventa). */
export function getMechanical(id) {
  return BY_ID.get(id) ?? null;
}

function checkNumbers(value, path, errors) {
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) errors.push(path + ': número no finito');
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((v, i) => checkNumbers(v, path + '[' + i + ']', errors));
    return;
  }
  if (value && typeof value === 'object')
    for (const [k, v] of Object.entries(value))
      checkNumbers(v, path + '.' + k, errors);
}

/**
 * Valida el registro (o una lista dada). Devuelve lista de errores;
 * vacía = válido. No verifica los datos contra la norma primaria:
 * eso es la verificación pendiente declarada en cada entrada.
 */
export function validateMechanicalRegistry(list = entries) {
  const errors = [];
  if (!/^\d+\.\d+\.\d+$/.test(MECHANICAL_REGISTRY_VERSION))
    errors.push('versión del registro no semver');
  if (!Array.isArray(list) || list.length === 0)
    return ['registro vacío'];
  const seen = new Set();
  for (const entry of list) {
    const at = entry?.id ?? '?';
    if (!entry || typeof entry !== 'object') { errors.push('entrada no objeto'); continue; }
    if (!/^[a-z0-9]+(-[a-z0-9]+)*(\.[a-z0-9]+(-[a-z0-9]+)*)+$/.test(entry.id ?? ''))
      errors.push(at + ': id inestable');
    if (seen.has(entry.id)) errors.push(at + ': id duplicado');
    seen.add(entry.id);
    const allowed = MECHANICAL_CLASSES[entry.class];
    if (!allowed) errors.push(at + ': class debe ser A|B|C');
    else if (!allowed.includes(entry.classification))
      errors.push(at + ': classification no corresponde a su class');
    if (entry.unit !== 'mm') errors.push(at + ': unit debe ser mm');
    if (entry.value === null && entry.classification !== 'pendiente')
      errors.push(at + ': value null solo en pendiente');
    if (entry.value !== null && typeof entry.value !== 'object')
      errors.push(at + ': value debe ser objeto o null');
    checkNumbers(entry.value, at + '.value', errors);
    if (entry.toleranceMm !== null &&
        !(Number.isFinite(entry.toleranceMm) && entry.toleranceMm > 0))
      errors.push(at + ': toleranceMm debe ser null o positiva documentada');
    if (entry.critical) {
      if (!(entry.toleranceBudgetMm > 0 && entry.toleranceBudgetMm <= 1))
        errors.push(at + ': crítica con toleranceBudgetMm > 1 mm');
      if (entry.toleranceMm !== null && entry.toleranceMm > 1)
        errors.push(at + ': crítica con toleranceMm documentada > 1 mm');
    }
    if ((entry.classification === 'estimacion' ||
         entry.classification === 'pendiente') && entry.constraint !== false)
      errors.push(at + ': estimacion/pendiente exige constraint:false');
    if (typeof entry.constraint !== 'boolean')
      errors.push(at + ': constraint debe ser booleano');
    if (entry.source !== MECHANICAL_SOURCE)
      errors.push(at + ': source debe ser la fuente ABS-016 declarada');
    if (!entry.validationState) errors.push(at + ': sin validationState');
    if (!entry.applicability) errors.push(at + ': sin applicability');
    if (!Array.isArray(entry.exceptions))
      errors.push(at + ': exceptions debe ser lista');
    if (entry.emptyKind !== null && !EMPTY_KINDS.includes(entry.emptyKind))
      errors.push(at + ': emptyKind fuera de ' + EMPTY_KINDS.join('/'));
    if (entry.keepout !== null &&
        (typeof entry.keepout !== 'object' || !entry.keepout.type))
      errors.push(at + ': keepout debe ser null o {type,...}');
  }
  return errors;
}

function plain(value) {
  return value === null ? null : JSON.parse(JSON.stringify(value));
}

/**
 * Exportación única para Blender / Three.js / compatibilidad.
 * standards_mm.json es exactamente este objeto serializado.
 * Cada entrada con emptyKind genera un empty sugerido
 * EMPTY_<kind>_<id con puntos como guiones bajos>; la posición la
 * pone quien modela (el registro da la cota, no coordenadas que
 * ABS-016 no aporta), con el keepout como metadato del empty.
 */
export function blenderStandardsMm() {
  const exported = entries.map(entry => ({
    id: entry.id,
    class: entry.class,
    classification: entry.classification,
    unit: entry.unit,
    value: plain(entry.value),
    toleranceMm: entry.toleranceMm,
    critical: entry.critical,
    toleranceBudgetMm: entry.toleranceBudgetMm,
    source: entry.source,
    sourceVersion: entry.sourceVersion,
    validationState: entry.validationState,
    applicability: entry.applicability,
    exceptions: [...entry.exceptions],
    constraint: entry.constraint,
    keepout: plain(entry.keepout),
    emptyKind: entry.emptyKind,
    notes: entry.notes,
  }));
  const empties = exported
    .filter(entry => entry.emptyKind !== null)
    .map(entry => ({
      name: 'EMPTY_' + entry.emptyKind + '_' + entry.id.replaceAll('.', '_'),
      kind: entry.emptyKind,
      entryId: entry.id,
      unit: 'mm',
      constraint: entry.constraint,
      critical: entry.critical,
      toleranceBudgetMm: entry.toleranceBudgetMm,
      keepout: entry.keepout,
    }));
  return {
    registry: MECHANICAL_REGISTRY_ID,
    version: MECHANICAL_REGISTRY_VERSION,
    unit: 'mm',
    source: MECHANICAL_SOURCE,
    emptyKinds: [...EMPTY_KINDS],
    entries: exported,
    empties,
  };
}
