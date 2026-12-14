import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {JSDOM} from 'jsdom';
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
  assert.match(q('#real-build-price').textContent,/Total no disponible/);
  assert.equal(document.querySelectorAll('#real-summary .real-price-state').length,8);
  assert.ok([...document.querySelectorAll('.real-price-state')].every(x=>x.textContent==='Sin precio verificado'));
  assert.ok(document.querySelectorAll('#real-parts .real-price-state').length>0);
  assert.equal(q('#parts,#demo-precios,#premontados,#budget,.mobile-cart'),null);
  // Sin precios demo en la app; la sección editorial de portada (dentro de
  // main) sí nombra presupuestos de guía en euros, que no son ofertas.
  const mainSinEditorial=q('main').cloneNode(true);
  mainSinEditorial.querySelector('.home-seo')?.remove();
  assert.doesNotMatch(mainSinEditorial.textContent,/Tienda demo|PC Delta|PC Órbita|€/);
  assert.equal(q('#gaming').open,false,'sin enlace a benchmarks el panel sigue cerrado');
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
    assert.match(energy.textContent,/41,52 kWh/);
    d.querySelector('[data-real-preset="am4"]').click();
    assert.match(energy.textContent,/28,92 kWh/);
    assert.match(d.querySelector('#energy-supply').textContent,/100 W/);
    assert.match(d.querySelector('#real-slot-gpu').textContent,/RTX 5060/);
    assert.doesNotMatch(html,/Tienda demo|PC Delta|PC Órbita|pc-gaming-es-v2|id="demo-precios"/);
  }finally{preview.window.close();}
});

test('Mejora mi PC bloquea sustituciones, compara sin sobrescribir y permite recuperar',async t=>{
  init(t);
  await import('../public/app.js?upgrade');
  const q=s=>document.querySelector(s);
  const preset=q('[data-real-preset="am4"]');
  const saved=()=>localStorage.getItem('piezaclave-real-v1');
  const original=saved();
  q('#upgrade-open').click();
  q('#upgrade-start').click();
  const lock=q('#upgrade-rows input');
  lock.click();
  preset.click();
  assert.match(q('#upgrade-alert').textContent,/Procesador/);
  assert.match(q('#real-slot-gpu').textContent,/5070/);
  lock.click();
  preset.click();
  assert.equal(saved(),original);
  assert.match(q('#upgrade-result').textContent,/346 W.*\nAhora: 241 W/);
  assert.match(q('#upgrade-price').textContent,/pendiente/);
  q('#upgrade-close').click();
  assert.match(q('#real-slot-gpu').textContent,/5070/);
  q('#upgrade-open').click();
  q('#upgrade-start').click();
  preset.click();
  q('#upgrade-apply').click();
  assert.match(saved(),/5060/);
  q('#upgrade-restore').click();
  assert.match(saved(),/5070/);
  assert.equal(q('#upgrade').hidden,true);
});

test('probar una sugerencia respeta el bloqueo y permite descartar el borrador',async t=>{
  const dom=init(t);
  await import('../public/app.js?recommend');
  const q=s=>document.querySelector(s);
  q('#upgrade-open').click();
  q('#upgrade-start').click();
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
