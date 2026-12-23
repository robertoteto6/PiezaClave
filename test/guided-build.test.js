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
