import {test} from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtemp,writeFile,rm,rmdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {publicReadiness} from '../lib/price-public-readiness.mjs';
import {asOf,offer,pilotIds,policy,scenario} from '../scripts/price-fixtures.mjs';

const script=fileURLToPath(new URL('../scripts/price-pilot-report.mjs',import.meta.url));
test('el informe local procesa dos archivos separados y no imprime filas originales',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'piezaclave-prices-'));
  const batch=join(dir,'batch.json'), sources=join(dir,'sources.json');
  t.after(async()=>{for(const path of [batch,sources])await rm(path,{force:true});await rmdir(dir);});
  await Promise.all([writeFile(batch,JSON.stringify(scenario())),writeFile(sources,JSON.stringify(Object.fromEntries(policy())))]);
  const exec=()=>execFileSync(process.execPath,[script,batch,sources,asOf],{encoding:'utf8'});
  const report=JSON.parse(exec());
  assert.equal(report.kind,'local-validation');
  assert.equal(report.publication.status,'no-publishable-offers');
  assert.equal(report.publication.pilot.length,6);
  assert.equal(report.coverage.find(x=>x.id==='asus-5070-dual-oc').status,'one-merchant');
  assert.ok(!JSON.stringify(report).includes('.example'));
  assert.ok(!JSON.stringify(report).includes('priceCents'));
  await writeFile(sources,'{}');
  assert.equal(JSON.parse(exec()).coverage.find(x=>x.id==='asus-5070-dual-oc').status,'no-verified-offers');
});

const eligible=()=>{
  const sources=policy();
  for(const [id,source] of sources)sources.set(id,{...source,publishAllowed:true,publicMerchant:'Etiqueta privada '+id,
    publicSellers:{['seller-'+id]:'Vendedor de prueba '+id},hosts:['retail-'+id+'.example.es']});
  return sources;
};
const ready=(source,id,patch={})=>offer(source,id,{url:'https://retail-'+source+'.example.es/item',...patch});
test('la fase publicable no confunde permiso de revisar con permiso para publicar',()=>{
  const rows=[offer('a',pilotIds[0]),offer('b',pilotIds[0])];
  const gate=publicReadiness(rows,{asOf,sourcePolicy:policy()});
  assert.equal(gate.status,'no-publishable-offers');
  assert.equal(gate.pilotComparable,0);
  assert.equal(gate.total.selectable,gate.total.noOffer);
  assert.ok(gate.total.selectable>pilotIds.length);
  assert.deepEqual(publicReadiness(rows,{asOf,sourcePolicy:eligible(),zone:'ES-CEUTA'}),{status:'zone-not-published',zone:'ES-CEUTA'});
});

test('la auditoría diferencia un vendedor adicional de una segunda tienda y separa los portes',()=>{
  const rows=[
    ready('a',pilotIds[0]),ready('b',pilotIds[0]),
    ready('a',pilotIds[1]),ready('b',pilotIds[1],{shippingCents:null}),
    ready('a',pilotIds[2],{shippingCents:null}),
    ready('b',pilotIds[3],{stock:'out-of-stock'}),
    ready('a',pilotIds[4],{observedAt:'2026-12-03T11:00:00Z'}),
    ready('b',pilotIds[5],{url:'https://retail-b.example.es/item?secret=no-publico'})
  ];
  const gate=publicReadiness(rows,{asOf,sourcePolicy:eligible()});
  assert.equal(gate.status,'pilot-partial');
  assert.equal(gate.pilotComparable,1);
  assert.deepEqual(gate.pilot.map(p=>[p.status,p.completeStores,p.shippingPendingStores]),[
    ['comparison',2,0],['singleStore',1,1],['shippingPendingOnly',0,1],['noOffer',0,0],['noOffer',0,0],['noOffer',0,0]
  ]);
  assert.equal(gate.byCategory.gpu.comparison,1);
  assert.equal(gate.byCategory.gpu.singleStore,1);
  assert.equal(gate.byCategory.ram.shippingPendingOnly,1);
  assert.equal(gate.total.selectable,gate.total.noOffer+3);
  assert.doesNotMatch(JSON.stringify(gate),/retail-|20000|Vendedor de prueba|Etiqueta privada|secret|no-publico/);
  const twoSourcesOneMerchant=eligible();
  twoSourcesOneMerchant.set('b',{...twoSourcesOneMerchant.get('b'),merchantId:'a'});
  const sameMerchant=[ready('a',pilotIds[0]),ready('b',pilotIds[0],{merchantId:'a'})];
  assert.equal(publicReadiness(sameMerchant,{asOf,sourcePolicy:twoSourcesOneMerchant}).pilot[0].status,'singleStore');
});

test('solo declara completo el piloto cuando las seis referencias son comparables',()=>{
  const rows=pilotIds.flatMap(id=>[ready('a',id),ready('b',id)]);
  const gate=publicReadiness(rows,{asOf,sourcePolicy:eligible()});
  assert.equal(gate.status,'pilot-has-comparisons');
  assert.equal(gate.pilotComparable,6);
  assert.equal(gate.total.comparison,6);
});
