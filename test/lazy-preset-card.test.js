import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {JSDOM} from 'jsdom';
import * as core from '../public/real-catalog-core.js?v=3.43';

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
  const cards=[...document.querySelectorAll('[data-real-preset]')];
  assert.equal(cards.length,4);
  assert.deepEqual(cards.map(button=>button.getAttribute('aria-label')),[
    'Gaming 1080p · AM4','Gaming 1440p · AM5','Gaming 4K · AM5','Compacto · Mini-ITX'
  ]);
  assert.deepEqual(cards.map(button=>button.querySelector('.real-preset-spec').textContent),[
    'RTX 5060 · 16 GB DDR4','RTX 5070 · 32 GB DDR5','RTX 5080 · 32 GB DDR5','RTX 5070 · 32 GB DDR5'
  ]);
  const before=models();
  const card4k=cards.find(button=>button.dataset.realPreset==='4k'), am5=cards.find(button=>button.dataset.realPreset==='am5');
  assert.equal(am5.getAttribute('aria-pressed'),'true');
  card4k.click();
  assert.equal(card4k.getAttribute('aria-busy'),'true');
  assert.equal(q('#real-preset-status').textContent,'Cargando ejemplo…');
  assert.deepEqual(models(),before);
  await waitFor(()=>q('#real-preset-status').textContent==='Ejemplo cargado: Gaming 4K · AM5.'&&!card4k.hasAttribute('aria-busy'));
  assert.equal(card4k.getAttribute('aria-pressed'),'true');
  assert.equal(am5.getAttribute('aria-pressed'),'false');
  assert.equal(card4k.querySelector('.real-preset-current').hidden,false);
  assert.match(q('#real-slot-gpu').textContent,/RTX 5080/);
  assert.match(q('#real-slot-case').textContent,/North XL/);
  for(const type of ['gpu','board','psu','case','cooler'])assert.equal(core.isChunkLoaded(type),true,type+' cargado');
  for(const type of ['cpu','ram','ssd'])assert.equal(core.isChunkLoaded(type),false,type+' sigue diferido');
  assert.equal(q('#real-preset-undo').hidden,false);
  assert.deepEqual(core.realChecks({...core.realPresets['4k']}),{issues:[],warnings:[],count:8});
  q('#real-preset-undo').click();
  assert.equal(q('#real-preset-status').textContent,'Montaje anterior recuperado.');
  assert.equal(am5.getAttribute('aria-pressed'),'true');
  assert.equal(card4k.getAttribute('aria-pressed'),'false');
  assert.equal(q('#real-preset-undo').hidden,true);
  assert.deepEqual(models(),before);
  card4k.click();
  assert.equal(q('#real-preset-status').textContent,'Ejemplo cargado: Gaming 4K · AM5.');
  assert.equal(card4k.getAttribute('aria-pressed'),'true');
  assert.equal(card4k.hasAttribute('aria-busy'),false);
});
