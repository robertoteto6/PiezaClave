import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {gpuSummaryModule,gpuSummary} from '../scripts/generate-gpu-summary.mjs';
import {realProducts} from '../public/real-catalog.js';
import {bestTest,gameTitles,games,gpuModelForPart} from '../public/gaming.js';
import {gpuSummaryOf,partFacts} from '../public/part-facts.js';

test('el resumen de pruebas por gráfica está al día con gaming-data.js',async ()=>{
  const saved=await readFile(new URL('../public/gpu-summary-data.js',import.meta.url),'utf8');
  assert.equal(saved,gpuSummaryModule(),'ejecuta npm run gpu:summary');
});

test('cada cifra del resumen existe en una prueba publicada',()=>{
  let checked=0;
  for(const [model,,,,resolution,sample] of gpuSummary())for(const [title,fps] of sample){
    const names=gameTitles.get(title);
    assert.ok(games.some(game=>names.includes(game.name)&&game.profiles.some(([res,,rows])=>
      res===resolution&&rows.some(([name,average])=>name===model&&Math.round(average)===fps))),model+' · '+title);
    checked++;
  }
  assert.ok(checked>80);
});

test('la prueba de un juego es la que mide más gráficas en esa resolución',()=>{
  const battlefield=bestTest(gameTitles.get('Battlefield 6'),'1440p');
  assert.equal(battlefield.count,41);
  // Se enseña la calidad alta, no la máxima que casi nadie usa; el nivel recomendado sí sale de la exigente.
  const quality=test=>test.game.profiles[test.profile][1];
  assert.match(quality(battlefield),/^High/);
  assert.match(quality(bestTest(gameTitles.get('Battlefield 6'),'1440p',true)),/^Overkill/);
  for(const [model,,,,,sample] of gpuSummary())for(const [title,,label] of sample)assert.ok(label&&!/^(?:High|Overkill)/.test(label),model+' '+title);
  assert.equal(bestTest(gameTitles.get('Valorant'),'1080p'),null);
  const titles=[...gameTitles.keys()];
  assert.ok(titles.includes('Alan Wake 2')&&!titles.includes('Alan Wake II'));
});

test('el resumen reconoce las mismas gráficas que el generador',()=>{
  for(const part of realProducts)if(part.type==='gpu')assert.equal(gpuSummaryOf(part)?.model??null,gpuModelForPart(part),part.id);
});

test('todas las piezas tienen datos cortos y legibles',()=>{
  for(const part of realProducts){
    const text=partFacts(part);
    // Las fichas informativas pueden no documentar la memoria.
    if(!part.browseOnly)assert.ok(text.length>2,part.id);
    assert.doesNotMatch(text,/undefined|null|NaN/,part.id+': '+text);
  }
  const facts=id=>partFacts(realProducts.find(part=>part.id===id));
  assert.equal(facts('asus-5070-dual-oc'),'12 GB de memoria · para jugar a 1440p');
  assert.equal(facts('seagate-st24000dm001'),'24 TB · disco duro');
});

test('sin resolución recomendada, solo se anuncia «para empezar» si todos los juegos llegan a 60 FPS', async () => {
  const {gpuPlayable} = await import('../public/part-facts.js');
  const of = id => gpuPlayable(realProducts.find(part => part.id === id));
  assert.deepEqual(of('asus-5070-dual-oc'), {verb: 'jugar', resolution: '1440p'});
  // Menos de ocho juegos medidos: no se recomienda, pero tampoco es cara «la más barata».
  assert.deepEqual(of('asus-dual-rtx3050-o8g'), {verb: 'empezar', resolution: '1080p'});
  // La A380 da 29 FPS en Fortnite y la 5050 48 en Battlefield 6: no se anuncian.
  assert.equal(of('asrock-a380-challenger-itx'), null);
  assert.equal(of('asus-dual-5050-o8g'), null);
  for (const part of realProducts) {
    if (part.type !== 'gpu' || gpuPlayable(part)?.verb !== 'empezar') continue;
    assert.ok(gpuSummaryOf(part).games.every(([, fps]) => fps >= 60), part.id);
  }
});
