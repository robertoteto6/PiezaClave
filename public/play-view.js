import {$, mkBtn, node} from './dom-utils.js?v=3.49';
import {gpuSummaryOf} from './part-facts.js?v=3.49';
import {realById} from './real-catalog-core.js?v=3.49';

const page = '/cuello-de-botella/';
// La copia sin servidor no tiene la página: se enlaza la de la web.
const pageUrl = params => (location.protocol === 'file:' ? 'https://piezaclavepc.es' : '') + page + (params.size ? '?' + params : '');

// El mismo motor que la calculadora. Las pruebas se bajan al tener las dos piezas.
let engine = null;
const loadEngine = () =>
  (engine ??= Promise.all([
    import('./bottleneck.js?v=3.49'),
    import('./cpu-gaming-data.js?v=3.49'),
    import('./gaming-data.js?v=3.49'),
    import('./gaming-campaigns.js?v=3.49'),
    import('./performance-compare.js?v=3.49')
  ]).catch(error => {
    engine = null;
    throw error;
  }));

// El aviso de la configuración elegida, o null si no hay nada que avisar. Que
// el procesador frene a 1440p o 1080p se dice aunque el panel enseñe 4K, donde
// manda la gráfica. Cada aviso lleva su resolución.
async function warningFor(cpu, model, preferred) {
  const [{bottleneck, bottleneckData, testedProcessors, verdictText}, {cpuCatalog}, {games}, {labs}, {twin}] = await loadEngine();
  const tested = testedProcessors([...realById.values()], cpuCatalog, twin).find(item => item.id === cpu.id);
  if (!tested) return null;
  const data = bottleneckData({cpuCatalog, games, labs, cpus: [tested], gpus: [model]}),
    checked = [...new Set([preferred, '1440p', '1080p'])]
      .map(resolution => ({resolution, result: bottleneck(data, cpu.id, model, resolution)}))
      .filter(({result}) => result.verdict !== 'few'),
    usual = checked.find(({resolution}) => resolution !== '4K'),
    found = checked.find(({result}) => result.warning === 'cpu') ?? (usual?.result.warning ? usual : null);
  return found && {resolution: found.resolution, ...verdictText(found.result, cpu.model, model, found.resolution)};
}

// «Qué puedes jugar»: FPS medidos en juegos conocidos con la gráfica elegida y,
// con procesador, el aviso de cuello de botella. Sin pruebas de esa gráfica no
// se enseña nada.
export function createPlay(openGames) {
  const box = $('#real-play'),
    review = $('#real-bottleneck-link'),
    warning = node('div', '', 'real-play-warning');
  warning.setAttribute('role', 'status');
  warning.hidden = true;
  let shown = null,
    asked = null;
  async function warn(part, cpu, model, preferred) {
    const key = cpu ? cpu.id + ' ' + model : null;
    if (key === asked) return;
    asked = key;
    warning.hidden = true;
    warning.replaceChildren();
    if (!key) return;
    const found = await warningFor(cpu, model, preferred).catch(() => {
      asked = null;
      return null;
    });
    if (!found || key !== asked) return;
    const more = node('a', 'Ver el análisis completo', 'button muted');
    more.href = pageUrl(new URLSearchParams({cpu: cpu.id, gpu: part.id, res: found.resolution}));
    warning.append(node('strong', found.title), node('p', found.text), more);
    warning.hidden = false;
  }
  // Un ejemplo de la web no es una elección: sin aviso, y al entrar no se bajan
  // las pruebas.
  return function show(part, cpu, example) {
    if (review) review.href = pageUrl(new URLSearchParams(Object.entries({cpu: cpu?.id, gpu: part?.id}).filter(([, id]) => id)));
    const summary = gpuSummaryOf(part),
      model = summary?.games.length ? summary.model : null;
    box.hidden = !model;
    if (model && model !== shown) {
      shown = model;
      const head = node('p', '', 'real-play-head'),
        list = node('ul', '', 'real-play-games');
      head.append(node('strong', 'Tu ' + model + ' a ' + summary.resolution), node('span', 'FPS medidos con un procesador potente'));
      for (const [game, fps, quality] of summary.games) {
        const item = node('li');
        item.append(node('span', game), node('strong', fps + ' FPS'), node('small', quality));
        list.append(item);
      }
      box.replaceChildren(
        head,
        list,
        mkBtn('Ver más juegos', 'button muted', 'Ver más juegos con ' + model, () => openGames(model, summary.resolution)),
        warning
      );
    }
    return warn(part, model && !example ? cpu : null, model, summary?.resolution);
  };
}
