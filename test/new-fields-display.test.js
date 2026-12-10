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
test('la ficha muestra PVP de lanzamiento, EAN y potencia solo cuando existen',async t=>{
  const dom=init(t);
  localStorage.setItem('pc-gaming-es-v2',JSON.stringify({budget:950,selection:{cpu:'cpu5'}}));
  await import('../public/app.js');
  const q=s=>document.querySelector(s);
  const search=q('#real-search');
  const cardFor=reference=>{
    search.value=reference;
    search.dispatchEvent(new dom.window.Event('input',{bubbles:true}));
    const cards=[...document.querySelectorAll('#real-parts .real-card')]
      .filter(card=>card.querySelector('.real-card-reference').textContent.includes(reference));
    assert.equal(cards.length,1,reference);
    return cards[0];
  };
  const y60=cardFor('CS-HYTE-Y60-WW');
  assert.match(y60.querySelector('.real-launch-price').textContent,/PVP oficial de lanzamiento: 199,99\sUS\$ \(2022\) · Precio de salida del fabricante, no una oferta actual\./);
  assert.match(y60.querySelector('.real-ean').textContent,/EAN: 1220000350380/);
  assert.equal(y60.querySelector('.real-power'),null);
  assert.equal(y60.querySelector('.real-price-state').textContent,'Sin precio verificado');
  const fractal=cardFor('FD-C-DEF7C-05');
  assert.equal(fractal.querySelector('.real-launch-price'),null);
  assert.match(fractal.querySelector('.real-ean').textContent,/EAN: 7340172702764/);
  const xeon=cardFor('W-3275');
  assert.equal(xeon.querySelector('.real-launch-price'),null);
  assert.equal(xeon.querySelector('.real-ean'),null);
  assert.equal(xeon.querySelector('.real-power').textContent,'TDP 205 W · 28 núcleos / 56 hilos · Boost hasta 4,6 GHz');
  const psu=cardFor('MPX-A503-AFAG-EG');
  assert.equal(psu.querySelector('.real-launch-price'),null);
  assert.equal(psu.querySelector('.real-ean'),null);
  assert.equal(psu.querySelector('.real-power').textContent,'80 PLUS Gold · ATX 3.1 · Modular');
});
