import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {JSDOM} from 'jsdom';
import * as core from '../public/real-catalog-core.js?v=3.49';
import {exampleBuilds} from '../public/example-builds.js?v=3.49';

const markup=await readFile(new URL('../public/index.html',import.meta.url),'utf8');

function initDom(context,url='https://configurador.test/#real-builder'){
  const dom=new JSDOM(markup,{url});
  const names=['document','location','history','navigator','localStorage','confirm'];
  const old=Object.fromEntries(names.map(key=>[key,Object.getOwnPropertyDescriptor(globalThis,key)]));
  for(const key of names)Object.defineProperty(globalThis,key,{
    configurable:true,value:key==='confirm'?()=>true:dom.window[key]
  });
  context.after(()=>{
    for(const key of names)if(old[key])Object.defineProperty(globalThis,key,old[key]);else delete globalThis[key];
    dom.window.close();
  });
  return dom;
}

async function waitFor(fn,timeout=3000){
  const start=Date.now();
  while(Date.now()-start<timeout){
    if(fn())return;
    await new Promise(resolve=>setTimeout(resolve,10));
  }
  assert.fail('tiempo de espera agotado esperando la carga diferida del ejemplo');
}

test('el ejemplo 4K carga solo los bloques que faltan, se aplica al terminar y permite deshacer',async t=>{
  initDom(t);
  await import('../public/app.js?lazy-preset-card');
  const q=selector=>document.querySelector(selector);
  const models=()=>[...document.querySelectorAll('#real-build-slots .real-slot-model')].map(node=>node.textContent);
  for(const type of ['cpu','gpu','board','ram','ssd','psu','case','cooler']){
    assert.equal(core.isChunkLoaded(type),false,type+' no se pide al inicio');
  }
  await waitFor(()=>q('[data-real-preset]'));
  const cards=[...document.querySelectorAll('[data-real-preset]')];
  assert.equal(cards.length,6);
  assert.deepEqual(cards.map(button=>button.getAttribute('aria-label')),[
    'Empezar a jugar','Un PC pequeño','Jugar y hacer directos','Jugar en 1440p','Vídeo, foto y 3D','Jugar en 4K'
  ]);
  for(const card of cards)assert.ok(card.querySelector('.real-preset-use').textContent&&card.querySelector('.real-preset-spec').textContent);
  const before=models();
  const card4k=cards.find(button=>button.dataset.realPreset==='4k'), am5=cards.find(button=>button.dataset.realPreset==='am5');
  assert.equal(am5.getAttribute('aria-pressed'),'true');
  card4k.click();
  assert.equal(card4k.getAttribute('aria-busy'),'true');
  assert.equal(q('#real-preset-status').textContent,'Cargando ejemplo…');
  assert.deepEqual(models(),before);
  await waitFor(()=>q('#real-preset-status').textContent==='Ejemplo cargado: Jugar en 4K.'&&!card4k.hasAttribute('aria-busy'));
  assert.equal(card4k.getAttribute('aria-pressed'),'true');
  assert.equal(am5.getAttribute('aria-pressed'),'false');
  assert.equal(card4k.querySelector('.real-preset-current').hidden,false);
  assert.match(q('#real-slot-gpu').textContent,/RTX 5070 Ti/);
  for(const type of ['cpu','gpu','board','ssd','psu'])assert.equal(core.isChunkLoaded(type),true,type+' cargado');
  for(const type of ['ram','case','cooler'])assert.equal(core.isChunkLoaded(type),false,type+' sigue diferido');
  assert.equal(q('#real-preset-undo').hidden,false);
  assert.deepEqual(core.realChecks(exampleBuilds.find(({key})=>key==='4k').build),{issues:[],warnings:['El USB-C frontal de la caja admite 10 Gbit/s, pero el conector de la placa limita la velocidad a 5 Gbit/s.'],count:8});
  q('#real-preset-undo').click();
  assert.equal(q('#real-preset-status').textContent,'Montaje anterior recuperado.');
  assert.equal(am5.getAttribute('aria-pressed'),'true');
  assert.equal(card4k.getAttribute('aria-pressed'),'false');
  assert.equal(q('#real-preset-undo').hidden,true);
  assert.deepEqual(models(),before);
  card4k.click();
  assert.equal(q('#real-preset-status').textContent,'Ejemplo cargado: Jugar en 4K.');
  assert.equal(card4k.getAttribute('aria-pressed'),'true');
  assert.equal(card4k.hasAttribute('aria-busy'),false);
});
