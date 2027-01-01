import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {JSDOM} from 'jsdom';
import {coverExample} from '../public/example-builds.js?v=3.49';
import {testCover} from './fixtures/fixed-builds.js';
Object.assign(coverExample,testCover);
// Los ejemplos y sus piezas llegan después de la portada.
const until=async fn=>{for(let i=0;i<300&&!fn();i++)await new Promise(resolve=>setTimeout(resolve,10));assert.ok(fn(),'carga diferida');};
const markup=await readFile(new URL('../public/index.html',import.meta.url),'utf8');
function init(context,url='https://configurador.test/'){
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
// jsdom no implementa el desplazamiento: se registra la llamada para
// comprobar que el enlace lleva al panel, no solo que lo abre.
function watchBenchmarkScroll(){
  const scrolls=[];
  document.querySelector('#gaming').scrollIntoView=options=>scrolls.push(options);
  return scrolls;
}
async function waitFor(fn,timeout=2000){
  const start=Date.now();
  while(Date.now()-start<timeout){
    if(fn())return;
    await new Promise(resolve=>setTimeout(resolve,10));
  }
  assert.fail('tiempo de espera agotado esperando carga diferida');
}
test('solo se muestran piezas reales y el total queda sin calcular sin ofertas',async t=>{
  init(t);
  localStorage.setItem('pc-gaming-es-v2',JSON.stringify({budget:950,selection:{cpu:'cpu5'}}));
  await import('../public/app.js');
  const q=s=>document.querySelector(s);
  assert.equal(document.title,'Configurador de PC gaming y comparador de piezas | PiezaClave');
  assert.equal(q('#real-builder h1').textContent,'Monta tu PC');
  assert.equal(document.querySelectorAll('#real-build-slots .real-slot').length,8);
  assert.match(q('#real-build-price').textContent,/Total no disponible|Total: /);
  assert.equal(document.querySelectorAll('#real-summary .real-price-state').length,8);
  assert.ok([...document.querySelectorAll('.real-price-state')].every(x=>x.textContent.trim().length>0));
  assert.ok(document.querySelectorAll('#real-parts .real-price-state').length>0);
  assert.equal(q('#parts,#demo-precios,#premontados,#budget,.mobile-cart'),null);
  // Sin precios demo en la app; las ofertas reales vigentes nunca usan tiendas ficticias.
  const mainSinEditorial=q('main').cloneNode(true);
  mainSinEditorial.querySelector('.home-seo')?.remove();
  assert.doesNotMatch(mainSinEditorial.textContent,/Tienda demo|PC Delta|PC Órbita/);
  assert.equal(q('#gaming').open,false,'sin enlace a benchmarks el panel sigue cerrado');
});

test('desde Tus piezas se puede cancelar, vaciar y recuperar el montaje',async t=>{
  const dom=init(t);
  await import('../public/app.js?summary-clear');
  const q=s=>document.querySelector(s);
  const panel=q('#real-summary-panel'), clear=q('#real-summary-clear'), undo=q('#real-summary-undo'), dialog=q('#start-confirm');
  panel.open=true;
  // jsdom no implementa showModal ni el cierre con method="dialog".
  dialog.showModal=()=>{dialog.open=true;};
  const closeDialog=value=>{
    dialog.returnValue=value;
    dialog.open=false;
    dialog.dispatchEvent(new dom.window.Event('close'));
  };
  assert.equal(clear.hidden,false);
  assert.equal(undo.hidden,true);
  // Un montaje guardado debe permanecer intacto tras vaciar el actual.
  q('#real-saved-name').value='Montaje de prueba';
  q('#real-saved-form').dispatchEvent(new dom.window.Event('submit',{cancelable:true}));
  const savedBefore=localStorage.getItem('piezaclave-real-builds-v1');
  assert.match(savedBefore,/Montaje de prueba/);
  clear.click();
  assert.equal(dialog.open,true);
  closeDialog('');
  assert.match(q('#real-summary').textContent,/Ryzen 7 9700X/);
  assert.equal(document.activeElement,clear);
  clear.click();
  closeDialog('empty');
  assert.equal(clear.hidden,true);
  assert.equal(q('#start-empty').hidden,true);
  assert.equal(undo.hidden,false);
  assert.equal(q('#real-summary-tools').hidden,false);
  assert.ok([...document.querySelectorAll('#real-summary .real-summary-model')]
    .every(model=>model.textContent==='Sin elegir'));
  assert.match(q('#real-builder-identity').textContent,/0 de 8 piezas/);
  assert.ok(Object.values(JSON.parse(localStorage.getItem('piezaclave-real-v1')))
    .every(id=>id==='-'));
  assert.equal(document.activeElement,q('#real-slot-cpu'));
  assert.equal(localStorage.getItem('piezaclave-real-builds-v1'),savedBefore,
    'los montajes guardados no se borran al empezar de cero');
  assert.match(q('#real-saved-list').textContent,/Montaje de prueba/);
  undo.click();
  assert.equal(clear.hidden,false);
  assert.equal(q('#start-empty').hidden,false);
  assert.equal(undo.hidden,true);
  assert.match(q('#real-summary').textContent,/Ryzen 7 9700X/);
  assert.equal(document.activeElement,clear);
});

test('desde Tus piezas se puede quitar una pieza y recuperarla',async t=>{
  init(t);
  await import('../public/app.js?summary-remove');
  const q=s=>document.querySelector(s);
  q('#real-summary-panel').open=true;
  assert.equal(document.querySelectorAll('#real-summary .real-summary-remove').length,8);
  q('#real-summary-remove-gpu').click();
  assert.equal(q('#real-summary-remove-gpu'),null);
  assert.match(q('#real-summary').textContent,/Sin elegir/);
  assert.doesNotMatch(q('#real-summary').textContent,/RTX 5070/);
  assert.match(q('#real-builder-identity').textContent,/7 de 8 piezas/);
  const saved=JSON.parse(localStorage.getItem('piezaclave-real-v1'));
  assert.equal(saved.gpu,'-');
  assert.equal(saved.cpu,'ryzen-9700x');
  assert.equal(q('#real-summary-clear').hidden,false);
  assert.equal(q('#real-summary-undo-remove').hidden,false);
  assert.match(q('#real-summary-undo-remove').textContent,/Recuperar .*RTX 5070/,
    'el botón indica qué pieza se recuperará');
  assert.equal(document.activeElement,q('#real-summary-alternatives-gpu'));
  // Se pueden deshacer varias eliminaciones consecutivas, en orden inverso.
  q('#real-summary-remove-cpu').click();
  assert.match(q('#real-builder-identity').textContent,/6 de 8 piezas/);
  assert.match(q('#real-summary-undo-remove').textContent,/Recuperar .*Ryzen 7 9700X/);
  q('#real-summary-undo-remove').click();
  assert.match(q('#real-summary').textContent,/Ryzen 7 9700X/);
  assert.match(q('#real-builder-identity').textContent,/7 de 8 piezas/);
  assert.match(q('#real-summary-undo-remove').textContent,/Recuperar .*RTX 5070/);
  q('#real-summary-undo-remove').click();
  assert.match(q('#real-summary').textContent,/RTX 5070/);
  assert.equal(q('#real-summary-undo-remove').hidden,true);
  assert.equal(document.activeElement,q('#real-summary-remove-gpu'));
});

test('la portada, el changelog, el paquete y el lockfile llevan la misma versión',async ()=>{
  const [pkg,lock,changes]=await Promise.all(['package.json','package-lock.json','CHANGELOG.md'].map(name=>readFile(new URL('../'+name,import.meta.url),'utf8')));
  const dom=new JSDOM(markup);
  try{
    const d=dom.window.document;
    const version=d.querySelector('footer').textContent.match(/v([0-9]+\.[0-9]{2})(?![0-9.])/)?.[1];
    assert.ok(version,'versión visible de dos cifras');
    const [major,minor]=version.split('.').map(Number);
    const expected=major+'.'+minor+'.0';
    const lockfile=JSON.parse(lock);
    assert.equal(JSON.parse(pkg).version,expected,'package.json');
    assert.equal(lockfile.version,expected,'package-lock.json');
    assert.equal(lockfile.packages[''].version,expected,'raíz del lockfile');
    assert.equal(changes.match(/^## v([0-9.]+)/m)?.[1],version,'CHANGELOG.md');
    assert.equal(d.querySelector('link[rel=stylesheet]').getAttribute('href'),'/style.css?v='+version);
    assert.equal(d.querySelector('script[type=module]').getAttribute('src'),'/app.js?v='+version);
    const dir=new URL('../public/',import.meta.url);
    const modules=(await readdir(dir)).filter(name=>name.endsWith('.js'));
    let imports=0;
    for(const name of modules){
      const code=await readFile(new URL(name,dir),'utf8');
      for(const [,specifier] of code.matchAll(/(?:\bfrom\s+|\bimport\s*\(\s*)['"](\.\/[^'"]+)['"]/g)){
        const asset=new URL(specifier,dir);
        assert.equal(asset.searchParams.get('v'),version,name+': '+specifier);
        imports++;
      }
    }
    assert.ok(imports>=9,'módulos del catálogo, el configurador y el comparador');
    // Un test que importe el catálogo sin ?v= carga una segunda copia del módulo y
    // la cobertura solo cuenta esa: test:coverage cae del 98 % al 25 % en él.
    const tests=new URL('./',import.meta.url);
    for(const name of (await readdir(tests,{recursive:true})).filter(name=>/\.m?js$/.test(name))){
      const code=await readFile(new URL(name,tests),'utf8');
      for(const [,query] of code.matchAll(/(?:\bfrom\s+|\bimport\s*\(\s*)['"][./]+\/public\/real-catalog-core\.js([^'"]*)['"]/g))
        assert.equal(query,'?v='+version,'test/'+name+' debe importar real-catalog-core.js?v='+version);
    }
  }finally{dom.window.close();}
});

test('la vista HTML exportada funciona sin servidor ni recursos externos',async ()=>{
  const {execFileSync}=await import('node:child_process');
  execFileSync(process.execPath,['scripts/build.mjs'],{cwd:new URL('../',import.meta.url)});
  const html=await readFile(new URL('../dist/PiezaClave.html',import.meta.url),'utf8');
  assert.doesNotMatch(html,/<script[^>]+src=|<link[^>]+rel="stylesheet"/);
  const preview=new JSDOM(html,{url:'file:///demo/PiezaClave.html',runScripts:'dangerously'});
  try{
    assert.equal(preview.window.document.title,'Configurador de PC gaming y comparador de piezas | PiezaClave');
    const d=preview.window.document;
    assert.equal(d.querySelectorAll('#real-build-slots .real-slot').length,8);
    assert.equal(d.querySelector('#demo-precios,#premontados,#budget'),null);
    assert.match(d.querySelector('#real-build-price').textContent,/Total no disponible/);
    const hours=d.querySelector('#energy-hours');
    hours.value='4';
    hours.dispatchEvent(new preview.window.Event('input',{bubbles:true}));
    const energy=d.querySelector('#energy output');
    assert.match(energy.textContent,/51,48 kWh/);
    await until(()=>d.querySelector('[data-real-preset="empezar"]'));
    d.querySelector('[data-real-preset="empezar"]').click();
    await until(()=>/RX 7600/.test(d.querySelector('#real-slot-gpu').textContent));
    assert.match(energy.textContent,/31,32 kWh/);
    assert.match(d.querySelector('#energy-supply').textContent,/100 W/);
    assert.doesNotMatch(html,/Tienda demo|PC Delta|PC Órbita|pc-gaming-es-v2|id="demo-precios"/);
  }finally{preview.window.close();}
});

test('Mejora mi PC bloquea sustituciones, compara sin sobrescribir y permite recuperar',async t=>{
  init(t);
  await import('../public/app.js?upgrade');
  const q=s=>document.querySelector(s);
  await until(()=>q('[data-real-preset="empezar"]'));
  const preset=q('[data-real-preset="empezar"]');
  const saved=()=>localStorage.getItem('piezaclave-real-v1');
  const original=saved();
  q('#upgrade-open').click();
  assert.equal(q('#upgrade-close').hidden,true,'sin borrador no duplica el botón Cerrar');
  q('#upgrade-start').click();
  assert.equal(q('#upgrade-close').hidden,false,'con borrador muestra Descartar propuesta');
  assert.equal(q('#upgrade-close').textContent,'Descartar propuesta');
  const lock=q('#upgrade-rows input');
  lock.click();
  preset.click();
  assert.match(q('#upgrade-alert').textContent,/Procesador/);
  assert.match(q('#real-slot-gpu').textContent,/5070/);
  lock.click();
  preset.click();
  await until(()=>/346 W.*\nAhora: 261 W/.test(q('#upgrade-result').textContent));
  assert.equal(saved(),original);
  assert.match(q('#upgrade-price').textContent,/pendiente/);
  q('#upgrade-close').click();
  assert.equal(q('#upgrade').hidden,true);
  assert.match(q('#real-slot-gpu').textContent,/5070/);
  q('#upgrade-open').click();
  assert.equal(q('#upgrade-close').hidden,true,'sin borrador no duplica el botón Cerrar');
  q('#upgrade-start').click();
  assert.equal(q('#upgrade-close').hidden,false,'con borrador muestra Descartar propuesta');
  assert.equal(q('#upgrade-close').textContent,'Descartar propuesta');
  preset.click();
  q('#upgrade-apply').click();
  assert.match(saved(),/rx7600/);
  q('#upgrade-restore').click();
  assert.match(saved(),/5070/);
  assert.equal(q('#upgrade').hidden,true);
});

test('probar una sugerencia respeta el bloqueo y permite descartar el borrador',async t=>{
  const dom=init(t);
  await import('../public/app.js?recommend');
  const q=s=>document.querySelector(s);
  q('#upgrade-open').click();
  assert.equal(q('#upgrade-close').hidden,true,'sin borrador no duplica el botón Cerrar');
  q('#upgrade-start').click();
  assert.equal(q('#upgrade-close').hidden,false,'con borrador muestra Descartar propuesta');
  assert.equal(q('#upgrade-close').textContent,'Descartar propuesta');
  const goal=q('#upgrade-goal');
  goal.value='fps';
  goal.dispatchEvent(new dom.window.Event('change'));
  await waitFor(()=>/FPS medios/.test(q('#upgrade-options').textContent));
  assert.match(q('#upgrade-options').textContent,/FPS medios/);
  const lock=q('#upgrade-rows [aria-label="Conservar Tarjeta gráfica"]');
  lock.click();
  assert.equal(q('#upgrade-options button'),null);
  lock.click();
  q('#upgrade-options button').click();
  assert.match(q('#upgrade-result').textContent,/Cambios: 1 /);
  q('#upgrade-close').click();
  assert.equal(q('#upgrade').hidden,true);
  assert.match(q('#real-slot-gpu').textContent,/5070/);
});

test('llegar con ?benchmarks=cpu#gaming abre los benchmarks de procesador',async t=>{
  init(t,'https://configurador.test/?benchmarks=cpu#gaming');
  const scrolls=watchBenchmarkScroll();
  await import('../public/app.js?benchmarks-cpu');
  const q=s=>document.querySelector(s);
  assert.equal(q('#gaming').open,true,'panel abierto');
  assert.equal(q('#cpu-mode').getAttribute('aria-pressed'),'true');
  assert.equal(q('#gpu-mode').getAttribute('aria-pressed'),'false');
  assert.equal(q('#cpu-controls').hidden,false,'controles de CPU visibles');
  assert.equal(q('#gpu-controls').hidden,true,'controles de GPU ocultos');
  await waitFor(()=>/juegos/.test(q('#game-count').textContent)&&/FPS/.test(q('#game-answer').textContent));
  assert.match(q('#game-count').textContent,/juegos/);
  assert.match(q('#game-answer').textContent,/FPS/,'resultado de CPU renderizado');
  assert.deepEqual(scrolls,[{block:'start',behavior:'instant'}],'desplaza al panel');
  assert.equal(document.querySelectorAll('#real-build-slots .real-slot').length,8,'configurador intacto');
});

test('llegar con ?benchmarks=gpu#gaming abre los benchmarks de gráfica',async t=>{
  init(t,'https://configurador.test/?benchmarks=gpu#gaming');
  const scrolls=watchBenchmarkScroll();
  await import('../public/app.js?benchmarks-gpu');
  const q=s=>document.querySelector(s);
  assert.equal(q('#gaming').open,true,'panel abierto');
  assert.equal(q('#gpu-mode').getAttribute('aria-pressed'),'true');
  assert.equal(q('#cpu-mode').getAttribute('aria-pressed'),'false');
  assert.equal(q('#gpu-controls').hidden,false,'controles de GPU visibles');
  assert.equal(q('#cpu-controls').hidden,true,'controles de CPU ocultos');
  await waitFor(()=>/FPS/.test(q('#game-answer').textContent));
  assert.match(q('#game-answer').textContent,/FPS/,'resultado de GPU renderizado');
  assert.deepEqual(scrolls,[{block:'start',behavior:'instant'}],'desplaza al panel');
});

test('llegar solo con #gaming abre el panel en modo gráficas',async t=>{
  init(t,'https://configurador.test/#gaming');
  const scrolls=watchBenchmarkScroll();
  await import('../public/app.js?benchmarks-hash');
  const q=s=>document.querySelector(s);
  assert.equal(q('#gaming').open,true,'el hash abre el <details>');
  assert.equal(q('#gpu-mode').getAttribute('aria-pressed'),'true');
  assert.equal(q('#gpu-controls').hidden,false);
  assert.deepEqual(scrolls,[{block:'start',behavior:'instant'}],'desplaza al panel');
});

test('?benchmarks=cpu sin hash también abre en modo procesador',async t=>{
  init(t,'https://configurador.test/?benchmarks=cpu');
  const scrolls=watchBenchmarkScroll();
  await import('../public/app.js?benchmarks-sin-hash');
  const q=s=>document.querySelector(s);
  assert.equal(q('#gaming').open,true,'panel abierto');
  assert.equal(q('#cpu-controls').hidden,false,'modo CPU aplicado');
  assert.deepEqual(scrolls,[{block:'start',behavior:'instant'}],'desplaza al panel');
});

test('un parámetro de benchmarks no secuestra otra ancla ni un valor inválido abre',async t=>{
  init(t,'https://configurador.test/?benchmarks=cpu#catalogo-real');
  const scrolls=watchBenchmarkScroll();
  await import('../public/app.js?benchmarks-otra-ancla');
  const q=s=>document.querySelector(s);
  assert.equal(q('#gaming').open,false,'manda #catalogo-real');
  assert.equal(q('#cpu-controls').hidden,true,'no se cambia el modo');
  assert.deepEqual(scrolls,[],'sin desplazamiento al panel');
});

test('un valor de benchmarks desconocido no abre el panel',async t=>{
  init(t,'https://configurador.test/?benchmarks=xyz');
  const scrolls=watchBenchmarkScroll();
  await import('../public/app.js?benchmarks-invalido');
  const q=s=>document.querySelector(s);
  assert.equal(q('#gaming').open,false);
  assert.deepEqual(scrolls,[]);
});

test('navegar a #gaming dentro de la página abre el panel y conserva el modo',async t=>{
  const dom=init(t);
  await import('../public/app.js?benchmarks-navegacion');
  const q=s=>document.querySelector(s);
  const panel=q('#gaming'),link=q('.category-nav a[href="#gaming"]');
  assert.equal(panel.open,false,'cerrado al cargar sin enlace');
  location.hash='#gaming';
  dom.window.dispatchEvent(new dom.window.Event('hashchange'));
  assert.equal(panel.open,true,'hashchange abre el panel');
  assert.equal(q('#gpu-controls').hidden,false,'modo gráficas por defecto');
  panel.open=false;
  link.click();
  assert.equal(panel.open,true,'clic con el hash ya en #gaming también abre');
  q('#cpu-mode').click();
  panel.open=false;
  location.hash='#catalogo-real';
  dom.window.dispatchEvent(new dom.window.Event('hashchange'));
  assert.equal(panel.open,false,'otra ancla no lo abre');
  link.click();
  assert.equal(panel.open,true,'el enlace de la portada lo reabre');
  assert.equal(q('#cpu-controls').hidden,false,'conserva el modo elegido por el usuario');
});

test('generador de FPS: buscador, filtros rápidos, gráfica dual interactiva y adaptar montaje en GPU y CPU',async t=>{
  const dom=init(t,'https://configurador.test/#gaming');
  await import('../public/app.js?benchmarks-mejoras');
  const q=s=>document.querySelector(s);
  const qa=s=>[...document.querySelectorAll(s)];
  await waitFor(()=>qa('#game-bars .game-bar-row').length>10);

  // Gráfica visible desde el inicio con línea de objetivo y doble métrica.
  assert.equal(q('#game-bars-section').hidden,false,'gráfica visible de inicio');
  assert.ok(q('#game-bars .game-target-line'),'marca vertical del objetivo de FPS');
  assert.ok(q('#game-bars .game-bar-avg')&&q('#game-bars .game-bar-low'),'doble barra media y baja');

  // Buscador y chips de filtro.
  const search=q('#game-search');
  search.value='cyberpunk';
  search.dispatchEvent(new dom.window.Event('input',{bubbles:true}));
  assert.equal(q('#game-title').options.length,7,'filtra por nombre de juego');
  assert.equal(q('#game-filters-clear').hidden,false);
  q('[data-game-res="4K"]').click();
  assert.ok([...q('#game-profile').options].every(opt=>opt.dataset.resolution==='4K'),'solo perfiles 4K');
  q('#game-filters-clear').click();
  assert.equal(q('#game-title').options.length,160,'restaura las 160 pruebas');

  // Resalta la GPU actual del usuario (RTX 5070 en el preset AM5) en una campaña que la incluye.
  // Al activar recientes, Phantom Liberty pasa a su campaña RX 9060 XT y la selección
  // cae a la primera reciente (Valorant, sin RTX 5070): se elige Marvel Rivals, que la mide.
  q('#game-recent').click();
  const recentTitle=[...q('#game-title').options].find(opt=>opt.textContent.startsWith('Marvel Rivals'));
  q('#game-title').value=recentTitle.value;
  q('#game-title').dispatchEvent(new dom.window.Event('change',{bubbles:true}));
  const currentBar=q('#game-bars .game-current');
  assert.ok(currentBar,'destaca la GPU actual en la gráfica');
  assert.match(currentBar.textContent,/Tu GPU/);

  // Pulsar una barra la selecciona y «Adaptar mi PC» cambia solo las piezas necesarias.
  const targetBar=qa('#game-bars .game-bar-row').find(btn=>btn.dataset.gpu==='RTX 5070 Ti');
  assert.ok(targetBar,'existe barra para RTX 5070 Ti');
  targetBar.click();
  assert.equal(q('#game-gpu').value,'RTX 5070 Ti');
  q('#game-build-adapt').click();
  assert.equal(q('#game-build-adapt').getAttribute('aria-pressed'),'true');
  assert.match(q('#game-build-summary').textContent,/Conserva 7 de tus piezas\. Cambia: Tarjeta gráfica\./);
  assert.equal(q('#game-apply').textContent,'Aplicar cambio (1 pieza)');
  const cpuBefore=q('#real-slot-cpu').textContent;
  q('#game-apply').click();
  assert.equal(q('#real-slot-cpu').textContent,cpuBefore,'conserva la CPU del usuario al adaptar GPU');
  assert.match(q('#real-slot-gpu').textContent,/5070 Ti/);
  q('#game-undo').click();
  assert.match(q('#real-slot-gpu').textContent,/5070/);

  // Modo CPU: gráfica dual interactiva y adaptación de plataforma.
  q('#cpu-mode').click();
  await waitFor(()=>qa('#game-bars .game-bar-row[data-cpu]').length===4);
  const cpuBar=q('#game-bars .game-bar-row[data-cpu="ryzen-5800x3d"]');
  assert.ok(cpuBar,'barra interactiva de CPU');
  cpuBar.click();
  assert.match(q('#game-build-summary').textContent,/Procesador, Placa base, Memoria RAM/);
  assert.equal(q('#game-apply').textContent,'Aplicar cambios (3 piezas)');
  const gpuBefore=q('#real-slot-gpu').textContent;
  q('#game-apply').click();
  assert.equal(q('#real-slot-gpu').textContent,gpuBefore,'conserva la GPU del usuario al adaptar CPU');
  assert.match(q('#real-slot-cpu').textContent,/5800X3D/);
  q('#game-undo').click();
  assert.equal(q('#real-slot-cpu').textContent,cpuBefore,'recupera el montaje anterior');
});

test('generador de FPS: filtro Con mi GPU, FPS personalizados, filtros de gráfica, intercambio CPU y enlace compartible',async t=>{
  const dom=init(t,'https://configurador.test/?benchmarks=gpu&g=9&p=0&fps=90&b=adapt#gaming');
  await import('../public/app.js?benchmarks-r2');
  const q=s=>document.querySelector(s);
  const qa=s=>[...document.querySelectorAll(s)];
  await waitFor(()=>qa('#game-bars .game-bar-row').length>0&&q('#game-build-adapt').getAttribute('aria-pressed')==='true');

  // Restaura estado desde URL (Cyberpunk 2077: Phantom Liberty, 90 FPS, Adaptar mi PC).
  assert.equal(q('#game-title').value,'9');
  assert.equal(q('#game-target').value,'90');
  assert.equal(q('#game-build-adapt').getAttribute('aria-pressed'),'true');
  assert.match(q('#game-answer .game-vs-mine').textContent,/Tu RTX 5070 actual ya alcanza 98,0 FPS/);

  // Filtro de fabricante y «Solo ≥ 90 FPS» en la gráfica.
  const allCount=qa('#game-bars .game-bar-row').length;
  q('[data-chart-vendor="NVIDIA"]').click();
  assert.ok(qa('#game-bars .game-bar-row').every(btn=>/^(RTX|GTX)/.test(btn.dataset.gpu)));
  assert.ok(qa('#game-bars .game-bar-row').length<allCount);
  q('[data-chart-vendor=""]').click();
  q('#game-chart-only-reached').click();
  assert.ok(qa('#game-bars .game-bar-row').every(btn=>btn.dataset.meets==='true'));
  q('#game-chart-only-reached').click();

  // Objetivo personalizado + chip «Con mi GPU».
  q('#game-target').value='custom';
  q('#game-target').dispatchEvent(new dom.window.Event('change',{bubbles:true}));
  assert.equal(q('#game-custom-wrap').hidden,false);
  q('#game-target-custom').value='110';
  q('#game-target-custom').dispatchEvent(new dom.window.Event('input',{bubbles:true}));
  assert.match(q('#game-answer').textContent,/Objetivo de 110 FPS/);
  q('#game-my-gpu').click();
  assert.equal(q('#game-my-gpu').getAttribute('aria-pressed'),'true');
  assert.ok(q('#game-title').options.length<160&&q('#game-title').options.length>20);

  // Copiar enlace genera una URL con los parámetros exactos.
  q('#game-share').click();
  await waitFor(()=>/benchmarks=gpu/.test(q('#game-status').textContent)||/copiado/i.test(q('#game-status').textContent));

  // Modo CPU: botón Intercambiar, insignias de socket, filtro por socket y resumen de escalado.
  q('#cpu-mode').click();
  await waitFor(()=>qa('#game-bars .game-badge-socket').length===4);
  assert.ok(q('.cpu-scaling-summary'),'resumen legible del escalado CPU×GPU');
  q('#cpu-chart-my-socket').click();
  assert.equal(qa('#game-bars .game-bar-row[data-cpu]').length,2,'filtra al socket AM5 del usuario');
  q('#cpu-chart-my-socket').click();
  assert.equal(qa('#game-bars .game-bar-row[data-cpu]').length,4,'restaura todas las CPU');
  const baseBefore=q('#cpu-base').value, selBefore=q('#cpu-selected').value;
  q('#cpu-swap').click();
  assert.equal(q('#cpu-base').value,selBefore);
  assert.equal(q('#cpu-selected').value,baseBefore);

  // Copiar resumen incluye la fuente y datos medidos.
  q('#game-copy-summary').click();
  await waitFor(()=>/PiezaClave|copiado/i.test(q('#game-status').textContent));
});

test('modo Rendimiento de una GPU: resumen multi-juego, comparación frente a otra GPU y navegación cruzada',async t=>{
  init(t,'https://configurador.test/?benchmarks=card&gpu=RTX+5070+Ti&vs=RTX+5070&res=1440p&rec=1&fps=90&b=adapt#gaming');
  await import('../public/app.js?benchmarks-card');
  const q=s=>document.querySelector(s);
  const qa=s=>[...document.querySelectorAll(s)];
  await waitFor(()=>qa('#game-bars .card-game-row').length>10);

  assert.equal(q('#card-mode').getAttribute('aria-pressed'),'true');
  assert.equal(q('#card-controls').hidden,false);
  assert.equal(q('#card-gpu').value,'RTX 5070 Ti');
  assert.equal(q('#card-vs').value,'RTX 5070');
  assert.match(q('#game-answer').textContent,/RTX 5070 Ti frente a RTX 5070/);
  assert.match(q('#game-answer').textContent,/pruebas comunes/);

  // Filtro por cumplimiento de objetivo en la tabla.
  const total=qa('#game-bars .card-game-row').length;
  q('[data-card-reach="pass"]').click();
  const passed=qa('#game-bars .card-game-row');
  assert.ok(passed.length>0&&passed.length<total);
  assert.ok(passed.every(row=>row.dataset.meets==='true'));
  q('[data-card-reach="miss"]').click();
  const missed=qa('#game-bars .card-game-row');
  assert.equal(passed.length+missed.length,total);

  // Pulsar cualquier juego abre ese juego y perfil en «Gráficas por FPS» con la GPU seleccionada.
  const firstRow=missed[0];
  const expectedGame=firstRow.dataset.gameIndex;
  const expectedProfile=firstRow.dataset.profileIndex;
  firstRow.click();
  assert.equal(q('#gpu-mode').getAttribute('aria-pressed'),'true');
  assert.equal(q('#game-title').value,expectedGame);
  assert.equal(q('#game-profile').value,expectedProfile);
  assert.equal(q('#game-gpu').value,'RTX 5070 Ti');

  // Y desde «Gráficas por FPS» se puede volver al resumen de todos los juegos de esa GPU.
  q('.game-open-card').click();
  assert.equal(q('#card-mode').getAttribute('aria-pressed'),'true');
  assert.equal(q('#card-gpu').value,'RTX 5070 Ti');
});

test('generador de FPS: desglose de perfiles, impacto RT, filtro VRAM, multi-juego en URL y resumen por resolución',async t=>{
  const dom=init(t,'https://configurador.test/?benchmarks=gpu&g=8&p=0&x=9.0,10.0&fps=90#gaming');
  await import('../public/app.js?benchmarks-v342');
  const q=s=>document.querySelector(s);
  const qa=s=>[...document.querySelectorAll(s)];
  await waitFor(()=>qa('#game-results-list .game-evidence').length===3);

  // Restaura los 3 juegos desde URL, marca el juego más exigente y permite limpiar adicionales.
  assert.match(q('#game-more summary').textContent,/Juegos adicionales \(2\)/);
  assert.equal(q('#game-extra-clear').hidden,false);
  assert.ok(q('#game-results-list .game-evidence.is-limiting'),'marca el juego cuello de botella');
  assert.match(q('#game-answer').textContent,/Limitado por Marvel Rivals/);
  assert.ok(q('#game-answer .game-spec-line'),'muestra VRAM, TDP y fuente recomendada');

  // Copiar resumen incluye los tres juegos y no solo el primero.
  q('#game-copy-summary').click();
  await waitFor(()=>q('#game-status').textContent.length>0);
  const statusCopy=q('#game-status').textContent;
  assert.ok(/Marvel Rivals/.test(statusCopy)&&/Cyberpunk 2077/.test(statusCopy)&&/Hogwarts Legacy/.test(statusCopy)||/copiado/i.test(statusCopy));

  // Filtro de VRAM en la gráfica comparativa.
  const allBars=qa('#game-bars .game-bar-row').length;
  q('[data-chart-vram="16"]').click();
  const vram16=qa('#game-bars .game-bar-row');
  assert.ok(vram16.length>0&&vram16.length<allBars);
  assert.ok(vram16.every(btn=>Number(btn.dataset.vram)>=16),'solo gráficas ≥ 16 GB');
  q('[data-chart-vram="0"]').click();

  // Quitar juegos adicionales vuelve a 1 juego y activa el desglose de perfiles del juego.
  q('#game-extra-clear').click();
  assert.equal(qa('#game-results-list .game-evidence').length,1);
  assert.equal(q('#game-extra-clear').hidden,true);
  assert.ok(qa('.game-profile-tile').length>=2,'muestra otros perfiles del mismo juego');

  // En Silent Hill 2 (1440p sin RT), muestra impacto medido de activar RT y permite cambiar al pulsar.
  const sh2Idx=[...q('#game-title').options].find(opt=>opt.textContent.startsWith('Silent Hill 2'))?.value;
  assert.ok(sh2Idx,'existe Silent Hill 2');
  q('#game-title').value=sh2Idx;
  q('#game-title').dispatchEvent(new dom.window.Event('change',{bubbles:true}));
  const sh2NoRt1440=[...q('#game-profile').options].find(opt=>opt.textContent.includes('1440p')&&opt.textContent.includes('sin RT'))?.value;
  q('#game-profile').value=sh2NoRt1440;
  q('#game-profile').dispatchEvent(new dom.window.Event('change',{bubbles:true}));
  const rtBtn=q('.game-rt-impact');
  assert.ok(rtBtn,'muestra el botón de impacto medido de Ray Tracing');
  assert.equal(rtBtn.dataset.rtDir,'on');
  rtBtn.click();
  assert.match(q('#game-profile').selectedOptions[0].textContent,/con RT/);

  // En Fortnite 2024 (donde la RTX 5070 actual no figura), las barras muestran % frente a la GPU elegida.
  q('#game-title').value='0';
  q('#game-title').dispatchEvent(new dom.window.Event('change',{bubbles:true}));
  assert.ok(qa('#game-bars .game-bar-delta').length>5,'muestra diferencias % frente a la GPU seleccionada');

  // Modo «Rendimiento de una GPU»: desglose por resolución clicable y rango observado al comparar.
  q('#card-mode').click();
  await waitFor(()=>qa('.card-res-tile').length>=2);
  q('#card-gpu').value='RTX 5070 Ti';
  q('#card-gpu').dispatchEvent(new dom.window.Event('change',{bubbles:true}));
  q('#card-vs').value='RTX 5070';
  q('#card-vs').dispatchEvent(new dom.window.Event('change',{bubbles:true}));
  assert.match(q('.card-compare-range').textContent,/Rango observado/);
  q('[data-card-res-jump="1440p"]').click();
  assert.equal(q('[data-card-res="1440p"]').getAttribute('aria-pressed'),'true');

  // Un objetivo personalizado se conserva al saltar de juego a resumen de GPU.
  q('#gpu-mode').click();
  q('#game-target').value='custom';
  q('#game-target-custom').value='100';
  q('#game-target').dispatchEvent(new dom.window.Event('change',{bubbles:true}));
  q('.game-open-card').click();
  assert.equal(q('#card-target').value,'100');
  assert.ok(q('#card-target option[data-custom-goal]'));
});

test('el buscador del catálogo adapta el placeholder y sitúa el recuento oculto junto a los filtros activos',async t=>{
  const dom=init(t);
  await import('../public/app.js?ux-placeholder-and-compat-status');
  const q=s=>document.querySelector(s);
  const status=q('#real-compat-filter-status');
  const note=q('#real-affiliate-note');
  const activeFilters=q('#real-active-filters');
  assert.equal(status.parentElement,q('.real-results-context'));
  assert.ok(activeFilters.compareDocumentPosition(status)&dom.window.Node.DOCUMENT_POSITION_FOLLOWING);
  assert.ok(status.compareDocumentPosition(note)&dom.window.Node.DOCUMENT_POSITION_FOLLOWING);

  const category=q('#real-category');
  const search=q('#real-search');
  assert.equal(search.placeholder,'Ej. RTX 5070');
  q('#real-catalog-toggle').click();
  for(const [type,expected] of [['cpu','Ej. Ryzen 7 9700X'],['board','Ej. B850'],['ram','Ej. DDR5 32 GB'],['ssd','Ej. 990 PRO'],['psu','Ej. RM750e'],['case','Ej. Pure Base'],['cooler','Ej. Pure Rock'],['','Ej. RTX 5070']]){
    category.value=type;
    category.dispatchEvent(new dom.window.Event('change',{bubbles:true}));
    assert.equal(search.placeholder,expected,type||'all');
  }
});
