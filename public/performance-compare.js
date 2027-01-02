import {benchmarkTitle} from './benchmark-identity.js?v=3.49';

// Cuánto rinde una pieza frente a otra en las pruebas donde se midieron las dos,
// con los mismos ajustes: media geométrica de los cocientes. Sin pruebas en
// común no hay resultado: nunca se encadenan campañas distintas.
const mean = logs => (logs.length ? Math.exp(logs.reduce((sum, value) => sum + value, 0) / logs.length) : 0);

const middle = logs => {
  const sorted = [...logs].sort((a, b) => a - b),
    half = sorted.length >> 1;
  return sorted.length % 2 ? sorted[half] : (sorted[half - 1] + sorted[half]) / 2;
};

// Un voto por juego, con su prueba central: un ajuste que desborda la memoria
// de una gráfica no puede decidir el resultado. No cuentan los ajustes en que
// ninguna de las dos llega a 30 FPS. `count` es el número de pruebas usadas.
// Cohorte comprobada: las dos reviews KitGuru de marzo de 2025 comparten
// 1.032 pares idénticos de FPS medio/low y el mismo banco de pruebas.
// Conservamos ambas fuentes, pero no ponderamos dos veces el mismo par.
// No deduplicamos entre otros laboratorios ni campañas por mera igualdad numérica.
const sharedKitGuruMarch2025 = new Set(['kg-rtx5070-2025-03-04', 'kg-rx9070xt-2025-03-05']);

export function gpuRatio(games, model, reference) {
  const byGame = new Map(),
    sharedPairs = new Map();
  let count = 0;
  for (const {name, campaign, profiles} of games)
    for (const [resolution, quality, results, rt] of profiles) {
      const ownRow = results.find(([row]) => row === model),
        otherRow = results.find(([row]) => row === reference),
        own = ownRow?.[1],
        other = otherRow?.[1];
      if (!(own > 0 && other > 0) || Math.max(own, other) < 30) continue;
      const key = benchmarkTitle(name);
      if (sharedKitGuruMarch2025.has(campaign)) {
        const pairKey = JSON.stringify([key, resolution, quality, rt ?? 'unknown', ownRow, otherRow]);
        const original = sharedPairs.get(pairKey);
        if (original && original !== campaign) continue;
        sharedPairs.set(pairKey, campaign);
      }
      byGame.set(key, [...(byGame.get(key) ?? []), Math.log(own / other)]);
      count++;
    }
  return {ratio: mean([...byGame.values()].map(middle)), count, games: byGame.size};
}

// Los procesadores se comparan a 1080p con la gráfica más potente de cada
// prueba, para medir el procesador y no la gráfica. Un voto por juego y
// calidad, aunque se repita en varias campañas. `count` es el número de juegos.
export function cpuRatio(catalog, id, reference) {
  const logs = [];
  let count = 0;
  for (const {tests} of catalog) {
    const byQuality = new Map();
    for (const test of tests) {
      const own = test.processors.indexOf(id),
        other = test.processors.indexOf(reference);
      if (own < 0 || other < 0 || test.resolutions[0] !== '1080p') continue;
      for (const [i, quality] of test.quality.entries()) {
        const row = test.rows[i * test.resolutions.length],
          key = quality.split(' · ')[0];
        byQuality.set(key, [...(byQuality.get(key) ?? []), Math.log(row[own][0] / row[other][0])]);
      }
    }
    if (byQuality.size) count++;
    for (const values of byQuality.values()) logs.push(values.reduce((sum, value) => sum + value, 0) / values.length);
  }
  return {ratio: mean(logs), count};
}

// Misma arquitectura y caché: el primero nunca es más rápido que el segundo
// (menos núcleos o menos frecuencia). Permite dar una cota sin medir la pareja.
const siblings = [
  ['ryzen-5600', 'ryzen-5600x'],
  ['ryzen-5700x', 'ryzen-5800x'],
  ['ryzen-5700x', 'ryzen-5800xt'],
  ['ryzen-5800x', 'ryzen-5800xt'],
  ['ryzen-7500f', 'ryzen-7600'],
  ['ryzen-7500f', 'ryzen-7600x'],
  ['ryzen-7500f', 'ryzen-7700'],
  ['ryzen-7500f', 'ryzen-7700x'],
  ['ryzen-7600', 'ryzen-7600x']
];
// La versión F o KF de un procesador Intel es la misma sin gráfica integrada:
// sirve su prueba si coinciden núcleos, hilos y frecuencia.
export function twin(part, partById) {
  if (part.brand !== 'Intel') return null;
  const other = partById.get(part.id.endsWith('f') ? part.id.slice(0, -1) : part.id + 'f');
  return other && ['cores', 'threads', 'boostGhz'].every(key => part.spec[key] && part.spec[key] === other.spec[key]) ? other.id : null;
}
export const minCpuGames = 4;

// Cuánto rinde un procesador frente a otro, o null sin pruebas suficientes.
// Si solo se conoce una cota, rinde al menos eso: `via` son los modelos medidos.
export function cpuGain(catalog, part, reference, partById) {
  const own = [part.id, twin(part, partById)].filter(Boolean),
    other = [reference.id, twin(reference, partById)].filter(Boolean),
    slower = siblings.filter(([, faster]) => faster === part.id).map(([id]) => id),
    faster = siblings.filter(([id]) => id === reference.id).map(([, id]) => id);
  for (const bound of [false, true]) {
    let best = null;
    for (const a of bound ? [...own, ...slower] : own)
      for (const b of bound ? [...other, ...faster] : other) {
        if (a === b) continue;
        const {ratio, count} = cpuRatio(catalog, a, b);
        if (count >= minCpuGames && (!best || ratio > best.ratio)) best = {ratio, count, bound, via: [a, b]};
      }
    if (best) return best;
  }
  return null;
}
