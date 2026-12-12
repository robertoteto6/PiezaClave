import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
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
      for(const [,specifier] of code.matchAll(/\bfrom\s+['"](\.\/[^'"]+)['"]/g)){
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
    assert.match(preview.window.document.title,/^PiezaClave\b/);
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
