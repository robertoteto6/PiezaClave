import {realById} from './real-catalog-core.js?v=3.49';
import {publishedPrices} from './price-view.js?v=3.49';
import {pcForGpu, pricedCatalog} from './budget-proposal.js?v=3.49';

// «Por juego y FPS» con las ofertas del día: elige la gráfica más barata que
// llega al objetivo y monta alrededor un PC equilibrado. Los FPS siguen siendo
// los medidos; aquí solo se decide qué se compra.
const minTests = 10,
  minGain = 1.05;

export function createGamingProposal({games, gpuModelForPart, gpuCardSpecs}) {
  let rows = null,
    until = 0,
    priced = null,
    byModel = null,
    pcs = null;
  const ratios = new Map();

  // Las ofertas caducan: se relee el catálogo con precio cada minuto como mucho.
  function refresh(now) {
    if (rows === publishedPrices && now < until) return;
    rows = publishedPrices;
    until = now + 60_000;
    priced = pricedCatalog(rows, now);
    byModel = new Map();
    pcs = new Map();
    for (const offer of priced.gpu ?? []) {
      const model = gpuModelForPart(offer.part);
      if (model) byModel.set(model, [...(byModel.get(model) ?? []), offer]);
    }
  }

  // Cuánto rinde una gráfica frente a otra en las pruebas que comparten, con los
  // mismos ajustes: media geométrica de los cocientes, un voto por prueba.
  function compare(model, reference) {
    const key = model + '|' + reference;
    if (!ratios.has(key)) {
      let sum = 0,
        count = 0;
      for (const {profiles} of games)
        for (const [, , results] of profiles) {
          const own = results.find(([name]) => name === model)?.[1],
            other = results.find(([name]) => name === reference)?.[1];
          if (!(own > 0 && other > 0)) continue;
          sum += Math.log(own / other);
          count++;
        }
      ratios.set(key, {ratio: count ? Math.exp(sum / count) : 0, count});
    }
    return ratios.get(key);
  }

  // La propia gráfica si está a la venta; si no, la más barata que la supera.
  function gpuToBuy(model) {
    const own = byModel.get(model);
    if (own) return {model, offers: own, total: own[0].total};
    let best = null;
    for (const [other, offers] of byModel) {
      const {ratio, count} = compare(other, model);
      if (count < minTests || ratio < minGain || (best && best.total <= offers[0].total)) continue;
      best = {model: other, offers, total: offers[0].total, instead: {model, gain: Math.round((ratio - 1) * 100), count}};
    }
    return best;
  }

  return {
    compare,
    // Modelos medidos que están a la venta, con sus ofertas de menor a mayor.
    onSale(now = Date.now()) {
      refresh(now);
      return byModel;
    },
    priced(now = Date.now()) {
      refresh(now);
      return priced;
    },
    // Fila de la prueba que conviene para el objetivo, o null si no hay ofertas.
    choose(options, goal, metric, now = Date.now()) {
      refresh(now);
      if (!byModel.size) return null;
      const reaching = goal === 'max' ? [] : options.filter(row => row[metric] >= goal);
      if (!reaching.length) return [...options].sort((a, b) => b[metric] - a[metric]).find(row => gpuToBuy(row.model)) ?? null;
      let best = null;
      for (const row of reaching) {
        const gpu = gpuToBuy(row.model);
        if (!gpu) continue;
        const direct = !gpu.instead;
        if (!best || gpu.total < best.total || (gpu.total === best.total && direct && !best.direct)) best = {row, total: gpu.total, direct};
      }
      return best?.row ?? null;
    },
    // PC para una gráfica de la prueba, con sus ofertas y su total.
    pc(model, goal, now = Date.now()) {
      refresh(now);
      if (!byModel.size) return null;
      const key = model + '|' + goal;
      if (!pcs.has(key)) {
        const gpu = gpuToBuy(model),
          reference = realById.get(gpuCardSpecs(model)?.id),
          offers = gpu?.offers ?? (reference ? [{part: reference}] : null),
          pc = offers && pcForGpu(offers, goal, priced, rows, now);
        pcs.set(key, pc ? {...pc, model: gpu?.model ?? model, instead: gpu?.instead ?? null} : null);
      }
      return pcs.get(key);
    },
    pricedPsus(now = Date.now()) {
      refresh(now);
      return (priced.psu ?? []).map(({part}) => part).filter(part => /Bronze|Silver|Gold|Platinum/.test(part.spec.efficiency ?? ''));
    }
  };
}
