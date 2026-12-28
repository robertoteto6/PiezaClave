import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {JSDOM} from 'jsdom';
import {realProducts,realCardRows,realDetailRows,realComparison} from '../public/real-catalog.js';

// Todas las filas de una ficha, en el orden de la comparación.
const realSpecRows=part=>realComparison([part.id]).rows.slice(2).map(([label,[value]])=>[label,value]);
import {categories,categorySlugs} from '../public/builder-common.js';

// Lista fija de características por categoría. Es el contrato: si cambia la lista,
// hay que cambiar este test a propósito, no por accidente.
const expectedLabels={
  cpu:['Socket','Núcleos','Hilos','TDP','Frecuencia boost','EAN','PVP oficial de lanzamiento'],
  gpu:['Memoria','Longitud','Altura','Grosor','Potencia de fuente publicada','Criterio de esa potencia','Fuente recomendada adicional','Conector de alimentación','TDP/TBP','Frecuencia boost','EAN','PVP oficial de lanzamiento'],
  board:['Socket','Anclaje especial de refrigeración','Formato','Tipo de memoria','Ranuras de RAM','RAM máxima','Conector USB-C frontal','Wi-Fi integrado documentado','Ranuras para SSD NVMe documentadas','Formatos NVMe documentados','Enlace PCIe por ranura NVMe','Formatos M.2 SATA documentados','Puertos SATA','Puerto que se desactiva con M.2 SATA','EAN','PVP oficial de lanzamiento'],
  ram:['Tipo de memoria','Capacidad del kit','Módulos','Velocidad del perfil','Latencia CAS del perfil','Perfiles publicados','Altura del módulo','EAN','PVP oficial de lanzamiento'],
  ssd:['Capacidad nominal','Interfaz y formato','EAN','PVP oficial de lanzamiento'],
  psu:['Potencia nominal','Formato','Longitud','Conectores de gráfica','Cables PCIe independientes documentados','Terminales PCIe 6+2 documentados','Eficiencia 80 PLUS','Versión ATX','Modularidad','EAN','PVP oficial de lanzamiento'],
  case:['Formatos de placa','Puerto USB-C frontal','Formatos de fuente','Longitud máxima de fuente','Longitud máxima de fuente con ventilador inferior','Longitud máxima de gráfica','Altura máxima de gráfica','Grosor máximo de gráfica','Altura máxima de refrigeración','Bahías de 2,5 pulgadas','Bahías de 3,5 pulgadas','Condiciones de espacio para gráfica','Radiadores frontales','Límites y condiciones · posición frontal','Radiadores superiores','Límites y condiciones · posición superior','Radiadores traseros','Límites y condiciones · posición trasera','Radiadores laterales','Límites y condiciones · posición lateral','Radiadores inferiores','Límites y condiciones · posición inferior','EAN','PVP oficial de lanzamiento'],
  cooler:['Sockets documentados','Altura de refrigeración de aire de serie','RAM máxima de serie','RAM máxima en montaje alternativo','Altura en montaje alternativo','Ajuste del ventilador','Clase nominal de radiador','Longitud real del radiador','Ancho real del radiador','Grosor del radiador sin ventiladores','Grosor total con ventiladores (plano)','Grosor nominal (radiador más ventilador)','EAN','PVP oficial de lanzamiento']
};
const exampleIds={
  cpu:'intel-xeon-w-3275',gpu:'asus-5070-dual-oc',board:'gigabyte-b760i-aorus-pro-ddr4-r10',
  ram:'kingston-fury-renegade-64-3200',ssd:'samsung-990-pro-2tb',psu:'corsair-rm750e-2025',
  case:'hyte-y60-white',cooler:'arctic-liquid-freezer-iii-240-black'
};
// Filas esenciales de la tarjeta: lo necesario para elegir y comparar a simple
// vista. El resto (dimensiones, EAN, PVP, criterio de la potencia y demás filas
// secundarias) va en los detalles desplegables. Es el contrato: si cambia el
// reparto, hay que cambiar este test a propósito, no por accidente.
const expectedCardLabels={
  cpu:['Socket','Núcleos','Hilos','TDP','Frecuencia boost'],
  gpu:['Memoria','Potencia de fuente publicada','Conector de alimentación','TDP/TBP','Frecuencia boost'],
  board:['Socket','Formato','Tipo de memoria','Ranuras de RAM','Wi-Fi integrado documentado','Ranuras para SSD NVMe documentadas'],
  ram:['Tipo de memoria','Capacidad del kit','Módulos','Velocidad del perfil','Latencia CAS del perfil','Perfiles publicados'],
  ssd:['Capacidad nominal','Interfaz y formato'],
  psu:['Potencia nominal','Conectores de gráfica','Eficiencia 80 PLUS','Versión ATX','Modularidad'],
  case:['Formatos de placa','Formatos de fuente','Longitud máxima de gráfica','Altura máxima de refrigeración','Bahías de 2,5 pulgadas','Bahías de 3,5 pulgadas'],
  cooler:['Sockets documentados','Altura de refrigeración de aire de serie','RAM máxima de serie','Clase nominal de radiador']
};
const expectedDetailLabels=Object.fromEntries(Object.entries(expectedLabels)
  .map(([type,labels])=>[type,labels.filter(label=>!expectedCardLabels[type].includes(label))]));

test('la categoría se llama Refrigeración y el socket se nombra socket, sin cambiar el slug',()=>{
  assert.equal(categories.cooler,'Refrigeración');
  assert.equal(categorySlugs.cooler,'disipadores');
  assert.equal(expectedLabels.cpu[0],'Socket');
  assert.equal(expectedLabels.board[0],'Socket');
});

test('cada categoría tiene una lista fija y ordenada de características',()=>{
  for(const [type,labels] of Object.entries(expectedLabels)){
    const part=realProducts.find(p=>p.id===exampleIds[type]);
    assert.ok(part,exampleIds[type]);
    assert.deepEqual(realSpecRows(part).map(([label])=>label),labels,type);
  }
});

test('todas las fichas devuelven la lista fija sin valores vacíos',()=>{
  for(const part of realProducts){
    const rows=realSpecRows(part);
    assert.equal(rows.length,expectedLabels[part.type].length,part.id);
    assert.equal(new Set(rows.map(([label])=>label)).size,rows.length,part.id);
    for(const [label,value] of rows)assert.ok(value===null||(typeof value==='string'&&value.length>0),part.id+' · '+label);
  }
});

test('la tarjeta muestra solo las filas esenciales y los detalles el resto',()=>{
  for(const [type,labels] of Object.entries(expectedCardLabels)){
    const part=realProducts.find(p=>p.id===exampleIds[type]);
    assert.ok(part,exampleIds[type]);
    assert.deepEqual(realCardRows(part).map(([label])=>label),labels,type);
    assert.deepEqual(realDetailRows(part).map(([label])=>label),expectedDetailLabels[type],type);
  }
  for(const part of realProducts){
    const card=realCardRows(part), details=realDetailRows(part), full=realSpecRows(part);
    assert.equal(card.length+details.length,full.length,part.id);
    assert.deepEqual(
      [...card.map(([label])=>label),...details.map(([label])=>label)].sort(),
      full.map(([label])=>label).sort(),part.id);
    for(const rows of [card,details]){
      assert.equal(new Set(rows.map(([label])=>label)).size,rows.length,part.id);
      for(const [label,value] of rows)assert.ok(value===null||(typeof value==='string'&&value.length>0),part.id+' · '+label);
    }
  }
});

test('todas las RAM especifican su versión de DDR',()=>{
  const rams=realProducts.filter(p=>p.type==='ram');
  assert.ok(rams.length>0);
  for(const part of rams){
    const row=new Map(realSpecRows(part));
    assert.ok(['DDR4','DDR5'].includes(row.get('Tipo de memoria')),part.id);
  }
});

test('todas las GPU muestran su memoria, extraída del resumen',()=>{
  const gpus=realProducts.filter(p=>p.type==='gpu');
  assert.ok(gpus.length>0);
  for(const part of gpus){
    const row=new Map(realSpecRows(part));
    assert.ok(row.get('Memoria')!==null,part.id);
  }
  const rows=id=>new Map(realSpecRows(realProducts.find(p=>p.id===id)));
  assert.equal(rows('asus-5070-dual-oc').get('Memoria'),'12 GB GDDR7');
  assert.equal(rows('nvidia-geforce-rtx-5060-ti').get('Memoria'),'8 o 16 GB GDDR7');
  assert.equal(rows('amd-radeon-rx-580').get('Memoria'),'GDDR5');
  assert.equal(rows('nvidia-geforce-rtx-4070').get('Memoria'),'12 GB');
});

test('los kits de RAM antiguos muestran capacidad, módulos, velocidad y CL del resumen',()=>{
  const rows=id=>new Map(realSpecRows(realProducts.find(p=>p.id===id)));
  const sniper=rows('gskill-sniper-x-32-3600-cl18');
  assert.equal(sniper.get('Capacidad del kit'),'32 GB');
  assert.equal(sniper.get('Módulos'),'2');
  assert.equal(sniper.get('Velocidad del perfil'),'3600 MT/s');
  assert.equal(sniper.get('Latencia CAS del perfil'),'18');
  assert.equal(sniper.get('Perfiles publicados'),'XMP 2.0');
  assert.equal(rows('corsair-vengeance-32-6400-cl32').get('Perfiles publicados'),'XMP 3.0');
  assert.equal(rows('crucial-pro-32-5600').get('Perfiles publicados'),'EXPO · XMP 3.0');
  assert.equal(rows('adata-xpg-spectrix-d35g-16-3200').get('Módulos'),'1');
  // Un kit con datos estructurados no cambia por el resumen.
  const normal=rows('kingston-fury-renegade-64-3200');
  assert.equal(normal.get('Capacidad del kit'),'64 GB');
  assert.equal(normal.get('Velocidad del perfil'),'3200 MT/s');
});

test('la refrigeración marca como no aplica las filas de la refrigeración que no usa',()=>{
  const rows=id=>new Map(realSpecRows(realProducts.find(p=>p.id===id)));
  const aio=rows('arctic-liquid-freezer-iii-240-black');
  assert.equal(aio.get('Altura de refrigeración de aire de serie'),'No aplica');
  assert.equal(aio.get('RAM máxima de serie'),'No aplica');
  assert.equal(aio.get('Clase nominal de radiador'),'240 mm');
  const air=rows('noctua-nh-u12s-redux');
  assert.equal(air.get('Clase nominal de radiador'),'No aplica');
  assert.equal(air.get('Longitud real del radiador'),'No aplica');
  assert.ok(air.get('Altura de refrigeración de aire de serie')!==null);
  // La comparación también marca el no aplica en vez de "No documentado".
  const compared=new Map(realComparison(['arctic-liquid-freezer-iii-240-black','arctic-liquid-freezer-iii-280-black']).rows);
  assert.deepEqual(compared.get('Altura de refrigeración de aire de serie'),['No aplica','No aplica']);
  assert.deepEqual(compared.get('Clase nominal de radiador'),['240 mm','280 mm']);
});

test('la comparación ya no incluye la fila del resumen',()=>{
  const compared=new Map(realComparison(['asus-5070-dual-oc','asus-5060-dual-oc']).rows);
  assert.equal(compared.has('Resumen de la ficha'),false);
  assert.equal(compared.get('Memoria')[0],'12 GB GDDR7');
});

test('la comparación conserva las filas aunque ningún valor esté documentado',()=>{
  const xeon=new Map(realComparison(['intel-xeon-w-3275','intel-xeon-w-3265']).rows);
  assert.deepEqual(xeon.get('EAN'),[null,null]);
  assert.deepEqual(xeon.get('Núcleos'),['28','24']);
  const sinAño=new Map(realComparison(['msi-5080-ventus-3x-black','asus-5070-dual-oc']).rows);
  assert.deepEqual(sinAño.get('Año de lanzamiento'),[null,'2025']);
});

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
test('la tarjeta muestra solo las filas esenciales y los detalles el resto, con el dato ausente como no especificado',async t=>{
  const dom=init(t);
  localStorage.setItem('pc-gaming-es-v2',JSON.stringify({budget:950,selection:{cpu:'cpu5'}}));
  await import('../public/app.js');
  const search=document.querySelector('#real-search');
  const references={
    cpu:'W-3275',gpu:'DUAL-RTX5070-O12G',board:'B760I AORUS PRO DDR4 (rev. 1.0)',
    ram:'KF432C16RB12K4/64',ssd:'MZ-V9P2T0BW',psu:'CP-9020295-EU',
    case:'CS-HYTE-Y60-WW',cooler:'ACFRE00134A'
  };
  const checkRows=(rows,labels,reference)=>{
    assert.deepEqual(rows.map(row=>row.querySelector('dt').textContent),labels,reference);
    for(const row of rows){
      const dd=row.querySelector('dd');
      assert.ok(dd.textContent.length>0,reference+' · '+row.querySelector('dt').textContent);
      if(dd.classList.contains('real-spec-missing'))assert.equal(dd.textContent,'No especificado');
      if(dd.textContent==='No aplica')assert.equal(dd.classList.contains('real-spec-missing'),false,reference+' · '+row.querySelector('dt').textContent);
    }
  };
  const waitFor=async (fn,timeout=2000)=>{
    const start=Date.now();
    while(Date.now()-start<timeout){
      if(fn())return;
      await new Promise(resolve=>setTimeout(resolve,10));
    }
    assert.fail('tiempo de espera agotado esperando al catálogo diferido');
  };
  for(const [type,reference] of Object.entries(references)){
    search.value=reference;
    search.dispatchEvent(new dom.window.Event('input',{bubbles:true}));
    let cards=[];
    await waitFor(()=>{
      cards=[...document.querySelectorAll('#real-parts .real-card')]
        .filter(card=>card.dataset.reference===reference);
      return cards.length===1;
    });
    assert.equal(cards.length,1,reference);
    const grid=cards[0].querySelector('.real-card-specs > .real-spec-grid');
    assert.ok(grid,reference);
    // La cabecera de la tarjeta muestra solo la categoría: ni la referencia ni el año.
    assert.equal(cards[0].querySelector('.real-card-reference'),null,reference);
    assert.ok(cards[0].querySelector('.real-card-category'),reference);
    checkRows([...grid.querySelectorAll('.real-spec-row')],expectedCardLabels[type],reference);
    const details=cards[0].querySelector('.real-spec-details');
    assert.ok(details,reference);
    assert.equal(details.querySelector('summary').textContent,'Ver todos los detalles',reference);
    checkRows([...details.querySelectorAll('.real-spec-grid .real-spec-row')],expectedDetailLabels[type],reference);
  }
});
