import test from 'node:test';
import assert from 'node:assert/strict';
import { experimentalCatalog, DEFAULT_SELECTION } from '../public/builder3d/studio/catalog.js';
import { selectionToModel, layoutFor, planCables, cableCandidates, cableObstacles } from '../public/builder3d/adapter.js';

// La prueba anterior exigía una ruta pese a que el volumen del conector
// atravesaba la GPU. Causa y cambio documentados en ABS033-AUDIO-CORE.md.
test('audio frontal premium avisa si el conector se solapa con GPU en Core', () => {
  const getPart = id => experimentalCatalog.getPart(id);
  for (const cooler of experimentalCatalog.listCategory('cooler')) {
    const model = selectionToModel({...DEFAULT_SELECTION, case:'ejemplo-caja-core-glb',
      board:'ejemplo-placa-matx-glb', cooler:cooler.id}, getPart);
    const layout = layoutFor(model), plan = planCables(model, layout, {mode:'premium'});
    const gpu = cableObstacles(model,layout).find(s=>s.id==='gpu-body');
    const audio = cableCandidates(model,layout,'premium').find(r=>r.id==='front-audio');
    const c=audio.connectors.at(-1);
    assert.ok(c.posMm.every((v,k)=>v+c.sizeMm[k]/2>gpu.minMm[k] && v-c.sizeMm[k]/2<gpu.maxMm[k]),cooler.id);
    assert.ok(plan.omitted.some(r=>r.id==='front-audio' && r.reason==='gpu-body'),cooler.id);
  }
});
