import {test} from 'node:test';
import assert from 'node:assert/strict';
import {compareGaming,gamingCsv,upgradeProfiles,upgradeSuggestions,games,gamingPlan,budgetPlan,gamingCents,gamingBuildKey,filterGames,benchmarkTitle,benchmarkDocumentation,profileRtMode,profileHasRayTracing,profileHasNoRayTracing,gpuModelForPart,gpuVendor,gpuModels,gpuCardSpecs,gameProfileBreakdown,gpuResolutionSummary,compareWithCurrentGpu,serializeGamingParams,parseGamingParams,gpuPerformanceOverview,gpuOverviewCsv,frametimeStability,formatGamingSummaryText,adaptGpuBuild,adaptCpuBuild} from '../public/gaming.js';
import {realProducts,realById,realChecks,} from '../public/real-catalog.js';
import {fixedBuilds} from './fixtures/fixed-builds.js';

test('cada prueba de juego enlaza su fuente y genera ocho referencias seleccionables',()=>{
  let total=0;
  for(const [i,game] of games.entries()){
    assert.equal(new URL(game.url).hostname,{ts:'www.techspot.com',kg:'www.kitguru.net',cb:'www.computerbase.de'}[game.lab]);
    for(const [j,[resolution,settings,rows]] of game.profiles.entries()){
      assert.ok(resolution&&settings);
      const plan=gamingPlan(i,j,'max','average');
      assert.equal(plan.options.length,rows.length);
      assert.equal(new Set(rows.map(row=>row[0])).size,rows.length);
      for(const {build,average,low} of plan.options){
        total++;
        assert.ok(average>=low&&low>0);
        assert.equal(realChecks(build).count,8);
        assert.deepEqual(realChecks(build).issues,[]);
        assert.equal(build.cpu,game.cpu);
        for(const [type,id] of Object.entries(build))assert.ok(realProducts.some(p=>p.id===id&&p.type===type&&!p.browseOnly));
      }
    }
  }
  assert.equal(total,9283);
});

test('la media y el percentil 1 cambian la propuesta y se distingue un objetivo inalcanzable',()=>{
  const plan=gamingPlan(0,0,144,'average');
  assert.equal(plan.pick.model,'RX 7800 XT');
  assert.equal(plan.pick.average,145.7);
  assert.equal(plan.pick.low,110.2);
  const low=gamingPlan(0,0,144,'low');
  assert.equal(low.reached,false);
  assert.equal(low.pick.low,132.8);
  assert.equal(gamingPlan(2,0,'max','low').pick.model,'RTX 5090');
  assert.equal(gamingPlan(0,3,240,'average').pick.average,269.2);
  assert.equal(gamingPlan(2,2,144,'average'),null);
  assert.equal(gamingPlan(0,0,0,'low'),null);
});

test('la peor prueba determina la recomendación de tres juegos, sin mezclar campañas',()=>{
  const extra=[{index:9,position:0},{index:10,position:0}];
  const plan=gamingPlan(8,0,90,'average',extra);
  assert.equal(plan.pick.model,'RTX 5070 Ti');
  assert.deepEqual(plan.pick.results.map(r=>r.average),[95,124,125]);
  assert.equal(plan.pick.average,95);
  assert.equal(plan.pick.low,61);
  assert.equal(plan.reached,true);
  assert.equal(gamingPlan(8,0,90,'low',extra).reached,false);
  assert.equal(gamingPlan(8,0,90,'average',[{index:9,position:1}]),null);
  assert.equal(gamingPlan(8,0,90,'average',[{index:4,position:1}]),null);
  assert.equal(gamingPlan(8,0,90,'average',[extra[0],extra[0]]),null);
  assert.equal(gamingPlan(0,0,'max','average',[{index:1,position:3}]),null); // Fortnite y CS2: artículos distintos, no se mezclan
});

test('la cobertura cuenta una vez cada combinación de prueba, perfil y GPU',()=>{
  const keys=new Set(), totals={};
  assert.equal(games.length,160);
  assert.equal(new Set(games.map(game=>game.name)).size,70);
  assert.equal(new Set(games.map(game=>benchmarkTitle(game.name))).size,64);
  assert.equal(games.flatMap(game=>game.profiles).length,510);
  for(const game of games){
    for(const [resolution,quality,rows] of game.profiles){
      for(const [gpu,average,low] of rows){
        const key=JSON.stringify([game.name,game.url,resolution,quality,gpu]);
        assert.ok(!keys.has(key),key);
        keys.add(key);
        totals[game.lab]=(totals[game.lab]??0)+1;
        assert.ok(Number.isFinite(average)&&Number.isFinite(low));
      }
    }
  }
  assert.deepEqual(totals,{cb:2714,ts:2957,kg:3612});
});

test('la gráfica de 8 GB y la de 16 GB mantienen referencias y resultados distintos',()=>{
  const plan=gamingPlan(games.findIndex(g=>g.name==='Black Myth: Wukong'),0,'max','average');
  const variants=plan.options.filter(row=>row.model.startsWith('RTX 5060 Ti'));
  assert.deepEqual(variants.map(row=>[row.model,row.build.gpu,row.average]),[
    ['RTX 5060 Ti 8 GB','msi-5060ti-ventus-oc-plus-8g',37.2],
    ['RTX 5060 Ti 16 GB','pny-5060ti-verto-dual-16',38.7]
  ]);
});

test('el presupuesto usa céntimos y no extrapola importes entre montajes',()=>{
  assert.equal(gamingCents('875,5'),87550);
  assert.equal(gamingCents('0.01'),1);
  for(const value of ['0','-1','1,234','1e3','1.000,00',''])assert.equal(gamingCents(value),null);
  const plan=gamingPlan(0,3,144,'average');
  const costs=new Map(plan.options.map(row=>[gamingBuildKey(row.build),({'GTX 1660 Super':90000,'RX 6500 XT':87550})[row.model]]));
  const choose=(limit,target)=>budgetPlan(plan,limit,costs,target,'average');
  assert.equal(choose(87549,144),null);
  assert.equal(choose(87550,144).pick.average,147.9);
  assert.equal(choose(90000,144).pick.cents,87550);
  assert.equal(choose(90000,'max').pick.average,148);
  assert.equal(choose(90000,240).reached,false);
  assert.equal(choose(90000,240).pick.average,148);
  assert.equal(budgetPlan(gamingPlan(2,0,144,'average'),90000,costs,144,'average'),null);
});

test('las mejoras cambian solo una pieza sin conflictos y respetan los bloqueos',()=>{
  const build=fixedBuilds.am5;
  const [profile]=upgradeProfiles(build.gpu);
  for(const [goal,type] of Object.entries({fps:'gpu',power:'gpu',ram:'ram',ssd:'ssd'})){
    const {options}=upgradeSuggestions(build,new Set(),goal,profile);
    assert.ok(options.length>=1&&options.length<=3);
    for(const {part,next,before,after} of options){
      assert.deepEqual(next,{...build,[type]:part.id});
      assert.equal(realChecks(next).issues.length,0);
      if(goal==='power')assert.ok(part.spec.tdpW<250&&after>=before);
      else assert.ok(after>before);
      if(goal==='ssd')assert.ok(after>=1250);
      if(type==='gpu'){
        assert.equal(before,profile.scores.get(build.gpu));
        assert.equal(after,profile.scores.get(part.id));
      }
    }
    assert.match(upgradeSuggestions(build,new Set([type]),goal,profile).message,/Conservar/);
  }
  assert.match(upgradeSuggestions(build,new Set(),'fps').message,/comparables/);
  assert.match(upgradeSuggestions({...build,psu:'-'},new Set(),'fps',profile).message,/fuente/);
});

test('el índice empareja por perfil y pondera los juegos por igual',()=>{
  const game={},a=[],b=[];
  const first={game,profile:a,average:100,low:80};
  const second={game,profile:b,average:40,low:20};
  const candidate={results:[first,second]};
  const reference={results:[{...second,average:80},{...first,average:50,low:40}]};
  const result=compareGaming(candidate,reference);
  assert.equal(result.average,100);
  assert.ok(Math.abs(result.low-100*Math.sqrt(2))<1e-10);
  assert.equal(result.rows[0].average.delta,50);
  assert.equal(result.rows[1].average.ratio,.5);
  assert.equal(compareGaming(candidate,{results:[first]}),null);
  reference.results[0].low=0;
  assert.equal(compareGaming(candidate,reference),null);
  assert.equal(compareGaming(candidate,{results:[first,{...second,profile:[]}]}),null);
});

test('la descarga conserva las mediciones y la fuente de cada perfil',()=>{
  const {options}=gamingPlan(0,0,60,'average');
  const csv=gamingCsv(options);
  assert.equal(csv.trim().split('\r\n').length,options.length+1);
  assert.ok(csv.includes(games[0].url));
  assert.ok(csv.includes('"94.9","Percentil 1","71.6"'));
});

test('filterGames busca por texto y combina resolución, Ray Tracing y campañas recientes',()=>{
  assert.equal(filterGames().length,games.length);
  assert.equal(profileHasRayTracing(['4K','RT Ultra · DLSS 4.5/FSR 3.1/XeSS 2 Calidad',[],'on']),true);
  assert.equal(profileHasRayTracing(['4K','Ultra · RT máximo sin RTXDI · DLSS/FSR Calidad',[],'required']),true);
  assert.equal(profileHasRayTracing(['4K','Muy alto · sin RT · Nativo',[],'off']),false);
  assert.equal(profileHasRayTracing(['4K','Ultra · Nativo',[],'unknown']),false);

  const ragnarok=filterGames({query:'ragnarok'});
  assert.equal(ragnarok.length,3);
  assert.equal(ragnarok[0].game.name,'God of War: Ragnarök');

  const uhdRt=filterGames({resolution:'4K',rayTracing:'on'});
  assert.ok(uhdRt.length>0);
  for(const {game,profiles} of uhdRt){
    for(const pos of profiles){
      assert.equal(game.profiles[pos][0],'4K');
      assert.equal(profileHasRayTracing(game.profiles[pos]),true);
    }
  }

  const recent=filterGames({recentOnly:true});
  assert.ok(recent.length<games.length);
  const recentNames=recent.map(item=>benchmarkTitle(item.game.name));
  assert.equal(new Set(recentNames).size,recentNames.length,'sin duplicados de campañas antiguas en recientes');
  const hogwarts=recent.find(item=>item.game.name==='Hogwarts Legacy');
  assert.equal(hogwarts.game.date,'2026');
  // La campaña reciente más nueva de Ragnarök no tiene 4K; con ese filtro
  // debe aparecer la campaña reciente anterior que sí lo midió.
  const recentRagnarok4k=filterGames({query:'ragnarok',resolution:'4K',recentOnly:true});
  assert.equal(recentRagnarok4k.length,1);
  assert.equal(recentRagnarok4k[0].game.name,'God of War: Ragnarök');
  assert.ok(recentRagnarok4k[0].profiles.length>0);
  for(const pos of recentRagnarok4k[0].profiles){
    assert.equal(recentRagnarok4k[0].game.profiles[pos][0],'4K');
  }
  assert.deepEqual(filterGames({query:'juego-inexistente-xyz'}),[]);
});

test('gpuModelForPart identifica el modelo de prueba respetando VRAM y excluyendo browseOnly',()=>{
  assert.equal(gpuModelForPart('asus-5070-dual-oc'),'RTX 5070');
  assert.equal(gpuModelForPart('msi-5060ti-ventus-oc-plus'),'RTX 5060 Ti 16 GB');
  assert.equal(gpuModelForPart('msi-5060ti-ventus-oc-plus-8g'),'RTX 5060 Ti 8 GB');
  assert.equal(gpuModelForPart('asrock-a770-phantom-gaming-oc'),null,'A770 de 8 GB no se equipara con A770 de 16 GB');
  assert.equal(gpuModelForPart('ryzen-7600'),null);
  assert.equal(gpuModelForPart('inexistente'),null);
});

test('adaptGpuBuild conserva las piezas del usuario y ajusta la fuente solo si hace falta',()=>{
  const sff=adaptGpuBuild(fixedBuilds.sff,'RTX 5070 Ti',{testCpu:'ryzen-9800x3d'});
  assert.equal(sff.compatible,true);
  assert.deepEqual(sff.changed,['gpu']);
  assert.equal(sff.build.psu,fixedBuilds.sff.psu);
  assert.equal(sff.build.case,fixedBuilds.sff.case);
  assert.equal(sff.sameCpuAsTest,false);

  const highPower=adaptGpuBuild(fixedBuilds.am5,'RTX 5090',{testCpu:'ryzen-9800x3d'});
  assert.equal(highPower.compatible,true);
  assert.deepEqual(highPower.changed,['gpu','psu']);
  assert.equal(highPower.build.cpu,fixedBuilds.am5.cpu);
  assert.equal(highPower.build.board,fixedBuilds.am5.board);
  assert.ok(realById.get(highPower.build.psu).spec.watts>=1000);
  assert.deepEqual(realChecks(highPower.build).issues,[]);
});

test('adaptCpuBuild conserva GPU y periféricos y solo cambia plataforma si cambia el socket',()=>{
  const sameSocket=adaptCpuBuild(fixedBuilds.am5,'ryzen-9800x3d',{testGpuModel:'RTX 5070'});
  assert.equal(sameSocket.compatible,true);
  assert.equal(sameSocket.platformChange,false);
  assert.deepEqual(sameSocket.changed,['cpu']);
  assert.equal(sameSocket.sameGpuAsTest,true);

  const crossSocket=adaptCpuBuild(fixedBuilds.am5,'ryzen-5800x3d',{testGpuModel:'RTX 5090'});
  assert.equal(crossSocket.compatible,true);
  assert.equal(crossSocket.platformChange,true);
  assert.deepEqual(crossSocket.changed,['cpu','board','ram']);
  assert.equal(crossSocket.build.gpu,fixedBuilds.am5.gpu);
  assert.equal(crossSocket.build.case,fixedBuilds.am5.case);
  assert.equal(crossSocket.sameGpuAsTest,false);
  assert.deepEqual(realChecks(crossSocket.build).issues,[]);
});

test('gpuVendor, filterGames por gpuModel y compareWithCurrentGpu funcionan sin interpolar',()=>{
  assert.equal(gpuVendor('RTX 5070'),'NVIDIA');
  assert.equal(gpuVendor('GTX 1660 Super'),'NVIDIA');
  assert.equal(gpuVendor('RX 9070 XT'),'AMD');
  assert.equal(gpuVendor('Arc B580'),'Intel');
  assert.equal(gpuVendor('Otra'),null);

  const with5070=filterGames({gpuModel:'RTX 5070'});
  assert.ok(with5070.length>0&&with5070.length<games.length);
  for(const {game,profiles} of with5070){
    for(const pos of profiles){
      assert.ok(game.profiles[pos][2].some(([model])=>model==='RTX 5070'));
    }
  }

  const pick={model:'RX 7800 XT',average:92,low:82};
  const mine={model:'RTX 5070',average:98,low:79};
  const cmp=compareWithCurrentGpu(pick,mine,90,'average');
  assert.equal(cmp.same,false);
  assert.equal(cmp.currentReachesTarget,true);
  assert.equal(cmp.currentMargin,8);
  assert.equal(cmp.slower,true);
  assert.equal(cmp.avgDelta,-6);
  assert.equal(cmp.lowDelta,3);
  assert.equal(compareWithCurrentGpu(mine,mine,90,'average').same,true);
  assert.equal(compareWithCurrentGpu(pick,null,90,'average'),null);
});

test('serializeGamingParams y parseGamingParams validan y restauran escenarios GPU y CPU',()=>{
  const gpuParams=serializeGamingParams({mode:'gpu',game:4,profile:1,target:100,metric:'low',gpu:'RTX 5070 Ti',proposalMode:'adapt'});
  assert.deepEqual(parseGamingParams(gpuParams),{
    mode:'gpu',game:4,profile:1,target:100,metric:'low',gpu:'RTX 5070 Ti',proposalMode:'adapt'
  });

  const cpuParams=serializeGamingParams({mode:'cpu',game:0,series:1,quality:1,resolution:2,gpu:0,base:2,selected:0,proposalMode:'adapt'});
  assert.deepEqual(parseGamingParams(cpuParams),{
    mode:'cpu',game:0,series:1,quality:1,resolution:2,gpu:0,base:2,selected:0,proposalMode:'adapt'
  });

  assert.equal(parseGamingParams('benchmarks=otro'),null);
  assert.deepEqual(parseGamingParams('benchmarks=gpu&g=9999&fps=-5&gpu=Inventada'),{
    mode:'gpu',game:null,profile:null,target:null,metric:null,gpu:null,proposalMode:'new'
  });

  const cardParams=serializeGamingParams({mode:'card',gpu:'RTX 5070 Ti',compare:'RTX 5070',resolution:'1440p',rayTracing:'on',recentOnly:true,target:90,metric:'low',sort:'asc',proposalMode:'adapt'});
  assert.deepEqual(parseGamingParams(cardParams),{
    mode:'card',gpu:'RTX 5070 Ti',compare:'RTX 5070',resolution:'1440p',rayTracing:'on',recentOnly:true,target:90,metric:'low',sort:'asc',proposalMode:'adapt'
  });
});

test('gpuPerformanceOverview agrega mediciones reales por GPU sin promediar campañas y exporta CSV',()=>{
  const own=gpuPerformanceOverview('RTX 5070',{resolution:'1440p',recentOnly:true,target:90,metric:'average'});
  assert.ok(own&&own.total>20);
  assert.ok(own.reachedCount>0&&own.reachedCount<own.total);
  assert.ok(own.minRow.average<=own.maxRow.average);
  assert.ok(own.rows.every(r=>r.resolution==='1440p'&&r.average>=r.low));
  assert.deepEqual(realChecks(own.build).issues,[]);

  const vs=gpuPerformanceOverview('RTX 5070 Ti',{resolution:'1440p',recentOnly:true,target:90,compareModel:'RTX 5070',sort:'asc'});
  assert.ok(vs.total>10);
  assert.equal(vs.fasterCount,vs.total,'RTX 5070 Ti supera a RTX 5070 en sus pruebas comunes a 1440p');
  assert.ok(vs.rows[0].average<=vs.rows.at(-1).average,'sort asc ordena de más exigente a mayor FPS');
  const csv=gpuOverviewCsv(vs);
  assert.equal(csv.trim().split('\r\n').length,vs.total+1);
  assert.ok(csv.includes('RTX 5070 Ti')&&csv.includes('RTX 5070'));
  assert.equal(gpuPerformanceOverview('Modelo Inexistente'),null);
});

test('frametimeStability y formatGamingSummaryText describen estabilidad y resumen citado',()=>{
  assert.equal(frametimeStability(100,85).tier,'stable');
  assert.equal(frametimeStability(100,70).tier,'moderate');
  assert.equal(frametimeStability(40,22.5).tier,'irregular');
  assert.equal(frametimeStability(40,22.5).pct,56);
  assert.equal(frametimeStability(0,10),null);

  const text=formatGamingSummaryText({
    title:'RTX 5070 Ti en Cyberpunk 2077 (1440p)',
    headline:'Objetivo de 90 FPS alcanzado.',
    metrics:['FPS medios: 124,0 FPS · 1% low: 109,0 FPS'],
    source:'TechSpot (03/2025)',
    url:'https://www.techspot.com/review/2960-nvidia-geforce-rtx-5070/',
    proposalLabel:'Adaptar mi PC:',
    parts:[['GPU','MSI RTX 5070 Ti',true],['CPU','Ryzen 5 7600',false]]
  });
  assert.match(text,/PiezaClave · RTX 5070 Ti en Cyberpunk 2077/);
  assert.match(text,/GPU: MSI RTX 5070 Ti \[Cambia\]/);
  assert.match(text,/Fuente: TechSpot/);
});

test('gpuCardSpecs devuelve VRAM, TDP y PSU reales de todas las referencias de benchmark',()=>{
  const rtx5070Ti=gpuCardSpecs('RTX 5070 Ti');
  assert.equal(rtx5070Ti.vramGb,16);
  assert.ok(rtx5070Ti.tdpW>0);
  assert.ok(rtx5070Ti.psuWatts>=750);
  const ti8=gpuCardSpecs('RTX 5060 Ti 8 GB');
  const ti16=gpuCardSpecs('RTX 5060 Ti 16 GB');
  assert.equal(ti8.vramGb,8);
  assert.equal(ti16.vramGb,16);
  assert.equal(gpuCardSpecs('Modelo Inexistente'),null);
  for(const model of gpuModels()){
    const specs=gpuCardSpecs(model);
    assert.ok(specs?.vramGb>0&&specs.tdpW>0&&specs.psuWatts>0,model+': ficha completa');
  }
});

test('gameProfileBreakdown desglosa todos los perfiles del juego y detecta el impacto medido del RT',()=>{
  const sh2Idx=games.findIndex(g=>g.name==='Silent Hill 2');
  const breakdown=gameProfileBreakdown(sh2Idx,'RTX 5070 Ti',{goal:90,metric:'average',activeProfile:1});
  assert.ok(breakdown);
  assert.equal(breakdown.entries.length,2,'RTX 5070 Ti figura en los 2 perfiles 1440p de Silent Hill 2');
  assert.ok(breakdown.entries[0].reaches===true&&breakdown.entries[1].reaches===false);
  assert.ok(breakdown.rtCounterpart,'detecta pareja directa sin RT / con RT en 1440p');
  assert.equal(breakdown.rtCounterpart.hasRayTracing,true);
  assert.equal(breakdown.rtCounterpart.profileIndex,3);
  assert.ok(breakdown.rtCounterpart.avgDelta<0&&breakdown.rtCounterpart.avgPct<0);
  assert.equal(gameProfileBreakdown(9999,'RTX 5070 Ti'),null);
  assert.equal(gameProfileBreakdown(sh2Idx,'Inventada'),null);
});

test('gpuResolutionSummary agrupa conteos reales por resolución y rango observado sin promediar',()=>{
  const own=gpuPerformanceOverview('RTX 5070 Ti',{recentOnly:true,target:90,metric:'average'});
  const summary=gpuResolutionSummary(own);
  assert.ok(summary.byResolution.length>=3);
  assert.equal(summary.compareRange,null);
  const totalFromBuckets=summary.byResolution.reduce((acc,b)=>acc+b.total,0);
  assert.equal(totalFromBuckets,own.total);
  for(const bucket of summary.byResolution){
    assert.ok(bucket.minValue<=bucket.maxValue&&bucket.reachedCount<=bucket.total);
  }

  const vs=gpuPerformanceOverview('RTX 5070 Ti',{recentOnly:true,target:90,compareModel:'RTX 5070'});
  const vsSummary=gpuResolutionSummary(vs);
  assert.ok(vsSummary.compareRange&&vsSummary.compareRange.minPct<=vsSummary.compareRange.maxPct);
  assert.ok(vsSummary.compareRange.minPct>0);

  const unknown=gpuResolutionSummary({metric:'average',rows:[{resolution:'8K',reaches:true,average:10,low:8}]});
  assert.equal(unknown.byResolution[0].resolution,'8K');
  const missingCompare=gpuResolutionSummary({metric:'average',compareModel:'RTX 5070',rows:[{resolution:'4K',reaches:false,average:10,low:8}]});
  assert.equal(missingCompare.compareRange,null);
});

test('serializeGamingParams y parseGamingParams conservan juegos adicionales válidos de la misma campaña',()=>{
  const params=serializeGamingParams({
    mode:'gpu',game:8,profile:0,extra:[{index:9,position:0},{index:10,position:0}],
    target:90,metric:'average',proposalMode:'adapt'
  });
  assert.equal(params.get('x'),'9.0,10.0');
  const parsed=parseGamingParams(params);
  assert.deepEqual(parsed.extra,[{index:9,position:0},{index:10,position:0}]);
  // Rechaza juegos de otra campaña o perfiles de otra resolución.
  const invalid=parseGamingParams('benchmarks=gpu&g=8&p=0&x=0.0,9.1,9.0,9.0');
  assert.deepEqual(invalid.extra,[{index:9,position:0}]);
});

test('RT por hardware: metadatos explícitos, obligatorio, desactivado y desconocido',()=>{
  const counts={required:0,on:0,off:0,unknown:0};
  for(const game of games)for(const profile of game.profiles){
    assert.equal(profile.length,4,'cada perfil tiene estado estructurado');
    const mode=profileRtMode(profile);
    assert.equal(mode,profile[3]);
    assert.ok(Object.hasOwn(counts,mode));
    counts[mode]+=profile[2].length;
  }
  assert.deepEqual(counts,{required:896,on:2438,off:5263,unknown:686});
  for(const name of ['The Last of Us Part I','Starfield','God of War: Ragnarök','S.T.A.L.K.E.R. 2: Heart of Chornobyl','Call of Duty: Black Ops 6']){
    const profiles=games.find(g=>g.campaign==='ts-rtx5060ti16-2025-04-16'&&g.name===name).profiles;
    assert.equal(profiles.reduce((sum,p)=>sum+p[2].length,0),44);
    assert.ok(profiles.every(profileHasNoRayTracing),name);
  }
  for(const name of ['Hogwarts Legacy','Delta Force']){
    const profiles=games.find(g=>g.campaign==='ts-rtx5060ti16-2025-04-16'&&g.name===name).profiles;
    assert.ok(profiles.every(p=>profileRtMode(p)==='unknown'),name);
  }
  for(const name of ['Clair Obscur: Expedition 33','The Last of Us Part I','Starfield','God of War: Ragnarök','S.T.A.L.K.E.R. 2: Heart of Chornobyl','Call of Duty: Black Ops 6','Warhammer 40,000: Space Marine 2','Counter-Strike 2']){
    const profiles=games.find(g=>g.campaign==='ts-rx9060xt-2025-06-04'&&g.name===name).profiles;
    assert.equal(profiles.reduce((sum,p)=>sum+p[2].length,0),40);
    assert.ok(profiles.every(profileHasNoRayTracing),name);
  }
  for(const name of ['The Elder Scrolls IV: Oblivion Remastered','Delta Force','Star Wars Jedi: Survivor','A Plague Tale: Requiem','Dragon Age: The Veilguard','Hogwarts Legacy']){
    const profiles=games.find(g=>g.campaign==='ts-rx9060xt-2025-06-04'&&g.name===name).profiles;
    assert.ok(profiles.every(p=>profileRtMode(p)==='unknown'),name);
  }
  const kgStar=games.filter(g=>g.lab==='kg'&&g.name==='Star Wars Outlaws').flatMap(g=>g.profiles);
  const kgIndiana=games.filter(g=>g.lab==='kg'&&g.name==='Indiana Jones and the Great Circle').flatMap(g=>g.profiles);
  const kgDragon=games.filter(g=>g.campaign==='kg-rx9060xt-2025-06-04'&&g.name==='Dragon Age: The Veilguard').flatMap(g=>g.profiles);
  assert.equal(kgStar.reduce((sum,p)=>sum+p[2].length,0),183);
  assert.equal(kgIndiana.reduce((sum,p)=>sum+p[2].length,0),69);
  assert.equal(kgDragon.reduce((sum,p)=>sum+p[2].length,0),69);
  assert.ok([...kgStar,...kgIndiana].every(p=>profileRtMode(p)==='required'));
  assert.ok(kgDragon.every(profileHasNoRayTracing));
  for (const [q,source,count] of [['doom: the dark ages','TechSpot',210],['star wars outlaws','TechSpot',84],['indiana jones y el gran círculo','ComputerBase',40]]){
    const hits=filterGames({query:q+' '+source});
    // El filtro textual acepta cadenas contiguas; se comprueba por separado la fuente.
    const profiles=filterGames({query:q}).filter(({game})=>({ts:'TechSpot',cb:'ComputerBase',kg:'KitGuru'})[game.lab]===source&&game.name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()===q.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()).flatMap(({game,profiles})=>profiles.map(i=>game.profiles[i]));
    assert.equal(profiles.reduce((sum,p)=>sum+p[2].length,0),count);
    assert.ok(profiles.every(p=>profileRtMode(p)==='required'));
    assert.equal(hits.length,filterGames({query:q+' '+source,rayTracing:'on'}).length);
  }
  assert.equal(profileRtMode(['1440p','RT desactivado',[]]),'unknown','sin metadato no se interpreta texto como evidencia');
  assert.equal(profileHasNoRayTracing(['1440p','Ultra',[],'unknown']),false);
  assert.equal(profileHasRayTracing(['1440p','Ultra',[],'unknown']),false);
  assert.equal(filterGames({query:'star wars outlaws',rayTracing:'off'}).length,0);
  assert.ok(filterGames({query:'star wars outlaws',resolution:'4K',rayTracing:'on',gpuModel:'RTX 5070',recentOnly:true}).length);
  const uncertain=filterGames({query:'Dragon Age: The Veilguard TechSpot 06/2025'});
  assert.ok(uncertain.length);
  assert.equal(filterGames({query:'Dragon Age: The Veilguard TechSpot 06/2025',rayTracing:'off'}).length,0);
  assert.equal(filterGames({query:'Dragon Age: The Veilguard TechSpot 06/2025',rayTracing:'on'}).length,0);
});

test('ComputerBase Valorant UE5, Hunt 1896 y Palworld: RT explícitamente no disponible en la fuente',()=>{
  for(const [campaign,count] of [['cb-valorant-2025-08-05',30],['cb-hunt-2024-08',45],['cb-palworld-2024-05-13',65]]){
    const game=games.find(g=>g.campaign===campaign);
    assert.equal(game.profiles.reduce((sum,p)=>sum+p[2].length,0),count);
    assert.ok(game.profiles.every(profileHasNoRayTracing));
    const off=filterGames({query:game.name,rayTracing:'off'}).find(x=>x.game.campaign===campaign);
    assert.deepEqual(off.profiles,game.profiles.map((_,i)=>i));
    assert.ok(!filterGames({query:game.name,rayTracing:'on'}).some(x=>x.game.campaign===campaign));
  }
});

test('la campaña reciente nunca oculta juegos que cumplen los filtros combinados',()=>{
  const key=name=>name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
  const names=arr=>[...new Set(arr.map(x=>key(benchmarkTitle(x.game.name))))].sort();
  for(const resolution of ['1080p','1440p','4K','UWQHD'])for(const rayTracing of ['all','on','off'])for(const gpuModel of gpuModels()){
    const opts={resolution,rayTracing,gpuModel};
    const available=filterGames(opts).filter(({game})=>Number(game.date.match(/\d{4}/)?.[0])>=2025);
    const recent=filterGames({...opts,recentOnly:true});
    assert.deepEqual(names(recent),names(available),JSON.stringify(opts));
    assert.equal(recent.length,names(recent).length);
  }
});

test('recientes con dos GPU conserva la campaña reciente que midió ambas',()=>{
  const opts={resolution:'1440p',gpuModel:'RX 9060 XT 16 GB',compareModel:'RTX 5060 Ti 8 GB'};
  const expected=new Set(filterGames(opts).filter(({game})=>Number(game.date.match(/\d{4}/)?.[0])>=2025).map(x=>benchmarkTitle(x.game.name)));
  const recent=filterGames({...opts,recentOnly:true});
  assert.ok(expected.size>5);
  assert.deepEqual(new Set(recent.map(x=>benchmarkTitle(x.game.name))),expected);
  for(const {game,profiles} of recent)for(const pos of profiles){
    const rows=game.profiles[pos][2];
    assert.ok(rows.some(r=>r[0]===opts.gpuModel)&&rows.some(r=>r[0]===opts.compareModel));
  }
  const overview=gpuPerformanceOverview(opts.gpuModel,{resolution:opts.resolution,compareModel:opts.compareModel,recentOnly:true});
  assert.deepEqual(new Set(overview.rows.map(r=>benchmarkTitle(r.game.name))),expected);
});

test('los alias del mismo juego no duplican campañas recientes ni votos de rendimiento',()=>{
  const results=filterGames({recentOnly:true});
  for(const name of ['Alan Wake 2','Indiana Jones y el Gran Círculo','Kingdom Come: Deliverance 2','Stalker 2: Heart of Chornobyl','Warhammer 40,000: Space Marine 2','Senua’s Saga: Hellblade II']){
    assert.ok(results.filter(x=>benchmarkTitle(x.game.name)===name).length<=1,name);
  }
  assert.equal(benchmarkTitle('Cyberpunk 2077: Phantom Liberty'),'Cyberpunk 2077: Phantom Liberty','no unir expansiones por título parecido');
});

test('la media geométrica da un voto por título aunque se mida con dos nombres',async()=>{
  const {gpuRatio}=await import('../public/performance-compare.js');
  const results=[['A',120,90],['B',60,45]];
  const samples=[
    {name:'Alan Wake 2',profiles:[['1440p','Alto',results,'off']]},
    {name:'Alan Wake II',profiles:[['4K','Alto',results,'off']]},
    {name:'Cyberpunk 2077',profiles:[['1440p','Alto',[['A',60,45],['B',120,90]],'off']]}
  ];
  assert.deepEqual(gpuRatio(samples,'A','B'),{ratio:1,count:3,games:2});
});

test('Indiana Jones separa los perfiles de texturas reducidas de la prueba normal',()=>{
  const game=games.find(g=>g.campaign==='cb-rtx5060-2025-06-02'&&g.name==='Indiana Jones y el Gran Círculo');
  assert.equal(game.profiles.length,4);
  for(const res of ['1080p','1440p']){
    const normal=game.profiles.find(p=>p[0]===res&&!p[1].includes('texturas medias'));
    const reduced=game.profiles.find(p=>p[0]===res&&p[1].includes('texturas medias'));
    assert.ok(normal&&reduced);
    assert.ok(!normal[2].some(r=>r[0]==='RTX 5060 Ti 8 GB'));
    assert.deepEqual(reduced[2].map(r=>r[0]),['RTX 5060 Ti 8 GB']);
  }
  const newer=games.find(g=>g.campaign==='cb-parcours-2026'&&g.name==='Indiana Jones and the Great Circle');
  assert.equal(newer.profiles.length,4);
  const reduced=newer.profiles.find(p=>p[1].includes('texturas bajas'));
  assert.deepEqual(new Set(reduced[2].map(r=>r[0])),new Set(['RTX 4060','RX 7600']));
  assert.ok(newer.profiles.filter(p=>p!==reduced).every(p=>!p[2].some(r=>['RTX 4060','RX 7600'].includes(r[0]))));
});

test('Fortnite 1080p Alto: la media de RTX 4070 Ti Super coincide con la gráfica original',()=>{
  const game=games.find(g=>g.campaign==='cb-fortnite-2024-04-19');
  assert.deepEqual(game.profiles[0][2].find(r=>r[0]==='RTX 4070 Ti Super'),['RTX 4070 Ti Super',156.1,111.1]);
});

test('Pragmata: percentil exacto de RTX 4090 y exclusión de resultados con errores gráficos',()=>{
  const game=games.find(g=>g.campaign==='cb-parcours-2026'&&g.name==='Pragmata');
  const index=games.indexOf(game);
  const qhd=game.profiles.filter(p=>p[0]==='1440p');
  assert.equal(qhd.length,2);
  assert.deepEqual(qhd[0][2].find(r=>r[0]==='RTX 4090'),['RTX 4090',166.9,145.3]);
  for(const p of qhd){
    assert.equal(p[2].length,13);
    for(const gpu of ['RTX 4060','RX 7600'])assert.ok(!p[2].some(r=>r[0]===gpu));
    const plan=gamingPlan(index,game.profiles.indexOf(p),60,'average');
    assert.ok(plan);
    assert.ok(plan.options.every(r=>!['RTX 4060','RX 7600'].includes(r.model)));
  }
  for(const gpu of ['RTX 4060','RX 7600']){
    assert.ok(!filterGames({query:'Pragmata',resolution:'1440p',gpuModel:gpu}).some(x=>x.game===game));
    assert.ok(!gpuPerformanceOverview(gpu,{query:'Pragmata',resolution:'1440p'}).rows.some(x=>x.game===game));
  }
  assert.match(game.doc.settings,/errores gráficos de VRAM/);
});

test('Battlefield 6 al lanzamiento: TechSpot contrasta TAA nativo sin RT por hardware',()=>{
  const game=games.find(g=>g.campaign==='ts-battlefield6-2025-10-09');
  assert.equal(game.profiles.length,6);
  assert.equal(game.profiles.reduce((s,p)=>s+p[2].length,0),246);
  assert.ok(game.profiles.every(profileHasNoRayTracing));
  const rows=filterGames({query:'Battlefield 6',rayTracing:'off'});
  assert.ok(rows.some(x=>x.game===game));
  assert.deepEqual(game.profiles[0][2][0],['RTX 5090',238,155]);
});

test('Borderlands 4 al lanzamiento: TechSpot contrasta TSR nativo sin RT por hardware',()=>{
  const game=games.find(g=>g.campaign==='ts-borderlands4-2025-09-14');
  assert.equal(game.profiles.length,6);
  assert.equal(game.profiles.reduce((s,p)=>s+p[2].length,0),240);
  assert.ok(game.profiles.every(p=>profileHasNoRayTracing(p)&&p[1].endsWith('TSR nativo')));
  assert.ok(filterGames({query:'Borderlands 4',rayTracing:'off'}).some(x=>x.game===game));
  assert.deepEqual(game.profiles[0][2][0],['RTX 5090',101,87]);
  assert.match(game.doc.settings,/Lumen por software/);
});

test('RTX 5070 TechSpot: ausencia de RT por hardware no equivale a ausencia de Lumen software',()=>{
  const campaign=games.filter(g=>g.campaign==='ts-rtx5070-2025-03-04');
  const off=['Marvel Rivals','S.T.A.L.K.E.R. 2: Heart of Chornobyl','Counter-Strike 2','The Last of Us Part I','Starfield'];
  let count=0;
  for(const name of off){
    const game=campaign.find(g=>g.name===name);
    assert.ok(game.profiles.every(profileHasNoRayTracing),name);
    count+=game.profiles.reduce((n,p)=>n+p[2].length,0);
    if(name==='Marvel Rivals'||name.startsWith('S.T.A.L.K.E.R.'))assert.ok(game.profiles.every(p=>p[1].includes('Lumen software')));
  }
  assert.equal(count,140);
  assert.ok(campaign.find(x=>x.name==='Hogwarts Legacy').profiles.every(p=>profileRtMode(p)==='unknown'));
});

test('RTX 5070 TechSpot: documenta el límite CPU, el fallo 4K y las dos métricas de Indiana Jones',()=>{
  const campaign=games.filter(g=>g.campaign==='ts-rtx5070-2025-03-04');
  const rt=campaign.flatMap(g=>g.profiles.filter(profileHasRayTracing));
  assert.equal(rt.reduce((sum,p)=>sum+p[2].length,0),191);
  const spider=campaign.find(g=>g.name==="Marvel's Spider-Man Remastered");
  assert.match(benchmarkDocumentation(spider,spider.profiles[0],'RTX 5070').find(([key])=>key==='Ajustes y advertencias')[1],/límite de CPU a 1440p/);
  const indy=campaign.find(g=>g.name==='Indiana Jones and the Great Circle');
  assert.deepEqual(indy.profiles[0][2].find(row=>row[0]==='RTX 5070'),['RTX 5070',13,7]);
  assert.equal(indy.profiles[1][2].length,9);
  for(const name of ['RTX 5070','RTX 4070 Ti','RTX 4070 Super','RTX 4070','RTX 3070'])assert.ok(!indy.profiles[1][2].some(row=>row[0]===name),name);
  assert.match(benchmarkDocumentation(indy,indy.profiles[1],'RTX 5070').find(([key])=>key==='Ajustes y advertencias')[1],/a 4K el juego no arranca/);
  assert.match(indy.doc.settings,/excluye este juego de su media RT/);
  const cp=campaign.find(g=>g.name==='Cyberpunk 2077: Phantom Liberty');
  assert.match(cp.doc.settings,/Raster:.*perfiles RT Ultra/);
});

test('RTX 5060 Ti 16 GB de TechSpot: diferencia Lumen software de RT por hardware',()=>{
  const campaign=games.filter(g=>g.campaign==='ts-rtx5060ti16-2025-04-16');
  const mr=campaign.find(g=>g.name==='Marvel Rivals');
  const cs=campaign.find(g=>g.name==='Counter-Strike 2');
  assert.ok(mr.profiles.every(p=>profileHasNoRayTracing(p)&&p[1].includes('Lumen software')));
  assert.ok(cs.profiles.every(profileHasNoRayTracing));
  assert.equal([...mr.profiles,...cs.profiles].reduce((n,p)=>n+p[2].length,0),88);
  assert.ok(campaign.find(x=>x.name==='Star Wars Jedi: Survivor').profiles.every(p=>profileRtMode(p)==='unknown'));
  assert.ok(campaign.find(x=>x.name==='A Plague Tale: Requiem').profiles.every(p=>profileRtMode(p)==='unknown'));
});

test('KitGuru Forza Horizon 5 en las dos campañas de marzo: filas 1080p no intercambiadas y RT sin acreditar',()=>{
  const campaigns=['kg-rtx5070-2025-03-04','kg-rx9070xt-2025-03-05'];
  let count=0;
  for(const campaign of campaigns){
    const game=games.find(g=>g.campaign===campaign&&g.name==='Forza Horizon 5');
    const p=game.profiles.find(p=>p[0]==='1080p');
    assert.deepEqual(p[2].find(r=>r[0]==='RTX 5080'),['RTX 5080',212.8,183.9]);
    assert.deepEqual(p[2].find(r=>r[0]==='RX 7900 XTX'),['RX 7900 XTX',210.8,179.9]);
    assert.ok(game.profiles.every(p=>profileRtMode(p)==='unknown'&&!profileHasNoRayTracing(p)));
    assert.match(game.doc.settings,/RT por hardware no acreditado/);
    count+=game.profiles.reduce((n,p)=>n+p[2].length,0);
  }
  assert.equal(count,90);
});

test('KitGuru marzo 2025 no pondera dos veces la misma pareja verificada', async () => {
  const {gpuRatio} = await import('../public/performance-compare.js');
  const first = 'kg-rtx5070-2025-03-04', second = 'kg-rx9070xt-2025-03-05';
  const base = {name: 'Alan Wake II', campaign: first, profiles: [['1080p', 'Alto', [['A', 120, 90], ['B', 60, 45]], 'off']]};
  const repeated = {...base, campaign: second};
  const different = {...base, campaign: second, profiles: [['1440p', 'Alto', [['A', 60, 45], ['B', 60, 45]], 'off']]};
  const third = {...base, campaign: 'other-independent-review', profiles: [['4K', 'Alto', [['A', 60, 45], ['B', 120, 90]], 'off']]};
  assert.deepEqual(gpuRatio([base, repeated, different, third], 'A', 'B'), {ratio: 1, count: 3, games: 1});
  assert.deepEqual(gpuRatio([repeated, base, different, third], 'A', 'B'), {ratio: 1, count: 3, games: 1});
  assert.equal(gpuRatio([base, {...base, campaign: 'other-independent-review'}], 'A', 'B').count, 2);
  assert.equal(gpuRatio([base, {...repeated, profiles: [['1080p', 'Alto', [['A', 120, 89], ['B', 60, 45]], 'off']]}], 'A', 'B').count, 2);
  assert.equal(gpuRatio([base, {...repeated, profiles: [['1080p', 'Alto', [['A', 120, 90], ['B', 60, 45]], 'on']]}], 'A', 'B').count, 2);
  const old = games.filter(g => g.campaign === first), next = games.filter(g => g.campaign === second);
  let rows = 0;
  for (const g of old) for (const p of g.profiles) {
    const q = next.find(h => h.name === g.name).profiles.find(q => q[0] === p[0] && q[1] === p[1] && q[3] === p[3]);
    assert.ok(q, g.name);
    for (const row of p[2]) {
      assert.deepEqual(q[2].find(r => r[0] === row[0]), row);
      rows++;
    }
  }
  assert.equal(rows, 1032);
  const pair = ['RTX 5090', 'RTX 4090'];
  assert.equal(gpuRatio([...old, ...next], ...pair).count, gpuRatio(next, ...pair).count);
});
