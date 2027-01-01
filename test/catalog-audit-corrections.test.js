import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {loadFullCatalog,realById,realChecks,gpuPowerEvidence} from '../public/real-catalog-core.js?v=3.49';

const fixes=JSON.parse(readFileSync(new URL('../docs/catalog-audit-corrections-2027-01-01.json',import.meta.url),'utf8'));

test('correcciones de auditoría llegan al catálogo diferido sin cambiar identidades',async ()=>{
  await loadFullCatalog({withImages:false});
  assert.equal(fixes.length,250);
  for(const entry of fixes){
    const part=realById.get(entry.id);
    assert.ok(part,entry.id);
    const object=entry.field.startsWith('spec.')?part.spec:part;
    const field=entry.field.replace(/^spec\./,'');
    assert.equal(new URL(entry.source).protocol,'https:',entry.id);
    if(entry.ean)assert.equal(part.ean,entry.ean,entry.id+' EAN');
    if(entry.change==='remove')assert.equal(Object.hasOwn(object,field),false,entry.id+' '+field);
    else assert.deepEqual(object[field],entry.after,entry.id+' '+field);
  }
  const full=await import('../public/real-catalog.js');
  assert.equal(full.realById,realById);
});

test('la RTX 4080 FE exige cable de 450 W o tres cables PCIe; la Antec 300 W no cumple',async ()=>{
  await loadFullCatalog({withImages:false});
  const gpu=realById.get('nvidia-rtx-4080-founders-edition').spec;
  const antec=realById.get('antec-csk750dc-ec-black').spec;
  assert.equal(antec.watts,750);
  assert.equal(gpuPowerEvidence(gpu.connector,antec,gpu),'mismatch');
  assert.match(realChecks({gpu:'nvidia-rtx-4080-founders-edition',psu:'antec-csk750dc-ec-black'}).issues.join(' '),/potencia del cable de 16 pines/);
  assert.equal(gpuPowerEvidence('16-pin',{connectors:['16-pin'],native16PinW:450},gpu),'ok');
  assert.equal(gpuPowerEvidence('16-pin',{connectors:['8-pin'],pcie8Count:3},gpu),'ok');
  assert.equal(gpuPowerEvidence('16-pin',{connectors:['8-pin'],pcie8Terminals:4},gpu),'unknown');
  assert.equal(gpuPowerEvidence('16-pin',{connectors:['16-pin'],native16PinW:300},gpu),'mismatch');
  assert.equal(gpuPowerEvidence('16-pin',{connectors:['16-pin']},gpu),'unknown');
  assert.equal(gpuPowerEvidence('2x8-pin',realById.get('sharkoon-rebel-p20-sfx-1000w-black').spec),'mismatch');
  assert.equal(gpuPowerEvidence('3x8-pin',realById.get('corsair-rm850e-2025-white').spec),'mismatch');
});

test('la Thermaltake CTE E550 TG no ofrece posiciones AIO inferiores reservadas a DIY',async ()=>{
  await loadFullCatalog({withImages:false});
  const spec=realById.get('thermaltake-cte-e550-tg-matcha-green').spec;
  assert.deepEqual(spec.radiatorMounts.top,[120,240]);
  assert.ok(spec.radiatorMounts.side.includes(280));
  assert.equal(Object.hasOwn(spec.radiatorMounts,'bottom'),false);
});

test('Lian Li RS no se declara compatible con LANCOOL 207 o 207 Digital',async ()=>{
  await loadFullCatalog({withImages:false});
  for(const psu of ['lianli-rs1000g-black','lianli-rs1000g-white','lianli-rs1200g-black','lianli-rs1200g-white']){
    for(const box of ['lianli-lancool-207-black','lianli-lancool-207-white','lianli-lancool-207-digital-black']){
      const issues=realChecks({psu,case:box}).issues;
      assert.match(issues.join(' '),/posición del conector de 24 pines/,psu+' '+box);
    }
    assert.ok(!realChecks({psu,case:'fractal-pop-air-solid'}).issues.some(i=>i.includes('posición del conector de 24 pines')));
  }
});
