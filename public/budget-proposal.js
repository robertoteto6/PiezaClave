import {nominalStorageGb, realChecks, realProducts, realCandidateChecker, emptySlot} from './real-catalog-core.js?v=3.49';
import {cheapestBasket, priceOrderKeys, publishedPrices} from './price-view.js?v=3.49';

// PC completo para un importe libre: la mejor gráfica que cabe en él y, con lo
// que sobre, mejor procesador y más disco. Solo usa piezas con oferta vigente y
// que encajan sin avisos.

// De más básica a más potente, según las campañas de rendimiento de gaming-data.js.
// Cada gráfica se junta con plataformas de su altura, de la mínima a la máxima.
const graphics = [
  {chip: /^Arc A380/, memory: 6, platforms: [0, 0], ssd: 500},
  {chip: /RTX 3050/, memory: 8, platforms: [0, 0], ssd: 500},
  {chip: /^Arc B570/, memory: 10, platforms: [0, 1], ssd: 500},
  {chip: /RX 7600 (?!XT)/, memory: 8, platforms: [0, 1], ssd: 500},
  {chip: /RTX 5060 (?!Ti)/, memory: 8, platforms: [0, 2], ssd: 500},
  {chip: /RTX 5060 Ti(?!.*16 ?G)/, memory: 8, platforms: [1, 2], ssd: 500},
  {chip: /RX 9060 XT|RTX 5060 Ti/, memory: 16, platforms: [1, 3], ssd: 1000},
  {chip: /RTX 5070 (?!Ti)|RX 9070 (?!XT|GRE)/, memory: 12, platforms: [2, 4], ssd: 1000},
  {chip: /RX 9070 XT/, memory: 16, platforms: [2, 4], ssd: 1000},
  {chip: /RTX 5070 Ti/, memory: 16, platforms: [3, 4], ssd: 1000},
  {chip: /RTX 5080/, memory: 16, platforms: [4, 4], ssd: 1000}
];
const platforms = [
  {cpu: /^Ryzen 5 5500/, board: /A520|B550/, ram: 16},
  {cpu: /^Ryzen 5 5600(?!G)/, board: /B550/, ram: 16},
  {cpu: /^Ryzen 7 5[78]00X(?!3D)/, board: /B550/, ram: 32},
  {cpu: /^Ryzen 5 (?:7600|9600)/, board: /B[68]50/, ram: 32},
  {cpu: /^Ryzen 7 (?:7800X3D|9700X)/, board: /B[68]50/, ram: 32}
];
// Procesadores que rinden más en juegos, para cuando el presupuesto da de sobra.
const fasterCpus = [/^Ryzen 7 9800X3D/, /^Ryzen 7 7800X3D/];
const sizes = [2000, 1000, 500];
const memoryOf = part => Number(part.summary.match(/^(\d+) GB/)?.[1]);
const graphicsWatts = part => Math.max(550, part.spec.psuMin ?? 750);
// Placas con todas sus ranuras M.2 en PCIe 3.0, como las A520.
const onlyGen3 = part => {
  const gens = [...(part.spec.nvmeLinks ?? []).join(' ').matchAll(/PCIe\s*(\d+)\.0/gi)].map(([, gen]) => Number(gen));
  return gens.length > 0 && Math.max(...gens) <= 3;
};
const includedFans = part => /(?:^|\D)[2-9] ventiladores/.test(part.summary);

export function pricedCatalog(rows = publishedPrices, now = Date.now()) {
  const keys = priceOrderKeys(realProducts, rows, now),
    byType = {};
  for (const part of realProducts) {
    const [pending, total] = keys.get(part.id) ?? [1];
    if (!pending && !part.browseOnly) (byType[part.type] ??= []).push({part, total});
  }
  for (const list of Object.values(byType)) list.sort((a, b) => a.total - b.total || a.part.id.localeCompare(b.part.id));
  return byType;
}

const chipFits = (rule, part) => rule.chip.test(part.model.replace(/^(?:.*?)(?=Arc |RTX |RX )/, '')) && memoryOf(part) >= rule.memory;

// La placa más barata puede ser PCIe 3.0 y no tener un SSD de su velocidad con
// oferta: entonces se prueba con las que admiten PCIe 4.0.
function assemble(isGpu, platform, ssdGb, priced, cpu = platform.cpu) {
  return (
    assembleWith(() => true, isGpu, platform, ssdGb, priced, cpu) ??
    assembleWith(part => !onlyGen3(part), isGpu, platform, ssdGb, priced, cpu)
  );
}

function assembleWith(isBoard, isGpu, platform, ssdGb, priced, cpu) {
  let build = Object.fromEntries(['cpu', 'gpu', 'board', 'ram', 'ssd', 'psu', 'case', 'cooler'].map(type => [type, emptySlot]));
  const parts = {};
  const rules = {
    gpu: isGpu,
    cpu: part => cpu.test(part.model),
    board: part =>
      part.spec.socket === parts.cpu.spec.socket && platform.board.test(part.model) && part.spec.form !== 'Mini-ITX' && isBoard(part),
    ram: part =>
      part.spec.memory === parts.board.spec.memory &&
      part.spec.moduleCount === 2 &&
      part.spec.capacityGb === platform.ram &&
      part.spec.testedMt >= (part.spec.memory === 'DDR5' ? 5600 : 3200),
    ssd: part =>
      part.spec.storage === 'NVMe 2280' &&
      (onlyGen3(parts.board) ? /PCIe [345]/ : /PCIe [45]/).test(part.summary) &&
      nominalStorageGb(part) >= ssdGb,
    psu: part =>
      part.spec.form === 'ATX' &&
      part.spec.watts >= graphicsWatts(parts.gpu) &&
      /Bronze|Silver|Gold|Platinum/.test(part.spec.efficiency ?? ''),
    cooler: part => !part.spec.radiatorClass && part.spec.height >= 150,
    case: part => part.spec.psuForm === 'ATX' && includedFans(part)
  };
  for (const [type, fits] of Object.entries(rules)) {
    const check = realCandidateChecker(build);
    const pick = (priced[type] ?? []).find(({part}) => fits(part) && check(part.id)?.passes);
    if (!pick) return null;
    parts[type] = pick.part;
    build = {...build, [type]: pick.part.id};
  }
  const {issues, warnings} = realChecks(build);
  return issues.length || warnings.length ? null : {build, parts: Object.keys(build).map(type => parts[type])};
}

function basketOf(parts, rows, now) {
  const ids = new Set(parts.map(part => part.id));
  return cheapestBasket(
    parts,
    rows.filter(row => ids.has(row?.productId)),
    now
  );
}

// Gráficas que no están en la tabla: por su consumo.
const platformsByPower = watts => (watts < 140 ? [0, 0] : watts < 200 ? [0, 1] : watts < 320 ? [2, 4] : [4, 4]);

// Plataformas mínima y máxima que se juntan con una gráfica (0 a 4).
export const platformsForGpu = part => graphics.find(rule => chipFits(rule, part))?.platforms ?? platformsByPower(part.spec.tdpW ?? 0);

// PC alrededor de una gráfica concreta. El procesador depende de los FPS que se
// buscan: para 60 basta uno sencillo; para 240 hace falta uno rápido.
export function pcForGpu(gpus, fps, priced, rows = publishedPrices, now = Date.now()) {
  const [{part}] = gpus,
    [min, max] = platformsForGpu(part),
    level = fps === 'max' ? max : fps >= 200 ? 4 : fps > 75 ? Math.max(min, 1) : min,
    // Si una plataforma se queda sin ofertas, la siguiente mejor y luego la anterior.
    levels = [level, ...[...platforms.keys()].filter(i => i > level), ...[...platforms.keys()].filter(i => i < level).reverse()];
  for (const size of [1000, 500])
    for (const i of levels) {
      const option = assemble(() => true, platforms[i], size, {...priced, gpu: gpus});
      if (option) return {...option, basket: basketOf(option.parts, rows, now)};
    }
  return null;
}

// Devuelve el mejor montaje que no pasa del límite o, si no llega, el más barato.
export function budgetProposal(limitCents, rows = publishedPrices, now = Date.now()) {
  const priced = pricedCatalog(rows, now);
  let cheapest = null;
  for (const rule of [...graphics].reverse())
    for (let level = rule.platforms[1]; level >= rule.platforms[0]; level--)
      for (const cpu of level === platforms.length - 1 ? [...fasterCpus, undefined] : [undefined])
        for (const size of sizes) {
          if (size < rule.ssd) continue;
          const option = assemble(part => chipFits(rule, part), platforms[level], size, priced, cpu);
          if (!option) continue;
          const basket = basketOf(option.parts, rows, now),
            proposal = {...option, basket, total: basket.total, fits: basket.total <= limitCents};
          if (proposal.fits) return proposal;
          if (!cheapest || proposal.total < cheapest.total) cheapest = proposal;
        }
  return cheapest;
}

// «1.200», «1200 €», «1500eur», «1.200,50» o «1200.50»: en céntimos, o null si no es un importe.
export function parseEuros(raw) {
  const match = /^(\d{1,3}(?:([., ])\d{3})(?:\2\d{3})*|\d{1,6})(?:[.,](\d{1,2}))?$/.exec(raw.replace(/€|euros?|eur/i, '').trim());
  if (!match) return null;
  return Number(match[1].replace(/\D/g, '')) * 100 + Number((match[3] ?? '').padEnd(2, '0')) || null;
}

// Para montar pieza a pieza: la altura de un procesador (0 a 4) y las gráficas
// que le corresponden, de más básica a más potente. Entran también las del escalón
// anterior: con un procesador medio o alto, una gráfica más barata sigue teniendo sentido.
export function platformOfCpu(part) {
  if (!part) return 2;
  const level = platforms.findIndex(({cpu}) => cpu.test(part.model)),
    {threads, boostGhz} = part.spec;
  if (level >= 0) return level;
  return /X3D/.test(part.model) || (threads >= 16 && boostGhz >= 5) ? 4 : boostGhz >= 5 ? 3 : boostGhz >= 4.3 ? 1 : 0;
}
export const graphicsForPlatform = level =>
  graphics.filter(({platforms: [min, max]}) => level >= min && level <= max + (level > 1)).map(rule => part => chipFits(rule, part));
