// NS014 · Catálogo experimental de PiezaClave 3D Studio.
//
// Proveedor sustituible: la interfaz consume `createCatalogProvider()`
// (listCategories/listCategory/getPart/search) y no conoce el origen.
// Hoy sirve piezas de ejemplo con datos de muestra para probar el
// montaje; mañana puede servir el catálogo real de PiezaClave sin
// tocar la interfaz, siempre que cada pieza traiga id/type/spec y,
// si es comercial, su precio/oferta documentados (aquí NO hay
// precios: no se inventan precios, ofertas ni correspondencias).
//
// Los nombres visibles no llevan jerga interna (nada de códigos de
// activo ni de motor): describen la pieza y su medida relevante.
import { CHASSIS_PROFILES } from '../models.js';

export const STUDIO_CATEGORIES = [
  { id: 'cpu', label: 'Procesador', short: 'CPU', icon: '▣' },
  { id: 'gpu', label: 'Tarjeta gráfica', short: 'GPU', icon: '▤' },
  { id: 'board', label: 'Placa base', short: 'Placa', icon: '▦' },
  { id: 'ram', label: 'Memoria RAM', short: 'RAM', icon: '▥' },
  { id: 'ssd', label: 'Almacenamiento', short: 'SSD', icon: '▧' },
  { id: 'psu', label: 'Fuente de alimentación', short: 'Fuente', icon: '⚡' },
  { id: 'case', label: 'Caja', short: 'Caja', icon: '⬒' },
  { id: 'cooler', label: 'Refrigeración', short: 'Frío', icon: '❄' },
  { id: 'fans', label: 'Ventiladores', short: 'Ventiladores', icon: '✳' },
];
export const MODEL_CATEGORIES = STUDIO_CATEGORIES.map(c => c.id)
  .filter(id => id !== 'fans');

// NS018 · Etiquetas en español natural para fichas y selector: la
// interfaz nunca muestra claves internas (radiatorThickness,
// driveBays35, psuForm…). Una clave sin etiqueta se omite, no se
// enseña cruda.
export const SPEC_LABELS = Object.freeze({
  socket: 'Socket', sockets: 'Sockets admitidos', cores: 'Núcleos',
  threads: 'Hilos', tdpW: 'Consumo térmico (W)',
  length: 'Largo (mm)', lengthMm: 'Largo (mm)', height: 'Alto (mm)',
  heightMm: 'Alto (mm)', widthMm: 'Ancho (mm)', depthMm: 'Fondo (mm)',
  thickness: 'Grosor (mm)', connector: 'Conector de alimentación',
  connectors: 'Conectores de alimentación', memory: 'Memoria',
  form: 'Formato', forms: 'Formatos de placa admitidos',
  dimmSlots: 'Ranuras de memoria', nvmeSlots: 'Ranuras M.2',
  sataPorts: 'Puertos SATA', wifi: 'Wi-Fi', moduleCount: 'Módulos',
  capacityGb: 'Capacidad (GB)', testedMt: 'Velocidad probada (MT/s)',
  cas: 'Latencia CL', storage: 'Tipo de almacenamiento',
  capacity: 'Capacidad', watts: 'Potencia (W)', modular: 'Modularidad',
  efficiency: 'Eficiencia', atxVersion: 'Versión ATX',
  psuForm: 'Formato de fuente admitido',
  maxGpu: 'Largo máximo de gráfica (mm)',
  maxCooler: 'Alto máximo de disipador (mm)',
  maxPsu: 'Largo máximo de fuente (mm)',
  driveBays35: 'Bahías de 3,5 pulgadas', driveBays25: 'Bahías de 2,5 pulgadas',
  radiatorMounts: 'Posiciones de radiador documentadas',
  enclosureDims: 'Medidas de la caja (ancho × alto × fondo)',
  radiatorClass: 'Radiador (mm)', radiatorLength: 'Largo del radiador (mm)',
  radiatorWidth: 'Ancho del radiador (mm)',
  radiatorThickness: 'Grosor del radiador (mm)',
  radiatorFanThickness: 'Grosor de los ventiladores del radiador (mm)',
  coolingType: 'Tipo de refrigeración',
});
export const specLabel = key => SPEC_LABELS[key] ?? null;
const FACE_LABELS = { front: 'Frontal', top: 'Superior', rear: 'Trasera',
  bottom: 'Inferior', side: 'Lateral' };
export const radiatorFaceLabel = face => FACE_LABELS[face] ?? null;
// Posiciones documentadas para un radiador en una caja: solo las que
// la ficha de la caja declara; sin banco, lista vacía (no se inventa).
export function radiatorPositionsFor(boxSpec, radiatorClass) {
  if (!boxSpec?.radiatorMounts || !radiatorClass) return [];
  return Object.entries(boxSpec.radiatorMounts)
    .filter(([, sizes]) => Array.isArray(sizes) && sizes.includes(radiatorClass))
    .map(([face]) => FACE_LABELS[face] ?? face);
}
const connectorLabel = v => String(v)
  .replace(/^(\d+)x(\d+)-pin$/, '$1×$2 pines').replace(/^(\d+)-pin$/, '$1 pines');
export function specValue(key, value) {
  if (value == null || value === '') return null;
  if (key === 'radiatorMounts') {
    const rows = Object.entries(value)
      .filter(([, sizes]) => Array.isArray(sizes) && sizes.length)
      .map(([face, sizes]) => (FACE_LABELS[face] ?? face) + ' ' +
        sizes.join('/') + ' mm');
    return rows.length ? rows.join(' · ') : null;
  }
  if (key === 'enclosureDims') {
    const { widthMm, heightMm, depthMm } = value ?? {};
    return [widthMm, heightMm, depthMm].every(Number.isFinite)
      ? `${widthMm} × ${heightMm} × ${depthMm} mm` : null;
  }
  if (Array.isArray(value)) {
    if (!value.length) return null;
    return value.map(v => key === 'connectors' ? connectorLabel(v) : String(v)).join(', ');
  }
  if (typeof value === 'boolean') return value ? 'Sí' : 'No';
  if (key === 'connector') return connectorLabel(value);
  if (key === 'coolingType')
    return { aire: 'Aire', aio: 'Líquida AIO',
      personalizada: 'Líquida personalizada' }[value] ?? String(value);
  if (key === 'modular')
    return { modular: 'Modular', 'semi-modular': 'Semimodular',
      'no-modular': 'No modular' }[value] ?? String(value);
  return String(value);
}
// Etiquetas visibles de los filtros del selector (el valor interno
// de búsqueda no cambia).
const TAG_LABELS = { am5: 'AM5', am4: 'AM4', matx: 'mATX', atx: 'ATX',
  itx: 'Mini-ITX', wifi: 'Wi-Fi', ddr5: 'DDR5', rgb: 'Con luz',
  liquida: 'Líquida', aire: 'Aire', nvme: 'NVMe', sfx: 'SFX',
  auto: 'Automático', 'sin-luz': 'Sin luz' };
export const tagLabel = tag => TAG_LABELS[tag] ??
  String(tag).replace(/-/g, ' ').replace(/^./, c => c.toUpperCase());
// Modelos Pro: distintivo visible en el selector.
export const isProPart = part =>
  /-pro(-|\d)/.test(part?.id ?? '') || /\bpro\b/i.test(part?.model ?? '');

const part = (id, type, model, spec, summary, tags = []) => ({
  id, type, brand: 'Ejemplo', model, spec, summary, tags,
  experimental: true, price: null, offer: null,
});

// Piezas de ejemplo (mismos ids/datos que el laboratorio NS013 para
// no romper el mapeo a modelos; solo cambia el nombre visible).
const SAMPLES = [
  part('ejemplo-cpu', 'cpu', 'Procesador AM5 · 6 núcleos',
    { socket: 'AM5', cores: 6, threads: 12, tdpW: 65 },
    'AM5 · 6 núcleos / 12 hilos · 65 W', ['am5']),
  part('ejemplo-gpu-249', 'gpu', 'Gráfica doble ventilador · 249 mm',
    { length: 249, height: 126, thickness: 50.6, connector: '16-pin' },
    '249 mm · doble ventilador · conector 16 pines', ['compacta', 'doble']),
  part('ejemplo-gpu-249-glb', 'gpu', 'Gráfica doble ventilador detallada · 249 mm',
    { length: 249, height: 126, thickness: 50.6, connector: '16-pin' },
    '249 mm · doble ventilador · conector 16 pines', ['compacta', 'doble', 'detallada']),
  part('ejemplo-gpu-330', 'gpu', 'Gráfica triple blanca · 330 mm',
    { length: 330, height: 140, thickness: 62, connector: '2x8-pin' },
    '330 mm · triple ventilador · blanca', ['triple', 'blanca']),
  part('ejemplo-gpu-330-glb', 'gpu', 'Gráfica triple blanca detallada · 330 mm',
    { length: 330, height: 140, thickness: 62, connector: '2x8-pin' },
    '330 mm · triple ventilador · blanca', ['triple', 'blanca', 'detallada']),
  part('ejemplo-gpu-316-glb', 'gpu', 'Gráfica triple grafito · 316 mm',
    { length: 316, height: 110, thickness: 55, connector: '16-pin' },
    '316 mm · triple ventilador · grafito', ['triple', 'grafito']),
  part('ejemplo-gpu-316-pro-glb', 'gpu', 'Gráfica triple grafito detallada · 316 mm',
    { length: 316, height: 110, thickness: 55, connector: '16-pin' },
    '316 mm · triple ventilador · grafito', ['triple', 'grafito', 'detallada']),
  { ...part('ejemplo-gpu-aero-5070', 'gpu', 'RTX 5070 AERO OC 12G · blanca ilustrativa',
    { length: 295, height: 120, thickness: 50, connector: '16-pin' },
    'Triple ventilador · blanca/plata · representación ilustrativa, cotas de catálogo', ['triple', 'blanca']),
    brand: 'Gigabyte', reference: 'GV-N5070AERO OC-12GD' },
  part('ejemplo-placa', 'board', 'Placa mATX WiFi',
    { socket: 'AM5', memory: 'DDR5', form: 'mATX', dimmSlots: 4, nvmeSlots: 2, sataPorts: 4, wifi: 'Wi-Fi 6E' },
    'mATX · AM5 · DDR5 · Wi-Fi 6E', ['matx', 'wifi']),
  part('ejemplo-placa-atx', 'board', 'Placa ATX WiFi',
    { socket: 'AM5', memory: 'DDR5', form: 'ATX', dimmSlots: 4, nvmeSlots: 3, sataPorts: 6, wifi: 'Wi-Fi 6E' },
    'ATX · AM5 · DDR5 · Wi-Fi 6E', ['atx', 'wifi']),
  part('ejemplo-placa-atx-glb', 'board', 'Placa ATX WiFi detallada',
    { socket: 'AM5', memory: 'DDR5', form: 'ATX', dimmSlots: 4, nvmeSlots: 3, sataPorts: 6, wifi: 'Wi-Fi 6E' },
    'ATX · AM5 · DDR5 · Wi-Fi 6E', ['atx', 'wifi', 'detallada']),
  part('ejemplo-placa-atx-pro-glb', 'board', 'Placa ATX WiFi premium',
    { socket: 'AM5', memory: 'DDR5', form: 'ATX', dimmSlots: 4, nvmeSlots: 3, sataPorts: 6, wifi: 'Wi-Fi 6E' },
    'ATX · AM5 · DDR5 · Wi-Fi 6E', ['atx', 'wifi', 'detallada']),
  part('ejemplo-ram-2', 'ram', 'Memoria 32 GB · 2 módulos',
    { memory: 'DDR5', moduleCount: 2, heightMm: 44, capacityGb: 32, testedMt: 6000, cas: 36 },
    'DDR5 · 2×16 GB · 6000 MT/s · 44 mm', ['32gb', 'rgb']),
  part('ejemplo-ram-4', 'ram', 'Memoria 64 GB blanca · 4 módulos',
    { memory: 'DDR5', moduleCount: 4, heightMm: 44, capacityGb: 64, testedMt: 5600, cas: 36 },
    'DDR5 · 4×16 GB · 5600 MT/s · blanca', ['64gb', 'blanca']),
  part('ejemplo-ram-1', 'ram', 'Memoria 16 GB · 1 módulo',
    { memory: 'DDR5', moduleCount: 1, heightMm: 34, capacityGb: 16, testedMt: 5200, cas: 40 },
    'DDR5 · 1×16 GB · 5200 MT/s · perfil bajo', ['16gb', 'baja']),
  part('ejemplo-ram-pro017-glb', 'ram', 'Memoria 32 GB detallada · 2 módulos',
    { memory: 'DDR5', moduleCount: 2, heightMm: 40, capacityGb: 32, testedMt: 6000, cas: 36 },
    'DDR5 · 2×16 GB · 6000 MT/s · 40 mm', ['32gb', 'detallada']),
  part('ejemplo-ram-2-glb', 'ram', 'Memoria 32 GB · 2 módulos (40 mm)',
    { memory: 'DDR5', moduleCount: 2, heightMm: 40, capacityGb: 32, testedMt: 6000, cas: 36 },
    'DDR5 · 2×16 GB · 6000 MT/s · 40 mm', ['32gb']),
  part('ejemplo-ram-4-glb', 'ram', 'Memoria 64 GB · 4 módulos (40 mm)',
    { memory: 'DDR5', moduleCount: 4, heightMm: 40, capacityGb: 64, testedMt: 5600, cas: 36 },
    'DDR5 · 4×16 GB · 5600 MT/s · 40 mm', ['64gb']),
  part('ejemplo-ssd', 'ssd', 'SSD M.2 2280 con disipador · 1 TB',
    { storage: 'NVMe 2280', capacity: '1 TB' },
    'NVMe 2280 · 1 TB · con disipador', ['nvme', '1tb']),
  part('ejemplo-ssd-2280-glb', 'ssd', 'SSD M.2 2280 detallado · 1 TB',
    { storage: 'NVMe 2280', capacity: '1 TB' },
    'NVMe 2280 · 1 TB', ['nvme', '1tb', 'detallada']),
  part('ejemplo-fuente', 'psu', 'Fuente ATX 750 W modular',
    { watts: 750, form: 'ATX', length: 140, modular: 'modular', efficiency: '80 PLUS Gold', atxVersion: '3.1', connectors: ['8-pin', '2x8-pin', '16-pin'] },
    '750 W · ATX 140 mm · modular · Gold', ['750w', 'modular']),
  part('ejemplo-fuente-150-glb', 'psu', 'Fuente ATX 750 W detallada',
    { watts: 750, form: 'ATX', length: 150, modular: 'modular', efficiency: '80 PLUS Gold', atxVersion: '3.1', connectors: ['8-pin', '2x8-pin', '16-pin'] },
    '750 W · ATX 150 mm · modular · Gold', ['750w', 'modular', 'detallada']),
  part('ejemplo-caja', 'case', 'Caja torre con rejilla e iluminación',
    { forms: ['ATX', 'mATX', 'Mini-ITX'], psuForm: 'ATX', maxGpu: 405, maxCooler: 170, maxPsu: 170, driveBays35: 2, driveBays25: 2, radiatorMounts: { front: [240, 280, 360], top: [240, 360], rear: [120] } },
    'ATX/mATX · gráfica hasta 405 mm · disipador hasta 170 mm', ['torre', 'rejilla']),
  part('ejemplo-caja-compacta', 'case', 'Caja compacta negra',
    { forms: ['mATX', 'Mini-ITX'], maxGpu: 320, maxCooler: 155, maxPsu: 160, radiatorMounts: { front: [240], rear: [120] } },
    'mATX · gráfica hasta 320 mm · disipador hasta 155 mm', ['compacta', 'negra']),
  part('ejemplo-caja-glb', 'case', 'Caja torre con rejilla detallada',
    { forms: ['ATX', 'mATX', 'Mini-ITX'], psuForm: 'ATX', maxGpu: 380, maxCooler: 170, maxPsu: 170, driveBays35: 0, driveBays25: 2, radiatorMounts: { front: [240, 360], top: [240, 360], rear: [120] }, enclosureDims: { widthMm: 230, heightMm: 470, depthMm: 465 } },
    '230×470×465 mm · gráfica hasta 380 mm', ['torre', 'rejilla', 'detallada']),
  part('ejemplo-torre', 'cooler', 'Disipador de torre · 158 mm',
    { sockets: ['AM5'], height: 158, width: 126, depth: 88, coolingType: 'aire' }, 'Aire · 158 mm de alto', ['aire', 'torre']),
  part('ejemplo-aio240', 'cooler', 'Refrigeración líquida 240 mm',
    { sockets: ['AM5'], radiatorClass: 240, radiatorLength: 277, radiatorWidth: 120, radiatorThickness: 27, radiatorFanThickness: 25, coolingType: 'aio' },
    'Líquida · radiador 240 mm', ['liquida', '240']),
  // NS023: 280 procedural (2x140); solo compatible donde consta
  // banco 280 (ejemplo-caja frontal). Sin GLB: no reutilizar el 240.
  part('ejemplo-aio280', 'cooler', 'Refrigeración líquida 280 mm',
    { sockets: ['AM5'], radiatorClass: 280, radiatorLength: 317, radiatorWidth: 140, radiatorThickness: 27, radiatorFanThickness: 25, coolingType: 'aio' },
    'Líquida · radiador 280 mm · 2×140', ['liquida', '280']),
  part('ejemplo-aio360', 'cooler', 'Refrigeración líquida 360 mm blanca',
    { sockets: ['AM5'], radiatorClass: 360, radiatorLength: 397, radiatorWidth: 120, radiatorThickness: 27, radiatorFanThickness: 25, coolingType: 'aio' },
    'Líquida · radiador 360 mm · blanca', ['liquida', '360', 'blanca']),
  part('ejemplo-torre-pro-glb', 'cooler', 'Disipador de torre detallado · 158 mm',
    { sockets: ['AM5'], height: 158, width: 126, depth: 88, coolingType: 'aire' }, 'Aire · 158 mm de alto', ['aire', 'torre', 'detallada']),
  part('ejemplo-torre-glb', 'cooler', 'Disipador de torre · 158 mm (detallado)',
    { sockets: ['AM5'], height: 158, width: 126, depth: 88, coolingType: 'aire' }, 'Aire · 158 mm de alto', ['aire', 'torre', 'detallada']),
  part('ejemplo-aio240-glb', 'cooler', 'Refrigeración líquida 240 mm detallada',
    { sockets: ['AM5'], radiatorClass: 240, radiatorLength: 277, radiatorWidth: 120, radiatorThickness: 27, radiatorFanThickness: 25, coolingType: 'aio' },
    'Líquida · radiador 240 mm', ['liquida', '240', 'detallada']),
  part('ejemplo-aio360-glb', 'cooler', 'Refrigeración líquida 360 mm detallada',
    { sockets: ['AM5'], radiatorClass: 360, radiatorLength: 397, radiatorWidth: 120, radiatorThickness: 27, radiatorFanThickness: 25, coolingType: 'aio' },
    'Líquida · radiador 360 mm', ['liquida', '360', 'detallada']),

  // NS017 · Piezas registradas en el motor que Studio no exponía
  // (auditoría registro↔catálogo): CPU por socket, placa ITX/mATX,
  // fuente SFX, perfil bajo, GPU 228/304 y perfiles RAM. Datos solo
  // los que el propio nombre/registro documenta; el resto, sin datos.
  part('ejemplo-cpu-am4-glb', 'cpu', 'Procesador AM4 detallado',
    { socket: 'AM4' }, 'AM4 · modelo detallado de ejemplo', ['am4', 'detallada']),
  part('ejemplo-cpu-am5-glb', 'cpu', 'Procesador AM5 detallado',
    { socket: 'AM5' }, 'AM5 · modelo detallado de ejemplo', ['am5', 'detallada']),
  part('ejemplo-cpu-lga1700-glb', 'cpu', 'Procesador LGA1700 detallado',
    { socket: 'LGA1700' }, 'LGA1700 · modelo detallado de ejemplo', ['lga1700', 'detallada']),
  part('ejemplo-placa-itx-glb', 'board', 'Placa Mini-ITX detallada',
    { form: 'Mini-ITX' }, 'Mini-ITX · modelo detallado de ejemplo', ['itx', 'detallada']),
  part('ejemplo-placa-matx-glb', 'board', 'Placa mATX detallada',
    { form: 'mATX' }, 'mATX · modelo detallado de ejemplo', ['matx', 'detallada']),
  part('ejemplo-fuente-sfx-glb', 'psu', 'Fuente SFX detallada',
    { form: 'SFX', length: 100 }, 'SFX · modelo detallado de ejemplo', ['sfx', 'detallada']),
  part('ejemplo-bajo-glb', 'cooler', 'Disipador de perfil bajo detallado',
    { coolingType: 'aire', height: 44.5 }, 'Aire · perfil bajo 44,5 mm · modelo detallado de ejemplo', // ciclo102: sin height caia a torre procedural 155 en Nano
    ['aire', 'perfil-bajo', 'detallada']),
  part('ejemplo-gpu-228-glb', 'gpu', 'Gráfica doble ventilador detallada · 228 mm',
    { length: 228, height: 123, thickness: 50, connector: '8-pin' }, '228 mm · doble ventilador', ['compacta', 'doble', 'detallada']),
  part('ejemplo-gpu-304-glb', 'gpu', 'Gráfica triple detallada · 304 mm',
    { length: 304, height: 126, thickness: 50, connector: '16-pin' }, '304 mm · triple ventilador', ['triple', 'detallada']),
  part('ejemplo-gpu-249-pro-glb', 'gpu', 'Gráfica doble ventilador pro · 249 mm',
    { length: 249, height: 126, thickness: 50.6, connector: '16-pin' },
    '249 mm · doble ventilador · conector 16 pines', ['compacta', 'doble', 'detallada']),
  part('ejemplo-gpu-330-pro-glb', 'gpu', 'Gráfica triple pro · 330 mm',
    { length: 330, height: 140, thickness: 62, connector: '2x8-pin' },
    '330 mm · triple ventilador', ['triple', 'detallada']),
  // NS017 · AIO pro: bomba y radiador registrados (pro_pump/pro_rad*)
  // que el catálogo no exponía; ahora seleccionables como AIO.
  part('ejemplo-aio240-pro-glb', 'cooler', 'Refrigeración líquida pro · 240 mm',
    { sockets: ['AM5'], radiatorClass: 240, radiatorLength: 277, radiatorWidth: 120,
      radiatorThickness: 27, radiatorFanThickness: 25, coolingType: 'aio' },
    'Líquida AIO · radiador 240 mm · bomba detallada', ['liquida', '240', 'detallada']),
  part('ejemplo-aio360-pro-glb', 'cooler', 'Refrigeración líquida pro · 360 mm',
    { sockets: ['AM5'], radiatorClass: 360, radiatorLength: 397, radiatorWidth: 120,
      radiatorThickness: 27, radiatorFanThickness: 25, coolingType: 'aio' },
    'Líquida AIO · radiador 360 mm · bomba detallada', ['liquida', '360', 'detallada']),
  part('ejemplo-ram-lpx-glb', 'ram', 'Memoria DDR5 perfil bajo detallada',
    {}, 'DDR5 · perfil perfil bajo · modelo detallado de ejemplo', ['ddr5', 'detallada']),
  part('ejemplo-ram-v5-glb', 'ram', 'Memoria DDR5 V5 detallada',
    {}, 'DDR5 · perfil V5 · modelo detallado de ejemplo', ['ddr5', 'detallada']),
  part('ejemplo-ram-vrgb-glb', 'ram', 'Memoria DDR5 con luz detallada',
    {}, 'DDR5 · perfil con luz · modelo detallado de ejemplo', ['ddr5', 'detallada']),
  part('ejemplo-ram-pro-glb', 'ram', 'Memoria DDR5 pro detallada',
    {}, 'DDR5 · perfil pro · modelo detallado de ejemplo', ['ddr5', 'detallada']),
  part('ejemplo-ram-titanium-glb', 'ram', 'Memoria DDR5 Titanium detallada',
    {}, 'DDR5 · perfil Titanium · modelo detallado de ejemplo', ['ddr5', 'detallada']),
  part('ejemplo-ram-platinum-glb', 'ram', 'Memoria DDR5 Platinum detallada',
    {}, 'DDR5 · perfil Platinum · modelo detallado de ejemplo', ['ddr5', 'detallada']),
  part('ejemplo-ram-beast-glb', 'ram', 'Memoria DDR5 Beast detallada',
    {}, 'DDR5 · perfil Beast · modelo detallado de ejemplo', ['ddr5', 'detallada']),
  part('ejemplo-ram-flare-glb', 'ram', 'Memoria DDR5 Flare detallada',
    {}, 'DDR5 · perfil Flare · modelo detallado de ejemplo', ['ddr5', 'detallada']),
  part('ejemplo-ram-z5-glb', 'ram', 'Memoria DDR5 Z5 detallada',
    {}, 'DDR5 · perfil Z5 · modelo detallado de ejemplo', ['ddr5', 'detallada']),
  // Ventiladores: perfil visual del conjunto (el motor elige el modelo
  // de ventilador que encaja en cada emplazamiento; no se fuerza un
  // marco que no cabe ni se inventa compatibilidad comercial).
  part('ventiladores-auto', 'fans', 'Ventiladores según la caja',
    {}, 'Perfil automático: cada emplazamiento usa el ventilador que encaja', ['auto']),
  part('ventiladores-rgb', 'fans', 'Ventiladores con iluminación',
    {}, 'Preparados para iluminación; se enciende o apaga en Estética', ['rgb', 'iluminacion']),
  part('ventiladores-discretos', 'fans', 'Ventiladores discretos, sin luz',
    {}, 'Aspecto sobrio, sin luz en los ventiladores', ['sin-luz', 'discreto']),
  // NS030: alternativa propia ilustrativa 120x120x25 estilo NF-A12x25;
  // el GLB oficial Noctua queda en laboratorio privado hasta confirmar
  // distribución pública/monetizada (ticket 362719).
  part('ventiladores-noctua', 'fans', 'Ventiladores marrón/crema (ilustrativo)',
    {}, 'Geometría propia ilustrativa marrón/crema · tamaño y fondo según cada emplazamiento de la caja/radiador · no es el modelo oficial Noctua', ['noctua','marron','crema','silencioso']),
];

// Cajas modulares: ficha derivada del perfil individual (medidas,
// límites y bancos propios), igual que en el laboratorio NS013.
const CASE_NAMES = {
  air: 'Caja Air · frontal de rejilla', vista: 'Caja Vista · panorámica',
  nano: 'Caja Nano · Mini-ITX', line: 'Caja Line · torre esbelta',
  max: 'Caja Max · torre grande', core: 'Caja Core · mATX compacta',
};
for (const profile of Object.values(CHASSIS_PROFILES)) {
  const [w, h, d] = profile.size;
  const front = profile.banks.find(bank => bank.face === 'front');
  const forms = { ATX: ['ATX', 'mATX', 'Mini-ITX'], mATX: ['mATX', 'Mini-ITX'],
    'Mini-ITX': ['Mini-ITX'] }[profile.form];
  SAMPLES.push(part('ejemplo-caja-' + profile.id + '-glb', 'case',
    CASE_NAMES[profile.id] ?? ('Caja ' + profile.id),
    { forms, psuForm: profile.psuType, maxGpu: profile.limits.gpu,
      maxCooler: profile.limits.cooler, maxPsu: profile.psuType === 'SFX' ? 125 : 170,
      driveBays35: 0, driveBays25: 2,
      radiatorMounts: Object.fromEntries(profile.banks.filter(bank => bank.radiator)
        .map(bank => [bank.face, [bank.radiator]])),
      enclosureDims: { widthMm: w, heightMm: h, depthMm: d, layout: {
        chassisId: profile.id, trayXMm: profile.tray - 6,
        shroudTopMm: profile.shroud, boardBottomMm: profile.board[0],
        boardRearZMmm: profile.board[1],
        frontFans: front ? Array.from({ length: front.n }, (_, i) => ({
          xMm: front.crossCenter, radiusMm: front.d / 2 - 6,
          yMm: front.runCenter + (i - (front.n - 1) / 2) * front.d,
          zMm: d / 2 - front.depth - 13.5 })) : [],
      } } },
    `${w}×${h}×${d} mm · gráfica hasta ${profile.limits.gpu} mm · ${forms.join('/')}`,
    [profile.id, 'detallada']));
}

export function createCatalogProvider(parts = SAMPLES) {
  const byId = new Map();
  for (const p of parts) {
    if (!p?.id || !p?.type || byId.has(p.id)) continue;
    byId.set(p.id, Object.freeze({ ...p }));
  }
  const norm = s => String(s ?? '').toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  return Object.freeze({
    kind: 'experimental',
    listCategories: () => STUDIO_CATEGORIES,
    getPart: id => byId.get(id) ?? null,
    listCategory: type => [...byId.values()].filter(p => p.type === type),
    search(type, query = '', tag = '') {
      const q = norm(query).trim();
      return this.listCategory(type).filter(p =>
        (!tag || p.tags?.includes(tag)) &&
        (!q || norm(p.model + ' ' + p.summary + ' ' + (p.tags ?? []).join(' ')).includes(q)));
    },
    tagsFor(type) {
      return [...new Set(this.listCategory(type).flatMap(p => p.tags ?? []))].sort();
    },
  });
}

export const experimentalCatalog = createCatalogProvider();

// Plantillas visuales (montajes de ejemplo, no configuraciones
// comerciales certificadas). `personalizado` conserva lo elegido.
export const STUDIO_TEMPLATES = {
  compacto: { label: 'Compacto', quality: 'alta', selection: {
    cpu: 'ejemplo-cpu', gpu: 'ejemplo-gpu-249-glb', board: 'ejemplo-placa',
    ram: 'ejemplo-ram-2-glb', ssd: 'ejemplo-ssd', psu: 'ejemplo-fuente',
    case: 'ejemplo-caja-core-glb', cooler: 'ejemplo-torre-glb',
    fans: 'ventiladores-auto' } },
  gaming: { label: 'Gaming', quality: 'alta', selection: {
    cpu: 'ejemplo-cpu', gpu: 'ejemplo-gpu-316-pro-glb',
    board: 'ejemplo-placa-atx-pro-glb', ram: 'ejemplo-ram-pro017-glb',
    ssd: 'ejemplo-ssd-2280-glb', psu: 'ejemplo-fuente-150-glb',
    case: 'ejemplo-caja-air-glb', cooler: 'ejemplo-torre-pro-glb',
    fans: 'ventiladores-rgb' } },
  premium: { label: 'Premium', quality: 'ultra', selection: {
    cpu: 'ejemplo-cpu', gpu: 'ejemplo-gpu-330-glb', board: 'ejemplo-placa-atx-glb',
    ram: 'ejemplo-ram-4-glb', ssd: 'ejemplo-ssd-2280-glb',
    psu: 'ejemplo-fuente-150-glb', case: 'ejemplo-caja-glb',
    cooler: 'ejemplo-aio360-glb', fans: 'ventiladores-rgb' } },
  personalizado: { label: 'Personalizado', quality: 'auto', selection: null },
};
// Compatibilidad con los enlaces del laboratorio (?preset=…).
export const LEGACY_PRESETS = { compacto: 'compacto', premium: 'premium',
  movil: 'compacto', muestra017: 'gaming' };
export const DEFAULT_SELECTION = { ...STUDIO_TEMPLATES.gaming.selection };

// NS015 · Selector profesional: búsqueda multitoken sin acentos,
// facetas derivadas de las fichas, ordenación y valoración de encaje
// de cada candidata frente al montaje actual. Todo puro y testeable;
// sin precios ni equivalencias comerciales inventadas.
export const normText = s => String(s ?? '').toLowerCase()
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '');

export const FACET_DEFS = {
  gpu: [['connector', 'Conector'], ['length', 'Largo máx.', 'max']],
  board: [['form', 'Formato'], ['socket', 'Socket'], ['wifi', 'Wi-Fi']],
  ram: [['capacityGb', 'Capacidad (GB)'], ['moduleCount', 'Módulos']],
  psu: [['watts', 'Potencia (W)'], ['modular', 'Modularidad']],
  case: [['psuForm', 'Fuente admitida']],
  cooler: [['radiatorClass', 'Radiador (mm)'], ['height', 'Alto máx.', 'max']],
  cpu: [['socket', 'Socket'], ['cores', 'Núcleos']],
  ssd: [['capacity', 'Capacidad']],
  fans: [],
};
export function facetsFor(catalog, type) {
  const parts = catalog.listCategory(type);
  return (FACET_DEFS[type] ?? []).map(([key, label, mode]) => {
    const values = [...new Set(parts.map(p => p.spec?.[key])
      .filter(v => v != null && v !== ''))].sort((a, b) => a - b || String(a).localeCompare(String(b)));
    return { key, label, mode: mode ?? 'eq', values };
  }).filter(f => f.values.length > 1);
}
export function searchParts(catalog, type, { query = '', tag = '',
  facets = {}, sort = 'relevancia', selection = null } = {}) {
  const tokens = normText(query).split(/\s+/).filter(Boolean);
  let results = catalog.listCategory(type).filter(p => {
    if (tag && !p.tags?.includes(tag)) return false;
    const hay = normText([p.model, p.summary, p.brand, ...(p.tags ?? []),
      ...Object.values(p.spec ?? {}).filter(v => ['string','number'].includes(typeof v))].join(' '));
    if (!tokens.every(t => hay.includes(t))) return false;
    for (const [key, value] of Object.entries(facets)) {
      if (value === '' || value == null) continue;
      const def = (FACET_DEFS[type] ?? []).find(d => d[0] === key);
      const actual = p.spec?.[key];
      if (def?.[2] === 'max') { if (!(actual <= Number(value))) return false; }
      else if (String(actual) !== String(value)) return false;
    }
    return true;
  });
  const measure = p => p.spec?.length ?? p.spec?.height ?? p.spec?.capacityGb ?? p.spec?.watts ?? 0;
  if (sort === 'nombre') results.sort((a, b) => a.model.localeCompare(b.model, 'es'));
  else if (sort === 'medida-asc') results.sort((a, b) => measure(a) - measure(b));
  else if (sort === 'medida-desc') results.sort((a, b) => measure(b) - measure(a));
  else if (sort === 'encaje' && selection) {
    const rank = { ok: 0, tight: 1, unknown: 2, conflict: 3 };
    results.sort((a, b) => rank[assessCandidate(selection, catalog, type, a.id).status]
      - rank[assessCandidate(selection, catalog, type, b.id).status]);
  }
  return results;
}

// Encaje de una candidata con el resto del montaje: solo reglas con
// datos documentados en las fichas; si falta un dato, «sin datos»,
// nunca un encaje inventado.
export function assessCandidate(selection, catalog, type, id) {
  const cand = catalog.getPart(id);
  if (!cand) return { status: 'unknown', reasons: ['Sin ficha'] };
  const get = t => catalog.getPart(t === type ? id : selection?.[t]);
  const box = get('case')?.spec, board = get('board')?.spec;
  const reasons = []; let worst = 'ok';
  const bump = (status, reason) => {
    reasons.push(reason);
    const rank = { ok: 0, unknown: 1, tight: 2, conflict: 3 };
    if (rank[status] > rank[worst]) worst = status;
  };
  const s = cand.spec ?? {};
  if (type === 'gpu' && box?.maxGpu && s.length) {
    const m = box.maxGpu - s.length;
    bump(m < 0 ? 'conflict' : m < 15 ? 'tight' : 'ok',
      m < 0 ? `Supera el hueco de la caja (${s.length} > ${box.maxGpu} mm)`
        : `Cabe en la caja: sobran ${m} mm`);
  }
  if (type === 'cooler' && box?.maxCooler && s.height) {
    const m = box.maxCooler - s.height;
    bump(m < 0 ? 'conflict' : m < 10 ? 'tight' : 'ok',
      m < 0 ? `Demasiado alto para la caja (${s.height} > ${box.maxCooler} mm)`
        : `Altura correcta: sobran ${m} mm`);
  }
  if (type === 'cooler' && s.radiatorClass) {
    // Posición solo si la caja la documenta; si no hay banco para
    // este tamaño, la causa se dice tal cual.
    const positions = radiatorPositionsFor(box, s.radiatorClass);
    bump(!box ? 'unknown' : positions.length ? 'ok' : 'conflict',
      !box ? 'Elige una caja para comprobar dónde va el radiador'
        : positions.length
          ? `Posición documentada en tu caja: ${positions.join(' o ').toLowerCase()} (radiador de ${s.radiatorClass} mm)`
          : `Sin banco compatible en esta caja para un radiador de ${s.radiatorClass} mm`);
  }
  if (type === 'case') {
    const currentCooler = get('cooler')?.spec;
    if (currentCooler?.radiatorClass) {
      const positions = radiatorPositionsFor(s, currentCooler.radiatorClass);
      bump(positions.length ? 'ok' : 'conflict', positions.length
        ? `Tu radiador de ${currentCooler.radiatorClass} mm va en posición ${positions.join(' o ').toLowerCase()}`
        : `Sin banco compatible en esta caja para tu radiador de ${currentCooler.radiatorClass} mm`);
    }
  }
  if (type === 'psu' && box?.maxPsu && s.length) {
    const m = box.maxPsu - s.length;
    bump(m < 0 ? 'conflict' : 'ok', m < 0
      ? `Fuente demasiado larga (${s.length} > ${box.maxPsu} mm)` : 'Largo de fuente correcto');
  }
  if (type === 'psu' && box?.psuForm && s.form)
    bump(box.psuForm === s.form ? 'ok' : 'conflict',
      box.psuForm === s.form ? `Formato ${s.form} admitido por la caja`
        : `La caja pide fuente ${box.psuForm}, esta es ${s.form}`);
  if (type === 'case' && s.forms && board?.form)
    bump(s.forms.includes(board.form) ? 'ok' : 'conflict',
      s.forms.includes(board.form) ? `Admite tu placa ${board.form}`
        : `No admite tu placa ${board.form} (solo ${s.forms.join('/')})`);
  if (type === 'board' && box?.forms && s.form)
    bump(box.forms.includes(s.form) ? 'ok' : 'conflict',
      box.forms.includes(s.form) ? 'La caja admite este formato'
        : `La caja no admite ${s.form}`);
  if (type === 'cpu' && board?.socket && s.socket)
    bump(board.socket === s.socket ? 'ok' : 'conflict',
      board.socket === s.socket ? `Socket ${s.socket} coincide con la placa`
        : `Socket ${s.socket} ≠ placa ${board.socket}`);
  if (type === 'ram' && board?.dimmSlots && s.moduleCount)
    bump(s.moduleCount <= board.dimmSlots ? 'ok' : 'conflict',
      s.moduleCount <= board.dimmSlots
        ? `${s.moduleCount} módulos en ${board.dimmSlots} ranuras`
        : `${s.moduleCount} módulos no caben en ${board.dimmSlots} ranuras`);
  if (type === 'ram' && board?.memory && s.memory)
    bump(board.memory === s.memory ? 'ok' : 'conflict',
      board.memory === s.memory ? `${s.memory} coincide con la placa`
        : `${s.memory} ≠ placa ${board.memory}`);
  const cpu = get('cpu')?.spec, psu = get('psu')?.spec, gpu = get('gpu')?.spec;
  if (type === 'cooler' && s.sockets && cpu?.socket)
    bump(s.sockets.includes(cpu.socket) ? 'ok' : 'conflict',
      s.sockets.includes(cpu.socket) ? `Admite el socket ${cpu.socket}`
        : `No documenta socket ${cpu.socket}`);
  if (type === 'gpu' && s.connector && psu?.connectors)
    bump(psu.connectors.includes(s.connector) ? 'ok' : 'conflict',
      psu.connectors.includes(s.connector)
        ? `La fuente documenta conector ${s.connector}`
        : `La fuente no documenta conector ${s.connector}`);
  if (type === 'psu' && s.connectors && gpu?.connector)
    bump(s.connectors.includes(gpu.connector) ? 'ok' : 'conflict',
      s.connectors.includes(gpu.connector)
        ? `Documenta el conector ${gpu.connector} de tu gráfica`
        : `No documenta el conector ${gpu.connector} de tu gráfica`);
  if (type === 'case' && s.psuForm && psu?.form)
    bump(s.psuForm === psu.form ? 'ok' : 'conflict',
      s.psuForm === psu.form ? `Admite tu fuente ${psu.form}`
        : `Pide fuente ${s.psuForm}, la tuya es ${psu.form}`);
  if (!reasons.length) bump('unknown', 'Sin datos suficientes para valorar el encaje');
  return { status: worst, reasons };
}

// NS017 · Refrigeración en tres subcategorías. La personalizada es
// arquitectura de recepción: ranuras modulares sin piezas propias
// aquí; no se inventan componentes del circuito.
export const COOLING_SUBCATEGORIES = Object.freeze([
  { id: 'aire', label: 'Aire' },
  { id: 'aio', label: 'Líquida AIO' },
  { id: 'personalizada', label: 'Líquida personalizada' },
]);
export const CUSTOM_LOOP_SLOTS = Object.freeze([
  { id: 'deposito', label: 'Depósito', accepts: ['deposito-cilindrico', 'deposito-plano'] },
  { id: 'bomba', label: 'Bomba', accepts: ['bomba'] },
  { id: 'radiador', label: 'Radiador', accepts: ['radiador'] },
  { id: 'bloque-cpu', label: 'Bloque CPU', accepts: ['bloque-cpu'] },
  { id: 'bloque-gpu', label: 'Bloque GPU', accepts: ['bloque-gpu'] },
  { id: 'tubos', label: 'Tubos y racores', accepts: ['tubo-rigido', 'tubo-flexible'] },
]);
export const coolingTypeOf = part =>
  part?.spec?.coolingType ?? (part?.spec?.radiatorClass ? 'aio' : 'aire');
