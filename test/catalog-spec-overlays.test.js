import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {applyCatalogSpecFields,loadFullCatalog,realById,realCardRows,realChecks,realDetailRows,realProducts,realStarter} from '../public/real-catalog-core.js?v=3.49';
import {mergeSpecOverlays,servedKeys,sources} from '../scripts/catalog-spec-overlays.mjs';

const root=new URL('../',import.meta.url);

test('los complementos respetan los campos explícitos, incluidos cero, false y null',()=>{
  const part={spec:{a:0,b:false,c:null},ean:'conservada'};
  applyCatalogSpecFields(part,{a:1,b:true,c:'x',d:2,__ean:'otra',__year:2024});
  assert.deepEqual(part,{spec:{a:0,b:false,c:null,d:2},ean:'conservada',year:2024});
});

test('si dos complementos aportan un campo gana el posterior y solo pasan las claves servidas',()=>{
  const early={x:{tdpW:1,codename:'fuera'},y:{tdpW:3}}, late={x:{tdpW:2}};
  assert.deepEqual(mergeSpecOverlays([early,late],['tdpW']),{x:{tdpW:2},y:{tdpW:3}});
});

test('las fichas iniciales y las diferidas reciben sus complementos',async ()=>{
  assert.equal(realById.get('msi-pro-b650m-a-wifi').spec.chipset,'B650');
  assert.equal(realById.get('amd-radeon-rx-9060-xt'),undefined);
  await loadFullCatalog({withImages:false});
  assert.equal(realById.get('amd-radeon-rx-9060-xt').spec.tdpW,160);
  assert.equal(realById.get('msi-b850m-gaming-wifi6e').ean,'4711377399807');
});

test('ningún código de la aplicación lee un campo de los complementos que no se envía',()=>{
  const files=readdirSync(new URL('public/',root))
    .filter(name=>name.endsWith('.js')&&!/-data\.js$|^cover-parts|^catalog-spec-overlays/.test(name))
    .map(name=>'public/'+name)
    .concat('scripts/generate-static.mjs');
  // Las fichas en línea del catálogo declaran datos; no son lecturas.
  const code=files.map(path=>readFileSync(new URL(path,root),'utf8')).join('\n')
    .split('\n').filter(line=>!/^\s*part\(/.test(line)).join('\n');
  const keys=new Set(Object.values(mergeSpecOverlays(sources)).flatMap(Object.keys));
  const missing=[...keys].filter(key=>{
    const name=key.replace(/^__/,'');
    return !servedKeys.includes(key)&&new RegExp('\\.'+name+'\\b|[\'"]'+name+'[\'"]|[{,]\\s*'+name+'\\s*[,}]').test(code);
  });
  assert.deepEqual(missing,[],'añade estas claves a servedKeys en scripts/catalog-spec-overlays.mjs y regenera');
});

test('las fuentes completas no cambian fichas ni comprobaciones respecto a lo que se envía',async ()=>{
  await loadFullCatalog({withImages:false});
  const visible=()=>new Map(realProducts.map(part=>[part.id,JSON.stringify([
    realCardRows(part),realDetailRows(part),part.ean,realChecks({...realStarter,[part.type]:part.id})])]));
  const before=visible();
  const full=mergeSpecOverlays(sources);
  // Modifica el catálogo en memoria: debe ser la última prueba del archivo.
  for(const part of realProducts)applyCatalogSpecFields(part,full[part.id]);
  const changed=[...visible()].filter(([id,value])=>before.get(id)!==value).map(([id])=>id);
  assert.deepEqual(changed,[]);
});
