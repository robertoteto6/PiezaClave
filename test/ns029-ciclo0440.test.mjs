// NS029 ciclo 04:40 (18/12/2026): regresiones P0/P1 auditoria visual.
// P0 Core trasera, P1 Max hueco trasero, P1 Vista cristal frontal,
// P1 extremos sueltos fan-rear/cooler-fan y diagonal EPS Vista.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { experimentalCatalog } from '../public/builder3d/studio/catalog.js';
import { selectionToModel, layoutFor, planCables, validateBuildDimensions,
  boardHeaders, fanPlacements } from '../public/builder3d/adapter.js';
import { checkMechanical } from '../public/builder3d/studio/mechanical-checks.js';

const getPart = id => experimentalCatalog.getPart(id);
const BUILDS = {
  nano: { cpu:'ejemplo-cpu-am5-glb', gpu:'ejemplo-gpu-249-glb', board:'ejemplo-placa-itx-glb', ram:'ejemplo-ram-2-glb', ssd:'ejemplo-ssd-2280-glb', psu:'ejemplo-fuente-sfx-glb', case:'ejemplo-caja-nano-glb', cooler:'ejemplo-bajo-glb', fans:'ventiladores-auto' },
  core: { cpu:'ejemplo-cpu', gpu:'ejemplo-gpu-249-glb', board:'ejemplo-placa', ram:'ejemplo-ram-2-glb', ssd:'ejemplo-ssd-2280-glb', psu:'ejemplo-fuente-150-glb', case:'ejemplo-caja-core-glb', cooler:'ejemplo-torre-glb', fans:'ventiladores-auto' },
  air: { cpu:'ejemplo-cpu', gpu:'ejemplo-gpu-316-pro-glb', board:'ejemplo-placa-atx-pro-glb', ram:'ejemplo-ram-pro017-glb', ssd:'ejemplo-ssd-2280-glb', psu:'ejemplo-fuente-150-glb', case:'ejemplo-caja-air-glb', cooler:'ejemplo-torre-pro-glb', fans:'ventiladores-rgb' },
  vista: { cpu:'ejemplo-cpu', gpu:'ejemplo-gpu-330-glb', board:'ejemplo-placa-atx-glb', ram:'ejemplo-ram-4-glb', ssd:'ejemplo-ssd-2280-glb', psu:'ejemplo-fuente-150-glb', case:'ejemplo-caja-vista-glb', cooler:'ejemplo-aio360-glb', fans:'ventiladores-rgb' },
  max: { cpu:'ejemplo-cpu', gpu:'ejemplo-gpu-316-pro-glb', board:'ejemplo-placa-atx-pro-glb', ram:'ejemplo-ram-4-glb', ssd:'ejemplo-ssd-2280-glb', psu:'ejemplo-fuente-150-glb', case:'ejemplo-caja-max-glb', cooler:'ejemplo-aio360-pro-glb', fans:'ventiladores-rgb' },
};
const build = sel => {
  const model = selectionToModel(sel, getPart);
  return { model, layout: layoutFor(model) };
};

test('P0: fondo de torre que cruza el panel trasero = incompatible', () => {
  const { model, layout } = build(BUILDS.core);
  // Torre real 126x158x88: semifondo 44, socket a 88 del panel.
  assert.equal(model.parts.cooler.dims.depthMm, 88);
  assert.equal(validateBuildDimensions(model, layout).ok, true);
  const deep = structuredClone(model);
  deep.parts.cooler.dims.depthMm = 200; // semifondo 100 > 88
  const v = validateBuildDimensions(deep, layout);
  assert.equal(v.ok, false);
  assert.ok(v.issues.some(i => i.kind === 'cooler-rear-envelope'));
  // Motor mecanico ABS018: compatible/incompatible/desconocido.
  const mech = extra => checkMechanical({ cooler: extra })
    .checks.find(c => c.id === 'disipador-fondo').status;
  assert.equal(mech({ depthMm: 88, socketToRearMm: 88 }), 'compatible');
  assert.equal(mech({ depthMm: 200, socketToRearMm: 88 }), 'incompatible');
  assert.equal(mech({ depthMm: 88 }), 'desconocido');
  assert.equal(mech({}), 'desconocido');
});

test('P0: bloque E/S procedural no cruza el panel trasero', () => {
  const src = readFileSync(new URL('../public/builder3d/components.js', import.meta.url), 'utf8');
  // Cara trasera del bloque en z0-4 (centro z0+17, fondo 42).
  assert.match(src, /Math\.min\(164, h - 56\), 42\], \[x - 10, y0 \+ h - 84, z0 \+ 17\]/);
  assert.doesNotMatch(src, /y0 \+ h - 84, z0 \+ 10\], M\.silver/);
});

test('P1 Max/Vista: placa de cierre trasera y velo frontal tenue', () => {
  const src = readFileSync(new URL('../public/builder3d/models.js', import.meta.url), 'utf8');
  assert.match(src, /Placa de montaje trasera/);
  assert.match(src, /opacity: \.1, \/\/ NS029 04:40/);
  assert.doesNotMatch(src, /opacity: \.86, \/\/ ciclo48: velo frontal/);
});

test('P1: fan-rear asienta en SYS_FAN sin salir de la placa', () => {
  for (const [name, sel] of Object.entries(BUILDS)) {
    const { model, layout } = build(sel);
    const plan = planCables(model, layout, { mode: 'standard' });
    assert.deepEqual(plan.omitted, [], name);
    const route = plan.routes.find(r => r.id === 'fan-rear');
    const head = boardHeaders(model, layout).sysFanTop;
    const end = route.pointsMm.at(-1);
    const boardFront = layout.boardRearZMmm + model.parts.board.dims.widthMm;
    assert.ok(end[2] <= boardFront + 3, `${name}: fin z=${end[2]} > borde ${boardFront}`);
    assert.ok(Math.hypot(end[0] - head[0], end[1] - head[1]) <= 14,
      `${name}: fin lejos de la cabecera`);
  }
});

test('P1: cooler-fan nace en el marco y asienta en CPU_FAN', () => {
  for (const name of ['nano', 'core', 'air']) {
    const { model, layout } = build(BUILDS[name]);
    const plan = planCables(model, layout, { mode: 'standard' });
    assert.deepEqual(plan.omitted, [], name);
    const route = plan.routes.find(r => r.id === 'cooler-fan');
    const fan = fanPlacements(model, layout).find(f => f.id.startsWith('cooler-'));
    const start = route.pointsMm[0];
    const dFrame = Math.hypot(
      Math.max(fan.minMm[0] - start[0], 0, start[0] - fan.maxMm[0]),
      Math.max(fan.minMm[1] - start[1], 0, start[1] - fan.maxMm[1]),
      Math.max(fan.minMm[2] - start[2], 0, start[2] - fan.maxMm[2]));
    assert.ok(dFrame <= 14, `${name}: nacimiento a ${dFrame.toFixed(1)} mm del marco`);
    const head = boardHeaders(model, layout).cpuFan;
    const end = route.pointsMm.at(-1);
    assert.ok(Math.hypot(end[0] - head[0], end[1] - head[1], end[2] - head[2]) <= 14,
      `${name}: fin lejos de CPU_FAN`);
  }
});

test('P1 Vista: EPS sube vertical por el canal, sin diagonal flotante', () => {
  const { model, layout } = build(BUILDS.vista);
  const plan = planCables(model, layout, { mode: 'standard' });
  assert.deepEqual(plan.omitted, []);
  const eps = plan.routes.find(r => r.id === 'eps');
  const boardTop = layout.boardBottomMm + model.parts.board.dims.heightMm;
  // Existe tramo de subida con x/z casi constantes hasta el borde superior.
  // Puntos densificados (~16 mm): se agrega la subida casi vertical.
  let riseMm = 0;
  for (let i = 1; i < eps.pointsMm.length; i++) {
    const p = eps.pointsMm[i], q = eps.pointsMm[i - 1];
    if (Math.abs(p[0] - q[0]) < 3 && Math.abs(p[2] - q[2]) < 3 && p[1] > q[1])
      riseMm += p[1] - q[1];
  }
  const rise = riseMm > 40 &&
    Math.max(...eps.pointsMm.map(p => p[1])) >= boardTop;
  assert.ok(rise, 'sin subida vertical del EPS en Vista');
});

test('P0 AIO superior: dos tubos continuos bomba-radiador, sin omision', () => {
  // Captura Gabriel: radiador superior sin tubos. Causa: la curva
  // cruzaba la envolvente del ventilador trasero (y la de los
  // ventiladores del radiador) y planCables omitia el grupo hose.
  const sel = { ...BUILDS.air, case: 'ejemplo-caja-glb', cooler: 'ejemplo-aio360-glb' };
  const { model, layout } = build(sel);
  for (const mode of ['standard', 'premium']) {
    const plan = planCables(model, layout, { mode });
    assert.ok(!plan.omitted.some(o => o.id === 'hose'), mode + ' hose omitido');
    const hoses = plan.routes.filter(r => r.id.startsWith('hose-'));
    assert.equal(hoses.length, 2, mode);
    for (const h of hoses) {
      assert.equal(h.fittings.length, 2);
      assert.deepEqual(h.pointsMm[0], h.fittings[0]);
      assert.deepEqual(h.pointsMm.at(-1), h.fittings[1]);
      assert.ok(h.radiusMm >= 4.5 && h.radiusMm <= 6, 'diametro tubo ilustrativo');
    }
  }
  // Todos los bancos AIO disponibles: si hay montaje, hay 2 tubos.
  for (const c of ['ejemplo-caja-air-glb','ejemplo-caja-vista-glb','ejemplo-caja-max-glb','ejemplo-caja-glb'])
    for (const co of ['ejemplo-aio240-glb','ejemplo-aio360-glb','ejemplo-aio280']) {
      const b = build({ ...BUILDS.air, case: c, cooler: co });
      const plan = planCables(b.model, b.layout, { mode: 'premium' });
      const mounted = !plan.omitted.some(o => o.reason === 'dimension:radiator-mount');
      if (mounted) assert.equal(plan.routes.filter(r => r.id.startsWith('hose-')).length, 2, c + '/' + co);
    }
});
