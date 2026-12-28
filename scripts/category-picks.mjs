// Buenas opciones y tramos de precio de las páginas de categoría. Solo lógica:
// recibe piezas con su oferta vigente y no conoce el HTML.
import {games} from '../public/gaming-data.js';
import {gpuRatio} from '../public/performance-compare.js';
import {gpuSummaryOf} from '../public/part-facts.js';

// Cortes en euros, con el envío incluido, para que cada tramo tenga ofertas.
const bandLimits = {
  cpu: [150, 250, 400], gpu: [500, 1000, 1500], board: [100, 150, 250], ram: [200, 400, 700],
  ssd: [100, 200, 400], psu: [60, 100, 150], case: [60, 100, 150], cooler: [30, 60, 120],
};
const euros = (value) => value.toLocaleString('es-ES', {useGrouping: 'always'}) + ' €';
export function priceBands(type) {
  const limits = bandLimits[type];
  return [
    'Hasta ' + euros(limits[0]),
    ...limits.slice(1).map((limit, i) => `${limits[i].toLocaleString('es-ES', {useGrouping: 'always'})} a ${euros(limit)}`),
    'Más de ' + euros(limits.at(-1)),
  ];
}
export function bandOf(type, cents) {
  const index = bandLimits[type].findIndex((limit) => cents <= limit * 100);
  return index < 0 ? bandLimits[type].length : index;
}

const byPrice = (a, b) => a.cents - b.cents || a.part.id.localeCompare(b.part.id);

// Gráficas: la más barata de cada chip y, de menos a más precio, solo las que
// dan más FPS que la anterior en nuestras pruebas. Entre dos que cuestan casi lo
// mismo queda la que rinde más, y no se salta a una que triplica el precio.
const referenceGpu = 'RTX 5070';
const minGames = 20;
export function gpuPicks(offers) {
  const cheapest = new Map();
  for (const item of [...offers].sort(byPrice)) {
    const summary = gpuSummaryOf(item.part);
    if (!summary?.games.length || cheapest.has(summary.model)) continue;
    const {ratio, games: count} = summary.model === referenceGpu
      ? {ratio: 1, games: minGames} : gpuRatio(games, summary.model, referenceGpu);
    cheapest.set(summary.model, {...item, summary, ratio: count >= minGames ? ratio : 0});
  }
  const picks = [];
  for (const item of cheapest.values()) {
    const last = picks.at(-1);
    if (item.ratio <= (last?.ratio ?? 0) * 1.04) continue;
    if (last && item.cents > last.cents * 3) break;
    if (last && item.cents < last.cents * 1.03) picks.pop();
    picks.push(item);
  }
  return picks.map(({summary, ratio: _ratio, ...item}) => {
    const [game, fps, quality] = summary.games.find(([name]) => name === 'Cyberpunk 2077') ?? summary.games[0];
    return {
      ...item,
      label: summary.level ? 'Para jugar a ' + summary.level : 'Para empezar a ' + summary.resolution,
      facts: `${summary.vram ?? summary.refVram} GB · ${game}: ${fps} FPS a ${summary.resolution} (${quality.split(' · ')[0]})`,
    };
  });
}

// Lo que las guías no cubren con oferta: la más barata de cada clase, sin más mérito.
const cheapestOf = {
  board: [
    [({socket}) => socket === 'LGA1700', 'La más barata para Intel LGA1700'],
    [({socket}) => socket === 'LGA1851', 'La más barata para Intel LGA1851'],
  ],
  case: [[({forms}) => forms?.length === 1 && forms[0] === 'Mini-ITX', 'La Mini-ITX más barata']],
  cooler: [
    [({radiatorClass}) => radiatorClass === 240, 'La líquida de 240 mm más barata'],
    [({radiatorClass}) => radiatorClass === 360, 'La líquida de 360 mm más barata'],
  ],
};
export const maxPicks = 8;
// `curated` son las piezas ya elegidas en guías y ejemplos: [id, motivo], por orden
// de preferencia. Entran las que tienen oferta, repartidas entre los tramos.
export function categoryPicks(type, offers, curated = []) {
  if (type === 'gpu') return gpuPicks(offers).slice(0, maxPicks);
  const byId = new Map(offers.filter(({part}) => !part.browseOnly).map((item) => [item.part.id, item]));
  const pool = new Map();
  const add = (item, label) => item && !pool.has(item.part.id) && pool.set(item.part.id, {...item, label});
  const sorted = [...byId.values()].sort(byPrice);
  for (const [test, label] of cheapestOf[type] ?? []) add(sorted.find(({part}) => test(part.spec ?? {})), label);
  for (const [id, label] of curated) add(byId.get(id), label);
  const bands = new Map();
  for (const item of pool.values()) {
    const band = bandOf(type, item.cents);
    bands.set(band, [...(bands.get(band) ?? []), item]);
  }
  // Una de cada tramo por turnos, hasta completar.
  const picks = [];
  for (let turn = 0; picks.length < Math.min(maxPicks, pool.size); turn++)
    for (const list of bands.values()) if (list[turn] && picks.length < maxPicks) picks.push(list[turn]);
  return picks.sort(byPrice);
}
