// NS029 · Regresión del defecto de captura (cable flotante sobre CPU).
// Ejecutar: node --test tests/cable-defecto.test.mjs
// Sin navegador: analiza rutas/constantes de adapter.js + catálogo.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { experimentalCatalog, DEFAULT_SELECTION, STUDIO_TEMPLATES }
  from '../public/builder3d/studio/catalog.js';
import { selectionToModel, layoutFor, planCables, validateCableRoutes }
  from '../public/builder3d/adapter.js';

const getPart = id => experimentalCatalog.getPart(id);
const build = selection => {
  const model = selectionToModel(selection, getPart);
  return { model, layout: layoutFor(model) };
};
const arcOf = points => {
  const arc = [0];
  for (let i = 1; i < points.length; i++)
    arc.push(arc[i - 1] + Math.hypot(...points[i].map((v, k) => v - points[i - 1][k])));
  return arc;
};
// Arco de cada apoyo sobre la polilínea real de la ruta.
const supportArcs = route => {
  const arc = arcOf(route.pointsMm);
  return (route.supports ?? []).map(sup => {
    let best = 0, bd = Infinity;
    route.pointsMm.forEach((q, i) => {
      const d = Math.hypot(...q.map((v, k) => v - sup.posMm[k]));
      if (d < bd) { bd = d; best = i; }
    });
    return { ...sup, arc: arc[best], dist: bd };
  }).sort((a, b) => a.arc - b.arc);
};
const minAxisDist = (a, b) => Math.min(...a.pointsMm.flatMap(p =>
  b.pointsMm.map(q => Math.hypot(...p.map((v, k) => v - q[k])))));

test('captura: EPS y fan-rear no se interpenetran ni flotan sin clips', () => {
  const { model, layout } = build(DEFAULT_SELECTION);
  const boardTop = layout.boardBottomMm + model.parts.board.dims.heightMm;
  for (const mode of ['standard', 'premium']) {
    const plan = planCables(model, layout, { mode });
    assert.deepEqual(plan.omitted, [], mode);
    assert.deepEqual(validateCableRoutes(model, layout, plan.routes), [], mode);
    const eps = plan.routes.find(r => r.id === 'eps');
    const rear = plan.routes.find(r => r.id === 'fan-rear');
    assert.ok(eps && rear, mode);
    // Antes: misma y (boardTop+24), 4 mm en x, radios 3,6+2.
    assert.ok(minAxisDist(eps, rear) > eps.radiusMm + rear.radiusMm,
      `${mode}: ejes a ${minAxisDist(eps, rear).toFixed(1)} mm`);
    assert.equal(Math.round(Math.max(...eps.pointsMm.map(p => p[1]))), boardTop + 18);
    assert.equal(Math.round(Math.max(...rear.pointsMm.map(p => p[1]))), boardTop + 24);
    // Recorrido superior apoyado: ningún vano entre clips sobre la
    // placa supera 90 mm (antes fan-rear: >200 mm entre extremos).
    for (const route of [eps, rear]) {
      const top = supportArcs(route).filter(s => s.posMm[1] > boardTop);
      assert.ok(top.length >= 4, `${mode} ${route.id}: ${top.length} clips superiores`);
      for (let i = 1; i < top.length; i++)
        assert.ok(top[i].arc - top[i - 1].arc <= 90,
          `${mode} ${route.id}: vano ${Math.round(top[i].arc - top[i - 1].arc)} mm`);
      for (const sup of top) assert.ok(sup.dist < 1, `${route.id} apoyo fuera de ruta`);
    }
  }
});

test('sin fijaciones duplicadas concéntricas en ninguna ruta', () => {
  const selections = [DEFAULT_SELECTION,
    ...Object.values(STUDIO_TEMPLATES).filter(t => t.selection).map(t => t.selection)];
  for (const selection of selections) {
    const { model, layout } = build(selection);
    for (const mode of ['standard', 'premium']) {
      for (const route of planCables(model, layout, { mode }).routes) {
        const sup = (route.supports ?? []).filter(s => s.kind !== 'comb');
        for (let i = 0; i < sup.length; i++)
          for (let j = i + 1; j < sup.length; j++)
            assert.ok(Math.hypot(...sup[i].posMm.map((v, k) => v - sup[j].posMm[k])) >= 9,
              `${mode} ${route.id}: ${sup[i].kind}+${sup[j].kind} duplicadas`);
      }
    }
  }
});

test('montajes extremos compatibles: sin omisiones nuevas del par superior', () => {
  const base = { cpu: 'ejemplo-cpu', gpu: 'ejemplo-gpu-316-pro-glb',
    board: 'ejemplo-placa-atx-pro-glb', ram: 'ejemplo-ram-pro017-glb',
    ssd: 'ejemplo-ssd-2280-glb', psu: 'ejemplo-fuente-150-glb',
    case: 'ejemplo-caja-air-glb', cooler: 'ejemplo-torre-pro-glb',
    fans: 'ventiladores-rgb' };
  const builds = [];
  for (const c of ['ejemplo-caja-air-glb', 'ejemplo-caja-vista-glb',
    'ejemplo-caja-line-glb', 'ejemplo-caja-max-glb', 'ejemplo-caja-glb'])
    for (const co of ['ejemplo-torre-pro-glb', 'ejemplo-bajo-glb',
      'ejemplo-aio240-glb', 'ejemplo-aio360-glb'])
      builds.push([`${c}/${co}`, { ...base, case: c, cooler: co }]);
  builds.push(['core-matx', { ...base, case: 'ejemplo-caja-core-glb',
    board: 'ejemplo-placa', cooler: 'ejemplo-torre-glb', gpu: 'ejemplo-gpu-249-glb' }]);
  builds.push(['nano-itx-bajo-sfx', { ...base, case: 'ejemplo-caja-nano-glb',
    board: 'ejemplo-placa-itx-glb', cooler: 'ejemplo-bajo-glb',
    gpu: 'ejemplo-gpu-228-glb', psu: 'ejemplo-fuente-sfx-glb', ram: 'ejemplo-ram-1' }]);
  builds.push(['vista-330-aio360', { ...base, case: 'ejemplo-caja-vista-glb',
    gpu: 'ejemplo-gpu-330-glb', cooler: 'ejemplo-aio360-glb', ram: 'ejemplo-ram-4-glb' }]);
  builds.push(['procedural', { ...base, case: 'ejemplo-caja',
    board: 'ejemplo-placa-atx', cooler: 'ejemplo-torre', gpu: 'ejemplo-gpu-249',
    psu: 'ejemplo-fuente', ram: 'ejemplo-ram-2', ssd: 'ejemplo-ssd' }]);

  // Omisiones/issues preexistentes conocidas (auditoría NS029): el
  // arreglo del cable superior no debe añadir ninguna otra.
  const knownOmitted = /^(gpu-power-\d\|glass|fan-rear\|fan:case-rear|hose\|fan:case-rear|aio-(pump|control-usb)\|dimension:radiator-mount|cooler-fan\|dimension:cooler-height)$/;
  for (const [name, selection] of builds) {
    const { model, layout } = build(selection);
    for (const mode of ['standard', 'premium']) {
      const plan = planCables(model, layout, { mode });
      for (const omitted of plan.omitted)
        assert.match(`${omitted.id}|${omitted.reason}`, knownOmitted,
          `${name} ${mode}: omisión nueva ${omitted.id}|${omitted.reason}`);
      for (const issue of validateCableRoutes(model, layout, plan.routes))
        assert.ok(['aio-fans', 'hose-0', 'hose-1'].includes(issue.route) &&
          issue.kind === 'bend',
          `${name} ${mode}: issue nuevo ${issue.route}|${issue.kind}`);
      const eps = plan.routes.find(r => r.id === 'eps');
      const rear = plan.routes.find(r => r.id === 'fan-rear');
      if (eps && rear)
        assert.ok(minAxisDist(eps, rear) > eps.radiusMm + rear.radiusMm,
          `${name} ${mode}: EPS/fan-rear se interpenetran`);
    }
  }
});
