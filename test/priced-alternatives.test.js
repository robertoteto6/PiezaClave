import {test} from 'node:test';
import assert from 'node:assert/strict';
import {realById,realChecks,realProducts,loadFullCatalog,emptySlot} from '../public/real-catalog-core.js?v=3.49';
import {pricedAlternatives,pricedCandidates,typesToLoad} from '../public/priced-alternatives.js?v=3.49';
import {fixedBuilds} from './fixtures/fixed-builds.js';

await loadFullCatalog({withImages:false});
const now=Date.parse('2026-12-22T12:00:00Z');
const offer=(id,priceCents,extra={})=>{
  const {brand,reference}=realById.get(id);
  return {productId:id,brand,reference,zone:'ES-PENINSULA',currency:'EUR',vatIncluded:true,stock:'in-stock',condition:'new',
    merchantId:'test',merchant:'Tienda de prueba',seller:'Tienda de prueba',url:'https://test.example/'+id,priceCents,shippingCents:0,
    observedAt:'2026-12-22T11:00:00.000Z',expiresAt:'2026-12-23T11:00:00.000Z',...extra};
};
const ids=(slot,rows,build=fixedBuilds['4k'])=>pricedCandidates(realById.get(build[slot]),build,rows,now).map(({part})=>part.id);

test('propone el mismo chip gráfico, placa equivalente y torre doble, nunca algo peor',()=>{
  const rows=[
    offer('asus-5070-dual-oc',90000),offer('pny-5080-triple-argb-oc',210000),
    offer('msi-pro-b850m-p-wifi',17000),offer('asus-tuf-x870e-plus-wifi7',36000),
    offer('coolermaster-hyper-212-3dhp-black',2500),offer('mars-gaming-mcpu-x26-black',4000)
  ];
  assert.deepEqual(ids('gpu',rows),['pny-5080-triple-argb-oc']);
  assert.deepEqual(ids('board',rows),['asus-tuf-x870e-plus-wifi7']);
  assert.deepEqual(ids('cooler',rows),['mars-gaming-mcpu-x26-black']);
});

test('no cambia un Ryzen 5 5600 por versiones con menos caché',()=>{
  const small=realProducts.filter(part=>part.type==='cpu'&&/^Ryzen 5 5(500|600G)/.test(part.model));
  assert.ok(small.length);
  assert.deepEqual(ids('cpu',small.map(part=>offer(part.id,9000)),fixedBuilds.am4),[]);
});

test('ignora ofertas caducadas y con el envío por confirmar',()=>{
  const id='pny-5080-triple-argb-oc';
  assert.deepEqual(ids('gpu',[offer(id,1000,{expiresAt:'2026-12-22T11:30:00.000Z'})]),[]);
  assert.deepEqual(ids('gpu',[offer(id,1000,{shippingCents:null})]),[]);
});

test('la propuesta conjunta encaja, avisa de lo que no encuentra y no toca el montaje',()=>{
  const build={...fixedBuilds['4k'],ssd:emptySlot},before={...build};
  const rows=[offer('pny-5080-triple-argb-oc',210000),offer('asus-tuf-x870e-plus-wifi7',36000)];
  const result=pricedAlternatives(build,['gpu','board','psu','ssd'],rows,now);
  assert.deepEqual(result.found.map(({slot,to})=>[slot,to.id]),[['gpu','pny-5080-triple-argb-oc'],['board','asus-tuf-x870e-plus-wifi7']]);
  assert.deepEqual(result.unresolved.map(({slot})=>slot),['psu']);
  assert.deepEqual(realChecks(result.next).issues,[]);
  assert.equal(result.next.ssd,emptySlot);
  assert.deepEqual(build,before);
});

test('descarta la que añade un conflicto aunque sea la más barata',()=>{
  // Una RTX 5070 más larga que el hueco de la caja compacta.
  const build=fixedBuilds.sff,limit=realById.get(build.case).spec.maxGpu;
  const same=realProducts.filter(part=>part.type==='gpu'&&!part.browseOnly&&/RTX 5070 12/.test(part.model)&&part.id!==build.gpu);
  const long=same.find(part=>part.spec.length>limit);
  const short=same.find(part=>!realChecks({...build,gpu:part.id}).issues.length);
  assert.ok(long&&short);
  const {found}=pricedAlternatives(build,['gpu'],[offer(long.id,1000),offer(short.id,90000)],now);
  assert.deepEqual(found.map(({to})=>to.id),[short.id]);
});

test('carga solo los tipos necesarios, con placa y caja para comprobar',()=>{
  assert.deepEqual(typesToLoad(['ssd','ssd2']),['ssd','board','case']);
});
