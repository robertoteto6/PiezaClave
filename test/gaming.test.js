import {test} from 'node:test';
import assert from 'node:assert/strict';
import {compareGaming,gamingCsv,upgradeProfiles,upgradeSuggestions,games,gamingPlan,budgetPlan,gamingCents,gamingBuildKey} from '../public/gaming.js';
import {realProducts,realChecks,realPresets} from '../public/real-catalog.js';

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
  assert.equal(total,2878);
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
  assert.equal(games.length,59);
  assert.equal(new Set(games.map(game=>game.name)).size,57); // 23 del parcours 2026, 2 ya estaban en campañas anteriores
  assert.equal(games.flatMap(game=>game.profiles).length,201);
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
  assert.deepEqual(totals,{cb:2718,ts:100,kg:60});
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
  const build=realPresets.am5;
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
  assert.ok(csv.includes('"94.9","Percentil","71.6"'));
});
