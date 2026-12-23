import {slotPartType} from './builder-common.js?v=3.49';
import {nominalStorageGb, realById, realCandidateChecker, realProducts} from './real-catalog-core.js?v=3.49';
import {priceOrderKeys, publishedPrices} from './price-view.js?v=3.49';

// Para cada pieza sin oferta busca otra parecida que sí la tenga: nunca peor en
// lo esencial y sin añadir conflictos al montaje. Solo propone; no cambia nada.

const chipOf = part => {
  const chip = part.model.match(/\b(RTX|GTX|GT|RX|Arc)\s*([AB]?\d{3,4})\s*(XTX|XT|GRE|Ti(?:\s*SUPER)?|SUPER)?\b/i);
  return chip ? chip.slice(1).filter(Boolean).join('').replace(/\s+/g, '').toUpperCase() : null;
};
const memoryOf = part => part.summary.match(/^(\d+) GB/)?.[1] ?? null;
const pcieOf = part => Number(part.summary.match(/PCIe (\d)/)?.[1]) || null;
// B840 pierde frente a B650 y B850 (PCIe y ajustes de CPU): cuenta como gama A.
const chipsetTier = part => {
  if (/\bB840/i.test(part.model)) return 0;
  const letter = part.model.match(/\b([ABHQWXZ])\d{2,3}[A-Z]*\b/i)?.[1].toUpperCase();
  return letter ? {A: 0, H: 0, B: 1, Q: 1, W: 1, X: 2, Z: 2}[letter] : null;
};
const efficiencies = ['Bronze', 'Silver', 'Gold', 'Platinum', 'Titanium'];
const efficiencyOf = part => efficiencies.findIndex(name => part.spec.efficiency?.includes(name));
const isWhite = part => /\b(white|blanc[oa]|snow|ice)\b/i.test(part.model);
const hasWifi = part => /^Wi-Fi/.test(part.spec.wifi ?? '');
const noGraphics = part => /\d(?:K|KS)?F$/i.test(part.model);
// Ryzen con la mitad de caché L3 que su serie: los G, el 5500 y los 8000.
const smallCache = part => part.brand === 'AMD' && /\b(?:5500F?|8\d00F|\d{4}G[TE]?)$/i.test(part.model);
const twinTower = part => /doble torre|torre doble|dos torres/i.test(part.summary);
const color = (from, to) => (isWhite(from) === isWhite(to) ? 0 : 0.4);
const least = (from, to, key) => !Number.isFinite(from.spec[key]) || to.spec[key] >= from.spec[key];

// Lo que no cambia al buscar una pieza parecida. Al arreglar un conflicto sí
// puede cambiar: es justo lo que no encaja.
const platform = {cpu: ['socket'], board: ['socket', 'memory', 'form'], ram: ['memory'], ssd: ['storage'], psu: ['form']};
const samePlatform = (from, to) => (platform[from.type] ?? []).every(key => from.spec[key] === to.spec[key]);

// Cada regla devuelve null si la pieza no sirve como sustituta, o cuánto se
// aleja de la original. Ese recargo se aplica al precio al ordenar.
export const distance = {
  cpu(from, to, chosen) {
    if (!least(from, to, 'cores') || !least(from, to, 'threads')) return null;
    if ((to.spec.boostGhz ?? 0) < (from.spec.boostGhz ?? 0) - 0.2) return null;
    if (/X3D/i.test(from.model) && !/X3D/i.test(to.model)) return null;
    if (smallCache(to) && !smallCache(from)) return null;
    const loses = noGraphics(to) && !noGraphics(from);
    if (loses && !realById.has(chosen.gpu)) return null;
    return (loses ? 0.1 : 0) + (to.spec.tdpW > from.spec.tdpW ? 0.2 : 0);
  },
  gpu(from, to) {
    const chip = chipOf(from);
    return chip && chip === chipOf(to) && memoryOf(from) === memoryOf(to) ? 0 : null;
  },
  board(from, to) {
    if ((hasWifi(from) && !hasWifi(to)) || !least(from, to, 'nvmeSlots') || !least(from, to, 'dimmSlots')) return null;
    const before = chipsetTier(from),
      after = chipsetTier(to);
    if (before !== null && (after === null || after < before)) return null;
    return color(from, to) + (least(from, to, 'sataPorts') ? 0 : 0.1);
  },
  ram(from, to) {
    if (!least(from, to, 'capacityGb')) return null;
    // Entre DDR4 y DDR5 la velocidad no se compara: basta la habitual de cada una.
    if (
      from.spec.memory === to.spec.memory ? !least(from, to, 'testedMt') : !(to.spec.testedMt >= (to.spec.memory === 'DDR5' ? 5600 : 3200))
    )
      return null;
    return color(from, to) + (from.spec.moduleCount === to.spec.moduleCount ? 0 : 0.3) + (to.spec.cas > from.spec.cas ? 0.05 : 0);
  },
  ssd(from, to) {
    if (!((nominalStorageGb(to) ?? 0) >= (nominalStorageGb(from) ?? Infinity))) return null;
    const before = pcieOf(from),
      after = pcieOf(to);
    if (before && after && after < before) return null;
    return before && !after ? 0.15 : 0;
  },
  psu(from, to) {
    if (!least(from, to, 'watts')) return null;
    if (from.spec.connectors?.some(connector => !to.spec.connectors?.includes(connector))) return null;
    const worse = efficiencyOf(from) - efficiencyOf(to);
    return (worse > 0 ? worse * 0.15 : 0) + (from.spec.modular === 'modular' && to.spec.modular !== 'modular' ? 0.1 : 0);
  },
  case(from, to) {
    if (from.spec.forms.some(form => !to.spec.forms.includes(form)) || Boolean(from.spec.backConnect) !== Boolean(to.spec.backConnect))
      return null;
    // Una caja pequeña no se cambia por otra de un tamaño mayor.
    if (to.spec.forms.includes('mATX') && !from.spec.forms.includes('mATX')) return null;
    return color(from, to) + (least(from, to, 'maxGpu') ? 0 : 0.1) + (least(from, to, 'maxCooler') ? 0 : 0.1);
  },
  cooler(from, to) {
    if (Boolean(from.spec.radiatorClass) !== Boolean(to.spec.radiatorClass)) return null;
    if (from.spec.radiatorClass) return least(from, to, 'radiatorClass') ? color(from, to) : null;
    if (twinTower(from) && !twinTower(to)) return null;
    return to.spec.height >= from.spec.height * 0.9 ? color(from, to) : null;
  }
};

// Sustitutas posibles de una pieza, de la mejor a la peor.
export function pricedCandidates(part, chosen, rows = publishedPrices, now = Date.now()) {
  const same = realProducts.filter(other => other.type === part.type && other.id !== part.id && !other.browseOnly);
  const keys = priceOrderKeys(same, rows, now);
  return same
    .flatMap(other => {
      const [pending, total] = keys.get(other.id) ?? [1];
      const gap = pending || !samePlatform(part, other) ? null : distance[part.type](part, other, chosen);
      return gap === null ? [] : [{part: other, total, score: total * (1 + gap)}];
    })
    .sort((a, b) => a.score - b.score || a.part.id.localeCompare(b.part.id));
}

// Propuesta para los huecos indicados. Cada cambio se comprueba sobre el
// montaje con los anteriores ya puestos, para que encajen entre sí.
export function pricedAlternatives(chosen, slots, rows = publishedPrices, now = Date.now()) {
  let next = {...chosen};
  const found = [],
    unresolved = [];
  for (const slot of slots) {
    const from = realById.get(chosen[slot]);
    if (!from || from.browseOnly) continue;
    const check = realCandidateChecker(next, {slot}),
      before = check(from.id);
    let pick = null;
    for (const candidate of pricedCandidates(from, next, rows, now)) {
      const after = check(candidate.part.id);
      if (after.issues.some(issue => !before.issues.includes(issue))) continue;
      const clean = after.warnings.every(warning => before.warnings.includes(warning));
      if (clean) pick = candidate;
      else pick ??= candidate;
      if (clean) break;
    }
    if (pick) {
      found.push({slot, from, to: pick.part, total: pick.total});
      next = {...next, [slot]: pick.part.id};
    } else unresolved.push({slot, from});
  }
  return {found, unresolved, next};
}

// Para comprobar que encajan hacen falta también las notas de placa y caja,
// que llegan con sus fichas.
export const typesToLoad = slots => [...new Set([...slots.map(slotPartType), 'board', 'case'])];
