import {$, mkBtn, node} from './dom-utils.js?v=3.49';
import {gpuSummaryOf} from './part-facts.js?v=3.49';

// «Qué puedes jugar»: FPS medidos en juegos conocidos con la gráfica elegida.
// Sin pruebas de esa gráfica no se enseña nada.
export function createPlay(openGames) {
  const box = $('#real-play');
  let shown = null;
  return function show(part) {
    const summary = gpuSummaryOf(part),
      model = summary?.games.length ? summary.model : null;
    box.hidden = !model;
    if (!model || model === shown) return;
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
      mkBtn('Ver más juegos', 'button muted', 'Ver más juegos con ' + model, () => openGames(model, summary.resolution))
    );
  };
}
