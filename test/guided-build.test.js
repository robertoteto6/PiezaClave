import {test} from 'node:test';
import assert from 'node:assert/strict';
import {emptySlot,realById,realChecks,realProducts,loadFullCatalog} from '../public/real-catalog-core.js?v=3.49';
import {choosePart,guideSteps,stepOptions} from '../public/guided-build.js?v=3.49';
import {fixedBuilds} from './fixtures/fixed-builds.js';

await loadFullCatalog({withImages:false});
// Precio inventado y estable para todo el catálogo: por orden de ficha.
const priced={};
realProducts.forEach((part,i)=>{if(!part.browseOnly)(priced[part.type]??=[]).push({part,total:1000+i});});
const empty=Object.fromEntries(guideSteps.map(({slot})=>[slot,emptySlot]));
const stepOf=slot=>guideSteps.findIndex(step=>step.slot===slot);

for(const choice of [0,1,2])test('la opción '+(choice+1)+' de cada paso lleva a un PC completo sin conflictos ni avisos',()=>{
  let build=empty;
  for(let step=0;step<guideSteps.length;step++){
    const options=stepOptions(build,step,priced);
    assert.equal(options.length,3,guideSteps[step].slot);
    assert.equal(new Set(options.map(({part})=>part.id)).size,3);
    assert.deepEqual(options.map(({total})=>total),options.map(({total})=>total).sort((a,b)=>a-b));
    const {next,dropped}=choosePart(build,step,options[choice].part.id);
    assert.deepEqual(dropped,[]);
    build=next;
  }
  const {issues,warnings,count}=realChecks(build);
  assert.deepEqual([issues,warnings,count],[[],[],8]);
});

test('al volver atrás se puede cambiar de plataforma y se quitan solo las piezas que ya no sirven',()=>{
  const options=stepOptions(fixedBuilds.am4,0,priced);
  assert.ok(options.some(({part})=>part.spec.socket==='AM5'));
  const {next,dropped}=choosePart(fixedBuilds.am4,0,'ryzen-7800x3d');
  assert.deepEqual([...dropped].sort(),['board','ram']);
  assert.equal(next.gpu,fixedBuilds.am4.gpu);
  assert.deepEqual(realChecks(next).issues,[]);
  assert.ok(stepOptions(next,stepOf('board'),priced).every(({part})=>part.spec.socket==='AM5'));
});

test('sin ofertas que encajen no inventa opciones',()=>{
  assert.deepEqual(stepOptions(empty,0,{}),[]);
  const am4Only={board:priced.board.filter(({part})=>part.spec.socket==='AM4')};
  assert.deepEqual(stepOptions({...empty,cpu:'ryzen-7800x3d'},stepOf('board'),am4Only),[]);
  assert.ok(realById.has('ryzen-7800x3d'));
});

test('con un procesador equilibrado la primera gráfica no es ya de gama alta',()=>{
  const cheap=[['asus-5060-dual-oc',58000],['gigabyte-rx9060xt-gaming-oc',88000],['asus-5070-dual-oc',99000]].map(([id,total])=>({part:realById.get(id),total}));
  const options=stepOptions({...empty,cpu:'ryzen-7600x'},stepOf('gpu'),{...priced,gpu:cheap});
  assert.deepEqual(options.map(({label,part})=>[label,part.id]),[['Económica','asus-5060-dual-oc'],['Equilibrada','gigabyte-rx9060xt-gaming-oc'],['La más potente','asus-5070-dual-oc']]);
});

test('los FPS de las gráficas del paso salen de la misma prueba y no contradicen el orden',async()=>{
  const gaming=await import('../public/gaming.js?v=3.49'),{sharedGame}=await import('../public/games-view.js?v=3.49');
  const models=['RTX 5060','RTX 5070','RTX 5070 Ti'],found=sharedGame(gaming,models);
  const {rows}=gaming.bestTest(gaming.gameTitles.get(found.title),found.resolution);
  assert.deepEqual(found.fps,models.map(model=>Math.round(rows.find(([name])=>name===model)[1])));
  assert.deepEqual(found.fps,[...found.fps].sort((a,b)=>a-b));
  assert.equal(sharedGame(gaming,['RTX 5070','Modelo inventado']),null);
});
