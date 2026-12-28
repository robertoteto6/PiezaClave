import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {realProducts} from '../public/real-catalog.js';
import {
  partPage, categoryPage, guidePage, valueGuidePage, resolutionGuidePage, usageGuidePage,
  howToGuidePage, guidesIndexPage, budgetGuides, valueGuides, resolutionGuides, usageGuides,
  howToGuides,
} from '../scripts/generate-static.mjs';

const read = (path) => readFile(new URL('../' + path, import.meta.url), 'utf8');

function staticPages() {
  const conFoto = realProducts.find((p) => p.image?.medium);
  const sinFoto = realProducts.find((p) => !p.image);
  const conPrecio = realProducts.find((p) => p.id === 'ryzen-7800x3d');
  return {
    fichaConFoto: partPage(conFoto, '3.23'),
    fichaSinFoto: partPage(sinFoto, '3.23', {prices: []}),
    fichaConPrecio: partPage(conPrecio, '3.26'),
    categoria: categoryPage('gpu', realProducts.filter((p) => p.type === 'gpu'), '3.23'),
    guia: guidePage(budgetGuides[0], realProducts, '3.23'),
    // Todas las guías calidad precio, no solo la primera: así la guía de
    // fuente (y cualquier guía nueva) hereda la guarda de accesibilidad.
    ...Object.fromEntries(valueGuides.map((guide) =>
      ['guiaCalidadPrecio:' + guide.slug, valueGuidePage(guide, realProducts, '3.25')])),
    ...Object.fromEntries(resolutionGuides.map((guide) =>
      ['guiaResolucion:' + guide.slug, resolutionGuidePage(guide, realProducts, '3.25')])),
    ...Object.fromEntries(usageGuides.map((guide) =>
      ['guiaUso:' + guide.slug, usageGuidePage(guide, realProducts, '3.25')])),
    ...Object.fromEntries(howToGuides.map((guide) =>
      ['guiaMontaje:' + guide.slug, howToGuidePage(guide, '3.25')])),
    indiceGuias: guidesIndexPage('3.25'),
  };
}

// Jerarquía de encabezados sin saltos (h1 -> h3) y un solo h1.
function assertHeadingOrder(html, name) {
  const levels = [...html.matchAll(/<h([1-6])[\s>]/g)].map((m) => Number(m[1]));
  assert.equal(levels.filter((l) => l === 1).length, 1, name + ': un solo h1');
  let prev = 0;
  for (const level of levels) {
    assert.ok(!prev || level <= prev + 1, `${name}: salto h${prev} -> h${level}`);
    prev = level;
  }
}

// Cada nav lleva nombre accesible y no hay dos nav con el mismo nombre.
function assertNavLabels(html, name) {
  const labels = [...html.matchAll(/<nav\b([^>]*)>/g)].map((m) =>
    m[1].match(/aria-label="([^"]+)"/)?.[1]);
  assert.ok(labels.length > 0, name + ': hay nav');
  assert.ok(labels.every(Boolean), name + ': todo nav con aria-label');
  assert.equal(new Set(labels).size, labels.length, name + ': nav distinguidos');
}

// Ningún enlace con texto vago («aquí», «ver»…) ni sin nombre accesible.
function assertLinkNames(html, name) {
  for (const m of html.matchAll(/<a\b([^>]*)>(.*?)<\/a>/gs)) {
    const text = m[2].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
    const aria = m[1].match(/aria-label="([^"]+)"/)?.[1];
    assert.ok(aria || text, name + ': enlace sin nombre ' + m[0].slice(0, 80));
    assert.doesNotMatch(text, /^(aquí|aqui|click|haz clic|ver|más|enlace)$/i,
      name + ': texto de enlace vago «' + text + '»');
    // Label in name (WCAG 2.5.3): el texto visible forma parte del nombre
    // accesible, para que el control por voz pueda activarlo por su texto.
    if (aria && text) {
      // Por fragmentos: hay enlaces con etiqueta larga y corta según el
      // ancho (dock) o marca partida en spans; cada fragmento visible debe
      // estar contenido en el nombre accesible.
      const chunks = m[2].split(/<[^>]+>/).map((c) => c.replace(/\s+/g, ' ').trim()).filter(Boolean);
      for (const chunk of chunks) {
        assert.ok(aria.toLowerCase().includes(chunk.toLowerCase()),
          `${name}: aria-label «${aria}» no contiene el texto visible «${chunk}»`);
      }
    }
  }
}

test('las estáticas declaran lang, landmarks, salto al contenido y migas como lista', () => {
  for (const [name, html] of Object.entries(staticPages())) {
    assert.ok(html.includes('<html lang="es-ES">'), name + ': lang es-ES');
    assert.ok(html.includes('<a class="skip" href="#contenido">Saltar al contenido</a>'),
      name + ': enlace de salto');
    assert.ok(html.includes('<main class="static-page" id="contenido" tabindex="-1">'),
      name + ': main destino del salto');
    for (const tag of ['<header', '<main', '<footer']) {
      assert.ok(html.includes(tag), name + ': landmark ' + tag);
    }
    // Migas: nav etiquetado con lista ordenada y página actual sin enlace.
    const crumbs = html.match(/<nav class="breadcrumb" aria-label="Migas de pan"><ol>(.*?)<\/ol><\/nav>/s);
    assert.ok(crumbs, name + ': migas nav > ol');
    assert.match(crumbs[1], /<li><a href="\/">Inicio<\/a> <span aria-hidden="true">›<\/span><\/li>/,
      name + ': primera miga enlazada con separador oculto');
    assert.match(crumbs[1], /<li><span aria-current="page">[^<]+<\/span><\/li>$/,
      name + ': última miga es la página actual');
    // El iframe de GTM (noscript, oculto) no entra en el árbol de accesibilidad.
    assert.match(html, /<iframe[^>]*title="Google Tag Manager" aria-hidden="true" tabindex="-1">/,
      name + ': iframe GTM titulado y oculto');
    assert.match(html, /<nav class="category-nav" aria-label="[^"]+"><ul><li><a href="\/procesadores\/">/,
      name + ': nav de categorías como lista');
    assertHeadingOrder(html, name);
    assertNavLabels(html, name);
    assertLinkNames(html, name);
    // Toda imagen con alt no vacío, salvo las decorativas correctamente
    // ocultas (alt vacío y aria-hidden, como el logo de la cabecera, cuyo
    // enlace ya lleva aria-label); los iconos decorativos, aria-hidden.
    for (const m of html.matchAll(/<img\b([^>]*)>/g)) {
      const decorativa = /alt=""/.test(m[1]) && m[1].includes('aria-hidden="true"');
      assert.ok(decorativa || /alt="[^"]+"/.test(m[1]),
        name + ': img con alt o decorativa oculta');
    }
    for (const m of html.matchAll(/<svg\b([^>]*)>/g)) {
      assert.ok(m[1].includes('aria-hidden="true"'), name + ': svg decorativo oculto');
    }
  }
});

test('la ficha nombra la foto y encabeza las especificaciones sin aria-label en el dl', () => {
  const {fichaConFoto, fichaSinFoto} = staticPages();
  assert.match(fichaConFoto, /<img class="static-photo"[^>]*alt="Foto de [^"]+"/,
    'alt descriptivo de la foto de producto');
  assert.ok(!fichaSinFoto.includes('static-photo'), 'sin foto no hay img de producto');
  for (const html of [fichaConFoto, fichaSinFoto]) {
    assert.match(html, /<h2>Especificaciones de [^<]+<\/h2>/,
      'encabezado visible de especificaciones para el esquema del documento');
    assert.ok(html.includes('<summary>Ver todos los datos</summary>'), 'el resto de datos, plegado');
    assert.doesNotMatch(html, /<dl class="real-spec-grid[^>]*aria-label/, 'dl sin aria-label ignorado');
    // Amazon: nombre accesible que empieza por el texto visible y avisa de
    // afiliado y de pestaña nueva.
    assert.match(html,
      /aria-label="Ver en Amazon: [^"]+, enlace de afiliado \(abre otra pestaña\)">Ver en Amazon<\/a>/,
      'enlace Amazon con label in name');
  }
});

test('la home y la 404 comparten lang, foco visible y landmarks correctos', async () => {
  const [home, notFound, appShell, comparisonView, photo, price] = await Promise.all([
    read('public/index.html'), read('public/404.html'), read('public/app.js'), read('public/comparison-view.js'),
    read('public/real-photo-view.js'), read('public/real-price-view.js'),
  ]);
  const app = appShell + comparisonView;
  assert.ok(home.includes('<html lang="es-ES">'), 'home lang es-ES');
  assert.ok(home.includes('<a class="skip" href="#real-builder">'), 'home con salto');
  assert.match(home, /<iframe[^>]*title="Google Tag Manager" aria-hidden="true" tabindex="-1">/,
    'iframe GTM de la home titulado y oculto');
  // La sección editorial es contenido principal: dentro de <main>, y el pie
  // (contentinfo) queda fuera.
  const main = home.match(/<main>([\s\S]*)<\/main>/)?.[1] ?? '';
  assert.ok(main.includes('class="home-seo"'), 'home-seo dentro de main');
  assert.ok(!main.includes('<footer'), 'footer fuera de main');
  assert.ok(home.includes('aria-label="Archivo JSON del montaje"'),
    'input de archivo con nombre accesible');
  assert.match(home, /<nav class="category-nav" aria-label="[^"]+"><ul><li><a href="\/procesadores\/">/,
    'nav de categorías de la home como lista');
  assertHeadingOrder(home, 'home');
  assertNavLabels(home, 'home');
  assertLinkNames(home, 'home');
  // Foto de tarjeta: alt descriptivo; dentro del botón de ampliar el alt se
  // vacía porque el botón ya se nombra «Ampliar foto de…»; el marcador sin
  // foto es decorativo (aria-hidden).
  const compact = (code) => code.replace(/\s+/g, '');
  const photoCode = compact(photo);
  assert.ok(photoCode.includes(compact("img.alt='Foto de '+partName(part)")), 'alt de foto en tarjeta');
  const viewerCode = compact(await read('public/photo-viewer.js'));
  assert.ok(viewerCode.includes(compact("alt='Foto de '+info.name")) && viewerCode.includes('full.alt=alt;'), 'alt de foto ampliada');
  assert.ok(photoCode.includes(compact("photo.alt='';")), 'sin alt duplicado dentro del botón');
  assert.ok(photoCode.includes(compact("mark.setAttribute('aria-hidden','true')")), 'placeholder decorativo');
  assert.ok(compact(price).includes(compact("'Ver en Amazon: '")), 'Amazon en la app con label in name');
  // Tablas dinámicas (comparación y benchmarks): todo th con scope.
  const thCreations = app.match(/node\(\s*'th'/g).length;
  const scopes = app.match(/\.scope\s*=\s*'(?:col|row)'/g).length;
  assert.equal(scopes, thCreations, 'cada th creado declara scope col/row');
  assert.ok(notFound.includes('<html lang="es-ES">'), '404 lang es-ES');
  assert.ok(notFound.includes(':focus-visible{outline:2px solid #7cc4ff'),
    '404 con foco visible propio');
  assertHeadingOrder(notFound, '404');
  assertNavLabels(notFound, '404');
  assertLinkNames(notFound, '404');
});

// Contraste WCAG: luminancia relativa y ratio de los pares texto/fondo que
// usan los textos secundarios de estáticas y home.
function luminance(hex) {
  const channels = [0, 2, 4].map((i) => parseInt(hex.slice(1 + i, 3 + i), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}
function ratio(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

test('los textos secundarios superan 4,5:1 y el foco es visible en ambas hojas', async () => {
  const [staticCss, fullCss] = await Promise.all([read('public/static.css'), read('public/style.css')]);
  for (const [name, css] of [['static.css', staticCss], ['style.css', fullCss]]) {
    assert.ok(css.includes(':focus-visible{outline:2px solid var(--blue);outline-offset:3px}'),
      name + ': foco visible global');
    const vars = Object.fromEntries(
      [...css.matchAll(/--([\w-]+):(#[0-9a-f]{6})/gi)].map((m) => [m[1], m[2]]));
    // Secundario (--sub), enlaces (--blue) y avisos (--warn) sobre los fondos
    // reales: base, tarjeta y botón atenuado.
    for (const fg of ['sub', 'blue', 'warn', 'accent']) {
      for (const bg of ['base', 'card', 'muted']) {
        assert.ok(ratio(vars[fg], vars[bg]) >= 4.5,
          `${name}: --${fg} sobre --${bg} = ${ratio(vars[fg], vars[bg]).toFixed(2)}:1`);
      }
    }
    // Texto oscuro sobre acento/azul (botones y enlace de salto).
    assert.ok(ratio(vars.ink, vars.accent) >= 4.5, name + ': ink sobre accent');
    assert.ok(ratio(vars.ink, vars.blue) >= 4.5, name + ': ink sobre blue');
    // El contorno de foco (azul, con offset sobre el fondo de página)
    // supera el 3:1 de componentes no textuales.
    assert.ok(ratio(vars.blue, vars.base) >= 3, name + ': foco sobre base');
  }
  // La nota de precio de salida y los botones/etiquetas nuevos de la ficha.
  assert.ok(ratio('#8fa6b5', '#0b1118') >= 4.5, 'nota de precio sobre fondo de specs');
  assert.ok(ratio('#a7b5c5', '#0b1118') >= 4.5, 'dt de specs sobre fondo de specs');
  assert.ok(ratio('#ffe1d4', '#241b16') >= 4.5, 'botón Amazon en ficha');
  assert.ok(ratio('#d7e1e9', '#17222d') >= 4.5, 'etiqueta informativa en ficha');
  assert.ok(ratio('#ffce92', '#252018') >= 4.5, 'etiqueta solo consulta en ficha');
});
