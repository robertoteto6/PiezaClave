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
