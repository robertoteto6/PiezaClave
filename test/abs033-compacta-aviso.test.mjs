import test from 'node:test';
import assert from 'node:assert/strict';
import { experimentalCatalog,DEFAULT_SELECTION } from '../public/builder3d/studio/catalog.js';
import { selectionToModel,layoutFor,planCables,cableCandidates,cableObstacles } from '../public/builder3d/adapter.js';

// El candidato de ABS-033 que bajaba el cable parecía pasar la prueba de
// rutas, pero el enchufe del header intersecaba el sólido GPU. Mientras
// estos anclajes permanezcan así no hay que ocultar la advertencia.
test('compacta conserva aviso cuando los conectores se solapan con GPU', () => {
  const get=id=>experimentalCatalog.getPart(id);
  for(const cooler of experimentalCatalog.listCategory('cooler')) {
    const model=selectionToModel({...DEFAULT_SELECTION,case:'ejemplo-caja-compacta',
      board:'ejemplo-placa-matx-glb',cooler:cooler.id},get);
    const layout=layoutFor(model),gpu=cableObstacles(model,layout).find(s=>s.id==='gpu-body');
    const plan=planCables(model,layout,{mode:'premium'});
    const candidates=cableCandidates(model,layout,'premium');
    const intersects=(c,b)=>c.posMm.every((v,k)=>v+c.sizeMm[k]/2>b.minMm[k] && v-c.sizeMm[k]/2<b.maxMm[k]);
    const audio=candidates.find(r=>r.id==='front-audio');
    assert.ok(intersects(audio.connectors.at(-1),gpu),cooler.id);
    assert.ok(plan.omitted.some(r=>r.id==='front-audio' && r.reason==='gpu-body'),cooler.id);
    const usb=candidates.find(r=>r.id==='aio-control-usb');
    if(usb && plan.omitted.some(r=>r.id==='aio-control-usb' && r.reason==='gpu-body'))
      assert.ok(intersects(usb.connectors.at(-1),gpu),cooler.id);
  }
});
