// Reparto de los enlaces internos hacia las fichas prioritarias. Solo lógica:
// recibe piezas y ofertas vigentes, y no conoce el HTML.
import {nominalStorageGb} from '../public/real-catalog.js';
import {games} from '../public/gaming-data.js';
import {cpuCatalog} from '../public/cpu-gaming.js';
import {gpuRatio} from '../public/performance-compare.js';
import {gpuSummaryOf} from '../public/part-facts.js';
import {parseGpuChip, parseGpuVram} from '../public/gpu-models.js';

// Búsquedas con impresiones y casi sin clics en Search Console (8 a 25-12-2026:
// 5500X3D 132 impresiones/2 clics en su página, 9800X3D 54/0, 5600X 27/0).
// Actualizar con cada revisión: `parts` son ids y `chips`, modelos de gráfica.
export const searchDemand = {
  parts: ['amd-ryzen-5-5500x3d', 'ryzen-9800x3d', 'ryzen-5600x'],
  chips: ['RTX 2060', 'GTX 1660 Super'],
};
// Con menos juegos medidos una ficha no aporta una comparación útil.
export const minTestedGames = 4;

const gamesByModel = new Map();
for (const game of games) {
  for (const [, , rows] of game.profiles) {
    for (const [model] of rows) {
      if (!gamesByModel.has(model)) gamesByModel.set(model, new Set());
      gamesByModel.get(model).add(game.name);
    }
  }
}
const gamesByCpu = new Map();
for (const game of cpuCatalog) {
  for (const id of game.tests.flatMap((run) => run.processors)) {
    if (!gamesByCpu.has(id)) gamesByCpu.set(id, new Set());
    gamesByCpu.get(id).add(game.name);
  }
}
export function testedGames(part) {
  if (part.type === 'cpu') return gamesByCpu.get(part.id)?.size ?? 0;
  if (part.type === 'gpu') return gamesByModel.get(gpuSummaryOf(part)?.model)?.size ?? 0;
  return 0;
}

// Fichas prioritarias: `offer` tiene oferta vigente y foto; `tested`, FPS medidos
// (en gráficas, la ficha de referencia de cada chip que no tiene oferta), y
// `demand`, búsquedas reales. Las fichas solo informativas no entran.
export function priorityParts(products, {hasOffer, hasPhoto = () => true}) {
  const priority = new Map();
  const chipsWithOffer = new Set();
  for (const part of products) {
    if (part.browseOnly || !hasOffer(part) || !hasPhoto(part)) continue;
    priority.set(part.id, 'offer');
    if (part.type === 'gpu') chipsWithOffer.add(gpuSummaryOf(part)?.model);
  }
  for (const part of products) {
    if (part.browseOnly || priority.has(part.id)) continue;
    if (searchDemand.parts.includes(part.id)
      || (part.type === 'gpu' && searchDemand.chips.includes(parseGpuChip(part.model)))) {
      priority.set(part.id, 'demand');
      continue;
    }
    if (testedGames(part) < minTestedGames) continue;
    const summary = part.type === 'gpu' ? gpuSummaryOf(part) : null;
    if (!summary || (summary.id === part.id && !chipsWithOffer.has(summary.model))) priority.set(part.id, 'tested');
  }
  return priority;
}

const referenceGpu = 'RTX 5070';
const ratios = new Map();
function gpuPower(part) {
  const model = gpuSummaryOf(part)?.model;
  if (!model) return null;
  if (!ratios.has(model)) ratios.set(model, model === referenceGpu ? 1 : gpuRatio(games, model, referenceGpu).ratio);
  return ratios.get(model) > 0 ? Math.log2(ratios.get(model)) : null;
}
const log2 = (value) => (value > 0 ? Math.log2(value) : null);
const isWhite = (part) => /\b(white|blanc[oa]|snow|ice)\b/i.test(part.model);
const storageKind = (part) => (/\bHDD\b/.test(part.summary) ? 'HDD' : /\bSATA/.test(part.spec.storage) ? 'SATA' : 'NVMe');

// Lo que hace parecidas a dos piezas de cada tipo: la clase pesa más que todo lo
// demás; `same` son rasgos que coinciden o no y `near`, medidas ya escaladas.
const traits = {
  cpu: (part) => ({kind: part.spec.socket, same: [/X3D/i.test(part.model)], near: [part.spec.cores / 8, part.spec.boostGhz / 2]}),
  gpu: (part) => {
    const vram = parseGpuVram(part.summary) ?? parseGpuVram(part.model);
    return {kind: parseGpuChip(part.model) + '|' + vram, same: [], near: [gpuPower(part), vram / 16, part.spec.tdpW / 300]};
  },
  board: (part) => ({kind: part.spec.socket, same: [part.spec.form, part.spec.memory, /^Wi-Fi/.test(part.spec.wifi ?? '')], near: []}),
  ram: (part) => ({kind: part.spec.memory, same: [part.spec.moduleCount], near: [log2(part.spec.capacityGb), part.spec.testedMt / 2000]}),
  ssd: (part) => ({kind: storageKind(part), same: [], near: [log2(nominalStorageGb(part))]}),
  psu: (part) => ({kind: part.spec.form, same: [part.spec.efficiency], near: [part.spec.watts / 300]}),
  case: (part) => ({kind: part.spec.forms?.[0], same: [isWhite(part)], near: [part.spec.maxGpu / 100]}),
  cooler: (part) => ({kind: part.spec.radiatorClass ?? 'aire', same: [isWhite(part)], near: [part.spec.height / 40]}),
};
function gap(from, to) {
  let total = from.kind === to.kind ? 0 : 2;
  from.same.forEach((value, i) => { total += value === to.same[i] ? 0 : 0.2; });
  from.near.forEach((value, i) => {
    const known = Number.isFinite(value) && Number.isFinite(to.near[i]) && value !== null && to.near[i] !== null;
    total += known ? Math.min(1, Math.abs(value - to.near[i])) : 0.3;
  });
  return total;
}

// Reparte `slots` enlaces por página entre los destinos de su mismo tipo. Primero
// cada destino recibe `min` páginas, las más parecidas; después cada página
// completa con lo más parecido, sin que nadie pase de `cap`. Así una pieza de una
// clase pequeña no se queda sin enlaces ni una popular se los lleva todos. A igual
// parecido va antes la de menor `rank`, y con `maxGap` una página prefiere no
// completar a enlazar algo que no se parece.
// `exclude(página)` devuelve las piezas que esa página ya enlaza.
export function spreadLinks(pages, targets, {slots, min, cap = Infinity, maxGap = Infinity, rank = () => 0, exclude = () => []}) {
  const links = new Map(pages.map((page) => [page.id, []]));
  const byType = (list, type) => list.filter((part) => part.type === type);
  for (const type of new Set(targets.map((part) => part.type))) {
    const from = byType(pages, type).map((part) => ({part, traits: traits[type](part), taken: new Set([part, ...exclude(part)].map(({id}) => id)), left: slots}));
    const to = byType(targets, type).sort((a, b) => a.id.localeCompare(b.id)).map((part) => ({part, traits: traits[type](part), inbound: 0}));
    const limit = Math.min(cap, Math.max(min, Math.ceil(from.length * slots / to.length * 1.5)));
    const pairs = [];
    for (const page of from) for (const target of to) {
      if (!page.taken.has(target.part.id)) pairs.push({page, target, gap: gap(page.traits, target.traits)});
    }
    pairs.sort((a, b) => a.gap - b.gap || rank(a.target.part) - rank(b.target.part)
      || a.target.part.id.localeCompare(b.target.part.id) || a.page.part.id.localeCompare(b.page.part.id));
    const byTarget = new Map(to.map((target) => [target, []]));
    for (const pair of pairs) byTarget.get(pair.target).push(pair);
    const connect = ({page, target, gap: distance}) => {
      if (!page.left || page.taken.has(target.part.id)) return false;
      page.taken.add(target.part.id);
      page.left--;
      target.inbound++;
      links.get(page.part.id).push({part: target.part, distance});
      return true;
    };
    for (let round = 0; round < min; round++) {
      for (const list of byTarget.values()) while (list.length && !connect(list.shift()));
    }
    for (const pair of pairs) if (pair.gap <= maxGap && pair.target.inbound < limit) connect(pair);
  }
  return new Map([...links].map(([id, list]) => [id, list.sort((a, b) => a.distance - b.distance || a.part.id.localeCompare(b.part.id)).map(({part}) => part)]));
}

export const offerSlots = 4;
// Enlaces de cada ficha a fichas prioritarias, además de sus relacionados:
// `offers`, piezas con oferta, y `tested`, en procesadores y gráficas, una con FPS
// medidos o muy buscada que hoy no tiene oferta.
export function priorityLinks(products, priority, {related = new Map(), priceOf} = {}) {
  const offers = spreadLinks(products, products.filter((part) => priority.get(part.id) === 'offer'),
    {slots: offerSlots, min: 8, rank: priceOf, exclude: (part) => related.get(part.id) ?? []});
  // Las muy buscadas entran aquí aunque tengan oferta.
  const measured = products.filter((part) => ['tested', 'demand'].includes(priority.get(part.id))
    || (priority.has(part.id) && searchDemand.parts.includes(part.id)));
  return {
    offers,
    tested: spreadLinks(products, measured, {slots: 1, min: 8, cap: 40, maxGap: 2.6, exclude: (part) => [...related.get(part.id) ?? [], ...offers.get(part.id)]}),
  };
}
