import {nominalStorageGb, realById, catalogComparisonUrl} from './real-catalog-core.js?v=3.49';
import {loadPublishedPrices, pricesFor} from './price-view.js?v=3.49';
import {gpuSummaryOf} from './part-facts.js?v=3.49';
import {cpuGain, gpuRatio} from './performance-compare.js?v=3.49';
import {trackEvent} from './analytics.js?v=3.49';
import {$, node} from './dom-utils.js?v=3.49';

// Lo que decide entre dos o tres piezas: precio de hoy, FPS en las mismas
// pruebas y una frase. Se carga al abrir la comparación.
const minGpuGames = 3;
const euros = new Intl.NumberFormat('es-ES', {style: 'currency', currency: 'EUR'}),
  whole = new Intl.NumberFormat('es-ES', {maximumFractionDigits: 0});
const known = ['Fortnite', 'Counter-Strike 2', 'Cyberpunk 2077', 'Battlefield 6', 'Marvel Rivals', 'Valorant', 'Forza Horizon 5'];

// Tres juegos medidos con todas las gráficas a la vez, con los mismos ajustes.
export function sharedGpuFps(games, models) {
  if (models.length < 2 || models.some(model => !model)) return null;
  let best = null;
  for (const resolution of ['1440p', '1080p', '4K']) {
    const list = [];
    const names = [...new Set([...known, ...games.map(game => game.name)])];
    for (const name of names) {
      const tests = games
        .filter(game => game.name === name)
        .flatMap(game => game.profiles)
        .filter(([size, quality]) => size === resolution && !/\bRT\b/.test(quality.replace(/sin RT/i, '')))
        .map(([, , results]) => models.map(model => results.find(([row]) => row === model)?.[1]))
        .filter(row => row.every(fps => fps > 0));
      // Mejor un ajuste jugable en todas que uno que ninguna mueve bien.
      const rows = tests.find(row => row.every(fps => fps >= 30)) ?? tests[0];
      if (rows) list.push([name, rows.map(Math.round)]);
      if (list.length === 3) break;
    }
    if (list.length > (best?.games.length ?? 0)) best = {resolution, games: list};
  }
  return best;
}

export function sharedCpuFps(catalog, ids) {
  if (ids.length < 2) return null;
  const list = [];
  for (const name of [...new Set([...known, ...catalog.map(game => game.name)])]) {
    const tests = catalog.find(game => game.name === name)?.tests ?? [],
      test = tests.find(({processors, resolutions}) => resolutions[0] === '1080p' && ids.every(id => processors.includes(id)));
    if (test) list.push([name, ids.map(id => Math.round(test.rows[0][test.processors.indexOf(id)][0]))]);
    if (list.length === 3) break;
  }
  return list.length ? {resolution: '1080p', games: list} : null;
}

// Diferencia que se nota entre dos piezas: FPS, o capacidad y potencia donde no hay FPS.
const amount = {
  ram: part => part.spec.capacityGb,
  ssd: part => nominalStorageGb(part),
  psu: part => part.spec.watts
};
const units = {ram: ' GB más', ssd: ' GB más', psu: ' W más'};
function gainText(part, base, {games, cpuCatalog}) {
  if (part.type === 'gpu') {
    const [own, other] = [part, base].map(item => gpuSummaryOf(item)?.model);
    if (!own || !other) return '';
    if (own === other) return 'lleva el mismo chip, así que rinde casi igual';
    const {ratio, games: tested} = gpuRatio(games, own, other);
    return tested >= minGpuGames ? performance(ratio) : '';
  }
  if (part.type === 'cpu') {
    const up = cpuGain(cpuCatalog, part, base, realById);
    if (up && !up.bound) return performance(up.ratio);
    // Con una cota solo se puede decir «al menos», y solo hacia un lado.
    if (up?.ratio >= 1.03) return performance(up.ratio, 'al menos ');
    const down = cpuGain(cpuCatalog, base, part, realById);
    return down?.ratio >= 1.03 ? performance(1 / down.ratio, 'al menos ') : '';
  }
  const [own, other] = [part, base].map(item => amount[part.type]?.(item));
  if (!own || !other) return '';
  if (own === other) return 'tiene ' + (part.type === 'psu' ? 'la misma potencia' : 'la misma capacidad');
  return 'tiene ' + whole.format(Math.abs(own - other)) + (own > other ? units[part.type] : units[part.type].replace('más', 'menos'));
}
function performance(ratio, atLeast = '') {
  const percent = Math.round((ratio >= 1 ? ratio - 1 : 1 - ratio) * 100);
  if (percent < 3) return 'rinde casi igual en juegos';
  return 'rinde ' + atLeast + 'un ' + percent + '\u00a0% ' + (ratio > 1 ? 'más' : 'menos') + ' en juegos';
}
function costText(total, base) {
  const change = Math.round((total - base) / 100);
  return change ? 'cuesta ' + whole.format(Math.abs(change)) + ' € ' + (change > 0 ? 'más' : 'menos') : 'cuesta lo mismo';
}

// Una frase por pieza frente a la más barata; sin precios, frente a la primera.
export function verdict(parts, totals, partName, data) {
  if (parts.length < 2) return [];
  const priced = parts.filter(part => totals.get(part.id)),
    base = priced.sort((a, b) => totals.get(a.id) - totals.get(b.id))[0] ?? parts[0];
  return parts
    .filter(part => part !== base)
    .map(part => {
      const cost = totals.get(part.id) && totals.get(base.id) ? costText(totals.get(part.id), totals.get(base.id)) : '',
        gain = gainText(part, base, data);
      if (!cost && !gain) return null;
      return {name: partName(part), text: [cost, gain].filter(Boolean).join(' y ') + ' que ' + partName(base) + '.'};
    })
    .filter(Boolean);
}

function row(label, values) {
  const line = node('tr', '', 'real-compare-key'),
    heading = node('th', label);
  heading.scope = 'row';
  line.append(
    heading,
    ...values.map(value => {
      const cell = node('td');
      cell.append(...value);
      return cell;
    })
  );
  return line;
}

export async function showCompareSummary(table, parts, partName) {
  const box = $('#real-compare-verdict'),
    type = parts[0].type,
    data = {};
  const [prices] = await Promise.all([
    loadPublishedPrices().catch(() => undefined),
    type === 'gpu' && import('./gaming-data.js?v=3.49').then(({games}) => (data.games = games)),
    type === 'cpu' && import('./cpu-gaming.js?v=3.49').then(({cpuCatalog}) => (data.cpuCatalog = cpuCatalog))
  ]);
  // Mientras cargaba pudo cambiar la selección o cerrarse la página.
  if (!table.isConnected || typeof document === 'undefined') return;
  const totals = new Map(parts.map(part => [part.id, pricesFor(part, prices).ranked[0]?.total])),
    lines = verdict(parts, totals, partName, data),
    fps =
      type === 'gpu'
        ? sharedGpuFps(
            data.games,
            parts.map(part => gpuSummaryOf(part)?.model)
          )
        : type === 'cpu'
          ? sharedCpuFps(
              data.cpuCatalog,
              parts.map(part => part.id)
            )
          : null,
    rows = [];
  if (prices.length)
    rows.push(
      row(
        'Precio hoy',
        parts.map(part => {
          const [offer] = pricesFor(part, prices).ranked;
          return offer
            ? [node('strong', euros.format(offer.total / 100)), node('small', 'con envío, en ' + offer.merchant)]
            : [node('small', 'Sin oferta ahora')];
        })
      )
    );
  if (fps)
    rows.push(
      row(
        'Juegos a ' + fps.resolution,
        parts.map((_, i) => {
          const list = node('ul', '', 'real-compare-fps');
          for (const [name, values] of fps.games) {
            const item = node('li');
            item.append(node('span', name), node('strong', values[i] + ' FPS'));
            list.append(item);
          }
          return [list];
        })
      )
    );
  table.querySelector('tbody').prepend(...rows);
  box.replaceChildren(
    ...lines.map(({name, text}) => {
      const line = node('p');
      line.append(node('strong', name), ' ' + text);
      return line;
    })
  );
  if (fps || (['cpu', 'gpu'].includes(type) && lines.some(({text}) => /rinde .*%/.test(text))))
    box.append(
      node(
        'small',
        type === 'gpu'
          ? 'FPS medios medidos con las mismas pruebas y un procesador potente.'
          : 'FPS medios medidos a 1080p con una gráfica muy potente. Con una más sencilla la diferencia es menor.'
      )
    );
  box.hidden = !box.childElementCount;
}

export async function shareComparison(getIds) {
  const status = $('#real-compare-share-status'),
    link = $('#real-compare-share-link'),
    ids = getIds(),
    href = catalogComparisonUrl(ids, location.href),
    current = () => href === catalogComparisonUrl(getIds(), location.href),
    exported = () => trackEvent('build_exported', {format: 'compare_link', pieces_count: ids.length});
  if (!href) return;
  link.hidden = true;
  try {
    if (!navigator.clipboard?.writeText) throw Error('Sin portapapeles');
    await navigator.clipboard.writeText(href);
    if (current()) status.textContent = 'Enlace de comparación copiado.';
    exported();
  } catch {
    if (!current()) return;
    link.value = href;
    link.hidden = false;
    link.focus();
    link.select();
    status.textContent = 'Copia el enlace seleccionado.';
    exported();
  }
}
