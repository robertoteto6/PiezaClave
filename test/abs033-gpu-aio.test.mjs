import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeSelectorProduct} from '../public/builder3d/studio/catalog-selector.js';
import {centralProductToPart,createOverlayCatalog} from '../public/builder3d/studio/catalog-representation.js';
import {experimentalCatalog,DEFAULT_SELECTION} from '../public/builder3d/studio/catalog.js';
import {selectionToModel,layoutFor,planCables,validateCableRoutes,fanPlacements,cablePathsTouch} from '../public/builder3d/adapter.js';

test('GPU AERO con medidas oficiales modeladas evita el ventilador AIO frontal', async () => {
  const ids={cpu:'ryzen-9800x3d',gpu:'gigabyte-5070-aero-oc',board:'gigabyte-b850-aorus-elite-wifi7-r1x',
    ram:'corsair-vengeance-rgb-32-6000-cl30',ssd:'samsung-990-pro-2tb-heatsink',
    psu:'corsair-rm850e-2025',case:'corsair-4000d-airflow-black',cooler:'arctic-liquid-freezer-iii-360-black'};
  const catalog=createOverlayCatalog(experimentalCatalog);
  for(const [type,id] of Object.entries(ids)) {
    const raw=(await import(`../public/real-${type}-data.js`)).default.find(p=>p.id===id);
    assert.ok(raw,id); catalog.register(centralProductToPart(normalizeSelectorProduct(raw)));
  }
  const model=selectionToModel({...DEFAULT_SELECTION,...ids},id=>catalog.getPart(id));
  // Inyección de prueba; el catálogo comercial permanece intacto.
  model.parts.gpu.dims={lengthMm:324,heightMm:130,thicknessMm:56};
  const layout=layoutFor(model), fan=fanPlacements(model,layout).find(f=>f.id==='aio-front-2');
  assert.ok(fan);
  for(const mode of ['standard','premium']) {
    const plan=planCables(model,layout,{mode}), routes=plan.routes.filter(r=>r.id.startsWith('gpu-power'));
    assert.ok(routes.length,JSON.stringify(plan.omitted));
    assert.ok(!plan.omitted.some(r=>r.id.startsWith('gpu-power')),JSON.stringify(plan.omitted));
    assert.deepEqual(validateCableRoutes(model,layout,plan.routes).filter(i=>i.route.startsWith('gpu-power')),[]);
    for (const g of routes) for (const r of plan.routes.filter(r=>!r.id.startsWith('gpu-power')))
      assert.equal(cablePathsTouch(g,r),false,`${g.id} cruza ${r.id}`);
    const terminal=routes.flatMap(r=>r.connectors).find(c=>c.kind==='16-pin');
    assert.ok(terminal);
    assert.ok(terminal.posMm.some((v,k)=>v+terminal.sizeMm[k]/2<fan.minMm[k] || v-terminal.sizeMm[k]/2>fan.maxMm[k]),'terminal y ventilador no deben solaparse');
  }
});
