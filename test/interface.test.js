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
test('solo se muestran piezas reales y el total queda sin calcular sin ofertas',async t=>{
  init(t);
  localStorage.setItem('pc-gaming-es-v2',JSON.stringify({budget:950,selection:{cpu:'cpu5'}}));
  await import('../public/app.js');
  const q=s=>document.querySelector(s);
  assert.match(document.title,/^PiezaClave\b/);
  assert.equal(q('#real-builder h1').textContent,'Monta tu PC');
  assert.equal(document.querySelectorAll('#real-build-slots .real-slot').length,8);
  assert.match(q('#real-build-price').textContent,/Total no disponible/);
  assert.equal(document.querySelectorAll('#real-summary .real-price-state').length,8);
  assert.ok([...document.querySelectorAll('.real-price-state')].every(x=>x.textContent==='Sin precio verificado'));
  assert.ok(document.querySelectorAll('#real-parts .real-price-state').length>0);
  assert.equal(q('#parts,#demo-precios,#premontados,#budget,.mobile-cart'),null);
  assert.doesNotMatch(q('main').textContent,/Tienda demo|PC Delta|PC Órbita|€/);
});

test('la portada solicita el CSS y el script de su misma versión',()=>{
  const dom=new JSDOM(markup);
  try{
    const d=dom.window.document;
    const version=d.querySelector('footer').textContent.match(/v([0-9.]+)/)?.[1];
    assert.ok(version);
    assert.equal(d.querySelector('link[rel=stylesheet]').getAttribute('href'),'/style.css?v='+version);
    assert.equal(d.querySelector('script[type=module]').getAttribute('src'),'/app.js?v='+version);
  }finally{dom.window.close();}
});

test('la vista HTML exportada funciona sin servidor ni recursos externos',async ()=>{
  const {execFileSync}=await import('node:child_process');
  execFileSync(process.execPath,['scripts/build.mjs'],{cwd:new URL('../',import.meta.url)});
  const html=await readFile(new URL('../dist/PiezaClave.html',import.meta.url),'utf8');
  assert.doesNotMatch(html,/<script[^>]+src=|<link[^>]+rel="stylesheet"/);
  const preview=new JSDOM(html,{url:'file:///demo/PiezaClave.html',runScripts:'dangerously'});
  try{
    assert.match(preview.window.document.title,/^PiezaClave\b/);
    const d=preview.window.document;
    assert.equal(d.querySelectorAll('#real-build-slots .real-slot').length,8);
    assert.equal(d.querySelector('#demo-precios,#premontados,#budget'),null);
    assert.match(d.querySelector('#real-build-price').textContent,/Total no disponible/);
    d.querySelector('[data-real-preset="am4"]').click();
    assert.match(d.querySelector('#real-slot-gpu').textContent,/RTX 5060/);
    assert.doesNotMatch(html,/Tienda demo|PC Delta|PC Órbita|pc-gaming-es-v2|id="demo-precios"/);
  }finally{preview.window.close();}
});
