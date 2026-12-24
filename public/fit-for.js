import {categories} from './builder-common.js?v=3.49';
import {emptySlot, loadCatalogForType, realById, realCandidateChecker} from './real-catalog-core.js?v=3.49';

// «placa para i5 12400f»: cómo encaja cada pieza con las nombradas, sin mirar el montaje.
export const loadFit = types => Promise.all(types.map(type => loadCatalogForType(type, {withImages: false})));

// «RTX 5070» son decenas de modelos: basta con probar los que más piden.
const limits = ['length', 'height', 'thickness', 'psuMin', 'tdpW'];
function hardest(parts) {
  const chosen = new Map();
  for (const part of parts) {
    const {connector, socket, memory, platform, generation} = part.spec;
    chosen.set([connector, socket, memory, platform, generation].join(), part);
  }
  const top = limits.map(key => parts.reduce((max, part) => ((part.spec[key] ?? 0) > (max.spec[key] ?? 0) ? part : max)));
  return new Set([...chosen.values(), ...top]);
}

// 0 encaja, 1 hay algo que comprobar, 2 no encaja (con alguna de las nombradas).
export function fitsFor(ids) {
  const parts = ids.map(id => realById.get(id)).filter(part => part?.spec && !part.browseOnly);
  if (!parts.length) return null;
  const empty = Object.fromEntries(Object.keys(categories).map(slot => [slot, emptySlot])),
    checkers = [...hardest(parts)].map(part => realCandidateChecker({...empty, [part.type]: part.id}));
  return id => {
    let level = 0;
    for (const check of checkers) {
      const review = check(id);
      if (!review || review.issues.length) return 2;
      if (review.warnings.length) level = 1;
    }
    return level;
  };
}
