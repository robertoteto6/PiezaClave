import {test} from 'node:test';
import assert from 'node:assert/strict';
import {realProducts,realById,realChecks,loadFullCatalog} from '../public/real-catalog-core.js?v=3.49';
import {budgetProposal,parseEuros} from '../public/budget-proposal.js';
import {cheapestBasket,summarizeBuildPrices} from '../public/price-view.js?v=3.49';
import {fewerStores} from '../public/shopping-list-view.js';

await loadFullCatalog();
const now=Date.parse('2026-12-22T12:00:00.000Z');
const offer=(part,priceCents,merchantId='a',shippingCents=590)=>({
  productId:part.id,reference:part.reference,brand:part.brand,zone:'ES-PENINSULA',currency:'EUR',vatIncluded:true,stock:'in-stock',
  condition:'new',merchantId,merchant:'Tienda '+merchantId,seller:'Tienda '+merchantId,url:'https://tienda.test/'+part.id,
  priceCents,shippingCents,observedAt:'2026-12-22T00:00:00.000Z',expiresAt:'2026-12-23T00:00:00.000Z'
});
// Precios inventados solo para la prueba: por potencia en las gráficas y fijos en el resto.
const chips=[['Arc A380',20000],['RX 7600',30000],['RTX 5060 Ti',60000],['RTX 5060',40000],['RTX 5070 Ti',120000],['RTX 5070',80000],['RTX 5080',200000]];
const base={cpu:15000,board:9000,ram:15000,ssd:10000,psu:7000,case:5000,cooler:3000};
const rows=realProducts.filter(part=>!part.browseOnly).flatMap(part=>{
  const price=part.type==='gpu'?chips.find(([chip])=>part.model.includes(chip))?.[1]:base[part.type];
  return price?[offer(part,price)]:[];
});

test('propone un PC completo dentro del presupuesto, sin avisos y mejor cuanto más se gasta',()=>{
  let last=0;
  for(const euros of [900,1100,1300,1800,2600]){
    const proposal=budgetProposal(euros*100,rows,now);
    assert.equal(proposal.fits,true,euros);
    assert.ok(proposal.total<=euros*100);
    assert.deepEqual(realChecks(proposal.build),{issues:[],warnings:[],count:8});
    assert.equal(summarizeBuildPrices(proposal.parts,rows,now).subtotal,proposal.total);
    const gpu=proposal.basket.picks[1].priceCents;
    assert.ok(gpu>=last,'la gráfica no empeora con más dinero');
    last=gpu;
  }
  assert.ok(last>100000);
});
test('una placa PCIe 3.0 va con un SSD de su velocidad y, si no hay ninguno con oferta, se elige otra placa',()=>{
  const typed=type=>rows.filter(row=>realById.get(row.productId).type===type);
  const a520=typed('board').filter(row=>/A520/.test(realById.get(row.productId).model)).map(row=>({...row,priceCents:6000}));
  const cheaper=[...rows.filter(row=>!a520.some(({productId})=>productId===row.productId)),...a520];
  const gen3=row=>/PCIe 3/.test(realById.get(row.productId).summary);
  const low=budgetProposal(90000,cheaper,now);
  assert.equal(low.fits,true);
  assert.match(realById.get(low.build.board).model,/A520/);
  assert.match(realById.get(low.build.ssd).summary,/PCIe 3/);
  const noGen3=cheaper.filter(row=>realById.get(row.productId).type!=='ssd'||!gen3(row));
  const other=budgetProposal(90000,noGen3,now);
  assert.equal(other.fits,true);
  assert.match(realById.get(other.build.board).model,/B550/);
  assert.match(realById.get(other.build.ssd).summary,/PCIe [45]/);
  for(const {build} of [low,other])assert.deepEqual(realChecks(build),{issues:[],warnings:[],count:8});
});
test('no se queda en una gráfica mucho peor por no contar con las intermedias, y con margen mejora el procesador',()=>{
  const cpus=[['Ryzen 7 9800X3D',40000],['Ryzen 7 7800X3D',32000],['Ryzen 7 9700X',30000]];
  const small=part=>part.type==='gpu'&&/RTX 3050|RTX 5060 Ti/.test(part.model)&&part.summary.startsWith('8 GB');
  const own=part=>small(part)||part.model.includes('RTX 3050')||cpus.some(([model])=>part.model===model);
  const list=rows.filter(row=>!own(realById.get(row.productId)));
  for(const [model,cents] of cpus)list.push(offer(realProducts.find(p=>p.type==='cpu'&&p.model===model),cents));
  for(const [chip,cents] of [['RTX 3050',26000],['RTX 5060 Ti',46000]])
    list.push(offer(realProducts.find(p=>small(p)&&!p.browseOnly&&p.model.includes(chip)),cents));
  const model=(euros,type)=>realById.get(budgetProposal(euros*100,list,now).build[type]).model;
  assert.match(model(910,'gpu'),/3050/);
  assert.match(model(1110,'gpu'),/5060 Ti/);
  assert.match(model(2850,'cpu'),/7800X3D/);
  assert.match(model(3200,'cpu'),/9800X3D/);
});
test('si no llega, enseña el más barato y dice que no cabe; sin ofertas no propone nada',()=>{
  const low=budgetProposal(10000,rows,now);
  assert.equal(low.fits,false);
  assert.ok(low.total>10000);
  assert.equal(budgetProposal(200000,[],now),null);
  assert.equal(budgetProposal(200000,rows.filter(row=>!row.reference||realProducts.find(p=>p.id===row.productId).type!=='psu'),now),null);
});
test('entiende el importe escrito a la española',()=>{
  assert.deepEqual(['1.200','1200 €','1 200 euros','1.200,50','999','1200.50','1,200.50','1500eur','1500 EUR'].map(parseEuros),[120000,120000,120000,120050,99900,120050,120050,150000,150000]);
  assert.deepEqual(['','0','abc','12.34.5','-5','1.2000','1.200,500','1.200.50','1.000.000','1€2'].map(parseEuros),[null,null,null,null,null,null,null,null,null,null]);
});
test('un envío por tienda: el mayor de sus piezas, y junta la compra cuando compensa',()=>{
  const [a,b]=realProducts.filter(part=>!part.browseOnly);
  const list=[offer(a,10000,'x',500),offer(b,10000,'x',300),offer(b,9900,'y',590)];
  const basket=cheapestBasket([a,b],list,now);
  assert.equal(basket.total,20500);
  assert.deepEqual([...basket.shipping],[['x',500]]);
  // Un envío caro en una pieza no obliga a pagarlo si hay otra tienda mejor.
  assert.equal(cheapestBasket([a,b],[offer(a,10000,'x',0),offer(b,10000,'x',900),offer(b,10100,'y',0)],now).total,20100);
});
test('propone menos tiendas solo si cubren lo mismo por un precio parecido',()=>{
  const [a,b]=realProducts.filter(part=>!part.browseOnly);
  const near=[offer(a,10000,'x',0),offer(a,10900,'y',0),offer(b,20000,'y',0)];
  const best=cheapestBasket([a,b],near,now), few=fewerStores([a,b],best,near,now);
  assert.equal(best.total,30000);
  assert.deepEqual([few.total,[...few.shipping.keys()]],[30900,['y']]);
  const far=[offer(a,10000,'x',0),offer(a,14000,'y',0),offer(b,20000,'y',0)];
  assert.equal(fewerStores([a,b],cheapestBasket([a,b],far,now),far,now),null);
  const partial=[offer(a,10000,'x',0),offer(b,20000,'y',0)];
  assert.equal(fewerStores([a,b],cheapestBasket([a,b],partial,now),partial,now),null);
});
