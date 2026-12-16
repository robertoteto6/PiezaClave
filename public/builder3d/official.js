// NS013 / PCM-021 — Adaptador de modelos oficiales de fabricante.
//
// Integra en el visor el registro compilado por Codex en Media Studio
// (scripts/pcm021/official-registry.mjs + pack-official.mjs, PR #17,
// commit 9328b795fc288f4bcb6950e529690bba083c05ae), adaptado a módulos
// del navegador (sin node:crypto) y conectado a la puerta NS011.
//
// Separación estricta de registros:
// - Experimental: GLB_REGISTRY/GLB_ASSETS de models.js (190 GLB propios
//   restringidos a experimental; nunca heredan al comercial).
// - Comercial: OFFICIAL_RELEASES + OFFICIAL_CATALOG + OFFICIAL_RIGHTS,
//   tres fuentes separadas (altas revisadas, identidad de catálogo y
//   permisos). Hoy vacías: ningún activo comercial habilitado hasta que
//   un fabricante conceda derechos documentados por SKU/revisión y una
//   revisión técnica separada contraste la fuente CAD. Compilar no
//   descarga, publica ni muta nada.
import { rightsEntry, resolveCommercialMapping, publicationGate }
  from './rights.js';
import { parseGlb, validateGlbContract } from './glb-parse.js';

const HEX = /^[0-9a-f]{64}$/;
const COMMIT = /^[0-9a-f]{40}$/;
const PATH = /^\.\/models\/[a-z0-9][a-z0-9_.-]*\.glb$/;
const ID = /^[a-z0-9][a-z0-9_-]*$/;
const EXACT = ['manufacturer', 'mpn', 'sku', 'revision', 'variant'];
const CATEGORIES = {
  case: ['case', 'fan'], board: ['motherboard'], cpu: ['cpu'], gpu: ['gpu'],
  psu: ['psu'], ram: ['ram'], ssd: ['ssd'],
  cooler: ['cooler', 'aio', 'radiator', 'fan'],
};
const MAIN = { case: ['case'], board: ['motherboard'], cpu: ['cpu'],
  gpu: ['gpu'], psu: ['psu'], ram: ['ram'], ssd: ['ssd'],
  cooler: ['cooler', 'aio'] };
const isIdentity = id => EXACT.every(k =>
  typeof id?.[k] === 'string' && id[k].trim().length > 0);
const sameIdentity = (a, b) => isIdentity(a) && isIdentity(b) &&
  EXACT.every(k => a[k] === b[k]) && (a.gtin ?? null) === (b.gtin ?? null);
const positive = (v, max) => Number.isInteger(v) && v > 0 && v <= max;
const xyz = v => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite);
function require(condition, reason) { if (!condition) throw Error(reason); }
const immutable = value => {
  if (value && typeof value === 'object') {
    for (const entry of Object.values(value)) immutable(entry);
    Object.freeze(value);
  }
  return value;
};

// Fuentes comerciales separadas. Vacías a propósito (PCM-021: catálogo
// comercial habilitado 0; 11 fabricantes en seguimiento, cero envíos y
// cero concesiones). Un alta futura añade una entrada a cada fuente con
// revisión independiente; nunca se deriva una de otra ni de ofertas.
export const OFFICIAL_RELEASES = Object.freeze([]);
export const OFFICIAL_CATALOG = Object.freeze([]);
export const OFFICIAL_RIGHTS = Object.freeze([]);

function review(request, entry, context, categories) {
  const file = entry.file;
  require(ID.test(file.id) && HEX.test(file.sha256) &&
    COMMIT.test(file.sourceCommit) && PATH.test(file.url) &&
    categories.includes(file.category) && positive(file.bytes, 3000000) &&
    positive(file.triangles, 120000) && positive(file.primitives, 40),
    'Invalid file contract');
  require(entry.report?.decision === 'accept' &&
    entry.report.sha256 === file.sha256 &&
    entry.report.dimensionPassed === true &&
    entry.report.museAdapterPassed === true &&
    entry.report.mountPassed === true &&
    entry.report.sourceSha256 === request.sourceSha256 &&
    COMMIT.test(entry.report.viewerCommit) &&
    entry.report.viewerCommit === context.viewerCommit &&
    typeof entry.report.evidence === 'string' &&
    entry.report.evidence.startsWith('https://'),
    'Missing current mechanical or format acceptance');
  const approved = rightsEntry(entry.rights);
  const mapping = resolveCommercialMapping(request.identity, {
    assetId: file.id, version: file.version, sha256: file.sha256,
    rights: approved, physicalEvidence: request.physicalEvidence,
    sharedAsset: !!request.sharedAsset,
    matchBasis: 'verified-physical-identity' });
  require(mapping.ok && mapping.productAccurate &&
    approved.license === file.license, 'Unverified product or license');
  require(entry.rights.affiliateDisplay === true &&
    sameIdentity(entry.rights.commercialIdentity, request.identity),
    'Approval does not bind SKU, revision and affiliated display');
  const gate = publicationGate(approved, { territory: context.territory,
    identity: request.identity, asset: file, now: context.now });
  require(gate.commercial && gate.canConvert && gate.canModify,
    'NS011 denied commercial use');
  return { ...file, rights: approved, productReviewed: true };
}

/**
 * releases viene de un manifiesto revisado y con acceso controlado; los
 * registros de catálogo/ofertas existentes no llevan derechos. Sin
 * fetch, publicación ni mutación durante la compilación. Cada alta se
 * acepta o se rechaza con motivo; ni siquiera un duplicado con la misma
 * identidad pasa.
 */
export function compileOfficialRegistry(releases, catalog,
    { territory = 'ES', viewerCommit, now = Date.now() } = {}) {
  const registry = Object.create(null), rejected = [];
  const products = new Map();
  for (const row of catalog)
    products.set(row.partId, products.has(row.partId) ? null : row);
  const duplicates = new Set(), claims = new Set();
  for (const request of releases) {
    if (claims.has(request.partId)) duplicates.add(request.partId);
    claims.add(request.partId);
  }
  for (const request of releases) {
    try {
      const catalogRow = products.get(request.partId);
      require(ID.test(request.partId) && !duplicates.has(request.partId) &&
        catalogRow?.slot === request.slot &&
        sameIdentity(catalogRow.identity, request.identity),
        'Missing, ambiguous or different catalogue identity');
      require(typeof request.physicalEvidence === 'string' &&
        request.physicalEvidence.startsWith('https://') &&
        HEX.test(request.sourceSha256) && COMMIT.test(viewerCommit),
        'Missing physical identity evidence');
      const categories = CATEGORIES[request.slot];
      require(categories && request.components.length > 0 &&
        request.components.length <= 8, 'Unsupported component set');
      const ctx = { territory, viewerCommit, now }, main = [], reduced = [];
      for (const component of request.components) {
        const lod0 = review(request, component.lod0, ctx, categories);
        const lod1 = review(request, component.lod1, ctx, categories);
        require(lod1.category === lod0.category &&
          lod1.id === lod0.id + '__lod1' && lod1.triangles <= lod0.triangles,
          'LOD geometry/category pair differs');
        main.push(lod0); reduced.push(lod1);
      }
      require(MAIN[request.slot].includes(main[0].category),
        'Wrong primary role');
      require(main[0].category !== 'aio' ||
        main.some(a => a.category === 'radiator'), 'AIO without radiator');
      const ids = main.map(a => a.id);
      require(new Set(ids).size === ids.length, 'Duplicate asset identity');
      const result = { ...main[0], lod1: reduced[0] };
      if (main.length > 1) {
        result.assets = main;
        result.lod1Assets = reduced;
      }
      registry[request.partId] = immutable(result);
    } catch (error) { rejected.push({ partId: request.partId, reason: error.message }); }
  }
  return { registry: Object.freeze(registry), rejected };
}

/** Registro comercial vigente: hoy vacío (0 altas aprobadas). */
export function compileCommercialRegistry(options = {}) {
  return compileOfficialRegistry(OFFICIAL_RELEASES, OFFICIAL_CATALOG, options);
}

/** Comprobación previa a publicación sobre bytes en staging. Ejecutar
 * antes de la regresión del cargador nativo para cada LOD. */
export async function inspectCandidate(bytes, entry,
    cryptoImpl = globalThis.crypto) {
  const array = bytes instanceof ArrayBuffer ? bytes
    : bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
  require(array.byteLength === entry.bytes, 'Byte count differs');
  const hash = new Uint8Array(await cryptoImpl.subtle.digest('SHA-256', array));
  require(Array.from(hash, v => v.toString(16).padStart(2, '0')).join('') ===
    entry.sha256, 'Hash differs');
  const scene = parseGlb(array);
  const validation = validateGlbContract(scene, entry.category);
  const meta = validation.meta;
  require(validation.ok && meta.id === entry.id &&
    meta.version === entry.version && meta.license === entry.license &&
    meta.source?.repo === 'GABIDUCHE/piezaclave-media-studio' &&
    meta.source.commit === entry.sourceCommit &&
    meta.fidelity === 'product-accurate' &&
    scene.triangles === entry.triangles &&
    scene.meshes.length === entry.primitives, 'Native manifest differs');
  require(Array.isArray(meta.connectors) &&
    meta.connectors.every(c => xyz(c.position_m)),
    'Missing connector coordinates');
  return scene;
}

/** Prepara los LOD1 secundarios revisados para entryAssets() actual:
 * en LOD>=1 los componentes secundarios también bajan a su LOD1, no
 * solo el principal. */
export function registryForLod(registry, lod) {
  if (lod < 1) return registry;
  return Object.freeze(Object.assign(Object.create(null), Object.fromEntries(
    Object.entries(registry).map(([id, entry]) => [id, entry.lod1Assets
      ? Object.freeze({ ...entry,
          assets: Object.freeze([entry.assets[0], ...entry.lod1Assets.slice(1)]) })
      : entry]))));
}

const PACK_ID = /^[a-z0-9][a-z0-9-]{0,62}$/;
const triplet = v => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite);

/**
 * Empaquetado local de un nivel aceptado (preparación, no alta):
 * convierte conectores de mm a m, aplica identidad de LOD y devuelve
 * hash de los nuevos bytes. NS011 y el montaje nativo corren después;
 * empaquetar no acredita revisión física ni derechos.
 */
export async function packOfficialLevel(input, { level, assetId, version,
    sourceCommit, category, license, dimensionsMm, connectors, layout,
    fans, physical }, cryptoImpl = globalThis.crypto) {
  if (![0, 1].includes(level) || !PACK_ID.test(assetId) ||
      !COMMIT.test(sourceCommit) || !/^\d+\.\d+(?:\.\d+)?$/.test(version) ||
      !PACK_ID.test(category) || typeof license !== 'string' ||
      !license.trim() || !triplet(dimensionsMm) ||
      dimensionsMm.some(v => v <= 0) || !Array.isArray(connectors) ||
      !connectors.every(c => PACK_ID.test(c.type) && triplet(c.positionMm)))
    throw Error('Invalid reviewed Muse packaging profile');
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.length < 28 || view.getUint32(0, true) !== 0x46546c67 ||
      view.getUint32(4, true) !== 2 || view.getUint32(8, true) !== bytes.length ||
      view.getUint32(16, true) !== 0x4e4f534a)
    throw Error('Expected staged GLB v2');
  const end = 20 + view.getUint32(12, true);
  if (end >= bytes.length || end % 4) throw Error('Invalid GLB JSON chunk');
  const document = JSON.parse(new TextDecoder().decode(bytes.subarray(20, end)));
  const keys = category === 'gpu' ? ['length', 'height', 'thickness']
    : ['width', 'height', 'depth'];
  const dims = Object.fromEntries(keys.map((key, i) => [key, dimensionsMm[i]]));
  const id = assetId + (level ? '__lod1' : '');
  document.asset.extras ??= {};
  const prior = document.asset.extras.piezaclave ?? {};
  document.asset.extras.piezaclave = { ...prior, schema: 1, id, version,
    category, license, fidelity: 'product-accurate',
    source: { repo: 'GABIDUCHE/piezaclave-media-studio', commit: sourceCommit },
    dimensions_mm: dims,
    connectors: connectors.map(({ positionMm, ...connector }) =>
      ({ ...connector, position_m: positionMm.map(v => v / 1000) })),
    ...(layout ? { layout } : {}), ...(fans ? { fans } : {}),
    ...(physical ? { physical } : {}) };
  const json = new TextEncoder().encode(JSON.stringify(document));
  const padded = new Uint8Array(Math.ceil(json.length / 4) * 4).fill(32);
  padded.set(json);
  const out = new Uint8Array(20 + padded.length + (bytes.length - end));
  out.set(bytes.subarray(0, 20), 0);
  out.set(padded, 20);
  out.set(bytes.subarray(end), 20 + padded.length);
  if (out.length > 3000000) throw Error('Packaged file exceeds viewer byte limit');
  const outView = new DataView(out.buffer);
  outView.setUint32(8, out.length, true);
  outView.setUint32(12, padded.length, true);
  const hash = new Uint8Array(await cryptoImpl.subtle.digest('SHA-256', out));
  const sha256 = Array.from(hash, v => v.toString(16).padStart(2, '0')).join('');
  return { bytes: out, entry: { id, version, category, license, sourceCommit,
    sha256, bytes: out.length, url: './models/' + id + '-v' + version + '.glb' } };
}
