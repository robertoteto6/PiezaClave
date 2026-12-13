// Genera las páginas estáticas del catálogo: una por categoría y una por
// ficha, más el sitemap completo. Se ejecuta en el build de Cloudflare
// Pages (node scripts/generate-static.mjs); lo generado no se commitea.
// Las fichas reutilizan las mismas filas de especificaciones que las
// tarjetas del configurador para que ambas digan lo mismo. No se publica
// ningún precio ni disponibilidad: solo datos verificados del catálogo y
// el enlace de afiliado de Amazon (directo al ASIN verificado si lo hay;
// si no, búsqueda por EAN o marca y modelo, sin afirmar disponibilidad).
import {mkdir, readFile, rm, writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {realProducts, realCardRows, realDetailRows, realCheckedOn} from '../public/real-catalog.js';
import {categories, categorySlugs, partPagePath, amazonAffiliateUrl} from '../public/builder-common.js';

const site = 'https://piezaclavepc.es';

// Orden y presentación de las categorías en las rutas públicas.
export const categoryPages = [
  ['cpu', 'Procesadores'],
  ['gpu', 'Tarjetas gráficas'],
  ['board', 'Placas base'],
  ['ram', 'Memoria RAM'],
  ['ssd', 'Almacenamiento SSD'],
  ['psu', 'Fuentes de alimentación'],
  ['case', 'Cajas'],
  ['cooler', 'Disipadores'],
];
const pluralByType = new Map(categoryPages);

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
  cooler: 'Otros disipadores',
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

export function redirectsFile(products) {
  const byId = new Map(products.map((part) => [part.id, part]));
  const lines = ['/componentes/ / 301'];
  for (const id of legacyFeaturedIds) {
    const part = byId.get(id);
    if (!part) throw Error('Ficha destacada heredada sin pieza en el catálogo: ' + id);
    lines.push(`/componentes/${id} ${partPath(part)} 301`);
    lines.push(`/componentes/${id}/ ${partPath(part)} 301`);
  }
  return lines.join('\n') + '\n';
}

const esc = (value) => String(value)
  .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;').replaceAll("'", '&#39;');

const partName = (part) => part.brand + ' ' + part.model;

const disclosure = 'PiezaClave es participante del Programa de Afiliados de Amazon EU, un programa de publicidad para afiliados diseñado para proporcionar a sitios web un modo de obtener comisiones por publicidad, publicitando e incluyendo enlaces a Amazon.es. Los enlaces «Ver en Amazon» son enlaces de afiliado: si compras a través de ellos, PiezaClave puede recibir una comisión sin coste adicional para ti.';

const imageCredit = 'Imágenes de producto: Icecat. Database Right data-sheet 2026 Icecat. All rights reserved.';

function head({title, description, path, jsonLd, version, image, ogType = 'website'}) {
  const url = site + path;
  return `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <!-- Google Tag Manager -->
  <script>(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
  new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
  j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
  'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
  })(window,document,'script','dataLayer','GTM-MR9J3LQ8');</script>
  <!-- End Google Tag Manager -->
  <!-- Google AdSense -->
  <script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-4781312631766864" crossorigin="anonymous"></script>
  <meta name="theme-color" content="#090d12">
  <meta name="description" content="${esc(description)}">
  <link rel="canonical" href="${url}">
  <meta property="og:type" content="${ogType}">
  <meta property="og:locale" content="es_ES">
  <meta property="og:site_name" content="PiezaClave">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(description)}">
  <meta property="og:url" content="${url}">${image ? `
  <meta property="og:image" content="${esc(image)}">` : ''}
  <meta name="twitter:card" content="${image ? 'summary_large_image' : 'summary'}">
  <meta name="twitter:title" content="${esc(title)}">
  <meta name="twitter:description" content="${esc(description)}">${image ? `
  <meta name="twitter:image" content="${esc(image)}">` : ''}
  <link rel="icon" type="image/svg+xml" href="/favicon.svg">
  <title>${esc(title)}</title>
  <script type="application/ld+json">
${JSON.stringify(jsonLd, null, 2).replaceAll('<', '\\u003c')}
  </script>
  <link rel="preload" href="/manrope.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="/style.css?v=${version}">
</head>
<body>
  <!-- Google Tag Manager (noscript) -->
  <noscript><iframe src="https://www.googletagmanager.com/ns.html?id=GTM-MR9J3LQ8"
  height="0" width="0" style="display:none;visibility:hidden"></iframe></noscript>
  <!-- End Google Tag Manager (noscript) -->
  <div class="shell">
    <header class="masthead">
      <a href="/" class="brand" aria-label="PiezaClave, inicio">
        <svg class="brand-mark" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M12 3 21 8v8l-9 5-9-5V8zM3 8l9 5 9-5m-9 5v8"/></svg>
        <span class="brand-name">Pieza<span>Clave</span></span>
      </a>
      <nav class="top-nav" aria-label="Secciones">
        <a class="top-nav-primary" aria-label="Monta tu PC" href="/#real-builder"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="13" rx="2"/><path d="M12 17v3M8 20h8"/></svg><span>Monta tu PC</span></a>
        <a href="/#catalogo-real"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 2 8l10 5 10-5zM2 12l10 5 10-5M2 16l10 5 10-5"/></svg>Catálogo real</a>
      </nav>
    </header>
`;
}

function foot(version) {
  const nav = categoryPages
    .map(([type, plural]) => `<a href="${categoryPath(type)}">${plural}</a>`)
    .join('');
  return `    <nav class="category-nav" aria-label="Categorías del catálogo">${nav}</nav>
    <footer><span>PiezaClave</span><span>v${version} · Catálogo y comparación de precios</span><span class="affiliate-disclosure">${disclosure}</span><span class="image-credit">${imageCredit}</span></footer>
  </div>
</body>
</html>
`;
}

function specRowsHtml(rows) {
  return rows.map(([label, value]) =>
    `<div class="real-spec-row"><dt>${esc(label)}</dt><dd${value === null ? ' class="real-spec-missing"' : ''}>${esc(value ?? 'No especificado')}</dd></div>`
  ).join('\n          ');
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
  const window = clean.slice(0, max);
  const sentenceEnd = Math.max(window.lastIndexOf('. '), window.lastIndexOf('! '), window.lastIndexOf('? '));
  if (sentenceEnd >= max * 0.6) return window.slice(0, sentenceEnd + 1);
  let cut = window.slice(0, window.lastIndexOf(' ')).replace(/[\s,;:·\-–—]+$/, '');
  while (danglingWords.has(cut.split(' ').at(-1)?.toLowerCase())) {
    cut = cut.slice(0, cut.lastIndexOf(' ')).replace(/[\s,;:·\-–—]+$/, '');
  }
  return cut + '…';
}

export function partPage(part, version, {disambiguate = false, related = []} = {}) {
  const name = partName(part);
  const category = categories[part.type];
  const plural = pluralByType.get(part.type);
  const path = partPath(part);
  const title = disambiguate
    ? `${name} (${part.reference}) — ${category} | PiezaClave`
    : `${name} — ${category} | PiezaClave`;
  const description = metaDescription(
    `${name} (${part.reference}): especificaciones verificadas. ${part.summary ?? ''} Compáralo y añádelo a tu montaje en PiezaClave.`);
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name,
    description: part.summary ?? description,
    category: plural,
    brand: {'@type': 'Brand', name: part.brand},
    mpn: part.reference,
    url: site + path,
  };
  if (part.ean?.length === 13) jsonLd.gtin13 = part.ean;
  if (part.ean?.length === 12) jsonLd.gtin12 = part.ean;
  if (part.image?.src) jsonLd.image = part.image.src;
  const rows = [...realCardRows(part), ...realDetailRows(part)];
  const amazon = amazonAffiliateUrl(part);
  const amazonDirect = amazon?.includes('/dp/');
  const verifyDate = realCheckedOn.split('-').reverse().join('/');
  return head({title, description, path, jsonLd: [jsonLd, breadcrumbLd([['Inicio', '/'], [plural, categoryPath(part.type)], [name, path]])], version, image: part.image?.src, ogType: 'product'}) + `    <main class="static-page">
      <nav class="breadcrumb" aria-label="Migas de pan"><a href="/">Inicio</a> <span aria-hidden="true">›</span> <a href="${categoryPath(part.type)}">${plural}</a> <span aria-hidden="true">›</span> <span aria-current="page">${esc(name)}</span></nav>
      <p class="static-kicker">${esc(category)}</p>
      <h1>${esc(name)}</h1>
      <p class="static-reference">Referencia del fabricante: ${esc(part.reference)}</p>${part.image?.src ? `
      <img class="static-photo" src="${esc(part.image.medium ?? part.image.src)}"${part.image.medium ? ` srcset="${esc(part.image.medium)} 500w, ${esc(part.image.src)} 1600w" sizes="(max-width: 600px) 100vw, 520px"` : ''} alt="${esc(name)}" width="1200" height="900" loading="eager" fetchpriority="high" decoding="async" referrerpolicy="no-referrer" onerror="this.remove()">` : ''}
      ${part.summary ? `<p class="static-summary">${esc(part.summary)}</p>` : ''}
      <div class="real-card-specs">
        <dl class="real-spec-grid" aria-label="Especificaciones">
          ${specRowsHtml(rows)}
        </dl>
        ${part.launchPrice ? '<small class="real-launch-price-note">Precio de salida del fabricante, no una oferta actual.</small>' : ''}
      </div>
      <div class="static-actions">
        <a class="button muted" href="/?pieza=${encodeURIComponent(part.id)}#catalogo-real">${part.browseOnly ? 'Ver en el catálogo' : 'Añadir a mi montaje'}</a>
        ${amazon ? `<a class="button muted" href="${esc(amazon)}" target="_blank" rel="sponsored noopener noreferrer" aria-label="${amazonDirect ? `Ver ${esc(name)} en Amazon` : `Buscar ${esc(name)} en Amazon`}, enlace de afiliado (abre otra pestaña)">Ver en Amazon</a>` : ''}
        <a class="button muted" href="${esc(part.source)}" target="_blank" rel="noopener noreferrer" aria-label="Ficha oficial de ${esc(name)} (abre otra pestaña)">Ficha oficial</a>
      </div>
${related.length ? `      <section class="static-related" aria-label="Componentes relacionados">
        <h2>${relatedHeadingByType[part.type]} de ${esc(part.brand)}</h2>
        <ul class="static-list">
${related.map((rel) => `          <li><a href="${partPath(rel)}">${esc(partName(rel))}</a></li>`).join('\n')}
        </ul>
      </section>
` : ''}      <p class="static-evidence">Ficha revisada: ${verifyDate}. Datos verificados contra la documentación oficial del fabricante.</p>
    </main>
` + foot(version);
}

export function categoryPage(type, parts, version) {
  const plural = pluralByType.get(type);
  const path = categoryPath(type);
  const title = `${plural} — catálogo verificado | PiezaClave`;
  const description = `${parts.length} ${plural.toLowerCase()} con especificaciones verificadas contra la ficha oficial del fabricante. Compara modelos y monta tu PC en PiezaClave.`;
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: title,
    description,
    url: site + path,
    inLanguage: 'es',
  };
  const byBrand = new Map();
  for (const part of parts) {
    if (!byBrand.has(part.brand)) byBrand.set(part.brand, []);
    byBrand.get(part.brand).push(part);
  }
  const brands = [...byBrand.keys()].sort((a, b) => a.localeCompare(b, 'es'));
  const sections = brands.map((brand) => {
    const items = byBrand.get(brand)
      .sort((a, b) => a.model.localeCompare(b.model, 'es'))
      .map((part) => `<li><a href="${partPath(part)}">${esc(partName(part))}</a></li>`)
      .join('\n          ');
    return `      <section class="static-brand">
        <h2>${esc(brand)}</h2>
        <ul class="static-list">
          ${items}
        </ul>
      </section>`;
  }).join('\n');
  return head({title, description, path, jsonLd: [jsonLd, breadcrumbLd([['Inicio', '/'], [plural, path]])], version}) + `    <main class="static-page">
      <nav class="breadcrumb" aria-label="Migas de pan"><a href="/">Inicio</a> <span aria-hidden="true">›</span> <span aria-current="page">${plural}</span></nav>
      <h1>${plural}</h1>
      <p class="static-summary">${parts.length} modelos documentados con especificaciones verificadas contra la ficha oficial del fabricante. Elige uno para ver su ficha completa o <a href="/#catalogo-real">explora el catálogo</a> para compararlos.</p>
${sections}
    </main>
` + foot(version);
}

export function sitemapXml(products, today) {
  // La fecha de fichas y categorías es la de revisión del catálogo, no la
  // del despliegue: no afirmar que todo cambió en cada build.
  const urls = [
    [`${site}/`, today, '1.0'],
    ...categoryPages.map(([type]) => [site + categoryPath(type), realCheckedOn, '0.8']),
    ...products.map((part) => [site + partPath(part), realCheckedOn, '0.6']),
  ];
  const body = urls.map(([loc, lastmod, priority]) =>
    `  <url><loc>${loc}</loc><lastmod>${lastmod}</lastmod><priority>${priority}</priority></url>`
  ).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`;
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
    case 'cooler': return spec.sockets?.[0] ?? '';
    default: return '';
  }
}

// Relacionados de cada ficha: los 8 siguientes de su grupo marca+categoría
// en orden circular (ordenado por similitud y modelo). Así cada ficha de un
// grupo grande recibe exactamente 8 enlaces entrantes, en vez de concentrar
// todos en los primeros modelos alfabéticos y dejar el resto a cero.
export function relatedByPartId(products, count = 8) {
  const groups = new Map();
  for (const part of products) {
    const key = part.brand + '|' + part.type;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(part);
  }
  const related = new Map();
  for (const group of groups.values()) {
    const ordered = [...group].sort((a, b) =>
      similarityKey(a).localeCompare(similarityKey(b), 'es')
      || a.model.localeCompare(b.model, 'es')
      || a.id.localeCompare(b.id));
    const take = Math.min(count, ordered.length - 1);
    ordered.forEach((part, index) => {
      related.set(part.id, Array.from({length: take},
        (_, offset) => ordered[(index + offset + 1) % ordered.length]));
    });
  }
  return related;
}

export async function generateStatic({outDir, products = realProducts, today, version}) {
  const duplicatedTitles = duplicatedTitleIds(products);
  const relatedMap = relatedByPartId(products);
  const byType = new Map(categoryPages.map(([type]) => [type, []]));
  for (const part of products) byType.get(part.type)?.push(part);
  let pages = 0;
  for (const [type] of categoryPages) {
    const dir = new URL(categorySlugs[type] + '/', outDir);
    await rm(dir, {recursive: true, force: true});
    await mkdir(dir, {recursive: true});
    await writeFile(new URL('index.html', dir), categoryPage(type, byType.get(type), version));
    pages++;
    for (const part of byType.get(type)) {
      const partDir = new URL(part.id + '/', dir);
      await mkdir(partDir, {recursive: true});
      const related = relatedMap.get(part.id) ?? [];
      await writeFile(new URL('index.html', partDir),
        partPage(part, version, {disambiguate: duplicatedTitles.has(part.id), related}));
      pages++;
    }
  }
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
