// NS029 · Adaptador de manifiestos originales ABS-015/020 +
// sustitución automática con puerta de derechos.
// Fixtures RECORTADOS de los archivos reales verificados
// (ASSET-TRANSFER-ABS-015.json, ABS-020-ASSET-TRANSFER.json,
// ABS-020-REGISTRO-MECANICO.json, ABS-020-LICENCIAS.csv):
// mismos id/SKU/dimensiones/anclajes/SHA-256, menos campos.
import test from 'node:test';
import assert from 'node:assert/strict';
import { adaptOriginalManifests, normalizeOriginalManifest,
  resolveSpecificSubstitution, selectImportedLod,
  parseLicensesCsv, validateRigidMatrix }
  from '../public/builder3d/studio/manifest-adapter.js';
import { importOriginalManifests, assignmentsFromEntries }
  from '../public/builder3d/studio/asset-import.js';

// --- ABS-015 real recortado: ASUS Dual RTX 5060 (entries[0]) ---
const abs015Entry = () => ({
  sku: 'DUAL-RTX5060-O8G',
  geometryId: 'asus_dual_rtx5060_o8g@1.1', family: 'dual',
  manufacturer: 'ASUS', fidelity: 'B',
  title: 'ASUS Dual GeForce RTX 5060 8GB OC',
  dimensionsMm: { x: 228, y: 123, z: 50 },
  officialDimensionsMm: [228, 123, 50], slotsOccupied: 3,
  source: 'https://www.asus.com/motherboards-components/graphics-cards/dual/dual-rtx5060-o8g/techspec/',
  anchors: [
    { id: 'pcie.finger', kind: 'slot', posMm: [0, 0, 0],
      insertionAxisMm: [0, -1, 0], status: 'illustrative' },
    { id: 'pcie.bracket', kind: 'mount',
      posMm: [-71.85, 0, 0], status: 'illustrative' },
    { id: 'power.1', kind: 'socket', posMm: [108.55, 122.4, 7.25],
      insertionAxisMm: [0, -1, 0], connector: '8-pin',
      keepoutMm: null, status: 'illustrative' },
    { id: 'fan.1', kind: 'mount', posMm: [-5.7, 61.5, 37.05],
      spinAxisMm: [0, 0, 1], spinDirection: 1,
      fanDiameterMm: 87.472, fanDepthMm: 11.6, status: 'illustrative' },
  ],
  connectorSignature: '8-pin',
  axisTransform: {
    sourceToGLTF: [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
    basis: 'Blender scene built directly in GLB coordinates, export_yup=False',
    mountNS026: [[0, 0, 1], [-1, 0, 0], [0, -1, 0]],
    determinant: 1,
  },
  fansAnimatable: true,
  rights: { manufacturer: 'ASUS', labOnly: true,
    commercialDisplay: false, webDistribution: false },
  registryVersion: '1.0.0', entryId: 'pcie.slot-pitch',
  lod: {
    lod1: { file: 'modelos/asus_dual_rtx5060_o8g__lod1__v1.1.glb',
      sha256: '17e0158a995efd6c7d8d48301251ad109f10c5afde89379afd0948e2362062c1',
      bytes: 157840, triangles: 3968 },
    lod0: { file: 'modelos/asus_dual_rtx5060_o8g__v1.1.glb',
      sha256: '86a485c204e220190d6fb79698a9241210214febe75dd806e45824ac789b2f42',
      bytes: 418960, triangles: 10576 },
  },
  id: 'asus_dual_rtx5060_o8g', eligibility: 'private-review',
  mechanicalAcceptance: 'pending-fixture-on-NS026',
});
const abs015File = entries => ({ schema: 1,
  base: 'b81125c55ddfd7c8e95c6d8be9e2dd806944c23c', entries });

// --- ABS-020 real recortado: assets.dual + CSV + registro ---
const abs020Dual = () => ({
  id: 'asus_dual_rtx5070_o12g', sku: 'DUAL-RTX5070-O12G',
  manufacturer: 'ASUS', geometryId: 'asus_dual_rtx5070_o12g@2.0',
  family: 'dual', fidelity: 'B',
  dimensionsMm: { x: 249, y: 126, z: 50.6 },
  slotsCommercial: 2.53, slotsOccupied: 3,
  anchors: [
    { id: 'pcie.finger', kind: 'slot', posMm: [0, 0, 0],
      status: 'illustrative', constraint: false,
      insertionAxisMm: [0, -1, 0] },
    { id: 'pcie.bracket', kind: 'mount', posMm: [-71.75, 12, 0],
      status: 'illustrative', constraint: false, normal: [1, 0, 0],
      keepoutMm: null },
    { id: 'power.1', kind: 'socket', posMm: [78, 124, 2],
      status: 'illustrative', constraint: false, connector: '16-pin',
      insertionAxisMm: [0, -1, 0], rollReference: [0, 0, 1],
      keepoutMm: null },
    { id: 'fan.1', kind: 'mount', posMm: [-7, 70, 37.1],
      status: 'illustrative', constraint: false,
      spinAxisMm: [0, 0, 1], spinDirection: 1,
      fanDiameterMm: 99.32, fanDepthMm: 11.6 },
  ],
  axisTransform: { mountColumns: [[0, 0, 1], [-1, 0, 0], [0, -1, 0]],
    export_yup: false, determinant: 1 },
  connectorSignature: '16-pin', fansAnimatable: true,
  rights: { labOnly: true, commercialDisplay: false,
    webDistribution: false, manufacturer: 'ASUS' },
  registryVersion: '1.0.0', entryId: 'pcie.slot-pitch',
  minMm: [-73, 0, -6], maxMm: [176, 126, 44.6],
  keepouts: { cableMm: null, bracketMm: null,
    installationThicknessMm: null, physicalFitCertified: false },
  io: { hdmi: 1, displayPort: 3 },
  master: { file: 'dual.blend',
    sha256: 'c6672220ce5482241ce9d78db6f17387c271bc1c028163d76efc792d5a6b2f15' },
  lod: {
    lod0: { file: 'dual-0.glb',
      sha256: '855b6469a7a4c8f9368ad1852fce365660847ee55f3e8632c81082fff82e68c2',
      id: 'dual-0', version: '2.0', bytes: 789336, triangles: 21588,
      measured: [249, 126, 50.6], errorsMm: [0, 0, 0],
      khronos: { errors: 0, warnings: 0 },
      rights: { assetId: 'dual-0', version: '2.0',
        sha256: '855b6469a7a4c8f9368ad1852fce365660847ee55f3e8632c81082fff82e68c2',
        manufacturer: 'ASUS', mpn: null, gtin: null,
        author: 'PiezaClave Media Studio',
        rightsHolder: 'PiezaClave Media Studio',
        source: 'ABS-020/src/pilots.py',
        license: 'Original PiezaClave geometry. Private evaluation only.',
        licenseEvidence: 'ABS-020-LICENCIAS.csv',
        permissions: { experimentalUse: true,
          commercialDisplay: false, modification: true,
          glbConversion: true, webDistribution: false, aiUse: null },
        reviewState: 'restringido', fidelity: 'generic',
        identityVerified: false, geometryVerified: false } },
    lod1: { file: 'dual-1.glb',
      sha256: '813a6b03fcf14de5cc398a4e4a2b337bc8c7dc8b700912dd04d1066e672b33da',
      id: 'dual-1', version: '2.0', bytes: 335440, triangles: 8244,
      measured: [249, 126, 50.6], errorsMm: [0, 0, 0],
      khronos: { errors: 0, warnings: 0 },
      rights: { assetId: 'dual-1', version: '2.0',
        sha256: '813a6b03fcf14de5cc398a4e4a2b337bc8c7dc8b700912dd04d1066e672b33da',
        manufacturer: 'ASUS', mpn: null, gtin: null,
        author: 'PiezaClave Media Studio',
        rightsHolder: 'PiezaClave Media Studio',
        source: 'ABS-020/src/pilots.py',
        license: 'Original PiezaClave geometry. Private evaluation only.',
        licenseEvidence: 'ABS-020-LICENCIAS.csv',
        permissions: { experimentalUse: true,
          commercialDisplay: false, modification: true,
          glbConversion: true, webDistribution: false, aiUse: null },
        reviewState: 'restringido', fidelity: 'generic',
        identityVerified: false, geometryVerified: false } },
  },
});
const abs020File = () => ({ schema: 1, mode: 'private-only',
  base: 'f2bfd8e9dd208f82361af13bade04756772acb96',
  assets: { dual: abs020Dual() } });
const licenciasCsv = [
  'archivo,sha256,referencia,procedencia,uso,comercial,redistribucion',
  'dual-0.glb,855b6469a7a4c8f9368ad1852fce365660847ee55f3e8632c81082fff82e68c2,DUAL-RTX5070-O12G,https://www.asus.com/uk/motherboards-components/graphics-cards/dual/dual-rtx5070-o12g/techspec/,PiezaClave original privado,false,false',
  'dual-1.glb,813a6b03fcf14de5cc398a4e4a2b337bc8c7dc8b700912dd04d1066e672b33da,DUAL-RTX5070-O12G,https://www.asus.com/uk/motherboards-components/graphics-cards/dual/dual-rtx5070-o12g/techspec/,PiezaClave original privado,false,false',
].join('\n');
const registroMecanico = () => ({ units: 'mm', mesh: 'm',
  origin: 'pcie.finger',
  constraint: 'Only documented exterior dimensions. Anchor poses are illustrative.',
  assets: [{ id: 'asus_dual_rtx5070_o12g', sku: 'DUAL-RTX5070-O12G',
    manufacturer: 'ASUS',
    geometryId: 'asus_dual_rtx5070_o12g@2.0', family: 'dual',
    fidelity: 'B', dimensionsMm: { x: 249, y: 126, z: 50.6 },
    slotsCommercial: 2.53, slotsOccupied: 3,
    anchors: abs020Dual().anchors,
    axisTransform: abs020Dual().axisTransform,
    connectorSignature: '16-pin', fansAnimatable: true,
    rights: abs020Dual().rights, minMm: [-73, 0, -6],
    maxMm: [176, 126, 44.6], keepouts: abs020Dual().keepouts,
    io: { hdmi: 1, displayPort: 3 } }],
  assemblies: [], fixtureIntersections: [], terminalBVH: {} });

// Producto de catálogo sintético que casa por fabricante+MPN;
// su EAN no está en el manifiesto (gtin:null) y no se inventa.
const product5070 = { id: 'gpu-dual-5070', category: 'gpu',
  brand: 'ASUS', sku: 'DUAL-RTX5070-O12G', ean: '4895173619021',
  dimensions: { lengthMm: { valueMm: 249 },
    heightMm: { valueMm: 126 }, thicknessMm: { valueMm: 50.6 } } };
const parametrico = { kind: 'parametrico', selectable: true,
  label: 'Representación paramétrica', reasons: [] };

test('ABS-015 real: experimental labOnly, MPN exacto, EAN null, origen PCIe det=1', () => {
  const r = adaptOriginalManifests(abs015File([abs015Entry()]));
  assert.equal(r.summary.accepted, 1);
  const m = r.manifests[0];
  assert.equal(m.schema, 'piezaclave-asset-registry');
  assert.equal(m.state, 'especifico-experimental');
  assert.equal(m.version, '1.1.0');
  assert.equal(m.category, 'gpu');
  assert.deepEqual(m.identity, { sku: 'DUAL-RTX5060-O8G',
    mpn: 'DUAL-RTX5060-O8G', ean: null,
    exactModel: 'ASUS Dual GeForce RTX 5060 8GB OC', brand: 'ASUS' });
  assert.deepEqual(m.envelopeMm, { x: 228, y: 123, z: 50 });
  assert.deepEqual(m.lods.map(l => l.level), [0, 1]);
  assert.equal(m.license.labOnly, true);
  assert.equal(m.license.commercialDisplay, false);
  assert.equal(m.license.webDistribution, false);
  assert.deepEqual(m.anchors.map(a => [a.id, a.kind, a.certified]), [
    ['pcie.finger', 'pcie-edge', false],
    ['pcie.bracket', 'bracket', false],
    ['power.1', 'power-connector', false],
    ['fan.1', 'fan-pivot', false],
  ]);
  assert.equal(m.anchors[2].axisKind, 'insertion');
  assert.equal(m.anchors[3].axisKind, 'spin');
  assert.equal(m.orientation.origin, 'pcie.finger');
  assert.equal(m.orientation.axisTransform.determinant, 1);
  assert.equal(m.validation.anchorsCertified, false);
});

test('ABS-020 real + CSV licencias + registro mecánico: aceptado, sin certificar', () => {
  const r = importOriginalManifests(abs020File(), {
    products: [product5070], licensesCsv: licenciasCsv,
    mechanicalRegistry: registroMecanico() });
  assert.equal(r.summary.rejected, 0, JSON.stringify(r.diff.rejected));
  assert.equal(r.diff.added.length, 1);
  assert.equal(r.incidents.length, 0);
  const e = r.entries[0];
  assert.equal(e.state, 'especifico-experimental');
  assert.equal(e.productId, 'gpu-dual-5070');
  assert.equal(e.identity.ean, null);
  assert.equal(e.license.evidenceRef, 'ABS-020-LICENCIAS.csv');
  assert.equal(e.provenance.physicalFitCertified, false);
  assert.equal(e.provenance.identityVerified, false);
  assert.equal(assignmentsFromEntries(r.entries)
    ['gpu-dual-5070'].labOnly, true);
});

test('genérico real GEN-*: ilustrativo, sin identidad de producto', () => {
  const gen = { ...abs015Entry(), sku: 'GEN-ITX-172',
    geometryId: 'gen_itx_172@1.1', id: 'gen_itx_172',
    manufacturer: 'ABS-015', fidelity: 'C',
    title: 'Genérico · ITX de 1 ventilador (ejemplo paramétrico)',
    dimensionsMm: { x: 172, y: 123, z: 42 },
    officialDimensionsMm: [null, null, null], source: null };
  const r = adaptOriginalManifests(abs015File([gen]));
  assert.equal(r.summary.accepted, 1, JSON.stringify(r.rejected));
  assert.equal(r.manifests[0].state, 'generico-ilustrativo');
  assert.equal(r.manifests[0].identity.sku, null);
  assert.equal(r.manifests[0].identity.genericCode, 'GEN-ITX-172');
});

test('registro mecánico solo: rechazado sin LOD; conflicto con transfer: rechazado', () => {
  const solo = adaptOriginalManifests(registroMecanico());
  assert.equal(solo.summary.accepted, 0);
  assert.match(solo.rejected[0].errors.join(' '), /sin LOD\/GLB/);
  const conflicto = registroMecanico();
  conflicto.assets[0].dimensionsMm = { x: 999, y: 126, z: 50.6 };
  const r = adaptOriginalManifests(abs020File(),
    { mechanicalRegistry: conflicto });
  assert.equal(r.summary.accepted, 0);
  assert.match(r.rejected[0].errors.join(' '), /registro mecánico contradice/);
});

test('reimportación idéntica = no-op; cambio de versión = updated', () => {
  const opts = { products: [product5070], licensesCsv: licenciasCsv,
    mechanicalRegistry: registroMecanico() };
  const first = importOriginalManifests(abs020File(), opts);
  const again = importOriginalManifests(abs020File(),
    { ...opts, previousEntries: first.entries });
  assert.deepEqual(again.diff.unchanged, ['asus_dual_rtx5070_o12g']);
  assert.deepEqual(again.diff.added, []);
  assert.deepEqual(again.diff.updated, []);
  const v21 = abs020File();
  v21.assets.dual.geometryId = 'asus_dual_rtx5070_o12g@2.1';
  v21.assets.dual.lod.lod0.version = '2.1';
  v21.assets.dual.lod.lod1.version = '2.1';
  const mech21 = registroMecanico();
  mech21.assets[0].geometryId = 'asus_dual_rtx5070_o12g@2.1';
  const updated = importOriginalManifests(v21,
    { ...opts, mechanicalRegistry: mech21,
      previousEntries: first.entries });
  assert.deepEqual(updated.diff.updated, ['asus_dual_rtx5070_o12g']);
});

test('rechazo hash: formato inválido y SHA distinto al CSV', () => {
  const bad = abs015Entry();
  bad.lod.lod0.sha256 = 'xyz';
  const r1 = adaptOriginalManifests(abs015File([bad]));
  assert.equal(r1.summary.accepted, 0);
  assert.match(r1.rejected[0].errors.join(' '), /sha256/);
  const csvMalo = licenciasCsv.replace('855b6469', '00000000');
  const r2 = adaptOriginalManifests(abs020File(),
    { licensesCsv: csvMalo });
  assert.equal(r2.summary.accepted, 0);
  assert.match(r2.rejected[0].errors.join(' '), /CSV de licencias/);
  assert.equal(parseLicensesCsv(licenciasCsv).ok, true);
});

test('rechazo licencia/estado: validado o comercial contradichos por evidencia labOnly', () => {
  const validado = { ...abs020Dual(), state: 'especifico-validado' };
  const r1 = normalizeOriginalManifest(validado);
  assert.equal(r1.ok, false);
  assert.match(r1.errors.join(' '), /validado contradicho/);
  const comercial = { ...abs020Dual(), state: 'autorizado-comercial' };
  const r2 = normalizeOriginalManifest(comercial);
  assert.equal(r2.ok, false);
  assert.match(r2.errors.join(' '), /comercial contradicho|licencia/);
  const contradictorio = abs020Dual();
  contradictorio.rights = { labOnly: true, commercialDisplay: true,
    webDistribution: true, manufacturer: 'ASUS' };
  const r3 = normalizeOriginalManifest(contradictorio);
  assert.equal(r3.ok, false);
  assert.match(r3.errors.join(' '), /labOnly/);
});

test('rechazo orientación: espejo det=-1, eje no unitario, origen PCIe desplazado', () => {
  assert.equal(validateRigidMatrix(
    [[0, 0, 1], [-1, 0, 0], [0, -1, 0]]).ok, true);
  const espejo = abs020Dual();
  espejo.axisTransform = { mountColumns: [[-1, 0, 0], [0, 1, 0],
    [0, 0, 1]], export_yup: false, determinant: -1 };
  const r1 = normalizeOriginalManifest(espejo);
  assert.equal(r1.ok, false);
  assert.match(r1.errors.join(' '), /determinante/);
  const eje = abs020Dual();
  eje.anchors[2].insertionAxisMm = [0, -2, 0];
  const r2 = normalizeOriginalManifest(eje);
  assert.equal(r2.ok, false);
  assert.match(r2.errors.join(' '), /no es unitario/);
  const origen = abs020Dual();
  origen.anchors[0].posMm = [10, 0, 0];
  const r3 = normalizeOriginalManifest(origen);
  assert.equal(r3.ok, false);
  assert.match(r3.errors.join(' '), /origen PCIe/);
});

test('variante plausible: modelos[]/mpn/gtin/dimensiones/anclajes/materiales/orientacion', () => {
  const r = adaptOriginalManifests({ modelos: [{
    id: 'gpu-variante', categoria: 'grafica', fabricante: 'Marca',
    mpn: 'MPN-1', gtin: '4895173619021', modelo: 'Marca GPU 1',
    version: '1.0', estado: 'experimental',
    dimensiones: { length: 300, height: 120, thickness: 50 },
    anclajes: [
      { id: 'pcie.finger', tipo: 'slot', posMm: [0, 0, 0],
        insertionAxisMm: [0, -1, 0], status: 'illustrative' },
      { id: 'power.1', tipo: 'socket', posMm: [100, 118, 10],
        insertionAxisMm: [0, -1, 0], connector: '16-pin',
        status: 'illustrative' }],
    materiales: ['shroud-pbr', { nombre: 'fan-blades' }],
    orientacion: { upAxis: '+Y', forwardAxis: '-Z',
      origen: 'pcie.finger' },
    lods: [{ nivel: 0, archivo: 'modelos/gpu-variante.glb',
        hash: 'a'.repeat(64), bytes: 1000, triangulos: 50000 },
      { nivel: 1, archivo: 'modelos/gpu-variante.lod1.glb',
        hash: 'b'.repeat(64), bytes: 400, triangulos: 12000 }],
    licencia: { estado: 'restringido', permisos:
      { experimentalUse: true, commercialDisplay: false,
        webDistribution: false } },
  }] });
  assert.equal(r.summary.accepted, 1, JSON.stringify(r.rejected));
  const m = r.manifests[0];
  assert.equal(m.identity.ean, '4895173619021');
  assert.deepEqual(m.envelopeMm, { x: 300, y: 120, z: 50 });
  assert.deepEqual(m.materials, ['shroud-pbr', 'fan-blades']);
  assert.deepEqual(m.orientation.upAxis, [0, 1, 0]);
  assert.deepEqual(m.orientation.forwardAxis, [0, 0, -1]);
  const paralela = normalizeOriginalManifest({
    id: 'x', categoria: 'gpu', fabricante: 'Marca', mpn: 'MPN-2',
    modelo: 'X', version: '1.0.0',
    dimensiones: { length: 300, height: 120, thickness: 50 },
    anclajes: [{ id: 'pcie.finger', tipo: 'slot', posMm: [0, 0, 0] }],
    orientacion: { upAxis: [0, 1, 0], forwardAxis: [0, 1, 0] },
    lods: [{ nivel: 0, archivo: 'x.glb', hash: 'c'.repeat(64),
      bytes: 10, triangulos: 10 }],
    licencia: { estado: 'restringido' } });
  assert.equal(paralela.ok, false);
  assert.match(paralela.errors.join(' '), /no son ortogonales/);
});

test('sustitución: experimental labOnly solo privado/lab, nunca preview pública', () => {
  const { entries } = importOriginalManifests(abs020File(), {
    products: [product5070], licensesCsv: licenciasCsv,
    mechanicalRegistry: registroMecanico() });
  const lab = resolveSpecificSubstitution({ product: product5070,
    currentRepresentation: parametrico, entries,
    environment: 'lab', quality: 'media' });
  assert.equal(lab.substituted, true);
  assert.equal(lab.representation.kind, 'especifico');
  assert.equal(lab.representation.validated, false);
  assert.equal(lab.representation.experimental, true);
  assert.equal(lab.representation.lod.level, 1); // LOD automático
  assert.equal(lab.representation.anchorsCertified, false);
  assert.equal(lab.candidate.eanVerified, false);
  for (const env of ['public-preview', 'commercial']) {
    const r = resolveSpecificSubstitution({ product: product5070,
      currentRepresentation: parametrico, entries, environment: env });
    assert.equal(r.substituted, false, env);
    assert.equal(r.representation, parametrico, env);
    assert.ok(r.reasons.length, env);
  }
  assert.equal(selectImportedLod(entries[0],
    { maxTriangles: 10000 }).level, 1);
  assert.equal(selectImportedLod(entries[0], {}).level, 0);
});

test('sustitución: validado+licencia web en público; comercial solo autorizado', () => {
  const base = { assetId: 'gpu-ok', category: 'gpu',
    version: '1.0.0', productId: product5070.id,
    identity: { sku: 'DUAL-RTX5070-O12G', mpn: 'DUAL-RTX5070-O12G',
      ean: null, exactModel: 'Dual 5070', brand: 'ASUS' },
    lods: [{ level: 0, uri: 'dual-0.glb', sha256: 'd'.repeat(64),
      bytes: 10, triangles: 100 }],
    anchors: [{ id: 'pcie.finger', kind: 'pcie-edge',
      positionMm: [0, 0, 0], certified: true }] };
  const validado = { ...base, state: 'especifico-validado',
    license: { state: 'autorizado', scope: ['public'],
      evidenceRef: 'licencia-web.pdf', licensor: 'ASUS',
      labOnly: false, webDistribution: true,
      commercialDisplay: false } };
  const pub = resolveSpecificSubstitution({ product: product5070,
    currentRepresentation: parametrico, entries: [validado],
    environment: 'public-preview' });
  assert.equal(pub.substituted, true);
  assert.equal(pub.representation.validated, true);
  const com = resolveSpecificSubstitution({ product: product5070,
    currentRepresentation: parametrico, entries: [validado],
    environment: 'commercial' });
  assert.equal(com.substituted, false);
  const autorizado = { ...base, state: 'autorizado-comercial',
    license: { state: 'autorizado', scope: ['commercial', 'public'],
      evidenceRef: 'licencia-comercial.pdf', licensor: 'ASUS',
      labOnly: false, webDistribution: true,
      commercialDisplay: true, coversSkus: ['DUAL-RTX5070-O12G'] } };
  const com2 = resolveSpecificSubstitution({ product: product5070,
    currentRepresentation: parametrico, entries: [autorizado],
    environment: 'commercial' });
  assert.equal(com2.substituted, true, JSON.stringify(com2.reasons));
  const sinLicencia = { ...validado,
    license: { state: 'pendiente', scope: [], labOnly: false,
      webDistribution: false, commercialDisplay: false } };
  const pub2 = resolveSpecificSubstitution({ product: product5070,
    currentRepresentation: parametrico, entries: [sinLicencia],
    environment: 'public-preview' });
  assert.equal(pub2.substituted, false);
});

test('sin sustitución: fabricante o SKU distintos, EAN contradictorio', () => {
  const { entries } = importOriginalManifests(abs020File(), {
    licensesCsv: licenciasCsv });
  const otraMarca = { ...product5070, brand: 'MSI' };
  const r1 = resolveSpecificSubstitution({ product: otraMarca,
    currentRepresentation: parametrico, entries, environment: 'lab' });
  assert.equal(r1.substituted, false);
  assert.match(r1.reasons.join(' '), /fabricante/);
  const otroSku = { ...product5070, sku: 'OTRO-SKU' };
  const r2 = resolveSpecificSubstitution({ product: otroSku,
    currentRepresentation: parametrico, entries, environment: 'lab' });
  assert.equal(r2.substituted, false);
  const conEan = abs020Dual();
  conEan.lod.lod0.rights.gtin = '4006381333931';
  conEan.gtin = '4006381333931';
  const r3 = adaptOriginalManifests(
    { schema: 1, mode: 'private-only', assets: { dual: conEan } },
    { products: [product5070] });
  assert.equal(r3.summary.accepted, 0);
  assert.match(r3.rejected[0].errors.join(' '), /EAN/);
});
