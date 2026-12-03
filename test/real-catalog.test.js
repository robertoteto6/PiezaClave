import {test} from 'node:test';
import assert from 'node:assert/strict';
import {realProducts,realPresets,realStarter,realChecks,normalizeRealSelection,filterRealParts,realShoppingList,realBrands,realEras} from '../public/real-catalog.js';

test('catálogo: identidades únicas, ocho categorías y fichas HTTPS sin ofertas simuladas',()=>{
  assert.equal(new Set(realProducts.map(p=>p.id)).size,realProducts.length);
  assert.equal(new Set(realProducts.map(p=>p.type)).size,8);
  const identity=p=>JSON.stringify([p.brand.toUpperCase(),p.reference.toUpperCase()]);
  const selectable=realProducts.filter(p=>!p.browseOnly);
  assert.equal(new Set(selectable.map(identity)).size,selectable.length);
  for(const p of realProducts){
    assert.match(p.id,/^[a-z0-9][a-z0-9-]+$/);
    if(p.year!==undefined)assert.ok(Number.isInteger(p.year)&&p.year>=2016&&p.year<=2026,p.id);
    assert.ok(p.spec&&typeof p.spec==='object'&&!Array.isArray(p.spec),p.id);
    if(!p.browseOnly){
      const shape={
        cpu:{socket:'string'},gpu:{length:'number',psuMin:'number',connector:'string'},
        board:{socket:'string',memory:'string',form:'string',storage:'list'},
        ram:{memory:'string'},ssd:{storage:'string'},
        psu:{watts:'number',form:'string',length:'number',connectors:'list'},
        case:{forms:'list',psuForm:'string',maxPsu:'number',maxGpu:'number',maxCooler:'number'},
        cooler:{sockets:'list',height:'number'}
      };
      for(const [field,kind] of Object.entries(shape[p.type])){
        const value=p.spec[field];
        assert.ok(kind==='list'?Array.isArray(value)&&value.every(x=>typeof x==='string'&&x.length):
          kind==='number'?Number.isFinite(value)&&value>0:typeof value==='string'&&value.length,p.id+' '+field);
      }
    }
    assert.ok(p.reference&&p.summary);
    assert.equal(new URL(p.source).protocol,'https:');
    assert.ok(!('offers' in p)&&!('stock' in p)&&!('price' in p));
  }
});

test('ambos montajes de referencia pasan los controles; mezclar plataformas o una fuente insuficiente avisa',()=>{
  for(const preset of Object.values(realPresets))assert.deepEqual(realChecks(preset),{issues:[],count:8});
  assert.match(realChecks({...realStarter,cpu:'ryzen-5600'}).issues.join(' '),/zócalos distintos/);
  assert.match(realChecks({...realStarter,ram:'kingston-fury-16-3200'}).issues.join(' '),/generación DDR/);
  assert.match(realChecks({...realStarter,psu:'corsair-rm650e-2025'}).issues.join(' '),/recomendación de ASUS/);
  assert.deepEqual(realChecks({cpu:'asus-5070-dual-oc'}),{issues:[],count:0});
});

test('la selección recuperada no admite IDs desconocidos ni piezas de otra categoría',()=>{
  assert.deepEqual(normalizeRealSelection(null),realStarter);
  assert.deepEqual(normalizeRealSelection({cpu:'asus-5060-dual-oc',gpu:'gpu1',ssd:'samsung-990-pro-2tb',bad:'x'}),
    {...realStarter,ssd:'samsung-990-pro-2tb'});
});
test('la lista de compra conserva referencias, fuentes y advertencias, no inventa precios',()=>{
  const text=realShoppingList({...realStarter,psu:'corsair-rm650e-2025'});
  assert.match(text,/DUAL-RTX5070-O12G/);
  assert.match(text,/https:\/\/www\.asus\.com\//);
  assert.match(text,/recomendación de ASUS/);
  assert.doesNotMatch(text,/€/);
});
test('la búsqueda no distingue mayúsculas y encuentra referencias exactas y palabras en distinto orden',()=>{
  assert.ok(filterRealParts('5070 ASUS','gpu').some(p=>p.id==='asus-5070-dual-oc'));
  assert.deepEqual(filterRealParts('MZ-V9P2T0BW','ssd').map(p=>p.id),['samsung-990-pro-2tb']);
  assert.deepEqual(filterRealParts('RTX','cpu'),[]);
});
test('filtra por marca y época sin incorporar piezas solo informativas al montaje',()=>{
  assert.equal(realBrands.length,new Set(realProducts.map(p=>p.brand)).size);
  for(const [era,[min,max]] of Object.entries(realEras)){
    const parts=filterRealParts('','',{era});
    assert.ok(parts.length>0,era);
    assert.ok(parts.every(p=>p.year>=min&&p.year<=max));
  }
  assert.ok(filterRealParts('','',{era:'unknown'}).every(p=>!p.year));
  const sorted=filterRealParts('','',{order:'newest'});
  assert.ok(sorted.every((p,i)=>i===0||(sorted[i-1].year??0)>=(p.year??0)));
  const card=realProducts.find(p=>p.browseOnly);
  assert.ok(card);
  assert.ok(filterRealParts(card.reference,card.type,{brand:card.brand}).some(x=>x.id===card.id));
  assert.ok(!filterRealParts(card.reference,card.type,{selectableOnly:true}).some(x=>x.id===card.id));
  assert.equal(normalizeRealSelection({[card.type]:card.id})[card.type],realStarter[card.type]);
});
