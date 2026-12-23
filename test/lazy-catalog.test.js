import {test} from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFile} from 'node:fs/promises';
import {JSDOM} from 'jsdom';
import * as core from '../public/real-catalog-core.js?v=3.49';
import {fixedBuilds} from './fixtures/fixed-builds.js';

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

async function waitFor(fn,timeout=2000){
  const start=Date.now();
  while(Date.now()-start<timeout){
    if(fn())return;
    await new Promise(resolve=>setTimeout(resolve,10));
  }
  assert.fail('tiempo de espera agotado esperando la carga diferida');
}

test('el núcleo del catálogo parte ligero y con los 3 montajes base válidos',()=>{
  assert.equal(core.isFullCatalogLoaded(),false);
  for(const chunk of ['cpu','gpu','board','ram','ssd','psu','case','cooler']){
    assert.equal(core.isChunkLoaded(chunk),false,chunk+' sin cargar al inicio');
  }
  assert.equal(core.isImagesLoaded(),false);
  assert.ok(core.realProducts.length<100,'solo piezas base al inicio: '+core.realProducts.length);
  for(const key of ['am5','am4','sff']){
    const check=core.realChecks(fixedBuilds[key]);
    assert.equal(check.count,8,key);
    assert.deepEqual(check.issues,[],key);
  }
});

test('loadCatalogForType carga solo el bloque solicitado sin hidratar el resto ni las imágenes',async ()=>{
  await core.loadCatalogForType('cpu',{withImages:false});
  assert.equal(core.isChunkLoaded('cpu'),true);
  assert.equal(core.isChunkLoaded('board'),false);
  assert.equal(core.isChunkLoaded('ram'),false);
  assert.equal(core.isChunkLoaded('ssd'),false);
  assert.equal(core.isChunkLoaded('psu'),false);
  assert.equal(core.isChunkLoaded('case'),false);
  assert.equal(core.isChunkLoaded('cooler'),false);
  assert.equal(core.isImagesLoaded(),false);
  assert.equal(core.isFullCatalogLoaded(),false);
  assert.ok(core.realProducts.filter(part=>part.type==='cpu').length>20,'CPUs cargadas tras pedir cpu');
  assert.equal(core.isImagesLoaded('cpu'),false);
  await core.loadCatalogForType('psu',{withImages:false});
  assert.equal(core.isChunkLoaded('psu'),true);
  assert.equal(core.isChunkLoaded('board'),false);
  assert.equal(core.isChunkLoaded('ram'),false);
  assert.equal(core.isChunkLoaded('ssd'),false);
  assert.equal(core.isChunkLoaded('case'),false);
  assert.equal(core.isChunkLoaded('cooler'),false);
  assert.equal(core.isFullCatalogLoaded(),false);
  assert.ok(core.realProducts.filter(part=>part.type==='psu').length>100,'fuentes cargadas tras pedir psu');
  await core.loadCatalogForType('ram',{withImages:true});
  assert.equal(core.isChunkLoaded('ram'),true);
  assert.equal(core.isChunkLoaded('board'),false);
  assert.equal(core.isChunkLoaded('ssd'),false);
  assert.equal(core.isImagesLoaded('ram'),true);
  assert.equal(core.isImagesLoaded('psu'),false);
  assert.equal(core.isImagesLoaded(),false);
  assert.ok(core.realProducts.filter(part=>part.type==='ram').length>100,'RAM cargada tras pedir ram');
});

test('app.js hidrata una selección guardada fuera de base, detecta incompatibilidades y permite búsqueda rápida y restauración',async t=>{
  const dom=initDom(t);
  const stored={
    ...fixedBuilds.am5,
    board:'asrock-b450m-pro4',
    case:'fractal-mood-light-gray',
    psu:'lianli-edge-eg1000-black',
  };
  localStorage.setItem('piezaclave-real-v1',JSON.stringify(stored));
  await import('../public/app.js?lazy-stored');
  const savedBeforeHydration=localStorage.getItem('piezaclave-real-v1');
  assert.match(savedBeforeHydration,/fractal-mood-light-gray/);
  assert.match(savedBeforeHydration,/asrock-b450m-pro4/);
  const q=s=>document.querySelector(s);
  await waitFor(()=>core.isFullCatalogLoaded()&&/Mood gris clara/.test(q('#real-slot-case').textContent));
  assert.equal(core.isFullCatalogLoaded(),true);
  assert.equal(core.isImagesLoaded(),true);
  assert.equal(core.realProducts.length,5945);
  assert.equal(core.realProducts.at(-1).id,'seagate-st16000dm001','orden canónico: los HDD cierran el catálogo');
  assert.equal(core.realBrands.length,87);
  for(const id of ['sparkle-arc-a380-elf','zotac-3050-eco-8gb','asus-tuf-b850m-plus-ii',
    'asus-prime-a520m-r','msi-pro-b760-p-ii','kingston-valueram-ddr4-3200-8gb-kvr32n22s8',
    'intenso-top-m2-sata-128gb','intenso-top-m2-sata-256gb','intenso-top-m2-sata-512gb','intenso-top-m2-sata-1tb']){
    assert.ok(core.realProducts.some(part=>part.id===id),'ficha cargada desde bloque diferido: '+id);
  }
  assert.equal(core.realById.get('asus-prime-a520m-r')?.image?.ean,'4711387466414','foto del bloque de placas');
  assert.equal(core.realById.get('asus-tuf-b850m-plus-ii')?.image?.ean,'4711636181853','foto del bloque de placas');
  assert.ok(core.realBiosEvidence({...fixedBuilds.am4,board:'asrock-b450m-pro4'}));
  assert.match(q('#real-slot-board').textContent,/B450M Pro4/);
  assert.match(q('#real-slot-psu').textContent,/EDGE 1000/);
  assert.match(q('#real-checks').textContent,/Incompatibilidad|no admite|Supera/i);
  assert.match(q('#real-build-price').textContent,/Total no disponible|Total: /);
  const states=[...document.querySelectorAll('#real-summary .real-price-state')];
  assert.equal(states.length,8);
  for(const node of states)assert.ok(node.textContent.trim().length>0);

  const quick=q('#real-quick-search-input');
  quick.value='CS-HYTE-Y60-WW';
  quick.dispatchEvent(new dom.window.Event('input',{bubbles:true}));
  await waitFor(()=>!q('#real-quick-search-results').hidden&&/HYTE|Y60/i.test(q('#real-quick-search-results').textContent));

  await waitFor(()=>q('[data-real-preset="pequeno"]'));
  q('[data-real-preset="pequeno"]').click();
  await waitFor(()=>/A3-mATX/.test(q('#real-slot-case').textContent));
  assert.match(q('#real-slot-psu').textContent,/MPB650PSI/);
  q('#real-preset-undo').click();
  assert.match(q('#real-slot-case').textContent,/Mood gris clara/);
});

test('dist/PiezaClave.html funciona sin conexión, sin modulepreload ni Icecat y resuelve la búsqueda diferida',async ()=>{
  execFileSync(process.execPath,['scripts/build.mjs'],{cwd:new URL('../',import.meta.url)});
  const html=await readFile(new URL('../dist/PiezaClave.html',import.meta.url),'utf8');
  assert.equal(html.includes('images.icecat.biz'),false,'sin URLs de Icecat en HTML offline');
  assert.equal(html.includes('rel="modulepreload"'),false,'sin modulepreload en HTML offline');
  const scriptBody=html.match(/<script>([\s\S]*)<\/script>/)?.[1]??'';
  assert.doesNotMatch(scriptBody,/\bimport\s*\(/,'sin import() sin empaquetar');

  const preview=new JSDOM(html,{url:'file:///demo/PiezaClave.html',runScripts:'dangerously'});
  try{
    const d=preview.window.document;
    const search=d.querySelector('#real-search');
    search.value='CS-HYTE-Y60-WW';
    search.dispatchEvent(new preview.window.Event('input',{bubbles:true}));
    await waitFor(()=>{
      const cards=[...d.querySelectorAll('#real-parts .real-card')].filter(card=>card.dataset.reference==='CS-HYTE-Y60-WW');
      return cards.length===1;
    });
    assert.match(d.querySelector('#real-parts').textContent,/Y60/);
    await waitFor(()=>d.querySelector('[data-real-preset="4k"]'));
    const card4k=d.querySelector('[data-real-preset="4k"]');
    card4k.click();
    await waitFor(()=>card4k.getAttribute('aria-pressed')==='true'&&!card4k.hasAttribute('aria-busy'));
    assert.match(d.querySelector('#real-slot-gpu').textContent,/RTX 5070 Ti/);
    assert.equal(d.querySelector('#real-preset-status').textContent,'Ejemplo cargado: Jugar en 4K.');
  }finally{
    preview.window.close();
  }
});
