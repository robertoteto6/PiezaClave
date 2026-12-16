// NS011: la puerta de derechos impide publicar activos restringidos,
// pendientes, caducados o sin revisar; ausencia != autorización.
import test from 'node:test';
import assert from 'node:assert/strict';
import { rightsEntry, publicationGate, canClaimProductAccurate,
  ownGlbRights, resolveCommercialMapping } from '../public/builder3d/rights.js';

const SHA = 'a'.repeat(64);
const authorized = rightsEntry({
  assetId: 'fan_noctua__oficial', version: '1.0', sha256: SHA,
  manufacturer: 'Noctua', mpn: 'NF-A12x25', rightsHolder: 'Noctua',
  source: 'https://www.noctua.at/en/3d-cad-models',
  license: 'autorización escrita', licenseEvidence: 'docs/builder3d/MANUFACTURER-ASSETS.md',
  permissions: { commercialDisplay: true, webDistribution: true,
    modification: true, glbConversion: true, aiUse: false },
  reviewState: 'autorizado', fidelity: 'official',
  identityVerified: true, geometryVerified: true,
});

test('sin entrada no se publica nada', () => {
  const gate = publicationGate(null);
  assert.equal(gate.commercial, false);
  assert.equal(gate.experimental, false);
});

test('pendiente/restringido/revocado bloquean publicación comercial', () => {
  for (const reviewState of ['pendiente', 'restringido', 'revocado']) {
    const gate = publicationGate(rightsEntry({ ...authorized, reviewState,
      permissions: authorized.permissions }));
    assert.equal(gate.commercial, false, reviewState);
  }
  assert.equal(publicationGate(rightsEntry({ ...authorized,
    reviewState: 'revocado', permissions: authorized.permissions })).experimental, false);
});

test('autorizado completo publica; IA solo con permiso explícito', () => {
  const gate = publicationGate(authorized);
  assert.equal(gate.commercial, true);
  assert.equal(gate.aiGeneration, false); // aiUse=false: Icecat §10 por defecto
});

test('autorización caducada o sin evidencia bloquea', () => {
  assert.equal(publicationGate(rightsEntry({ ...authorized,
    permissions: authorized.permissions, expiresAt: '2020-01-01' })).commercial, false);
  assert.equal(publicationGate(rightsEntry({ ...authorized,
    permissions: authorized.permissions, licenseEvidence: null })).commercial, false);
});

test('permisos desconocidos (null) nunca autorizan', () => {
  const entry = rightsEntry({ assetId: 'x', version: '1', sha256: SHA,
    reviewState: 'autorizado', license: 'L', licenseEvidence: 'E',
    rightsHolder: 'H', source: 'S' });
  assert.equal(publicationGate(entry).commercial, false);
});

test('los 190 GLB propios son experimentales, no comerciales', () => {
  const gate = publicationGate(ownGlbRights({ id: 'fan_120__grafito',
    version: '1.0', sha256: SHA }));
  assert.equal(gate.experimental, true);
  assert.equal(gate.commercial, false);
  assert.equal(gate.aiGeneration, false);
});

test('product-accurate exige oficial + identidad + geometría + derechos', () => {
  assert.equal(canClaimProductAccurate(authorized), true);
  assert.equal(canClaimProductAccurate(rightsEntry({ ...authorized,
    permissions: authorized.permissions, fidelity: 'dimensional' })), false);
  assert.equal(canClaimProductAccurate(rightsEntry({ ...authorized,
    permissions: authorized.permissions, geometryVerified: false })), false);
});

test('mapping: nombre parecido y activo compartido sin evidencia, prohibidos', () => {
  assert.equal(resolveCommercialMapping({ mpn: 'X' },
    { assetId: 'a', matchBasis: 'name-similarity' }).ok, false);
  assert.equal(resolveCommercialMapping({ mpn: 'X' },
    { assetId: 'a', sharedAsset: true }).ok, false);
  const ok = resolveCommercialMapping({ mpn: 'NF-A12x25' },
    { assetId: 'fan_noctua__oficial', rights: authorized });
  assert.equal(ok.ok, true);
  assert.equal(ok.publishableCommercially, true);
});

// --- Correcciones NS011 (revisión ChatGPT): puerta conectada, no aislada.
import { readFileSync } from 'node:fs';
import { assertAssetUsable, deploymentGate, identityMismatches }
  from '../public/builder3d/rights.js';
const modelsSrc = readFileSync(new URL('../public/builder3d/models.js', import.meta.url), 'utf8');
const viewerSrc = readFileSync(new URL('../public/builder3d/viewer.js', import.meta.url), 'utf8');

test('experimental exige autorización explícita: pendiente/incompleto/caducado/desconocido fuera', () => {
  const own = ownGlbRights({ id: 'fan_120__grafito', version: '1.0', sha256: SHA });
  assert.equal(publicationGate(own, { territory: 'ES' }).experimental, true);
  // Sin permiso experimental explícito, ni restringido ni autorizado entran.
  assert.equal(publicationGate(rightsEntry({ ...own,
    permissions: { ...own.permissions, experimentalUse: null } }),
    { territory: 'ES' }).experimental, false);
  assert.equal(publicationGate(rightsEntry({ ...authorized,
    permissions: authorized.permissions })).experimental, false);
  // Pendiente aunque declare permiso; caducado aunque lo declare.
  assert.equal(publicationGate(rightsEntry({ ...own, reviewState: 'pendiente',
    permissions: own.permissions }), { territory: 'ES' }).experimental, false);
  assert.equal(publicationGate(rightsEntry({ ...own, expiresAt: '2020-01-01',
    permissions: own.permissions }), { territory: 'ES' }).experimental, false);
  // Procedencia desconocida (sin fuente/titular) bloquea experimental.
  assert.equal(publicationGate(rightsEntry({ ...own, source: null, rightsHolder: null,
    permissions: own.permissions }), { territory: 'ES' }).experimental, false);
  // Territorio no autorizado o desconocido bloquea.
  assert.equal(publicationGate(own, { territory: 'FR' }).experimental, false);
  assert.equal(publicationGate(rightsEntry({ ...own, territory: null,
    permissions: own.permissions }), { territory: 'ES' }).experimental, false);
});

test('coincidencia exacta identidad/MPN/variante/GTIN/assetId/versión/SHA', () => {
  const entry = rightsEntry({ ...authorized, gtin: '1234567890123', variant: 'PWM',
    territory: ['ES'], permissions: { ...authorized.permissions, experimentalUse: true } });
  const identity = { manufacturer: 'Noctua', mpn: 'NF-A12x25', variant: 'PWM',
    gtin: '1234567890123' };
  const asset = { id: 'fan_noctua__oficial', version: '1.0', sha256: SHA };
  assert.deepEqual(identityMismatches(entry, { identity, asset }), []);
  assert.equal(publicationGate(entry, { territory: 'ES', identity, asset }).commercial, true);
  for (const bad of [{ identity: { ...identity, mpn: 'NF-A14' } },
      { identity: { ...identity, variant: 'FLX' } },
      { identity: { ...identity, gtin: '9999999999999' } },
      { identity: { ...identity, manufacturer: 'Otra' } },
      { asset: { ...asset, id: 'otro' } },
      { asset: { ...asset, version: '2.0' } },
      { asset: { ...asset, sha256: 'b'.repeat(64) } }]) {
    const gate = publicationGate(entry, { territory: 'ES', identity, asset, ...bad });
    assert.equal(gate.commercial, false, JSON.stringify(bad));
    assert.equal(gate.experimental, false, JSON.stringify(bad));
    assert.equal(gate.identityMatch, false);
  }
  // Mapping comercial con MPN distinto: rechazado, no solo no publicable.
  assert.equal(resolveCommercialMapping({ mpn: 'OTRO', gtin: '1234567890123' },
    { assetId: 'fan_noctua__oficial', version: '1.0', sha256: SHA, rights: entry }).ok, false);
});

test('permisos separados: ninguno se deduce de otro', () => {
  const onlyDisplay = rightsEntry({ ...authorized, territory: ['ES'],
    permissions: { experimentalUse: true, commercialDisplay: true,
      webDistribution: false, modification: false, glbConversion: false, aiUse: true } });
  const gate = publicationGate(onlyDisplay, { territory: 'ES' });
  assert.equal(gate.commercial, false); // falta distribución
  assert.equal(gate.canModify, false);
  assert.equal(gate.canConvert, false);
  assert.equal(gate.aiGeneration, true); // IA explícita, independiente
  assert.throws(() => assertAssetUsable(onlyDisplay, { mode: 'commercial', territory: 'ES' }),
    /Derechos: activo bloqueado/);
});

test('despliegue comercial: ningún restringido/pendiente se cuela (extremo a extremo)', () => {
  const own = { id: 'fan_120__grafito', version: '1.0', sha256: SHA,
    rights: ownGlbRights({ id: 'fan_120__grafito', version: '1.0', sha256: SHA }) };
  const okEntry = rightsEntry({ ...authorized, territory: ['ES'],
    permissions: { ...authorized.permissions, experimentalUse: true } });
  const ok = { id: 'fan_noctua__oficial', version: '1.0', sha256: SHA, rights: okEntry };
  const pending = { id: 'x', version: '1', sha256: SHA, rights: rightsEntry({
    assetId: 'x', version: '1', sha256: SHA }) };
  const noRights = { id: 'y', version: '1', sha256: SHA };
  const commercial = deploymentGate([ok, own, pending, noRights],
    { mode: 'commercial', territory: 'ES' });
  assert.equal(commercial.ok, false);
  assert.deepEqual(commercial.blocked.map(b => b.assetId).sort(),
    ['fan_120__grafito', 'x', 'y']);
  const experimental = deploymentGate([own], { mode: 'experimental', territory: 'ES' });
  assert.equal(experimental.ok, true); // integración experimental propia conservada
});

test('cargador conectado: puerta antes de caché/red y contexto en el visor', () => {
  const readEntry = modelsSrc.slice(modelsSrc.indexOf('async function readEntry'));
  assert.ok(readEntry.indexOf('assertEntryUsable(entry, rightsContext)')
    < readEntry.indexOf('parsedCache.get'), 'puerta antes que caché');
  assert.ok(readEntry.indexOf('assertEntryUsable(entry, rightsContext)')
    < readEntry.indexOf('fetchImpl('), 'puerta antes que red');
  assert.match(modelsSrc, /rights: ownGlbRights\(\{ id, version, sha256 \}\)/);
  assert.match(modelsSrc, /export function registeredDeploymentGate/);
  assert.match(modelsSrc, /code: 'rights-blocked'/);
  // Todos los tryLoad* propagan rightsContext al cargador.
  assert.equal((modelsSrc.match(/readEntry\((entry|assetEntry|fallback), fetchImpl, signal, rightsContext\)/g) ?? []).length, 5);
  // NS013: contexto por modo; experimental por defecto, comercial solo
  // con registro oficial (hoy vacío), nunca mezclados.
  assert.match(viewerSrc, /mode: commercial \? 'commercial' : 'experimental'/);
  assert.ok((viewerSrc.match(/rightsContext\s*[,}]/g) ?? []).length >= 2);
});
