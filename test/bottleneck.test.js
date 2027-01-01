import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, readFile, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {JSDOM} from 'jsdom';
import {bottleneck, bottleneckData, limitOf, testedProcessors, verdictText} from '../public/bottleneck.js?v=3.49';
import {bottleneckPage, bottleneckPageData, generateStatic} from '../scripts/generate-static.mjs';

// Pruebas sintéticas: solo para comprobar el motor, nunca se publican.
const labs = {a: {name: 'Medio A'}, ts: {name: 'TechSpot'}};
const names = ['Juego Uno', 'Juego Dos', 'Juego Tres'];
const cpuCatalog = names.map(name => ({
  name,
  tests: [
    {
      credit: 'Prueba CPU',
      source: 'https://example.com/cpu',
      quality: ['Medio · sin RT', 'Ultra · Ray Tracing'],
      graphics: ['Referencia'],
      resolutions: ['1080p'],
      processors: ['lento', 'rapido'],
      rows: [
        [
          [80, 60],
          [200, 150]
        ],
        [
          [50, 40],
          [200, 150]
        ]
      ]
    }
  ]
}));
const profile = (quality, results) => ['1440p', quality, results, quality==='RT Alto'?'on':'off'];
const games = names.map(name => ({
  name,
  lab: 'a',
  date: '01/2026',
  url: 'https://example.com/gpu',
  profiles: [
    profile('RT Alto', [['G', 30]]),
    profile('Ultra', [
      ['G', 100],
      ['pequeña', 40]
    ])
  ]
}));
const build = () =>
  bottleneckData({
    cpuCatalog,
    games,
    labs,
    cpus: [{id: 'lento'}, {id: 'rapido'}, {id: 'rapido-f', via: 'rapido'}],
    gpus: ['G', 'pequeña']
  });

test('cada juego compara lo que permite cada pieza, con un margen del 15 %', () => {
  assert.equal(limitOf(115, 100), 'gpu');
  assert.equal(limitOf(100, 115), 'cpu');
  assert.equal(limitOf(100, 114), 'even');
  const data = build(),
    slow = bottleneck(data, 'lento', 'G', '1440p');
  // La gráfica sin trazado de rayos se enfrenta a la calidad media del procesador.
  assert.deepEqual(
    slow.rows.map(row => [row.cpu, row.gpu, row.cpuQuality, row.gpuQuality]),
    names.map(() => [50, 100, 'Ultra · Ray Tracing', 'Ultra'])
  );
  assert.equal(slow.verdict, 'few');
  assert.equal(slow.warning, null);
  assert.ok(slow.rows.every(row=>row.cpuResolution==='1080p'&&row.gpuResolution==='1440p'&&row.limit==='context'));
  const fast = bottleneck(data, 'rapido', 'G', '1440p');
  assert.equal(fast.verdict, 'few');
  assert.equal(fast.warning, null, 'que mande la gráfica es lo normal');
  assert.equal(bottleneck(data, 'rapido', 'pequeña', '1440p').warning, null);
  assert.equal(bottleneck(data, 'rapido-f', 'G', '1440p').verdict, 'few', 'mismo chip, condiciones distintas');
});

test('sin tres juegos no hay veredicto y sin pruebas no se estima nada', () => {
  const data = build();
  const few = bottleneck({...data, games: data.games.slice(0, 2)}, 'lento', 'G', '1440p');
  assert.equal(few.verdict, 'few');
  assert.equal(few.warning, null);
  assert.match(verdictText(few, 'CPU', 'G', '1440p').title, /Pocas pruebas/);
  const none = bottleneck(data, 'lento', 'G', '1080p');
  assert.deepEqual(none.rows, []);
  assert.match(verdictText(none, 'CPU', 'G', '1080p').text, /Ningún juego/);
});

test('las versiones sin gráfica integrada usan la prueba de su gemelo', () => {
  const parts = [
    {id: 'rapido', type: 'cpu', model: 'Rápido'},
    {id: 'rapido-f', type: 'cpu', model: 'Rápido F'},
    {id: 'otro', type: 'cpu', model: 'Otro'}
  ];
  const tested = testedProcessors(parts, cpuCatalog, part => (part.id === 'rapido-f' ? 'rapido' : null));
  assert.deepEqual(tested, [
    {id: 'rapido', name: 'Rápido'},
    {id: 'rapido-f', name: 'Rápido F', via: 'rapido', viaName: 'Rápido'}
  ]);
});

test('la página lleva sus datos y el formulario', () => {
  const html = bottleneckPage('3.49'),
    data = bottleneckPageData();
  assert.ok(html.includes('<h1>Calculadora de cuello de botella</h1>'));
  assert.ok(html.includes('<link rel="canonical" href="https://piezaclavepc.es/cuello-de-botella/">'));
  assert.ok(html.includes('<link rel="stylesheet" href="/bottleneck.css?v=3.49">'));
  assert.ok(data.cpus.length > 40 && Object.keys(data.gpus).length > 40 && data.games.length >= 10);
});

test('el formulario da el veredicto, los FPS con su fuente y el enlace a las mejoras', async t => {
  const data = bottleneckPageData();
  const dom = new JSDOM(bottleneckPage('3.49'), {
    url: 'https://piezaclavepc.es/cuello-de-botella/?cpu=ryzen-5500&gpu=asus-tuf-4090-o24g&res=1440p'
  });
  globalThis.document = dom.window.document;
  t.after(() => delete globalThis.document);
  const {createCalculator} = await import('../public/bottleneck-page.js?v=3.49');
  if (!document.querySelector('#bottleneck-result').textContent) createCalculator(document);
  const result = document.querySelector('#bottleneck-result');
  assert.match(result.querySelector('h2').textContent, /Pocas pruebas|Rendimiento medido|Posible límite|Referencias de rendimiento|Depende del juego/);
  assert.ok(result.querySelector('.bottleneck-verdict').dataset.verdict);
  assert.ok(result.querySelectorAll('.bottleneck-games li').length >= 3);
  assert.ok(result.querySelector('.bottleneck-games a').href.startsWith('https://'));
  const upgrade = new URL(result.querySelector('a.button').href, dom.window.location.href);
  assert.equal(upgrade.search, '?mejorar=auto&mi-cpu=ryzen-5500&mi-gpu=' + data.gpus['RTX 4090']);
  // Cambiar la resolución recalcula y deja la dirección lista para compartir.
  const radio = document.querySelector('input[value="1080p"]');
  radio.checked = true;
  radio.dispatchEvent(new dom.window.Event('change'));
  assert.match(dom.window.location.search, /res=1080p/);
});

test('la generación publica la calculadora', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'piezaclave-cuello-'));
  t.after(() => rm(dir, {recursive: true, force: true}));
  await generateStatic({outDir: pathToFileURL(dir + '/'), today: '2026-12-30', version: '3.49', warn: () => {}});
  assert.match(await readFile(join(dir, 'cuello-de-botella', 'index.html'), 'utf8'), /id="bottleneck-data"/);
  assert.match(await readFile(join(dir, 'sitemap.xml'), 'utf8'), /\/cuello-de-botella\/<\/loc>/);
});

test('la portada avisa junto a los FPS, dice en qué resolución y enlaza el análisis', async t => {
  const core = await import('../public/real-catalog-core.js?v=3.49');
  await core.loadFullCatalog();
  const {createPlay} = await import('../public/play-view.js?v=3.49');
  const dom = new JSDOM('<section id="real-play" hidden></section><a id="real-bottleneck-link"></a>');
  const previous = {document: globalThis.document, location: globalThis.location};
  Object.assign(globalThis, {document: dom.window.document, location: {protocol: 'https:'}});
  t.after(() => Object.assign(globalThis, previous));
  const show = createPlay(() => {}),
    part = id => core.realById.get(id),
    warning = () => document.querySelector('.real-play-warning');
  // En 4K manda la gráfica, pero a 1440p este procesador la frena.
  await show(part('asus-tuf-4090-o24g'), part('ryzen-5500'));
  assert.equal(warning().hidden, true, 'sin suficientes pruebas comparables no debe sugerir un cuello de botella');
  assert.equal(document.querySelector('#real-bottleneck-link').getAttribute('href'), '/cuello-de-botella/?cpu=ryzen-5500&gpu=asus-tuf-4090-o24g');
  // Sin cuello de botella, o sin procesador, no hay mensaje.
  await show(part('asus-tuf-4090-o24g'), part('ryzen-9800x3d'));
  assert.equal(warning().hidden, true);
  await show(part('asus-tuf-4090-o24g'), undefined);
  assert.equal(warning().hidden, true);
});

test('medición directa elige la GPU y resolución exactas, sin inventar techo ni límite',()=>{
  const cpuCatalog=[{name:'Juego',tests:[{
    credit:'Medio',source:'https://example.com/paired',quality:['Ultra'],resolutions:['1080p','1440p'],
    graphics:['Referencia','G'],processors:['c'],rows:[[[300,200],[400,250]],[[200,150],[275,180]]]
  }]}];
  const data=bottleneckData({cpuCatalog,games:[],labs,cpus:[{id:'c'}],gpus:['G']});
  const result=bottleneck(data,'c','G','1440p');
  assert.equal(result.verdict,'measured');
  assert.equal(result.warning,null);
  assert.equal(result.rows[0].average,275);
  assert.equal(result.rows[0].low,180);
  assert.equal(result.rows[0].resolution,'1440p');
  assert.equal(result.rows[0].limit,'measured');
  assert.deepEqual(result.counts,{cpu:0,gpu:0,even:0});
  assert.equal(bottleneck(data,'c','G','4K').rows.length,0);
});
