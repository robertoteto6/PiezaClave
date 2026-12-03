import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {JSDOM} from 'jsdom';
const markup=await readFile(new URL('../public/index.html',import.meta.url),'utf8');
function init(context){
  const dom=new JSDOM(markup,{url:'https://configurador.test/'});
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
test('la interfaz permite cambiar piezas, revisar avisos, ajustar presupuesto, ordenar y compartir',async t=>{
  const dom=init(t);
  localStorage.setItem('pc-gaming-es-v2',JSON.stringify({budget:950}));
  await import('../public/app.js');
  const q=s=>document.querySelector(s);
  assert.match(document.title,/^PiezaClave\b/);
  assert.equal(q('#budget').value,'950');
  assert.equal(q('.brand').getAttribute('aria-label'),'PiezaClave, inicio');
  assert.equal(q('footer span').textContent,'PiezaClave');
  assert.equal(document.querySelectorAll('#parts fieldset').length,8);
  assert.equal(document.querySelectorAll('#parts input:checked').length,8);
  assert.match(q('#compat').textContent,/Sin conflictos/);
  const alt=q('input[name="part-cpu"][value="cpu5"]');
  assert.match(alt.closest('label').textContent,/Añade \d+ conflictos?/);
  alt.click();
  assert.match(q('#compat').textContent,/zócalos distintos/);
  assert.equal(JSON.parse(localStorage.getItem('piezaclave-v2')).selection.cpu,'cpu5');
  q('[data-preset="alto"]').click();
  assert.match(q('#compat').textContent,/Sin conflictos/);
  assert.equal(q('[data-preset="alto"]').getAttribute('aria-pressed'),'true');
  const budget=q('#budget');budget.value='300';budget.dispatchEvent(new dom.window.Event('change'));
  assert.match(q('#budget-status').textContent,/por encima/);
  assert.match(q('#matches h3').textContent,/Órbita/);
  const mode=q('#prebuilt-sort');mode.value='price';mode.dispatchEvent(new dom.window.Event('change'));
  assert.match(q('#matches h3').textContent,/Delta/);
  q('#copy-build').click();
  assert.equal(new URL(q('#share-fallback').value).searchParams.get('budget'),'300');
  q('#reset-build').click();
  assert.equal(budget.value,'1000');
  assert.equal(q('input[name="part-cpu"]:checked').value,'cpu4');
});

test('la vista HTML exportada funciona sin servidor ni recursos externos',async ()=>{
  const {execFileSync}=await import('node:child_process');
  execFileSync(process.execPath,['scripts/build.mjs'],{cwd:new URL('../',import.meta.url)});
  const html=await readFile(new URL('../dist/PiezaClave-Demo.html',import.meta.url),'utf8');
  assert.doesNotMatch(html,/<script[^>]+src=|<link[^>]+rel="stylesheet"/);
  const preview=new JSDOM(html,{url:'file:///demo/PiezaClave-Demo.html',runScripts:'dangerously'});
  try{
    assert.match(preview.window.document.title,/^PiezaClave\b/);
    assert.equal(preview.window.document.querySelectorAll('#parts input:checked').length,8);
    preview.window.document.querySelector('[data-preset="alto"]').click();
    assert.match(preview.window.document.querySelector('#matches h3').textContent,/Órbita/);
    preview.window.document.querySelector('#copy-build').click();
    assert.match(preview.window.document.querySelector('#build-feedback').textContent,/HTTP o HTTPS/);
  }finally{preview.window.close();}
});
