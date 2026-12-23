import test from 'node:test';
import assert from 'node:assert/strict';
import {answer, kindTitles, knownGames, shortcutHref, understand} from '../public/search-intent.js';
import {categories} from '../public/builder-common.js';
import {gameTitles, bestTest} from '../public/gaming.js';
import {gamesFor} from '../public/games-view.js';
import {realChecks} from '../public/real-catalog.js';
import {fitChecks} from '../public/fit-summary.js';
import {fixedBuilds} from './fixtures/fixed-builds.js';

const item = (type, name, facts, euros) => ({
  type,
  name,
  reference: 'REF-' + name.length,
  facts,
  offer: euros ? {cents: euros * 100} : null
});
const items = [
  item('gpu', 'ASUS GeForce RTX 5070', '12 GB de memoria · para jugar a 1440p', 600),
  item('gpu', 'PNY GeForce RTX 5070 Ti', '16 GB de memoria · para jugar a 4K', 900),
  item('gpu', 'Sapphire Radeon RX 7600', '8 GB de memoria', 250),
  item('gpu', 'MSI GeForce RTX 3050', '6 GB de memoria', 0),
  item('ram', 'Kingston FURY 32', '32 GB (2 × 16) · DDR5 a 6000 MT/s', 200),
  item('ram', 'Corsair Vengeance 16', '16 GB (2 × 8) · DDR4 a 3200 MT/s', 60),
  item('psu', 'Cooler Master MWE 750', '750 W · 80 PLUS Gold', 90),
  item('cooler', 'Arctic Freezer 36', 'Por aire · 159 mm de alto', 30),
  item('ssd', 'Toshiba X300', '4 TB · disco duro', 0),
  item('ssd', 'Kingston NV3', '1 TB · SSD NVMe', 70),
  item('cpu', 'AMD Ryzen 5 7600', '6 núcleos', 200),
  item('cpu', 'AMD Ryzen 7 5700X', '8 núcleos', 150)
];
const plain = text => items.filter(({name}) => name.toLowerCase().includes(text.toLowerCase()));
const ask = query => answer(items, query, {plain});
const names = query => ask(query).items.map(({name}) => name);

test('el buscador entiende el tipo, el precio y la capacidad', () => {
  assert.deepEqual(names('Gráfica barata'), [
    'Sapphire Radeon RX 7600',
    'ASUS GeForce RTX 5070',
    'PNY GeForce RTX 5070 Ti',
    'MSI GeForce RTX 3050'
  ]);
  assert.deepEqual(names('grafica por menos de 700 €'), ['ASUS GeForce RTX 5070', 'Sapphire Radeon RX 7600']);
  assert.deepEqual(names('tarjeta gráfica 4k'), ['PNY GeForce RTX 5070 Ti']);
  assert.deepEqual(names('grafica amd'), ['Sapphire Radeon RX 7600']);
  assert.deepEqual(names('ram 32gb'), ['Kingston FURY 32']);
  assert.deepEqual(names('16gb ddr4'), ['Corsair Vengeance 16']);
  assert.deepEqual(names('ssd'), ['Kingston NV3']);
  assert.deepEqual(names('hdd'), ['Toshiba X300']);
  assert.deepEqual(names('fuente 750w'), ['Cooler Master MWE 750']);
  assert.deepEqual(names('procesador ryzen 5'), ['AMD Ryzen 5 7600']);
});

test('un modelo o una marca se siguen buscando como texto', () => {
  assert.equal(understand('rtx 5070'), null);
  assert.equal(understand('cooler master'), null);
  assert.deepEqual(names('cooler master'), ['Cooler Master MWE 750']);
  assert.equal(ask('rtx 5070').label, '');
});

test('siempre hay respuesta: erratas, precios imposibles y cosas que no vendemos', () => {
  assert.equal(names('grafika varata')[0], 'Sapphire Radeon RX 7600');
  assert.match(ask('grafika varata').label, /«grafica barata»/);
  assert.match(ask('grafica 100 euros').label, /Nada por menos de 100 €/);
  assert.equal(names('grafica 100 euros')[0], 'Sapphire Radeon RX 7600');
  for (const query of ['teclado', 'asdfgh', 'pc para trabajar', 'monitor 4k', '¿?', '€€']) {
    const {items: found, hints, label} = ask(query);
    assert.ok(found.length || hints.length, query);
    assert.ok(found.length || !label || label.includes(query.trim()), query);
  }
  assert.match(ask('caja transparente').label, /^No (hay nada igual|encontramos)/);
});

test('un PC completo lleva a su ventana, también desde las páginas estáticas', () => {
  const href = query => ask(query).hints.map(shortcutHref);
  assert.deepEqual(href('pc para fortnite'), ['/?juego=Fortnite']);
  assert.deepEqual(href('pc 1000 euros'), ['/?presupuesto=1000']);
  assert.deepEqual(href('ordenador 1.500'), ['/?presupuesto=1500']);
  assert.deepEqual(href('pc gaming'), ['/?presupuesto=', '/#gaming', '/#real-presets-title']);
  for (const title of knownGames) assert.ok(gameTitles.has(title), title);
  assert.deepEqual(Object.keys(kindTitles).sort(), Object.keys(categories).sort());
});

test('la lista de juegos solo trae pruebas de esa gráfica, con los conocidos primero', () => {
  const list = gamesFor({gameTitles, bestTest}, 'RTX 5070', '1440p');
  assert.ok(list.length > 20);
  assert.ok(knownGames.includes(list[0].title), list[0].title);
  for (const {title, fps} of list)
    assert.equal(fps, Math.round(bestTest(gameTitles.get(title), '1440p').rows.find(([model]) => model === 'RTX 5070')[1]), title);
  assert.deepEqual(gamesFor({gameTitles, bestTest}, 'No existe', '1440p'), []);
});

test('la revisión solo da por bueno lo que ha comparado', () => {
  const rows = build => {
    const checks = fitChecks(build, realChecks(build, {includeIssueDetails: true, includeWarningDetails: true}));
    return Object.fromEntries(checks.map(({key, level}) => [key, level]));
  };
  assert.deepEqual(rows(fixedBuilds.am5), {cpu: 'ok', ram: 'ok', ssd: 'ok', case: 'ok', cooler: 'ok', psu: 'ok'});
  assert.equal(rows({...fixedBuilds.am5, ram: fixedBuilds.am4.ram}).ram, 'issue');
  assert.equal(rows({...fixedBuilds.am5, cpu: fixedBuilds.am4.cpu}).cpu, 'issue');
  // Sin la otra pieza no hay nada que comparar.
  assert.deepEqual(rows({...fixedBuilds.am5, board: '-', gpu: '-'}), {case: 'ok', cooler: 'ok'});
});
