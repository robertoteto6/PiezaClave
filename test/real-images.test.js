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
    for (const url of [image.src, image.thumb, image.medium].filter(Boolean)) {
      assert.match(url, /^https:\/\/images\.icecat\.biz\//, id + ': ' + url);
    }
    assert.deepEqual(part.image, image, id + ': foto adjunta a la ficha');
    assert.ok(part.ean, id + ': la foto se cruzó por EAN verificado');
    assert.equal(image.ean, part.ean,
      id + ': el EAN de la foto ya no coincide con el de la ficha; regenerar con scripts/update-icecat-images.mjs');
  }
});

test('la ficha estática con foto lleva og:image, twitter:image y JSON-LD con image', () => {
  const part = realProducts.find((p) => p.image);
  assert.ok(part, 'alguna ficha con foto');
  const html = partPage(part, '3.14');
  assert.ok(html.includes(`<meta property="og:image" content="${part.image.src}">`), 'og:image');
  assert.ok(html.includes(`<meta name="twitter:image" content="${part.image.src}">`), 'twitter:image');
  assert.ok(html.includes('<meta name="twitter:card" content="summary_large_image">'), 'tarjeta grande');
  assert.ok(html.includes('<img class="static-photo"'), 'foto principal');
  assert.ok(html.includes('loading="eager"'), 'la foto principal no es lazy');
  assert.ok(html.includes('fetchpriority="high"'), 'prioridad alta');
  assert.ok(html.includes('width="1200" height="900"'), 'dimensiones reservadas');
  assert.ok(html.includes('onerror="this.remove()"'), 'si el CDN falla, sin hueco roto');
  assert.ok(html.includes('Database Right data-sheet'), 'crédito de Icecat en el pie');
  const parsed = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]+?)<\/script>/)[1]);
  const jsonLd = (Array.isArray(parsed) ? parsed : [parsed]).find((item) => item['@type'] === 'Product');
  assert.equal(jsonLd.image, part.image.src);
  assert.equal(jsonLd.offers, undefined, 'sin precio ni disponibilidad inventados');
});

test('la ficha estática sin foto usa la imagen social genérica de marca', () => {
  // Sin foto de producto no se inventa una foto del modelo: se comparte la
  // tarjeta genérica de PiezaClave (JPEG 1200×630), mejor que ninguna
  // previsualización. La foto principal de la página sigue sin existir.
  const part = realProducts.find((p) => !p.image);
  const html = partPage(part, '3.14');
  assert.ok(html.includes('<meta property="og:image" content="https://piezaclavepc.es/og-image.jpg">'), 'og:image genérica');
  assert.ok(html.includes('<meta property="og:image:width" content="1200">'), 'dimensiones declaradas');
  assert.ok(html.includes('<meta name="twitter:image" content="https://piezaclavepc.es/og-image.jpg">'), 'twitter:image genérica');
  assert.ok(html.includes('<meta name="twitter:card" content="summary_large_image">'), 'tarjeta grande');
  assert.ok(!html.includes('static-photo'), 'sin foto principal');
  const parsed = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]+?)<\/script>/)[1]);
  const jsonLd = (Array.isArray(parsed) ? parsed : [parsed]).find((item) => item['@type'] === 'Product');
  assert.equal(jsonLd.image, undefined, 'sin imagen de producto inventada en JSON-LD');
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

test('la tarjeta con foto la muestra con alt y carga diferida; sin foto, marcador de categoría; foto rota, marcador', async (t) => {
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
  assert.equal(img.getAttribute('width'), '400', 'dimensiones reservadas');
  assert.match(img.getAttribute('alt'), /ASUS Dual GeForce RTX 5070/);
  assert.ok(withPhoto.querySelector('.real-card-photo-area'), 'área de foto 4/3');
  // Si el CDN de Icecat falla, la foto se retira y aparece el marcador.
  img.dispatchEvent(new dom.window.Event('error'));
  assert.equal(withPhoto.querySelector('img'), null, 'foto rota retirada');
  assert.ok(withPhoto.querySelector('.real-card-photo-placeholder'), 'marcador tras el error');
  // En jsdom <dialog> no implementa showModal/close nativamente: mínimo polyfill de prueba.
  const DialogProto = dom.window.HTMLDialogElement.prototype;
  DialogProto.showModal ??= function () { this.setAttribute('open', ''); };
  DialogProto.close ??= function () {
    this.removeAttribute('open');
    this.dispatchEvent(new dom.window.Event('close'));
  };
  // Intercepta imágenes creadas en enlargePhoto para probar carga, fallo y cancelación al cerrar.
  const createdImgs = [];
  const origCreateElement = document.createElement.bind(document);
  document.createElement = (tag, options) => {
    const el = origCreateElement(tag, options);
    if (String(tag).toLowerCase() === 'img') createdImgs.push(el);
    return el;
  };
  // Si la foto carga, monta el botón de ampliación con icono decorativo oculto a lectores.
  const another = realProducts.find((p) => p.image && p.image.thumb && p.image.src !== p.image.thumb && p.reference !== 'DUAL-RTX5070-O12G');
  const loadedCard = cardFor(another.reference);
  const loadedImg = loadedCard.querySelector('img.real-card-photo');
  loadedImg.dispatchEvent(new dom.window.Event('load'));
  const zoom = loadedCard.querySelector('button.real-photo-zoom');
  assert.ok(zoom, 'botón de ampliar foto tras load');
  assert.match(zoom.getAttribute('aria-label'), /^Ampliar foto de /);
  assert.equal(zoom.querySelector('span')?.getAttribute('aria-hidden'), 'true', 'icono ⤢ oculto a lectores');

  // 1) Fallo de la imagen original: conserva la vista previa en el marco.
  createdImgs.length = 0;
  zoom.click();
  let dialog = document.querySelector('.real-photo-dialog');
  assert.ok(dialog, 'diálogo abierto al ampliar');
  const fullFail = createdImgs.at(-1);
  assert.equal(fullFail.src, another.image.src);
  fullFail.dispatchEvent(new dom.window.Event('error'));
  assert.equal(dialog.querySelector('.real-photo-frame img')?.src, another.image.thumb, 'conserva vista previa si falla el original');
  dialog.close();
  assert.equal(document.querySelector('.real-photo-dialog'), null, 'diálogo retirado al cerrar');

  // 2) Cierre durante la descarga: cancela la carga pendiente y un load tardío no muta el marco.
  createdImgs.length = 0;
  zoom.click();
  dialog = document.querySelector('.real-photo-dialog');
  const frame = dialog.querySelector('.real-photo-frame');
  const previewBeforeClose = frame.querySelector('img');
  const fullPending = createdImgs.at(-1);
  Object.defineProperty(fullPending, 'complete', {configurable: true, value: false});
  dialog.close();
  assert.equal(fullPending.getAttribute('src'), '', 'cancela descarga pendiente al cerrar');
  fullPending.dispatchEvent(new dom.window.Event('load'));
  assert.equal(frame.querySelector('img'), previewBeforeClose, 'load tardío no reemplaza el marco desconectado');

  // 3) URL idéntica a la vista previa: no crea imagen full redundante.
  createdImgs.length = 0;
  loadedImg.src = another.image.src;
  zoom.click();
  dialog = document.querySelector('.real-photo-dialog');
  assert.equal(createdImgs.length, 0, 'sin petición duplicada si previewSrc === image.src');
  assert.equal(dialog.querySelector('.real-photo-frame img')?.src, another.image.src);
  dialog.close();

  // 4) Imagen ya en caché (complete && naturalWidth > 0): monta el botón sin esperar a load.
  const cachedOrigCreate = document.createElement;
  document.createElement = (tag, options) => {
    const el = cachedOrigCreate(tag, options);
    if (String(tag).toLowerCase() === 'img') {
      Object.defineProperty(el, 'complete', {configurable: true, value: true});
      Object.defineProperty(el, 'naturalWidth', {configurable: true, value: 400});
    }
    return el;
  };
  const cachedCard = cardFor('DUAL-RTX5070-O12G');
  document.createElement = origCreateElement;
  assert.ok(cachedCard.querySelector('button.real-photo-zoom'), 'monta zoom inmediato con imagen en caché');

  // 5) Enlace a #gaming y #gaming-cpu abre el desplegable y activa modo CPU cuando corresponde.
  const gaming = document.querySelector('#gaming');
  assert.equal(gaming.open, false, 'benchmarks cerrados inicialmente');
  dom.window.location.hash = '#gaming';
  dom.window.dispatchEvent(new dom.window.HashChangeEvent('hashchange'));
  assert.equal(gaming.open, true, '#gaming abre el desplegable');
  assert.equal(document.querySelector('#gpu-mode').getAttribute('aria-pressed'), 'true');
  gaming.open = false;
  dom.window.location.hash = '#gaming-cpu';
  dom.window.dispatchEvent(new dom.window.HashChangeEvent('hashchange'));
  assert.equal(gaming.open, true, '#gaming-cpu abre el desplegable');
  assert.equal(document.querySelector('#cpu-mode').getAttribute('aria-pressed'), 'true');
  assert.equal(document.querySelector('#cpu-controls').hidden, false);

  const withoutPhoto = cardFor('CP-9020295-EU');
  assert.equal(withoutPhoto.querySelector('img'), null, 'sin foto no hay imagen');
  const placeholder = withoutPhoto.querySelector('.real-card-photo-placeholder');
  assert.ok(placeholder, 'sin foto hay marcador que alinea la tarjeta');
  assert.match(placeholder.textContent, /Fuente/);
});

test('la exportación sin conexión no enlaza imágenes remotas', async () => {
  const {execFileSync} = await import('node:child_process');
  execFileSync(process.execPath, ['scripts/build.mjs'], {cwd: new URL('../', import.meta.url)});
  const html = await readFile(new URL('../dist/PiezaClave.html', import.meta.url), 'utf8');
  assert.ok(!html.includes('images.icecat.biz'), 'sin URLs de Icecat en la exportación');
});
