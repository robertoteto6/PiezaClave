import {categories,products,presets} from './catalog.js';
import {buildOf,compatibilityIssues,compatibilityFixes,partOffers,baskets,suggestBuild,prebuiltMatches,storeMap} from './engine.js';
import {readState,defaultBudget,normalizeBudget,shareUrl,remainingBudget,sortMatches,normalizeBuildName,buildNameKey,normalizeSavedBuilds,savedBuildLimit,serializeBuild,parseBuildFile,maxBuildFileBytes} from './build-state.js';

import {realPresets,normalizeRealSelection,realChecks,filterRealParts,realCheckedOn,realShoppingList,realBrands,realPageSize,realCandidateChecker,realComparison,realCompareLimit,realPsuCaseLimits,realClearances,formatRealMm,realClearanceLabel,catalogBuildUrl,realBuildParam,parseRealBuildCode,serializeRealBuildCode,parseRealBuildFile,serializeRealBuildFile,realBuildFileLimit,normalizeRealSavedBuilds,realBuildDiff,realCompareParam,parseRealCompareCode,catalogComparisonUrl} from './real-catalog.js';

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
if(typeof IntersectionObserver==='function'){
  const shortcut=$('.mobile-cart');
  const cartObserver=new IntersectionObserver(entries=>{
    for(const entry of entries){
      const reason=entry.target.id==='comparar'?'cart-in-view':'demo-in-view';
      shortcut.classList.toggle(reason,entry.isIntersecting);
    }
  },{rootMargin:'-10px 0px -130px 0px'});
  cartObserver.observe($('#comparar'));
  cartObserver.observe($('#montaje'));
}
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
  resetProposalIfNeeded();
  $('#budget-error').textContent='';
  try{localStorage.setItem(STORAGE,JSON.stringify({selection,budget}));}catch{}
  if(new URLSearchParams(location.search).has('config')){
    history.replaceState(null,'',shareUrl(location.href,selection,budget));
  }
  $('#build-feedback').textContent='';
  render();
}
for(const button of versions){
  const preset=presets[button.dataset.preset];
  const example=buildOf(preset);
  const quote=baskets(example).best;
  button.querySelector('[data-preset-spec]').textContent=example.cpu.spec.socket+' · '+example.gpu.spec.vram+' GB de VRAM';
  button.querySelector('[data-preset-cost]').textContent=quote?'Desde '+fmt(quote.total)+' con envío':'Sin cesta completa de ejemplo';
  button.addEventListener('click',()=>{selection={...preset};changed();});
}
budgetField.addEventListener('change',()=>{
  const message=$('#budget-error');
  if(!budgetField.value||!budgetField.validity.valid){
    budgetField.value=budget;
    message.textContent='Introduce un importe entero de 300 a 10.000 €. Se mantiene tu presupuesto anterior.';
    return;
  }
  message.textContent='';
  budget=normalizeBudget(Number(budgetField.value));
  budgetField.value=budget;
  changed();
});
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

const importFile=$('#import-build-file');
$('#download-build').addEventListener('click',()=>{
  const blob=new Blob([serializeBuild(selection,budget)],{type:'application/json'});
  const url=URL.createObjectURL(blob);
  const link=node('a');
  link.href=url;
  link.download='PiezaClave-montaje.json';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
  $('#build-feedback').textContent='Montaje preparado para descargar.';
});
$('#import-build').addEventListener('click',()=>importFile.click());
importFile.addEventListener('change',async()=>{
  const file=importFile.files?.[0];
  importFile.value='';
  if(!file)return;
  const feedback=$('#build-feedback');
  if(file.size>maxBuildFileBytes){feedback.textContent='El archivo supera el límite de 32 KB.';return;}
  importFile.disabled=true;
  try{
    const imported=parseBuildFile(await file.text());
    if(!imported){feedback.textContent='No se ha cambiado el montaje. Usa un archivo válido exportado desde PiezaClave.';return;}
    ({selection,budget}=imported);
    budgetField.value=budget;
    changed();
    feedback.textContent='Montaje importado y presupuesto recuperado.';
  }catch{feedback.textContent='No se ha podido leer el archivo. Tu montaje sigue igual.';}
  finally{importFile.disabled=false;}
});


const proposalStatus=$('#budget-proposal-status');
const proposalSummary=$('#budget-proposal');
const proposeButton=$('#suggest-build');
const applyProposal=$('#apply-budget-proposal');
let proposal=null, proposalBudget=null;
function resetProposalIfNeeded(){
  if(proposalBudget===null||proposalBudget===budget)return;
  proposal=null;
  proposalBudget=null;
  proposalSummary.hidden=true;
  applyProposal.hidden=true;
  proposalStatus.textContent='Cambió el presupuesto. Vuelve a calcular la propuesta.';
}
proposeButton.addEventListener('click',()=>{
  const {best,cheapest,limited}=suggestBuild(budget*100);
  proposal=best;
  proposalBudget=budget;
  proposalSummary.hidden=!best;
  applyProposal.hidden=!best;
  applyProposal.disabled=false;
  if(best){
    const build=buildOf(best.selection);
    proposalStatus.textContent='Hay una opción dentro de tu presupuesto.';
    proposalSummary.textContent=fmt(best.total)+' con envío · '+build.gpu.name+' · '+build.cpu.name+' · '+build.ram.spec.gb+' GB de RAM.';
  }else if(limited)proposalStatus.textContent='No hay cálculo automático disponible para este catálogo.';
  else if(cheapest)proposalStatus.textContent='Ningún montaje de ejemplo cabe en ese presupuesto. El más barato cuesta '+fmt(cheapest.total)+' con envío.';
  else proposalStatus.textContent='No hay un montaje de ejemplo completo que cumpla las reglas comprobadas.';
});
applyProposal.addEventListener('click',()=>{
  if(!proposal||proposalBudget!==budget)return;
  selection={...proposal.selection};
  changed();
  applyProposal.disabled=true;
  proposalStatus.textContent='Propuesta aplicada. Puedes seguir cambiando piezas.';
  proposeButton.focus();
});

const SAVED_BUILDS='piezaclave-builds-v1';
function readSavedBuilds(){
  try{return normalizeSavedBuilds(JSON.parse(localStorage.getItem(SAVED_BUILDS)));}
  catch{return [];}
}
let savedBuilds=readSavedBuilds();
const saveForm=$('#save-build-form');
const saveName=$('#save-build-name');
const saveStatus=$('#save-build-status');

function storeBuilds(){
  try{localStorage.setItem(SAVED_BUILDS,JSON.stringify(savedBuilds));return true;}
  catch{return false;}
}
function drawSavedBuilds(){
  const list=$('#saved-build-list');
  const items=savedBuilds.map(entry=>{
    const item=node('li','','saved-build-row');
    const info=node('div','','saved-build-info');
    info.append(node('strong',entry.name),node('small','Presupuesto: '+fmt(entry.budget*100)));
    const controls=node('div','','saved-build-controls');
    const load=node('button','Cargar','part-jump');
    load.type='button';
    load.setAttribute('aria-label','Cargar '+entry.name);
    load.addEventListener('click',()=>{
      selection={...entry.selection};
      budget=entry.budget;
      budgetField.value=budget;
      changed();
      saveStatus.textContent='Montaje cargado: '+entry.name+'.';
    });
    const remove=node('button','Eliminar','part-jump');
    remove.type='button';
    remove.setAttribute('aria-label','Eliminar '+entry.name);
    remove.addEventListener('click',()=>{
      if(!confirm('¿Eliminar el montaje guardado «'+entry.name+'»?'))return;
      savedBuilds=savedBuilds.filter(x=>buildNameKey(x.name)!==buildNameKey(entry.name));
      const saved=storeBuilds();
      drawSavedBuilds();
      saveName.focus();
      saveStatus.textContent=saved?'Montaje eliminado.':'Eliminado de esta sesión; el navegador no pudo actualizar el guardado.';
    });
    controls.append(load,remove);
    item.append(info,controls);
    return item;
  });
  list.replaceChildren(...items);
  $('#saved-build-empty').hidden=items.length>0;
}

saveForm.addEventListener('submit',event=>{
  event.preventDefault();
  const name=normalizeBuildName(saveName.value);
  const key=buildNameKey(name);
  if(!name){saveStatus.textContent='Escribe un nombre de hasta 40 caracteres.';return;}
  if(savedBuilds.some(x=>buildNameKey(x.name)===key)){
    saveStatus.textContent='Ya existe un montaje con ese nombre. Elige otro.';
    return;
  }
  if(savedBuilds.length>=savedBuildLimit){
    saveStatus.textContent='Puedes guardar hasta '+savedBuildLimit+' montajes. Elimina uno para continuar.';
    return;
  }
  savedBuilds=[{name,selection:{...selection},budget},...savedBuilds];
  const saved=storeBuilds();
  drawSavedBuilds();
  saveName.value='';
  saveStatus.textContent=saved?'Montaje guardado: '+name+'.':'Guardado solo para esta sesión: el navegador no permite guardarlo en el dispositivo.';
  saveName.focus();
});
drawSavedBuilds();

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
function drawCurrentBuild(build){
  const list=$('#current-build-list');
  const signature=Object.values(build).map(part=>part.id).join('|');
  if(list.dataset.selection===signature)return;
  list.dataset.selection=signature;
  list.replaceChildren(...Object.entries(build).map(([type,part])=>{
    const row=node('li','','current-build-row');
    const info=node('div','','current-build-info');
    info.append(node('small',categories[type]),node('strong',part.name));
    const edit=node('button','Cambiar','part-jump');
    edit.type='button';
    edit.setAttribute('aria-label','Cambiar '+categories[type].toLowerCase());
    edit.addEventListener('click',()=>goToPart(type,true));
    row.append(info,edit);
    return row;
  }));
}

function drawWarnings(build,issues){
  const container=$('#compat');
  const announcement=$('#compat-announcement');
  const summary=issues.length?'Conflictos en el montaje: '+issues.length+'.':'Sin conflictos en las reglas comprobadas.';
  if(announcement.textContent!==summary)announcement.textContent=summary;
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
      const suggestion=compatibilityFixes(build,issues,issue)[0];
      if(suggestion){
        const {part,resolved}=suggestion;
        const apply=node('button','Cambiar a '+part.name,'part-jump fix-option');
        apply.type='button';
        apply.title='Resuelve '+resolved+(resolved===1?' conflicto':' conflictos')+' sin añadir otros.';
        apply.addEventListener('click',()=>{
          selection[part.type]=part.id;
          changed();
          container.focus({preventScroll:true});
        });
        actions.append(apply);
      }
      item.append(actions);
      list.append(item);
    }
    container.replaceChildren(node('p','Revisa '+issues.length+(issues.length===1?' conflicto.':' conflictos.'),'warn'),list);
  }else container.replaceChildren(node('p','Sin conflictos en las reglas comprobadas.','good'),
    node('p','Aún no comprueba BIOS, conectores secundarios ni holguras especiales.','subtle'));
}
function groupedOrder(quote,key,openDetails){
  const detail=node('details','','order-breakdown');
  detail.dataset.detail=key;
  detail.open=openDetails.has(key);
  detail.append(node('summary','Ver piezas y envío por tienda'));
  for(const id of quote.sellers){
    const store=storeMap.get(id);
    const lines=quote.lines.filter(line=>line.offer?.store===id);
    const group=node('div','','order-group');
    const subtotal=lines.reduce((sum,line)=>sum+line.offer.cents,0);
    group.append(node('h4',store.name),node('p',fmt(subtotal)+' en piezas + '+fmt(store.shipping)+' de envío','compact subtle'));
    const items=node('ul','','lines');
    items.append(...lines.map(line=>node('li',line.part.name+' · '+fmt(line.offer.cents))));
    group.append(items);
    detail.append(group);
  }
  return detail;
}

function purchaseOption(title,quote,key,openDetails){
  const card=node('article','','purchase-option');
  card.dataset.option=key;
  const count=quote.sellers.length;
  card.append(node('h4',title),node('strong',fmt(quote.total),'total'),
    node('p',fmt(quote.subtotal)+' en piezas + '+fmt(quote.shipping)+' en envíos','option-cost'),
    node('p',count===1?'1 tienda · 1 envío':count+' tiendas · '+count+' envíos','option-cost'),
    groupedOrder(quote,key,openDetails));
  return card;
}

function drawBaskets(best,single,warnings){
  const container=$('#baskets');
  const openDetails=new Set([...container.querySelectorAll('details[open]')].map(x=>x.dataset.detail));
  const blocks=[];
  if(warnings.length)blocks.push(node('p','Precio orientativo. Corrige la compatibilidad antes de comprar.','warn'));
  const sorted=[...single].sort((a,b)=>(a.total??Infinity)-(b.total??Infinity)||a.store.name.localeCompare(b.store.name,'es'));
  const bestSingle=sorted.find(x=>x.total!==null);
  if(best){
    const pack=node('section','','purchase-comparison');
    pack.setAttribute('aria-label','Comparación de compra por piezas');
    pack.append(node('h3','Una tienda o varias'));
    const options=node('div','','purchase-options');
    pack.append(options);
    if(best.sellers.length>1){
      options.append(purchaseOption('Repartir la compra',best,'split',openDetails));
      if(bestSingle){
        options.append(purchaseOption('Todo en '+bestSingle.store.name,bestSingle,'single',openDetails));
        const saving=bestSingle.total-best.total;
        if(saving>0)pack.append(node('p','Repartir ahorra '+fmt(saving)+' frente a la mejor tienda única.','purchase-saving'));
        else pack.append(node('p','Repartir cuesta lo mismo que la mejor tienda única.','purchase-saving'));
      }else pack.append(node('p','Ninguna tienda tiene todas las piezas.','option-cost'));
    }else{
      options.append(purchaseOption('Todo en '+storeName(best.sellers[0]),best,'single',openDetails));
      pack.append(node('p','El mejor precio ya está en una sola tienda. No hace falta repartir.','purchase-saving'));
    }
    blocks.push(pack);
  }else blocks.push(node('p','No hay stock para completar esta cesta.'));
  const all=node('details','','all-store-prices');
  all.dataset.detail='all';
  all.open=openDetails.has('all');
  const list=node('ul','','list');
  for(const x of sorted){
    const li=node('li');
    li.append(node('span',x.store.name),node('span',x.total===null?'Incompleta: '+x.missing.length+' sin stock':fmt(x.total)+' con envío'));
    list.append(li);
  }
  all.append(node('summary','Ver precio de la cesta por tienda'),list);
  if(sorted.length)blocks.push(all);
  container.replaceChildren(...blocks);
  const left=remainingBudget(best?.total,budget);
  const status=$('#budget-status');
  status.className=left===null?'subtle':left>=0?'good':'warn';
  status.textContent=left===null?'No se puede calcular con la disponibilidad actual.':
    left>=0?fmt(left)+' por debajo del presupuesto':fmt(-left)+' por encima del presupuesto';
  $('#mobile-summary').textContent=best?fmt(best.total)+(warnings.length?' · Revisar':''):'Cesta incompleta';
  $('#build-summary').textContent=best?fmt(best.total)+' · '+(warnings.length?'Compatibilidad por revisar':'Sin conflictos detectados'):'Cesta incompleta';
}
function compareSpec(label,current,other,format){
  const row=node('div','','spec-diff');
  const known=Number.isFinite(other)&&other>0;
  row.append(node('dt',label),node('dd',!known?'No indicado en la ficha':
    other===current?'Igual · '+format(current):
    format(other)+' frente a '+format(current)));
  return row;
}

function drawMatches(build,best,warnings){
  const container=$('#matches');
  const openDetails=new Set([...container.querySelectorAll('details[open]')].map(x=>x.dataset.prebuilt));
  const grid=node('div','','match-grid');
  const matches=sortMatches(prebuiltMatches(build),$('#prebuilt-sort').value);
  for(const x of matches){
    const priceDiff=best&&!warnings.length?x.total-best.total:null;
    const diff=priceDiff===null?'':priceDiff===0?'Mismo coste que por piezas':fmt(Math.abs(priceDiff))+(priceDiff>0?' más que por piezas':' menos que por piezas');
    const card=node('article','','match');
    const detail=node('details','','match-details');
    detail.dataset.prebuilt=x.id;
    detail.open=openDetails.has(x.id);
    const specs=node('dl');
    specs.append(compareSpec('Gráfica',build.gpu.spec.tier,x.gpu,n=>'nivel demo '+n),
      compareSpec('Procesador',build.cpu.spec.tier,x.cpu,n=>'nivel demo '+n),
      compareSpec('Memoria',build.ram.spec.gb,x.ram,n=>n+' GB'),
      compareSpec('SSD',build.ssd.spec.gb,x.ssd,n=>n/1000+' TB'));
    detail.append(node('summary','Ver diferencias con mi montaje'),specs);
    card.append(node('small',storeName(x.store)),node('h3',x.name),node('p',x.score+' % de similitud','match-score'),
      node('p',fmt(x.total)+' con envío','prebuilt-total'),node('small',fmt(x.cents)+' + '+fmt(x.total-x.cents)+' de envío'),
      node('small',diff,'match-delta'),detail);
    grid.append(card);
  }
  container.replaceChildren(grid);
}
function render(){
  for(const button of versions)button.setAttribute('aria-pressed',String(Object.entries(presets[button.dataset.preset]).every(([k,v])=>selection[k]===v)));
  const build=buildOf(selection);
  const warnings=compatibilityIssues(build);
  const {best,single}=baskets(build);
  drawParts(build,warnings);filterParts();drawWarnings(build,warnings);drawCurrentBuild(build);drawBaskets(best,single,warnings);drawMatches(build,best,warnings);
}
render();

function setupRealCatalog(){
  const search=$('#real-search'), category=$('#real-category'), grid=$('#real-parts');
  let lastCatalogFocus=null;
  $('.real-browser').addEventListener('focusin',event=>{lastCatalogFocus=event.target;});
  $('#real-review-return').addEventListener('click',event=>{
    if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
    const target=lastCatalogFocus?.isConnected&&lastCatalogFocus.getClientRects().length&&
      !lastCatalogFocus.matches(':disabled')&&!lastCatalogFocus.closest('[inert]')?lastCatalogFocus:search;
    try{history.replaceState(history.state,'','#real-search');}catch{return;}
    event.preventDefault();
    target.scrollIntoView({behavior:'instant',block:'center',inline:'nearest'});
    target.focus({preventScroll:true});
  });
  const advanced=$('#real-advanced'), advancedToggle=$('#real-advanced-toggle'), advancedCount=$('#real-advanced-count');
  advanced.open=document.defaultView?.matchMedia?.('(min-width: 701px)').matches??true;
  const storage=$('#real-storage'), storageFilter=$('#real-storage-filter');
  const storageCapacity=$('#real-storage-capacity'), storageCapacityFilter=$('#real-storage-capacity-filter');
  const psuForm=$('#real-psu-form'), psuWatts=$('#real-psu-watts');
  const psuLength=$('#real-psu-length'), psuCase=$('#real-psu-case');
  const psuFilterElements=['#real-psu-form-filter','#real-psu-watts-filter','#real-psu-length-filter','#real-psu-case-filter','#real-psu-fit-note'].map($);
  const boardSocket=$('#real-board-socket'), boardMemory=$('#real-board-memory'), boardForm=$('#real-board-form');
  const boardFit=$('#real-board-build-fit'), boardFitAction=$('#real-board-build-action');
  const boardFilterElements=['#real-board-socket-filter','#real-board-memory-filter','#real-board-form-filter','#real-board-filter-note'].map($);
  const ramGeneration=$('#real-ram-generation'), ramCapacity=$('#real-ram-capacity'), ramModules=$('#real-ram-modules'), ramHeight=$('#real-ram-height');
  const ramFitAction=$('#real-ram-fit-action'), ramFit=$('#real-ram-fit');
  const ramFilterElements=['#real-ram-generation-filter','#real-ram-capacity-filter','#real-ram-modules-filter','#real-ram-height-filter','#real-ram-filter-note'].map($);
  const coolingKind=$('#real-cooling-kind'), coolerHeight=$('#real-cooler-height'), radiatorSize=$('#real-radiator-size');
  const coolingKindFilter=$('#real-cooling-kind-filter'), coolerHeightFilter=$('#real-cooler-height-filter');
  const radiatorFilters=['#real-radiator-size-filter','#real-radiator-size-note'].map($);
  const coolerCaseAction=$('#real-cooler-case-action'), coolerCaseLimit=$('#real-cooler-case-limit'), coolerHeightNote=$('#real-cooler-height-note');
  const caseBoard=$('#real-case-board'), caseGpu=$('#real-case-gpu');
  const caseBuildAction=$('#real-case-build-action'), caseBuildFit=$('#real-case-build-fit');
  const caseFilterElements=['#real-case-board-filter','#real-case-gpu-filter','#real-case-filter-note'].map($);
  const gpuLength=$('#real-gpu-length'), gpuConnector=$('#real-gpu-connector');
  const gpuCaseAction=$('#real-gpu-case-action'), gpuCaseLimit=$('#real-gpu-case-limit');
  const gpuFilterElements=['#real-gpu-length-filter','#real-gpu-connector-filter','#real-gpu-filter-note'].map($);
  const brand=$('#real-brand'), era=$('#real-era'), selectable=$('#real-selectable'), compatible=$('#real-compatible'), order=$('#real-order');
  let page=1;
  let compareIds=[], compareOpen=false, lastComparedCard=null;
  let replacementType=null, lastSwap=null;
  const comparison=$('#real-comparison'), comparisonTitle=$('#real-comparison-title');
  const compareTable=$('#real-compare-table'), compareJump=$('#real-compare-jump'), compareStatus=$('#real-compare-status');
  const differences=$('#real-compare-differences'), differencesLabel=$('#real-compare-differences-label');
  const compareNav=$('#real-compare-nav'), compareLeft=$('#real-compare-left'), compareRight=$('#real-compare-right');
  const compareCurrent=$('#real-compare-current'),compareColumn=$('#real-compare-column');
  for(const name of realBrands){const option=node('option',name);option.value=name;brand.append(option);}
  const realKey='piezaclave-real-v1';
  const presetButtons=[...document.querySelectorAll('[data-real-preset]')];
  const presetUndo=$('#real-preset-undo'), presetStatus=$('#real-preset-status');
  const presetPreview=$('#real-preset-preview'), presetPreviewToggle=$('#real-preset-preview-toggle');
  const presetChoice=$('#real-preset-preview-choice'), presetPreviewCount=$('#real-preset-preview-count');
  const presetPreviewParts=$('#real-preset-preview-parts'), presetPreviewChecks=$('#real-preset-preview-checks');
  const presetPreviewApply=$('#real-preset-preview-apply');
  let previousPresetSelection=null, lastPresetButton=null, previousSavedLoad=null;
  let chosen=normalizeRealSelection();
  try{chosen=normalizeRealSelection(JSON.parse(localStorage.getItem(realKey)));}catch{/* almacenamiento no disponible */}
  let checkCandidate=realCandidateChecker(chosen);
  const copyList=$('#real-list-copy'), copyListStatus=$('#real-list-copy-status'), copyListText=$('#real-list-copy-text');
  const fileUndo=$('#real-file-undo'), fileStatus=$('#real-file-status');
  let previousFileLoad=null;
  function setSelection(next,fromCard=null,fromComparison=false){
    const focusedId=document.activeElement?.dataset?.realId;
    if(Object.keys(categories).some(type=>chosen[type]!==next[type])){
      previousPresetSelection=null;lastPresetButton=null;
      if(previousFileLoad){previousFileLoad=null;fileUndo.hidden=true;fileStatus.textContent='';}
      presetUndo.hidden=true;presetStatus.textContent='';
      if(previousSavedLoad){previousSavedLoad=null;syncSavedLoadUndo();realSavedStatus.textContent='';}
    }
    const swap=fromCard && replacementType===fromCard && chosen[fromCard]!==next[fromCard];
    if(swap)lastSwap={type:fromCard,before:chosen[fromCard],fromComparison};
    else if(!fromCard || fromCard!==replacementType)lastSwap=null;
    chosen=next;
    if(!lastSwap)replacementStatus.textContent='';
    buildCopyLink.hidden=true;buildCopyStatus.textContent='';
    copyListText.hidden=true;copyListText.value='';copyListStatus.textContent='';
    checkCandidate=realCandidateChecker(chosen);
    try{localStorage.setItem(realKey,JSON.stringify(chosen));}catch{/* sigue funcionando sin persistencia */}
    if(compatible.value){
      showParts();
      if(focusedId){
        const replacement=[...grid.querySelectorAll('button[data-real-id]')].find(button=>button.dataset.realId===focusedId);
        (replacement??search).focus({preventScroll:true});
      }
    }else showSelection();
    drawRealBuildDifference();
  }
  const realById=new Map(filterRealParts('').map(part=>[part.id,part]));
  const partName=part=>part.brand+' '+part.model;
  const coverage=$('#real-coverage');
  coverage.textContent=realById.size+' fichas documentadas · '+realBrands.length+' marcas';
  coverage.hidden=false;
  const catalogParams=new URLSearchParams(location.search);
  const sharedPart=realById.get(catalogParams.get('pieza'));
  const compareCodes=catalogParams.getAll(realCompareParam);
  const sharedCompare=compareCodes.length===1?parseRealCompareCode(compareCodes[0]):null;
  const compareShare=$('#real-compare-share'), compareShareStatus=$('#real-compare-share-status'), compareShareLink=$('#real-compare-share-link');
  const sharedCodes=catalogParams.getAll(realBuildParam);
  const sharedBuild=sharedCodes.length===1?parseRealBuildCode(sharedCodes[0]):null;
  const buildCopy=$('#real-build-copy'), buildCopyStatus=$('#real-build-copy-status'), buildCopyLink=$('#real-build-copy-link');
  const sharedPanel=$('#real-shared-build'), sharedDescription=$('#real-shared-description');
  const sharedLoad=$('#real-shared-load'), sharedDismiss=$('#real-shared-dismiss');
  const sharedPreview=$('#real-shared-preview'), sharedParts=$('#real-shared-parts');
  $('#real-output-share').hidden=buildCopy.hidden=!catalogBuildUrl(chosen,location.href);
  if(sharedCodes.length){
    sharedPanel.hidden=false;
    sharedDescription.textContent=sharedBuild
      ?'Este enlace contiene un montaje de 8 piezas. Cárgalo solo si quieres reemplazar tu selección actual en este navegador.'
      :'Este enlace no contiene un montaje válido. Tu selección no ha cambiado.';
    if(sharedBuild){
      sharedLoad.hidden=false;sharedPreview.hidden=false;
      sharedParts.replaceChildren(...Object.entries(categories).map(([type,label])=>{
        const part=realById.get(sharedBuild[type]);
        const item=node('li');
        item.append(node('strong',label),node('span',part.brand+' '+part.model));
        if(part.reference!==part.model)item.append(node('small',part.reference,'subtle'));
        return item;
      }));
      const {issues,warnings}=realChecks(sharedBuild);
      const evidence=$('#real-shared-evidence');
      evidence.append(node('strong',issues.length?'Incompatibilidades en el montaje del enlace':
        warnings.length?'Datos por comprobar en el montaje del enlace':'Sin conflictos en las comprobaciones básicas del enlace'));
      if(issues.length||warnings.length){
        const list=node('ul');
        list.append(...[...issues,...warnings].map(note=>node('li',note)));
        evidence.append(list);
      }
    }
  }
  function finishSharedBuild(){
    sharedPanel.hidden=true;
    try{
      const url=new URL(location.href);
      url.searchParams.delete(realBuildParam);
      history.replaceState(null,'',url);
    }catch{/* se puede cerrar sin modificar la URL */}
    $('#real-build-title').focus();
  }
  sharedDismiss.addEventListener('click',finishSharedBuild);
  sharedLoad.addEventListener('click',()=>{
    if(!sharedBuild)return;
    setSelection({...sharedBuild});
    finishSharedBuild();
    buildCopyLink.hidden=true;
    buildCopyStatus.textContent='Montaje del enlace cargado.';
  });
  async function copyRealBuild(selection,status=buildCopyStatus,field=buildCopyLink){
    const url=catalogBuildUrl(selection,location.href);
    if(!url)return;
    const isCurrent=field===buildCopyLink;
    field.hidden=true;status.textContent='';
    try{
      if(!navigator.clipboard?.writeText)throw Error('Sin portapapeles');
      await navigator.clipboard.writeText(url);
      if(!isCurrent||selection===chosen)status.textContent='Enlace del montaje real copiado.';
    }catch{
      if(isCurrent&&selection!==chosen)return;
      field.value=url;field.hidden=false;field.focus();field.select();
      status.textContent='Copia el enlace seleccionado.';
    }
  }
  buildCopy.addEventListener('click',()=>copyRealBuild(chosen));

  const realSavedKey='piezaclave-real-builds-v1';
  const realSavedForm=$('#real-saved-form'), realSavedName=$('#real-saved-name'), realSavedStatus=$('#real-saved-status');
  const realSavedPanel=$('#real-saved'), realSavedCopyLink=$('#real-saved-copy-link');
  $('#real-saved-jump').addEventListener('click',()=>{realSavedPanel.open=true;});
  $('#real-output-jump').addEventListener('click',()=>{$('#real-output').open=true;});
  let realSaved=[];
  try{realSaved=normalizeRealSavedBuilds(JSON.parse(localStorage.getItem(realSavedKey)));}catch{/* solo sesión */}
  const diffPanel=$('#real-build-difference'), diffLink=$('#real-compare-saved-link');
  const diffBase=$('#real-diff-base'), diffTarget=$('#real-diff-target');
  const diffSummary=$('#real-diff-summary'), diffParts=$('#real-diff-parts'), diffChecks=$('#real-diff-checks');
  const diffNav=$('#real-diff-nav');
  const diffOptions=()=>[
    {value:'current',name:'Mi montaje actual',shortName:'Montaje actual',state:chosen},
    ...realSaved.map(entry=>({value:'saved:'+buildNameKey(entry.name),name:'Guardado: '+entry.name,shortName:entry.name,state:parseRealBuildCode(entry.code)}))
  ];
  function updateRealBuildDifferenceOptions(){
    diffPanel.hidden=diffLink.hidden=realSaved.length===0;
    const choices=diffOptions();
    for(const [select,fallback] of [[diffBase,'current'],[diffTarget,choices[1]?.value??'current']]){
      const remembered=select.value;
      select.replaceChildren(...choices.map(choice=>{const option=node('option',choice.name);option.value=choice.value;return option;}));
      select.value=choices.some(p=>p.value===remembered)?remembered:fallback;
    }
    drawRealBuildDifference();
  }
  function drawRealBuildDifference(){
    if(diffPanel.hidden)return;
    const choices=diffOptions();
    const a=choices.find(p=>p.value===diffBase.value), b=choices.find(p=>p.value===diffTarget.value);
    const diff=a&&b?realBuildDiff(a.state,b.state):null;
    if(!diff)return;
    const count=diff.differences.length;
    diffSummary.textContent=count===0?'No cambia ninguna pieza.':count===1?'Cambia 1 de '+diff.total+' categorías.':count+' de '+diff.total+' categorías cambian.';
    const shortcuts=[];
    diffParts.replaceChildren(...diff.differences.map(({type,from,to})=>{
      const item=node('li'), pair=node('dl','','real-diff-pair');
      const heading=node('h4',categories[type],'real-diff-part-title');
      heading.tabIndex=-1;
      heading.id='real-diff-part-'+type;
      for(const [side,choice,part] of [['A',a,from],['B',b,to]]){
        const column=node('div');
        const value=node('dd',partName(part));
        if(part.reference!==part.model)value.append(node('small',part.reference,'subtle'));
        column.append(node('dt',side+' · '+choice.shortName),value);
        pair.append(column);
      }
      if(count>1){
        const shortcut=node('button',categories[type],'button muted');
        shortcut.type='button';
        shortcut.setAttribute('aria-controls',heading.id);
        shortcut.addEventListener('click',()=>{
          heading.focus({preventScroll:true});
          heading.scrollIntoView({block:'start'});
        });
        shortcuts.push(shortcut);
      }
      item.append(heading,pair);
      return item;
    }));
    diffNav.replaceChildren(...shortcuts);
    diffNav.hidden=shortcuts.length===0;
    diffChecks.replaceChildren(...[['A',a,diff.checksA],['B',b,diff.checksB]].map(([side,choice,checks])=>{
      const result=node('details');
      const issueText=checks.issues.length===1?'1 incompatibilidad':checks.issues.length+' incompatibilidades';
      const warningText=checks.warnings.length===1?'1 aviso':checks.warnings.length+' avisos';
      result.append(node('summary',side+' · '+choice.name+': '+issueText+', '+warningText));
      if(checks.issues.length||checks.warnings.length){
        const list=node('ul');
        list.append(...[...checks.issues,...checks.warnings].map(note=>node('li',note)));
        result.append(list);
      }else result.append(node('p','Sin conflictos en las comprobaciones básicas.','subtle compact'));
      return result;
    }));
  }
  diffBase.addEventListener('change',drawRealBuildDifference);
  diffTarget.addEventListener('change',drawRealBuildDifference);
  const diffReturn=$('#real-diff-return'), diffHeading=$('#real-build-difference-title');
  let diffReturnEntry=null;
  function showSavedComparison(entry){
    diffReturnEntry=entry;
    diffReturn.hidden=!entry;
    if(entry){
      diffBase.value='current';
      diffTarget.value='saved:'+buildNameKey(entry.name);
      drawRealBuildDifference();
    }
    diffPanel.open=true;
    diffHeading.focus({preventScroll:true});
    diffHeading.scrollIntoView({block:'start'});
  }
  diffLink.addEventListener('click',event=>{event.preventDefault();showSavedComparison(null);});
  diffReturn.addEventListener('click',()=>{
    realSavedPanel.open=true;
    const target=(diffReturnEntry?savedLoadRow(diffReturnEntry)?.querySelector('.real-saved-compare'):null)??$('#real-saved-title');
    target.focus({preventScroll:true});
    target.scrollIntoView({block:'center'});
  });

  function persistRealSaved(){
    try{localStorage.setItem(realSavedKey,JSON.stringify(realSaved));return true;}catch{return false;}
  }
  const realSavedList=$('#real-saved-list'), savedUndoHome=$('#real-saved-undo-home');
  const savedUndo=$('#real-saved-undo');
  function savedLoadRow(entry){
    return [...realSavedList.children].find(row=>row.dataset.buildName===entry.name&&row.dataset.buildCode===entry.code);
  }
  function syncSavedLoadUndo(){
    const row=previousSavedLoad?savedLoadRow(previousSavedLoad.entry):null;
    const destination=row?.querySelector('.saved-build-controls')??savedUndoHome;
    if(savedUndo.parentElement!==destination)destination.append(savedUndo);
    savedUndo.hidden=!previousSavedLoad;
  }
  savedUndo.addEventListener('click',()=>{
    if(!previousSavedLoad)return;
    const {before,entry}=previousSavedLoad;
    setSelection(before);
    realSavedStatus.textContent='Montaje anterior recuperado.';
    (savedLoadRow(entry)?.querySelector('.real-saved-load')??realSavedName).focus();
  });
  function markCurrentRealSaved(){
    if(!realSavedList.children.length)return;
    const currentCode=serializeRealBuildCode(chosen);
    for(const row of realSavedList.children){
      const active=row.dataset.buildCode===currentCode;
      row.dataset.current=String(active);
      row.querySelector('.real-saved-current').hidden=!active;
    }
  }
  function drawRealSaved(){
    realSavedCopyLink.hidden=true;
    $('#real-saved-count').textContent=realSaved.length+' de '+savedBuildLimit;
    $('#real-saved-empty').hidden=realSaved.length>0;
    const expanded=new Set([...realSavedList.children].filter(row=>row.querySelector('.real-saved-parts')?.open).map(row=>row.dataset.buildName));
    realSavedList.replaceChildren(...realSaved.map(entry=>{
      const state=parseRealBuildCode(entry.code), line=node('li','','saved-build-row');
      line.dataset.buildCode=entry.code;
      line.dataset.buildName=entry.name;
      const info=node('div','','saved-build-info');
      const identity=node('div','','real-saved-identity');
      const active=node('span','En uso','real-saved-current');
      active.hidden=true;
      identity.append(node('strong',entry.name),active);
      const parts=node('dl','','real-saved-specs');
      for(const type of ['cpu','gpu','case']){
        const pair=node('div');
        pair.append(node('dt',categories[type]),node('dd',partName(realById.get(state[type]))));
        parts.append(pair);
      }
      const full=node('details','','real-saved-parts');
      full.open=expanded.has(entry.name);
      const disclosure=node('summary','Ver las 8 piezas');
      disclosure.setAttribute('aria-label','Ver las 8 piezas de '+entry.name);
      const list=node('dl','','real-saved-parts-list');
      for(const [type,label] of Object.entries(categories)){
        const part=realById.get(state[type]), name=partName(part);
        const row=node('div'), term=node('dt',label), value=node('dd');
        const official=node('a',name);
        official.href=part.source;official.target='_blank';official.rel='noopener noreferrer';
        official.setAttribute('aria-label','Ficha oficial de '+name+' (abre otra pestaña)');
        value.append(official);
        if(part.reference!==name)value.append(node('small',part.reference,'subtle'));
        row.append(term,value);list.append(row);
      }
      full.append(disclosure,list);
      info.append(identity,parts,full);
      const controls=node('div','','saved-build-controls');
      const load=node('button','Cargar','part-jump real-saved-load');
      load.type='button';
      load.setAttribute('aria-label','Cargar montaje real: '+entry.name);
      load.addEventListener('click',()=>{
        if(serializeRealBuildCode(chosen)===entry.code){
          realSavedStatus.textContent='Ya estás usando este montaje.';
          return;
        }
        const before={...chosen};
        setSelection({...state});
        previousSavedLoad={before,entry};
        syncSavedLoadUndo();
        realSavedStatus.textContent='Montaje real cargado: '+entry.name+'. Puedes deshacer la carga.';
      });
      const compareSaved=node('button','Comparar','part-jump real-saved-compare');
      compareSaved.type='button';
      compareSaved.setAttribute('aria-label','Comparar con mi montaje actual: '+entry.name);
      compareSaved.setAttribute('aria-controls',diffPanel.id);
      compareSaved.addEventListener('click',()=>showSavedComparison(entry));
      const copy=node('button','Enlace','part-jump');
      copy.type='button';
      copy.hidden=!catalogBuildUrl(state,location.href);
      copy.setAttribute('aria-label','Copiar enlace de montaje real: '+entry.name);
      copy.addEventListener('click',()=>copyRealBuild(state,realSavedStatus,realSavedCopyLink));
      const remove=node('button','Eliminar','part-jump');
      remove.type='button';
      remove.setAttribute('aria-label','Eliminar montaje real: '+entry.name);
      remove.addEventListener('click',()=>{
        if(!confirm('¿Eliminar el montaje real guardado «'+entry.name+'»?'))return;
        realSaved=realSaved.filter(item=>item!==entry);
        const saved=persistRealSaved();
        drawRealSaved();
        realSavedName.focus();
        realSavedStatus.textContent=saved?'Montaje real eliminado.':'Eliminado de esta sesión; no se pudo actualizar el guardado.';
      });
      controls.append(load,compareSaved,copy,remove);
      line.append(info,controls);
      return line;
    }));
    markCurrentRealSaved();
    syncSavedLoadUndo();
    updateRealBuildDifferenceOptions();
  }
  realSavedForm.addEventListener('submit',event=>{
    event.preventDefault();
    const name=normalizeBuildName(realSavedName.value), key=buildNameKey(name);
    const code=serializeRealBuildCode(chosen);
    if(!name){realSavedStatus.textContent='Escribe un nombre de hasta 40 caracteres.';return;}
    if(!code){realSavedStatus.textContent='El montaje no tiene las ocho referencias válidas.';return;}
    if(realSaved.some(entry=>buildNameKey(entry.name)===key)){
      realSavedStatus.textContent='Ya existe un montaje real con ese nombre. Elige otro.';return;
    }
    if(realSaved.length>=savedBuildLimit){
      realSavedStatus.textContent='Puedes guardar hasta '+savedBuildLimit+' montajes reales. Elimina uno para continuar.';return;
    }
    realSaved=[{name,code},...realSaved];
    const saved=persistRealSaved();
    drawRealSaved();
    realSavedName.value='';
    realSavedName.focus();
    realSavedStatus.textContent=saved?'Montaje real guardado: '+name+'.':'Guardado solo para esta sesión: el navegador no permite guardarlo en el dispositivo.';
  });
  drawRealSaved();
  const clear=$('#real-clear'), results=$('#real-results'), emptyAction=$('#real-empty-action');
  const filterPanel=$('#real-active-filters'), filterChips=$('#real-filter-chips');
  const replacementPanel=$('#real-replace'), replacementTitle=$('#real-replace-title');
  const replacementCurrent=$('#real-replace-current'), replacementReference=$('#real-replace-reference'), replacementStatus=$('#real-replace-status');
  const replacementUndo=$('#real-replace-undo'),replacementBack=$('#real-replace-back'),replacementReview=$('#real-replace-review');
  const slotId=type=>'real-slot-'+type;
  const replacementCompare=$('#real-replace-compare'), replacementCompareNote=$('#real-replace-compare-note');
  replacementCompare.addEventListener('click',()=>{
    if(replacementType&&category.value===replacementType)changeComparison(chosen[replacementType]);
  });
  function showReplacementCompare(){
    if(!replacementType||category.value!==replacementType)return;
    const part=realById.get(chosen[replacementType]), active=compareIds.includes(part.id);
    const restriction=compareRestriction(part);
    replacementCompare.setAttribute('aria-pressed',String(active));
    replacementCompare.setAttribute('aria-disabled',String(Boolean(restriction)));
    replacementCompareNote.textContent=restriction || (active?'Incluida en la comparación.':'Añádela sin cambiar tu montaje.');
  }
  function reviewCountLabel(issues,warnings){
    if(issues.length)return issues.length===1?'1 conflicto':issues.length+' conflictos';
    if(warnings.length)return warnings.length===1?'1 comprobación pendiente':warnings.length+' comprobaciones pendientes';
    return 'Sin conflictos detectados';
  }
  function showReplacement(current){
    if(replacementType && category.value!==replacementType){
      replacementType=null;
      lastSwap=null;
    }
    replacementPanel.hidden=!replacementType;
    if(replacementType)search.setAttribute('aria-describedby','real-replace-title real-replace-current');
    else search.removeAttribute('aria-describedby');
    if(!replacementType){
      replacementStatus.textContent='';
      return;
    }
    const part=realById.get(chosen[replacementType]), model=partName(part);
    if(replacementReference.textContent!==part.reference)replacementReference.textContent=part.reference;
    const title='Cambiar pieza: '+categories[replacementType];
    if(replacementTitle.textContent!==title)replacementTitle.textContent=title;
    replacementBack.setAttribute('href','#'+slotId(replacementType));
    if(replacementCurrent.textContent!==model)replacementCurrent.textContent=model;
    replacementUndo.hidden=replacementReview.hidden=!lastSwap;
    if(lastSwap){
      const message='Pieza cambiada: '+model+'. '+reviewCountLabel(current.issues,current.warnings)+'.';
      if(replacementStatus.textContent!==message)replacementStatus.textContent=message;
    }
    showReplacementCompare();
  }
  for(const [type,label] of Object.entries(categories)){
    const option=node('option',label);
    option.value=type;
    category.append(option);
  }
  if(sharedPart){
    search.value=sharedPart.reference;category.value=sharedPart.type;brand.value=sharedPart.brand;
  }
  function compareRestriction(part){
    if(compareIds.includes(part.id))return '';
    if(compareIds.length&&realById.get(compareIds[0]).type!==part.type)return 'La comparación solo admite piezas del mismo tipo. Vacíala para cambiar de categoría.';
    if(compareIds.length>=realCompareLimit)return 'Ya hay 3 piezas en la comparación. Quita una para añadir otra.';
    return '';
  }
  function showCompareButtons(){
    for(const button of grid.querySelectorAll('button[data-compare-id]')){
      const part=realById.get(button.dataset.compareId), restriction=compareRestriction(part);
      button.setAttribute('aria-pressed',String(compareIds.includes(part.id)));
      button.setAttribute('aria-disabled',String(Boolean(restriction)));
      button.title=restriction;
      if(restriction)button.setAttribute('aria-description',restriction);
      else button.removeAttribute('aria-description');
    }
  }
  function clearComparisonShare(){
    compareShareLink.hidden=true;
    compareShareLink.value='';
    compareShareStatus.textContent='';
    if(!sharedCompare)return;
    const url=new URL(location.href);
    if(!url.searchParams.has(realCompareParam))return;
    url.searchParams.delete(realCompareParam);
    try{history.replaceState(null,'',url);}catch{/* la comparación funciona también sin cambiar la URL */}
  }
  compareShare.addEventListener('click',async ()=>{
    const href=catalogComparisonUrl(compareIds,location.href);
    if(!href)return;
    compareShareLink.hidden=true;
    try{
      if(!navigator.clipboard?.writeText)throw Error('Sin portapapeles');
      await navigator.clipboard.writeText(href);
      if(href===catalogComparisonUrl(compareIds,location.href))compareShareStatus.textContent='Enlace de comparación copiado.';
    }catch{
      if(href!==catalogComparisonUrl(compareIds,location.href))return;
      compareShareLink.value=href;compareShareLink.hidden=false;compareShareLink.focus();compareShareLink.select();
      compareShareStatus.textContent='Copia el enlace seleccionado.';
    }
  });
  function changeComparison(id){
    const part=realById.get(id);
    const restriction=compareRestriction(part);
    if(restriction){compareStatus.textContent=restriction;return;}
    compareIds=compareIds.includes(id)?compareIds.filter(item=>item!==id):[...compareIds,id];
    clearComparisonShare();
    showComparison(true);
  }
  function focusComparisonPart(id,action=false){
    const cell=[...compareTable.querySelectorAll('thead [data-compare-part]')].find(item=>item.dataset.comparePart===id);
    (action?cell?.querySelector('[data-compare-choose]')??cell:cell)?.focus({preventScroll:true});
  }
  function showComparison(announce=false){
    const data=realComparison(compareIds);
    comparison.hidden=!(data&&compareOpen);compareJump.hidden=!data;
    compareJump.setAttribute('aria-expanded',String(!comparison.hidden));
    showCompareButtons();
    showReplacementCompare();
    if(announce)compareStatus.textContent=data
      ?compareIds.length+' de 3 piezas para comparar · '+categories[data.type]+'.'
      :'Marca hasta 3 piezas del mismo tipo para comparar sus fichas.';
    differencesLabel.hidden=compareIds.length<2;
    compareShare.hidden=!catalogComparisonUrl(compareIds,location.href);
    if(!data){compareOpen=false;lastComparedCard=null;differences.checked=false;compareTable.replaceChildren();updateCompareNav();return;}
    if(!compareOpen)return;
    comparisonTitle.textContent='Comparación técnica · '+categories[data.type];
    const table=node('table');
    table.setAttribute('aria-labelledby',comparisonTitle.id);
    table.setAttribute('aria-describedby','real-compare-note');
    if(data.parts.length>1)table.dataset.multiple='';
    if(data.parts.length===3)table.dataset.three='';
    const head=node('thead'), headings=node('tr');
    const field=node('th','Dato');field.scope='col';
    const replacing=replacementType===data.type&&category.value===data.type;
    headings.append(field,...data.parts.map(part=>{
      const cell=node('th',partName(part));cell.scope='col';cell.dataset.comparePart=part.id;
      const active=chosen[part.type]===part.id;
      if(active){
        cell.dataset.currentPart='';cell.tabIndex=-1;
        cell.append(node('span','En mi montaje','real-compare-current-tag'));
      }
      if(replacing){
        const evidence=checkCandidate(part.id);
        if(active&&lastSwap?.fromComparison&&lastSwap.type===part.type){
          const undo=node('button','Deshacer cambio','button muted real-compare-choice');
          undo.type='button';
          undo.addEventListener('click',()=>undoReplacement(part.id));
          cell.append(undo);
        }else if(!active&&evidence&&!evidence.issues.length){
          const choose=node('button','Elegir esta pieza','button real-compare-choice');
          choose.type='button';choose.dataset.compareChoose='';
          choose.setAttribute('aria-label','Elegir esta pieza: '+partName(part));
          choose.addEventListener('click',()=>{
            setSelection({...chosen,[part.type]:part.id},part.type,true);
            focusComparisonPart(part.id);
          });
          cell.append(choose);
          if(evidence.warnings.length){
            const pending=node('span','Hay comprobaciones pendientes','real-compare-choice-note');
            pending.id='real-compare-pending-'+part.id;
            choose.setAttribute('aria-describedby',pending.id);
            cell.append(pending);
          }
        }else if(!active){
          cell.append(node('span',evidence?'No se puede elegir: incompatibilidad':'Solo ficha informativa','real-compare-choice-note'));
        }
      }
      const remove=node('button','Quitar','button muted real-compare-remove');
      remove.type='button';remove.dataset.compareRemove=part.id;
      remove.setAttribute('aria-label','Quitar de comparación: '+partName(part));
      remove.addEventListener('click',()=>{
        const index=compareIds.indexOf(part.id);
        changeComparison(part.id);
        const buttons=[...compareTable.querySelectorAll('[data-compare-remove]')];
        (buttons[Math.min(index,buttons.length-1)]??search).focus({preventScroll:buttons.length>0});
      });
      cell.append(remove);
      return cell;
    }));
    head.append(headings);
    const body=node('tbody');
    function appendRow(label,values){
      const row=node('tr'), heading=node('th',label);heading.scope='row';row.append(heading);
      for(const value of values){
        const cell=node('td');
        cell.append(value??'No documentado');row.append(cell);
      }
      body.append(row);
    }
    for(const [label,values] of data.rows){
      if(differences.checked&&data.parts.length>1&&values.every(value=>value!==null&&value===values[0]))continue;
      appendRow(label,values);
    }
    appendRow('Con mi montaje actual',data.parts.map(part=>{
      const evidence=checkCandidate(part.id), item=node('div');
      if(!evidence){item.textContent='Ficha informativa: montaje sin comprobar.';return item;}
      const active=chosen[part.type]===part.id;
      const label=evidence.issues.length?'Incompatibilidad detectada':evidence.warnings.length?'Quedan datos por comprobar':'Sin conflictos ni avisos para esta pieza';
      item.append(node('strong',label+(active?' · En tu montaje':'')));
      if(!evidence.passes){
        const list=node('ul');
        list.append(...evidence.issues.map(issue=>node('li',issue)),...evidence.warnings.map(note=>node('li',note)));
        item.append(list);
      }
      return item;
    }));
    if(['case','gpu','psu','cooler'].includes(data.type)){
      appendRow('Espacio nominal en la caja',data.parts.map(part=>{
        if(part.browseOnly)return 'Ficha informativa: espacio sin comprobar.';
        const rows=clearanceEntries({...chosen,[part.type]:part.id}).filter(row=>part.type==='case'||row.type===part.type);
        if(rows.length===1)return realClearanceLabel(rows[0]);
        const list=node('ul','','real-compare-clearance-list');
        list.append(...rows.map(row=>node('li',row.label+': '+realClearanceLabel(row))));
        return list;
      }));
    }
    appendRow('Fuente',data.parts.map(part=>{
      const source=node('a','Ficha oficial');
      source.href=part.source;source.target='_blank';source.rel='noopener noreferrer';
      source.setAttribute('aria-label','Ficha oficial de '+partName(part)+' (abre otra pestaña)');
      return source;
    }));
    table.append(head,body);
    const scroll=compareTable.scrollLeft;
    compareTable.replaceChildren(table);
    const previousColumn=compareColumn.value;
    compareColumn.replaceChildren(...data.parts.map((part,index)=>{
      const name=partName(part);
      const label=(index+1)+'. '+name+(chosen[part.type]===part.id?' · En mi montaje':'');
      const option=node('option',label);option.value=part.id;
      return option;
    }));
    if(data.parts.some(part=>part.id===previousColumn))compareColumn.value=previousColumn;
    compareTable.scrollLeft=scroll;
    updateCompareNav();
  }
  function updateCompareNav(){
    const remaining=compareTable.scrollWidth-compareTable.clientWidth;
    compareNav.hidden=comparison.hidden||remaining<2;
    compareCurrent.hidden=!compareTable.querySelector('thead [data-current-part]');
    if(!compareNav.hidden){
      const {left,right}=compareViewport();
      const cols=[...compareTable.querySelectorAll('thead [data-compare-part]')];
      let best=null, max=-1;
      for(const col of cols){
        const rect=col.getBoundingClientRect();
        const visible=Math.min(right,rect.right)-Math.max(left,rect.left);
        if(visible>=Math.min(right-left,rect.width)-2&&col.dataset.comparePart===compareColumn.value){best=col;break;}
        if(visible>max){best=col;max=visible;}
      }
      if(best)compareColumn.value=best.dataset.comparePart;
    }
    compareLeft.setAttribute('aria-disabled',String(compareTable.scrollLeft<2));
    compareRight.setAttribute('aria-disabled',String(remaining-compareTable.scrollLeft<2));
  }
  for(const [button,direction] of [[compareLeft,-1],[compareRight,1]]){
    button.addEventListener('click',()=>{
      if(button.getAttribute('aria-disabled')==='true')return;
      const column=compareTable.querySelector('thead th:nth-child(2)');
      if(column)compareTable.scrollLeft+=direction*column.offsetWidth;
      updateCompareNav();
    });
  }
  function compareViewport(){
    const labels=compareTable.querySelector('thead th:first-child');
    const inset=labels&&getComputedStyle(labels).position==='sticky'?labels.offsetWidth:0;
    const origin=compareTable.getBoundingClientRect().left+compareTable.clientLeft;
    return {left:origin+inset,right:origin+compareTable.clientWidth};
  }
  function goToCompareColumn(column,focus=false){
    if(!column)return;
    const {left}=compareViewport();
    if(focus)column.focus({preventScroll:true});
    compareColumn.value=column.dataset.comparePart;
    compareTable.scrollLeft+=column.getBoundingClientRect().left-left;
    updateCompareNav();
  }
  compareCurrent.addEventListener('click',()=>goToCompareColumn(compareTable.querySelector('thead [data-current-part]'),true));
  compareColumn.addEventListener('change',()=>goToCompareColumn([...compareTable.querySelectorAll('thead [data-compare-part]')].find(col=>col.dataset.comparePart===compareColumn.value)));
  compareTable.addEventListener('scroll',updateCompareNav,{passive:true});
  document.defaultView?.addEventListener('resize',updateCompareNav,{passive:true});
  function setCompareOpen(open,returnToCard=false){
    compareOpen=open;showComparison();
    const cardButton=returnToCard&&lastComparedCard?[...grid.querySelectorAll('button[data-compare-id]')].find(button=>
      button.dataset.compareId===lastComparedCard&&button.getClientRects().length&&button.getAttribute('aria-disabled')!=='true'):null;
    const target=open?comparisonTitle:cardButton??compareJump;
    target.focus({preventScroll:true});
    target.scrollIntoView({behavior:cardButton?'instant':'auto',block:cardButton?'center':'nearest',inline:'nearest'});
  }
  compareJump.addEventListener('click',()=>setCompareOpen(!compareOpen));
  $('#real-compare-close').addEventListener('click',()=>setCompareOpen(false,true));
  differences.addEventListener('change',()=>showComparison());
  $('#real-compare-clear').addEventListener('click',()=>{
    compareIds=[];clearComparisonShare();showComparison(true);search.focus();
  });
  const gpuAxisLabels={length:'Longitud',height:'Altura',thickness:'Grosor'};
  function clearanceEntries(selection){
    const base=realClearances(selection,{gpuDimensions:true}).map(row=>({...row,label:row.type==='gpu'
      ?'Tarjeta gráfica ('+gpuAxisLabels[row.dimension??'length'].toLowerCase()+')':categories[row.type]}));
    const withFan=realClearances(selection,{bottomFan:true}).find(row=>row.type==='psu');
    if(withFan.limitMm!==null){
      base.splice(base.findIndex(row=>row.type==='psu')+1,0,{...withFan,label:'Fuente con ventilador inferior'});
    }
    return base;
  }
  function showClearances(){
    const gpuGroup=node('li','','real-clearance-gpu');
    const gpuAxes=node('ul','','real-clearance-axes');
    gpuAxes.setAttribute('role','list');
    gpuAxes.setAttribute('aria-label','Medidas de la tarjeta gráfica');
    gpuGroup.append(node('strong','Tarjeta gráfica','real-clearance-part-title'),gpuAxes);
    const others=[];
    for(const row of clearanceEntries(chosen)){
      const isGpu=row.type==='gpu';
      const li=node('li','','real-clearance-row');
      const key=isGpu?'gpu-'+(row.dimension??'length'):row.label==='Fuente con ventilador inferior'?'psu-bottom':row.type;
      li.id='real-clearance-'+key;
      li.tabIndex=-1;
      li.dataset.clearanceLabel=row.label;
      const limit=row.limitMm===null?'límite no documentado':formatRealMm(row.limitMm)+' de límite';
      const size=row.sizeMm===null?'tamaño no documentado':formatRealMm(row.sizeMm)+' de pieza';
      li.append(node('strong',isGpu?gpuAxisLabels[row.dimension??'length']:row.label),
        node('span',realClearanceLabel(row),'real-clearance-label'));
      if(row.status!=='radiador')li.append(node('small',size+' · '+limit,'subtle'));
      li.dataset.clearance=row.status==='formato'||row.marginMm<0?'conflicto':row.marginMm===0?'sin-margen':row.status==='no-documentado'?'pendiente':'neutro';
      if(isGpu)gpuAxes.append(li);
      else others.push(li);
    }
    $('#real-clearance-list').replaceChildren(gpuGroup,...others);
  }
  function clearanceShortcut(key,label='Ver medida y límite'){
    if(!key)return null;
    const target=document.getElementById('real-clearance-'+key);
    if(!target)return null;
    const button=node('button',label,'button muted real-clearance-shortcut');
    button.type='button';
    button.setAttribute('aria-controls','real-clearances');
    if(label==='Ver medida y límite')button.setAttribute('aria-label',label+': '+target.dataset.clearanceLabel);
    button.addEventListener('click',()=>{
      $('#real-clearances').open=true;
      target.scrollIntoView({behavior:'instant',block:'center',inline:'nearest'});
      target.focus({preventScroll:true});
    });
    return button;
  }
  function boardBuildRequirements(){
    const socket=realById.get(chosen.cpu)?.spec?.socket;
    const memory=realById.get(chosen.ram)?.spec?.memory;
    const forms=(realById.get(chosen.case)?.spec?.forms??[]).filter(form=>['ATX','mATX','Mini-ITX'].includes(form));
    return {
      socket:[...boardSocket.options].some(option=>option.value===socket)?socket:'',
      memory:[...boardMemory.options].some(option=>option.value===memory)?memory:'',
      forms
    };
  }
  function caseBuildRequirements(){
    const form=realById.get(chosen.board)?.spec?.form;
    const length=realById.get(chosen.gpu)?.spec?.length;
    return {
      board:[...caseBoard.options].some(option=>option.value===form)?form:'',
      gpu:Number.isFinite(length)&&length>=1?length:null
    };
  }
  function coolerRamLimit(){
    const limit=realById.get(chosen.cooler)?.spec?.ramMax;
    return Number.isFinite(limit)&&limit>=1?limit:null;
  }
  function caseCoolerLimit(){
    const limit=realById.get(chosen.case)?.spec?.maxCooler;
    return Number.isFinite(limit)&&limit>0?limit:null;
  }
  function caseGpuLimit(){
    const limit=realById.get(chosen.case)?.spec?.maxGpu;
    return Number.isFinite(limit)&&limit>0?limit:null;
  }
  const buildSlots=$('#real-build-slots');
  const slotIconPaths={
    cpu:'M8 3v3m4-3v3m4-3v3M8 18v3m4-3v3m4-3v3M3 8h3m-3 4h3m-3 4h3m12-8h3m-3 4h3m-3 4h3M6 6h12v12H6zM9 9h6v6H9z',
    gpu:'M3 6h18v11H3zM6 17v2h9v-2m-12-3H1m0-7v10M11 11.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Zm7 0a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Z',
    board:'M4 3h16v18H4zM7 6h6v6H7zm9 0v8M7 16h6m-6 2h10',
    ram:'M3 7h18v9H3zM6 16v2m3-2v2m6-2v2m3-2v2M7 10v3m3-3v3m4-3v3m3-3v3',
    ssd:'M3 8h18v8H3zM6 10v4m4-4h5v4h-5zM18 11h3',
    psu:'M3 5h18v14H3zM14 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Zm3-2h1m-1 4h1',
    case:'M6 3h12v18H6zM9 7h6m-6 4h6m-6 6h1',
    cooler:'M4 5h12v11H4zM7 8v5m3-5v5m3-5v5m3-6h3v7h-3m-6 2v3m-4 0h8'
  };
  function makeSlotIcon(type){
    const ns='http://www.w3.org/2000/svg';
    const svg=document.createElementNS(ns,'svg');
    svg.setAttribute('class','real-slot-icon');
    svg.setAttribute('viewBox','0 0 24 24');
    svg.setAttribute('aria-hidden','true');
    svg.setAttribute('focusable','false');
    const path=document.createElementNS(ns,'path');
    path.setAttribute('d',slotIconPaths[type]);
    svg.append(path);
    return svg;
  }
  function showBuildSlots(issueDetails){
    const conflictingTypes=new Set(issueDetails.flatMap(({types})=>types));
    if(!buildSlots.children.length){
      for(const [type,categoryLabel] of Object.entries(categories)){
        const item=node('li');
        const change=node('button','','real-slot');
        change.type='button';
        change.dataset.type=type;
        change.id=slotId(type);
        change.setAttribute('aria-controls','real-parts');
        const head=node('span','','real-slot-top');
        const shortLabel={gpu:'Gráfica',ram:'RAM',ssd:'SSD / HDD'}[type]??categoryLabel;
        head.append(makeSlotIcon(type),node('span',shortLabel));
        const foot=node('span','','real-slot-footer');
        const arrow=node('span','Cambiar ↗','real-slot-action');
        arrow.setAttribute('aria-hidden','true');
        const status=node('span','En conflicto','real-slot-status');
        status.id='real-slot-conflict-'+type;
        status.hidden=true;
        foot.append(arrow,status);
        change.append(head,node('strong','','real-slot-model'),foot);
        change.addEventListener('click',()=>browseAlternatives(type));
        item.append(change);
        buildSlots.append(item);
      }
    }
    for(const change of buildSlots.querySelectorAll('button')){
      const type=change.dataset.type;
      const model=partName(realById.get(chosen[type]));
      change.querySelector('.real-slot-model').textContent=model;
      const status=change.querySelector('.real-slot-status');
      status.hidden=!conflictingTypes.has(type);
      if(status.hidden)change.removeAttribute('aria-describedby');
      else change.setAttribute('aria-describedby',status.id);
      if(type===replacementType)change.setAttribute('aria-current','true');
      else change.removeAttribute('aria-current');
      change.setAttribute('aria-label','Cambiar '+categories[type]+': '+model);
    }
  }
  function showSelection(){
    const caseLimit=category.value==='gpu'?caseGpuLimit():null;
    gpuCaseAction.hidden=caseLimit===null;
    const coolerLimit=category.value==='cooler'&&coolingKind.value!=='liquid'?caseCoolerLimit():null;
    coolerCaseAction.hidden=coolerLimit===null;
    coolerHeightNote.hidden=coolerHeightFilter.hidden&&coolerCaseAction.hidden;
    if(coolerLimit!==null)coolerCaseLimit.textContent='Usar el límite de altura de mi caja: '+formatRealMm(coolerLimit);
    const ramLimit=category.value==='ram'?coolerRamLimit():null;
    ramFitAction.hidden=ramLimit===null;
    if(ramLimit!==null)ramFit.textContent='Usar el límite de serie del disipador: '+formatRealMm(ramLimit);
    const {board,gpu}=caseBuildRequirements();
    caseBuildAction.hidden=category.value!=='case'||(!board&&gpu===null);
    if(caseLimit!==null)gpuCaseLimit.textContent='Usar el límite nominal de mi caja: '+formatRealMm(caseLimit);
    showComparison();
    showClearances();
    for(const button of presetButtons){
      const preset=realPresets[button.dataset.realPreset];
      const active=Object.entries(preset).every(([type,id])=>chosen[type]===id);
      button.setAttribute('aria-pressed',String(active));
      button.querySelector('.real-preset-current').hidden=!active;
    }
    if(presetPreview.open)showPresetPreview();
    markCurrentRealSaved();
    const current=realChecks(chosen,{includeIssueDetails:true,includeWarningDetails:true});
    showReplacement(current);
    showBuildSlots(current.issueDetails);
    for(const button of grid.querySelectorAll('button[data-real-id]')){
      const part=realById.get(button.dataset.realId), active=chosen[part.type]===part.id;
      button.setAttribute('aria-pressed',String(active));
      const {issues:added,warnings:pending}=checkCandidate(part.id);
      const badge=button.closest('.real-card').querySelector('.real-candidate-badge');
      badge.hidden=replacementType!==part.type;
      badge.dataset.level=added.length?'issue':pending.length?'pending':'ok';
      badge.textContent=active?'Pieza actual':added.length?'Introduce un conflicto':pending.length?'Quedan datos por comprobar':'Sin conflictos nuevos detectados';
      const hint=document.getElementById('real-hint-'+part.id);
      hint.textContent=[added.length?(active?'En el montaje: ':'Si la eliges: ')+added.join(' '):'',pending.length?'Por comprobar: '+pending.join(' '):''].filter(Boolean).join(' ');
    }
    $('#real-summary').replaceChildren(...Object.entries(categories).map(([type,label])=>{
      const part=realById.get(chosen[type]);
      const row=node('li','','real-summary-row');
      const info=node('div','','real-summary-info');
      info.append(node('strong',label),node('span',partName(part)),node('small',part.reference,'subtle'));
      const actions=node('div','','real-summary-actions');
      const alternatives=node('button','Buscar alternativas','button muted');
      alternatives.type='button';
      alternatives.setAttribute('aria-label','Buscar alternativas para '+label);
      alternatives.addEventListener('click',()=>browseAlternatives(type));
      const official=node('a','Ficha oficial');
      official.href=part.source;official.target='_blank';official.rel='noopener noreferrer';
      official.setAttribute('aria-label','Ficha oficial de '+partName(part)+' en mi montaje (abre otra pestaña)');
      actions.append(alternatives,official);
      row.append(info,actions);
      return row;
    }));
    const {issues,warnings,count}=current;
    const health=$('#real-builder-health');
    const summary=reviewCountLabel(issues,warnings);
    health.dataset.level=issues.length?'issue':warnings.length?'pending':'ok';
    if(health.textContent!==summary)health.textContent=summary;
    const dockState=$('#real-dock-state');
    dockState.dataset.level=health.dataset.level;
    if(dockState.textContent!==summary)dockState.textContent=summary;
    const label=issues.length?'Incompatibilidades detectadas ('+issues.length+')':
      warnings.length?'Quedan datos por comprobar.':'Sin conflictos en las comprobaciones básicas.';
    const status=node('p',label,'real-check-label');
    const headline=node('div','','real-check-head');
    headline.append(status,node('span',count+' de 8 categorías seleccionadas.','subtle'));
    const list=node('ul','','real-issue-list');
    for(const {message,types,clearance} of current.issueDetails){
      const item=node('li');
      const actions=node('div','','real-issue-actions');
      for(const type of types){
        const button=node('button',categories[type],'button muted');
        button.type='button';
        button.setAttribute('aria-label','Ver alternativas de '+categories[type]);
        button.addEventListener('click',()=>browseAlternatives(type));
        actions.append(button);
      }
      const shortcut=clearanceShortcut(clearance);
      if(shortcut)actions.append(shortcut);
      item.append(node('span',message),actions);
      list.append(item);
    }
    const pending=node('ul','','real-pending');
    pending.setAttribute('role','list');
    for(const {message,types,evidence,clearance,clearanceAction} of current.warningDetails){
      const item=node('li');
      const actions=node('div','','real-pending-sources');
      const addSource=(label,href,description)=>{
        const link=node('a',label);
        link.href=href;link.target='_blank';link.rel='noopener noreferrer';
        link.setAttribute('aria-label',(description??label)+' (abre otra pestaña)');
        actions.append(link);
      };
      if(evidence)addSource('Consultar lista oficial de CPU y BIOS de '+evidence.brand,evidence.source);
      for(const type of types){
        const part=realById.get(chosen[type]);
        addSource(categories[type]+': ficha oficial',part.source,categories[type]+': ficha oficial de '+partName(part));
      }
      const shortcut=clearanceShortcut(clearance,clearanceAction);
      if(shortcut)actions.append(shortcut);
      item.append(node('span',message),actions);
      pending.append(item);
    }
    const checks=$('#real-checks');
    checks.dataset.level=health.dataset.level;
    const sections=[];
    const checkGroups=node('div','','real-check-jumps');
    const mixed=issues.length>0&&warnings.length>0;
    function addCheckGroup(kind,title,items,shortcutLabel){
      const group=node('section','','real-check-group real-check-'+kind);
      const heading=node('h4',title);
      group.id='real-review-'+kind;
      heading.id=group.id+'-title';
      heading.tabIndex=-1;
      group.setAttribute('aria-labelledby',heading.id);
      group.append(heading,items);
      sections.push(group);
      if(!mixed)return;
      const button=node('button',shortcutLabel,'button muted');
      button.type='button';
      button.setAttribute('aria-controls',group.id);
      button.addEventListener('click',()=>{
        heading.scrollIntoView({behavior:'instant',block:'center',inline:'nearest'});
        heading.focus({preventScroll:true});
      });
      checkGroups.append(button);
    }
    if(issues.length)addCheckGroup('conflicts','Qué corregir primero',list,issues.length===1?'1 conflicto':issues.length+' conflictos');
    if(warnings.length)addCheckGroup('pending','Verifica antes de comprar ('+warnings.length+')',pending,warnings.length===1?'1 comprobación pendiente':warnings.length+' comprobaciones pendientes');
    if(mixed){
      status.textContent='Corrige los conflictos y revisa lo pendiente.';
      checkGroups.setAttribute('role','group');
      checkGroups.setAttribute('aria-label','Ir a los resultados de la revisión');
      headline.append(checkGroups);
    }
    checks.replaceChildren(headline,...sections);
  }
  function showActiveFilters(){
    const option=control=>control.selectedOptions[0]?.textContent??'';
    const descriptors=[
      [search,'Búsqueda',search.value.trim()],
      [category,'Tipo',category.value&&option(category)],
      [storage,'Interfaz',storage.value&&option(storage)],
      [storageCapacity,'Capacidad',storageCapacity.value&&option(storageCapacity)],
      [psuForm,'Formato de fuente',psuForm.value&&option(psuForm)],
      [psuWatts,'Potencia nominal',psuWatts.value&&option(psuWatts)],
      [psuLength,'Longitud de fuente',psuLength.valueAsNumber>=1?formatRealMm(psuLength.valueAsNumber):''],
      [psuCase,'Caja de mi PC',psuCase.value&&option(psuCase)],
      [gpuLength,'Longitud máxima',gpuLength.valueAsNumber>=1?formatRealMm(gpuLength.valueAsNumber):''],
      [boardSocket,'Zócalo de placa',boardSocket.value&&option(boardSocket)],
      [boardMemory,'Memoria de placa',boardMemory.value&&option(boardMemory)],
      [boardForm,'Formato de placa',boardForm.value&&option(boardForm)],
      [ramGeneration,'Generación de RAM',ramGeneration.value&&option(ramGeneration)],
      [ramCapacity,'Capacidad de RAM',ramCapacity.value&&option(ramCapacity)],
      [ramModules,'Módulos de RAM',ramModules.value&&option(ramModules)],
      [ramHeight,'Altura de RAM',ramHeight.valueAsNumber>=1?formatRealMm(ramHeight.valueAsNumber):''],
      [coolingKind,'Refrigeración',coolingKind.value&&option(coolingKind)],
      [coolerHeight,'Altura de serie',coolerHeight.valueAsNumber>=1?formatRealMm(coolerHeight.valueAsNumber):''],
      [radiatorSize,'Radiador',radiatorSize.value&&option(radiatorSize)],
      [caseBoard,'Placa admitida',caseBoard.value&&option(caseBoard)],
      [caseGpu,'Hueco mínimo para gráfica',caseGpu.valueAsNumber>=1?formatRealMm(caseGpu.valueAsNumber):''],
      [gpuConnector,'Conector',gpuConnector.value&&option(gpuConnector)],
      [brand,'Marca',brand.value&&option(brand)],
      [era,'Año',era.value&&option(era)],
      [compatible,'Compatibilidad',compatible.value&&option(compatible)],
      [selectable,'Selección',selectable.checked?'Solo piezas seleccionables':''],
      [order,'Orden',order.value&&option(order)]
    ].filter(([, ,value])=>value);
    const extraCount=descriptors.filter(([control])=>advanced.contains(control)).length;
    advancedCount.hidden=extraCount===0;
    advancedCount.textContent=extraCount===0?'':extraCount===1?'1 activo':extraCount+' activos';
    filterPanel.hidden=descriptors.length===0;
    clear.hidden=filterPanel.hidden;
    filterChips.replaceChildren(...descriptors.map(([control,label,value],index)=>{
      const item=node('li');
      const button=node('button','','button muted real-filter-chip');
      button.type='button';
      button.setAttribute('aria-label','Quitar filtro '+label+': '+value);
      const text=node('span',label+': '+value);
      const cross=node('span','×');
      cross.setAttribute('aria-hidden','true');
      button.append(text,cross);
      button.addEventListener('click',()=>{
        if(control===selectable)control.checked=false;
        else control.value='';
        if([search,category,brand].includes(control))clearSharedPartParam();
        resetPage();
        const remaining=filterChips.querySelectorAll('button');
        const fallback=!advanced.open&&advanced.contains(control)?advancedToggle:control;
        (remaining[Math.min(index,remaining.length-1)]??fallback).focus();
      });
      item.append(button);
      return item;
    }));
  }
  function showParts(){
    storageFilter.hidden=category.value!=='ssd';
    storageCapacityFilter.hidden=storageFilter.hidden;
    if(storageFilter.hidden){storage.value='';storageCapacity.value='';}
    const isPsu=category.value==='psu';
    for(const element of psuFilterElements)element.hidden=!isPsu;
    const psuLimits=isPsu?realPsuCaseLimits(chosen):null;
    const nominal=psuCase.querySelector('option[value="case"]'), bottom=psuCase.querySelector('option[value="bottom"]');
    nominal.disabled=!psuLimits||(!psuLimits.forms.length&&psuLimits.length===null);
    bottom.disabled=!psuLimits||psuLimits.withBottomFan===null;
    nominal.textContent=psuLimits?.length?'Formatos de mi caja · hasta '+formatRealMm(psuLimits.length):'Solo formatos de mi caja (sin longitud documentada)';
    bottom.textContent=psuLimits?.withBottomFan?'Con ventilador inferior · hasta '+formatRealMm(psuLimits.withBottomFan):'Con ventilador inferior (sin longitud documentada)';
    if(!isPsu){psuForm.value='';psuWatts.value='';psuLength.value='';psuCase.value='';}
    else if(psuCase.selectedOptions[0]?.disabled)psuCase.value='';
    const isBoard=category.value==='board';
    for(const element of boardFilterElements)element.hidden=!isBoard;
    const req=isBoard?boardBuildRequirements():{forms:[]};
    boardFitAction.hidden=!isBoard||(!req.socket&&!req.memory&&!req.forms.length);
    boardForm.querySelector('option[value="case"]').disabled=!req.forms.length;
    if(!isBoard){boardSocket.value='';boardMemory.value='';boardForm.value='';}
    else if(boardForm.value==='case'&&!req.forms.length)boardForm.value='';
    const isRam=category.value==='ram';
    for(const element of ramFilterElements)element.hidden=!isRam;
    const slots=isRam?realById.get(chosen.board)?.spec?.dimmSlots:undefined;
    const knownSlots=Number.isInteger(slots)&&slots>0;
    const ramBoardOption=ramModules.querySelector('option[value="board"]');
    ramBoardOption.disabled=!knownSlots;
    ramBoardOption.textContent=knownSlots?'Hasta las ranuras de mi placa ('+slots+')':'Hasta las ranuras de mi placa';
    if(!isRam){ramGeneration.value='';ramCapacity.value='';ramModules.value='';ramHeight.value='';}
    else if(ramModules.value==='board'&&!knownSlots)ramModules.value='';
    const isCooler=category.value==='cooler';
    coolingKindFilter.hidden=!isCooler;
    if(!isCooler)coolingKind.value='';
    coolerHeightFilter.hidden=coolingKind.value!=='air';
    if(coolerHeightFilter.hidden)coolerHeight.value='';
    const liquid=coolingKind.value==='liquid';
    for(const element of radiatorFilters)element.hidden=!liquid;
    if(!liquid)radiatorSize.value='';
    const isCase=category.value==='case';
    for(const element of caseFilterElements)element.hidden=!isCase;
    if(!isCase){caseBoard.value='';caseGpu.value='';}
    const isGpu=category.value==='gpu';
    for(const element of gpuFilterElements)element.hidden=!isGpu;
    if(!isGpu){gpuLength.value='';gpuConnector.value='';}
    const found=filterRealParts(search.value,category.value,{
      brand:brand.value,era:era.value,selectableOnly:selectable.checked,order:order.value,storage:storage.value,
      minStorageGb:storageCapacity.value?Number(storageCapacity.value):undefined,
      psuForm:psuForm.value,minPsuWatts:psuWatts.value?Number(psuWatts.value):undefined,
      maxPsuLength:psuLength.valueAsNumber,casePsuMode:psuCase.value,casePsuLimit:psuLimits,
      gpuMaxLength:gpuLength.valueAsNumber,gpuConnector:gpuConnector.value,
      caseBoardForm:caseBoard.value,caseMinGpuRoom:caseGpu.valueAsNumber,
      boardSocket:boardSocket.value,boardMemory:boardMemory.value,
      boardForms:boardForm.value==='case'?req.forms:[boardForm.value],
      ramGeneration:ramGeneration.value,minRamGb:Number(ramCapacity.value),maxRamHeight:ramHeight.valueAsNumber,
      ramModuleCount:Number(ramModules.value),maxRamModules:ramModules.value==='board'?slots:undefined,
      coolingKind:coolingKind.value,maxAirHeight:coolerHeight.valueAsNumber,radiatorSize:Number(radiatorSize.value)
    });
    const mode=compatible.value;
    const matches=mode?found.filter(part=>{
      const evidence=checkCandidate(part.id);
      if(!evidence)return false;
      return mode==='strict'?evidence.passes:evidence.issues.length===0;
    }):found;
    const info=$('#real-compat-filter-status');
    info.hidden=!mode;
    const hiddenCount=found.length-matches.length;
    const pending=mode==='warn'?matches.filter(part=>checkCandidate(part.id).warnings.length).length:0;
    const hiddenLabel=hiddenCount+(hiddenCount===1?' ficha oculta':' fichas ocultas');
    info.textContent=mode==='strict'?hiddenLabel+' por incompatibilidad, datos pendientes o ficha informativa. Tu montaje no cambia.':
      mode==='warn'?hiddenLabel+' por incompatibilidad o ficha informativa. '+pending+(pending===1?' ficha con avisos visible. ':' fichas con avisos visibles. ')+'Tu montaje no cambia.':'';
    showActiveFilters();
    const pages=Math.max(1,Math.ceil(matches.length/realPageSize));
    page=Math.min(page,pages);
    const offset=(page-1)*realPageSize;
    const visible=matches.slice(offset,offset+realPageSize);
    let result=matches.length+(matches.length===1?' modelo documentado.':' modelos documentados.');
    let action='', actionLabel='';
    if(!matches.length){
      if(mode&&found.length){
        const recoverable=mode==='strict'?found.filter(part=>checkCandidate(part.id)?.issues.length===0).length:0;
        result='No hay modelos que pasen el filtro de compatibilidad. ';
        if(recoverable){
          result+=recoverable===1?'Una ficha no tiene conflictos detectados, pero quedan datos por comprobar.':
            recoverable+' fichas no tienen conflictos detectados, pero quedan datos por comprobar.';
          action='warn';actionLabel='Mostrar fichas con avisos';
        }else{
          result+=found.length===1?'Puedes consultar la ficha excluida y sus avisos.':
            'Puedes consultar las '+found.length+' fichas excluidas y sus avisos.';
          action='all';actionLabel='Ver también fichas excluidas';
        }
      }else if(search.value.trim()){
        result='No hay modelos que coincidan. Edita el nombre o la referencia, o borra la búsqueda sin quitar los filtros.';
        action='query';actionLabel='Borrar solo la búsqueda';
      }else{
        result='No hay modelos con estos filtros. Quita un filtro activo o limpia todos para ampliar los resultados.';
      }
    }
    emptyAction.hidden=!action;
    emptyAction.dataset.action=action;
    emptyAction.textContent=actionLabel;
    results.textContent=result+(pages>1?' Mostrando '+(offset+1)+'–'+(offset+visible.length)+'.':'');
    $('#real-paging').hidden=pages===1;
    $('#real-page-label').textContent='Página '+page+' de '+pages;
    $('#real-prev').disabled=page===1;
    $('#real-next').disabled=page===pages;
    grid.replaceChildren(...visible.map(part=>{
      const card=node('article','','match real-card');
      const meta=node('small',categories[part.type]+' · '+part.reference+(part.year?' · '+part.year:''));
      const title=node('h3',partName(part));
      const detail=node('p',part.summary);
      const source=node('a','Ficha oficial');
      source.href=part.source;source.target='_blank';source.rel='noopener noreferrer';
      source.setAttribute('aria-label','Ficha oficial de '+partName(part)+' (abre otra pestaña)');
      const verifyDate=realCheckedOn.split('-').reverse().join('/');
      const evidence=node('div','','real-card-evidence');
      evidence.append(source,node('small','Revisada: '+verifyDate));
      const actions=node('div','','real-card-actions');
      const compare=node('button','Comparar','button muted real-compare-toggle');
      compare.type='button';compare.dataset.compareId=part.id;
      compare.setAttribute('aria-label','Comparar ficha: '+partName(part));
      compare.addEventListener('click',()=>{
        if(!compareRestriction(part))lastComparedCard=part.id;
        changeComparison(part.id);
      });
      card.append(meta,title,detail);
      if(part.browseOnly){
        card.append(node('small','Solo ficha informativa. No se puede verificar el montaje de esta variante.','real-information'));
      }else{
        const badge=node('span','','real-candidate-badge');
        badge.hidden=true;card.append(badge);
        const hint=node('small','','real-hint');
        hint.id='real-hint-'+part.id;
        card.append(hint);
        const select=node('button','Elegir','button muted real-select');
        select.type='button';select.dataset.realId=part.id;
        select.setAttribute('aria-label','Elegir '+partName(part)+' para el montaje real');
        select.setAttribute('aria-describedby',hint.id);
        select.addEventListener('click',()=>setSelection({...chosen,[part.type]:part.id},part.type));
        actions.append(select);
      }
      actions.append(compare);
      const foot=node('div','','real-card-foot');
      foot.append(evidence,actions);
      card.append(foot);
      return card;
    }));
    showSelection();
  }
  const resetPage=()=>{page=1;showParts();};
  function clearCatalogFilters(){
    replacementType=null;lastSwap=null;
    search.value='';category.value='';storage.value='';storageCapacity.value='';psuForm.value='';psuWatts.value='';psuLength.value='';psuCase.value='';boardSocket.value='';boardMemory.value='';boardForm.value='';ramGeneration.value='';ramCapacity.value='';ramModules.value='';ramHeight.value='';caseBoard.value='';caseGpu.value='';coolingKind.value='';coolerHeight.value='';radiatorSize.value='';gpuLength.value='';gpuConnector.value='';
    brand.value='';era.value='';selectable.checked=false;compatible.value='';order.value='';
    clearSharedPartParam();
  }
  function clearSharedPartParam(){
    if(!sharedPart)return;
    const url=new URL(location.href);
    if(!url.searchParams.has('pieza'))return;
    url.searchParams.delete('pieza');
    try{history.replaceState(null,'',url);}catch{/* vista disponible sin modificar el enlace */}
  }
  function focusReplacementSearch(){
    const view=document.defaultView;
    if(!view||!replacementPanel.getClientRects().length){search.focus();return;}
    const dock=$('.real-entry-links');
    const gap=8;
    const top=(parseFloat(view.getComputedStyle(dock).top)||0)+dock.getBoundingClientRect().height+gap;
    const panel=replacementPanel.getBoundingClientRect();
    const field=search.getBoundingClientRect();
    const label=search.labels[0]?.getBoundingClientRect()??field;
    // Keep the installed part in sight if the panel and search fit together.
    const start=field.bottom-panel.top<=view.innerHeight-top-gap?panel.top:label.top;
    view.scrollBy({top:start-top,behavior:'instant'});
    search.focus({preventScroll:true});
  }
  function browseAlternatives(type){
    if(replacementType===type&&category.value===type){
      focusReplacementSearch();
      return;
    }
    clearCatalogFilters();
    category.value=type;
    replacementType=type;
    replacementStatus.textContent='';
    compatible.value='warn';
    resetPage();focusReplacementSearch();
  }
  $('#real-replace-all').addEventListener('click',()=>{clearCatalogFilters();resetPage();search.focus();});
  function undoReplacement(comparisonId=null){
    if(!lastSwap)return;
    const {type,before}=lastSwap;
    setSelection({...chosen,[type]:before});
    replacementStatus.textContent='Cambio deshecho. Recuperada: '+partName(realById.get(before))+'.';
    if(comparisonId)focusComparisonPart(comparisonId,true);
    else search.focus();
  }
  replacementUndo.addEventListener('click',()=>undoReplacement());
  gpuCaseLimit.addEventListener('click',()=>{
    const limit=category.value==='gpu'?caseGpuLimit():null;
    if(limit===null)return;
    gpuLength.value=String(limit);
    resetPage();
    gpuLength.focus();
  });
  clear.addEventListener('click',()=>{clearCatalogFilters();resetPage();search.focus();});
  emptyAction.addEventListener('click',()=>{
    const action=emptyAction.dataset.action;
    if(action==='query'){search.value='';resetPage();search.focus();}
    else if(action==='warn'||action==='all'){compatible.value=action==='warn'?'warn':'';resetPage();results.focus();}
  });
  caseBuildFit.addEventListener('click',()=>{
    if(category.value!=='case')return;
    const {board,gpu}=caseBuildRequirements();
    if(!board&&gpu===null)return;
    caseBoard.value=board;
    caseGpu.value=gpu===null?'':String(gpu);
    resetPage();
    (gpu===null?caseBoard:caseGpu).focus();
  });
  boardFit.addEventListener('click',()=>{
    if(category.value!=='board')return;
    const {socket,memory,forms}=boardBuildRequirements();
    boardSocket.value=socket;
    boardMemory.value=memory;
    boardForm.value=forms.length?'case':'';
    resetPage();
    (socket?boardSocket:memory?boardMemory:boardForm).focus();
  });
  coolerCaseLimit.addEventListener('click',()=>{
    const limit=category.value==='cooler'&&coolingKind.value!=='liquid'?caseCoolerLimit():null;
    if(limit===null)return;
    coolingKind.value='air';
    coolerHeight.value=String(limit);
    resetPage();
    coolerHeight.focus();
  });
  ramFit.addEventListener('click',()=>{
    const limit=category.value==='ram'?coolerRamLimit():null;
    if(limit===null)return;
    ramHeight.value=String(limit);
    resetPage();
    ramHeight.focus();
  });
  for(const input of [search,gpuLength,caseGpu,coolerHeight,ramHeight,psuLength])input.addEventListener('input',resetPage);
  for(const control of [category,storage,storageCapacity,psuForm,psuWatts,psuCase,gpuConnector,caseBoard,coolingKind,radiatorSize,boardSocket,boardMemory,boardForm,ramGeneration,ramCapacity,ramModules,brand,era,selectable,compatible,order])control.addEventListener('change',resetPage);
  for(const [id,delta] of [['#real-prev',-1],['#real-next',1]]){
    const button=$(id);
    button.addEventListener('click',()=>{page+=delta;showParts();if(button.disabled)$(delta<0?'#real-next':'#real-prev').focus();});
  }
  copyList.addEventListener('click',async ()=>{
    const selection=chosen, list=realShoppingList(selection);
    copyListStatus.textContent='';
    copyListText.hidden=true;
    try{
      if(!navigator.clipboard?.writeText)throw Error('Sin portapapeles');
      await navigator.clipboard.writeText(list);
      if(selection===chosen)copyListStatus.textContent='Lista de piezas copiada.';
    }catch{
      if(selection!==chosen)return;
      copyListText.value=list;copyListText.hidden=false;copyListText.focus();copyListText.select();
      copyListStatus.textContent='Copia el texto seleccionado.';
    }
  });
  function downloadLocalFile(content,mime,name){
    const url=URL.createObjectURL(new Blob([content],{type:mime}));
    const link=node('a');link.href=url;link.download=name;
    document.body.append(link);link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  $('#real-download').addEventListener('click',()=>downloadLocalFile(realShoppingList(chosen),'text/plain;charset=utf-8','PiezaClave-componentes-reales.txt'));
  $('#real-file-download').addEventListener('click',()=>{
    const data=serializeRealBuildFile(chosen);
    if(data)downloadLocalFile(data,'application/json','PiezaClave-montaje-real.json');
  });
  const fileChoose=$('#real-file-choose'),fileInput=$('#real-file-input'),filePreview=$('#real-file-preview');
  let fileSelection=null,fileRead=0;
  function closeFilePreview(){fileSelection=null;filePreview.hidden=true;}
  fileChoose.addEventListener('click',()=>fileInput.click());
  fileInput.addEventListener('change',async()=>{
    const file=fileInput.files[0];fileInput.value='';
    if(!file)return;
    const read=++fileRead;
    closeFilePreview();fileStatus.textContent='';
    let next=null;
    if(file.size<=realBuildFileLimit){
      try{next=parseRealBuildFile(await file.text());}catch{/* error local, no aplicar cambios */}
    }
    if(read!==fileRead)return;
    if(!next){fileStatus.textContent='Archivo de montaje no válido. Tu selección no ha cambiado.';return;}
    fileSelection=next;
    $('#real-file-parts').replaceChildren(...Object.entries(categories).map(([type,label])=>{
      const part=realById.get(next[type]);
      return node('li',label+': '+partName(part)+' · '+part.reference);
    }));
    const checks=realChecks(next);
    $('#real-file-checks').textContent=reviewCountLabel(checks.issues,checks.warnings)+'.';
    filePreview.hidden=false;
    const heading=$('#real-file-preview-title');
    heading.scrollIntoView({behavior:'instant',block:'center'});heading.focus({preventScroll:true});
  });
  $('#real-file-cancel').addEventListener('click',()=>{closeFilePreview();fileStatus.textContent='No se ha cambiado el montaje.';fileChoose.focus();});
  $('#real-file-load').addEventListener('click',()=>{
    if(!fileSelection)return;
    if(serializeRealBuildCode(chosen)===serializeRealBuildCode(fileSelection)){
      closeFilePreview();fileStatus.textContent='Ya estás usando el montaje de este archivo.';fileChoose.focus();return;
    }
    const before={...chosen};
    setSelection({...fileSelection});closeFilePreview();
    previousFileLoad=before;fileUndo.hidden=false;
    fileStatus.textContent='Montaje del archivo cargado.';fileUndo.focus();
  });
  fileUndo.addEventListener('click',()=>{
    if(!previousFileLoad)return;
    setSelection(previousFileLoad);
    fileStatus.textContent='Montaje anterior recuperado.';fileChoose.focus();
  });
  const presetName=button=>button.querySelector('strong').textContent;
  function showPresetPreview(){
    const diff=realBuildDiff(chosen,realPresets[presetChoice.value]);
    if(!diff)return;
    const {differences,total,checksB}=diff, count=differences.length;
    presetPreviewCount.textContent=count===0?'Ya usas esta configuración.':
      count===1?'Cambiaría 1 de '+total+' piezas.':'Cambiarían '+count+' de '+total+' piezas.';
    presetPreviewParts.hidden=!count;
    presetPreviewParts.replaceChildren(...differences.map(({type,from,to})=>{
      const item=node('li'), values=node('div','','real-preset-preview-models');
      for(const [label,part] of [['Actual',from],['Ejemplo',to]]){
        const line=node('p');
        line.append(node('span',label),node('span',partName(part)));
        values.append(line);
      }
      item.append(node('strong',categories[type]),values);
      return item;
    }));
    presetPreviewChecks.replaceChildren();
    if(checksB.issues.length||checksB.warnings.length){
      presetPreviewChecks.append(node('strong','Antes de montar este ejemplo'));
      const list=node('ul');
      list.append(...checksB.issues.map(note=>node('li','Incompatibilidad: '+note)),
        ...checksB.warnings.map(note=>node('li','Por comprobar: '+note)));
      presetPreviewChecks.append(list);
    }
    presetPreviewChecks.hidden=!presetPreviewChecks.childElementCount;
    presetPreviewApply.disabled=!count||Boolean(checksB.issues.length);
  }
  for(const button of presetButtons){
    const option=node('option',presetName(button));
    option.value=button.dataset.realPreset;
    presetChoice.append(option);
  }
  presetChoice.value='sff';
  presetChoice.addEventListener('change',showPresetPreview);
  presetPreview.addEventListener('toggle',()=>{if(presetPreview.open)showPresetPreview();});
  $('#real-preset-preview-close').addEventListener('click',()=>{
    presetPreview.open=false;
    presetPreviewToggle.focus();
  });
  presetPreviewApply.addEventListener('click',()=>{
    const button=presetButtons.find(item=>item.dataset.realPreset===presetChoice.value);
    if(!button||presetPreviewApply.disabled)return;
    presetPreview.open=false;
    button.click();
    button.focus();
  });
  presetPreview.hidden=false;
  for(const button of presetButtons)button.addEventListener('click',()=>{
    const preset=realPresets[button.dataset.realPreset];
    if(Object.entries(preset).every(([type,id])=>chosen[type]===id))return;
    const previous={...chosen};
    setSelection({...preset});
    previousPresetSelection=previous;lastPresetButton=button;
    presetStatus.textContent='Ejemplo cargado: '+presetName(button)+'.';
    presetUndo.hidden=false;
  });
  presetUndo.addEventListener('click',()=>{
    if(!previousPresetSelection)return;
    const previous=previousPresetSelection, trigger=lastPresetButton;
    setSelection(previous);
    presetStatus.textContent='Montaje anterior recuperado.';
    trigger.focus({preventScroll:true});
  });
  if(sharedCompare){
    compareIds=sharedCompare;compareOpen=true;
    if(!sharedPart)category.value=realById.get(compareIds[0]).type;
  }
  showParts();
  if(sharedCompare){
    showComparison(true);
    if(location.hash==='#real-comparison')setCompareOpen(true);
  }else if(compareCodes.length){
    compareStatus.textContent='No se ha podido abrir este enlace de comparación. Puedes elegir nuevas fichas.';
  }
}
setupRealCatalog();
