// Genera las páginas estáticas del catálogo: una por categoría y una por
// ficha, más el sitemap completo. Se ejecuta en el build de Cloudflare
// Pages (node scripts/generate-static.mjs); lo generado no se commitea.
// Las fichas reutilizan las mismas filas de especificaciones que las
// tarjetas del configurador para que ambas digan lo mismo. Precios y
// fotos de tienda salen de los feeds autorizados (price-data.js) y
// caducan con la oferta; el resto son datos verificados del catálogo y
// el enlace de afiliado de Amazon (directo al ASIN verificado si lo hay;
// si no, búsqueda por EAN o marca y modelo, sin afirmar disponibilidad).
import {mkdir, readFile, rm, writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {realProducts, realCardRows, realDetailRows, realCheckedOn, catalogBuildUrl, emptySlot} from '../public/real-catalog.js';
import {categories, categorySlugs, partPagePath, amazonAffiliateUrl} from '../public/builder-common.js';
import {publishedPrices} from '../public/price-data.js';
import {pricesFor, priceSummary, feedPhotosFor} from '../public/price-view.js';
import {games} from '../public/gaming-data.js';
import {cpuCatalog} from '../public/cpu-gaming.js';
import {gpuChange, gpuSummaryOf} from '../public/part-facts.js';
import {slotIconPaths} from '../public/build-summary-view.js';
import {writeFavicons} from './favicon.mjs';
import {writeOgImage} from './og-image.mjs';
import {campaigns} from '../public/gaming-campaigns.js';
import {exampleBuilds} from '../public/example-builds.js';
import {partFacts} from '../public/part-facts.js';
import {bandOf, categoryPicks, priceBands} from './category-picks.mjs';
import {priorityLinks, priorityParts, testedGames} from './internal-links.mjs';
import {comparisonVerdict, ratioAt, sharedFps} from './comparison-data.mjs';
import {searchIndex} from './search-index.mjs';
import {frameOf, framedWidth} from '../public/photo-framing.js';
import {frameStyle} from '../public/dom-utils.js';
import {pricedAlternatives, pricedCandidates} from '../public/priced-alternatives.js';
import {realChecks} from '../public/real-catalog-core.js?v=3.49';
import {gpuCardSpecs, gpuModelForPart, gpuModels, labs, qualityForModel, qualityLabel} from '../public/gaming.js?v=3.49';
import {twin} from '../public/performance-compare.js?v=3.49';
import {bottleneckData, resolutions, testedProcessors} from '../public/bottleneck.js?v=3.49';

const site = 'https://piezaclavepc.es';
const staticEur = new Intl.NumberFormat('es-ES', {style: 'currency', currency: 'EUR'});
const staticCheckedAt = new Intl.DateTimeFormat('es-ES', {dateStyle: 'short', timeStyle: 'short', timeZone: 'Europe/Madrid'});
const staticPriceDay = new Intl.DateTimeFormat('es-ES', {day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Europe/Madrid'});
const priceAmount = (cents) => staticEur.format(cents / 100);
const priceDayText = (at) => staticPriceDay.format(at);
const pricesByProduct = new Map();
for (const row of publishedPrices) {
  if (!row?.productId) continue;
  const list = pricesByProduct.get(row.productId) ?? [];
  list.push(row);
  pricesByProduct.set(row.productId, list);
}

// Precio desde de una ficha: oferta vigente más barata (producto, IVA
// incluido; portes aparte). Se usa en título/meta y en el enlazado interno
// con precio. Sin oferta vigente devuelve null y no se publica precio.
export function partPriceQuote(part, {prices = publishedPrices, now = Date.now()} = {}) {
  const {ranked, unranked} = pricesFor(part, prices, now);
  const offers = [...ranked, ...unranked];
  if (!offers.length) return null;
  const offer = [...offers].sort((a, b) => a.priceCents - b.priceCents
    || (a.total ?? Number.POSITIVE_INFINITY) - (b.total ?? Number.POSITIVE_INFINITY)
    || a.merchant.localeCompare(b.merchant, 'es'))[0];
  return {
    priceCents: offer.priceCents,
    amount: priceAmount(offer.priceCents),
    merchant: offer.merchant,
    observedAt: offer.at,
    date: priceDayText(offer.at),
  };
}

// Identidad única del sitio en datos estructurados: el grafo completo
// (Organization + WebSite + WebApplication) vive en la portada y el resto
// de páginas referencia estos @id en vez de redefinir la entidad.
export const organizationId = site + '/#organization';
export const websiteId = site + '/#website';
const organizationLd = () => ({
  '@type': 'Organization',
  '@id': organizationId,
  name: 'PiezaClave',
  url: site + '/',
  logo: site + '/favicon.png',
});

// Fecha de revisión del contenido editorial de las guías. Es distinta de
// realCheckedOn (revisión del catálogo): se muestra en la propia guía,
// alimenta Article.dateModified y el lastmod del sitemap de /guias/.
// Actualizarla a mano cuando cambie el contenido de una guía.
export const guidesUpdatedOn = '2026-12-27';

// Fecha de la política de privacidad: se muestra en la página y alimenta
// el lastmod de /privacidad/ en el sitemap. Actualizarla al cambiar el texto.
export const privacyUpdatedOn = '2026-12-17';
// Fecha de las páginas de confianza (sobre, contacto, aviso legal,
// afiliación y cookies): alimenta su lastmod en el sitemap.
export const trustUpdatedOn = '2026-12-28';
const guidesUpdatedVisible = guidesUpdatedOn.split('-').reverse().join('/');

// Orden y presentación de las categorías en las rutas públicas.
export const categoryPages = [
  ['cpu', 'Procesadores'],
  ['gpu', 'Tarjetas gráficas'],
  ['board', 'Placas base'],
  ['ram', 'Memoria RAM'],
  ['ssd', 'Almacenamiento SSD'],
  ['psu', 'Fuentes de alimentación'],
  ['case', 'Cajas'],
  ['cooler', 'Refrigeración'],
];
const pluralByType = new Map(categoryPages);
// H1 de categoría con la intención de búsqueda; el breadcrumb y el nombre
// corto siguen siendo el plural.
const categorySingularByType = {
  cpu: 'procesador', gpu: 'tarjeta gráfica', board: 'placa base', ram: 'memoria RAM',
  ssd: 'SSD', psu: 'fuente de alimentación', case: 'caja de PC', cooler: 'refrigeración',
};
const categoryH1ByType = {
  cpu: 'Procesadores para PC gaming',
  gpu: 'Tarjetas gráficas para PC gaming',
  board: 'Placas base para PC gaming',
  ram: 'Memoria RAM para PC gaming',
  ssd: 'SSD NVMe y SATA para PC gaming',
  psu: 'Fuentes de alimentación para PC gaming',
  case: 'Cajas de PC gaming',
  cooler: 'Refrigeración para procesador',
};

// Encabezado de la sección de relacionados con concordancia correcta:
// no todas las categorías son masculinas ni el plural sirve tal cual.
const relatedHeadingByType = {
  cpu: 'Otros procesadores',
  gpu: 'Otras tarjetas gráficas',
  board: 'Otras placas base',
  ram: 'Otros módulos de memoria RAM',
  ssd: 'Otras unidades SSD',
  psu: 'Otras fuentes de alimentación',
  case: 'Otras cajas',
  cooler: 'Otra refrigeración',
};

export const partPath = partPagePath;
export const categoryPath = (type) => '/' + categorySlugs[type] + '/';

// Fichas destacadas del sistema anterior (/componentes/<id>): se redirigen
// a su URL con categoría para no perder las rutas ya publicadas.
export const legacyFeaturedIds = [
  'ryzen-7600', 'ryzen-9700x', 'ryzen-5600', 'ryzen-7800x3d', 'ryzen-9600x', 'ryzen-9800x3d',
  'intel-core-i5-14400f', 'intel-core-i5-14600k', 'intel-core-ultra-7-265k',
  'asus-5060-dual-oc', 'asus-5070-dual-oc', 'msi-5080-gaming-trio-oc', 'msi-5070ti-ventus-oc',
  'gigabyte-rx9070xt-gaming-oc', 'gigabyte-rx9060xt-gaming-oc', 'sapphire-pulse-rx9070', 'sapphire-pulse-rx9070xt',
  'msi-pro-b650m-a-wifi', 'msi-b550m-pro-vdh-wifi', 'msi-mpg-b650i-edge-wifi', 'asrock-b650m-pro-rs',
  'asrock-b850-steel-legend-wifi', 'asus-tuf-b760-plus-wifi-d4', 'asus-b550f-wifi-ii',
  'kingston-fury-16-3200', 'kingston-fury-32-6000', 'kingston-fury-64-6000-cl30',
  'corsair-vengeance-32-6000-cl30', 'gskill-trident-z5-neo-rgb-32-6000-cl30',
  'samsung-990-pro-1tb', 'samsung-990-pro-2tb', 'western-digital-sn770-1tb',
  'western-digital-sn850x-2tb', 'crucial-p3-plus-1tb', 'crucial-t500-2tb',
  'corsair-rm750e-2025', 'corsair-rm650e-2025', 'corsair-sf750-atx31', 'seasonic-focus-gx-atx31-850', 'bequiet-pure-power-12m-750',
  'fractal-pop-air-solid', 'coolermaster-q300l', 'coolermaster-nr200-black', 'corsair-4000d-airflow-black', 'nzxt-h5-flow-2024-black',
  'noctua-nh-u12s-redux', 'noctua-nh-u9s-chromax-black', 'noctua-nh-d15-chromax-black',
  'coolermaster-masterliquid-240-atmos-black', 'nzxt-kraken-240-2023-black',
];

// La guía de 600 € se retiró: a precios observados no hay un montaje
// completo de ocho piezas con gráfica dedicada por debajo de 800 €.
export const legacyGuideRedirects = [
  ['/guias/pc-gaming-600-euros/', '/guias/pc-gaming-800-euros/'],
  ['/guias/pc-gaming-600-euros', '/guias/pc-gaming-800-euros/'],
];

export function redirectsFile(products) {
  const byId = new Map(products.map((part) => [part.id, part]));
  const lines = ['/componentes/ / 301'];
  for (const id of legacyFeaturedIds) {
    const part = byId.get(id);
    if (!part) throw Error('Ficha destacada heredada sin pieza en el catálogo: ' + id);
    lines.push(`/componentes/${id} ${partPath(part)} 301`);
    lines.push(`/componentes/${id}/ ${partPath(part)} 301`);
  }
  for (const [from, to] of legacyGuideRedirects) {
    lines.push(`${from} ${to} 301`);
  }
  return lines.join('\n') + '\n';
}

const esc = (value) => String(value)
  .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;').replaceAll("'", '&#39;');

const partName = (part) => part.brand + ' ' + part.model;

const disclosure = 'En calidad de Afiliado de Amazon, obtengo ingresos por las compras adscritas que cumplen los requisitos aplicables. PiezaClave participa en el Programa de Afiliados de Amazon EU (Amazon.es) y colabora con programas de afiliación como TradeDoubler (PCBox, Beep y MediaMarkt), Propelbon (Neobyte) y otras tiendas del comparador. Los enlaces «Ver en Amazon» y los marcados como «Enlace de afiliado» son enlaces de afiliado: si compras a través de ellos, PiezaClave puede recibir una comisión sin coste adicional para ti.';

const imageCredit = 'Imágenes de producto: Icecat. Database Right data-sheet 2026 Icecat. All rights reserved. Fotos de tienda procedentes del feed de afiliación, enlazadas a la oferta.';

// Cabecera de las estáticas: sin JS de la app (solo GTM y AdSense, async, y
// static-page.js con el buscador, que baja su índice al enfocarlo) y
// con public/static.css, el subconjunto de style.css que afecta a este HTML,
// en vez de la hoja completa del configurador. Si la ficha lleva foto, se
// preconecta con el host de la foto principal (Icecat o la tienda que la
// sirva) porque es el elemento principal (eager, fetchpriority=high), y se
// hace dns-prefetch a los demás hosts de la galería; sin foto no se abre
// ninguna de esas conexiones.
const brandOgImage = site + '/og-piezaclave.png';
function head({title, description, path, jsonLd, version, image, imageAlt, imageSize, ogType = 'website', photoOrigins = [], pageContext = {page_type: 'website'}, stylesheet = ''}) {
  // Sin foto Icecat, og:image de marca PNG 1200×630 (Facebook/X no aceptan SVG);
  // nunca una foto de tienda.
  const ogImage = image || brandOgImage;
  const ogAlt = image ? (imageAlt || title) : 'PiezaClave, configurador y comparador de PC gaming';
  const url = site + path;
  const photoLinks = photoOrigins.map((origin, i) => `
  <link rel="${i === 0 ? 'preconnect' : 'dns-prefetch'}" href="${esc(origin)}">`).join('');
  return `<!doctype html>
<html lang="es-ES">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">${photoLinks}
  <!-- Consent Mode v2: debe ejecutarse antes del snippet de GTM -->
  <script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}var pkPrefs=null;try{var pkRaw=localStorage.getItem('piezaclave-consent-v1');if(pkRaw==='granted')pkPrefs={analytics:true,ads:true};else if(pkRaw==='denied')pkPrefs={analytics:false,ads:false};else if(pkRaw)pkPrefs=JSON.parse(pkRaw);}catch(e){}var pkAnalytics=!!(pkPrefs&&pkPrefs.analytics===true);var pkAds=!!(pkPrefs&&pkPrefs.ads===true);gtag('consent','default',{ad_storage:'denied',analytics_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',region:['AT','BE','BG','HR','CY','CZ','DK','EE','FI','FR','DE','GR','HU','IE','IT','LV','LT','LU','MT','NL','PL','PT','RO','SK','SI','ES','SE','IS','LI','NO','GB','CH'],wait_for_update:500});gtag('consent','default',{ad_storage:pkAds?'granted':'denied',analytics_storage:pkAnalytics?'granted':'denied',ad_user_data:pkAds?'granted':'denied',ad_personalization:pkAds?'granted':'denied',functionality_storage:'granted',security_storage:'granted',wait_for_update:pkPrefs?0:500});if(pkAnalytics)gtag('consent','update',{analytics_storage:'granted'});</script>
  <!-- /Consent Mode v2 -->
  <script>window.dataLayer=window.dataLayer||[];window.dataLayer.push(${JSON.stringify({page_path: path, ...pageContext}).replaceAll('<', '\\u003c')});</script>
  <!-- Google Tag Manager -->
  <script>(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
  new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
  j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
  'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
  })(window,document,'script','dataLayer','GTM-MR9J3LQ8');</script>
  <!-- End Google Tag Manager -->
  <!-- Google AdSense: directo deliberado (no en GTM), tras Consent Mode -->
  <script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-4781312631766864" crossorigin="anonymous"></script>
  <meta name="theme-color" content="#090d12">
  <meta name="description" content="${esc(description)}">
  <link rel="canonical" href="${url}">
  <meta name="robots" content="max-image-preview:large">
  <meta property="og:type" content="${ogType}">
  <meta property="og:locale" content="es_ES">
  <meta property="og:site_name" content="PiezaClave">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(description)}">
  <meta property="og:url" content="${url}">
  <meta property="og:image" content="${esc(ogImage)}">
${(image ? imageSize : [1200, 630]) ? `
  <meta property="og:image:width" content="${(image ? imageSize : [1200, 630])[0]}">
  <meta property="og:image:height" content="${(image ? imageSize : [1200, 630])[1]}">` : ''}
  <meta property="og:image:alt" content="${esc(ogAlt)}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${esc(title)}">
  <meta name="twitter:description" content="${esc(description)}">
  <meta name="twitter:image" content="${esc(ogImage)}">
  <meta name="twitter:image:alt" content="${esc(ogAlt)}">
  <link rel="icon" href="/favicon.ico" sizes="48x48">
  <link rel="icon" type="image/png" sizes="192x192" href="/favicon.png">
  <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png">
  <!-- PWA -->
  <link rel="manifest" href="/manifest.webmanifest">
  <meta name="mobile-web-app-capable" content="yes">
  <meta name="apple-mobile-web-app-capable" content="yes">
  <meta name="apple-mobile-web-app-title" content="PiezaClave">
  <meta name="apple-mobile-web-app-status-bar-style" content="default">
  <script defer src="/pwa.js?v=${version}"></script>
  <!-- /PWA -->
  <title>${esc(title)}</title>
  <script type="application/ld+json">${JSON.stringify(jsonLd).replaceAll('<', '\\u003c')}</script>
  <link rel="preload" href="/manrope.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="/static.css?v=${version}">${stylesheet && `
  <link rel="stylesheet" href="${stylesheet}?v=${version}">`}
  <script type="module" src="/analytics.js?v=${version}"></script>
  <script type="module" src="/static-page.js?v=${version}"></script>
</head>
<body>
  <!-- Google Tag Manager (noscript) -->
  <noscript><iframe src="https://www.googletagmanager.com/ns.html?id=GTM-MR9J3LQ8"
  height="0" width="0" style="display:none;visibility:hidden" title="Google Tag Manager" aria-hidden="true" tabindex="-1"></iframe></noscript>
  <a class="skip" href="#contenido">Saltar al contenido</a>
  <!-- End Google Tag Manager (noscript) -->
  <div class="shell">
    <header class="masthead static-masthead">
      <a href="/" class="brand" aria-label="PiezaClave, inicio">
        <img class="brand-mark" src="/logo.svg?v=real3" alt="PiezaClave" width="52" height="52">
        <img class="brand-wordmark" src="/logo-wordmark.svg?v=real3" alt="PIEZACLAVE · piezaclavepc.es" width="230" height="53">
      </a>
      <div class="real-quick-search home-header-search" id="site-search" role="search" aria-label="Buscador de componentes">
        <label for="site-search-input" class="visually-hidden">Buscar cualquier componente por modelo o referencia</label>
        <div class="real-quick-search-field">
          <svg class="real-quick-search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true" focusable="false"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/></svg>
          <input id="site-search-input" type="search" autocomplete="off" placeholder="Prueba «gráfica barata» o RTX 5070" aria-controls="site-search-results">
        </div>
        <p class="visually-hidden" id="site-search-status" role="status"></p>
        <div class="real-quick-results" id="site-search-results" hidden></div>
      </div>
      <nav class="top-nav" aria-label="Secciones">
        <a class="top-nav-primary" href="/#real-builder"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="3" y="4" width="18" height="13" rx="2"/><path d="M12 17v3M8 20h8"/></svg><span>Monta tu PC</span></a>
        <a href="/#catalogo-real"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 3 2 8l10 5 10-5zM2 12l10 5 10-5M2 16l10 5 10-5"/></svg>Catálogo</a>
      </nav>
      <nav class="site-links" aria-label="Guías y comparativas"><a href="/guias/">Guías</a><a href="/comparativas/">Comparativas</a><a href="/cuello-de-botella/">Cuello de botella</a></nav>
    </header>
`;
}

function foot(version) {
  const nav = categoryPages
    .map(([type, plural]) => `<li><a href="${categoryPath(type)}">${plural}</a></li>`)
    .join('') + '<li><a href="/guias/">Guías de montaje</a></li><li><a href="/comparativas/">Comparativas</a></li><li><a href="/cuello-de-botella/">Cuello de botella</a></li><li><a href="/#gaming">Benchmarks de gaming</a></li>';
  return `    <nav class="category-nav" aria-label="Categorías, guías, comparativas y benchmarks del catálogo"><ul>${nav}</ul></nav>
    <footer><span class="footer-brand"><img src="/logo.svg?v=real3" alt="PiezaClave" width="34" height="34"><img class="footer-wordmark" src="/logo-wordmark.svg?v=real3" alt="PIEZACLAVE · piezaclavepc.es" width="170" height="39"></span><span>v${version} · Catálogo y comparación de precios</span><a class="consent-reopen" href="/sobre-nosotros/">Sobre PiezaClave</a><a class="consent-reopen" href="/contacto/">Contacto</a><a class="consent-reopen" href="/aviso-legal/">Aviso legal</a><a class="consent-reopen" href="/afiliacion/">Afiliación</a><a class="consent-reopen" href="/cookies/">Cookies</a><a class="consent-reopen" href="/privacidad/">Política de privacidad</a><button type="button" class="consent-reopen" data-consent-reopen>Privacidad y cookies</button><span class="affiliate-disclosure">${disclosure}</span><span class="image-credit">${imageCredit}</span></footer>
  </div>
  <section class="consent-banner" id="consent-banner" role="region" aria-label="Aviso de consentimiento de cookies" hidden>
    <p>¿Nos dejas usar cookies para medir cómo se usa la web y mostrar anuncios personalizados? Puedes cambiarlo en «Privacidad y cookies».</p>
    <div class="consent-actions">
      <button type="button" class="button" data-consent-choice="granted">Aceptar todo</button>
      <button type="button" class="button muted" data-consent-choice="denied">Rechazar</button>
      <button type="button" class="button muted" data-consent-configure aria-expanded="false" aria-controls="consent-config">Configurar</button>
    </div>
    <div class="consent-config" id="consent-config" hidden>
      <label class="consent-option"><input type="checkbox" data-consent-analytics><span><strong>Medición de uso.</strong> Nos ayuda a entender qué partes del configurador se usan.</span></label>
      <label class="consent-option"><input type="checkbox" data-consent-ads><span><strong>Publicidad.</strong> Permite mostrar anuncios personalizados.</span></label>
      <div class="consent-actions"><button type="button" class="button" data-consent-save>Guardar mi elección</button></div>
    </div>
  </section>
</body>
</html>
`;
}

// Solo las filas con dato: lo que falta o no aplica no ayuda a elegir.
const hasSpec = ([, value]) => value !== null && value !== 'No aplica';
function specRowsHtml(rows) {
  return rows.map(([label, value]) =>
    `<div class="real-spec-row"><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`
  ).join('\n          ');
}

// Ficha corta: lo importante a la vista y el resto en «Ver todos los datos»,
// donde también se nombra lo que falta en nuestra ficha.
function partSpecsHtml(part, displayName, cardRows, detailRows) {
  const main = cardRows.filter(hasSpec);
  const more = detailRows.filter(hasSpec);
  const missing = [...cardRows, ...detailRows].filter(([, value]) => value === null).map(([label]) => label);
  return `      <section class="part-specs">
        <h2>Especificaciones de ${esc(displayName)}</h2>
        <div class="real-card-specs">
          <dl class="real-spec-grid part-spec-main">
            ${specRowsHtml(main)}
          </dl>${more.length || missing.length ? `
          <details class="static-more">
            <summary>Ver todos los datos</summary>${more.length ? `
            <dl class="real-spec-grid">
              ${specRowsHtml(more)}
            </dl>` : ''}
            ${part.launchPrice ? '<small class="real-launch-price-note">Precio de salida del fabricante, no una oferta actual.</small>' : ''}${missing.length ? `
            <p class="part-note">Sin dato en nuestra ficha: ${esc(missing.join(', '))}.</p>` : ''}
          </details>` : ''}
        </div>
      </section>
`;
}

// Juegos conocidos con sus FPS, en grande. Las cifras son siempre medidas.
function fpsBoxHtml({heading, note, games: list, more = ''}) {
  return `      <section class="fps-box">
        <div><h2>${esc(heading)}</h2><p>${esc(note)}</p></div>
        <ul>
${list.map(([game, fps, settings]) => `          <li><span>${esc(game)}</span><strong>${esc(fps)} FPS</strong>${settings ? `<small>${esc(settings)}</small>` : ''}</li>`).join('\n')}
        </ul>${more}
      </section>
`;
}
function partFpsHtml(part) {
  const summary = gpuSummaryOf(part);
  if (!summary?.games.length) return '';
  return fpsBoxHtml({
    heading: `Cómo va la ${summary.model} en juegos a ${summary.resolution}`,
    note: 'FPS medios medidos con un procesador potente.',
    games: summary.games,
    more: `
        <a class="button muted" href="/?juegos=${encodeURIComponent(summary.model)}" rel="nofollow">Ver más juegos</a>`,
  });
}

// Migas de pan estructuradas: ayudan a Google a mostrar la ruta
// Inicio > Categoría > Ficha en el resultado de búsqueda.
function breadcrumbLd(items) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map(([name, path], index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name,
      item: site + path,
    })),
  };
}

// Migas visibles como lista ordenada dentro del nav (patrón APG): el
// último elemento es la página actual (aria-current) y no es enlace.
function breadcrumbHtml(items) {
  const lis = items.map(([label, href], index) => {
    const last = index === items.length - 1;
    const inner = last
      ? `<span aria-current="page">${esc(label)}</span>`
      : `<a href="${href}">${esc(label)}</a> <span aria-hidden="true">›</span>`;
    return `<li>${inner}</li>`;
  }).join('');
  return `<nav class="breadcrumb" aria-label="Migas de pan"><ol>${lis}</ol></nav>`;
}

// Meta descripción dentro de lo que Google suele mostrar (~155 caracteres).
// Corte natural: se prefiere el último límite de frase que quepa si deja un
// texto con sustancia; si no, límite de palabra sin dejar colgando
// preposiciones, artículos ni conjunciones. Acotar no garantiza que Google
// no la trunque o la reescriba, pero evita frases cortadas a mitad.
const danglingWords = new Set(['de', 'del', 'la', 'el', 'los', 'las', 'un', 'una',
  'unos', 'unas', 'y', 'o', 'en', 'con', 'para', 'por', 'a', 'al', 'su', 'sus']);
export function metaDescription(text, max = 155) {
  const clean = String(text).replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  const sentenceWindow = clean.slice(0, max + 1);
  const sentenceEnd = Math.max(
    sentenceWindow.lastIndexOf('. '),
    sentenceWindow.lastIndexOf('! '),
    sentenceWindow.lastIndexOf('? '),
  );
  if (sentenceEnd >= max * 0.6) return sentenceWindow.slice(0, sentenceEnd + 1);
  const window = clean.slice(0, max);
  const lastSpace = window.lastIndexOf(' ');
  if (lastSpace <= 0) return clean.slice(0, max - 1) + '…';
  let cut = window.slice(0, lastSpace).replace(/[\s,;:·\-–—]+$/, '');
  while (danglingWords.has(cut.split(' ').at(-1)?.toLowerCase())) {
    const space = cut.lastIndexOf(' ');
    if (space <= 0) break;
    cut = cut.slice(0, space).replace(/[\s,;:·\-–—]+$/, '');
  }
  return cut + '…';
}

// Benchmarks documentados de la pieza concreta, no de la categoría: una
// CPU consta por su id en las campañas de cpu-gaming y una GPU por su chip
// (y VRAM cuando la campaña la distingue) en los perfiles de gaming-data.
// Sin medición propia no se promete «benchmarks» en título ni meta.
const cpuBenchmarkIds = new Set(cpuCatalog.flatMap((game) =>
  (game.tests ?? []).flatMap((test) => test.processors ?? [])));
const gpuBenchmarkNames = new Set(games.flatMap((game) =>
  (game.profiles ?? []).flatMap((profile) => (profile[2] ?? []).map((row) => row[0]))));
function hasDocumentedBenchmarks(part) {
  if (part.type === 'cpu') return cpuBenchmarkIds.has(part.id);
  if (part.type !== 'gpu') return false;
  const chip = gpuChipKey(part);
  if (!chip) return false;
  const vram = gpuVramLabel(part);
  return gpuBenchmarkNames.has(chip) || (vram !== '' && gpuBenchmarkNames.has(chip + ' ' + vram));
}

// Título de ficha: el sufijo de marca solo se mantiene si el título completo
// cabe en ~60 caracteres; en fichas de nombre largo se recorta para que
// Google no trunque el modelo, que es lo que busca el usuario.
export function partTitle(part, {disambiguate = false, price = null} = {}) {
  if (price) {
    const name = disambiguate ? `${partName(part)} (${part.reference})` : partName(part);
    // Título con precio corto: importe y tienda; la fecha de observación
    // queda en la meta y en la ficha, no envejece el snippet.
    const priced = `${name} — ${price.amount} en ${price.merchant}`;
    return (priced + ' | PiezaClave').length <= 60 ? priced + ' | PiezaClave' : priced;
  }
  const name = disambiguate ? `${partName(part)} (${part.reference})` : partName(part);
  const benchTitle = `${name} — benchmarks y ficha verificada`;
  // El sufijo de benchmarks solo si la pieza está medida y el título no se
  // pasa de ~60: si no, la categoría corta protege el modelo del truncado.
  const base = hasDocumentedBenchmarks(part) && benchTitle.length <= 60
    ? benchTitle
    : `${name} — ${categories[part.type]}`;
  const withBrand = base + ' | PiezaClave';
  if (withBrand.length <= 60) return withBrand;
  if (base.length <= 60) return base;
  // Nombre ya largo: el sufijo de categoría empuja el modelo fuera del
  // snippet. Al desambiguar se conserva (la referencia manda); si no, el
  // nombre con marca cuando cabe y el nombre solo cuando no.
  if (disambiguate) return base;
  const nameWithBrand = name + ' | PiezaClave';
  return nameWithBrand.length <= 60 ? nameWithBrand : name;
}

// Nombre visible de la ficha: si otra ficha comparte marca y modelo, la
// referencia desambigua también el h1, las migas, los datos estructurados y
// el texto de los enlaces, no solo el título.
export function partDisplayName(part, disambiguate = false) {
  return disambiguate ? `${partName(part)} (${part.reference})` : partName(part);
}

// Chip normalizado y VRAM de una gráfica para enlazar comparativas del mismo
// chip y variante de memoria sin mezclar versiones (p. ej. 8 GB frente a 16 GB
// o RTX 5070 frente a RTX 5070 Ti).
function gpuChipKey(part) {
  if (part.type !== 'gpu') return '';
  const match = part.model.match(/\b(RTX|GTX|GT|RX|Arc)\s*([AB]?\d{3,4})(?:\s*(XTX|XT|GRE|Ti(?:\s*SUPER)?|SUPER))?\b/i);
  if (!match) return '';
  const series = match[1].toUpperCase() === 'ARC' ? 'Arc' : match[1].toUpperCase();
  const num = match[2].toUpperCase();
  const suffix = (match[3] ?? '').trim().toUpperCase().replace(/^TI\b/, 'Ti').replace(/\bSUPER\b/, 'Super');
  return [series, num, suffix].filter(Boolean).join(' ');
}

function gpuVramLabel(part) {
  const mem = realCardRows(part).find(([label]) => label === 'Memoria')?.[1] ?? '';
  const match = mem.match(/^(\d+)\s*GB\b/i);
  return match ? match[1] + ' GB' : '';
}

function comparisonMatchesPart(comparison, part) {
  if (part.type !== 'gpu') return false;
  if (comparison.a.partId === part.id || comparison.b.partId === part.id) return true;
  const chip = gpuChipKey(part);
  if (!chip) return false;
  const vram = gpuVramLabel(part);
  const withVram = vram ? chip + ' ' + vram : chip;
  return [comparison.a.bench, comparison.b.bench].some((bench) => bench === chip || bench === withVram);
}

// Enlazado editorial desde la ficha: benchmarks documentados para CPU/GPU,
// comparativas de chips de GPU y guías de montaje (presupuesto, resolución y
// uso) donde esta pieza forma parte del equipo recomendado o su alternativa.
export function partEditorialLinks(part) {
  const links = [];
  const seen = new Set();
  const add = (href, label) => {
    if (seen.has(href)) return;
    seen.add(href);
    links.push([href, label]);
  };
  if (part.type === 'cpu') add('/#gaming-cpu', 'Benchmarks de gaming de procesadores');
  if (part.type === 'gpu') {
    add('/#gaming', 'Benchmarks de gaming de tarjetas gráficas');
    for (const comparison of gpuComparisons) {
      if (comparisonMatchesPart(comparison, part)) {
        add(comparisonPath(comparison), `Comparativa: ${comparison.a.label} vs ${comparison.b.label}`);
      }
    }
  }
  for (const guide of budgetGuides) {
    if (guide.parts.some(([id]) => id === part.id)
      || Object.values(guide.alternatives ?? {}).some(([altId]) => altId === part.id)) {
      add(guidePath(guide), 'En la guía: PC gaming por ' + guide.budget);
    }
  }
  for (const guide of [...resolutionGuides, ...usageGuides]) {
    if (guide.builds.some((build) => build.parts.some(([id]) => id === part.id)
      || build.alternative?.[0] === part.id
      || Object.values(build.alternatives ?? {}).some(([altId]) => altId === part.id))) {
      add(guidePath(guide), 'En la guía: ' + guide.heading);
    }
  }
  return links;
}

// Meta descripción de ficha construida para caber en 155 caracteres sin
// truncar con «…»: nombre y referencia siempre; del resumen se añaden los
// fragmentos completos (separados por «·») que quepan junto al cierre, y
// el cierre no promete añadir al montaje las fichas solo informativas.
export function partMetaDescription(part, {price = null, disambiguate = false} = {}) {
  const max = 155;
  if (price) {
    const priceSentence = `Precio desde ${price.amount} en ${price.merchant} (${price.date}).`;
    const closing = part.browseOnly
      ? 'Compáralo en el catálogo de PiezaClave.'
      : 'Compáralo y añádelo a tu montaje en PiezaClave.';
    let text = `${partName(part)} (${part.reference}): ${priceSentence}`;
    if (text.length > max) {
      const withoutRef = `${partName(part)}: ${priceSentence}`;
      if (!disambiguate && withoutRef.length <= max) text = withoutRef;
      else {
        // Nombres muy largos en fichas desambiguadas: se acorta el nombre
        // pero se conservan referencia, precio y fecha completos.
        const suffix = ` (${part.reference}): ${priceSentence}`;
        const budget = Math.max(8, max - suffix.length - 1);
        text = partName(part).slice(0, budget).trimEnd() + '…' + suffix;
      }
    }
    const summary = String(part.summary ?? '').replace(/\s+/g, ' ').trim()
      .replace(/[\s,;:·]+$/, '');
    if (summary) {
      let extra = '';
      for (const segment of summary.split(' · ')) {
        const clean = segment.replace(/[\s,;:]+$/, '');
        if (!clean) continue;
        const candidate = extra ? extra + ' · ' + clean : clean;
        const withClosing = text.length + 1 + candidate.length + 1 + closing.length <= max;
        if (text.length + 1 + candidate.length + 1 + (withClosing ? closing.length + 1 : 0) > max) break;
        extra = candidate;
      }
      if (extra) text += ' ' + extra + '.';
    }
    if (text.length + 1 + closing.length <= max) text += ' ' + closing;
    return text;
  }
  // Referencia solo si aporta: si ya está dentro del nombre y no desambigua,
  // repetirla roba sitio a las specs del resumen.
  const refRedundant = !disambiguate && part.reference
    && partName(part).toLowerCase().includes(String(part.reference).toLowerCase());
  const namePart = refRedundant ? partName(part) : `${partName(part)} (${part.reference})`;
  const bench = hasDocumentedBenchmarks(part);
  const closing = part.browseOnly
    ? 'Compáralo en el catálogo de PiezaClave.'
    : 'Compáralo y añádelo a tu montaje en PiezaClave.';
  const summary = String(part.summary ?? '').replace(/\s+/g, ' ').trim()
    .replace(/[\s,;:·]+$/, '');
  // Prioridad: specs del resumen antes que la frase genérica; el cierre solo
  // si cabe tras al menos un segmento de specs.
  const lead = bench ? `${namePart}: benchmarks documentados` : namePart;
  if (summary) {
    const segments = summary.split(' · ').map((x) => x.replace(/[\s,;:]+$/, '')).filter(Boolean);
    let prefix = '';
    for (const segment of segments) {
      const candidate = prefix ? prefix + ' · ' + segment : segment;
      if (`${lead}. ${candidate}.`.length > max) break;
      prefix = candidate;
    }
    if (prefix) {
      const withClosing = `${lead}. ${prefix}. ${closing}`;
      return withClosing.length <= max ? withClosing : `${lead}. ${prefix}.`;
    }
  }
  const base = bench
    ? `${namePart}: benchmarks documentados y especificaciones verificadas.`
    : `${namePart}: especificaciones verificadas.`;
  if (base.length > max) return metaDescription(base, max);
  const withClosing = `${base} ${closing}`;
  return withClosing.length <= max ? withClosing : base;
}

function partPricesSection(part, {prices, now = Date.now()} = {}) {
  const rows = prices ?? pricesByProduct.get(part.id) ?? [];
  if (!rows.length) return {summary: null, html: ''};
  const {ranked, unranked, status} = pricesFor(part, rows, now);
  const offers = [...ranked, ...unranked];
  if (!offers.length) return {summary: null, html: ''};
  const fmt = (c) => staticEur.format(c / 100);
  const summary = priceSummary(part, rows, now, fmt);
  const bestTotal = ranked.length ? ranked[0].total : null;
  const tiedAtBest = bestTotal !== null && ranked.filter((o) => o.total === bestTotal).length > 1;
  let note = status === 'empty'
    ? 'Hay precios del comercio, pero falta confirmar el envío.'
    : status === 'one'
      ? `Oferta disponible en ${ranked[0].merchant} (${fmt(bestTotal)} con envío).`
      : status === 'tie'
        ? `Empate en el menor coste total (${fmt(bestTotal)}).`
        : `Menor coste total en ${ranked[0].merchant} (${fmt(bestTotal)}). Ofertas ordenadas por coste total.`;
  note += ' Producto nuevo · España peninsular. El precio, el stock y el envío pueden cambiar en la tienda.';
  const items = offers.map((offer) => {
    const isBest = offer.total !== null && offer.total === bestTotal;
    const badge = isBest
      ? `<span class="part-offer-badge">${tiedAtBest ? 'Empate en menor total' : 'Menor total'}</span>`
      : offer.total !== null && bestTotal !== null
        ? `<span class="part-offer-diff">+${esc(fmt(offer.total - bestTotal))}</span>`
        : '<span class="part-offer-badge">Envío por confirmar</span>';
    const sellerLine = 'Vendido por ' + offer.seller;
    const meta = [
      'En stock',
      offer.priceSource === 'feed' ? 'Feed de tienda' : '',
      'Consultado: ' + staticCheckedAt.format(offer.at),
      offer.affiliate === true ? 'Enlace de afiliado' : ''
    ].filter(Boolean).join(' · ');
    const rel = offer.affiliate === true ? 'sponsored noopener noreferrer' : 'noopener noreferrer';
    const aria = 'Ver oferta en ' + offer.merchant + (offer.affiliate === true ? ', enlace de afiliado' : '') + ' (abre otra pestaña)';
    const clickAttrs = `data-analytics-event="store_click" data-store="${esc(offer.merchantId)}" data-part-id="${esc(part.id)}" data-part-type="${esc(part.type)}" data-origin="part"${offer.total !== null ? ` data-price-total-cents="${offer.total}"` : ''}`;
    return `          <li class="part-offer"${isBest ? ' data-best="true"' : ''}>
            <div class="part-offer-head"><strong>${esc(offer.merchant)}</strong>${badge}</div>
            <small>${esc(sellerLine)}</small>
            <dl>
              <div><dt>Producto (IVA incluido)</dt><dd>${esc(fmt(offer.priceCents))}</dd></div>
              <div><dt>Envío</dt><dd>${offer.shippingCents === null ? 'Por confirmar' : esc(fmt(offer.shippingCents))}</dd></div>
              <div><dt>Total</dt><dd>${offer.total === null ? 'No disponible' : esc(fmt(offer.total))}</dd></div>
            </dl>
            <small>${esc(meta)}</small>
            <a class="button muted part-offer-link" href="${esc(offer.url)}" target="_blank" rel="${rel}" ${clickAttrs} aria-label="${esc(aria)}">Ver oferta en ${esc(offer.merchant)}</a>
          </li>`;
  }).join('\n');
  const html = `      <section class="part-prices" id="precios" aria-labelledby="part-prices-title">
        <h2 id="part-prices-title">Comparar precios</h2>
        <p class="part-prices-note">${esc(note)}</p>
        <ul class="part-prices-list">
${items}
        </ul>
      </section>\n`;
  return {summary, html, offer: offers[0], stores: offers.length};
}

// Galería de la ficha: Icecat primero y después una foto por tienda
// (deduplicadas). Sin JS de la app: radios + CSS intercambian la foto
// principal y las miniaturas son etiquetas accesibles por teclado. Cada
// foto de tienda va enlazada a su oferta y caduca con ella en el build;
// ninguna se usa como og:image ni en JSON-LD (eso sigue siendo Icecat).
function partPhotos(part, prices, now) {
  const photos = [];
  if (part.image?.src) {
    photos.push({kind: 'icecat', src: part.image.src, thumb: part.image.thumb || part.image.src, medium: part.image.medium, source: 'Icecat'});
    for (const extra of part.image.gallery ?? []) {
      photos.push({kind: 'icecat', src: extra.src, thumb: extra.thumb || extra.src, medium: extra.medium, source: 'Icecat'});
    }
  }
  const rows = prices ?? pricesByProduct.get(part.id) ?? [];
  const active = pricesFor(part, rows, now);
  const offers = [...active.ranked, ...active.unranked];
  for (const feed of feedPhotosFor(part, rows, now)) {
    const offer = offers.find((item) => item.merchantId === feed.merchantId && item.url === feed.url)
      ?? offers.find((item) => item.merchantId === feed.merchantId);
    photos.push({
      kind: 'feed', src: feed.src, thumb: feed.thumb || feed.src, medium: feed.medium, source: feed.merchant,
      merchant: feed.merchant, merchantId: feed.merchantId,
      priceTotalCents: offer?.total ?? null, url: feed.url,
    });
  }
  return photos;
}

// static.css y style.css resaltan la miniatura activa hasta la foto 12:
// 8 de Icecat como máximo más una por tienda podrían pasar de ahí.
export const maxStaticPhotos = 12;
const frameAttrs = (frame) => frame ? ` data-frame style="${frameStyle(frame)}"` : '';
// Foto pequeña que llena su hueco: `width` y `height` son los px del hueco en
// escritorio y `mobile` su lado en el móvil, para pedir la de 200 o la de 500 px.
function tilePhotoHtml(photo, alt, {width, height, mobile}) {
  const frame = frameOf(photo.src);
  const sizes = mobile ? `(max-width:560px) ${framedWidth(frame, mobile, mobile)}px,${framedWidth(frame, width, height)}px` : `${framedWidth(frame, width, height)}px`;
  // Si la miniatura falla se prueba la original y, si tampoco llega, queda «Sin foto».
  const failed = "this.dataset.failed=''";
  const onError = photo.src && photo.thumb !== photo.src
    ? `if(this.dataset.fb){${failed}}else{this.dataset.fb=1;this.removeAttribute('srcset');this.src='${esc(photo.src)}'}`
    : failed;
  return `<img src="${esc(photo.thumb)}"${photo.medium && photo.medium !== photo.thumb ? ` srcset="${esc(photo.thumb)} 200w,${esc(photo.medium)} 500w" sizes="${sizes}"` : ''} alt="${esc(alt)}"${alt ? '' : ' aria-hidden="true"'} width="160" height="120" loading="lazy" decoding="async" referrerpolicy="no-referrer"${frameAttrs(frame)} onerror="${onError}">`;
}
function partMediaHtml(part, displayName, allPhotos) {
  const photos = allPhotos.slice(0, maxStaticPhotos);
  if (!photos.length) return '';
  // Hueco real de la foto (.part-hero + .part-media en static.css): columna
  // de 380px menos 28px de padding en escritorio (352px); hasta 780px la
  // media se topa en 420px (392px de foto) y por debajo manda el viewport
  // menos los paddings de .shell, .part-hero y .part-media. Declarar 520px
  // forzaba la descarga completa de Icecat en vez de la medium de 500px.
  // La miniatura Icecat (gallery_lows, 200px) entra como candidato 200w.
  // En móviles de 2x y 3x se declara un hueco menor que el real (el ancho visible
  // lo pone el CSS): por densidad pedirían la completa, a veces de más de 1 MB, y la de
  // 500px ya cubre de sobra esos 270-390px. Con 160px la eligen Chrome y Safari.
  const img = (photo, eager) => `<img class="static-photo" src="${esc(photo.medium ?? photo.src)}"${photo.medium ? ` srcset="${photo.thumb && photo.thumb !== photo.medium && photo.thumb !== photo.src ? `${esc(photo.thumb)} 200w, ` : ''}${esc(photo.medium)} 500w, ${esc(photo.src)} 1600w" sizes="(max-width: 780px) and (min-resolution: 2dppx) 160px, (max-width: 400px) calc(100vw - 92px), (max-width: 492px) calc(92vw - 60px), (max-width: 780px) 392px, 352px"` : ''} alt="Foto de ${esc(displayName)} (${esc(photo.source)})" width="1200" height="900" data-full="${esc(photo.src)}"${frameAttrs(frameOf(photo.src))} loading="${eager ? 'eager' : 'lazy'}"${eager ? ' fetchpriority="high"' : ''} decoding="async" referrerpolicy="no-referrer" onerror="if(this.dataset.fb){this.closest('figure')?.remove()}else{this.dataset.fb=1;this.removeAttribute('srcset');this.src='${esc(photo.src)}'}">`;
  const storeAttrs = (photo) => `data-analytics-event="store_click" data-store="${esc(photo.merchantId)}" data-part-id="${esc(part.id)}" data-part-type="${esc(part.type)}" data-origin="part"${photo.priceTotalCents !== null && photo.priceTotalCents !== undefined ? ` data-price-total-cents="${photo.priceTotalCents}"` : ''}`;
  const figure = (photo, eager) => photo.kind === 'feed'
    ? `<figure class="part-figure" data-source="${esc(photo.source)}"><a class="photo-tile" href="${esc(photo.url)}" target="_blank" rel="sponsored noopener noreferrer" ${storeAttrs(photo)} aria-label="Ver oferta de ${esc(displayName)} en ${esc(photo.merchant)}, enlace de afiliado (abre otra pestaña)">${img(photo, eager)}</a><figcaption>Foto: ${esc(photo.merchant)} · Enlace de afiliado</figcaption></figure>`
    : `<figure class="part-figure" data-source="Icecat"><span class="photo-tile">${img(photo, eager)}</span><figcaption>Foto: Icecat</figcaption></figure>`;
  if (photos.length === 1) return `\n        <div class="part-media">${figure(photos[0], true)}</div>`;
  const name = 'fotos-' + part.id;
  const slides = photos.map((photo, i) =>
    `<input class="part-gallery-radio" type="radio" name="${esc(name)}" id="${esc(name)}-${i}"${i === 0 ? ' checked' : ''} aria-label="Foto ${i + 1} de ${photos.length}: ${esc(displayName)} (${esc(photo.source)})">${figure(photo, i === 0)}`
  ).join('');
  const thumbs = photos.map((photo, i) =>
    `<label class="part-thumb" for="${esc(name)}-${i}"><img src="${esc(photo.thumb)}" alt="" aria-hidden="true" width="96" height="72" loading="lazy" decoding="async" referrerpolicy="no-referrer"${photo.thumb !== photo.src ? ` onerror="this.onerror=null;this.src='${esc(photo.src)}'"` : ''}><span>${esc(photo.source)}</span></label>`
  ).join('');
  return `\n        <div class="part-media part-gallery" role="group" aria-label="Fotos de ${esc(displayName)}">${slides}<div class="part-thumbs">${thumbs}</div></div>`;
}

// «21 % más FPS que esta»: la media de los juegos medidos con las dos gráficas.
function fpsAgainst(other, part) {
  const ratio = part.type === 'gpu' ? gpuChange(other, part) : null;
  const percent = ratio ? Math.round((ratio - 1) * 100) : null;
  if (percent === null) return '';
  return percent ? `${Math.abs(percent)} % ${percent > 0 ? 'más' : 'menos'} FPS que esta` : 'mismos FPS que esta';
}
// Gráfica sin oferta: las dos más baratas de otro modelo que rinden al menos como ella.
// El reparto de enlaces busca lo parecido y podía dejar solo modelos inferiores.
export function gpuReplacements(part, offered, priceOf) {
  const found = [];
  const chips = new Set();
  for (const other of offered.toSorted((a, b) => priceOf(a) - priceOf(b) || a.id.localeCompare(b.id))) {
    const model = gpuSummaryOf(other)?.model;
    if (other.browseOnly || chips.has(model) || !(gpuChange(other, part) >= 0.97)) continue;
    chips.add(model);
    found.push(other);
    if (found.length === 2) break;
  }
  return found;
}

// Piezas parecidas que sí se pueden comprar hoy. En una ficha sin oferta van
// arriba, porque es lo que falta; con oferta, debajo de los datos.
function partAlternativesHtml(part, alternatives, duplicatedIds) {
  if (!alternatives.length) return '';
  return `      <section class="static-related">
        <h2>${relatedHeadingByType[part.type]} con precio</h2>
        <ul class="part-cards">
${alternatives.map(({part: other, offer}) => `          <li><a href="${partPath(other)}"><strong>${esc(partDisplayName(other, duplicatedIds.has(other.id)))}</strong><span>${priceEur(offerCents(offer))} ${offer.total === null ? 'más envío' : 'con envío'} en ${esc(offer.merchant)} · ${esc([partFacts(other), fpsAgainst(other, part)].filter(Boolean).join(' · '))}</span></a></li>`).join('\n')}
        </ul>
        <p class="part-note">Precios consultados el ${priceDayText(Math.max(...alternatives.map(({offer}) => offer.at)))}. Pueden cambiar en la tienda.</p>
      </section>
`;
}
const testedText = (part) => {
  const count = testedGames(part);
  return count ? `FPS medidos en ${count} ${count === 1 ? 'juego' : 'juegos'}` : partFacts(part);
};

const ldPrice = (cents) => (cents / 100).toFixed(2);

// Ofertas vigentes de la ficha en datos estructurados: las mismas de «Comparar
// precios». El precio es el del producto con IVA, sin envío (la fila «Producto»
// y el «precio desde» del título). Siempre AggregateOffer, aunque haya una sola
// tienda: vende la tienda, no PiezaClave, y Google trata un Offer suelto como
// ficha de vendedor. `url` es la ficha, no el enlace de afiliado. Sin
// priceValidUntil: las 36 h son nuestra caducidad, no un plazo de la tienda.
export function partOffersLd(part, {prices = publishedPrices, now = Date.now()} = {}) {
  const {ranked, unranked} = pricesFor(part, prices, now);
  const offers = [...ranked, ...unranked];
  if (!offers.length) return null;
  const amounts = offers.map((offer) => offer.priceCents);
  const url = site + partPath(part);
  return {
    '@type': 'AggregateOffer',
    priceCurrency: 'EUR',
    lowPrice: ldPrice(Math.min(...amounts)),
    highPrice: ldPrice(Math.max(...amounts)),
    offerCount: offers.length,
    url,
    offers: offers.map((offer) => ({
      '@type': 'Offer',
      price: ldPrice(offer.priceCents),
      priceCurrency: offer.currency,
      // pricesFor solo deja pasar ofertas que el feed declara nuevas y en stock.
      availability: 'https://schema.org/InStock',
      itemCondition: 'https://schema.org/NewCondition',
      url,
      seller: {'@type': 'Organization', name: offer.seller},
    })),
  };
}

// Google exige offers, review o aggregateRating en todo Product. PiezaClave no
// tiene reseñas, así que sin oferta vigente la ficha se declara WebPage: ni
// Product inválido ni precio inventado (el PVP de lanzamiento no es una oferta).
function partLd(part, {displayName, description, plural, path, offers}) {
  const url = site + path;
  const image = part.image?.src;
  if (!offers) {
    return {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      '@id': url,
      name: displayName,
      description: part.summary ?? description,
      url,
      inLanguage: 'es-ES',
      isPartOf: {'@id': websiteId},
      ...(image && {primaryImageOfPage: {'@type': 'ImageObject', url: image}}),
    };
  }
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    '@id': url + '#product',
    name: displayName,
    description: part.summary ?? description,
    category: plural,
    brand: {'@type': 'Brand', name: part.brand},
    mpn: part.reference,
    url,
    ...(part.ean?.length === 13 && {gtin13: part.ean}),
    ...(part.ean?.length === 12 && {gtin12: part.ean}),
    ...(image && {image}),
    offers,
  };
}

export function partPage(part, version, {disambiguate = false, related = [], alternatives = [], tested = [], duplicatedIds = new Set(), prices, now = Date.now()} = {}) {
  const displayName = partDisplayName(part, disambiguate);
  const category = categories[part.type];
  const plural = pluralByType.get(part.type);
  const path = partPath(part);
  const priceQuote = partPriceQuote(part, {prices: prices ?? pricesByProduct.get(part.id) ?? [], now});
  const title = partTitle(part, {disambiguate, price: priceQuote});
  const description = partMetaDescription(part, {price: priceQuote, disambiguate});
  const jsonLd = partLd(part, {
    displayName, description, plural, path,
    offers: partOffersLd(part, {prices: prices ?? pricesByProduct.get(part.id) ?? [], now}),
  });
  const cardRows = realCardRows(part);
  const detailRows = realDetailRows(part);
  // Solo las fichas recomendadas en una guía «mejor X calidad precio»
  // enlazan de vuelta a su guía, con su gama en esa selección. Es un
  // enlace contextual distinto de la sección de guías/comparativas/benchmarks:
  // ambas conviven sin duplicar texto ni enlaces.
  // El encabezado de relacionados solo nombra la marca si todos lo son:
  // las fichas de grupos pequeños completan la lista con otras marcas.
  const valuePick = valueGuidePickForPart(part);
  const editorialLinks = partEditorialLinks(part);
  // Las demás enlazan la guía de su categoría sin decir que salen en ella.
  const typeGuide = valuePick ? null : valueGuideForType(part.type);
  const assemblyLink = `<a href="${guidePath(howToGuides[0])}">cómo montar un PC paso a paso</a>`;
  const guidesText = typeGuide
    ? `¿Dudas entre varios modelos? Mira la guía <a href="${guidePath(typeGuide)}">«${esc(typeGuide.heading)}»</a> o ${assemblyLink}.`
    : `Si ya tienes las piezas, mira ${assemblyLink}.`;
  const amazon = amazonAffiliateUrl(part);
  const amazonDirect = amazon?.includes('/dp/');
  const verifyDate = realCheckedOn.split('-').reverse().join('/');
  const livePrices = partPricesSection(part, {prices, now});
  const photos = partPhotos(part, prices, now);
  const mediaHtml = partMediaHtml(part, displayName, photos);
  const photoOrigins = [...new Set(photos.flatMap((photo) => {
    try { const {origin, protocol} = new URL(photo.src); return protocol === 'https:' ? [origin] : []; }
    catch { return []; }
  }))];
  const storeOffer = livePrices.offer;
  const buyHtml = storeOffer ? `
          <div class="part-buy">
            <p><strong class="part-price">${esc(priceAmount(storeOffer.priceCents))}</strong><span>${storeOffer.total === null ? 'más el envío, por confirmar' : storeOffer.shippingCents ? `+ ${esc(priceAmount(storeOffer.shippingCents))} de envío · ${esc(priceAmount(storeOffer.total))} en total` : 'envío gratis'}</span></p>
            <a class="button part-cta" href="${esc(storeOffer.url)}" target="_blank" rel="${storeOffer.affiliate === true ? 'sponsored ' : ''}noopener noreferrer" data-analytics-event="store_click" data-store="${esc(storeOffer.merchantId)}" data-part-id="${esc(part.id)}" data-part-type="${esc(part.type)}" data-origin="part"${storeOffer.total !== null ? ` data-price-total-cents="${storeOffer.total}"` : ''} aria-label="Comprar en ${esc(storeOffer.merchant)}: ${esc(displayName)}${storeOffer.affiliate === true ? ', enlace de afiliado' : ''} (abre otra pestaña)">Comprar en ${esc(storeOffer.merchant)}</a>${livePrices.stores > 1 ? `
            <a class="part-compare" href="#precios">Comparar ${livePrices.stores} tiendas</a>` : ''}
          </div>` : '';
  const alternativesHtml = partAlternativesHtml(part, alternatives, duplicatedIds);
  const actionNote = part.browseOnly
    ? (amazon
      ? 'Ficha solo informativa (no seleccionable en el configurador) · «Ver en Amazon» es enlace de afiliado.'
      : 'Ficha solo informativa (visible en el catálogo, no seleccionable en el configurador).')
    : storeOffer
      ? `Precio consultado: ${staticCheckedAt.format(storeOffer.at)}. Puede cambiar en la tienda · Los enlaces a tiendas pueden ser de afiliado.`
      : (amazon
        ? 'Hoy no tiene oferta en las tiendas que comparamos · «Ver en Amazon» es enlace de afiliado.'
        : 'Hoy no tiene oferta en las tiendas que comparamos · Comprueba compatibilidad en el configurador.');
  return head({title, description, path, jsonLd: [jsonLd, breadcrumbLd([['Inicio', '/'], [plural, categoryPath(part.type)], [displayName, path]])], version, image: part.image?.medium || part.image?.src, imageSize: part.image?.medium ? [500, 500] : null, imageAlt: 'Foto de ' + displayName, ogType: 'product', photoOrigins, pageContext: {page_type: 'part', part_id: part.id, part_type: part.type}}) + `    <main class="static-page" id="contenido" tabindex="-1">
      ${breadcrumbHtml([['Inicio', '/'], [plural, categoryPath(part.type)], [displayName]])}
      <section class="part-hero">${mediaHtml}
        <div class="part-head">
          <div class="part-meta">
            <p class="static-kicker">${esc(category)}</p>${part.year ? `
            <span class="part-tag">${esc(part.year)}</span>` : ''}${part.browseOnly ? `
            <span class="part-tag part-tag-warn">Solo consulta</span>` : ''}
          </div>
          <h1>${esc(displayName)}</h1>${buyHtml}${part.summary ? `
          <p class="static-summary">${esc(part.summary)}</p>` : ''}
          <div class="static-actions">
            <a class="button ${storeOffer ? 'muted' : 'part-cta'}" href="/?${part.browseOnly ? `pieza=${encodeURIComponent(part.id)}#catalogo-real` : `anadir=${encodeURIComponent(part.id)}`}" rel="nofollow" data-analytics-event="part_to_builder" data-part-id="${esc(part.id)}" data-part-type="${esc(part.type)}" aria-label="${part.browseOnly ? 'Ver en el catálogo' : 'Añadir a mi montaje'}: ${esc(displayName)}">${part.browseOnly ? 'Ver en el catálogo' : 'Añadir a mi montaje'}</a>
            ${amazon ? `<a class="button part-amz" href="${esc(amazon)}" target="_blank" rel="sponsored noopener noreferrer" data-analytics-event="amazon_click" data-store="amazon" data-part-id="${esc(part.id)}" data-part-type="${esc(part.type)}" data-origin="part" data-link-kind="${amazonDirect ? 'direct' : 'search'}" aria-label="Ver en Amazon: ${amazonDirect ? esc(displayName) : `buscar ${esc(displayName)}`}, enlace de afiliado (abre otra pestaña)">Ver en Amazon</a>` : ''}
            <a class="button muted" href="${esc(part.source)}" target="_blank" rel="noopener noreferrer" data-analytics-event="official_click" data-part-id="${esc(part.id)}" data-part-type="${esc(part.type)}" aria-label="Ficha oficial de ${esc(displayName)} (abre otra pestaña)">Ficha oficial</a>
          </div>
          <p class="part-note">${actionNote}</p>
        </div>
      </section>
${partFpsHtml(part)}${livePrices.html}${storeOffer ? '' : alternativesHtml}${partSpecsHtml(part, displayName, cardRows, detailRows)}${valuePick ? `      <section class="static-editorial part-callout">
        <h2>Este modelo en la guía calidad precio</h2>
        <p>Recomendamos ${esc(displayName)} como «${esc(valuePick.tier)}» en la guía <a href="${guidePath(valuePick.guide)}">${esc(valuePick.guide.heading)}</a>, donde lo comparamos por gama y uso con los modelos vecinos. Contrasta el precio del día entre vecinos en cada ficha antes de decidir: las ofertas de tienda cambian.</p>
      </section>
` : ''}${storeOffer ? alternativesHtml : ''}${editorialLinks.length || tested.length ? `      <section class="static-related">
        <h2>Guías y benchmarks</h2>
        <ul class="part-cards">
${[...editorialLinks.map(([href, label]) => `          <li><a href="${esc(href)}"><strong>${esc(label)}</strong></a></li>`),
    ...tested.map((other) => `          <li><a href="${partPath(other)}"><strong>${esc(partDisplayName(other, duplicatedIds.has(other.id)))}</strong><span>${esc(testedText(other))}</span></a></li>`)].join('\n')}
        </ul>
      </section>
` : ''}${related.length ? `      <section class="static-related">
        <h2>${relatedHeadingByType[part.type]}${related.every((rel) => rel.brand === part.brand) ? ` de ${esc(part.brand)}` : ''}</h2>
        <ul class="part-cards">
${related.map((rel) => `          <li><a href="${partPath(rel)}"><strong>${esc(partDisplayName(rel, duplicatedIds.has(rel.id)))}</strong>${rel.summary ? `<span>${esc(rel.summary)}</span>` : ''}</a></li>`).join('\n')}
        </ul>
      </section>
` : ''}      <p>${guidesText}</p>
      <p class="static-evidence">Ficha revisada: ${verifyDate}. Datos verificados contra la documentación oficial del fabricante. Referencia del fabricante: ${esc(part.reference)}.</p>
    </main>
` + foot(version);
}


// Contenido editorial de cada categoría: qué es, qué mirar al elegir y
// preguntas frecuentes. Sin precios ni disponibilidad; los modelos citados
// son ejemplos del catálogo y se enlazan a su ficha.
export const categoryEditorial = {
  cpu: {
    title: 'Procesadores: socket, núcleos y TDP | PiezaClave',
    meta: 'Procesadores AMD e Intel con socket, núcleos, TDP y boost verificados. Aprende qué mirar al elegir CPU y comprueba la compatibilidad en el configurador.',
    intro: [
      'El procesador es el cerebro del PC: ejecuta el sistema, los juegos y las aplicaciones, y condiciona la placa base y la memoria que puedes montar. En PiezaClave cada ficha recoge socket, núcleos e hilos, frecuencia boost y TDP verificados contra la ficha oficial del fabricante.',
      'Para jugar, el rendimiento por núcleo y la caché pesan más que el número total de núcleos; para edición, render o máquinas virtuales, más núcleos e hilos acortan los tiempos. Los modelos con caché 3D apilada (la gama X3D de AMD) están pensados específicamente para gaming.',
    ],
    criteria: [
      'Socket: debe coincidir con el de la placa base (AM5 o AM4 en AMD; LGA1851 o LGA1700 en Intel) y determina qué memoria admite la plataforma.',
      'Núcleos e hilos: 6 núcleos bastan para jugar; 8 o más si además haces streaming, edición o trabajo pesado.',
      'TDP y refrigeración: marca la refrigeración que necesitas y si el procesador incluye una de serie.',
      'Gráficos integrados: útiles como respaldo o para equipos sin tarjeta gráfica; los modelos terminados en F de Intel no los llevan.',
    ],
    featured: ['ryzen-7600', 'ryzen-7800x3d', 'ryzen-9800x3d', 'intel-core-ultra-7-265k'],
    faqs: [
      ['¿Qué procesador necesito para jugar?', 'Un modelo moderno de 6 u 8 núcleos rinde de sobra en la mayoría de juegos, porque el límite suele ponerlo la tarjeta gráfica. Si buscas el máximo en gaming, los Ryzen X3D con caché 3D apilada son la referencia habitual. En PiezaClave puedes ver benchmarks de gaming documentados por campaña para comparar con datos.'],
      ['¿AMD o Intel?', 'Depende de la plataforma completa: socket, placa y memoria. AMD AM5 apuesta por longevidad del socket y memoria DDR5; Intel ofrece gamas con y sin gráficos integrados y placas para DDR4 o DDR5 según el chipset. Compara el conjunto en el configurador, que comprueba la compatibilidad entre piezas.'],
      ['¿Necesito comprar refrigeración aparte?', 'Muchos procesadores de gama media incluyen refrigeración de serie suficiente para un uso normal. Los modelos de alto TDP o pensados para overclock no lo incluyen y necesitan refrigeración por aire o líquida acorde a su consumo.'],
      ['¿Qué significa el TDP de la ficha?', 'Es la potencia térmica de diseño que declara el fabricante: orienta sobre el consumo y la refrigeración necesaria, aunque el consumo real en carga puede superarlo en modelos con boost agresivo.'],
    ],
  },
  gpu: {
    title: 'Tarjetas gráficas: VRAM y consumo verificados | PiezaClave',
    meta: 'Tarjetas gráficas NVIDIA, AMD e Intel con VRAM, consumo y tamaño verificados. Qué mirar al elegir GPU y benchmarks de gaming documentados en PiezaClave.',
    intro: [
      'La tarjeta gráfica es la pieza que más determina el rendimiento en juegos: renderiza la imagen y su memoria de vídeo (VRAM) guarda texturas y datos de la escena. Cada ficha de PiezaClave recoge chip, VRAM, consumo (TGP), conectores de alimentación y dimensiones verificados.',
      'La resolución a la que juegas manda: a 1080p casi cualquier gama media actual va sobrada; a 1440p conviene mirar la gama media-alta; a 4K hace falta la gama alta y aun así el reescalado (DLSS, FSR o XeSS según el fabricante) ayuda a mantener tasas altas.',
    ],
    criteria: [
      'VRAM: 8 GB se quedan cortos en juegos recientes a 1440p; 12-16 GB dan margen para texturas altas y para años.',
      'Consumo y fuente: el TGP de la ficha marca la fuente recomendada y los conectores PCIe o 12V-2x6 que necesitas.',
      'Tamaño: longitud y grosor deben caber en tu caja; el configurador comprueba el espacio disponible.',
      'Reescalado y generación de fotogramas: DLSS en NVIDIA, FSR en AMD y XeSS en Intel multiplican los FPS con distinta calidad de imagen según el juego.',
    ],
    featured: ['asus-5070-dual-oc', 'gigabyte-rx9070xt-gaming-oc', 'sapphire-pulse-rx9070'],
    faqs: [
      ['¿Cuánta VRAM necesito?', 'Para 1080p, 8-12 GB; para 1440p con texturas altas, 12-16 GB; para 4K, 16 GB o más. Cuando la VRAM se agota, el juego baja texturas o pierde fluidez aunque el chip sea potente.'],
      ['¿Cómo sé si la gráfica cabe en mi caja y la aguanta mi fuente?', 'Compara la longitud de la ficha con el espacio máximo de GPU de la caja y el TGP con la potencia y conectores de tu fuente. El configurador de PiezaClave hace esas comprobaciones automáticamente al montar el equipo.'],
      ['¿NVIDIA o AMD?', 'NVIDIA lidera en reescalado DLSS y trazado de rayos; AMD suele ofrecer más VRAM en gamas equivalentes y FSR abierto. La elección depende de resolución, juegos y presupuesto del conjunto; los benchmarks documentados de PiezaClave ayudan a comparar por juego y resolución.'],
      ['¿Qué es el TGP de la ficha?', 'La potencia total que puede consumir la tarjeta según el fabricante. Sirve para dimensionar la fuente y estimar el calor que la caja debe evacuar.'],
    ],
  },
  board: {
    title: 'Placas base: socket, chipset y memoria | PiezaClave',
    meta: 'Placas base AM5, AM4, LGA1851 y LGA1700 con chipset, formato y memoria verificados. Qué mirar al elegir placa y compatibilidad en el configurador.',
    intro: [
      'La placa base conecta procesador, memoria, gráfica y almacenamiento, y decide qué puedes ampliar mañana: ranuras M.2, puertos, red y WiFi. Cada ficha recoge socket, chipset, formato, tipo de memoria y conectividad verificados contra la ficha oficial.',
      'El chipset marca la gama: las series B (B650/B850 en AMD, B760/B860 en Intel) cubren la mayoría de equipos gaming; las X y Z añaden más carriles PCIe, más puertos y overclock completo en Intel.',
    ],
    criteria: [
      'Socket y chipset: deben admitir tu procesador; revisa también si la BIOS de serie lo soporta o necesita actualización.',
      'Memoria: DDR4 o DDR5 según la placa, número de ranuras y velocidad máxima con perfiles EXPO o XMP.',
      'Formato: ATX, micro-ATX o Mini-ITX debe caber en la caja; el configurador lo comprueba.',
      'Almacenamiento y conectividad: ranuras M.2 Gen4/Gen5, WiFi, red cableada y puertos USB según lo que vayas a conectar.',
    ],
    featured: ['msi-pro-b650m-a-wifi', 'asrock-b850-steel-legend-wifi', 'asus-tuf-b760-plus-wifi-d4'],
    faqs: [
      ['¿Qué placa necesito para un Ryzen 7000 o 9000?', 'Una placa AM5 con memoria DDR5: B650 o B850 para la mayoría de equipos, X670/X870 si necesitas más ranuras M.2 y puertos. Comprueba que la BIOS admita tu procesador concreto.'],
      ['¿Micro-ATX o ATX?', 'Micro-ATX suele bastar para un equipo gaming con una gráfica y dos o tres SSD, y permite cajas más compactas. ATX aporta más ranuras de expansión y puertos, útil si vas a ampliar mucho.'],
      ['¿Importa el chipset para jugar?', 'El rendimiento en juegos apenas cambia entre chipsets si el procesador y la memoria son los mismos. El chipset importa por conectividad, ranuras M.2 y opciones de overclock.'],
      ['¿Puedo usar memoria DDR4 en una placa DDR5?', 'No: son incompatibles física y eléctricamente. La ficha de cada placa indica el tipo de memoria que admite.'],
    ],
  },
  ram: {
    title: 'Memoria RAM DDR5 y DDR4: velocidad y CL | PiezaClave',
    meta: 'Memoria RAM DDR5 y DDR4 con velocidad, latencia CL y altura verificadas. Cuánta RAM necesitas y qué mirar al elegir en PiezaClave.',
    intro: [
      'La memoria RAM guarda los datos con los que trabaja el procesador en cada momento. Cantidad, velocidad y latencia influyen en la fluidez en juegos y en cuánto puedes tener abierto a la vez. Cada ficha recoge generación DDR, capacidad, velocidad, latencia CL, voltaje y altura del módulo verificados.',
      'En plataformas actuales la referencia gaming es DDR5-6000 CL30 en AMD AM5; en Intel, DDR5 de 6000 a 7200 MT/s según la placa. La altura del disipador del módulo importa si montas una refrigeración por aire grande.',
    ],
    criteria: [
      'Capacidad: 32 GB es el punto dulce actual para jugar; 16 GB se quedan cortos en títulos recientes con multitarea.',
      'Velocidad y latencia: en DDR5, 6000 MT/s CL30 equilibra rendimiento y estabilidad; velocidades mayores exigen placas y procesadores que las sostengan.',
      'Perfil EXPO o XMP: actívalo en la BIOS para que la memoria funcione a su velocidad anunciada y no a la base JEDEC.',
      'Altura del módulo: compruébala frente a la refrigeración por aire; el configurador avisa si chocan.',
    ],
    featured: ['corsair-vengeance-32-6000-cl30', 'gskill-trident-z5-neo-rgb-32-6000-cl30', 'kingston-fury-32-6000'],
    faqs: [
      ['¿Cuánta RAM necesito para jugar?', '32 GB en dos módulos de 16 GB es la recomendación general hoy. Con 16 GB muchos juegos funcionan, pero el sistema empieza a tirar de disco al abrir navegador, Discord y el juego a la vez.'],
      ['¿Qué significa CL30?', 'Es la latencia CAS: los ciclos que tarda la memoria en responder. A igual velocidad, menor CL es mejor; DDR5-6000 CL30 es una combinación muy equilibrada para gaming.'],
      ['¿Dos módulos o cuatro?', 'Dos módulos activan el doble canal con mejor estabilidad a alta velocidad. Cuatro módulos cargan más el controlador de memoria y pueden obligar a bajar la velocidad.'],
      ['¿La RAM funciona a su velocidad sin tocar nada?', 'No: hay que activar el perfil EXPO (AMD) o XMP (Intel) en la BIOS. Sin él, la memoria trabaja a la velocidad base JEDEC, más lenta.'],
    ],
  },
  ssd: {
    title: 'SSD NVMe y SATA: capacidad verificada | PiezaClave',
    meta: 'SSD NVMe Gen4 y Gen5 y SATA con capacidad y formato verificados. Qué mirar al elegir almacenamiento y cómo montar tu PC en PiezaClave.',
    intro: [
      'El almacenamiento SSD guarda sistema, juegos y archivos, y su velocidad se nota en arranques, cargas y en cómo responde el equipo. Cada ficha recoge formato, interfaz, capacidad y, cuando el fabricante los publica, datos de rendimiento verificados.',
      'Para un PC gaming actual, un NVMe Gen4 de 1 o 2 TB es la base habitual; los Gen5 aportan más velocidad secuencial a costa de más calor y suelen necesitar disipador. Los SSD SATA siguen siendo válidos como almacenamiento secundario.',
    ],
    criteria: [
      'Interfaz: NVMe por PCIe (Gen3, Gen4 o Gen5) frente a SATA; la placa debe tener ranura M.2 libre y compatible.',
      'Capacidad: los juegos actuales ocupan decenas de GB; 1 TB se llena pronto y 2 TB dan margen.',
      'Disipador: los Gen5 y muchos Gen4 rinden mejor con el disipador de la placa o uno propio; sin él pueden bajar velocidad por temperatura.',
      'Formato: 2280 es el tamaño habitual en sobremesa; 2230 y 2242 son para portátiles y consolas.',
    ],
    featured: ['samsung-990-pro-2tb', 'western-digital-sn850x-2tb', 'crucial-t500-2tb'],
    faqs: [
      ['¿Gen4 o Gen5 para jugar?', 'En tiempos de carga de juegos la diferencia práctica entre Gen4 y Gen5 es pequeña hoy. Gen5 tiene sentido si mueves archivos grandes a menudo o quieres lo máximo; Gen4 equilibra velocidad, calor y compatibilidad.'],
      ['¿Cuánta capacidad necesito?', 'Con 1 TB caben sistema y varios juegos grandes; si tu biblioteca es amplia, 2 TB evitan estar desinstalando. Puedes añadir un segundo SSD después si la placa tiene ranuras libres.'],
      ['¿El SSD necesita disipador?', 'Los Gen5 prácticamente sí, y en Gen4 ayuda a mantener la velocidad en cargas largas. Muchas placas incluyen disipadores M.2; si no, hay modelos de SSD con disipador de serie.'],
      ['¿Puedo montar un SSD de PS5 en el PC?', 'Sí, los NVMe Gen4 2280 con disipador compatibles con PS5 funcionan también en PC si la placa tiene ranura M.2 adecuada.'],
    ],
  },
  psu: {
    title: 'Fuentes de alimentación: vatios y ATX 3.1 | PiezaClave',
    meta: 'Fuentes de alimentación ATX 3.1 y SFX con vatios, eficiencia 80 PLUS y modularidad verificados. Qué potencia necesitas según tu gráfica.',
    intro: [
      'La fuente convierte la corriente de la pared en la que usan los componentes y protege el equipo ante fallos eléctricos. Cada ficha recoge potencia, certificación de eficiencia, versión ATX, modularidad y formato verificados contra la ficha oficial.',
      'La potencia necesaria la manda sobre todo la tarjeta gráfica: suma su TGP, el consumo del procesador y un margen. Las fuentes ATX 3.0/3.1 incluyen el conector 12VHPWR o 12V-2x6 que piden las gráficas modernas de gama alta.',
    ],
    criteria: [
      'Potencia: dimensiona según la gráfica; el configurador estima el consumo del montaje y avisa si la fuente se queda corta.',
      'Eficiencia 80 PLUS: Bronze, Gold o Platinum indican cuánto se pierde en calor; Gold es el equilibrio habitual.',
      'ATX 3.1 y conector 12V-2x6: recomendable con gráficas RTX 40/50 de gama media-alta y superior.',
      'Modularidad y formato: modular facilita el cableado; SFX o SFX-L para cajas compactas, ATX para el resto.',
    ],
    featured: ['corsair-rm750e-2025', 'seasonic-focus-gx-atx31-850', 'bequiet-pure-power-12m-750'],
    faqs: [
      ['¿Cuántos vatios necesito?', 'Depende de la gráfica: gamas medias suelen moverse entre 650 y 750 W, y las gamas altas entre 850 y 1000 W. El configurador de PiezaClave estima el consumo de tu montaje concreto.'],
      ['¿Qué significa 80 PLUS Gold?', 'Que la fuente convierte al menos el 87-90 % de la energía en corriente útil según la carga, perdiendo el resto en calor. Más eficiencia es menos calor y, a la larga, menos consumo.'],
      ['¿Necesito una fuente ATX 3.1?', 'Si tu gráfica usa conector 12VHPWR o 12V-2x6, una ATX 3.0/3.1 lo trae de serie y está preparada para los picos de consumo de las gráficas modernas. Con gráficas de conectores PCIe clásicos no es imprescindible.'],
      ['¿Modular o no modular?', 'La modular permite conectar solo los cables que usas y deja la caja más ordenada y ventilada. El rendimiento eléctrico no depende de la modularidad.'],
    ],
  },
  case: {
    title: 'Cajas de PC: formato y compatibilidad | PiezaClave',
    meta: 'Cajas ATX, micro-ATX y Mini-ITX con compatibilidad de placa, gráfica y refrigeración verificada. Qué mirar al elegir caja en PiezaClave.',
    intro: [
      'La caja aloja y ventila todo el equipo: decide qué placa cabe, qué longitud de gráfica admite, qué altura de refrigeración y qué radiadores puedes montar. Cada ficha recoge formatos admitidos y límites de tamaño verificados contra la ficha oficial.',
      'Un frontal de malla con buen flujo de aire suele rendir mejor térmicamente que uno cerrado de cristal. Y el tamaño manda: una caja compacta exige planificar fuente, refrigeración y gráfica con más cuidado.',
    ],
    criteria: [
      'Formato de placa: ATX, micro-ATX o Mini-ITX según tu placa; el configurador comprueba que encaja.',
      'Espacio para la gráfica: longitud máxima de GPU frente a la de tu tarjeta, contando radiadores frontales si los hay.',
      'Altura de refrigeración y radiadores: límite de altura por aire y tamaños de radiador líquido admitidos por posición.',
      'Flujo de aire y ventiladores: frontal ventilado y ventiladores incluidos o espacio para añadirlos.',
    ],
    featured: ['corsair-4000d-airflow-black', 'nzxt-h5-flow-2024-black', 'fractal-pop-air-solid'],
    faqs: [
      ['¿Qué tamaño de caja necesito?', 'El que admita tu placa y tu gráfica con margen. Una torre media ATX es lo más cómodo para montar y ampliar; micro-ATX y Mini-ITX ahorran espacio a cambio de más planificación.'],
      ['¿Frontal de malla o de cristal?', 'La malla ventila mejor y baja temperaturas y ruido. El cristal cerrado prima la estética; si lo eliges, compensa con más ventiladores o refrigeración líquida.'],
      ['¿Cómo sé si mi gráfica y mi refrigeración caben?', 'Compara la longitud de la gráfica y la altura de la refrigeración con los límites de la ficha de la caja. El configurador de PiezaClave hace esa comprobación al elegir las piezas.'],
      ['¿Cuántos ventiladores necesito?', 'Con dos o tres bien colocados (entrada frontal, salida trasera/superior) un equipo gaming típico va bien ventilado. Más ventiladores a baja velocidad pueden ser más silenciosos que pocos a tope.'],
    ],
  },
  cooler: {
    title: 'Refrigeración por aire y líquida | PiezaClave',
    meta: 'Refrigeración por aire y líquida con altura, sockets y TDP verificados. Qué refrigeración necesita tu procesador.',
    intro: [
      'La refrigeración mantiene el procesador a temperatura segura y en silencio: por aire, con torre y ventiladores, o con refrigeración líquida todo en uno. Cada ficha recoge tipo, altura o tamaño de radiador, sockets compatibles y capacidad térmica cuando el fabricante la declara.',
      'Una buena refrigeración por aire de doble torre compite con muchas líquidas de 240 mm y no tiene bomba que pueda fallar. La líquida de 360 mm es la opción para procesadores de alto consumo o cajas donde la altura por aire no cabe.',
    ],
    criteria: [
      'Socket: el kit de montaje debe incluir tu socket (AM5/AM4 o LGA1851/LGA1700); revisa la ficha.',
      'Altura o radiador: la altura de la refrigeración por aire frente al límite de la caja, o el tamaño de radiador que admite.',
      'Capacidad térmica: debe cubrir el TDP de tu procesador con margen si buscas silencio.',
      'Memoria RAM: las torres grandes pueden invadir las ranuras; la altura de tus módulos importa.',
    ],
    featured: ['noctua-nh-d15-chromax-black', 'noctua-nh-u12s-redux'],
    faqs: [
      ['¿Aire o líquida?', 'Por aire es más simple, duradero y suele bastar incluso en gamas altas con una buena doble torre. La líquida de 280/360 mm da ventaja con procesadores de mucho consumo y en cajas estrechas.'],
      ['¿Qué refrigeración necesita un Ryzen X3D?', 'Su consumo es moderado para su rendimiento: una torre de aire de gama media o una líquida de 240 mm lo mantienen fresco y silencioso.'],
      ['¿Cómo sé si la refrigeración cabe en mi caja y no choca con la RAM?', 'Compara su altura con el límite de la caja y revisa si la torre invade las ranuras de memoria frente a la altura de tus módulos. El configurador avisa de los conflictos conocidos.'],
      ['¿Importa el socket si ya tengo una refrigeración antigua?', 'Sí: cada socket tiene su anclaje. Muchas marcas ofrecen kits de actualización para sockets nuevos; la ficha indica los sockets incluidos de serie.'],
    ],
  },
};

function editorialHtml(type) {
  const ed = categoryEditorial[type];
  if (!ed) return '';
  // Cada categoría con guía «mejor X calidad precio» enlaza a la suya; las
  // demás enlazan al índice de guías, cuyo contenido ya no es solo
  // presupuesto. Los benchmarks solo se enlazan donde aplican (CPU/GPU).
  const valueGuide = valueGuideForType(type);
  const benchmarks = type === 'cpu'
    ? ', además de consultar los <a href="/#gaming-cpu">benchmarks de gaming</a> documentados'
    : type === 'gpu'
      ? ', además de consultar los <a href="/#gaming">benchmarks de gaming</a> documentados'
      : '';
  const valueGuideLink = valueGuide
    ? ` Si buscas equilibrar gasto y rendimiento, mira la guía <a href="${guidePath(valueGuide)}">«${esc(valueGuide.heading)}»</a>.`
    : type === 'ssd'
      ? ` Si montas desde cero, las <a href="/guias/">guías por presupuesto</a> ya incluyen un SSD en cada montaje, y la guía <a href="${guidePath(howToGuides[0])}">«${esc(howToGuides[0].heading)}»</a> ordena el montaje completo.`
      : '';
  // La guía por resolución solo se enlaza desde procesador y gráfica, las
  // dos piezas que deciden el rendimiento a 1440p.
  const resolutionGuide = (type === 'cpu' || type === 'gpu') ? resolutionGuides[0] : null;
  const resolutionGuideLink = resolutionGuide
    ? ` Si tu monitor es 1440p, mira la guía <a href="${guidePath(resolutionGuide)}">«${esc(resolutionGuide.heading)}»</a> con montajes por nivel.`
    : '';
  // La guía por uso (streaming) también depende de procesador y gráfica:
  // codificador por hardware y margen de CPU para emitir mientras juegas.
  const usageGuide = (type === 'cpu' || type === 'gpu') ? usageGuides[0] : null;
  const usageGuideLink = usageGuide
    ? ` Si vas a emitir en directo mientras juegas, mira la guía <a href="${guidePath(usageGuide)}">«${esc(usageGuide.heading)}»</a>.`
    : '';
  // La guía de ruido se enlaza desde las categorías que lo deciden:
  // disipador, caja, fuente y gráfica (TDP y tamaño de su disipador).
  const quietGuide = ['cooler', 'case', 'psu', 'gpu'].includes(type)
    ? usageGuides.find((guide) => guide.slug === 'pc-gaming-silencioso')
    : null;
  const quietGuideLink = quietGuide
    ? ` Si el ruido te importa, mira la guía <a href="${guidePath(quietGuide)}">«${esc(quietGuide.heading)}»</a>, con criterios y montajes razonados sin cifras de ruido inventadas.`
    : '';
  return `
      <section class="static-editorial">
${ed.intro.map((text) => `        <p>${esc(text)}</p>`).join('\n')}
        <h2 id="que-mirar">Qué mirar al elegir ${esc(categorySingularByType[type] ?? pluralByType.get(type).toLowerCase())}</h2>
        <ul>
${ed.criteria.map((text) => `          <li>${esc(text)}</li>`).join('\n')}
        </ul>
        <p>En el <a href="/#real-builder">configurador de PiezaClave</a> puedes montar el equipo completo y comprobar la compatibilidad entre piezas antes de comprar${benchmarks}.${valueGuideLink}${resolutionGuideLink}${usageGuideLink}${quietGuideLink} Si partes de un presupuesto, mira las <a href="/guias/">guías de montaje por presupuesto, resolución, uso y calidad precio</a>.${type === 'gpu' ? ' Y si dudas entre dos chips rivales, mira las <a href="/comparativas/">comparativas con benchmarks documentados</a>.' : ''}</p>
      </section>
      <section class="static-editorial static-faq">
        <h2 id="preguntas-frecuentes">Preguntas frecuentes</h2>
${ed.faqs.map(([q, a]) => `        <h3>${esc(q)}</h3>\n        <p>${esc(a)}</p>`).join('\n')}
      </section>`;
}

// FAQPage solo donde la FAQ es visible con el mismo texto (categorías y
// guías). Google ya no muestra el resultado enriquecido de FAQ, pero el
// marcado sigue siendo válido y describe el contenido real de la página.
function faqLd(type) {
  const ed = categoryEditorial[type];
  if (!ed) return null;
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: ed.faqs.map(([q, a]) => ({
      '@type': 'Question',
      name: q,
      acceptedAnswer: {'@type': 'Answer', text: a},
    })),
  };
}

// Piezas ya recomendadas en las guías y los ejemplos, con el motivo por el que
// están ahí. Alimentan las buenas opciones de cada categoría.
function curatedParts(type) {
  const list = [];
  const guide = valueGuideForType(type);
  if (guide) for (const [id, tier] of guide.picks) list.push([id, tier]);
  for (const {name, build} of exampleBuilds) list.push([build[type], `En nuestro PC «${name}»`]);
  for (const {budget, parts} of budgetGuides) for (const [id] of parts) list.push([id, 'En nuestro PC de ' + budget]);
  return list;
}

// Oferta que se enseña de una pieza: la de menor total con envío; si ninguna lo
// confirma, la primera sin él. Los importes nuevos de la web son con envío.
function bestOfferOf(part, prices, now) {
  const rows = prices === publishedPrices ? pricesByProduct.get(part.id) ?? [] : prices.filter((row) => row?.productId === part.id);
  if (!rows.length) return null;
  const {ranked, unranked} = pricesFor(part, rows, now);
  return ranked[0] ?? unranked[0] ?? null;
}
const offerCents = (offer) => offer.total ?? offer.priceCents;

// Hasta 24 a la vez: static-page.js filtra por precio y enseña más.
export const categoryPageSize = 24;
function shopCardHtml({part, offer, label, facts, name, band}, prices, now) {
  const rows = prices === publishedPrices ? pricesByProduct.get(part.id) ?? [] : prices;
  const shipping = offer.total === null ? 'más envío' : 'con envío';
  return `          <li data-band="${band}"${label ? ' data-pick' : ' hidden'}>${guidePhotoHtml(part, rows, now, 'category')}<span class="guide-role">${esc(label ?? '')}</span><a class="guide-name" href="${partPath(part)}">${esc(name)}<small>${esc(facts)}</small></a><a class="guide-price" href="${esc(offer.url)}" target="_blank" rel="${offer.affiliate === true ? 'sponsored ' : ''}noopener noreferrer" ${guideStoreAttrs(part, offer.merchantId, offer.total, 'category')} aria-label="${esc(`${priceAmount(offerCents(offer))} ${shipping} en ${offer.merchant}: ${name}${offer.affiliate === true ? ', enlace de afiliado' : ''} (abre otra pestaña)`)}"><strong>${priceEur(offerCents(offer))}</strong> <span>${shipping} en ${esc(offer.merchant)}</span></a></li>`;
}
function categoryShopHtml(type, parts, duplicated, {prices, now}) {
  const offers = parts.map((part) => ({part, offer: bestOfferOf(part, prices, now)}))
    .filter(({offer}) => offer).map((item) => ({...item, cents: offerCents(item.offer)}));
  if (!offers.length) return '';
  const picks = new Map(categoryPicks(type, offers, curatedParts(type)).map((item) => [item.part.id, item]));
  const items = offers.sort((a, b) => a.cents - b.cents || a.part.id.localeCompare(b.part.id)).map((item) => {
    const {part} = item;
    const name = partDisplayName(part, duplicated.has(part.id));
    return {facts: partFacts(part), ...item, ...picks.get(part.id), name, band: bandOf(type, item.cents)};
  });
  const chips = priceBands(type).map((text, band) => [String(band), text, items.filter((item) => item.band === band).length]);
  const chip = (value, text, count, pressed = false) =>
    `<button type="button" class="real-quick-sort-option" data-show="${value}" aria-pressed="${pressed}">${esc(text)}${count ? ` <small>${count}</small>` : ''}</button>`;
  return `      <section class="guide-build shop" id="ofertas" data-page="${categoryPageSize}">
        <h2>Buenas opciones para cada presupuesto</h2>
        <div class="real-quick-sort" role="group" aria-label="Filtrar por precio">${[
    picks.size ? chip('pick', 'Recomendadas', 0, true) : '',
    ...chips.filter(([, , count]) => count).map((args) => chip(...args)),
    chip('all', 'Todas', items.length),
  ].join('')}</div>
        <p class="visually-hidden" role="status" id="shop-status"></p>
        <ul class="guide-parts">
${items.map((item) => shopCardHtml(item, prices, now)).join('\n')}
        </ul>
        <button type="button" class="button muted shop-more" id="shop-more" hidden>Ver más</button>
        <p class="part-note">Precio total con envío a la península, consultado el ${priceDayText(Math.max(...items.map(({offer}) => offer.at)))}. Puede cambiar en la tienda. Los enlaces a tiendas pueden ser de afiliado.</p>
      </section>
`;
}

export function categoryPage(type, parts, version, {prices = publishedPrices, now = Date.now()} = {}) {
  const plural = pluralByType.get(type);
  const path = categoryPath(type);
  const title = categoryEditorial[type]?.title ?? `${plural} — catálogo verificado | PiezaClave`;
  const description = metaDescription(categoryEditorial[type]?.meta
    ?? `${parts.length} ${plural.toLowerCase()} con especificaciones verificadas contra la ficha oficial del fabricante. Compara modelos y monta tu PC en PiezaClave.`);
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    '@id': site + path,
    name: categoryH1ByType[type] ?? plural,
    description,
    url: site + path,
    inLanguage: 'es-ES',
    isPartOf: {'@id': websiteId},
  };
  const duplicated = duplicatedTitleIds(parts);
  const shopHtml = categoryShopHtml(type, parts, duplicated, {prices, now});
  const byBrand = new Map();
  for (const part of parts) {
    if (!byBrand.has(part.brand)) byBrand.set(part.brand, []);
    byBrand.get(part.brand).push(part);
  }
  const brands = [...byBrand.keys()].sort((a, b) => a.localeCompare(b, 'es'));
  const sections = brands.map((brand) => {
    const items = byBrand.get(brand)
      .sort((a, b) => a.model.localeCompare(b.model, 'es'))
      .map((part) => `<li><a href="${partPath(part)}">${esc(partDisplayName(part, duplicated.has(part.id)))}</a></li>`)
      .join('\n          ');
    return `      <section class="static-brand">
        <h3>${esc(brand)}</h3>
        <ul class="static-list">
          ${items}
        </ul>
      </section>`;
  }).join('\n');
  return head({title, description, path, jsonLd: [jsonLd, breadcrumbLd([['Inicio', '/'], [plural, path]]), faqLd(type)].filter(Boolean), version, pageContext: {page_type: 'category', part_type: type}}) + `    <main class="static-page" id="contenido" tabindex="-1">
      ${breadcrumbHtml([['Inicio', '/'], [plural]])}
      <h1>${esc(categoryH1ByType[type] ?? plural)}</h1>
      <p class="static-summary">${parts.length.toLocaleString('es-ES', {useGrouping: 'always'})} modelos con sus datos comprobados en la web del fabricante. También puedes <a href="/#catalogo-real">compararlos en el catálogo</a>.</p>
      <p class="static-summary">${valueGuideForType(type) ? `<a href="${guidePath(valueGuideForType(type))}">Guía calidad precio</a> · ` : ''}<a href="#que-mirar">Qué mirar al elegir</a> · <a href="#preguntas-frecuentes">Preguntas frecuentes</a> · <a href="#todos-los-modelos">Todos los modelos</a></p>
${shopHtml}${editorialHtml(type)}
      <h2 class="static-all" id="todos-los-modelos">Todos los modelos por marca</h2>
${sections}
    </main>
` + foot(version);
}

// Guías de montaje por presupuesto: intención de búsqueda real («pc gaming
// 1000 euros») que el catálogo por piezas no cubre. Solo componentes reales
// del catálogo, enlazados a su ficha; el presupuesto es orientativo (los
// los precios de tienda cambian).
export const budgetGuides = [
  {
    slug: 'pc-gaming-800-euros',
    budget: '800 €',
    title: 'PC gaming por 800 € para 1080p: 8 piezas | PiezaClave',
    summary: 'Para 1080p con ajustes contenidos: Ryzen 5 5500, Arc A380 6 GB, 16 GB DDR4 y SSD NVMe de 500 GB; solo la torre, sin monitor ni periféricos',
    meta: 'Montaje orientativo de 8 piezas por unos 800 € para 1080p: Ryzen 5 5500, Arc A380 6 GB, 16 GB DDR4 y SSD de 500 GB. Solo la torre.',
    intro: [
      'Con unos 800 € de presupuesto orientativo se monta hoy un PC gaming de entrada para 1080p con ajustes medios o altos y reescalado. A los precios observados, la tarjeta gráfica, la placa y la caja se eligen con oferta vigente en las tiendas para que el total no se dispare.',
      'La propuesta usa AM4 con DDR4, un procesador de seis núcleos y una Arc A380 de 6 GB sin alimentación auxiliar. Suma ocho piezas con precio observado y el total se calcula mezclando tiendas, con un envío por tienda y su fecha de observación. Los precios cambian a diario: el presupuesto es una referencia para repartir el gasto.',
    ],
    parts: [
      ['ryzen-5500', 'Procesador', 'Seis núcleos y doce hilos Zen 3 en AM4, suficiente para acompañar a una gráfica de entrada a 1080p.'],
      ['asus-prime-a520m-k', 'Placa base', 'A520 micro-ATX con DDR4, una ranura M.2 y cuatro puertos SATA; sin WiFi integrado y con la ranura PCIe y M.2 limitadas a PCIe 3.0.'],
      ['silicon-power-xpower-zenith-16-3200', 'Memoria RAM', '16 GB DDR4-3200 en dos módulos de 8 GB con perfil XMP y 38,5 mm de altura.'],
      ['sparkle-arc-a380-elf', 'Tarjeta gráfica', 'Arc A380 de 6 GB, 152,6 mm y sin alimentación auxiliar; para 1080p con XeSS y ajustes contenidos.'],
      ['kingston-nv3-500gb', 'Almacenamiento', 'SSD NVMe Gen4 de 500 GB para sistema y juegos; la alternativa de 1 TB evita desinstalar.'],
      ['mars-gaming-mpb550si-black', 'Fuente de alimentación', '550 W 80 PLUS Bronze no modular, con un terminal PCIe 6+2; suficiente para esta gráfica y futuras GPU de gama media.'],
      ['deepcool-cc360-argb-white', 'Caja', 'Torre micro-ATX con tres ventiladores ARGB de 120 mm incluidos, GPU hasta 320 mm, disipador hasta 165 mm y fuente ATX hasta 160 mm.'],
      ['coolermaster-hyper-212-black', 'Refrigeración', 'Torre de 152 mm con ventilador de 120 mm, compatible con AM4 y suficiente para un procesador de 65 W.'],
    ],
    alternatives: {
      'ryzen-5500': ['ryzen-5600', 'Zen 3 de seis núcleos y doce hilos en el mismo socket AM4; sube el rendimiento por núcleo y el precio.'],
      'asus-prime-a520m-k': ['asus-tuf-b550m-plus-wifi-ii', 'B550 micro-ATX con WiFi 6, dos ranuras M.2 y VRM reforzado para procesadores de más consumo; permite PCIe 4.0 con un procesador compatible.'],
      'silicon-power-xpower-zenith-16-3200': ['kingston-fury-32-3200', '32 GB DDR4-3200 en dos módulos de 16 GB y 34 mm de altura: más margen para multitarea.'],
      'sparkle-arc-a380-elf': ['gigabyte-rx7600-gaming-oc-8g', 'RX 7600 de 8 GB y 282 mm con un PCIe de 8 pines: más rendimiento a 1080p; comprueba que cabe en la caja.'],
      'kingston-nv3-500gb': ['kingston-nv3-1tb', 'La misma NVMe Gen4 en 1 TB para biblioteca de juegos y grabaciones.'],
      'mars-gaming-mpb550si-black': ['corsair-cx550-eu', '550 W 80 PLUS Bronze no modular con dos conectores PCIe 6+2 en un cable.'],
      'deepcool-cc360-argb-white': ['montech-x2-plus-black', 'Torre ATX y micro-ATX con tres ventiladores incluidos, GPU hasta 305 mm y fuente hasta 160 mm. Su USB-C frontal queda sin servicio: la placa no tiene ese conector.'],
      'coolermaster-hyper-212-black': ['deepcool-ag400-g2', 'Torre de 152 mm con cuatro heatpipes y ventilador de 120 mm; mismo espacio libre.'],
    },
    benchmarkCampaign: 'cb-pubg-2024-04-23',
    benchmarkResolution: '1080p',
    benchmarkGpu: 'Arc A380',
    benchmarks: [
      ['PUBG: Battlegrounds', 'Ultra · DX11 mejorado'],
      ['PUBG: Battlegrounds', 'Medio'],
    ],
    faqs: [
      ['¿Se puede jugar a 1080p con un PC de 800 €?', 'Sí, con ajustes medios en los títulos más exigentes y altos en juegos ligeros o con reescalado. La Arc A380 de 6 GB es una gráfica de entrada: si quieres más margen, la alternativa RX 7600 o la guía de 1.000 € dan el salto.'],
      ['¿Cómo se calcula el total de la guía?', 'Se elige para cada pieza la oferta más barata vigente entre PCBox, Beep, Neobyte y MediaMarkt y se suma un envío por tienda, no por pieza. El total y la fecha de observación salen de los feeds autorizados; si una pieza no tiene oferta vigente, se indica y no se inventa un importe.'],
      ['¿Por qué AM4 y DDR4 y no AM5?', 'A los precios observados, AM4 con DDR4 deja más presupuesto para la tarjeta gráfica que una plataforma AM5 con DDR5. Si prevés actualizar el procesador en pocos años, valora las guías de 1.000 € o 1.500 €.'],
      ['¿Qué mejoro primero si amplío el presupuesto en un PC de 800 €?', 'La gráfica y el SSD: subir a 1 TB evita desinstalar juegos y el siguiente escalón de gráfica es lo que más FPS aporta a 1080p. La guía de 1.000 € muestra ese salto ya montado. El presupuesto es solo la torre, sin monitor ni periféricos.']
    ],
  },
  {
    slug: 'pc-gaming-1000-euros',
    budget: '1.000 €',
    title: 'PC gaming por 1.000 € para 1080p: 8 piezas | PiezaClave',
    summary: 'Para 1080p con ajustes altos: Ryzen 5 5500, RX 7600 8 GB, 16 GB DDR4 y SSD NVMe de 500 GB; solo la torre, sin monitor ni periféricos',
    meta: 'Montaje orientativo de 8 piezas por unos 1.000 € para 1080p: Ryzen 5 5500, RX 7600 8 GB, 16 GB DDR4 y SSD de 500 GB. Solo la torre.',
    intro: [
      'En torno a 1.000 € se puede montar un equipo gaming con una tarjeta dedicada de gama media de entrada para 1080p con ajustes altos y 1440p con reescalado. A los precios observados hoy, la clave está en combinar una plataforma AM4 con DDR4 y una buena gráfica sin pagar de más por placa o caja.',
      'El montaje suma seis núcleos, 16 GB de memoria en doble canal, SSD NVMe y una RX 7600 de 8 GB; el total mezcla tiendas con un envío por tienda y se muestra con su fecha de observación. Como siempre, los precios cambian: el presupuesto es orientativo.',
    ],
    parts: [
      ['ryzen-5500', 'Procesador', 'Seis núcleos y doce hilos Zen 3 en AM4; acompaña a la RX 7600 a 1080p sin encarecer el conjunto.'],
      ['asus-prime-a520m-k', 'Placa base', 'A520 micro-ATX con DDR4, una ranura M.2 y cuatro SATA; sin WiFi integrado y con la gráfica y la ranura M.2 limitadas a PCIe 3.0.'],
      ['silicon-power-xpower-zenith-16-3200', 'Memoria RAM', '16 GB DDR4-3200 en dos módulos de 8 GB con XMP 2.0 y 38,5 mm de altura.'],
      ['gigabyte-rx7600-gaming-oc-8g', 'Tarjeta gráfica', 'RX 7600 de 8 GB, 282 mm y un PCIe de 8 pines; pensada para 1080p con ajustes altos y 1440p con FSR.'],
      ['kingston-nv3-500gb', 'Almacenamiento', 'SSD NVMe Gen4 de 500 GB; la alternativa de 1 TB da más sitio para juegos.'],
      ['mars-gaming-mpb550si-black', 'Fuente de alimentación', '550 W 80 PLUS Bronze no modular con un terminal PCIe 6+2; cubre la recomendación de la RX 7600.'],
      ['deepcool-cc360-argb-white', 'Caja', 'Caja micro-ATX con tres ventiladores ARGB de 120 mm, GPU hasta 320 mm y fuente ATX hasta 160 mm.'],
      ['coolermaster-hyper-212-black', 'Refrigeración', 'Torre de 152 mm con ventilador de 120 mm para el procesador de 65 W.'],
    ],
    alternatives: {
      'ryzen-5500': ['ryzen-5600', 'Seis núcleos Zen 3 en AM4 con más rendimiento por núcleo para acompañar a la gráfica.'],
      'asus-prime-a520m-k': ['asus-tuf-b550m-plus-wifi-ii', 'B550 micro-ATX con WiFi 6, dos ranuras M.2 y VRM reforzado; permite PCIe 4.0 con un procesador compatible.'],
      'silicon-power-xpower-zenith-16-3200': ['kingston-fury-32-3200', '32 GB DDR4-3200 en dos módulos de 16 GB: más margen para navegador, Discord y juegos a la vez.'],
      'gigabyte-rx7600-gaming-oc-8g': ['zotac-5060-twin-edge-oc', 'RTX 5060 de 8 GB con DLSS, 220,5 mm y 550 W recomendados; más rendimiento y otra tecnología de reescalado.'],
      'kingston-nv3-500gb': ['kingston-nv3-1tb', 'La misma NVMe Gen4 en 1 TB para biblioteca de juegos y grabaciones.'],
      'mars-gaming-mpb550si-black': ['gigabyte-p650g-pg5', '650 W 80 PLUS Gold ATX 3.1 con conector de 16 pines y un cable PCIe 6+2 (dos terminales).'],
      'deepcool-cc360-argb-white': ['montech-x2-plus-black', 'Torre ATX y micro-ATX con tres ventiladores incluidos, GPU hasta 305 mm y fuente hasta 160 mm. Su USB-C frontal queda sin servicio: la placa no tiene ese conector.'],
      'coolermaster-hyper-212-black': ['deepcool-ag400-g2', 'Torre de 152 mm con cuatro heatpipes y ventilador de 120 mm; mismo espacio libre.'],
    },
    benchmarkCampaign: 'cb-rtx5060-2025-06-02',
    benchmarkResolution: '1080p',
    benchmarkGpu: 'RX 7600',
    benchmarks: [
      ['Call of Duty: Black Ops 6', 'Extremo · teselación completa · DLSS/FSR Calidad'],
      ['Kingdom Come: Deliverance II', 'Ultra · DLSS/FSR Calidad'],
    ],
    faqs: [
      ['¿RX 7600 o RTX 5060 en este presupuesto?', 'La RTX 5060 aporta DLSS y suele rendir algo más, pero a los precios observados sube el total por encima de esta guía; la RX 7600 de 8 GB mantiene el montaje cerca de 1.000 €. Compara ambas fichas y el precio del día.'],
      ['¿Por qué AM4 y DDR4 y no AM5?', 'A los precios observados hoy, AM4 con DDR4 deja más margen para la tarjeta gráfica que AM5 con DDR5. La placa A520 de esta guía limita la gráfica y la ranura M.2 a PCIe 3.0; si necesitas PCIe 4.0, valora un Ryzen 5 5600 junto a la alternativa B550M WiFi II. Compara el conjunto completo en el configurador antes de decidir.'],
      ['¿Cómo se calcula el total de la guía?', 'Se elige para cada pieza la oferta más barata vigente entre PCBox, Beep, Neobyte y MediaMarkt y se suma un envío por tienda, no por pieza. El total y la fecha de observación salen de los feeds autorizados; si una pieza no tiene oferta vigente, se indica y no se inventa un importe.'],
      ['¿Qué mejoro primero si amplío el presupuesto en un PC de 1.000 €?', 'La gráfica o el SSD: pasar a 1 TB evita desinstalar juegos y el siguiente escalón de gráfica es lo que más FPS aporta. Si tu monitor es 1440p, la guía de 1.500 € muestra ese salto ya montado. El presupuesto es solo la torre, sin monitor ni periféricos.']
    ],
  },
  {
    slug: 'pc-gaming-1500-euros',
    budget: '1.500 €',
    title: 'PC gaming por 1.500 € para 1440p: 8 piezas | PiezaClave',
    summary: 'Para 1440p: Ryzen 5 5600, RX 9060 XT 16 GB, 16 GB DDR4 y SSD NVMe de 1 TB; solo la torre, sin monitor ni periféricos',
    meta: 'Montaje orientativo de 8 piezas por unos 1.500 € para 1440p: Ryzen 5 5600, RX 9060 XT 16 GB, 16 GB DDR4 y SSD de 1 TB. Solo la torre.',
    intro: [
      'Con unos 1.500 € se entra en un equipo gaming para 1440p con ajustes altos y margen de VRAM: a los precios observados, la RX 9060 XT de 16 GB concentra la mayor parte del presupuesto y el resto se elige para acompañarla sin cuellos de botella.',
      'La propuesta usa Ryzen 5 5600 en AM4, 16 GB DDR4 y un SSD NVMe de 1 TB; el total se calcula mezclando tiendas, con un envío por tienda y su fecha de observación. Los precios de tienda cambian a diario: el presupuesto es orientativo.',
    ],
    parts: [
      ['ryzen-5600', 'Procesador', 'Seis núcleos y doce hilos Zen 3 en AM4, con 65 W de TDP y rendimiento suficiente para acompañar a una gráfica de 1440p.'],
      ['asus-prime-a520m-k', 'Placa base', 'A520 micro-ATX con DDR4, una ranura M.2 NVMe y cuatro SATA; sin WiFi integrado y con la gráfica y la ranura M.2 limitadas a PCIe 3.0.'],
      ['silicon-power-xpower-zenith-16-3200', 'Memoria RAM', '16 GB DDR4-3200 en dos módulos de 8 GB con XMP 2.0 y 38,5 mm de altura.'],
      ['gigabyte-rx9060xt-gaming-oc', 'Tarjeta gráfica', 'RX 9060 XT de 16 GB, 281 mm y un PCIe de 8 pines; pensada para 1440p con ajustes altos y FSR.'],
      ['lexar-nm610-pro-1tb', 'Almacenamiento', 'SSD NVMe de 1 TB en PCIe 3.0, el máximo que admite la ranura M.2 de esta placa.'],
      ['gigabyte-p650g-pg5', 'Fuente de alimentación', '650 W 80 PLUS Gold ATX 3.1, con conector de 16 pines y un cable PCIe 6+2 (dos terminales).'],
      ['deepcool-cc360-argb-white', 'Caja', 'Caja micro-ATX con tres ventiladores ARGB, GPU hasta 320 mm y fuente ATX hasta 160 mm.'],
      ['deepcool-ag400-g2', 'Refrigeración', 'Torre de 152 mm con cuatro heatpipes y ventilador de 120 mm para el procesador de 65 W.'],
    ],
    alternatives: {
      'ryzen-5600': ['ryzen-5700x', 'Ocho núcleos y dieciséis hilos Zen 3 en AM4; más margen para edición o multitarea.'],
      'asus-prime-a520m-k': ['asus-tuf-b550m-plus-wifi-ii', 'B550 micro-ATX con WiFi 6, dos ranuras M.2 y VRM reforzado; permite PCIe 4.0 con un procesador compatible.'],
      'silicon-power-xpower-zenith-16-3200': ['kingston-fury-32-3200', '32 GB DDR4-3200 en dos módulos de 16 GB: más margen para multitarea.'],
      'gigabyte-rx9060xt-gaming-oc': ['asus-dual-5060ti-o16g', 'RTX 5060 Ti de 16 GB con DLSS; alternativa NVIDIA con la misma VRAM y 550 W recomendados.'],
      'lexar-nm610-pro-1tb': ['kingston-nv3-1tb', 'NVMe Gen4 de 1 TB; en esta placa va a PCIe 3.0, pero lo aprovechas si cambias a una con PCIe 4.0.'],
      'gigabyte-p650g-pg5': ['fsp-vita-gd-750w', '750 W 80 PLUS Gold ATX 3.1 con conector 12V-2x6 y cuatro terminales PCIe 6+2; más margen.'],
      'deepcool-cc360-argb-white': ['montech-x2-plus-black', 'Torre ATX y micro-ATX con tres ventiladores incluidos, GPU hasta 305 mm y fuente hasta 160 mm. Su USB-C frontal queda sin servicio: la placa no tiene ese conector.'],
      'deepcool-ag400-g2': ['bequiet-pure-rock-3-black', 'Torre de 154 mm con ventilador de 120 mm; un paso más de refrigeración.'],
    },
    benchmarkCampaign: 'cb-parcours-2026',
    benchmarkResolution: '1440p',
    benchmarkGpu: 'RX 9060 XT 16 GB',
    benchmarks: [
      ['Cyberpunk 2077', 'Ultra · DLSS 4.0 Calidad/FSR 4.1 Calidad/FSR 3.1 Calidad/XeSS Ultra Calidad'],
      ['Alan Wake 2', 'Detalles máximos · DLSS 4.0 Calidad/FSR 2 Calidad'],
    ],
    faqs: [
      ['¿Para qué resolución es este montaje?', 'Está pensado para 1440p con ajustes altos y FSR cuando haga falta; a 1080p va muy sobrado y para 4K conviene bajar ajustes o subir de gama.'],
      ['¿RX 9060 XT 16 GB o RTX 5060 Ti 16 GB?', 'Ambas llevan 16 GB: la AMD da FSR abierto y la NVIDIA aporta DLSS y trazado de rayos. A los precios observados la RX 9060 XT cuesta algo menos; revisa benchmarks de tus juegos y el precio del día.'],
      ['¿La placa A520 limita a PCIe 3.0?', 'Sí: la A520 de este montaje limita la gráfica y la ranura M.2 a PCIe 3.0, aunque el Ryzen 5 5600 admite PCIe 4.0. En juegos la diferencia suele ser pequeña, pero si quieres PCIe 4.0 la alternativa B550M WiFi II lo cubre.'],
      ['¿Cómo se calcula el total de la guía?', 'Se elige para cada pieza la oferta más barata vigente entre PCBox, Beep, Neobyte y MediaMarkt y se suma un envío por tienda, no por pieza. El total y la fecha de observación salen de los feeds autorizados; si una pieza no tiene oferta vigente, se indica y no se inventa un importe.'],
      ['¿Merece la pena pasar de 16 a 32 GB en este montaje de 1.500 €?', 'Si juegas con navegador, Discord y capturas abiertas, 32 GB dan margen y evitan tirar de disco; si el presupuesto aprieta, la gráfica manda más a 1440p. El presupuesto es solo la torre, sin monitor ni periféricos.']
    ],
  },
  {
    slug: 'pc-gaming-2000-euros',
    budget: '2.000 €',
    title: 'PC gaming por 2.000 € para 1440p: 8 piezas | PiezaClave',
    summary: 'Para 1440p con margen: Ryzen 7 5800X, RTX 5070 12 GB, 32 GB DDR4 y SSD NVMe de 1 TB; solo la torre, sin monitor ni periféricos',
    meta: 'Montaje orientativo de 8 piezas por unos 2.000 € para 1440p: Ryzen 7 5800X, RTX 5070 12 GB, 32 GB DDR4 y SSD de 1 TB. Solo la torre.',
    intro: [
      'Con unos 2.000 € se monta un PC gaming de gama alta para 1440p con tasas elevadas y para 4K con DLSS. A los precios observados, una RTX 5070 de 12 GB concentra la inversión y deja presupuesto para 32 GB de RAM, un SSD de 1 TB y una fuente ATX 3.1.',
      'El montaje usa AM4 con Ryzen 7 5800X y DDR4, una plataforma madura que ahorra frente a AM5 y DDR5 a los precios de hoy. El total se calcula mezclando tiendas con un envío por tienda y su fecha de observación; los precios cambian a diario.',
    ],
    parts: [
      ['ryzen-5800x', 'Procesador', 'Ocho núcleos y dieciséis hilos Zen 3 en AM4 con 105 W de TDP; margen para jugar y multitarea.'],
      ['asrock-b550-phantom-gaming-4', 'Placa base', 'B550 ATX con dos ranuras M.2 NVMe, seis SATA y cuatro ranuras DDR4; sin WiFi integrado.'],
      ['kingston-fury-32-3200', 'Memoria RAM', '32 GB DDR4-3200 en dos módulos de 16 GB con perfil XMP 2.0 y 34 mm de altura.'],
      ['inno3d-5070-twin-x2', 'Tarjeta gráfica', 'RTX 5070 de 12 GB, 250 mm y conector de 16 pines; DLSS y buen rendimiento a 1440p y 4K con reescalado.'],
      ['kingston-nv3-1tb', 'Almacenamiento', 'SSD NVMe Gen4 de 1 TB para sistema, juegos y grabaciones.'],
      ['fsp-vita-gd-750w', 'Fuente de alimentación', '750 W 80 PLUS Gold ATX 3.1 con conector 12V-2x6 y cuatro terminales PCIe 6+2; cubre la recomendación de la RTX 5070.'],
      ['montech-x2-plus-black', 'Caja', 'Torre ATX con tres ventiladores incluidos, GPU hasta 305 mm, disipador hasta 160 mm y fuente hasta 160 mm. Su USB-C frontal queda sin servicio: la placa no tiene ese conector.'],
      ['bequiet-pure-rock-3-black', 'Refrigeración', 'Torre de 154 mm con ventilador de 120 mm; suficiente para un procesador de 105 W.'],
    ],
    alternatives: {
      'ryzen-5800x': ['ryzen-5700x', 'Ocho núcleos y dieciséis hilos Zen 3 con 65 W de TDP y precio algo menor; más fácil de refrigerar.'],
      'asrock-b550-phantom-gaming-4': ['asus-prime-b550-plus', 'B550 ATX con seis SATA y dos ranuras M.2; sin WiFi integrado.'],
      'kingston-fury-32-3200': ['gskill-aegis-32-3200', '32 GB DDR4-3200 en dos módulos de 16 GB con 31,2 mm de altura y XMP 2.0.'],
      'inno3d-5070-twin-x2': ['gigabyte-rx9070-gaming-oc', 'RX 9070 de 16 GB con FSR y dos conectores PCIe de 8 pines; más VRAM y recomendación de 750 W.'],
      'kingston-nv3-1tb': ['msi-spatium-m450-1tb', 'NVMe Gen4 de 1 TB alternativo; compara el precio del día.'],
      'fsp-vita-gd-750w': ['gigabyte-ud750gm-pg5-v2', '750 W 80 PLUS Gold modular ATX 3.1 con 12V-2x6 y cuatro terminales PCIe 6+2 en dos cables.'],
      'montech-x2-plus-black': ['bequiet-pure-base-501-black', 'Torre con GPU hasta 368 mm, disipador hasta 178 mm y fuente hasta 200 mm; más margen para ampliar. Su USB-C frontal queda sin servicio: la placa no tiene ese conector.'],
      'bequiet-pure-rock-3-black': ['thermalright-peerless-assassin-120-se-argb', 'Doble torre de 155 mm y seis tubos con dos ventiladores ARGB; comprueba la holgura sobre la RAM.'],
    },
    benchmarkCampaign: 'cb-parcours-2026',
    benchmarkResolution: '1440p',
    benchmarkGpu: 'RTX 5070',
    benchmarks: [
      ['Cyberpunk 2077', 'Ultra · DLSS 4.0 Calidad/FSR 4.1 Calidad/FSR 3.1 Calidad/XeSS Ultra Calidad'],
      ['Alan Wake 2', 'Detalles máximos · DLSS 4.0 Calidad/FSR 2 Calidad'],
    ],
    faqs: [
      ['¿Para qué resolución es este montaje?', 'Está pensado para 1440p con ajustes altos y tasas elevadas, y para 4K con DLSS en muchos juegos. A 1080p va muy sobrado salvo que busques tasas extremas en esports.'],
      ['¿RTX 5070 o RX 9070?', 'La RTX 5070 destaca en DLSS y trazado de rayos; la RX 9070 ofrece 16 GB de VRAM y FSR. A los precios observados cuestan casi lo mismo: elige por tus juegos y resolución y revisa los benchmarks documentados.'],
      ['¿Por qué AM4 y DDR4 en un equipo de 2.000 €?', 'A los precios observados hoy, AM5 con DDR5 encarece mucho el conjunto; AM4 con 32 GB DDR4 libera presupuesto para la gráfica y el almacenamiento. Compara siempre el conjunto completo en el configurador.'],
      ['¿Cómo se calcula el total de la guía?', 'Se elige para cada pieza la oferta más barata vigente entre PCBox, Beep, Neobyte y MediaMarkt y se suma un envío por tienda, no por pieza. El total y la fecha de observación salen de los feeds autorizados; si una pieza no tiene oferta vigente, se indica y no se inventa un importe.'],
      ['¿Qué sacrifico con AM4 en un PC de 2.000 €?', 'Actualización futura: AM4 y DDR4 cierran la plataforma, así que el siguiente salto de procesador exigirá placa y memoria nuevas. A cambio, más presupuesto va a la gráfica, que es lo que manda a 1440p. El presupuesto es solo la torre, sin monitor ni periféricos.']
    ],
  },
  {
    slug: 'pc-gaming-2500-euros',
    budget: '2.500 €',
    title: 'PC gaming por 2.500 € para 1440p/4K: 8 piezas | PiezaClave',
    summary: 'Para 1440p a tasas altas y 4K con DLSS: Ryzen 7 5800X, RTX 5070 Ti 16 GB, 32 GB DDR4 y SSD de 1 TB; solo la torre',
    meta: 'Montaje orientativo de 8 piezas por unos 2.500 € para 1440p y 4K con DLSS: RTX 5070 Ti 16 GB, 32 GB DDR4 y SSD de 1 TB. Solo la torre.',
    intro: [
      'Con unos 2.500 € se monta un PC gaming de gama alta para 1440p a tasas muy altas y para 4K con DLSS. A los precios observados, la RTX 5070 Ti de 16 GB es la pieza principal y el resto del presupuesto se reparte en 32 GB de RAM, SSD de 1 TB y una caja amplia.',
      'El montaje mantiene AM4 con Ryzen 7 5800X y DDR4 para no restar presupuesto a la gráfica; el total se calcula mezclando tiendas, con un envío por tienda y su fecha de observación. Los precios de tienda cambian a diario: el presupuesto es orientativo.',
    ],
    parts: [
      ['ryzen-5800x', 'Procesador', 'Ocho núcleos y dieciséis hilos Zen 3 en AM4 con 105 W de TDP; margen para jugar y multitarea.'],
      ['asrock-b550-phantom-gaming-4', 'Placa base', 'B550 ATX con dos ranuras M.2 NVMe, seis SATA y cuatro ranuras DDR4; sin WiFi integrado.'],
      ['kingston-fury-32-3200', 'Memoria RAM', '32 GB DDR4-3200 en dos módulos de 16 GB con perfil XMP 2.0 y 34 mm de altura.'],
      ['pny-5070ti-triple-fan-oc', 'Tarjeta gráfica', 'RTX 5070 Ti de 16 GB, 299,5 mm y conector de 16 pines; para 1440p a tasas altas y 4K con DLSS.'],
      ['kingston-nv3-1tb', 'Almacenamiento', 'SSD NVMe Gen4 de 1 TB para sistema, juegos y grabaciones.'],
      ['fsp-vita-gd-750w', 'Fuente de alimentación', '750 W 80 PLUS Gold ATX 3.1 con conector 12V-2x6 y cuatro terminales PCIe 6+2; la recomendación de la RTX 5070 Ti.'],
      ['bequiet-pure-base-501-black', 'Caja', 'Torre con GPU hasta 368 mm, disipador hasta 178 mm y fuente hasta 200 mm; margen para una gráfica de 299,5 mm. Su USB-C frontal queda sin servicio: la placa no tiene ese conector.'],
      ['bequiet-pure-rock-3-black', 'Refrigeración', 'Torre de 154 mm con ventilador de 120 mm; suficiente para un procesador de 105 W.'],
    ],
    alternatives: {
      'ryzen-5800x': ['ryzen-5700x', 'Ocho núcleos y dieciséis hilos Zen 3 con 65 W de TDP y precio algo menor; más fácil de refrigerar.'],
      'asrock-b550-phantom-gaming-4': ['asus-prime-b550-plus', 'B550 ATX con seis SATA y dos ranuras M.2; sin WiFi integrado.'],
      'kingston-fury-32-3200': ['gskill-aegis-32-3200', '32 GB DDR4-3200 en dos módulos de 16 GB con 31,2 mm de altura y XMP 2.0.'],
      'pny-5070ti-triple-fan-oc': ['gigabyte-rx9070-gaming-oc', 'RX 9070 de 16 GB con FSR y dos conectores PCIe de 8 pines; alternativa más económica con recomendación de 750 W.'],
      'kingston-nv3-1tb': ['kingston-nv3-2tb', '2 TB NVMe Gen4 para una biblioteca amplia y grabaciones.'],
      'fsp-vita-gd-750w': ['gigabyte-ud750gm-pg5-v2', '750 W 80 PLUS Gold modular ATX 3.1 con 12V-2x6 y cuatro terminales PCIe 6+2 en dos cables.'],
      'bequiet-pure-base-501-black': ['montech-x2-plus-black', 'Torre ATX más compacta con tres ventiladores; comprueba que la GPU de 299,5 mm cabe en sus 305 mm. Su USB-C frontal queda sin servicio: la placa no tiene ese conector.'],
      'bequiet-pure-rock-3-black': ['thermalright-peerless-assassin-120-se-argb', 'Doble torre de 155 mm y seis tubos con dos ventiladores ARGB; comprueba la holgura sobre la RAM.'],
    },
    benchmarkCampaign: 'cb-parcours-2026',
    benchmarkResolution: '1440p',
    benchmarkGpu: 'RTX 5070 Ti',
    benchmarks: [
      ['Cyberpunk 2077', 'Ultra · DLSS 4.0 Calidad/FSR 4.1 Calidad/FSR 3.1 Calidad/XeSS Ultra Calidad'],
      ['Alan Wake 2', 'Detalles máximos · DLSS 4.0 Calidad/FSR 2 Calidad'],
    ],
    faqs: [
      ['¿Para qué resolución es este montaje?', 'Está pensado para 1440p con ajustes altos y tasas muy elevadas, y para 4K con ajustes altos usando DLSS en muchos juegos. A 1080p va sobrado salvo en esports a tasas extremas.'],
      ['¿RTX 5070 Ti o RX 9070 XT?', 'La RTX 5070 Ti aporta 16 GB, DLSS y mejor trazado de rayos; la RX 9070 XT ofrece rasterizado alto y FSR. A los precios observados, compara el precio del día y los benchmarks de tus juegos antes de elegir.'],
      ['¿Por qué no AM5 en este presupuesto?', 'A los precios observados hoy, la memoria DDR5 y las placas AM5 se llevan una parte grande del presupuesto; AM4 con 32 GB DDR4 permite destinar más a la RTX 5070 Ti. Compara el conjunto completo en el configurador.'],
      ['¿Cómo se calcula el total de la guía?', 'Se elige para cada pieza la oferta más barata vigente entre PCBox, Beep, Neobyte y MediaMarkt y se suma un envío por tienda, no por pieza. El total y la fecha de observación salen de los feeds autorizados; si una pieza no tiene oferta vigente, se indica y no se inventa un importe.'],
      ['¿Para quién no es este montaje de 2.500 €?', 'Para quien priorice actualizar procesador dentro de unos años sin cambiar placa y RAM: ahí compensa pagar la plataforma AM5 aunque la gráfica baje un escalón. Este montaje pone el dinero en la RTX 5070 Ti. El presupuesto es solo la torre, sin monitor ni periféricos.']
    ],
  },
];

export const guidePath = (guide) => '/guias/' + guide.slug + '/';

// Guías «mejor X calidad precio»: intención de búsqueda que ni el catálogo
// por piezas ni las guías por presupuesto cubren. «Calidad precio» se
// justifica por gama, especificaciones verificadas y uso recomendado, no
// por un precio del día: los precios de tienda de cada ficha pueden cambiar,
// y cada guía lo declara para que el lector compare el precio real entre
// chips o modelos vecinos antes de comprar. Solo modelos reales del
// catálogo, enlazados a su ficha; si un id desaparece, la generación falla.
export const valueGuides = [
  {
    slug: 'mejor-tarjeta-grafica-calidad-precio',
    type: 'gpu',
    heading: 'Mejor tarjeta gráfica calidad precio',
    title: 'Mejor tarjeta gráfica calidad precio | PiezaClave',
    summary: 'RX 9060 XT 16 GB y RTX 5060 para 1080p, RX 9070 y RTX 5070 para 1440p, y el salto a 16 GB en gama alta',
    meta: 'Qué tarjeta gráfica comprar según resolución: RX 9060 XT 16 GB, RTX 5060, RX 9070 y RTX 5070 por VRAM, consumo y tamaño en ficha.',
    selectionHeading: 'Selección por resolución y uso',
    intro: [
      'La mejor tarjeta gráfica calidad precio no es una sola: depende de la resolución a la que juegas y de la frecuencia de tu monitor. A 1080p manda la gama media actual; a 1440p conviene subir un escalón y cuidar la VRAM; a 4K, la gama alta con reescalado. Esta guía ordena los chips por gama y uso para que pagues por el rendimiento que vas a aprovechar, no por el escalón siguiente.',
      'Una precisión importante: los precios de tienda de cada ficha pueden cambiar, así que «calidad precio» aquí se justifica por la gama del chip, sus especificaciones verificadas (VRAM, consumo y tamaño en cada ficha) y el rendimiento documentado en los benchmarks de gaming, no por una oferta concreta. Antes de comprar, compara el precio del día entre el chip recomendado y sus vecinos: si una oferta acerca el escalón superior, puede salir mejor que el modelo elegido.',
    ],
    picks: [
      ['gigabyte-rx9060xt-gaming-oc', '1080p con margen, la equilibrada', 'RX 9060 XT con 16 GB de VRAM, un consumo de 182 W y 281 mm de longitud: rinde de sobra a 1080p, se defiende a 1440p con FSR y su memoria da margen para texturas altas durante años. Es la recomendación general si tu monitor es 1080p o 1440p de entrada.'],
      ['asus-5060-dual-oc', '1080p compacta y eficiente, con DLSS', 'RTX 5060 de 8 GB, 145 W y solo 228 mm: cabe en cajas pequeñas, pide poca fuente y aporta DLSS y mejor trazado de rayos. Su límite es la VRAM: 8 GB obligan a bajar texturas en algunos juegos recientes, así que solo compensa si el precio del día la deja claramente por debajo de la RX 9060 XT de 16 GB.'],
      ['asrock-b580-steel-legend-oc', '1080p alternativa con 12 GB', 'Intel Arc B580 con 12 GB de VRAM y XeSS, un punto intermedio de memoria entre las dos anteriores. Su rendimiento depende más del juego y del controlador que en AMD o NVIDIA, así que comprueba tus títulos en los benchmarks documentados antes de decidir.'],
      ['sapphire-pulse-rx9070', '1440p eficiente', 'RX 9070 con 16 GB y 220 W: el escalón natural para 1440p con ajustes altos sin disparar consumo ni exigencia de fuente (Sapphire recomienda 650 W). Frente a la gama superior, aquí el gasto extra suele rendir menos por euro que el salto desde la gama media.'],
      ['asus-5070-dual-oc', '1440p con DLSS y trazado de rayos', 'RTX 5070 de 12 GB, 250 W y 249 mm, con conector de 16 pines y fuente recomendada de 750 W. Es la opción NVIDIA para 1440p si valoras DLSS y el trazado de rayos; a cambio, sus 12 GB dan menos margen de VRAM que los 16 GB de la RX 9070.'],
      ['sapphire-pulse-rx9070xt', '1440p alto y 4K con reescalado', 'RX 9070 XT con 16 GB y 304 W (320 mm, fuente recomendada de 750 W): para 1440p a altas tasas o 4K con FSR. Solo tiene sentido si tu monitor lo aprovecha; a 1080p sería pagar por rendimiento que no verás.'],
      ['msi-5070ti-ventus-oc', 'El salto NVIDIA con 16 GB', 'RTX 5070 Ti con 16 GB GDDR7 y 300 W: corrige el punto débil de la RTX 5070, la VRAM, y suma DLSS. Es gama alta, así que su calidad precio depende de cuánto se acerque su precio del día al de la RX 9070 XT; por encima de este escalón, cada mejora cuesta mucho más que la anterior.'],
    ],
    criteria: [
      'Resolución y hercios primero: 1080p pide gama media, 1440p gama media-alta y 4K gama alta. Una gráfica pensada para 4K en un monitor 1080p de 60 Hz es gasto desaprovechado.',
      'VRAM con margen: 8 GB ya se quedan cortos en juegos recientes; 12 GB son el mínimo cómodo a 1440p y 16 GB dan tranquilidad para años.',
      'El chip manda, el modelo concreto matiza: entre versiones del mismo chip cambian tamaño, ruido y consumo, no el rendimiento de forma apreciable. No pagues un sobreprecio grande por un OC de fábrica.',
      'Fuente y caja: compara el consumo y los conectores de la ficha (8 pines o 16 pines) con tu fuente, y la longitud con el espacio de tu caja; el configurador hace ambas comprobaciones.',
      'Reescalado según tus juegos: DLSS en NVIDIA, FSR en AMD y XeSS en Intel alargan la vida útil de la tarjeta, pero su calidad y presencia varían por título.',
      'Precio del día entre vecinos: la calidad precio real la decide la tienda ese día. Si el escalón superior se acerca al recomendado, o el inferior baja mucho, la elección sensata puede cambiar.',
    ],
    faqs: [
      ['¿Cuál es la mejor tarjeta gráfica calidad precio ahora mismo?', 'Depende de tu resolución: a 1080p, la RX 9060 XT de 16 GB es la equilibrada y la RTX 5060 la alternativa compacta con DLSS; a 1440p, la RX 9070 y la RTX 5070. Compara en cada ficha el precio del día entre esos chips vecinos antes de decidir: una oferta puede mover la recomendación un escalón.'],
      ['¿Merece la pena una gráfica de 8 GB?', 'Solo a 1080p y si su precio del día es claramente inferior al de las opciones de 12 o 16 GB. La falta de VRAM no se arregla bajando otros ajustes sin perder calidad de texturas, y es el límite que antes envejece a una tarjeta.'],
      ['¿NVIDIA, AMD o Intel?', 'NVIDIA lidera en DLSS y trazado de rayos; AMD ofrece más VRAM en gamas equivalentes y FSR abierto; Intel Arc aporta 12 GB en gama media con XeSS, con rendimiento más dependiente del juego. Revisa los benchmarks documentados por título y resolución.'],
      ['¿Qué fuente necesito para estas gráficas?', 'La ficha de cada modelo indica el consumo y la potencia que recomienda el fabricante: desde 450 W en la RX 9060 XT citada hasta 750 W en la gama alta de esta guía. El configurador comprueba tu fuente y tus conectores al montar el equipo.'],
    ],
  },
  {
    slug: 'mejor-procesador-calidad-precio',
    type: 'cpu',
    heading: 'Mejor procesador calidad precio',
    title: 'Mejor procesador calidad precio | PiezaClave',
    summary: 'Ryzen 5 5600 en AM4, Ryzen 5 7600 en AM5, Ryzen 7 7800X3D para jugar e Intel para trabajo mixto',
    meta: 'Qué procesador comprar para jugar y trabajar: Ryzen 5 5600, Ryzen 5 7600, Ryzen 7 7800X3D e Intel por plataforma, con criterios de elección en ficha.',
    selectionHeading: 'Selección por plataforma y uso',
    intro: [
      'El mejor procesador calidad precio se decide mirando la plataforma completa, no solo el chip: placa y memoria pueden comerse el ahorro de un procesador barato. Para jugar, un modelo moderno de 6 u 8 núcleos suele bastar porque el límite lo pone la gráfica; la caché 3D apilada marca la diferencia en tasas altas, y los núcleos extra solo se pagan si trabajas con edición, render o máquinas virtuales.',
      'Como en el resto de guías, los precios de tienda de cada ficha pueden cambiar: «calidad precio» se justifica por gama, especificaciones verificadas (núcleos, socket y TDP en cada ficha) y uso recomendado. Compara el precio del día del conjunto procesador, placa y memoria entre plataformas vecinas antes de comprar.',
    ],
    picks: [
      ['ryzen-5600', 'Presupuesto ajustado y equipos AM4', 'Seis núcleos Zen 3, TDP de 65 W y refrigeración de serie incluido en la plataforma AM4 con memoria DDR4, la combinación madura y económica para jugar a 1080p y 1440p. Tiene sentido en montajes baratos o si ya tienes placa AM4; en un equipo nuevo valora si AM5 te compensa a la larga.'],
      ['ryzen-5700x3d', 'Actualizar un AM4 para jugar', 'Ocho núcleos con caché 3D apilada y TDP de 105 W: la forma de alargar la vida de una placa AM4 sin cambiar placa ni memoria. Si partes de cero, la plataforma AM5 suele ser mejor inversión; si ya tienes AM4, es el salto gaming sensato.'],
      ['intel-core-i5-14400f', 'Intel económico con DDR4 o DDR5', 'Diez núcleos (16 hilos) y TDP de 65 W en LGA1700, con placas para DDR4 o DDR5 según el chipset. No lleva gráficos integrados (la F lo indica), así que necesitas tarjeta gráfica. Buena opción mixta si el conjunto con placa sale bien de precio ese día.'],
      ['ryzen-7600', 'AM5 equilibrado para equipo nuevo', 'Seis núcleos Zen 4, TDP de 65 W y memoria DDR5 en AM5: el punto de partida recomendado para un PC gaming nuevo, con socket con recorrido para actualizar el procesador sin cambiar placa ni memoria.'],
      ['ryzen-9700x', 'Ocho núcleos para jugar y trabajar', 'Ocho núcleos Zen 5 con TDP de 65 W en AM5: más margen que el de 6 núcleos para streaming, edición o multitarea pesada sin irte a la gama alta. Si solo juegas, ese gasto suele rendir más en la tarjeta gráfica.'],
      ['ryzen-7800x3d', 'Gaming de altas tasas', 'Ocho núcleos con caché 3D apilada y TDP de 120 W, pensado específicamente para jugar: es la referencia cuando buscas tasas altas a 1080p o 1440p con una gráfica potente. Con una gráfica de gama media, su ventaja se nota menos y el Ryzen 5 7600 equilibra mejor el gasto.'],
      ['intel-core-ultra-7-265k', 'Trabajo pesado con Intel', 'Veinte núcleos en LGA1851 con memoria DDR5 y TDP de 125 W: pensado para edición, render y multitarea exigente además de jugar. Para un equipo solo gaming es más procesador del necesario; su calidad precio aparece cuando el trabajo aprovecha los núcleos.'],
    ],
    criteria: [
      'Plataforma completa: suma procesador, placa y memoria. AM4 con DDR4 es lo económico, AM5 con DDR5 lo actualizable, y en Intel el chipset decide si la placa es DDR4 o DDR5.',
      'Núcleos según uso: 6 bastan para jugar, 8 dan margen para streaming y trabajo ligero, y por encima solo compensa si tus programas usan todos los núcleos.',
      'Caché y rendimiento por núcleo: en gaming pesan más que el total de núcleos; por eso los X3D rinden tan bien con 8 núcleos.',
      'TDP y refrigeración: un TDP de 65 W se refrigera fácil y en silencio; los modelos de 120-125 W piden una refrigeración acorde y a menudo no la incluyen.',
      'Gráficos integrados: útiles como respaldo o sin gráfica dedicada; los Intel terminados en F no los llevan.',
      'Equilibrio con la gráfica: en un PC gaming, gastar de más en procesador y de menos en tarjeta gráfica es el error clásico de calidad precio.',
    ],
    faqs: [
      ['¿Cuál es el mejor procesador calidad precio para jugar?', 'Para un equipo nuevo, el Ryzen 5 7600 en AM5 equilibra rendimiento, plataforma y recorrido de actualización; con presupuesto muy ajustado o placa AM4 previa, el Ryzen 5 5600. Si buscas tasas altas con una gráfica potente, el Ryzen 7 7800X3D. Compara siempre el precio del día del conjunto con placa y memoria.'],
      ['¿AMD o Intel?', 'AMD AM5 apuesta por longevidad del socket y memoria DDR5, con los X3D como referencia gaming. Intel ofrece gamas con y sin gráficos integrados y placas DDR4 o DDR5 en LGA1700, y muchos núcleos para trabajo en la serie Ultra. Decide por el conjunto completo, no solo por el procesador.'],
      ['¿Cuántos núcleos necesito?', 'Seis para jugar sin más, ocho si además haces streaming o edición, y más solo si tu trabajo (render, compilación, máquinas virtuales) los aprovecha. Los benchmarks de gaming documentados ayudan a ver cuánto aporta cada escalón jugando.'],
      ['¿Merece la pena actualizar solo el procesador?', 'Si tu placa admite un modelo claramente mejor, sí: es la actualización más barata. En AM4, el Ryzen 7 5700X3D es el salto gaming habitual sin cambiar placa ni memoria; comprueba antes que la BIOS de tu placa lo soporta.'],
    ],
  },
  {
    slug: 'mejor-placa-base-calidad-precio',
    type: 'board',
    heading: 'Mejor placa base calidad precio',
    title: 'Mejor placa base calidad precio | PiezaClave',
    summary: 'B550M para AM4, B650M y B850 para AM5, B760 DDR4 para LGA1700 y B860M para LGA1851, por formato y conectividad',
    meta: 'Qué placa base comprar según socket: B550 AM4, B650 y B850 AM5, B760 LGA1700 y B860 LGA1851 por formato y WiFi, con criterios de elección en ficha.',
    selectionHeading: 'Selección por socket y formato',
    intro: [
      'La mejor placa base calidad precio es la que admite tu procesador y tu memoria, cabe en tu caja y trae la conectividad que vas a usar, sin pagar por el chipset superior si no aprovechas sus ranuras y puertos extra. Para jugar, el rendimiento apenas cambia entre chipsets con el mismo procesador y la misma memoria: lo que se paga en una placa es formato, ranuras M.2, WiFi y margen de ampliación.',
      'Como en el resto de guías, los precios de tienda de cada ficha pueden cambiar: «calidad precio» se justifica por socket, chipset, formato, memoria, ranuras y WiFi verificados en cada ficha, no por una oferta concreta. Compara el precio del día entre modelos del mismo socket y formato antes de comprar, y suma placa, procesador y memoria: una placa barata que te obliga a cambiar de memoria puede salir cara en conjunto.',
    ],
    picks: [
      ['msi-b550m-pro-vdh-wifi', 'AM4 con presupuesto ajustado', 'B550 micro-ATX para AM4 con memoria DDR4, Wi-Fi 5, dos ranuras M.2 y cuatro de RAM: la combinación madura para un equipo económico o para aprovechar un Ryzen AM4 que ya tengas. Su límite es la plataforma: AM4 y DDR4 no tienen recorrido de actualización como AM5, y su WiFi es de una generación anterior.'],
      ['msi-pro-b650m-a-wifi', 'AM5 equilibrada para equipo nuevo', 'B650 micro-ATX para AM5 con memoria DDR5, Wi-Fi 6E, dos ranuras M.2 PCIe 4.0 y cuatro de RAM. Es el punto de partida recomendado para un PC gaming nuevo con Ryzen 7000 o 9000 si el formato micro-ATX encaja en tu caja y no necesitas más ranuras.'],
      ['asrock-b650m-pro-rs', 'AM5 por cable, con más ranuras M.2', 'B650 micro-ATX para AM5 con DDR5, tres ranuras M.2 y cuatro puertos SATA, pero sin Wi-Fi integrado. Tiene sentido si el equipo va conectado por cable y valoras la ranura M.2 extra; si necesitas WiFi, compara su precio del día sumando una tarjeta inalámbrica frente a un modelo que ya lo trae.'],
      ['asrock-b850-steel-legend-wifi', 'AM5 ATX completa para ampliar', 'B850 ATX para AM5 con DDR5, Wi-Fi 7, cuatro ranuras M.2 y cuatro puertos SATA: para quien quiere varias unidades NVMe y no quedarse corto de conectividad. Si solo vas a montar un SSD y una gráfica, ese margen puede no compensar frente a una B650 micro-ATX.'],
      ['msi-mpg-b650i-edge-wifi', 'Mini-ITX en AM5', 'B650 Mini-ITX para AM5 con DDR5, Wi-Fi 6E, dos ranuras M.2 y cuatro puertos SATA, pensada para cajas compactas. A cambio solo lleva dos ranuras de RAM, así que monta de inicio la capacidad que necesites en dos módulos.'],
      ['asus-tuf-b760-plus-wifi-d4', 'Intel LGA1700 aprovechando DDR4', 'B760 ATX para LGA1700 con memoria DDR4, Wi-Fi 6 y tres ranuras M.2: la vía para montar un Core de 12.ª a 14.ª generación reutilizando DDR4 o en un conjunto donde la memoria DDR5 no compense. En un equipo nuevo sin memoria previa, valora si una plataforma DDR5 te da más recorrido.'],
      ['msi-pro-b860m-a-wifi', 'Intel LGA1851 actual', 'B860 micro-ATX para LGA1851 con memoria DDR5, Wi-Fi 7, tres ranuras M.2 y cuatro de RAM: la opción equilibrada para un Core Ultra de la serie 200 sin irte al chipset Z890, cuyo sobreprecio solo se aprovecha con overclock y más conectividad.'],
    ],
    criteria: [
      'Socket y BIOS primero: la placa debe admitir tu procesador concreto, y conviene comprobar que la BIOS de serie lo soporta o que se puede actualizar sin otro procesador.',
      'Memoria DDR4 o DDR5 según la placa: son incompatibles entre sí, así que decide el conjunto procesador, placa y memoria a la vez, no la placa suelta.',
      'Formato y caja: ATX, micro-ATX o Mini-ITX debe caber en tu caja; el configurador comprueba el encaje con el resto de piezas.',
      'Ranuras M.2 y SATA que vayas a usar: dos ranuras NVMe bastan para la mayoría de equipos gaming; pagar por cuatro solo compensa si vas a montar varias unidades.',
      'WiFi integrado o por cable: si el equipo va lejos del router, el WiFi de serie ahorra una tarjeta aparte y una ranura; si va por cable, no pagues por él.',
      'Chipset sin sobreprecio: las series B cubren la mayoría de equipos gaming; las X y Z aportan más carriles, puertos y overclock completo en Intel, no más FPS con el mismo procesador.',
      'Precio del día entre vecinas: compara modelos del mismo socket y formato ese día; una oferta puede hacer que la placa con WiFi o con más ranuras salga mejor que la básica.',
    ],
    faqs: [
      ['¿Cuál es la mejor placa base calidad precio ahora mismo?', 'Depende de tu procesador: en AM5, una B650 micro-ATX con WiFi como la MSI PRO B650M-A WIFI equilibra formato, memoria DDR5 y conectividad; en AM4 con presupuesto ajustado, una B550 micro-ATX; en Intel, B760 si aprovechas DDR4 en LGA1700 o B860 en LGA1851. Compara en cada ficha el precio del día entre modelos del mismo socket antes de decidir.'],
      ['¿B650 o B850 en AM5?', 'Para jugar con un procesador y una memoria dados, el rendimiento es prácticamente el mismo. La B850 suele aportar más ranuras M.2 y WiFi más moderno según el modelo; compensa si vas a usar esa conectividad o si su precio del día se acerca al de la B650 que miras.'],
      ['¿Micro-ATX o ATX?', 'Micro-ATX basta para un equipo gaming con una gráfica y dos o tres SSD, y permite cajas más compactas. ATX aporta más ranuras de expansión y, según el modelo, más M.2 y puertos, útil si piensas ampliar mucho. Comprueba siempre que el formato cabe en tu caja.'],
      ['¿Merece la pena pagar por WiFi integrado?', 'Si el PC no puede ir por cable, sí: evita comprar una tarjeta aparte y ocupar una ranura. Si va junto al router con cable Ethernet, una placa sin WiFi con más ranuras M.2 puede ser mejor compra; suma el coste de la tarjeta inalámbrica al comparar precios del día.'],
    ],
  },
  {
    slug: 'mejor-memoria-ram-calidad-precio',
    type: 'ram',
    heading: 'Mejor memoria RAM calidad precio',
    title: 'Mejor memoria RAM calidad precio | PiezaClave',
    summary: '16 y 32 GB DDR4 para AM4 y LGA1700, 32 GB DDR5-6000 CL30 como referencia gaming y 64 GB para trabajo pesado',
    meta: 'Qué memoria RAM comprar: 16 o 32 GB DDR4, 32 GB DDR5-6000 CL30 y 64 GB para trabajo, por velocidad, latencia y altura, con criterios de elección en ficha.',
    selectionHeading: 'Selección por plataforma y capacidad',
    intro: [
      'La mejor memoria RAM calidad precio es la que admite tu placa, en dos módulos para trabajar en doble canal, con la capacidad que tu uso necesita y sin pagar por velocidad o iluminación que no vas a aprovechar. Para jugar, 32 GB son hoy el punto dulce; 16 GB solo tienen sentido con presupuesto muy ajustado o en equipos DDR4 que ya tienes, y 64 GB se pagan cuando el trabajo (edición, máquinas virtuales, proyectos grandes) los llena de verdad.',
      'Como en el resto de guías, los precios de tienda de cada ficha pueden cambiar: «calidad precio» se justifica por capacidad, módulos, velocidad, latencia CL, perfiles EXPO o XMP y altura del módulo verificados en cada ficha. Compara el precio del día entre kits de la misma capacidad y velocidad antes de comprar, y activa el perfil en la BIOS: sin él, la memoria trabaja a su velocidad base y no a la anunciada.',
    ],
    picks: [
      ['kingston-fury-16-3200', 'DDR4 con presupuesto muy ajustado', 'Kit de 2 × 8 GB DDR4-3200 CL16 con perfil XMP 2.0 y módulos de 34 mm de altura, para plataformas AM4 o LGA1700 DDR4. Es la opción de entrada: suficiente para jugar si el presupuesto manda, pero 16 GB se quedan cortos antes que el resto del equipo, así que valora el kit de 32 GB si su precio del día no se dispara.'],
      ['kingston-fury-32-3200', 'DDR4 equilibrada para AM4 y LGA1700', 'Kit de 2 × 16 GB DDR4-3200 CL16 con XMP 2.0 y 34 mm de altura: la capacidad recomendada hoy sin cambiar de plataforma si tu placa es DDR4. En un equipo nuevo, en cambio, la plataforma DDR5 da más recorrido que seguir invirtiendo en DDR4.'],
      ['kingston-fury-32-5600-cl36', 'DDR5 de entrada sin sobreprecio de velocidad', 'Kit de 2 × 16 GB DDR5-5600 CL36 con perfiles EXPO y XMP 3.0 y 34,9 mm de altura. Rinde algo menos que un kit de 6000 MT/s, así que solo compensa si su precio del día queda claramente por debajo del de 6000 CL30; si se acercan, el escalón superior es mejor compra.'],
      ['corsair-vengeance-32-6000-cl30', 'DDR5 de referencia para jugar', 'Kit de 2 × 16 GB DDR5-6000 CL30 con EXPO y XMP 3.0 y módulos bajos de 35 mm, que dejan sitio a una refrigeración por aire grande. Es la combinación equilibrada para AM5 y también válida en Intel: velocidad y latencia en el punto donde subir más apenas se nota jugando.'],
      ['kingston-fury-32-6000', 'DDR5-6000 si el CL30 sale caro ese día', 'Kit de 2 × 16 GB DDR5-6000 CL36 con EXPO y XMP 3.0 y 34,9 mm de altura. A igual velocidad, su latencia es mayor que la del kit CL30 anterior; tiene sentido solo cuando el precio del día lo deja claramente por debajo, porque jugando la diferencia entre CL30 y CL36 es pequeña.'],
      ['kingston-fury-32-6400-cl32', 'DDR5 rápida para Intel y AM5 exigente', 'Kit de 2 × 16 GB DDR5-6400 CL32 con EXPO y XMP 3.0 y 34,9 mm de altura. El salto desde 6000 MT/s se nota poco en juegos y exige que placa y procesador sostengan el perfil con estabilidad; compensa si su precio del día se acerca al del kit de 6000 CL30 o si tu trabajo aprovecha el ancho de banda extra.'],
      ['kingston-fury-64-6000-cl30', '64 GB para trabajo pesado', 'Kit de 2 × 32 GB DDR5-6000 CL30 con EXPO y XMP 3.0 y 34,9 mm de altura, en dos módulos para no cargar el controlador de memoria como harían cuatro. Para jugar es más capacidad de la necesaria; su calidad precio aparece en edición de vídeo, render, máquinas virtuales o proyectos que llenan 32 GB.'],
    ],
    criteria: [
      'Generación según la placa: DDR4 y DDR5 son incompatibles entre sí, así que la memoria se decide con el conjunto procesador y placa, no suelta.',
      'Capacidad según uso: 16 GB de entrada, 32 GB para jugar con margen y 64 GB solo si tu trabajo los llena. La capacidad que no se usa no da rendimiento.',
      'Dos módulos mejor que uno o cuatro: dos activan el doble canal con buena estabilidad a alta velocidad; cuatro cargan más el controlador y pueden obligar a bajar la velocidad.',
      'Velocidad y latencia juntas: en DDR5, 6000 MT/s CL30 equilibra rendimiento y estabilidad. Compara kits por velocidad y CL a la vez, no solo por los MT/s del nombre.',
      'Perfil EXPO o XMP: actívalo en la BIOS para trabajar a la velocidad anunciada, y comprueba que tu placa admite esa velocidad con tu procesador.',
      'Altura del módulo frente a la refrigeración: los kits de unos 35 mm dejan sitio a torres de aire grandes; los módulos altos con iluminación pueden chocar. El configurador avisa de los conflictos conocidos.',
      'Precio del día entre vecinos: entre kits de igual capacidad, una oferta puede hacer que el de mejor latencia o velocidad salga mejor que el básico.',
    ],
    faqs: [
      ['¿Cuál es la mejor memoria RAM calidad precio ahora mismo?', 'Para un equipo gaming nuevo DDR5, un kit de 32 GB DDR5-6000 CL30 en dos módulos, como el Corsair VENGEANCE de esta guía. Si tu plataforma es DDR4, 32 GB DDR4-3200 CL16. Compara en cada ficha el precio del día entre kits vecinos de velocidad y latencia antes de decidir.'],
      ['¿16 o 32 GB para jugar?', '32 GB es la recomendación general hoy: con 16 GB muchos juegos funcionan, pero el sistema empieza a tirar de disco al sumar navegador, Discord y el juego. Los 16 GB solo compensan con presupuesto muy ajustado o aprovechando una plataforma DDR4 existente.'],
      ['¿Qué significa CL30 y cuánto importa?', 'Es la latencia CAS: los ciclos que tarda la memoria en responder. A igual velocidad, menor CL es mejor, pero jugando la diferencia entre CL30 y CL36 a 6000 MT/s es pequeña; no pagues un sobreprecio grande solo por la latencia si un kit vecino sale mucho mejor de precio ese día.'],
      ['¿La RAM funciona a su velocidad sin tocar nada?', 'No: hay que activar el perfil EXPO en AMD o XMP en Intel en la BIOS. Sin él, la memoria trabaja a la velocidad base, más lenta que la anunciada en la ficha.'],
    ],
  },
  {
    slug: 'mejor-caja-pc-calidad-precio',
    type: 'case',
    heading: 'Mejor caja PC calidad precio',
    title: 'Mejor caja PC calidad precio | PiezaClave',
    summary: 'Micro-ATX con ventiladores incluidos, ATX amplia para gráficas largas y Mini-ITX compacta, por espacio y radiadores',
    meta: 'Qué caja PC comprar según formato: micro-ATX, ATX y Mini-ITX por espacio para gráfica y refrigeración, radiadores y ventiladores incluidos.',
    selectionHeading: 'Selección por formato y espacio',
    intro: [
      'La mejor caja PC calidad precio es la que admite tu placa, tu gráfica y tu refrigeración con margen, trae los ventiladores que necesitas o espacio para añadirlos, y no te obliga a cambiar la fuente. El formato manda: micro-ATX equilibra tamaño y montaje cómodo, ATX da el máximo margen para gráficas largas y radiadores, y Mini-ITX ahorra espacio a cambio de planificar cada pieza.',
      'Como en el resto de guías, los precios de tienda de cada ficha pueden cambiar: «calidad precio» se justifica por formatos admitidos, espacio para gráfica y refrigeración, fuente, bahías, radiadores y ventiladores incluidos verificados en cada ficha. Donde la ficha no documenta los ventiladores incluidos lo decimos, porque sumarlos después cambia la cuenta: compara el precio del día de la caja más los ventiladores que le falten frente a modelos que ya los traen.',
    ],
    picks: [
      ['endorfy-signum-m30-air', 'Micro-ATX compacta con ventiladores', 'Micro-ATX y Mini-ITX con fuente ATX de hasta 180 mm, gráfica de hasta 345 mm, refrigeración de hasta 159 mm, radiadores de 240 mm frontal y superior y 3 ventiladores Stratus 120 PWM incluidos. Es la opción equilibrada para una placa micro-ATX sin gráfica extrema; su límite es ese espacio de gráfica y de refrigeración frente a cajas ATX.'],
      ['lianli-vector-v100r-mini-black', 'Micro-ATX amplia para gráfica larga', 'Micro-ATX y Mini-ITX con gráfica de hasta 415 mm, refrigeración de hasta 163,5 mm, radiador superior de hasta 360 mm, fuente de hasta 200 mm y 4 ventiladores ARGB de 120 mm incluidos. Tiene sentido si tu placa es micro-ATX pero la gráfica o la líquida piden el espacio de una torre mayor.'],
      ['coolermaster-nr200-black', 'Mini-ITX compacta de verdad', 'Solo Mini-ITX, con fuente SFX o SFX-L de hasta 130 mm, gráfica de hasta 330 mm de largo y refrigeración de hasta 155 mm con la gráfica en horizontal, y radiadores laterales de hasta 280 mm. Su ficha no documenta ventiladores incluidos, así que suma los que necesites al comparar el precio del día; y recuerda que la fuente ATX habitual no cabe.'],
      ['phanteks-eclipse-g360a-black', 'ATX con ventiladores y radiador de 360 mm', 'ATX y formatos menores con gráfica de hasta 400 mm, refrigeración de hasta 162 mm, fuente de hasta 280 mm, radiadores de hasta 360 mm en frontal y parte superior y 3 ventiladores D-RGB de 120 mm con controlador incluidos. Su límite es la altura de refrigeración: las torres de aire más altas no caben.'],
      ['asus-a31-plus-tg-argb-black', 'ATX panorámica con cuatro ventiladores', 'ATX y formatos menores con gráfica de hasta 380 mm, refrigeración de hasta 165 mm, fuente de hasta 200 mm, radiador superior de hasta 360 mm y 4 ventiladores ARGB de 120 mm incluidos. Compensa si valoras el cristal panorámico y no necesitas el espacio de gráfica de las torres más grandes.'],
      ['corsair-frame-4000d-rs-black', 'ATX equilibrada para ampliar', 'ATX y formatos menores con gráfica de hasta 430 mm, refrigeración de hasta 170 mm, fuente de hasta 220 mm, radiadores de hasta 360 mm en frontal, parte superior y lateral, y 3 ventiladores RS120 incluidos. Es el punto de partida recomendado para un equipo ATX que vaya a crecer en gráfica o refrigeración líquida.'],
      ['endorfy-arx-700-argb-black', 'ATX amplia con ventiladores de 140 mm', 'ATX y formatos menores con gráfica de hasta 410 mm, refrigeración de hasta 179 mm, fuente de hasta 340 mm, radiadores frontales y superiores de hasta 360 mm y 4 ventiladores Stratus 140 PWM ARGB incluidos. Su margen de refrigeración y de fuente es el mayor de esta selección; si tu equipo es modesto, ese espacio extra puede no compensar.'],
    ],
    criteria: [
      'Formato de placa primero: ATX, micro-ATX o Mini-ITX según tu placa. Una caja mayor admite placas menores, pero pagas en tamaño de escritorio.',
      'Espacio para la gráfica con margen: compara la longitud máxima de la ficha con la de tu tarjeta, contando que un radiador frontal resta espacio.',
      'Altura de refrigeración y radiadores: el límite de altura por aire y los tamaños de radiador por posición deben cubrir tu refrigeración actual y la que preveas.',
      'Ventiladores incluidos o por añadir: una caja sin ventiladores puede salir más cara al sumarlos. Compara el conjunto, no solo la caja.',
      'Fuente admitida: formato ATX o SFX y longitud máxima; en Mini-ITX la fuente suele ser SFX y hay que contarla en el presupuesto del conjunto.',
      'Bahías según tus discos: si solo montas SSD NVMe, las bahías de 3,5 pulgadas apenas importan; si reutilizas discos duros, comprueba cuántas trae.',
      'Precio del día entre vecinas: entre cajas del mismo formato y espacio parecido, una oferta puede mover la recomendación; suma siempre los ventiladores que falten.',
    ],
    faqs: [
      ['¿Cuál es la mejor caja PC calidad precio ahora mismo?', 'Depende de tu placa: en micro-ATX, una caja con ventiladores incluidos y espacio para tu gráfica como la ENDORFY Signum M30 Air; en ATX, un modelo amplio con tres o cuatro ventiladores como la Corsair FRAME 4000D RS o la ENDORFY Arx 700 ARGB. Compara en cada ficha el precio del día sumando los ventiladores que cada caja no traiga.'],
      ['¿Micro-ATX, ATX o Mini-ITX?', 'Micro-ATX equilibra tamaño y comodidad de montaje para la mayoría de equipos gaming. ATX da más espacio para gráficas largas, refrigeración alta y radiadores. Mini-ITX es para quien quiere el equipo más compacto y acepta fuente SFX y una planificación más estricta.'],
      ['¿Importan los ventiladores incluidos?', 'Sí, en la cuenta total: una caja que ya trae tres o cuatro ventiladores ahorra comprarlos aparte. Si la ficha no documenta ventiladores incluidos, compruébalo antes de comparar precios del día entre modelos.'],
      ['¿Cómo sé si mi gráfica y mi refrigeración caben?', 'Compara la longitud de la gráfica y la altura de la refrigeración con los límites de la ficha de la caja, dejando margen para cables y para un posible radiador frontal. El configurador de PiezaClave hace esa comprobación al elegir las piezas.'],
    ],
  },
  {
    slug: 'mejor-disipador-cpu-calidad-precio',
    type: 'cooler',
    heading: 'Mejor refrigeración CPU calidad precio',
    title: 'Mejor refrigeración CPU calidad precio | PiezaClave',
    summary: 'Torre simple compacta, doble torre de seis tubos y líquida de 240 o 360 mm según procesador, altura y socket',
    meta: 'Qué refrigeración CPU comprar: torre simple, doble torre y líquida de 240 o 360 mm por altura y socket, con criterios de elección en ficha.',
    selectionHeading: 'Selección por clase y altura',
    intro: [
      'La mejor refrigeración CPU calidad precio es la de la clase que tu procesador necesita y que cabe en tu caja sin chocar con la memoria: una torre simple de 120 mm basta para procesadores de gama media, una doble torre cubre gamas altas por aire sin bomba que pueda fallar, y la líquida de 240 o 360 mm tiene sentido con procesadores de mucho consumo o cuando la altura por aire no cabe.',
      'Como en el resto de guías, los precios de tienda de cada ficha pueden cambiar: «calidad precio» se justifica por clase, altura o tamaño de radiador, tubos térmicos, ventiladores, sockets compatibles y capacidad térmica declarada cuando la ficha la documenta. Esos TDP de fabricante no se miden igual entre marcas, así que sirven para situar la clase, no para ordenar modelos al vatio; y las fichas no documentan ruido, así que no prometemos silencio concreto. Compara el precio del día entre modelos de la misma clase antes de comprar.',
    ],
    picks: [
      ['thermalright-assassin-x-120-refined-se', 'Torre simple compacta para gama media', 'Torre compacta de cuatro tubos térmicos y 148 mm de altura, con sockets AM4, AM5 y LGA1851, LGA1700, LGA1200 y LGA115x documentados. Su altura contenida encaja en cajas donde las torres de 155-160 mm no caben; comprueba el kit de montaje de tu revisión antes de comprarla, como avisa su ficha.'],
      ['idcooling-se-224-xts', 'Torre simple con TDP declarado', 'Torre con ventilador de 120 mm, 151 mm de altura, sockets AM4, AM5 y LGA1851, LGA1700, LGA1200 y LGA115x, y TDP de 220 W según el fabricante. Es la opción de entrada para procesadores de gama media cuando el refrigeración de serie no existe o se queda corto.'],
      ['deepcool-ak500', 'Torre simple con margen para RAM alta', 'Torre con ventilador de 120 mm, 158 mm de altura, espacio para memoria de hasta 45 mm, TDP de hasta 240 W declarado y sockets AM4, AM5 y LGA1851, LGA1700, LGA1200 y LGA115x, además de LGA2011 y LGA2066. Compensa frente a las torres de entrada si tu procesador es de gama media-alta o tus módulos son altos; exige una caja que admita sus 158 mm.'],
      ['thermalright-peerless-assassin-120-se', 'Doble torre equilibrada', 'Doble torre de seis tubos térmicos y 155 mm de altura, con sockets AM4, AM5 y LGA1851, LGA1700, LGA1200 y LGA115x. Es el salto por aire para procesadores exigentes sin irte a líquida; comprueba la posición del ventilador frontal si tu memoria es alta, como avisa su ficha.'],
      ['idcooling-frozn-a620-pro-se', 'Doble torre con TDP y holgura documentados', 'Doble torre de 157 mm con 6 tubos de 6 mm, 2 ventiladores de 120 mm, TDP de 260 W declarado y espacio para memoria de hasta 40 mm, o 63 mm con el recorte de las aletas, con sockets AM4, AM5 y LGA1851, LGA1700, LGA1200 y LGA115x. Frente a la doble torre anterior, su ficha documenta ventiladores, TDP y holgura de RAM; compara el precio del día entre ambas.'],
      ['arctic-liquid-freezer-iii-240-black', 'Líquida de 240 mm para cajas estrechas', 'Refrigeración líquida de 240 mm nominales con radiador de 277 × 120 × 38 mm y 66 mm de grosor total con ventiladores, para AM4, AM5 y LGA1700 y LGA1851. Tiene sentido cuando la altura por aire no cabe o quieres despejar la zona del procesador; comprueba que tu caja admite ese grosor de radiador en la posición elegida.'],
      ['arctic-liquid-freezer-iii-360-black', 'Líquida de 360 mm para alto consumo', 'Refrigeración líquida de 360 mm nominales con radiador de 398 × 120 × 38 mm, para AM4, AM5 y LGA1700 y LGA1851. Es la clase para procesadores de mucho consumo sostenido; si el tuyo es de gama media, una doble torre por aire suele equilibrar mejor el gasto y no tiene bomba.'],
    ],
    criteria: [
      'Socket y kit de montaje: la ficha debe documentar tu socket (AM5 o AM4 en AMD; LGA1851 o LGA1700 en Intel). En modelos con revisiones, verifica el kit incluido.',
      'Clase según el procesador: torre simple para gama media, doble torre o líquida de 240 mm para gama alta, y 360 mm para consumo sostenido alto. Sobredimensionar no baja más la temperatura útil.',
      'Altura frente a la caja: compara la altura de la refrigeración con el límite de tu caja dejando un pequeño margen; en líquida, el tamaño y grosor del radiador por posición.',
      'Holgura de memoria: las torres grandes pueden invadir las ranuras de RAM. Compara la altura de tus módulos con la holgura documentada cuando la ficha la da.',
      'TDP declarado con cautela: cada fabricante lo mide a su manera, así que úsalo para situar la clase de la refrigeración, no como una clasificación exacta entre marcas.',
      'Aire frente a líquida: el aire es más simple y duradero; la líquida despeja el procesador y ayuda en cajas estrechas, a cambio de bomba y radiador que deben caber.',
      'Precio del día entre vecinos: entre modelos de la misma clase y altura parecida, una oferta puede cambiar la elección sensata.',
    ],
    faqs: [
      ['¿Cuál es la mejor refrigeración CPU calidad precio ahora mismo?', 'Para un procesador de gama media, una torre simple de 120 mm como la ID-COOLING SE-224-XTS; para gama alta por aire, una doble torre como la Thermalright Peerless Assassin 120 SE o la ID-COOLING FROZN A620 PRO SE; y líquida de 360 mm solo con consumo sostenido alto. Compara en cada ficha el precio del día entre modelos de la misma clase.'],
      ['¿Aire o líquida?', 'Por aire es más simple, no tiene bomba y una buena doble torre cubre la mayoría de procesadores gaming. La líquida de 240 o 360 mm compensa cuando la altura por aire no cabe en la caja o el procesador mantiene consumos altos durante mucho tiempo, como en render.'],
      ['¿Cómo sé si la refrigeración cabe en mi caja y no choca con la RAM?', 'Compara su altura con el límite de la caja y la altura de tus módulos con la holgura de memoria documentada en la ficha cuando existe. El configurador de PiezaClave avisa de los conflictos conocidos al montar el equipo.'],
      ['¿Puedo reutilizar mi refrigeración antigua en un socket nuevo?', 'Solo si el fabricante ofrece kit de montaje para ese socket y lo consigues. La ficha de cada modelo documenta los sockets incluidos de serie; no des por hecho que una refrigeración de AM4 o LGA1200 encaja en AM5 o LGA1851 sin el kit adecuado.'],
    ],
  },
  {
    slug: 'mejor-fuente-de-alimentacion-calidad-precio',
    type: 'psu',
    heading: 'Mejor fuente de alimentación calidad precio',
    title: 'Mejor fuente de alimentación calidad precio | PiezaClave',
    summary: '650 W de entrada, 750 W como punto dulce, 850 W para gama alta y 1000 W con margen, más una SFX compacta',
    meta: 'Qué fuente de alimentación comprar según tu gráfica: 650, 750, 850 y 1000 W con 80 PLUS Gold, ATX 3.1 y modularidad, con criterios de elección en ficha.',
    selectionHeading: 'Selección por potencia y uso',
    intro: [
      'La mejor fuente de alimentación calidad precio es la de la potencia que tu tarjeta gráfica necesita, con el conector que esa gráfica pide y sin pagar vatios que no vas a usar: una fuente sobredimensionada no da más rendimiento, y una justa te obliga a cambiarla en la siguiente actualización de gráfica. Para la mayoría de equipos gaming el punto dulce está en 750 W; 650 W bastan en gama media, 850 W cubren la gama alta y 1000 W solo se justifican con margen para el salto siguiente.',
      'Como en el resto de guías, los precios de tienda de cada ficha pueden cambiar: «calidad precio» se justifica por potencia, eficiencia 80 PLUS, versión ATX y conector de 16 pines o 12V-2x6 cuando la ficha lo documenta, modularidad, formato y longitud verificados. Las fichas no recogen ruido, protecciones ni garantía, así que no prometemos silencio concreto ni ordenamos modelos por esos apartados. Compara el precio del día entre modelos de la misma potencia y entre el escalón siguiente antes de comprar: si una 750 W se acerca a la 650 W que miras, el margen extra suele compensar.',
    ],
    picks: [
      ['msi-mag-a650bn', '650 W de entrada, solo si el precio manda', '650 W con eficiencia 80 PLUS Bronze, no modular y 140 mm de longitud, con dos conectores PCIe 6+2 en un solo cable y sin conector de 16 pines. Es la entrada para una gráfica de gama media con conectores 6+2 en un montaje donde cada euro cuenta. Sus límites son claros: menor eficiencia que una Gold, cables fijos que hay que esconder en la caja y sin conector para las gráficas modernas de 16 pines, así que solo compensa si su precio del día queda claramente por debajo de una 650 W Gold modular.'],
      ['corsair-rm650e-2025', '650 W Gold modular para gama media', '650 W 80 PLUS Gold, ATX 3.1 y modular, con 140 mm de longitud, conector 12V-2x6 y tres terminales PCIe 6+2 en dos cables. Es la 650 W equilibrada para gráficas de gama media, también con conector de 16 pines. Su límite es la potencia: si tu próxima gráfica es de las que recomiendan 750 W, monta directamente el escalón siguiente en vez de cambiar de fuente dos veces.'],
      ['corsair-rm750e-2025', '750 W, el punto dulce para la mayoría', '750 W 80 PLUS Gold, ATX 3.1 y modular, con 140 mm de longitud, conector 12V-2x6 y tres terminales PCIe 6+2 en dos cables. Cubre la gama media-alta con margen y deja recorrido para actualizar la gráfica sin tocar la fuente, que es donde una fuente se gana su calidad precio a lo largo de los años. Si el precio del día de una 850 W Gold modular se le acerca mucho, valora ese margen extra; si no, 750 W bastan para la mayoría de equipos gaming.'],
      ['corsair-sf750-atx31', '750 W SFX para cajas compactas', '750 W en formato SFX de solo 100 mm de longitud, eficiencia 80 PLUS Platinum, ATX 3.1 y modular, con conector 12V-2x6 y dos cables PCIe 6+2 independientes. Es la opción cuando la caja exige fuente SFX y quieres potencia de gama media-alta en un equipo compacto. En una torre ATX normal no aprovechas ni el formato ni el salto a Platinum: ahí una 750 W ATX Gold modular equilibra mejor el gasto. Comprueba siempre que tu caja admite SFX antes de decidir.'],
      ['msi-mag-a850gl-pcie5', '850 W modular para gama alta', '850 W 80 PLUS Gold, ATX 3.1 y modular, con 140 mm de longitud, conector de 16 pines, cuatro terminales PCIe 6+2 y ocho conectores SATA documentados. Es el escalón para gráficas de gama alta que recomiendan 850 W y para quien quiere margen sin irse a 1000 W. Su ficha no documenta cuántos cables PCIe independientes trae ni el vataje del conector de 16 pines, así que compruébalo en la ficha si tu gráfica es exigente con el cableado.'],
      ['bequiet-pure-power-12-850', '850 W Gold sin modular, la alternativa', '850 W 80 PLUS Gold y ATX 3.1, con conector 12V-2x6 de 600 W y tres terminales PCIe 6+2, pero no modular y con 160 mm de longitud. Aporta la misma potencia y eficiencia que la 850 W modular anterior renunciando a quitar cables: compensa solo si su precio del día queda por debajo y tu caja tiene sitio para esconder los cables fijos. Su ficha tampoco indica el número de cables PCIe separados.'],
      ['seasonic-focus-gx-atx31-1000', '1000 W con margen para el salto siguiente', '1000 W 80 PLUS Gold, ATX 3.1 y modular, con 140 mm de longitud, conector de 16 pines y tres cables PCIe 6+2 independientes. Tiene sentido con gráficas de gama alta de mucho consumo o si prevés ese salto y no quieres volver a cambiar de fuente. Para un equipo gaming típico sobra: los vatios extra no dan rendimiento y ese gasto suele rendir más en la tarjeta gráfica.'],
    ],
    criteria: [
      'Potencia según la gráfica: manda la potencia que recomienda el fabricante de tu tarjeta y el consumo del conjunto, no una cifra redonda. Como referencia, 650 W cubren la gama media, 750 W la media-alta, 850 W la gama alta y 1000 W dejan margen para el salto siguiente; el configurador estima el consumo de tu montaje concreto.',
      'Conector de la gráfica: comprueba si tu tarjeta pide conectores PCIe 6+2 o el de 16 pines (12VHPWR o 12V-2x6) y que la ficha de la fuente lo documenta. Una fuente sin conector de 16 pines limita las gráficas modernas que lo exigen.',
      'ATX 3.0 o 3.1: las fuentes de estas versiones traen el conector de 16 pines de serie y están preparadas para los picos de consumo de las gráficas modernas. Con gráficas de conectores 6+2 clásicos no es imprescindible, pero da recorrido de actualización.',
      'Eficiencia 80 PLUS: Bronze, Gold y Platinum indican cuánto se pierde en calor. Gold es el equilibrio habitual; Bronze solo compensa en la entrada si el precio del día lo justifica, y Platinum rara vez se paga solo con el ahorro eléctrico en un equipo gaming.',
      'Modularidad: la modular permite conectar solo los cables que usas y deja la caja más ordenada y ventilada. El rendimiento eléctrico no depende de ella, así que una no modular puede ser buena compra si el precio del día lo refleja y tienes sitio para los cables fijos.',
      'Formato y longitud: ATX para torres normales y SFX o SFX-L solo si la caja lo exige. Compara la longitud de la fuente con el espacio de tu caja, contando el hueco para doblar los cables.',
      'Precio del día entre vecinos: compara modelos de la misma potencia y el escalón siguiente. Una 750 W en oferta puede salir mejor que la 650 W elegida, y una 850 W no modular solo gana a la modular si el ahorro es real ese día.',
    ],
    faqs: [
      ['¿Cuál es la mejor fuente de alimentación calidad precio ahora mismo?', 'Para la mayoría de equipos gaming, una 750 W 80 PLUS Gold modular con ATX 3.1 como la Corsair RM750e (2025): cubre la gama media-alta y deja margen para actualizar la gráfica. Con gráfica de gama media basta una 650 W Gold modular, y para gama alta el escalón es 850 W. Compara en cada ficha el precio del día entre modelos de la misma potencia antes de decidir.'],
      ['¿Cuántos vatios necesito para mi PC gaming?', 'Depende sobre todo de la tarjeta gráfica: mira la potencia que recomienda su fabricante en la ficha y suma margen para el procesador y el resto. Como orientación, las gamas medias se mueven entre 650 y 750 W y las altas entre 850 y 1000 W. El configurador de PiezaClave estima el consumo de tu montaje y avisa si la fuente se queda corta.'],
      ['¿80 PLUS Bronze o Gold?', 'Gold convierte más energía en corriente útil y pierde menos en calor, y suele venir con ATX 3.1, conector de 16 pines y modularidad. Bronze solo tiene sentido en la entrada, con gráfica de conectores 6+2 y si su precio del día queda claramente por debajo de una Gold de la misma potencia; la eficiencia por sí sola no define la calidad de una fuente.'],
      ['¿Necesito una fuente ATX 3.1 con conector 12V-2x6?', 'Si tu gráfica usa conector de 16 pines, sí es lo recomendable: la fuente lo trae de serie y está preparada para los picos de consumo de las gráficas modernas. Si tu gráfica va con conectores PCIe 6+2 clásicos no es imprescindible, aunque una ATX 3.1 te deja la puerta abierta a la siguiente gráfica sin cambiar de fuente.'],
    ],
  },
];

// Guía «mejor X calidad precio» de una categoría, si existe: la enlazan
// la página de categoría y, para sus modelos recomendados, cada ficha.
export function valueGuideForType(type) {
  return valueGuides.find((guide) => guide.type === type) ?? null;
}

export function valueGuidePickForPart(part) {
  for (const guide of valueGuides) {
    const pick = guide.picks.find(([id]) => id === part.id);
    if (pick) return {guide, tier: pick[1]};
  }
  return null;
}

// Para cada recomendada sin oferta, la parecida más barata que sí la tiene (mismas
// reglas que la lista de compra: nunca peor en lo esencial), o null. No se repiten.
export function guideStandIns(picks, {prices = publishedPrices, now = Date.now()} = {}) {
  const used = new Set(picks.map(({id}) => id));
  return picks.map((part) => {
    if (guideOfferOf(part, prices, now)) return null;
    const found = pricedCandidates(part, {}, prices, now).find((item) => !used.has(item.part.id));
    if (!found) return null;
    used.add(found.part.id);
    return found.part;
  });
}
function guideOfferOf(part, prices, now) {
  const {ranked, unranked} = pricesFor(part, prices, now);
  return ranked[0] ?? unranked[0];
}

export function valueGuidePage(guide, parts, version, {prices = publishedPrices, now = Date.now()} = {}) {
  const byId = new Map(parts.map((part) => [part.id, part]));
  const items = guide.picks.map(([id, tier, why]) => {
    const part = byId.get(id);
    if (!part) throw Error('Guía ' + guide.slug + ' con pieza fuera del catálogo: ' + id);
    if (part.type !== guide.type) throw Error('Guía ' + guide.slug + ' con pieza de otra categoría: ' + id);
    return {part, tier, why};
  });
  const path = guidePath(guide);
  const duplicated = duplicatedTitleIds(parts);
  const description = metaDescription(guide.meta);
  const plural = pluralByType.get(guide.type);
  // Los benchmarks de gaming solo se enlazan donde miden la pieza de la
  // guía (procesador y gráfica); en el resto no aportan esa comparación.
  const benchmarksHref = guide.type === 'cpu'
    ? '/#gaming-cpu'
    : guide.type === 'gpu' ? '/#gaming' : null;
  const org = organizationLd();
  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'Article',
      '@id': site + path + '#article',
      headline: guide.title.replace(' | PiezaClave', ''),
      description,
      inLanguage: 'es-ES',
      url: site + path,
      mainEntityOfPage: {'@type': 'WebPage', '@id': site + path},
      isPartOf: {'@id': websiteId},
      image: brandOgImage,
      dateModified: guidesUpdatedOn,
      author: org,
      publisher: org,
    },
    {
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      name: guide.heading + ': selección por gama y uso',
      numberOfItems: items.length,
      itemListOrder: 'https://schema.org/ItemListOrderAscending',
      itemListElement: items.map(({part}, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        name: partDisplayName(part, duplicated.has(part.id)),
        url: site + partPath(part),
      })),
    },
    breadcrumbLd([['Inicio', '/'], ['Guías', '/guias/'], [guide.heading, path]]),
    guideFaqLd(guide),
  ];
  const others = valueGuides.filter((other) => other.slug !== guide.slug);
  // Ocho modelos más con oferta, repartidos de menos a más precio.
  const priced = parts.filter((part) => part.type === guide.type && !part.browseOnly && !guide.picks.some(([id]) => id === part.id))
    .map((part) => ({part, offer: bestOfferOf(part, prices, now)})).filter(({offer}) => offer)
    .sort((a, b) => offerCents(a.offer) - offerCents(b.offer) || a.part.id.localeCompare(b.part.id));
  const more = priced.length <= 8 ? priced : Array.from({length: 8}, (_, i) => priced[Math.round(i * (priced.length - 1) / 7)]);
  const nameOf = (part) => partDisplayName(part, duplicated.has(part.id));
  const standIns = guideStandIns(items.map(({part}) => part), {prices, now});
  const ids = new Set([...items.map(({part}) => part), ...standIns].map((part) => part?.id));
  const rows = prices.filter((row) => ids.has(row?.productId));
  return head({title: guide.title, description, path, jsonLd, version, ogType: 'article', pageContext: {page_type: 'guide', guide_slug: guide.slug}}) + `    <main class="static-page" id="contenido" tabindex="-1">
      ${breadcrumbHtml([['Inicio', '/'], ['Guías', '/guias/'], [guide.heading]])}
      <p class="static-kicker">Guía calidad precio</p>
      <h1>${esc(guide.heading)}</h1>
      <p class="static-summary">${esc(guide.summary)}.</p>
      <section class="guide-build" aria-label="Modelos recomendados">
${guidePartsHtml(items.map(({part, tier}, i) => ({
    part, role: tier, name: nameOf(part),
    standIn: standIns[i] && {part: standIns[i], name: nameOf(standIns[i]), offer: guideOfferOf(standIns[i], rows, now)},
  })), {prices: rows, now, offerOf: (part) => guideOfferOf(part, rows, now)})}      </section>
      <section class="static-editorial">
${guide.intro.map((text) => `        <p>${esc(text)}</p>`).join('\n')}
        <h2>${esc(guide.selectionHeading)}</h2>
        <ul>
${items.map(({part, tier, why}) => `          <li><strong>${esc(tier)}:</strong> <a href="${partPath(part)}">${esc(partDisplayName(part, duplicated.has(part.id)))}</a>. ${esc(why)}</li>`).join('\n')}
        </ul>
${more.length ? `        <h2>Más modelos con precio</h2>
        <p>De menor a mayor precio: ${more.map(({part}) => `<a href="${partPath(part)}">${esc(partDisplayName(part, duplicated.has(part.id)))}</a>`).join(', ')}.</p>
` : ''}        <h2>Qué mirar antes de comprar</h2>
        <ul>
${guide.criteria.map((text) => `          <li>${esc(text)}</li>`).join('\n')}
        </ul>
        <div class="static-actions">
          <a class="button muted" href="${categoryPath(guide.type)}">Ver todas las fichas de ${esc(plural.toLowerCase())}</a>
${benchmarksHref ? `          <a class="button muted" href="${benchmarksHref}">Ver benchmarks de gaming</a>\n` : ''}          <a class="button muted" href="/#real-builder">Abrir el configurador</a>
        </div>
        <p>Compara los modelos en el <a href="/#catalogo-real">catálogo de PiezaClave</a> y monta el equipo completo en el <a href="/#real-builder">configurador</a> para comprobar compatibilidad, fuente y espacio antes de comprar. Recuerda: los precios de tienda de cada ficha pueden cambiar; la calidad precio final la marca el precio del día de cada tienda entre modelos vecinos.</p>
      </section>
      <section class="static-editorial static-faq">
        <h2>Preguntas frecuentes</h2>
${guide.faqs.map(([q, a]) => `        <h3>${esc(q)}</h3>\n        <p>${esc(a)}</p>`).join('\n')}
      </section>
      <p class="static-evidence">Guía revisada: ${guidesUpdatedVisible}. Selección por gama y uso con especificaciones verificadas contra la documentación oficial del fabricante.</p>
      <section class="static-editorial">
        <h2>Otras guías</h2>
        <ul class="static-list">
${others.map((other) => `          <li><a href="${guidePath(other)}">${esc(other.heading)}</a></li>`).join('\n')}
${budgetGuides.map((other) => `          <li><a href="${guidePath(other)}">PC gaming por ${esc(other.budget)}</a></li>`).join('\n')}
${resolutionGuides.map((other) => `          <li><a href="${guidePath(other)}">${esc(other.heading)}</a></li>`).join('\n')}
${usageGuides.map((other) => `          <li><a href="${guidePath(other)}">${esc(other.heading)}</a></li>`).join('\n')}
${howToGuides.map((other) => `          <li><a href="${guidePath(other)}">${esc(other.heading)}</a></li>`).join('\n')}
        </ul>
      </section>
    </main>
` + foot(version);
}

export function guideSelection(guide, parts = realProducts) {
  const byId = new Map(parts.map((part) => [part.id, part]));
  const selection = Object.fromEntries(categoryPages.map(([type]) => [type, emptySlot]));
  for (const [id] of guide.parts) {
    const part = byId.get(id);
    if (!part) throw Error('Guía ' + guide.slug + ' con pieza fuera del catálogo: ' + id);
    if (selection[part.type] !== emptySlot) {
      throw Error('Guía ' + guide.slug + ' con dos piezas de la categoría ' + part.type);
    }
    selection[part.type] = part.id;
  }
  return selection;
}

// Tiendas con precios en vivo usados por las guías (docs/PERMISOS.md). Las
// guías solo muestran observaciones de estos feeds; Amazon no publica precios.
const authorisedPriceStores = [
  ['pcbox', 'PCBox'],
  ['beep', 'Beep'],
  ['neobyte', 'Neobyte'],
  ['mediamarkt', 'MediaMarkt'],
];
const priceObservedFormat = new Intl.DateTimeFormat('es-ES', {
  day: '2-digit', month: '2-digit', year: 'numeric',
  hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Madrid',
});
const priceObservedText = (at) => priceObservedFormat.format(at);
const priceEur = (cents) => esc(priceAmount(cents));

function activeOffersForPart(part, prices, now) {
  const {ranked, unranked} = pricesFor(part, prices, now);
  const byStore = new Map();
  for (const offer of [...ranked, ...unranked]) {
    if (!authorisedPriceStores.some(([id]) => id === offer.merchantId)) continue;
    if (!byStore.has(offer.merchantId)) byStore.set(offer.merchantId, offer);
  }
  return byStore;
}

// Cuánto puede quedarse por debajo de su presupuesto el total de una guía. Por encima, nada.
export const guideBudgetTolerance = 0.1;

export function guidePriceStatus(parts, {prices = publishedPrices, now = Date.now()} = {}) {
  const offersByPart = new Map(parts.map((part) => [part.id, activeOffersForPart(part, prices, now)]));
  const completeByPart = new Map();
  const missingNoOffer = [];
  const missingShipping = [];
  for (const part of parts) {
    const offers = offersByPart.get(part.id);
    const complete = new Map([...offers].filter(([, offer]) =>
      offer.shippingCents !== null && offer.total !== null));
    completeByPart.set(part.id, complete);
    if (!offers.size) missingNoOffer.push(part);
    else if (!complete.size) missingShipping.push(part);
  }
  let best = null;
  if (!missingNoOffer.length && !missingShipping.length) {
    const choices = parts.map((part) => [...completeByPart.get(part.id).values()]);
    const search = (index, chosen) => {
      if (index === choices.length) {
        const byStore = new Map();
        let productCents = 0;
        for (const offer of chosen) {
          productCents += offer.priceCents;
          if (!byStore.has(offer.merchantId)) byStore.set(offer.merchantId, []);
          byStore.get(offer.merchantId).push(offer);
        }
        const stores = authorisedPriceStores.map(([id, name]) => {
          const list = byStore.get(id) ?? [];
          if (!list.length) return {id, name, count: 0, product: 0, shipping: 0, observed: null};
          return {
            id, name, count: list.length,
            product: list.reduce((sum, offer) => sum + offer.priceCents, 0),
            // Un envío por tienda, no uno por pieza: el porte mayor una sola vez.
            shipping: Math.max(...list.map((offer) => offer.shippingCents)),
            observed: Math.min(...list.map((offer) => offer.at)),
          };
        });
        const shippingCents = stores.reduce((sum, store) => sum + store.shipping, 0);
        const total = productCents + shippingCents;
        const usedStores = stores.filter((store) => store.count > 0).length;
        if (!best || total < best.total || (total === best.total && usedStores < best.usedStores)) {
          best = {
            total, productCents, shippingCents, stores, usedStores,
            observed: Math.min(...chosen.map((offer) => offer.at)),
            chosen: [...chosen],
          };
        }
        return;
      }
      for (const offer of choices[index]) {
        chosen.push(offer);
        search(index + 1, chosen);
        chosen.pop();
      }
    };
    search(0, []);
  }
  return {offersByPart, missingNoOffer, missingShipping, best};
}

// Foto pequeña de una pieza en las guías. Las de tienda van enlazadas a su
// oferta (docs/PERMISOS.md); sin foto queda el dibujo del tipo de pieza.
function guidePhotoHtml(part, prices, now, origin = 'guide') {
  const [photo] = partPhotos(part, prices, now);
  if (!photo) return `<span class="guide-photo guide-photo-empty" aria-hidden="true"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5"><path d="${slotIconPaths[part.type]}"/></svg></span>`;
  const link = photo.kind === 'feed'
    ? `href="${esc(photo.url)}" target="_blank" rel="sponsored noopener noreferrer" ${guideStoreAttrs(part, photo.merchantId, photo.priceTotalCents, origin)}`
    : `href="${partPath(part)}"`;
  return `<a class="guide-photo photo-tile" ${link} tabindex="-1" aria-label="Foto de ${esc(partName(part))}">${tilePhotoHtml(photo, 'Foto de ' + partName(part), {width: 250, height: 166, mobile: 96})}</a>`;
}
const guideStoreAttrs = (part, store, total, origin = 'guide') =>
  `data-analytics-event="store_click" data-store="${esc(store)}" data-part-id="${esc(part.id)}" data-part-type="${esc(part.type)}" data-origin="${origin}"${Number.isFinite(total) ? ` data-price-total-cents="${total}"` : ''}`;
// Precio de una pieza en su tienda, con enlace. Es el de su ficha, sin envío.
function guidePriceHtml(part, name, offer) {
  const rel = offer.affiliate === true ? 'sponsored noopener noreferrer' : 'noopener noreferrer';
  return `<a class="guide-price" href="${esc(offer.url)}" target="_blank" rel="${rel}" ${guideStoreAttrs(part, offer.merchantId, offer.total)} aria-label="${esc(`${name}: ${priceAmount(offer.priceCents)} en ${offer.merchant}${offer.affiliate === true ? ', enlace de afiliado' : ''} (abre otra pestaña)`)}"><strong>${priceEur(offer.priceCents)}</strong> en ${esc(offer.merchant)}</a>`;
}
// `standIn`: una parecida con oferta, {part, name, offer}, para la que hoy no la tiene.
function guidePartsHtml(items, {prices, now, offerOf}) {
  return `        <ul class="guide-parts">
${items.map(({part, role, name, standIn}) => {
    const offer = offerOf(part);
    return `          <li>${guidePhotoHtml(part, prices, now)}<span class="guide-role">${esc(role)}</span><a class="guide-name" href="${partPath(part)}">${esc(name)}</a>${offer
      ? guidePriceHtml(part, name, offer)
      : '<span class="guide-price">Sin oferta ahora</span>'}${standIn
      ? `<div class="guide-alt"><p>Pieza parecida con precio</p>${guidePhotoHtml(standIn.part, prices, now)}<a class="guide-name" href="${partPath(standIn.part)}">${esc(standIn.name)}</a>${guidePriceHtml(standIn.part, standIn.name, standIn.offer)}</div>`
      : ''}</li>`;
  }).join('\n')}
        </ul>
        <p class="part-note">Los precios pueden cambiar en la tienda. Los enlaces a tiendas pueden ser de afiliado.</p>
`;
}

// Total de un montaje de guía. Si alguna pieza no tiene precio con envío, se suma
// en su lugar una parecida que sí lo tiene y encaja igual de bien con el resto
// (mismas reglas que la lista de compra). Sin una para cada hueco, no hay total.
export function guideBuildStatus(parts, {prices = publishedPrices, now = Date.now()} = {}) {
  const own = guidePriceStatus(parts, {prices, now});
  const result = {own, best: own.best, standIns: new Map(), selection: null};
  if (own.best) return result;
  const original = Object.fromEntries(parts.map((part) => [part.type, part.id]));
  const missing = [...own.missingNoOffer, ...own.missingShipping].map((part) => part.type);
  const {found, unresolved, next} = pricedAlternatives(original, missing, prices, now);
  if (unresolved.length || !found.length) return result;
  const before = realChecks(original), after = realChecks(next);
  if (['issues', 'warnings'].some((kind) => after[kind].some((text) => !before[kind].includes(text)))) return result;
  const standIns = new Map(found.map(({from, to}) => [from.id, to]));
  const {best} = guidePriceStatus(parts.map((part) => standIns.get(part.id) ?? part), {prices, now});
  return best ? {own, best, standIns, selection: next} : result;
}

// Lo primero de cada guía: total, botón y las piezas con foto y precio. El
// total y la tienda de cada pieza son los del desglose por tienda.
function guideBuildHtml(items, {prices, now, buildHref, label = ''}) {
  const {own, best, standIns, selection} = guideBuildStatus(items.map(({part}) => part), {prices, now});
  const ids = new Set([...items.map(({part}) => part), ...standIns.values()].map((part) => part.id));
  const rows = prices.filter((row) => ids.has(row?.productId));
  const chosen = new Map((best?.chosen ?? []).map((offer) => [offer.productId, offer]));
  const offerOf = (part) => chosen.get(part.id)
    ?? [...own.offersByPart.get(part.id).values()].sort((a, b) => a.priceCents - b.priceCents)[0];
  const priced = items.filter(({part}) => offerOf(part)).length;
  const swapped = standIns.size === 1
    ? ' · incluye 1 pieza parecida porque la recomendada no tiene precio ahora'
    : standIns.size ? ` · incluye ${standIns.size} piezas parecidas porque las recomendadas no tienen precio ahora` : '';
  const headline = best
    ? `<strong class="guide-total">${priceEur(best.total)}</strong><span>las ${items.length} piezas, con envío · precios del ${priceDayText(best.observed)}${swapped}</span>`
    : `<strong class="guide-total">${priced ? `${priced} de ${items.length} piezas con precio` : 'Sin precios ahora'}</strong><span>Ábrelo en el configurador para ver alternativas con oferta.</span>`;
  // El botón carga las mismas piezas que suma el total.
  const swappedUrl = selection && catalogBuildUrl(selection, site + '/');
  const href = swappedUrl ? swappedUrl.slice(site.length) : buildHref;
  const duplicated = duplicatedTitleIds(realProducts);
  const withStandIns = items.map((item) => {
    const part = standIns.get(item.part.id);
    if (!part) return item;
    return {...item, standIn: {part, name: partDisplayName(part, duplicated.has(part.id)), offer: chosen.get(part.id)}};
  });
  return `      <section class="guide-build"${label ? ` aria-label="${esc(label)}"` : ' aria-label="El PC de esta guía"'}>
        <div class="guide-build-head"><p>${headline}</p><a class="button part-cta" href="${esc(href)}"${href.includes('?') ? ' rel="nofollow"' : ''}${label ? ` aria-label="Usar este PC: ${esc(label)}"` : ''}>Usar este PC</a></div>
${guidePartsHtml(withStandIns, {prices: rows, now, offerOf})}      </section>
`;
}
function guideFpsHtml(gpu, resolution, benchmarks) {
  return fpsBoxHtml({
    heading: `Qué FPS da la ${gpu} a ${resolution}`,
    note: 'FPS medios medidos con un procesador más potente. Con este PC pueden ser algo menos.',
    games: benchmarks.map(({game, fps, settings}) => [game, Math.round(fps), settings]),
  });
}
const moreHtml = (summary, html) => html ? `        <details class="static-more">
          <summary>${esc(summary)}</summary>
${html}        </details>
` : '';
const guideItemHtml = ({part, role, why, alternative}, duplicated) => {
  const link = (item) => `<a href="${partPath(item)}">${esc(partDisplayName(item, duplicated.has(item.id)))}</a>`;
  return `          <li><strong>${esc(role)}:</strong> ${link(part)}. ${esc(why)}${alternative ? ` <span class="guide-swap"><strong>Alternativa:</strong> ${link(alternative.part)}. ${esc(alternative.why ?? alternative.text)}</span>` : ''}</li>`;
};

export function guidePriceSection(parts, {
  prices = publishedPrices,
  now = Date.now(),
  heading = 'Precio total del montaje con envío (mezclando tiendas)',
} = {}) {
  const {offersByPart, missingNoOffer, missingShipping, best} = guidePriceStatus(parts, {prices, now});
  const partLink = (part) => `<a href="${partPath(part)}">${esc(partName(part))}</a>`;
  const chosenByPart = new Map((best?.chosen ?? []).map((offer) => [offer.productId, offer]));
  const detailItem = (part) => {
    if (chosenByPart.has(part.id)) {
      const offer = chosenByPart.get(part.id);
      return `            <li>${partLink(part)}: <strong>${esc(offer.merchant)}</strong> · ${priceEur(offer.priceCents)} de producto · fecha de observación: ${priceObservedText(offer.at)}.</li>`;
    }
    const offers = [...offersByPart.get(part.id).entries()].sort((a, b) =>
      authorisedPriceStores.findIndex(([id]) => id === a[0]) - authorisedPriceStores.findIndex(([id]) => id === b[0]));
    const detail = offers.length ? offers.map(([, offer]) => {
      const shipping = offer.shippingCents === null
        ? ' + envío por confirmar'
        : ` + ${priceEur(offer.shippingCents)} de envío = ${priceEur(offer.total)}`;
      return `${esc(offer.merchant)}: ${priceEur(offer.priceCents)}${shipping} (fecha de observación: ${priceObservedText(offer.at)})`;
    }).join('; ') : 'sin oferta vigente en PCBox, Beep, Neobyte ni MediaMarkt';
    return `            <li>${partLink(part)}: ${detail}.</li>`;
  };
  let content;
  if (best) {
    // Una tienda sin ninguna oferta para estas piezas no se nombra.
    const compared = best.stores.filter((store) => store.count
      || [...offersByPart.values()].some((offers) => offers.has(store.id)));
    const storeItems = compared.map((store) => {
      if (!store.count) {
        return `          <li><strong>${esc(store.name)}:</strong> Sin piezas asignadas: sus ofertas vigentes no mejoran el total combinado.</li>`;
      }
      return `          <li${store.observed !== null ? ` data-observed-at="${new Date(store.observed).toISOString()}"` : ''}><strong>${esc(store.name)}:</strong> ${store.count} ${store.count === 1 ? 'pieza' : 'piezas'} · ${priceEur(store.product)} de producto + un envío de ${priceEur(store.shipping)} = ${priceEur(store.product + store.shipping)}. Fecha de observación: ${priceObservedText(store.observed)}.</li>`;
    }).join('\n');
    content = `          <ul>
${storeItems}
          </ul>
          <p><strong>Total del montaje (${parts.length} de ${parts.length} piezas):</strong> <span data-total-cents="${best.total}" data-observed-at="${new Date(best.observed).toISOString()}">${priceEur(best.total)} con envío</span> (${priceEur(best.productCents)} de producto + ${priceEur(best.shippingCents)} de envío por tienda). Fecha de observación: ${priceObservedText(best.observed)}.</p>
          <details>
            <summary>Detalle por pieza y tienda elegida</summary>
            <ul>
${parts.map(detailItem).join('\n')}
            </ul>
          </details>`;
  } else {
    const missing = missingNoOffer.length + missingShipping.length;
    const noOfferHtml = missingNoOffer.length
      ? `          <p><strong>Sin precio verificado en PCBox, Beep, Neobyte ni MediaMarkt:</strong> ${missingNoOffer.map(partLink).join(', ')}. No se suma un importe para estas piezas.</p>\n`
      : '';
    const shippingHtml = missingShipping.length
      ? `          <p><strong>Con precio pero sin envío confirmado en PCBox, Beep, Neobyte ni MediaMarkt:</strong> ${missingShipping.map(partLink).join(', ')}. No se suma un total sin el envío.</p>\n`
      : '';
    // Que no contradiga al total que encabeza la guía.
    const swapped = guideBuildStatus(parts, {prices, now}).standIns.size
      ? ' El total que encabeza la guía cuenta en su lugar con piezas parecidas.'
      : '';
    content = `          <p><strong>Total no disponible:</strong> faltan ${missing} de ${parts.length} piezas con precio y envío confirmados.${swapped}</p>
${noOfferHtml}${shippingHtml}          <details>
            <summary>Detalle por pieza y ofertas vigentes</summary>
            <ul>
${parts.map(detailItem).join('\n')}
            </ul>
          </details>`;
  }
  return `        <div class="part-prices">
          <h2>${esc(heading)}</h2>
          <p class="part-prices-note">Total calculado mezclando tiendas: para cada pieza se elige la oferta más barata vigente entre PCBox, Beep, Neobyte y MediaMarkt (producto nuevo, IVA incluido, España peninsular) y se suma un envío por tienda, no por pieza. Son observaciones puntuales de los feeds autorizados; el precio y el envío válidos son los de la tienda al comprar. Consulta las ofertas vigentes y enlaces de afiliado en la ficha de cada pieza.</p>
${content}
        </div>\n`;
}

export function guidePriceAlerts({products = realProducts, prices = publishedPrices, now = Date.now()} = {}) {
  const byId = new Map(products.map((part) => [part.id, part]));
  const alerts = [];
  const check = (label, ids, budget) => {
    const parts = ids.map((id) => byId.get(id)).filter(Boolean);
    if (parts.length !== 8) {
      alerts.push(`[ALERTA guias] ${label}: no llega a 8/8 piezas (solo ${parts.length} en el catálogo)`);
      return;
    }
    const {missingNoOffer, missingShipping, best} = guidePriceStatus(parts, {prices, now});
    if (!best) {
      const missing = [...missingNoOffer, ...missingShipping].map((part) => part.id);
      alerts.push(`[ALERTA guias] ${label}: no llega a 8/8 piezas (faltan ${missing.join(', ')})`);
      return;
    }
    if (!budget) return;
    const limit = Number(String(budget).replace(/[^\d]/g, '')) * 100;
    if (!limit) return;
    const ratio = best.total / limit;
    if (ratio < 1 - guideBudgetTolerance || ratio > 1) {
      const pct = ((ratio - 1) * 100).toFixed(1).replace('.', ',');
      alerts.push(`[ALERTA guias] ${label}: total ${(best.total / 100).toFixed(2).replace('.', ',')} € fuera del rango de presupuesto ${budget} (${pct} %)`);
    }
  };
  for (const guide of budgetGuides) {
    check(guide.slug, guide.parts.map(([id]) => id), guide.budget);
  }
  for (const guide of resolutionGuides) {
    for (const build of guide.builds) {
      check(`${guide.slug} · ${build.name}`, build.parts.map(([id]) => id));
    }
  }
  return alerts;
}

// Un ejemplo de la portada con una pieza sin oferta enseña el total a medias.
export function examplePriceAlerts({products = realProducts, prices = publishedPrices, now = Date.now()} = {}) {
  const byId = new Map(products.map((part) => [part.id, part]));
  return exampleBuilds.flatMap(({name, build}) => {
    const parts = Object.values(build).map((id) => byId.get(id)).filter(Boolean);
    const {missingNoOffer, missingShipping} = guidePriceStatus(parts, {prices, now});
    const missing = [...missingNoOffer, ...missingShipping].map((part) => part.id);
    return missing.length ? [`[ALERTA ejemplos] «${name}»: sin total completo (faltan ${missing.join(', ')})`] : [];
  });
}

function guideCategoryLinks(parts) {
  const types = new Set(parts.map((part) => part.type));
  const links = categoryPages
    .filter(([type]) => types.has(type))
    .map(([type, plural]) => `<a href="${categoryPath(type)}">${esc(plural.toLowerCase())}</a>`);
  if (!links.length) return '';
  const cpuBenchmarks = types.has('cpu')
    ? ' Para comparar procesadores, revisa los <a href="/#gaming-cpu">benchmarks de CPU</a>.'
    : '';
  return `        <p>Explora las fichas de cada categoría: ${links.join(', ')}. Abre el <a href="/#catalogo-real">catálogo real</a> para comparar más modelos, consulta los <a href="/#gaming">benchmarks de gaming</a>${cpuBenchmarks} y prueba el montaje en el <a href="/#real-builder">configurador</a>.</p>\n`;
}

function guideBenchmarkSection(build, examples) {
  if (!examples?.length) return '';
  const benchmarks = examples.map((example) => resolutionBenchmark(build, example));
  const campaign = benchmarks[0].campaign;
  const resolution = build.benchmarkResolution ?? '1440p';
  const dateText = campaign.date ? ` (${esc(campaign.date)})` : '';
  const figures = benchmarks.map((bench) =>
    `${esc(bench.game)} (${esc(bench.settings)}): ${fpsEs(bench.fps)} FPS medios, ${esc(bench.campaign.lowLabel.toLowerCase())} de ${fpsEs(bench.low)}`
  ).join('; ');
  return `        <h2>Rendimiento documentado en benchmarks</h2>
        <p>Las cifras salen de los <a href="/#gaming">benchmarks de gaming documentados</a> de PiezaClave, en concreto de la campaña <a href="${esc(campaign.url)}" rel="noopener noreferrer">«${esc(campaign.title)}»</a>${dateText}, a ${esc(resolution)} y sin generación de fotogramas, con reescalado en modo Calidad cuando el perfil lo indica. El equipo de esa campaña monta un ${esc(campaign.cpu)} y ${esc(campaign.ram)}, y publica FPS medios y ${esc(campaign.lowLabel.toLowerCase())}: son cifras de la gráfica en ese equipo, útiles para comparar, no una promesa de este montaje exacto, cuyo procesador y memoria son otros.</p>
        <p>Referencia documentada de la ${esc(build.benchmarkGpu)} a ${esc(resolution)} en la campaña «${esc(campaign.title)}»: ${figures}.</p>
`;
}

function guideFaqLd(guide) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: guide.faqs.map(([q, a]) => ({
      '@type': 'Question',
      name: q,
      acceptedAnswer: {'@type': 'Answer', text: a},
    })),
  };
}

// Qué gana y qué sacrifica cada escalón de presupuesto, con enlaces
// contextuales al escalón vecino y a la guía que resuelve la duda siguiente.
// Diferencia unas guías que comparten la mayoría de piezas entre sí.
function budgetTradeoffHtml(guide) {
  const link = (slug, label) => {
    const target = [...budgetGuides, ...valueGuides, ...resolutionGuides]
      .find((other) => other.slug === slug);
    return `<a href="${guidePath(target)}">${label}</a>`;
  };
  const texts = {
    'pc-gaming-800-euros': `Este es el escalón de entrada: ocho piezas para 1080p con ajustes contenidos y reescalado. Lo que sacrificas es margen: 16 GB de RAM, 500 GB de SSD y una placa A520 limitada a PCIe 3.0 y sin WiFi integrado. Si puedes estirar el presupuesto, la guía de ${link('pc-gaming-1000-euros', '1.000 €')} pone el salto en la gráfica, que es donde más se nota a 1080p; y si dudas entre gráficas vecinas, compáralas en la guía ${link('mejor-tarjeta-grafica-calidad-precio', '«Mejor tarjeta gráfica calidad precio»')}.`,
    'pc-gaming-1000-euros': `Frente a la guía de ${link('pc-gaming-800-euros', '800 €')}, aquí el salto está en la gráfica: la RX 7600 de 8 GB permite 1080p con ajustes altos sin depender tanto del reescalado. Lo que sacrificas es plataforma: AM4 con DDR4 y una placa A520 limitada a PCIe 3.0, sin WiFi integrado. Si tu monitor es 1440p, esta guía se queda corta y te conviene la de ${link('pc-gaming-1500-euros', '1.500 €')} o la guía ${link('pc-gaming-1440p', '«PC gaming para 1440p»')}; si dudas entre gráficas vecinas, compáralas en la guía ${link('mejor-tarjeta-grafica-calidad-precio', '«Mejor tarjeta gráfica calidad precio»')}.`,
    'pc-gaming-1500-euros': `Frente a la guía de ${link('pc-gaming-1000-euros', '1.000 €')}, el salto es de resolución: la RX 9060 XT de 16 GB abre 1440p con VRAM de sobra y el SSD sube a 1 TB. Lo que sacrificas sigue siendo plataforma y memoria: AM4 con DDR4, 16 GB y placa A520 a PCIe 3.0. Si además haces streaming o edición, la guía de ${link('pc-gaming-2000-euros', '2.000 €')} añade núcleos y 32 GB; y la guía ${link('pc-gaming-1440p', '«PC gaming para 1440p»')} ordena los montajes por nivel según tu monitor.`,
    'pc-gaming-2000-euros': `Frente a la guía de ${link('pc-gaming-1500-euros', '1.500 €')}, aquí ganas procesador de ocho núcleos, 32 GB de RAM y una RTX 5070 para 1440p con margen y DLSS. La decisión incómoda es seguir en AM4 con DDR4 a este presupuesto: se hace para que el dinero vaya a la gráfica, pero cierra la actualización futura de procesador sin cambiar placa y memoria. Si eso te importa más que el último escalón de gráfica, paga la plataforma AM5 y baja un nivel de GPU; la guía ${link('mejor-procesador-calidad-precio', '«Mejor procesador calidad precio»')} ordena esa elección por plataforma. Si tu monitor es 4K, mira la guía de ${link('pc-gaming-2500-euros', '2.500 €')}.`,
    'pc-gaming-2500-euros': `Frente a la guía de ${link('pc-gaming-2000-euros', '2.000 €')}, casi todo el salto va a la RTX 5070 Ti de 16 GB: 1440p a tasas altas y 4K con DLSS. Lo que sacrificas es lo mismo que en el escalón anterior, pero más visible a este precio: AM4 con DDR4 cierra la actualización de procesador sin cambiar placa y memoria. Para quien priorice esa actualización, compensa AM5 aunque la gráfica baje un escalón; la guía ${link('mejor-tarjeta-grafica-calidad-precio', '«Mejor tarjeta gráfica calidad precio»')} compara las gráficas vecinas y la guía ${link('pc-gaming-1440p', '«PC gaming para 1440p»')} sitúa este montaje frente a los niveles inferiores.`,
  };
  const text = texts[guide.slug];
  if (!text) return '';
  return `        <h2>Qué ganas y qué sacrificas en este escalón</h2>\n        <p>${text}</p>\n`;
}

export function guidePage(guide, parts, version, {prices = publishedPrices, now = Date.now()} = {}) {
  const byId = new Map(parts.map((part) => [part.id, part]));
  const duplicated = duplicatedTitleIds(parts);
  const alternatives = guide.alternatives ?? {};
  const items = guide.parts.map(([id, role, why]) => {
    const part = byId.get(id);
    if (!part) throw Error('Guía ' + guide.slug + ' con pieza fuera del catálogo: ' + id);
    let alternative = null;
    if (alternatives[id]) {
      const altPart = byId.get(alternatives[id][0]);
      if (!altPart) throw Error('Guía ' + guide.slug + ' con alternativa fuera del catálogo: ' + alternatives[id][0]);
      if (altPart.browseOnly) throw Error('Guía ' + guide.slug + ' con alternativa no seleccionable: ' + altPart.id);
      alternative = {part: altPart, why: alternatives[id][1]};
    }
    return {part, role, why, alternative};
  });
  const path = guidePath(guide);
  const description = metaDescription(guide.meta);
  const buildUrl = catalogBuildUrl(guideSelection(guide, parts), site + '/');
  const buildHref = buildUrl ? buildUrl.slice(site.length) : '/#real-builder';
  const org = organizationLd();
  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'Article',
      '@id': site + path + '#article',
      headline: 'PC gaming por ' + guide.budget + ': montaje recomendado',
      description,
      inLanguage: 'es-ES',
      url: site + path,
      mainEntityOfPage: {'@type': 'WebPage', '@id': site + path},
      isPartOf: {'@id': websiteId},
      image: brandOgImage,
      articleSection: 'Guías de montaje por presupuesto',
      dateModified: guidesUpdatedOn,
      author: org,
      publisher: org,
    },
    {
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      name: 'Componentes del montaje de ' + guide.budget,
      numberOfItems: items.length,
      itemListOrder: 'https://schema.org/ItemListOrderAscending',
      itemListElement: items.map(({part}, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        name: partDisplayName(part, duplicated.has(part.id)),
        url: site + partPath(part),
      })),
    },
    breadcrumbLd([['Inicio', '/'], ['Guías', '/guias/'], ['PC gaming por ' + guide.budget, path]]),
    guideFaqLd(guide),
  ];
  const others = budgetGuides.filter((other) => other.slug !== guide.slug);
  return head({title: guide.title, description, path, jsonLd, version, ogType: 'article', pageContext: {page_type: 'guide', guide_slug: guide.slug}}) + `    <main class="static-page" id="contenido" tabindex="-1">
      ${breadcrumbHtml([['Inicio', '/'], ['Guías', '/guias/'], ['PC gaming por ' + guide.budget]])}
      <p class="static-kicker">Guía de montaje</p>
      <h1>PC gaming por ${esc(guide.budget)}: montaje recomendado</h1>
      <p class="static-summary">${esc(guide.summary)}</p>
${guideBuildHtml(items.map((item) => ({...item, name: partDisplayName(item.part, duplicated.has(item.part.id))})), {prices, now, buildHref})}${guide.benchmarks?.length ? guideFpsHtml(guide.benchmarkGpu, guide.benchmarkResolution ?? '1440p', guide.benchmarks.map((example) => resolutionBenchmark(guide, example))) : ''}      <section class="static-editorial">
        <h2>Por qué estas piezas y qué puedes cambiar</h2>
        <ul>
${items.map((item) => guideItemHtml(item, duplicated)).join('\n')}
        </ul>
${guide.intro.map((text) => `        <p>${esc(text)}</p>`).join('\n')}
${budgetTradeoffHtml(guide)}        <p>El presupuesto de ${esc(guide.budget)} es orientativo y se refiere solo a la torre: los precios de tienda de cada ficha pueden cambiar, y cada tienda marca los suyos. Antes de comprar, abre el equipo en el <a href="/#real-builder">configurador</a> para comprobar la compatibilidad entre piezas y ajustar lo que necesites.</p>
${moreHtml('Ver el precio por tienda', guidePriceSection(items.map(({part}) => part), {prices, now}))}${moreHtml('De dónde salen estos FPS', guideBenchmarkSection(guide, guide.benchmarks))}${guideCategoryLinks(items.map(({part}) => part))}      </section>
      <section class="static-editorial static-faq">
        <h2>Preguntas frecuentes</h2>
${guide.faqs.map(([q, a]) => `        <h3>${esc(q)}</h3>\n        <p>${esc(a)}</p>`).join('\n')}
      </section>
      <p class="static-evidence">Guía revisada: ${guidesUpdatedVisible}. Montaje orientativo con especificaciones verificadas contra la documentación oficial del fabricante.</p>
      <section class="static-editorial">
        <h2>Otras guías</h2>
        <ul class="static-list">
${others.map((other) => `          <li><a href="${guidePath(other)}">PC gaming por ${esc(other.budget)}</a></li>`).join('\n')}
${valueGuides.map((other) => `          <li><a href="${guidePath(other)}">${esc(other.heading)}</a></li>`).join('\n')}
${resolutionGuides.map((other) => `          <li><a href="${guidePath(other)}">${esc(other.heading)}</a></li>`).join('\n')}
${usageGuides.map((other) => `          <li><a href="${guidePath(other)}">${esc(other.heading)}</a></li>`).join('\n')}
${howToGuides.map((other) => `          <li><a href="${guidePath(other)}">${esc(other.heading)}</a></li>`).join('\n')}
        </ul>
      </section>
    </main>
` + foot(version);
}

// Guías por resolución y uso: intención de búsqueda («pc gaming 1440p»)
// que ni el presupuesto ni la calidad precio por pieza cubren. Montajes
// completos reales por nivel, cada uno precargado en el configurador con
// catalogBuildUrl; las cifras de rendimiento salen de los benchmarks
// documentados del repo (gaming-data.js + gaming-campaigns.js) y se
// resuelven al generar: si el juego, el perfil o la gráfica dejan de
// existir en la campaña citada, la generación falla en vez de publicar
// una cifra huérfana. Sin precios ni disponibilidad.
export const resolutionGuides = [
  {
    slug: 'pc-gaming-1440p',
    heading: 'PC gaming para 1440p',
    title: 'PC gaming para 1440p: montajes recomendados | PiezaClave',
    summary: 'Tres montajes para 1440p —RX 7600 8 GB, RX 9060 XT 16 GB y RTX 5070 Ti 16 GB— con benchmarks documentados por campaña y piezas enlazadas a su ficha.',
    meta: 'PC gaming para 1440p con tres montajes: RX 7600, RX 9060 XT 16 GB y RTX 5070 Ti, benchmarks documentados y precios de tienda observados.',
    intro: [
      'Jugar a 1440p (2560 × 1440) es el salto de nitidez más agradecido frente a 1080p sin exigir lo que pide 4K: hay un 78 % más de píxeles que a 1080p, así que el límite lo pone sobre todo la tarjeta gráfica y su memoria de vídeo. El procesador sigue importando, sobre todo si tu monitor es de alta frecuencia y buscas tasas muy altas, pero a 1440p el gasto rinde más en la gráfica que en subir un escalón de CPU.',
      'Esta guía propone tres montajes completos por nivel —entrada, equilibrado y alto— con modelos reales del catálogo enlazados a su ficha verificada y precargados en el configurador para que compruebes la compatibilidad y los ajustes. El total de cada nivel se calcula con los precios observados en PCBox, Beep y Neobyte, mezclando tiendas y sumando un envío por tienda, con su fecha de observación. Los precios cambian a diario: usa los niveles para repartir el gasto y contrasta el precio del día de cada pieza antes de comprar. Si tu monitor es 1080p, estos equipos van sobrados y te conviene mirar las guías por presupuesto; si es 4K, el nivel alto es el punto de partida y el reescalado (DLSS, FSR o XeSS según el fabricante) pasa a ser imprescindible en muchos títulos.',
    ],
    criteria: [
      'Gráfica y VRAM primero: a 1440p con texturas altas, 12 GB son el mínimo cómodo y 16 GB dan margen para años; 8 GB obligan a bajar texturas en juegos recientes aunque el chip rinda.',
      'Monitor y hercios: un 1440p de 60-75 Hz se llena con el nivel de entrada en muchos títulos; uno de 144-180 Hz aprovecha el equilibrado y el alto. No pagues por tasas que tu pantalla no muestra.',
      'Procesador sin exceso: un modelo moderno de 6 u 8 núcleos acompaña bien a estas gráficas a 1440p; la caché 3D apilada (X3D) se nota sobre todo buscando tasas altas o en juegos muy dependientes de CPU.',
      'Memoria y SSD: 16 GB DDR4 en los niveles de entrada y equilibrado y 32 GB en el alto son la base de estos montajes; un SSD NVMe de 1 TB evita esperas en cargas. Ajusta capacidad y plataforma según el precio observado.',
      'Fuente y caja según la gráfica: cada nivel dimensiona la fuente para su tarjeta y comprueba que la longitud cabe en la caja; el configurador repite ambas comprobaciones si cambias una pieza.',
      'Reescalado según tus juegos: DLSS en NVIDIA y FSR en AMD alargan la vida útil a 1440p, pero su calidad y presencia varían por título; revisa los benchmarks documentados de tus juegos antes de decidir entre chips vecinos.',
    ],
    builds: [
      {
        name: 'Entrada a 1440p',
        why: 'Para un monitor 1440p de 60-100 Hz o para jugar con ajustes medios-altos apoyándote en FSR cuando el título aprieta. La RX 7600 de 8 GB es la opción de entrada con precio vivo; asume bajar texturas en los juegos que piden más de 8 GB.',
        benchmarkGpu: 'RX 7600',
        benchmarks: [
          ['Cyberpunk 2077', 'Ultra · DLSS 4.0 Calidad/FSR 4.1 Calidad/FSR 3.1 Calidad/XeSS Ultra Calidad'],
          ['Alan Wake 2', 'Detalles máximos · DLSS 4.0 Calidad/FSR 2 Calidad'],
        ],
        parts: [
          ['ryzen-5600', 'Procesador', 'Seis núcleos y doce hilos Zen 3 en AM4, suficiente para acompañar a la RX 7600 a 1440p con 65 W de TDP.'],
          ['asus-prime-a520m-r', 'Placa base', 'A520 micro-ATX con DDR4, una ranura M.2 y cuatro SATA; sin WiFi integrado y con la gráfica y la ranura M.2 limitadas a PCIe 3.0.'],
          ['gskill-aegis-16-3200', 'Memoria RAM', '16 GB DDR4-3200 en dos módulos de 8 GB con XMP 2.0 y 31,2 mm de altura.'],
          ['gigabyte-rx7600-gaming-oc-8g', 'Tarjeta gráfica', 'RX 7600 de 8 GB, 282 mm y un PCIe de 8 pines; para 1440p con ajustes medios-altos y FSR.'],
          ['kingston-nv3-1tb', 'Almacenamiento', 'SSD NVMe Gen4 de 1 TB para sistema y biblioteca de juegos.'],
          ['gigabyte-p650g-pg5', 'Fuente de alimentación', '650 W 80 PLUS Gold ATX 3.1 con conector de 16 pines y un cable PCIe 6+2; margen para esta gráfica.'],
          ['deepcool-cc360-argb-white', 'Caja', 'Caja micro-ATX con tres ventiladores ARGB, GPU hasta 320 mm y fuente ATX hasta 160 mm.'],
          ['deepcool-ag400-g2', 'Refrigeración', 'Torre de 152 mm con cuatro heatpipes y ventilador de 120 mm para un procesador de 65 W.'],
        ],
        alternatives: {
          'ryzen-5600': ['ryzen-5700x', 'Ocho núcleos y dieciséis hilos Zen 3 en AM4; más margen para juegos y multitarea.'],
          'asus-prime-a520m-r': ['asus-tuf-b550m-plus-wifi-ii', 'B550 micro-ATX con WiFi 6, dos ranuras M.2 y VRM reforzado; permite PCIe 4.0 con un procesador compatible.'],
          'gskill-aegis-16-3200': ['kingston-fury-32-3200', '32 GB DDR4-3200 en dos módulos de 16 GB: más margen para multitarea.'],
          'gigabyte-rx7600-gaming-oc-8g': ['gigabyte-rx9060xt-gaming-oc-8g', 'RX 9060 XT de 8 GB con un PCIe de 8 pines y 281 mm; más rendimiento a 1440p, aunque también se queda en 8 GB de VRAM.'],
          'kingston-nv3-1tb': ['msi-spatium-m450-1tb', 'NVMe Gen4 de 1 TB alternativo; compara el precio del día.'],
          'gigabyte-p650g-pg5': ['fsp-vita-gd-750w', '750 W 80 PLUS Gold ATX 3.1 con conector 12V-2x6 y cuatro terminales PCIe 6+2; más margen.'],
          'deepcool-cc360-argb-white': ['montech-x2-plus-black', 'Torre ATX y micro-ATX con tres ventiladores incluidos, GPU hasta 305 mm y fuente hasta 160 mm. Su USB-C frontal queda sin servicio: la placa no tiene ese conector.'],
          'deepcool-ag400-g2': ['bequiet-pure-rock-3-black', 'Torre de 154 mm con ventilador de 120 mm; un paso más de refrigeración.'],
        },
      },
      {
        name: 'Equilibrado para 1440p de alta frecuencia',
        why: 'El nivel pensado para un monitor 1440p de 144 Hz o más con ajustes altos: la RX 9060 XT de 16 GB aporta VRAM y FSR, con un Ryzen 7 5700X y 32 GB DDR4. Es el equilibrio entre memoria, rendimiento y precio observado; si prefieres DLSS, la alternativa RTX 5060 Ti 16 GB es directa.',
        benchmarkGpu: 'RX 9060 XT 16 GB',
        benchmarks: [
          ['Cyberpunk 2077', 'Ultra · DLSS 4.0 Calidad/FSR 4.1 Calidad/FSR 3.1 Calidad/XeSS Ultra Calidad'],
          ['Alan Wake 2', 'Detalles máximos · DLSS 4.0 Calidad/FSR 2 Calidad'],
        ],
        parts: [
          ['ryzen-5700x', 'Procesador', 'Ocho núcleos y dieciséis hilos Zen 3 en AM4 con 65 W de TDP; margen para juegos y multitarea.'],
          ['asus-tuf-b550m-plus-wifi-ii', 'Placa base', 'B550 micro-ATX con WiFi 6, dos ranuras M.2 y VRM reforzado.'],
          ['kingston-fury-32-3200', 'Memoria RAM', '32 GB DDR4-3200 en dos módulos de 16 GB con XMP 2.0 y 34 mm de altura.'],
          ['gigabyte-rx9060xt-gaming-oc', 'Tarjeta gráfica', 'RX 9060 XT de 16 GB, 281 mm y un PCIe de 8 pines; para 1440p con ajustes altos y FSR.'],
          ['kingston-nv3-1tb', 'Almacenamiento', 'SSD NVMe Gen4 de 1 TB para sistema y biblioteca de juegos.'],
          ['gigabyte-p650g-pg5', 'Fuente de alimentación', '650 W 80 PLUS Gold ATX 3.1 con conector de 16 pines y un cable PCIe 6+2.'],
          ['deepcool-cc360-argb-white', 'Caja', 'Caja micro-ATX con tres ventiladores ARGB, GPU hasta 320 mm y fuente ATX hasta 160 mm.'],
          ['bequiet-pure-rock-3-black', 'Refrigeración', 'Torre de 154 mm con ventilador de 120 mm; suficiente para un procesador de 65 W.'],
        ],
        alternatives: {
          'ryzen-5700x': ['ryzen-5800x', 'Ocho núcleos y dieciséis hilos Zen 3 con 105 W de TDP; más margen para trabajo pesado.'],
          'asus-tuf-b550m-plus-wifi-ii': ['asus-tuf-b550m-plus', 'B550 micro-ATX con dos ranuras M.2 y cuatro SATA; sin WiFi integrado.'],
          'kingston-fury-32-3200': ['gskill-aegis-32-3200', '32 GB DDR4-3200 en dos módulos de 16 GB con 31,2 mm de altura y XMP 2.0.'],
          'gigabyte-rx9060xt-gaming-oc': ['asus-dual-5060ti-o16g', 'RTX 5060 Ti de 16 GB con DLSS, 229 mm y 550 W recomendados; misma VRAM y otra tecnología de reescalado.'],
          'kingston-nv3-1tb': ['msi-spatium-m450-1tb', 'NVMe Gen4 de 1 TB alternativo; compara el precio del día.'],
          'gigabyte-p650g-pg5': ['fsp-vita-gd-750w', '750 W 80 PLUS Gold ATX 3.1 con conector 12V-2x6 y cuatro terminales PCIe 6+2; más margen.'],
          'deepcool-cc360-argb-white': ['montech-x2-plus-black', 'Torre ATX y micro-ATX con tres ventiladores incluidos, GPU hasta 305 mm y fuente hasta 160 mm. Su USB-C frontal queda sin servicio: la placa no tiene ese conector.'],
          'bequiet-pure-rock-3-black': ['thermalright-peerless-assassin-120-se-argb', 'Doble torre de 155 mm y seis tubos con dos ventiladores ARGB; comprueba la holgura sobre la RAM.'],
        },
      },
      {
        name: 'Alto: 1440p a tasas elevadas y margen para 4K',
        why: 'Para exprimir un monitor 1440p de alta frecuencia con ajustes altos y tener margen si mañana cambias a 4K con DLSS. La RTX 5070 Ti suma 16 GB de VRAM y el Ryzen 7 5800X acompaña cuando el juego también aprovecha la CPU.',
        benchmarkGpu: 'RTX 5070 Ti',
        benchmarks: [
          ['Cyberpunk 2077', 'Ultra · DLSS 4.0 Calidad/FSR 4.1 Calidad/FSR 3.1 Calidad/XeSS Ultra Calidad'],
          ['Alan Wake 2', 'Detalles máximos · DLSS 4.0 Calidad/FSR 2 Calidad'],
        ],
        parts: [
          ['ryzen-5800x', 'Procesador', 'Ocho núcleos y dieciséis hilos Zen 3 en AM4 con 105 W de TDP; margen para jugar y multitarea.'],
          ['asrock-b550-pg-velocita', 'Placa base', 'B550 ATX con dos ranuras M.2 NVMe, seis SATA, cuatro ranuras DDR4 y USB-C frontal de 10 Gbit/s; sin WiFi integrado.'],
          ['kingston-fury-32-3200', 'Memoria RAM', '32 GB DDR4-3200 en dos módulos de 16 GB con perfil XMP 2.0 y 34 mm de altura.'],
          ['pny-5070ti-triple-fan-oc', 'Tarjeta gráfica', 'RTX 5070 Ti de 16 GB, 299,5 mm y conector de 16 pines; para 1440p a tasas altas y 4K con DLSS.'],
          ['kingston-nv3-1tb', 'Almacenamiento', 'SSD NVMe Gen4 de 1 TB para sistema, juegos y grabaciones.'],
          ['fsp-vita-gd-750w', 'Fuente de alimentación', '750 W 80 PLUS Gold ATX 3.1 con conector 12V-2x6 y cuatro terminales PCIe 6+2; la recomendación de la RTX 5070 Ti.'],
          ['bequiet-pure-base-501-black', 'Caja', 'Torre con GPU hasta 368 mm, disipador hasta 178 mm y fuente hasta 200 mm; margen para una gráfica de 299,5 mm.'],
          ['bequiet-pure-rock-3-black', 'Refrigeración', 'Torre de 154 mm con ventilador de 120 mm; suficiente para un procesador de 105 W.'],
        ],
        alternatives: {
          'ryzen-5800x': ['ryzen-5700x', 'Ocho núcleos y dieciséis hilos Zen 3 con 65 W de TDP y precio algo menor; más fácil de refrigerar.'],
          'asrock-b550-pg-velocita': ['msi-mag-b550m-mortar-wifi', 'B550 micro-ATX con dos ranuras M.2, cuatro SATA y WiFi integrado; su USB-C frontal es de 5 Gbit/s.'],
          'kingston-fury-32-3200': ['gskill-aegis-32-3200', '32 GB DDR4-3200 en dos módulos de 16 GB con 31,2 mm de altura y XMP 2.0.'],
          'pny-5070ti-triple-fan-oc': ['gigabyte-rx9070-gaming-oc', 'RX 9070 de 16 GB con FSR y dos conectores PCIe de 8 pines; alternativa más económica con recomendación de 750 W.'],
          'kingston-nv3-1tb': ['kingston-nv3-2tb', '2 TB NVMe Gen4 para una biblioteca amplia y grabaciones.'],
          'fsp-vita-gd-750w': ['gigabyte-ud750gm-pg5-v2', '750 W 80 PLUS Gold modular ATX 3.1 con 12V-2x6 y cuatro terminales PCIe 6+2 en dos cables.'],
          'bequiet-pure-base-501-black': ['montech-x2-plus-black', 'Torre ATX más compacta con tres ventiladores; comprueba que la GPU de 299,5 mm cabe en sus 305 mm.'],
          'bequiet-pure-rock-3-black': ['thermalright-peerless-assassin-120-se-argb', 'Doble torre de 155 mm y seis tubos con dos ventiladores ARGB; comprueba la holgura sobre la RAM.'],
        },
      },
    ],
    faqs: [
      ['¿Qué tarjeta gráfica necesito para jugar a 1440p?', 'A los precios observados, la RX 7600 de 8 GB es la opción de entrada con FSR y texturas contenidas; la RX 9060 XT de 16 GB o la RTX 5060 Ti de 16 GB cubren 1440p con ajustes altos y más margen de VRAM; y la RTX 5070 Ti o la RX 9070 XT afrontan tasas altas y 4K con reescalado. La VRAM importa: 8 GB obligan a bajar texturas, 12 GB son el mínimo cómodo y 16 GB dan tranquilidad.'],
      ['¿Merece la pena saltar de 1080p a 1440p?', 'En un monitor de 27 pulgadas la mejora de nitidez se nota mucho en juegos y en texto, a cambio de exigir bastante más a la gráfica. Si tu pantalla es 1080p de alta frecuencia y juegas a esports, la fluidez puede compensar más que la resolución; si renuevas monitor y equipo a la vez, 1440p es hoy el equilibrio entre calidad y exigencia.'],
      ['¿Y si mi monitor es 4K?', 'El nivel alto de esta guía es el punto de partida para 4K con reescalado en muchos títulos, pero no esperes las mismas tasas que a 1440p: hay un 125 % más de píxeles. Para 4K con ajustes altos sin depender tanto del reescalado hay que mirar la gama superior de gráfica y una fuente acorde.'],
      ['¿Cuánto procesador necesito a 1440p?', 'Menos que a 1080p buscando tasas extremas, porque la gráfica limita antes. Un modelo moderno de 6 u 8 núcleos acompaña a los niveles de entrada y equilibrado; el Ryzen 7 5800X del nivel alto se justifica con monitor de alta frecuencia, juegos dependientes de CPU o si además haces streaming.'],
      ['¿Cómo se calcula el precio de cada nivel?', 'Se elige para cada pieza la oferta más barata vigente entre PCBox, Beep, Neobyte y MediaMarkt y se suma un envío por tienda, no por pieza; cada nivel muestra su total con fecha de observación. Si una pieza no tiene oferta vigente, se indica y no se inventa un importe.'],
      ['¿Los FPS citados son los que dará mi montaje?', 'No exactamente: son las cifras de cada gráfica en el equipo de la campaña citada, con su procesador, memoria, drivers y ajustes concretos, y sin generación de fotogramas. Sirven para comparar niveles entre sí con la misma metodología, no como promesa de un montaje concreto; tu resultado variará con procesador, memoria, drivers y ajustes.'],
    ],
  },
];

// Guías por uso: intención de búsqueda («pc para streaming», «pc gaming
// silencioso») que ni el presupuesto ni la resolución cubren. Mismo patrón
// de montajes por nivel que las guías por resolución, con la campaña y la
// resolución de cada cifra declaradas por montaje. El codificador por
// hardware no consta en las fichas del catálogo: el dato NVENC/AV1 de las
// gráficas elegidas se verificó en las especificaciones oficiales de
// NVIDIA para el chip y la guía lo declara con enlace a esa fuente, sin
// atribuirlo a la ficha. Tampoco consta el ruido: el catálogo no documenta
// dBA de forma sistemática, así que la guía de ruido es de criterios
// (TDP, tamaños y márgenes que sí constan en ficha) y no promete silencio
// ni cifras de ruido de ningún modelo concreto.
export const usageGuides = [
  {
    slug: 'pc-streaming-gaming',
    criteriaHeading: 'Qué mirar antes de montar para streaming',
    heading: 'PC para streaming y gaming',
    title: 'PC para streaming y gaming: montajes | PiezaClave',
    benchmarkContext: 'jugando sin emitir y ',
    extraNote: `        <p>Sobre el codificador: las fichas de PiezaClave no documentan el bloque de codificación de vídeo. Que la RTX 5060 y la RTX 5070 montan un codificador NVENC de 9.ª generación con codificación AV1 consta en las especificaciones oficiales de NVIDIA para la <a href="https://www.nvidia.com/en-eu/geforce/graphics-cards/50-series/rtx-5060-family/" rel="noopener noreferrer">familia RTX 5060</a> y la <a href="https://www.nvidia.com/en-eu/geforce/graphics-cards/50-series/rtx-5070-family/" rel="noopener noreferrer">familia RTX 5070</a>; compruébalo ahí o en la documentación del fabricante antes de comprar un modelo concreto.</p>\n`,
    closingSubject: 'tu uso',
    closingGuides: ['gpu', 'cpu'],
    summary: 'Dos montajes para jugar y emitir a la vez, con RTX 5060 o RTX 5070, codificador NVENC con AV1 y 32 GB DDR5.',
    meta: 'PC para streaming y gaming con dos montajes: RTX 5060 y RTX 5070 con NVENC y AV1, 32 GB DDR5 y benchmarks documentados.',
    intro: [
      'Emitir en directo mientras juegas añade una segunda tarea permanente al equipo: codificar el vídeo que ven tus espectadores. La decisión que más se nota no es subir un escalón de procesador, sino codificar por hardware con el bloque dedicado de la tarjeta gráfica (NVENC en NVIDIA): ese bloque trabaja en paralelo al juego y deja el procesador libre, mientras que codificar por CPU (x264) compite con el propio juego por los mismos núcleos y puede costar fluidez justo en los momentos de más acción.',
      'Esta guía propone dos montajes completos —entrada para jugar y emitir a 1080p y equilibrado con margen para 1440p, edición y multitarea— con modelos reales del catálogo enlazados a su ficha verificada y precargados en el configurador. Los precios de tienda de cada ficha pueden cambiar, y el presupuesto de la torre no es todo el gasto: monitores, micrófono, cámara e iluminación van aparte, y tu conexión de subida manda tanto como el equipo, porque la calidad que puedes emitir la limita el ancho de banda disponible.',
    ],
    criteria: [
      'Codificador por hardware primero: NVENC en NVIDIA y sus equivalentes en AMD e Intel codifican en un bloque dedicado sin cargar el procesador. La codificación por CPU (x264) puede dar más calidad por bitrate en ajustes exigentes, pero resta núcleos al juego; déjala como alternativa si tu procesador va sobrado.',
      'Códec según la plataforma: AV1 comprime mejor que H.264 a igual bitrate, pero no todas las plataformas ni reproductores lo aceptan todavía; H.264 sigue siendo el denominador común. Comprueba qué códecs admite el servicio donde emites antes de pagar por un codificador concreto.',
      'El codificador no consta en las fichas: las fichas del catálogo documentan chip, VRAM, consumo y tamaño, no el bloque de codificación. Verifica generación y códecs del codificador en la documentación oficial del fabricante del chip, como hace esta guía con NVIDIA, y no des por hecho el dato de un modelo por parecido con otro.',
      '32 GB de RAM como base: juego, programa de emisión con sus escenas y fuentes, navegador con el chat y Discord conviven a la vez. Con 16 GB el sistema empieza a tirar de disco y aparecen tirones que se notan en directo.',
      'Procesador con margen, no desproporcionado: con codificación por hardware, un modelo moderno de 6 núcleos acompaña al nivel de entrada; los 8 núcleos del equilibrado dan aire para edición de vídeo, multitarea pesada o codificar por CPU en momentos puntuales.',
      'Doble monitor y salidas de vídeo: un segundo monitor para el chat y el programa de emisión es la mejora de comodidad más rentable, pero comprueba en la ficha de la gráfica que sus salidas cubren tus dos pantallas y sus frecuencias. Para emitir desde el mismo PC no necesitas capturadora; solo hace falta si la fuente es una consola u otro equipo.',
      'Almacenamiento y red: un SSD NVMe amplio guarda juegos y grabaciones locales de tus directos, que ocupan mucho; y emite por cable Ethernet siempre que puedas, porque el WiFi es la fuente más habitual de cortes y pérdida de fotogramas en la emisión.',
    ],
    builds: [
      {
        name: 'Entrada: jugar y emitir a 1080p',
        why: 'Para empezar a emitir jugando a 1080p sin que la codificación robe fluidez: la RTX 5060 aporta el codificador NVENC y DLSS, y el procesador de 6 núcleos queda libre para el juego. Su límite es la VRAM: 8 GB obligan a bajar texturas en algunos juegos recientes, así que si tu biblioteca es exigente o tu monitor es 1440p, mira el nivel equilibrado.',
        benchmarkCampaign: 'cb-rtx5060-2025-06-02',
        benchmarkResolution: '1080p',
        benchmarkGpu: 'RTX 5060',
        benchmarks: [
          ['Call of Duty: Black Ops 6', 'Extremo · teselación completa · DLSS/FSR Calidad'],
          ['Kingdom Come: Deliverance II', 'Ultra · DLSS/FSR Calidad'],
        ],
        parts: [
          ['ryzen-7600', 'Procesador', 'Seis núcleos Zen 4 en AM5; con NVENC codificando, no necesita compartir núcleos con la emisión.'],
          ['msi-pro-b650m-a-wifi', 'Placa base', 'B650 micro-ATX con WiFi y memoria DDR5; para emitir, conecta por cable si puedes.'],
          ['corsair-vengeance-32-6000-cl30', 'Memoria RAM', '32 GB DDR5-6000 CL30 para juego, programa de emisión y navegador a la vez.'],
          ['asus-5060-dual-oc', 'Tarjeta gráfica', 'RTX 5060 de 8 GB con DLSS y codificador NVENC con AV1 según las especificaciones oficiales de NVIDIA para el chip.'],
          ['western-digital-sn770-1tb', 'Almacenamiento', 'SSD NVMe Gen4 de 1 TB para sistema, juegos y grabaciones de directos.'],
          ['corsair-rm650e-2025', 'Fuente de alimentación', '650 W con margen para este conjunto.'],
          ['corsair-4000d-airflow-black', 'Caja', 'Frontal de malla y montaje cómodo.'],
          ['noctua-nh-u12s-redux', 'Refrigeración', 'Torre de aire de 158 mm con ventilador PWM de 120 mm para un procesador de 65 W.'],
        ],
      },
      {
        name: 'Equilibrado: 1440p, edición y multitarea',
        why: 'El nivel para jugar a 1440p mientras emites, editar los vídeos del canal y no quedarte corto de procesador: 8 núcleos dan margen a la multitarea y a la codificación por CPU si un día la necesitas, y la RTX 5070 suma VRAM y DLSS para ajustes altos. El SSD de 2 TB evita desinstalar juegos para guardar grabaciones.',
        benchmarkCampaign: 'cb-parcours-2026',
        benchmarkResolution: '1440p',
        benchmarkGpu: 'RTX 5070',
        benchmarks: [
          ['Cyberpunk 2077', 'Ultra · DLSS 4.0 Calidad/FSR 4.1 Calidad/FSR 3.1 Calidad/XeSS Ultra Calidad'],
          ['Alan Wake 2', 'Detalles máximos · DLSS 4.0 Calidad/FSR 2 Calidad'],
        ],
        parts: [
          ['ryzen-9700x', 'Procesador', 'Ocho núcleos Zen 5 en AM5 con TDP de 65 W: margen para streaming, edición y multitarea sin disparar consumo.'],
          ['asrock-b850-steel-legend-wifi', 'Placa base', 'B850 ATX con WiFi y ranuras M.2 de sobra para ampliar almacenamiento.'],
          ['corsair-vengeance-32-6000-cl30', 'Memoria RAM', '32 GB DDR5-6000 CL30; si la edición se vuelve trabajo pesado, 64 GB es la ampliación natural.'],
          ['asus-5070-dual-oc', 'Tarjeta gráfica', 'RTX 5070 de 12 GB con DLSS y codificador NVENC con AV1 según las especificaciones oficiales de NVIDIA para el chip.'],
          ['samsung-990-pro-2tb', 'Almacenamiento', 'SSD NVMe Gen4 de 2 TB para biblioteca amplia y grabaciones locales.'],
          ['corsair-rm750e-2025', 'Fuente de alimentación', '750 W ATX 3.1 con conector 12V-2x6 nativo, la potencia recomendada para esta gráfica.'],
          ['corsair-4000d-airflow-black', 'Caja', 'Frontal de malla con espacio para una gráfica larga.'],
          ['noctua-nh-u12a', 'Refrigeración', 'Torre de aire de alto rendimiento con dos ventiladores de 120 mm y sin interferir con la memoria RAM.'],
        ],
      },
    ],
    faqs: [
      ['¿NVENC o codificar por CPU con x264?', 'Para la mayoría, NVENC: el bloque dedicado de la gráfica codifica sin restar núcleos al juego y la pérdida de calidad frente a x264 en ajustes exigentes es pequeña a los bitrates habituales de emisión. x264 solo compensa si tu procesador va muy sobrado, tu conexión de subida es justa y buscas exprimir cada bit, aceptando que el juego y la codificación compiten por la CPU.'],
      ['¿AV1 o H.264 para emitir?', 'AV1 ofrece mejor calidad a igual bitrate y las dos gráficas de esta guía lo codifican por hardware según NVIDIA, pero depende de que la plataforma donde emites lo acepte y de que tus espectadores puedan reproducirlo. Si el servicio solo admite H.264, emitirás en H.264 con el mismo NVENC sin problema: el códec no te obliga a cambiar de equipo.'],
      ['¿AMD o Intel sirven para streaming?', 'Sí: ambas marcas integran codificadores por hardware en sus gráficas actuales. Como las fichas del catálogo no documentan el bloque de codificación, verifica generación y códecs (H.264, HEVC, AV1) en la documentación oficial del fabricante del chip antes de decidir, igual que esta guía verifica NVENC en la de NVIDIA.'],
      ['¿Necesito capturadora o un segundo PC?', 'Para emitir lo que juegas en el mismo equipo, no: el programa de emisión captura el juego y NVENC codifica. La capturadora hace falta si la fuente es una consola, una cámara con salida HDMI o un segundo PC; y un PC dedicado solo a emitir es un lujo para canales grandes, no un requisito para empezar.'],
      ['¿Los FPS citados son los que dará mi montaje emitiendo?', 'No exactamente: son las cifras de cada gráfica jugando, sin emitir, en el equipo de la campaña citada en cada nivel, con su procesador, memoria, drivers y ajustes concretos. Codificar con NVENC carga poco el equipo, pero tu resultado variará con procesador, memoria, drivers, ajustes y la resolución y el bitrate de tu emisión.'],
    ],
  },
  {
    slug: 'pc-gaming-silencioso',
    criteriaHeading: 'Qué mirar antes de montar un PC gaming silencioso',
    heading: 'PC gaming silencioso',
    title: 'PC gaming silencioso: montajes recomendados | PiezaClave',
    benchmarkContext: '',
    extraNote: `        <p>Sobre el ruido: las fichas de PiezaClave no documentan el ruido en dBA de forma sistemática, ni el modo pasivo de la fuente, ni la parada de ventiladores de la gráfica. Esos datos solo valen si los documenta el fabricante del modelo concreto en su documentación oficial; esta guía razona con el TDP, los tamaños y los márgenes que sí constan en ficha y no promete un nivel de ruido para ninguno de los dos montajes.</p>\n`,
    closingSubject: 'tu prioridad',
    closingGuides: ['cooler', 'case', 'psu'],
    summary: 'Criterios para reducir el ruido —curvas de ventilador, refrigeración, caja y fuente— y dos montajes razonados por TDP, sin cifras de dBA inventadas.',
    meta: 'PC gaming silencioso sin promesas de dBA: criterios de ruido, curvas de ventilador y dos montajes con TDP y tamaños verificados en ficha.',
    intro: [
      'Un PC gaming hace ruido porque evacúa calor con ventiladores: cuanto más calor generan procesador y gráfica y menos superficie tienen sus disipadores, más rápido giran esos ventiladores y más se oyen. Por eso el silencio no se compra con una etiqueta, se consigue repartiendo bien el trabajo: piezas de consumo contenido, disipadores grandes, una caja que ventile sin esfuerzo y curvas de ventilador ajustadas a tu tolerancia, no a la de fábrica.',
      'Conviene declarar el límite de esta guía: el catálogo de PiezaClave no documenta el ruido en dBA de forma sistemática, así que aquí no encontrarás cifras de ruido de modelos concretos ni promesas de silencio. Lo que sí consta en las fichas —TDP de procesador y gráfica, altura y clase de radiador de la refrigeración, tamaños y márgenes de la caja, potencia y eficiencia de la fuente— permite razonar qué montaje debería necesitar ventiladores más lentos que otro. El resultado real dependerá también de la calidad y el ajuste de cada ventilador, del ruido eléctrico de la gráfica (coil whine), de la temperatura de tu habitación y de dónde coloques la torre, datos que ninguna ficha recoge.',
      'Esta guía propone dos montajes completos pensados con esos criterios —uno contenido en consumo para 1440p y otro con más rendimiento y más margen térmico— con modelos reales del catálogo enlazados a su ficha verificada y precargados en el configurador. Los precios de tienda de cada ficha pueden cambiar: usa los niveles para repartir el gasto y contrasta el precio del día de cada pieza antes de comprar.',
    ],
    criteria: [
      'El calor manda: el TDP que consta en la ficha del procesador y de la gráfica es el calor que hay que evacuar jugando. A igual refrigeración, una gráfica de 180 W necesita menos aire que una de 300 W; si el silencio es prioridad, renunciar a un escalón de gráfica suele notarse más que cualquier caja «insonorizada».',
      'Refrigeración grande, ventiladores lentos: como criterio general, más superficie de disipación (torre de aire alta y ancha, o radiador de 280/360 mm frente a uno de 120/240 mm) permite mover el mismo calor con ventiladores más grandes y lentos. Comprueba en la ficha la altura de la refrigeración frente al límite de la caja y su holgura sobre la RAM, o la clase de radiador frente a los anclajes que la caja declara. La refrigeración líquida añade una bomba, otra posible fuente de ruido que una torre de aire no tiene.',
      'La gráfica es la pieza que más se oye jugando: mira su TDP y el tamaño de su disipador en la ficha (longitud y grosor son una pista limitada, no una medida de ruido). Que sus ventiladores se paren en reposo o que tenga un modo de curva suave solo vale si lo documenta el fabricante del modelo concreto: no consta en las fichas del catálogo y no se puede dar por hecho por marca o gama. El coil whine, el zumbido eléctrico bajo carga, tampoco se puede predecir desde la ficha.',
      'Caja: flujo de aire antes que panel cerrado. Un frontal de malla baja las temperaturas internas y permite curvas más lentas; un panel sólido o material absorbente puede atenuar algo el ruido directo, pero si restringe la entrada de aire obliga a girar más rápido y el balance puede salir peor. Prioriza espacio para refrigeración alta y gráfica larga con margen, y ventiladores de caja grandes (140 mm frente a 120 mm, como criterio general) girando despacio.',
      'Fuente sobredimensionada y eficiente: una fuente que trabaja a una fracción baja de su potencia y pierde menos energía en calor (80 PLUS Gold o superior) tiene menos motivos para acelerar su ventilador que una justa y poco eficiente, como criterio general. El modo pasivo o semipasivo —ventilador parado a baja carga— solo existe si lo documenta el fabricante de ese modelo: no consta en las fichas y no debe asumirse por gama.',
      'Curvas de ventilador: es el ajuste gratuito que más se nota. En la BIOS o el software de la placa, define una curva PWM suave para procesador y caja, con un suelo bajo en reposo y una subida progresiva; si tu placa ofrece retardo o histéresis, actívalo para evitar subidas y bajadas constantes, que se perciben más que un giro estable. La curva de la gráfica se ajusta en el software de su fabricante.',
      'Menos trabajo, menos ruido: limitar los FPS a lo que muestra tu monitor, bajar un escalón los ajustes que disparan el consumo o aplicar undervolt o un límite de potencia a procesador y gráfica reduce el calor a evacuar. Son criterios generales, no recetas: cada chip responde distinto, hay que probar la estabilidad tras cada cambio y conviene no tocar voltajes si no sabes qué estás haciendo.',
      'El resto suma: un SSD no tiene partes móviles frente a un disco duro mecánico; los filtros de polvo limpios mantienen el flujo de aire sin forzar ventiladores; y alejar la torre de la altura del oído, sin encajonarla contra una pared o dentro de un mueble cerrado, reduce lo que percibes sin cambiar ni una pieza.',
    ],
    builds: [
      {
        name: 'Contenido en consumo: 1440p sin disparar el calor',
        why: 'El nivel que menos calor genera de los dos: procesador y gráfica suman un TDP declarado de 65 + 182 W, así que la refrigeración y los ventiladores de la caja tienen poco trabajo incluso jugando a 1440p con FSR cuando el título aprieta. Es la opción si el silencio manda sobre el último escalón de FPS; su límite es el rendimiento, no el ruido.',
        benchmarkCampaign: 'cb-parcours-2026',
        benchmarkResolution: '1440p',
        benchmarkGpu: 'RX 9060 XT 16 GB',
        benchmarks: [
          ['Cyberpunk 2077', 'Ultra · DLSS 4.0 Calidad/FSR 4.1 Calidad/FSR 3.1 Calidad/XeSS Ultra Calidad'],
          ['Alan Wake 2', 'Detalles máximos · DLSS 4.0 Calidad/FSR 2 Calidad'],
        ],
        parts: [
          ['ryzen-7600', 'Procesador', 'Seis núcleos Zen 4 con TDP de 65 W según su ficha: poco calor que evacuar para una torre de aire.'],
          ['msi-pro-b650m-a-wifi', 'Placa base', 'B650 micro-ATX con WiFi y memoria DDR5; sus conectores de ventilador permiten ajustar las curvas en la BIOS.'],
          ['corsair-vengeance-32-6000-cl30', 'Memoria RAM', '32 GB DDR5-6000 CL30 con módulos de 35 mm de altura, sin invadir la refrigeración.'],
          ['gigabyte-rx9060xt-gaming-oc', 'Tarjeta gráfica', 'RX 9060 XT de 16 GB con TDP de 182 W y 281 mm de longitud según su ficha: la pieza que más calor aporta, aun así contenida para su gama.'],
          ['western-digital-sn770-1tb', 'Almacenamiento', 'SSD NVMe Gen4 de 1 TB, sin partes móviles que se oigan.'],
          ['corsair-rm650e-2025', 'Fuente de alimentación', '650 W 80 PLUS Gold modular frente a los 450 W que la ficha de la gráfica marca como mínimo: trabaja a una fracción baja de su potencia.'],
          ['corsair-4000d-airflow-black', 'Caja', 'Frontal de malla, hueco para gráfica de hasta 360 mm y refrigeración de hasta 170 mm según su ficha: margen para que el aire entre sin esfuerzo.'],
          ['noctua-nh-u12a', 'Refrigeración', 'Torre de aire de 158 mm de altura con dos ventiladores de 120 mm, sobrada para un procesador de 65 W y sin interferir con la memoria RAM.'],
        ],
      },
      {
        name: 'Más rendimiento con margen térmico: 1440p alto',
        why: 'Para jugar a 1440p con ajustes altos sin renunciar a curvas lentas: el procesador sigue en 65 W de TDP declarado y la gráfica sube a 220 W, compensados con una torre de aire mayor, una caja con más margen de altura y una fuente muy por encima del mínimo de la gráfica. Seguirá haciendo más ruido que el nivel contenido cuando la gráfica trabaje al máximo: más rendimiento es más calor, y ninguna caja lo elimina.',
        benchmarkCampaign: 'cb-parcours-2026',
        benchmarkResolution: '1440p',
        benchmarkGpu: 'RX 9070',
        benchmarks: [
          ['Cyberpunk 2077', 'Ultra · DLSS 4.0 Calidad/FSR 4.1 Calidad/FSR 3.1 Calidad/XeSS Ultra Calidad'],
          ['Alan Wake 2', 'Detalles máximos · DLSS 4.0 Calidad/FSR 2 Calidad'],
        ],
        parts: [
          ['ryzen-9700x', 'Procesador', 'Ocho núcleos Zen 5 con TDP de 65 W según su ficha: más núcleos sin más calor declarado que el nivel contenido.'],
          ['asrock-b850-steel-legend-wifi', 'Placa base', 'B850 ATX con WiFi y ranuras M.2 de sobra para ampliar almacenamiento.'],
          ['corsair-vengeance-32-6000-cl30', 'Memoria RAM', '32 GB DDR5-6000 CL30 con módulos de 35 mm, muy por debajo de la holgura de 66 mm que declara la refrigeración.'],
          ['sapphire-pulse-rx9070', 'Tarjeta gráfica', 'RX 9070 de 16 GB con TDP de 220 W y 280 mm de longitud según su ficha: más rendimiento que el nivel contenido a cambio de más calor que evacuar.'],
          ['samsung-990-pro-2tb', 'Almacenamiento', 'SSD NVMe Gen4 de 2 TB, sin partes móviles que se oigan.'],
          ['corsair-rm850e-2025', 'Fuente de alimentación', '850 W 80 PLUS Gold modular frente a los 650 W que la ficha de la gráfica marca como mínimo: margen amplio para trabajar a baja fracción de carga.'],
          ['bequiet-pure-base-501-black', 'Caja', 'Hueco para gráfica de hasta 368 mm y refrigeración de hasta 178 mm según su ficha, con anclajes de radiador de hasta 360 mm si un día cambias a líquida.'],
          ['noctua-nh-d15s-chromax-black', 'Refrigeración', 'Torre de aire de 160 mm de altura y holgura de RAM de 66 mm según su ficha: más superficie que el nivel contenido para girar más despacio.'],
        ],
      },
    ],
    faqs: [
      ['¿Cuántos decibelios hace un PC gaming silencioso?', 'Depende del equipo, de la carga, de la distancia y de la habitación, y el catálogo de PiezaClave no documenta el ruido en dBA de forma sistemática, así que esta guía no da una cifra por montaje. Desconfía de quien prometa un número sin decir cómo y dónde lo midió: el mismo equipo suena distinto en reposo y jugando, y a medio metro o a dos.'],
      ['¿Refrigeración por aire o líquida para un PC silencioso?', 'Por aire, una torre grande no tiene bomba y suele bastar para procesadores de TDP contenido como los de esta guía. Una líquida de 280 o 360 mm reparte el calor en más superficie y puede girar más despacio bajo carga sostenida, pero suma el ruido de la bomba y el de sus ventiladores; una de 120 o 240 mm no aporta esa ventaja. En ambos casos manda el tamaño frente al calor, no el tipo.'],
      ['¿Caja cerrada e insonorizada o caja con frontal de malla?', 'La malla ventila mejor y baja temperaturas, lo que permite curvas más lentas; el panel cerrado puede atenuar el ruido directo pero restringe el aire y obliga a acelerar ventiladores. Como criterio general, primero flujo de aire y disipadores grandes, y solo después paneles sólidos si las temperaturas ya van holgadas.'],
      ['¿Merece la pena una fuente con modo pasivo?', 'Si el fabricante documenta que el ventilador se para a baja carga, en reposo y escritorio elimina esa fuente de ruido; jugando, la fuente trabajará y el ventilador girará. Ese dato no consta en las fichas del catálogo: verifícalo en la documentación oficial del modelo concreto y no lo des por hecho por marca o gama. Sobredimensionar la potencia y buscar buena eficiencia ayuda con o sin modo pasivo.'],
      ['¿El undervolt reduce el ruido de verdad?', 'Como criterio general, sí: menos voltaje y un límite de potencia menor significan menos calor que evacuar y ventiladores más lentos, a cambio de algo de rendimiento o de margen de estabilidad. Cada procesador y gráfica responde distinto, así que se ajusta poco a poco probando estabilidad, y limitar los FPS a la frecuencia de tu monitor consigue parte del efecto sin tocar voltajes.'],
      ['Ya tengo un PC y hace ruido, ¿por dónde empiezo?', 'Por lo gratuito: limpia filtros y disipadores, ajusta las curvas de ventilador de BIOS y gráfica para que no suban y bajen sin parar, limita los FPS a lo que muestra tu monitor y aleja la torre del oído sin encajonarla. Si aun así molesta, identifica qué ventilador se oye (procesador, gráfica, caja o fuente) antes de comprar nada: cambiar la pieza equivocada no baja el ruido.'],
    ],
  },
];

// Cifra de benchmark de una guía por resolución, resuelta contra los datos
// documentados del repo: campaña, juego, perfil 1440p y gráfica exactos.
export function resolutionBenchmark(build, [gameName, settings]) {
  const campaignId = build.benchmarkCampaign ?? 'cb-parcours-2026';
  const resolution = build.benchmarkResolution ?? '1440p';
  const campaign = campaigns[campaignId];
  const game = games.find((item) => item.campaign === campaignId && item.name === gameName);
  const profile = game?.profiles.find(([profileResolution, profileSettings]) =>
    profileResolution === resolution && profileSettings === settings);
  const row = profile?.[2].find(([gpu]) => gpu === build.benchmarkGpu);
  if (!campaign || !row) {
    throw Error('Benchmark ' + resolution + ' sin dato documentado: ' + gameName + ' · ' + settings + ' · ' + build.benchmarkGpu);
  }
  return {campaign, resolution, game: gameName, settings: qualityForModel(settings, row[0]), gpu: row[0], fps: row[1], low: row[2]};
}

const fpsEs = (value) => value.toLocaleString('es-ES', {minimumFractionDigits: 1, maximumFractionDigits: 1});

function buildGuidePage(guide, parts, version, {kicker, criteriaHeading, benchmarkIntro, extraNote = '', closingSubject = 'tu monitor', closingGuides = ['gpu', 'cpu'], articleSection = 'Guías de montaje', includePrices = false, prices = publishedPrices, now = Date.now()}) {
  const byId = new Map(parts.map((part) => [part.id, part]));
  const duplicated = duplicatedTitleIds(parts);
  const builds = guide.builds.map((build) => {
    const buildAlternatives = build.alternatives ?? {};
    const items = build.parts.map(([id, role, why]) => {
      const part = byId.get(id);
      if (!part) throw Error('Guía ' + guide.slug + ' con pieza fuera del catálogo: ' + id);
      const altSpec = buildAlternatives[id] ?? (build.alternative?.[0] === id ? build.alternative : null);
      let alternative = null;
      if (altSpec) {
        const altPart = byId.get(altSpec[0]);
        if (!altPart) throw Error('Guía ' + guide.slug + ' con alternativa fuera del catálogo: ' + altSpec[0]);
        if (altPart.browseOnly) throw Error('Guía ' + guide.slug + ' con alternativa no seleccionable: ' + altPart.id);
        alternative = {part: altPart, text: altSpec[1]};
      }
      return {part, role, why, alternative};
    });
    const alternative = build.alternative
      ? {part: byId.get(build.alternative[0]), text: build.alternative[1]}
      : null;
    if (alternative && !alternative.part) {
      throw Error('Guía ' + guide.slug + ' con alternativa fuera del catálogo: ' + build.alternative[0]);
    }
    const selection = guideSelection({slug: guide.slug, parts: build.parts}, parts);
    const buildUrl = catalogBuildUrl(selection, site + '/');
    const buildHref = buildUrl ? buildUrl.slice(site.length) : '/#real-builder';
    const benchmarks = build.benchmarks.map((example) => resolutionBenchmark(build, example));
    return {
      ...build,
      items,
      blockHtml: guideBuildHtml(items.map((item) => ({...item, name: partDisplayName(item.part, duplicated.has(item.part.id))})), {prices, now, buildHref, label: build.name})
        + guideFpsHtml(build.benchmarkGpu, build.benchmarkResolution ?? '1440p', benchmarks),
      alternative,
      priceHtml: includePrices
        ? guidePriceSection(items.map(({part}) => part), {
          prices, now, heading: `Precio total del montaje con envío (mezclando tiendas): ${build.name}`,
        })
        : '',
      buildUrl: buildUrl ?? site + '/#real-builder',
      benchmarks,
    };
  });
  const path = guidePath(guide);
  const description = metaDescription(guide.meta);
  const org = organizationLd();
  const h1Text = `${guide.heading}: montajes recomendados`;
  const linkedValueGuides = closingGuides.map((type) => valueGuideForType(type)).filter(Boolean);
  const closingLinks = linkedValueGuides
    .map((g) => `<a href="${guidePath(g)}">«${esc(g.heading)}»</a>`)
    .join(', ')
    .replace(/, ([^,]+)$/, ' y $1');
  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'Article',
      '@id': site + path + '#article',
      headline: h1Text,
      description,
      inLanguage: 'es-ES',
      url: site + path,
      mainEntityOfPage: {'@type': 'WebPage', '@id': site + path},
      isPartOf: {'@id': websiteId},
      image: brandOgImage,
      articleSection,
      dateModified: guidesUpdatedOn,
      author: org,
      publisher: org,
    },
    {
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      name: guide.heading + ': piezas de los montajes',
      numberOfItems: [...new Map(builds.flatMap((build) => build.items.map(({part}) => [part.id, part]))).values()].length,
      itemListOrder: 'https://schema.org/ItemListOrderAscending',
      // Ítems canónicos (fichas), no estados del configurador con query.
      itemListElement: [...new Map(builds.flatMap((build) => build.items.map(({part}) => [part.id, part]))).values()]
        .map((part, index) => ({
          '@type': 'ListItem',
          position: index + 1,
          name: partDisplayName(part, duplicated.has(part.id)),
          url: site + partPath(part),
        })),
    },
    breadcrumbLd([['Inicio', '/'], ['Guías', '/guias/'], [guide.heading, path]]),
    guideFaqLd(guide),
  ];
  return head({title: guide.title, description, path, jsonLd, version, ogType: 'article', pageContext: {page_type: 'guide', guide_slug: guide.slug}}) + `    <main class="static-page" id="contenido" tabindex="-1">
      ${breadcrumbHtml([['Inicio', '/'], ['Guías', '/guias/'], [guide.heading]])}
      <p class="static-kicker">${esc(kicker)}</p>
      <h1>${esc(h1Text)}</h1>
      <p class="static-summary">${esc(guide.summary)}</p>
${builds.map((build) => `      <section class="static-editorial">
        <h2>${esc(build.name)}</h2>
        <p>${esc(build.why)}</p>
      </section>
${build.blockHtml}      <section class="static-editorial">
${moreHtml('Por qué estas piezas y qué puedes cambiar', `          <ul>
${build.items.map((item) => guideItemHtml(item, duplicated)).join('\n')}
          </ul>
`)}${moreHtml('Ver el precio por tienda', build.priceHtml)}      </section>`).join('\n')}
      <section class="static-editorial">
${guide.intro.map((text) => `        <p>${esc(text)}</p>`).join('\n')}
        <h2>${esc(criteriaHeading)}</h2>
        <ul>
${guide.criteria.map((text) => `          <li>${esc(text)}</li>`).join('\n')}
        </ul>
        <h2>Cómo leer las cifras de rendimiento</h2>
${benchmarkIntro(builds)}${builds.map((build) => `        <p>Referencia documentada de la ${esc(build.benchmarkGpu)} a ${esc(build.benchmarkResolution ?? '1440p')} en la campaña «${esc(build.benchmarks[0].campaign.title)}»: ${build.benchmarks.map((bench) => `${esc(bench.game)} (${esc(bench.settings)}): ${fpsEs(bench.fps)} FPS medios, ${esc(bench.campaign.lowLabel.toLowerCase())} de ${fpsEs(bench.low)}`).join('; ')}.</p>
`).join('')}${extraNote}
${guideCategoryLinks(builds.flatMap((build) => build.items.map(({part}) => part)))}        <p>Antes de comprar, abre el nivel que encaje con ${esc(closingSubject)} en el <a href="/#real-builder">configurador</a> para comprobar la compatibilidad y ajustar piezas, y compara modelos vecinos en las guías ${closingLinks}. Recuerda: los precios de tienda de cada ficha pueden cambiar; cada tienda marca los suyos y cambian a diario.</p>
      </section>
      <section class="static-editorial static-faq">
        <h2>Preguntas frecuentes</h2>
${guide.faqs.map(([q, a]) => `        <h3>${esc(q)}</h3>\n        <p>${esc(a)}</p>`).join('\n')}
      </section>
      <p class="static-evidence">Guía revisada: ${guidesUpdatedVisible}. Montajes por nivel con especificaciones verificadas contra la documentación oficial del fabricante y benchmarks documentados por campaña.</p>
      <section class="static-editorial">
        <h2>Otras guías</h2>
        <ul class="static-list">
${budgetGuides.map((other) => `          <li><a href="${guidePath(other)}">PC gaming por ${esc(other.budget)}</a></li>`).join('\n')}
${resolutionGuides.filter((other) => other.slug !== guide.slug).map((other) => `          <li><a href="${guidePath(other)}">${esc(other.heading)}</a></li>`).join('\n')}
${usageGuides.filter((other) => other.slug !== guide.slug).map((other) => `          <li><a href="${guidePath(other)}">${esc(other.heading)}</a></li>`).join('\n')}
${valueGuides.map((other) => `          <li><a href="${guidePath(other)}">${esc(other.heading)}</a></li>`).join('\n')}
${howToGuides.map((other) => `          <li><a href="${guidePath(other)}">${esc(other.heading)}</a></li>`).join('\n')}
        </ul>
      </section>
    </main>
` + foot(version);
}

// Guía informativa «cómo montar un PC paso a paso»: intención de búsqueda
// («montar pc») que ni el catálogo ni las guías de compra cubren. Criterios
// generales de montaje, sin datos de modelos concretos ni precios: cada
// pieza se elige en el configurador y en las guías enlazadas, y el manual
// de cada componente manda sobre cualquier paso genérico de esta guía.
export const howToGuides = [
  {
    slug: 'como-montar-un-pc-paso-a-paso',
    heading: 'Cómo montar un PC paso a paso',
    title: 'Cómo montar un PC paso a paso | PiezaClave',
    summary: 'Elegir piezas compatibles, herramientas necesarias, orden de montaje, errores comunes y primera puesta en marcha, paso a paso.',
    meta: 'Cómo montar un PC paso a paso: elegir piezas compatibles, herramientas, orden de montaje, errores comunes y primera puesta en marcha con BIOS y XMP/EXPO.',
    intro: [
      'Montar un PC por piezas no requiere ser técnico: requiere piezas compatibles entre sí, un destornillador, una mesa despejada y seguir un orden que evite desmontar lo ya montado. Esta guía recorre el proceso completo, desde elegir los componentes hasta la primera puesta en marcha, con los errores que más se repiten en el primer montaje.',
      'Dos reglas antes de empezar. Primera: el manual de cada pieza manda sobre cualquier guía general, porque los anclajes, conectores y ranuras recomendadas varían entre modelos. Segunda: trabaja siempre con el equipo desenchufado y no abras nunca la fuente de alimentación, que puede guardar carga aunque esté desconectada.',
    ],
    compatibility: [
      'Procesador y placa base: el socket debe coincidir (por ejemplo AM5 o AM4 en AMD, LGA1851 o LGA1700 en Intel) y la BIOS de la placa debe admitir ese procesador concreto; si la placa es anterior al procesador, puede necesitar una actualización de BIOS antes de arrancar.',
      'Memoria RAM: DDR4 y DDR5 son incompatibles entre sí, así que el tipo lo decide la placa. Dos módulos activan el doble canal y la velocidad anunciada se alcanza activando el perfil XMP (Intel) o EXPO (AMD) en la BIOS.',
      'Placa y caja: el formato de la placa (ATX, micro-ATX o Mini-ITX) debe caber en la caja, y la caja debe admitir la longitud de tu tarjeta gráfica y la altura de tu refrigeración o el tamaño de tu radiador.',
      'Refrigeración y memoria: las torres de aire grandes pueden invadir las ranuras de RAM; compara la altura de los módulos con la holgura que declara la refrigeración cuando su ficha la documenta.',
      'Fuente de alimentación: potencia según la gráfica, con los conectores que esta pide (PCIe 6+2 o el de 16 pines en las gráficas modernas que lo usan) y formato ATX o SFX según la caja.',
      'Almacenamiento: un SSD NVMe necesita ranura M.2 libre en la placa; comprueba también si la placa trae disipador para esa ranura o si el SSD lo incluye.',
    ],
    tools: [
      'Un destornillador de estrella (Phillips) de tamaño medio; si es magnético, recuperar un tornillo caído dentro de la caja es mucho más fácil.',
      'Una superficie amplia, plana y bien iluminada, con sitio para tumbar la caja y dejar las piezas sin apilarlas.',
      'Recipientes o una bandeja para separar los tornillos por tipo: los de la placa, los de la fuente y los de las unidades no siempre son intercambiables.',
      'Bridas o velcros para ordenar los cables al final, sin apretarlos contra los ventiladores.',
      'Pasta térmica solo si tu refrigeración no la trae preaplicada o no incluye un tubo; muchos modelos ya la traen.',
      'Los manuales de placa base, caja y refrigeración a mano: ahí vienen el esquema de conectores frontales, las ranuras de RAM recomendadas y el anclaje exacto de tu socket.',
      'Un pendrive con el instalador del sistema operativo preparado desde otro equipo, para no descubrir al final que no tienes cómo instalarlo.',
      'Precaución antiestática sencilla: toca una superficie metálica sin pintar antes de manipular placa, memoria y gráfica, y evita trabajar sobre alfombra. Una pulsera antiestática es opcional si tomas esa precaución.',
    ],
    steps: [
      ['Prepara la caja y los separadores', 'Abre la caja, retira los paneles y localiza los separadores (los tornillos hexagonales sobre los que se apoya la placa). Coloca solo los que coincidan con los agujeros de tu placa: un separador de más bajo la placa puede provocar un cortocircuito. Deja a mano la tornillería separada por tipos.'],
      ['Monta el procesador en la placa, fuera de la caja', 'Con la placa sobre su caja o una superficie no conductora, abre el socket según el manual, alinea la marca triangular del procesador con la del socket y déjalo caer sin forzar: si no encaja solo, está mal orientado. Cierra el mecanismo de retención sin tocar los contactos ni los pines.'],
      ['Instala la memoria RAM', 'Coloca los módulos en las ranuras que recomienda el manual de la placa para dos módulos (habitualmente la segunda y la cuarta contando desde el procesador). Abre las pestañas, alinea la muesca del módulo y presiona por ambos extremos hasta oír el clic y ver las pestañas cerradas.'],
      ['Instala el SSD NVMe', 'Inserta el SSD en la ranura M.2 en ángulo suave, bájalo hasta el separador y fíjalo con su tornillo sin apretar de más. Si la placa o el SSD traen disipador, retira la lámina protectora de la almohadilla térmica antes de colocarlo.'],
      ['Monta la refrigeración del procesador', 'Retira la lámina protectora de la base, aplica la pasta térmica si no viene preaplicada (una cantidad pequeña en el centro basta; el propio apriete la reparte) y fija la refrigeración apretando los tornillos en cruz, poco a poco, sin forzar. Conecta su ventilador al conector CPU_FAN de la placa. Si es una refrigeración líquida, el bloque va ahora y el radiador se fija a la caja en el paso de la caja, según el manual.'],
      ['Coloca la fuente de alimentación', 'Fija la fuente a la caja con su ventilador orientado hacia la rejilla de ventilación prevista. Si es modular, conecta solo los cables que vas a usar y solo los que venían con esa fuente: los cables modulares no son intercambiables entre fuentes, aunque el conector encaje.'],
      ['Mete la placa en la caja', 'Coloca primero el escudo de conexiones traseras si tu placa lo trae suelto, apoya la placa sobre los separadores alineando los puertos con el escudo y atornilla sin apretar en exceso: firme, no forzado.'],
      ['Conecta los cables de alimentación y del frontal', 'Conecta el cable principal de 24 pines y el de alimentación del procesador (EPS, 4+4 u 8 pines, junto al socket): son los dos imprescindibles y el segundo es el que más se olvida. Después, los conectores del panel frontal (botón de encendido, reinicio y luces) siguiendo el esquema del manual, los USB y audio frontales y los ventiladores de la caja.'],
      ['Instala la tarjeta gráfica', 'Abre la pestaña de la ranura PCIe principal, retira las tapas traseras que correspondan, inserta la gráfica hasta que la pestaña cierre y atornilla su soporte a la caja. Conecta sus cables de alimentación (6+2 pines o el de 16 pines si tu modelo lo usa) hasta que encajen por completo, sin doblarlos justo a la salida del conector.'],
      ['Revisa antes de cerrar', 'Comprueba que ningún cable toca las aspas de un ventilador, que no queda ningún tornillo suelto dentro de la caja y que los cables no bloquean el flujo de aire frontal. Deja los paneles abiertos para la primera puesta en marcha: si algo falla, accederás sin desmontar.'],
    ],
    mistakes: [
      ['Olvidar el cable EPS del procesador', 'El equipo enciende ventiladores pero no da imagen. Es el olvido clásico: el cable de 24 pines no alimenta al procesador.'],
      ['Dejar la lámina protectora de la refrigeración', 'Muchas refrigeraciones traen un plástico en la base; si se queda puesto, el procesador se sobrecalienta en minutos aunque todo lo demás esté bien.'],
      ['RAM mal asentada o en ranuras no recomendadas', 'Un módulo sin el clic completo puede impedir el arranque o hacer que el sistema solo reconozca la mitad de la memoria. Reasienta y usa las ranuras del manual.'],
      ['Conectar el monitor a la placa en vez de a la gráfica', 'Si tu procesador no tiene gráficos integrados no habrá imagen, y si los tiene, jugarás con la integrada en vez de con la tarjeta dedicada. El cable del monitor va a la gráfica.'],
      ['Interruptor de la fuente apagado', 'Muchas fuentes llevan un interruptor trasero: si está en la posición de apagado, el botón de la caja no hace nada.'],
      ['Mezclar cables modulares de otra fuente', 'El conector puede encajar y aun así llevar los voltajes en otro orden, con riesgo de dañar componentes. Cada fuente, solo con sus cables.'],
      ['Separadores de más o tornillos forzados', 'Un separador donde la placa no tiene agujero puede cortocircuitarla, y apretar de más puede dañar la placa o pasar la rosca. Firme y sin forzar.'],
      ['No activar XMP o EXPO', 'Sin el perfil, la memoria trabaja a su velocidad base y no a la anunciada en la ficha. Se activa en la BIOS en el primer arranque.'],
      ['Panel frontal mal conectado', 'Si el botón de encendido no responde, revisa el esquema del manual: los conectores pequeños del frontal son fáciles de desplazar un pin.'],
    ],
    firstBoot: [
      ['Conecta lo mínimo', 'Monitor a la tarjeta gráfica, teclado y cable de corriente. Enciende el interruptor de la fuente y pulsa el botón de la caja: los ventiladores deben girar y aparecer la pantalla de la BIOS o el aviso de que no hay sistema operativo.'],
      ['Entra en la BIOS y comprueba que todo se detecta', 'La tecla de acceso la indica la propia pantalla y el manual (Supr o F2 son las habituales). Verifica que se reconocen el procesador, la cantidad total de memoria y el SSD donde vas a instalar el sistema.'],
      ['Activa XMP o EXPO', 'Busca el perfil de memoria (XMP en Intel, EXPO en AMD), actívalo y guarda los cambios. Es un criterio general: si el equipo se vuelve inestable con el perfil, vuelve a la BIOS, desactívalo o baja un escalón la velocidad y valora actualizar la BIOS según el manual de tu placa; no fuerces voltajes a mano si no sabes lo que haces.'],
      ['Instala el sistema operativo', 'Arranca desde el pendrive de instalación (la BIOS permite elegir el dispositivo de arranque) e instala el sistema en el SSD. Después, instala los controladores del chipset y de la tarjeta gráfica desde la web de cada fabricante y deja que el sistema se actualice.'],
      ['Comprueba temperaturas y ventiladores', 'Con el sistema instalado, verifica que todos los ventiladores giran y que las temperaturas en reposo y jugando son razonables para tu equipo; si el procesador se dispara nada más encender, revisa el contacto de la refrigeración y su lámina protectora.'],
      ['Si no arranca, diagnostica por orden', 'Sin imagen: revisa cable del monitor en la gráfica, cable EPS, RAM reasentada y, si tu placa tiene luces o código de diagnóstico, consulta su significado en el manual. Probar con un solo módulo de RAM y sin periféricos innecesarios acota el fallo. El borrado de la configuración de la BIOS (clear CMOS) se hace solo como indica el manual y con el equipo desenchufado.'],
    ],
    faqs: [
      ['¿Es difícil montar un PC por primera vez?', 'Es más laborioso que difícil: las piezas solo encajan en su sitio y en su orientación, y los manuales muestran cada conector. Reserva una tarde sin prisa, sigue un orden como el de esta guía y no fuerces nada: si algo exige fuerza, probablemente está mal orientado o es el tornillo equivocado.'],
      ['¿Qué necesito comprar además de los componentes?', 'En herramientas, solo un destornillador de estrella en la mayoría de casos. Revisa si tu refrigeración incluye pasta térmica o la trae preaplicada y prepara un pendrive con el instalador del sistema operativo. Monitor, teclado y ratón van aparte del montaje de la torre.'],
      ['¿Tengo que activar XMP o EXPO sí o sí?', 'Si quieres que la memoria funcione a la velocidad anunciada, sí: sin el perfil trabaja a su velocidad base. Es un ajuste de la BIOS pensado para eso; si tu equipo se vuelve inestable con él, desactívalo o baja un escalón la velocidad en vez de forzar voltajes.'],
      ['¿El PC enciende pero no da imagen, qué reviso primero?', 'El cable del monitor conectado a la gráfica y no a la placa, el cable EPS del procesador, la RAM bien asentada en las ranuras recomendadas y el interruptor trasero de la fuente. Si tu placa tiene luces de diagnóstico, su manual dice qué componente está fallando.'],
      ['¿Puedo montar el PC sin pulsera antiestática?', 'Sí, con precauciones sencillas: toca una superficie metálica sin pintar antes de manipular placa, memoria y gráfica, trabaja sobre una mesa y no sobre alfombra, y mantén el equipo desenchufado mientras montas.'],
      ['¿En qué orden monto las piezas?', 'Procesador, RAM y SSD sobre la placa fuera de la caja; después fuente y placa dentro, cables de alimentación y frontal, gráfica al final y revisión antes de cerrar. Es el orden de esta guía y evita trabajar en huecos estrechos con piezas ya instaladas.'],
    ],
  },
];

const foldedSection = (heading, html) => `        <details class="static-more">
          <summary><h2>${esc(heading)}</h2></summary>
${html}        </details>
`;
// Qué piezas toca en cada paso del montaje, por orden de `steps`. El arranque no
// lleva piezas. assembly-guide.js pone las del montaje guardado en este navegador.
const assemblyTypes = ['case', 'cpu board', 'ram', 'ssd ssd2', 'cooler', 'psu', 'board case', 'psu case', 'gpu', ''];
function assemblyStepsHtml(steps, offset) {
  return `        <ol class="assembly-steps">
${steps.map(([name, text], index) => {
    const types = offset ? '' : assemblyTypes[index] ?? '';
    return `          <li${types ? ` data-types="${types}"` : ''}><label><input type="checkbox" data-step="${offset + index}"><strong>${esc(name)}</strong></label><details class="static-more"><summary>Cómo se hace</summary><p>${esc(text)}</p></details></li>`;
  }).join('\n')}
        </ol>
`;
}

export function howToGuidePage(guide, version) {
  const path = guidePath(guide);
  const description = metaDescription(guide.meta);
  const org = organizationLd();
  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'Article',
      '@id': site + path + '#article',
      headline: guide.title.replace(' | PiezaClave', ''),
      description,
      inLanguage: 'es-ES',
      url: site + path,
      mainEntityOfPage: {'@type': 'WebPage', '@id': site + path},
      isPartOf: {'@id': websiteId},
      image: brandOgImage,
      dateModified: guidesUpdatedOn,
      author: org,
      publisher: org,
    },
    {
      '@context': 'https://schema.org',
      '@type': 'HowTo',
      name: guide.heading,
      description,
      inLanguage: 'es-ES',
      url: site + path,
      step: guide.steps.map(([name, text], index) => ({
        '@type': 'HowToStep',
        position: index + 1,
        name,
        text,
      })),
    },
    breadcrumbLd([['Inicio', '/'], ['Guías', '/guias/'], [guide.heading, path]]),
    guideFaqLd(guide),
  ];
  const categoryLinks = categoryPages
    .map(([type, plural]) => `<a href="${categoryPath(type)}">${esc(plural.toLowerCase())}</a>`)
    .join(', ');
  const budgetLinkList = budgetGuides.map((budgetGuide, index) =>
    `<a href="${guidePath(budgetGuide)}">${index === 0 ? 'PC gaming por ' : 'por '}${esc(budgetGuide.budget)}</a>`);
  const budgetLinks = budgetLinkList.length === 1
    ? budgetLinkList[0]
    : budgetLinkList.slice(0, -1).join(', ') + ' y ' + budgetLinkList.at(-1);
  return head({title: guide.title, description, path, jsonLd, version, ogType: 'article', pageContext: {page_type: 'guide', guide_slug: guide.slug}}) + `    <main class="static-page" id="contenido" tabindex="-1">
      ${breadcrumbHtml([['Inicio', '/'], ['Guías', '/guias/'], [guide.heading]])}
      <p class="static-kicker">Guía de montaje paso a paso</p>
      <h1>${esc(guide.heading)}</h1>
      <p class="static-summary">${esc(guide.summary)} Marca cada paso según lo haces: se guarda en este navegador y puedes seguir otro día.</p>
      <section class="guide-build assembly" id="assembly" aria-label="Pasos para montar tu PC">
        <div class="assembly-head">
          <p id="assembly-build">Cada paso enseña qué pieza toca. Elige las tuyas en el <a href="/#real-builder">configurador</a> y aparecerán aquí.</p>
          <p class="assembly-progress"><strong id="assembly-count" role="status">0 de ${guide.steps.length + guide.firstBoot.length} pasos</strong> <button type="button" class="button muted" id="assembly-reset" hidden>Empezar de nuevo</button></p>
          <progress id="assembly-bar" max="${guide.steps.length + guide.firstBoot.length}" value="0" aria-label="Pasos hechos"></progress>
        </div>
${foldedSection('Herramientas y preparación', `        <ul>
${guide.tools.map((text) => `          <li>${esc(text)}</li>`).join('\n')}
        </ul>
`)}        <h2>Orden de montaje recomendado</h2>
${assemblyStepsHtml(guide.steps, 0)}        <h2>Primera puesta en marcha: BIOS, XMP/EXPO y sistema</h2>
${assemblyStepsHtml(guide.firstBoot, guide.steps.length)}      </section>
      <section class="static-editorial">
${guide.intro.map((text) => `        <p>${esc(text)}</p>`).join('\n')}
        <p>El orden de esta guía monta primero lo que se trabaja mejor fuera de la caja y deja la gráfica para el final, cuando ya no estorba. Si tu caja o tu refrigeración líquida piden otra secuencia, el manual de esa pieza manda.</p>
${foldedSection('Errores comunes al montar un PC', `        <ul>
${guide.mistakes.map(([name, text]) => `          <li><strong>${esc(name)}.</strong> ${esc(text)}</li>`).join('\n')}
        </ul>
`)}${foldedSection('Antes de montar: elegir piezas compatibles', `        <p>La mayoría de problemas de un primer montaje no ocurren con el destornillador, sino al comprar: piezas que no encajan entre sí. Estas son las compatibilidades que hay que cerrar antes de pedir nada.</p>
        <ul>
${guide.compatibility.map((text) => `          <li>${esc(text)}</li>`).join('\n')}
        </ul>
        <p>En el <a href="/#real-builder">configurador de PiezaClave</a> montas el equipo completo y compruebas esas compatibilidades entre piezas antes de comprar. Si partes de cero, las guías por presupuesto proponen montajes completos orientativos —${budgetLinks}— y la guía <a href="${guidePath(resolutionGuides[0])}">«${esc(resolutionGuides[0].heading)}»</a> ordena tres niveles según tu monitor. Para elegir cada pieza por gama y uso, mira las guías calidad precio, como la de <a href="${guidePath(valueGuides[0])}">«${esc(valueGuides[0].heading)}»</a> o la de <a href="${guidePath(valueGuides[1])}">«${esc(valueGuides[1].heading)}»</a>, y el resto en el <a href="/guias/">índice de guías</a>.</p>
        <p>Antes de decidir procesador y gráfica, los <a href="/#gaming">benchmarks de gaming documentados</a> muestran el rendimiento por juego, resolución y ajustes de cada campaña de pruebas, con su equipo diferenciado; para procesadores, la vista <a href="/#gaming-cpu">de benchmarks de CPU</a>. Y cada pieza se puede revisar en su categoría: ${categoryLinks}.</p>
`)}        <div class="static-actions">
          <a class="button muted" href="/#real-builder">Abrir el configurador</a>
          <a class="button muted" href="/#gaming">Ver benchmarks de gaming</a>
          <a class="button muted" href="/guias/">Ver todas las guías</a>
        </div>
        <p>Recuerda: los precios de tienda de cada ficha pueden cambiar, y esta guía da criterios generales de montaje, no instrucciones de un modelo concreto. Ante cualquier duda entre esta guía y el manual de tu pieza, sigue el manual.</p>
      </section>
      <section class="static-editorial static-faq">
        <h2>Preguntas frecuentes</h2>
${guide.faqs.map(([q, a]) => `        <h3>${esc(q)}</h3>\n        <p>${esc(a)}</p>`).join('\n')}
      </section>
      <p class="static-evidence">Guía revisada: ${guidesUpdatedVisible}. Criterios generales de montaje; el manual de cada componente manda sobre cualquier paso genérico.</p>
      <section class="static-editorial">
        <h2>Otras guías</h2>
        <ul class="static-list">
${budgetGuides.map((other) => `          <li><a href="${guidePath(other)}">PC gaming por ${esc(other.budget)}</a></li>`).join('\n')}
${resolutionGuides.map((other) => `          <li><a href="${guidePath(other)}">${esc(other.heading)}</a></li>`).join('\n')}
${usageGuides.map((other) => `          <li><a href="${guidePath(other)}">${esc(other.heading)}</a></li>`).join('\n')}
${valueGuides.map((other) => `          <li><a href="${guidePath(other)}">${esc(other.heading)}</a></li>`).join('\n')}
        </ul>
      </section>
    </main>
` + foot(version);
}

export function resolutionGuidePage(guide, parts, version, {prices = publishedPrices, now = Date.now()} = {}) {
  return buildGuidePage(guide, parts, version, {
    kicker: 'Guía por resolución',
    articleSection: 'Guías por resolución',
    includePrices: true,
    prices,
    now,
    criteriaHeading: 'Qué mirar antes de montar para 1440p',
    benchmarkIntro: (builds) => {
      const campaign = builds[0].benchmarks[0].campaign;
      return `        <p>Las cifras de cada nivel salen de los <a href="/#gaming">benchmarks de gaming documentados</a> de PiezaClave, en concreto del ${esc(campaign.title)}, a 1440p y sin generación de fotogramas, con reescalado en modo Calidad del fabricante de cada gráfica cuando el perfil lo indica. El equipo de esa campaña monta un ${esc(campaign.cpu)} y ${esc(campaign.ram)}, y publica FPS medios y ${esc(campaign.lowLabel.toLowerCase())}: son cifras de la gráfica en ese equipo, útiles para comparar niveles con la misma metodología, no una promesa de estos montajes exactos, cuyo procesador y memoria son otros.</p>\n`;
    },
  });
}

export function usageGuidePage(guide, parts, version, {prices = publishedPrices, now = Date.now()} = {}) {
  return buildGuidePage(guide, parts, version, {
    kicker: 'Guía por uso',
    articleSection: 'Guías por uso',
    prices,
    now,
    criteriaHeading: guide.criteriaHeading,
    benchmarkIntro: (builds) => builds.map((build) => {
      const campaign = build.benchmarks[0].campaign;
      return `        <p>Las cifras del nivel «${esc(build.name)}» salen de los <a href="/#gaming">benchmarks de gaming documentados</a> de PiezaClave, en concreto de la campaña «${esc(campaign.title)}», a ${esc(build.benchmarkResolution)} ${guide.benchmarkContext ?? ''}sin generación de fotogramas, con reescalado en modo Calidad cuando el perfil lo indica. El equipo de esa campaña monta un ${esc(campaign.cpu)} y ${esc(campaign.ram)}, y publica FPS medios y ${esc(campaign.lowLabel.toLowerCase())}: son cifras de la gráfica en ese equipo, útiles para comparar niveles, no una promesa de estos montajes exactos, cuyo procesador y memoria son otros.</p>`;
    }).join('\n') + '\n',
    extraNote: guide.extraNote ?? '',
    closingSubject: guide.closingSubject ?? 'tu uso',
    closingGuides: guide.closingGuides ?? ['gpu', 'cpu'],
  });
}

// Tarjeta de una guía en el índice. La foto enlaza a la guía, así que solo valen las
// de Icecat, como en las comparativas.
function guideCardHtml(guide, name, {parts, about, price}) {
  const thumbs = parts.map((part) => part.image ?? (part.type === 'gpu' ? gpuPhotoOf(part, realProducts) : null)).filter(Boolean).slice(0, 2)
    .map((photo) => `<span class="photo-tile">${tilePhotoHtml(photo, '', {width: 160, height: 120})}</span>`);
  // Sin foto que se pueda usar queda el dibujo de la pieza, como en las guías.
  for (const {type} of parts.slice(thumbs.length, 2)) thumbs.push(`<i class="guide-photo guide-photo-empty"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.5"><path d="${slotIconPaths[type]}"/></svg></i>`);
  return `          <li><a href="${guidePath(guide)}">${thumbs.length ? `<span class="duel-thumbs" aria-hidden="true">${thumbs.join('')}</span>` : ''}<strong>${esc(name)}</strong><span>${esc(about)}</span>${price ? `<em>${esc(price)}</em>` : ''}</a></li>`;
}

export function guidesIndexPage(version, {parts = realProducts, prices = publishedPrices, now = Date.now()} = {}) {
  const path = '/guias/';
  const title = 'Guías PC gaming por presupuesto y resolución | PiezaClave';
  const description = metaDescription('PC gaming por 800 a 2.500 €, montajes para 1440p, streaming y silencio, y mejor componente calidad precio, con piezas enlazadas a su ficha.');
  const guideItems = [
    ...budgetGuides.map((guide) => ['PC gaming por ' + guide.budget, guidePath(guide)]),
    ...resolutionGuides.map((guide) => [guide.heading, guidePath(guide)]),
    ...usageGuides.map((guide) => [guide.heading, guidePath(guide)]),
    ...valueGuides.map((guide) => [guide.heading, guidePath(guide)]),
    ...howToGuides.map((guide) => [guide.heading, guidePath(guide)]),
  ];
  const byId = new Map(parts.map((part) => [part.id, part]));
  const faces = (list) => ['gpu', 'case', 'cooler', 'board'].flatMap((type) => list.filter((part) => part.type === type));
  const capital = (text) => text.charAt(0).toUpperCase() + text.slice(1);
  const pcCard = (guide, name, builds) => {
    const lists = builds.map((build) => build.parts.map(([id]) => byId.get(id)));
    // El mismo total que abre la guía; en las de varios montajes, el más barato.
    const [cheapest] = lists.map((list) => guideBuildStatus(list, {prices, now}))
      .filter(({best}) => best).sort((a, b) => a.best.total - b.best.total);
    return guideCardHtml(guide, name, {
      parts: faces(lists[0]), about: capital(guide.summary),
      price: cheapest ? (lists.length > 1 ? 'Desde ' : '') + priceAmount(cheapest.best.total) + ' con envío'
        + (cheapest.standIns.size ? ', con piezas parecidas' : '') : '',
    });
  };
  const valueCard = (guide) => {
    const picks = guide.picks.map(([id]) => byId.get(id));
    const cents = [...picks, ...guideStandIns(picks, {prices, now})]
      .map((part) => part && guideOfferOf(part, prices, now)?.priceCents).filter(Boolean);
    return guideCardHtml(guide, guide.heading, {
      parts: picks, about: capital(guide.summary), price: cents.length ? 'Desde ' + priceAmount(Math.min(...cents)) : '',
    });
  };
  const cards = (list) => `        <ul class="part-cards duel-list">
${list.join('\n')}
        </ul>`;
  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      '@id': site + path,
      name: 'Guías de PC gaming',
      description,
      url: site + path,
      inLanguage: 'es-ES',
      isPartOf: {'@id': websiteId},
      mainEntity: {
        '@type': 'ItemList',
        name: 'Guías de PC gaming',
        numberOfItems: guideItems.length,
        itemListOrder: 'https://schema.org/ItemListOrderAscending',
        itemListElement: guideItems.map(([name, guideUrl], index) => ({
          '@type': 'ListItem',
          position: index + 1,
          name,
          url: site + guideUrl,
        })),
      },
    },
    breadcrumbLd([['Inicio', '/'], ['Guías', path]]),
  ];
  return head({title, description, path, jsonLd, version, pageContext: {page_type: 'guides'}}) + `    <main class="static-page" id="contenido" tabindex="-1">
      ${breadcrumbHtml([['Inicio', '/'], ['Guías']])}
      <h1>Guías de PC gaming</h1>
      <p class="static-summary">Un PC completo para tu presupuesto o tu pantalla, la mejor pieza de cada tipo y cómo montarlo.</p>
      <section class="static-editorial">
        <h2>¿Qué guía te toca según tu presupuesto?</h2>
        <ul>
          <li><strong>800-1.000 €:</strong> PC gaming para 1080p; empieza por la guía de <a href="/guias/pc-gaming-800-euros/">800 €</a> o la de <a href="/guias/pc-gaming-1000-euros/">1.000 €</a> según ajustes.</li>
          <li><strong>1.500-2.000 €:</strong> PC gaming para 1440p; la guía de <a href="/guias/pc-gaming-1500-euros/">1.500 €</a> abre esa resolución y la de <a href="/guias/pc-gaming-2000-euros/">2.000 €</a> añade margen.</li>
          <li><strong>2.500 €:</strong> 1440p a tasas altas y 4K con DLSS, en la guía de <a href="/guias/pc-gaming-2500-euros/">2.500 €</a>.</li>
          <li><strong>Sin presupuesto cerrado:</strong> si tu referencia es el monitor, la guía <a href="/guias/pc-gaming-1440p/">«PC gaming para 1440p»</a>; si es una pieza concreta, las guías de mejor componente calidad precio de abajo.</li>
        </ul>
      </section>
      <section class="guide-index">
        <h2>PC gaming por presupuesto</h2>
${cards(budgetGuides.map((guide) => pcCard(guide, 'PC gaming por ' + guide.budget, [guide])))}
        <h2>PC gaming por resolución y por uso</h2>
${cards([...resolutionGuides, ...usageGuides].map((guide) => pcCard(guide, guide.heading, guide.builds)))}
        <h2>Mejor componente calidad precio</h2>
${cards(valueGuides.map(valueCard))}
        <h2>Montar tu PC paso a paso</h2>
${cards(howToGuides.map((guide) => guideCardHtml(guide, guide.heading, {parts: [], about: capital(guide.summary), price: ''})))}
      </section>
      <p class="part-note">Precios de hoy, que pueden cambiar en la tienda. Ajusta tu equipo en el <a href="/#real-builder">configurador</a> comprobando la compatibilidad.</p>
    </main>
` + foot(version);
}


// Páginas comparativa entre chips rivales: intención «X vs Y» con volumen
// propio. Las cifras salen de los benchmarks documentados por campaña
// (gaming-data.js): solo se comparan perfiles donde ambas GPU aparecen en
// el mismo juego, resolución y ajustes, y se resume con la media geométrica
// de los FPS medios. Sin precios ni disponibilidad. La fecha editorial es
// guidesUpdatedOn, como en las guías: actualizarla al cambiar este contenido.
export const gpuComparisons = [
  {
    slug: 'rtx-5070-vs-rx-9070-xt',
    a: {bench: 'RTX 5070', label: 'RTX 5070', partId: 'asus-5070-dual-oc'},
    b: {bench: 'RX 9070 XT', label: 'RX 9070 XT', partId: 'gigabyte-rx9070xt-gaming-oc'},
    title: 'RTX 5070 vs RX 9070 XT: benchmarks | PiezaClave',
    summary: 'RTX 5070 (12 GB, DLSS) frente a RX 9070 XT (16 GB, FSR) con benchmarks documentados',
    meta: 'RTX 5070 vs RX 9070 XT con benchmarks de gaming documentados por resolución, VRAM, consumo y qué mirar al elegir en PiezaClave.',
    intro: [
      'La RTX 5070 y la RX 9070 XT son las dos gráficas de gama alta más buscadas para jugar a 1440p. Difieren en memoria (12 GB frente a 16 GB), en reescalado (DLSS frente a FSR) y en consumo, así que la elección no es solo cuestión de FPS.',
      'Las cifras de esta página salen de los benchmarks de gaming documentados de PiezaClave: solo perfiles donde ambas tarjetas aparecen en el mismo juego, resolución y ajustes, resumidos con la media geométrica de los FPS medios. Cada campaña documenta equipo, drivers y método.',
    ],
    faqs: [
      ['¿Cuál rinde más, la RTX 5070 o la RX 9070 XT?', 'En los perfiles comunes documentados, la RX 9070 XT rinde más en rasterizado en las resoluciones resumidas. La RTX 5070 compensa con DLSS y mejor trazado de rayos en los juegos que los aprovechan.'],
      ['¿Importan los 16 GB de VRAM de la RX 9070 XT?', 'A 1440p con texturas altas y pensando en varios años, 16 GB dan más margen que 12 GB. Cuando la VRAM se agota, el juego baja texturas o pierde fluidez aunque el chip sea potente.'],
      ['¿Qué fuente necesita cada una?', 'La ficha de cada modelo indica la fuente recomendada y el conector: la RTX 5070 usa 12V-2x6 y la RX 9070 XT, conectores PCIe clásicos. El configurador comprueba la compatibilidad con tu fuente y tu caja.'],
    ],
  },
  {
    slug: 'rtx-5070-vs-rx-9070',
    a: {bench: 'RTX 5070', label: 'RTX 5070', partId: 'asus-5070-dual-oc'},
    b: {bench: 'RX 9070', label: 'RX 9070', partId: 'sapphire-pulse-rx9070'},
    title: 'RTX 5070 vs RX 9070: benchmarks | PiezaClave',
    summary: 'RTX 5070 (12 GB, DLSS) frente a RX 9070 (16 GB, FSR) con benchmarks documentados',
    meta: 'RTX 5070 vs RX 9070 con benchmarks de gaming documentados por resolución, VRAM, consumo y qué mirar al elegir en PiezaClave.',
    intro: [
      'La RTX 5070 y la RX 9070 son rivales directos para jugar a 1440p y dar el salto a 4K con reescalado. Difieren en memoria (12 GB GDDR7 frente a 16 GB GDDR6), en reescalado (DLSS frente a FSR) y en consumo, así que la elección no es solo cuestión de FPS.',
      'Las cifras de esta página salen de los benchmarks de gaming documentados de PiezaClave: solo perfiles donde ambas tarjetas aparecen en el mismo juego, resolución y ajustes, resumidos con la media geométrica de los FPS medios. Cada campaña documenta equipo, drivers y método.',
    ],
    faqs: [
      ['¿Cuál rinde más, la RTX 5070 o la RX 9070?', 'En los perfiles comunes documentados, la RX 9070 rinde más en rasterizado en las tres resoluciones resumidas (1440p, UWQHD y 4K), y su ventaja es mayor en 4K, seguida de cerca por UWQHD. La RTX 5070 compensa con DLSS y mejor trazado de rayos en los juegos que los aprovechan.'],
      ['¿Importan los 16 GB de VRAM de la RX 9070?', 'A 1440p con texturas altas y pensando en varios años, 16 GB dan más margen que 12 GB. Cuando la VRAM se agota, el juego baja texturas o pierde fluidez aunque el chip sea potente.'],
      ['¿Qué fuente necesita cada una?', 'Según sus fichas verificadas, la ASUS Dual RTX 5070 OC usa un conector de 16 pines (12V-2x6) y ASUS recomienda una fuente de 750 W; la Sapphire PULSE RX 9070 usa dos conectores PCIe de 8 pines y Sapphire recomienda 650 W. Otros modelos pueden pedir otra fuente: el configurador comprueba la compatibilidad con tu fuente y tu caja.'],
    ],
  },
  {
    slug: 'rtx-5060-ti-16gb-vs-rx-9060-xt-16gb',
    a: {bench: 'RTX 5060 Ti 16 GB', label: 'RTX 5060 Ti 16 GB', partId: 'asus-dual-5060ti-o16g'},
    b: {bench: 'RX 9060 XT 16 GB', label: 'RX 9060 XT 16 GB', partId: 'gigabyte-rx9060xt-gaming-oc'},
    title: 'RTX 5060 Ti 16 GB vs RX 9060 XT | PiezaClave',
    summary: 'RTX 5060 Ti 16 GB (DLSS) frente a RX 9060 XT 16 GB (FSR) con benchmarks documentados',
    meta: 'RTX 5060 Ti 16 GB vs RX 9060 XT 16 GB con benchmarks de gaming documentados por resolución, consumo y qué mirar al elegir.',
    intro: [
      'La RTX 5060 Ti de 16 GB y la RX 9060 XT de 16 GB compiten por el mismo sitio: jugar a 1080p a altas tasas y a 1440p con reescalado, con memoria de sobra para texturas altas durante años.',
      'Las cifras salen de los benchmarks documentados de PiezaClave, solo con perfiles donde ambas aparecen en el mismo juego, resolución y ajustes, resumidos con la media geométrica de los FPS medios.',
    ],
    faqs: [
      ['¿Cuál rinde más, la RTX 5060 Ti 16 GB o la RX 9060 XT 16 GB?', 'Están muy cerca en rasterizado en los perfiles comunes documentados. La RTX 5060 Ti aporta DLSS y mejor trazado de rayos; la RX 9060 XT, FSR abierto.'],
      ['¿Por qué las versiones de 16 GB y no las de 8 GB?', 'Porque 8 GB ya se quedan cortos en juegos recientes a 1440p y empiezan a limitar a 1080p con texturas altas. Con 16 GB, la gráfica envejece por potencia, no por memoria.'],
      ['¿Para qué resolución es cada una?', 'Ambas están pensadas para 1080p a altas tasas y 1440p con reescalado (DLSS o FSR). A 4K nativo se quedan cortas en títulos exigentes.'],
    ],
  },
  {
    slug: 'rtx-5080-vs-rtx-5070-ti',
    a: {bench: 'RTX 5080', label: 'RTX 5080', partId: 'msi-5080-gaming-trio-oc'},
    b: {bench: 'RTX 5070 Ti', label: 'RTX 5070 Ti', partId: 'msi-5070ti-ventus-oc'},
    resolution: '4K',
    title: 'RTX 5080 vs RTX 5070 Ti: benchmarks | PiezaClave',
    summary: 'RTX 5080 frente a RTX 5070 Ti, ambas de 16 GB con DLSS, con benchmarks documentados',
    meta: 'RTX 5080 vs RTX 5070 Ti con benchmarks de gaming documentados por resolución, consumo y qué mirar al elegir en PiezaClave.',
    intro: [
      'La RTX 5080 y la RTX 5070 Ti comparten memoria (16 GB GDDR7) y reescalado DLSS, así que la diferencia entre ambas es de potencia bruta y de consumo, no de funciones ni de capacidad.',
      'Las cifras de esta página salen de los benchmarks de gaming documentados de PiezaClave: solo perfiles donde ambas tarjetas aparecen en el mismo juego, resolución y ajustes, resumidos con la media geométrica de los FPS medios. Cada campaña documenta equipo, drivers y método.',
    ],
    faqs: [
      ['¿Cuál rinde más, la RTX 5080 o la RTX 5070 Ti?', 'En los perfiles comunes documentados, la RTX 5080 rinde más en las tres resoluciones resumidas (1440p, UWQHD y 4K), con una ventaja que crece al subir la resolución.'],
      ['¿Tienen la misma memoria?', 'Sí: ambas llevan 16 GB GDDR7, así que ninguna se queda antes sin VRAM. La elección es entre el extra de FPS de la RTX 5080 y el menor consumo de la RTX 5070 Ti.'],
      ['¿Qué fuente necesita cada una?', 'La ficha de cada modelo indica la fuente recomendada y el conector 16-pin: la RTX 5080 pide más fuente que la RTX 5070 Ti. El configurador comprueba la compatibilidad con tu fuente y tu caja.'],
    ],
  },
  {
    slug: 'rtx-5070-ti-vs-rx-9070-xt',
    a: {bench: 'RTX 5070 Ti', label: 'RTX 5070 Ti', partId: 'msi-5070ti-ventus-oc'},
    b: {bench: 'RX 9070 XT', label: 'RX 9070 XT', partId: 'gigabyte-rx9070xt-gaming-oc'},
    title: 'RTX 5070 Ti vs RX 9070 XT: cuál conviene | PiezaClave',
    summary: 'RTX 5070 Ti frente a RX 9070 XT, las dos con 16 GB, con benchmarks documentados',
    meta: 'RTX 5070 Ti vs RX 9070 XT: FPS en los mismos juegos, precio de hoy, consumo y qué gráfica elegir según el caso en PiezaClave.',
    intro: [
      'La RTX 5070 Ti y la RX 9070 XT llevan 16 GB de memoria y apuntan a lo mismo: jugar a 1440p con todo alto y dar el salto a 4K. En rasterizado van muy cerca, así que deciden el precio, el reescalado (DLSS o FSR) y el trazado de rayos.',
    ],
    faqs: [
      ['¿Cuál rinde más, la RTX 5070 Ti o la RX 9070 XT?', 'La RTX 5070 Ti va por delante en las resoluciones resumidas, pero por poco: la diferencia no llega al 10 % en ninguna. En la mayoría de juegos no la notarás sin un contador de FPS.'],
      ['¿Compensa pagar más por la RTX 5070 Ti?', 'Por FPS, solo si la diferencia de precio es pequeña. Por funciones, sí si juegas con trazado de rayos o usas DLSS a menudo. Mira arriba lo que cuesta hoy cada una.'],
      ['¿Tienen la misma memoria?', 'Las dos llevan 16 GB: GDDR7 en la RTX 5070 Ti y GDDR6 en la RX 9070 XT. Ninguna se queda antes sin memoria de vídeo.'],
    ],
  },
  {
    slug: 'rtx-5070-vs-rtx-5070-ti',
    a: {bench: 'RTX 5070', label: 'RTX 5070', partId: 'asus-5070-dual-oc'},
    b: {bench: 'RTX 5070 Ti', label: 'RTX 5070 Ti', partId: 'msi-5070ti-ventus-oc'},
    title: 'RTX 5070 vs RTX 5070 Ti: cuál conviene | PiezaClave',
    summary: 'RTX 5070 de 12 GB frente a RTX 5070 Ti de 16 GB, con benchmarks documentados',
    meta: 'RTX 5070 vs RTX 5070 Ti: FPS en los mismos juegos, precio de hoy, memoria, consumo y cuándo compensa la Ti en PiezaClave.',
    intro: [
      'La RTX 5070 Ti sube de 12 a 16 GB de memoria y rinde más, con las mismas funciones (DLSS y trazado de rayos). La pregunta es si lo que aporta vale lo que cuesta de más para tu monitor.',
    ],
    faqs: [
      ['¿Cuánto más rinde la RTX 5070 Ti?', 'Más de un 20 % en todas las resoluciones resumidas, y la ventaja crece a 4K, donde también pesan sus 16 GB de memoria.'],
      ['¿Me basta la RTX 5070 para 1440p?', 'Para la mayoría de juegos a 1440p, sí. Sus 12 GB se quedan justos en títulos recientes con texturas al máximo y trazado de rayos; si piensas tenerla muchos años, la Ti da más margen.'],
      ['¿Y para jugar a 4K?', 'La RTX 5070 Ti es la más adecuada de las dos: rinde más y tiene más memoria. La RTX 5070 puede jugar a 4K con DLSS y bajando ajustes.'],
    ],
  },
  {
    slug: 'rx-9070-vs-rx-9070-xt',
    a: {bench: 'RX 9070', label: 'RX 9070', partId: 'sapphire-pulse-rx9070'},
    b: {bench: 'RX 9070 XT', label: 'RX 9070 XT', partId: 'gigabyte-rx9070xt-gaming-oc'},
    title: 'RX 9070 vs RX 9070 XT: cuál conviene | PiezaClave',
    summary: 'RX 9070 frente a RX 9070 XT, las dos con 16 GB, con benchmarks documentados',
    meta: 'RX 9070 vs RX 9070 XT: FPS en los mismos juegos, precio de hoy, consumo y cuándo compensa la XT en PiezaClave.',
    intro: [
      'La RX 9070 y la RX 9070 XT comparten 16 GB de memoria y funciones. La XT rinde algo más a cambio de un consumo bastante mayor, así que la decisión depende de la diferencia de precio del día y de tu fuente.',
    ],
    faqs: [
      ['¿Cuánto más rinde la RX 9070 XT?', 'Entre un 10 y un 15 % en las resoluciones resumidas, muy parecido a 1440p y a 4K.'],
      ['¿Qué consumo tiene cada una?', 'La RX 9070 consume bastante menos, y eso se nota en el calor, en el ruido y en la fuente que necesitas. La ficha de cada modelo indica su consumo y la fuente recomendada.'],
      ['¿Tienen la misma memoria?', 'Sí, 16 GB GDDR6 en las dos. A 1440p y a 4K ninguna tiene ventaja por memoria.'],
    ],
  },
  {
    slug: 'rtx-5060-ti-16gb-vs-rtx-5070',
    a: {bench: 'RTX 5060 Ti 16 GB', label: 'RTX 5060 Ti 16 GB', partId: 'asus-dual-5060ti-o16g'},
    b: {bench: 'RTX 5070', label: 'RTX 5070', partId: 'asus-5070-dual-oc'},
    title: 'RTX 5060 Ti 16 GB vs RTX 5070 | PiezaClave',
    summary: 'RTX 5060 Ti con más memoria frente a RTX 5070 con más potencia, con benchmarks documentados',
    meta: 'RTX 5060 Ti 16 GB vs RTX 5070: FPS en los mismos juegos, precio de hoy, memoria y cuál conviene según el caso en PiezaClave.',
    intro: [
      'Es la duda entre más memoria o más potencia: la RTX 5060 Ti tiene una versión de 16 GB y la RTX 5070 se queda en 12 GB, pero mueve los juegos con bastante más soltura.',
    ],
    faqs: [
      ['¿Cuánto más rinde la RTX 5070?', 'Alrededor de un tercio más en las resoluciones resumidas. Es una diferencia que se nota en cualquier juego exigente.'],
      ['¿No es mejor tener 16 GB?', 'Ayuda con texturas muy altas o para trabajar con vídeo, 3D o IA. Para jugar, la potencia extra de la RTX 5070 pesa más en casi todos los juegos medidos.'],
      ['¿Para qué resolución es cada una?', 'La RTX 5060 Ti encaja en 1080p con todo alto y en 1440p con DLSS. La RTX 5070 está pensada para 1440p.'],
    ],
  },
  {
    slug: 'rtx-5060-vs-rtx-5060-ti-16gb',
    a: {bench: 'RTX 5060', label: 'RTX 5060', partId: 'asus-5060-dual-oc'},
    b: {bench: 'RTX 5060 Ti 16 GB', label: 'RTX 5060 Ti 16 GB', partId: 'asus-dual-5060ti-o16g'},
    resolution: '1080p',
    title: 'RTX 5060 vs RTX 5060 Ti 16 GB | PiezaClave',
    summary: 'RTX 5060 de 8 GB frente a RTX 5060 Ti de 16 GB, con benchmarks documentados',
    meta: 'RTX 5060 vs RTX 5060 Ti 16 GB: FPS en los mismos juegos, precio de hoy, memoria y cuándo compensa la Ti en PiezaClave.',
    intro: [
      'La RTX 5060 es la entrada a la serie 50 para jugar a 1080p. La RTX 5060 Ti de 16 GB rinde más y dobla la memoria, que es lo primero que se agota en los juegos recientes.',
    ],
    faqs: [
      ['¿Cuánto más rinde la RTX 5060 Ti de 16 GB?', 'Más de un 20 % a 1080p y algo más a 1440p, donde los 8 GB de la RTX 5060 empiezan a limitar.'],
      ['¿Bastan 8 GB para jugar a 1080p?', 'Para juegos competitivos y la mayoría de títulos, sí, bajando texturas en los más recientes. Si juegas a lanzamientos exigentes con todo alto, 16 GB evitan tirones.'],
      ['¿Hay otra RTX 5060 Ti más barata?', 'Sí, la de 8 GB. Rinde parecido mientras no se llena la memoria, pero comparte ese límite con la RTX 5060. Comprueba siempre los GB en la ficha antes de comprar.'],
    ],
  },
  {
    slug: 'rtx-5060-vs-rtx-4060',
    a: {bench: 'RTX 5060', label: 'RTX 5060', partId: 'asus-5060-dual-oc'},
    b: {bench: 'RTX 4060', label: 'RTX 4060', partId: 'asus-dual-4060-o8g'},
    resolution: '1080p',
    title: 'RTX 5060 vs RTX 4060: benchmarks | PiezaClave',
    summary: 'RTX 5060 frente a RTX 4060, las dos con 8 GB, con benchmarks documentados',
    meta: 'RTX 5060 vs RTX 4060: FPS en los mismos juegos, precio de hoy, consumo y si compensa cambiar de una a otra en PiezaClave.',
    intro: [
      'La RTX 5060 sustituye a la RTX 4060 con la misma memoria (8 GB) y más potencia. Interesa tanto a quien compra una nueva como a quien ya tiene la anterior y duda si cambiarla.',
    ],
    faqs: [
      ['¿Cuánto más rinde la RTX 5060?', 'Más de un 20 % a 1080p y a 1440p en los juegos medidos con las dos.'],
      ['Tengo una RTX 4060, ¿merece la pena cambiar?', 'Por ese salto, normalmente no: sigues con 8 GB de memoria. Si quieres notar el cambio, mira una gráfica con más memoria, como la RTX 5060 Ti de 16 GB o la RX 9060 XT de 16 GB.'],
      ['¿Tienen la misma memoria?', 'Las dos llevan 8 GB, GDDR7 en la RTX 5060 y GDDR6 en la RTX 4060. En juegos recientes con texturas altas se quedan justas por igual.'],
    ],
  },
];

export const comparisonPath = (comparison) => '/comparativas/' + comparison.slug + '/';

// Cociente de FPS medios B/A por resolución, solo en perfiles (juego +
// resolución + ajustes) donde constan ambas GPU. Cada juego cuenta una vez, con
// su prueba central, igual que en el resto de la web (performance-compare.js).
export function comparisonStats(comparison, gamesData = games) {
  const byResolution = new Map();
  let totalProfiles = 0;
  const allGames = new Set();
  for (const game of gamesData) {
    for (const [resolution, , rows] of game.profiles) {
      const rowA = rows.find((row) => row[0] === comparison.a.bench);
      const rowB = rows.find((row) => row[0] === comparison.b.bench);
      if (!rowA || !rowB) continue;
      totalProfiles++;
      // Por debajo de 30 FPS en las dos no decide nada (gpuRatio tampoco la cuenta).
      if (Math.max(rowA[1], rowB[1]) < 30) continue;
      allGames.add(game.name);
      if (!byResolution.has(resolution)) byResolution.set(resolution, {count: 0, games: new Set()});
      const entry = byResolution.get(resolution);
      entry.count++;
      entry.games.add(game.name);
    }
  }
  const order = ['1080p', '1440p', 'UWQHD', '4K'];
  // Resoluciones con menos de 5 juegos comunes no se resumen: un par de
  // juegos no representan la resolución y darían una cifra engañosa.
  const resolutions = [...byResolution.entries()]
    .filter(([, entry]) => entry.games.size >= 5)
    .sort(([x], [y]) => order.indexOf(x) - order.indexOf(y))
    .map(([resolution, entry]) => ({resolution, profiles: entry.count, ratio: ratioAt(resolution, comparison.b.bench, comparison.a.bench).ratio}));
  const shownProfiles = resolutions.reduce((sum, item) => sum + item.profiles, 0);
  const shownGames = new Set();
  for (const entry of byResolution.values()) {
    if (entry.games.size >= 5) for (const name of entry.games) shownGames.add(name);
  }
  return {profiles: shownProfiles, totalProfiles, games: shownGames.size, totalGames: allGames.size, resolutions};
}

function comparisonFaqLd(comparison) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: comparison.faqs.map(([q, a]) => ({
      '@type': 'Question',
      name: q,
      acceptedAnswer: {'@type': 'Answer', text: a},
    })),
  };
}

// Las dos gráficas con la oferta más barata de su chip. Sin oferta, la pieza de
// referencia de la comparativa.
function comparisonSides(comparison, parts, {prices, now}) {
  return [comparison.a, comparison.b].map((side) => {
    const part = parts.find(({id}) => id === side.partId);
    if (!part) throw Error('Comparativa ' + comparison.slug + ' con pieza fuera del catálogo: ' + side.partId);
    const priced = gpusOfChip(side.bench, parts).map((item) => ({part: item, offer: bestOfferOf(item, prices, now)}))
      .filter(({offer}) => offer).sort((x, y) => offerCents(x.offer) - offerCents(y.offer) || x.part.id.localeCompare(y.part.id));
    const [best] = priced;
    return {
      ...side, part, priced, shown: best?.part ?? part, offer: best?.offer ?? null, cents: best ? offerCents(best.offer) : null,
      vram: gpuSummaryOf(part)?.vram ?? gpuSummaryOf(part)?.refVram, watts: part.spec?.tdpW, brand: /^RX/.test(side.bench) ? 'AMD' : 'NVIDIA',
    };
  });
}
const chipCache = new WeakMap();
function gpusOfChip(model, parts) {
  if (!chipCache.has(parts)) {
    const byChip = new Map();
    for (const part of parts) {
      if (part.type !== 'gpu' || part.browseOnly) continue;
      const chip = gpuSummaryOf(part)?.model;
      byChip.set(chip, [...(byChip.get(chip) ?? []), part]);
    }
    chipCache.set(parts, byChip);
  }
  return chipCache.get(parts).get(model) ?? [];
}
// En el índice la foto enlaza a la comparativa, así que solo valen las de Icecat: las
// de tienda tienen que llevar a su oferta (docs/PERMISOS.md).
const gpuPhotoOf = (part, parts) => {
  const twin = gpusOfChip(gpuSummaryOf(part)?.model, parts).find(({image}) => image?.thumb);
  return twin?.image;
};
const roundEuros = (cents) => Math.round(cents / 100).toLocaleString('es-ES', {useGrouping: 'always'}) + ' €';
function comparisonDecision(comparison, sides) {
  const resolution = comparison.resolution ?? '1440p';
  return {
    resolution,
    ...comparisonVerdict(...sides, ratioAt(resolution, comparison.b.bench, comparison.a.bench).ratio, resolution, roundEuros),
  };
}
function comparisonDuelHtml(comparison, sides, {prices, now}) {
  const {resolution, headline, reasons} = comparisonDecision(comparison, sides);
  const fps = sharedFps(comparison.a.bench, comparison.b.bench, resolution);
  const card = (side, index) => {
    const other = index ? 'a' : 'b';
    const own = index ? 'b' : 'a';
    return `          <li>${guidePhotoHtml(side.shown, prices, now, 'comparison')}
            <h2>${esc(side.label)}</h2>
            ${side.offer
    ? `<a class="guide-price" href="${esc(side.offer.url)}" target="_blank" rel="${side.offer.affiliate === true ? 'sponsored ' : ''}noopener noreferrer" ${guideStoreAttrs(side.shown, side.offer.merchantId, side.offer.total, 'comparison')} aria-label="${esc(`Desde ${priceAmount(side.cents)} ${side.offer.total === null ? 'más envío' : 'con envío'} en ${side.offer.merchant}: ${partName(side.shown)}${side.offer.affiliate === true ? ', enlace de afiliado' : ''} (abre otra pestaña)`)}"><span>Desde</span> <strong>${priceEur(side.cents)}</strong> <span>${side.offer.total === null ? 'más envío' : 'con envío'} en ${esc(side.offer.merchant)}</span></a>`
    : '<span class="guide-price">Sin oferta ahora</span>'}
            <a class="guide-name" href="${partPath(side.shown)}">${esc(partName(side.shown))}</a>
            <dl class="duel-fps">
${fps.map((row) => `              <div${row[own] > row[other] ? ' data-best' : ''}><dt>${esc(row.game)}</dt><dd>${row[own]} FPS</dd></div>`).join('\n')}
            </dl>
            <h3>Elige la ${esc(side.label)} si…</h3>
            ${reasons[index].length
    ? `<ul>${reasons[index].map((text) => `<li>${esc(text)}</li>`).join('')}</ul>`
    : '<p>Hoy no tiene ventaja clara: ni rinde más ni cuesta menos.</p>'}
          </li>`;
  };
  return `      <section class="guide-build duel-box" aria-label="Cuál conviene">
        <p class="duel-verdict">${esc(headline)}</p>
        <ul class="duel">
${sides.map(card).join('\n')}
        </ul>
        <p class="part-note">FPS medios a ${esc(resolution)} en la misma prueba, con un procesador potente (${fps.map((row) => esc(row.game + ': ' + qualityLabel(row.settings))).join(' · ')}). Se compara la oferta más barata de cada chip; el precio puede cambiar en la tienda. Los enlaces a tiendas pueden ser de afiliado.</p>
      </section>
`;
}

export function comparisonPage(comparison, parts, version, {prices = publishedPrices, now = Date.now()} = {}) {
  const duplicated = duplicatedTitleIds(parts);
  const sides = comparisonSides(comparison, parts, {prices, now});
  const stats = comparisonStats(comparison);
  if (!stats.profiles) throw Error('Comparativa sin perfiles comunes: ' + comparison.slug);
  const path = comparisonPath(comparison);
  const description = metaDescription(comparison.meta);
  const org = organizationLd();
  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'Article',
      '@id': site + path + '#article',
      headline: comparison.title.replace(' | PiezaClave', ''),
      description,
      inLanguage: 'es-ES',
      url: site + path,
      mainEntityOfPage: {'@type': 'WebPage', '@id': site + path},
      isPartOf: {'@id': websiteId},
      image: brandOgImage,
      dateModified: guidesUpdatedOn,
      author: org,
      publisher: org,
    },
    {
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      name: comparison.a.label + ' vs ' + comparison.b.label,
      numberOfItems: sides.length,
      itemListElement: sides.map((side, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        name: partDisplayName(side.part, duplicated.has(side.part.id)),
        url: site + partPath(side.part),
      })),
    },
    breadcrumbLd([['Inicio', '/'], ['Comparativas', '/comparativas/'], [comparison.a.label + ' vs ' + comparison.b.label, path]]),
    comparisonFaqLd(comparison),
  ];
  const pct = (ratio) => {
    // Ventaja del ganador sobre el otro chip: si gana A (ratio B/A < 1) es
    // 1/ratio - 1, no 1 - ratio, que la infravaloraría.
    const diff = Math.round((ratio >= 1 ? ratio - 1 : 1 / ratio - 1) * 100);
    if (diff === 0) return 'rendimiento equivalente';
    const winner = ratio > 1 ? comparison.b.label : comparison.a.label;
    return esc(winner) + ' un ' + diff + ' % por delante';
  };
  const profilesSummary = stats.totalProfiles > stats.profiles
    ? `${stats.profiles} perfiles resumidos de ${stats.totalProfiles} perfiles comunes`
    : `${stats.profiles} perfiles comunes`;
  const powerText = (part) => {
    const details = [];
    if (part.spec?.tdpW != null) details.push('consumo de ' + esc(part.spec.tdpW) + ' W');
    if (part.spec?.psuMin != null) details.push('fuente recomendada de ' + esc(part.spec.psuMin) + ' W');
    return details.length ? ', ' + details.join(' y ') + ' según su ficha verificada' : ' según su ficha verificada';
  };
  const others = gpuComparisons.filter((other) => other.slug !== comparison.slug);
  // Las siguientes más baratas de cada chip, además de la que ya sale arriba.
  const pricedText = (side) => {
    const more = side.priced.map(({part}) => part).filter((part) => part !== side.shown && part !== side.part).slice(0, 4);
    return more.length ? ` También con precio: ${more.map((part) => `<a href="${partPath(part)}">${esc(partDisplayName(part, duplicated.has(part.id)))}</a>`).join(', ')}.` : '';
  };
  return head({title: comparison.title, description, path, jsonLd, version, ogType: 'article', pageContext: {page_type: 'comparison', comparison_slug: comparison.slug}}) + `    <main class="static-page" id="contenido" tabindex="-1">
      ${breadcrumbHtml([['Inicio', '/'], ['Comparativas', '/comparativas/'], [comparison.a.label + ' vs ' + comparison.b.label]])}
      <p class="static-kicker">Comparativa de tarjetas gráficas</p>
      <h1>${esc(comparison.a.label)} vs ${esc(comparison.b.label)}</h1>
${comparisonDuelHtml(comparison, sides, {prices, now})}      <section class="static-editorial">
${comparison.intro.map((text) => `        <p>${esc(text)}</p>`).join('\n')}
        <h2>Rendimiento en benchmarks documentados</h2>
        <p>Media geométrica de los FPS medios en ${profilesSummary} de ${stats.games} juegos, comparando solo el mismo juego, resolución y ajustes. Cada juego cuenta una vez, con su prueba central. Solo se resumen resoluciones con al menos 5 juegos comunes.</p>
        <ul>
${stats.resolutions.map(({resolution, profiles, ratio}) => `          <li><strong>${esc(resolution)}:</strong> ${pct(ratio)} (${profiles} perfiles).</li>`).join('\n')}
        </ul>
        <p>El detalle por juego, con equipo, drivers y método de cada campaña, está en los <a href="/#gaming">benchmarks de gaming</a> de PiezaClave.</p>
        <h2>Modelos de referencia en el catálogo</h2>
        <ul>
${sides.map((side) => `          <li><strong>${esc(side.label)}:</strong> <a href="${partPath(side.part)}">${esc(partDisplayName(side.part, duplicated.has(side.part.id)))}</a>${powerText(side.part)}.${pricedText(side)}</li>`).join('\n')}
        </ul>
        <div class="static-actions">
          <a class="button muted" href="/#real-builder">Abrir el configurador</a>
          <a class="button muted" href="/#gaming">Ver benchmarks de gaming</a>
        </div>
        <p>Los precios de tienda de cada ficha pueden cambiar: compara las fichas, revisa los benchmarks y comprueba en el <a href="/#real-builder">configurador</a> que la gráfica cabe en tu caja y la aguanta tu fuente.</p>
      </section>
      <section class="static-editorial static-faq">
        <h2>Preguntas frecuentes</h2>
${comparison.faqs.map(([q, a]) => `        <h3>${esc(q)}</h3>\n        <p>${esc(a)}</p>`).join('\n')}
      </section>
      <section class="static-editorial">
        <h2>Otras comparativas</h2>
        <ul class="static-list">
${others.map((other) => `          <li><a href="${comparisonPath(other)}">${esc(other.a.label)} vs ${esc(other.b.label)}</a></li>`).join('\n')}
        </ul>
      </section>
    </main>
` + foot(version);
}

export function comparisonsIndexPage(version, {parts = realProducts, prices = publishedPrices, now = Date.now()} = {}) {
  const path = '/comparativas/';
  const title = 'Comparativas de tarjetas gráficas | PiezaClave';
  const description = metaDescription('Comparativas de tarjetas gráficas rivales con benchmarks de gaming documentados por resolución y fichas verificadas en PiezaClave.');
  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      '@id': site + path,
      name: title.replace(' | PiezaClave', ''),
      description,
      url: site + path,
      inLanguage: 'es-ES',
      isPartOf: {'@id': websiteId},
      mainEntity: {
        '@type': 'ItemList',
        name: title.replace(' | PiezaClave', ''),
        numberOfItems: gpuComparisons.length,
        itemListOrder: 'https://schema.org/ItemListOrderAscending',
        itemListElement: gpuComparisons.map((comparison, index) => ({
          '@type': 'ListItem',
          position: index + 1,
          name: comparison.a.label + ' vs ' + comparison.b.label,
          url: site + comparisonPath(comparison),
        })),
      },
    },
    breadcrumbLd([['Inicio', '/'], ['Comparativas', path]]),
  ];
  return head({title, description, path, jsonLd, version, pageContext: {page_type: 'comparisons'}}) + `    <main class="static-page" id="contenido" tabindex="-1">
      ${breadcrumbHtml([['Inicio', '/'], ['Comparativas']])}
      <h1>Comparativas de tarjetas gráficas</h1>
      <p class="static-summary">Las dudas más habituales, resueltas con las mismas pruebas para las dos gráficas y el precio de hoy.</p>
      <ul class="part-cards duel-list">
${gpuComparisons.map((comparison) => {
    const sides = comparisonSides(comparison, parts, {prices, now});
    const thumbs = sides.map(({shown}) => partPhotos(shown, prices, now).find(({kind}) => kind === 'icecat') ?? gpuPhotoOf(shown, parts));
    return `        <li><a href="${comparisonPath(comparison)}">${thumbs.every(Boolean) ? `<span class="duel-thumbs" aria-hidden="true">${thumbs.map((photo) => `<span class="photo-tile">${tilePhotoHtml(photo, '', {width: 160, height: 120})}</span>`).join('')}</span>` : ''}<strong>${esc(comparison.a.label)} vs ${esc(comparison.b.label)}</strong><em>${esc(comparisonDecision(comparison, sides).headline)}</em></a></li>`;
  }).join('\n')}
      </ul>
      <p class="part-note">Solo cuentan los juegos medidos con las dos gráficas, a la misma resolución y con los mismos ajustes. Ajusta tu equipo en el <a href="/#real-builder">configurador</a> comprobando la compatibilidad.</p>
    </main>
` + foot(version);
}


export function privacyPage(version) {
  const path = '/privacidad/';
  const title = 'Política de privacidad | PiezaClave';
  const description = 'Cómo trata PiezaClave tus datos: medición, publicidad, cookies, enlaces de afiliado y tus derechos RGPD.';
  const updatedVisible = privacyUpdatedOn.split('-').reverse().join('/');
  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      '@id': site + path,
      name: 'Política de privacidad',
      description,
      url: site + path,
      inLanguage: 'es-ES',
      dateModified: privacyUpdatedOn,
      isPartOf: {'@id': websiteId},
    },
    breadcrumbLd([['Inicio', '/'], ['Política de privacidad', path]]),
  ];
  return head({title, description, path, jsonLd, version, pageContext: {page_type: 'privacy'}}) + `    <main class="static-page" id="contenido" tabindex="-1">
      ${breadcrumbHtml([['Inicio', '/'], ['Política de privacidad']])}
      <h1>Política de privacidad</h1>
      <section class="static-editorial">
        <p>Última actualización: ${updatedVisible}. Esta política explica qué datos se tratan cuando visitas <strong>piezaclavepc.es</strong> (PiezaClave), para qué, con qué base legal y cómo ejercer tus derechos.</p>
        <h2>Responsable del tratamiento</h2>
        <p>El responsable es <strong>Roberto Muñoz Plaza</strong>, titular de PiezaClave. Para cualquier cuestión de privacidad o para ejercer tus derechos puedes escribir a <a href="mailto:robertomunozpl10@gmail.com">robertomunozpl10@gmail.com</a>.</p>
        <h2>Qué datos no recogemos</h2>
        <p>PiezaClave no tiene cuentas de usuario, formularios de registro, boletín ni tienda propia: no pedimos tu nombre, tu correo ni datos de pago para usar el configurador, y no vendemos datos personales. Tu montaje, tus montajes guardados, tu presupuesto personal y tus preferencias de vista se guardan solo en el almacenamiento local de tu navegador; no se envían a un servidor nuestro y desaparecen si borras los datos del sitio en tu navegador. Si nos escribes por correo, trataremos tu dirección y el contenido del mensaje solo para responderte.</p>
        <h2>Datos técnicos y alojamiento</h2>
        <p>Como en cualquier web, el proveedor de alojamiento y red de distribución (Cloudflare) procesa datos técnicos de la conexión, como la dirección IP, el navegador y las páginas solicitadas, para entregar el sitio, mantener su seguridad y prevenir abusos. La base legal es el interés legítimo en operar el sitio de forma segura.</p>
        <h2>Medición de uso (Google Analytics y Tag Manager)</h2>
        <p>Usamos Google Tag Manager para cargar Google Analytics 4 y medir de forma agregada cómo se usa el configurador: páginas vistas, eventos de uso (por ejemplo, elegir una pieza o abrir una comparativa), tipo de dispositivo y rendimiento. No enviamos a Google el texto de tus búsquedas ni el contenido de tus montajes guardados. La medición con cookies solo se activa si la aceptas en el aviso de consentimiento (Consent Mode: por defecto, denegado); si la rechazas, Google puede recibir señales limitadas sin cookies para modelización estadística. La base legal del tratamiento con cookies es tu consentimiento, que puedes retirar en cualquier momento desde «Privacidad y cookies» en el pie de página.</p>
        <h2>Publicidad (Google AdSense)</h2>
        <p>Mostramos anuncios de Google AdSense para financiar el sitio. Google y sus socios pueden usar cookies e identificadores para mostrar anuncios personalizados o no personalizados, limitar su frecuencia y medir su rendimiento. En el Espacio Económico Europeo, Reino Unido y Suiza, el consentimiento publicitario lo recoge el mensaje de normativa europea de Google (su plataforma de gestión del consentimiento certificada e integrada con el marco TCF de IAB Europe); fuera de esas regiones, o mientras ese mensaje no esté activo, manda el aviso propio de PiezaClave. En ambos casos, por defecto la publicidad personalizada está denegada hasta que consientes, y puedes cambiar o retirar tu elección desde «Privacidad y cookies». La base legal es tu consentimiento. Puedes consultar cómo usa Google los datos en <a href="https://policies.google.com/technologies/partner-sites" rel="noopener noreferrer">policies.google.com/technologies/partner-sites</a>.</p>
        <h2>Cookies y almacenamiento local</h2>
        <ul>
          <li><strong>Técnico y necesario:</strong> tu elección de consentimiento, tu montaje en curso, montajes guardados, presupuesto personal y preferencias de vista, en el almacenamiento local de tu navegador. No requiere consentimiento porque es imprescindible para las funciones que pides y no se usa para seguirte.</li>
          <li><strong>Medición:</strong> cookies de Google Analytics, solo si aceptas la medición.</li>
          <li><strong>Publicidad:</strong> cookies de Google AdSense y sus socios, solo con tu consentimiento publicitario; sin él pueden mostrarse anuncios no personalizados con identificadores limitados.</li>
          <li><strong>Afiliación:</strong> al pulsar un enlace de afiliado, la red o la tienda de destino puede instalar sus propias cookies para atribuir la compra, según sus propias políticas.</li>
        </ul>
        <p>Puedes borrar o bloquear las cookies y el almacenamiento local desde los ajustes de tu navegador; el configurador seguirá funcionando, aunque perderás el montaje guardado en ese navegador.</p>
        <h2>Enlaces de afiliado</h2>
        <p>PiezaClave participa en programas de afiliación de Amazon (Amazon.es), TradeDoubler (tiendas como PCBox, Beep y MediaMarkt) y Propelbon (tiendas como Neobyte y Aussar, cuando sus ofertas estén activas). Los enlaces marcados como de afiliado llevan un identificador de seguimiento: si compras a través de ellos, la tienda o la red nos comunica la venta de forma agregada para pagarnos una comisión, sin coste adicional para ti y sin que recibamos tus datos de pago ni tu identidad como comprador. Al salir hacia la tienda, el tratamiento de tus datos pasa a regirse por la política de privacidad de esa tienda y de la red de afiliación.</p>
        <h2>Destinatarios y transferencias internacionales</h2>
        <p>Los proveedores citados (Google, Cloudflare y las redes y tiendas de afiliación) actúan como encargados o responsables independientes según el caso y pueden tratar datos fuera del Espacio Económico Europeo, en particular en Estados Unidos, con las garantías previstas en el RGPD (decisión de adecuación UE-EE. UU. o cláusulas contractuales tipo, según el proveedor). No cedemos datos a terceros con fines comerciales propios.</p>
        <h2>Conservación</h2>
        <p>Tu elección de consentimiento y los datos guardados en tu navegador se conservan hasta que los cambies o borres los datos del sitio. Los datos de medición y publicidad se conservan según los plazos configurados en las herramientas de Google y las políticas de cada proveedor. Los correos que nos envíes se conservan el tiempo necesario para atender tu consulta y, en su caso, cumplir obligaciones legales.</p>
        <h2>Tus derechos</h2>
        <p>Puedes ejercer los derechos de acceso, rectificación, supresión, oposición, limitación del tratamiento y portabilidad, así como retirar tu consentimiento en cualquier momento sin que ello afecte a la licitud del tratamiento anterior, escribiendo a <a href="mailto:robertomunozpl10@gmail.com">robertomunozpl10@gmail.com</a>. Si consideras que el tratamiento no se ajusta a la normativa, puedes reclamar ante la Agencia Española de Protección de Datos (<a href="https://www.aepd.es" rel="noopener noreferrer">www.aepd.es</a>), aunque te agradecemos que antes nos lo comentes para intentar resolverlo.</p>
        <h2>Cambios en esta política</h2>
        <p>Si cambian las herramientas que usamos o la normativa aplicable, actualizaremos esta página y su fecha. Te recomendamos revisarla de vez en cuando.</p>
      </section>
    </main>
` + foot(version);
}

// Páginas de confianza: quién mantiene PiezaClave, cómo trabaja, cómo se
// financia y cómo contactar. Contenido editorial propio, sin datos
// personales más allá de los ya públicos en la política de privacidad.
export const trustPages = [
  {
    slug: 'sobre-nosotros',
    name: 'Sobre PiezaClave',
    title: 'Sobre PiezaClave: qué es y cómo trabaja',
    description: 'Qué es PiezaClave, cómo verifica compatibilidad, benchmarks y precios, y cómo se financia sin vender posiciones.',
    body: `
        <p><strong>PiezaClave</strong> es un configurador y comparador de PC gaming para España. Sirve para montar un equipo pieza a pieza comprobando que todo encaja, ver qué rendimiento cabe esperar en juegos y comparar el precio de cada componente en varias tiendas antes de comprar.</p>
        <h2>Qué puedes hacer aquí</h2>
        <ul>
          <li><a href="/#real-builder">Montar tu PC</a> eligiendo procesador, gráfica, placa, memoria, almacenamiento, fuente, caja y refrigeración, con avisos de compatibilidad en cada paso.</li>
          <li>Consultar el <a href="/#catalogo-real">catálogo</a> con fichas de especificaciones, fotos y ofertas vigentes de las tiendas del comparador.</li>
          <li>Leer las <a href="/guias/">guías por presupuesto</a> y las <a href="/comparativas/">comparativas</a>, con montajes completos y su total calculado con precios observados.</li>
          <li>Comprobar los <a href="/#gaming">benchmarks de gaming</a> por procesador y tarjeta gráfica antes de decidir.</li>
        </ul>
        <h2>Cómo verificamos los datos</h2>
        <p>Las especificaciones de cada ficha salen de la documentación oficial del fabricante para ese modelo y variante exactos. Cuando un dato no consta en una fuente oficial, la ficha lo deja como no especificado en vez de inferirlo de un modelo parecido. El precio de salida que muestran algunas fichas es el PVP oficial de lanzamiento cuando el fabricante lo publicó; nunca es una oferta actual.</p>
        <h2>Cómo comprobamos la compatibilidad</h2>
        <p>El configurador cruza las especificaciones de las piezas elegidas: socket y chipset, tipo y velocidad de memoria, formato de placa y caja, longitud de la gráfica, altura del disipador o tamaño del radiador, conectores y potencia de la fuente, y carriles y enlaces para el almacenamiento. Si algo no encaja o queda justo, lo avisa antes de que compres. Es una ayuda de comprobación, no una garantía absoluta: la última palabra la tienen las especificaciones del fabricante y la tienda donde compres.</p>
        <h2>Cómo tratamos los benchmarks</h2>
        <p>Los FPS que mostramos proceden de campañas de medición documentadas, con el equipo, la resolución, los ajustes y la métrica de cada prueba. Solo comparamos cifras medidas en las mismas condiciones; lo no publicado se marca como no documentado y nunca se inventa ni se estima una cifra de rendimiento.</p>
        <h2>Cómo tratamos los precios</h2>
        <p>Los precios del comparador vienen de los feeds autorizados de las tiendas participantes y se refrescan periódicamente. Cada oferta muestra su fecha de comprobación y el envío aparte cuando la tienda lo declara, porque el total es lo que pagas. Las ofertas caducan: si una deja de estar vigente, deja de mostrarse en el configurador y desaparece de las páginas estáticas cuando estas se regeneran en el siguiente refresco, en vez de seguir anunciándose como vigente. El precio y la disponibilidad definitivos son siempre los de la tienda al completar la compra.</p>
        <h2>Cómo se financia PiezaClave</h2>
        <p>PiezaClave se financia con enlaces de afiliado y, cuando está activa, publicidad. Si compras a través de un enlace de afiliado, la tienda puede pagarnos una comisión sin coste adicional para ti. Esa comisión no compra posiciones: el orden de las ofertas y las recomendaciones de las guías se deciden por precio, compatibilidad y rendimiento documentado, no por quién pague más. Lo explicamos con detalle en la página de <a href="/afiliacion/">afiliación y transparencia</a>.</p>
        <h2>Quién lo mantiene</h2>
        <p>PiezaClave es un proyecto independiente mantenido por <strong>Roberto Muñoz Plaza</strong>. No somos una tienda, no vendemos componentes y no cobramos a los fabricantes por aparecer en el catálogo. Si ves un dato erróneo o una oferta que no coincide, escríbenos desde la página de <a href="/contacto/">contacto</a> y lo revisamos.</p>`,
  },
  {
    slug: 'contacto',
    name: 'Contacto',
    title: 'Contacto | PiezaClave',
    description: 'Cómo contactar con PiezaClave para corregir datos, ofertas o guías, y qué información ayuda a revisar tu caso.',
    body: `
        <p>La forma de contactar con PiezaClave es el correo electrónico: <a href="mailto:robertomunozpl10@gmail.com">robertomunozpl10@gmail.com</a>. No hay cuentas de usuario ni formularios: tu montaje se guarda solo en tu navegador, como explica la <a href="/privacidad/">política de privacidad</a>.</p>
        <h2>Para qué escribirnos</h2>
        <ul>
          <li><strong>Un dato erróneo en una ficha:</strong> dinos el componente, el dato que ves y, si la tienes, la fuente oficial del fabricante que lo corrige.</li>
          <li><strong>Una oferta que no coincide:</strong> incluye el enlace de la ficha y la tienda; los precios se refrescan desde los feeds de cada tienda y pueden cambiar entre comprobaciones.</li>
          <li><strong>Una incompatibilidad que no avisamos:</strong> comparte tu montaje y qué piezas chocan; nos ayuda a mejorar las comprobaciones.</li>
          <li><strong>Guías y benchmarks:</strong> dudas, correcciones o juegos y resoluciones que te gustaría ver medidos.</li>
          <li><strong>Tiendas y fabricantes:</strong> propuestas de afiliación, feeds de producto o correcciones de catálogo.</li>
          <li><strong>Privacidad:</strong> ejercicio de derechos sobre tus datos, según la <a href="/privacidad/">política de privacidad</a>.</li>
        </ul>
        <h2>Qué no podemos hacer</h2>
        <p>PiezaClave no vende componentes ni gestiona pedidos, envíos, devoluciones o garantías: eso lo hace siempre la tienda donde compres, aunque llegaras a ella desde un enlace nuestro. Para cualquier incidencia con una compra, contacta directamente con esa tienda con tu número de pedido.</p>
        <h2>Antes de escribir</h2>
        <p>Si tu duda es qué montar con tu presupuesto, empieza por las <a href="/guias/">guías por presupuesto</a>; si es si dos piezas encajan, pruébalas en el <a href="/#real-builder">configurador</a>, que avisa de los conflictos conocidos. Y si aun así queda algo sin resolver, escríbenos: leemos todos los correos, aunque la respuesta puede tardar unos días.</p>`,
  },
  {
    slug: 'aviso-legal',
    name: 'Aviso legal',
    title: 'Aviso legal | PiezaClave',
    description: 'Titular de PiezaClave, condiciones de uso del configurador y comparador, y límites de la información publicada.',
    body: `
        <h2>Titular del sitio</h2>
        <p><strong>piezaclavepc.es</strong> (PiezaClave) es un proyecto independiente cuyo titular es <strong>Roberto Muñoz Plaza</strong>. Puedes contactar con el titular en <a href="mailto:robertomunozpl10@gmail.com">robertomunozpl10@gmail.com</a>. El tratamiento de datos personales se describe en la <a href="/privacidad/">política de privacidad</a> y el uso de cookies en la página de <a href="/cookies/">cookies</a>.</p>
        <h2>Qué es PiezaClave y qué no es</h2>
        <p>PiezaClave es una herramienta informativa: un configurador que comprueba compatibilidades conocidas entre componentes, un catálogo con especificaciones de fabricante, benchmarks documentados y un comparador de ofertas de tiendas terceras. PiezaClave no es una tienda, no vende productos, no procesa pagos y no forma parte de ningún fabricante ni de las tiendas enlazadas. La compra, el envío, la devolución y la garantía se rigen siempre por las condiciones de la tienda donde compres.</p>
        <h2>Información, precios y disponibilidad</h2>
        <p>Trabajamos para que especificaciones, compatibilidades, benchmarks y precios sean correctos y estén actualizados, pero la información se ofrece tal cual, sin garantía de exactitud absoluta. Las especificaciones proceden de la documentación oficial de cada fabricante y pueden variar por revisión o región; los precios y la disponibilidad proceden de los feeds de las tiendas, llevan fecha de comprobación y pueden cambiar o agotarse en cualquier momento. Antes de comprar, confirma en la tienda el modelo exacto, el precio final con envío e impuestos y la disponibilidad. Si detectas un error, avísanos desde <a href="/contacto/">contacto</a>.</p>
        <h2>Enlaces a terceros y afiliación</h2>
        <p>El sitio enlaza a tiendas y a páginas de fabricantes. Algunos enlaces son de afiliado: si compras a través de ellos, PiezaClave puede recibir una comisión sin coste adicional para ti, como se explica en <a href="/afiliacion/">afiliación y transparencia</a>. No controlamos el contenido ni las condiciones de los sitios enlazados y no respondemos de ellos.</p>
        <h2>Propiedad intelectual</h2>
        <p>Los textos, guías, comparativas, la selección y ordenación del catálogo y el diseño de PiezaClave pertenecen a su titular. Las marcas, nombres de producto y logotipos citados pertenecen a sus respectivos propietarios y se usan solo para identificar los componentes. Las imágenes de producto proceden de Icecat y de los feeds autorizados de las tiendas, enlazadas a su oferta. No está permitida la reproducción masiva del contenido ni la extracción automatizada del catálogo sin autorización.</p>
        <h2>Uso del sitio</h2>
        <p>El uso de PiezaClave es gratuito y personal. No debes usarlo para dañar el sitio, interferir en su funcionamiento, extraer datos de forma masiva o suplantar a terceros. Podemos modificar, suspender o retirar contenidos y funciones en cualquier momento para mantener o mejorar el servicio.</p>
        <h2>Publicidad</h2>
        <p>El sitio puede mostrar publicidad de Google AdSense para financiarse, gestionada según tu consentimiento como describe la <a href="/privacidad/">política de privacidad</a>. Los anuncios son responsabilidad de sus anunciantes y no implican recomendación de PiezaClave.</p>
        <h2>Legislación aplicable</h2>
        <p>Este aviso se rige por la legislación española. Si alguna cláusula resultara inválida, el resto seguirá vigente. Podemos actualizar este aviso cuando cambie el servicio o la normativa; la fecha de la página indica la última revisión.</p>`,
  },
  {
    slug: 'afiliacion',
    name: 'Afiliación y transparencia',
    title: 'Afiliación y transparencia | PiezaClave',
    description: 'Cómo gana dinero PiezaClave con enlaces de afiliado y publicidad, y por qué eso no altera precios ni recomendaciones.',
    body: `
        <p>PiezaClave es gratuito para ti. Se financia de dos maneras: <strong>enlaces de afiliado</strong> a las tiendas del comparador y, cuando está activa, <strong>publicidad</strong> de Google AdSense. Esta página explica cómo funciona cada una y qué no compran.</p>
        <h2>Enlaces de afiliado</h2>
        <p>Cuando pulsas un enlace de compra marcado como de afiliado y completas una compra en la tienda, esa tienda o su red de afiliación nos paga una comisión. Para ti el precio es el mismo que si hubieras entrado directamente: la comisión sale del margen de la tienda, no de un recargo. Participamos, entre otros, en el Programa de Afiliados de Amazon EU (Amazon.es) y en programas de tiendas del comparador a través de redes como TradeDoubler y Propelbon. En calidad de Afiliado de Amazon, obtenemos ingresos por las compras adscritas que cumplen los requisitos aplicables.</p>
        <h2>Lo que la afiliación no cambia</h2>
        <ul>
          <li><strong>El orden de las ofertas:</strong> las que declaran envío se ordenan por coste total con envío; las que aún no lo declaran van aparte como «envío por confirmar» y no se presentan como la opción más barata. La comisión de cada tienda no interviene.</li>
          <li><strong>Las recomendaciones:</strong> las guías eligen piezas por compatibilidad, rendimiento documentado y precio observado. Ningún fabricante ni tienda paga por aparecer recomendado.</li>
          <li><strong>Los benchmarks:</strong> las cifras son mediciones documentadas por campaña; nadie puede comprar un resultado mejor.</li>
          <li><strong>El catálogo:</strong> una ficha existe porque el componente existe y está verificado, tenga o no oferta afiliada.</li>
        </ul>
        <h2>Precios y ofertas</h2>
        <p>Los precios proceden de los feeds autorizados de cada tienda, se refrescan periódicamente y muestran su fecha de comprobación y el envío aparte cuando la tienda lo declara. En Amazon no mostramos precios, stock ni disponibilidad: solo el enlace, porque así lo exigen sus normas para afiliados. El precio definitivo es siempre el de la tienda al pagar.</p>
        <h2>Publicidad</h2>
        <p>Los anuncios de Google AdSense se muestran según tu consentimiento de cookies, que puedes cambiar en «Privacidad y cookies» en el pie de página. La publicidad está separada del contenido editorial: un anuncio no es una recomendación de PiezaClave y no influye en guías, comparativas ni en el orden de ofertas.</p>
        <h2>Tu compra es con la tienda</h2>
        <p>Aunque llegues desde PiezaClave, compras a la tienda: ella cobra, envía y responde de devoluciones y garantía. Si algo va mal con un pedido, reclama a la tienda con tu número de pedido; nosotros no tenemos acceso a tus datos de compra ni de pago.</p>
        <p>Si crees que una oferta, una guía o una recomendación no cumple lo que aquí prometemos, escríbenos desde <a href="/contacto/">contacto</a>.</p>`,
  },
  {
    slug: 'cookies',
    name: 'Cookies',
    title: 'Cookies | PiezaClave',
    description: 'Qué cookies y almacenamiento local usa PiezaClave, para qué, y cómo cambiar o retirar tu consentimiento.',
    body: `
        <p>Esta página resume las cookies y el almacenamiento local de <strong>piezaclavepc.es</strong>. El detalle completo del tratamiento de datos está en la <a href="/privacidad/">política de privacidad</a>.</p>
        <h2>Técnico y necesario</h2>
        <p>Tu elección de consentimiento, tu montaje en curso, los montajes guardados, tu presupuesto personal y tus preferencias de vista se guardan en el almacenamiento local de tu navegador. Es imprescindible para que el configurador recuerde tu trabajo, no se envía a un servidor nuestro y no requiere consentimiento. Si borras los datos del sitio en tu navegador, perderás el montaje guardado.</p>
        <h2>Medición</h2>
        <p>Google Analytics 4, cargado mediante Google Tag Manager, usa las cookies propias <code>_ga</code> y <code>_ga_&lt;identificador&gt;</code> para distinguir navegadores y conservar el estado de la sesión. Su caducidad por defecto es de dos años, aunque el navegador puede acortarla. Solo se activan si aceptas la medición en el aviso de consentimiento; por defecto están denegadas. Con ese mismo consentimiento guardamos en el almacenamiento de sesión de la pestaña los parámetros UTM de llegada y una marca de inicio de sesión, que desaparecen al cerrar la pestaña.</p>
        <h2>Publicidad</h2>
        <p>Google AdSense y sus socios pueden usar cookies e identificadores —por ejemplo <code>__gads</code> y <code>__gpi</code> en este dominio e <code>IDE</code> desde doubleclick.net, con una duración máxima habitual de 13 meses— para mostrar anuncios personalizados o no personalizados, limitar su frecuencia y medir su rendimiento. La publicidad personalizada solo se activa con tu consentimiento; sin él pueden mostrarse anuncios no personalizados con identificadores limitados. Google mantiene la lista vigente en <a href="https://business.safety.google/adscookies/" rel="noopener noreferrer">business.safety.google/adscookies</a>.</p>
        <h2>Afiliación</h2>
        <p>Al pulsar un enlace de afiliado, la red o la tienda de destino puede instalar sus propias cookies para atribuir la compra y calcular la comisión, según sus propias políticas. Esas cookies las gestiona la tienda, no PiezaClave, como explica la página de <a href="/afiliacion/">afiliación y transparencia</a>.</p>
        <h2>Cambiar tu elección</h2>
        <p>Puedes cambiar o retirar tu consentimiento en cualquier momento desde «Privacidad y cookies» en el pie de página, o con este botón: <button type="button" class="consent-reopen" data-consent-reopen>Privacidad y cookies</button>. También puedes borrar o bloquear cookies y almacenamiento local desde los ajustes de tu navegador; el configurador seguirá funcionando.</p>`,
  },
];

export function trustPage(page, version) {
  const path = '/' + page.slug + '/';
  const updatedVisible = trustUpdatedOn.split('-').reverse().join('/');
  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': page.slug === 'contacto' ? 'ContactPage' : page.slug === 'sobre-nosotros' ? 'AboutPage' : 'WebPage',
      '@id': site + path,
      name: page.name,
      description: page.description,
      url: site + path,
      inLanguage: 'es-ES',
      dateModified: trustUpdatedOn,
      isPartOf: {'@id': websiteId},
    },
    breadcrumbLd([['Inicio', '/'], [page.name, path]]),
  ];
  return head({title: page.title, description: page.description, path, jsonLd, version, pageContext: {page_type: page.slug}}) + `    <main class="static-page" id="contenido" tabindex="-1">
      ${breadcrumbHtml([['Inicio', '/'], [page.name]])}
      <h1>${esc(page.name)}</h1>
      <section class="static-editorial">
        <p>Última actualización: ${updatedVisible}.</p>${page.body}
      </section>
    </main>
` + foot(version);
}

export const bottleneckPath = '/cuello-de-botella/';
const bottleneckUpdatedOn = '2026-12-30';

// Lo que necesita la calculadora va en la propia página: solo las pruebas de
// los juegos medidos con procesador y gráfica.
export function bottleneckPageData(parts = realProducts) {
  const models = gpuModels(),
    cpus = testedProcessors(parts, cpuCatalog, twin).sort((a, b) => a.name.localeCompare(b.name, 'es', {numeric: true}));
  return {
    ...bottleneckData({cpuCatalog, games, labs, cpus, gpus: models}),
    cpus,
    gpus: Object.fromEntries(models.sort((a, b) => a.localeCompare(b, 'es', {numeric: true})).map((model) => [model, gpuCardSpecs(model).id])),
    gpuParts: Object.fromEntries(parts.filter((part) => part.type === 'gpu').map((part) => [part.id, gpuModelForPart(part)]).filter(([, model]) => model)),
  };
}

export function bottleneckPage(version, {parts = realProducts} = {}) {
  const path = bottleneckPath;
  const title = 'Calculadora de cuello de botella CPU y GPU | PiezaClave';
  const description = metaDescription('Consulta FPS medidos de combinaciones CPU y GPU y compara referencias a 1080p, 1440p y 4K; distingue medición directa de estimación.');
  const data = bottleneckPageData(parts);
  const faq = [
    ['¿Qué es un cuello de botella?', 'Una pieza que impide que otra rinda lo que puede. En juegos, lo habitual es que mande la gráfica. El problema es que el procesador la frene, o que la gráfica se quede muy corta para el resto del equipo.'],
    ['¿Por qué no dais un porcentaje?', 'El límite cambia con el juego, la resolución y los ajustes, así que una cifra única no describe tu PC. Enseñamos los FPS medidos de cada juego para que veas cuándo importa.'],
    ['¿Cómo se calcula?', 'Si existe medición conjunta, la mostramos sin afirmar qué pieza limita. En otras pruebas, comparamos referencias; solo votan las que comparten resolución, escena, ajustes y estado RT documentado. Diferencias inferiores al 15 % se consideran próximas. No es una medición de tu equipo.'],
    ['¿Por qué falta mi resolución o mi pieza?', 'Si faltan pruebas comparables, mostramos referencias con sus condiciones sin indicar un límite. Se necesitan al menos tres comparaciones comparables para una estimación.'],
  ];
  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      '@id': site + path,
      name: title.replace(' | PiezaClave', ''),
      description,
      url: site + path,
      inLanguage: 'es-ES',
      isPartOf: {'@id': websiteId},
    },
    breadcrumbLd([['Inicio', '/'], ['Cuello de botella', path]]),
  ];
  const options = (rows) => rows.map(([value, label]) => `<option value="${esc(value)}">${esc(label)}</option>`).join('');
  return head({title, description, path, jsonLd, version, pageContext: {page_type: 'bottleneck'}, stylesheet: '/bottleneck.css'}) + `    <main class="static-page" id="contenido" tabindex="-1">
      ${breadcrumbHtml([['Inicio', '/'], ['Cuello de botella']])}
      <h1>Calculadora de cuello de botella</h1>
      <p class="static-summary">Elige tu gráfica y tu procesador: consulta mediciones directas o referencias de pruebas distintas. Solo se indica un posible límite si hay evidencia suficiente.</p>
      <form class="bottleneck-form" onsubmit="return false">
        <label>Tarjeta gráfica
          <select id="bottleneck-gpu" disabled><option value="">Elige tu gráfica</option>${options(Object.keys(data.gpus).map((model) => [model, model]))}</select>
        </label>
        <label>Procesador
          <select id="bottleneck-cpu" disabled><option value="">Elige tu procesador</option>${options(data.cpus.map((cpu) => [cpu.id, cpu.name]))}</select>
        </label>
        <fieldset>
          <legend>Resolución</legend>
${resolutions.map((resolution) => `          <label><input type="radio" name="bottleneck-resolution" value="${resolution}"${resolution === '1440p' ? ' checked' : ''} disabled> ${resolution}</label>`).join('\n')}
        </fieldset>
      </form>
      <noscript><p>La calculadora necesita JavaScript.</p></noscript>
      <div id="bottleneck-result" aria-live="polite"></div>
      <section class="static-editorial">
        <h2>Cómo leer el resultado</h2>
${faq.map(([question, answer]) => `        <h3>${esc(question)}</h3>\n        <p>${esc(answer)}</p>`).join('\n')}
        <p>Los FPS son de las pruebas enlazadas en cada juego, con sus ajustes y su equipo: en tu PC pueden variar. Consulta también los <a href="/#gaming">benchmarks de gaming</a> y las <a href="/comparativas/">comparativas de gráficas</a>.</p>
      </section>
      <script type="application/json" id="bottleneck-data">${JSON.stringify(data).replaceAll('<', '\\u003c')}</script>
      <script type="module" src="/bottleneck-page.js?v=${version}"></script>
    </main>
` + foot(version);
}

// Solo entran en el sitemap URLs canónicas e indexables: sin query, hash,
// rutas heredadas que redirigen ni duplicados.
export function isIndexableSitemapUrl(loc) {
  if (typeof loc !== 'string' || !loc.startsWith(site + '/')) return false;
  if (/[?#]/.test(loc) || loc.includes('/componentes/')) return false;
  const redirects = new Set(legacyGuideRedirects.map(([from]) => site + from));
  return !redirects.has(loc);
}

export function sitemapXml(products, today) {
  // La fecha de fichas y categorías es la de revisión del catálogo, no la
  // del despliegue: no afirmar que todo cambió en cada build.
  const urls = [
    [`${site}/`, today, '1.0'],
    ...categoryPages.map(([type]) => [site + categoryPath(type), realCheckedOn, '0.8']),
    [site + '/guias/', guidesUpdatedOn, '0.9'],
    ...howToGuides.map((guide) => [site + guidePath(guide), guidesUpdatedOn, '0.9']),
    ...budgetGuides.map((guide) => [site + guidePath(guide), guidesUpdatedOn, '0.9']),
    ...valueGuides.map((guide) => [site + guidePath(guide), guidesUpdatedOn, '0.9']),
    ...resolutionGuides.map((guide) => [site + guidePath(guide), guidesUpdatedOn, '0.9']),
    ...usageGuides.map((guide) => [site + guidePath(guide), guidesUpdatedOn, '0.9']),
    [site + '/comparativas/', guidesUpdatedOn, '0.9'],
    ...gpuComparisons.map((comparison) => [site + comparisonPath(comparison), guidesUpdatedOn, '0.9']),
    [site + bottleneckPath, bottleneckUpdatedOn, '0.9'],
    [site + '/privacidad/', privacyUpdatedOn, '0.3'],
    ...trustPages.map((page) => [site + '/' + page.slug + '/', trustUpdatedOn, '0.3']),
    ...products.map((part) => [site + partPath(part), realCheckedOn, '0.6', part]),
  ];
  const seen = new Set();
  const body = urls.filter(([loc]) => {
    if (!isIndexableSitemapUrl(loc) || seen.has(loc)) return false;
    seen.add(loc);
    return true;
  }).map(([loc, lastmod, priority, part]) => {
    // Sitemap de imágenes: solo la foto Icecat de la ficha (la misma que
    // og:image/JSON-LD). Las fotos de tienda del feed nunca entran aquí:
    // van ligadas a la oferta y caducan con ella.
    const image = part?.image?.source === 'icecat' && part.image.src?.startsWith('https://images.icecat.biz/')
      ? `<image:image><image:loc>${esc(part.image.src)}</image:loc><image:title>${esc(partName(part) + ' — ' + categories[part.type])}</image:title></image:image>`
      : '';
    return `  <url><loc>${loc}</loc><lastmod>${lastmod}</lastmod><priority>${priority}</priority>${image}</url>`;
  }).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${body}\n</urlset>\n`;
}

export function duplicatedTitleIds(products) {
  const seen = new Map();
  for (const part of products) {
    const title = partName(part) + ' — ' + categories[part.type];
    seen.set(title, [...(seen.get(title) ?? []), part.id]);
  }
  return new Set([...seen.values()].filter((ids) => ids.length > 1).flat());
}

// Clave de similitud técnica por categoría: ordenar el grupo marca+categoría
// por esta clave hace que los vecinos circulares sean modelos parecidos
// (mismo socket, chip, tipo de memoria...) sin romper el reparto.
function similarityKey(part) {
  const spec = part.spec ?? {};
  switch (part.type) {
    case 'cpu': return spec.socket ?? '';
    case 'gpu': {
      const chip = /\b(RTX|RX|Arc)\s*([A-Z]?\d{3,4})/i.exec(part.model);
      return chip ? (chip[1] + ' ' + chip[2]).toUpperCase() : '';
    }
    case 'board': return spec.socket ?? '';
    case 'ram': return spec.memory ?? '';
    case 'ssd': return spec.storage ?? '';
    case 'psu': return spec.form ?? '';
    case 'case': return spec.forms?.[0] ?? '';
    case 'cooler': return spec.radiatorClass ? `AIO-${spec.radiatorClass}` : (spec.height ? 'aire' : (spec.sockets?.[0] ?? ''));
    default: return '';
  }
}

// Relacionados de cada ficha: prioriza fichas de su misma marca, categoría y
// clase técnica (similarityKey) en orden circular y completa huecos con otras
// clases de la misma marca+categoría mediante intercambios de aristas para que
// en grupos grandes cada ficha reciba exactamente `count` enlaces entrantes.
function addCircularRing(related, ordered, count) {
  const take = Math.min(count, ordered.length - 1);
  ordered.forEach((part, index) => {
    related.set(part.id, Array.from({length: take},
      (_, offset) => ordered[(index + offset + 1) % ordered.length]));
  });
}

export function relatedByPartId(products, count = 8) {
  const byModel = (a, b) => a.model.localeCompare(b.model, 'es') || a.id.localeCompare(b.id);
  const bySimilarity = (a, b) => similarityKey(a).localeCompare(similarityKey(b), 'es') || byModel(a, b);
  const groups = new Map();
  for (const part of products) {
    const key = part.brand + '|' + part.type;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(part);
  }
  const related = new Map();
  for (const group of groups.values()) {
    if (group.length <= count + 1) {
      addCircularRing(related, [...group].sort(bySimilarity), count);
      continue;
    }
    const subgroups = new Map();
    for (const part of group) {
      const key = similarityKey(part);
      if (!subgroups.has(key)) subgroups.set(key, []);
      subgroups.get(key).push(part);
    }
    const large = [];
    const rest = [];
    for (const key of [...subgroups.keys()].sort((a, b) => a.localeCompare(b, 'es'))) {
      const sub = subgroups.get(key);
      if (sub.length > count) large.push([...sub].sort(byModel));
      else rest.push(...sub);
    }
    if (!large.length) {
      addCircularRing(related, rest.sort(bySimilarity), count);
      continue;
    }
    for (const sub of large) addCircularRing(related, sub, count);
    if (!rest.length) continue;
    rest.sort(bySimilarity);
    addCircularRing(related, rest, count);
    if (rest.length > count) continue;
    const need = count - (rest.length - 1);
    const donors = large.flat();
    const donorIds = new Set(donors.map((p) => p.id));
    let cursor = 0;
    for (const r of rest) {
      const rList = related.get(r.id);
      for (let j = 0; j < need; j++) {
        for (let tries = 0; tries < donors.length * count; tries++) {
          const u = donors[cursor % donors.length];
          cursor++;
          const uList = related.get(u.id);
          if (uList.includes(r)) continue;
          const edgeIdx = uList.findLastIndex((v) => donorIds.has(v.id) && !rList.includes(v));
          if (edgeIdx === -1) continue;
          const v = uList[edgeIdx];
          uList[edgeIdx] = r;
          rList.push(v);
          break;
        }
      }
    }
  }
  // Grupos marca+categoría de ≤count fichas: el anillo interno deja a cada
  // ficha con menos de `count` relacionados salientes y entrantes (la única
  // RAM Gigabyte no tenía ninguno). Se completa su lista con modelos de
  // otras marcas de la misma categoría y clase técnica, diversificando
  // marcas, y cada enlace nuevo W→B se empareja con un intercambio
  // A→B ⇒ A→W (A, de un grupo grande, ya enlazaba a B): B conserva sus
  // entrantes, W gana uno y nadie pasa de `count` salientes. Así todas las
  // fichas quedan con `count` relacionados en ambos sentidos siempre que
  // el catálogo de su categoría dé donantes para el intercambio.
  const byId = new Map(products.map((part) => [part.id, part]));
  const similarity = new Map(products.map((part) => [part.id, similarityKey(part)]));
  const inbound = new Map(products.map((part) => [part.id, 0]));
  const predecessors = new Map(products.map((part) => [part.id, new Set()]));
  for (const [id, list] of related) {
    for (const rel of list) {
      inbound.set(rel.id, inbound.get(rel.id) + 1);
      predecessors.get(rel.id).add(id);
    }
  }
  const byType = new Map();
  for (const part of products) {
    if (!byType.has(part.type)) byType.set(part.type, []);
    byType.get(part.type).push(part);
  }
  const weak = products
    .filter((part) => related.get(part.id).length < count)
    .sort((a, b) => related.get(a.id).length - related.get(b.id).length
      || a.id.localeCompare(b.id));
  for (const part of weak) {
    const list = related.get(part.id);
    const pickedBrands = new Set();
    while (list.length < count) {
      const already = new Set(list.map((rel) => rel.id));
      // Donante A válido para un candidato B: de grupo grande, ya enlaza a
      // B y aún no enlaza a esta ficha; se prefiere de su clase técnica.
      const donorFor = (candidate) => [...predecessors.get(candidate.id)]
        .filter((id) => id !== part.id
          && groups.get(byId.get(id).brand + '|' + part.type).length > count
          && !related.get(id).some((rel) => rel.id === part.id))
        .sort((a, b) => (similarity.get(b) === similarity.get(part.id))
          - (similarity.get(a) === similarity.get(part.id))
          || a.localeCompare(b))[0];
      const candidates = byType.get(part.type)
        .filter((other) => other.id !== part.id && !already.has(other.id))
        .map((other) => ({other, donor: donorFor(other)}))
        .filter(({donor}) => donor)
        .sort((x, y) =>
          (similarity.get(y.other.id) === similarity.get(part.id))
            - (similarity.get(x.other.id) === similarity.get(part.id))
          || (groups.get(x.other.brand + '|' + part.type).length <= count)
            - (groups.get(y.other.brand + '|' + part.type).length <= count)
          || pickedBrands.has(x.other.brand) - pickedBrands.has(y.other.brand)
          || (similarity.get(y.donor) === similarity.get(part.id))
            - (similarity.get(x.donor) === similarity.get(part.id))
          || inbound.get(x.other.id) - inbound.get(y.other.id)
          || byModel(x.other, y.other));
      if (!candidates.length) break;
      const {other, donor} = candidates[0];
      list.push(other);
      pickedBrands.add(other.brand);
      predecessors.get(other.id).add(part.id);
      const donorList = related.get(donor);
      donorList[donorList.findIndex((rel) => rel.id === other.id)] = part;
      predecessors.get(other.id).delete(donor);
      predecessors.get(part.id).add(donor);
      inbound.set(part.id, inbound.get(part.id) + 1);
    }
  }
  return related;
}

export async function generateStatic({outDir, products = realProducts, today, version, prices = publishedPrices, now = Date.now(), warn = console.warn}) {
  // Sin esta guarda, un id duplicado sobrescribiría una ficha y una
  // categoría desconocida quedaría en el sitemap sin página generada.
  const seenIds = new Set();
  for (const part of products) {
    if (seenIds.has(part.id)) throw Error('Id de ficha duplicado en el catálogo: ' + part.id);
    seenIds.add(part.id);
    if (!pluralByType.has(part.type)) {
      throw Error('Categoría sin página estática para ' + part.id + ': ' + part.type);
    }
  }
  const priceInput = {products, prices, now};
  for (const alert of [...guidePriceAlerts(priceInput), ...examplePriceAlerts(priceInput)]) warn(alert);
  const duplicatedTitles = duplicatedTitleIds(products);
  const relatedMap = relatedByPartId(products);
  const rowsById = prices === publishedPrices ? pricesByProduct : Map.groupBy(prices, (row) => row.productId);
  const offerById = new Map(products.map((part) => [part.id, bestOfferOf(part, rowsById.get(part.id) ?? [], now)]));
  const priority = priorityParts(products, {
    hasOffer: (part) => offerById.get(part.id) !== null,
    hasPhoto: (part) => partPhotos(part, rowsById.get(part.id), now).length > 0,
  });
  const links = priorityLinks(products, priority, {related: relatedMap, priceOf: (part) => offerCents(offerById.get(part.id))});
  const byType = new Map(categoryPages.map(([type]) => [type, []]));
  for (const part of products) byType.get(part.type).push(part);
  const offeredGpus = byType.get('gpu').filter((part) => offerById.get(part.id));
  let pages = 0;
  for (const [type] of categoryPages) {
    const dir = new URL(categorySlugs[type] + '/', outDir);
    await rm(dir, {recursive: true, force: true});
    await mkdir(dir, {recursive: true});
    await writeFile(new URL('index.html', dir), categoryPage(type, byType.get(type), version, {prices, now}));
    pages++;
    for (const part of byType.get(type)) {
      const partDir = new URL(part.id + '/', dir);
      await mkdir(partDir, {recursive: true});
      const related = relatedMap.get(part.id) ?? [];
      const priceOf = (other) => offerCents(offerById.get(other.id));
      const better = part.type === 'gpu' && !offerById.get(part.id) ? gpuReplacements(part, offeredGpus, priceOf) : [];
      const others = links.offers.get(part.id).filter((other) => !better.includes(other)).sort((a, b) => priceOf(a) - priceOf(b));
      const alternatives = [...better, ...others].map((other) => ({part: other, offer: offerById.get(other.id)}));
      await writeFile(new URL('index.html', partDir),
        partPage(part, version, {disambiguate: duplicatedTitles.has(part.id), related, alternatives, tested: links.tested.get(part.id), duplicatedIds: duplicatedTitles, prices, now}));
      pages++;
    }
  }
  const guidesDir = new URL('guias/', outDir);
  await rm(guidesDir, {recursive: true, force: true});
  await mkdir(guidesDir, {recursive: true});
  await writeFile(new URL('index.html', guidesDir), guidesIndexPage(version));
  pages++;
  for (const guide of budgetGuides) {
    const guideDir = new URL(guide.slug + '/', guidesDir);
    await mkdir(guideDir, {recursive: true});
    await writeFile(new URL('index.html', guideDir), guidePage(guide, products, version, {prices, now}));
    pages++;
  }
  for (const guide of valueGuides) {
    const guideDir = new URL(guide.slug + '/', guidesDir);
    await mkdir(guideDir, {recursive: true});
    await writeFile(new URL('index.html', guideDir), valueGuidePage(guide, products, version, {prices, now}));
    pages++;
  }
  for (const guide of resolutionGuides) {
    const guideDir = new URL(guide.slug + '/', guidesDir);
    await mkdir(guideDir, {recursive: true});
    await writeFile(new URL('index.html', guideDir), resolutionGuidePage(guide, products, version, {prices, now}));
    pages++;
  }
  for (const guide of usageGuides) {
    const guideDir = new URL(guide.slug + '/', guidesDir);
    await mkdir(guideDir, {recursive: true});
    await writeFile(new URL('index.html', guideDir), usageGuidePage(guide, products, version, {prices, now}));
    pages++;
  }
  for (const guide of howToGuides) {
    const guideDir = new URL(guide.slug + '/', guidesDir);
    await mkdir(guideDir, {recursive: true});
    await writeFile(new URL('index.html', guideDir), howToGuidePage(guide, version));
    pages++;
  }
  const comparisonsDir = new URL('comparativas/', outDir);
  await rm(comparisonsDir, {recursive: true, force: true});
  await mkdir(comparisonsDir, {recursive: true});
  await writeFile(new URL('index.html', comparisonsDir), comparisonsIndexPage(version, {parts: products, prices, now}));
  pages++;
  for (const comparison of gpuComparisons) {
    const comparisonDir = new URL(comparison.slug + '/', comparisonsDir);
    await mkdir(comparisonDir, {recursive: true});
    await writeFile(new URL('index.html', comparisonDir), comparisonPage(comparison, products, version, {prices, now}));
    pages++;
  }
  const bottleneckDir = new URL('cuello-de-botella/', outDir);
  await rm(bottleneckDir, {recursive: true, force: true});
  await mkdir(bottleneckDir, {recursive: true});
  await writeFile(new URL('index.html', bottleneckDir), bottleneckPage(version, {parts: products}));
  pages++;
  const privacyDir = new URL('privacidad/', outDir);
  await rm(privacyDir, {recursive: true, force: true});
  await mkdir(privacyDir, {recursive: true});
  await writeFile(new URL('index.html', privacyDir), privacyPage(version));
  pages++;
  for (const page of trustPages) {
    const dir = new URL(page.slug + '/', outDir);
    await rm(dir, {recursive: true, force: true});
    await mkdir(dir, {recursive: true});
    await writeFile(new URL('index.html', dir), trustPage(page, version));
    pages++;
  }
  await writeFile(new URL('buscador.json', outDir), JSON.stringify(searchIndex(products, {
    nameOf: (part) => partDisplayName(part, duplicatedTitles.has(part.id)),
    offerOf: (part) => bestOfferOf(part, prices, now),
    photoOf: (part) => partPhotos(part, prices === publishedPrices ? undefined : prices, now)[0],
  })));
  await writeFavicons(outDir, writeFile);
  await writeOgImage(outDir, writeFile);
  await writeFile(new URL('sitemap.xml', outDir), sitemapXml(products, today));
  await writeFile(new URL('_redirects', outDir), redirectsFile(products));
  return pages;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const pkg = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));
  const version = pkg.version.split('.').slice(0, 2).join('.');
  const today = new Date().toISOString().slice(0, 10);
  const pages = await generateStatic({
    outDir: new URL('../public/', import.meta.url),
    today,
    version,
  });
  console.log(`Páginas estáticas generadas: ${pages} + sitemap.xml`);
}
