import {test} from 'node:test';
import assert from 'node:assert/strict';
import {games,campaigns,benchmarkDocumentation,companionProfiles,gpuModels} from '../public/gaming.js';
import {cpuCatalog} from '../public/cpu-gaming.js';
import {realProducts} from '../public/real-catalog.js';

const ids=new Set(realProducts.map(p=>p.id));

test('cada benchmark GPU declara su campaña y equipo documentado o ausente',()=>{
  assert.ok(Object.keys(campaigns).length>=10);
  for(const game of games){
    const campaign=campaigns[game.campaign];
    assert.ok(campaign,game.name);
    assert.equal(campaign.lab,game.lab,game.name);
    assert.ok(ids.has(game.cpu),game.name);
    assert.match(game.url,/^https:\/\//);
    assert.match(campaign.url,/^https:\/\//);
    for(const field of ['title','date','cpu','board','ram','drivers','os','metric'])
      assert.ok(typeof campaign[field]==='string'&&campaign[field].length>3,game.name+' '+field);
    const rows=benchmarkDocumentation(game,game.profiles[0]);
    assert.equal(rows.length,13);
    for(const [label,value] of rows){
      assert.ok(label);
      assert.ok(value===null||typeof value==='string');
    }
    // La documentación diferencia componentes: CPU, placa y RAM siempre visibles.
    assert.ok(rows.find(([l])=>l==='Procesador de la prueba')[1]);
    assert.ok(rows.find(([l])=>l==='Placa base')[1]);
    assert.ok(rows.find(([l])=>l==='Memoria RAM')[1]);
  }
});

test('solo KitGuru documenta pasadas y herramienta; el resto queda ausente, no inferido',()=>{
  for(const [id,campaign] of Object.entries(campaigns)){
    if(id.startsWith('kg-')){
      assert.equal(campaign.passes,'3 pasadas por juego');
      assert.equal(campaign.captureTool,'FrameView');
    }else{
      assert.equal(campaign.passes,undefined,id);
      assert.equal(campaign.captureTool,undefined,id);
    }
  }
});

test('los compañeros nunca mezclan campañas distintas',()=>{
  for(const [i,game] of games.entries())for(const [j] of game.profiles.entries())
    for(const item of companionProfiles(i,j))
      assert.equal(games[item.index].campaign,game.campaign);
  // Fortnite y CS2 son artículos distintos aunque compartan mes, CPU y equipo.
  const fortnite=games.findIndex(g=>g.name==='Fortnite');
  assert.ok(!companionProfiles(fortnite,0).some(item=>games[item.index].name==='Counter-Strike 2'));
});

test('integridad de filas GPU: modelos mapeados, sin duplicados y FPS positivos',()=>{
  const models=new Set(gpuModels());
  for(const game of games)for(const [resolution,quality,rows] of game.profiles){
    assert.ok(['1080p','1440p','UWQHD','4K'].includes(resolution),game.name+' '+resolution);
    assert.ok(quality.length>2);
    assert.equal(new Set(rows.map(r=>r[0])).size,rows.length,game.name);
    for(const [model,average,low] of rows){
      assert.ok(models.has(model),model);
      assert.ok(Number.isFinite(average)&&average>=low&&low>0,game.name+' '+model);
    }
  }
});

test('cada comparativa CPU documenta campaña y métrica; Anno 117 se distingue',()=>{
  for(const game of cpuCatalog)for(const t of game.tests){
    assert.ok(t.doc?.campaign,game.name);
    assert.ok(t.doc?.metric,game.name);
    assert.match(t.source,/^https:\/\//);
    for(const id of t.processors)assert.ok(ids.has(id),id);
  }
  const anno=cpuCatalog.find(g=>g.name==='Anno 117: Pax Romana');
  assert.ok(anno);
  assert.equal(anno.tests[0].lowLabel,'Frametimes (FPS)');
  assert.deepEqual(anno.tests[0].resolutions,['720p · techo CPU']);
  assert.equal(anno.tests[0].processors.length,18);
  assert.match(anno.tests[0].doc.metric,/Frametimes/);
});

test('parcours ComputerBase 2026: campaña documentada, sin Arc Pro B70 ni cuelgues como rendimiento',()=>{
  const parcours=games.filter(g=>g.campaign==='cb-parcours-2026');
  assert.equal(parcours.length,23);
  assert.equal(parcours.flatMap(g=>g.profiles).length,108);
  assert.equal(parcours.flatMap(g=>g.profiles.flatMap(p=>p[2])).length,1329);
  const campaign=campaigns['cb-parcours-2026'];
  assert.match(campaign.date,/17 de julio de 2026/);
  assert.match(campaign.gpuVariants,/Arc Pro B70/);
  for(const game of parcours)for(const [resolution,,rows] of game.profiles){
    assert.ok(['1440p','UWQHD','4K'].includes(resolution));
    for(const [model,average,low] of rows){
      assert.notEqual(model,'Arc Pro B70');
      assert.ok(average>1&&low>1,game.name+' '+model); // los 1,0 FPS de Indiana Jones son cuelgues excluidos
    }
  }
  const indiana=parcours.find(g=>g.name==='Indiana Jones and the Great Circle');
  const uhd=indiana.profiles.find(p=>p[0]==='4K');
  assert.deepEqual(uhd[2].map(r=>r[0]),['RTX 5090','RTX 4090','RTX 5080','RTX 5070 Ti','RX 9070 XT','RX 9070','RX 7800 XT']);
  assert.match(indiana.doc.settings,/cuelgues/);
  const doom=parcours.find(g=>g.name==='Doom: The Dark Ages');
  assert.equal(doom.profiles.find(p=>p[0]==='4K')[2].find(r=>r[0]==='RTX 5070')[1],11.7);
  // Mismo juego, campañas separadas: nunca compañeros entre sí.
  const alan=parcours.findIndex(g=>g.name==='Alan Wake 2');
  for(const item of companionProfiles(alan,0))assert.equal(games[item.index].campaign,'cb-parcours-2026');
});
