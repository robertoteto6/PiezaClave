import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {loadFullCatalog,realById,realChecks,gpuPowerEvidence} from '../public/real-catalog-core.js?v=3.49';

const fixes=JSON.parse(readFileSync(new URL('../docs/catalog-audit-corrections-2027-01-01.json',import.meta.url),'utf8'));

test('correcciones de auditoría llegan al catálogo diferido sin cambiar identidades',async ()=>{
  await loadFullCatalog({withImages:false});
  assert.equal(fixes.length,343);
  const {specOverlay20261229}=await import('../data/spec-overlays/2026-12-29.js');
  for(const entry of fixes){
    const part=realById.get(entry.id);
    assert.ok(part,entry.id);
    const object=entry.field.startsWith('spec.')?part.spec:part;
    const field=entry.field.replace(/^spec\./,'');
    assert.equal(new URL(entry.source).protocol,'https:',entry.id);
    if(entry.ean)assert.equal(part.ean,entry.ean,entry.id+' EAN');
    if(entry.change==='documentary'){
      assert.deepEqual(specOverlay20261229[entry.id][field],entry.after,entry.id+' documental '+field);
      continue;
    }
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


test('Pentium Gold UHD 630 y Crucial P510 2 TB conservan variantes exactas',async ()=>{
  await loadFullCatalog({withImages:false});
  const {specOverlay20261229}=await import('../data/spec-overlays/2026-12-29.js');
  const models=['g6505','g6505t','g6605','g6500','g6500t','g6600','g5600t','g5620'];
  for(const model of models){
    const id='intel-pentium-gold-'+model;
    assert.equal(realById.get(id).spec.igpu,'Intel UHD Graphics 630');
    assert.equal(specOverlay20261229[id].igpuModel,'Intel UHD Graphics 630');
  }
  for(const model of ['g6405','g6405t','g6400','g6400t','g5400','g5400t','g5420','g5420t']){
    assert.equal(realById.get('intel-pentium-gold-'+model).spec.igpu,'Intel UHD Graphics 610');
  }
  for(const suffix of ['','-heatsink']){
    const one=realById.get('crucial-p510-1tb'+suffix);
    const two=realById.get('crucial-p510-2tb'+suffix);
    assert.equal(one.spec.randomReadIops,1500000);
    assert.equal(two.spec.randomReadIops,1400000);
    assert.equal(two.spec.randomWriteIops,1500000);
  }
});

test('Celeron G5905 y variantes T/E/TE conservan caché, frecuencia gráfica y memoria de su SKU',async ()=>{
  await loadFullCatalog({withImages:false});
  const {specOverlay20261229}=await import('../data/spec-overlays/2026-12-29.js');
  const spec=model=>realById.get('intel-celeron-'+model).spec;
  assert.equal(spec('g5905').cacheL3Mb,4);
  assert.equal(spec('g5905t').cacheL3Mb,4);
  assert.equal(spec('g5900').cacheL3Mb,2);
  assert.equal(spec('g5905').igpuClockMhz,1050);
  assert.equal(spec('g5900').igpuClockMhz,1050);
  for(const model of ['g5905t','g5900t','g5900e','g5900te'])assert.equal(spec(model).igpuClockMhz,1000);
  for(const model of ['g5900e','g5900te']){
    assert.equal(spec(model).memorySupport,'DDR4-2400');
    assert.equal(specOverlay20261229['intel-celeron-'+model].maxMemoryMt,2400);
    assert.equal(specOverlay20261229['intel-celeron-'+model].ddr4MaxMt,2400);
  }
  assert.equal(spec('g5900').memorySupport,'DDR4-2666');
});

test('Threadripper 3990X distingue carriles nativos de CPU de los de la plataforma TRX40',async ()=>{
  await loadFullCatalog({withImages:false});
  const cpu=realById.get('amd-ryzen-threadripper-3990x');
  assert.equal(cpu.spec.pcieLanes,64);
  assert.equal(cpu.spec.pcieVersion,'4.0');
  assert.equal(cpu.spec.memoryChannels,4);
  assert.equal(cpu.browseOnly,true);
});

test('Ryzen PRO conserva frecuencia de base exacta por SKU y no confunde G con GE',async ()=>{
  await loadFullCatalog({withImages:false});
  for(const [id,base,boost] of [['5-pro-7645',3.8,5.1],['5-pro-4650ge',3.3,4.2],['3-pro-4350ge',3.5,4],['5-pro-4650g',3.7,4.2],['3-pro-4350g',3.8,4]]){
    const p=realById.get('amd-ryzen-'+id);
    assert.equal(p.spec.baseGhz,base);
    assert.equal(p.spec.boostGhz,boost);
  }
});

test('Ryzen AI 400 declara ECC condicionado y distingue el número de carriles nativos por SKU',async ()=>{
  await loadFullCatalog({withImages:false});
  for(const [tier,model] of [['5','435'],['5','440'],['7','450']]){
    for(const pro of ['','pro-'])for(const suffix of ['g','ge']){
      const p=realById.get('amd-ryzen-ai-'+tier+'-'+pro+model+suffix);
      assert.equal(p.spec.eccSupport,true);
      assert.equal(p.spec.pcieLanes,model==='435'?14:16);
      assert.equal(p.spec.pcieVersion,'4.0');
    }
  }
});

test('Xeon W conserva memoria máxima por SKU y las frecuencias y cachés verificadas',async ()=>{
  await loadFullCatalog({withImages:false});
  const {specOverlay20261229}=await import('../data/spec-overlays/2026-12-29.js');
  const spec=model=>realById.get('intel-xeon-'+model).spec;
  for(const model of ['w3-2423','w3-2425','w3-2435','w3-2525','w3-2535']){
    assert.equal(spec(model).memorySupport,'DDR5-4400');
    assert.equal(specOverlay20261229['intel-xeon-'+model].maxMemoryMt,4400);
  }
  assert.equal(spec('w5-2445').memorySupport,'DDR5-4800');
  assert.equal(spec('w-2223').memorySupport,'DDR4-2666');
  assert.equal(specOverlay20261229['intel-xeon-w-2223'].maxMemoryMt,2666);
  assert.equal(spec('w-2225').memorySupport,'DDR4-2933');
  for(const model of ['w-2102','w-2104'])assert.equal(spec(model).memorySupport,'DDR4-2400');
  assert.equal(spec('w-2102').cacheL3Mb,8.25);
  assert.equal(spec('w-2102').baseGhz,2.9);
  assert.equal(spec('w-2175').baseGhz,2.5);
  assert.equal(spec('w-2175').cacheL3Mb,19.25);
  assert.equal(spec('w-3223').cacheL3Mb,16.5);
  assert.equal(spec('w-3375').baseGhz,2.5);
});

test('Xeon W con sufijo T y TE conservan sus propios máximos de iGPU',async ()=>{
  await loadFullCatalog({withImages:false});
  for(const [id,mhz] of [['intel-xeon-w-1390t',1200],['intel-xeon-w-1250te',1150],['intel-xeon-w-1270te',1150],['intel-xeon-w-1390',1300],['intel-xeon-w-1250e',1200],['intel-xeon-w-1270e',1200]]) assert.equal(realById.get(id).spec.igpuClockMhz,mhz,id);
});

test('Xeon E-2100 y Core i5-11400T preservan la frecuencia base y gráfica por variante',async ()=>{
  await loadFullCatalog({withImages:false});
  for(const [id,base] of [['intel-xeon-e-2134',3.5],['intel-xeon-e-2144g',3.6],['intel-core-i5-11400t',1.3],['intel-core-i5-11400',2.6]]) assert.equal(realById.get(id).spec.baseGhz,base,id);
  assert.equal(realById.get('intel-core-i5-11400t').spec.igpuClockMhz,1200);
  assert.equal(realById.get('intel-core-i5-11400').spec.igpuClockMhz,1300);
});

test('Comet Lake-S conserva ECC y frecuencias por SKU exacto',async ()=>{
  await loadFullCatalog({withImages:false});
  for(const id of ['10105f','10105t','10305','10105','10100f','10320','10300','10300t','10100','10100t']) assert.equal(realById.get('intel-core-i3-'+id).spec.eccSupport,false,id);
  for(const [id,base] of [['i9-10900te',1.8],['i3-10100e',3.2],['i3-10100te',2.3],['i3-10100',3.6],['i3-10100t',3.0]]) assert.equal(realById.get('intel-core-'+id).spec.baseGhz,base,id);
  for(const [id,mhz] of [['i7-10700te',1150],['i7-10700e',1150],['i5-10505',1200]]) assert.equal(realById.get('intel-core-'+id).spec.igpuClockMhz,mhz,id);
});

test('Pentium Gold y Celeron Coffee Lake preservan iGPU y ECC exactos',async ()=>{
  await loadFullCatalog({withImages:false});
  for(const id of ['g5500','g5500t','g5600'])assert.equal(realById.get('intel-pentium-gold-'+id).spec.igpu,'Intel UHD Graphics 630',id);
  assert.equal(realById.get('intel-pentium-gold-g5500t').spec.igpuClockMhz,1050);
  assert.equal(realById.get('intel-pentium-gold-g5500').spec.igpuClockMhz,1100);
  for(const id of ['g4930t','g4950','g4930','g4900','g4920','g4900t'])assert.equal(realById.get('intel-celeron-'+id).spec.eccSupport,true,id);
  assert.equal(realById.get('intel-celeron-g4930t').spec.igpuClockMhz,1000);
  assert.equal(realById.get('intel-celeron-g4930').spec.igpuClockMhz,1050);
});

test('Ryzen AM4 conserva Tjmax, velocidad JEDEC y carriles totales del SKU exacto',async ()=>{
  await loadFullCatalog({withImages:false});
  assert.equal(realById.get('ryzen-5500').spec.maxTempC,90);
  assert.equal(realById.get('ryzen-5600g').spec.maxTempC,95);
  for(const id of ['ryzen-3200g','ryzen-3400g'])assert.equal(realById.get(id).spec.memorySupport,'DDR4-2933',id);
  assert.equal(realById.get('ryzen-3400g').spec.pcieLanes,20);
  assert.equal(realById.get('ryzen-5500').spec.pcieLanes,24);
});

test('Define C y Mini C TG conservan dimensiones exteriores con pies y peso neto del SKU',async ()=>{
  await loadFullCatalog({withImages:false});
  assert.equal(realById.get('fractal-define-c-tg').spec.dimensionsMm,'413x217x453');
  assert.equal(realById.get('fractal-define-c-tg').spec.weightKg,7.2);
  assert.equal(realById.get('fractal-define-mini-c-tg').spec.dimensionsMm,'413x217x412');
  assert.equal(realById.get('fractal-define-mini-c-tg').spec.weightKg,6.8);
});
