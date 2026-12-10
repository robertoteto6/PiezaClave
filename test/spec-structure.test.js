import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {JSDOM} from 'jsdom';
import {realProducts,realSpecRows,realComparison} from '../public/real-catalog.js';

// Lista fija de características por categoría. Es el contrato: si cambia la lista,
// hay que cambiar este test a propósito, no por accidente.
const expectedLabels={
  cpu:['Zócalo','Núcleos','Hilos','TDP','Frecuencia boost','EAN','PVP oficial de lanzamiento'],
  gpu:['Longitud','Altura','Grosor','Potencia de fuente publicada','Criterio de esa potencia','Fuente recomendada adicional','Conector de alimentación','TDP/TBP','Frecuencia boost','EAN','PVP oficial de lanzamiento'],
  board:['Zócalo','Anclaje especial de disipador','Formato','Tipo de memoria','Ranuras de RAM','Wi-Fi integrado documentado','Ranuras para SSD NVMe documentadas','Formatos NVMe documentados','Enlace PCIe por ranura NVMe','Formatos M.2 SATA documentados','Puertos SATA','Puerto que se desactiva con M.2 SATA','EAN','PVP oficial de lanzamiento'],
  ram:['Tipo de memoria','Capacidad del kit','Módulos','Velocidad del perfil','Latencia CAS del perfil','Perfiles publicados','Altura del módulo','EAN','PVP oficial de lanzamiento'],
  ssd:['Capacidad nominal','Interfaz y formato','EAN','PVP oficial de lanzamiento'],
  psu:['Potencia nominal','Formato','Longitud','Conectores de gráfica','Cables PCIe independientes documentados','Terminales PCIe 6+2 documentados','Eficiencia 80 PLUS','Versión ATX','Modularidad','EAN','PVP oficial de lanzamiento'],
  case:['Formatos de placa','Formatos de fuente','Longitud máxima de fuente','Longitud máxima de fuente con ventilador inferior','Longitud máxima de gráfica','Altura máxima de gráfica','Grosor máximo de gráfica','Altura máxima de disipador','Bahías de 2,5 pulgadas','Bahías de 3,5 pulgadas','Condiciones de espacio para gráfica','Radiadores frontales','Límites y condiciones · posición frontal','Radiadores superiores','Límites y condiciones · posición superior','Radiadores traseros','Límites y condiciones · posición trasera','Radiadores laterales','Límites y condiciones · posición lateral','Radiadores inferiores','Límites y condiciones · posición inferior','EAN','PVP oficial de lanzamiento'],
  cooler:['Zócalos documentados','Altura de disipador de aire de serie','RAM máxima de serie','RAM máxima en montaje alternativo','Altura en montaje alternativo','Ajuste del ventilador','Clase nominal de radiador','Longitud real del radiador','Ancho real del radiador','Grosor del radiador sin ventiladores','Grosor total con ventiladores (plano)','Grosor nominal (radiador más ventilador)','EAN','PVP oficial de lanzamiento']
};
const exampleIds={
  cpu:'intel-xeon-w-3275',gpu:'asus-5070-dual-oc',board:'gigabyte-b760i-aorus-pro-ddr4-r10',
  ram:'kingston-fury-renegade-64-3200',ssd:'samsung-990-pro-2tb',psu:'corsair-rm750e-2025',
  case:'hyte-y60-white',cooler:'arctic-liquid-freezer-iii-240-black'
};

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

test('todas las RAM especifican su versión de DDR',()=>{
  const rams=realProducts.filter(p=>p.type==='ram');
  assert.ok(rams.length>0);
  for(const part of rams){
    const row=new Map(realSpecRows(part));
    assert.ok(['DDR4','DDR5'].includes(row.get('Tipo de memoria')),part.id);
  }
});

test('la comparación conserva las filas aunque ningún valor esté documentado',()=>{
  const xeon=new Map(realComparison(['intel-xeon-w-3275','intel-xeon-w-3265']).rows);
  assert.deepEqual(xeon.get('EAN'),[null,null]);
  assert.deepEqual(xeon.get('Núcleos'),['28','24']);
  const sinAño=new Map(realComparison(['asus-5060-dual-oc','asus-5070-dual-oc']).rows);
  assert.deepEqual(sinAño.get('Año de lanzamiento'),[null,null]);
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
test('la tarjeta muestra la misma lista fija que el modelo, con el dato ausente como no especificado',async t=>{
  const dom=init(t);
  localStorage.setItem('pc-gaming-es-v2',JSON.stringify({budget:950,selection:{cpu:'cpu5'}}));
  await import('../public/app.js');
  const search=document.querySelector('#real-search');
  const references={
    cpu:'W-3275',gpu:'DUAL-RTX5070-O12G',board:'B760I AORUS PRO DDR4 (rev. 1.0)',
    ram:'KF432C16RB12K4/64',ssd:'MZ-V9P2T0BW',psu:'CP-9020295-EU',
    case:'CS-HYTE-Y60-WW',cooler:'ACFRE00134A'
  };
  for(const [type,reference] of Object.entries(references)){
    search.value=reference;
    search.dispatchEvent(new dom.window.Event('input',{bubbles:true}));
    const cards=[...document.querySelectorAll('#real-parts .real-card')]
      .filter(card=>card.querySelector('.real-card-reference').textContent.split(' · ')[0]===reference);
    assert.equal(cards.length,1,reference);
    const grid=cards[0].querySelector('.real-spec-grid');
    assert.ok(grid,reference);
    const rows=[...grid.querySelectorAll('.real-spec-row')];
    assert.deepEqual(rows.map(row=>row.querySelector('dt').textContent),expectedLabels[type],type);
    for(const row of rows){
      const dd=row.querySelector('dd');
      assert.ok(dd.textContent.length>0,reference+' · '+row.querySelector('dt').textContent);
      if(dd.classList.contains('real-spec-missing'))assert.equal(dd.textContent,'No especificado');
    }
  }
});
