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
import {realProducts, realCardRows, realDetailRows, realCheckedOn, catalogBuildUrl, emptySlot} from '../public/real-catalog.js';
import {categories, categorySlugs, partPagePath, amazonAffiliateUrl} from '../public/builder-common.js';
import {games} from '../public/gaming-data.js';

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
    .join('') + '<a href="/guias/">Guías de montaje</a><a href="/comparativas/">Comparativas</a>';
  return `    <nav class="category-nav" aria-label="Categorías, guías y comparativas del catálogo">${nav}</nav>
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

// Título de ficha: el sufijo de marca solo se mantiene si el título completo
// cabe en ~60 caracteres; en fichas de nombre largo se recorta para que
// Google no trunque el modelo, que es lo que busca el usuario.
export function partTitle(part, {disambiguate = false} = {}) {
  const base = disambiguate
    ? `${partName(part)} (${part.reference}) — ${categories[part.type]}`
    : `${partName(part)} — ${categories[part.type]}`;
  const withBrand = base + ' | PiezaClave';
  return withBrand.length <= 60 ? withBrand : base;
}

export function partPage(part, version, {disambiguate = false, related = []} = {}) {
  const name = partName(part);
  const category = categories[part.type];
  const plural = pluralByType.get(part.type);
  const path = partPath(part);
  const title = partTitle(part, {disambiguate});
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
      'TDP y refrigeración: marca el disipador que necesitas y si el procesador incluye uno de serie.',
      'Gráficos integrados: útiles como respaldo o para equipos sin tarjeta gráfica; los modelos terminados en F de Intel no los llevan.',
    ],
    featured: ['ryzen-7600', 'ryzen-7800x3d', 'ryzen-9800x3d', 'intel-core-ultra-7-265k'],
    faqs: [
      ['¿Qué procesador necesito para jugar?', 'Un modelo moderno de 6 u 8 núcleos rinde de sobra en la mayoría de juegos, porque el límite suele ponerlo la tarjeta gráfica. Si buscas el máximo en gaming, los Ryzen X3D con caché 3D apilada son la referencia habitual. En PiezaClave puedes ver benchmarks de gaming documentados por campaña para comparar con datos.'],
      ['¿AMD o Intel?', 'Depende de la plataforma completa: socket, placa y memoria. AMD AM5 apuesta por longevidad del socket y memoria DDR5; Intel ofrece gamas con y sin gráficos integrados y placas para DDR4 o DDR5 según el chipset. Compara el conjunto en el configurador, que comprueba la compatibilidad entre piezas.'],
      ['¿Necesito comprar un disipador aparte?', 'Muchos procesadores de gama media incluyen disipador de serie suficiente para un uso normal. Los modelos de alto TDP o pensados para overclock no lo incluyen y necesitan un disipador por aire o refrigeración líquida acorde a su consumo.'],
      ['¿Qué significa el TDP de la ficha?', 'Es la potencia térmica de diseño que declara el fabricante: orienta sobre el consumo y el disipador necesario, aunque el consumo real en carga puede superarlo en modelos con boost agresivo.'],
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
      'En plataformas actuales la referencia gaming es DDR5-6000 CL30 en AMD AM5; en Intel, DDR5 de 6000 a 7200 MT/s según la placa. La altura del disipador del módulo importa si montas un disipador por aire grande.',
    ],
    criteria: [
      'Capacidad: 32 GB es el punto dulce actual para jugar; 16 GB se quedan cortos en títulos recientes con multitarea.',
      'Velocidad y latencia: en DDR5, 6000 MT/s CL30 equilibra rendimiento y estabilidad; velocidades mayores exigen placas y procesadores que las sostengan.',
      'Perfil EXPO o XMP: actívalo en la BIOS para que la memoria funcione a su velocidad anunciada y no a la base JEDEC.',
      'Altura del módulo: compruébala frente al disipador por aire; el configurador avisa si chocan.',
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
    meta: 'Cajas ATX, micro-ATX y Mini-ITX con compatibilidad de placa, gráfica y disipador verificada. Qué mirar al elegir caja en PiezaClave.',
    intro: [
      'La caja aloja y ventila todo el equipo: decide qué placa cabe, qué longitud de gráfica admite, qué altura de disipador y qué radiadores puedes montar. Cada ficha recoge formatos admitidos y límites de tamaño verificados contra la ficha oficial.',
      'Un frontal de malla con buen flujo de aire suele rendir mejor térmicamente que uno cerrado de cristal. Y el tamaño manda: una caja compacta exige planificar fuente, disipador y gráfica con más cuidado.',
    ],
    criteria: [
      'Formato de placa: ATX, micro-ATX o Mini-ITX según tu placa; el configurador comprueba que encaja.',
      'Espacio para la gráfica: longitud máxima de GPU frente a la de tu tarjeta, contando radiadores frontales si los hay.',
      'Altura de disipador y radiadores: límite de altura por aire y tamaños de radiador líquido admitidos por posición.',
      'Flujo de aire y ventiladores: frontal ventilado y ventiladores incluidos o espacio para añadirlos.',
    ],
    featured: ['corsair-4000d-airflow-black', 'nzxt-h5-flow-2024-black', 'fractal-pop-air-solid'],
    faqs: [
      ['¿Qué tamaño de caja necesito?', 'El que admita tu placa y tu gráfica con margen. Una torre media ATX es lo más cómodo para montar y ampliar; micro-ATX y Mini-ITX ahorran espacio a cambio de más planificación.'],
      ['¿Frontal de malla o de cristal?', 'La malla ventila mejor y baja temperaturas y ruido. El cristal cerrado prima la estética; si lo eliges, compensa con más ventiladores o refrigeración líquida.'],
      ['¿Cómo sé si mi gráfica y mi disipador caben?', 'Compara la longitud de la gráfica y la altura del disipador con los límites de la ficha de la caja. El configurador de PiezaClave hace esa comprobación al elegir las piezas.'],
      ['¿Cuántos ventiladores necesito?', 'Con dos o tres bien colocados (entrada frontal, salida trasera/superior) un equipo gaming típico va bien ventilado. Más ventiladores a baja velocidad pueden ser más silenciosos que pocos a tope.'],
    ],
  },
  cooler: {
    title: 'Disipadores y refrigeración líquida | PiezaClave',
    meta: 'Disipadores por aire y refrigeración líquida con altura, sockets y TDP verificados. Qué refrigeración necesita tu procesador.',
    intro: [
      'El disipador mantiene el procesador a temperatura segura y en silencio: por aire, con torre y ventiladores, o con refrigeración líquida todo en uno. Cada ficha recoge tipo, altura o tamaño de radiador, sockets compatibles y capacidad térmica cuando el fabricante la declara.',
      'Un buen disipador por aire de doble torre compite con muchas líquidas de 240 mm y no tiene bomba que pueda fallar. La líquida de 360 mm es la opción para procesadores de alto consumo o cajas donde la altura por aire no cabe.',
    ],
    criteria: [
      'Socket: el kit de montaje debe incluir tu socket (AM5/AM4 o LGA1851/LGA1700); revisa la ficha.',
      'Altura o radiador: la altura del disipador por aire frente al límite de la caja, o el tamaño de radiador que admite.',
      'Capacidad térmica: debe cubrir el TDP de tu procesador con margen si buscas silencio.',
      'Memoria RAM: las torres grandes pueden invadir las ranuras; la altura de tus módulos importa.',
    ],
    featured: ['noctua-nh-d15-chromax-black', 'noctua-nh-u12s-redux'],
    faqs: [
      ['¿Aire o líquida?', 'Por aire es más simple, duradero y suele bastar incluso en gamas altas con una buena doble torre. La líquida de 280/360 mm da ventaja con procesadores de mucho consumo y en cajas estrechas.'],
      ['¿Qué disipador necesita un Ryzen X3D?', 'Su consumo es moderado para su rendimiento: una torre de aire de gama media o una líquida de 240 mm lo mantienen fresco y silencioso.'],
      ['¿Cómo sé si el disipador cabe en mi caja y no choca con la RAM?', 'Compara su altura con el límite de la caja y revisa si la torre invade las ranuras de memoria frente a la altura de tus módulos. El configurador avisa de los conflictos conocidos.'],
      ['¿Importa el socket si ya tengo un disipador antiguo?', 'Sí: cada socket tiene su anclaje. Muchas marcas ofrecen kits de actualización para sockets nuevos; la ficha indica los sockets incluidos de serie.'],
    ],
  },
};

function editorialHtml(type, parts) {
  const ed = categoryEditorial[type];
  if (!ed) return '';
  const byId = new Map(parts.map((part) => [part.id, part]));
  const featured = ed.featured.map((id) => byId.get(id)).filter(Boolean);
  const featuredHtml = featured.length ? `
      <section class="static-editorial">
        <h2>Modelos populares para empezar</h2>
        <ul class="static-list">
          ${featured.map((part) => `<li><a href="${partPath(part)}">${esc(partName(part))}</a></li>`).join('\n          ')}
        </ul>
      </section>` : '';
  return `
      <section class="static-editorial">
${ed.intro.map((text) => `        <p>${esc(text)}</p>`).join('\n')}
        <h2>Qué mirar al elegir</h2>
        <ul>
${ed.criteria.map((text) => `          <li>${esc(text)}</li>`).join('\n')}
        </ul>
        <p>En el <a href="/#real-builder">configurador de PiezaClave</a> puedes montar el equipo completo y comprobar la compatibilidad entre piezas antes de comprar${type === 'cpu' ? ', además de consultar los <a href="/?benchmarks=cpu#gaming">benchmarks de gaming</a> documentados' : type === 'gpu' ? ', además de consultar los <a href="/#gaming">benchmarks de gaming</a> documentados' : ''}. Si partes de un presupuesto, mira las <a href="/guias/">guías de montaje por presupuesto</a>${type === 'gpu' ? ' y las <a href="/comparativas/">comparativas entre chips rivales</a>' : ''}.</p>
      </section>${featuredHtml}
      <section class="static-editorial static-faq">
        <h2>Preguntas frecuentes</h2>
${ed.faqs.map(([q, a]) => `        <h3>${esc(q)}</h3>\n        <p>${esc(a)}</p>`).join('\n')}
      </section>`;
}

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

export function categoryPage(type, parts, version) {
  const plural = pluralByType.get(type);
  const path = categoryPath(type);
  const title = categoryEditorial[type]?.title ?? `${plural} — catálogo verificado | PiezaClave`;
  const description = metaDescription(categoryEditorial[type]?.meta
    ?? `${parts.length} ${plural.toLowerCase()} con especificaciones verificadas contra la ficha oficial del fabricante. Compara modelos y monta tu PC en PiezaClave.`);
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
        <h3>${esc(brand)}</h3>
        <ul class="static-list">
          ${items}
        </ul>
      </section>`;
  }).join('\n');
  return head({title, description, path, jsonLd: [jsonLd, breadcrumbLd([['Inicio', '/'], [plural, path]]), faqLd(type)].filter(Boolean), version}) + `    <main class="static-page">
      <nav class="breadcrumb" aria-label="Migas de pan"><a href="/">Inicio</a> <span aria-hidden="true">›</span> <span aria-current="page">${plural}</span></nav>
      <h1>${plural}</h1>
      <p class="static-summary">${parts.length} modelos documentados con especificaciones verificadas contra la ficha oficial del fabricante. Elige uno para ver su ficha completa o <a href="/#catalogo-real">explora el catálogo</a> para compararlos.</p>
${editorialHtml(type, parts)}
      <h2 class="static-all">Todos los modelos por marca</h2>
${sections}
    </main>
` + foot(version);
}

// Guías de montaje por presupuesto: intención de búsqueda real («pc gaming
// 1000 euros») que el catálogo por piezas no cubre. Solo componentes reales
// del catálogo, enlazados a su ficha; el presupuesto es orientativo (los
// precios de tienda cambian y PiezaClave no publica precios ni stock).
export const budgetGuides = [
  {
    slug: 'pc-gaming-800-euros',
    budget: '800 €',
    title: 'PC gaming por 800 €: montaje recomendado | PiezaClave',
    summary: 'Ryzen 5 5600, RX 9060 XT 16 GB, 16 GB DDR4 y SSD NVMe de 1 TB',
    meta: 'Montaje orientativo de PC gaming por unos 800 €: Ryzen 5 5600, RX 9060 XT 16 GB, 16 GB DDR4 y SSD NVMe de 1 TB, con fichas verificadas.',
    intro: [
      'Con unos 800 € de presupuesto orientativo se puede montar un PC gaming muy capaz para jugar a 1080p con ajustes altos y a 1440p en muchos títulos. La clave en este rango es dedicar la mayor parte a la tarjeta gráfica y no gastar de más en placa o caja.',
      'La propuesta usa la plataforma AM4 con memoria DDR4, madura y económica, aprovecha el disipador de serie del procesador y monta una gráfica con 16 GB de VRAM, que da margen para texturas altas durante años. Los precios de tienda cambian a diario: el presupuesto es una referencia para repartir el gasto, no una oferta.',
    ],
    parts: [
      ['ryzen-5600', 'Procesador', 'Seis núcleos Zen 3 con disipador de serie incluido, de sobra para jugar a 1080p y 1440p sin limitar a la gráfica.'],
      ['msi-b550m-pro-vdh-wifi', 'Placa base', 'B550 micro-ATX con WiFi para la plataforma AM4.'],
      ['kingston-fury-16-3200', 'Memoria RAM', '16 GB DDR4-3200; si el presupuesto se estira, 32 GB es la primera mejora.'],
      ['gigabyte-rx9060xt-gaming-oc', 'Tarjeta gráfica', 'RX 9060 XT con 16 GB de VRAM, el corazón del montaje.'],
      ['crucial-p3-plus-1tb', 'Almacenamiento', 'SSD NVMe de 1 TB para sistema y biblioteca de juegos.'],
      ['corsair-rm650e-2025', 'Fuente de alimentación', '650 W con margen para esta gráfica y futuras ampliaciones.'],
      ['fractal-pop-air-solid', 'Caja', 'Torre media con buen flujo de aire y espacio para la gráfica.'],
    ],
    faqs: [
      ['¿Se puede jugar a 1440p con un PC de 800 €?', 'En muchos títulos sí, con ajustes medios-altos y reescalado FSR cuando haga falta. A 1080p este montaje va sobrado en la mayoría de juegos actuales.'],
      ['¿Por qué AM4 y DDR4 y no AM5?', 'Porque en este presupuesto cada euro cuenta: AM4 y DDR4 dejan más margen para la tarjeta gráfica, que es lo que más se nota jugando. Si prevés actualizar el procesador en pocos años, valora la guía de 1.000 € con AM5.'],
      ['¿El presupuesto incluye monitor y periféricos?', 'No: es solo la torre. Monitor, teclado, ratón y sistema operativo van aparte.'],
    ],
  },
  {
    slug: 'pc-gaming-1000-euros',
    budget: '1.000 €',
    title: 'PC gaming por 1.000 €: montaje recomendado | PiezaClave',
    summary: 'Ryzen 5 7600, RTX 5060, 32 GB DDR5-6000 CL30 y SSD NVMe de 1 TB',
    meta: 'Montaje orientativo de PC gaming por unos 1.000 €: Ryzen 5 7600, RTX 5060, 32 GB DDR5-6000 CL30 y SSD NVMe de 1 TB, con fichas verificadas.',
    intro: [
      'En torno a 1.000 € de presupuesto orientativo está el punto dulce del PC gaming: plataforma AM5 actual con DDR5, 32 GB de memoria y una gráfica moderna para 1080p a altas tasas o 1440p con reescalado.',
      'La plataforma AM5 deja la puerta abierta a procesadores futuros sin cambiar placa ni memoria, y los 32 GB DDR5-6000 CL30 son la referencia gaming actual. Como en el resto de guías, el presupuesto es orientativo: PiezaClave no publica precios ni disponibilidad de tienda.',
    ],
    parts: [
      ['ryzen-7600', 'Procesador', 'Seis núcleos Zen 4 en AM5, equilibrio entre juego y longevidad de plataforma.'],
      ['msi-pro-b650m-a-wifi', 'Placa base', 'B650 micro-ATX con WiFi y memoria DDR5.'],
      ['corsair-vengeance-32-6000-cl30', 'Memoria RAM', '32 GB DDR5-6000 CL30, la combinación de referencia para jugar.'],
      ['asus-5060-dual-oc', 'Tarjeta gráfica', 'RTX 5060 con DLSS, pensada para 1080p y 1440p con reescalado.'],
      ['western-digital-sn770-1tb', 'Almacenamiento', 'SSD NVMe Gen4 de 1 TB.'],
      ['corsair-rm650e-2025', 'Fuente de alimentación', '650 W, suficiente para este conjunto con margen.'],
      ['corsair-4000d-airflow-black', 'Caja', 'Frontal de malla y montaje cómodo.'],
      ['noctua-nh-u12s-redux', 'Disipador', 'Torre de aire silenciosa para el procesador.'],
    ],
    faqs: [
      ['¿RTX 5060 o RX 9060 XT en este presupuesto?', 'La RTX 5060 aporta DLSS y mejor trazado de rayos; la RX 9060 XT de 16 GB ofrece más VRAM. Depende de los juegos y la resolución: compara ambas fichas y los benchmarks documentados antes de decidir.'],
      ['¿Merece la pena estirarse a 32 GB de RAM?', 'Sí: es el punto dulce actual y evita tirones por falta de memoria con navegador y Discord abiertos mientras juegas.'],
      ['¿El presupuesto incluye monitor y periféricos?', 'No: es solo la torre. Monitor, teclado, ratón y sistema operativo van aparte.'],
    ],
  },
  {
    slug: 'pc-gaming-1500-euros',
    budget: '1.500 €',
    title: 'PC gaming por 1.500 €: montaje recomendado | PiezaClave',
    summary: 'Ryzen 7 7800X3D, RTX 5070, 32 GB DDR5-6000 CL30 y SSD Gen4 de 2 TB',
    meta: 'Montaje orientativo de PC gaming por unos 1.500 €: Ryzen 7 7800X3D, RTX 5070, 32 GB DDR5-6000 CL30 y SSD Gen4 de 2 TB, con fichas verificadas.',
    intro: [
      'Con unos 1.500 € de presupuesto orientativo se monta un PC gaming de gama alta para 1440p con ajustes altos y tasas elevadas, y con capacidad para 4K con reescalado en muchos títulos.',
      'El procesador X3D con caché 3D apilada es la referencia en gaming y la RTX 5070 aporta DLSS de última generación. El presupuesto sigue siendo orientativo: los precios reales los marca cada tienda y cambian a diario.',
    ],
    parts: [
      ['ryzen-7800x3d', 'Procesador', 'Ocho núcleos con caché 3D apilada, pensado específicamente para jugar.'],
      ['asrock-b850-steel-legend-wifi', 'Placa base', 'B850 ATX con WiFi y ranuras M.2 de sobra para ampliar.'],
      ['corsair-vengeance-32-6000-cl30', 'Memoria RAM', '32 GB DDR5-6000 CL30.'],
      ['asus-5070-dual-oc', 'Tarjeta gráfica', 'RTX 5070 de 12 GB para 1440p alto y 4K con DLSS.'],
      ['samsung-990-pro-2tb', 'Almacenamiento', 'SSD NVMe Gen4 de 2 TB para una biblioteca amplia.'],
      ['corsair-rm750e-2025', 'Fuente de alimentación', '750 W ATX 3.1 con conector 12V-2x6 nativo, potencia recomendada para esta gráfica y el procesador.'],
      ['nzxt-h5-flow-2024-black', 'Caja', 'Buen flujo de aire y espacio para componentes de gama alta.'],
      ['noctua-nh-u12a', 'Disipador', 'Torre de aire de alto rendimiento con dos ventiladores de 120 mm y sin interferir con la memoria RAM.'],
    ],
    faqs: [
      ['¿Para qué resolución es este montaje?', 'Está pensado para 1440p con ajustes altos y tasas elevadas, y puede con 4K usando DLSS en muchos juegos. A 1080p va muy sobrado salvo que busques tasas extremas en esports.'],
      ['¿RTX 5070 o RX 9070 XT?', 'La RTX 5070 destaca en DLSS y trazado de rayos; la RX 9070 XT ofrece 16 GB de VRAM y un rendimiento rasterizado muy alto. Revisa los benchmarks documentados por juego antes de elegir.'],
      ['¿El presupuesto incluye monitor y periféricos?', 'No: es solo la torre. Para aprovecharlo conviene un monitor 1440p de alta frecuencia, que va aparte.'],
    ],
  },
];

export const guidePath = (guide) => '/guias/' + guide.slug + '/';

export function guideSelection(guide, parts = realProducts) {
  const byId = new Map(parts.map((part) => [part.id, part]));
  const selection = Object.fromEntries(categoryPages.map(([type]) => [type, emptySlot]));
  for (const [id] of guide.parts) {
    const part = byId.get(id);
    if (!part) throw Error('Guía ' + guide.slug + ' con pieza fuera del catálogo: ' + id);
    selection[part.type] = part.id;
  }
  return selection;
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

export function guidePage(guide, parts, version) {
  const byId = new Map(parts.map((part) => [part.id, part]));
  const items = guide.parts.map(([id, role, why]) => {
    const part = byId.get(id);
    if (!part) throw Error('Guía ' + guide.slug + ' con pieza fuera del catálogo: ' + id);
    return {part, role, why};
  });
  const path = guidePath(guide);
  const description = metaDescription(guide.meta);
  const buildUrl = catalogBuildUrl(guideSelection(guide, parts), site + '/');
  const buildHref = buildUrl ? buildUrl.slice(site.length) : '/#real-builder';
  const org = {'@type': 'Organization', name: 'PiezaClave', url: site + '/'};
  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: guide.title.replace(' | PiezaClave', ''),
      description,
      inLanguage: 'es',
      url: site + path,
      mainEntityOfPage: {'@type': 'WebPage', '@id': site + path},
      dateModified: realCheckedOn,
      author: org,
      publisher: org,
    },
    {
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      name: 'Componentes del montaje de ' + guide.budget,
      itemListElement: items.map(({part}, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        name: partName(part),
        url: site + partPath(part),
      })),
    },
    breadcrumbLd([['Inicio', '/'], ['Guías de montaje', '/guias/'], ['PC gaming por ' + guide.budget, path]]),
    guideFaqLd(guide),
  ];
  const others = budgetGuides.filter((other) => other.slug !== guide.slug);
  return head({title: guide.title, description, path, jsonLd, version, ogType: 'article'}) + `    <main class="static-page">
      <nav class="breadcrumb" aria-label="Migas de pan"><a href="/">Inicio</a> <span aria-hidden="true">›</span> <a href="/guias/">Guías de montaje</a> <span aria-hidden="true">›</span> <span aria-current="page">PC gaming por ${esc(guide.budget)}</span></nav>
      <p class="static-kicker">Guía de montaje</p>
      <h1>PC gaming por ${esc(guide.budget)}: montaje recomendado</h1>
      <section class="static-editorial">
${guide.intro.map((text) => `        <p>${esc(text)}</p>`).join('\n')}
        <h2>Componentes recomendados</h2>
        <ul>
${items.map(({part, role, why}) => `          <li><strong>${esc(role)}:</strong> <a href="${partPath(part)}">${esc(partName(part))}</a>. ${esc(why)}</li>`).join('\n')}
        </ul>
        <div class="static-actions">
          <a class="button muted" href="${esc(buildHref)}">Abrir este montaje en el configurador</a>
          <a class="button muted" href="/#gaming">Ver benchmarks de gaming</a>
        </div>
        <p>El presupuesto de ${esc(guide.budget)} es orientativo y se refiere solo a la torre: PiezaClave no publica precios ni disponibilidad, y cada tienda marca los suyos. Antes de comprar, abre el equipo en el <a href="/#real-builder">configurador</a> para comprobar la compatibilidad entre piezas y ajustar lo que necesites.</p>
      </section>
      <section class="static-editorial static-faq">
        <h2>Preguntas frecuentes</h2>
${guide.faqs.map(([q, a]) => `        <h3>${esc(q)}</h3>\n        <p>${esc(a)}</p>`).join('\n')}
      </section>
      <section class="static-editorial">
        <h2>Otras guías por presupuesto</h2>
        <ul class="static-list">
${others.map((other) => `          <li><a href="${guidePath(other)}">PC gaming por ${esc(other.budget)}</a></li>`).join('\n')}
        </ul>
      </section>
    </main>
` + foot(version);
}

export function guidesIndexPage(version) {
  const path = '/guias/';
  const title = 'Guías de montaje de PC gaming por presupuesto | PiezaClave';
  const description = metaDescription('Montajes de PC gaming recomendados por presupuesto orientativo: 800 €, 1.000 € y 1.500 €, con componentes reales del catálogo y fichas verificadas.');
  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: title,
      description,
      url: site + path,
      inLanguage: 'es',
    },
    breadcrumbLd([['Inicio', '/'], ['Guías de montaje', path]]),
  ];
  return head({title, description, path, jsonLd, version}) + `    <main class="static-page">
      <nav class="breadcrumb" aria-label="Migas de pan"><a href="/">Inicio</a> <span aria-hidden="true">›</span> <span aria-current="page">Guías de montaje</span></nav>
      <h1>Guías de montaje de PC gaming por presupuesto</h1>
      <section class="static-editorial">
        <p>Tres montajes recomendados según tu presupuesto orientativo, con componentes reales del catálogo enlazados a su ficha verificada. Los precios los marca cada tienda y cambian a diario; usa las guías para repartir el gasto y ajusta el equipo en el <a href="/#real-builder">configurador</a> comprobando la compatibilidad.</p>
        <ul>
${budgetGuides.map((guide) => `          <li><a href="${guidePath(guide)}">PC gaming por ${esc(guide.budget)}</a>: ${esc(guide.summary)}.</li>`).join('\n')}
        </ul>
      </section>
    </main>
` + foot(version);
}


// Páginas comparativa entre chips rivales: intención «X vs Y» con volumen
// propio. Las cifras salen de los benchmarks documentados por campaña
// (gaming-data.js): solo se comparan perfiles donde ambas GPU aparecen en
// el mismo juego, resolución y ajustes, y se resume con la media geométrica
// de los FPS medios. Sin precios ni disponibilidad.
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
      ['¿Cuál rinde más, la RTX 5070 o la RX 9070 XT?', 'En los perfiles comunes documentados, la RX 9070 XT rinde más en rasterizado en las tres resoluciones medidas. La RTX 5070 compensa con DLSS y mejor trazado de rayos en los juegos que los aprovechan.'],
      ['¿Importan los 16 GB de VRAM de la RX 9070 XT?', 'A 1440p con texturas altas y pensando en varios años, 16 GB dan más margen que 12 GB. Cuando la VRAM se agota, el juego baja texturas o pierde fluidez aunque el chip sea potente.'],
      ['¿Qué fuente necesita cada una?', 'La ficha de cada modelo indica la fuente recomendada y el conector: la RTX 5070 usa 12V-2x6 y la RX 9070 XT, conectores PCIe clásicos. El configurador comprueba la compatibilidad con tu fuente y tu caja.'],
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
      ['¿Cuál rinde más, la RTX 5060 Ti 16 GB o la RX 9060 XT 16 GB?', 'Están muy cerca en rasterizado en los perfiles comunes documentados, con ventaja pequeña según la resolución. La RTX 5060 Ti aporta DLSS y mejor trazado de rayos; la RX 9060 XT, FSR abierto.'],
      ['¿Por qué las versiones de 16 GB y no las de 8 GB?', 'Porque 8 GB ya se quedan cortos en juegos recientes a 1440p y empiezan a limitar a 1080p con texturas altas. Con 16 GB, la gráfica envejece por potencia, no por memoria.'],
      ['¿Para qué resolución es cada una?', 'Ambas están pensadas para 1080p a altas tasas y 1440p con reescalado (DLSS o FSR). A 4K nativo se quedan cortas en títulos exigentes.'],
    ],
  },
];

export const comparisonPath = (comparison) => '/comparativas/' + comparison.slug + '/';

// Media geométrica del cociente de FPS medios B/A por resolución, solo en
// perfiles (juego + resolución + ajustes) donde constan ambas GPU.
export function comparisonStats(comparison, gamesData = games) {
  const byResolution = new Map();
  let profiles = 0;
  const gameNames = new Set();
  for (const game of gamesData) {
    for (const [resolution, , rows] of game.profiles) {
      const rowA = rows.find((row) => row[0] === comparison.a.bench);
      const rowB = rows.find((row) => row[0] === comparison.b.bench);
      if (!rowA || !rowB) continue;
      profiles++;
      gameNames.add(game.name);
      if (!byResolution.has(resolution)) byResolution.set(resolution, []);
      byResolution.get(resolution).push(rowB[1] / rowA[1]);
    }
  }
  const geoMean = (values) => Math.exp(values.reduce((sum, v) => sum + Math.log(v), 0) / values.length);
  const order = ['1080p', '1440p', 'UWQHD', '4K'];
  // Resoluciones con menos de 5 perfiles comunes no se resumen: un solo
  // perfil no representa la resolución y daría una cifra engañosa.
  const resolutions = [...byResolution.entries()]
    .filter(([, ratios]) => ratios.length >= 5)
    .sort(([x], [y]) => order.indexOf(x) - order.indexOf(y))
    .map(([resolution, ratios]) => ({resolution, profiles: ratios.length, ratio: geoMean(ratios)}));
  const shownProfiles = resolutions.reduce((sum, item) => sum + item.profiles, 0);
  return {profiles: shownProfiles, games: gameNames.size, resolutions};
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

export function comparisonPage(comparison, parts, version) {
  const byId = new Map(parts.map((part) => [part.id, part]));
  const sides = [comparison.a, comparison.b].map((side) => {
    const part = byId.get(side.partId);
    if (!part) throw Error('Comparativa ' + comparison.slug + ' con pieza fuera del catálogo: ' + side.partId);
    return {...side, part};
  });
  const stats = comparisonStats(comparison);
  if (!stats.profiles) throw Error('Comparativa sin perfiles comunes: ' + comparison.slug);
  const path = comparisonPath(comparison);
  const description = metaDescription(comparison.meta);
  const org = {'@type': 'Organization', name: 'PiezaClave', url: site + '/'};
  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: comparison.title.replace(' | PiezaClave', ''),
      description,
      inLanguage: 'es',
      url: site + path,
      mainEntityOfPage: {'@type': 'WebPage', '@id': site + path},
      dateModified: realCheckedOn,
      author: org,
      publisher: org,
    },
    {
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      name: comparison.a.label + ' vs ' + comparison.b.label,
      itemListElement: sides.map((side, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        name: partName(side.part),
        url: site + partPath(side.part),
      })),
    },
    breadcrumbLd([['Inicio', '/'], ['Comparativas', '/comparativas/'], [comparison.a.label + ' vs ' + comparison.b.label, path]]),
    comparisonFaqLd(comparison),
  ];
  const pct = (ratio) => {
    const diff = Math.round((ratio - 1) * 100);
    if (diff === 0) return 'rendimiento equivalente';
    const winner = diff > 0 ? comparison.b.label : comparison.a.label;
    return esc(winner) + ' un ' + Math.abs(diff) + ' % por delante';
  };
  const others = gpuComparisons.filter((other) => other.slug !== comparison.slug);
  return head({title: comparison.title, description, path, jsonLd, version, ogType: 'article'}) + `    <main class="static-page">
      <nav class="breadcrumb" aria-label="Migas de pan"><a href="/">Inicio</a> <span aria-hidden="true">›</span> <a href="/comparativas/">Comparativas</a> <span aria-hidden="true">›</span> <span aria-current="page">${esc(comparison.a.label)} vs ${esc(comparison.b.label)}</span></nav>
      <p class="static-kicker">Comparativa de tarjetas gráficas</p>
      <h1>${esc(comparison.a.label)} vs ${esc(comparison.b.label)}</h1>
      <section class="static-editorial">
${comparison.intro.map((text) => `        <p>${esc(text)}</p>`).join('\n')}
        <h2>Rendimiento en benchmarks documentados</h2>
        <p>Media geométrica de los FPS medios en ${stats.profiles} perfiles comunes de ${stats.games} juegos, comparando solo el mismo juego, resolución y ajustes:</p>
        <ul>
${stats.resolutions.map(({resolution, profiles, ratio}) => `          <li><strong>${esc(resolution)}:</strong> ${pct(ratio)} (${profiles} perfiles).</li>`).join('\n')}
        </ul>
        <p>El detalle por juego, con equipo, drivers y método de cada campaña, está en los <a href="/#gaming">benchmarks de gaming</a> de PiezaClave.</p>
        <h2>Modelos de referencia en el catálogo</h2>
        <ul>
${sides.map((side) => `          <li><strong>${esc(side.label)}:</strong> <a href="${partPath(side.part)}">${esc(partName(side.part))}</a>, consumo de ${esc(side.part.spec?.tdpW ?? 'No especificado')} W y fuente recomendada de ${esc(side.part.spec?.psuMin ?? 'No especificado')} W según su ficha verificada.</li>`).join('\n')}
        </ul>
        <div class="static-actions">
          <a class="button muted" href="/#real-builder">Abrir el configurador</a>
          <a class="button muted" href="/#gaming">Ver benchmarks de gaming</a>
        </div>
        <p>PiezaClave no publica precios ni disponibilidad: compara las fichas, revisa los benchmarks y comprueba en el <a href="/#real-builder">configurador</a> que la gráfica cabe en tu caja y la aguanta tu fuente.</p>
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

export function comparisonsIndexPage(version) {
  const path = '/comparativas/';
  const title = 'Comparativas de tarjetas gráficas | PiezaClave';
  const description = metaDescription('Comparativas de tarjetas gráficas rivales con benchmarks de gaming documentados por resolución y fichas verificadas en PiezaClave.');
  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: title,
      description,
      url: site + path,
      inLanguage: 'es',
    },
    breadcrumbLd([['Inicio', '/'], ['Comparativas', path]]),
  ];
  return head({title, description, path, jsonLd, version}) + `    <main class="static-page">
      <nav class="breadcrumb" aria-label="Migas de pan"><a href="/">Inicio</a> <span aria-hidden="true">›</span> <span aria-current="page">Comparativas</span></nav>
      <h1>Comparativas de tarjetas gráficas</h1>
      <section class="static-editorial">
        <p>Chips rivales frente a frente con los benchmarks de gaming documentados de PiezaClave: solo perfiles donde ambas gráficas aparecen en el mismo juego, resolución y ajustes. Sin precios ni disponibilidad; ajusta tu equipo en el <a href="/#real-builder">configurador</a> comprobando la compatibilidad.</p>
        <ul>
${gpuComparisons.map((comparison) => `          <li><a href="${comparisonPath(comparison)}">${esc(comparison.a.label)} vs ${esc(comparison.b.label)}</a>: ${esc(comparison.summary)}.</li>`).join('\n')}
        </ul>
      </section>
    </main>
` + foot(version);
}


export function sitemapXml(products, today) {
  // La fecha de fichas y categorías es la de revisión del catálogo, no la
  // del despliegue: no afirmar que todo cambió en cada build.
  const urls = [
    [`${site}/`, today, '1.0'],
    ...categoryPages.map(([type]) => [site + categoryPath(type), realCheckedOn, '0.8']),
    [site + '/guias/', realCheckedOn, '0.9'],
    ...budgetGuides.map((guide) => [site + guidePath(guide), realCheckedOn, '0.9']),
    [site + '/comparativas/', realCheckedOn, '0.9'],
    ...gpuComparisons.map((comparison) => [site + comparisonPath(comparison), realCheckedOn, '0.9']),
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
  const guidesDir = new URL('guias/', outDir);
  await rm(guidesDir, {recursive: true, force: true});
  await mkdir(guidesDir, {recursive: true});
  await writeFile(new URL('index.html', guidesDir), guidesIndexPage(version));
  pages++;
  for (const guide of budgetGuides) {
    const guideDir = new URL(guide.slug + '/', guidesDir);
    await mkdir(guideDir, {recursive: true});
    await writeFile(new URL('index.html', guideDir), guidePage(guide, products, version));
    pages++;
  }
  const comparisonsDir = new URL('comparativas/', outDir);
  await rm(comparisonsDir, {recursive: true, force: true});
  await mkdir(comparisonsDir, {recursive: true});
  await writeFile(new URL('index.html', comparisonsDir), comparisonsIndexPage(version));
  pages++;
  for (const comparison of gpuComparisons) {
    const comparisonDir = new URL(comparison.slug + '/', comparisonsDir);
    await mkdir(comparisonDir, {recursive: true});
    await writeFile(new URL('index.html', comparisonDir), comparisonPage(comparison, products, version));
    pages++;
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
