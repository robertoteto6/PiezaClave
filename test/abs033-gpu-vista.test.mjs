import test from 'node:test';
import assert from 'node:assert/strict';
import { experimentalCatalog, DEFAULT_SELECTION } from '../public/builder3d/studio/catalog.js';
import { selectionToModel, layoutFor, planCables, cableCandidates } from '../public/builder3d/adapter.js';

// La variante aceptada antes atravesaba el mazo ATX; evidencia y
// rectificación documentadas en ABS033-VISTA-GPU.md.
test('Vista GPU330 conserva aviso mientras alimentación y ATX no estén separados', () => {
  const selection={...DEFAULT_SELECTION,case:'ejemplo-caja-vista-glb',gpu:'ejemplo-gpu-330-glb',
    cooler:'ejemplo-aio360-glb',board:'ejemplo-placa-atx-glb',ram:'ejemplo-ram-4-glb',
    psu:'ejemplo-fuente-150-glb'};
  const model=selectionToModel(selection,id=>experimentalCatalog.getPart(id));
  const layout=layoutFor(model);
  for(const mode of ['standard','premium']) {
    const plan=planCables(model,layout,{mode}), routes=cableCandidates(model,layout,mode);
    const gpu=routes.find(r=>r.id==='gpu-power-0-0'),atx=routes.find(r=>r.id==='atx24-0');
    assert.ok(gpu && atx);
    let distance=Infinity;
    for(const a of gpu.pointsMm) for(const b of atx.pointsMm)
      distance=Math.min(distance,Math.hypot(...a.map((v,k)=>v-b[k])));
    assert.ok(distance < gpu.radiusMm + atx.radiusMm,`intersección observada: ${distance}`);
    assert.ok(plan.omitted.some(r=>r.id==='gpu-power-0' && r.reason==='gpu-body'),JSON.stringify(plan.omitted));
  }
});
