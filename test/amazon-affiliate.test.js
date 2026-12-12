import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {amazonAffiliateTag,amazonSearchUrl} from '../public/builder-common.js';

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
