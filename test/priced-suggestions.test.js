import {test} from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {JSDOM} from 'jsdom';

// Precios inventados solo para la prueba: se sirven en lugar de los publicados.
const now=Date.now(), day=86400000;
const offer=(id,part,priceCents,merchantId='a',shippingCents=500)=>({
  productId:id,reference:part.reference,brand:part.brand,zone:'ES-PENINSULA',currency:'EUR',vatIncluded:true,stock:'in-stock',
  condition:'new',merchantId,merchant:'Tienda '+merchantId,seller:'Tienda '+merchantId,url:'https://tienda.test/'+id,
  priceCents,shippingCents,observedAt:new Date(now-day/2).toISOString(),expiresAt:new Date(now+day).toISOString()
});
globalThis.testPrices=[];
registerHooks({load(url,context,next){
  return url.includes('/price-data.js')
    ?{format:'module',shortCircuit:true,source:'export const publishedPrices=globalThis.testPrices;'}
    :next(url,context);
}});
const core=await import('../public/real-catalog-core.js?v=3.49');
await core.loadFullCatalog();
const {realById,realChecks,realProducts}=core;
const gaming=await import('../public/gaming.js?v=3.49');
const base={cpu:15000,board:9000,ram:15000,ssd:10000,psu:7000,case:5000,cooler:3000};
const chips=[['RTX 5060 Ti',45000],['RTX 5060',32000],['RTX 5070 Ti',95000],['RX 9070 XT',80000],['RTX 5080',130000]];
const parts=realProducts.filter(part=>!part.browseOnly);
globalThis.testPrices.push(...parts.flatMap(part=>{
  const price=part.type==='gpu'?chips.find(([chip])=>part.model.includes(chip))?.[1]:base[part.type];
  return price?[offer(part.id,part,price)]:[];
}));
const {loadPublishedPrices}=await import('../public/price-view.js?v=3.49');
await loadPublishedPrices();
const {createGamingProposal}=await import('../public/gaming-proposal.js?v=3.49');
const {totalChange}=await import('../public/price-delta.js?v=3.49');
const {createIdeas}=await import('../public/upgrade-easy.js?v=3.49');
const {shareMessage}=await import('../public/share-view.js?v=3.49');
const {fixedBuilds}=await import('./fixtures/fixed-builds.js');
const {realStarter}=core;
const market=createGamingProposal(gaming);

test('por juego: elige la gráfica comprable más barata que llega y monta un PC con oferta en todo',()=>{
  const options=[{model:'RTX 5080',avg:200},{model:'RTX 5070 Ti',avg:170},{model:'RTX 5060 Ti 16 GB',avg:110},{model:'RTX 5060',avg:95}];
  assert.equal(market.choose(options,100,'avg').model,'RTX 5060 Ti 16 GB');
  assert.equal(market.choose(options,90,'avg').model,'RTX 5060');
  assert.equal(market.choose(options,'max','avg').model,'RTX 5080');
  const pc=market.pc('RTX 5060 Ti 16 GB',100);
  assert.equal(pc.instead,null);
  assert.deepEqual(realChecks(pc.build),{issues:[],warnings:[],count:8});
  assert.ok(pc.basket.picks.every(Boolean));
});
test('por juego: si la gráfica de la prueba no se vende, propone otra más rápida y lo dice',()=>{
  assert.equal(market.onSale().has('RTX 5070'),false);
  const pc=market.pc('RTX 5070',100);
  assert.equal(pc.instead.model,'RTX 5070');
  assert.ok(pc.instead.gain>=5&&pc.instead.count>=10);
  assert.ok(market.compare(pc.model,'RTX 5070').ratio>=1.05);
});
test('el cambio de precio compara el total del PC con un solo envío por tienda',()=>{
  const chosen={...realStarter};
  const [current,other]=[chosen.ram,parts.find(part=>part.type==='ram'&&part.id!==chosen.ram).id];
  const rows=realStarterRows(chosen,{[current]:10000}).concat(offer(other,realById.get(other),14000));
  assert.equal(totalChange(chosen,'ram',[other,current],rows).get(other),4000);
  assert.equal(totalChange(chosen,'ram',[current],rows).get(current),null);
  // Otra tienda: se suma también su envío.
  const away=realStarterRows(chosen,{[current]:10000}).concat(offer(other,realById.get(other),9000,'b',700));
  assert.equal(totalChange(chosen,'ram',[other],away).get(other),-300);
  // Sin oferta de la pieza actual no hay con qué comparar.
  assert.equal(totalChange(chosen,'ram',[other],rows.filter(row=>row.productId!==current)).get(other),null);
});
function realStarterRows(chosen,prices){
  return Object.values(chosen).filter(id=>realById.has(id)).map(id=>offer(id,realById.get(id),prices[id]??20000));
}
test('mejorar mi PC: respeta el importe, no añade conflictos y cuenta todo lo que hay que comprar',()=>{
  const ideas=createIdeas(gaming);
  for(const chosen of Object.values(fixedBuilds)){
    const before=realChecks(chosen);
    for(const goal of ['auto','gpu','ram','ssd'])for(const limit of [20000,60000,Infinity]){
      const {list,next}=ideas(chosen,goal,limit);
      for(const idea of [...list,next].filter(Boolean)){
        const after=realChecks(idea.next);
        assert.ok(after.issues.every(issue=>before.issues.includes(issue))&&after.warnings.every(note=>before.warnings.includes(note)));
        assert.deepEqual(idea.slots,Object.keys(idea.next).filter(slot=>idea.next[slot]!==chosen[slot]));
        assert.ok(idea.total>=idea.offers.reduce((sum,row)=>sum+row.priceCents,0));
        if(goal!=='auto')assert.equal(idea.goal,goal);
      }
      assert.ok(list.every(idea=>idea.total<=limit),goal+' '+limit);
      if(next)assert.ok(next.total>limit);
    }
  }
});
test('mejorar mi PC: con más dinero la gráfica propuesta no empeora',()=>{
  const ideas=createIdeas(gaming), chosen={...realStarter,gpu:parts.find(part=>part.model.includes('RTX 5060')&&!part.model.includes('Ti')&&part.type==='gpu').id};
  const scores=[60000,100000,Infinity].map(limit=>ideas(chosen,'gpu',limit).list[0]?.score??0);
  assert.ok(scores[0]>1&&scores[0]<=scores[1]&&scores[1]<=scores[2],scores.join(' '));
});
test('compartir: el mensaje nombra procesador y gráfica, y el enlace de WhatsApp lleva el montaje',async()=>{
  const name=part=>part.brand+' '+part.model;
  assert.equal(shareMessage({},name),'Mira mi PC en PiezaClave');
  assert.match(shareMessage(realStarter,name),/^Mira mi PC: AMD .+ \+ /);
  const dom=new JSDOM('<button id="real-share"></button><a id="real-share-whatsapp"></a><button id="real-build-copy"></button>',{url:'https://piezaclavepc.es/'});
  const shared=[];
  for(const [key,value] of Object.entries({window:dom.window,document:dom.window.document,location:dom.window.location,
    navigator:{share:async data=>{shared.push(data);}}}))Object.defineProperty(globalThis,key,{value,configurable:true,writable:true});
  dom.window.matchMedia=()=>({matches:true});
  const {createShare}=await import('../public/share-view.js?v=3.49');
  const sharing=createShare({getChosen:()=>realStarter,partName:name});
  assert.equal(sharing.direct(),true);
  assert.equal(await sharing.share(),true);
  const url=core.catalogBuildUrl(realStarter,'https://piezaclavepc.es/');
  assert.equal(shared[0].url,url);
  const link=new URL(dom.window.document.querySelector('#real-share-whatsapp').href);
  assert.equal(link.host,'wa.me');
  assert.ok(link.searchParams.get('text').endsWith(url));
  navigator.share=async()=>{throw Object.assign(Error(),{name:'AbortError'});};
  assert.equal(await sharing.share(),true,'cerrar el menú no es un fallo');
  navigator.share=async()=>{throw Error();};
  assert.equal(await sharing.share(),false);
});

test('procesador: solo compara con pruebas en común y las cotas van hacia el lado seguro',async()=>{
  const {cpuCatalog}=await import('../public/cpu-gaming.js?v=3.49');
  const {cpuGain,cpuRatio,minCpuGames}=await import('../public/performance-compare.js?v=3.49');
  const gain=(a,b)=>cpuGain(cpuCatalog,realById.get(a),realById.get(b),realById);
  const direct=gain('ryzen-9800x3d','ryzen-7800x3d');
  assert.ok(!direct.bound&&direct.ratio>1&&direct.count>=minCpuGames);
  assert.ok(Math.abs(cpuRatio(cpuCatalog,'ryzen-7800x3d','ryzen-9800x3d').ratio*direct.ratio-1)<1e-9);
  // 7600X y 5500 no se midieron juntos: el 7500F, más lento que el 7600X, da el mínimo.
  const bound=gain('ryzen-7600x','ryzen-5500');
  assert.ok(bound.bound);
  assert.deepEqual(bound.via,['ryzen-7500f','ryzen-5500']);
  assert.equal(gain('ryzen-4500','ryzen-9800x3d'),null);
  // Las parejas de la cota comparten zócalo y el lento no gana en núcleos ni en frecuencia.
  for(const [slow,fast] of [['ryzen-5600','ryzen-5600x'],['ryzen-5700x','ryzen-5800x'],['ryzen-5800x','ryzen-5800xt'],['ryzen-7500f','ryzen-7600'],
    ['ryzen-7600','ryzen-7600x'],['ryzen-7500f','ryzen-7700']]){
    const [a,b]=[slow,fast].map(id=>realById.get(id).spec);
    assert.ok(a.socket===b.socket&&a.cores<=b.cores&&a.boostGhz<=b.boostGhz,slow+' '+fast);
  }
});
test('mejorar mi PC: propone procesador con lo que obliga a cambiar y sin conflictos nuevos',async()=>{
  const {cpuCatalog}=await import('../public/cpu-gaming.js?v=3.49');
  const ideas=createIdeas(gaming,cpuCatalog), am4={...fixedBuilds.am4,cpu:'ryzen-5500',gpu:'asus-5070-dual-oc'};
  for(const chosen of [...Object.values(fixedBuilds),am4]){
    const before=realChecks(chosen), {list}=ideas(chosen,'cpu');
    for(const idea of list){
      const after=realChecks(idea.next);
      assert.ok(after.issues.every(issue=>before.issues.includes(issue))&&after.warnings.every(note=>before.warnings.includes(note)));
      assert.equal(idea.slots.includes('board'),realById.get(idea.next.cpu).spec.socket!==realById.get(chosen.cpu).spec.socket);
      assert.ok(idea.score>=1.15);
    }
  }
  const held=ideas(am4,'auto');
  assert.ok(held.holdsBack&&held.list[0].goal==='cpu','un procesador que frena va primero');
  assert.ok(ideas(fixedBuilds.am5,'auto').list.every(idea=>idea.goal!=='cpu'),'si no frena, no se propone sin pedirlo');
});
test('comparación: la frase usa el precio y las pruebas, y calla lo que no sabe',async()=>{
  const {verdict,sharedGpuFps}=await import('../public/compare-summary.js?v=3.49');
  const {cpuCatalog}=await import('../public/cpu-gaming.js?v=3.49');
  const data={games:gaming.games,cpuCatalog}, name=part=>part.model;
  const say=(ids,totals)=>verdict(ids.map(id=>realById.get(id)),new Map(ids.map((id,i)=>[id,totals[i]])),name,data).map(line=>line.text);
  assert.match(say(['asus-5060-dual-oc','asus-5070-dual-oc'],[32000,60000])[0],/^cuesta 280 € más y rinde un \d+\s% más en juegos que /);
  assert.match(say(['asus-5070-dual-oc','asus-5060-dual-oc'],[undefined,undefined])[0],/^rinde un \d+\s% menos en juegos/);
  assert.match(say(['ryzen-5500','ryzen-7600x'],[9000,18000])[0],/rinde al menos un \d+\s% más/);
  assert.match(say(['ryzen-7600x','ryzen-5500'],[9000,18000])[0],/rinde al menos un \d+\s% menos/);
  assert.match(say(['samsung-990-pro-1tb','samsung-990-pro-2tb'],[10000,16000])[0],/^cuesta 60 € más y tiene 1000 GB más/);
  assert.deepEqual(say(['ryzen-4500','ryzen-9800x3d'],[undefined,undefined]),[]);
  const fps=sharedGpuFps(gaming.games,['RTX 5060','RTX 5070']);
  assert.ok(fps.games.length&&fps.games.every(([,values])=>values.length===2&&values.every(value=>value>0)));
  assert.equal(sharedGpuFps(gaming.games,['RTX 5070',null]),null);
});

test('mejorar mi PC: reconoce el PC que se escribe y no compara lo que no se ha medido',async()=>{
  const {findOption,ownedOptions}=await import('../public/upgrade-easy.js?v=3.49');
  const owned=ownedOptions(gaming), found=(slot,text)=>findOption(text,owned[slot])?.label;
  assert.equal(found('gpu','gtx 1060 6gb'),'GTX 1060');
  assert.equal(found('gpu','RTX2080Ti'),'RTX 2080 Ti');
  assert.equal(found('gpu','rtx 4060 ti'),'RTX 4060 Ti 8 GB','sin decir la memoria, la menor');
  assert.equal(found('gpu','4060 ti 16 gb'),'RTX 4060 Ti 16 GB','también sin escribir RTX');
  assert.equal(found('gpu','rtx 4060 ti 16'),'RTX 4060 Ti 16 GB');
  assert.equal(found('cpu','3600'),'Ryzen 5 3600');
  assert.equal(found('cpu','i5 12400f'),'Core i5-12400F');
  assert.equal(found('cpu','zz'),undefined);
  // Con marca y memoria, o sin la gama: nombran la misma pieza.
  assert.equal(found('gpu','nvidia 1060 6gb'),'GTX 1060');
  assert.equal(found('gpu','geforce 3060 12 gb'),'RTX 3060');
  assert.equal(found('gpu','nvidia 4060 ti 16gb'),'RTX 4060 Ti 16 GB');
  assert.equal(found('gpu','nvidia 4060 ti'),'RTX 4060 Ti 8 GB');
  assert.equal(found('gpu','radeon 9070xt'),'RX 9070 XT');
  assert.equal(found('cpu','ryzen 3600'),'Ryzen 5 3600');
  assert.equal(found('cpu','amd ryzen 7600x'),'Ryzen 5 7600X');
  // Lo que no nombra un modelo sigue sin adivinarse.
  for(const text of ['i7','ryzen 5','ryzen 360','1060 ti super'])assert.equal(found(text.startsWith('1')?'gpu':'cpu',text),undefined,text);
  const ideas=createIdeas(gaming), empty=Object.fromEntries(Object.keys(realStarter).map(slot=>[slot,core.emptySlot]));
  const old={...empty,gpu:owned.gpu.find(({label})=>label==='GTX 1060').id};
  const [idea]=ideas(old,'gpu',60000).list;
  assert.match(idea.gain,/^\d+ FPS en /);
  assert.doesNotMatch(idea.gain+idea.detail,/%/);
  assert.match(idea.detail,/Pide una fuente de \d+ W/);
  assert.deepEqual(idea.slots,['gpu'],'sin saber la fuente no se añade otra');
  // Nunca a peor: con una RTX 2080 Ti no vale una gráfica de entrada.
  for(const {offers,parts} of ideas(empty,'gpu',Infinity,Date.now(),'RTX 2080 Ti').list){
    assert.ok(offers.length);
    assert.doesNotMatch(parts[0].model,/RTX 5060(?! Ti)|RX 7600/);
  }
  assert.equal(ideas(empty,'gpu',Infinity).list.length,0,'sin gráfica no se propone nada');
});
test('cambiar de gráfica: el rendimiento sale de cinco juegos comunes o no sale',async()=>{
  const {gpuChange}=await import('../public/part-facts.js?v=3.49');
  const {gpuRatio}=await import('../public/performance-compare.js?v=3.49');
  const byModel=new Map(parts.filter(part=>part.type==='gpu').map(part=>[gaming.gpuModelForPart(part),part]));
  byModel.delete(null);
  let shown=0;
  for(const [a,partA] of byModel)for(const [b,partB] of byModel){
    const change=gpuChange(partA,partB), {ratio,games}=gpuRatio(gaming.games,a,b);
    if(a===b||games<5)assert.equal(change,null,a+' / '+b);
    else{shown++;assert.ok(Math.abs(change/ratio-1)<.01,a+' / '+b);}
  }
  assert.ok(shown>500);
});
