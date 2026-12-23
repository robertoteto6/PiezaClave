import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {JSDOM} from 'jsdom';
import {realProducts} from '../public/real-catalog.js';
import {realImages} from '../public/real-image-data.js';
import {withCover} from '../public/photo-covers.js?v=3.49';
import {loadPublishedPrices} from '../public/price-view.js?v=3.49';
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
    assert.ok((image.gallery?.length ?? 0) <= 7, id + ': galería con tope 8');
    for (const photo of image.gallery ?? []) {
      assert.notEqual(photo.src, image.src, id + ': galería sin repetir principal');
      for (const url of [photo.src, photo.thumb, photo.medium].filter(Boolean)) {
        assert.match(url, /^https:\/\/images\.icecat\.biz\//, id + ': ' + url);
      }
    }
    assert.deepEqual(part.image, withCover(image), id + ': foto adjunta a la ficha');
    assert.ok(part.ean, id + ': la foto se cruzó por EAN verificado');
    assert.equal(image.ean, part.ean,
      id + ': el EAN de la foto ya no coincide con el de la ficha; regenerar con scripts/update-icecat-images.mjs');
  }
});

test('la ficha estática con foto lleva og:image, twitter:image y JSON-LD con image', () => {
  const part = realProducts.find((p) => p.image?.medium);
  assert.ok(part, 'alguna ficha con foto');
  const html = partPage(part, '3.14');
  assert.ok(html.includes(`<meta property="og:image" content="${part.image.medium}">`), 'og:image medium Icecat');
  assert.ok(html.includes('<meta property="og:image:width" content="500">'), 'og:image:width');
  assert.ok(html.includes('property="og:image:alt"'), 'og:image:alt');
  assert.ok(html.includes(`<meta name="twitter:image" content="${part.image.medium}">`), 'twitter:image');
  assert.ok(html.includes('<meta name="twitter:card" content="summary_large_image">'), 'tarjeta grande');
  assert.ok(html.includes('<img class="static-photo"'), 'foto principal');
  assert.ok(html.includes('loading="eager"'), 'la foto principal no es lazy');
  assert.ok(html.includes('fetchpriority="high"'), 'prioridad alta');
  assert.ok(html.includes('width="1200" height="900"'), 'dimensiones reservadas');
  assert.ok(html.includes("this.closest('figure')?.remove()"), 'si el CDN falla, sin hueco roto');
  assert.ok(html.includes('Database Right data-sheet'), 'crédito de Icecat en el pie');
  const parsed = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]+?)<\/script>/)[1]);
  const jsonLd = (Array.isArray(parsed) ? parsed : [parsed]).find((item) => item['@type'] === 'Product');
  assert.equal(jsonLd.image, part.image.src);
  assert.equal(jsonLd.offers, undefined, 'sin precio ni disponibilidad inventados');
});

test('la ficha estática sin foto Icecat usa og:image de marca PNG 1200×630', () => {
  const part = realProducts.find((p) => !p.image);
  const html = partPage(part, '3.14', {prices: []});
  assert.ok(html.includes('<meta property="og:image" content="https://piezaclavepc.es/og-piezaclave.png">'), 'og de marca');
  assert.ok(html.includes('<meta property="og:image:width" content="1200">'), 'ancho marca');
  assert.ok(html.includes('<meta property="og:image:height" content="630">'), 'alto marca');
  assert.ok(html.includes('property="og:image:alt"'), 'alt marca');
  assert.ok(!html.includes('static-photo'), 'sin foto principal');
  assert.ok(html.includes('<meta name="twitter:card" content="summary_large_image">'), 'tarjeta grande');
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
  // Si la principal falla, la tarjeta cae a la siguiente foto de la galería;
  // si fallan todas, aparece el marcador.
  const mainSrc = img.getAttribute('src');
  img.dispatchEvent(new dom.window.Event('error')); // reintento sin srcset
  img.dispatchEvent(new dom.window.Event('error')); // principal descartada
  const fallbackImg = withPhoto.querySelector('img.real-card-photo');
  assert.ok(fallbackImg, 'cae a otra foto de la galería');
  assert.notEqual(fallbackImg.getAttribute('src'), mainSrc, 'no es la foto rota');
  for (let i = 0; i < 24 && withPhoto.querySelector('img.real-card-photo'); i++) {
    withPhoto.querySelector('img.real-card-photo').dispatchEvent(new dom.window.Event('error'));
  }
  assert.equal(withPhoto.querySelector('img'), null, 'todas rotas: foto retirada');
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
  assert.match(zoom.getAttribute('aria-label'), /^(Ampliar foto de |Ver \d+ fotos de )/);
  assert.equal(zoom.querySelector('span')?.getAttribute('aria-hidden'), 'true', 'icono ⤢ oculto a lectores');

  // 1) Fallo de la imagen original: conserva la vista previa en el marco.
  createdImgs.length = 0;
  zoom.click();
  let dialog = document.querySelector('.real-photo-dialog');
  assert.ok(dialog, 'diálogo abierto al ampliar');
  const fullFail = createdImgs.at(-1);
  assert.equal(fullFail.src, another.image.src);
  fullFail.dispatchEvent(new dom.window.Event('error'));
  assert.equal(dialog.querySelector('.real-photo-frame img')?.src, another.image.medium || another.image.thumb, 'conserva vista previa si falla el original');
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
  zoom.querySelector("img").src = another.image.src;
  zoom.click();
  dialog = document.querySelector('.real-photo-dialog');
  assert.equal(createdImgs.filter((el) => el.src === another.image.src).length, 0,
    'sin petición duplicada si previewSrc === image.src (las miniaturas de galería sí se crean)');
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
  assert.equal(withoutPhoto.querySelector('.real-card-photo-area')?.dataset.photoState, 'empty');
  assert.match(placeholder.textContent, /Fuente/);
});

test('visor mejorado: estado de carga, zoom 2x, galería con teclado, reintento de srcset y fotos en comparador, resumen y búsqueda rápida', async (t) => {
  const dom = init(t);
  const DialogProto = dom.window.HTMLDialogElement.prototype;
  DialogProto.showModal ??= function () { this.setAttribute('open', ''); };
  DialogProto.close ??= function () {
    this.removeAttribute('open');
    this.dispatchEvent(new dom.window.Event('close'));
  };
  await import('../public/app.js?photo-system');
  const search = document.querySelector('#real-search');
  const category = document.querySelector('#real-category');

  // 1) Reintento de srcset: si falla la variante medium, limpia srcset y prueba thumb antes de retirar.
  search.value = 'DUAL-RTX5070-O12G';
  search.dispatchEvent(new dom.window.Event('input', {bubbles: true}));
  const retryCard = [...document.querySelectorAll('#real-parts .real-card')].find((c) => c.dataset.reference === 'DUAL-RTX5070-O12G');
  const retryArea = retryCard.querySelector('.real-card-photo-area');
  assert.equal(retryArea.dataset.photoState, 'loading', 'estado loading mientras descarga');
  const retryImg = retryCard.querySelector('img.real-card-photo');
  const retryPart = realProducts.find((p) => p.reference === 'DUAL-RTX5070-O12G');
  Object.defineProperty(retryImg, 'currentSrc', {configurable: true, value: retryPart.image.medium});
  retryImg.dispatchEvent(new dom.window.Event('error'));
  assert.ok(retryCard.querySelector('img.real-card-photo'), 'conserva img al reintentar thumb');
  assert.equal(retryImg.hasAttribute('srcset'), false, 'retira srcset tras fallo de medium');
  assert.equal(retryImg.src, retryPart.image.thumb, 'cae a thumb');
  retryImg.dispatchEvent(new dom.window.Event('load'));
  assert.equal(retryArea.dataset.photoState, 'ready', 'estado ready tras cargar');

  // 2) Galería con varias fotos visibles, zoom 2x, estado HD y navegación con botones y teclado.
  search.value = '';
  category.value = 'gpu';
  category.dispatchEvent(new dom.window.Event('change', {bubbles: true}));
  const cardsWithPhoto = [...document.querySelectorAll('#real-parts .real-card')].filter((c) => c.querySelector('img.real-card-photo'));
  assert.ok(cardsWithPhoto.length >= 2, 'varias gráficas con foto en la página');
  for (const card of cardsWithPhoto.slice(0, 3)) {
    card.querySelector('img.real-card-photo').dispatchEvent(new dom.window.Event('load'));
  }
  const createdImgs = [];
  const origCreate = document.createElement.bind(document);
  document.createElement = (tag, options) => {
    const el = origCreate(tag, options);
    if (String(tag).toLowerCase() === 'img') createdImgs.push(el);
    return el;
  };
  t.after(() => { dom.window.document.createElement = origCreate; });

  cardsWithPhoto[0].querySelector('button.real-photo-zoom').click();
  const dialog = document.querySelector('.real-photo-dialog');
  assert.ok(dialog, 'visor abierto');
  const status = dialog.querySelector('.real-photo-status');
  assert.equal(status.hidden, false, 'muestra estado mientras carga alta resolución');
  assert.match(status.textContent, /Cargando alta resolución/);
  const totalPhotos = Number(dialog.querySelector('.real-photo-counter')?.textContent.split('/ ')[1]);
  assert.ok(totalPhotos >= 3, 'galería Icecat con varias fotos: ' + totalPhotos);
  assert.equal(dialog.querySelector('.real-photo-counter')?.textContent, '1 / ' + totalPhotos);
  assert.match(dialog.querySelector('[aria-live="polite"]').textContent, new RegExp('Foto 1 de ' + totalPhotos), 'anuncio live');
  assert.equal(document.activeElement, dialog.querySelector('.real-photo-zoom-toggle'), 'foco inicial en el visor');
  assert.ok(dialog.querySelector('.real-photo-links a[href^="/tarjetas-graficas/"]'), 'enlace a la ficha técnica');
  assert.ok(dialog.querySelector('.real-photo-links a[href^="https://images.icecat.biz/"]'), 'enlace a imagen original');

  // Carga HD limpia el indicador.
  const firstFull = createdImgs.at(-1);
  firstFull.dispatchEvent(new dom.window.Event('load'));
  assert.equal(status.hidden, true, 'oculta estado al cargar HD');

  // Zoom 2x mediante botón y reinicio al cambiar de foto.
  const zoomToggle = dialog.querySelector('.real-photo-zoom-toggle');
  const frame = dialog.querySelector('.real-photo-frame');
  assert.equal(zoomToggle.getAttribute('aria-pressed'), 'false');
  zoomToggle.click();
  assert.equal(zoomToggle.getAttribute('aria-pressed'), 'true');
  assert.equal(frame.dataset.zoomed, 'true');
  assert.equal(zoomToggle.textContent, 'Ajustar');

  // Navegación con ArrowRight avanza a la foto 2 y reinicia zoom.
  dialog.dispatchEvent(new dom.window.KeyboardEvent('keydown', {key: 'ArrowRight', bubbles: true}));
  assert.equal(dialog.querySelector('.real-photo-counter')?.textContent, '2 / ' + totalPhotos);
  assert.equal(frame.dataset.zoomed, 'false', 'reinicia zoom al cambiar de foto');
  assert.equal(zoomToggle.getAttribute('aria-pressed'), 'false');
  // Si falla el original en la segunda foto, conserva vista previa con etiqueta discreta.
  createdImgs.at(-1).dispatchEvent(new dom.window.Event('error'));
  assert.equal(status.hidden, false);
  assert.equal(status.textContent, 'Vista previa');

  // Navegación con botón anterior vuelve a la foto 1.
  dialog.querySelector('button[aria-label="Foto anterior"]').click();
  assert.equal(dialog.querySelector('.real-photo-counter')?.textContent, '1 / ' + totalPhotos);
  dialog.close();
  assert.equal(document.querySelector('.real-photo-dialog'), null);

  // 3) Comparador técnico muestra miniaturas clicables y marcador alineado si falta foto.
  const gpuWithPhoto = realProducts.find((p) => p.type === 'gpu' && p.image);
  const gpuWithoutPhoto = realProducts.find((p) => p.type === 'gpu' && !p.image);
  search.value = gpuWithPhoto.reference;
  search.dispatchEvent(new dom.window.Event('input', {bubbles: true}));
  document.querySelector(`#real-parts button[data-compare-id="${gpuWithPhoto.id}"]`).click();
  search.value = gpuWithoutPhoto.reference;
  search.dispatchEvent(new dom.window.Event('input', {bubbles: true}));
  document.querySelector(`#real-parts button[data-compare-id="${gpuWithoutPhoto.id}"]`).click();
  dom.window.Element.prototype.scrollIntoView ??= () => {}; // jsdom no desplaza la página
  document.querySelector('#real-compare-jump').click();
  const compareTable = document.querySelector('#real-compare-table');
  const comparePhotoBtn = compareTable.querySelector('.real-compare-photo-btn');
  assert.ok(comparePhotoBtn, 'foto clicable en cabecera del comparador');
  assert.ok(compareTable.querySelector('.real-compare-photo-empty'), 'marcador alineado para pieza sin foto');
  comparePhotoBtn.click();
  assert.ok(document.querySelector('.real-photo-dialog'), 'ampliación desde el comparador');
  document.querySelector('.real-photo-dialog').close();

  // 4) Resumen del montaje: miniatura clicable para ampliar.
  const summaryBtn = document.querySelector('#real-summary .real-thumb-btn');
  assert.ok(summaryBtn, 'miniatura clicable en el resumen del montaje');
  summaryBtn.click();
  assert.ok(document.querySelector('.real-photo-dialog'), 'ampliación desde el resumen');
  document.querySelector('.real-photo-dialog').close();

  // 5) Búsqueda rápida: muestra miniatura decorativa para fichas con foto.
  const quick = document.querySelector('#real-quick-search-input');
  quick.value = gpuWithPhoto.reference;
  quick.dispatchEvent(new dom.window.Event('input', {bubbles: true}));
  const quickThumb = document.querySelector('#real-quick-search-results .real-quick-thumb');
  assert.ok(quickThumb, 'miniatura en búsqueda rápida');
  assert.equal(quickThumb.getAttribute('aria-hidden'), 'true');

  // El comparador y el buscador cargan módulos y precios aparte: se espera a que
  // terminen antes de retirar el documento.
  await import('../public/compare-summary.js?v=3.49');
  await loadPublishedPrices();
  await new Promise((resolve) => setTimeout(resolve, 50));
});

test('visor: swipe horizontal sin activar zoom, explorar ampliada y foto fallida fuera del contador', async (t) => {
  const dom = init(t);
  const DialogProto = dom.window.HTMLDialogElement.prototype;
  DialogProto.showModal ??= function () { this.setAttribute('open', ''); };
  DialogProto.close ??= function () {
    this.removeAttribute('open');
    this.dispatchEvent(new dom.window.Event('close'));
  };
  await import('../public/app.js?photo-swipe-fallback');
  const category = document.querySelector('#real-category');
  category.value = 'gpu';
  category.dispatchEvent(new dom.window.Event('change', {bubbles: true}));
  const cards = [...document.querySelectorAll('#real-parts .real-card')].filter((c) => c.querySelector('img.real-card-photo'));
  assert.ok(cards.length >= 3, 'varias gráficas con foto');
  for (const card of cards.slice(0, 3)) card.querySelector('img.real-card-photo').dispatchEvent(new dom.window.Event('load'));
  cards[0].querySelector('button.real-photo-zoom').click();
  const dialog = document.querySelector('.real-photo-dialog');
  const frame = dialog.querySelector('.real-photo-frame');
  const counter = () => dialog.querySelector('.real-photo-counter')?.textContent;
  const total = Number(counter().split('/ ')[1]);
  assert.ok(total >= 3, 'galería con varias fotos: ' + total);
  assert.equal(counter(), '1 / ' + total);
  const pointer = (type, x, y) => {
    const e = new dom.window.Event(type, {bubbles: true});
    Object.assign(e, {pointerId: 1, clientX: x, clientY: y});
    frame.dispatchEvent(e);
  };

  // Deslizar en horizontal cambia de foto y el click sintético posterior
  // no deja la foto nueva ampliada.
  pointer('pointerdown', 300, 200);
  pointer('pointermove', 220, 205);
  pointer('pointerup', 200, 206);
  assert.equal(counter(), '2 / ' + total, 'swipe avanza');
  frame.dispatchEvent(new dom.window.Event('click', {bubbles: true}));
  assert.notEqual(frame.dataset.zoomed, 'true', 'click tras swipe no amplía');

  // Gesto vertical dominante no cambia de foto.
  pointer('pointerdown', 300, 100);
  pointer('pointerup', 270, 260);
  assert.equal(counter(), '2 / ' + total, 'gesto vertical no navega');

  // pointercancel no navega ni deja gesto colgado.
  pointer('pointerdown', 300, 200);
  pointer('pointercancel', 180, 200);
  assert.equal(counter(), '2 / ' + total, 'cancel no navega');

  // Con zoom, arrastrar explora y al soltar el click no quita el zoom.
  dialog.querySelector('.real-photo-zoom-toggle').click();
  assert.equal(frame.dataset.zoomed, 'true');
  frame.getBoundingClientRect = () => ({left: 0, top: 0, width: 400, height: 300});
  pointer('pointerdown', 100, 100);
  pointer('pointermove', 300, 200);
  assert.equal(frame.style.getPropertyValue('--zoom-x'), '75.0%', 'arrastre desplaza el origen del zoom');
  pointer('pointerup', 300, 200);
  frame.dispatchEvent(new dom.window.Event('click', {bubbles: true}));
  assert.equal(frame.dataset.zoomed, 'true', 'explorar no desactiva el zoom');
  assert.equal(counter(), '2 / ' + total, 'con zoom no cambia de foto');

  // La preview falla pero la completa puede funcionar: no se descarta.
  const broken = frame.querySelector('img');
  broken.dispatchEvent(new dom.window.Event('error'));
  assert.equal(counter(), '2 / ' + total, 'preview rota no descarta si hay completa');
  dialog.close();
});

test('la exportación sin conexión no enlaza imágenes remotas', async () => {
  const {execFileSync} = await import('node:child_process');
  execFileSync(process.execPath, ['scripts/build.mjs'], {cwd: new URL('../', import.meta.url)});
  const html = await readFile(new URL('../dist/PiezaClave.html', import.meta.url), 'utf8');
  assert.ok(!html.includes('images.icecat.biz'), 'sin URLs de Icecat en la exportación');
});

test('auto-encuadre de tarjeta: escala y centra solo con fondo blanco y tope 2,4', async () => {
  const {computeFraming} = await import('../public/photo-framing.js');
  const pixels = (w, h, rect, bg = [255, 255, 255]) => {
    const data = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const inside = rect && x >= rect[0] && x < rect[2] && y >= rect[1] && y < rect[3];
        const [r, g, b] = inside ? [20, 20, 20] : bg;
        data.set([r, g, b, 255], (y * w + x) * 4);
      }
    return data;
  };
  // Componente alargado en lienzo cuadrado: escala con tope y origen centrado.
  const wide = computeFraming(pixels(96, 96, [4, 38, 92, 58]), 96, 96, 1);
  assert.ok(wide && wide.scale > 1.08 && wide.scale <= 2.4, 'escala útil con tope: ' + wide?.scale);
  assert.equal(wide.shift, '0.0% 0.0%', 'ya centrado');
  // Descentrado: al ampliar se centra y no se sale del hueco.
  const low = computeFraming(pixels(96, 96, [4, 60, 92, 92]), 96, 96, 1),
    bottom = 0.5 + (92 / 96 - 0.5) * low.scale + parseFloat(low.shift.split(' ')[1]) / 100;
  assert.ok(low.scale > 1.08 && bottom <= 1, 'borde inferior dentro: ' + bottom);
  // Hueco cuadrado (miniatura del resumen): otra escala para la misma foto.
  assert.ok(computeFraming(pixels(96, 96, [30, 30, 66, 66]), 96, 96, 1, 1).scale > 2);
  // Foto de ambiente (esquinas no blancas): sin encuadre.
  assert.equal(computeFraming(pixels(96, 96, [4, 38, 92, 58], [40, 60, 90]), 96, 96, 1), null);
  // Componente que ya llena el lienzo: sin encuadre.
  assert.equal(computeFraming(pixels(96, 96, [2, 2, 94, 94]), 96, 96, 1), null);
  // Casi todo blanco: sin encuadre.
  assert.equal(computeFraming(pixels(96, 96, null), 96, 96, 1), null);
  const css = await readFile(new URL('../public/style.css', import.meta.url), 'utf8');
  assert.ok(css.includes('.real-photo-zoom,.real-photo-feed-link{position:absolute;inset:0;width:100%;height:100%;padding:2.5%'), 'padding de tarjeta 2,5 %');
  assert.ok(css.includes('transform:scale(var(--photo-scale,1))'), 'escala de encuadre en tarjeta');
});

test('la galería estática no supera las fotos que el CSS sabe resaltar', async () => {
  const {maxStaticPhotos} = await import('../scripts/generate-static.mjs');
  for (const file of ['public/static.css', 'public/style.css']) {
    const css = await readFile(new URL('../' + file, import.meta.url), 'utf8');
    assert.ok(css.includes(`:nth-of-type(${maxStaticPhotos}):checked) .part-thumb:nth-child(${maxStaticPhotos})`), file + ': resalta la foto ' + maxStaticPhotos);
    assert.ok(!css.includes(`:nth-of-type(${maxStaticPhotos + 1}):checked)`), file + ': sin reglas de más');
  }
});
