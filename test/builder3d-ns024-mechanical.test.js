// NS024 · Registro mecánico central ABS-016: clasificación, valores
// transcritos, vacíos honestos y paridad JS <-> standards_mm.json.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MECHANICAL_REGISTRY_VERSION, MECHANICAL_SOURCE, EMPTY_KINDS,
  entries, getMechanical, validateMechanicalRegistry, blenderStandardsMm }
  from '../public/builder3d/mechanical-registry.js';

const json = JSON.parse(readFileSync(
  new URL('../docs/builder3d/standards_mm.json', import.meta.url), 'utf8'));

test('NS024 registro válido, versionado y con ids únicos estables', () => {
  assert.deepEqual(validateMechanicalRegistry(), []);
  assert.match(MECHANICAL_REGISTRY_VERSION, /^\d+\.\d+\.\d+$/);
  assert.equal(new Set(entries.map(e => e.id)).size, entries.length);
  assert.ok(entries.length >= 40, 'cobertura ABS-016');
  for (const e of entries) {
    assert.equal(e.unit, 'mm', e.id);
    assert.equal(e.source, MECHANICAL_SOURCE, e.id);
    assert.equal(e.sourceVersion, 'ABS-016', e.id);
    assert.ok(e.validationState && e.applicability, e.id);
    assert.ok(Array.isArray(e.exceptions), e.id);
    // Sin tolerancias inventadas: ABS-016 no documenta ninguna.
    assert.equal(e.toleranceMm, null, e.id);
    if (e.critical) assert.ok(e.toleranceBudgetMm <= 1, e.id);
    if (e.classification === 'estimacion' || e.classification === 'pendiente')
      assert.equal(e.constraint, false, e.id);
    if (e.value === null) assert.equal(e.classification, 'pendiente', e.id);
  }
  assert.equal(getMechanical('no.existe'), null);
  assert.equal(getMechanical('fan.120').value.holePitchMm, 105);
});

test('NS024 clasificación A/B/C coherente con su tipo de fuente', () => {
  const byClass = c => entries.filter(e => e.class === c);
  assert.ok(byClass('A').every(e => e.classification === 'estandar-verificado'));
  assert.ok(byClass('B').every(e => e.classification === 'fabricante'));
  assert.ok(byClass('C').every(e =>
    ['estimacion', 'pendiente'].includes(e.classification)));
  assert.ok(byClass('A').length > 0 && byClass('B').length > 0 &&
    byClass('C').length > 0);
  // La clase no finge verificación hecha: todo ABS-016 está pendiente
  // de contraste primario o declarado estimación/vacío.
  for (const e of entries)
    assert.notEqual(e.validationState, 'verificado', e.id);
});

test('NS024 USB-C/USB-A/audio: valores ABS-016 tal cual', () => {
  assert.deepEqual(getMechanical('usb-c.receptacle.shell').value,
    { widthMm: 8.34, heightMm: 2.56, shellDepthMm: 6.20 });
  assert.deepEqual(getMechanical('usb-c.receptacle.tongue').value,
    { widthMm: 6.69, heightMm: 0.70, depthMm: 4.45, contactPitchMm: 0.5 });
  assert.deepEqual(getMechanical('usb-c.plug').value,
    { widthMm: 8.25, heightMm: 2.40, depthMm: 6.65 });
  assert.equal(getMechanical('usb-c.plug.overmould').value.widthMm, 12.85);
  const cut = getMechanical('usb-c.panel-cutout');
  assert.deepEqual([cut.value.widthMm, cut.value.heightMm], [12.95, 7.1]);
  assert.equal(cut.constraint, false);
  assert.deepEqual(getMechanical('usb-c.centres.min').value,
    { minCentreHorizontalMm: 13.35, minCentreVerticalMm: 7.50 });
  const hro = getMechanical('usb-c.receptacle.hro');
  assert.equal(hro.class, 'B');
  assert.deepEqual([hro.value.widthMm, hro.value.heightMm, hro.value.depthMm],
    [8.94, 7.35, 3.26]);
  for (const id of ['usb-a.opening', 'usb-a.shell', 'usb-a.panel-cutout',
    'usb-a.centres.min'])
    assert.equal(getMechanical(id).constraint, false, id);
  assert.equal(getMechanical('usb-a.opening').value.widthMm, 13.1);
  assert.equal(getMechanical('usb-a.shell').value.heightMm, 4.5);
  assert.deepEqual(getMechanical('usb.header.usb3').value,
    { pitchMm: 2, pins: 19 });
  assert.deepEqual(getMechanical('usb.header.usb2').value,
    { pitchMm: 2.54, pins: 9 });
  const audio = getMechanical('audio.jack-3.5');
  assert.equal(audio.value.plugDiameterMm, 3.50);
  assert.equal(audio.value.referenceDiameterMm, 3.60);
  assert.equal(audio.value.panelHoleDiameterMm, null);
  assert.equal(audio.constraint, false);
});

test('NS024 placas, I/O, separador y fuentes', () => {
  const atx = getMechanical('motherboard.atx').value;
  assert.deepEqual([atx.lengthMm, atx.widthMm, atx.expansionSlots],
    [305, 244, 7]);
  assert.deepEqual([...atx.mountingHoles],
    ['A', 'C', 'F', 'G', 'H', 'J', 'K', 'L', 'M']);
  const matx = getMechanical('motherboard.matx').value;
  assert.deepEqual([matx.lengthMm, matx.widthMm, matx.variantDepthMm,
    matx.expansionSlots], [244, 244, 205, 4]);
  assert.deepEqual([...matx.mountingHoles],
    ['B', 'C', 'F', 'H', 'J', 'L', 'M', 'R', 'S']);
  assert.deepEqual([...getMechanical('motherboard.itx').value.mountingHoles],
    ['C', 'F', 'H', 'J']);
  const io = getMechanical('motherboard.io-shield').value;
  assert.deepEqual([io.widthMm, io.heightMm, io.cornerRadiusMaxMm, io.keepoutMm],
    [158.75, 44.45, 0.99, 2.54]);
  assert.deepEqual([...io.panelThicknessRangeMm], [0.94, 1.32]);
  const unlabelled = getMechanical('motherboard.io-shield.unlabelled');
  assert.deepEqual([...unlabelled.value.unlabelledMm], [3.81, 11.30]);
  assert.equal(unlabelled.constraint, false);
  const standoff = getMechanical('motherboard.standoff');
  assert.equal(standoff.class, 'B');
  assert.equal(standoff.value.minHeightMm, 6.5);
  assert.deepEqual([...standoff.value.squareMm], [10, 10]);
  assert.equal(standoff.value.protrusionMm, 2.49);
  assert.equal(standoff.value.keepoutDiameterMm, 10.16);
  assert.equal(standoff.value.holeDiameterMm, 3.96);
  assert.deepEqual([...standoff.value.threads], ['#6-32', 'M3']);
  assert.deepEqual(getMechanical('psu.atx').value,
    { widthMm: 150, heightMm: 86, depthMm: 140 });
  assert.deepEqual(getMechanical('psu.sfx').value,
    { widthMm: 125, heightMm: 63.5, depthMm: 100 });
  const sfxl = getMechanical('psu.sfx-l');
  assert.deepEqual([...sfxl.value.depthRangeMm], [125, 130]);
  assert.equal(sfxl.constraint, false, 'SFX-L no oficial no bloquea');
  assert.equal(getMechanical('psu.mounting-holes').value, null);
});

test('NS024 PCIe, almacenamiento, ventiladores y líquida', () => {
  assert.equal(getMechanical('pcie.slot-pitch').value.pitchMm, 20.32);
  assert.deepEqual(getMechanical('pcie.card.full').value,
    { lengthMm: 312, heightMm: 111.15 });
  assert.equal(getMechanical('pcie.card.full').constraint, false);
  assert.equal(getMechanical('pcie.contact-reference').value.contactReferenceMm, 1);
  assert.equal(getMechanical('pcie.contact-reference').constraint, false);
  assert.equal(getMechanical('pcie.bracket').value.heightMm, 120.02);
  assert.equal(getMechanical('pcie.bracket').constraint, false);
  const ssd = getMechanical('ssd.2.5').value;
  assert.equal(ssd.widthMm, 69.85);
  assert.equal(ssd.maxWidthMm, 70.10);
  assert.deepEqual([...ssd.lengthVariantsMm], [100.45, 100.50]);
  assert.deepEqual([...ssd.heightVariantsMm], [5, 7, 9.5, 12.7, 15, 19.05]);
  assert.equal(ssd.thread, 'M3');
  assert.equal(ssd.holeSpacingMm, 61.72);
  assert.deepEqual([...ssd.holeOffsetsMm], [14, 90.6]);
  assert.equal(getMechanical('hdd.3.5.thread').value.thread, '#6-32');
  assert.equal(getMechanical('m2.screw').value.thread, 'M2x0.4');
  assert.equal(getMechanical('fan.140').value.holePitchMm, 124.5);
  for (const id of ['fan.80', 'fan.92', 'radiator.fan-gap'])
    assert.equal(getMechanical(id).value, null, id);
  assert.deepEqual(getMechanical('pump.d5').value,
    { widthMm: 65, depthMm: 65, heightMm: 57, topIncluded: false });
  const ddc = getMechanical('pump.ddc').value;
  assert.deepEqual([ddc.widthMm, ddc.depthMm, ddc.heightMm], [62, 62, 38]);
  assert.deepEqual([...ddc.withTopRangeMm.min], [90, 62, 38]);
  assert.deepEqual([...ddc.withTopRangeMm.max], [91, 70, 40]);
  const res = getMechanical('reservoir.diameters');
  assert.deepEqual([...res.value.marketDiametersMm], [50, 60, 65]);
  assert.equal(res.constraint, false);
  const g14 = getMechanical('fitting.g14.thread').value;
  assert.equal(g14.standard, 'ISO 228 (G)');
  assert.equal(g14.threadsPerInch, 19);
  assert.equal(g14.majorDiameterMm, 13.157);
  assert.equal(g14.minorDiameterMm, 11.445);
  assert.equal(g14.drillMm, 11.8);
  assert.equal(g14.seal, 'o-ring');
  assert.equal(g14.modelHelix, false, 'sella el O-ring: no modelar hélice');
  // Dato ABS-016 transcrito tal cual y marcado probable error: jamás
  // constraint ni base para modelar la rosca.
  const pitch = getMechanical('fitting.g14.pitch-abs016');
  assert.equal(pitch.value.pitchMm, 12.301);
  assert.equal(pitch.classification, 'pendiente');
  assert.equal(pitch.constraint, false);
  assert.match(pitch.exceptions.join(' '), /[Pp]robable error/);
  assert.deepEqual(getMechanical('tube.flexible.sizes').value.innerOuterPairsMm
    .map(p => [...p]), [[8, 10], [10, 13], [10, 16], [13, 19]]);
  assert.deepEqual([...getMechanical('tube.rigid.sizes').value.outerDiametersMm],
    [12, 14, 16]);
  const bend = getMechanical('tube.bend-radius');
  assert.deepEqual([...bend.value.generalEstimateFactorRange], [2, 3]);
  assert.equal(bend.value.rigidMinFactor, 3);
  assert.equal(bend.value.softMinFactor, null);
  assert.equal(bend.constraint, false);
});

test('NS024 standards_mm.json es blenderStandardsMm() exacto', () => {
  assert.deepEqual(json, blenderStandardsMm());
  assert.equal(json.version, MECHANICAL_REGISTRY_VERSION);
  assert.equal(json.unit, 'mm');
  assert.equal(json.entries.length, entries.length);
  const kinds = new Set(json.empties.map(e => e.kind));
  for (const kind of EMPTY_KINDS) assert.ok(kinds.has(kind), kind);
  for (const empty of json.empties) {
    assert.ok(getMechanical(empty.entryId), empty.name);
    assert.match(empty.name, /^EMPTY_(hole|slot|io|mount|socket|port_g14)_/);
    assert.ok('keepout' in empty, empty.name);
    if (empty.critical) assert.ok(empty.toleranceBudgetMm <= 1, empty.name);
  }
  const g14 = json.empties.find(e => e.entryId === 'fitting.g14.thread');
  assert.equal(g14.kind, 'port_g14');
  assert.equal(g14.keepout.type, 'g14-port');
});

test('NS024 validador rechaza estimaciones como constraint y duplicados', () => {
  const base = entries.map(e => ({ ...e }));
  const badConstraint = base.map(e => e.id === 'fan.80'
    ? { ...e, constraint: true } : e);
  assert.ok(validateMechanicalRegistry(badConstraint)
    .some(m => m.includes('fan.80')));
  const dup = [...base, { ...base[0] }];
  assert.ok(validateMechanicalRegistry(dup).some(m => m.includes('duplicado')));
  const badClass = base.map(e => e.id === 'fan.120'
    ? { ...e, classification: 'fabricante' } : e);
  assert.ok(validateMechanicalRegistry(badClass)
    .some(m => m.includes('fan.120')));
  const badTolerance = base.map(e => e.id === 'fan.120'
    ? { ...e, toleranceMm: 2 } : e);
  assert.ok(validateMechanicalRegistry(badTolerance)
    .some(m => m.includes('fan.120')));
});
