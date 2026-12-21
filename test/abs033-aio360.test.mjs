import test from 'node:test';
import assert from 'node:assert/strict';
import { experimentalCatalog } from '../public/builder3d/studio/catalog.js';
import { partToParams, layoutFor, planCables, validateCableRoutes, hosePortsFor, cablePathsTouch } from '../public/builder3d/adapter.js';

test('AIO360 frontal Air mantiene mangueras sin colisiones ni curvaturas inferiores al mínimo', () => {
  const ids={cpu:'ejemplo-cpu',ssd:'ejemplo-ssd-2280-glb',case:'ejemplo-caja-air-glb',
    board:'ejemplo-placa-atx-glb',gpu:'ejemplo-gpu-330-glb',ram:'ejemplo-ram-4-glb',
    psu:'ejemplo-fuente-150-glb',cooler:'ejemplo-aio360-glb'};
  const parts=Object.fromEntries(Object.entries(ids).map(([k,id])=>
    [k,partToParams(structuredClone(experimentalCatalog.getPart(id)))]));
  const model={parts}, layout=layoutFor(model), ports=hosePortsFor(model,layout);
  for(const mode of ['standard','premium']) {
    const plan=planCables(model,layout,{mode}), hoses=plan.routes.filter(r=>r.id.startsWith('hose-'));
    assert.equal(hoses.length,2,JSON.stringify(plan.omitted));
    assert.deepEqual(validateCableRoutes(model,layout,plan.routes).filter(i=>i.route.startsWith('hose-')),[]);
    for(const [i,hose] of hoses.entries()) {
      assert.deepEqual(hose.pointsMm[0],ports.pump[i]);
      assert.deepEqual(hose.pointsMm.at(-1),ports.radiator[i]);
    }
  }
});

test('AIO360 superior Max mantiene ambas mangueras sin colisiones ni curvaturas inferiores al mínimo', () => {
  const ids={cpu:'ejemplo-cpu',ssd:'ejemplo-ssd-2280-glb',case:'ejemplo-caja-max-glb',
    board:'ejemplo-placa-atx-glb',gpu:'ejemplo-gpu-330-glb',ram:'ejemplo-ram-4-glb',
    psu:'ejemplo-fuente-150-glb',cooler:'ejemplo-aio360-glb'};
  const model={parts:Object.fromEntries(Object.entries(ids).map(([k,id])=>
    [k,partToParams(structuredClone(experimentalCatalog.getPart(id)))]))};
  const layout=layoutFor(model),ports=hosePortsFor(model,layout);
  assert.equal(ports.mount,'top');
  for(const mode of ['standard','premium']) {
    const plan=planCables(model,layout,{mode}),hoses=plan.routes.filter(r=>r.id.startsWith('hose-'));
    assert.equal(hoses.length,2,JSON.stringify(plan.omitted));
    assert.deepEqual(validateCableRoutes(model,layout,plan.routes).filter(i=>i.route.startsWith('hose-')),[]);
    for(const [i,hose] of hoses.entries()) {
      assert.deepEqual(hose.pointsMm[0],ports.pump[i]);
      assert.deepEqual(hose.pointsMm.at(-1),ports.radiator[i]);
    }
  }
});

test('AIO superior con racores traseros conserva las conexiones y evita cruces', () => {
  const ids = { cpu: 'ejemplo-cpu', ssd: 'ejemplo-ssd-2280-glb', case: 'ejemplo-caja-vista-glb',
    board: 'ejemplo-placa-atx-glb', gpu: 'ejemplo-gpu-330-glb', ram: 'ejemplo-ram-4-glb',
    psu: 'ejemplo-fuente-150-glb', cooler: 'ejemplo-aio360-glb' };
  const model = { parts: Object.fromEntries(Object.entries(ids).map(([type, id]) =>
    [type, partToParams(structuredClone(experimentalCatalog.getPart(id)))])) };
  const layout = layoutFor(model), ports = hosePortsFor(model, layout);
  for (const mode of ['standard', 'premium']) {
    const { routes } = planCables(model, layout, { mode });
    const hoses = routes.filter(r => r.id.startsWith('hose-'));
    assert.equal(hoses.length, 2);
    assert.deepEqual(validateCableRoutes(model, layout, hoses), []);
    for (const [i, hose] of hoses.entries()) {
      assert.deepEqual(hose.pointsMm[0], ports.pump[i]);
      assert.deepEqual(hose.pointsMm.at(-1), ports.radiator[i]);
      for (const other of routes.filter(r => r !== hose))
        assert.equal(cablePathsTouch(hose, other), false, `${hose.id} × ${other.id}`);
    }
  }
});
