import {setupBudget,money} from './budget-view.js?v=3.49';
import {loadPublishedPrices} from './price-view.js?v=3.49';
import {categories,secondaryStorageSlot,slotLabels,slotPartType} from './builder-common.js?v=3.49';
import {trackEvent} from './analytics.js?v=3.49';
import {setupUpgrade} from './upgrade-view.js?v=3.49';
import {$,node,extLink} from './dom-utils.js?v=3.49';
import {createPhotoView} from './real-photo-view.js?v=3.49';
import {createPriceView} from './real-price-view.js?v=3.49';
import {createQuickSearch} from './quick-search-view.js?v=3.49';
import {createSavedBuilds} from './saved-builds-view.js?v=3.49';
import {createComparisonView} from './comparison-view.js?v=3.49';
import {createCatalogCards} from './catalog-cards-view.js?v=3.49';
import {createBuildSummary,clearanceEntries,makeSlotIcon} from './build-summary-view.js?v=3.49';
import {coverExample,exampleFor} from './example-builds.js?v=3.49';
import {createReplacement} from './replacement-view.js?v=3.49';
import {createCatalogReturn, createCatalogFilters} from './catalog-filters-view.js?v=3.49';
import {trackCardFocus} from './card-focus.js?v=3.49';
import {ownSlots} from './bought-parts.js?v=3.49';
const analyticsStartedAt=Date.now();
let firstPartSelectedTracked=false;

import {
  previewPartChange,emptySlot,realSlotsFor,hasSecondaryStorage,normalizeRealSelection,realChecks,
  realById,realBrands,realCandidateChecker,
  catalogBuildUrl,realBuildParam,
  realCompareParam,parseRealCompareCode,
  typeToCatalogChunk,isTypeLoaded,isFullCatalogLoaded,isImagesLoaded,loadCatalogForType
} from './real-catalog-core.js?v=3.49';

function setupRealCatalog(){
  const doc=document;
  const online=/^https?:$/.test(document.location.protocol);
  const search=$('#real-search'), category=$('#real-category'), grid=$('#real-parts');
  const affiliateNote=$('#real-affiliate-note');
  if(affiliateNote)affiliateNote.hidden=!online;
  const eur=new Intl.NumberFormat('es-ES',{style:'currency',currency:'EUR'});
  function officialLink(text,part,aria){const a=extLink(text,part.source,aria);a.dataset.analyticsEvent='official_click';a.dataset.partId=part.id;a.dataset.partType=part.type;return a;}
  let lastCatalogFocus=null, lastBuilderReviewFocus=null;
  const reviewReturn=$('#real-review-return'), builderReviewLink=$('.real-builder-check');
  const inlineReviewReturn=node('a','Volver a mi montaje','button muted');
  inlineReviewReturn.href='#real-builder';
  const inlineReviewNext=node('button','','button muted');
  inlineReviewNext.type='button';
  const inlineReviewActions=node('div','','real-review-inline-actions');
  inlineReviewActions.append(inlineReviewReturn,inlineReviewNext);
  let onNextReview=null;
  inlineReviewNext.addEventListener('click',()=>onNextReview?.());
  function setReviewReturn(fromBuilder,inlineTarget=null,next=null){
    lastBuilderReviewFocus=fromBuilder||null;
    onNextReview=next?.activate??null;
    inlineReviewNext.hidden=!next;
    inlineReviewNext.textContent=next?.label??'';
    if(inlineTarget)inlineTarget.after(inlineReviewActions);
    else inlineReviewActions.remove();
    reviewReturn.setAttribute('href',fromBuilder?'#real-builder':'#real-search');
    reviewReturn.querySelector('span').textContent=fromBuilder?'Volver a mi montaje':'Volver al catálogo';
  }
  function isPlainLinkActivation(event){
    return !event.defaultPrevented&&event.button===0&&!event.metaKey&&!event.ctrlKey&&!event.shiftKey&&!event.altKey;
  }
  document.defaultView?.addEventListener('hashchange',()=>{
    if(location.hash!=='#real-build-title')setReviewReturn(false);
  });
  $('.real-browser').addEventListener('focusin',event=>{lastCatalogFocus=event.target;});
  const cardFocus=trackCardFocus([grid,$('#real-summary')]);
  function returnFromReview(event){
    if(!isPlainLinkActivation(event))return;
    const hash=event.currentTarget.getAttribute('href');
    const last=hash==='#real-builder'?lastBuilderReviewFocus:lastCatalogFocus;
    const target=last?.isConnected&&last.getClientRects().length&&
      !last.matches(':disabled')&&!last.closest('[inert]')?last:hash==='#real-builder'?builderReviewLink:search;
    try{history.replaceState(history.state,'',hash);}catch{return;}
    event.preventDefault();
    // Cierra la ventana antes de devolver el foco.
    closeDcModal(false);
    setReviewReturn(false);
    target.scrollIntoView({behavior:'instant',block:'center',inline:'nearest'});
    target.focus({preventScroll:true});
  }
  reviewReturn.addEventListener('click',returnFromReview);
  inlineReviewReturn.addEventListener('click',returnFromReview);
  const filters=createCatalogFilters({
    online,eur,
    grid,search,category,partName:part=>partName(part),getChosen:()=>chosen,getCheckCandidate:()=>checkCandidate,getReplacementType:()=>replacement.getType(),
    forgetAlternativeDraft:()=>replacement.forgetDraft(),clearCatalogFilters:()=>replacement.clearFilters(),
    getCatalogLoadError:()=>catalogLoadError,getCards:()=>catalogCards,showSelection,prefetchCatalog:type=>prefetchCatalog(type),
    setCatalogOpen,markFilterTouched,clearSharedPartParam
  });
  const rootDocument=document;
  const isActiveView=()=>typeof document!=='undefined'&&document===rootDocument;
  let gamingMod=null, gamingLoadPromise=null;
  let cpuGamingMod=null, cpuGamingLoadPromise=null;
  function loadGamingModule(){
    if(gamingMod)return Promise.resolve(gamingMod);
    if(gamingLoadPromise)return gamingLoadPromise;
    const hadSize=realById.size, hadImages=isImagesLoaded(), hadFull=isFullCatalogLoaded();
    gamingLoadPromise=import('./gaming.js?v=3.49').then(mod=>{
      gamingMod=mod;
      if(isActiveView()&&(realById.size!==hadSize||isImagesLoaded()!==hadImages||isFullCatalogLoaded()!==hadFull))onCatalogHydrated();
      return mod;
    }).finally(()=>{gamingLoadPromise=null;});
    return gamingLoadPromise;
  }
  function loadCpuGamingModule(){
    if(cpuGamingMod&&gamingMod)return Promise.resolve({gaming:gamingMod,cpu:cpuGamingMod});
    if(cpuGamingLoadPromise)return cpuGamingLoadPromise;
    cpuGamingLoadPromise=Promise.all([loadGamingModule(),import('./cpu-gaming.js?v=3.49')]).then(([gaming,cpu])=>{
      cpuGamingMod=cpu;
      return {gaming,cpu};
    }).finally(()=>{cpuGamingLoadPromise=null;});
    return cpuGamingLoadPromise;
  }
  const realKey='piezaclave-real-v1';
  const builderIdentity=$('#real-builder-identity');
  let rawStoredSelection=null, pendingStoredSelection=null;
  const modifiedSelectionSlots=new Set();
  try{rawStoredSelection=JSON.parse(localStorage.getItem(realKey));}catch{/* almacenamiento no disponible */}
  function selectionMissingChunks(raw){
    if(!raw||typeof raw!=='object')return [];
    const chunks=new Set();
    for(const slot of [...Object.keys(typeToCatalogChunk),secondaryStorageSlot]){
      const type=slotPartType(slot), id=raw[slot];
      if(typeof id==='string'&&id!==emptySlot&&!realById.has(id)&&!isTypeLoaded(type))chunks.add(typeToCatalogChunk[type]);
    }
    return [...chunks];
  }
  const missingSelectionChunks=selectionMissingChunks(rawStoredSelection);
  // Sin nada guardado, el ejemplo de la portada.
  let chosen=normalizeRealSelection((missingSelectionChunks.length?null:rawStoredSelection)??coverExample);
  if(missingSelectionChunks.length)pendingStoredSelection=rawStoredSelection;
  let checkCandidate=realCandidateChecker(chosen);
  const refreshCandidateChecker=()=>{checkCandidate=realCandidateChecker(chosen,{slot:replacement.getType()});};
  const targetSlotFor=partType=>{
    const slot=replacement.getType();
    return slot&&slotPartType(slot)===partType?slot:partType;
  };
  const copyListStatus=$('#real-list-copy-status'), copyListText=$('#real-list-copy-text');
  const startEmpty=$('#start-empty'), undoEmpty=$('#undo-empty'), confirmStart=$('#start-confirm');
  const summaryTools=$('#real-summary-tools'), summaryClear=$('#real-summary-clear'), summaryUndo=$('#real-summary-undo');
  const summaryUndoRemove=$('#real-summary-undo-remove');
  let beforeEmpty=null, emptyTrigger=startEmpty, startEvent=null, removedStack=[];
  function syncEmptyActions(filled=Object.values(chosen).filter(id=>id!==emptySlot).length){
    const hasParts=Boolean(filled||hasSecondaryStorage(chosen));
    startEmpty.hidden=!hasParts;
    summaryClear.hidden=!hasParts;
    undoEmpty.hidden=!beforeEmpty;
    summaryUndo.hidden=!beforeEmpty;
    summaryUndoRemove.hidden=!removedStack.length;
    summaryTools.hidden=!hasParts&&!beforeEmpty&&!removedStack.length;
  }
  function openEmptyConfirm(trigger){
    emptyTrigger=trigger;
    confirmStart.returnValue='';
    confirmStart.showModal();
  }
  startEmpty.addEventListener('click',event=>{
    startEvent=event;
    if(!exampleFor(chosen)||pendingStoredSelection)return openEmptyConfirm(startEmpty);
    // Ejemplo sin tocar: sin preguntar. Al propagarse, el clic cerraría el buscador.
    event.stopPropagation();
    emptyTrigger=startEmpty;
    emptyBuild();
  });
  summaryClear.addEventListener('click',()=>openEmptyConfirm(summaryClear));
  confirmStart.addEventListener('close',()=>{
    if(confirmStart.returnValue!=='empty'){
      emptyTrigger.focus();
      return;
    }
    emptyBuild();
  });
  function emptyBuild(){
    const previous=chosen;
    if(!setSelection(Object.fromEntries(Object.keys(categories).map(type=>[type,emptySlot])))){
      // Hay piezas en «Conservar»: el foco ya está junto al aviso.
      return;
    }
    beforeEmpty=previous;
    trackEvent('build_started_empty',{source:emptyTrigger===summaryClear?'summary':'start'});
    syncEmptyActions(0);
    $('#real-slot-cpu').focus();
    // Desde la portada se pasa directamente a elegir la primera pieza.
    if(emptyTrigger===startEmpty){if(online)openGuide();else quickSearch.openForSlot('cpu',startEvent);}
  }
  function restoreEmpty(trigger){
    if(!beforeEmpty)return;
    if(setSelection(beforeEmpty)){
      syncEmptyActions();
      trigger.focus();
    }
  }
  undoEmpty.addEventListener('click',()=>restoreEmpty(startEmpty));
  summaryUndo.addEventListener('click',()=>restoreEmpty(summaryClear));
  function syncUndoRemoveLabel(){
    const last=removedStack[removedStack.length-1];
    const part=last?realById.get(last.id):null;
    summaryUndoRemove.textContent=part?'Recuperar '+part.model:'Recuperar pieza quitada';
  }
  function removeSummaryPart(type){
    const id=chosen[type];
    if(id===emptySlot)return;
    if(!setSelection({...chosen,[type]:emptySlot},null,false,true))return;
    trackEvent('part_removed',{part_type:type,part_id:id});
    removedStack.push({type,id});
    syncEmptyActions();
    syncUndoRemoveLabel();
    document.getElementById('real-summary-alternatives-'+type)?.focus();
  }
  summaryUndoRemove.addEventListener('click',()=>{
    const last=removedStack[removedStack.length-1];
    if(!last)return;
    const {type,id}=last;
    if(setSelection({...chosen,[type]:id},null,false,true)){
      removedStack.pop();
      syncEmptyActions();
      syncUndoRemoveLabel();
      document.getElementById('real-summary-remove-'+type)?.focus();
    }
  });
  function setSelection(next,fromCard=null,fromComparison=false,keepRemoved=false){
    presets?.cancelPending();
    if(!upgrade.allows(next))return false;
    for(const type of realSlotsFor(chosen,next))if(chosen[type]!==next[type])modifiedSelectionSlots.add(type);
    if(!hasSecondaryStorage(next)&&exampleFor(next))
      for(const type of Object.keys(categories))modifiedSelectionSlots.add(type);
    const focusedId=document.activeElement?.dataset?.realId;
    if(realSlotsFor(chosen,next).some(type=>chosen[type]!==next[type])){
      gamingView?.clearUndo();
      beforeEmpty=null;undoEmpty.hidden=true;summaryUndo.hidden=true;
      if(!keepRemoved){removedStack=[];summaryUndoRemove.hidden=true;}
      presets?.clearUndo();
      fileView?.clearUndo();
      previousSharedLoad=null;
      sharedUndo.hidden=true;sharedStatus.textContent='';
      savedBuilds.clearLoadUndo();
    }
    replacement.recordSwap(next,fromCard,fromComparison);
    beforePick=chosen;
    chosen=next;
    syncGameButton();
    budgetView.render(chosen);
    buildCopyLink.hidden=true;buildCopyStatus.textContent='';
    copyListText.hidden=true;copyListText.value='';copyListStatus.textContent='';
    checkCandidate=realCandidateChecker(chosen,{slot:replacement.getType()});
    upgrade.refresh();
    if(!upgrade.drafting)try{
      const stored={...chosen};
      if(pendingStoredSelection)for(const [slot,id] of Object.entries(pendingStoredSelection))
        if(typeof id==='string'&&!modifiedSelectionSlots.has(slot))stored[slot]=id;
      localStorage.setItem(realKey,JSON.stringify(stored));
    }catch{/* sigue funcionando sin persistencia */}
    if(filters.hasCompatibilityFilter()){
      filters.show();
      if(focusedId){
        const replacement=[...grid.querySelectorAll('button[data-real-id]')].find(button=>button.dataset.realId===focusedId);
        (replacement??search).focus({preventScroll:true});
      }
    }else showSelection();
    savedBuilds.drawDifference();
    shopping?.render();
    fileView?.refresh();
    if(fromCard&&chosen[fromCard]&&chosen[fromCard]!==emptySlot){
      const timing=firstPartSelectedTracked?{}:{seconds_since_load:Math.max(0,Math.round((Date.now()-analyticsStartedAt)/1000))};
      firstPartSelectedTracked=true;
      trackEvent('part_selected',{part_type:fromCard,part_id:chosen[fromCard],source:fromComparison?'comparison':'catalog',...timing});
    }
    return true;
  }
  const kpiBudgetBtn=$('#kpi-budget-btn'), kpiEnergyBtn=$('#kpi-energy-btn');
  const setKpi=(b,t,v,s)=>{if(!b)return;b.dataset.tone=t;b.querySelector('.real-kpi-value').textContent=v;b.querySelector('.real-kpi-sub').textContent=s;};
  const dcBackdrop=$('#dc-backdrop'), dcBar=$('#dc-modal-bar'), dcTitle=$('#dc-modal-title'), dcClose=$('#dc-modal-close');
  const realBuildPanel=$('.cart.real-build'), realWorkspace=$('#real-workspace'), presetsPanel=$('.real-builder-presets'), upgradePanel=$('#upgrade');
  let activeModal=null, modalReturn=null, syncBack=null;
  const homes=new WeakMap();
  const mountIn=(p)=>{if(!dcBackdrop||p.parentNode===dcBackdrop)return;const c=document.createComment('');p.before(c);homes.set(p,c);dcBackdrop.append(p);};
  const mountOut=(p)=>{const c=homes.get(p);if(c?.parentNode){c.replaceWith(p);homes.delete(p);}};
  // Los saltos internos quedan bajo la barra fija de la ventana.
  function syncModalScrollPadding(){
    if(activeModal&&dcBar&&!dcBar.hidden)activeModal.style.scrollPaddingTop=(dcBar.offsetHeight+8)+'px';
  }
  if(dcBar&&document.defaultView?.ResizeObserver)new document.defaultView.ResizeObserver(syncModalScrollPadding).observe(dcBar);
  function closeDcModal(restore=true){
    if(upgradePanel&&!upgradePanel.hidden){$('#upgrade-close')?.click();return;}
    if(activeModal){
      const p=activeModal;activeModal=null;
      p.classList.remove('dc-modal-open');delete p.dataset.dcTab;p.style.removeProperty('scroll-padding-top');
      if(p.tagName==='DETAILS')p.open=false;
      if(dcBar){dcBar.hidden=true;dcBackdrop?.after(dcBar);}
      mountOut(p);
      if(p===sharedPanel)forgetSharedLink();
    }
    if(dcBackdrop)dcBackdrop.hidden=true;
    document.body?.classList.remove('has-dc-modal');
    syncBack?.();
    if(restore&&modalReturn?.isConnected)modalReturn.focus?.({preventScroll:true});
    modalReturn=null;
  }
  function openDcModal(p,title,tab='',focusEl=null,detail=null){
    if(!p)return;
    const tr=activeModal?modalReturn:document.activeElement;
    if(activeModal&&activeModal!==p)closeDcModal(false);
    modalReturn=tr;mountIn(p);activeModal=p;
    if(p.tagName==='DETAILS')p.open=true;
    if(detail)detail.open=true;
    if(tab)p.dataset.dcTab=tab;else delete p.dataset.dcTab;
    if(dcTitle)dcTitle.textContent=title;
    if(dcBar){dcBar.hidden=false;p.tagName==='DETAILS'&&p.firstElementChild?p.firstElementChild.after(dcBar):p.prepend(dcBar);}
    p.classList.add('dc-modal-open');
    if(dcBackdrop)dcBackdrop.hidden=false;
    syncModalScrollPadding();
    p.scrollTop=0;
    document.body?.classList.add('has-dc-modal');
    syncBack?.();
    // Con el destino oculto, el foco va a «Cerrar».
    const target=focusEl??dcClose;
    target?.focus?.({preventScroll:true});
    if(target!==dcClose&&document.activeElement!==target)dcClose?.focus?.({preventScroll:true});
    else if(target!==dcClose)target.scrollIntoView?.({block:'nearest',inline:'nearest',behavior:'instant'});
  }
  const tabMeta={compat:['Compatibilidad y piezas'],clearances:['Espacio en caja','#real-clearances'],saved:['Mis montajes','#real-saved'],output:['Compartir','#real-output']};
  const openBuildTab=(tab,focusEl)=>{const [t,sel]=tabMeta[tab];$('#real-checks').toggleAttribute('data-exact',focusEl!==buildTitle);openDcModal(realBuildPanel,t,tab,focusEl,sel?$(sel):null);if(tab==='compat')buildSummary.showFit();};
  dcClose?.addEventListener('click',()=>closeDcModal());
  dcBackdrop?.addEventListener('click',e=>{if(e.target===dcBackdrop)closeDcModal();});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!e.target.closest?.('dialog[open]')&&(activeModal||(upgradePanel&&!upgradePanel.hidden))){e.preventDefault();closeDcModal();}});
  if(upgradePanel&&document.defaultView?.MutationObserver){
    new document.defaultView.MutationObserver(()=>{
      const open=!upgradePanel.hidden;
      if(open){if(activeModal)closeDcModal(false);mountIn(upgradePanel);}else mountOut(upgradePanel);
      dcBackdrop?.setAttribute('aria-labelledby',open?'upgrade-title':'dc-modal-title');
      if(dcBackdrop)dcBackdrop.hidden=!open&&!activeModal;
      document.body?.classList.toggle('has-dc-modal',open||Boolean(activeModal));
      syncBack?.();
      // Hasta estar en la ventana, el panel no se ve y no podía recibir el foco.
      if(open&&!upgradePanel.contains(document.activeElement))$('#upgrade-title').focus({preventScroll:true});
    }).observe(upgradePanel,{attributes:true,attributeFilter:['hidden']});
  }
  if(online)import('./modal-back.js?v=3.49').then(m=>{if(isActiveView())syncBack=m.createModalBack({box:dcBackdrop,isOpen:()=>!dcBackdrop.hidden,close:()=>closeDcModal()});}).catch(()=>{});
  function syncBudgetEnergyKpis({budget,power}={}){
    if(budget&&kpiBudgetBtn){
      const {subtotal,covered,missing,remaining,limit}=budget, over=remaining<0;
      setKpi(kpiBudgetBtn,over?'issue':'ok',limit===null?'Pon tu presupuesto':over?'Te pasas '+money(-remaining):
        !covered?'Límite '+money(limit):missing?money(subtotal)+' de '+money(limit):'Te quedan '+money(remaining),'');
    }
    if(kpiEnergyBtn){
      const low=power?.margin!==null&&power?.margin<0;
      const unpicked=chosen.cpu===emptySlot||chosen.gpu===emptySlot;
      setKpi(kpiEnergyBtn,!power?.game?(unpicked?'ok':'pending'):low?'issue':'ok',
        power?.game?'~'+power.game+' W':unpicked?'Faltan piezas':'Sin dato',
        low?'Faltan '+(-power.margin)+' W':'');
    }
  }
  const budgetView=setupBudget(realById,chosen,syncBudgetEnergyKpis);
  const partName=part=>part?part.brand+' '+part.model:'Sin elegir';
  const photoView=createPhotoView({online,partName,makeSlotIcon,getGrid:()=>grid});
  const {partPhotos,partPhoto,photoGallery,thumbZoomButton,summaryThumb,cardPhotoArea}=photoView;
  const priceView=createPriceView({online,partName,eur,getChosen:()=>chosen,onPricesExpired:()=>showPrices(),onPricesRefreshed:now=>{photoView.refreshDecayed(now);shopping?.render(now);presets?.showPrices(now);budgetView.refresh();showDeltas();sharedView?.refresh();guide?.refreshPrices();}});
  const {showBuildPrices,refreshPrices,schedulePriceRefresh,priceStateNode,priceAction,amazonAction}=priceView;
  const showLoadError=id=>{$(id).textContent='No se pudo cargar. Comprueba tu conexión y vuelve a abrirlo.';};
  let easyUpgrade=null;
  const openUpgrade=()=>easyUpgrade??=import('./upgrade-easy.js?v=3.49').then(m=>m.createEasyUpgrade({
    partName,eur,getChosen:()=>chosen,setSelection,makeSlotIcon,offerLink:priceView.offerLink,
    load:()=>Promise.all([loadGamingModule(),loadPublishedPrices(),ensureFullCatalog()]).then(([gaming])=>gaming)
  })).catch(error=>{easyUpgrade=null;showLoadError('#upgrade-ideas');throw error;});
  const upgrade=setupUpgrade(realById,budgetView,partName,()=>chosen,setSelection,makeSlotIcon,()=>gamingMod,loadGamingModule,()=>prefetchCatalog(),openUpgrade);
  let trialLoad=null, shopping=null, deltas=null;
  const showDeltas=(root=grid,slotFor=part=>targetSlotFor(part.type))=>deltas?.(root,chosen,slotFor);
  const showTrial=(...args)=>(trialLoad??=import('./change-trial.js?v=3.49').then(m=>m.setupChangeTrial(budgetView,partName))
    .catch(error=>{trialLoad=null;throw error;})).then(show=>show(...args));
  const openShopping=({focusSlot}={})=>{
    openDcModal($('#shopping-list'),'Lista de compra');
    import('./shopping-list-view.js?v=3.49').then(m=>{
      shopping??=m.createShoppingList({
        partName,eur,getChosen:()=>chosen,makeSlotIcon,offerLink:priceView.offerLink,amazonAction,priceAction,
        // Sin propagar: el clic fuera del buscador lo volvería a cerrar.
        loadType:ensureCatalogForType,applyBuild:next=>setSelection(next),
        chooseSlot:(slot,event)=>{
          event.stopPropagation();closeDcModal(false);
          quickSearch.openForSlot(slot,event,{backLabel:'Volver a la lista',back:()=>openShopping({focusSlot:slot})});
        }
      });
      shopping.render();
      if(focusSlot)$('#shopping-list [data-slot="'+focusSlot+'"] .shopping-actions button')?.focus();
    }).catch(()=>showLoadError('#shopping-content'));
  };
  // Fuera de la carga inicial: los ejemplos se ven al abrir su ventana.
  let presets=null, presetsLoad=null;
  const loadPresets=()=>presetsLoad??=import('./presets-view.js?v=3.49').then(m=>{
    if(!isActiveView())return;
    presets=m.createPresets({getChosen:()=>chosen,setSelection,allowsSelection:next=>upgrade.allows(next),ensureCatalogForType,isActiveView,partName,eur});
    if(activeModal===presetsPanel)presets.opened();
  }).catch(()=>{presetsLoad=null;if(isActiveView())$('#real-preset-status').textContent='No se pudieron cargar los ejemplos. Comprueba tu conexión.';});
  const openPresets=()=>{openDcModal(presetsPanel,'Montajes de ejemplo');if(presets)presets.opened();else loadPresets();};
  // Importe libre de la portada: propone un PC completo con las ofertas de hoy.
  let budgetStart=null;
  $('#start-amount').addEventListener('submit',e=>{
    e.preventDefault();
    openBudget($('#start-amount-value').value);
  });
  for(const link of document.querySelectorAll('.start-budgets a,#start-budget'))link.addEventListener('click',e=>{
    if(isPlainLinkActivation(e)){e.preventDefault();openBudget(link.href?link.textContent:'');}
  });
  function openBudget(amount){
    openDcModal($('#budget-start'),'PC por tu presupuesto');
    import('./budget-start-view.js?v=3.49').then(m=>{
      budgetStart??=m.createBudgetStart({partName,eur,makeSlotIcon,loadCatalog:()=>ensureFullCatalog(),usePc:next=>{
        const previous=chosen;
        if(!setSelection(next))return false;
        beforeEmpty=previous;syncEmptyActions();
        closeDcModal(false);
        $('#real-builder-parts-title').focus();
        return true;
      }});
      budgetStart.start(amount);
    }).catch(()=>showLoadError('#budget-start-result'));
  }
  // Elegir las ocho piezas de una en una, con tres opciones por paso.
  let guide=null;
  const guideResume=$('#guide-resume');
  const showGuide=()=>openDcModal($('#guided'),'Montar desde cero');
  const openGuide=()=>{showGuide();import('./guided-build.js?v=3.49').then(m=>(guide??=m.createGuidedBuild({
    partName,eur,partPhoto,makeSlotIcon,getChosen:()=>chosen,setSelection,loadCatalog:()=>ensureFullCatalog(),openShopping,openReview,
    open:showGuide,close:()=>closeDcModal(),
    seeAll:(slot,event,origin)=>{event.stopPropagation();closeDcModal(false);quickSearch.openForSlot(slot,event,origin);}
  })).start()).catch(()=>showLoadError('#guided-content'));};
  guideResume.addEventListener('click',openGuide);
  // Arreglo de conflictos: se carga con el primero.
  let fixer=null, beforePick=null;
  const showFix=broken=>online&&(broken||fixer)?(fixer??=import('./conflict-fix.js?v=3.49').then(m=>m.createConflictFix({
    partName,eur,getChosen:()=>chosen,getPrevious:()=>beforePick,setSelection,loadCatalog:()=>ensureFullCatalog(),review:openReview
  }))).then(fix=>fix.render()).catch(()=>{fixer=null;}):null;
  const openReview=()=>openBuildTab('compat',buildTitle);
  $('#shopping-open').hidden=!online;
  $('#shopping-open').addEventListener('click',openShopping);
  // Barra inferior con el total; en pantallas anchas no se ve.
  if(online)import('./total-bar.js?v=3.49').then(m=>m.setupTotalBar(openShopping,openReview,openGuide)).catch(()=>{});
  let showPlay=null, gamesView=null;
  const openGames=(model,resolution)=>{
    openDcModal($('#my-games'),'Juegos y FPS');
    Promise.all([import('./games-view.js?v=3.49'),loadGamingModule()]).then(([m,gaming])=>{
      gamesView??=m.createGames({gaming,findPc:()=>openGame('')});
      gamesView.show(model,resolution);
    }).catch(()=>showLoadError('#my-games-list'));
  };
  // Desde el buscador o un enlace: «Por juego y FPS» con ese juego elegido.
  async function openGame(title){
    setGamingMode('gpu');openBenchmarks(false);
    await ensureGamingReady('gpu');
    if(title)gamingView?.openTitle(title);
  }
  import('./play-view.js?v=3.49').then(m=>{
    if(!isActiveView())return;
    showPlay=m.createPlay(openGames);
    showPlay(realById.get(chosen.gpu),realById.get(chosen.cpu),exampleFor(chosen));
  }).catch(()=>{});
  const coverage=$('#real-coverage');
  function updateCoverage(){
    if(!isFullCatalogLoaded()){
      coverage.hidden=true;
      return;
    }
    coverage.textContent=realById.size+' fichas documentadas · '+realBrands.length+' marcas';
    coverage.hidden=false;
  }
  updateCoverage();
  const catalogParams=new URLSearchParams(location.search);
  const requestedPartId=catalogParams.get('pieza');
  let sharedPart=realById.get(requestedPartId);
  let pendingSharedPartId=requestedPartId&&!sharedPart&&!isFullCatalogLoaded()?requestedPartId:null;
  let userTouchedCatalogFilter=false;
  const compareCodes=catalogParams.getAll(realCompareParam);
  let sharedCompare=compareCodes.length===1?parseRealCompareCode(compareCodes[0]):null;
  const validCompareShape=code=>typeof code==='string'&&code.length<=360&&/^1(?:\.[^.]+){2,3}$/.test(code);
  let pendingSharedCompareCode=compareCodes.length===1&&!sharedCompare&&validCompareShape(compareCodes[0])&&!isFullCatalogLoaded()?compareCodes[0]:null;
  const sharedCodes=catalogParams.getAll(realBuildParam);
  const validCodeShape=code=>typeof code==='string'&&code.length<=512&&/^(?:1(?:\.[^.]+){8}|2(?:\.[^.]+){9})$/.test(code);
  function codeNeedsCatalog(code){
    if(!validCodeShape(code)||isFullCatalogLoaded())return false;
    const [version,...ids]=code.split('.');
    const slots=version==='2'?[...Object.keys(categories),secondaryStorageSlot]:Object.keys(categories);
    return ids.some((id,index)=>id!==emptySlot&&!realById.has(id)&&!isTypeLoaded(slotPartType(slots[index])));
  }
  const buildCopy=$('#real-build-copy'), buildCopyStatus=$('#real-build-copy-status'), buildCopyLink=$('#real-build-copy-link');
  // PC que llega por enlace: ventana propia (public/shared-build-view.js).
  const sharedPanel=$('#shared-pc');
  let sharedView=null;
  const sharedUndo=$('#real-shared-undo'), sharedStatus=$('#real-shared-load-status');
  let previousSharedLoad=null;
  function incomingBuildEntries(incoming,onlyChanges){
    return realSlotsFor(chosen,incoming).filter(type=>!onlyChanges||chosen[type]!==incoming[type]).map(type=>[type,slotLabels[type]]);
  }
  $('#real-output-share').hidden=buildCopy.hidden=!catalogBuildUrl(chosen,location.href);
  function updateRealAnchorOffset(target){
    const view=document.defaultView;
    if(view)target.style.setProperty('--real-anchor-dock-offset',Math.ceil(filters.resultsDockOffset(view))+'px');
  }
  const buildTitle=$('#real-build-title');
  function alignLinkedReview(){
    const view=document.defaultView;
    if(!view||location.hash!=='#real-build-title')return;
    updateRealAnchorOffset(buildTitle);
    view.requestAnimationFrame?.(()=>{
      if(location.hash!=='#real-build-title')return;
      updateRealAnchorOffset(buildTitle);
      const title=buildTitle.getBoundingClientRect();
      const dock=$('.real-entry-links').getBoundingClientRect();
      // Respect the native fragment and focus; adjust only a covered title.
      if(title.bottom>0&&title.top<dock.bottom&&dock.bottom<view.innerHeight){
        buildTitle.scrollIntoView({block:'start',behavior:'instant'});
      }
    });
  }
  for(const link of document.querySelectorAll('a[href="#real-build-title"]')){
    link.addEventListener('click',e=>{prefetchCatalog();if(!isPlainLinkActivation(e))return;e.preventDefault();setReviewReturn(link===builderReviewLink?link:null);openBuildTab('compat',buildTitle);});
  }
  for(const link of document.querySelectorAll('a[href="#real-presets-title"]')){
    link.addEventListener('click',e=>{if(!isPlainLinkActivation(e))return;e.preventDefault();openPresets();});
  }
  function openShared(){
    openDcModal(sharedPanel,'PC compartido');
    import('./shared-build-view.js?v=3.49').then(m=>{
      if(!isActiveView())return;
      sharedView=m.createSharedBuild({
        code:sharedCodes.length===1?sharedCodes[0]:'',partName,eur,makeSlotIcon,partPhoto,getChosen:()=>chosen,
        loadCatalog:()=>ensureFullCatalog(),canKeep:()=>savedBuilds.canKeep(chosen),close:()=>closeDcModal(),
        usePc:async (next,own)=>{
          const kept=own&&await savedBuilds.keep(chosen);
          useIncoming(next,'Ya es tu PC.'+(kept?' El de antes está en «Mis montajes».':''));
        }
      });
    }).catch(()=>showLoadError('#shared-pc-content'));
  }
  // Lo que llega por enlace pasa a ser tu PC, con el de antes a un clic.
  function useIncoming(next,message){
    const before=chosen;
    if(!setSelection(next))return;
    closeDcModal(false);
    previousSharedLoad=before;
    sharedUndo.hidden=false;
    sharedStatus.textContent=message;
    const title=$('#real-builder-parts-title');
    title.scrollIntoView?.({block:'start',behavior:'instant'});
    title.focus({preventScroll:true});
  }
  // «Añadir a mi montaje» de una ficha.
  function addPart(id){
    sharedStatus.textContent='Añadiendo la pieza…';
    ensureFullCatalog().then(()=>{
      const part=realById.get(id);
      if(part&&!part.browseOnly)useIncoming({...chosen,[part.type]:id},partName(part)+' ya está en tu PC.');
      else sharedStatus.textContent='';
    }).catch(()=>showLoadError('#real-shared-load-status'));
  }
  // Cerrada la ventana, recargar no la vuelve a abrir.
  function forgetSharedLink(){
    try{
      const url=new URL(location.href);
      url.searchParams.delete(realBuildParam);
      if(url.hash==='#real-build-title')url.hash='';
      history.replaceState(history.state,'',url);
    }catch{/* se puede cerrar sin modificar la URL */}
  }
  sharedUndo.addEventListener('click',()=>{
    if(!previousSharedLoad)return;
    if(!setSelection(previousSharedLoad))return;
    sharedStatus.textContent='Montaje anterior recuperado.';
    $('#real-builder-parts-title').focus();
  });
  const trackExport=(format,build=chosen)=>trackEvent('build_exported',{format,pieces_count:Object.values(build).filter(id=>id!==emptySlot).length});
  const copyRealBuild=(selection,status=buildCopyStatus,field=buildCopyLink)=>
    loadOutput().then(output=>output.copyLink(selection,status,field)).catch(()=>{status.textContent='No se pudo cargar. Vuelve a intentarlo.';});
  buildCopy.addEventListener('click',()=>copyRealBuild(chosen));

  let sharing=null;
  if(online)import('./share-view.js?v=3.49').then(m=>{if(isActiveView())sharing=m.createShare({getChosen:()=>chosen,partName});}).catch(()=>{});
  const realSavedPanel=$('#real-saved');
  const realOutputPanel=$('#real-output');
  const savedFileJump=$('#real-saved-file-jump'), savedFileReturn=$('#real-file-saved-return');
  for(const [link,tab] of [[$('#cover-tool-saved'),'saved'],[$('#real-saved-jump'),'saved'],[$('#real-output-jump'),'output']]){
    link.addEventListener('click',async e=>{prefetchCatalog();if(!isPlainLinkActivation(e))return;e.preventDefault();if(tab==='output'){if(sharing?.direct()&&await sharing.share())return;savedFileReturn.hidden=true;}openBuildTab(tab);});
  }
  savedFileJump.addEventListener('click',e=>{prefetchCatalog();if(!isPlainLinkActivation(e))return;e.preventDefault();savedFileReturn.hidden=false;$('#real-output-more').open=true;openBuildTab('output',$('#real-file-choose'));});
  savedFileReturn.addEventListener('click',e=>{prefetchCatalog();if(!isPlainLinkActivation(e))return;e.preventDefault();savedFileReturn.hidden=true;openBuildTab('saved',savedFileJump);});
  for(const link of document.querySelectorAll('.real-saved-return:not(#real-file-saved-return),#real-review-return')){
    link.addEventListener('click',e=>{if(!isPlainLinkActivation(e)||!activeModal)return;e.preventDefault();closeDcModal();});
  }
  const savedBuilds=createSavedBuilds({
    getChosen:()=>chosen,setSelection,partName,officialLink,codeNeedsCatalog,budgetView,
    updateRealAnchorOffset,incomingBuildEntries,copyRealBuild,ensureFullCatalog:()=>ensureFullCatalog()
  });
  function markFilterTouched(){
    userTouchedCatalogFilter=true;
    pendingSharedPartId=null;
  }
  const slotId=type=>type===secondaryStorageSlot?(hasSecondaryStorage(chosen)?'real-ssd2-change':'real-ssd2-add'):'real-slot-'+type;
  const replacement=createReplacement({
    search,category,advanced:filters.advanced,getChosen:()=>chosen,setSelection,getPage:filters.getPage,slotId,partName,getComparisonView:()=>comparisonView,
    isPlainLinkActivation,readCatalogDraft:filters.readDraft,applyCatalogDraft:filters.applyDraft,
    startAlternativeFilters:filters.startAlternative,clearFilterValues:filters.clearValues,markFilterTouched,
    refreshCandidateChecker,prefetchCatalog:type=>prefetchCatalog(type),showParts:filters.show,resetPage:filters.reset,
    focusCatalogPage:filters.focusPage,focusCatalogSearch:filters.focusSearch,setCatalogOpen,closeDcModal,openBuildTab
  });
  for(const [type,label] of Object.entries(categories)){
    const option=node('option',label);
    option.value=type;
    category.append(option);
  }
  if(sharedPart){
    search.value=sharedPart.reference;category.value=sharedPart.type;filters.setBrand(sharedPart.brand);
  }
  const comparisonView=createComparisonView({
    grid,search,category,getChosen:()=>chosen,getCheckCandidate:()=>checkCandidate,getReplacementType:replacement.getType,
    getLastSwap:replacement.getLastSwap,getSharedCompare:()=>sharedCompare,setSelection,undoReplacement:replacement.undo,targetSlotFor,partName,officialLink,
    makeSlotIcon,partPhotos,thumbZoomButton,photoGallery,showReplacementCompare:replacement.showCompare,setCatalogOpen,clearanceEntries
  });
  const buildSlots=$('#real-build-slots');
  const buildSummary=createBuildSummary({
    buildSlots,getChosen:()=>chosen,getReplacementType:replacement.getType,getPage:filters.getPage,setSelection,slotId,partName,
    browseAlternatives:replacement.browse,removeSummaryPart,openQuickSearch:(type,event)=>quickSearch.openForSlot(type,event),getSlotFilter:()=>quickSearch.getSlotFilter(),
    setReviewReturn,openBuildTab,setKpi,officialLink,summaryThumb,priceStateNode,priceAction,amazonAction
  });
  const restoring=()=>Boolean(pendingStoredSelection&&!catalogLoadError);
  function showSelection(){
    // Hasta tener las piezas guardadas, lo que hay es el ejemplo de la portada.
    $('#real-builder').toggleAttribute('data-restoring',restoring());
    filters.showFitActions();
    comparisonView.show();
    buildSummary.showClearances();
    const activePreset=exampleFor(chosen)?.name;
    presets?.markActive();
    const filled=Object.keys(categories).filter(type=>chosen[type]!==emptySlot).length;
    const extraStorage=hasSecondaryStorage(chosen)?' (+ 2.ª unidad)':'';
    syncEmptyActions(filled);
    const upgrading=ownSlots(chosen).size>0;
    guideResume.hidden=!online||filled===8||upgrading;
    const total=Object.keys(categories).length;
    const example=Boolean(!restoring()&&filled===total&&activePreset);
    builderIdentity.toggleAttribute('data-example',example);
    const identity=restoring()?'Cargando tu PC…':example?'Ejemplo: '+activePreset:upgrading?'Tu PC con la mejora':'Mi montaje'+(filled<total?' · '+filled+' de '+total+' piezas':'')+extraStorage;
    if(builderIdentity.textContent!==identity)builderIdentity.textContent=identity;
    // Con un montaje propio la portada se recoge; index.html lee la marca antes de pintar.
    const own=Boolean(filled&&!example);
    $('#builder-cover').classList.toggle('compact',own);
    try{localStorage.setItem('piezaclave-cover',own?'compact':'');}catch{/* solo evita un salto visual */}
    presets?.refreshPreview();
    savedBuilds.markCurrent();
    const current=realChecks(chosen,{includeIssueDetails:true,includeWarningDetails:true});
    replacement.show(current);
    buildSummary.showBuildSlots(current.issueDetails,current.warningDetails);
    for(const button of grid.querySelectorAll('button[data-real-id]')){
      const part=realById.get(button.dataset.realId), slot=targetSlotFor(part.type), active=chosen[slot]===part.id;
      button.setAttribute('aria-pressed',String(active));
      button.textContent=active?'Elegida':'Elegir';
      button.setAttribute('aria-label',(active?'Elegida: ':'Elegir ')+partName(part)+(active?' (en tu montaje)':' para el montaje real'));
      const {issues:added,warnings:pending}=checkCandidate(part.id);
      const card=button.closest('.real-card');
      const badge=card.querySelector('.real-candidate-badge');
      const trial=card.querySelector('.trial-open');
      trial.hidden=active;
      const change=!active&&current.issues.length?previewPartChange(chosen,part.id,current,{slot}):null;
      const fixes=change&&!change.introduced.length?change.resolved.length:0;
      const note=card.querySelector('.trial-note');
      note.hidden=!fixes;
      note.textContent=!fixes?'':current.issues.length===1?'Resuelve el conflicto':
        'Resuelve '+fixes+' de '+current.issues.length+' conflictos';
      const replacing=replacement.getType()===slot;
      badge.hidden=!active&&!replacing;
      badge.dataset.level=active?'current':added.length?'issue':pending.length?'pending':'ok';
      badge.textContent=active?(replacing?'Pieza actual':'En tu montaje'):added.length?'Introduce un conflicto':pending.length?'Quedan datos por comprobar':'Sin conflictos nuevos detectados';
      const hint=document.getElementById('real-hint-'+part.id);
      hint.textContent=[added.length?(active?'En el montaje: ':'Si la eliges: ')+added.join(' '):'',pending.length?'Por comprobar: '+pending.join(' '):''].filter(Boolean).join(' ');
    }
    showBuildPrices();
    showDeltas();
    showPlay?.(realById.get(chosen.gpu),realById.get(chosen.cpu),exampleFor(chosen));
    buildSummary.showReview(current);
    showFix(current.issues.length);
  }
  const catalogCards=createCatalogCards({
    online,partName,officialLink,cardPhotoArea,priceAction,amazonAction,priceStateNode,comparisonView,
    getChosen:()=>chosen,setSelection,targetSlotFor,upgrade,showTrial,showSelection
  });
  let catalogLoadError=false;
  function hydratePendingState(){
    if(pendingStoredSelection&&selectionMissingChunks(pendingStoredSelection).length===0){
      presets?.cancelPending();
      const restored=normalizeRealSelection(pendingStoredSelection);
      const next={...chosen};
      for(const type of Object.keys(categories))if(!modifiedSelectionSlots.has(type))next[type]=restored[type];
      if(!modifiedSelectionSlots.has(secondaryStorageSlot)){
        if(hasSecondaryStorage(restored))next[secondaryStorageSlot]=restored[secondaryStorageSlot];
        else delete next[secondaryStorageSlot];
      }
      chosen=normalizeRealSelection(next);
      pendingStoredSelection=null;
      modifiedSelectionSlots.clear();
      try{localStorage.setItem(realKey,JSON.stringify(chosen));}catch{/* sigue funcionando sin persistencia */}
    }
    budgetView.hydrate?.(isFullCatalogLoaded());
    if(isFullCatalogLoaded()){
      savedBuilds.hydrate();
      if(pendingSharedPartId){
        sharedPart=realById.get(pendingSharedPartId);
        pendingSharedPartId=null;
        if(sharedPart&&!userTouchedCatalogFilter){
          search.value=sharedPart.reference;category.value=sharedPart.type;filters.setBrand(sharedPart.brand);
        }
      }
      if(pendingSharedCompareCode){
        sharedCompare=parseRealCompareCode(pendingSharedCompareCode);
        pendingSharedCompareCode=null;
        if(sharedCompare&&comparisonView.isEmpty()){
          comparisonView.openWith(sharedCompare);
          if(!sharedPart&&!userTouchedCatalogFilter)category.value=realById.get(sharedCompare[0]).type;
          comparisonView.show(true);
          if(location.hash==='#real-comparison')comparisonView.setOpen(true);
        }else if(sharedCompare){
          comparisonView.setStatus('Este enlace de comparación no se ha abierto porque ya hay fichas en la comparación. Vacía la comparación y vuelve a abrir el enlace.');
        }else if(!sharedCompare){
          comparisonView.setStatus('No se ha podido abrir este enlace de comparación. Puedes elegir nuevas fichas.');
        }
      }
    }
  }
  function onCatalogHydrated(){
    filters.syncBrands();
    updateCoverage();
    hydratePendingState();
    refreshCandidateChecker();
    const focused=document.activeElement;
    budgetView.render(chosen);
    // Conserva abierto «Más opciones».
    const open=[...grid.querySelectorAll('.real-card-more[open]')].map(el=>el.closest('.real-card').dataset.partId);
    filters.show();
    for(const id of open)grid.querySelector('[data-part-id="'+id+'"] .real-card-more')?.toggleAttribute('open',true);
    if(focused&&!focused.isConnected)cardFocus.restore();
    upgrade.refresh();
    savedBuilds.drawDifference();
    shopping?.render();
    if(comparisonView.isOpen())comparisonView.show();
    // Aparte: no congela el móvil.
    setTimeout(()=>{if(isActiveView())quickSearch.refreshIfOpen();});
    sharedView?.refresh();
  }
  function hydrateVisiblePhotos(){
    import('./photo-covers.js?v=3.49').then(m=>m.hydratePhotos({grid,summary:$('#real-summary'),realById,cardPhotoArea,summaryThumb})).catch(()=>{});
    if(comparisonView.isOpen())comparisonView.show();
    quickSearch.refreshIfOpen();
    sharedView?.refresh();
  }
  function ensureCatalogForType(type){
    const partType=type?slotPartType(type):'';
    if(isTypeLoaded(partType)&&isImagesLoaded(partType))return Promise.resolve();
    let lastSize=realById.size, lastImages=isImagesLoaded(partType), lastFull=isFullCatalogLoaded();
    catalogLoadError=false;
    const notify=()=>{
      if(!isActiveView())return;
      const size=realById.size, images=isImagesLoaded(partType), full=isFullCatalogLoaded();
      if(size===lastSize&&images===lastImages&&full===lastFull)return;
      const onlyImages=size===lastSize&&full===lastFull&&images!==lastImages;
      lastSize=size;lastImages=images;lastFull=full;
      if(onlyImages)hydrateVisiblePhotos();
      else onCatalogHydrated();
    };
    // Las fotos son prescindibles: su fallo no bloquea la hidratación de datos.
    loadCatalogForType(partType,{withImages:true}).catch(()=>{}).then(notify);
    const data=loadCatalogForType(partType,{withImages:false});
    return data.then(notify,error=>{
      if(!isActiveView())throw error;
      catalogLoadError=true;
      // Hidratación parcial: lo ya cargado puede resolver huecos concretos.
      onCatalogHydrated();
      filters.show();
      quickSearch.refreshIfOpen();
      throw error;
    });
  }
  const ensureFullCatalog=()=>ensureCatalogForType('');
  const prefetchCatalog=(type='')=>{ensureCatalogForType(type).catch(()=>{});};
  const realLayout=$('#real-layout'), catalogToggle=$('#real-catalog-toggle'), catalogToggleLabel=$('#real-catalog-toggle-label'), catalogQuick=$('#real-catalog-quick');
  const isCatalogOpen=()=>Boolean(realLayout&&!realLayout.classList.contains('is-catalog-collapsed'));
  function setCatalogOpen(open,{scroll=false}={}){
    if(!realLayout)return;
    const next=Boolean(open);
    realLayout.classList.toggle('is-catalog-collapsed',!next);
    realWorkspace?.classList.toggle('is-catalog-collapsed',!next);
    catalogToggle?.setAttribute('aria-expanded',String(next));
    if(catalogToggleLabel)catalogToggleLabel.textContent=next?'Ocultar catálogo':'Mostrar catálogo';
    if(catalogQuick)catalogQuick.hidden=next;
    if(next)prefetchCatalog(category.value);
    if(next&&scroll)$('#catalogo-real')?.scrollIntoView?.({behavior:'smooth',block:'start'});
  }
  catalogToggle?.addEventListener('click',()=>setCatalogOpen(!isCatalogOpen()));
  for(const btn of document.querySelectorAll('.real-quick-cat[data-open-cat]')){
    btn.addEventListener('click',()=>{
      const cat=btn.dataset.openCat||'';
      replacement.clearFilters();
      markFilterTouched();
      category.value=cat;
      setCatalogOpen(true,{scroll:true});
      filters.reset();
    });
  }
  $('#kpi-clearance-btn')?.addEventListener('click',()=>openBuildTab('clearances'));
  $('#kpi-budget-btn')?.addEventListener('click',()=>openDcModal($('#personal-budget'),'Mi presupuesto','', $('#personal-limit')));
  $('#kpi-energy-btn')?.addEventListener('click',()=>openDcModal($('#energy'),'Consumo eléctrico'));
  function clearSharedPartParam(){
    if(!sharedPart)return;
    const url=new URL(location.href);
    if(!url.searchParams.has('pieza'))return;
    url.searchParams.delete('pieza');
    try{history.replaceState(history.state,'',url);}catch{/* vista disponible sin modificar el enlace */}
  }
  realSavedPanel.addEventListener('toggle',()=>{if(realSavedPanel.open){prefetchCatalog();loadOutput().catch(()=>{});}});
  realOutputPanel.addEventListener('toggle',()=>{if(realOutputPanel.open){prefetchCatalog();loadOutput().catch(()=>{});}});
  $('#real-summary-panel').addEventListener('toggle',()=>{if($('#real-summary-panel').open)prefetchCatalog();});
  // Copiar, imprimir y descargar viven en output-actions.js. Safari solo deja copiar
  // justo tras pulsar: el módulo se pide al abrir el panel.
  let outputLoad=null;
  const loadOutput=()=>outputLoad??=import('./output-actions.js?v=3.49').then(m=>m.createOutputActions({
    getChosen:()=>chosen,trackExport,status:copyListStatus,field:copyListText
  })).catch(error=>{outputLoad=null;throw error;});
  for(const [id,action,status='#real-list-copy-status'] of [['#real-list-copy','copyList'],['#real-markdown-copy','copyMarkdown'],['#real-print','print'],['#real-download','downloadText'],['#real-file-download','downloadFile','#real-file-status']])
    $(id).addEventListener('click',()=>loadOutput().then(output=>output[action]()).catch(()=>showLoadError(status)));
  const quickSearch=createQuickSearch({
    online,partName,partPhoto,priceStateNode,getChosen:()=>chosen,setSelection,
    getReplacementType:replacement.getType,getCatalogLoadError:()=>catalogLoadError,
    targetSlotFor,slotId,getBuildSlots:()=>buildSlots,prefetchCatalog,browseAlternatives:replacement.browse,
    clearCatalogFilters:replacement.clearFilters,resetPage:filters.reset,focusCatalogSearch:filters.focusSearch,search,category,
    markFilterTouched,openShopping,showDeltas,
    afterPick:()=>{
      // Si no encaja, a su arreglo en lugar de a la siguiente pieza.
      const broken=online&&realChecks(chosen).issues.length;
      if(broken)showFix(1).then(()=>$('#build-fix').focus());
      return broken;
    },
    onShortcut:({kind,amount,game})=>kind==='budget'?openBudget(String(amount||'')):kind==='game'?openGame(game):openPresets()
  });
  const loadFileView=()=>import('./build-file-view.js?v=3.49');
  // Abrir un archivo de montaje: se carga al elegirlo.
  let fileView=null;
  const fileInput=$('#real-file-input');
  $('#real-file-choose').addEventListener('click',()=>fileInput.click());
  fileInput.addEventListener('change',()=>{
    const file=fileInput.files[0];fileInput.value='';
    if(file)loadFileView().then(m=>{
      fileView??=m.createBuildFile({getChosen:()=>chosen,setSelection,partName,incomingBuildEntries,ensureFullCatalog});
      return fileView.open(file);
    }).catch(()=>showLoadError('#real-file-status'));
  });
  loadPresets();
  if(sharedCompare){
    comparisonView.openWith(sharedCompare);
    if(!sharedPart&&!pendingSharedPartId)category.value=realById.get(sharedCompare[0]).type;
  }
  filters.show();
  if(sharedCompare){
    comparisonView.show(true);
    if(location.hash==='#real-comparison')comparisonView.setOpen(true);
  }else if(compareCodes.length&&!pendingSharedCompareCode){
    comparisonView.setStatus('No se ha podido abrir este enlace de comparación. Puedes elegir nuevas fichas.');
  }
  let showPrices=()=>{};
  schedulePriceRefresh();
  if(online){
    // Lo guardado al empezar: otra pestaña puede cambiarlo mientras llega el módulo.
    const savedKey='piezaclave-real-builds-v1', stored={};
    try{for(const key of [realKey,savedKey])stored[key]=localStorage.getItem(key);}catch{/* sin almacenamiento */}
    import('./tab-sync.js?v=3.49').then(m=>{if(isActiveView())m.syncTabs({stored,buildKey:realKey,savedKey,getChosen:()=>chosen,setSelection,savedBuilds,isBusy:()=>pendingStoredSelection||upgrade.drafting||savedBuilds.hasPending()});}).catch(()=>{});
    const onPage=()=>isActiveView()&&doc.defaultView&&$('#real-price-offers')?.isConnected;
    import('./price-delta.js?v=3.49').then(m=>{deltas=m.showPriceDeltas;if(onPage())showDeltas();}).catch(()=>{});
    // Tras un corte se vuelve a pedir: al recuperar la conexión y cada vez más espaciado.
    let wait=4000, retry=0;
    showPrices=()=>{clearTimeout(retry);loadPublishedPrices().then(()=>{
      doc.defaultView?.removeEventListener('online',showPrices);
      if(onPage()){
        // Repintar cambia los botones: quien tuviera el foco en uno lo conserva.
        const focused=document.activeElement;
        refreshPrices();if(!grid.contains(focused))filters.show();quickSearch.refreshIfOpen();
        if(focused&&!focused.isConnected)cardFocus.restore();
      }
    },()=>{if(onPage()){showBuildPrices();filters.refreshPriceError();retry=setTimeout(showPrices,wait);wait*=2;}});};
    doc.defaultView?.addEventListener('online',showPrices);
    showPrices();
  }
  alignLinkedReview();
  document.defaultView?.addEventListener('hashchange',alignLinkedReview);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden){refreshPrices();showPrices();}});
  const catalogHashes=new Set(['#catalogo-real','#real-comparison','#real-build-title','#real-saved-title','#real-output-title','#real-search','#real-summary-title']);
  const openCatalogHashes=new Set(['#catalogo-real','#real-comparison','#real-search']);
  if(sharedPart||pendingSharedPartId||sharedCompare||pendingSharedCompareCode||openCatalogHashes.has(location.hash)){
    setCatalogOpen(true);
  }
  createCatalogReturn({
    grid,category,filters,replacement,isOpen:isCatalogOpen,setOpen:setCatalogOpen,markFilterTouched,
    load:(type,searching)=>Promise.all([ensureCatalogForType(type),loadPublishedPrices().catch(()=>{}),searching&&filters.loadHelp()])
  })();
  // Los enlaces directos a cada ventana la abren al cargar y al cambiar de ancla.
  const hashModals={'#real-build-title':()=>openBuildTab('compat',buildTitle),'#real-saved-title':()=>openBuildTab('saved'),'#real-output-title':()=>openBuildTab('output'),'#real-presets-title':()=>openPresets(),'#energy':()=>openDcModal($('#energy'),'Consumo eléctrico'),'#personal-budget':()=>openDcModal($('#personal-budget'),'Mi presupuesto')};
  if(sharedCodes.length)openShared();
  else hashModals[location.hash]?.();
  // Desde la calculadora de cuello de botella se llega preguntando por dos piezas.
  if(catalogParams.has('mejorar')){
    upgrade.ask({goal:catalogParams.get('mejorar'),cpu:catalogParams.get('mi-cpu'),gpu:catalogParams.get('mi-gpu')});
    history.replaceState(null,'',location.pathname+location.hash);
  }
  if(pendingStoredSelection||savedBuilds.hasPending()||budgetView.hasPendingStored||pendingSharedPartId||pendingSharedCompareCode||catalogHashes.has(location.hash)){
    prefetchCatalog();
  }
  document.defaultView?.addEventListener('hashchange',()=>{
    hashModals[location.hash]?.();
    if(openCatalogHashes.has(location.hash))setCatalogOpen(true);
    if(catalogHashes.has(location.hash))prefetchCatalog();
  });
  for(const link of document.querySelectorAll('a[href="#catalogo-real"],a[href="/#catalogo-real"],a[href="#real-saved-title"],a[href="#real-output-title"],a[href="#real-summary-title"]')){
    link.addEventListener('click',()=>{
      if(link.getAttribute('href')?.endsWith('#catalogo-real'))setCatalogOpen(true);
      prefetchCatalog();
    });
  }
  if(typeof document.defaultView?.IntersectionObserver==='function'){
    const observeResults=()=>{
      const observer=new document.defaultView.IntersectionObserver(entries=>{
        if(!entries.some(entry=>entry.isIntersecting))return;
        observer.disconnect();
        prefetchCatalog();
      },{rootMargin:'0px'});
      observer.observe($('#real-results'));
    };
    // Tras load: antes de asentar fuente e imágenes el catálogo puede parecer
    // visible aunque quede bajo el pliegue.
    if(document.readyState==='complete')observeResults();
    else document.defaultView.addEventListener('load',observeResults,{once:true});
  }
  const gamingPanel=$('#gaming'), gameApply=$('#game-apply');
  let gamingView=null, gamingViewLoad=null;
  let gamingMode='gpu', gamingInitialGpuOpen=true, gamingReadySeq=0;
  function syncGameButton(){
    gamingView?.onSelectionChanged();
  }
  const loadGamingView=()=>gamingViewLoad??=import('./gaming-view.js?v=3.49').then(m=>{
    gamingView=m.createGamingView({
      realById,categories,getChosen:()=>chosen,setSelection,partName,node,extLink,eur,
      onGamingApplied:data=>trackEvent('gaming_build_applied',data),
      onBenchmarkCsvExported:data=>trackEvent('benchmark_csv_exported',data),
      setMode:mode=>setGamingMode(mode),
      initialParams:catalogParams,
      $,$$:selector=>[...document.querySelectorAll(selector)],
      getGamingMod:()=>gamingMod,getCpuGamingMod:()=>cpuGamingMod
    });
  }).catch(error=>{gamingViewLoad=null;throw error;});
  async function ensureGamingReady(mode=gamingMode){
    const wantCpu=mode==='cpu';
    const seq=++gamingReadySeq;
    const needLoading=!gamingView||(wantCpu?(!cpuGamingMod||!gamingMod):!gamingMod);
    if(needLoading){
      $('#game-answer').textContent='Cargando comparativas de rendimiento...';
      gameApply.disabled=true;
    }
    try{
      await Promise.all([loadGamingView(),wantCpu?loadCpuGamingModule():loadGamingModule(),loadPublishedPrices().catch(()=>{})]);
    }catch{
      if(isActiveView()&&seq===gamingReadySeq&&gamingMode===mode){
        $('#game-answer').textContent='No se pudieron cargar las comparativas. Comprueba tu conexión y vuelve a intentarlo.';
      }
      return;
    }
    if(!isActiveView()||seq!==gamingReadySeq||gamingMode!==mode)return;
    showGamingMode(mode);
  }
  function showGamingMode(mode){
    const count=(mode==='cpu'?cpuGamingMod.cpuCatalog:mode==='card'?gamingMod.gpuModels():gamingMod.games).length;
    $('#game-count').textContent=count+(mode==='card'?' gráficas':mode==='gpu'&&gamingInitialGpuOpen?' pruebas de juego':' juegos');
    gamingView.show(mode);
  }
  function setGamingMode(next){
    const mode=typeof next==='boolean'?(next?'cpu':'gpu'):next;
    gamingMode=mode;
    gamingInitialGpuOpen=false;
    for(const name of ['cpu','card','gpu']){
      $('#'+name+'-controls').hidden=name!==mode;
      $('#'+name+'-mode').setAttribute('aria-pressed',String(name===mode));
    }
    const isGpu=mode==='gpu';
    $('#game-ranking').open=!isGpu;
    $('#game-comparison').hidden=$('#game-quick').hidden=!isGpu;
    $('#game-quick-back').hidden=isGpu;
    if(gamingView&&gamingMod&&(mode!=='cpu'||cpuGamingMod)){
      showGamingMode(mode);
    }else if(gamingPanel?.open){
      ensureGamingReady(mode);
    }
  }
  for(const mode of ['gpu','card','cpu'])$('#'+mode+'-mode').addEventListener('click',()=>setGamingMode(mode));
  // Los enlaces de fuera llegan con #gaming y, para procesadores, ?benchmarks=cpu.
  // El parámetro sin hash también abre el panel; con otro hash manda ese ancla.
  let benchmarksOpenTracked=false;
  function trackBenchmarksOpened(){
    if(benchmarksOpenTracked)return;
    benchmarksOpenTracked=true;
    trackEvent('benchmarks_opened',{source:gamingMode});
  }
  function openBenchmarks(scroll){
    if(!gamingPanel)return;
    if(!gamingPanel.open)trackBenchmarksOpened();
    gamingPanel.open=true;
    openDcModal(gamingPanel,'Generar PC por juego y FPS');
    if(scroll)gamingPanel.scrollIntoView?.({block:'start',behavior:'instant'});
    ensureGamingReady(gamingMode);
  }
  gamingPanel?.addEventListener('toggle',()=>{
    if(gamingPanel.open){trackBenchmarksOpened();ensureGamingReady(gamingMode);}
    else benchmarksOpenTracked=false;
  });
  const linkedBenchmarks=catalogParams.get('benchmarks');
  const linkedMode=['cpu','gpu','card'].includes(linkedBenchmarks)?linkedBenchmarks:null;
  if(location.hash==='#gaming'||location.hash==='#gaming-cpu'||(linkedMode&&!location.hash)){
    const targetMode=location.hash==='#gaming-cpu'?'cpu':linkedMode;
    if(targetMode&&gamingMode!==targetMode){setGamingMode(targetMode);$('#game-advanced').open=true;}
    openBenchmarks(true);
    // Reajusta tras el primer pintado por si la maqueta se mueve al cargar;
    // si el usuario ya navegó a otra ancla, no se le arrastra de vuelta.
    document.defaultView?.requestAnimationFrame?.(()=>{
      if(location.hash==='#gaming'||location.hash==='#gaming-cpu'||!location.hash)openBenchmarks(true);
    });
  }
  document.defaultView?.addEventListener('hashchange',()=>{
    if(location.hash==='#gaming')openBenchmarks(false);
    else if(location.hash==='#gaming-cpu'){
      if(gamingMode!=='cpu')setGamingMode('cpu');
      $('#game-advanced').open=true;
      openBenchmarks(false);
    }
  });
  // Con el hash ya en #gaming y el panel cerrado a mano, pulsar el enlace
  // no dispara hashchange: hay que abrirlo en el propio clic.
  for(const link of document.querySelectorAll('a[href="#gaming"],a[href="/#gaming"]')){
    link.addEventListener('click',()=>openBenchmarks(false));
  }
  // Enlaces del buscador y de las fichas estáticas a una ventana con su dato.
  for(const [param,open] of [['anadir',addPart],['presupuesto',openBudget],['juego',openGame],['juegos',openGames]]){
    const value=catalogParams.get(param);
    if(value===null||sharedCodes.length)continue;
    const url=new URL(location.href);
    url.searchParams.delete(param);
    try{history.replaceState(history.state,'',url);}catch{/* solo evita repetirla al recargar */}
    open(value);
    break;
  }
  $('#cover-tool-fps')?.addEventListener('click',()=>openBenchmarks(true));
}
setupRealCatalog();
document.documentElement.dataset.appReady='true';

