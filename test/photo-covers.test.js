import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {realImages} from '../public/real-image-data.js?v=3.49';
import {coverPairs, hydratePhotos, withCover} from '../public/photo-covers.js?v=3.49';

const key = (photo) => photo.src.split('/').at(-1).slice(0, 6);
const allPhotos = (image) => [{src: image.src, thumb: image.thumb, ...(image.medium ? {medium: image.medium} : {})}, ...(image.gallery ?? [])];

test('la portada cambia el orden de la galería sin perder ni repetir fotos', () => {
  let changed = 0;
  for (const [id, image] of Object.entries(realImages)) {
    const result = withCover(image);
    if (result === image) continue;
    changed++;
    const before = allPhotos(image), after = allPhotos(result);
    assert.equal(key(after[0]), coverPairs.get(key(image)), id + ': va primero la elegida');
    assert.deepEqual(after[1], before[0], id + ': la principal de Icecat queda segunda');
    assert.deepEqual(new Set(after.map((p) => JSON.stringify(p))), new Set(before.map((p) => JSON.stringify(p))), id);
    assert.equal(after.length, before.length, id);
    assert.equal(result.ean, image.ean, id);
  }
  // Si Icecat renueva fotos algunas portadas caducan sin romper nada, pero no casi todas.
  assert.ok(changed > 350, 'portadas vigentes: ' + changed);
});

test('sin portada elegida, o si ya no está en la galería, se respeta el orden de Icecat', () => {
  const [main, cover] = [...coverPairs][0];
  const photo = (hash) => ({src: `https://images.icecat.biz/img/gallery/${hash}.jpg`, thumb: 't' + hash});
  const stale = {ean: '1', source: 'icecat', ...photo(main + '0'), gallery: [photo('ffffff1')]};
  assert.equal(withCover(stale), stale);
  const alone = {ean: '1', source: 'icecat', ...photo(main + '0')};
  assert.equal(withCover(alone), alone);
  assert.equal(withCover(undefined), undefined);
  const live = {...stale, medium: 'm', gallery: [photo('ffffff1'), photo(cover + '0')]};
  const result = withCover(live);
  assert.equal(key(result), cover);
  assert.equal(result.medium, undefined, 'no hereda la mediana de otra foto');
  assert.deepEqual(result.gallery.map(key), [main, 'ffffff']);
});

test('al llegar las fotos de Icecat se rellena el hueco y se cambia la de tienda, no la que ya es de Icecat', () => {
  const card = (id, state, img) => `<div class="real-card" data-part-id="${id}"><div class="real-card-photo-area" data-photo-state="${state}">${img}</div></div>`;
  const row = (id, btn) => `<div class="real-summary-row" data-part-id="${id}">${btn}</div>`;
  const shop = '<img data-feed-merchant="Neobyte">';
  const {window} = new JSDOM(`<main>${card('a', 'empty', '')}${card('a', 'ready', shop)}${card('a', 'ready', '<img>')}${card('b', 'ready', shop)}</main>
    <aside>${row('a', '')}${row('a', `<button class="real-thumb-btn">${shop}</button>`)}${row('b', `<button class="real-thumb-btn">${shop}</button>`)}</aside>`);
  const previous = globalThis.document;
  globalThis.document = window.document;
  try {
    const make = (tag, className) => () => Object.assign(window.document.createElement(tag), {className, id: 'nueva'});
    const cardPhotoArea = make('div', 'real-card-photo-area'), summaryThumb = make('button', 'real-thumb-btn');
    const grid = window.document.querySelector('main'), summary = window.document.querySelector('aside');
    hydratePhotos({grid, summary, realById: new Map([['a', {image: {}}], ['b', {}]]), cardPhotoArea, summaryThumb});
    assert.deepEqual([...grid.children].map((el) => el.firstChild.id), ['nueva', 'nueva', '', '']);
    assert.deepEqual([...summary.children].map((el) => el.querySelector('button').id), ['nueva', 'nueva', '']);
    assert.equal(summary.querySelectorAll('button').length, 3, 'sin miniaturas repetidas');
  } finally {
    globalThis.document = previous;
  }
});
