import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {amazonAffiliateUrl,amazonAffiliateTag,amazonSearchUrl} from '../public/builder-common.js';

const root = new URL('../', import.meta.url);
const read = (path) => readFile(new URL(path, root), 'utf8');

test('el enlace de Amazon busca por el EAN verificado cuando la ficha lo tiene', () => {
  assert.equal(amazonAffiliateTag, 'piezaclave-21');
  const url = amazonSearchUrl({brand:'ASUS',model:'Dual RTX 5060 OC',ean:'4711636057899'});
  assert.equal(url, 'https://www.amazon.es/s?k=4711636057899&tag=piezaclave-21');
});

test('sin EAN, el enlace de Amazon busca por marca y modelo', () => {
  const url = amazonSearchUrl({brand:'AMD',model:'Ryzen 7 7800X3D'});
  assert.equal(url, 'https://www.amazon.es/s?k=AMD%20Ryzen%207%207800X3D&tag=piezaclave-21');
  assert.equal(amazonSearchUrl(null), null);
  assert.equal(amazonSearchUrl({}), null);
});

test('la portada declara la participación en el Programa de Afiliados de Amazon EU', async () => {
  const markup = await read('public/index.html');
  assert.ok(markup.includes('Programa de Afiliados de Amazon EU'), 'aviso de afiliación en el pie');
  assert.ok(markup.includes('enlaces de afiliado'), 'los enlaces se identifican como de afiliado');
});

test('el botón Ver en Amazon se marca como enlace patrocinado y solo en la web publicada', async () => {
  const app = await read('public/app.js');
  assert.ok(app.includes("link.rel='sponsored noopener noreferrer'"), 'rel sponsored en el enlace de afiliado');
  assert.ok(app.includes('/^https?:$/.test(document.location.protocol)'), 'sin enlaces de afiliado en la exportación sin conexión');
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
