import {$, node} from './dom-utils.js?v=3.49';

// Todos los juegos medidos con la gráfica del montaje, con sus FPS. No propone
// otro PC: para eso está «Por juego y FPS», al final de la lista.
const resolutions = ['1080p', '1440p', '4K'];
const popular = [
  'Fortnite',
  'Counter-Strike 2',
  'Valorant',
  'Call of Duty: Black Ops 7',
  'Battlefield 6',
  'Marvel Rivals',
  'Cyberpunk 2077',
  'Hogwarts Legacy',
  'Forza Horizon 5'
];
const place = title => (popular.indexOf(title) + popular.length + 1) % (popular.length + 1);
const plain = text =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

// Juegos de una gráfica en una resolución: los conocidos primero y el resto por nombre.
export function gamesFor({gameTitles, bestTest, qualityLabel}, model, resolution) {
  return [...gameTitles]
    .flatMap(([title, names]) => {
      const test = bestTest(names, resolution),
        fps = test?.rows.find(([name]) => name === model)?.[1];
      return fps ? [{title, fps: Math.round(fps), quality: qualityLabel(test.game.profiles[test.profile][1])}] : [];
    })
    .sort((a, b) => place(a.title) - place(b.title) || a.title.localeCompare(b.title, 'es'));
}

// El juego más conocido medido con estas gráficas en la misma prueba, para
// compararlas: {title, resolution, quality, fps: [...]} o null. Van de menos a más potentes:
// no vale un juego que diga lo contrario. Si no hay uno con todas, el que más tenga
// (dos como poco) y null en las demás. Antes 1440p, que las separa mejor.
export function sharedGame({gameTitles, bestTest, qualityLabel}, models) {
  const found = ['1440p', '1080p', '4K'].flatMap(resolution =>
    [...gameTitles].flatMap(([title, names]) => {
      const test = bestTest(names, resolution),
        rows = test?.rows ?? [],
        fps = models.map(model => Math.round(rows.find(([name]) => name === model)?.[1] ?? 0) || null),
        known = fps.filter(Boolean);
      return known.length > 1 && known.every((value, i) => !i || value > known[i - 1])
        ? [{title, resolution, quality: qualityLabel(test.game.profiles[test.profile][1]), fps, count: known.length}]
        : [];
    })
  );
  // A igualdad se conserva el orden: antes 1440p.
  return found.sort((a, b) => b.count - a.count || place(a.title) - place(b.title))[0] ?? null;
}

export function createGames({gaming, findPc}) {
  const list = $('#my-games-list'),
    search = $('#my-games-search'),
    status = $('#my-games-status'),
    buttons = [...document.querySelectorAll('[data-games-res]')];
  let gpu = '',
    byResolution = {},
    current = '';
  function render() {
    const wanted = plain(search.value.trim()),
      all = byResolution[current] ?? [],
      found = all.filter(({title}) => plain(title).includes(wanted));
    for (const button of buttons) {
      const count = byResolution[button.dataset.gamesRes]?.length ?? 0;
      button.setAttribute('aria-pressed', String(button.dataset.gamesRes === current));
      button.disabled = !count;
      button.title = count ? '' : 'Sin pruebas en ' + button.dataset.gamesRes;
    }
    status.textContent = !all.length
      ? 'Todavía no hay pruebas con esta gráfica.'
      : !found.length
        ? 'No hay ninguna prueba de «' + search.value.trim() + '» en ' + current + '.'
        : gpu +
          ' a ' +
          current +
          ' · ' +
          (found.length === 1 ? '1 juego' : found.length + ' juegos') +
          '. FPS medios medidos con un procesador potente.';
    list.replaceChildren(
      ...found.map(({title, fps, quality}) => {
        const item = node('li'),
          copy = node('span');
        copy.append(node('strong', title), node('small', quality));
        const value = node('b', fps + ' FPS');
        value.dataset.level = fps >= 60 ? 'ok' : fps >= 30 ? 'fair' : 'low';
        item.append(copy, value);
        return item;
      })
    );
  }
  for (const button of buttons)
    button.addEventListener('click', () => {
      current = button.dataset.gamesRes;
      render();
    });
  search.addEventListener('input', render);
  $('#my-games-find').addEventListener('click', findPc);
  return {
    show(model, resolution) {
      gpu = model;
      byResolution = Object.fromEntries(resolutions.map(value => [value, gamesFor(gaming, model, value)]));
      search.value = '';
      const most = [...resolutions].sort((a, b) => byResolution[b].length - byResolution[a].length)[0];
      current = byResolution[resolution]?.length ? resolution : most;
      render();
    }
  };
}
