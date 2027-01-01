// Cuenta los enlaces internos que recibe cada ficha en las páginas generadas:
//   node scripts/generate-static.mjs
//   node scripts/link-report.mjs [carpeta] [--compare otra-carpeta] [--json]
// La carpeta es public/ por defecto. Con --compare enseña el antes (la otra
// carpeta, generada con el código anterior y los mismos precios) y el después.
import {readdir, readFile} from 'node:fs/promises';
import {join, resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {realProducts} from '../public/real-catalog.js';
import {publishedPrices} from '../public/price-data.js';
import {pricesFor, feedPhotosFor} from '../public/price-view.js';
import {categorySlugs, partPagePath} from '../public/builder-common.js';
import {priorityParts} from './internal-links.mjs';
import {trustPages} from './generate-static.mjs';

const sections = [...Object.values(categorySlugs), 'guias', 'comparativas', 'cuello-de-botella', 'privacidad', ...trustPages.map((page) => page.slug)];
const partSections = new Set(Object.values(categorySlugs));

export function pageKind(path) {
  if (path === '/') return 'portada';
  const [section, slug] = path.split('/').filter(Boolean);
  if (partSections.has(section)) return slug ? 'fichas' : 'categorías';
  return section === 'guias' ? 'guías' : section;
}

// Destinos internos de una página, sin repetir. Los que llevan parámetros van
// aparte: Google los descubre como direcciones distintas de la misma página.
export function linksOf(html) {
  const paths = new Set();
  const parameters = new Set();
  for (const [tag, href] of html.matchAll(/<a\s[^>]*?href="(\/[^"]*)"[^>]*>/g)) {
    const [url] = href.split('#');
    if (!url.includes('?')) paths.add(url);
    else if (!/\srel="[^"]*nofollow/.test(tag)) parameters.add(url);
  }
  return {paths, parameters};
}

async function htmlPages(root) {
  const pages = [['/', join(root, 'index.html')]];
  for (const section of sections) {
    for (const entry of await readdir(join(root, section), {recursive: true})) {
      const path = entry.split('\\').join('/');
      if (path.endsWith('index.html')) pages.push([`/${section}/${path.slice(0, -'index.html'.length)}`, join(root, section, entry)]);
    }
  }
  return pages;
}

// Páginas distintas que enlazan a cada ruta, por tipo de página de origen.
export async function countInbound(root) {
  const inbound = new Map();
  const parameters = new Set();
  const pages = await htmlPages(root);
  for (const [path, file] of pages) {
    const links = linksOf(await readFile(file, 'utf8'));
    for (const url of links.parameters) parameters.add(url);
    for (const target of links.paths) {
      if (target === path) continue;
      const entry = inbound.get(target) ?? {total: 0};
      entry.total++;
      entry[pageKind(path)] = (entry[pageKind(path)] ?? 0) + 1;
      inbound.set(target, entry);
    }
  }
  return {inbound, parameters, paths: pages.map(([path]) => path)};
}

export function distribution(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const at = (share) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))];
  return {fichas: sorted.length, mínimo: sorted[0], mediana: at(0.5), p90: at(0.9), máximo: sorted.at(-1)};
}

export function reportOf({inbound, parameters}, products, priority) {
  const total = (part) => inbound.get(partPagePath(part))?.total ?? 0;
  const groups = {
    'Con oferta y foto': (part) => priority.get(part.id) === 'offer',
    'Con FPS medidos, sin oferta': (part) => priority.get(part.id) === 'tested',
    'Muy buscadas, sin oferta': (part) => priority.get(part.id) === 'demand',
    'Resto del catálogo': (part) => !priority.has(part.id),
  };
  const table = {};
  for (const [name, test] of Object.entries(groups)) {
    const values = products.filter(test).map(total);
    if (values.length) table[name] = distribution(values);
  }
  return {table, parámetros: parameters.size};
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const args = process.argv.slice(2);
  const compareAt = args.indexOf('--compare');
  const before = compareAt < 0 ? null : resolve(args.splice(compareAt, 2)[1]);
  const json = args.includes('--json');
  const root = resolve(args.find((arg) => !arg.startsWith('--')) ?? fileURLToPath(new URL('../public/', import.meta.url)));
  // Las ofertas son las de la carpeta medida, no las del repositorio.
  const {publishedPrices: prices} = await import(pathToFileURL(join(root, 'price-data.js'))).catch(() => ({publishedPrices}));
  const rows = new Map();
  for (const row of prices) rows.set(row.productId, [...(rows.get(row.productId) ?? []), row]);
  const now = Date.now();
  const priority = priorityParts(realProducts, {
    hasOffer: (part) => rows.has(part.id) && Object.values(pricesFor(part, rows.get(part.id), now)).some((list) => Array.isArray(list) && list.length),
    hasPhoto: (part) => Boolean(part.image) || feedPhotosFor(part, rows.get(part.id), now).length > 0,
  });
  const after = await countInbound(root);
  const result = {después: reportOf(after, realProducts, priority)};
  const examples = realProducts.filter((part) => priority.get(part.id) === 'demand' || part.id === 'ryzen-9800x3d');
  const previous = before && await countInbound(before);
  if (previous) result.antes = reportOf(previous, realProducts, priority);
  result.buscadas = Object.fromEntries(examples.map((part) => [part.id, {
    ...(previous ? {antes: previous.inbound.get(partPagePath(part))?.total ?? 0} : {}), ...after.inbound.get(partPagePath(part)),
  }]));
  if (json) console.log(JSON.stringify(result, null, 2));
  else {
    for (const name of ['antes', 'después']) {
      if (!result[name]) continue;
      console.log(`\n${name}: enlaces internos que recibe cada ficha (${result[name].parámetros} direcciones con parámetros rastreables)`);
      console.table(result[name].table);
    }
    console.table(result.buscadas);
  }
}
