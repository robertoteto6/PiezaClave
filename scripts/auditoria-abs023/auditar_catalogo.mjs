#!/usr/bin/env node
// ABS-023 · Auditor reproducible del catálogo PiezaClave.
// Comprueba sobre los datos publicados del repositorio:
//   - EAN duplicados (y dígito de control GTIN inválido)
//   - SKU/referencia contradictoria (misma referencia con distinta marca/modelo)
//   - dimensiones ausentes (GPU: length/height/thickness; resto: spec vacío)
//   - ofertas caducadas o con fechas inválidas (price-data.js)
// No modifica el repositorio auditado ni instala dependencias.
//
// Uso:
//   node scripts/auditar_catalogo.mjs --root <worktree PiezaClave> [--out <dir>] [--now <ISO>]
import { writeFileSync, mkdirSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';

const args = process.argv.slice(2);
const arg = (flag, fallback) => {
  const i = args.indexOf(flag);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};
const ROOT = resolve(arg('--root', new URL('../../', import.meta.url).pathname));
const OUT = resolve(arg('--out', new URL('./evidencia/', import.meta.url).pathname));
const nowArg = arg('--now', null);
const NOW = nowArg ? Date.parse(nowArg) : Date.now();
if (!Number.isFinite(NOW)) throw new Error('--now inválido');

const base = pathToFileURL(join(ROOT, 'public/')).href;
const { realProducts } = await import(base + 'real-catalog.js');
const { publishedPrices } = await import(base + 'price-data.js');

const findings = [];
const add = (codigo, severidad, entidad, detalle, datos = undefined) =>
  findings.push({ codigo, severidad, entidad, detalle, ...(datos ? { datos } : {}) });

const normEan = v => String(v ?? '').replace(/[^0-9]/g, '');
function gtinValid(ean) {
  if (![8, 12, 13, 14].includes(ean.length)) return false;
  const digits = ean.split('').map(Number);
  const check = digits.pop();
  let sum = 0;
  for (let i = digits.length - 1, w = 3; i >= 0; i--, w = w === 3 ? 1 : 3) sum += digits[i] * w;
  return (10 - (sum % 10)) % 10 === check;
}

// --- 1. EAN -------------------------------------------------------------
const eanGroups = new Map();
let productsWithEan = 0, productsWithoutEan = 0;
for (const p of realProducts) {
  const raw = p.ean;
  if (raw === undefined || raw === null || raw === '') { productsWithoutEan++; continue; }
  const ean = normEan(raw);
  productsWithEan++;
  if (!gtinValid(ean)) add('EAN_INVALIDO', 'media', p.id, `EAN ${raw} no supera el dígito de control GTIN (${ean.length} dígitos)`);
  if (!eanGroups.has(ean)) eanGroups.set(ean, []);
  eanGroups.get(ean).push(p);
}
const duplicateEans = [];
for (const [ean, list] of eanGroups) {
  if (list.length < 2) continue;
  duplicateEans.push(ean);
  add('EAN_DUPLICADO', 'alta', ean,
    `${list.length} fichas comparten EAN ${ean}: ` + list.map(p => `${p.id} (${p.brand} ${p.model})`).join(' | '),
    { ean, products: list.map(p => ({ id: p.id, type: p.type, brand: p.brand, model: p.model, reference: p.reference })) });
}

// --- 2. SKU / referencia ------------------------------------------------
const idCount = new Map();
for (const p of realProducts) idCount.set(p.id, (idCount.get(p.id) ?? 0) + 1);
for (const [id, n] of idCount) if (n > 1) add('ID_DUPLICADO', 'alta', id, `${n} fichas con el mismo id`);

const refGroups = new Map();
let missingRef = 0;
for (const p of realProducts) {
  const ref = String(p.reference ?? '').trim();
  if (!ref) { missingRef++; continue; }
  const key = ref.toUpperCase().replace(/\s+/g, ' ');
  if (!refGroups.has(key)) refGroups.set(key, []);
  refGroups.get(key).push(p);
}
const contradictoryRefs = [];
for (const [key, list] of refGroups) {
  if (list.length < 2) continue;
  const identity = new Set(list.map(p => `${p.brand}|${p.model}|${p.type}`));
  const contradiction = identity.size > 1;
  if (contradiction) contradictoryRefs.push(key);
  add(contradiction ? 'SKU_CONTRADICTORIO' : 'SKU_DUPLICADO', contradiction ? 'alta' : 'baja', list[0].reference,
    `${list.length} fichas con referencia «${list[0].reference}» y ${identity.size} identidades distintas (marca/modelo/tipo): ` +
    list.map(p => `${p.id} (${p.brand} ${p.model})`).join(' | '),
    { reference: list[0].reference, products: list.map(p => ({ id: p.id, type: p.type, brand: p.brand, model: p.model, ean: p.ean ?? null })) });
}

// --- 3. Dimensiones -----------------------------------------------------
const DIM_KEYS = {
  gpu: [['length', 'lengthMm'], ['height', 'heightMm'], ['thickness', 'thicknessMm']],
};
const missingDimRows = [];
for (const p of realProducts) {
  const spec = p.spec;
  if (!spec || typeof spec !== 'object' || Object.keys(spec).length === 0) {
    missingDimRows.push({ id: p.id, type: p.type, missing: ['spec'] });
    continue;
  }
  const keys = DIM_KEYS[p.type];
  if (!keys) continue;
  const missing = keys.filter(([k]) => !(Number.isFinite(spec[k]) && spec[k] > 0)).map(([k]) => k);
  if (missing.length) missingDimRows.push({ id: p.id, type: p.type, missing });
}
const missingByType = {};
for (const r of missingDimRows) {
  missingByType[r.type] ??= { total: 0, incomplete: 0 };
  missingByType[r.type].incomplete++;
}
for (const p of realProducts) {
  const spec = p.spec;
  const incomplete = !spec || typeof spec !== 'object' || Object.keys(spec).length === 0 ||
    (DIM_KEYS[p.type]?.some(([k]) => !(Number.isFinite(spec[k]) && spec[k] > 0)) ?? false);
  if (DIM_KEYS[p.type] || !spec || Object.keys(spec).length === 0) {
    missingByType[p.type] ??= { total: 0, incomplete: 0 };
    missingByType[p.type].total++;
    if (incomplete && !missingDimRows.some(r => r.id === p.id)) missingDimRows.push({ id: p.id, type: p.type, missing: ['spec'] });
  }
}
missingDimRows.sort((a, b) => a.id.localeCompare(b.id));
for (const r of missingDimRows) {
  const tipo = r.type === 'gpu' ? 'dimensiones GPU ausentes o no positivas: ' + r.missing.join(', ') : 'spec ausente';
  add('DIMENSIONES_AUSENTES', 'media', r.id, tipo, r);
}
const gpus = realProducts.filter(p => p.type === 'gpu');
const gpuMissingDims = gpus.filter(p => !p.spec || !Number.isFinite(p.spec.length) || !Number.isFinite(p.spec.height) || !Number.isFinite(p.spec.thickness)).length;

// --- 4. Ofertas ---------------------------------------------------------
const productIds = new Set(realProducts.map(p => p.id));
const offerKeys = new Map();
const expired = [], invalidDates = [], unknownProduct = [], futureObserved = [];
for (const o of publishedPrices) {
  const observed = Date.parse(o.observedAt), expires = Date.parse(o.expiresAt);
  const key = [o.productId, o.merchantId, o.zone].join('|');
  offerKeys.set(key, (offerKeys.get(key) ?? 0) + 1);
  if (!Number.isFinite(observed) || !Number.isFinite(expires) || expires <= observed)
    invalidDates.push(o);
  else if (expires <= NOW) expired.push(o);
  else if (observed > NOW) futureObserved.push(o);
  if (!productIds.has(o.productId)) unknownProduct.push(o);
}
const byMerchant = {};
for (const o of expired) byMerchant[o.merchant] = (byMerchant[o.merchant] ?? 0) + 1;
if (expired.length) add('OFERTA_CADUCADA', 'alta', 'price-data.js',
  `${expired.length}/${publishedPrices.length} ofertas con expiresAt <= now (${new Date(NOW).toISOString()})`,
  { total: publishedPrices.length, expired: expired.length, byMerchant,
    oldestExpiry: new Date(Math.min(...expired.map(o => Date.parse(o.expiresAt)))).toISOString(),
    newestExpiry: new Date(Math.max(...expired.map(o => Date.parse(o.expiresAt)))).toISOString(),
    sample: expired.slice(0, 5).map(o => ({ productId: o.productId, merchant: o.merchant, expiresAt: o.expiresAt, priceCents: o.priceCents })) });
if (invalidDates.length) add('OFERTA_FECHA_INVALIDA', 'alta', 'price-data.js', `${invalidDates.length} ofertas con fechas inválidas o expiresAt<=observedAt`);
if (futureObserved.length) add('OFERTA_OBSERVADA_EN_FUTURO', 'media', 'price-data.js', `${futureObserved.length} ofertas con observedAt posterior a now`);
const dupOffers = [...offerKeys].filter(([, n]) => n > 1);
if (dupOffers.length) add('OFERTA_DUPLICADA', 'media', 'price-data.js', `${dupOffers.length} claves producto|comercio|zona repetidas`, { keys: dupOffers.map(([k, n]) => ({ key: k, n })) });
if (unknownProduct.length) add('OFERTA_PRODUCTO_DESCONOCIDO', 'alta', 'price-data.js', `${unknownProduct.length} ofertas referencian productId ausente del catálogo`, { productIds: [...new Set(unknownProduct.map(o => o.productId))] });

// --- Salida -------------------------------------------------------------
const byCode = {};
for (const f of findings) byCode[f.codigo] = (byCode[f.codigo] ?? 0) + 1;
const summary = {
  root: ROOT, generatedAt: new Date().toISOString(), now: new Date(NOW).toISOString(),
  products: realProducts.length, offers: publishedPrices.length,
  productsWithEan, productsWithoutEan, productsMissingReference: missingRef,
  duplicateEanGroups: duplicateEans.length, duplicateEanProducts: duplicateEans.reduce((s, e) => s + eanGroups.get(e).length, 0),
  contradictoryReferences: contradictoryRefs.length,
  gpus: gpus.length, gpuMissingDimensions: gpuMissingDims, missingDimensionsTotal: missingDimRows.length, missingByType,
  offersExpired: expired.length, offersInvalidDates: invalidDates.length,
  offersFutureObserved: futureObserved.length, offersUnknownProduct: unknownProduct.length,
  offersDuplicateKeys: dupOffers.length,
  findings: findings.length, byCode,
};
const severityRank = { alta: 0, media: 1, baja: 2 };
findings.sort((a, b) => (severityRank[a.severidad] - severityRank[b.severidad]) || a.codigo.localeCompare(b.codigo) || a.entidad.localeCompare(b.entidad));

mkdirSync(OUT, { recursive: true });
writeFileSync(join(OUT, 'catalogo-hallazgos.json'), JSON.stringify({ summary, findings }, null, 2), 'utf8');
const esc = v => { const s = String(v ?? ''); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
const lines = ['codigo,severidad,entidad,detalle', ...findings.map(f => [f.codigo, f.severidad, f.entidad, f.detalle].map(esc).join(','))];
writeFileSync(join(OUT, 'catalogo-hallazgos.csv'), lines.join('\n') + '\n', 'utf8');

// Desglose de EAN/SKU para el informe (CSV específico).
const detail = [];
for (const ean of duplicateEans) for (const p of eanGroups.get(ean))
  detail.push(['EAN_DUPLICADO', ean, p.id, p.brand, p.type, p.model, p.reference].map(esc).join(','));
for (const key of contradictoryRefs) for (const p of refGroups.get(key))
  detail.push(['SKU_CONTRADICTORIO', p.reference, p.id, p.brand, p.type, p.model, p.ean ?? ''].map(esc).join(','));
writeFileSync(join(OUT, 'catalogo-duplicados.csv'),
  'hallazgo,clave,id,marca,tipo,modelo,referencia\n' + detail.join('\n') + '\n', 'utf8');

console.log(JSON.stringify(summary, null, 2));
process.exit(0);
