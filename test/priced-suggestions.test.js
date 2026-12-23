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
