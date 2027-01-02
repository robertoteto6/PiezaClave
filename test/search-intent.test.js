import test from 'node:test';
import assert from 'node:assert/strict';
import {
  answer,
  comparisonHref,
  comparisonPairs,
  guideSlugs,
  kindTitles,
  knownGames,
  shortcutHref,
  targetOf,
  understand
} from '../public/search-intent.js';
import {categories} from '../public/builder-common.js';
import {gameTitles, bestTest, qualityLabel} from '../public/gaming.js';
import {gamesFor} from '../public/games-view.js';
import {realById, realChecks} from '../public/real-catalog.js';
import {fitsFor} from '../public/fit-for.js';
import {partFacts, partTags} from '../public/part-facts.js';
import {fitChecks} from '../public/fit-summary.js';
import {fixedBuilds} from './fixtures/fixed-builds.js';
import {searchParts} from '../public/static-page.js';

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

test('wifi, zócalos, tarjetas escritas juntas y discos duros salen como se espera', () => {
  const list = [
    {...item('board', 'ASUS B650', 'Tamaño ATX · sin wifi', 100), tags: 'AM5 DDR5'},
    {...item('board', 'MSI B650', 'Tamaño ATX · con wifi', 150), tags: 'AM5 DDR5'},
    {...item('board', 'Gigabyte Z890', 'Tamaño ATX · con wifi', 250), tags: 'LGA1851 DDR5'},
    {...item('psu', 'Lian Li 1000', '1000 W · 80 PLUS Gold', 120), tags: 'ATX ATX 3.1 modular'},
    ...items
  ];
  const find = query => answer(list, query, {plain}).items.map(({name}) => name);
  assert.deepEqual(find('wifi'), ['MSI B650', 'Gigabyte Z890']);
  assert.deepEqual(find('placa sin wifi'), ['ASUS B650']);
  assert.deepEqual(find('am5'), ['ASUS B650', 'MSI B650']);
  assert.deepEqual(find('1851'), ['Gigabyte Z890']);
  assert.deepEqual(find('atx 3.1 1000w'), ['Lian Li 1000']);
  assert.deepEqual(find('nvme 1tb'), ['Kingston NV3']);
  assert.deepEqual(find('disco duro'), ['Toshiba X300']);
  assert.deepEqual(find('rtx5070ti'), ['PNY GeForce RTX 5070 Ti']);
  assert.equal(answer(list, 'monitor', {plain}).items.length, 0, 'no se corrige a otra palabra');
});

test('«grafica amd barata» va de menor a mayor aunque otra lleve AMD en el nombre', () => {
  const list = [item('gpu', 'XFX AMD Radeon RX 9070', '', 1100), item('gpu', 'ASUS Radeon RX 7600', '', 480)];
  assert.equal(answer(list, 'grafica amd barata', {plain}).items[0].offer.cents, 48000);
});

test('«para» otra pieza solo enseña lo que encaja con ella', () => {
  const list = [...realById.values()].map(part => ({
    id: part.id,
    type: part.type,
    name: part.brand + ' ' + part.model,
    reference: part.reference,
    facts: partFacts(part),
    tags: partTags(part),
    offer: null
  }));
  const parts = query => answer(list, query, {plain: () => [], fits: fitsFor}).items.map(({id}) => realById.get(id));
  const every = (query, test) => {
    const found = parts(query);
    assert.ok(found.length > 10, query + ': ' + found.length);
    assert.ok(found.every(test), query);
  };
  every('placa para i5 12400f', ({type, spec}) => type === 'board' && spec.socket === 'LGA1700');
  every('placa ddr4 barata para i5 12400f', ({spec}) => spec.socket === 'LGA1700' && spec.memory === 'DDR4');
  every('disipador para 9800x3d', ({type, spec}) => type === 'cooler' && spec.sockets.includes('AM5'));
  every('ram para ryzen 5 7600', ({type, spec}) => type === 'ram' && spec.memory === 'DDR5');
  every('fuente para rtx 5090', ({type, spec}) => type === 'psu' && spec.watts >= 1000);
  every('caja para rtx 5090', ({type, spec}) => type === 'case' && spec.maxGpu >= 330);
  // Lo que no nombra una pieza se busca como siempre.
  for (const query of ['placa para jugar', 'grafica para 1440p', 'pc para fortnite', 'ram para 3200', 'disipador para lga1700', 'rtx 5070'])
    assert.equal(targetOf(list, query), null, query);
  const {items: named} = targetOf(list, 'fuente para rtx 5070');
  assert.ok(named.length > 5 && named.every(({name}) => !/5070 Ti/i.test(name)), 'la RTX 5070 no es la Ti');
});

test('las marcas, los colores y el tipo de disco se entienden sin decir la pieza', () => {
  const list = [...realById.values()].map((part, i) => ({
    id: part.id,
    type: part.type,
    name: part.brand + ' ' + part.model,
    reference: part.reference,
    facts: partFacts(part),
    tags: partTags(part),
    offer: i % 3 ? null : {cents: 10000 + i}
  }));
  const find = (query, type = '') => {
    const pool = list.filter(item => !type || item.type === type),
      read = answer(pool, query, {type, plain: text => searchParts(pool, text)});
    assert.ok(read.items.length && !read.loose, query);
    // Primero, lo que tiene oferta.
    const offers = read.items.map(({offer}) => Boolean(offer));
    assert.ok(offers.lastIndexOf(true) < (offers.indexOf(false) + 1 || Infinity), query);
    return read.items;
  };
  const cards = list.filter(({type}) => type === 'gpu');
  for (const type of ['', 'gpu']) {
    const found = find('nvidia', type);
    assert.ok(found.every(item => item.type === 'gpu'));
    assert.ok(found.length > cards.length / 2, 'todas las GeForce, no solo las que llevan NVIDIA en el nombre');
  }
  assert.ok(find('amd', 'gpu').every(({name}) => /\bRX\b|Radeon/i.test(name)));
  assert.ok(find('rtx 5070 blanca').every(({name}) => /5070.*(?:white|blanc)|(?:white|blanc).*5070/i.test(name)));
  assert.ok(find('disco duro', 'ssd').every(({id}) => /disco duro/i.test(partTags(realById.get(id)) + partFacts(realById.get(id)))));
  assert.ok(find('nvme', 'ssd').every(({id}) => !/no nvme/i.test(partTags(realById.get(id)) + partFacts(realById.get(id)))));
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
  const list = gamesFor({gameTitles, bestTest, qualityLabel}, 'RTX 5070', '1440p');
  assert.ok(list.length > 20);
  assert.ok(knownGames.includes(list[0].title), list[0].title);
  for (const {title, fps} of list)
    assert.equal(fps, Math.round(bestTest(gameTitles.get(title), '1440p').rows.find(([model]) => model === 'RTX 5070')[1]), title);
  assert.deepEqual(gamesFor({gameTitles, bestTest, qualityLabel}, 'No existe', '1440p'), []);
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

test('las comparaciones llevan a su página y enseñan las dos gráficas', () => {
  const found = ask('rtx 5070 ti vs 5070');
  assert.equal(shortcutHref(found.hints[0]), '/comparativas/rtx-5070-vs-rtx-5070-ti/');
  assert.deepEqual(
    found.items.map(({name}) => name),
    ['PNY GeForce RTX 5070 Ti', 'ASUS GeForce RTX 5070']
  );
  for (const query of ['RTX 5070 o RX 9070 XT', 'comparar rtx5070 y rx 9070 xt', '9070xt vs 5070'])
    assert.equal(ask(query).hints[0].href, '/comparativas/rtx-5070-vs-rx-9070-xt/', query);
  // Sin página propia, las dos gráficas y el índice.
  assert.equal(ask('rtx 5070 vs rx 7600').hints[0].href, '/comparativas/');
  assert.equal(ask('rtx 5070 vs rx 7600').items.length, 2);
  // Un solo modelo, u otra cosa detrás, no es una comparación.
  assert.deepEqual(ask('rtx 5070 ti').hints, []);
  assert.deepEqual(ask('ram 6000 y 32gb').hints, []);
});

test('lo que no es una pieza se dice, sin colar piezas parecidas', () => {
  for (const query of ['pantalla', 'monitor 144hz', 'teclado gaming', 'Windows 11', 'pasta térmica', 'auriculares']) {
    const {items: found, label, hints} = ask(query);
    assert.equal(found.length, 0, query);
    assert.match(label, /va aparte/, query);
    assert.equal(hints.length, 3, query);
  }
  // Con el nombre de la pieza sí es una pieza.
  assert.doesNotMatch(ask('disipador con pantalla').label, /va aparte/);
  for (const query of ['minecraft', 'gta 6', 'gráfica para minecraft']) assert.match(ask(query).label, /Aún no tenemos FPS/, query);
});

test('las preguntas de consejo y de montaje llevan a su guía', () => {
  assert.deepEqual(
    [ask('qué gráfica me compro').items.length, ask('qué gráfica me compro').hints[0].href],
    [0, '/guias/' + guideSlugs.gpu + '/']
  );
  assert.equal(ask('mejor procesador').hints[0].href, '/guias/' + guideSlugs.cpu + '/');
  assert.ok(ask('mejor procesador').items.length);
  assert.equal(ask('como montar un pc').hints[0].href, '/guias/como-montar-un-pc-paso-a-paso/');
  assert.equal(ask('guías').hints[0].href, '/guias/');
  assert.equal(ask('pc gamer 1000').hints[0].amount, 1000);
  // Del ruido no hay datos: se avisa y se busca el resto.
  assert.deepEqual(names('gráfica silenciosa para 4k'), ['PNY GeForce RTX 5070 Ti']);
  assert.match(ask('fuente silenciosa').label, /sin datos de ruido/);
});

test('las páginas a las que manda el buscador existen', async () => {
  const {gpuComparisons, comparisonPath, howToGuides, usageGuides, valueGuides} = await import('../scripts/generate-static.mjs');
  assert.deepEqual(comparisonPairs.map(comparisonHref).sort(), gpuComparisons.map(comparisonPath).sort());
  for (const [type, slug] of Object.entries(guideSlugs)) assert.equal(valueGuides.find(guide => guide.slug === slug)?.type, type);
  assert.ok(howToGuides.some(({slug}) => slug === 'como-montar-un-pc-paso-a-paso'));
  assert.ok(usageGuides.some(({slug}) => slug === 'pc-gaming-silencioso'));
});

test('el tipo ya elegido no convierte cualquier texto en una coincidencia', () => {
  const cpus = items.filter(item => item.type === 'cpu');
  const read = query => answer(cpus, query, {type: 'cpu', plain: text => searchParts(cpus, text)});
  assert.deepEqual(read('rtx 5070').items, []);
  assert.equal(read('ryzen 99999').loose, true);
  assert.equal(read('procesador').items.length, cpus.length);
  assert.equal(read('ryzen 5 7600').items[0].name, 'AMD Ryzen 5 7600');
});

test('«gráfica barata para 1080p» enseña primero las que valen para empezar, no solo las recomendadas', () => {
  const card = (id, euros) => item('gpu', realById.get(id).model, partFacts(realById.get(id)), euros);
  const list = [card('asus-5070-dual-oc', 600), card('asus-dual-rtx3050-o8g', 380), card('asrock-a380-challenger-itx', 150)];
  assert.deepEqual(
    answer(list, 'gráfica barata para 1080p', {plain}).items.map(({offer}) => offer.cents),
    [38000, 60000]
  );
});

test('«gráfica barata» deja las GT de oficina al final, salvo que se pidan', () => {
  const list = [
    item('gpu', 'ASUS GeForce GT 710', '2 GB de memoria', 60),
    item('gpu', 'Zotac GeForce GTX 1650', '4 GB de memoria', 180),
    item('gpu', 'Sapphire Radeon RX 7600', '8 GB de memoria · para empezar a 1080p', 250)
  ];
  const find = query => answer(list, query, {plain: () => []});
  for (const query of ['gráfica barata', 'tarjeta gráfica']) {
    assert.deepEqual(
      find(query).items.map(({name}) => name),
      ['Zotac GeForce GTX 1650', 'Sapphire Radeon RX 7600', 'ASUS GeForce GT 710'],
      query
    );
    assert.match(find(query).label, /GT de oficina, al final/);
  }
  assert.doesNotMatch(find('gráfica gt 710').label, /al final/);
  assert.doesNotMatch(answer(list.slice(1), 'gráfica barata', {plain: () => []}).label, /oficina/, 'sin ninguna no se mencionan');
  assert.equal(find('gráfica gt 710').items[0].name, 'ASUS GeForce GT 710');
  assert.equal(find('gráfica por menos de 100 €').items[0].name, 'ASUS GeForce GT 710');
});

test('un modelo que no existe enseña los de número más cercano', () => {
  const list = [
    item('gpu', 'Zotac GeForce RTX 3050', '8 GB de memoria', 250),
    item('gpu', 'ASUS GeForce RTX 5070', '12 GB de memoria', 600),
    item('gpu', 'PNY GeForce RTX 5060', '8 GB de memoria', 300),
    item('gpu', 'Sapphire Radeon RX 9070', '16 GB de memoria', 650),
    item('cpu', 'Intel Core i5-12400F', '6 núcleos', 130),
    item('cpu', 'AMD Ryzen 7 9700X', '8 núcleos', 280)
  ];
  const find = query => answer(list, query, {plain: () => []});
  const names = query => find(query).items.map(({name}) => name);
  assert.deepEqual(names('rtx 5075'), ['ASUS GeForce RTX 5070', 'PNY GeForce RTX 5060']);
  assert.match(find('rtx 5075').label, /^No hay nada igual a «rtx 5075»/);
  assert.deepEqual(names('rx 9080'), ['Sapphire Radeon RX 9070']);
  assert.deepEqual(names('rtx 9070'), ['Sapphire Radeon RX 9070'], 'el número vale más que la marca cambiada');
  assert.deepEqual(names('i5 12450'), ['Intel Core i5-12400F']);
  assert.deepEqual(names('ryzen 7 9750x'), ['AMD Ryzen 7 9700X']);
  assert.ok(!names('rtx 9999').length || !find('rtx 9999').items.some(({name}) => name.includes('9070')), 'sin nada cerca no se fuerza');
});
