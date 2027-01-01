// Motor único del cuello de botella: lo usan /cuello-de-botella/ y la portada.
// Por juego compara los FPS medidos que permite cada pieza: los del procesador,
// con una gráfica muy potente, y los de la gráfica, con un procesador potente.
// Una comparación de pruebas distintas es orientativa, no un techo de CPU.
// Si existe la pareja medida a esa resolución, se muestra sin inventar el límite.

import {profileRtMode} from './benchmark-rt.js?v=3.49';
import {benchmarkTitle} from './benchmark-identity.js?v=3.49';

export const resolutions = ['1080p', '1440p', '4K'];
// Las dos cifras salen de pruebas distintas: por debajo de un 15 % no se distingue.
export const margin = 1.15;
// Con la gráfica al límite, a partir de aquí sobra mucho procesador.
export const mismatch = 3;
export const minGames = 3;

const cpuRt = quality =>
  /\b(?:sin RT|RT desactivado|sin Ray Tracing)\b/i.test(quality) ? false : /\bRT\b|Ray Tracing/i.test(quality) ? true : null;
const isMedium = quality => /^(?:Medio|Medium)\b/.test(quality);
const gameKey = name =>
  benchmarkTitle(name)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');

// Junta las pruebas de los modelos pedidos en lo mínimo para calcular.
// `cpus`: {id, name, via?}; `via` es el modelo medido si es el mismo chip.
// `gpus`: nombres de los modelos de gráfica de las pruebas.
export function bottleneckData({cpuCatalog, games, labs, cpus, gpus}) {
  const sources = [],
    wantedGpu = new Set(gpus),
    measured = new Map(cpus.map(({id, via}) => [id, via ?? id]));
  function source(label, url) {
    const found = sources.findIndex(item => item.label === label && item.url === url);
    return found >= 0 ? found : sources.push({label, url}) - 1;
  }
  const list = [];
  for (const {name, tests} of cpuCatalog) {
    const byResolution = {};
    const entries = games.filter(entry => gameKey(entry.name) === gameKey(name));
    for (const resolution of resolutions) {
      const profiles = [];
      for (const entry of entries)
        for (const profile of entry.profiles) {
          const [tested, quality, results] = profile;
          if (tested !== resolution) continue;
          const fps = Object.fromEntries(results.filter(([model]) => wantedGpu.has(model)).map(([model, average]) => [model, average]));
          if (!Object.keys(fps).length) continue;
          profiles.push({
            quality,
            medium: isMedium(quality),
            rt: profileRtMode(profile) === 'unknown' ? null : profileRtMode(profile) !== 'off',
            source: source(labs[entry.lab].name + ' · ' + entry.date, entry.url),
            referenceCpu: entry.cpu ?? 'No documentado',
            scene: entry.doc?.scene ?? null,
            techspot: entry.lab === 'ts',
            count: results.length,
            fps
          });
        }
      // Sin trazado de rayos, con la calidad alta y, a igualdad, del mismo medio
      // que las pruebas de procesador.
      const rank = value => (value === false ? 0 : value === null ? 1 : 2);
      profiles.sort((a, b) => rank(a.rt) - rank(b.rt) || a.medium - b.medium || b.techspot - a.techspot || b.count - a.count);
      if (profiles.length) byResolution[resolution] = profiles.map(({techspot: _, count: __, ...profile}) => profile);
    }
    const processor = [],
      paired = [];
    // Índice posicional exacto: fila por calidad/resolución, columnas por
    // gráfica y CPU. La primera GPU es una referencia, nunca un techo físico.
    for (const test of [...tests].reverse())
      for (const [index, quality] of test.quality.entries())
        for (const [ri, testedResolution] of test.resolutions.entries()) {
          const row = test.rows[index * test.resolutions.length + ri];
          if (!row || !test.graphics?.length) continue;
          for (const [gi, referenceGpu] of test.graphics.entries()) {
            if (gi !== 0 && !wantedGpu.has(referenceGpu)) continue;
            const fps = {},
              samples = {};
            for (const [id, model] of measured) {
              const at = test.processors.indexOf(model);
              const sample = at >= 0 ? row[gi * test.processors.length + at] : null;
              if (sample) {
                fps[id] = sample[0];
                if (wantedGpu.has(referenceGpu)) samples[id] = sample;
              }
            }
            if (!Object.keys(fps).length) continue;
            const record = {
              quality,
              resolution: testedResolution,
              scene: test.doc?.scene ?? null,
              referenceGpu,
              high: test.quality.length > 1 ? index > 0 : !isMedium(quality),
              rt: cpuRt(quality),
              source: source(test.credit, test.source)
            };
            if (gi === 0) processor.push({...record, fps});
            if (Object.keys(samples).length && resolutions.includes(testedResolution))
              paired.push({...record, samples, lowLabel: test.lowLabel ?? '1% low'});
          }
        }
    if (processor.length && (Object.keys(byResolution).length || paired.length))
      list.push({name, cpu: processor, gpu: byResolution, paired});
  }
  return {sources, games: list};
}

// Se prefiere la misma resolución y una calidad comparable. Sin ella, la
// referencia CPU de otra resolución se muestra como dato contextual sin voto.
function processorTest(tests, id, profile, resolution) {
  const own = tests.filter(test => id in test.fps);
  if (!own.length) return null;
  const exact = own.filter(test => test.resolution === resolution);
  const candidates = exact.length ? exact : own.filter(test => test.resolution === '1080p');
  if (!candidates.length) return own[0];
  const high = !profile.medium;
  return (
    candidates.find(test => test.high === high && test.rt === profile.rt) ?? candidates.find(test => test.high === high) ?? candidates[0]
  );
}

export function limitOf(cpuFps, gpuFps) {
  const ratio = cpuFps / gpuFps;
  return ratio >= margin ? 'gpu' : ratio <= 1 / margin ? 'cpu' : 'even';
}

const median = values => {
  const sorted = [...values].sort((a, b) => a - b),
    half = sorted.length >> 1;
  return sorted.length % 2 ? sorted[half] : (sorted[half - 1] + sorted[half]) / 2;
};

// `verdict`: cpu, gpu, even, mixed o few (menos de tres juegos).
export function bottleneck(data, cpuId, gpuModel, resolution) {
  const rows = [];
  for (const game of data.games) {
    const direct = (game.paired ?? []).filter(
      test => test.referenceGpu === gpuModel && test.resolution === resolution && cpuId in test.samples
    );
    if (direct.length) {
      const test = direct.find(item => item.high) ?? direct[0];
      const [average, low] = test.samples[cpuId];
      rows.push({
        game: game.name,
        measured: true,
        average,
        low,
        lowLabel: test.lowLabel,
        quality: test.quality,
        resolution: test.resolution,
        source: data.sources[test.source],
        limit: 'measured'
      });
      continue;
    }
    const profile = game.gpu[resolution]?.find(item => gpuModel in item.fps),
      test = profile && processorTest(game.cpu, cpuId, profile, resolution);
    if (!test) continue;
    const cpu = test.fps[cpuId],
      gpu = profile.fps[gpuModel];
    const comparable =
      test.resolution === resolution &&
      test.high === !profile.medium &&
      test.rt !== null &&
      profile.rt !== null &&
      test.rt === profile.rt &&
      test.scene &&
      test.scene === profile.scene &&
      test.quality === profile.quality;
    rows.push({
      game: game.name,
      cpu,
      gpu,
      limit: comparable ? limitOf(cpu, gpu) : 'context',
      cpuQuality: test.quality,
      gpuQuality: profile.quality,
      cpuResolution: test.resolution,
      cpuReferenceGpu: test.referenceGpu,
      gpuResolution: resolution,
      gpuReferenceCpu: profile.referenceCpu,
      cpuSource: data.sources[test.source],
      gpuSource: data.sources[profile.source]
    });
  }
  const counts = {cpu: 0, gpu: 0, even: 0};
  const comparable = rows.filter(row => Object.hasOwn(counts, row.limit));
  for (const row of comparable) counts[row.limit]++;
  const total = comparable.length,
    verdict =
      total < minGames
        ? rows.some(row => row.measured)
          ? 'measured'
          : 'few'
        : counts.cpu > total / 2
          ? 'cpu'
          : counts.gpu > total / 2
            ? 'gpu'
            : counts.even >= total / 2
              ? 'even'
              : 'mixed';
  const headroom = total ? median(comparable.map(row => row.cpu / row.gpu)) : 0;
  // Lo que merece un aviso: el procesador frena o la gráfica se queda muy corta.
  // En 4K la gráfica siempre manda: ahí no dice nada de las piezas.
  // Una alerta describe únicamente un indicio, no recomendación de compra.
  const warning = verdict === 'cpu' ? 'cpu' : verdict === 'gpu' && resolution !== '4K' && headroom >= mismatch ? 'gpu' : null;
  return {rows, counts, verdict, warning};
}

export function verdictText({rows, counts, verdict, warning}, cpu, gpu, resolution) {
  const total = counts.cpu + counts.gpu + counts.even;
  const of = count => count + ' de ' + total + ' comparaciones comparables';
  if (!rows.length)
    return {
      title: 'No hay pruebas suficientes',
      text: 'Ningún juego tiene datos de ambas piezas para comparar a ' + resolution + '. Prueba otra resolución.'
    };
  if (verdict === 'measured')
    return {
      title: 'Rendimiento medido de la combinación',
      text:
        'Mostramos las pruebas directas de ' +
        cpu +
        ' y ' +
        gpu +
        ' a ' +
        resolution +
        '. Una cifra de FPS no identifica por sí sola el componente limitante.'
    };
  if (verdict === 'few')
    return {
      title: 'Pocas pruebas comparables para estimar el límite',
      text:
        'Hay ' +
        total +
        ' comparaciones con resolución, escena, ajustes y RT compatibles. Las demás cifras son referencias de pruebas distintas, no FPS de tu montaje.'
    };
  const caution = ' Es una estimación a partir de pruebas distintas, no un cuello de botella medido.';
  if (verdict === 'cpu')
    return {
      title: 'Posible límite del procesador',
      text: 'A ' + resolution + ', ' + of(counts.cpu) + ' apuntan a un posible límite de CPU.' + caution
    };
  if (verdict === 'gpu')
    return {
      title: warning ? 'Posible desajuste de GPU' : 'Posible límite de la gráfica',
      text: 'A ' + resolution + ', ' + of(counts.gpu) + ' apuntan a un posible límite de GPU.' + caution
    };
  if (verdict === 'even')
    return {
      title: 'Referencias de rendimiento próximas',
      text: 'A ' + resolution + ', ' + of(counts.even) + ' tienen menos de un 15 % de diferencia.' + caution
    };
  return {
    title: 'Depende del juego',
    text:
      'A ' +
      resolution +
      ': ' +
      counts.cpu +
      ' posibles límites CPU, ' +
      counts.gpu +
      ' GPU y ' +
      counts.even +
      ' referencias próximas.' +
      caution
  };
}

// Procesadores de sobremesa con prueba propia o del mismo chip.
export function testedProcessors(parts, cpuCatalog, twin) {
  const measured = new Set(cpuCatalog.flatMap(({tests}) => tests.flatMap(test => test.processors))),
    byId = new Map(parts.map(part => [part.id, part]));
  return parts.flatMap(part => {
    if (part.type !== 'cpu') return [];
    const id = measured.has(part.id) ? part.id : twin(part, byId);
    return id && measured.has(id)
      ? [{id: part.id, name: part.model, ...(id === part.id ? {} : {via: id, viaName: byId.get(id).model})}]
      : [];
  });
}
