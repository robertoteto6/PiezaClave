import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {JSDOM} from 'jsdom';
import {realProducts} from '../public/real-catalog.js';
import {realImages} from '../public/real-image-data.js';
import {partPage} from '../scripts/generate-static.mjs';

test('el mapa de fotos solo enlaza fichas del catálogo con URLs de Icecat', () => {
  const byId = new Map(realProducts.map((part) => [part.id, part]));
  const entries = Object.entries(realImages);
  assert.ok(entries.length > 400, 'cobertura mínima de fotos: ' + entries.length);
  for (const [id, image] of entries) {
    const part = byId.get(id);
    assert.ok(part, 'id sin ficha en el catálogo: ' + id);
    assert.equal(image.source, 'icecat', id);
    for (const url of [image.src, image.thumb]) {
      assert.match(url, /^https:\/\/images\.icecat\.biz\//, id + ': ' + url);
    }
    assert.deepEqual(part.image, image, id + ': foto adjunta a la ficha');
    assert.ok(part.ean, id + ': la foto se cruzó por EAN verificado');
  }
});

test('la ficha estática con foto lleva og:image, twitter:image y JSON-LD con image', () => {
  const part = realProducts.find((p) => p.image);
  assert.ok(part, 'alguna ficha con foto');
  const html = partPage(part, '3.14');
  assert.ok(html.includes(`<meta property="og:image" content="${part.image.src}">`), 'og:image');
  assert.ok(html.includes(`<meta name="twitter:image" content="${part.image.src}">`), 'twitter:image');
  assert.ok(html.includes('<meta name="twitter:card" content="summary_large_image">'), 'tarjeta grande');
  assert.ok(html.includes(`<img class="static-photo" src="${part.image.src}"`), 'foto principal');
  assert.ok(html.includes('Database Right data-sheet'), 'crédito de Icecat en el pie');
  const jsonLd = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]+?)<\/script>/)[1]);
  assert.equal(jsonLd.image, part.image.src);
  assert.equal(jsonLd.offers, undefined, 'sin precio ni disponibilidad inventados');
});

test('la ficha estática sin foto no inventa imagen social', () => {
  const part = realProducts.find((p) => !p.image);
  const html = partPage(part, '3.14');
  assert.ok(!html.includes('og:image'), 'sin og:image');
  assert.ok(!html.includes('static-photo'), 'sin foto principal');
  assert.ok(html.includes('<meta name="twitter:card" content="summary">'), 'tarjeta normal');
});

const markup = await readFile(new URL('../public/index.html', import.meta.url), 'utf8');
function init(context) {
  const dom = new JSDOM(markup, {url: 'https://configurador.test/'});
  const names = ['document', 'location', 'history', 'navigator', 'localStorage', 'confirm'];
  const old = Object.fromEntries(names.map((key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  for (const key of names) Object.defineProperty(globalThis, key, {
    configurable: true, value: key === 'confirm' ? () => true : dom.window[key]
  });
  context.after(() => {
    for (const key of names) if (old[key]) Object.defineProperty(globalThis, key, old[key]); else delete globalThis[key];
    dom.window.close();
  });
  return dom;
}

test('la tarjeta con foto la muestra con alt y carga diferida; sin foto, sin hueco', async (t) => {
  const dom = init(t);
  await import('../public/app.js');
  const search = document.querySelector('#real-search');
  const cardFor = (reference) => {
    search.value = reference;
    search.dispatchEvent(new dom.window.Event('input', {bubbles: true}));
    const cards = [...document.querySelectorAll('#real-parts .real-card')]
      .filter((card) => card.dataset.reference === reference);
    assert.equal(cards.length, 1, reference);
    return cards[0];
  };
  const withPhoto = cardFor('DUAL-RTX5070-O12G');
  const img = withPhoto.querySelector('img.real-card-photo');
  assert.ok(img, 'foto en la tarjeta');
  assert.match(img.getAttribute('src'), /^https:\/\/images\.icecat\.biz\//);
  assert.equal(img.getAttribute('loading'), 'lazy');
  assert.match(img.getAttribute('alt'), /ASUS Dual GeForce RTX 5070/);
  const withoutPhoto = cardFor('CP-9020295-EU');
  assert.equal(withoutPhoto.querySelector('img'), null, 'sin foto no hay hueco');
});

test('la exportación sin conexión no enlaza imágenes remotas', async () => {
  const {execFileSync} = await import('node:child_process');
  execFileSync(process.execPath, ['scripts/build.mjs'], {cwd: new URL('../', import.meta.url)});
  const html = await readFile(new URL('../dist/PiezaClave.html', import.meta.url), 'utf8');
  assert.ok(!html.includes('images.icecat.biz'), 'sin URLs de Icecat en la exportación');
});
