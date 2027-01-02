import {test} from 'node:test';
import assert from 'node:assert/strict';
import {games,campaigns,benchmarkDocumentation,benchmarkDocumentationFor,metricInfo,qualityForModel,companionProfiles,gpuModels} from '../public/gaming.js';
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
    assert.equal(rows.length,15);
    assert.ok(rows.find(([l])=>l==='Ray Tracing (hardware)')[1]);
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
  assert.equal(anno.tests[0].lowLabel,'Percentil 1 (FPS)');
  assert.deepEqual(anno.tests[0].resolutions,['720p · techo CPU']);
  assert.equal(anno.tests[0].processors.length,18);
  assert.match(anno.tests[0].doc.metric,/percentil 1/);
  assert.match(anno.tests[0].setup,/no equivale necesariamente al 1% low/);
  assert.deepEqual(anno.tests[0].rows[0][0],[110.2,79.9]);
});

test('parcours ComputerBase 2026: campaña documentada, sin Arc Pro B70 ni cuelgues como rendimiento',()=>{
  const parcours=games.filter(g=>g.campaign==='cb-parcours-2026');
  assert.equal(parcours.length,23);
  assert.equal(parcours.flatMap(g=>g.profiles).length,109);
  assert.equal(parcours.flatMap(g=>g.profiles.flatMap(p=>p[2])).length,1325);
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

test('la métrica se define por campaña: ComputerBase publica percentil 1 también en campañas antiguas',()=>{
  const parcours=games.find(g=>g.campaign==='cb-parcours-2026');
  assert.equal(metricInfo(parcours).lowLabel,'Percentil 1');
  assert.match(metricInfo(parcours).description,/percentil 1/);
  assert.doesNotMatch(metricInfo(parcours).description,/no define el percentil/);
  const fortnite=games.find(g=>g.campaign==='cb-fortnite-2024-04-19');
  assert.equal(metricInfo(fortnite).lowLabel,'Percentil 1');
  assert.match(metricInfo(fortnite).description,/percentil 1/);
  for(const game of games.filter(g=>g.lab==='cb')) assert.equal(metricInfo(game).lowLabel,'Percentil 1');
  for(const game of games){
    assert.ok(metricInfo(game).lowLabel,game.name);
    assert.ok(metricInfo(game).description,game.name);
  }
});

test('al combinar juegos se conserva la metodología común y los ajustes de cada juego',()=>{
  const alan=games.find(g=>g.name==='Alan Wake 2'&&g.campaign==='cb-parcours-2026');
  const indiana=games.find(g=>g.name==='Indiana Jones and the Great Circle');
  const profile1440=g=>g.profiles.find(p=>p[0]==='1440p');
  const rows=benchmarkDocumentationFor([
    {game:alan,profile:profile1440(alan)},
    {game:indiana,profile:profile1440(indiana)}
  ],'RTX 5060 Ti 8 GB');
  assert.equal(rows.filter(([l])=>l==='Campaña').length,1);
  const indianaSettings=rows.find(([l])=>l.startsWith('Indiana Jones')&&l.includes('Ajustes'))[1];
  assert.match(indianaSettings,/textura reducida/);
  assert.ok(rows.some(([l])=>l.startsWith('Alan Wake 2')&&l.includes('Ajustes')));
  // Perfil y ajustes coexisten: ninguno sustituye al otro.
  const single=benchmarkDocumentation(indiana,profile1440(indiana),'RX 9060 XT 16 GB');
  assert.match(single.find(([l])=>l==='Perfil')[1],/1440p/);
  assert.match(single.find(([l])=>l==='Ajustes y advertencias')[1],/textura reducida/);
});

test('el reescalado mostrado es el del fabricante de la GPU elegida',()=>{
  const quality='Muy alto · DLSS 4.5/FSR 3.1/XeSS 2 Calidad';
  assert.equal(qualityForModel(quality,'RTX 5070'),'Muy alto · DLSS 4.5 Calidad');
  assert.equal(qualityForModel(quality,'RX 9070 XT'),'Muy alto · FSR 3.1 Calidad');
  assert.equal(qualityForModel(quality,'Arc B580'),'Muy alto · XeSS 2 Calidad');
  assert.equal(qualityForModel('Ultra · DLSS/FSR Calidad','RX 7800 XT'),'Ultra · FSR Calidad');
  assert.equal(qualityForModel('Alto · DLSS/TSR Calidad','Arc A750'),'Alto · TSR Calidad');
  assert.equal(qualityForModel('Alto · DLSS/TSR Calidad','GTX 1660 Super'),'Alto · TSR Calidad');
  assert.equal(qualityForModel('Medio · DLSS/TSR Calidad','GTX 1650 Super'),'Medio · TSR Calidad');
  assert.equal(qualityForModel('Alto · FSR nativo · DX12','RTX 4060'),'Alto · FSR nativo · DX12');
  // Ningún perfil real muestra métodos de otro fabricante tras adaptar.
  for(const game of games)for(const [,q,rows] of game.profiles)for(const [model] of rows){
    if(!q.includes('/'))continue; // método único documentado para todas (p. ej. FSR nativo)
    const shown=qualityForModel(q,model);
    if(model.startsWith('RTX'))assert.doesNotMatch(shown,/FSR|XeSS/,game.name+' '+model);
    if(model.startsWith('RX'))assert.doesNotMatch(shown,/DLSS|XeSS/,game.name+' '+model);
    if(model.startsWith('Arc')||model.startsWith('GTX'))assert.doesNotMatch(shown,/DLSS/,game.name+' '+model);
  }
});

test('ComputerBase RTX 5060 distingue el modo DLSS/FSR a resolución nativa del TAA nativo',()=>{
  const names=['Call of Duty: Black Ops 6','Spider-Man 2','Ghost of Tsushima','God of War: Ragnarök','Horizon Forbidden West','Stalker 2: Heart of Chornobyl','Frostpunk 2','Satisfactory'];
  const campaign=games.filter(g=>g.campaign==='cb-rtx5060-2025-06-02');
  let count=0;
  for(const name of names){
    const game=campaign.find(g=>g.name===name);
    const profile=game.profiles.find(p=>p[0]==='1440p'&&p[3]==='off');
    assert.match(profile[1],/DLSS\/FSR nativo$/);
    assert.match(qualityForModel(profile[1],'RTX 5070'),/DLSS nativo$/);
    assert.match(qualityForModel(profile[1],'RX 9070 XT'),/FSR nativo$/);
    count+=profile[2].length;
  }
  assert.equal(count,207);
  const f1=campaign.find(g=>g.name==='F1 24');
  assert.match(f1.profiles.find(p=>p[0]==='1440p'&&p[3]==='off')[1],/TAA nativo$/);
});

test('ComputerBase 2026 usa DLSS 4.0, FSR por familia y XeSS según título, no DLSS 4.5',()=>{
  const campaign=games.filter(g=>g.campaign==='cb-parcours-2026');
  const q=(name,model,index=0)=>qualityForModel(campaign.find(g=>g.name===name).profiles[index][1],model);
  assert.equal(q('Alan Wake 2','RTX 5090'),'Detalles máximos · DLSS 4.0 Calidad');
  assert.equal(q('Alan Wake 2','Arc B580'),'Detalles máximos · FSR 2 Calidad');
  assert.equal(q('Alan Wake 2','RX 9070 XT'),'Detalles máximos · FSR 2 Calidad');
  assert.match(q('Alan Wake 2','RTX 5090',1),/RT bajo/);
  assert.match(q('Anno 117: Pax Romana','RX 9070 XT'),/FSR 4\.1 Calidad$/);
  assert.match(q('Anno 117: Pax Romana','RX 7800 XT'),/FSR 3\.1 Calidad$/);
  assert.match(q('Anno 117: Pax Romana','Arc B580'),/XeSS Ultra Calidad$/);
  assert.match(q('ARC Raiders','Arc B580'),/XeSS Nativo$/);
  assert.match(q('Doom: The Dark Ages','RX 9070 XT'),/FSR 3\.1 Nativo$/);
  assert.match(q('Pragmata','Arc B580'),/FSR 3\.1 Calidad$/);
  assert.match(q('Resident Evil Requiem','Arc B580'),/FSR 3\.1 Calidad$/);
  assert.match(q('Indiana Jones and the Great Circle','Arc B580'),/FSR 3\.1 Nativo$/);
  assert.match(q('Kingdom Come: Deliverance 2','RTX 5090'),/^Ultra · DLSS 4\.0 Nativo$/);
  let rows=0;
  for(const game of campaign)for(const profile of game.profiles){
    assert.doesNotMatch(profile[1],/DLSS 4\.5/);
    for(const [model] of profile[2]){
      const shown=qualityForModel(profile[1],model);
      assert.doesNotMatch(shown,/\//,game.name+' '+model);
      rows++;
    }
  }
  assert.equal(rows,1325);
});
