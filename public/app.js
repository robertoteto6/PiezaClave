import {categories,products,presets} from './catalog.js';
import {buildOf,compatibilityIssues,partOffers,baskets,prebuiltMatches,storeMap} from './engine.js';
import {readState,defaultBudget,normalizeBudget,shareUrl,remainingBudget,sortMatches} from './build-state.js';

const money=new Intl.NumberFormat('es-ES',{style:'currency',currency:'EUR',maximumFractionDigits:2});
const fmt=c=>money.format(c/100);
const storeName=id=>storeMap.get(id).name;
const $=selector=>document.querySelector(selector);
const node=(tag,contents='',className='')=>{
  const el=document.createElement(tag);
  el.textContent=contents;
  if(className)el.className=className;
  return el;
};
const specs={
  cpu:s=>s.socket+' · '+s.watts+' W',gpu:s=>s.vram+' GB VRAM · '+s.length+' mm',
  board:s=>s.socket+' · '+s.memory+' · '+s.form,ram:s=>s.gb+' GB · '+s.memory,
  ssd:s=>s.gb/1000+' TB · '+s.bus,psu:s=>s.watts+' W',
  case:s=>s.forms.join(' / ')+' · GPU hasta '+s.maxGpu+' mm',
  cooler:s=>s.height+' mm · '+s.sockets.join(' / ')
};
const STORAGE='piezaclave-v2';
const LEGACY_STORAGE='pc-gaming-es-v2';
function savedState(){try{return JSON.parse(localStorage.getItem(STORAGE)??localStorage.getItem(LEGACY_STORAGE));}catch{return null;}}
let {selection,budget}=readState(location.search,savedState());
const budgetField=$('#budget');
budgetField.value=budget;
const versions=[...document.querySelectorAll('[data-preset]')];
const partRows=new Map();
const searchField=$('#part-search');
const searchStatus=$('#part-search-status');
const conflictFilter=$('#hide-conflicting');
const partNav=$('#part-nav');
const simplify=value=>value.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/(\d)\s+(gb|tb|w|mm)\b/gu,'$1$2');
const searchWords=value=>simplify(value).match(/[\p{L}\p{N}]+/gu)??[];
const typeIcons={cpu:'CPU',gpu:'GPU',board:'MB',ram:'RAM',ssd:'SSD',psu:'PSU',case:'BOX',cooler:'AIR'};

for(const [type,label] of Object.entries(categories)){
  const row=node('fieldset','','part');
  row.id='part-'+type;
  const jump=node('button',label,'part-jump');
  jump.type='button';
  jump.addEventListener('click',()=>goToPart(type));
  partNav.append(jump);
  const legend=node('legend');
  legend.append(node('span',typeIcons[type],'part-icon'),node('span',label));
  const grid=node('div','','choice-grid');
  const offerDetails=node('details','','offer-details');
  const summary=node('summary');
  const offerList=node('ul','','lines');
  offerDetails.append(summary,offerList);
  const options=products.filter(p=>p.type===type).map(p=>{
    const choice=node('label','','part-choice');
    const input=node('input');
    Object.assign(input,{type:'radio',name:'part-'+type,value:p.id});
    const copy=node('span','','choice-copy');
    const warning=node('span','','choice-warning');
    const cost=partOffers(p)[0];
    copy.append(node('strong',p.name,'choice-name'),node('span',specs[type](p.spec),'choice-specs'),
      node('span',cost?fmt(cost.delivered)+' con envío':'Sin stock','choice-price'),warning);
    input.addEventListener('change',()=>{if(input.checked){selection[type]=p.id;changed();}});
    choice.append(input,copy);
    grid.append(choice);
    const searchText=simplify([p.name,label,typeIcons[type],specs[type](p.spec)].join(' '));
    return {p,input,warning,choice,searchText,addsConflict:false};
  });
  row.append(legend,grid,offerDetails);
  $('#parts').append(row);
  partRows.set(type,{options,summary,offerList,element:row});
}

function filterParts(){
  const words=searchWords(searchField.value);
  let total=0;
  let keptSelection=false;
  for(const row of partRows.values()){
    const matches=row.options.filter(option=>words.every(word=>option.searchText.includes(word))&&(!conflictFilter.checked||!option.addsConflict));
    total+=matches.length;
    row.element.hidden=matches.length===0;
    for(const option of row.options){
      const matched=matches.includes(option);
      const keep=!matched&&matches.length>0&&option.input.checked;
      option.choice.hidden=!matched&&!keep;
      keptSelection||=keep;
    }
  }
  const message=words.length===0&&!conflictFilter.checked?total+' piezas de demostración disponibles.':total===0?
    'No hay coincidencias. Prueba otro término o desactiva los filtros.':
    (total===1?'1 coincidencia.':total+' coincidencias.')+(keptSelection?' También se muestran las piezas seleccionadas de esas categorías.':'');
  if(searchStatus.textContent!==message)searchStatus.textContent=message;
}
searchField.addEventListener('input',filterParts);
conflictFilter.addEventListener('change',filterParts);
$('#clear-part-search').addEventListener('click',()=>{
  searchField.value='';
  conflictFilter.checked=false;
  filterParts();
  searchField.focus();
});

function goToPart(type,showAll=false){
  const row=partRows.get(type);
  if(!row)return;
  if(showAll||row.element.hidden){
    searchField.value='';
    conflictFilter.checked=false;
    filterParts();
  }
  row.element.scrollIntoView({block:'start'});
  row.options.find(option=>option.input.checked)?.input.focus({preventScroll:true});
}

function changed(){
  try{localStorage.setItem(STORAGE,JSON.stringify({selection,budget}));}catch{}
  if(new URLSearchParams(location.search).has('config')){
    history.replaceState(null,'',shareUrl(location.href,selection,budget));
  }
  $('#build-feedback').textContent='';
  render();
}
for(const button of versions)button.addEventListener('click',()=>{selection={...presets[button.dataset.preset]};changed();});
budgetField.addEventListener('change',()=>{budget=normalizeBudget(budgetField.value);budgetField.value=budget;changed();});
$('#prebuilt-sort').addEventListener('change',render);
$('#reset-build').addEventListener('click',()=>{
  if(!confirm('¿Volver a la configuración de ejemplo y al presupuesto inicial?'))return;
  selection={...presets.base};budget=defaultBudget;budgetField.value=budget;changed();
  $('#build-feedback').textContent='Configuración restablecida.';
});
$('#copy-build').addEventListener('click',async()=>{
  if(location.protocol==='file:'){
    $('#build-feedback').textContent='Para compartir un enlace, usa una copia servida por HTTP o HTTPS. Este archivo funciona sin servidor.';
    return;
  }
  const url=shareUrl(location.href,selection,budget);
  try{
    if(!navigator.clipboard?.writeText)throw new Error('Sin portapapeles');
    await navigator.clipboard.writeText(url);
    $('#build-feedback').textContent='Enlace copiado. Funciona para quien pueda abrir esta misma instancia.';
  }catch{
    let input=$('#share-fallback');
    if(!input){input=node('input');input.id='share-fallback';input.readOnly=true;input.setAttribute('aria-label','Enlace de la configuración');$('#build-feedback').after(input);}
    input.value=url;input.focus();input.select();
    $('#build-feedback').textContent='Copia el enlace seleccionado. Si estás en localhost, solo funciona en tu equipo.';
  }
});

const warningText=count=>count===1?'Añade 1 conflicto':'Añade '+count+' conflictos';
function drawParts(build,issues){
  const active=new Set(issues.map(issue=>issue.id));
  for(const [type,row] of partRows){
    const part=build[type];
    for(const option of row.options){
      const {p,input,warning}=option;
      input.checked=p.id===part.id;
      const problems=compatibilityIssues({...build,[type]:p}).filter(issue=>!active.has(issue.id)).map(issue=>issue.message);
      option.addsConflict=problems.length>0;
      warning.textContent=problems.length?warningText(problems.length):'';
      warning.title=problems.join(' ');
      if(problems.length)warning.setAttribute('aria-label',problems.join(' '));
      else warning.removeAttribute('aria-label');
    }
    const costs=partOffers(part);
    row.summary.textContent=costs.length?'Ver '+costs.length+' ofertas de ejemplo':'Sin ofertas disponibles';
    row.offerList.replaceChildren(...costs.map((o,i)=>node('li',storeName(o.store)+' · '+fmt(o.delivered)+(i===0?' · Menor coste':''))));
  }
}
function drawWarnings(issues){
  const container=$('#compat');
  if(issues.length){
    const list=node('ul','','warnings');
    for(const issue of issues){
      const item=node('li',issue.message);
      const actions=node('div','','issue-actions');
      for(const type of issue.types){
        const fix=node('button','Ver '+categories[type].toLowerCase(),'part-jump');
        fix.type='button';
        fix.addEventListener('click',()=>goToPart(type,true));
        actions.append(fix);
      }
      item.append(actions);
      list.append(item);
    }
    container.replaceChildren(node('p','Revisa '+issues.length+(issues.length===1?' conflicto.':' conflictos.'),'warn'),list);
  }else container.replaceChildren(node('p','Sin conflictos en las reglas comprobadas.','good'),
    node('p','Aún no comprueba BIOS, conectores secundarios ni holguras especiales.','subtle'));
}
function drawBaskets(best,single,warnings){
  const blocks=[];
  if(warnings.length)blocks.push(node('p','Precio orientativo. Corrige la compatibilidad antes de comprar.','warn'));
  if(best){
    const highlight=node('div','Cesta completa más barata','highlight');
    highlight.append(node('strong',fmt(best.total),'total'),
      node('small',fmt(best.subtotal)+' en piezas + '+fmt(best.shipping)+' en portes · '+best.sellers.length+(best.sellers.length===1?' tienda':' tiendas')));
    const detail=node('details');
    const lines=node('ul','','lines');
    lines.append(...best.lines.map(x=>node('li',x.part.name+' · '+storeName(x.offer.store)+' · '+fmt(x.offer.cents))));
    detail.append(node('summary','Ver reparto por tienda'),lines);
    blocks.push(highlight,detail);
  }else blocks.push(node('p','No hay stock para completar esta cesta.'));
  const list=node('ul','','list');
  for(const x of single){
    const li=node('li');
    li.append(node('span',x.store.name),node('span',x.total===null?'Incompleta: '+x.missing.length+' sin stock':fmt(x.total)));
    list.append(li);
  }
  blocks.push(list);
  $('#baskets').replaceChildren(...blocks);
  const left=remainingBudget(best?.total,budget);
  const status=$('#budget-status');
  status.className=left===null?'subtle':left>=0?'good':'warn';
  status.textContent=left===null?'No se puede calcular con la disponibilidad actual.':
    left>=0?fmt(left)+' por debajo del presupuesto':fmt(-left)+' por encima del presupuesto';
  $('#mobile-summary').textContent=best?fmt(best.total)+(warnings.length?' · Revisar':''):'Cesta incompleta';
  $('#build-summary').textContent=best?fmt(best.total)+' · '+(warnings.length?'Compatibilidad por revisar':'Sin conflictos detectados'):'Cesta incompleta';
}
function drawMatches(build,best,warnings){
  const grid=node('div','','match-grid');
  const matches=sortMatches(prebuiltMatches(build),$('#prebuilt-sort').value);
  for(const x of matches){
    const priceDiff=best&&!warnings.length?x.total-best.total:null;
    const diff=priceDiff===null?'':priceDiff===0?'Mismo coste que por piezas':fmt(Math.abs(priceDiff))+(priceDiff>0?' más que por piezas':' menos que por piezas');
    const card=node('article','','match');
    card.append(node('small',storeName(x.store)),node('h3',x.name),node('p',x.score+' % de similitud','match-score'),
      node('p',fmt(x.total)+' con envío'),node('small',diff,'match-delta'),
      node('small','GPU nivel '+x.gpu+' · CPU nivel '+x.cpu),
      node('small',x.ram+' GB RAM · '+(x.ssd?x.ssd/1000+' TB SSD':'SSD sin especificar')));
    grid.append(card);
  }
  $('#matches').replaceChildren(grid);
}
function render(){
  for(const button of versions)button.setAttribute('aria-pressed',String(Object.entries(presets[button.dataset.preset]).every(([k,v])=>selection[k]===v)));
  const build=buildOf(selection);
  const warnings=compatibilityIssues(build);
  const {best,single}=baskets(build);
  drawParts(build,warnings);filterParts();drawWarnings(warnings);drawBaskets(best,single,warnings);drawMatches(build,best,warnings);
}
render();
