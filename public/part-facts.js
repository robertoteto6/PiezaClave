import {matchGpu, parseGpuChip, parseGpuVram} from './gpu-models.js?v=3.49';
import {gpuRatioRows, gpuSummaryRows} from './gpu-summary-data.js?v=3.49';

// Datos cortos para elegir sin saber de hardware. Se carga al abrir el buscador.
const entries = gpuSummaryRows.map(([model, id, refVram, level, resolution, games]) => {
  const vram = parseGpuVram(model);
  return {model, id, chip: parseGpuChip(model), vram, refVram: vram ?? refVram, level, resolution, games};
});
export const gpuSummaryOf = part => matchGpu(part, entries);

// Qué se puede anunciar de una gráfica. «jugar»: la resolución recomendable (ocho
// juegos medidos o más). Sin ella, «empezar» solo si todos los juegos que se
// enseñan llegan a 60 FPS de media. Null: no se anuncia ninguna resolución.
export function gpuPlayable(part) {
  const summary = gpuSummaryOf(part);
  if (summary?.level) return {verb: 'jugar', resolution: summary.level};
  return summary?.games.length && summary.games.every(([, fps]) => fps >= 60) ? {verb: 'empezar', resolution: summary.resolution} : null;
}

// Cuánto rinde una gráfica frente a otra en juegos (1,2 = un 20 % más). Null si
// es el mismo modelo o no hay cinco juegos medidos con las dos.
export function gpuChange(part, reference) {
  const [own, other] = [part, reference].map(gpu => entries.indexOf(gpuSummaryOf(gpu)));
  if (own < 0 || other < 0 || own === other) return null;
  const ratio = gpuRatioRows[Math.max(own, other)][Math.min(own, other)] / 1000;
  return ratio ? (own > other ? ratio : 1 / ratio) : null;
}

const number = new Intl.NumberFormat('es-ES', {maximumFractionDigits: 1});
const sizes = {'E-ATX': 'E-ATX', ATX: 'ATX', mATX: 'Micro-ATX', 'Mini-ITX': 'Mini-ITX'};
const facts = {
  cpu: ({cores, boostGhz}) => [cores && cores + ' núcleos', boostGhz && 'hasta ' + number.format(boostGhz) + ' GHz'],
  gpu: (spec, part) => {
    const vram = parseGpuVram(part.summary) ?? parseGpuVram(part.model);
    const playable = gpuPlayable(part);
    return [vram && vram + ' GB de memoria', playable && 'para ' + playable.verb + ' a ' + playable.resolution];
  },
  board: ({form, wifi}) => ['tamaño ' + (sizes[form] ?? form), wifi && (/^sin/i.test(wifi) ? 'sin wifi' : 'con wifi')],
  ram: ({capacityGb, moduleCount, memory, testedMt}) => [
    capacityGb + ' GB' + (moduleCount > 1 ? ' (' + moduleCount + ' × ' + number.format(capacityGb / moduleCount) + ')' : ''),
    memory + (testedMt ? ' a ' + testedMt + ' MT/s' : '')
  ],
  ssd: ({capacity, storage}, part) => [
    capacity,
    /\bHDD\b/.test(part.summary) ? 'disco duro' : /^NVMe/.test(storage) ? 'SSD NVMe' : /\bSATA/.test(storage) ? 'SSD SATA' : ''
  ],
  psu: ({watts, efficiency}) => [watts + ' W', efficiency],
  case: ({forms, maxGpu}) => [
    'para placas ' + sizes[Object.keys(sizes).find(size => forms.includes(size))],
    maxGpu && 'gráficas de hasta ' + number.format(maxGpu) + ' mm'
  ],
  cooler: ({radiatorClass, height}) =>
    radiatorClass ? ['líquida', 'radiador de ' + radiatorClass + ' mm'] : ['por aire', height && number.format(height) + ' mm de alto']
};
export function partFacts(part) {
  const text = (part?.spec && facts[part.type]?.(part.spec, part).filter(Boolean).join(' · ')) || '';
  return text.charAt(0).toUpperCase() + text.slice(1);
}

// Características por las que se busca y que no caben en la línea de datos.
const tags = {
  cpu: ({socket}) => [socket],
  board: ({socket, memory}) => [socket, memory],
  ram: ({cas}) => [cas && 'CL' + cas],
  ssd: (spec, part) => [/\bPCIe \d\.\d/.exec(part.summary)?.[0]],
  psu: ({form, atxVersion, modular}) => [
    form,
    atxVersion && 'ATX ' + atxVersion,
    {'no modular': 'no-modular', 'semi-modular': 'semimodular'}[modular] ?? modular
  ],
  cooler: ({sockets}) => sockets ?? []
};
export const partTags = part => (part?.spec && tags[part.type]?.(part.spec, part).filter(Boolean).join(' ')) || '';
