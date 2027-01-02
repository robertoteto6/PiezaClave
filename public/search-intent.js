// Entiende búsquedas escritas como se habla: «gráfica barata», «ram 32 gb» o
// «pc para fortnite». Lo usan el buscador de la portada y el de las páginas
// estáticas. Trabaja con {type, name, reference, facts, tags, offer: {cents} | null} y no
// carga el catálogo. Lo que no se entiende se busca como texto, nunca se inventa.
const normalize = value =>
  String(value ?? '')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

// «rtx5070ti» se escribe junto, pero en las fichas va separado.
export const spaced = query =>
  String(query ?? '')
    .replace(/(?<=^|\s)(rtx|gtx|rx)(?=\d{3,4}(?:ti|super|xtx?|gre)?(?:\s|$))/gi, '$1 ')
    .replace(/(?<=(?:^|\s)\d{4})(ti|super|xtx?|gre)(?=\s|$)/gi, ' $1');

// Tipo de pieza: [tipo, título, palabras].
const kinds = [
  ['gpu', 'Tarjetas gráficas', /\b(?:tarjetas? (?:graficas?|de video)|graficas?|gpus?)\b/],
  ['cpu', 'Procesadores', /\b(?:procesador(?:es)?|cpus?|micros?(?![ -]?atx)|microprocesador(?:es)?)\b/],
  ['board', 'Placas base', /\b(?:placas?(?: base| madre)?|motherboards?)\b/],
  [
    'cooler',
    'Refrigeración',
    /\b(?:disipador(?:es)?|refrigeracion(?: liquida)?|refrigerador(?:es)?|ventilador(?:es)?|cooler(?! ?master))\b/
  ],
  ['psu', 'Fuentes de alimentación', /\b(?:fuentes?(?: de alimentacion)?|psus?)\b/],
  ['ssd', 'Almacenamiento', /\b(?:discos?(?: duros?)?|ssds?|hdds?|almacenamiento)\b/],
  ['case', 'Cajas', /\b(?:cajas?|torres?|semitorres?|chasis)\b/],
  ['ram', 'Memoria RAM', /\b(?:memorias?(?: ram)?|rams?)\b/]
];
export const kindTitles = Object.fromEntries(kinds.map(([type, title]) => [type, title]));

// Juegos con pruebas propias: [título de gaming.js, cómo se escribe].
const games = [
  ['Fortnite', /\bfortnite\b/],
  ['Counter-Strike 2', /\b(?:cs ?2|cs ?go|counter[ -]?strike(?: 2)?)\b/],
  ['Valorant', /\bvalorant\b/],
  ['PUBG: Battlegrounds', /\bpubg\b/],
  ['Call of Duty: Black Ops 7', /\b(?:cod|call of duty|black ops)(?: ?7)?\b/],
  ['Marvel Rivals', /\bmarvel rivals\b/],
  ['Cyberpunk 2077', /\bcyberpunk(?: 2077)?\b/],
  ['Battlefield 6', /\b(?:battlefield(?: 6)?|bf ?6)\b/],
  ['Hogwarts Legacy', /\bhogwarts(?: legacy)?\b/],
  ['Forza Horizon 5', /\bforza(?: horizon)?(?: 5)?\b/],
  ['Alan Wake 2', /\balan wake(?: 2)?\b/],
  ['Black Myth: Wukong', /\b(?:black myth )?wukong\b/],
  ['Starfield', /\bstarfield\b/],
  ['Palworld', /\bpalworld\b/],
  ['ARC Raiders', /\barc raiders\b/],
  ["Assassin's Creed Shadows", /\bassassin'?s creed(?: shadows)?\b/],
  ['Borderlands 4', /\bborderlands(?: 4)?\b/],
  ['F1 25', /\bf1(?: ?25)?\b/],
  ['Doom: The Dark Ages', /\bdoom\b/],
  ['Spider-Man 2', /\bspider[ -]?man(?: 2)?\b/]
];
export const knownGames = games.map(([title]) => title);

const levels = ['1080p', '1440p', '4K'];
const levelWords = [
  [2, /\b(?:4k|uhd|2160p?)\b/],
  [1, /\b(?:1440p?|2k|qhd|wqhd)\b/],
  [0, /\b(?:1080p?|full ?hd|fhd)\b/]
];
// Páginas propias que contestan mejor que una lista de piezas.
export const guideSlugs = {
  gpu: 'mejor-tarjeta-grafica-calidad-precio',
  cpu: 'mejor-procesador-calidad-precio',
  board: 'mejor-placa-base-calidad-precio',
  ram: 'mejor-memoria-ram-calidad-precio',
  case: 'mejor-caja-pc-calidad-precio',
  cooler: 'mejor-disipador-cpu-calidad-precio',
  psu: 'mejor-fuente-de-alimentacion-calidad-precio'
};
// Las de scripts/generate-static.mjs (lo vigila test/search-intent.test.js).
export const comparisonPairs = [
  ['RTX 5070', 'RX 9070 XT'],
  ['RTX 5070', 'RX 9070'],
  ['RTX 5060 Ti 16 GB', 'RX 9060 XT 16 GB'],
  ['RTX 5080', 'RTX 5070 Ti'],
  ['RTX 5070 Ti', 'RX 9070 XT'],
  ['RTX 5070', 'RTX 5070 Ti'],
  ['RX 9070', 'RX 9070 XT'],
  ['RTX 5060 Ti 16 GB', 'RTX 5070'],
  ['RTX 5060', 'RTX 5060 Ti 16 GB'],
  ['RTX 5060', 'RTX 4060']
];
const page = (href, title, note) => ({kind: 'page', href, title, note});
export const comparisonHref = ([a, b]) =>
  '/comparativas/' +
  [a, b]
    .map(name =>
      name
        .toLowerCase()
        .replace(/(\d) gb/, '$1gb')
        .replace(/ /g, '-')
    )
    .join('-vs-') +
  '/';
const howTo = () => page('/guias/como-montar-un-pc-paso-a-paso/', 'Cómo montar un PC paso a paso', 'Herramientas, orden y primer arranque');
const allGuides = () => page('/guias/', 'Guías de PC gaming', 'Por presupuesto, por uso y la mejor pieza de cada tipo');
const allComparisons = () => page('/comparativas/', 'Comparativas de gráficas', 'FPS y precio de una frente a otra');
const quietGuide = () => page('/guias/pc-gaming-silencioso/', 'PC gaming silencioso', 'Qué mirar para que haga menos ruido');

// «rtx 5070 vs rx 9070»: los dos modelos, o null.
const versus = /\s(?:vs\.?|versus|contra|frente a|o|y|con)\s/;
function modelsOf(query) {
  const text = ' ' + normalize(spaced(query)).replace(/[¿?¡!,;:"«»()]/g, ' ') + ' ',
    said = /\s(?:vs\.?|versus|contra|frente a|o)\s|\b(?:compar\w*|diferencias?)\b/.test(text);
  if (!said || !versus.test(text)) return null;
  const found = [
    ...text.matchAll(/(?<![a-z0-9])(rtx|gtx|rx)? ?(\d{4})(?: (ti|super|xtx?|gre))?(?: (super))?(?: (\d{1,2}) ?gb?)?(?![a-z0-9])/g)
  ];
  if (found.length !== 2) return null;
  return found.map(([, brand, digits, suffix = '', extra = '', gb = '']) => ({
    // Sin marca: las RX son 5000 a 9000 acabadas en 00, 50 o 70 con XT, y las 90xx.
    brand: brand ?? (/^90|xt|gre/.test(digits + suffix) ? 'rx' : 'rtx'),
    chip: [digits, suffix, extra].filter(Boolean).join(' '),
    gb
  }));
}
const chipName = ({brand, chip}) =>
  (brand + ' ' + chip)
    .toUpperCase()
    .replace(/ TI\b/, ' Ti')
    .replace(/ SUPER\b/, ' SUPER');
function comparisonAnswer(items, query, type) {
  if (type && type !== 'gpu') return null;
  const models = modelsOf(query);
  if (!models) return null;
  const names = models.map(chipName),
    fits = (pair, [a, b]) =>
      [a, b].every(
        (model, i) =>
          pair[i].replace(/ \d+ GB$/, '') === names[models.indexOf(model)] &&
          (!model.gb || !/GB$/.test(pair[i]) || pair[i].endsWith(' ' + model.gb + ' GB'))
      ),
    pair = comparisonPairs.find(option => fits(option, models) || fits(option, [models[1], models[0]]));
  const lists = models.map(({brand, chip, gb}) => {
    const test = new RegExp('\\b' + brand + ' ?' + chip.replace(/ /g, ' ?') + '(?! ?(?:ti|super|xtx?|gre)\\b)(?![a-z0-9])');
    return byPrice(
      items.filter(item => item.type === 'gpu' && test.test(normalize(item.name)) && (!gb || textOf(item).includes(gb + ' gb')))
    );
  });
  if (!pair && !lists.every(list => list.length)) return null;
  // Una de cada, por turnos: así se ven las dos sin bajar.
  const mixed = [];
  for (let i = 0; i < Math.max(...lists.map(({length}) => length)); i++) for (const list of lists) if (list[i]) mixed.push(list[i]);
  return {
    items: mixed,
    label: names.join(' y '),
    hints: [pair ? page(comparisonHref(pair), pair.join(' vs '), 'Cuál da más FPS y cuánto cuesta cada una hoy') : allComparisons()]
  };
}

// Lo que no es una de las ocho piezas, y juegos conocidos de los que no hay pruebas.
const elsewhere =
  /^(?:(?:monitor|pantalla|teclado|raton|auricular|altavoz|altavoce|silla|webcam|microfono|alfombrilla|portatil|portatile|consola|impresora)(?:e?s)?|windows(?: \d+)?|pasta termica|tarjeta de (?:red|sonido)(?: wifi)?)(?: (?:gaming|gamer|pc|barat[oa]|4k|\d+ ?(?:hz|pulgadas)|para (?:pc|jugar)))*$/;
const untested =
  /\b(?:minecraft|gta ?(?:6|5|vi|v)?|roblox|league of legends|lol|apex(?: legends)?|overwatch(?: 2)?|rocket league|elden ring|warzone|diablo(?: (?:4|iv))?|world of warcraft|wow|los sims(?: 4)?|sims(?: 4)?)(?![a-z0-9])/;
function pageAnswer(query, type) {
  if (type) return null;
  const text = normalize(query)
      .replace(/[¿?¡!,;:"«»()]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim(),
    said = '«' + query.trim() + '»';
  if (elsewhere.test(text))
    return {items: [], label: 'Aquí solo hay piezas para montar el PC: ' + said + ' va aparte.', hints: shortcuts(null)};
  if (
    /^(?:como )?(?:montar|monto|armar|construir|ensamblar)(?: (?:un|mi))?(?: (?:pc|ordenador))?(?: (?:gaming|gamer|paso a paso|por piezas))*$/.test(
      text
    )
  )
    return {items: [], label: '', hints: [howTo(), ...shortcuts(null)]};
  if (/^guias?\b/.test(text)) return {items: [], label: '', hints: [allGuides(), howTo()]};
  if (/^comparativas?$/.test(text)) return {items: [], label: '', hints: [allComparisons()]};
  if (/^(?:pc|ordenador|equipo)(?: (?:gaming|gamer))? silencioso$/.test(text)) return {items: [], label: '', hints: [quietGuide()]};
  const game = untested.exec(text);
  if (game && !kinds.some(([kind, , pattern]) => kind !== 'gpu' && pattern.test(text)))
    return {
      items: [],
      label: 'Aún no tenemos FPS medidos de «' + game[0].trim() + '». Prueba con otro juego o por presupuesto:',
      hints: shortcuts(null)
    };
  return null;
}

const filler =
  /^(?:de|del|para|con|un|una|uno|el|la|los|las|lo|mi|y|o|por|en|a|al|que|jugar|juegos?|precios?|comprar|quiero|necesito|busco|euros?|eur|€|buen[oa]?s?|bonit[oa]s?|calidad|relacion|calidad-precio|mhz|mt\/s|ordenador(?:es)?|pcs?|cual|me|te|compro|compra|elegir|elijo|pongo|recomiendas?|recomendad[oa]s?|recomendacion(?:es)?)$/;
// Cómo se dice y cómo aparece en las fichas.
const am5 = '[abx](?:620|650|840|850|670|870)',
  am4 = '[abx](?:320|350|370|450|470|520|550|570)',
  intel = '[hbzq](?:310|360|370|390|410|460|470|490|510|560|570|590|610|660|670|690|760|770|790|810|860|870|890)';
const wordsFor = {
  any: {
    'sin-wifi': 'sin wifi',
    'blanc[oa]s?': 'blanc|white',
    'negr[oa]s?': 'negr|black',
    'matx|micro-?atx': 'micro-atx|matx',
    'itx|mini-?itx': 'mini-itx',
    'pequen[oa]s?|compact[oa]s?': 'mini-itx|micro-atx',
    wifi: 'con wifi',
    'inalambric[oa]s?': 'con wifi',
    'liquid[oa]s?|aio': 'liquida',
    hdd: 'disco duro',
    'mecanic[oa]s?': 'disco duro',
    nvidia: 'geforce|rtx|gtx'
  },
  gpu: {amd: 'radeon|\\brx ', intel: '\\barc '},
  board: {
    am5: am5 + '|am5',
    am4: am4 + '|am4',
    amd: am5 + '|' + am4,
    intel,
    '(?:lga)?1700': 'lga1700|[hbz](?:610|660|670|690|760|770|790)',
    '(?:lga)?1851': 'lga1851|[hbz](?:810|860|890)',
    '(?:lga)?1200': 'lga1200',
    atx: '(?<!micro[- ]|m|e-)atx'
  },
  cpu: {am5: 'ryzen \\d (?:pro )?[789]\\d{3}|am5', am4: 'ryzen \\d (?:pro )?[1-5]\\d{3}|am4'},
  cooler: {
    amd: 'am[45]',
    intel: 'lga',
    '(?:lga)?1700': 'lga1700',
    '(?:lga)?1851': 'lga1851',
    '(?:lga)?1200': 'lga1200',
    '(?:lga)?1151': 'lga1151'
  },
  psu: {modular: '(?<!no-|semi-?)modular'},
  // La ficha dice la placa más grande que cabe.
  case: {atx: '(?<!micro[- ]|m)atx'}
};
const escape = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// Lo corto («5», «oc») solo vale como palabra entera: «ryzen 5» no es «ryzen 7 5700».
const wordTest = word => new RegExp(word.length < 3 || /^\d+$/.test(word) ? '(?<![a-z0-9])' + escape(word) + '(?![a-z0-9])' : escape(word));
function testFor(word, type) {
  for (const table of [wordsFor[type], wordsFor.any])
    for (const [said, written] of Object.entries(table ?? {})) if (new RegExp('^(?:' + said + ')$').test(word)) return new RegExp(written);
  return wordTest(word);
}

// ¿Es una característica con otra forma de escribirse: «blanca», «nvidia», «am5»?
const isTrait = (word, type) =>
  [wordsFor[type], wordsFor.any].some(table => Object.keys(table ?? {}).some(said => new RegExp('^(?:' + said + ')$').test(word)));

const amountOf = text => Number(text.replace(/[. ]/g, '')) * 100;

// Lectura de la frase, o null si solo es texto (un modelo, una referencia).
export function understand(query, type = '') {
  // «mini itx», «lga 1700» o «no modular» son una sola característica.
  let text =
    ' ' +
    normalize(query)
      .replace(/[¿?¡!,;:"«»()]/g, ' ')
      .replace(/\b(mini|micro|e) (atx|itx)\b/g, '$1-$2')
      .replace(/\b(lga|cl) (\d{2,4})\b/g, '$1$2')
      .replace(/\bno modular/g, 'no-modular')
      .replace(/\bwi-fi\b/g, 'wifi')
      .replace(/\bsin wifi\b/g, 'sin-wifi')
      .replace(/\bsemi[ -]modular/g, 'semimodular')
      .replace(/\b(?:full|totalmente) modular/g, 'modular') +
    ' ';
  const intent = {
    type,
    maxCents: 0,
    cheap: false,
    best: false,
    level: -1,
    tests: [],
    pc: false,
    game: '',
    quiet: false,
    advice: false,
    rest: []
  };
  const take = (pattern, found) => {
    const match = pattern.exec(text);
    if (!match) return false;
    text = text.slice(0, match.index) + ' ' + text.slice(match.index + match[0].length);
    found(match);
    return true;
  };
  let said = false;
  // Ninguna ficha dice cuánto ruido hace: se quita de la búsqueda y se avisa.
  take(/\b(?:mas )?silencios[oa]s?\b/, () => (intent.quiet = true));
  intent.advice = /\b(?:que|cual)\b.*\b(?:compro|elijo|elegir|pongo|recomiendas?)\b|\brecomend/.test(text);
  if (
    take(
      /(?:menos de|hasta|maximo(?: de)?|por|<)\s*(\d{1,3}(?:[. ]\d{3})+|\d{2,5})(?!\s*(?:gb|tb|w|mhz|p)\b)\s*(?:€|euros?\b|eur\b)?/,
      m => (intent.maxCents = amountOf(m[1]))
    )
  )
    said = true;
  else if (take(/(?<![\d.])(\d{1,3}(?:\.\d{3})+|\d{2,5})\s*(?:€|euros?\b|eur\b)/, m => (intent.maxCents = amountOf(m[1])))) said = true;
  if (take(/\b(?:mas )?(?:barat[oa]s?|economic[oa]s?|low cost|ofertas?|chollos?)\b/, () => (intent.cheap = true))) said = true;
  if (take(/\b(?:mejor(?:es)?|(?:mas )?potentes?|gama alta)\b/, () => (intent.best = true))) said = true;
  for (const [title, pattern] of games) if (!intent.game && take(pattern, () => (intent.game = title))) said = true;
  const named = ([word]) => {
    if (/ssd|hdd/.test(word)) intent.tests.push(testFor(word.replace(/s$/, '')));
    if (/duro/.test(word) && !/\b(?:ssd|nvme|solido|m\.2)\b/.test(text)) intent.tests.push(/disco duro/);
    if (/liquida/.test(word)) intent.tests.push(/liquida/);
  };
  // Dentro de una categoría su nombre sobra: «gráfica barata» en gráficas.
  if (type) take(kinds.find(([kind]) => kind === type)[2], named);
  else
    for (const [kind, , pattern] of kinds) {
      if (
        take(pattern, match => {
          intent.type = kind;
          named(match);
        })
      ) {
        said = true;
        break;
      }
    }
  // Capacidad y potencia dicen por sí solas de qué pieza se habla si no hay más texto.
  let implied = '';
  take(/\b(\d+)\s*x\s*(\d+)\s*(?:gb)?\b/, ([, a, b]) => {
    intent.tests.push(new RegExp('\\(' + a + ' × ' + b + '\\)'));
    implied = 'ram';
  });
  take(/\b(\d+(?:[.,]\d+)?)\s*(gb|tb|gigas?|teras?)\b(?: de memoria| de ram)?/, ([, size, unit]) => {
    let amount = size.replace('.', ','),
      name = unit[0] === 't' ? 'tb' : 'gb';
    if (name === 'gb' && amount === '1000') [amount, name] = ['1', 'tb'];
    if (name === 'gb' && amount === '2000') [amount, name] = ['2', 'tb'];
    intent.tests.push(new RegExp('(?:^|[^\\d,.])' + amount.replace(',', '[.,]') + ' ' + name + '\\b'));
    implied ||= name === 'tb' ? 'ssd' : '';
  });
  take(/\bddr ?([345])\b/, ([, version]) => {
    intent.tests.push(new RegExp('ddr' + version));
    implied = 'ram';
  });
  take(/\b(\d{3,4})\s*(?:w|vatios)\b/, ([, watts]) => {
    intent.tests.push(new RegExp('(?:^|\\D)' + watts + ' ?w\\b'));
    implied ||= 'psu';
  });
  take(/\b(\d+) ?(?:nucleos|cores)\b/, ([, cores]) => {
    intent.tests.push(new RegExp('(?:^|\\D)' + cores + ' nucleos'));
    implied ||= 'cpu';
  });
  if (!intent.type || intent.type === 'psu')
    take(/\batx ?(3(?:\.\d)?)(?![\d.])/, ([, version]) => {
      intent.tests.push(new RegExp('atx ' + version.replace('.', '\\.')));
      implied ||= 'psu';
    });
  if (!intent.type || intent.type === 'ssd')
    take(/\bnvme\b/, () => {
      intent.tests.push(/nvme/);
      implied = 'ssd';
    });
  if (intent.type === 'ssd')
    take(/\b(?:pci-?e|gen) ?(?:gen ?)?(\d)(?:\.0)?(?![.\d])/, ([, version]) => intent.tests.push(new RegExp('pcie ' + version)));
  for (const [level, pattern] of levelWords) if (intent.level < 0) take(pattern, () => (intent.level = level));
  if (/\b(?:pcs?|ordenador(?:es)?|equipo|sobremesa)\b/.test(text)) {
    intent.pc = !intent.type;
    text = text.replace(/\bequipo|sobremesa\b/, ' ');
  }
  const words = text.split(/\s+/).filter(word => word && !filler.test(word));
  // «pc gamer 1000»: lo de jugar ya se sabe.
  if (intent.pc && words.length > 1 && /^gam(?:ing|er)$/.test(words[0])) words.shift();
  // «pc 1000»: con un PC, un número suelto es el presupuesto.
  if (intent.pc && !intent.maxCents && words.length === 1 && /^(?:\d{3,5}|\d{1,2}\.\d{3})$/.test(words[0]))
    intent.maxCents = amountOf(words.pop());
  intent.rest = words.length === 1 && /^gam(?:ing|er)$/.test(words[0]) ? [] : words;
  // Un zócalo o el wifi, sin más, hablan de la placa.
  if (!intent.type && !intent.pc && words.length === 1 && /^(?:am[45]|lga\d{4}|1851|(?:sin-)?wifi)$/.test(words[0])) implied = 'board';
  if (!intent.type && !intent.pc && words.join() === 'nvidia') implied = 'gpu';
  if (!intent.type && !intent.pc && implied && intent.rest.every(word => isTrait(word, implied))) {
    intent.type = implied;
    said = true;
  }
  if (intent.pc && !intent.rest.length) said = true;
  if (!said && intent.level >= 0 && !intent.rest.length) said = true;
  return said || type ? intent : null;
}

const textOf = item => (item.plain ??= normalize(item.name + ' ' + item.reference + ' · ' + item.facts + ' · ' + (item.tags ?? '')));
const levelOf = item => levels.indexOf(/a (1080p|1440p|4K)$/.exec(item.facts)?.[1]);
const price = item => item.offer?.cents ?? Infinity;
// «Gráfica barata»: las GeForce GT (710, 730, 1030) son las que menos cuestan, pero dan
// imagen y poco más. Van al final salvo que se pidan por su nombre.
const officeLast = ({type, maxCents, best, cheap, rest = []}) => type === 'gpu' && (cheap || !(best || maxCents)) && !rest.includes('gt');
const isOffice = item => /\bgt \d{3,4}\b/.test(textOf(item));

// Piezas que cumplen todo lo pedido, en el orden que pide la frase. `rank` deja
// para el final las que no convienen (por ejemplo, las que chocan con el montaje).
export function matchIntent(items, intent, rank = () => 0) {
  const {type, maxCents, best, cheap, level} = intent;
  if (intent.pc || (!type && !cheap && !maxCents && !best) || (!type && !intent.rest.length && !intent.tests.length)) return [];
  const tests = [...intent.tests, ...intent.rest.map(word => testFor(word, type))],
    phrase = intent.rest.join(' ');
  const found = items.filter(
    item =>
      (!type || item.type === type) &&
      (!maxCents || price(item) <= maxCents) &&
      (level < 0 || item.type !== 'gpu' || levelOf(item) >= level) &&
      tests.every(test => test.test(textOf(item)))
  );
  const down = !cheap && (best || maxCents > 0),
    byLevel = down && type === 'gpu',
    office = item => (officeLast(intent) && isOffice(item) ? 1 : 0),
    keys = new Map(
      found.map(item => [item, [rank(item), item.offer ? 0 : 1, !cheap && phrase && !textOf(item).includes(phrase) ? 1 : 0, office(item)]])
    );
  return found.sort((a, b) => {
    const x = keys.get(a),
      y = keys.get(b);
    return (
      x[0] - y[0] ||
      x[1] - y[1] ||
      x[2] - y[2] ||
      x[3] - y[3] ||
      (byLevel ? levelOf(b) - levelOf(a) : 0) ||
      (value => (Number.isFinite(value) ? value : 0))((price(a) - price(b)) * (down && (maxCents || !byLevel) ? -1 : 1))
    );
  });
}

const euros = new Intl.NumberFormat('es-ES', {maximumFractionDigits: 0, useGrouping: 'always'});
function labelOf(intent, found = []) {
  const {type, maxCents, cheap, best, level, quiet} = intent,
    byLevel = type === 'gpu' && !cheap && (best || maxCents),
    order = 'precio de ' + (cheap || !(best || maxCents) ? 'menor a mayor' : 'mayor a menor');
  return [
    kindTitles[type] ?? 'Piezas',
    level >= 0 && type === 'gpu' ? 'para jugar a ' + levels[level] : '',
    maxCents ? 'hasta ' + euros.format(maxCents / 100) + ' €' : '',
    byLevel ? 'primero las que llegan a más resolución' : order,
    officeLast(intent) && found.some(isOffice) && !isOffice(found[0]) ? 'las GT de oficina, al final' : '',
    quiet ? 'sin datos de ruido' : ''
  ]
    .filter(Boolean)
    .join(' · ');
}

// Atajos a un PC completo o a una página: {kind, title, note, amount | game | href}.
export function shortcuts(intent) {
  const list = [];
  if (intent?.game) list.push({kind: 'game', game: intent.game, title: 'PC para ' + intent.game, note: 'Elige resolución y FPS'});
  if (intent && !intent.pc) return list;
  if (intent?.maxCents)
    list.push({
      kind: 'budget',
      amount: intent.maxCents / 100,
      title: 'PC por ' + euros.format(intent.maxCents / 100) + ' €',
      note: 'Con las ofertas de hoy'
    });
  if (list.length) return list;
  return [
    {kind: 'budget', amount: 0, title: 'PC por tu presupuesto', note: 'Dinos cuánto quieres gastar'},
    {kind: 'game', game: '', title: 'PC para un juego', note: 'Elige juego, resolución y FPS'},
    {kind: 'examples', title: 'PC de ejemplo', note: 'Para empezar, directos, 4K…'}
  ];
}
// Los mismos atajos desde una página estática: la portada los abre al llegar.
export const shortcutHref = ({kind, amount, game, href}) =>
  href ??
  (kind === 'budget'
    ? '/?presupuesto=' + (amount || '')
    : kind === 'game'
      ? game
        ? '/?juego=' + encodeURIComponent(game)
        : '/#gaming'
      : '/#real-presets-title');

// ¿Están a una letra de distancia (o dos, si la palabra es larga)?
function near(a, b) {
  const limit = a.length > 6 ? 2 : 1;
  if (Math.abs(a.length - b.length) > limit) return false;
  let row = [...Array(b.length + 1).keys()];
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length] <= limit;
}
const spoken =
  'grafica graficas tarjeta procesador procesadores placa base disipador refrigeracion ventilador fuente alimentacion disco memoria caja torre barata barato baratas baratos ordenador monitor teclado raton portatil fortnite valorant cyberpunk battlefield liquida'.split(
    ' '
  );
// Corrige las palabras que no salen en ninguna ficha. Los números no se tocan.
function correct(items, query) {
  const words = new Set(spoken);
  for (const item of items) for (const word of textOf(item).match(/[a-z]{4,}/g) ?? []) words.add(word);
  let changed = false;
  const fixed = normalize(query)
    .split(/\s+/)
    .map(word => {
      if (!/^[a-z]{4,}$/.test(word) || words.has(word) || filler.test(word)) return word;
      const close = [...words].find(other => other[0] === word[0] && near(word, other)) ?? [...words].find(other => near(word, other));
      changed ||= Boolean(close);
      return close ?? word;
    })
    .join(' ');
  return changed ? fixed : '';
}

// Lo que encaja, lo que tiene oferta y de menor a mayor precio.
function byPrice(items, rank = () => 0) {
  const ranks = new Map(items.map(item => [item, rank(item)]));
  return items.sort((a, b) => ranks.get(a) - ranks.get(b) || !a.offer - !b.offer || (a.offer && b.offer ? price(a) - price(b) : 0));
}

// Con qué se comprueba cada pieza, por orden: «fuente para» habla de la gráfica.
const goesWith = {
  board: ['cpu', 'case', 'ram', 'cooler'],
  cooler: ['cpu', 'board', 'case'],
  ram: ['cpu', 'board'],
  psu: ['gpu', 'case'],
  case: ['gpu', 'board', 'cooler'],
  cpu: ['board'],
  gpu: ['case', 'psu'],
  ssd: ['board']
};
const wordsOf = item => (item.words ??= new Set(normalize(item.name).split(/[^a-z0-9.]+/)));
const variant = /^(?:ti|super|xtx?|gre)$/;
// «placa para i5 12400f»: qué se busca y las piezas nombradas detrás, o null.
export function targetOf(items, query, type = '') {
  const match = /^(.*?)(?:^|\s)(?:para|compatibles? con)\s+(.+)$/.exec(normalize(spaced(query)).replace(/[¿?¡!,;:"«»()]/g, ' '));
  if (!match) return null;
  let [, before, subject] = match,
    kind = '';
  subject = subject.replace(/\b(?:mas )?(?:barat[oa]s?|economic[oa]s?)\b/g, word => ((before += ' ' + word), ' '));
  const intent = understand(before, type),
    wanted = intent?.type;
  if (!wanted) return null;
  for (const [name, , pattern] of kinds)
    if (!kind && name !== wanted && pattern.test(subject)) {
      kind = name;
      subject = subject.replace(pattern, ' ');
    }
  const words = subject.split(/[\s-]+/).filter(word => word && !filler.test(word));
  if (
    !words.length ||
    !words.some(word => /\d{3}/.test(word) || (kind && words.length > 1)) ||
    /^(?:lga)?(?:1151|1200|1700|1851)$/.test(words.join())
  )
    return null;
  const pool = items.filter(item => goesWith[wanted].includes(item.type) && (!kind || item.type === kind)),
    exact = pool.filter(item => words.every(word => wordsOf(item).has(word))),
    // «3200» a secas es una velocidad, no el principio de un modelo.
    named =
      exact.length || /^\d+$/.test(words.join())
        ? exact
        : pool.filter(item => words.every(word => [...wordsOf(item)].some(other => other.startsWith(word)))),
    // «RTX 5070» no es la «RTX 5070 Ti».
    plainOnes = named.filter(item => ![...wordsOf(item)].some(word => variant.test(word) && !words.includes(word))),
    list = plainOnes.length ? plainOnes : named,
    main = goesWith[wanted].find(name => list.some(item => item.type === name));
  return main ? {intent, type: wanted, items: list.filter(item => item.type === main), said: words.join(' ')} : null;
}

// «rtx 5075» o «ryzen 7 9750x»: modelos que no existen. Cuánto se aparta el número de
// cada pieza del escrito, hasta 100; vacío si no se ha escrito un modelo.
function nearestModels(items, words, family = words.filter(word => /^(?:rtx|gtx|rx|arc|ryzen|i[3579])$/.test(word))) {
  const typed = words.map(word => /^(\d{4,5})[a-z]{0,3}$/.exec(word)?.[1]).find(Boolean),
    apart = new Map();
  if (!typed) return apart;
  for (const item of items) {
    if (!/^[cg]pu$/.test(item.type) || !family.every(word => wordsOf(item).has(word))) continue;
    for (const word of wordsOf(item)) {
      const digits = /^\d{4,5}/.exec(word)?.[0];
      const gap = digits?.length === typed.length ? Math.abs(digits - typed) : Infinity;
      if (gap <= 100) apart.set(item, Math.min(apart.get(item) ?? gap, gap));
    }
  }
  // «rtx 9070»: el número existe con otra marca.
  return apart.size || !family.length ? apart : nearestModels(items, words, []);
}

// Respuesta a lo escrito: {items, label, hints}. `plain(texto)` es la búsqueda por
// modelo o referencia de cada página y `fits(ids)` dice cómo encaja una pieza con
// las nombradas: 0 bien, 1 con avisos, 2 no. Si nada encaja, lo más parecido y atajos.
export function answer(items, written, {type = '', rank, plain, fits}) {
  const query = spaced(written);
  const own = pageAnswer(written, type) ?? comparisonAnswer(items, query, type);
  if (own) return own;
  const pool = type ? items.filter(item => item.type === type) : items;
  const target = fits && targetOf(items, query, type),
    fit = target && fits(target.items.map(({id}) => id));
  if (fit) {
    const levels = new Map(),
      level = item => levels.get(item) ?? levels.set(item, fit(item.id)).get(item);
    const found = matchIntent(pool, target.intent, level).filter(item => level(item) < 2);
    if (found.length) {
      const [title, ...rest] = labelOf(target.intent, found).split(' · ');
      return {items: found, label: [title + ' para «' + target.said + '»', ...rest].join(' · '), hints: [], target: true};
    }
  }
  const attempt = text => {
    const intent = understand(text, type),
      explicit =
        intent &&
        (!type ||
          intent.cheap ||
          intent.best ||
          intent.maxCents ||
          intent.tests.length ||
          intent.level >= 0 ||
          intent.rest.some(word => isTrait(word, type))),
      hints = explicit && (intent.game || (intent.pc && !intent.rest.length)) ? shortcuts(intent) : [];
    if (explicit && !type && intent.type) {
      if (intent.quiet) hints.push(quietGuide());
      else if ((intent.best || intent.advice) && guideSlugs[intent.type] && !intent.rest.length)
        hints.push(
          page(
            '/guias/' + guideSlugs[intent.type] + '/',
            'Cuál elegir: guía calidad precio',
            kindTitles[intent.type] + ' recomendadas según tu uso'
          )
        );
      // «Qué gráfica me compro» pide consejo: la más barata de la lista no lo es.
      if (intent.advice && hints.length && !intent.maxCents && intent.level < 0 && !intent.tests.length)
        return {items: [], label: '', hints: [...hints, ...shortcuts(null)]};
    }
    if (explicit) {
      const found = matchIntent(pool, intent, rank);
      if (found.length) return {items: found, label: labelOf(intent, found), hints};
      if (intent.maxCents && intent.type) {
        const above = matchIntent(pool, {...intent, maxCents: 0, best: false, cheap: true}, rank).filter(item => item.offer);
        if (above.length)
          return {items: above, label: 'Nada por menos de ' + euros.format(intent.maxCents / 100) + ' €. Lo más barato:', hints};
      }
      if (hints.length) return {items: [], label: '', hints};
    }
    const found = plain(text);
    if (found.length) return {items: found, label: '', hints};
    // «rtx 5070 blanca»: sin decir la pieza, los colores también se traducen («White»).
    const words = normalize(text)
        .split(/\s+/)
        .filter(word => word && !filler.test(word)),
      tests = words.map(word => testFor(word, type)),
      alike = words.some(word => isTrait(word, type)) ? pool.filter(item => tests.every(test => test.test(textOf(item)))) : [];
    return alike.length ? {items: byPrice(alike, rank), label: labelOf({cheap: true, type}), hints} : null;
  };
  const direct = attempt(query);
  if (direct) return direct;
  const fixed = correct(pool, query),
    second = fixed && attempt(fixed);
  if (second) return {...second, label: 'Resultados de «' + fixed + '»' + (second.label ? ' · ' + second.label : '')};
  // Lo que comparte más palabras con lo escrito; si solo se conoce el tipo, ese tipo.
  const intent = understand(fixed || query, type) ?? {rest: normalize(query).split(/\s+/).filter(Boolean), type, tests: []},
    tests = [...intent.tests, ...intent.rest.filter(word => word.length > 2 && !filler.test(word)).map(word => testFor(word, intent.type))],
    inType = pool.filter(item => !intent.type || item.type === intent.type),
    scores = new Map(inType.map(item => [item, tests.filter(test => test.test(textOf(item))).length])),
    top = Math.max(0, ...scores.values());
  // El tipo del hueco no es una coincidencia con lo escrito («RTX 5070» en Procesador).
  if (type && !top && (intent.rest.length || tests.length || intent.maxCents)) return {items: [], label: '', hints: []};
  const pc = !intent.type && /\b(?:pc|ordenador)/.test(normalize(query)),
    models = pc ? new Map() : nearestModels(inType, intent.rest),
    close = models.size ? [...models.keys()] : !pc && (top || intent.type) ? inType.filter(item => scores.get(item) === top) : [];
  byPrice(close, rank).sort((a, b) => (models.get(a) ?? 0) - (models.get(b) ?? 0));
  const wanted = '«' + written.trim() + '»';
  return close.length
    ? {items: close, label: 'No hay nada igual a ' + wanted + '. Lo más parecido:', hints: [], loose: true}
    : {items: [], label: 'No encontramos ' + wanted + '. Prueba por aquí:', hints: shortcuts(null)};
}
