import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {JSDOM} from 'jsdom';
import * as core from '../public/real-catalog-core.js?v=3.49';

const markup=await readFile(new URL('../public/index.html',import.meta.url),'utf8');

function initDom(context,url='https://configurador.test/'){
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

async function waitFor(fn,timeout=2000){
  const start=Date.now();
  while(Date.now()-start<timeout){
    if(fn())return;
    await new Promise(resolve=>setTimeout(resolve,10));
  }
  assert.fail('tiempo de espera agotado');
}

test('diseño C: catálogo retráctil, accesos de portada y cuadros KPI complementarios con ejemplo, conflicto, restauración y presupuesto',async t=>{
  const dom=initDom(t);
  await import('../public/app.js?design-c-main');
  const q=s=>document.querySelector(s);

  const layout=q('#real-layout');
  const toggle=q('#real-catalog-toggle');
  const quick=q('#real-catalog-quick');
  assert.equal(layout.classList.contains('is-catalog-collapsed'),true,'el catálogo empieza replegado');
  assert.equal(toggle.getAttribute('aria-expanded'),'false');
  assert.equal(quick.hidden,false);

  // Abrir y cerrar catálogo con el botón principal
  toggle.click();
  assert.equal(layout.classList.contains('is-catalog-collapsed'),false);
  assert.equal(toggle.getAttribute('aria-expanded'),'true');
  assert.equal(quick.hidden,true);
  assert.equal(q('#real-catalog-toggle-label').textContent,'Ocultar catálogo');

  toggle.click();
  assert.equal(layout.classList.contains('is-catalog-collapsed'),true);
  assert.equal(toggle.getAttribute('aria-expanded'),'false');
  assert.equal(quick.hidden,false);

  // Abrir por categoría rápida
  q('.real-quick-cat[data-open-cat="gpu"]').click();
  assert.equal(layout.classList.contains('is-catalog-collapsed'),false);
  assert.equal(q('#real-category').value,'gpu');

  // Accesos de portada y ventanas modales
  q('#cover-tool-saved').click();
  assert.equal(q('#real-saved').open,true);
  assert.equal(q('.cart.real-build').classList.contains('dc-modal-open'),true);
  assert.equal(q('.cart.real-build').dataset.dcTab,'saved');
  assert.equal(q('#dc-backdrop').hidden,false);
  q('#dc-modal-close').click();
  assert.equal(q('.cart.real-build').classList.contains('dc-modal-open'),false);
  assert.equal(q('#dc-backdrop').hidden,true);

  assert.equal(q('#cover-tool-export'),null,'compartir vive solo junto al montaje');
  q('#real-output-jump').dispatchEvent(new dom.window.MouseEvent('click',{bubbles:true,cancelable:true,button:0}));
  assert.equal(q('#real-output').open,true);
  assert.equal(q('.cart.real-build').dataset.dcTab,'output');
  q('#cover-tool-fps').click();
  assert.equal(q('#gaming').open,true);
  assert.equal(q('#gaming').classList.contains('dc-modal-open'),true);
  q('#dc-modal-close').click();
  assert.equal(q('#gaming').open,false);

  // Abrir ventana de montajes de ejemplo desde portada
  q('a[href="#real-presets-title"]').click();
  assert.equal(q('.real-builder-presets').classList.contains('dc-modal-open'),true);
  q('#dc-modal-close').click();
  assert.equal(q('.real-builder-presets').classList.contains('dc-modal-open'),false);

  // KPIs sincronizados: ejemplo, pieza incompatible, restauración y presupuesto separado de precios verificados
  assert.match(q('#kpi-energy-value').textContent,/~\d+ W/);
  assert.match(q('#kpi-clearance-value').textContent,/^Todo cabe$/);

  // Cambiar a ejemplo SFF y restaurar
  await waitFor(()=>q('[data-real-preset="pequeno"]'));
  q('[data-real-preset="pequeno"]').click();
  await waitFor(()=>/A3-mATX/.test(q('#real-slot-case').textContent));
  assert.equal(q('#real-builder-health').dataset.level,'ok');
  q('#real-preset-undo').click();
  assert.match(q('#real-slot-case').textContent,/4000D|Lancool|H5|Meshify|Pop|North|H6|H7|O11|216|4000|5000|3000|Focus|Define|Air|Pure Base/i);

  assert.match(q('#kpi-budget-value').textContent,/^Pon tu presupuesto$/);

  // Introducir una pieza incompatible desde el catálogo y comprobar KPI en conflicto
  await core.loadCatalogForType('board',{withImages:false});
  q('#real-category').value='board';
  q('#real-category').dispatchEvent(new dom.window.Event('change',{bubbles:true}));
  const search=q('#real-search');
  search.value='B450M Pro4';
  search.dispatchEvent(new dom.window.Event('input',{bubbles:true}));
  await waitFor(()=>document.querySelector('button[data-real-id="asrock-b450m-pro4"]'));
  const boardBtn=document.querySelector('button[data-real-id="asrock-b450m-pro4"]');
  assert.equal(boardBtn.textContent,'Elegir');
  boardBtn.click();
  assert.equal(boardBtn.textContent,'Elegida');
  assert.equal(boardBtn.getAttribute('aria-pressed'),'true');
  assert.equal(q('#real-builder-health').dataset.level,'issue');
  assert.match(q('#real-builder-health').textContent,/conflicto/i);

  // Presupuesto personal separado del precio verificado de tienda
  q('#kpi-budget-btn').click();
  assert.equal(q('#personal-budget').open,true);
  const limit=q('#personal-limit');
  limit.value='1200';
  limit.dispatchEvent(new dom.window.Event('input',{bubbles:true}));
  const cpuInput=q('#personal-cpu');
  cpuInput.value='350';
  cpuInput.dispatchEvent(new dom.window.Event('input',{bubbles:true}));
  assert.match(q('#kpi-budget-value').textContent,/^350,00.*de 1\.?200,00/);
  assert.match(q('#real-build-price').textContent,/Total no disponible|Total: /);
});
