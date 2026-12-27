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
async function waitFor(fn,timeout=2000){
  const start=Date.now();
  while(Date.now()-start<timeout){
    if(fn())return;
    await new Promise(resolve=>setTimeout(resolve,10));
  }
  assert.fail('tiempo de espera agotado esperando al catálogo diferido');
}
test('la ficha muestra la lista fija de características con el dato que falta como no especificado',async t=>{
  const dom=init(t);
  localStorage.setItem('pc-gaming-es-v2',JSON.stringify({budget:950,selection:{cpu:'cpu5'}}));
  await import('../public/app.js');
  const q=s=>document.querySelector(s);
  const search=q('#real-search');
  const rowsOf=(card,selector)=>new Map([...card.querySelectorAll(selector+' .real-spec-row')]
    .map(row=>[row.querySelector('dt').textContent,row.querySelector('dd').textContent]));
  const specRowsFor=async reference=>{
    search.value=reference;
    search.dispatchEvent(new dom.window.Event('input',{bubbles:true}));
    let cards=[];
    await waitFor(()=>{
      cards=[...document.querySelectorAll('#real-parts .real-card')]
        .filter(card=>card.dataset.reference.includes(reference));
      return cards.length===1;
    });
    return {
      card:cards[0],
      cardRows:rowsOf(cards[0],'.real-card-specs > .real-spec-grid'),
      detailRows:rowsOf(cards[0],'.real-spec-details .real-spec-grid')
    };
  };
  // La tarjeta ya no muestra el resumen: solo la tabla de características.
  const cardForExact=async reference=>{
    search.value=reference;
    search.dispatchEvent(new dom.window.Event('input',{bubbles:true}));
    let cards=[];
    await waitFor(()=>{
      cards=[...document.querySelectorAll('#real-parts .real-card')]
        .filter(card=>card.dataset.reference===reference);
      return cards.length===1;
    });
    return cards[0];
  };
  for(const reference of ['CS-HYTE-Y60-WW','DUAL-RTX5070-O12G','W-3275']){
    const card=await cardForExact(reference);
    assert.equal(card.querySelector('.real-card-specs > p'),null,reference);
    assert.ok(card.querySelector('.real-spec-grid'),reference);
  }
  const gpu=await cardForExact('DUAL-RTX5070-O12G');
  assert.equal(rowsOf(gpu,'.real-card-specs > .real-spec-grid').get('Memoria'),'12 GB GDDR7');
  // La tarjeta solo muestra lo esencial: EAN, PVP y criterio de la potencia van
  // en los detalles desplegables.
  const gpuCardRows=rowsOf(gpu,'.real-card-specs > .real-spec-grid');
  assert.equal(gpuCardRows.has('EAN'),false);
  assert.equal(gpuCardRows.has('PVP oficial de lanzamiento'),false);
  assert.equal(gpuCardRows.has('Criterio de esa potencia'),false);
  assert.equal(gpuCardRows.has('Longitud'),false);
  assert.equal(gpu.querySelector('.real-spec-details summary').textContent,'Ver todos los detalles');
  const y60=await specRowsFor('CS-HYTE-Y60-WW');
  assert.match(y60.detailRows.get('PVP oficial de lanzamiento'),/199,99\sUS\$ \(2022\)/);
  assert.equal(y60.detailRows.get('EAN'),'1220000350380');
  assert.match(y60.card.querySelector('.real-spec-details .real-launch-price-note').textContent,/Precio de salida del fabricante, no una oferta actual\./);
  assert.ok(y60.card.querySelector('.real-price-state').textContent.trim().length>0);
  const fractal=await specRowsFor('FD-C-DEF7C-05');
  assert.equal(fractal.detailRows.get('EAN'),'7340172702764');
  assert.equal(fractal.detailRows.get('PVP oficial de lanzamiento'),'109,99\u00A0€ (2020), Alemania');
  assert.match(fractal.card.querySelector('.real-spec-details .real-launch-price-note').textContent,/Precio de salida del fabricante, no una oferta actual\./);
  const q300l=await specRowsFor('MCB-Q300L-KANN-S00');
  assert.equal(q300l.detailRows.get('EAN'),'4719512065488');
  assert.equal(q300l.detailRows.get('PVP oficial de lanzamiento'),'No especificado');
  assert.equal(q300l.card.querySelector('.real-launch-price-note'),null);
  const xeon=await specRowsFor('W-3275');
  assert.equal(xeon.cardRows.get('TDP'),'205 W');
  assert.equal(xeon.cardRows.get('Núcleos'),'28');
  assert.equal(xeon.cardRows.get('Hilos'),'56');
  assert.equal(xeon.cardRows.get('Frecuencia boost'),'4,6 GHz');
  assert.equal(xeon.detailRows.get('EAN'),'No especificado');
  const psu=await specRowsFor('MPX-A503-AFAG-EG');
  assert.equal(psu.cardRows.get('Eficiencia 80 PLUS'),'80 PLUS Gold');
  assert.equal(psu.cardRows.get('Versión ATX'),'3.1');
  assert.equal(psu.cardRows.get('Modularidad'),'Modular');
  assert.equal(psu.detailRows.get('EAN'),'No especificado');
});
