import {test} from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {deserialize} from 'node:v8';
import * as core from '../public/real-catalog-core.js';
import {applyCatalogSpecOverlays} from '../public/catalog-spec-overlays.js';

test('los complementos respetan los campos explícitos, incluidos cero, false y null',()=>{
  const part={id:'ryzen-7600x',spec:{maxMemoryMt:0,expoSupport:false,architecture:null}};
  assert.equal(applyCatalogSpecOverlays(part),true);
  assert.equal(part.spec.maxMemoryMt,0);
  assert.equal(part.spec.expoSupport,false);
  assert.equal(part.spec.architecture,null);
  assert.equal(part.spec.cacheL1Kb,384);
  assert.equal(applyCatalogSpecOverlays(part),false,'segunda aplicación idempotente');
  const board={id:'msi-b850m-gaming-wifi6e',spec:{},ean:'conservada'};
  applyCatalogSpecOverlays(board);
  assert.equal(board.ean,'conservada','metadato explícito no sustituido');
  const withoutEan={id:board.id,spec:{}};
  applyCatalogSpecOverlays(withoutEan);
  assert.equal(withoutEan.ean,'4711377399807','metadato ausente se completa fuera de spec');
  assert.equal(withoutEan.spec.__ean,undefined);
});

test('la carga selectiva aplica ambos complementos sin otros bloques ni fotos y coincide con la carga completa independiente',async ()=>{
  for(const key of core.catalogChunks)assert.equal(core.isChunkLoaded(key),false,key);
  const starter=core.realById.get('ryzen-7600');
  assert.equal(starter.spec.codename,'Raphael AM5','la portada incluye el complemento reducido');
  const initial=structuredClone(core.realProducts);
  const cpu=core.loadCatalogForType('cpu',{withImages:false});
  const board=core.loadCatalogForType('board',{withImages:false});
  await Promise.all([cpu,board,core.loadCatalogForType('cpu',{withImages:false})]);
  assert.equal(core.realById.get('ryzen-7600'),starter,'mantiene la identidad de la ficha base');
  assert.equal(starter.spec.codename,'Raphael AM5','complemento de la tarde');
  assert.equal(core.realById.get('msi-pro-b650m-a-wifi').spec.chipset,'B650','primer complemento en ficha base');
  assert.equal(core.realById.get('msi-pro-b650m-a-wifi').spec.bluetooth,'Bluetooth 5.3','segundo complemento');
  for(const key of core.catalogChunks){
    assert.equal(core.isChunkLoaded(key),key==='cpu'||key==='board',key);
    assert.equal(core.isImagesLoaded(key),false,'sin fotos '+key);
  }
  await core.loadCatalogForType('psu',{withImages:false});
  assert.equal(core.realById.get('montech-beta-2-550').spec.cpu8Count,2,'registro posterior');
  assert.equal(core.isChunkLoaded('gpu'),false);
  await core.loadFullCatalog({withImages:false});
  const raw=execFileSync(process.execPath,['--input-type=module','-e',
    'import {serialize} from "node:v8"; import {realProducts} from "./public/real-catalog.js"; process.stdout.write(serialize(realProducts.map(({image,...p})=>p)));'],
    {cwd:new URL('../',import.meta.url),maxBuffer:24*1024*1024});
  const full=deserialize(raw);
  assert.equal(core.realProducts.length,full.length);
  assert.deepEqual(core.realProducts.map(p=>p.id),full.map(p=>p.id),'orden e identidades');
  for(const part of full)assert.deepEqual(core.realById.get(part.id),part,part.id);
  for(const part of initial)assert.deepEqual(part,core.realById.get(part.id),'ficha inicial '+part.id);
  assert.equal(core.isImagesLoaded(),false);
});
