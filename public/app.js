import {setupBudget,money} from './budget-view.js?v=3.49';
import {summarizeBuildPrices,loadPublishedPrices} from './price-view.js?v=3.49';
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
import {createBuildSummary,clearanceEntries,makeSlotIcon,reviewCountLabel} from './build-summary-view.js?v=3.49';
import {coverExample,exampleFor} from './example-builds.js?v=3.49';
import {createReplacement} from './replacement-view.js?v=3.49';
import {createCatalogFilters} from './catalog-filters-view.js?v=3.49';
import {trackCardFocus} from './card-focus.js?v=3.49';
const analyticsStartedAt=Date.now();
let firstPartSelectedTracked=false;

import {
  previewPartChange,emptySlot,realSlotsFor,hasSecondaryStorage,normalizeRealSelection,realChecks,
  realShoppingList,realMarkdownList,realById,realBrands,realCandidateChecker,
  catalogBuildUrl,realBuildParam,parseRealBuildCode,serializeRealBuildCode,parseRealBuildFile,serializeRealBuildFile,
  realBuildFileLimit,realCompareParam,parseRealCompareCode,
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
    grid,search,category,getChosen:()=>chosen,getCheckCandidate:()=>checkCandidate,getReplacementType:()=>replacement.getType(),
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
  const copyList=$('#real-list-copy'), copyListStatus=$('#real-list-copy-status'), copyListText=$('#real-list-copy-text');
  const fileUndo=$('#real-file-undo'), fileStatus=$('#real-file-status');
  let previousFileLoad=null;
  const startEmpty=$('#start-empty'), undoEmpty=$('#undo-empty'), confirmStart=$('#start-confirm');
  const summaryTools=$('#real-summary-tools'), summaryClear=$('#real-summary-clear'), summaryUndo=$('#real-summary-undo');
  const summaryUndoRemove=$('#real-summary-undo-remove');
  let beforeEmpty=null, emptyTrigger=startEmpty, removedStack=[];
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
  startEmpty.addEventListener('click',()=>openEmptyConfirm(startEmpty));
  summaryClear.addEventListener('click',()=>openEmptyConfirm(summaryClear));
  confirmStart.addEventListener('close',()=>{
    if(confirmStart.returnValue!=='empty'){
      emptyTrigger.focus();
      return;
    }
    const previous=chosen;
    if(!setSelection(Object.fromEntries(Object.keys(categories).map(type=>[type,emptySlot])))){
      // Con piezas bloqueadas («Conservar»), setSelection ya ha abierto el
      // panel de mejora y puesto el foco en su título junto al aviso; no
      // devolverlo al botón que abrió el diálogo o el aviso queda lejos.
      return;
    }
    beforeEmpty=previous;
    trackEvent('build_started_empty',{source:emptyTrigger===summaryClear?'summary':'start'});
    syncEmptyActions(0);
    $('#real-slot-cpu').focus();
  });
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
      if(previousFileLoad){previousFileLoad=null;fileUndo.hidden=true;fileStatus.textContent='';}
      previousSharedLoad=null;
      sharedUndo.hidden=true;sharedStatus.textContent='';
      savedBuilds.clearLoadUndo();
    }
    replacement.recordSwap(next,fromCard,fromComparison);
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
    if(fileSelection)showFilePreview();
    if(sharedBuild&&!sharedPanel.hidden)showSharedDifferences();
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
  let activeModal=null, modalReturn=null;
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
    }
    if(dcBackdrop)dcBackdrop.hidden=true;
    document.body?.classList.remove('has-dc-modal');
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
    // Si el destino está oculto en esta pestaña, el foco va a «Cerrar».
    const target=focusEl??dcClose;
    target?.focus?.({preventScroll:true});
    if(target!==dcClose&&document.activeElement!==target)dcClose?.focus?.({preventScroll:true});
    else if(target!==dcClose)target.scrollIntoView?.({block:'nearest',inline:'nearest',behavior:'instant'});
  }
  const tabMeta={compat:['Compatibilidad y piezas'],clearances:['Espacio en caja','#real-clearances'],saved:['Mis montajes','#real-saved'],output:['Exportar o compartir','#real-output']};
  const openBuildTab=(tab,focusEl)=>{const [t,sel]=tabMeta[tab];openDcModal(realBuildPanel,t,tab,focusEl,sel?$(sel):null);};
  dcClose?.addEventListener('click',()=>closeDcModal());
  dcBackdrop?.addEventListener('click',e=>{if(e.target===dcBackdrop)closeDcModal();});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!e.target.closest?.('dialog[open]')&&(activeModal||(upgradePanel&&!upgradePanel.hidden))){e.preventDefault();closeDcModal();}});
  if(upgradePanel&&document.defaultView?.MutationObserver){
    new document.defaultView.MutationObserver(()=>{
      const open=!upgradePanel.hidden;
      if(open){if(activeModal)closeDcModal(false);mountIn(upgradePanel);}else mountOut(upgradePanel);
      if(dcBackdrop)dcBackdrop.hidden=!open&&!activeModal;
      document.body?.classList.toggle('has-dc-modal',open||Boolean(activeModal));
    }).observe(upgradePanel,{attributes:true,attributeFilter:['hidden']});
  }
  function syncBudgetEnergyKpis({budget,power}={}){
    if(budget&&kpiBudgetBtn){
      const {subtotal,covered,missing,remaining,limit}=budget, over=remaining!==null&&remaining<0;
      setKpi(kpiBudgetBtn,covered?(over?'issue':remaining!==null||!missing?'ok':'pending'):'ok',
        over?'Te pasas '+money(-remaining):covered&&limit&&!missing?'Te sobran '+money(remaining):covered?money(subtotal)+(limit?' de '+money(limit):''):limit?'Límite '+money(limit):'Pon tu presupuesto','');
    }
    if(kpiEnergyBtn){
      const low=power?.margin!==null&&power?.margin<0;
      setKpi(kpiEnergyBtn,!power?.game?'pending':low?'issue':'ok',power?.game?'~'+power.game+' W':'Sin dato',
        low?'Faltan '+(-power.margin)+' W':'');
    }
  }
  const budgetView=setupBudget(realById,chosen,syncBudgetEnergyKpis);
  const partName=part=>part?part.brand+' '+part.model:'Sin elegir';
  const photoView=createPhotoView({online,partName,makeSlotIcon,getGrid:()=>grid});
  const {partPhotos,partPhoto,photoGallery,thumbZoomButton,summaryThumb,cardPhotoArea}=photoView;
  const priceView=createPriceView({online,partName,eur,getChosen:()=>chosen,getBuildSlots:()=>buildSlots,onPricesRefreshed:now=>{photoView.refreshDecayed(now);shopping?.render(now);presets?.showPrices(now);}});
  const {showBuildPrices,refreshPrices,schedulePriceRefresh,priceStateNode,priceAction,amazonAction,applySlotPrice}=priceView;
  const upgrade=setupUpgrade(realById,budgetView,partName,()=>chosen,setSelection,makeSlotIcon,()=>gamingMod,loadGamingModule,()=>prefetchCatalog());
  let trialLoad=null, shopping=null;
  const showTrial=(...args)=>(trialLoad??=import('./change-trial.js?v=3.49').then(m=>m.setupChangeTrial(budgetView,partName))
    .catch(error=>{trialLoad=null;throw error;})).then(show=>show(...args));
  const openShopping=()=>{
    openDcModal($('#shopping-list'),'Lista de compra');
    import('./shopping-list-view.js?v=3.49').then(m=>{
      shopping??=m.createShoppingList({
        partName,eur,getChosen:()=>chosen,makeSlotIcon,offerLink:priceView.offerLink,amazonAction,priceAction,
        // Sin propagar: el clic fuera del buscador lo volvería a cerrar.
        loadType:ensureCatalogForType,applyBuild:next=>setSelection(next),
        chooseSlot:(slot,event)=>{event.stopPropagation();closeDcModal(false);quickSearch.openForSlot(slot,event);},reviewBuild:()=>openBuildTab('compat',buildTitle)
      });
      shopping.render();
    }).catch(()=>{$('#shopping-content').textContent='No se pudo cargar la lista. Comprueba tu conexión y vuelve a abrirla.';});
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
    const amount=$('#start-amount-value').value;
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
    }).catch(()=>{$('#budget-start-result').textContent='No se pudo cargar. Comprueba tu conexión y vuelve a intentarlo.';});
  });
  $('#shopping-open').hidden=!online;
  $('#shopping-open').addEventListener('click',openShopping);
  // Barra inferior con el total; en pantallas anchas no se ve.
  if(online)import('./total-bar.js?v=3.49').then(m=>m.setupTotalBar(openShopping)).catch(()=>{});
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
  let sharedBuild=sharedCodes.length===1?parseRealBuildCode(sharedCodes[0]):null;
  let pendingSharedBuildCode=sharedCodes.length===1&&!sharedBuild&&codeNeedsCatalog(sharedCodes[0])?sharedCodes[0]:null;
  const buildCopy=$('#real-build-copy'), buildCopyStatus=$('#real-build-copy-status'), buildCopyLink=$('#real-build-copy-link');
  const sharedPanel=$('#real-shared-build'), sharedDescription=$('#real-shared-description');
  const sharedLoad=$('#real-shared-load'), sharedDismiss=$('#real-shared-dismiss');
  const sharedUndo=$('#real-shared-undo'), sharedStatus=$('#real-shared-load-status');
  let previousSharedLoad=null;
  const sharedPreview=$('#real-shared-preview'), sharedParts=$('#real-shared-parts');
  const sharedDifferences=$('#real-shared-differences'), sharedFilter=$('#real-shared-difference-filter');
  function incomingBuildEntries(incoming,onlyChanges){
    return realSlotsFor(chosen,incoming).filter(type=>!onlyChanges||chosen[type]!==incoming[type]).map(type=>[type,slotLabels[type]]);
  }
  function incomingBuildChangeLabel(incoming){
    const types=realSlotsFor(chosen,incoming);
    const changed=types.filter(type=>chosen[type]!==incoming[type]).length;
    return changed===0?'Las '+types.length+' piezas ya coinciden con tu montaje.':
      changed===1?'Cambiaría 1 de '+types.length+' piezas.':'Cambiarían '+changed+' de '+types.length+' piezas.';
  }
  function incomingBuildPartNote(type,incomingId){
    const current=realById.get(chosen[type]);
    return incomingId===chosen[type]?'Sin cambios':'Ahora: '+partName(current)+(current?' · '+current.reference:'');
  }
  function showSharedDifferences(){
    const label=incomingBuildChangeLabel(sharedBuild);
    if(sharedDifferences.textContent!==label)sharedDifferences.textContent=label;
    const entries=incomingBuildEntries(sharedBuild,sharedFilter.checked);
    sharedParts.hidden=!entries.length;
    sharedParts.replaceChildren(...entries.map(([type,categoryLabel])=>{
      const part=realById.get(sharedBuild[type]);
      const item=node('li');
      item.append(node('strong',categoryLabel),node('span',partName(part)));
      if(part&&part.reference!==part.model)item.append(node('small',part.reference,'subtle'));
      item.append(node('small',incomingBuildPartNote(type,sharedBuild[type]),'subtle'));
      return item;
    }));
  }
  $('#real-output-share').hidden=buildCopy.hidden=!catalogBuildUrl(chosen,location.href);
  function renderSharedBuildPanel(){
    const evidence=$('#real-shared-evidence');
    evidence.replaceChildren();
    if(!sharedCodes.length)return;
    sharedPanel.hidden=false;
    if(pendingSharedBuildCode){
      sharedDescription.textContent='Cargando montaje del enlace...';
      sharedLoad.hidden=true;sharedPreview.hidden=true;sharedDifferences.hidden=true;
      return;
    }
    const sharedCount=sharedBuild&&realChecks(sharedBuild).count;
    sharedDescription.textContent=sharedBuild
      ?'Este enlace contiene un montaje de '+sharedCount+(sharedCount===1?' pieza':' piezas')+'. Cárgalo solo si quieres reemplazar tu selección actual en este navegador.'
      :'Este enlace no contiene un montaje válido. Tu selección no ha cambiado.';
    sharedLoad.hidden=!sharedBuild;sharedPreview.hidden=!sharedBuild;sharedDifferences.hidden=!sharedBuild;
    if(sharedBuild){
      showSharedDifferences();
      const {issues,warnings}=realChecks(sharedBuild);
      evidence.append(node('strong',issues.length?'Incompatibilidades en el montaje del enlace':
        warnings.length?'Datos por comprobar en el montaje del enlace':sharedCount<Object.keys(categories).length?'Montaje incompleto':'Sin conflictos en las comprobaciones básicas del enlace'));
      if(issues.length||warnings.length){
        const list=node('ul');
        list.append(...[...issues,...warnings].map(note=>node('li',note)));
        evidence.append(list);
      }
    }
  }
  sharedFilter.addEventListener('change',()=>{if(sharedBuild)showSharedDifferences();});
  renderSharedBuildPanel();
  function updateRealAnchorOffset(target){
    const view=document.defaultView;
    if(view)target.style.setProperty('--real-anchor-dock-offset',Math.ceil(filters.resultsDockOffset(view))+'px');
  }
  const buildTitle=$('#real-build-title');
  // El título está oculto en la pestaña «compat»: el foco va a «Cerrar».
  function focusBuildTitle(){
    buildTitle.focus();
    if(document.activeElement!==buildTitle&&activeModal)dcClose?.focus?.({preventScroll:true});
  }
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
  function finishSharedBuild(){
    sharedPanel.hidden=true;
    try{
      const url=new URL(location.href);
      url.searchParams.delete(realBuildParam);
      history.replaceState(null,'',url);
    }catch{/* se puede cerrar sin modificar la URL */}
    updateRealAnchorOffset(buildTitle);
    focusBuildTitle();
  }
  sharedDismiss.addEventListener('click',finishSharedBuild);
  sharedLoad.addEventListener('click',()=>{
    if(!sharedBuild||sharedPanel.hidden)return;
    if(realSlotsFor(chosen,sharedBuild).every(type=>chosen[type]===sharedBuild[type])){
      finishSharedBuild();
      sharedStatus.textContent='Ya estás usando el montaje de este enlace.';
      return;
    }
    const before={...chosen};
    if(!setSelection({...sharedBuild}))return;
    finishSharedBuild();
    previousSharedLoad=before;
    sharedUndo.hidden=false;
    sharedStatus.textContent='Montaje del enlace cargado.';
    updateRealAnchorOffset(sharedUndo);
    sharedUndo.focus();
  });
  sharedUndo.addEventListener('click',()=>{
    if(!previousSharedLoad)return;
    if(!setSelection(previousSharedLoad))return;
    sharedStatus.textContent='Montaje anterior recuperado.';
    updateRealAnchorOffset(buildTitle);
    focusBuildTitle();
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
      trackEvent('build_exported',{format:'link',pieces_count:Object.values(selection).filter(id=>id!==emptySlot).length});
    }catch{
      if(isCurrent&&selection!==chosen)return;
      field.value=url;field.hidden=false;field.focus();field.select();
      status.textContent='Copia el enlace seleccionado.';
      trackEvent('build_exported',{format:'link',pieces_count:Object.values(selection).filter(id=>id!==emptySlot).length});
    }
  }
  buildCopy.addEventListener('click',()=>copyRealBuild(chosen));

  const realSavedPanel=$('#real-saved');
  const realOutputPanel=$('#real-output');
  const savedFileJump=$('#real-saved-file-jump'), savedFileReturn=$('#real-file-saved-return');
  for(const [link,tab] of [[$('#real-saved-jump'),'saved'],[$('#real-output-jump'),'output']]){
    link.addEventListener('click',e=>{prefetchCatalog();if(!isPlainLinkActivation(e))return;e.preventDefault();if(tab==='output')savedFileReturn.hidden=true;openBuildTab(tab);});
  }
  savedFileJump.addEventListener('click',e=>{prefetchCatalog();if(!isPlainLinkActivation(e))return;e.preventDefault();savedFileReturn.hidden=false;openBuildTab('output',$('#real-file-choose'));});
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
    setReviewReturn,openBuildTab,setKpi,officialLink,summaryThumb,priceStateNode,priceAction,amazonAction,applySlotPrice
  });
  function showSelection(){
    filters.showFitActions();
    comparisonView.show();
    buildSummary.showClearances();
    const activePreset=exampleFor(chosen)?.name;
    presets?.markActive();
    const filled=Object.keys(categories).filter(type=>chosen[type]!==emptySlot).length;
    const extraStorage=hasSecondaryStorage(chosen)?' (+ 2.ª unidad)':'';
    syncEmptyActions(filled);
    const total=Object.keys(categories).length;
    const identity=filled===total&&activePreset?'Ejemplo: '+activePreset:'Mi montaje'+(filled<total?' · '+filled+' de '+total+' piezas':'')+extraStorage;
    if(builderIdentity.textContent!==identity)builderIdentity.textContent=identity;
    // Con un montaje propio en marcha, la portada se recoge a sus botones.
    // index.html lee la marca antes de pintar para que no salte al volver.
    const own=Boolean(filled&&!identity.startsWith('Ejemplo'));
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
    buildSummary.showReview(current);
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
      if(pendingSharedBuildCode){
        sharedBuild=parseRealBuildCode(pendingSharedBuildCode);
        pendingSharedBuildCode=null;
        renderSharedBuildPanel();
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
    filters.show();
    if(focused&&!focused.isConnected)cardFocus.restore();
    upgrade.refresh();
    savedBuilds.drawDifference();
    shopping?.render();
    if(comparisonView.isOpen())comparisonView.show();
    quickSearch.refreshIfOpen();
  }
  // Las fotos de Icecat llegan después de pintar: sustituyen también a la foto
  // de tienda provisional, para que la principal sea siempre la misma.
  function hydrateVisiblePhotos(){
    const pending=el=>!el||(!el.contains(document.activeElement)&&Boolean(el.querySelector('img[data-feed-merchant]')));
    for(const card of grid.querySelectorAll('.real-card[data-part-id]')){
      const part=realById.get(card.dataset.partId);
      const area=card.querySelector('.real-card-photo-area');
      if(part?.image&&area&&(area.dataset.photoState==='empty'||pending(area)))area.replaceWith(cardPhotoArea(part));
    }
    for(const row of $('#real-summary').querySelectorAll('.real-summary-row[data-part-id]')){
      const old=row.querySelector('.real-thumb-btn'), part=realById.get(row.dataset.partId);
      if(!pending(old)||(old&&!part?.image))continue;
      const btn=part&&summaryThumb(part,row);
      if(btn){old?.remove();row.classList.add('real-summary-row-photo');row.prepend(btn);}
    }
    if(comparisonView.isOpen())comparisonView.show();
    quickSearch.refreshIfOpen();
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
      if(pendingSharedBuildCode)sharedDescription.textContent='No se pudo cargar el catálogo completo para abrir este enlace. Comprueba tu conexión.';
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
    try{history.replaceState(null,'',url);}catch{/* vista disponible sin modificar el enlace */}
  }
  realSavedPanel.addEventListener('toggle',()=>{if(realSavedPanel.open)prefetchCatalog();});
  realOutputPanel.addEventListener('toggle',()=>{if(realOutputPanel.open)prefetchCatalog();});
  $('#real-summary-panel').addEventListener('toggle',()=>{if($('#real-summary-panel').open)prefetchCatalog();});
  async function copyExportText(content,successLabel,format='copy_list'){
    const selection=chosen;
    copyListStatus.textContent='';
    copyListText.hidden=true;
    try{
      if(!navigator.clipboard?.writeText)throw Error('Sin portapapeles');
      await navigator.clipboard.writeText(content);
      if(selection===chosen)copyListStatus.textContent=successLabel;
      trackEvent('build_exported',{format,pieces_count:Object.values(selection).filter(id=>id!==emptySlot).length});
    }catch{
      if(selection!==chosen)return;
      copyListText.value=content;copyListText.hidden=false;copyListText.focus();copyListText.select();
      copyListStatus.textContent='Copia el texto seleccionado.';
      trackEvent('build_exported',{format,pieces_count:Object.values(selection).filter(id=>id!==emptySlot).length});
    }
  }
  copyList.addEventListener('click',()=>copyExportText(realShoppingList(chosen),'Lista de piezas copiada.'));
  $('#real-markdown-copy').addEventListener('click',()=>copyExportText(realMarkdownList(chosen),'Tabla Markdown copiada.','copy_markdown'));
  $('#real-print').addEventListener('click',()=>{
    const summaryPanel=$('#real-summary-panel'), clearancesPanel=$('#real-clearances');
    const wasSummaryOpen=summaryPanel.open, wasClearancesOpen=clearancesPanel.open;
    summaryPanel.open=true;
    clearancesPanel.open=true;
    const restore=()=>{summaryPanel.open=wasSummaryOpen;clearancesPanel.open=wasClearancesOpen;};
    const view=document.defaultView;
    if(view?.print){
      if(view.addEventListener)view.addEventListener('afterprint',restore,{once:true});
      view.print();
    }else restore();
  });
  const quickSearch=createQuickSearch({
    online,partName,partPhoto,priceStateNode,getChosen:()=>chosen,setSelection,
    getReplacementType:replacement.getType,getCatalogLoadError:()=>catalogLoadError,
    targetSlotFor,getBuildSlots:()=>buildSlots,prefetchCatalog,browseAlternatives:replacement.browse,
    clearCatalogFilters:replacement.clearFilters,resetPage:filters.reset,focusCatalogSearch:filters.focusSearch,search,category,
    markFilterTouched,openShopping
  });
  function downloadLocalFile(content,mime,name){
    const url=URL.createObjectURL(new Blob([content],{type:mime}));
    const link=node('a');link.href=url;link.download=name;
    document.body.append(link);link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  $('#real-download').addEventListener('click',()=>{
    downloadLocalFile(realShoppingList(chosen),'text/plain;charset=utf-8','PiezaClave-componentes-reales.txt');
    trackEvent('build_exported',{format:'txt',pieces_count:Object.values(chosen).filter(id=>id!==emptySlot).length});
  });
  $('#real-file-download').addEventListener('click',()=>{
    const data=serializeRealBuildFile(chosen);
    if(!data)return;
    downloadLocalFile(data,'application/json','PiezaClave-montaje-real.json');
    trackEvent('build_exported',{format:'json',pieces_count:Object.values(chosen).filter(id=>id!==emptySlot).length});
  });
  const fileChoose=$('#real-file-choose'),fileInput=$('#real-file-input'),filePreview=$('#real-file-preview');
  const fileFilter=$('#real-file-difference-filter'), fileParts=$('#real-file-parts');
  let fileSelection=null,fileRead=0;
  function closeFilePreview(){fileSelection=null;filePreview.hidden=true;fileFilter.checked=false;}
  function showFilePreview(){
    const entries=incomingBuildEntries(fileSelection,fileFilter.checked);
    fileParts.hidden=!entries.length;
    $('#real-file-differences').textContent=incomingBuildChangeLabel(fileSelection);
    fileParts.replaceChildren(...entries.map(([type,label])=>{
      const part=realById.get(fileSelection[type]);
      const item=node('li',label+': '+partName(part)+(part?' · '+part.reference:''));
      item.append(node('small',incomingBuildPartNote(type,fileSelection[type]),'subtle real-file-part-note'));
      return item;
    }));
    const checks=realChecks(fileSelection);
    $('#real-file-checks').textContent=(checks.count<Object.keys(categories).length?'Montaje incompleto. ':'')+reviewCountLabel(checks.issues,checks.warnings)+'.';
  }
  fileFilter.addEventListener('change',()=>{if(fileSelection)showFilePreview();});
  fileChoose.addEventListener('click',()=>fileInput.click());
  fileInput.addEventListener('change',async()=>{
    const file=fileInput.files[0];fileInput.value='';
    if(!file)return;
    const read=++fileRead;
    closeFilePreview();fileStatus.textContent='';
    let next=null, loadFailed=false;
    if(file.size<=realBuildFileLimit){
      let text='';
      try{text=await file.text();}catch{}
      if(text){
        try{await ensureFullCatalog();}catch{loadFailed=true;}
        if(read!==fileRead)return;
        if(!loadFailed)next=parseRealBuildFile(text);
      }
    }
    if(read!==fileRead)return;
    if(loadFailed){fileStatus.textContent='No se pudo cargar el catálogo completo para validar el archivo.';return;}
    if(!next){fileStatus.textContent='Archivo de montaje no válido. Tu selección no ha cambiado.';return;}
    fileSelection=next;
    filePreview.hidden=false;
    showFilePreview();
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
    const next={...fileSelection};
    if(!setSelection(next))return;
    closeFilePreview();
    previousFileLoad=before;fileUndo.hidden=false;
    fileStatus.textContent='Montaje del archivo cargado.';fileUndo.focus();
  });
  fileUndo.addEventListener('click',()=>{
    if(!previousFileLoad)return;
    if(!setSelection(previousFileLoad))return;
    fileStatus.textContent='Montaje anterior recuperado.';fileChoose.focus();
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
  schedulePriceRefresh();
  if(online){
    loadPublishedPrices().then(rows=>{
      if(rows.length&&typeof document!=='undefined'&&document===doc&&doc.defaultView&&$('#real-price-offers')?.isConnected){refreshPrices();quickSearch.refreshIfOpen();}
    });
  }
  alignLinkedReview();
  document.defaultView?.addEventListener('hashchange',alignLinkedReview);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshPrices();});
  const catalogHashes=new Set(['#catalogo-real','#real-comparison','#real-build-title','#real-saved-title','#real-output-title','#real-search','#real-summary-title']);
  const openCatalogHashes=new Set(['#catalogo-real','#real-comparison','#real-search']);
  if(sharedPart||pendingSharedPartId||sharedCompare||pendingSharedCompareCode||openCatalogHashes.has(location.hash)){
    setCatalogOpen(true);
  }
  // Los enlaces directos a cada ventana la abren al cargar y al cambiar de ancla.
  const hashModals={'#real-build-title':()=>openBuildTab('compat',buildTitle),'#real-saved-title':()=>openBuildTab('saved'),'#real-output-title':()=>openBuildTab('output'),'#real-presets-title':()=>openPresets(),'#energy':()=>openDcModal($('#energy'),'Consumo eléctrico'),'#personal-budget':()=>openDcModal($('#personal-budget'),'Mi presupuesto')};
  if(sharedCodes.length)openBuildTab('compat');
  else hashModals[location.hash]?.();
  if(pendingStoredSelection||savedBuilds.hasPending()||budgetView.hasPendingStored||pendingSharedPartId||pendingSharedBuildCode||pendingSharedCompareCode||catalogHashes.has(location.hash)){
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
  let gamingView=null, gamingViewLoadPromise=null;
  let gamingMode='gpu', gamingInitialGpuOpen=true, gamingReadySeq=0;
  function syncGameButton(){
    gamingView?.onSelectionChanged();
  }
  function loadGamingView(){
    if(gamingView)return Promise.resolve(gamingView);
    if(gamingViewLoadPromise)return gamingViewLoadPromise;
    gamingViewLoadPromise=import('./gaming-view.js?v=3.49').then(({createGamingView})=>{
      gamingView=createGamingView({
        realById,categories,getChosen:()=>chosen,setSelection,partName,node,extLink,eur,
        downloadLocalFile,
        onGamingApplied:data=>trackEvent('gaming_build_applied',data),
        onBenchmarkCsvExported:data=>trackEvent('benchmark_csv_exported',data),
        summarizeBuildPrices:build=>summarizeBuildPrices(Object.values(build).map(id=>realById.get(id)).filter(Boolean)),
        setMode:mode=>setGamingMode(mode),
        initialParams:catalogParams,
        $,$$:selector=>[...document.querySelectorAll(selector)],
        getGamingMod:()=>gamingMod,getCpuGamingMod:()=>cpuGamingMod
      });
      return gamingView;
    }).finally(()=>{gamingViewLoadPromise=null;});
    return gamingViewLoadPromise;
  }
  async function ensureGamingReady(mode=gamingMode){
    const wantCpu=mode==='cpu';
    const seq=++gamingReadySeq;
    const needLoading=!gamingView||(wantCpu?(!cpuGamingMod||!gamingMod):!gamingMod);
    if(needLoading){
      $('#game-answer').textContent='Cargando comparativas de rendimiento...';
      gameApply.disabled=true;
    }
    try{
      await Promise.all([loadGamingView(),wantCpu?loadCpuGamingModule():loadGamingModule(),loadPublishedPrices()]);
    }catch{
      if(isActiveView()&&seq===gamingReadySeq&&gamingMode===mode){
        $('#game-answer').textContent='No se pudieron cargar las comparativas. Comprueba tu conexión y vuelve a intentarlo.';
      }
      return;
    }
    if(!isActiveView()||seq!==gamingReadySeq||gamingMode!==mode)return;
    const count=mode==='cpu'?cpuGamingMod.cpuCatalog.length:mode==='card'?gamingMod.gpuModels().length:gamingMod.games.length;
    $('#game-count').textContent=mode==='gpu'&&gamingInitialGpuOpen?count+' pruebas de juego':mode==='card'?count+' gráficas':count+' juegos';
    if(mode==='cpu'){
      const first=!gamingView.isCpuInit();
      gamingView.initCpu();
      if(!first)gamingView.showCpu();
    }else if(mode==='card'){
      const first=!gamingView.isCardInit();
      gamingView.initCard();
      if(!first)gamingView.showCard();
    }else{
      const first=!gamingView.isGpuInit();
      gamingView.initGpu();
      if(!first)gamingView.showGame();
    }
  }
  function setGamingMode(next){
    const mode=typeof next==='boolean'?(next?'cpu':'gpu'):next;
    gamingMode=mode;
    gamingInitialGpuOpen=false;
    const isCpu=mode==='cpu', isCard=mode==='card', isGpu=mode==='gpu';
    $('#cpu-controls').hidden=!isCpu;
    $('#card-controls').hidden=!isCard;
    $('#gpu-controls').hidden=!isGpu;
    $('#game-comparison').hidden=!isGpu;
    $('#gpu-mode').setAttribute('aria-pressed',String(isGpu));
    $('#card-mode').setAttribute('aria-pressed',String(isCard));
    $('#cpu-mode').setAttribute('aria-pressed',String(isCpu));
    if(gamingView&&(isCpu?cpuGamingMod&&gamingMod:gamingMod)){
      const count=isCpu?cpuGamingMod.cpuCatalog.length:isCard?gamingMod.gpuModels().length:gamingMod.games.length;
      $('#game-count').textContent=isCard?count+' gráficas':count+' juegos';
      if(isCpu){
        const first=!gamingView.isCpuInit();
        gamingView.initCpu();
        if(!first)gamingView.showCpu();
      }else if(isCard){
        const first=!gamingView.isCardInit();
        gamingView.initCard();
        if(!first)gamingView.showCard();
      }else{
        const first=!gamingView.isGpuInit();
        gamingView.initGpu();
        if(!first)gamingView.showGame();
      }
    }else if(gamingPanel?.open){
      ensureGamingReady(mode);
    }
  }
  $('#gpu-mode').addEventListener('click',()=>setGamingMode('gpu'));
  $('#card-mode').addEventListener('click',()=>setGamingMode('card'));
  $('#cpu-mode').addEventListener('click',()=>setGamingMode('cpu'));
  // Los enlaces a benchmarks de las fichas estáticas y de la portada llegan
  // con #gaming y, para procesadores, ?benchmarks=cpu. El panel es un
  // <details> cerrado: el hash desplaza hasta su resumen, pero no lo abre,
  // y ningún código leía el parámetro, así que el enlace no entregaba lo
  // que promete. Al cargar se aplica el modo enlazado (cpu/gpu) y se abre;
  // un parámetro válido sin hash también abre, pero con otro hash manda ese
  // ancla y no se secuestra la navegación. Después, llegar a #gaming solo
  // abre el panel y conserva el modo que el usuario haya elegido.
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
    if(targetMode&&gamingMode!==targetMode)setGamingMode(targetMode);
    openBenchmarks(true);
    // Reajusta tras el primer pintado por si la maqueta se mueve al cargar;
    // si el usuario ya navegó a otra ancla, no se le arrastra de vuelta.
    document.defaultView?.requestAnimationFrame?.(()=>{
      if(location.hash==='#gaming'||location.hash==='#gaming-cpu'||!location.hash)openBenchmarks(true);
    });
  }
  document.defaultView?.addEventListener('hashchange',()=>{
    // El desplazamiento lo hace la navegación por fragmento; abrir el
    // panel solo despliega contenido bajo el resumen, que no se mueve.
    if(location.hash==='#gaming')openBenchmarks(false);
    else if(location.hash==='#gaming-cpu'){
      if(gamingMode!=='cpu')setGamingMode('cpu');
      openBenchmarks(false);
    }
  });
  // Con el hash ya en #gaming y el panel cerrado a mano, pulsar el enlace
  // no dispara hashchange: hay que abrirlo en el propio clic.
  for(const link of document.querySelectorAll('a[href="#gaming"],a[href="/#gaming"]')){
    link.addEventListener('click',()=>openBenchmarks(false));
  }
  $('#cover-tool-fps')?.addEventListener('click',()=>openBenchmarks(true));
  $('#cover-tool-saved')?.addEventListener('click',()=>{prefetchCatalog();openBuildTab('saved');});
  $('#cover-tool-export')?.addEventListener('click',()=>{prefetchCatalog();savedFileReturn.hidden=true;openBuildTab('output');});
}
setupRealCatalog();

