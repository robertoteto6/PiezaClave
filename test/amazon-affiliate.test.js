import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {amazonAffiliateUrl,amazonAffiliateTag,amazonSearchUrl} from '../public/builder-common.js';

const root = new URL('../', import.meta.url);
const read = (path) => readFile(new URL(path, root), 'utf8');

test('el enlace de búsqueda de Amazon usa marca y modelo legibles y limpia revisiones o marca duplicada', () => {
  assert.equal(amazonAffiliateTag, 'piezaclave-21');
  assert.equal(
    amazonSearchUrl({brand:'ASUS',model:'Dual RTX 5060 OC',ean:'4711636057899'}),
    'https://www.amazon.es/s?k=ASUS%20Dual%20RTX%205060%20OC&tag=piezaclave-21',
  );
  assert.equal(
    amazonSearchUrl({brand:'Gigabyte',model:'Radeon RX 7600 XT GAMING OC 16G (rev. 1.0/1.1)'}),
    'https://www.amazon.es/s?k=Gigabyte%20Radeon%20RX%207600%20XT%20GAMING%20OC%2016G&tag=piezaclave-21',
  );
  assert.equal(
    amazonSearchUrl({brand:'Gigabyte',model:'GIGABYTE EAGLE 360'}),
    'https://www.amazon.es/s?k=GIGABYTE%20EAGLE%20360&tag=piezaclave-21',
  );
  assert.equal(
    amazonSearchUrl({ean:'4711636057899'}),
    'https://www.amazon.es/s?k=4711636057899&tag=piezaclave-21',
  );
  assert.equal(amazonSearchUrl(null), null);
  assert.equal(amazonSearchUrl({}), null);
});

test('la portada y las estáticas incluyen la declaración obligatoria del Acuerdo Operativo de Amazon EU', async () => {
  const required = 'En calidad de Afiliado de Amazon, obtengo ingresos por las compras adscritas que cumplen los requisitos aplicables.';
  for (const path of ['public/index.html', 'scripts/generate-static.mjs']) {
    const content = await read(path);
    assert.ok(content.includes(required), path + ': texto legal obligatorio de Amazon.es');
    assert.ok(content.includes('Programa de Afiliados de Amazon EU'), path + ': aviso de afiliación en el pie');
    assert.ok(content.includes('enlaces de afiliado'), path + ': los enlaces se identifican como de afiliado');
  }
});

test('el botón Ver en Amazon se marca como enlace patrocinado y solo en la web publicada', async () => {
  const [app, shell] = await Promise.all([read('public/real-price-view.js'), read('public/app.js')]);
  const compact = (code) => code.replace(/\s+/g, '');
  assert.ok(compact(app).includes(compact("link.rel='sponsored noopener noreferrer'")), 'rel sponsored en el enlace de afiliado');
  assert.ok(compact(shell).includes(compact('/^https?:$/.test(document.location.protocol)')), 'sin enlaces de afiliado en la exportación sin conexión');
});

test('los enlaces directos requieren la misma pieza y EAN y cubren las ocho categorías', async () => {
  const {realProducts}=await import('../public/real-catalog.js');
  const direct=realProducts.filter(p=>amazonAffiliateUrl(p).includes('/dp/'));
  assert.equal(new Set(direct.map(p=>p.type)).size,8);
  assert.equal(new Set(direct.map(amazonAffiliateUrl)).size,direct.length);
  for(const p of direct){
    assert.match(amazonAffiliateUrl(p),/^https:\/\/www\.amazon\.es\/dp\/[A-Z0-9]{10}\?tag=piezaclave-21$/);
    for(const changed of [{...p,ean:null},{...p,id:'otra-variante'}])
      assert.equal(amazonAffiliateUrl(changed),amazonSearchUrl(changed));
  }
  const gpu=realProducts.find(p=>p.id==='asus-5060-dual-oc');
  assert.equal(amazonAffiliateUrl(gpu),'https://www.amazon.es/dp/B0F8PR9L3X?tag=piezaclave-21');
});

test('las RTX 5060 Ti VENTUS de 8 y 16 GB llevan a fichas distintas', async () => {
  const {realProducts}=await import('../public/real-catalog.js');
  const url=id=>amazonAffiliateUrl(realProducts.find(p=>p.id===id));
  assert.equal(url('msi-5060ti-ventus-oc-plus-8g'),'https://www.amazon.es/dp/B0F32ND24S?tag=piezaclave-21');
  assert.equal(url('msi-5060ti-ventus-oc-plus'),'https://www.amazon.es/dp/B0F32NJG9T?tag=piezaclave-21');
});

test('los Samsung 990 PRO de 2 TB con y sin disipador llevan a fichas distintas', async () => {
  const {realProducts}=await import('../public/real-catalog.js');
  const url=id=>amazonAffiliateUrl(realProducts.find(p=>p.id===id));
  assert.equal(url('samsung-990-pro-2tb'),'https://www.amazon.es/dp/B0B9C4DKKG?tag=piezaclave-21');
  assert.equal(url('samsung-990-pro-2tb-heatsink'),'https://www.amazon.es/dp/B0BM459NHM?tag=piezaclave-21');
  assert.equal(url('corsair-rm850e-2025'),'https://www.amazon.es/dp/B0DMTN5WLB?tag=piezaclave-21');
  assert.equal(url('corsair-4000d-airflow-black'),'https://www.amazon.es/dp/B08C7BGV3D?tag=piezaclave-21');
  assert.equal(url('noctua-nh-u12a'),'https://www.amazon.es/dp/B07PN4RDW3?tag=piezaclave-21');
});

test('no hay ASIN huérfanos en builder-common.js', async () => {
  const [{realProducts}, source] = await Promise.all([
    import('../public/real-catalog.js'),
    read('public/builder-common.js'),
  ]);
  const keys = new Set(realProducts.map(p => p.id + ':' + p.ean));
  const entries = [...source.matchAll(/\['([^']+)','([A-Z0-9]{10})'\]/g)];
  assert.ok(entries.length > 0, 'hay ASIN definidos');
  for (const [, key, asin] of entries) {
    assert.ok(keys.has(key), `ASIN huérfano ${asin} para ${key}`);
  }
});

test('ninguna fuente de ficha lleva a Amazon: ese enlace saldría sin identificador de afiliado', async () => {
  const {realProducts}=await import('../public/real-catalog.js');
  const amazon=realProducts.filter(p=>/^https?:\/\/([^/]+\.)?(amazon\.[a-z.]+|amzn\.[a-z]+)\//i.test(p.source??''));
  assert.deepEqual(amazon.map(p=>p.id),[]);
});
