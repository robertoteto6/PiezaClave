// Motor único del cuello de botella: lo usan /cuello-de-botella/ y la portada.
// Por juego compara los FPS medidos que permite cada pieza: los del procesador,
// con una gráfica muy potente, y los de la gráfica, con un procesador potente.
// No estima ni interpola. Sin las dos pruebas, el juego no cuenta.

export const resolutions = ['1080p', '1440p', '4K'];
// Las dos cifras salen de pruebas distintas: por debajo de un 15 % no se distingue.
export const margin = 1.15;
// Con la gráfica al límite, a partir de aquí sobra mucho procesador.
export const mismatch = 3;
export const minGames = 3;

const hasRt = quality => /(?<!sin )\bRT\b|Ray Tracing/i.test(quality);
const isMedium = quality => /^(?:Medio|Medium)\b/.test(quality);
const gameKey = name => name.toLowerCase().replace(/[^a-z0-9]/g, '');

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
        for (const [tested, quality, results] of entry.profiles) {
          if (tested !== resolution) continue;
          const fps = Object.fromEntries(results.filter(([model]) => wantedGpu.has(model)).map(([model, average]) => [model, average]));
          if (!Object.keys(fps).length) continue;
          profiles.push({
            quality,
            medium: isMedium(quality),
            rt: hasRt(quality),
            source: source(labs[entry.lab].name + ' · ' + entry.date, entry.url),
            techspot: entry.lab === 'ts',
            count: results.length,
            fps
          });
        }
      // Sin trazado de rayos, con la calidad alta y, a igualdad, del mismo medio
      // que las pruebas de procesador.
      profiles.sort((a, b) => a.rt - b.rt || a.medium - b.medium || b.techspot - a.techspot || b.count - a.count);
      if (profiles.length) byResolution[resolution] = profiles.map(({techspot: _, count: __, ...profile}) => profile);
    }
    if (!Object.keys(byResolution).length) continue;
    const processor = [];
    // La prueba más reciente va al final del catálogo: se mira primero.
    for (const test of [...tests].reverse())
      for (const [index, quality] of test.quality.entries()) {
        const row = test.rows[index * test.resolutions.length],
          fps = {};
        for (const [id, model] of measured) {
          const at = test.processors.indexOf(model);
          if (at >= 0) fps[id] = row[at][0];
        }
        if (Object.keys(fps).length)
          processor.push({
            quality,
            high: test.quality.length > 1 ? index > 0 : !isMedium(quality),
            rt: hasRt(quality),
            source: source(test.credit, test.source),
            fps
          });
      }
    if (processor.length) list.push({name, cpu: processor, gpu: byResolution});
  }
  return {sources, games: list};
}

// La prueba de procesador más parecida a la de la gráfica. Con trazado de rayos
// solo en la del procesador, se usa la media: la otra le exigiría de más.
function processorTest(tests, id, profile) {
  const own = tests.filter(test => id in test.fps);
  if (!own.length) return null;
  const high = !profile.medium && (profile.rt || !own.some(test => test.high && test.rt));
  return own.find(test => test.high === high) ?? own[0];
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
    const profile = game.gpu[resolution]?.find(item => gpuModel in item.fps),
      test = profile && processorTest(game.cpu, cpuId, profile);
    if (!test) continue;
    const cpu = test.fps[cpuId],
      gpu = profile.fps[gpuModel];
    rows.push({
      game: game.name,
      cpu,
      gpu,
      limit: limitOf(cpu, gpu),
      cpuQuality: test.quality,
      gpuQuality: profile.quality,
      cpuSource: data.sources[test.source],
      gpuSource: data.sources[profile.source]
    });
  }
  const counts = {cpu: 0, gpu: 0, even: 0};
  for (const row of rows) counts[row.limit]++;
  const total = rows.length,
    verdict =
      total < minGames
        ? 'few'
        : counts.cpu > total / 2
          ? 'cpu'
          : counts.gpu > total / 2
            ? 'gpu'
            : counts.even >= total / 2
              ? 'even'
              : 'mixed';
  const headroom = total ? median(rows.map(row => row.cpu / row.gpu)) : 0;
  // Lo que merece un aviso: el procesador frena o la gráfica se queda muy corta.
  // En 4K la gráfica siempre manda: ahí no dice nada de las piezas.
  const warning = verdict === 'cpu' ? 'cpu' : verdict === 'gpu' && resolution !== '4K' && headroom >= mismatch ? 'gpu' : null;
  return {rows, counts, verdict, warning};
}

export function verdictText({rows, counts, verdict, warning}, cpu, gpu, resolution) {
  const of = count => count + ' de ' + rows.length + ' juegos';
  if (!rows.length)
    return {
      title: 'No hay pruebas suficientes',
      text: 'Ningún juego tiene medidos a la vez tu ' + cpu + ' y tu ' + gpu + ' a ' + resolution + '. Prueba otra resolución.'
    };
  if (verdict === 'few')
    return {
      title: 'Pocas pruebas para dar un veredicto',
      text:
        'Solo hay ' + rows.length + (rows.length > 1 ? ' juegos medidos' : ' juego medido') + ' con las dos piezas a ' + resolution + '.'
    };
  if (verdict === 'cpu')
    return {
      title: 'Cuello de botella: el procesador frena a tu gráfica',
      text: 'A ' + resolution + ', en ' + of(counts.cpu) + ' tu ' + cpu + ' no llega a los FPS que daría la ' + gpu + '.'
    };
  if (verdict === 'gpu')
    return warning
      ? {
          title: 'Desajuste claro: la gráfica se queda muy corta',
          text: 'A ' + resolution + ', tu ' + cpu + ' permite muchos más FPS de los que da la ' + gpu + '.'
        }
      : {
          title: 'Sin problema: manda la gráfica',
          text: 'A ' + resolution + ', en ' + of(counts.gpu) + ' el límite lo pone la ' + gpu + '. Es lo normal en un PC para jugar.'
        };
  if (verdict === 'even')
    return {
      title: 'Van parejos',
      text: 'A ' + resolution + ', en ' + of(counts.even) + ' el ' + cpu + ' y la ' + gpu + ' rinden a la par.'
    };
  return {
    title: 'Depende del juego',
    text:
      'A ' +
      resolution +
      ': el procesador frena en ' +
      counts.cpu +
      ', la gráfica en ' +
      counts.gpu +
      ' y van parejos en ' +
      counts.even +
      '.'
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
