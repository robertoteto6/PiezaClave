// Datos para decidir entre dos gráficas: FPS en las mismas pruebas y qué gana
// cada una con el precio del día. Solo lógica, sin HTML.
import {games} from '../public/gaming-data.js';
import {gameTitles} from '../public/gaming.js';
import {gpuRatio} from '../public/performance-compare.js';

const known = ['Cyberpunk 2077', 'Battlefield 6', 'Call of Duty: Black Ops 7', 'Fortnite', 'Counter-Strike 2', 'Hogwarts Legacy',
  'Marvel Rivals', 'Forza Horizon 5', 'Call of Duty: Black Ops 6', 'Alan Wake 2'];

export const ratioAt = (resolution, model, reference) => gpuRatio(
  games.map(({name, profiles}) => ({name, profiles: profiles.filter(([value]) => value === resolution)})), model, reference);

// Hasta `limit` juegos conocidos con los FPS de las dos en la misma prueba. Si un
// juego tiene varias, la central, que es la que cuenta en la media.
export function sharedFps(a, b, resolution, limit = 4) {
  const rows = [];
  for (const title of known) {
    const names = gameTitles.get(title) ?? [];
    const tests = games.filter(({name}) => names.includes(name)).flatMap(({profiles}) => profiles)
      .filter(([value]) => value === resolution)
      .map(([, settings, results]) => ({
        settings,
        a: results.find(([model]) => model === a)?.[1],
        b: results.find(([model]) => model === b)?.[1],
      }))
      .filter((test) => test.a > 0 && test.b > 0 && Math.max(test.a, test.b) >= 30)
      .sort((x, y) => x.b / x.a - y.b / y.a);
    if (!tests.length) continue;
    const {settings, a: fpsA, b: fpsB} = tests[(tests.length - 1) >> 1];
    rows.push({game: title, settings, a: Math.round(fpsA), b: Math.round(fpsB)});
    if (rows.length === limit) break;
  }
  return rows;
}

const similar = 0.04;
const percent = (value) => Math.round(value * 100);
// Cada lado: {label, cents (o null sin oferta), vram, watts, brand}. `ratio` son los
// FPS de B entre los de A. Devuelve la frase que decide y los motivos de cada una.
export function comparisonVerdict(a, b, ratio, resolution, money) {
  const [fast, slow] = ratio >= 1 ? [b, a] : [a, b];
  const gain = Math.max(ratio, 1 / ratio) - 1;
  const priced = a.cents !== null && b.cents !== null;
  const extra = priced ? fast.cents - slow.cents : 0;
  const cheap = extra > 0 ? slow : fast;
  const reasons = new Map([[a, []], [b, []]]);
  let headline = gain < similar
    ? `Rinden casi igual a ${resolution}.`
    : `La ${fast.label} da un ${percent(gain)}\u00a0% más de FPS a ${resolution}`;
  if (gain >= similar) {
    if (!priced) headline += '.';
    else if (Math.abs(extra) < 500) headline += ' y hoy cuestan casi lo mismo.';
    else if (extra < 0) headline += ` y hoy cuesta ${money(-extra)} menos.`;
    else headline += ` y hoy cuesta ${money(extra)} más (un\u00a0${percent(extra / slow.cents)}\u00a0%).`;
    reasons.get(fast).push(`Quieres más FPS: un ${percent(gain)}\u00a0% más a ${resolution}.`);
  } else if (priced && Math.abs(extra) >= 500) headline += ` Hoy la ${cheap.label} cuesta ${money(Math.abs(extra))} menos.`;
  if (priced && Math.abs(extra) >= 500) reasons.get(cheap).push(`Quieres gastar menos: ${money(Math.abs(extra))} de diferencia.`);
  for (const [own, other] of [[a, b], [b, a]]) {
    if (own.vram > other.vram) reasons.get(own).push(`Quieres memoria para texturas altas: ${own.vram} GB frente a ${other.vram} GB.`);
    if (own.brand === 'NVIDIA' && other.brand === 'AMD') reasons.get(own).push('Prefieres DLSS o juegas con trazado de rayos.');
    if (other.watts - own.watts >= 20) reasons.get(own).push(`Buscas menos consumo: ${own.watts} W frente a ${other.watts} W.`);
  }
  return {headline, reasons: [reasons.get(a), reasons.get(b)]};
}
