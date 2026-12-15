// Actualiza public/real-image-data.js cruzando los EAN verificados del
// catálogo contra Open Icecat (cuenta PiezaClavePc, licencia abierta).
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
//
// Formato del mapa (compacto): id -> [ean, src, thumb, medium?] donde
// src/thumb/medium son los sufijos (hash SHA-1 en base64url, 27 caracteres
// en vez de 40 hex) de las URLs del CDN de Icecat:
//   src    https://images.icecat.biz/img/gallery/<src>.jpg        (alta)
//   thumb  https://images.icecat.biz/img/gallery_lows/<thumb>.jpg (200 px)
//   medium https://images.icecat.biz/img/gallery_mediums/<medium>.jpg
//          (500 px, para tarjetas; puede faltar en datos antiguos)
// El EAN guardado es el usado para obtener la foto: un test lo contrasta
// con el EAN actual de la ficha para detectar fotos desactualizadas.
import {rename, rm, writeFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {fileURLToPath} from 'node:url';

export const ICECAT_USER = 'PiezaClavePc';
export const IMAGE_BASE = 'https://images.icecat.biz/img/';

// Marcas con cobertura confirmada en Open Icecat (piloto 2026-12-13).
// Consultar solo estas evita miles de peticiones condenadas a 403; si una
// marca nueva empieza a patrocinar, se añade aquí tras comprobarlo.
export const SPONSOR_BRANDS = new Set([
  'ASUS', 'Gigabyte', 'MSI', 'Kingston', 'be quiet!', 'Samsung', 'ADATA',
  'XPG', 'ARCTIC', 'Seagate', 'Cougar', 'FSP', 'Acer', 'DeepCool'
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

function identityMatches(part, info) {
  if (!brandMatches(part.brand, info?.Brand)) return false;
  const expected = gtinKey(part.ean);
  if (!expected) return false;
  const listed = Array.isArray(info.GTIN) && info.GTIN.some((id) => gtinKey(id) === expected);
  const approved = Array.isArray(info.GTINs) ? info.GTINs.filter((entry) => gtinKey(entry?.GTIN) === expected) : [];
  if (approved.some((entry) => entry.IsApproved !== true)) return false;
  if (!listed && !approved.length) return false;
  if (info.BrandPartCode != null && info.BrandPartCode !== '') {
    if (typeof info.BrandPartCode !== 'string' || typeof part.reference !== 'string' || !part.reference.trim()) return false;
    if (part.reference.trim().toUpperCase() !== info.BrandPartCode.trim().toUpperCase()) return false;
  }
  return true;
}

// Construye la fila compacta [ean, src, thumb, medium?] desde la respuesta
// de la API para una ficha, o null si no hay foto válida y verificada.
export function entryFromApi(part, api) {
  const data = api?.msg === 'OK' ? api.data : null;
  if (!data?.Image?.HighPic || !data.Image.LowPic) return null;
  if (!identityMatches(part, data.GeneralInfo)) return null;
  const src = suffixOf(data.Image.HighPic, 'gallery');
  const thumb = suffixOf(data.Image.LowPic, 'gallery_lows');
  if (!src || !thumb) return null;
  const medium = suffixOf(data.Image.Pic500x500, 'gallery_mediums');
  return medium ? [part.ean, src, thumb, medium] : [part.ean, src, thumb];
}

export function imageUrls(row) {
  const [, src, thumb, medium] = row;
  return {
    src: IMAGE_BASE + 'gallery/' + hashOf(src) + '.jpg',
    thumb: IMAGE_BASE + 'gallery_lows/' + hashOf(thumb) + '.jpg',
    ...(medium ? {medium: IMAGE_BASE + 'gallery_mediums/' + hashOf(medium) + '.jpg'} : {})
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
// Formato compacto: id de ficha -> [ean, src, thumb, medium?], donde
// src/thumb/medium son los sufijos (hash SHA-1 en base64url) de las URLs:
//   src    https://images.icecat.biz/img/gallery/<src>.jpg        (alta)
//   thumb  https://images.icecat.biz/img/gallery_lows/<thumb>.jpg (200 px)
//   medium https://images.icecat.biz/img/gallery_mediums/<medium>.jpg
//          (500 px, tarjetas; puede faltar en datos anteriores a su uso)
// El EAN es el usado para obtener la foto; un test lo contrasta con el EAN
// actual de la ficha para detectar fotos desactualizadas si un lote lo cambia.
`;

export function formatImageModule(rows, date) {
  const entries = Object.keys(rows).sort()
    .map((id) => '  ' + JSON.stringify(id) + ':' + JSON.stringify(rows[id]))
    .join(',\n');
  return HEADER + '// Generado el ' + date + '.\n\n'
    + 'const rows={\n' + entries + '\n};\n\n'
    + 'const hex=(suffix)=>[...atob(suffix.replaceAll(\'-\',\'+\').replaceAll(\'_\',\'/\'))]\n'
    + '  .map((char)=>char.charCodeAt(0).toString(16).padStart(2,\'0\')).join(\'\');\n'
    + 'export const realImages=Object.freeze(Object.fromEntries(\n'
    + '  Object.entries(rows).map(([id,[ean,src,thumb,medium]])=>[id,Object.freeze({\n'
    + '    ean,source:\'icecat\',\n'
    + '    src:\'https://images.icecat.biz/img/gallery/\'+hex(src)+\'.jpg\',\n'
    + '    thumb:\'https://images.icecat.biz/img/gallery_lows/\'+hex(thumb)+\'.jpg\',\n'
    + '    ...(medium?{medium:\'https://images.icecat.biz/img/gallery_mediums/\'+hex(medium)+\'.jpg\'}:{})\n'
    + '  })])\n'
    + '));\n';
}

// Diferencias entre el mapa actual (objetos realImages) y filas nuevas.
export function diffRows(currentImages, nextRows) {
  const added = [], removed = [], changed = [];
  for (const [id, row] of Object.entries(nextRows)) {
    const current = currentImages[id];
    if (!current) { added.push(id); continue; }
    const urls = imageUrls(row);
    if (current.ean !== row[0] || current.src !== urls.src
      || current.thumb !== urls.thumb || (current.medium ?? null) !== (urls.medium ?? null)) {
      changed.push(id);
    }
  }
  for (const id of Object.keys(currentImages)) {
    if (!(id in nextRows)) removed.push(id);
  }
  return {added, removed, changed};
}

// Solo se añaden filas nuevas. Los fallos de red, cambios de cobertura,
// candidatos no revisados y fotos previas no modifican el mapa existente.
export function addVerifiedRows(currentImages, newRows) {
  const merged = Object.create(null);
  for (const [id, image] of Object.entries(currentImages)) {
    const src = suffixOf(image.src, 'gallery');
    const thumb = suffixOf(image.thumb, 'gallery_lows');
    const medium = suffixOf(image.medium, 'gallery_mediums');
    if (!src || !thumb || (image.medium && !medium)) {
      throw new Error('Foto existente con formato no reconocido: ' + id + ' (mapa sin cambios)');
    }
    merged[id] = medium ? [image.ean, src, thumb, medium] : [image.ean, src, thumb];
  }
  for (const [id, row] of Object.entries(newRows)) {
    if (!Object.hasOwn(merged, id)) merged[id] = row;
  }
  return merged;
}

export function parseArgs(argv) {
  const options = {dryRun: false, check: false, limit: null};
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--dry-run') options.dryRun = true;
    else if (argv[i] === '--check') options.check = true;
    else if (argv[i] === '--limit') {
      options.limit = Number(argv[++i]);
      if (!Number.isSafeInteger(options.limit) || options.limit < 1) throw new Error('--limit requiere un entero positivo');
    } else if (argv[i] === '--id') {
      const id = argv[++i];
      if (!id || !/^[a-z0-9][a-z0-9-]*$/.test(id) || options.id) throw new Error('--id requiere un único ID de catálogo');
      options.id = id;
    }
    else throw new Error('Opción no reconocida: ' + argv[i]);
  }
  if (options.id) {
    if (options.limit || options.check) throw new Error('--id no se combina con --limit ni --check');
    options.dryRun = true;
  }
  return options;
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function fetchEntry(part) {
  const url = 'https://live.icecat.biz/api?UserName=' + ICECAT_USER
    + '&Language=es&GTIN=' + encodeURIComponent(part.ean);
  const response = await fetch(url, {headers: {'User-Agent': 'PiezaClave/1.0 (+https://piezaclavepc.es)'}});
  if (!response.ok) return null;
  return entryFromApi(part, await response.json());
}

async function checkAvailability(realImages, limit) {
  const urls = [];
  for (const [id, image] of Object.entries(realImages)) {
    for (const [kind, url] of Object.entries(
      {src: image.src, thumb: image.thumb, ...(image.medium ? {medium: image.medium} : {})})) {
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
  } else {
    candidates = candidates.filter((part) => !Object.hasOwn(realImages, part.id));
  }
  if (options.limit) candidates = candidates.slice(0, options.limit);
  const rows = {};
  let rejected = 0;
  for (const part of candidates) {
    const row = await fetchEntry(part).catch(() => null);
    if (row) rows[part.id] = row; else rejected++;
    await sleep(120);
  }
  const additions = Object.keys(rows).filter((id) => !Object.hasOwn(realImages, id));
  console.log('Candidatas: ' + candidates.length + ' · con foto: ' + Object.keys(rows).length
    + ' · rechazadas o sin foto verificada (no se copian): ' + rejected);
  console.log('Altas: ' + additions.length + ' · fotos existentes conservadas: ' + Object.keys(realImages).length);
  for (const id of additions.slice(0, 20)) console.log('  ALTA ' + id);
  if (additions.length > 20) console.log('  … y ' + (additions.length - 20) + ' más');
  if (options.dryRun || options.limit || !additions.length) {
    console.log('Mapa sin cambios.');
    return;
  }
  const merged = addVerifiedRows(realImages, rows);
  const date = new Date().toISOString().slice(0, 10);
  const output = new URL('../public/real-image-data.js', import.meta.url);
  const temp = new URL(`real-image-data.js.${randomUUID()}.tmp`, output);
  try {
    await writeFile(temp, formatImageModule(merged, date), {flag: 'wx'});
    await rename(temp, output);
  } finally {
    await rm(temp, {force: true});
  }
  console.log('Mapa regenerado: public/real-image-data.js');
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((error) => { console.error(error.message); process.exitCode = 1; });
}

