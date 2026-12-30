import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {JSDOM} from 'jsdom';
import * as core from '../public/real-catalog-core.js?v=3.49';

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
  assert.fail('tiempo de espera agotado esperando la carga diferida de la vista previa');
}

test('la vista previa 4K carga los bloques que faltan sin cambiar el montaje y aplica al confirmar',async t=>{
  const dom=initDom(t);
  await import('../public/app.js?lazy-preset-preview');
  const q=selector=>document.querySelector(selector);
  const models=()=>[...document.querySelectorAll('#real-build-slots .real-slot-model')].map(node=>node.textContent);
  const preview=q('#real-preset-preview');
  const choice=q('#real-preset-preview-choice'), count=q('#real-preset-preview-count');
  const apply=q('#real-preset-preview-apply');
  await waitFor(()=>choice.options.length===6);
  const before=models();
  for(const type of ['cpu','gpu','board','ram','ssd','psu','case','cooler']){
    assert.equal(core.isChunkLoaded(type),false,type+' no se pide al inicio');
  }
  preview.open=true;
  preview.dispatchEvent(new dom.window.Event('toggle'));
  choice.value='4k';
  choice.dispatchEvent(new dom.window.Event('change',{bubbles:true}));
  assert.equal(count.textContent,'Cargando ejemplo…');
  assert.equal(apply.disabled,true);
  assert.equal(apply.getAttribute('aria-busy'),'true');
  assert.equal(preview.querySelectorAll('#real-preset-preview-parts li').length,0);
  assert.deepEqual(models(),before);
  await waitFor(()=>count.textContent==='Cambiarían 6 de 8 piezas.'&&!apply.disabled&&!apply.hasAttribute('aria-busy'));
  assert.equal(preview.querySelectorAll('#real-preset-preview-parts li').length,6);
  assert.equal(preview.querySelector('#real-preset-preview-checks').hidden,false);
  assert.match(preview.querySelector('#real-preset-preview-checks').textContent,/USB-C frontal de la caja admite 10 Gbit\/s.*limita la velocidad a 5 Gbit\/s/);
  assert.deepEqual(models(),before);
  for(const type of ['cpu','gpu','board','ssd','psu'])assert.equal(core.isChunkLoaded(type),true,type+' cargado');
  apply.click();
  const card4k=document.querySelector('[data-real-preset="4k"]');
  assert.equal(preview.open,false);
  assert.equal(card4k.getAttribute('aria-pressed'),'true');
  assert.equal(q('#real-preset-status').textContent,'Ejemplo cargado: Jugar en 4K.');
  assert.equal(q('#real-preset-undo').hidden,false);
  assert.equal(document.activeElement,card4k);
  assert.equal(card4k.hasAttribute('aria-busy'),false);
  assert.match(q('#real-slot-gpu').textContent,/RTX 5070 Ti/);
});
