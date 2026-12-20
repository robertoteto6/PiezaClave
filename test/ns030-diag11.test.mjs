// NS030 diag11: ventiladores marrón/crema propios, diff por fanStyle,
// advertencias dimensionales legibles y persistencia local.
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.document ??= { createElement: () => ({ width: 0, height: 0,
  getContext: () => new Proxy({}, { get: (t, k) =>
    k === 'createLinearGradient' ? () => ({ addColorStop() {} }) : () => {} }) }) };
const { selectionToModel, layoutFor, planCables, diffModels, fanPlacements } =
  await import('../public/builder3d/adapter.js');
const { experimentalCatalog, DEFAULT_SELECTION, STUDIO_TEMPLATES } =
  await import('../public/builder3d/studio/catalog.js');
const { fan } = await import('../public/builder3d/components.js');
const { saveLocal, loadLocal } = await import('../public/builder3d/studio/state.js');
const getPart = id => experimentalCatalog.getPart(id);

test('diag11 catálogo: perfil marrón/crema seleccionable y honesto', () => {
  const part = getPart('ventiladores-noctua');
  assert.equal(part.type, 'fans');
  assert.match(part.model, /marrón\/crema \(ilustrativo\)/);
  assert.match(part.spec?.note ?? part.note ?? JSON.stringify(part), /no es el modelo oficial/);
  const m = selectionToModel({ ...DEFAULT_SELECTION, fans: 'ventiladores-noctua' }, getPart);
  assert.equal(m.fanStyle, 'ventiladores-noctua');
});

test('diag11 diffModels: cambiar solo ventiladores reconstruye caja y AIO', () => {
  const a = selectionToModel({ ...DEFAULT_SELECTION, fans: 'ventiladores-auto' }, getPart);
  const b = selectionToModel({ ...DEFAULT_SELECTION, fans: 'ventiladores-noctua' }, getPart);
  assert.deepEqual(diffModels(a, b).sort(), ['case', 'cooler']);
  assert.deepEqual(diffModels(b, b), []);
});

test('diag11 placements: marco/fondo/anclaje coherentes en caja y AIO', () => {
  const sel = { ...STUDIO_TEMPLATES.premium.selection, fans: 'ventiladores-noctua' };
  const m = selectionToModel(sel, getPart), L = layoutFor(m);
  const fans = fanPlacements(m, L).filter(f => f.framed);
  assert.ok(fans.length >= 4, `framed ${fans.length}`);
  for (const f of fans) {
    assert.ok(f.depthMm >= 15 && f.depthMm <= 30, `${f.id} fondo ${f.depthMm}`);
    const frame = f.axis === 'x' ? f.sizeMm[2] : f.sizeMm[0];
    assert.ok(frame >= 90 && frame <= 145, `${f.id} marco ${frame}`);
    assert.ok(f.minMm.every((v, k) => v < f.centerMm[k] && f.centerMm[k] < f.maxMm[k]));
  }
});

test('diag11 geometría propia: rotor único y paleta crema/marrón sin halo cian', () => {
  const f = fan(54, undefined, undefined, 'alta',
    { framed: true, depthMm: 25, frameMm: 120, bladeColor: 0x8a6a4a, palette: 'brown-cream' });
  let rotors = 0; const colors = new Set();
  f.traverse(o => { if (o.name === 'rotor') rotors++;
    for (const m of Array.isArray(o.material) ? o.material : [o.material])
      if (m?.color) colors.add(m.color.getHexString()); });
  assert.equal(rotors, 1);
  for (const c of ['d9c9a3', '8a6a4a', '6b4a2f']) assert.ok(colors.has(c), c);
});

test('diag11 incompatibilidad dimensional: detalle legible para el usuario', () => {
  // Core (mATX) + placa ATX de la plantilla premium: board-form.
  const sel = { ...STUDIO_TEMPLATES.premium.selection, case: 'ejemplo-caja-core-glb' };
  const m = selectionToModel(sel, getPart), L = layoutFor(m);
  const plan = planCables(m, L);
  assert.ok(plan.omitted.length > 0);
  for (const o of plan.omitted) {
    assert.match(o.reason, /^dimension:/);
    assert.ok(o.detail && o.detail.length > 15, `${o.id} sin detalle`);
    assert.doesNotMatch(o.detail, /dimension:|board-form/);
  }
});

test('diag11 persistencia: saveLocal/loadLocal conserva ventiladores', () => {
  const store = new Map();
  const storage = { getItem: k => store.get(k) ?? null,
    setItem: (k, v) => store.set(k, v), removeItem: k => store.delete(k) };
  const state = { selection: { ...DEFAULT_SELECTION, fans: 'ventiladores-noctua' },
    prefs: {}, template: 'personalizado' };
  saveLocal(storage, state);
  const loaded = loadLocal(storage, experimentalCatalog);
  assert.equal(loaded.selection.fans, 'ventiladores-noctua');
});
