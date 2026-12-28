// Actualiza los bloques public/real-image-*-data.js y el índice public/real-image-data.js
// cruzando los EAN verificados del catálogo contra Open Icecat (cuenta PiezaClavePc, licencia abierta).
// Solo las marcas patrocinadoras de Open Icecat devuelven datos; el resto
// de fichas queda sin foto. Cada foto se acepta solo si la marca de la
// ficha Icecat coincide con la del catálogo (con alias conocidos).
//
// Uso:
//   node scripts/update-icecat-images.mjs            añade al mapa las fotos verificadas
//   node scripts/update-icecat-images.mjs --dry-run  informa sin escribir
//   node scripts/update-icecat-images.mjs --id ID    comprueba una ficha sin escribir
//   node scripts/update-icecat-images.mjs --check    HEAD a cada URL del
//                                                    mapa e informa rotas
//   --limit N   procesa solo las N primeras fichas candidatas (pruebas)
//   --cache F   reutiliza/guarda respuestas OK en F (dry-run y aplicación
//               con los mismos datos, sin repetir peticiones)
//
// Formato del mapa (compacto): id -> [ean, src, thumb, medium?, gallery?]
// donde gallery es [[src, thumb, medium?], ...] con las fotos extra de la
// galería Icecat (principal + extras, tope MAX_GALLERY_PHOTOS por ficha) y
// src/thumb/medium son los sufijos (hash SHA-1 en base64url, 27 caracteres
// en vez de 40 hex) de las URLs del CDN de Icecat:
//   src    https://images.icecat.biz/img/gallery/<src>.jpg        (alta)
//   thumb  https://images.icecat.biz/img/gallery_lows/<thumb>.jpg (200 px)
//   medium https://images.icecat.biz/img/gallery_mediums/<medium>.jpg
//          (500 px, para tarjetas; puede faltar en datos antiguos)
// El EAN guardado es el usado para obtener la foto: un test lo contrasta
// con el EAN actual de la ficha para detectar fotos desactualizadas.
import {readFile, rename, rm, writeFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {fileURLToPath} from 'node:url';

export const ICECAT_USER = 'PiezaClavePc';
export const IMAGE_BASE = 'https://images.icecat.biz/img/';
// Tope de fotos por ficha (principal + galería): la media Icecat ronda 7;
// 8 llena la galería sin disparar el peso de los bloques por tipo.
export const MAX_GALLERY_PHOTOS = 8;

// Marcas con cobertura confirmada en Open Icecat (piloto 2026-12-13).
// Consultar solo estas evita miles de peticiones condenadas a 403; si una
// marca nueva empieza a patrocinar, se añade aquí tras comprobarlo. Las dos
// últimas líneas salen de probar todas las marcas del catálogo el 2026-12-28.
export const SPONSOR_BRANDS = new Set([
  'ASUS', 'Gigabyte', 'MSI', 'Kingston', 'be quiet!', 'Samsung', 'ADATA',
  'XPG', 'ARCTIC', 'Seagate', 'Cougar', 'FSP', 'Acer', 'DeepCool',
  'Mars Gaming', 'Lexar', 'AeroCool', 'UNYKAch', 'Intenso', 'Tacens', 'Abysm',
  'GOODRAM', 'KLEVV', 'CoolBox', 'Hiditec'
]);

// Alias marca catálogo -> marcas Icecat aceptadas para la misma ficha.
const BRAND_ALIASES = {ADATA: ['ADATA', 'XPG'], XPG: ['XPG', 'ADATA'], Kingston: ['Kingston', 'Kingston Technology']};

export function brandMatches(catalogBrand, icecatBrand) {
  if (!catalogBrand || !icecatBrand) return false;
  const accepted = BRAND_ALIASES[catalogBrand] ?? [catalogBrand];
  return accepted.some((brand) => brand.toLowerCase() === icecatBrand.toLowerCase());
}

const suffixOf = (url, folder) => {
  const match = new RegExp('^' + IMAGE_BASE.replaceAll('.', '\\.') + folder + '/([0-9a-f]+)\\.jpg$').exec(url ?? '');
  return match ? Buffer.from(match[1], 'hex').toString('base64url') : null;
};

export const hashOf = (suffix) => Buffer.from(suffix, 'base64url').toString('hex');

// Icecat JSON: GeneralInfo.GTIN solo contiene GTIN confirmados. GTINs incluye
// el estado explícito y puede contener identificadores no confirmados.
function gtinKey(value) {
  if (typeof value !== 'string' || !/^(?:\d{8}|\d{12,14})$/.test(value) || /^0+$/.test(value)) return null;
  let sum = 0;
  for (let i = value.length - 1; i >= 0; i--) {
    sum += Number(value[i]) * ((value.length - 1 - i) % 2 ? 3 : 1);
  }
  return sum % 10 === 0 ? value.padStart(14, '0') : null;
}

function identityMatches(part, info, {refresh = false} = {}) {
  if (!brandMatches(part.brand, info?.Brand)) return false;
  const expected = gtinKey(part.ean);
  if (!expected) return false;
  if (!refresh) {
    const listed = Array.isArray(info.GTIN) && info.GTIN.some((id) => gtinKey(id) === expected);
    const approved = Array.isArray(info.GTINs) ? info.GTINs.filter((entry) => gtinKey(entry?.GTIN) === expected) : [];
    if (approved.some((entry) => entry.IsApproved !== true)) return false;
    if (!listed && !approved.length) return false;
  }
  if (!refresh && info.BrandPartCode != null && info.BrandPartCode !== '') {
    if (typeof info.BrandPartCode !== 'string' || typeof part.reference !== 'string' || !part.reference.trim()) return false;
    if (part.reference.trim().toUpperCase() !== info.BrandPartCode.trim().toUpperCase()) return false;
  }
  return true;
}

// Fotos extra de data.Gallery: solo ProductImage públicas, deduplicadas por
// Pic, sin la principal, ordenadas por No y con tope. Cada una exige Pic y
// LowPic del CDN; medium es opcional como en la principal.
export function galleryFromApi(data, mainPic) {
  if (!Array.isArray(data?.Gallery)) return [];
  const seen = new Set([mainPic]);
  const extras = [];
  const sorted = [...data.Gallery].sort((a, b) => (Number(a?.No) || 0) - (Number(b?.No) || 0));
  for (const item of sorted) {
    if (extras.length >= MAX_GALLERY_PHOTOS - 1) break;
    if (!item || item.IsPrivate === '1' || item.IsPrivate === 1) continue;
    if (item.Type && item.Type !== 'ProductImage') continue;
    if (!item.Pic || seen.has(item.Pic)) continue;
    const src = suffixOf(item.Pic, 'gallery');
    const thumb = suffixOf(item.LowPic, 'gallery_lows');
    if (!src || !thumb) continue;
    seen.add(item.Pic);
    const medium = suffixOf(item.Pic500x500, 'gallery_mediums');
    extras.push(medium ? [src, thumb, medium] : [src, thumb]);
  }
  return extras;
}

// Construye la fila compacta [ean, src, thumb, medium?, gallery?] desde la
// respuesta de la API para una ficha, o null si no hay foto válida verificada.
export function entryFromApi(part, api, currentImage = null) {
  const data = api?.msg === 'OK' ? api.data : null;
  if (!data?.Image?.HighPic || !data.Image.LowPic) return null;
  // Refresco de una foto ya publicada: si EAN y marca casan y la principal
  // devuelta es exactamente la publicada, la identidad ya está probada y
  // no se exige que el MPN de Icecat tenga el mismo formato que la
  // referencia del catálogo (modelo comercial frente a SKU, p. ej. ASUS)
  // ni que su lista GTIN confirme la variante regional consultada.
  const refresh = currentImage?.src === data.Image.HighPic
    && currentImage?.ean === part.ean;
  if (!identityMatches(part, data.GeneralInfo, {refresh})) return null;
  const src = suffixOf(data.Image.HighPic, 'gallery');
  const thumb = suffixOf(data.Image.LowPic, 'gallery_lows');
  if (!src || !thumb) return null;
  const medium = suffixOf(data.Image.Pic500x500, 'gallery_mediums');
  const gallery = galleryFromApi(data, data.Image.HighPic);
  if (!gallery.length) return medium ? [part.ean, src, thumb, medium] : [part.ean, src, thumb];
  return [part.ean, src, thumb, medium ?? null, gallery];
}

const photoUrls = ([src, thumb, medium]) => ({
  src: IMAGE_BASE + 'gallery/' + hashOf(src) + '.jpg',
  thumb: IMAGE_BASE + 'gallery_lows/' + hashOf(thumb) + '.jpg',
  ...(medium ? {medium: IMAGE_BASE + 'gallery_mediums/' + hashOf(medium) + '.jpg'} : {})
});

export function imageUrls(row) {
  const [, src, thumb, medium, gallery] = row;
  return {
    ...photoUrls([src, thumb, medium]),
    ...(gallery?.length ? {gallery: gallery.map(photoUrls)} : {})
  };
}

const HEADER = `// Fotos reales de producto procedentes de Open Icecat (cuenta PiezaClavePc),
// cruzadas por EAN/GTIN verificado de cada ficha. Solo marcas patrocinadoras
// de Open Icecat tienen datos; el resto de fichas no lleva foto.
//
// Procedencia y licencia: contenido abierto de Icecat (Open Content License,
// https://iceclog.com/open-content-license/). Las imágenes se enlazan desde
// el CDN de Icecat (images.icecat.biz), modelo Icecat Live; no se descargan
// ni se republican los binarios. Aviso requerido por la licencia, también en
// el pie de la web: «Database Right data-sheet 2026 Icecat. All rights
// reserved.»
//
// NO editar a mano: regenerar con scripts/update-icecat-images.mjs
// (--dry-run para previsualizar, --check para comprobar disponibilidad).
//
// Formato compacto: id de ficha -> [ean, src, thumb, medium?, gallery?],
// gallery = [[src, thumb, medium?], ...] fotos extra (tope 8 por ficha),
// donde src/thumb/medium son los sufijos (hash SHA-1 en base64url):
//   src    https://images.icecat.biz/img/gallery/<src>.jpg        (alta)
//   thumb  https://images.icecat.biz/img/gallery_lows/<thumb>.jpg (200 px)
//   medium https://images.icecat.biz/img/gallery_mediums/<medium>.jpg
//          (500 px, tarjetas; puede faltar en datos anteriores a su uso)
// El EAN es el usado para obtener la foto; un test lo contrasta con el EAN
// actual de la ficha para detectar fotos desactualizadas si un lote lo cambia.
`;

export const IMAGE_TYPES = ['cpu', 'gpu', 'board', 'ram', 'ssd', 'psu', 'case', 'cooler'];
export const imageModuleFile = (type) => 'real-image-' + type + '-data.js';

export function formatImageModule(rows, date, type) {
  const entries = Object.keys(rows).sort()
    .map((id) => '  ' + JSON.stringify(id) + ':' + JSON.stringify(rows[id]))
    .join(',\n');
  return HEADER + '// Generado el ' + date + '.\n'
    + (type ? '// Bloque de fotos: ' + type + '.\n' : '') + '\n'
    + 'const rows={\n' + entries + '\n};\n\n'
    + 'const hex=(suffix)=>[...atob(suffix.replaceAll(\'-\',\'+\').replaceAll(\'_\',\'/\'))]\n'
    + '  .map((char)=>char.charCodeAt(0).toString(16).padStart(2,\'0\')).join(\'\');\n'
    + 'const photo=([src,thumb,medium])=>Object.freeze({\n'
    + '  src:\'https://images.icecat.biz/img/gallery/\'+hex(src)+\'.jpg\',\n'
    + '  thumb:\'https://images.icecat.biz/img/gallery_lows/\'+hex(thumb)+\'.jpg\',\n'
    + '  ...(medium?{medium:\'https://images.icecat.biz/img/gallery_mediums/\'+hex(medium)+\'.jpg\'}:{})\n'
    + '});\n'
    + 'export const realImages=Object.freeze(Object.fromEntries(\n'
    + '  Object.entries(rows).map(([id,[ean,src,thumb,medium,gallery]])=>[id,Object.freeze({\n'
    + '    ean,source:\'icecat\',...photo([src,thumb,medium]),\n'
    + '    ...(gallery?.length?{gallery:Object.freeze(gallery.map(photo))}:{})\n'
    + '  })])\n'
    + '));\n';
}

export function formatImageBundle(date, release = '3.25') {
  const imports = IMAGE_TYPES
    .map((type) => 'import {realImages as ' + type + 'Images} from \'./' + imageModuleFile(type) + '?v=' + release + '\';')
    .join('\n');
  const merged = IMAGE_TYPES.map((type) => '...' + type + 'Images').join(',');
  return HEADER + '// Generado el ' + date + '.\n'
    + '// Bloque combinado para Node: el navegador carga las fotos por tipo.\n\n'
    + imports + '\n\n'
    + 'export const realImages=Object.freeze({' + merged + '});\n';
}

// Diferencias entre el mapa actual (objetos realImages) y filas nuevas.
export function diffRows(currentImages, nextRows) {
  const added = [], removed = [], changed = [];
  for (const [id, row] of Object.entries(nextRows)) {
    const current = currentImages[id];
    if (!current) { added.push(id); continue; }
    const urls = imageUrls(row);
    if (current.ean !== row[0] || current.src !== urls.src
      || current.thumb !== urls.thumb || (current.medium ?? null) !== (urls.medium ?? null)
      || JSON.stringify(current.gallery ?? null) !== JSON.stringify(urls.gallery ?? null)) {
      changed.push(id);
    }
  }
  for (const id of Object.keys(currentImages)) {
    if (!(id in nextRows)) removed.push(id);
  }
  return {added, removed, changed};
}

const rowFromImage = (id, image) => {
  const src = suffixOf(image.src, 'gallery');
  const thumb = suffixOf(image.thumb, 'gallery_lows');
  const medium = suffixOf(image.medium, 'gallery_mediums');
  if (!src || !thumb || (image.medium && !medium)) {
    throw new Error('Foto existente con formato no reconocido: ' + id + ' (mapa sin cambios)');
  }
  const gallery = (image.gallery ?? []).map((photo) => {
    const gSrc = suffixOf(photo.src, 'gallery');
    const gThumb = suffixOf(photo.thumb, 'gallery_lows');
    const gMedium = suffixOf(photo.medium, 'gallery_mediums');
    if (!gSrc || !gThumb || (photo.medium && !gMedium)) {
      throw new Error('Foto de galería con formato no reconocido: ' + id + ' (mapa sin cambios)');
    }
    return gMedium ? [gSrc, gThumb, gMedium] : [gSrc, gThumb];
  });
  if (!gallery.length) return medium ? [image.ean, src, thumb, medium] : [image.ean, src, thumb];
  return [image.ean, src, thumb, medium ?? null, gallery];
};

// Altas nuevas y refresco de galería de las existentes. Una ficha existente
// solo se actualiza si la respuesta verificada conserva EAN y foto principal
// (así entra su galería); si la principal cambió, se conserva la fila previa
// y el cambio queda para revisión. Los fallos de red o de identidad nunca
// dan de baja una foto publicada.
export function addVerifiedRows(currentImages, newRows) {
  const merged = Object.create(null);
  for (const [id, image] of Object.entries(currentImages)) merged[id] = rowFromImage(id, image);
  for (const [id, row] of Object.entries(newRows)) {
    const current = merged[id];
    if (!current) { merged[id] = row; continue; }
    if (current[0] === row[0] && current[1] === row[1]) merged[id] = row;
  }
  return merged;
}

export function rowsByTypeForCatalog(mergedRows, parts) {
  const typeById = new Map(parts.map((part) => [part.id, part.type]));
  const grouped = {};
  for (const [id, row] of Object.entries(mergedRows)) {
    const type = typeById.get(id);
    if (!IMAGE_TYPES.includes(type)) throw new Error('Foto sin tipo de catálogo: ' + id);
    (grouped[type] ??= {})[id] = row;
  }
  return grouped;
}

export function parseArgs(argv) {
  const options = {dryRun: false, check: false, limit: null, cache: null};
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--dry-run') options.dryRun = true;
    else if (argv[i] === '--check') options.check = true;
    else if (argv[i] === '--limit') {
      options.limit = Number(argv[++i]);
      if (!Number.isSafeInteger(options.limit) || options.limit < 1) throw new Error('--limit requiere un entero positivo');
    } else if (argv[i] === '--cache') {
      const cache = argv[++i];
      if (!cache || options.cache) throw new Error('--cache requiere una ruta');
      options.cache = cache;
    } else if (argv[i] === '--id') {
      const id = argv[++i];
      if (!id || !/^[a-z0-9][a-z0-9-]*$/.test(id) || options.id) throw new Error('--id requiere un único ID de catálogo');
      options.id = id;
    }
    else throw new Error('Opción no reconocida: ' + argv[i]);
  }
  if (options.id) {
    if (options.limit || options.check || options.cache) throw new Error('--id no se combina con --limit, --check ni --cache');
    options.dryRun = true;
  }
  return options;
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function fetchEntry(part, currentImage, cache) {
  let api = cache?.[part.ean];
  if (!api) {
    const url = 'https://live.icecat.biz/api?UserName=' + ICECAT_USER
      + '&Language=es&GTIN=' + encodeURIComponent(part.ean);
    const response = await fetch(url, {headers: {'User-Agent': 'PiezaClave/1.0 (+https://piezaclavepc.es)'}});
    if (!response.ok) return null;
    api = await response.json();
    if (cache && api?.msg === 'OK') {
      // Solo lo necesario para reproducir la cosecha sin repetir peticiones.
      cache[part.ean] = {msg: 'OK', data: {
        GeneralInfo: api.data.GeneralInfo, Image: api.data.Image, Gallery: api.data.Gallery
      }};
    }
  }
  return entryFromApi(part, api, currentImage);
}

async function checkAvailability(realImages, limit) {
  const urls = [];
  for (const [id, image] of Object.entries(realImages)) {
    const photos = [image, ...(image.gallery ?? [])];
    for (const [index, photo] of photos.entries()) {
      for (const [kind, url] of Object.entries(
        {src: photo.src, thumb: photo.thumb, ...(photo.medium ? {medium: photo.medium} : {})})) {
        urls.push({id, kind: (index ? 'gallery' + index + '-' : '') + kind, url});
      }
    }
    for (const [kind, url] of Object.entries({})) {
      urls.push({id, kind, url});
    }
  }
  const sample = limit ? urls.slice(0, limit) : urls;
  const broken = [];
  for (const {id, kind, url} of sample) {
    try {
      const response = await fetch(url, {method: 'HEAD'});
      if (!response.ok) broken.push(id + ' ' + kind + ' HTTP ' + response.status);
    } catch (error) {
      broken.push(id + ' ' + kind + ' ' + error.message);
    }
    await sleep(60);
  }
  console.log('Comprobadas ' + sample.length + ' URLs; rotas: ' + broken.length);
  for (const line of broken) console.log('  ROTA ' + line);
  return broken.length;
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  const {realImages} = await import('../public/real-image-data.js');
  if (options.check) {
    process.exitCode = await checkAvailability(realImages, options.limit) ? 1 : 0;
    return;
  }
  const {realProducts} = await import('../public/real-catalog.js');
  let candidates = realProducts.filter((part) => gtinKey(part.ean) && SPONSOR_BRANDS.has(part.brand));
  if (options.id) {
    candidates = candidates.filter((part) => part.id === options.id);
    if (!candidates.length) throw new Error('ID sin ficha elegible con GTIN verificado y marca patrocinadora: ' + options.id);
  }
  // Sin --id se revisan también las fichas con foto: así entra su galería.
  // Las que fallen o cambien de principal conservan la fila publicada.
  if (options.limit) candidates = candidates.slice(0, options.limit);
  const rows = {};
  let rejected = 0;
  let cache = null;
  if (options.cache) {
    cache = await readFile(options.cache, 'utf8').then(JSON.parse).catch(() => ({}));
  }
  // Concurrencia modesta: secuencial tardaba ~19 min por latencia de la API.
  let cursor = 0;
  const worker = async () => {
    while (cursor < candidates.length) {
      const part = candidates[cursor++];
      const row = await fetchEntry(part, realImages[part.id] ?? null, cache).catch(() => null);
      if (row) rows[part.id] = row; else rejected++;
      await sleep(80);
    }
  };
  await Promise.all(Array.from({length: 4}, worker));
  if (options.cache) await writeFile(options.cache, JSON.stringify(cache));
  const additions = Object.keys(rows).filter((id) => !Object.hasOwn(realImages, id));
  const mergedPreview = addVerifiedRows(realImages, rows);
  const diff = diffRows(realImages, mergedPreview);
  const mainChanged = Object.keys(rows).filter((id) => realImages[id]
    && (realImages[id].ean !== rows[id][0] || imageUrls(rows[id]).src !== realImages[id].src));
  const galleryPhotos = Object.values(mergedPreview)
    .reduce((sum, row) => sum + 1 + (row[4]?.length ?? 0), 0);
  const withGallery = Object.values(mergedPreview).filter((row) => row[4]?.length).length;
  console.log('Candidatas: ' + candidates.length + ' · con foto verificada: ' + Object.keys(rows).length
    + ' · rechazadas o sin foto verificada (se conserva lo publicado): ' + rejected);
  console.log('Altas: ' + additions.length + ' · actualizadas (galería): '
    + diff.changed.length + ' · bajas: 0 (nunca se borra) · principal cambiada retenida: '
    + mainChanged.length);
  console.log('Fichas con foto: ' + Object.keys(realImages).length + ' -> '
    + Object.keys(mergedPreview).length + ' · con galería: ' + withGallery
    + ' · fotos Icecat totales: ' + galleryPhotos);
  for (const id of additions.slice(0, 20)) console.log('  ALTA ' + id);
  if (additions.length > 20) console.log('  … y ' + (additions.length - 20) + ' más');
  for (const id of mainChanged.slice(0, 20)) console.log('  PRINCIPAL CAMBIADA (retenida) ' + id);
  if (options.dryRun || options.limit) {
    console.log(options.dryRun ? 'Dry-run: no se ha escrito nada.' : 'Con --limit no se escribe el mapa (sería parcial).');
    return;
  }
  if (!diff.added.length && !diff.changed.length) {
    console.log('Mapa sin cambios.');
    return;
  }
  const merged = mergedPreview;
  const date = new Date().toISOString().slice(0, 10);
  const mergedByType = rowsByTypeForCatalog(merged, realProducts);
  const pkg = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));
  const versionParts = pkg.version.match(/^(\d+)\.(\d{1,2})\.0$/);
  const release = versionParts ? versionParts[1] + '.' + versionParts[2].padStart(2, '0') : pkg.version;
  const writeAtomic = async (url, content) => {
    const temp = new URL(url.pathname.split('/').at(-1) + '.' + randomUUID() + '.tmp', url);
    try {
      await writeFile(temp, content, {flag: 'wx'});
      await rename(temp, url);
    } finally {
      await rm(temp, {force: true});
    }
  };
  for (const type of IMAGE_TYPES) {
    const touched = [...diff.added, ...diff.changed]
      .some((id) => realProducts.find((part) => part.id === id)?.type === type);
    if (!touched) continue;
    await writeAtomic(
      new URL('../public/' + imageModuleFile(type), import.meta.url),
      formatImageModule(mergedByType[type] ?? {}, date, type)
    );
  }
  await writeAtomic(
    new URL('../public/real-image-data.js', import.meta.url),
    formatImageBundle(date, release)
  );
  console.log('Mapa regenerado: public/real-image-<tipo>-data.js y public/real-image-data.js');
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((error) => { console.error(error.message); process.exitCode = 1; });
}

