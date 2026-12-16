import {setupChangeTrial} from './change-trial.js?v=3.39';
import {buildPower} from './personal-budget.js?v=3.39';
import {setupBudget,money} from './budget-view.js?v=3.39';
import {pricesFor,priceSummary,nextPriceChange,summarizeBuildPrices,loadPublishedPrices,feedPhotosFor} from './price-view.js?v=3.39';
import {categories,secondaryStorageSlot,slotLabels,slotPartType,normalizeBuildName,buildNameKey,savedBuildLimit,amazonAffiliateUrl,partPagePath} from './builder-common.js?v=3.39';
import {trackEvent} from './analytics.js?v=3.39';
const analyticsStartedAt=Date.now();
let firstPartSelectedTracked=false;

import {
  groupRealFamilies,previewPartChange,emptySlot,realPresets,realSlotsFor,hasSecondaryStorage,normalizeRealSelection,realChecks,filterRealParts,
  realCheckedOn,realShoppingList,realMarkdownList,realById,realBrands,realPageSize,realCandidateChecker,realComparison,
  realCardRows,realDetailRows,realCompareLimit,realPsuCaseLimits,realClearances,formatRealMm,realClearanceLabel,
  catalogBuildUrl,realBuildParam,parseRealBuildCode,serializeRealBuildCode,parseRealBuildFile,serializeRealBuildFile,
  realBuildFileLimit,normalizeRealSavedBuilds,realBuildDiff,realCompareParam,parseRealCompareCode,catalogComparisonUrl,
  typeToCatalogChunk,isTypeLoaded,isFullCatalogLoaded,isImagesLoaded,loadCatalogForType
} from './real-catalog-core.js?v=3.39';

const $=selector=>document.querySelector(selector);
const node=(tag,contents='',className='')=>{
  const el=document.createElement(tag);
  el.textContent=contents;
  if(className)el.className=className;
  return el;
};
function specGridFrom(rows,label){
  const grid=node('dl','','real-spec-grid');
  grid.setAttribute('aria-label',label);
  for(const [rowLabel,value] of rows){
    const row=node('div','','real-spec-row');
    if(value!==null&&String(value).length>90)row.classList.add('real-spec-row-wide');
    row.append(node('dt',rowLabel));
    const cell=node('dd',value??'No especificado');
    if(value===null)cell.classList.add('real-spec-missing');
    row.append(cell);
    grid.append(row);
  }
  return grid;
}
function setupRealCatalog(){
  const doc=document;
  const online=/^https?:$/.test(document.location.protocol);
  const search=$('#real-search'), category=$('#real-category'), grid=$('#real-parts');
  const priceDialog=$('#real-price-dialog'), priceRows=$('#real-price-offers'), priceMessage=$('#real-price-message'), priceAmazon=$('#real-price-amazon');
  const affiliateNote=$('#real-affiliate-note');
  if(affiliateNote)affiliateNote.hidden=!online;
  const eur=new Intl.NumberFormat('es-ES',{style:'currency',currency:'EUR'});
  const checkedAt=new Intl.DateTimeFormat('es-ES',{dateStyle:'short',timeStyle:'short',timeZone:'Europe/Madrid'});
  const priceHeading=$('#real-build-price strong'), priceDetail=$('#real-build-price span');
  let dialogPart=null, priceTimer=null;
  const photoRebuilders=new WeakMap();
  let photoDialogRefresh=null;
  function setText(el,copy){if(el.textContent!==copy)el.textContent=copy;}
  function mkBtn(text,cls,aria,fn){const b=node('button',text,cls);b.type='button';if(aria)b.setAttribute('aria-label',aria);if(fn)b.addEventListener('click',fn);return b;}
  function extLink(text,href,aria,cls='',rel='noopener noreferrer'){const a=node('a',text,cls);a.href=href;a.target='_blank';a.rel=rel;if(aria)a.setAttribute('aria-label',aria+' (abre otra pestaña)');return a;}
  function officialLink(text,part,aria){const a=extLink(text,part.source,aria);a.dataset.analyticsEvent='official_click';a.dataset.partId=part.id;a.dataset.partType=part.type;return a;}
  function formatEur(cents){return eur.format(cents/100);}
  function priceInfo(part,now){return priceSummary(part,undefined,now,formatEur);}
  function applyPriceState(element,part,now){
    const info=priceInfo(part,now);
    setText(element,info.label);
    element.dataset.priceState=info.state;
  }
  function applyPriceAction(button,part,now){
    const info=priceInfo(part,now);
    setText(button,info.actionLabel);
    const suffix=info.storeCount?' ('+info.storeCount+(info.storeCount===1?' tienda)':' tiendas)'):'';
    button.setAttribute('aria-label',info.actionLabel+' de '+partName(part)+suffix);
  }
  function applySlotPrice(element,part,now){
    const info=part?priceInfo(part,now):null;
    const visible=Boolean(info&&info.state!=='empty');
    element.hidden=!visible;
    setText(element,visible?info.slotLabel:'');
    if(visible){
      element.dataset.priceSlot=part.id;
      element.dataset.priceState=info.state;
    }else{
      delete element.dataset.priceSlot;
      delete element.dataset.priceState;
    }
  }
  function priceStateNode(part){
    const element=node('small','','real-price-state');
    element.dataset.pricePart=part.id;
    applyPriceState(element,part);
    return element;
  }
  function showBuildPrices(now=Date.now()){
    const slots=realSlotsFor(chosen);
    const {count,covered,shippingPending,missing,subtotal}=summarizeBuildPrices(slots.map(type=>realById.get(chosen[type])).filter(Boolean),undefined,now);
    const unavailable=shippingPending===0&&covered===0;
    const complete=covered===count&&Object.keys(categories).every(type=>chosen[type]!==emptySlot);
    const heading=covered===0?'Total no disponible.':(complete?'Estimación del montaje: ':'Subtotal verificado: ')+eur.format(subtotal/100)+'.';
    const details=!count?['Elige tu primera pieza para empezar.']:unavailable?['No hay precios verificados para las piezas de este montaje.']:['Con coste completo: '+covered+' de '+count+' piezas.'];
    if(shippingPending)details.push('Con envío por confirmar: '+shippingPending+'.');
    if(missing&&!unavailable)details.push('Sin oferta: '+missing+'.');
    if(covered)details.push('España peninsular. Suma de ofertas por pieza con IVA y envío individual; no es un precio de carrito.');
    setText(priceHeading,heading);setText(priceDetail,details.join(' '));
  }
  function refreshPrices(){
    const now=Date.now();
    showBuildPrices(now);
    for(const element of document.querySelectorAll('[data-price-part]')){
      applyPriceState(element,realById.get(element.dataset.pricePart),now);
    }
    for(const button of document.querySelectorAll('[data-price-action]')){
      applyPriceAction(button,realById.get(button.dataset.priceAction),now);
    }
    for(const change of buildSlots.querySelectorAll('.real-slot')){
      const type=change.dataset.type;
      const part=chosen[type]===emptySlot?null:realById.get(chosen[type]);
      const slotPrice=change.querySelector('.real-slot-price');
      if(slotPrice)applySlotPrice(slotPrice,part,now);
    }
    const ssd2Price=$('#real-ssd2-price');
    if(ssd2Price)applySlotPrice(ssd2Price,realById.get(chosen[secondaryStorageSlot])??null,now);
    if(priceDialog.open&&dialogPart){
      const focused=document.activeElement;
      const link=priceRows.contains(focused)?focused.closest('a'):null;
      renderPriceDialog(dialogPart,now);
      if(link){
        const replacement=[...priceRows.querySelectorAll('a')].find(a=>a.href===link.href);
        (replacement??priceDialog.querySelector('[autofocus]')).focus();
      }
    }
    for(const card of document.querySelectorAll('.real-card[data-part-id]')){
      const part=realById.get(card.dataset.partId),area=card.querySelector('.real-card-photo-area');
      if(part&&area&&feedPhotosFor(part,undefined,now).map(f=>f.merchantId).join(',')!==(area.dataset.feedPhoto??'')){
        const hadFocus=area.contains(document.activeElement),fresh=cardPhotoArea(part);
        area.replaceWith(fresh);
        if(hadFocus)fresh.querySelector('button,a')?.focus({preventScroll:true});
      }
    }
    // Resumen y comparador: la miniatura caduca con su oferta, igual que la tarjeta.
    for(const el of document.querySelectorAll('[data-photo-part]')){
      const part=realById.get(el.dataset.photoPart);
      if(!part||feedPhotosFor(part,undefined,now).map(f=>f.merchantId).join(',')===(el.dataset.feedPhoto??''))continue;
      const hadFocus=el.contains(document.activeElement)||document.activeElement===el;
      const fresh=photoRebuilders.get(el)?.();
      if(fresh)el.replaceWith(fresh);else el.remove();
      if(hadFocus)(fresh??el.parentElement)?.querySelector?.('button,a')?.focus({preventScroll:true});
    }
    photoDialogRefresh?.(now);
    schedulePriceRefresh();
  }
  function schedulePriceRefresh(){
    const win=doc.defaultView, now=Date.now(), next=nextPriceChange(undefined,now);
    if(!win)return;
    if(priceTimer!==null)win.clearTimeout(priceTimer);
    priceTimer=next===null?null:win.setTimeout(refreshPrices,Math.max(1,next-now));
  }
  function priceAction(part){
    const button=node('button','','button muted real-price-action');
    button.type='button';
    button.dataset.priceAction=part.id;
    button.setAttribute('aria-haspopup','dialog');
    applyPriceAction(button,part);
    button.addEventListener('click',()=>{
      dialogPart=part;
      renderPriceDialog(part,Date.now());
      priceDialog.showModal();
    });
    return button;
  }
  function amazonAction(part){
    // Enlace de afiliado. Solo en la web publicada: en la
    // exportación sin conexión (file:) no se muestra.
    if(!online)return null;
    const url=amazonAffiliateUrl(part);
    if(!url)return null;
    const link=extLink('Ver en Amazon',url,'Ver en Amazon: '+(url.includes('/dp/')?partName(part):'buscar '+partName(part))+', enlace de afiliado','button muted real-amazon-action');
    link.rel='sponsored noopener noreferrer';
    link.dataset.analyticsEvent='amazon_click';link.dataset.partId=part.id;link.dataset.partType=part.type;link.dataset.linkKind=url.includes('/dp/')?'direct':'search';
    return link;
  }
  // Todas las fotos distintas de la ficha: Icecat primero y después una
  // por tienda (deduplicadas en feedPhotosFor), cada una con su fuente.
  const failedPhotos=new Set();
  const photoKey=(part,photo)=>part.id+photo.src;
  const markPhotoFailed=(part,photo)=>failedPhotos.add(photoKey(part,photo));
  function partPhotos(part,includeFailed=false){
    if(!online||!part)return [];
    const photos=[];
    if(part.image?.src)photos.push({kind:'icecat',src:part.image.src,thumb:part.image.thumb||part.image.src,medium:part.image.medium,source:'Icecat'});
    for(const feed of feedPhotosFor(part))photos.push({kind:'feed',src:feed.src,thumb:feed.src,source:feed.merchant,merchant:feed.merchant,merchantId:feed.merchantId,url:feed.url});
    return includeFailed?photos:photos.filter(photo=>!failedPhotos.has(photoKey(part,photo)));
  }
  function partPhoto(part,className,onError,onChange){
    let queue=[...partPhotos(part),...partPhotos(part,true).filter(photo=>failedPhotos.has(photoKey(part,photo)))];
    if(!queue.length)return null;
    const img=node('img','',className);
    img.alt='Foto de '+partName(part);
    img.setAttribute('width','400');img.setAttribute('height','300');
    img.setAttribute('loading','lazy');img.setAttribute('decoding','async');img.setAttribute('referrerpolicy','no-referrer');
    let retried;
    const apply=photo=>{
      const feed=photo.kind==='feed'?photo:null;
      if(feed){img.dataset.feedMerchant=feed.merchant;img.dataset.feedUrl=feed.url;}
      else{delete img.dataset.feedMerchant;delete img.dataset.feedUrl;}
      img.removeAttribute('srcset');img.removeAttribute('sizes');
      if(!feed&&part.image?.medium&&className==='real-card-photo'){
        img.sizes='(max-width: 540px) 44vw, (max-width: 900px) 30vw, 280px';
        img.srcset=part.image.thumb+' 200w, '+part.image.medium+' 500w';
      }
      img.src=feed?feed.src:(part.image.thumb||part.image.src);
    };
    img.addEventListener('error',()=>{
      const current=queue[0];
      if(!current)return;
      const fallback=current.kind==='feed'?current.src:(part.image.thumb||part.image.src);
      if(!retried&&img.srcset&&img.currentSrc&&img.currentSrc!==fallback){
        retried=true;img.removeAttribute('srcset');img.removeAttribute('sizes');img.src=fallback;return;
      }
      markPhotoFailed(part,current);retried=false;
      queue=partPhotos(part);
      if(!queue.length){img.remove();onError?.();return;}
      apply(queue[0]);onChange?.();
    });
    apply(queue[0]);
    return img;
  }
  // Galería entre piezas (foto principal de cada una) y galería propia
  // (todas las fotos de una ficha). Ítem: {part, photo, previewSrc}.
  const photoGallery=(root,itemSel,idKey,imgSel)=>[...root.querySelectorAll(itemSel)].flatMap(el=>{
    if(el.closest('details:not([open])'))return [];
    const img=el.querySelector(imgSel), item=realById.get(el.dataset[idKey]);
    const photo=item?partPhotos(item)[0]:null;
    return img&&photo?[{part:item,photo,preview:img,previewSrc:img.currentSrc||img.src}]:[];
  });
  const ownPhotoGallery=(part,preview)=>partPhotos(part).map(photo=>({part,photo,previewSrc:photo.thumb}));
  const feedLink=(part,photo,cls)=>{
    const link=extLink('',photo.dataset.feedUrl,'Ver oferta de '+partName(part)+' en '+photo.dataset.feedMerchant+', enlace de afiliado',cls,'sponsored noopener noreferrer');
    // Señal visual: esta foto no amplía, sale a la tienda.
    const badge=node('span',photo.dataset.feedMerchant+' ↗','real-feed-badge');
    badge.setAttribute('aria-hidden','true');
    link.append(photo,badge);return link;
  };
  function thumbZoomButton(part,className,btnClass,onError,getGallery){
    let btn;
    const thumb=partPhoto(part,className,()=>{btn?.remove();onError?.();},()=>{
      const n=partPhotos(part).length;
      if(btn?.tagName==='BUTTON')btn.setAttribute('aria-label',(n>1?'Ver '+n+' fotos de ':'Ampliar foto de ')+partName(part));
    });
    if(!thumb)return null;
    const photos=partPhotos(part);
    const register=el=>{
      el.dataset.photoPart=part.id;
      el.dataset.feedPhoto=photos.filter(f=>f.kind==='feed').map(f=>f.merchantId).join(',');
      photoRebuilders.set(el,()=>thumbZoomButton(part,className,btnClass,onError,getGallery));
      return el;
    };
    if(thumb.dataset.feedUrl&&photos.length<2){thumb.alt='';return btn=register(feedLink(part,thumb,btnClass));}
    btn=register(node('button','',btnClass));btn.type='button';
    btn.setAttribute('aria-label',(photos.length>1?'Ver '+photos.length+' fotos de ':'Ampliar foto de ')+partName(part));
    thumb.alt='';btn.append(thumb);
    btn.addEventListener('click',()=>enlargePhoto(part,thumb,partPhotos(part).length>1?ownPhotoGallery(part,thumb):getGallery()));
    return btn;
  }
  const summaryThumb=(part,row)=>thumbZoomButton(part,'real-summary-thumb','real-thumb-btn',()=>row.classList.remove('real-summary-row-photo'),
    ()=>photoGallery($('#real-summary'),'.real-summary-row[data-part-id]','partId','.real-summary-thumb'));
  function enlargePhoto(initialPart,initialPreview,gallery){
    const fallbackPhoto=partPhotos(initialPart)[0];
    let items=gallery?.length?gallery:(fallbackPhoto?[{part:initialPart,photo:fallbackPhoto,previewSrc:initialPreview?.currentSrc||initialPreview?.src||fallbackPhoto.thumb}]:[]);
    if(!items.length)return;
    let index=Math.max(0,items.findIndex(item=>item.part.id===initialPart.id)), full=null;
    const dialog=node('dialog','','real-photo-dialog'), title=node('h2',partName(initialPart));
    title.id='real-photo-title';dialog.setAttribute('aria-labelledby',title.id);
    const controls=node('div','','real-photo-controls');
    const zoomBtn=mkBtn('Ampliar 2×','button muted real-photo-zoom-toggle');
    zoomBtn.setAttribute('aria-pressed','false');
    controls.append(zoomBtn,mkBtn('Cerrar','button muted','',()=>dialog.close()));
    // Conserva la vista previa mientras llega el original o si falla.
    const stage=node('div','','real-photo-stage'), frame=node('div','','real-photo-frame');
    const status=node('span','','real-photo-status');
    status.setAttribute('role','status');status.hidden=true;
    const live=node('span','','visually-hidden');
    live.setAttribute('role','status');live.setAttribute('aria-live','polite');
    stage.append(frame,status);
    const setZoomed=on=>{
      frame.dataset.zoomed=on?'true':'false';
      zoomBtn.setAttribute('aria-pressed',String(on));
      zoomBtn.textContent=on?'Ajustar':'Ampliar 2×';
      if(!on){frame.style.removeProperty('--zoom-x');frame.style.removeProperty('--zoom-y');}
    };
    const toggleZoom=()=>setZoomed(frame.dataset.zoomed!=='true');
    zoomBtn.addEventListener('click',toggleZoom);
    let suppressClick;
    frame.addEventListener('click',()=>{if(suppressClick)suppressClick=false;else toggleZoom();});
    const panTo=e=>{
      const r=frame.getBoundingClientRect();
      if(!r.width)return;
      frame.style.setProperty('--zoom-x',Math.min(100,Math.max(0,(e.clientX-r.left)/r.width*100)).toFixed(1)+'%');
      frame.style.setProperty('--zoom-y',Math.min(100,Math.max(0,(e.clientY-r.top)/r.height*100)).toFixed(1)+'%');
    };
    let gesture;
    frame.addEventListener('pointerdown',e=>{gesture={id:e.pointerId,x:e.clientX,y:e.clientY,zoomed:frame.dataset.zoomed==='true',moved:false};});
    frame.addEventListener('pointermove',e=>{
      if(!gesture||gesture.id!==e.pointerId){if(frame.dataset.zoomed==='true')panTo(e);return;}
      if(Math.hypot(e.clientX-gesture.x,e.clientY-gesture.y)>8)gesture.moved=true;
      if(frame.dataset.zoomed==='true')panTo(e);
    });
    const endGesture=e=>{
      if(!gesture||gesture.id!==e.pointerId)return;
      const dx=e.clientX-gesture.x,dy=e.clientY-gesture.y,{zoomed:wasZoomed,moved}=gesture;
      gesture=null;
      if(e.type==='pointercancel')return;
      if(wasZoomed){if(moved)suppressClick=true;return;}
      if(items.length>1&&Math.abs(dx)>48&&Math.abs(dx)>Math.abs(dy)*1.5){suppressClick=true;showSlide(index+(dx<0?1:-1));}
    };
    frame.addEventListener('pointerup',endGesture);
    frame.addEventListener('pointercancel',endGesture);
    const nav=items.length>1?node('div','','real-photo-nav'):null;
    const counter=nav?node('span','','real-photo-counter'):null;
    if(nav)nav.append(mkBtn('‹ Anterior','button muted','Foto anterior',()=>showSlide(index-1)),counter,mkBtn('Siguiente ›','button muted','Foto siguiente',()=>showSlide(index+1)));
    // Miniaturas diferidas: solo se cargan al abrir el visor.
    const thumbs=items.length>1&&items.every(item=>item.part.id===initialPart.id)?node('div','','real-photo-thumbs'):null;
    const thumbBtns=[];
    if(thumbs){
      thumbs.setAttribute('role','group');
      thumbs.setAttribute('aria-label','Fotos de '+partName(initialPart));
      items.forEach((item,i)=>{
        const btn=node('button','','real-photo-thumb');btn.type='button';
        btn.setAttribute('aria-label','Foto '+(i+1)+' de '+items.length+': '+partName(item.part)+' ('+item.photo.source+')');
        const img=node('img');img.src=item.photo.thumb;img.alt='';img.loading='lazy';img.decoding='async';img.referrerPolicy='no-referrer';
        img.addEventListener('error',()=>{if(item.photo.src&&img.src!==item.photo.src)img.src=item.photo.src;else dropItem(item);});
        btn.append(img);
        btn.addEventListener('click',()=>showSlide(i));
        thumbBtns.push(btn);thumbs.append(btn);
      });
    }
    const foot=node('div','','real-photo-foot'), meta=node('small'), links=node('div','','real-photo-links');
    foot.append(meta,links);
    function dropItem(item,failed=true){
      const at=items.indexOf(item);if(at<0)return;
      if(failed)markPhotoFailed(item.part,item.photo);
      items=items.filter(x=>x!==item);
      thumbBtns[at]?.remove();thumbBtns.splice(at,1);
      if(nav)nav.hidden=items.length<2;
      if(thumbs)thumbs.hidden=nav?.hidden;
      if(!items.length){dialog.close();return;}
      if(at===index)showSlide(Math.min(index,items.length-1));
      else{
        if(at<index)index--;
        if(counter)counter.textContent=(index+1)+' / '+items.length;
        thumbBtns.forEach((btn,i)=>{
          if(i===index)btn.setAttribute('aria-current','true');else btn.removeAttribute('aria-current');
          btn.setAttribute('aria-label','Foto '+(i+1)+' de '+items.length+': '+items[i].photo.source);
        });
      }
    }
    function showSlide(target,loadNow=true){
      if(full&&!full.complete)full.src='';
      full=null;index=(target+items.length)%items.length;
      const {part,photo,preview,previewSrc}=items[index];
      title.textContent=partName(part);setZoomed(false);
      const small=preview?preview.cloneNode(false):node('img');
      small.className='';small.removeAttribute('srcset');small.removeAttribute('sizes');
      small.src=previewSrc||photo.thumb;
      small.alt='Foto de '+partName(part)+' ('+photo.source+')';small.loading='eager';small.referrerPolicy='no-referrer';
      small.addEventListener('error',()=>{if(!(full?.complete&&full.naturalWidth>0)&&items[index]?.photo===photo)dropItem(items[index]);},{once:true});
      frame.replaceChildren(small);status.hidden=true;status.textContent='';
      if(photo.src&&photo.src!==small.src){
        full=node('img');full.alt='Foto de '+partName(part)+' ('+photo.source+')';
        full.referrerPolicy='no-referrer';full.decoding='async';
        status.textContent='Cargando alta resolución…';status.hidden=false;
        const req=full;
        req.addEventListener('load',()=>{if(dialog.isConnected&&full===req){frame.replaceChildren(req);status.hidden=true;status.textContent='';}},{once:true});
        req.addEventListener('error',()=>{if(dialog.isConnected&&full===req){status.textContent='Vista previa';status.hidden=false;}},{once:true});
        if(loadNow)req.src=photo.src;
      }
      if(counter)counter.textContent=(index+1)+' / '+items.length;
      live.textContent='Foto '+(index+1)+' de '+items.length+', '+photo.source;
      thumbBtns.forEach((btn,i)=>{
        if(i===index)btn.setAttribute('aria-current','true');else btn.removeAttribute('aria-current');
      });
      meta.textContent=part.reference+' · '+categories[part.type]+' · '+photo.source;
      links.replaceChildren();
      if(online){
        const a=node('a','Ver ficha');a.href=partPagePath(part);a.setAttribute('aria-label','Ver ficha técnica de '+partName(part));links.append(a);
      }
      if(photo.kind==='feed'&&photo.url)links.append(extLink('Ver oferta en '+photo.merchant,photo.url,'Ver oferta de '+partName(part)+' en '+photo.merchant+', enlace de afiliado','','sponsored noopener noreferrer'));
      else if(photo.src)links.append(extLink('Imagen original',photo.src,'Imagen original de '+partName(part)));
    }
    showSlide(index,false);
    dialog.append(title,controls,stage,...(thumbs?[thumbs]:[]),...(nav?[nav]:[]),foot,live);
    // Al caducar una oferta con el visor abierto, su foto y enlace salen.
    photoDialogRefresh=now=>{
      let dropped=false;
      for(const item of [...items]){
        if(item.photo.kind!=='feed')continue;
        const alive=feedPhotosFor(item.part,undefined,now).some(f=>f.merchantId===item.photo.merchantId&&f.url===item.photo.url);
        if(!alive){dropped=true;dropItem(item,false);}
      }
      if(dropped&&items.length)showSlide(index);
    };
    dialog.addEventListener('close',()=>{photoDialogRefresh=null;if(full&&!full.complete)full.src='';dialog.remove();},{once:true});
    dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close();});
    if(items.length>1)dialog.addEventListener('keydown',e=>{
      if(e.key==='ArrowLeft'){e.preventDefault();showSlide(index-1);}
      else if(e.key==='ArrowRight'){e.preventDefault();showSlide(index+1);}
    });
    document.body.append(dialog);dialog.showModal();
    zoomBtn.focus({preventScroll:true});
    if(full)full.src=items[index].photo.src;
  }
  function cardPhotoArea(part){
    const area=node('div','','real-card-photo-area');area.dataset.photoState='empty';
    const placeholder=()=>{
      const mark=node('div','','real-card-photo-placeholder');
      mark.setAttribute('aria-hidden','true');
      mark.append(makeSlotIcon(part.type),node('span',categories[part.type]));
      return mark;
    };
    const mountZoom=photo=>{
      area.dataset.photoState='ready';
      const photos=partPhotos(part);
      area.dataset.feedPhoto=photos.filter(f=>f.kind==='feed').map(f=>f.merchantId).join(',');
      if(photo.dataset.feedUrl&&photos.length<2){
        photo.alt='Foto de '+partName(part)+' en '+photo.dataset.feedMerchant;
        area.replaceChildren(feedLink(part,photo,'real-photo-feed-link'));return;
      }
      const zoom=node('button','','real-photo-zoom'), icon=node('span',photos.length>1?photos.length+' fotos':'⤢');
      zoom.type='button';
      zoom.setAttribute('aria-label',(photos.length>1?'Ver '+photos.length+' fotos de ':'Ampliar foto de ')+partName(part));
      photo.alt='';icon.setAttribute('aria-hidden','true');
      if(photos.length>1)icon.className='real-photo-count';
      zoom.append(photo,icon);
      zoom.addEventListener('click',()=>enlargePhoto(part,photo,photos.length>1?ownPhotoGallery(part,photo):photoGallery(grid,'.real-card[data-part-id]','partId','button.real-photo-zoom img')));
      area.replaceChildren(zoom);
    };
    const photo=partPhoto(part,'real-card-photo',()=>{area.dataset.photoState='empty';area.replaceChildren(placeholder());});
    area.append(placeholder());
    if(photo){
      if(photo.complete&&photo.naturalWidth>0)mountZoom(photo);
      else{area.dataset.photoState='loading';photo.addEventListener('load',()=>mountZoom(photo),{once:true});area.append(photo);}
    }
    return area;
  }
  function renderPriceDialog(part,now){
    const {ranked,unranked,status}=pricesFor(part,undefined,now);
    const bestTotal=ranked.length?ranked[0].total:null;
    const tiedAtBest=bestTotal!==null&&ranked.filter(o=>o.total===bestTotal).length>1;
    $('#real-price-part').textContent=partName(part)+' · '+part.reference;
    priceMessage.textContent=status==='empty'?(unranked.length?'Hay precios del comercio, pero falta el envío. No se pueden ordenar por total.':'No hay ofertas verificadas para esta referencia. No podemos calcular un precio todavía.'):
      status==='one'?'Solo una tienda ('+ranked[0].merchant+') tiene total con envío disponible. Aún no se puede comparar entre tiendas.':
      status==='tie'?'Empate en el menor coste total ('+formatEur(bestTotal)+').':
      'Menor coste total en '+ranked[0].merchant+' ('+formatEur(bestTotal)+'). Ofertas ordenadas por coste total.';
    priceRows.replaceChildren(...[...ranked,...unranked].map(offer=>{
      const item=node('li','','real-price-offer');
      const isBest=offer.total!==null&&offer.total===bestTotal;
      if(isBest)item.dataset.best='true';
      const head=node('div','','real-price-offer-head');
      head.append(node('strong',offer.merchant,'real-price-merchant'));
      if(isBest){
        const badge=node('span',tiedAtBest?'Empate en menor total':'Menor total','real-price-badge');
        badge.dataset.kind='best';
        head.append(badge);
      }else if(offer.total!==null&&bestTotal!==null){
        head.append(node('span','+'+formatEur(offer.total-bestTotal),'real-price-diff'));
      }else{
        const badge=node('span','Envío por confirmar','real-price-badge');
        badge.dataset.kind='pending';
        head.append(badge);
      }
      item.append(head);
      const sellerLine='Vendido por '+offer.seller;
      item.append(node('span',sellerLine));
      const values=node('dl');
      for(const [label,value] of [['Producto (IVA incluido)',formatEur(offer.priceCents)],['Envío',offer.shippingCents===null?'Por confirmar':formatEur(offer.shippingCents)],['Total',offer.total===null?'No disponible':formatEur(offer.total)]]){
        const group=node('div');group.append(node('dt',label),node('dd',value));values.append(group);
      }
      item.append(values);
      const meta=node('div','','real-price-offer-meta');
      const sourceNote=offer.priceSource==='feed'?' · Feed de tienda':'';
      meta.append(node('small','En stock'+sourceNote+' · Consultado: '+checkedAt.format(offer.at)));
      if(offer.affiliate===true)meta.append(node('small','Enlace de afiliado'));
      item.append(meta);
      if(online)item.append(extLink('Ver oferta en '+offer.merchant,offer.url,'Ver oferta en '+offer.merchant+(offer.affiliate===true?', enlace de afiliado':''),'button muted real-price-offer-link',offer.affiliate===true?'sponsored noopener noreferrer':'noopener noreferrer'));
      return item;
    }));
    priceRows.hidden=priceRows.childElementCount===0;
    if(priceAmazon){
      const amazon=priceRows.hidden?amazonAction(part):null;
      if(amazon){
        priceAmazon.replaceChildren(node('p','Amazon.es · Sin precio ni stock verificados · Enlace de afiliado','subtle compact'),amazon);
        priceAmazon.hidden=false;
      }else{
        priceAmazon.replaceChildren();
        priceAmazon.hidden=true;
      }
    }
  }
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
  function returnFromReview(event){
    if(!isPlainLinkActivation(event))return;
    const hash=event.currentTarget.getAttribute('href');
    const last=hash==='#real-builder'?lastBuilderReviewFocus:lastCatalogFocus;
    const target=last?.isConnected&&last.getClientRects().length&&
      !last.matches(':disabled')&&!last.closest('[inert]')?last:hash==='#real-builder'?builderReviewLink:search;
    try{history.replaceState(history.state,'',hash);}catch{return;}
    event.preventDefault();
    setReviewReturn(false);
    target.scrollIntoView({behavior:'instant',block:'center',inline:'nearest'});
    target.focus({preventScroll:true});
  }
  reviewReturn.addEventListener('click',returnFromReview);
  inlineReviewReturn.addEventListener('click',returnFromReview);
  const advanced=$('#real-advanced'), advancedToggle=$('#real-advanced-toggle'), advancedCount=$('#real-advanced-count');
  advanced.open=document.defaultView?.matchMedia?.('(min-width: 701px)').matches??true;
  // The original controls remain the source of values for filtering and saved searches.
  const partFilterChoices=new Map();
  const partFilterLabels={
    storage:{'':'Todas',nvme:'NVMe','nvme-2230':'NVMe 2230','nvme-2242':'NVMe 2242','sata-25':'SATA 2,5″','sata-35':'SATA 3,5″'},
    'storage-capacity':{'':'Sin mínimo'},
    'psu-form':{'':'Cualquiera'},
    'psu-watts':{'':'Sin mínimo'},
    'psu-case':{'':'Sin límite de caja'},
    'board-socket':{'':'Cualquiera'},
    'board-memory':{'':'Cualquiera'},
    'board-form':{'':'Cualquiera',case:'Admitido por mi caja'},
    'ram-generation':{'':'Cualquiera'},
    'ram-capacity':{'':'Sin mínimo'},
    'ram-modules':{'':'Cualquiera'},
    'cooling-kind':{'':'Cualquiera',liquid:'Líquida AIO'},
    'radiator-size':{'':'Cualquiera'},
    'case-board':{'':'Cualquiera'},
    'gpu-connector':{'':'Cualquiera',none:'Sin cable',unknown:'No documentado'},
    compatible:{'':'Todas',warn:'Sin conflictos',strict:'Sin conflictos ni avisos'}
  };
  for(const [key,shortLabels] of Object.entries(partFilterLabels)){
    const select=$('#real-'+key), label=select.closest('label');
    const title=[...label.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent).join('').trim();
    const group=node('div','','real-filter-choices'), heading=node('span',title,'real-filter-choice-title');
    group.id=label.id;
    group.hidden=label.hidden;
    group.setAttribute('role','radiogroup');
    heading.id=select.id+'-choice-label';
    group.setAttribute('aria-labelledby',heading.id);
    const description=select.getAttribute('aria-describedby');
    if(description)group.setAttribute('aria-describedby',description);
    const choices=node('div','','real-filter-choice-list');
    const entries=[...select.options].map(option=>{
      const pill=node('label','','real-filter-choice');
      const radio=node('input'), copy=node('span');
      radio.type='radio';
      radio.name=select.id+'-choice';
      radio.value=option.value;
      radio.addEventListener('change',()=>{
        if(!radio.checked)return;
        select.value=radio.value;
        resetPage();
      });
      pill.append(radio,copy);
      choices.append(pill);
      return {option,radio,copy};
    });
    select.hidden=true;
    group.append(heading,choices,select);
    label.replaceWith(group);
    partFilterChoices.set(select,{entries,shortLabels});
  }
  function syncPartFilterChoices(){
    for(const {entries,shortLabels} of partFilterChoices.values()){
      for(const {option,radio,copy} of entries){
        radio.checked=option.selected;
        radio.disabled=option.disabled;
        const full=option.textContent.trim();
        const short=Object.hasOwn(shortLabels,option.value)?shortLabels[option.value]:full.replace(/ o más$/,'+');
        if(copy.textContent!==short)copy.textContent=short;
      }
    }
  }
  function partFilterFocus(control){
    return partFilterChoices.get(control)?.entries.find(({radio})=>radio.checked&&!radio.disabled)?.radio??control;
  }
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
  let replacementType=null, quickFilterSlot=null, lastSwap=null, alternativesFromSummary=false;
  const comparison=$('#real-comparison'), comparisonTitle=$('#real-comparison-title');
  const compareTable=$('#real-compare-table'), compareJump=$('#real-compare-jump'), compareStatus=$('#real-compare-status'), compareBar=$('#real-compare-bar');
  const differences=$('#real-compare-differences'), differencesLabel=$('#real-compare-differences-label');
  const compareNav=$('#real-compare-nav'), compareLeft=$('#real-compare-left'), compareRight=$('#real-compare-right');
  const compareCurrent=$('#real-compare-current'),compareColumn=$('#real-compare-column');
  const rootDocument=document;
  const isActiveView=()=>typeof document!=='undefined'&&document===rootDocument;
  let gamingMod=null, gamingLoadPromise=null;
  let cpuGamingMod=null, cpuGamingLoadPromise=null;
  function loadGamingModule(){
    if(gamingMod)return Promise.resolve(gamingMod);
    if(gamingLoadPromise)return gamingLoadPromise;
    const hadSize=realById.size, hadImages=isImagesLoaded(), hadFull=isFullCatalogLoaded();
    gamingLoadPromise=import('./gaming.js?v=3.39').then(mod=>{
      gamingMod=mod;
      if(isActiveView()&&(realById.size!==hadSize||isImagesLoaded()!==hadImages||isFullCatalogLoaded()!==hadFull))onCatalogHydrated();
      return mod;
    }).finally(()=>{gamingLoadPromise=null;});
    return gamingLoadPromise;
  }
  function loadCpuGamingModule(){
    if(cpuGamingMod&&gamingMod)return Promise.resolve({gaming:gamingMod,cpu:cpuGamingMod});
    if(cpuGamingLoadPromise)return cpuGamingLoadPromise;
    cpuGamingLoadPromise=Promise.all([loadGamingModule(),import('./cpu-gaming.js?v=3.39')]).then(([gaming,cpu])=>{
      cpuGamingMod=cpu;
      return {gaming,cpu};
    }).finally(()=>{cpuGamingLoadPromise=null;});
    return cpuGamingLoadPromise;
  }
  function syncBrandOptions(){
    const current=brand.value;
    const all=node('option','Todas las marcas');
    all.value='';
    brand.replaceChildren(all,...realBrands.map(name=>{
      const option=node('option',name);
      option.value=name;
      return option;
    }));
    if(current&&realBrands.includes(current))brand.value=current;
  }
  syncBrandOptions();
  const realKey='piezaclave-real-v1';
  const presetButtons=[...document.querySelectorAll('[data-real-preset]')];
  const builderIdentity=$('#real-builder-identity');
  const presetName=button=>button.getAttribute('aria-label')||button.querySelector('strong')?.textContent||'';
  const presetUndo=$('#real-preset-undo'), presetStatus=$('#real-preset-status');
  const presetPreview=$('#real-preset-preview'), presetPreviewToggle=$('#real-preset-preview-toggle');
  const presetChoice=$('#real-preset-preview-choice'), presetPreviewCount=$('#real-preset-preview-count');
  const presetPreviewParts=$('#real-preset-preview-parts'), presetPreviewChecks=$('#real-preset-preview-checks');
  const presetPreviewApply=$('#real-preset-preview-apply');
  const presetMissingTypes=preset=>[...new Set(Object.entries(preset).filter(([slot,id])=>
    typeof id==='string'&&id!==emptySlot&&!realById.has(id)&&!isTypeLoaded(slotPartType(slot))
  ).map(([slot])=>slotPartType(slot)))];
  const presetAvailable=preset=>Object.entries(preset).every(([slot,id])=>{
    if(typeof id!=='string'||id===emptySlot)return true;
    const part=realById.get(id);
    return Boolean(part)&&part.type===slotPartType(slot)&&!part.browseOnly;
  });
  let presetRequestToken=0, pendingPresetButton=null, presetPreviewRequestToken=0, pendingPresetPreviewKey=null;
  function cancelPendingPreset(){
    presetRequestToken++;
    if(pendingPresetButton){
      pendingPresetButton.removeAttribute('aria-busy');
      pendingPresetButton=null;
    }
    if(presetStatus.textContent==='Cargando ejemplo…')presetStatus.textContent='';
  }
  function finishPendingPreset(button){
    if(pendingPresetButton===button)pendingPresetButton=null;
    button.removeAttribute('aria-busy');
  }
  function cancelPendingPresetPreview(){
    presetPreviewRequestToken++;
    pendingPresetPreviewKey=null;
    presetPreviewApply.removeAttribute('aria-busy');
    presetPreviewApply.disabled=true;
  }
  let previousPresetSelection=null, lastPresetButton=null, previousSavedLoad=null;
  let rawStoredSelection=null, pendingStoredSelection=null, userModifiedSelection=false;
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
  let chosen=normalizeRealSelection(missingSelectionChunks.length?undefined:rawStoredSelection);
  if(missingSelectionChunks.length)pendingStoredSelection=rawStoredSelection;
  let checkCandidate=realCandidateChecker(chosen);
  const refreshCandidateChecker=()=>{checkCandidate=realCandidateChecker(chosen,{slot:replacementType});};
  const targetSlotFor=partType=>replacementType&&slotPartType(replacementType)===partType?replacementType:partType;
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
    cancelPendingPreset();
    if(!upgrade.allows(next))return false;
    userModifiedSelection=true;
    for(const type of realSlotsFor(chosen,next))if(chosen[type]!==next[type])modifiedSelectionSlots.add(type);
    if(!hasSecondaryStorage(next)&&Object.values(realPresets).some(preset=>Object.keys(categories).every(type=>next[type]===preset[type])))
      for(const type of Object.keys(categories))modifiedSelectionSlots.add(type);
    const focusedId=document.activeElement?.dataset?.realId;
    if(realSlotsFor(chosen,next).some(type=>chosen[type]!==next[type])){
      beforeGaming=null;gameUndo.hidden=true;gameStatus.textContent='';
      beforeEmpty=null;undoEmpty.hidden=true;summaryUndo.hidden=true;
      if(!keepRemoved){removedStack=[];summaryUndoRemove.hidden=true;}
      previousPresetSelection=null;lastPresetButton=null;
      if(previousFileLoad){previousFileLoad=null;fileUndo.hidden=true;fileStatus.textContent='';}
      previousSharedLoad=null;
      sharedUndo.hidden=true;sharedStatus.textContent='';
      presetUndo.hidden=true;presetStatus.textContent='';
      if(previousSavedLoad){previousSavedLoad=null;syncSavedLoadUndo();realSavedStatus.textContent='';}
    }
    const swap=fromCard && replacementType===fromCard && chosen[fromCard]!==next[fromCard];
    if(swap)lastSwap={type:fromCard,before:chosen[fromCard],fromComparison};
    else if(!fromCard || fromCard!==replacementType)lastSwap=null;
    chosen=next;
    syncGameButton();
    budgetView.render(chosen);
    if(!lastSwap)replacementStatus.textContent='';
    buildCopyLink.hidden=true;buildCopyStatus.textContent='';
    copyListText.hidden=true;copyListText.value='';copyListStatus.textContent='';
    checkCandidate=realCandidateChecker(chosen,{slot:replacementType});
    upgrade.refresh();
    if(!upgrade.drafting)try{
      const stored={...chosen};
      if(pendingStoredSelection)for(const [slot,id] of Object.entries(pendingStoredSelection))
        if(typeof id==='string'&&!modifiedSelectionSlots.has(slot))stored[slot]=id;
      localStorage.setItem(realKey,JSON.stringify(stored));
    }catch{/* sigue funcionando sin persistencia */}
    if(compatible.value){
      showParts();
      if(focusedId){
        const replacement=[...grid.querySelectorAll('button[data-real-id]')].find(button=>button.dataset.realId===focusedId);
        (replacement??search).focus({preventScroll:true});
      }
    }else showSelection();
    drawRealBuildDifference();
    if(fileSelection)showFilePreview();
    if(sharedBuild&&!sharedPanel.hidden)showSharedDifferences();
    if(fromCard&&chosen[fromCard]&&chosen[fromCard]!==emptySlot){
      const timing=firstPartSelectedTracked?{}:{seconds_since_load:Math.max(0,Math.round((Date.now()-analyticsStartedAt)/1000))};
      firstPartSelectedTracked=true;
      trackEvent('part_selected',{part_type:fromCard,part_id:chosen[fromCard],source:fromComparison?'comparison':'catalog',...timing});
    }
    return true;
  }
  const budgetView=setupBudget(realById,chosen);
  const partName=part=>part?part.brand+' '+part.model:'Sin elegir';
  const upgrade=setupUpgrade(realById,budgetView,partName,()=>chosen,setSelection,makeSlotIcon,()=>gamingMod,loadGamingModule,()=>prefetchCatalog());
  const showTrial=setupChangeTrial(budgetView,partName);
  const coverage=$('#real-coverage');
  function updateCoverage(){
    if(!isFullCatalogLoaded()){coverage.hidden=true;return;}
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
  const compareShare=$('#real-compare-share'), compareShareStatus=$('#real-compare-share-status'), compareShareLink=$('#real-compare-share-link');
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
    if(view)target.style.setProperty('--real-anchor-dock-offset',Math.ceil(resultsDockOffset(view))+'px');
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
    link.addEventListener('click',event=>{
      prefetchCatalog();
      if(!isPlainLinkActivation(event))return;
      setReviewReturn(link===builderReviewLink?link:null);
      updateRealAnchorOffset(buildTitle);
    });
  }
  function finishSharedBuild(){
    sharedPanel.hidden=true;
    try{
      const url=new URL(location.href);
      url.searchParams.delete(realBuildParam);
      history.replaceState(null,'',url);
    }catch{/* se puede cerrar sin modificar la URL */}
    updateRealAnchorOffset(buildTitle);
    buildTitle.focus();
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
    buildTitle.focus();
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

  const realSavedKey='piezaclave-real-builds-v1';
  const realSavedForm=$('#real-saved-form'), realSavedName=$('#real-saved-name'), realSavedStatus=$('#real-saved-status');
  const realSavedPanel=$('#real-saved'), realSavedCopyLink=$('#real-saved-copy-link');
  const realOutputPanel=$('#real-output');
  const savedFileJump=$('#real-saved-file-jump'), savedFileReturn=$('#real-file-saved-return');
  for(const [link,panel] of [[$('#real-saved-jump'),realSavedPanel],[$('#real-output-jump'),realOutputPanel]]){
    link.addEventListener('click',event=>{
      prefetchCatalog();
      if(!isPlainLinkActivation(event))return;
      if(panel===realOutputPanel)savedFileReturn.hidden=true;
      panel.open=true;
      updateRealAnchorOffset(panel.querySelector('summary'));
    });
  }
  savedFileJump.addEventListener('click',event=>{
    prefetchCatalog();
    if(!isPlainLinkActivation(event))return;
    realOutputPanel.open=true;
    savedFileReturn.hidden=false;
    updateRealAnchorOffset($('#real-file-choose'));
  });
  savedFileReturn.addEventListener('click',event=>{
    prefetchCatalog();
    if(!isPlainLinkActivation(event))return;
    realSavedPanel.open=true;
    updateRealAnchorOffset(savedFileJump);
    savedFileReturn.hidden=true;
  });
  let rawStoredSaved=null, pendingStoredSaved=null, userModifiedSaved=false;
  try{rawStoredSaved=JSON.parse(localStorage.getItem(realSavedKey));}catch{/* solo sesión */}
  if(Array.isArray(rawStoredSaved)&&rawStoredSaved.some(entry=>codeNeedsCatalog(entry?.code))){
    pendingStoredSaved=rawStoredSaved;
  }
  let realSaved=pendingStoredSaved?[]:normalizeRealSavedBuilds(rawStoredSaved);
  const diffPanel=$('#real-build-difference'), diffLink=$('#real-compare-saved-link');
  const diffBase=$('#real-diff-base'), diffTarget=$('#real-diff-target');
  const diffSwap=$('#real-diff-swap'), diffSwapStatus=$('#real-diff-swap-status');
  const diffSummary=$('#real-diff-summary'), diffParts=$('#real-diff-parts'), diffChecks=$('#real-diff-checks');
  const diffNav=$('#real-diff-nav');
  const diffOptions=()=>[
    {value:'current',shortName:'Montaje actual',state:chosen},
    ...realSaved.map(entry=>({value:'saved:'+buildNameKey(entry.name),shortName:entry.name,state:parseRealBuildCode(entry.code)}))
  ];
  function updateRealBuildDifferenceOptions(rename=null){
    const firstCopy=diffPanel.hidden&&realSaved.length>0;
    diffPanel.hidden=diffLink.hidden=realSaved.length===0;
    const choices=diffOptions();
    for(const [select,fallback] of [[diffBase,'current'],[diffTarget,choices[1]?.value??'current']]){
      const remembered=rename&&select.value==='saved:'+buildNameKey(rename.before)?'saved:'+buildNameKey(rename.after):select.value;
      const optionFor=(choice,label)=>{const option=node('option',label);option.value=choice.value;return option;};
      const [current,...saved]=choices;
      const group=node('optgroup');
      group.label='Montajes guardados';
      group.append(...saved.map(choice=>optionFor(choice,choice.shortName)));
      select.replaceChildren(optionFor(current,'Actual'),...(saved.length?[group]:[]));
      select.value=!firstCopy&&choices.some(p=>p.value===remembered)?remembered:fallback;
    }
    drawRealBuildDifference();
  }
  function drawRealBuildDifference(){
    diffSwapStatus.textContent='';
    if(diffPanel.hidden){diffChecks.replaceChildren();return;}
    const choices=diffOptions();
    const a=choices.find(p=>p.value===diffBase.value), b=choices.find(p=>p.value===diffTarget.value);
    const diff=a&&b?realBuildDiff(a.state,b.state):null;
    diffSwap.disabled=!diff||a.value===b.value;
    if(!diff)return;
    budgetView.compare(a.state,b.state);
    const count=diff.differences.length;
    diffSummary.textContent=count===0?'No cambia ninguna pieza.':count===1?'Cambia 1 de '+diff.total+' categorías.':count+' de '+diff.total+' categorías cambian.';
    const shortcuts=[];
    diffParts.replaceChildren(...diff.differences.map(({type,from,to})=>{
      const item=node('li'), pair=node('dl','','real-diff-pair');
      const heading=node('h4',slotLabels[type],'real-diff-part-title');
      heading.tabIndex=-1;
      heading.id='real-diff-part-'+type;
      for(const [side,choice,part] of [['A',a,from],['B',b,to]]){
        const column=node('div','','real-diff-side');
        column.dataset.side=side;
        const value=node('dd',partName(part));
        if(part&&part.reference!==part.model)value.append(node('small',part.reference,'subtle'));
        column.append(node('dt',side+' · '+choice.shortName),value);
        pair.append(column);
      }
      if(count>1){
        const shortcut=node('button',slotLabels[type],'button muted');
        shortcut.type='button';
        shortcut.setAttribute('aria-controls',heading.id);
        shortcut.addEventListener('click',()=>focusSavedDifferenceAnchor(heading));
        shortcuts.push(shortcut);
      }
      item.append(heading,pair);
      return item;
    }));
    diffNav.replaceChildren(...shortcuts);
    diffNav.hidden=shortcuts.length===0;
    const previousChecks=[...diffChecks.children];
    diffChecks.replaceChildren(...[['A',a,diff.checksA],['B',b,diff.checksB]].map(([side,choice,checks],index)=>{
      const result=node('details'), previous=previousChecks[index];
      result.dataset.build=choice.value;
      if(previous?.dataset.build===choice.value)result.open=previous.open;
      const status=[];
      const issueCount=checks.issues.length, warningCount=checks.warnings.length;
      if(issueCount)status.push(issueCount===1?'1 incompatibilidad':issueCount+' incompatibilidades');
      if(warningCount)status.push(warningCount===1?'1 aviso pendiente':warningCount+' avisos pendientes');
      const summary=node('summary');
      const outcome=node('span',status.join(' · ')||'Sin incidencias','real-diff-check-outcome');
      outcome.dataset.level=issueCount?'issue':warningCount?'warning':'clear';
      summary.append(document.createTextNode(side+' · '+choice.shortName+': '),outcome);
      result.append(summary);
      for(const [kind,label,notes] of [['issue','Incompatibilidades',checks.issues],['warning','Avisos pendientes',checks.warnings]]){
        if(!notes.length)continue;
        const group=node('div','','real-diff-check-group');
        group.dataset.kind=kind;
        const heading=node('h5',label), list=node('ul');
        heading.id='real-diff-'+side.toLowerCase()+'-'+kind;
        list.setAttribute('aria-labelledby',heading.id);
        list.append(...notes.map(note=>node('li',note)));
        group.append(heading,list);
        result.append(group);
      }
      if(!checks.issues.length&&!checks.warnings.length)result.append(node('p','Sin conflictos en las comprobaciones básicas.','subtle compact'));
      return result;
    }));
  }
  diffBase.addEventListener('change',drawRealBuildDifference);
  diffTarget.addEventListener('change',drawRealBuildDifference);
  diffSwap.addEventListener('click',()=>{
    if(diffSwap.disabled)return;
    const checksOpen=[...diffChecks.children].map(section=>section.open);
    const before=diffBase.value;
    diffBase.value=diffTarget.value;
    diffTarget.value=before;
    drawRealBuildDifference();
    // Disclosures follow their builds when the columns switch sides.
    [...diffChecks.children].forEach((section,index)=>{section.open=checksOpen[1-index]??false;});
    const choices=diffOptions();
    const a=choices.find(choice=>choice.value===diffBase.value);
    const b=choices.find(choice=>choice.value===diffTarget.value);
    if(a&&b)diffSwapStatus.textContent='Orden invertido. A: '+a.shortName+'. B: '+b.shortName+'.';
  });
  const diffReturn=$('#real-diff-return'), diffHeading=$('#real-build-difference-title');
  let diffReturnEntry=null;
  function setSavedComparisonReturn(entry){
    diffReturnEntry=entry;
    diffReturn.textContent=entry?'Copia guardada':'Mis montajes';
    diffReturn.setAttribute('aria-label',entry?'Volver a la copia guardada':'Volver a mis montajes');
  }
  function showSavedComparison(entry){
    setSavedComparisonReturn(entry);
    if(entry){
      diffBase.value='current';
      diffTarget.value='saved:'+buildNameKey(entry.name);
      drawRealBuildDifference();
    }
    diffPanel.open=true;
    focusSavedDifferenceAnchor(diffHeading);
  }
  function focusSavedDifferenceAnchor(target){
    updateRealAnchorOffset(target);
    target.focus({preventScroll:true});
    target.scrollIntoView({block:'start'});
  }
  diffLink.addEventListener('click',event=>{event.preventDefault();showSavedComparison(null);});
  diffReturn.addEventListener('click',()=>{
    realSavedPanel.open=true;
    const rowAction=diffReturnEntry&&savedLoadRow(diffReturnEntry)?.querySelector('.real-saved-compare');
    focusSavedDifferenceAnchor(rowAction||(diffLink.hidden?$('#real-saved-title'):diffLink));
  });

  function persistRealSaved(){
    userModifiedSaved=true;
    try{
      let stored=realSaved;
      if(pendingStoredSaved){
        const keys=new Set(realSaved.map(entry=>buildNameKey(entry.name)));
        const extras=pendingStoredSaved.filter(entry=>typeof entry?.name==='string'&&typeof entry?.code==='string'&&!keys.has(buildNameKey(entry.name)));
        stored=[...realSaved,...extras];
      }
      localStorage.setItem(realSavedKey,JSON.stringify(stored));return true;
    }catch{return false;}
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
    if(!setSelection(before))return;
    realSavedStatus.textContent='Montaje anterior recuperado.';
    (savedLoadRow(entry)?.querySelector('.real-saved-load')??realSavedName).focus();
  });
  function markCurrentRealSaved(){
    if(!realSavedList.children.length)return;
    const currentCode=serializeRealBuildCode(chosen);
    for(const row of realSavedList.children){
      const active=row.dataset.buildCode===currentCode;
      row.dataset.current=String(active);
      const status=row.querySelector('.real-saved-state');
      const saved=parseRealBuildCode(row.dataset.buildCode);
      const count=saved?incomingBuildEntries(saved,true).length:0;
      const label=active?'En uso':count===1?'1 pieza distinta':count+' piezas distintas';
      if(status.textContent!==label)status.textContent=label;
    }
  }
  const renameDialog=$('#real-rename-dialog'), renameName=$('#real-rename-name'), renameError=$('#real-rename-error');
  let renamingEntry=null;
  function resetRenameError(){
    renameName.removeAttribute('aria-invalid');
    renameError.textContent='';
  }
  function showRenameError(message){
    renameName.setAttribute('aria-invalid','true');
    renameError.textContent=message;
    renameName.focus();
  }
  function startRename(entry){
    renamingEntry=entry;
    renameName.value=entry.name;
    resetRenameError();
    renameDialog.showModal();
    renameName.select();
  }
  $('#real-rename-cancel').addEventListener('click',()=>renameDialog.close());
  renameDialog.addEventListener('close',()=>{if(!renameDialog.open)renamingEntry=null;});
  renameName.addEventListener('input',resetRenameError);
  $('#real-rename-form').addEventListener('submit',event=>{
    event.preventDefault();
    const entry=renamingEntry, name=normalizeBuildName(renameName.value), key=buildNameKey(name);
    if(!entry||!realSaved.includes(entry)){renameDialog.close();return;}
    if(!name){showRenameError('Escribe un nombre de hasta 40 caracteres.');return;}
    if(realSaved.some(item=>item!==entry&&buildNameKey(item.name)===key)){
      showRenameError('Ya existe un montaje con ese nombre. Elige otro.');
      return;
    }
    const before=entry.name;
    renameDialog.close();
    if(before===name)return;
    entry.name=name;
    const saved=persistRealSaved();
    drawRealSaved({before,after:name});
    (savedLoadRow(entry)?.querySelector('.real-saved-rename')??realSavedName).focus();
    realSavedStatus.textContent=saved?'Montaje renombrado: '+name+'.':'Renombrado solo en esta sesión; no se pudo actualizar el guardado.';
  });

  function drawRealSaved(rename=null){
    if(diffReturnEntry&&!realSaved.includes(diffReturnEntry))setSavedComparisonReturn(null);
    realSavedCopyLink.hidden=true;
    $('#real-saved-count').textContent=realSaved.length+' de '+savedBuildLimit;
    $('#real-saved-empty').hidden=realSaved.length>0;
    const expanded=new Set([...realSavedList.children].filter(row=>row.querySelector('.real-saved-parts')?.open).map(row=>rename&&row.dataset.buildName===rename.before?rename.after:row.dataset.buildName));
    realSavedList.replaceChildren(...realSaved.map((entry,index)=>{
      const state=parseRealBuildCode(entry.code), line=node('li','','saved-build-row');
      line.dataset.buildCode=entry.code;
      line.dataset.buildName=entry.name;
      const info=node('div','','saved-build-info');
      const identity=node('div','','real-saved-identity');
      const status=node('span','','real-saved-state');
      status.id='real-saved-state-'+index;
      identity.append(node('strong',entry.name),status);
      const parts=node('dl','','real-saved-specs');
      for(const type of ['cpu','gpu','case']){
        const pair=node('div');
        pair.append(node('dt',categories[type]),node('dd',partName(realById.get(state[type]))));
        parts.append(pair);
      }
      const full=node('details','','real-saved-parts');
      full.open=expanded.has(entry.name);
      const slots=realSlotsFor(state);
      const disclosure=node('summary',Object.keys(categories).some(type=>state[type]===emptySlot)?'Ver montaje incompleto':slots.length>8?'Ver las '+slots.length+' piezas':'Ver las 8 piezas');
      disclosure.setAttribute('aria-label',disclosure.textContent+' de '+entry.name);
      const list=node('dl','','real-saved-parts-list');
      for(const type of slots){
        const label=slotLabels[type];
        const part=realById.get(state[type]), name=partName(part);
        const row=node('div'), term=node('dt',label), value=node('dd');
        if(!part){value.textContent=name;row.append(term,value);list.append(row);continue;}
        value.append(officialLink(name,part,'Ficha oficial de '+name));
        if(part.reference!==name)value.append(node('small',part.reference,'subtle'));
        row.append(term,value);list.append(row);
      }
      full.append(disclosure,list);
      info.append(identity,parts,full);
      const controls=node('div','','saved-build-controls');
      const load=mkBtn('Cargar','part-jump real-saved-load','Cargar montaje real: '+entry.name,()=>{
        if(serializeRealBuildCode(chosen)===entry.code){realSavedStatus.textContent='Ya estás usando este montaje.';return;}
        const before={...chosen};
        if(!setSelection({...state}))return;
        previousSavedLoad={before,entry};syncSavedLoadUndo();
        trackEvent('build_loaded_saved',{pieces_count:Object.values(state).filter(id=>id!==emptySlot).length});
        realSavedStatus.textContent='Montaje real cargado: '+entry.name+'. Puedes deshacer la carga.';
      });
      load.setAttribute('aria-describedby',status.id);
      const compareSaved=mkBtn('Comparar','part-jump real-saved-compare','Comparar con mi montaje actual: '+entry.name,()=>showSavedComparison(entry));
      compareSaved.setAttribute('aria-controls',diffPanel.id);
      const copy=mkBtn('Enlace','part-jump','Copiar enlace de montaje real: '+entry.name,()=>copyRealBuild(state,realSavedStatus,realSavedCopyLink));
      copy.hidden=!catalogBuildUrl(state,location.href);
      const renameButton=mkBtn('Renombrar','part-jump real-saved-rename','Renombrar montaje: '+entry.name,()=>startRename(entry));
      renameButton.setAttribute('aria-haspopup','dialog');
      const remove=mkBtn('Eliminar','part-jump','Eliminar montaje real: '+entry.name,()=>{
        if(!confirm('¿Eliminar el montaje real guardado «'+entry.name+'»?'))return;
        realSaved=realSaved.filter(item=>item!==entry);
        const saved=persistRealSaved();
        drawRealSaved();
        realSavedName.focus();
        realSavedStatus.textContent=saved?'Montaje real eliminado.':'Eliminado de esta sesión; no se pudo actualizar el guardado.';
      });
      const use=node('div','','real-saved-use');
      use.setAttribute('role','group');
      use.setAttribute('aria-label','Usar el montaje');
      use.append(load,compareSaved);
      const manage=node('div','','real-saved-manage');
      manage.setAttribute('role','group');
      manage.setAttribute('aria-label','Gestionar la copia');
      manage.append(copy,renameButton,remove);
      controls.append(use,manage);
      line.append(info,controls);
      return line;
    }));
    markCurrentRealSaved();
    syncSavedLoadUndo();
    updateRealBuildDifferenceOptions(rename);
  }
  realSavedForm.addEventListener('submit',async event=>{
    event.preventDefault();
    if(pendingStoredSaved){
      try{await ensureFullCatalog();}catch{realSavedStatus.textContent='No se pudo cargar el catálogo completo. Tu montaje guardado no se ha cambiado; inténtalo de nuevo.';return;}
      if(pendingStoredSaved){realSavedStatus.textContent='El catálogo aún no está completo. Tu montaje guardado no se ha cambiado; inténtalo de nuevo.';return;}
    }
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
    trackEvent('build_saved',{pieces_count:Object.values(chosen).filter(id=>id!==emptySlot).length});
    realSavedStatus.textContent=saved?'Montaje real guardado: '+name+'.':'Guardado solo para esta sesión: el navegador no permite guardarlo en el dispositivo.';
  });
  drawRealSaved();
  const clear=$('#real-clear'), results=$('#real-results'), emptyAction=$('#real-empty-action');
  let lastEmptyAnalytics='',lastSearchAnalytics='';
  const paging=$('#real-paging'), pageLabel=$('#real-page-label');
  const backToSearch=$('#real-back-to-search');
  const pagers=[paging,$('#real-paging-bottom')].map(nav=>({
    nav,label:nav.querySelector('[data-page-label]'),
    previous:nav.querySelector('[data-page-step="-1"]'),next:nav.querySelector('[data-page-step="1"]')
  }));
  const filterPanel=$('#real-active-filters'), filterChips=$('#real-filter-chips'), activeFilterCount=$('#real-active-filters-count');
  const replacementPanel=$('#real-replace'), replacementTitle=$('#real-replace-title');
  const dockBack=$('#real-dock-back');
  const dockBackLong=dockBack.querySelector('.real-dock-label'),dockBackShort=dockBack.querySelector('.real-dock-short');
  const replacementCurrent=$('#real-replace-current'), replacementReference=$('#real-replace-reference'), replacementStatus=$('#real-replace-status');
  const replacementUndo=$('#real-replace-undo'),replacementBack=$('#real-replace-back'),replacementReview=$('#real-replace-review');
  const jump=$('#real-replace-jump'), jumpTarget=$('#real-replace-target'), jumpPanel=$('#real-replace-switch');
  const returnToCatalog=$('#real-replace-catalog');
  let generalCatalogDraft=null, generalAdvancedOpen=null;
  const categoryFilter=$('#real-category-filter');
  let jumpContext=null;
  const alternativeDrafts=new Map();
  const defaultAlternativeCompatibility='warn';
  const technicalFilterFields=[storage,storageCapacity,psuForm,psuWatts,psuLength,psuCase,
    boardSocket,boardMemory,boardForm,ramGeneration,ramCapacity,ramModules,ramHeight,caseBoard,
    caseGpu,coolingKind,coolerHeight,radiatorSize,gpuLength,gpuConnector];
  const catalogFilterFields=[search,...technicalFilterFields,brand,era,compatible,order];
  let emptyTechnicalField=null;
  const cleanTechnical=$('#real-filter-clear-technical'), filterDone=$('#real-filter-done'), filterDoneCount=$('#real-filter-done-count');
  function readCatalogDraft(){
    return {page,values:catalogFilterFields.map(field=>field.value),selectable:selectable.checked,advancedOpen:advanced.open};
  }
  function applyCatalogDraft(draft){
    page=draft.page;
    advanced.open=draft.advancedOpen;
    catalogFilterFields.forEach((field,index)=>{field.value=draft.values[index];});
    selectable.checked=draft.selectable;
  }
  function applyAlternativeDraft(type){
    const draft=alternativeDrafts.get(type);
    if(draft)applyCatalogDraft(draft);
    else{page=1;compatible.value=defaultAlternativeCompatibility;advanced.open=false;}
  }
  for(const [type,label] of Object.entries(categories)){
    const option=node('option',label);
    option.value=type;
    jumpTarget.append(option);
  }
  function jumpToPart(event){
    const type=jumpTarget.value;
    if(!replacementType||!Object.hasOwn(categories,type)||type===replacementType)return;
    event.preventDefault();
    browseAlternatives(type,event,{fromSummary:alternativesFromSummary});
  }
  // A submit event does not retain the pointer that activated the button.
  jump.querySelector('[type=submit]').addEventListener('click',event=>{
    if(isTouchActivation(event))jumpToPart(event);
  });
  jump.addEventListener('submit',event=>{
    event.preventDefault();
    jumpToPart(event);
  });
  const slotId=type=>type===secondaryStorageSlot?(hasSecondaryStorage(chosen)?'real-ssd2-change':'real-ssd2-add'):'real-slot-'+type;
  const replacementCompare=$('#real-replace-compare'), replacementCompareNote=$('#real-replace-compare-note');
  replacementCompare.addEventListener('click',()=>{
    if(replacementType&&category.value===slotPartType(replacementType))changeComparison(chosen[replacementType]);
  });
  function showReplacementCompare(){
    if(!replacementType||category.value!==slotPartType(replacementType))return;
    const part=realById.get(chosen[replacementType]);
    replacementCompare.parentElement.hidden=!part;
    if(!part)return;
    const active=compareIds.includes(part.id);
    const restriction=compareRestriction(part);
    replacementCompare.setAttribute('aria-pressed',String(active));
    replacementCompare.setAttribute('aria-disabled',String(Boolean(restriction)));
    replacementCompareNote.textContent=restriction || (active?'Incluida en la comparación.':'Añádela sin cambiar tu montaje.');
    replacementCompareNote.classList.toggle('visually-hidden',!restriction);
  }
  function reviewCountLabel(issues,warnings){
    if(issues.length)return issues.length===1?'1 conflicto':issues.length+' conflictos';
    if(warnings.length)return warnings.length===1?'1 comprobación pendiente':warnings.length+' comprobaciones pendientes';
    return 'Sin conflictos detectados';
  }
  function restoreGeneralAdvanced(){
    if(generalAdvancedOpen!==null)advanced.open=generalAdvancedOpen;
    generalAdvancedOpen=null;
  }
  function updateAlternativeReturn(){
    const fromSummary=Boolean(replacementType)&&alternativesFromSummary;
    const href=fromSummary?'#real-summary-title':replacementType?'#'+slotId(replacementType):'#real-builder';
    const longLabel=fromSummary?'Volver a tus piezas':replacementType?'Volver a mi pieza':'Volver al montaje';
    const shortLabel=fromSummary?'Tus piezas':replacementType?'Mi pieza':'Montaje';
    if(dockBack.getAttribute('href')!==href)dockBack.setAttribute('href',href);
    if(dockBackLong.textContent!==longLabel){
      dockBack.setAttribute('aria-label',longLabel);
      dockBackLong.textContent=longLabel;
      dockBackShort.textContent=shortLabel;
    }
    const panelLabel=fromSummary?longLabel:'Volver a mi PC';
    if(replacementBack.getAttribute('href')!==href)replacementBack.setAttribute('href',href);
    if(replacementBack.textContent!==panelLabel)replacementBack.textContent=panelLabel;
  }
  function returnToSummaryPiece(event){
    if(!isPlainLinkActivation(event)||!replacementType||!alternativesFromSummary)return;
    const target=document.getElementById('real-summary-alternatives-'+replacementType);
    if(!target)return;
    try{history.replaceState(history.state,'','#real-summary-title');}catch{return;}
    event.preventDefault();
    $('#real-summary-panel').open=true;
    target.scrollIntoView({behavior:'instant',block:'center',inline:'nearest'});
    target.focus({preventScroll:true});
  }
  for(const link of [replacementBack,dockBack])link.addEventListener('click',returnToSummaryPiece);
  function showReplacement(current){
    if(replacementType && category.value!==slotPartType(replacementType)){
      restoreGeneralAdvanced();
      replacementType=null;
      lastSwap=null;
      alternativeDrafts.clear();
      generalCatalogDraft=null;
      refreshCandidateChecker();
    }
    updateAlternativeReturn();
    replacementPanel.hidden=!replacementType;
    returnToCatalog.hidden=!replacementType||!generalCatalogDraft;
    jumpPanel.hidden=!replacementType;
    categoryFilter.hidden=Boolean(replacementType);
    if(jumpContext!==replacementType){
      jumpContext=replacementType;
      jumpPanel.open=false;
      jumpTarget.value='';
      for(const option of jumpTarget.options)option.disabled=option.value!==''&&option.value===replacementType;
    }
    if(replacementType)search.setAttribute('aria-describedby','real-replace-title real-replace-current');
    else search.removeAttribute('aria-describedby');
    if(!replacementType){
      replacementStatus.textContent='';
      return;
    }
    const part=realById.get(chosen[replacementType]), model=partName(part);
    setText(replacementReference,part?.reference??'');
    const title=(part?'Cambiar pieza: ':'Elegir pieza: ')+slotLabels[replacementType];
    if(replacementTitle.textContent!==title)replacementTitle.textContent=title;
    if(replacementCurrent.textContent!==model)replacementCurrent.textContent=model;
    replacementUndo.hidden=replacementReview.hidden=!lastSwap;
    if(lastSwap){
      const changed=partName(realById.get(chosen[lastSwap.type]));
      const message='Pieza cambiada: '+slotLabels[lastSwap.type]+' · '+changed+'. '+reviewCountLabel(current.issues,current.warnings)+'.';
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
      trackEvent('build_exported',{format:'compare_link',pieces_count:compareIds.length});
    }catch{
      if(href!==catalogComparisonUrl(compareIds,location.href))return;
      compareShareLink.value=href;compareShareLink.hidden=false;compareShareLink.focus();compareShareLink.select();
      compareShareStatus.textContent='Copia el enlace seleccionado.';
      trackEvent('build_exported',{format:'compare_link',pieces_count:compareIds.length});
    }
  });
  function setCompareStatus(message,idle=false){
    // Keep the live region mounted, including when the tray is visually collapsed.
    compareBar.toggleAttribute('data-idle',idle);
    compareStatus.textContent=message;
  }
  function changeComparison(id,cardButton){
    const part=realById.get(id);
    const restriction=compareRestriction(part);
    if(restriction){setCompareStatus(restriction);return;}
    const view=document.defaultView;
    const before=cardButton?.getBoundingClientRect();
    const idle=compareBar.hasAttribute('data-idle');
    compareIds=compareIds.includes(id)?compareIds.filter(item=>item!==id):[...compareIds,id];
    if(compareIds.includes(id))trackEvent('part_compared',{part_type:part.type,part_id:id,pieces_count:compareIds.length});
    clearComparisonShare();
    showComparison(true);
    // Keep the pressed card button in place when the tray above it changes height.
    if(view&&before&&before.top>=0&&before.bottom<=view.innerHeight&&idle!==compareBar.hasAttribute('data-idle')){
      const shift=cardButton.getBoundingClientRect().top-before.top;
      if(Math.abs(shift)>=1)view.scrollBy({top:shift,behavior:'instant'});
    }
  }
  function focusComparisonPart(id,action=false){
    const cell=[...compareTable.querySelectorAll('thead [data-compare-part]')].find(item=>item.dataset.comparePart===id);
    focusVisibleComparisonTarget(action?cell?.querySelector('[data-compare-choose]')??cell:cell);
  }
  function showComparison(announce=false){
    const data=realComparison(compareIds);
    comparison.hidden=!(data&&compareOpen);compareJump.hidden=!data;
    compareJump.setAttribute('aria-expanded',String(!comparison.hidden));
    showCompareButtons();
    showReplacementCompare();
    if(announce)setCompareStatus(data
      ?compareIds.length+' de 3 piezas para comparar · '+categories[data.type]+'.'
      :'Comparación vacía.',!data);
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
    const replacing=Boolean(replacementType&&slotPartType(replacementType)===data.type&&category.value===data.type);
    const anyPhoto=data.parts.some(p=>partPhotos(p).length);
    headings.append(field,...data.parts.map(part=>{
      const cell=node('th','','');cell.scope='col';cell.dataset.comparePart=part.id;
      if(anyPhoto){
        const box=node('div','','real-compare-photo');
        const empty=()=>{const m=node('div','','real-compare-photo-empty');m.setAttribute('aria-hidden','true');m.append(makeSlotIcon(part.type));return m;};
        const btn=thumbZoomButton(part,'real-compare-thumb','real-compare-photo-btn',()=>box.replaceChildren(empty()),
          ()=>photoGallery(compareTable,'th[data-compare-part]','comparePart','.real-compare-thumb'));
        box.append(btn??empty());
        cell.append(box);
      }
      cell.append(node('span',partName(part),'real-compare-part-name'));
      const slot=targetSlotFor(part.type);
      const active=chosen[slot]===part.id;
      if(active){
        cell.dataset.currentPart='';cell.tabIndex=-1;
        cell.append(node('span','En mi montaje','real-compare-current-tag'));
      }
      if(replacing){
        const evidence=checkCandidate(part.id);
        if(active&&lastSwap?.fromComparison&&lastSwap.type===slot){
          cell.append(mkBtn('Deshacer cambio','button muted real-compare-choice','',()=>undoReplacement(part.id)));
        }else if(!active&&evidence&&!evidence.issues.length){
          const choose=mkBtn('Elegir esta pieza','button real-compare-choice','Elegir esta pieza: '+partName(part),()=>{
            if(!setSelection({...chosen,[slot]:part.id},slot,true))return;
            focusComparisonPart(part.id);
          });
          choose.dataset.compareChoose='';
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
      const remove=mkBtn('Quitar','button muted real-compare-remove','Quitar de comparación: '+partName(part),()=>{
        const index=compareIds.indexOf(part.id);
        changeComparison(part.id);
        const buttons=[...compareTable.querySelectorAll('[data-compare-remove]')];
        (buttons[Math.min(index,buttons.length-1)]??search).focus({preventScroll:buttons.length>0});
      });
      remove.dataset.compareRemove=part.id;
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
      if(differences.checked&&data.parts.length>1&&(values.every(value=>value===null)||values.every(value=>value!==null&&value===values[0])))continue;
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
    appendRow('Fuente',data.parts.map(part=>officialLink('Ficha oficial',part,'Ficha oficial de '+partName(part))));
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
    compareColumn.value=column.dataset.comparePart;
    compareTable.scrollLeft+=column.getBoundingClientRect().left-left;
    updateCompareNav();
    if(focus)focusVisibleComparisonTarget(column);
  }
  function focusVisibleComparisonTarget(target){
    if(!target)return;
    target.focus({preventScroll:true});
    const view=document.defaultView;
    if(!view)return;
    // Keep the horizontal alignment; only adjust the page's vertical scroll.
    const top=Math.max(8,$('.real-entry-links').getBoundingClientRect().bottom+8);
    const available=view.innerHeight-top-8;
    if(available<=0)return;
    const rect=target.getBoundingClientRect();
    const visibleStart=Math.min(rect.height,72,available);
    if(rect.top<top||rect.top+visibleStart>view.innerHeight-8){
      view.scrollBy({top:rect.top-top,behavior:'instant'});
    }
  }
  compareCurrent.addEventListener('click',()=>goToCompareColumn(compareTable.querySelector('thead [data-current-part]'),true));
  compareColumn.addEventListener('change',()=>goToCompareColumn([...compareTable.querySelectorAll('thead [data-compare-part]')].find(col=>col.dataset.comparePart===compareColumn.value)));
  compareTable.addEventListener('scroll',updateCompareNav,{passive:true});
  document.defaultView?.addEventListener('resize',updateCompareNav,{passive:true});
  function setCompareOpen(open,returnToCard=false){
    const wasOpen=compareOpen;
    compareOpen=open;showComparison();
    if(open&&!wasOpen)trackEvent('compare_opened',{pieces_count:compareIds.length});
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
      li.dataset.clearance=row.status==='formato'||row.marginMm<0?'conflicto':row.marginMm===0?'sin-margen':row.status==='no-documentado'?'pendiente':row.status==='radiador'?'orientacion':'neutro';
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
  const slotReviewTargets=new Map();
  function openSlotReview(review,index=0){
    const options=slotReviewTargets.get(review.dataset.reviewType)??[];
    const target=document.getElementById(options[index]?.id);
    if(!target)return;
    const advance=(index+1)%options.length;
    const next=options.length>1?{
      label:(advance?'Siguiente aviso':'Volver al primer aviso')+' ('+(index+1)+' de '+options.length+')',
      activate:()=>openSlotReview(review,advance)
    }:null;
    setReviewReturn(review,target,next);
    updateRealAnchorOffset(target);
    target.scrollIntoView({behavior:'instant',block:'start',inline:'nearest'});
    target.focus({preventScroll:true});
    // The dock can grow once it becomes sticky.
    const view=document.defaultView;
    view?.requestAnimationFrame?.(()=>{
      if(document.activeElement!==target)return;
      const top=Math.max(8,$('.real-entry-links').getBoundingClientRect().bottom+8);
      const {top:current}=target.getBoundingClientRect();
      if(top<view.innerHeight-20&&(current<top||current>=view.innerHeight-20)){
        view.scrollBy({top:current-top,behavior:'instant'});
      }
    });
  }
  function showBuildSlots(issueDetails,warningDetails){
    slotReviewTargets.clear();
    for(const [kind,details] of [['issue',issueDetails],['warning',warningDetails]]){
      details.forEach(({types},i)=>{
        for(const type of types){
          if(!slotReviewTargets.has(type))slotReviewTargets.set(type,[]);
          slotReviewTargets.get(type).push({kind,id:reviewItemId(kind,i)});
        }
      });
    }
    if(!buildSlots.children.length){
      for(const [type,categoryLabel] of Object.entries(categories)){
        const item=node('li');
        const change=node('button','','real-slot');
        change.type='button';
        change.dataset.type=type;
        change.id=slotId(type);
        change.setAttribute('aria-controls','real-quick-search-input');
        const head=node('span','','real-slot-top');
        const shortLabel={gpu:'Gráfica',ram:'RAM',ssd:'SSD / HDD'}[type]??categoryLabel;
        head.append(makeSlotIcon(type),node('span',shortLabel));
        const foot=node('span','','real-slot-footer');
        const arrow=node('span','','real-slot-action');
        arrow.append(node('span','Cambiar','real-slot-change-copy'),node('span','Ver alternativas','real-slot-resume-copy'),node('span','→','real-slot-arrow'));
        arrow.setAttribute('aria-hidden','true');
        const status=node('span','','real-slot-status');
        status.id='real-slot-status-'+type;
        const review=node('button','','real-slot-review');
        review.type='button';
        review.hidden=true;
        review.dataset.reviewType=type;
        review.append(status);
        review.addEventListener('click',()=>openSlotReview(review));
        const slotPrice=node('span','','real-slot-price');
        slotPrice.hidden=true;
        foot.append(arrow);
        change.append(head,node('strong','','real-slot-model'),slotPrice,foot);
        change.addEventListener('click',()=>openQuickSearchForSlot(type));
        item.append(change,review);
        buildSlots.append(item);
      }
    }
    for(const change of buildSlots.querySelectorAll('.real-slot')){
      const type=change.dataset.type;
      const part=realById.get(chosen[type]);
      const model=partName(part);
      const empty=chosen[type]===emptySlot;
      change.classList.toggle('is-empty',empty);
      change.querySelector('.real-slot-model').textContent=model;
      applySlotPrice(change.querySelector('.real-slot-price'),empty?null:part);
      setText(change.querySelector('.real-slot-change-copy'),empty?'Añadir':'Cambiar');
      const review=change.nextElementSibling;
      const status=review.firstElementChild;
      const targets=slotReviewTargets.get(type)??[];
      const target=targets[0];
      const multiple=targets.length>1;
      const level=target?.kind==='issue'?'issue':target?'pending':'';
      status.dataset.level=level;
      status.textContent=(level==='issue'?'En conflicto':level==='pending'?'Por comprobar':'')+(multiple?' · '+targets.length+' avisos':'');
      review.hidden=!target;
      if(target){
        review.setAttribute('aria-controls',target.id);
        const label=multiple?'Ver los '+targets.length+' avisos de ':level==='issue'?'Ver conflicto de ':'Ver qué comprobar en ';
        review.setAttribute('aria-label',label+categories[type]);
        change.setAttribute('aria-describedby',status.id);
      }else{
        review.removeAttribute('aria-controls');
        review.removeAttribute('aria-label');
        change.removeAttribute('aria-describedby');
      }
      const replacing=type===replacementType, currentSlot=replacing||type===quickFilterSlot;
      const resumePage=replacing&&page>1;
      setText(change.querySelector('.real-slot-resume-copy'),resumePage?'Ver pág. '+page:'Ver alternativas');
      if(currentSlot)change.setAttribute('aria-current','true');
      else change.removeAttribute('aria-current');
      change.setAttribute('aria-label',(empty?'Añadir ':'Cambiar ')+categories[type]+': '+model+(resumePage?' · Ver página '+page+' de alternativas':replacing?' · Ver alternativas':''));
    }
    const ssd2Part=realById.get(chosen[secondaryStorageSlot]);
    const ssd2Add=$('#real-ssd2-add'), ssd2Active=$('#real-ssd2-active');
    const ssd2Model=$('#real-ssd2-model'), ssd2Price=$('#real-ssd2-price'), ssd2Review=$('#real-ssd2-review'), ssd2Status=$('#real-slot-status-ssd2');
    ssd2Add.hidden=Boolean(ssd2Part);
    ssd2Active.hidden=!ssd2Part;
    if(ssd2Price)applySlotPrice(ssd2Price,ssd2Part??null);
    if(ssd2Part){
      ssd2Model.textContent=partName(ssd2Part);
      const targets=slotReviewTargets.get(secondaryStorageSlot)??[];
      const target=targets[0], multiple=targets.length>1;
      const level=target?.kind==='issue'?'issue':target?'pending':'';
      ssd2Status.dataset.level=level;
      ssd2Status.textContent=(level==='issue'?'En conflicto':level==='pending'?'Por comprobar':'')+(multiple?' · '+targets.length+' avisos':'');
      ssd2Review.hidden=!target;
      ssd2Review.dataset.reviewType=secondaryStorageSlot;
      if(target){
        ssd2Review.setAttribute('aria-controls',target.id);
        const label=multiple?'Ver los '+targets.length+' avisos de ':level==='issue'?'Ver conflicto de ':'Ver qué comprobar en ';
        ssd2Review.setAttribute('aria-label',label+slotLabels[secondaryStorageSlot]);
      }else{
        ssd2Review.removeAttribute('aria-controls');
        ssd2Review.removeAttribute('aria-label');
      }
    }
  }
  const removeSecondaryStorage=()=>{
    if(!hasSecondaryStorage(chosen))return;
    const next={...chosen};
    delete next[secondaryStorageSlot];
    setSelection(next);
  };
  $('#real-ssd2-add').addEventListener('click',event=>browseAlternatives(secondaryStorageSlot,event));
  $('#real-ssd2-change').addEventListener('click',event=>browseAlternatives(secondaryStorageSlot,event));
  $('#real-ssd2-review').addEventListener('click',()=>openSlotReview($('#real-ssd2-review')));
  $('#real-ssd2-remove').addEventListener('click',()=>{removeSecondaryStorage();$('#real-ssd2-add').focus();});
  function reviewItemId(kind,index){
    return 'real-review-'+kind+'-'+(index+1);
  }
  function reviewItemMessage(message,kind,index){
    const text=node('span',message,'real-review-message');
    text.id=reviewItemId(kind,index);
    text.tabIndex=-1;
    return text;
  }
  function reviewAffectedParts(types){
    const labels=node('div','','real-review-parts');
    labels.setAttribute('role','group');
    labels.setAttribute('aria-label','Piezas implicadas');
    for(const type of types)labels.append(node('span',slotLabels[type]));
    return labels;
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
    if(ramLimit!==null)ramFit.textContent='Usar el límite de serie de la refrigeración: '+formatRealMm(ramLimit);
    const {board,gpu}=caseBuildRequirements();
    caseBuildAction.hidden=category.value!=='case'||(!board&&gpu===null);
    if(caseLimit!==null)gpuCaseLimit.textContent='Usar el límite nominal de mi caja: '+formatRealMm(caseLimit);
    showComparison();
    showClearances();
    let activePreset=null;
    for(const button of presetButtons){
      const preset=realPresets[button.dataset.realPreset];
      const active=realSlotsFor(chosen,preset).every(type=>chosen[type]===preset[type]);
      if(active)activePreset=button;
      button.setAttribute('aria-pressed',String(active));
      button.querySelector('.real-preset-current').hidden=!active;
    }
    const filled=Object.keys(categories).filter(type=>chosen[type]!==emptySlot).length;
    const extraStorage=hasSecondaryStorage(chosen)?' (+ 2.ª unidad)':'';
    syncEmptyActions(filled);
    const identity=filled<Object.keys(categories).length?'Montaje personalizado · '+filled+' de '+Object.keys(categories).length+' piezas'+extraStorage:activePreset?'Ejemplo activo: '+presetName(activePreset)+'.':'Montaje personalizado'+extraStorage+'.';
    if(builderIdentity.textContent!==identity)builderIdentity.textContent=identity;
    if(presetPreview.open)showPresetPreview({load:false});
    markCurrentRealSaved();
    const current=realChecks(chosen,{includeIssueDetails:true,includeWarningDetails:true});
    showReplacement(current);
    showBuildSlots(current.issueDetails,current.warningDetails);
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
      const replacing=replacementType===slot;
      badge.hidden=!active&&!replacing;
      badge.dataset.level=active?'current':added.length?'issue':pending.length?'pending':'ok';
      badge.textContent=active?(replacing?'Pieza actual':'En tu montaje'):added.length?'Introduce un conflicto':pending.length?'Quedan datos por comprobar':'Sin conflictos nuevos detectados';
      const hint=document.getElementById('real-hint-'+part.id);
      hint.textContent=[added.length?(active?'En el montaje: ':'Si la eliges: ')+added.join(' '):'',pending.length?'Por comprobar: '+pending.join(' '):''].filter(Boolean).join(' ');
    }
    showBuildPrices();
    $('#real-summary').replaceChildren(...realSlotsFor(chosen).map(type=>{
      const label=slotLabels[type];
      const part=realById.get(chosen[type]);
      const row=node('li','','real-summary-row');
      if(part)row.dataset.partId=part.id;
      const info=node('div','','real-summary-info');
      info.append(node('span',label,'real-summary-category'),node('strong',partName(part),'real-summary-model'));
      if(part)info.append(node('small',part.reference,'subtle real-summary-reference'),priceStateNode(part));
      const actions=node('div','','real-summary-actions');
      const alternatives=mkBtn(part?'Buscar alternativas':'Añadir pieza','button muted real-summary-alternatives',(part?'Buscar alternativas para ':'Añadir ')+label,event=>browseAlternatives(type,event,{fromSummary:true}));
      alternatives.id='real-summary-alternatives-'+type;
      const thumbBtn=part&&summaryThumb(part,row);
      if(thumbBtn){row.classList.add('real-summary-row-photo');row.append(thumbBtn);}
      if(!part){actions.append(alternatives);row.append(info,actions);return row;}
      const official=officialLink('Ficha oficial',part,'Ficha oficial de '+partName(part)+' en mi montaje');
      const remove=mkBtn('Quitar pieza','button muted real-summary-remove','Quitar '+label+' de mi montaje',()=>removeSummaryPart(type));
      remove.id='real-summary-remove-'+type;
      actions.append(alternatives,priceAction(part));
      const amazon=amazonAction(part);
      if(amazon)actions.append(amazon);
      actions.append(remove,official);
      row.append(info,actions);
      return row;
    }));
    const {issues,warnings,count}=current;
    const health=$('#real-builder-health');
    const incomplete=count<Object.keys(categories).length;
    const summary=incomplete&&!issues.length&&!warnings.length?'Montaje incompleto':reviewCountLabel(issues,warnings);
    health.dataset.level=issues.length?'issue':warnings.length||incomplete?'pending':'ok';
    if(health.textContent!==summary)health.textContent=summary;
    const dockState=$('#real-dock-state');
    dockState.dataset.level=health.dataset.level;
    if(dockState.textContent!==summary)dockState.textContent=summary;
    const label=issues.length?'Incompatibilidades detectadas ('+issues.length+')':
      warnings.length?'Quedan datos por comprobar.':incomplete?'Montaje incompleto.':'Sin conflictos en las comprobaciones básicas.';
    const status=node('p',label,'real-check-label');
    const headline=node('div','','real-check-head');
    const icon=node('span',issues.length?'!':warnings.length||incomplete?'?':'✓','real-check-icon');
    icon.setAttribute('aria-hidden','true');
    headline.append(icon,status);
    const categoryCount=Object.keys(categories).length;
    if(count<categoryCount){
      headline.append(node('span',count+' de '+categoryCount+' categorías seleccionadas.','real-check-count'));
    }
    const list=node('ul','','real-issue-list');
    list.setAttribute('role','list');
    for(const [i,{message,types,clearance}] of current.issueDetails.entries()){
      const item=node('li');
      const actions=node('div','','real-issue-actions');
      for(const type of types)actions.append(mkBtn(slotLabels[type],'button muted','Ver alternativas de '+slotLabels[type],event=>browseAlternatives(type,event)));
      const shortcut=clearanceShortcut(clearance);
      if(shortcut)actions.append(shortcut);
      if(types.length)item.append(reviewAffectedParts(types));
      item.append(reviewItemMessage(message,'issue',i),actions);
      list.append(item);
    }
    const pending=node('ul','','real-pending');
    pending.setAttribute('role','list');
    for(const [i,{message,types,evidence,clearance,clearanceAction}] of current.warningDetails.entries()){
      const item=node('li');
      const actions=node('div','','real-pending-sources');
      const addSource=(label,href,description)=>actions.append(extLink(label,href,description??label));
      if(evidence)addSource('Consultar lista oficial de CPU y BIOS de '+evidence.brand,evidence.source);
      for(const type of types){
        const part=realById.get(chosen[type]);
        addSource(slotLabels[type]+': ficha oficial',part.source,slotLabels[type]+': ficha oficial de '+partName(part));
      }
      const shortcut=clearanceShortcut(clearance,clearanceAction);
      if(shortcut)actions.append(shortcut);
      if(types.length)item.append(reviewAffectedParts(types));
      item.append(reviewItemMessage(message,'warning',i),actions);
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
      const button=node('button',shortcutLabel,'button muted real-check-jump-'+kind);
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
    const replacing=replacementType&&category.value===slotPartType(replacementType);
    const opt=c=>c.value&&(c.selectedOptions[0]?.textContent??'');
    const mm=c=>c.valueAsNumber>=1?formatRealMm(c.valueAsNumber):'';
    const descriptors=[
      [search,'Búsqueda',search.value.trim()],[category,'Tipo',!replacing&&opt(category)],[storage,'Interfaz',opt(storage)],
      [storageCapacity,'Capacidad',opt(storageCapacity)],[psuForm,'Formato de fuente',opt(psuForm)],[psuWatts,'Potencia nominal',opt(psuWatts)],
      [psuLength,'Longitud de fuente',mm(psuLength)],[psuCase,'Caja de mi PC',opt(psuCase)],[gpuLength,'Longitud máxima',mm(gpuLength)],
      [boardSocket,'Socket de placa',opt(boardSocket)],[boardMemory,'Memoria de placa',opt(boardMemory)],[boardForm,'Formato de placa',opt(boardForm)],
      [ramGeneration,'Generación de RAM',opt(ramGeneration)],[ramCapacity,'Capacidad de RAM',opt(ramCapacity)],[ramModules,'Módulos de RAM',opt(ramModules)],
      [ramHeight,'Altura de RAM',mm(ramHeight)],[coolingKind,'Refrigeración',opt(coolingKind)],[coolerHeight,'Altura de serie',mm(coolerHeight)],
      [radiatorSize,'Radiador',opt(radiatorSize)],[caseBoard,'Placa admitida',opt(caseBoard)],[caseGpu,'Hueco mínimo para gráfica',mm(caseGpu)],
      [gpuConnector,'Conector',opt(gpuConnector)],[brand,'Marca',opt(brand)],[era,'Año',opt(era)],[compatible,'Compatibilidad',opt(compatible)],
      [selectable,'Selección',selectable.checked?'Solo piezas seleccionables':''],[order,'Orden',opt(order)]
    ].filter(([, ,value])=>value);
    cleanTechnical.hidden=!descriptors.some(([control])=>technicalFilterFields.includes(control));
    const extraCount=descriptors.filter(([control])=>advanced.contains(control)).length;
    advancedCount.hidden=extraCount===0;
    advancedCount.textContent=extraCount===0?'':extraCount===1?'1 activo':extraCount+' activos';
    filterPanel.hidden=descriptors.length===0;
    filterPanel.toggleAttribute('data-single-compatibility',Boolean(replacing&&descriptors.length===1&&descriptors[0][0]===compatible));
    activeFilterCount.textContent=descriptors.length;
    clear.textContent=replacing?'Restablecer filtros de esta pieza':'Limpiar filtros';
    clear.hidden=replacing
      ?compatible.value===defaultAlternativeCompatibility&&descriptors.every(([control])=>control===compatible)
      :filterPanel.hidden;
    filterChips.replaceChildren(...descriptors.map(([control,label,value],index)=>{
      const item=node('li');
      const button=node('button','','button muted real-filter-chip');
      button.type='button';
      button.setAttribute('aria-label','Quitar filtro '+label+': '+value);
      const text=node('span','','real-filter-chip-copy');
      text.append(node('span',label,'real-filter-chip-label'),node('span',value,'real-filter-chip-value'));
      const cross=node('span','×','real-filter-chip-remove');
      cross.setAttribute('aria-hidden','true');
      button.append(text,cross);
      button.addEventListener('click',()=>{
        if(control===selectable)control.checked=false;
        else control.value='';
        if([search,category,brand].includes(control))clearSharedPartParam();
        resetPage();
        const remaining=filterChips.querySelectorAll('button');
        const fallback=!advanced.open&&advanced.contains(control)?advancedToggle:partFilterFocus(control);
        (remaining[Math.min(index,remaining.length-1)]??fallback).focus();
      });
      item.append(button);
      return item;
    }));
  }
  const grouping=$('#real-group');
  const expandedFamilies=new Set();
  const viewKey='piezaclave-catalog-view';
  try{grouping.checked=localStorage.getItem(viewKey)==='families';}catch{/* almacenamiento bloqueado */}
  grouping.addEventListener('change',()=>{
    try{localStorage.setItem(viewKey,grouping.checked?'families':'models');}catch{/* solo esta sesión */}
    resetPage();
  });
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
    syncPartFilterChoices();
    const filters={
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
    };
    const found=filterRealParts(search.value,category.value,filters);
    const mode=compatible.value;
    const passes=part=>{
      if(!mode)return true;
      const evidence=checkCandidate(part.id);
      if(!evidence)return false;
      return mode==='strict'?evidence.passes:evidence.issues.length===0;
    };
    const matches=mode?found.filter(passes):found;
    filterDoneCount.textContent=matches.length;
    filterDone.setAttribute('aria-label','Ver resultados ('+matches.length+(matches.length===1?' modelo)':' modelos)'));
    const info=$('#real-compat-filter-status');
    const hiddenCount=found.length-matches.length;
    const pending=mode==='warn'?matches.filter(part=>checkCandidate(part.id).warnings.length).length:0;
    const summary=[];
    if(hiddenCount)summary.push(hiddenCount+(hiddenCount===1?' ficha oculta':' fichas ocultas'));
    if(pending)summary.push(pending+(pending===1?' ficha con avisos':' fichas con avisos'));
    info.hidden=!summary.length;
    info.textContent=summary.join(' · ');
    showActiveFilters();
    const entries=grouping.checked?groupRealFamilies(matches):matches;
    const pages=Math.max(1,Math.ceil(entries.length/realPageSize));
    page=Math.min(page,pages);
    const offset=(page-1)*realPageSize;
    const visible=entries.slice(offset,offset+realPageSize);
    const range=pages>1?(offset+1)+'–'+(offset+visible.length)+' de ':'';
    let result=range+matches.length+(matches.length===1?' modelo':' modelos');
    if(grouping.checked && matches.length){
      result=range+entries.length+(entries.length===1?' familia':' familias')+' · '+matches.length+(matches.length===1?' modelo':' modelos');
    }
    let action='', actionLabel='', emptyDetail='';
    emptyTechnicalField=null;
    const waitingForCatalog=!matches.length&&!isTypeLoaded(category.value);
    if(waitingForCatalog){
      if(catalogLoadError){
        result='No se pudo cargar el catálogo completo.';
        emptyDetail='Comprueba tu conexión y vuelve a intentarlo.';
        action='retry';actionLabel='Reintentar carga';
      }else{
        result='Cargando catálogo...';
      }
    }else if(!matches.length){
      const recoveryChoices=[
        [storage,'interfaz',{storage:''}],[storageCapacity,'capacidad',{minStorageGb:undefined}],
        [psuForm,'formato de fuente',{psuForm:''}],[psuWatts,'potencia nominal',{minPsuWatts:undefined}],
        [psuLength,'longitud de fuente',{maxPsuLength:undefined}],[psuCase,'ajuste a mi caja',{casePsuMode:''}],
        [gpuLength,'longitud máxima',{gpuMaxLength:undefined}],[gpuConnector,'conector',{gpuConnector:''}],
        [caseBoard,'placa admitida',{caseBoardForm:''}],[caseGpu,'hueco para gráfica',{caseMinGpuRoom:undefined}],
        [boardSocket,'socket de placa',{boardSocket:''}],[boardMemory,'memoria de placa',{boardMemory:''}],
        [boardForm,'formato de placa',{boardForms:[]}],
        [ramGeneration,'generación de RAM',{ramGeneration:''}],[ramCapacity,'capacidad de RAM',{minRamGb:undefined}],
        [ramModules,'módulos de RAM',{ramModuleCount:undefined,maxRamModules:undefined}],
        [ramHeight,'altura de RAM',{maxRamHeight:undefined}],
        [coolerHeight,'altura de la refrigeración',{maxAirHeight:undefined}],[radiatorSize,'tamaño del radiador',{radiatorSize:undefined}]
      ];
      // Do not suggest clearing the cooling type if that would also reset a size constraint.
      if(!coolerHeight.value&&!radiatorSize.value)recoveryChoices.push([coolingKind,'tipo de refrigeración',{coolingKind:''}]);
      for(const [field,label,patch] of recoveryChoices){
        if(!field.value)continue;
        const count=filterRealParts(search.value,category.value,{...filters,...patch}).filter(passes).length;
        if(!count)continue;
        emptyTechnicalField=field;
        result='No hay modelos con estos filtros.';
        emptyDetail='Conserva la búsqueda, los demás filtros y tu montaje.';
        action='technical';actionLabel='Quitar '+label+' · '+count+(count===1?' modelo':' modelos');
        break;
      }
      if(emptyTechnicalField){
        // The tailored action above recovers matches without widening compatibility.
      }else if(mode&&found.length){
        const recoverable=mode==='strict'?found.filter(part=>checkCandidate(part.id)?.issues.length===0).length:0;
        result='No hay modelos que pasen el filtro de compatibilidad.';
        if(recoverable){
          emptyDetail=recoverable===1?'Una ficha no tiene conflictos detectados, pero quedan datos por comprobar.':
            recoverable+' fichas no tienen conflictos detectados, pero quedan datos por comprobar.';
          action='warn';actionLabel='Mostrar fichas con avisos';
        }else{
          emptyDetail=found.length===1?'Puedes consultar la ficha excluida y sus avisos.':
            'Puedes consultar las '+found.length+' fichas excluidas y sus avisos.';
          action='all';actionLabel='Ver también fichas excluidas';
        }
      }else if(search.value.trim()){
        const narrower=['brand','era'].find(key=>filters[key]&&
          filterRealParts(search.value,category.value,{...filters,[key]:''}).some(passes));
        if(narrower){
          const label=narrower==='brand'?'marca':'año';
          result='No hay modelos con estos filtros.';
          emptyDetail='Quitar el filtro de '+label+' recupera resultados sin borrar tu búsqueda.';
          action=narrower;actionLabel='Quitar solo el filtro de '+label;
        }else{
          result='No hay modelos que coincidan.';
          emptyDetail='Edita el nombre o la referencia, o borra la búsqueda sin quitar los filtros.';
          action='query';actionLabel='Borrar solo la búsqueda';
        }
      }else{
        result='No hay modelos con estos filtros.';
        emptyDetail=replacementType&&category.value===slotPartType(replacementType)
          ?'Quita un filtro activo o restablece los filtros de esta pieza.'
          :'Quita un filtro activo o limpia todos para ampliar los resultados.';
      }
    }
    emptyAction.hidden=!action;
    emptyAction.dataset.action=action;
    emptyAction.textContent=actionLabel;
    if(!waitingForCatalog&&!matches.length){
      const signature=[category.value,Boolean(search.value.trim()),mode,action||'',Boolean(emptyDetail)].join('|');
      if(signature!==lastEmptyAnalytics){
        lastEmptyAnalytics=signature;
        trackEvent('catalog_no_results',{part_type:category.value||'all',has_filters:Boolean(action)||Boolean(emptyDetail),source:action||'filters'});
      }
    }else if(matches.length){
      lastEmptyAnalytics='';
      const queryLength=search.value.trim().length;
      if(!queryLength)lastSearchAnalytics='';
      if(queryLength){
        const signature=[category.value,Math.ceil(queryLength/4),mode].join('|');
        if(signature!==lastSearchAnalytics){
          lastSearchAnalytics=signature;
          trackEvent('catalog_search',{part_type:category.value||'all',query_length:queryLength,results_count:matches.length,source:mode||'all'});
        }
      }
    }
    results.parentElement.toggleAttribute('data-empty',!matches.length&&(!waitingForCatalog||catalogLoadError));
    if(emptyDetail){
      results.replaceChildren(node('strong',result,'real-empty-title'),' ',node('span',emptyDetail,'real-empty-detail'));
    }else if(matches.length){
      results.replaceChildren(result,node('span',matches.length===1?' documentado.':' documentados.','visually-hidden'));
    }else{
      results.textContent=result;
    }
    for(const {nav,label,previous,next} of pagers){
      nav.hidden=pages===1;
      label.textContent='Página '+page+' de '+pages;
      previous.disabled=page===1;
      next.disabled=page===pages;
    }
    backToSearch.hidden=!visible.length;
    grid.toggleAttribute('data-alternatives',Boolean(replacementType&&category.value===slotPartType(replacementType)));
    function makeCard(part){
      const card=node('article','','match real-card');
      card.dataset.reference=part.reference;
      card.dataset.partId=part.id;
      card.dataset.type=part.type;
      const meta=node('div','','real-card-meta');
      meta.append(node('small',categories[part.type],'real-card-category'));
      const title=node('h3',partName(part));
      if(online){
        const link=node('a',partName(part),'part-link');
        link.href=partPagePath(part);
        title.replaceChildren(link);
      }
      const detail=node('div','','real-card-specs');
      detail.setAttribute('role','group');
      detail.setAttribute('aria-label','Especificaciones');
      detail.append(specGridFrom(realCardRows(part),'Características principales'));
      const extraRows=realDetailRows(part);
      if(extraRows.length){
        const details=node('details','','real-spec-details');
        details.append(node('summary','Ver todos los detalles'),specGridFrom(extraRows,'Todos los detalles'));
        if(part.launchPrice)details.append(node('small','Precio de salida del fabricante, no una oferta actual.','real-launch-price-note'));
        detail.append(details);
      }else if(part.launchPrice){
        detail.append(node('small','Precio de salida del fabricante, no una oferta actual.','real-launch-price-note'));
      }
      const source=officialLink('Ficha oficial',part,'Ficha oficial de '+partName(part));
      const verifyDate=realCheckedOn.split('-').reverse().join('/');
      const evidence=node('div','','real-card-evidence');
      evidence.append(source,node('small','Revisada: '+verifyDate));
      const actions=node('div','','real-card-actions');
      const compare=mkBtn('Comparar','button muted real-compare-toggle','Comparar ficha: '+partName(part),()=>{
        if(!compareRestriction(part))lastComparedCard=part.id;
        changeComparison(part.id,compare);
      });
      compare.dataset.compareId=part.id;
      card.append(cardPhotoArea(part),meta,title);
      if(part.browseOnly){
        card.append(node('small','Solo ficha informativa. No se puede verificar el montaje de esta variante.','real-information'));
      }else{
        const badge=node('span','','real-candidate-badge'), hint=node('small','','real-hint'), note=node('small','','trial-note');
        badge.hidden=note.hidden=true;hint.id='real-hint-'+part.id;
        card.append(badge,hint,note);
        const select=mkBtn('Elegir','button muted real-select','Elegir '+partName(part)+' para el montaje real',()=>{
          const slot=targetSlotFor(part.type);setSelection({...chosen,[slot]:part.id},slot);
        });
        select.dataset.realId=part.id;select.setAttribute('aria-describedby',hint.id);
        const trial=mkBtn('Probar cambio','button muted trial-open','Probar cambio con '+partName(part),()=>{
          const slot=targetSlotFor(part.type), change=previewPartChange(chosen,part.id,undefined,{slot});
          if(!change||!upgrade.allows(change.next))return;
          showTrial(realById.get(chosen[slot]),part,change,()=>{select.focus({preventScroll:true});setSelection(change.next,slot);},slot);
        });
        trial.setAttribute('aria-haspopup','dialog');
        actions.append(trial,select);
      }
      card.append(detail);
      actions.append(compare,priceAction(part));
      const amazon=amazonAction(part);
      if(amazon)actions.append(amazon);
      const foot=node('div','','real-card-foot');
      foot.append(actions,priceStateNode(part),evidence);
      card.append(foot);
      return card;
    }
    function disclosure(key,heading,content,className){
      const panel=node('details','',className);
      panel.append(heading);
      if(expandedFamilies.has(key)){
        panel.open=true;
        panel.append(...content());
      }
      panel.addEventListener('toggle',()=>{
        if(!panel.isConnected)return;
        if(!panel.open){expandedFamilies.delete(key);return;}
        expandedFamilies.add(key);
        if(panel.childElementCount===1){
          panel.append(...content());
          showSelection();
        }
      });
      return panel;
    }
    function variantCards(parts){
      const cards=node('div','','real-grid');
      cards.append(...parts.map(makeCard));
      return [cards];
    }
    function makeFamily({key,name,type,variants}){
      const heading=node('summary');
      const brands=new Map();
      for(const part of variants){
        if(!brands.has(part.brand))brands.set(part.brand,[]);
        brands.get(part.brand).push(part);
      }
      const count=variants.length===1?'1 variante':variants.length+' variantes';
      heading.append(node('small',categories[type]),node('strong',name),
        node('span',count+(brands.size>1?' · '+brands.size+' marcas':'')));
      return disclosure(key,heading,()=>{
        if(brands.size===1)return variantCards(variants);
        return [...brands].sort(([a],[b])=>a.localeCompare(b,'es')).map(([brand,parts])=>{
          const label=node('summary',brand+' · '+parts.length);
          return disclosure(key+'::'+brand,label,()=>variantCards(parts),'part-brand');
        });
      },'part-family');
    }
    grid.toggleAttribute('data-grouped',grouping.checked);
    grid.replaceChildren(...visible.map(grouping.checked?makeFamily:makeCard));
    showSelection();
  }
  let catalogLoadError=false;
  function hydratePendingState(){
    if(pendingStoredSelection&&selectionMissingChunks(pendingStoredSelection).length===0){
      cancelPendingPreset();
      const restored=normalizeRealSelection(pendingStoredSelection);
      const next={...chosen};
      for(const type of Object.keys(categories))if(!modifiedSelectionSlots.has(type))next[type]=restored[type];
      if(!modifiedSelectionSlots.has(secondaryStorageSlot)){
        if(hasSecondaryStorage(restored))next[secondaryStorageSlot]=restored[secondaryStorageSlot];
        else delete next[secondaryStorageSlot];
      }
      chosen=normalizeRealSelection(next);
      pendingStoredSelection=null;
      userModifiedSelection=false;
      modifiedSelectionSlots.clear();
      try{localStorage.setItem(realKey,JSON.stringify(chosen));}catch{/* sigue funcionando sin persistencia */}
    }
    budgetView.hydrate?.(isFullCatalogLoaded());
    if(isFullCatalogLoaded()){
      if(pendingStoredSaved){
        const hydrated=normalizeRealSavedBuilds(pendingStoredSaved);
        pendingStoredSaved=null;
        if(!userModifiedSaved)realSaved=hydrated;
        else{
          const keys=new Set(realSaved.map(e=>buildNameKey(e.name)));
          for(const entry of hydrated){
            if(realSaved.length>=savedBuildLimit)break;
            const key=buildNameKey(entry.name);
            if(!keys.has(key)){keys.add(key);realSaved.push(entry);}
          }
          persistRealSaved();
        }
        drawRealSaved();
      }
      if(pendingSharedPartId){
        sharedPart=realById.get(pendingSharedPartId);
        pendingSharedPartId=null;
        if(sharedPart&&!userTouchedCatalogFilter){
          search.value=sharedPart.reference;category.value=sharedPart.type;brand.value=sharedPart.brand;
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
        if(sharedCompare&&!compareIds.length){
          compareIds=sharedCompare;compareOpen=true;
          if(!sharedPart&&!userTouchedCatalogFilter)category.value=realById.get(compareIds[0]).type;
          showComparison(true);
          if(location.hash==='#real-comparison')setCompareOpen(true);
        }else if(sharedCompare){
          setCompareStatus('Este enlace de comparación no se ha abierto porque ya hay fichas en la comparación. Vacía la comparación y vuelve a abrir el enlace.');
        }else if(!sharedCompare){
          setCompareStatus('No se ha podido abrir este enlace de comparación. Puedes elegir nuevas fichas.');
        }
      }
    }
  }
  function onCatalogHydrated(){
    syncBrandOptions();
    updateCoverage();
    hydratePendingState();
    refreshCandidateChecker();
    const focusedBtn=grid.contains(document.activeElement)?document.activeElement.closest('button[data-real-id], button[data-compare-id]'):null;
    const focusedKind=focusedBtn?.dataset.realId?'real':focusedBtn?.dataset.compareId?'compare':null;
    const focusedId=focusedBtn?.dataset.realId??focusedBtn?.dataset.compareId??null;
    budgetView.render(chosen);
    showParts();
    if(focusedId&&!grid.contains(document.activeElement)){
      const attr=focusedKind==='real'?'data-real-id':'data-compare-id';
      const replacement=[...grid.querySelectorAll('button['+attr+']')].find(btn=>btn.getAttribute(attr)===focusedId);
      replacement?.focus({preventScroll:true});
    }
    upgrade.refresh();
    drawRealBuildDifference();
    if(compareOpen)showComparison();
    if(!quickResults.hidden)renderQuickSearch();
  }
  function hydrateVisiblePhotos(){
    for(const card of grid.querySelectorAll('.real-card[data-part-id]')){
      const part=realById.get(card.dataset.partId);
      const area=card.querySelector('.real-card-photo-area');
      if(part?.image&&area?.dataset.photoState==='empty')area.replaceWith(cardPhotoArea(part));
    }
    for(const row of $('#real-summary').querySelectorAll('.real-summary-row[data-part-id]')){
      if(row.classList.contains('real-summary-row-photo'))continue;
      const part=realById.get(row.dataset.partId);
      const btn=part&&summaryThumb(part,row);
      if(btn){row.classList.add('real-summary-row-photo');row.prepend(btn);}
    }
    if(compareOpen)showComparison();
    if(!quickResults.hidden)renderQuickSearch();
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
    const images=loadCatalogForType(partType,{withImages:true}).catch(()=>{}).then(notify);
    const data=loadCatalogForType(partType,{withImages:false});
    return data.then(notify,error=>{
      if(!isActiveView())throw error;
      catalogLoadError=true;
      // Hidratación parcial: lo ya cargado puede resolver huecos concretos.
      onCatalogHydrated();
      if(pendingSharedBuildCode)sharedDescription.textContent='No se pudo cargar el catálogo completo para abrir este enlace. Comprueba tu conexión.';
      showParts();
      if(!quickResults.hidden)renderQuickSearch();
      throw error;
    });
  }
  const ensureFullCatalog=()=>ensureCatalogForType('');
  const prefetchCatalog=(type='')=>{ensureCatalogForType(type).catch(()=>{});};
  const resetPage=()=>{page=1;prefetchCatalog(category.value);showParts();};
  function clearFilterValues(){
    for(const field of catalogFilterFields)field.value='';
    selectable.checked=false;
    clearSharedPartParam();
  }
  function clearCatalogFilters({switchingAlternative=false}={}){
    replacementType=null;
    if(!switchingAlternative){
      restoreGeneralAdvanced();
      lastSwap=null;
      alternativeDrafts.clear();
      generalCatalogDraft=null;
      refreshCandidateChecker();
    }
    category.value='';
    clearFilterValues();
  }
  function clearSharedPartParam(){
    if(!sharedPart)return;
    const url=new URL(location.href);
    if(!url.searchParams.has('pieza'))return;
    url.searchParams.delete('pieza');
    try{history.replaceState(null,'',url);}catch{/* vista disponible sin modificar el enlace */}
  }
  function resultsDockOffset(view){
    const dock=$('.real-entry-links');
    return (parseFloat(view.getComputedStyle(dock).top)||0)+dock.getBoundingClientRect().height+8;
  }
  function focusCatalogSearch({openKeyboard=true}={}){
    const view=document.defaultView;
    const target=openKeyboard?search:$('#real-search-visible-label');
    if(!view){target.focus();return;}
    const gap=8;
    const top=resultsDockOffset(view);
    const panel=replacementPanel.getBoundingClientRect();
    const field=search.getBoundingClientRect();
    const label=search.labels[0]?.getBoundingClientRect()??field;
    // Touch starts at search so the first cards are closer; keyboard entry keeps the current part in view.
    const start=openKeyboard&&!replacementPanel.hidden&&field.bottom-panel.top<=view.innerHeight-top-gap?panel.top:label.top;
    view.scrollBy({top:start-top,behavior:'instant'});
    target.focus({preventScroll:true});
  }
  backToSearch.addEventListener('click',()=>focusCatalogSearch());
  cleanTechnical.addEventListener('click',()=>{
    for(const filter of technicalFilterFields)filter.value='';
    resetPage();
    filterDone.focus();
  });
  filterDone.addEventListener('click',()=>{
    advanced.open=false;
    const view=document.defaultView;
    if(view)view.scrollBy({top:results.getBoundingClientRect().top-resultsDockOffset(view),behavior:'instant'});
    results.focus({preventScroll:true});
  });
  function isTouchActivation(event){
    return event?.pointerType==='touch'||event?.sourceCapabilities?.firesTouchEvents||
      (!event?.pointerType&&event?.detail>0&&document.defaultView?.matchMedia?.('(pointer:coarse)').matches);
  }
  let lastKeyboardActivation=null;
  function rememberKeyboardActivation(event){
    if(event.isTrusted&&(event.key==='Enter'||event.key===' ')){
      lastKeyboardActivation={target:event.target,at:performance.now()};
    }
  }
  for(const name of ['keydown','keyup'])document.addEventListener(name,rememberKeyboardActivation,true);
  document.addEventListener('pointerdown',()=>{lastKeyboardActivation=null;},true);
  function focusAfterAlternativeNavigation(event){
    const view=document.defaultView;
    // Touch-first browsers can report a tap as a plain mouse click or a submit event.
    const touchFirst=view?.matchMedia?.('(pointer: coarse)').matches||
      (view?.navigator.maxTouchPoints>0&&view.matchMedia?.('(hover: none)').matches);
    const target=event?.submitter??event?.currentTarget;
    const keyboard=Boolean(event?.isTrusted&&target&&lastKeyboardActivation?.target===target&&
      (event.type==='submit'||event.detail===0)&&performance.now()-lastKeyboardActivation.at<500);
    lastKeyboardActivation=null;
    return {openKeyboard:!isTouchActivation(event)&&(!touchFirst||keyboard)};
  }
  function browseAlternatives(type,event,{fromSummary=false}={}){
    alternativesFromSummary=fromSummary;
    const partType=slotPartType(type);
    const focus=focusAfterAlternativeNavigation(event);
    if(replacementType===type&&category.value===partType){
      updateAlternativeReturn();
      if(page>1)focusCatalogPage();
      else focusCatalogSearch(focus);
      return;
    }
    if(replacementType)alternativeDrafts.set(replacementType,readCatalogDraft());
    else{
      const draft=readCatalogDraft();
      generalAdvancedOpen=draft.advancedOpen;
      if(category.value||draft.page>1||draft.selectable||draft.values.some(Boolean)){
        generalCatalogDraft={...draft,category:category.value};
      }
    }
    clearCatalogFilters({switchingAlternative:true});
    userTouchedCatalogFilter=true;
    pendingSharedPartId=null;
    category.value=partType;
    replacementType=type;
    refreshCandidateChecker();
    replacementStatus.textContent='';
    applyAlternativeDraft(type);
    prefetchCatalog(partType);
    showParts();
    if(page>1)focusCatalogPage();
    else focusCatalogSearch(focus);
  }
  returnToCatalog.addEventListener('click',event=>{
    if(!replacementType||!generalCatalogDraft)return;
    const draft=generalCatalogDraft;
    clearCatalogFilters();
    category.value=draft.category;
    applyCatalogDraft(draft);
    prefetchCatalog(draft.category);
    showParts();
    if(page>1)focusCatalogPage();
    else focusCatalogSearch(focusAfterAlternativeNavigation(event));
  });
  $('#real-replace-all').addEventListener('click',event=>{
    clearCatalogFilters();
    resetPage();
    const focus=focusAfterAlternativeNavigation(event);
    if(focus.openKeyboard)search.focus();
    else focusCatalogSearch(focus);
  });
  function undoReplacement(comparisonId=null){
    if(!lastSwap)return;
    const {type,before}=lastSwap;
    const next={...chosen};
    if(type===secondaryStorageSlot&&!before)delete next[secondaryStorageSlot];
    else next[type]=before;
    if(!setSelection(next))return;
    replacementStatus.textContent=before?'Cambio deshecho. Recuperada: '+partName(realById.get(before))+'.':'Cambio deshecho. Segunda unidad retirada.';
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
  clear.addEventListener('click',()=>{
    userTouchedCatalogFilter=true;
    pendingSharedPartId=null;
    if(replacementType&&category.value===slotPartType(replacementType)){
      clearFilterValues();
      alternativeDrafts.delete(replacementType);
      compatible.value=defaultAlternativeCompatibility;
      resetPage();
      focusCatalogSearch();
      return;
    }
    clearCatalogFilters();resetPage();search.focus();
  });
  emptyAction.addEventListener('click',()=>{
    const action=emptyAction.dataset.action;
    if(action==='retry'){prefetchCatalog(category.value);showParts();return;}
    if(action==='technical'&&emptyTechnicalField){
      emptyTechnicalField.value='';
      resetPage();
      results.focus({preventScroll:true});
    }else if(action==='query'){userTouchedCatalogFilter=true;pendingSharedPartId=null;search.value='';resetPage();search.focus();}
    else if(action==='warn'||action==='all'){compatible.value=action==='warn'?'warn':'';resetPage();results.focus();}
    else if(action==='brand'||action==='era'){
      if(action==='brand'){userTouchedCatalogFilter=true;pendingSharedPartId=null;}
      (action==='brand'?brand:era).value='';
      if(action==='brand')clearSharedPartParam();
      resetPage();results.focus();
    }
  });
  caseBuildFit.addEventListener('click',()=>{
    if(category.value!=='case')return;
    const {board,gpu}=caseBuildRequirements();
    if(!board&&gpu===null)return;
    caseBoard.value=board;
    caseGpu.value=gpu===null?'':String(gpu);
    resetPage();
    partFilterFocus(gpu===null?caseBoard:caseGpu).focus();
  });
  boardFit.addEventListener('click',()=>{
    if(category.value!=='board')return;
    const {socket,memory,forms}=boardBuildRequirements();
    boardSocket.value=socket;
    boardMemory.value=memory;
    boardForm.value=forms.length?'case':'';
    resetPage();
    partFilterFocus(socket?boardSocket:memory?boardMemory:boardForm).focus();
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
  for(const input of [search,gpuLength,caseGpu,coolerHeight,ramHeight,psuLength])input.addEventListener('input',()=>{
    if(input!==search){resetPage();return;}
    userTouchedCatalogFilter=true;pendingSharedPartId=null;
    page=1;
    if(category.value||search.value.trim().length>=1)prefetchCatalog(category.value);
    showParts();
  });
  for(const control of [category,storage,storageCapacity,psuForm,psuWatts,psuCase,gpuConnector,caseBoard,coolingKind,radiatorSize,boardSocket,boardMemory,boardForm,ramGeneration,ramCapacity,ramModules,brand,era,selectable,compatible,order])control.addEventListener('change',()=>{
    if(control===category||control===brand){userTouchedCatalogFilter=true;pendingSharedPartId=null;}
    resetPage();
  });
  const prefetchChosenCategory=()=>{if(category.value)prefetchCatalog(category.value);};
  search.addEventListener('focus',prefetchChosenCategory);
  brand.addEventListener('focus',prefetchChosenCategory);
  // La apertura inicial en escritorio (línea 272) dispara toggle en una tarea
  // posterior: no debe contar como interacción ni precargar todo el catálogo.
  let advancedToggleReady=false;
  advanced.addEventListener('toggle',()=>{if(advancedToggleReady&&advanced.open)prefetchCatalog(category.value);});
  setTimeout(()=>{advancedToggleReady=true;},0);
  realSavedPanel.addEventListener('toggle',()=>{if(realSavedPanel.open)prefetchCatalog();});
  realOutputPanel.addEventListener('toggle',()=>{if(realOutputPanel.open)prefetchCatalog();});
  $('#real-summary-panel').addEventListener('toggle',()=>{if($('#real-summary-panel').open)prefetchCatalog();});
  function focusCatalogPage(){
    const view=document.defaultView;
    if(view&&paging.getClientRects().length){
      view.scrollBy({top:paging.getBoundingClientRect().top-resultsDockOffset(view),behavior:'instant'});
    }
    pageLabel.focus({preventScroll:true});
  }
  function turnPage(delta){
    page+=delta;
    prefetchCatalog(category.value);
    showParts();
    focusCatalogPage();
  }
  for(const {previous,next} of pagers){
    previous.addEventListener('click',()=>turnPage(-1));
    next.addEventListener('click',()=>turnPage(1));
  }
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
  const quickBox=$('#real-quick-search'), quickInput=$('#real-quick-search-input'), quickResults=$('#real-quick-search-results'), quickStatus=$('#real-quick-search-status');
  const quickChip=$('#real-quick-filter-chip'), quickChipLabel=$('#real-quick-filter-label'), quickChipClear=$('#real-quick-filter-clear');
  const defaultQuickPlaceholder=quickInput.placeholder;
  const quickLabel=type=>({gpu:'Gráfica',ram:'RAM',ssd:'SSD / HDD',psu:'Fuente'}[type]??categories[type]??slotLabels[type]??type);
  const quickTarget=part=>quickFilterSlot&&slotPartType(quickFilterSlot)===part.type?quickFilterSlot:targetSlotFor(part.type);
  function syncQuickSlotHighlight(){
    for(const slotBtn of buildSlots.querySelectorAll('.real-slot')){
      const active=slotBtn.dataset.type===replacementType||slotBtn.dataset.type===quickFilterSlot;
      if(active)slotBtn.setAttribute('aria-current','true');else slotBtn.removeAttribute('aria-current');
    }
  }
  function closeQuickSearch(){quickResults.hidden=true;quickInput.setAttribute('aria-expanded','false');}
  function setQuickFilter(type,{focus=false,scroll=false,open=false}={}){
    quickFilterSlot=type||null;
    const partType=quickFilterSlot?slotPartType(quickFilterSlot):'';
    const label=partType?quickLabel(partType):'';
    if(quickChipLabel)quickChipLabel.textContent=label;
    if(quickChip){
      if(partType)quickChip.dataset.type=partType;else delete quickChip.dataset.type;
      quickChip.hidden=!partType;
    }
    quickChipClear?.setAttribute('aria-label',label?'Quitar filtro de '+label:'Quitar filtro de componente');
    quickBox?.classList.toggle('has-filter',Boolean(partType));
    quickInput.placeholder=label?'Buscar '+label.toLowerCase()+' (modelo o referencia)':defaultQuickPlaceholder;
    syncQuickSlotHighlight();
    if(partType)prefetchCatalog(partType);
    if(scroll)quickBox?.scrollIntoView?.({behavior:'smooth',block:'start'});
    if(focus){try{quickInput.focus({preventScroll:Boolean(scroll)});}catch{quickInput.focus();}}
    if(open)renderQuickSearch({forceOpen:true});
  }
  function openQuickSearchForSlot(type){
    if(quickFilterSlot!==type)quickInput.value='';
    quickStatus.textContent='';
    setQuickFilter(type,{focus:true,scroll:true,open:true});
  }
  function clearQuickFilter(){
    setQuickFilter(null,{focus:true});
    if(quickInput.value.trim().length>=2){prefetchCatalog();renderQuickSearch({forceOpen:true});return;}
    quickResults.replaceChildren();closeQuickSearch();
    quickStatus.textContent='Filtro de componente quitado.';
  }
  function renderQuickSearch({forceOpen=false}={}){
    const query=quickInput.value.trim(), filterType=quickFilterSlot?slotPartType(quickFilterSlot):'';
    if(!filterType&&query.length<2){quickResults.replaceChildren();closeQuickSearch();return;}
    if(filterType&&!forceOpen&&!query&&quickResults.hidden)return;
    const raw=filterRealParts(query,filterType);
    const checker=realCandidateChecker(chosen,{slot:quickFilterSlot||replacementType});
    const matches=filterType&&!query?[...raw].sort((a,b)=>{
      const rank=p=>{const s=quickTarget(p);if(chosen[s]===p.id)return 0;if(p.browseOnly)return 4;const e=checker(p.id);return e?.issues.length?3:e?.warnings.length?2:1;};
      return rank(a)-rank(b);
    }):raw;
    const loaded=filterType?isTypeLoaded(filterType):isFullCatalogLoaded();
    quickResults.replaceChildren();
    if(!matches.length&&!loaded){
      if(catalogLoadError){
        quickResults.append(node('p','No se pudo cargar el catálogo completo. Comprueba tu conexión.','subtle compact real-quick-empty'),
          mkBtn('Reintentar carga','button muted','',()=>{prefetchCatalog(filterType);renderQuickSearch({forceOpen:true});quickInput.focus();}));
      }else quickResults.append(node('p','Cargando catálogo...','subtle compact real-quick-empty'));
    }else if(!matches.length){
      const label=filterType?quickLabel(filterType):'';
      quickResults.append(node('p',query?(label?'Sin coincidencias en '+label+' para «'+query+'».':'Sin coincidencias para «'+query+'».'):'No hay piezas disponibles en esta categoría.','subtle compact real-quick-empty'));
    }else{
      const list=node('ul','','real-quick-list');
      list.setAttribute('role','list');
      for(const part of matches.slice(0,8)){
        const item=node('li','','real-quick-item'), info=node('div','','real-quick-info'), top=node('div','','real-quick-meta');
        const slot=quickTarget(part), active=chosen[slot]===part.id;
        top.append(node('span',slotLabels[slot],'real-quick-cat'));
        if(!part.browseOnly){
          const ev=checker(part.id), level=active?'current':ev?.issues.length?'issue':ev?.warnings.length?'pending':'ok';
          const tag=node('span',active?'En tu montaje':level==='issue'?'Conflicto':level==='pending'?'Con avisos':'Compatible','real-quick-badge');
          tag.dataset.level=level;top.append(tag);
        }
        info.append(top,node('strong',partName(part),'real-quick-name'),node('small',part.reference,'subtle'),priceStateNode(part));
        const actions=node('div','','real-quick-actions');
        if(!part.browseOnly){
          const pick=mkBtn(active?'Elegida':'Elegir','button'+(active?' muted':''),'Elegir '+partName(part)+' en '+slotLabels[slot],()=>{
            if(!setSelection({...chosen,[slot]:part.id},slot))return;
            quickStatus.textContent='Elegido: '+slotLabels[slot]+' · '+partName(part)+'.';
            quickInput.value='';closeQuickSearch();quickInput.focus();
          });
          pick.disabled=active;actions.append(pick);
        }
        if(online){
          const details=node('a','Ver ficha','button muted');
          details.href=partPagePath(part);
          details.setAttribute('aria-label','Ver ficha técnica de '+partName(part));
          actions.append(details);
        }else actions.append(mkBtn('Ver ficha','button muted','Ver '+partName(part)+' en el catálogo',()=>{
          clearCatalogFilters();userTouchedCatalogFilter=true;pendingSharedPartId=null;
          search.value=part.reference;category.value=part.type;resetPage();closeQuickSearch();focusCatalogSearch({openKeyboard:false});
        }));
        const thumb=partPhoto(part,'real-quick-thumb',()=>item.classList.remove('real-quick-item-photo'));
        if(thumb){
          thumb.alt='';thumb.setAttribute('aria-hidden','true');
          if(thumb.complete&&thumb.naturalWidth>0)thumb.dataset.loaded='1';
          else thumb.addEventListener('load',()=>{thumb.dataset.loaded='1';},{once:true});
          item.classList.add('real-quick-item-photo');item.append(thumb);
        }
        item.append(info,actions);list.append(item);
      }
      quickResults.append(list);
      if(matches.length>8||(filterType&&loaded&&matches.length)){
        quickResults.append(mkBtn(filterType?'Ver los '+matches.length+' modelos de '+quickLabel(filterType).toLowerCase()+' en el catálogo →':'Ver los '+matches.length+' resultados en el catálogo →','button muted real-quick-all','',event=>{
          closeQuickSearch();
          if(quickFilterSlot){const target=quickFilterSlot;setQuickFilter(null);browseAlternatives(target,event);if(query){search.value=query;resetPage();}}
          else{clearCatalogFilters();userTouchedCatalogFilter=true;pendingSharedPartId=null;search.value=query;resetPage();focusCatalogSearch({openKeyboard:false});}
        }));
      }
    }
    quickResults.hidden=false;quickInput.setAttribute('aria-expanded','true');
    quickStatus.textContent=!matches.length&&!loaded?(catalogLoadError?'No se pudo cargar el catálogo completo.':'Cargando catálogo...'):
      matches.length===1?'1 coincidencia.':matches.length?matches.length+' coincidencias.':'Sin coincidencias.';
  }
  quickInput.addEventListener('input',()=>{
    quickStatus.textContent='';
    if(quickFilterSlot)prefetchCatalog(slotPartType(quickFilterSlot));
    else if(quickInput.value.trim().length>=2)prefetchCatalog();
    renderQuickSearch({forceOpen:Boolean(quickFilterSlot)});
  });
  for(const ev of ['focus','click'])quickInput.addEventListener(ev,()=>{if(quickFilterSlot&&quickResults.hidden)renderQuickSearch({forceOpen:true});});
  quickChipClear?.addEventListener('click',clearQuickFilter);
  quickInput.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&!quickResults.hidden){event.preventDefault();closeQuickSearch();}
    else if(event.key==='ArrowDown'&&!quickResults.hidden){event.preventDefault();quickResults.querySelector('button:not(:disabled),a[href]')?.focus();}
    else if(event.key==='Backspace'&&quickFilterSlot&&!quickInput.value){event.preventDefault();clearQuickFilter();}
  });
  quickResults.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&!quickResults.hidden){event.preventDefault();closeQuickSearch();quickInput.focus();}
    else if(event.key==='ArrowDown'||event.key==='ArrowUp'){
      const btns=[...quickResults.querySelectorAll('button:not(:disabled),a[href]')];
      const idx=btns.indexOf(document.activeElement);
      if(idx<0)return;
      event.preventDefault();
      if(event.key==='ArrowUp'&&idx===0)quickInput.focus();
      else btns[Math.min(btns.length-1,Math.max(0,idx+(event.key==='ArrowDown'?1:-1)))].focus();
    }
  });
  document.addEventListener('click',event=>{if(!quickResults.hidden&&!event.target.closest?.('.real-quick-search')&&!event.target.closest?.('.real-slot'))closeQuickSearch();});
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
      try{text=await file.text();}catch{text='';}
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
  function clearPresetPreview(message){
    presetPreviewCount.textContent=message;
    presetPreviewParts.hidden=true;
    presetPreviewParts.replaceChildren();
    presetPreviewChecks.hidden=true;
    presetPreviewChecks.replaceChildren();
    presetPreviewApply.disabled=true;
  }
  async function showPresetPreview({load=true}={}){
    const key=presetChoice.value, preset=realPresets[key];
    if(!preset)return;
    const missing=presetMissingTypes(preset);
    if(!load&&(pendingPresetPreviewKey===key||missing.length))return;
    const request=++presetPreviewRequestToken;
    pendingPresetPreviewKey=null;
    if(missing.length){
      pendingPresetPreviewKey=key;
      clearPresetPreview('Cargando ejemplo…');
      presetPreviewApply.setAttribute('aria-busy','true');
      try{
        await Promise.all(missing.map(type=>ensureCatalogForType(type)));
      }catch{
        if(!isActiveView()||request!==presetPreviewRequestToken)return;
        pendingPresetPreviewKey=null;
        presetPreviewApply.removeAttribute('aria-busy');
        if(!presetPreview.open)return;
        presetPreviewApply.disabled=true;
        presetPreviewCount.textContent='No se pudo cargar la vista previa. Comprueba tu conexión.';
        return;
      }
      if(!isActiveView()||request!==presetPreviewRequestToken)return;
      pendingPresetPreviewKey=null;
      presetPreviewApply.removeAttribute('aria-busy');
      if(!presetPreview.open)return;
    }
    if(request!==presetPreviewRequestToken||!presetPreview.open)return;
    presetPreviewApply.removeAttribute('aria-busy');
    if(!presetAvailable(preset)){
      clearPresetPreview('No se pudo cargar la vista previa.');
      return;
    }
    const diff=realBuildDiff(chosen,preset);
    if(!diff)return;
    const {differences,total,checksB}=diff, count=differences.length;
    presetPreviewCount.textContent=count===0?'Ya usas esta configuración.':
      count===1?'Cambiaría 1 de '+total+' piezas.':'Cambiarían '+count+' de '+total+' piezas.';
    presetPreviewParts.hidden=!count;
    presetPreviewParts.replaceChildren(...differences.map(({type,from,to})=>{
      const item=node('li'), values=node('div','','real-preset-preview-models');
      for(const [side,label,part] of [['current','Tu pieza',from],['example','Con el ejemplo',to]]){
        const line=node('p','','real-preset-preview-value');
        line.dataset.side=side;
        line.append(node('span',label,'real-preset-preview-label'),node('span',partName(part),'real-preset-preview-model'));
        values.append(line);
      }
      item.append(node('strong',slotLabels[type]),values);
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
  presetChoice.addEventListener('change',()=>showPresetPreview());
  presetPreview.addEventListener('toggle',()=>{
    if(presetPreview.open)showPresetPreview();
    else cancelPendingPresetPreview();
  });
  $('#real-preset-preview-close').addEventListener('click',()=>{
    presetPreview.open=false;
    presetPreviewToggle.focus();
  });
  presetPreviewApply.addEventListener('click',()=>{
    const button=presetButtons.find(item=>item.dataset.realPreset===presetChoice.value);
    if(!button||presetPreviewApply.disabled)return;
    const preset=realPresets[presetChoice.value];
    if(!preset||!presetAvailable(preset))return;
    presetPreview.open=false;
    button.click();
    if(realSlotsFor(chosen,preset).every(type=>chosen[type]===preset[type]))button.focus();
  });
  presetPreview.hidden=false;
  function commitPreset(button,preset,previous){
    if(!setSelection({...preset}))return false;
    previousPresetSelection=previous;lastPresetButton=button;
    trackEvent('build_preset_applied',{preset_id:button.dataset.realPreset});
    presetStatus.textContent='Ejemplo cargado: '+presetName(button)+'.';
    presetUndo.hidden=false;
    return true;
  }
  for(const button of presetButtons)button.addEventListener('click',async()=>{
    const preset=realPresets[button.dataset.realPreset];
    if(!preset)return;
    if(realSlotsFor(chosen,preset).every(type=>chosen[type]===preset[type])){
      cancelPendingPreset();
      return;
    }
    const previous={...chosen};
    const missing=presetMissingTypes(preset);
    if(!missing.length){
      if(presetAvailable(preset))commitPreset(button,preset,previous);
      else{cancelPendingPreset();presetStatus.textContent='No se pudo cargar el ejemplo.';}
      return;
    }
    if(pendingPresetButton===button)return;
    cancelPendingPreset();
    if(!upgrade.allows(preset))return;
    const request=presetRequestToken;
    pendingPresetButton=button;
    button.setAttribute('aria-busy','true');
    presetStatus.textContent='Cargando ejemplo…';
    const selectionAtRequest=chosen;
    try{
      await Promise.all(missing.map(type=>ensureCatalogForType(type)));
    }catch{
      if(!isActiveView()||request!==presetRequestToken)return;
      finishPendingPreset(button);
      presetStatus.textContent='No se pudo cargar el ejemplo. Comprueba tu conexión.';
      return;
    }
    if(!isActiveView()||request!==presetRequestToken)return;
    finishPendingPreset(button);
    if(chosen!==selectionAtRequest||!presetAvailable(preset)){
      if(chosen===selectionAtRequest)presetStatus.textContent='No se pudo cargar el ejemplo.';
      return;
    }
    commitPreset(button,preset,previous);
  });
  presetUndo.addEventListener('click',()=>{
    if(!previousPresetSelection)return;
    const previous=previousPresetSelection, trigger=lastPresetButton;
    if(!setSelection(previous))return;
    presetStatus.textContent='Montaje anterior recuperado.';
    trigger.focus({preventScroll:true});
  });
  if(sharedCompare){
    compareIds=sharedCompare;compareOpen=true;
    if(!sharedPart&&!pendingSharedPartId)category.value=realById.get(compareIds[0]).type;
  }
  showParts();
  if(sharedCompare){
    showComparison(true);
    if(location.hash==='#real-comparison')setCompareOpen(true);
  }else if(compareCodes.length&&!pendingSharedCompareCode){
    setCompareStatus('No se ha podido abrir este enlace de comparación. Puedes elegir nuevas fichas.');
  }
  schedulePriceRefresh();
  if(online){
    loadPublishedPrices().then(rows=>{
      if(rows.length&&typeof document!=='undefined'&&document===doc&&doc.defaultView&&priceRows.isConnected)refreshPrices();
    });
  }
  alignLinkedReview();
  document.defaultView?.addEventListener('hashchange',alignLinkedReview);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshPrices();});
  const catalogHashes=new Set(['#catalogo-real','#real-comparison','#real-build-title','#real-saved-title','#real-output-title','#real-search','#real-summary-title']);
  if(pendingStoredSelection||pendingStoredSaved||budgetView.hasPendingStored||pendingSharedPartId||pendingSharedBuildCode||pendingSharedCompareCode||catalogHashes.has(location.hash)){
    prefetchCatalog();
  }
  document.defaultView?.addEventListener('hashchange',()=>{
    if(catalogHashes.has(location.hash))prefetchCatalog();
  });
  for(const link of document.querySelectorAll('a[href="#catalogo-real"],a[href="/#catalogo-real"],a[href="#real-saved-title"],a[href="#real-output-title"],a[href="#real-summary-title"]')){
    link.addEventListener('click',()=>prefetchCatalog());
  }
  if(typeof document.defaultView?.IntersectionObserver==='function'){
    const observeResults=()=>{
      const observer=new document.defaultView.IntersectionObserver(entries=>{
        if(!entries.some(entry=>entry.isIntersecting))return;
        observer.disconnect();
        prefetchCatalog();
      },{rootMargin:'0px'});
      observer.observe(results);
    };
    // Tras load: antes de asentar fuente e imágenes el catálogo puede parecer
    // visible aunque quede bajo el pliegue.
    if(document.readyState==='complete')observeResults();
    else document.defaultView.addEventListener('load',observeResults,{once:true});
  }
  const gameTitle=$('#game-title'), gameProfile=$('#game-profile'), gameTarget=$('#game-target');
  const gameMetric=$('#game-metric'), gameApply=$('#game-apply'), gameUndo=$('#game-undo');
  const gameStatus=$('#game-status'), fps=value=>value.toFixed(1).replace('.',',');
  let gamingBuild=null, beforeGaming=null;
  function syncGameButton(){
    const same=gamingBuild&&Object.keys(categories).every(type=>chosen[type]===gamingBuild[type]);
    gameApply.disabled=!gamingBuild||same;
    gameApply.textContent=same?'Montaje en uso':'Aplicar las 8 piezas';
  }
  const extraSelects=[$('#game-extra-1'),$('#game-extra-2')];
  let companions=[];
  function selectedCompanions(){
    return extraSelects.filter(select=>select.value!=='').map(select=>companions[Number(select.value)]);
  }
  function syncCompanions(){
    if(!gamingMod)return;
    const selected=selectedCompanions();
    for(const select of extraSelects){
      const other=extraSelects.find(s=>s!==select);
      const used=other.value===''?null:companions[Number(other.value)].index;
      for(const option of select.options)option.disabled=option.value!==''&&companions[Number(option.value)].index===used;
    }
    $('#game-more summary').textContent=selected.length?'Juegos adicionales ('+selected.length+')':'Añadir hasta dos juegos';
    showGame();
  }
  function updateCompanions(){
    if(!gamingMod)return;
    const {games,companionProfiles,metricInfo}=gamingMod;
    const previous=extraSelects.map(select=>select.value===''?null:companions[Number(select.value)]);
    companions=companionProfiles(gameTitle.selectedIndex,gameProfile.selectedIndex);
    $('#game-more').hidden=!companions.length;
    gameMetric.options[1].textContent=metricInfo(games[gameTitle.selectedIndex]).lowLabel;
    const taken=new Set();
    for(const [i,select] of extraSelects.entries()){
      const empty=node('option','Ninguno');
      empty.value='';
      select.replaceChildren(empty,...companions.map((item,index)=>{
        const option=node('option',item.name+' · '+item.quality);
        option.value=String(index);
        return option;
      }));
      const old=previous[i];
      if(!old||taken.has(old.index))continue;
      const match=companions.findIndex(item=>item.index===old.index&&item.quality===old.quality);
      if(match>=0){select.value=String(match);taken.add(old.index);}
    }
    syncCompanions();
  }
  function renderBenchmarkDoc(rows){
    const dl=$('#game-doc');
    dl.replaceChildren(...rows.flatMap(([label,value])=>{
      const dd=node('dd',value??'No documentado');
      if(!value)dd.className='game-doc-missing';
      return [node('dt',label),dd];
    }));
  }
  function showGameEvidence(pick,lab,metric,goal){
    const {qualityForModel,metricInfo,benchmarkDocumentationFor}=gamingMod;
    const results=$('#game-results-list');
    results.replaceChildren();
    for(const {game,profile,average,low} of pick.results){
      const entry=node('div','','game-evidence');
      const link=node('a',game.name);
      link.href=game.url;
      link.target='_blank';
      link.rel='noopener noreferrer';
      link.setAttribute('aria-label',game.name+' · prueba de '+lab.name+' (abre otra pestaña)');
      const score=metric==='average'?average:low;
      const state=goal==='max'?'':score>=goal?' · Alcanza el objetivo':' · Por debajo del objetivo';
      const quality=qualityForModel(profile[1],pick.model);
      entry.append(link,node('small',profile[0]+' · '+quality));
      if(pick.results.length>1)entry.append(node('span',fps(average)+' FPS medios · '+metricInfo(game).lowLabel+' de '+fps(low)+' FPS'+state));
      results.append(entry);
    }
    const game=pick.results[0].game;
    results.prepend(node('p','Referencia de '+lab.name+' · '+game.date));
    $('#game-context').textContent=metricInfo(game).description+' La CPU y el modelo de GPU coinciden con la prueba. El montaje completo puede rendir de otra forma por la memoria, la variante de GPU y las actualizaciones. Los campos «No documentado» no los publica el medio en esta campaña.';
    $('#game-source').textContent=lab.name+' · '+game.date+' · CPU de la prueba: '+partName(realById.get(game.cpu));
    renderBenchmarkDoc(benchmarkDocumentationFor(pick.results,pick.model));
  }
  function renderGamingParts(build,notes){
    gamingBuild=build;
    syncGameButton();
    gameStatus.textContent='';
    const parts=$('#game-parts');
    parts.replaceChildren();
    if(build)for(const [type,title] of Object.entries(categories)){
      const label=({cpu:'CPU',gpu:'GPU',ssd:'Disco',board:'Placa',ram:'RAM',cooler:'Refrigeración'})[type]??title;
      parts.append(node('dt',label),node('dd',partName(realById.get(build[type]))));
    }
    $('#game-notes').textContent=build?notes:'Sin montaje compatible para esta combinación.';
  }

  const cpuGame=$('#cpu-game'),cpuQuality=$('#cpu-quality'),cpuGpu=$('#cpu-gpu');
  const cpuResolution=$('#cpu-resolution'),cpuBase=$('#cpu-base'),cpuSelected=$('#cpu-selected');
  const cpuName=id=>realById.get(id).model;
  function choices(select,labels,index=0){
    select.replaceChildren(...labels.map(label=>node('option',label)));
    select.selectedIndex=index;
  }
  const cpuSeries=$('#cpu-series');
  const cpuNumber=new Intl.NumberFormat('es-ES',{maximumFractionDigits:1});
  function updateCpuSeries(){
    if(!cpuGamingMod)return;
    const {cpuCatalog}=cpuGamingMod;
    const tests=cpuCatalog[cpuGame.selectedIndex].tests;
    choices(cpuSeries,tests.map(test=>test.label),Math.max(0,tests.findIndex(test=>test.label===cpuSeries.value)));
    cpuSeries.disabled=tests.length===1;
    updateCpuOptions();
  }
  let previousBase,previousSelection;
  function updateCpuOptions(){
    if(!cpuGamingMod)return;
    const {cpuCatalog}=cpuGamingMod;
    const test=cpuCatalog[cpuGame.selectedIndex].tests[cpuSeries.selectedIndex];
    for(const [select,labels,initial] of [[cpuQuality,test.quality,0],[cpuResolution,test.resolutions,0],[cpuGpu,test.graphics,1]]){
      const previous=labels.indexOf(select.value);
      choices(select,labels,previous<0?Math.min(initial,labels.length-1):previous);
      select.disabled=labels.length===1;
    }
    const names=test.processors.map(cpuName);
    choices(cpuBase,names,test.base);
    choices(cpuSelected,names,test.selected);
    previousBase=test.base;
    previousSelection=test.selected;
    if(!$('#cpu-controls').hidden)showCpu();
  }
  function cpuScaling(game,test,matrix,from,to){
    const {cpuCsv}=cpuGamingMod;
    const panel=node('div','','cpu-scaling');
    const reference=cpuName(from.id),selected=cpuName(to.id),lowLabel=test.lowLabel??'1% low';
    panel.append(node('h3','Efecto del cambio de CPU'),
      node('p',selected+' frente a '+reference+' · '+cpuQuality.value));
    const percent=n=>(n>0?'+':'')+cpuNumber.format(n)+' %';
    if(matrix.flat().length>1){
      panel.append(node('p','Cada casilla muestra la diferencia en FPS medios y, debajo, en '+lowLabel+'. Selecciona una para ver el montaje.'));
      const table=node('table');
      table.setAttribute('aria-label','Diferencias frente a '+reference);
      const header=table.createTHead().insertRow();
      for(const text of ['GPU',...test.resolutions]){const cell=node('th',text);cell.scope='col';header.append(cell);}
      const body=table.createTBody();
      for(const [g,group] of matrix.entries()){
        const row=body.insertRow();
        const rowHead=node('th',test.graphics[g]);rowHead.scope='row';row.append(rowHead);
        for(const [r,cell] of group.entries()){
          const button=node('button',percent(cell.averagePct));
          button.type='button';
          button.append(node('small',percent(cell.lowPct)));
          button.setAttribute('aria-pressed',String(g===cpuGpu.selectedIndex&&r===cpuResolution.selectedIndex));
          button.setAttribute('aria-label',cell.card+' · '+cell.size+' · Media '+percent(cell.averagePct)+' · '+lowLabel+' '+percent(cell.lowPct));
          button.addEventListener('click',()=>{
            cpuGpu.selectedIndex=g;
            cpuResolution.selectedIndex=r;
            showCpu();
            $('#game-results-list .cpu-scaling [aria-pressed=true]').focus({preventScroll:true});
          });
          row.insertCell().append(button);
        }
      }
      panel.append(table);
    }
    const download=node('button','Descargar comparación de CPU · CSV','button muted');
    download.type='button';
    download.addEventListener('click',()=>{
      downloadLocalFile(cpuCsv(game,test,cpuQuality.value,matrix,reference,selected),'text/csv;charset=utf-8','PiezaClave-CPU.csv');
      trackEvent('benchmark_csv_exported',{source:'cpu'});
    });
    panel.append(download);
    return panel;
  }
  function showCpu(){
    if(!cpuGamingMod)return;
    const {cpuCatalog,cpuComparison}=cpuGamingMod;
    const game=cpuCatalog[cpuGame.selectedIndex],test=game.tests[cpuSeries.selectedIndex];
    const {scores,from,to,matrix,averageDelta,lowDelta,build,platformChange}=cpuComparison(
      cpuGame.selectedIndex,cpuQuality.selectedIndex,cpuResolution.selectedIndex,
      cpuGpu.selectedIndex,cpuBase.selectedIndex,cpuSelected.selectedIndex,cpuSeries.selectedIndex);
    const delta=n=>(n>0?'+':'')+cpuNumber.format(n);
    const current=matrix[cpuGpu.selectedIndex][cpuResolution.selectedIndex];
    const stats=node('div','','game-stats');
    for(const [label,value,diff,pct] of [['FPS medios',to.average,averageDelta,current.averagePct],[test.lowLabel??'1% low',to.low,lowDelta,current.lowPct]]){
      const stat=node('div');
      stat.append(node('strong',cpuNumber.format(value)),node('span',label),node('small',delta(diff)+' FPS · '+delta(pct)+' % frente a la referencia'));
      stats.append(stat);
    }
    const answer=$('#game-answer');
    answer.dataset.reached='true';
    answer.replaceChildren(node('h3',cpuName(to.id)+' · '+cpuGpu.value),stats,
      node('p',game.name+' · '+cpuResolution.value+' · '+cpuQuality.value),
      node('strong',from===to?'Elige otro procesador para comparar.':
        'Frente a '+cpuName(from.id)+' · '+delta(current.averagePct)+' % en FPS medios'));
    const results=$('#game-results-list');
    const table=node('table','','cpu-scores');
    table.setAttribute('aria-label','Rendimiento por procesador con '+cpuGpu.value);
    const head=table.createTHead().insertRow();
    for(const title of ['Procesador','Media',test.lowLabel??'1% low']){const cell=node('th',title);cell.scope='col';head.append(cell);}
    const body=table.createTBody();
    for(const score of scores){
      const row=body.insertRow(),title=node('th',cpuName(score.id));
      title.scope='row';
      if(score===to||score===from){
        row.className=score===to?'cpu-chosen':'cpu-baseline';
        title.append(node('small',score===to?'Montaje':'Referencia'));
      }
      row.append(title,node('td',cpuNumber.format(score.average)),node('td',cpuNumber.format(score.low)));
    }
    const source=extLink(test.credit,test.source);
    const platforms=[from.socket,to.socket].sort().join(' y ');
    results.replaceChildren(source,node('p',platformChange?
      'Entre '+platforms+' cambia la placa y puede cambiar la RAM. La diferencia corresponde al conjunto.':
      'Con la misma gráfica, una diferencia pequeña puede deberse a la variación de la prueba.'),table);
    if(from!==to)results.insertBefore(cpuScaling(game,test,matrix,from,to),table);
    $('#game-source').textContent=test.setup;
    const doc=test.doc??{};
    renderBenchmarkDoc([
      ['Campaña',doc.campaign??test.credit],['Plataformas (placa y RAM)',doc.platforms??null],
      ['Gráfica de la prueba',doc.gpuVariants??test.graphics.join(', ')],['Drivers',doc.drivers??null],
      ['Sistema operativo',doc.os??null],['Escena o ruta',doc.scene??null],
      ['Ajustes',doc.settings??(cpuResolution.value+' · '+cpuQuality.value)],
      ['Métrica',doc.metric??'FPS medios y 1% low'],['Pasadas',doc.passes??null],
      ['Notas',doc.notes??null]
    ]);
    $('#game-context').textContent=(test.lowLabel?'La segunda cifra es la métrica publicada por el medio, no un 1% low. ':'El 1% low refleja los momentos de menor fluidez. ')+'La prueba no identifica por sí sola el componente limitante. Los campos «No documentado» no los publica el medio en esta campaña.';
    renderGamingParts(build,'La propuesta conserva los modelos de CPU y GPU. La placa, la memoria y la variante de la gráfica pueden diferir del equipo probado. Revisa la BIOS.');
  }
  cpuGame.addEventListener('change',updateCpuSeries);
  cpuSeries.addEventListener('change',updateCpuOptions);
  for(const select of [cpuQuality,cpuGpu,cpuResolution])select.addEventListener('change',showCpu);
  for(const select of [cpuBase,cpuSelected])select.addEventListener('change',()=>{
    if(!cpuGamingMod)return;
    if(cpuBase.selectedIndex===cpuSelected.selectedIndex){
      if(select===cpuBase)cpuSelected.selectedIndex=previousBase;
      else cpuBase.selectedIndex=previousSelection;
    }
    previousBase=cpuBase.selectedIndex;
    previousSelection=cpuSelected.selectedIndex;
    showCpu();
  });
  const gamingPanel=$('#gaming');
  let gamingWantedCpu=false, gpuGamingInit=false, cpuGamingInit=false, gamingInitialGpuOpen=true, gamingReadySeq=0;
  function initGpuGaming(){
    if(gpuGamingInit||!gamingMod)return;
    gpuGamingInit=true;
    const {games,labs}=gamingMod;
    gameTitle.replaceChildren(...games.map(game=>node('option',game.name+' · '+labs[game.lab].name+' '+game.date)));
    updateGameProfiles();
  }
  function initCpuGaming(){
    if(cpuGamingInit||!cpuGamingMod)return;
    cpuGamingInit=true;
    choices(cpuGame,cpuGamingMod.cpuCatalog.map(game=>game.name));
    updateCpuSeries();
  }
  async function ensureGamingReady(wantCpu=gamingWantedCpu){
    const seq=++gamingReadySeq;
    const needLoading=wantCpu?(!cpuGamingMod||!gamingMod):!gamingMod;
    if(needLoading){
      $('#game-answer').textContent='Cargando comparativas de rendimiento...';
      gameApply.disabled=true;
    }
    try{
      if(wantCpu)await loadCpuGamingModule();
      else await loadGamingModule();
    }catch{
      if(isActiveView()&&seq===gamingReadySeq&&gamingWantedCpu===wantCpu){
        $('#game-answer').textContent='No se pudieron cargar las comparativas. Comprueba tu conexión y vuelve a intentarlo.';
      }
      return;
    }
    if(!isActiveView()||seq!==gamingReadySeq||gamingWantedCpu!==wantCpu)return;
    const count=(wantCpu?cpuGamingMod.cpuCatalog:gamingMod.games).length;
    $('#game-count').textContent=!wantCpu&&gamingInitialGpuOpen?count+' pruebas de juego':count+' juegos';
    if(wantCpu){
      const first=!cpuGamingInit;
      initCpuGaming();
      if(!first)showCpu();
    }else{
      const first=!gpuGamingInit;
      initGpuGaming();
      if(!first)showGame();
    }
  }
  function setGamingMode(cpu){
    gamingWantedCpu=cpu;
    gamingInitialGpuOpen=false;
    $('#cpu-controls').hidden=!cpu;
    $('#gpu-controls').hidden=cpu;
    $('#game-comparison').hidden=cpu;
    $('#gpu-mode').setAttribute('aria-pressed',String(!cpu));
    $('#cpu-mode').setAttribute('aria-pressed',String(cpu));
    if(cpu?cpuGamingMod&&gamingMod:gamingMod){
      $('#game-count').textContent=(cpu?cpuGamingMod.cpuCatalog:gamingMod.games).length+' juegos';
      if(cpu){
        const first=!cpuGamingInit;
        initCpuGaming();
        if(!first)showCpu();
      }else{
        const first=!gpuGamingInit;
        initGpuGaming();
        if(!first)showGame();
      }
    }else if(gamingPanel?.open){
      ensureGamingReady(cpu);
    }
  }
  $('#gpu-mode').addEventListener('click',()=>setGamingMode(false));
  $('#cpu-mode').addEventListener('click',()=>setGamingMode(true));
  const limitInput=$('#game-limit'),costs=$('#game-costs'),quotes=new Map();
  function updateCosts(options,metric){
    const {gamingBuildKey,gamingCents}=gamingMod;
    const signature=JSON.stringify(options.map(row=>[gamingBuildKey(row.build),row[metric]]));
    if(costs.dataset.signature===signature)return;
    costs.dataset.signature=signature;
    costs.replaceChildren();
    for(const row of options){
      const key=gamingBuildKey(row.build);
      const label=node('label',row.model+' · '+fps(row[metric])+' FPS');
      const input=node('input');
      input.inputMode='decimal';
      input.placeholder='Total del PC (€)';
      input.maxLength=10;
      input.value=quotes.get(key)??'';
      input.dataset.build=key;
      input.setAttribute('aria-invalid',String(!!input.value&&!gamingCents(input.value)));
      label.append(input);
      costs.append(label);
    }
  }
  function recalculateBudget(){
    if(!gamingMod)return;
    $('#game-gpu').value='';
    showGame();
  }
  costs.addEventListener('input',({target})=>{
    if(!gamingMod)return;
    quotes.set(target.dataset.build,target.value);
    target.setAttribute('aria-invalid',String(!!target.value&&!gamingMod.gamingCents(target.value)));
    recalculateBudget();
  });
  limitInput.addEventListener('input',recalculateBudget);
  $('#game-clear').addEventListener('click',()=>{
    quotes.clear();
    delete costs.dataset.signature;
    limitInput.value='';
    recalculateBudget();
  });
  let comparisonModel='';
  function renderGpuComparison(chart,options,pick,lowLabel){
    const {gamingCsv,compareGaming,qualityForModel}=gamingMod;
    const download=node('button','Descargar CSV · '+options.length+' gráficas');
    download.type='button';
    download.addEventListener('click',()=>{downloadLocalFile(gamingCsv(options),'text/csv;charset=utf-8','PiezaClave-FPS.csv');trackEvent('benchmark_csv_exported',{source:'gpu'});});
    chart.append(download);
    const others=options.filter(row=>row!==pick).reverse();
    if(!others.length){
      chart.append(node('p','Se necesitan dos gráficas con datos comunes para comparar.'));
      return;
    }
    const label=node('label','Comparar '+pick.model+' con la referencia');
    const select=node('select');
    select.id='game-reference';
    select.append(...others.map(row=>node('option',row.model)));
    if(others.some(row=>row.model===comparisonModel))select.value=comparisonModel;
    label.append(select);
    const output=node('div');
    output.setAttribute('aria-live','polite');
    chart.append(label,output);
    const signed=value=>(value>0?'+':'')+fps(value);
    function refresh(){
      const reference=others[select.selectedIndex];
      const comparison=compareGaming(pick,reference);
      output.replaceChildren();
      if(!comparison){
        output.append(node('p','Sin mediciones comparables.'));
        return;
      }
      const {rows,average,low}=comparison;
      if(rows.length>1){
        output.append(node('p','Índice de '+pick.model+' · FPS medios '+fps(average)+' · '+lowLabel+' '+fps(low)),
          node('p','Referencia = 100. Media geométrica de las razones por juego, con el mismo peso. El objetivo sigue dependiendo del peor resultado.'));
      }
      for(const row of rows){
        const table=node('table','','gpu-duel');
        const quality=qualityForModel(row.profile[1],pick.model);
        const otherQuality=qualityForModel(row.profile[1],reference.model);
        const settings=quality===otherQuality?quality:pick.model+' · '+quality+' / '+reference.model+' · '+otherQuality;
        table.createCaption().textContent=row.game.name+' · '+row.profile[0]+' · '+settings;
        const header=table.createTHead().insertRow();
        for(const text of ['FPS',pick.model,reference.model,'Diferencia']){const cell=node('th',text);cell.scope='col';header.append(cell);}
        const body=table.createTBody();
        for(const [name,data] of [['Media',row.average],[lowLabel,row.low]]){
          const line=body.insertRow();
          const rowHead=node('th',name);rowHead.scope='row';
          line.append(rowHead,node('td',fps(data.value)),node('td',fps(data.origin)));
          const delta=node('td',signed(data.delta));
          delta.append(node('small',signed(100*(data.ratio-1))+' %'));
          line.append(delta);
        }
        output.append(table);
      }
    }
    select.addEventListener('change',()=>{
      comparisonModel=select.value;
      refresh();
    });
    refresh();
  }
  function showGame(){
    if(!gamingMod)return;
    const {games,gamingPlan,gamingCents,budgetPlan,metricInfo,labs}=gamingMod;
    const game=games[gameTitle.selectedIndex], goal=gameTarget.value==='max'?'max':Number(gameTarget.value),metric=gameMetric.value;
    const all=gamingPlan(gameTitle.selectedIndex,gameProfile.selectedIndex,goal,metric,selectedCompanions());
    const limited=limitInput.value.trim()!=='',limit=gamingCents(limitInput.value);
    updateCosts(all?.options??[],metric);
    const totals=new Map([...quotes].map(([key,value])=>[key,gamingCents(value)]));
    const plan=limited?budgetPlan(all,limit,totals,goal,metric):all;
    const invalid=costs.querySelector('[aria-invalid=true]');
    limitInput.setAttribute('aria-invalid',String(limited&&!limit));
    $('#game-cost-guide').textContent=realById.get(game.cpu).model+' · '+(metric==='average'?'FPS medios':metricInfo(game).lowLabel)+
      '. Con límite solo se comparan los PC con importe válido. Deja el límite vacío para comparar todas las gráficas.';
    $('#game-budget-status').textContent=(invalid?'Revisa los importes marcados. Usa números positivos con hasta dos decimales. ':'')+
      (!limited?'':!limit?'Introduce un límite positivo con hasta dos decimales.':
        (plan?.options.length??0)+' de '+(all?.options.length??0)+' montajes con total personal dentro de '+eur.format(limit/100)+'.');
    $('#game-budget summary').textContent=limited?'Editar presupuesto':'Filtrar por presupuesto';
    const answer=$('#game-answer');
    const gpuChoice=$('#game-gpu');
    const requested=gpuChoice.value;
    const auto=node('option','Automática');
    auto.value='';
    gpuChoice.replaceChildren(auto,...(plan?.options??[]).map(row=>node('option',row.model)));
    const manual=plan?.options.find(row=>row.model===requested);
    const pick=manual??plan?.pick;
    gpuChoice.value=manual?.model??'';
    gpuChoice.disabled=!plan;
    const hint=$('#game-gpu-hint');
    hint.textContent=!plan?'':manual?'Selección automática para este objetivo: '+plan.pick.model+' · '+fps(plan.pick[metric])+' FPS.':
      (requested&&limited?'Se ha restablecido la selección automática. ':requested?'Sin datos comunes para '+requested+'. Se ha restaurado la selección automática. ':'')+
      plan.options.length+' gráficas con mediciones en todos los perfiles elegidos.';
    if(!plan){
      renderGamingParts(null,'');
      answer.dataset.reached='false';
      answer.textContent=limited&&all?'Sin montajes dentro del presupuesto. Revisa el límite y los totales de los PC.':'Sin propuestas compatibles para esta prueba.';
      for(const id of ['parts','context','source','chart','notes','results-list','doc'])$('#game-'+id).replaceChildren();
      return;
    }
    const {options}=plan;
    const reached=goal==='max'?pick[metric]===options.at(-1)[metric]:pick[metric]>=goal;
    const [resolution]=game.profiles[gameProfile.selectedIndex];
    const lab=labs[game.lab], multi=pick.results.length>1;
    const label=metric==='average'?'FPS medios':metricInfo(game).lowLabel;
    const stats=node('div','','game-stats');
    for(const [name,value] of [['FPS medios',pick.average],[metricInfo(game).lowLabel,pick.low]]){
      const stat=node('div');
      stat.append(node('strong',fps(value)),node('span',name));
      stats.append(stat);
    }
    answer.dataset.reached=String(reached);
    const outcome=goal==='max'?(reached?'Mayor rendimiento medido según '+label+'.':
      'A '+fps(options.at(-1)[metric]-pick[metric])+' FPS del máximo en '+label+'.'):reached?
      'Objetivo de '+goal+' FPS alcanzado en '+(multi?'todos los juegos.':'la prueba.'):
      'Faltan '+fps(goal-pick[metric])+' FPS para llegar a '+goal+' FPS.';
    answer.replaceChildren(node('h3',pick.model+' · '+resolution),stats,node('strong',outcome),
      node('p',multi?'Cada cifra muestra el valor más bajo entre los juegos elegidos. La selección se basa en '+label+'.':
        manual?'Resultados de la gráfica elegida.':goal==='max'||!reached?'Mejor resultado entre las gráficas comparadas.':'Resultado más cercano al objetivo entre los que lo alcanzan.'));
    if(limited){
      const reason=manual?'Selección manual.':goal!=='max'&&reached?'El menor coste entre los que alcanzan el objetivo.':'El mayor rendimiento dentro del presupuesto.';
      answer.querySelector('p').textContent=reason+(multi?' Cada cifra corresponde al peor resultado entre los juegos.':'');
      answer.append(node('p','Total personal de '+eur.format(pick.cents/100)+' · Quedan '+eur.format((limit-pick.cents)/100)+'.'));
    }
    showGameEvidence(pick,lab,metric,goal);
    renderGamingParts(pick.build,['Sin conflictos básicos. Revisa la BIOS antes de comprar.',...pick.warnings].join(' '));
    const peak=options.at(-1)[metric];
    const chart=$('#game-chart');
    chart.replaceChildren(node('p',label+' · '+resolution+(multi?' · Peor resultado por gráfica':' · '+pick.results[0].profile[1])));
    renderGpuComparison(chart,options,pick,metricInfo(game).lowLabel);
    for(const row of [...options].reverse()){
      const line=node('div','',row===pick?'game-line game-pick':'game-line');
      const bar=node('span');
      bar.style.width=(100*row[metric]/peak)+'%';
      line.append(node('span',row.model),bar,node('strong',fps(row[metric])));
      chart.append(line);
    }
  }
  function updateGameProfiles(){
    if(!gamingMod)return;
    const {games}=gamingMod;
    const previous=gameProfile.selectedOptions[0]?.dataset.resolution;
    gameProfile.replaceChildren(...games[gameTitle.selectedIndex].profiles.map(([resolution,quality],i)=>{
      const option=node('option',resolution+' · '+quality);
      option.value=String(i);
      option.dataset.resolution=resolution;
      return option;
    }));
    gameProfile.selectedIndex=Math.max(0,[...gameProfile.options].findIndex(x=>x.dataset.resolution===previous));
    updateCompanions();
  }
  gameTitle.addEventListener('change',updateGameProfiles);
  gameProfile.addEventListener('change',updateCompanions);
  for(const select of extraSelects)select.addEventListener('change',syncCompanions);
  for(const select of [gameMetric,gameTarget,$('#game-gpu')])select.addEventListener('change',showGame);
  gameApply.addEventListener('click',()=>{
    if(!gamingBuild||gameApply.disabled)return;
    const previous={...chosen};
    if(!setSelection({...gamingBuild}))return;
    beforeGaming=previous;
    gameUndo.hidden=false;
    trackEvent('gaming_build_applied',{metric:gameMetric.value,source:$('#cpu-controls').hidden?'gpu':'cpu',games_count:1+selectedCompanions().length});
    gameStatus.textContent='Montaje aplicado. Puedes revisarlo en Piezas de mi PC.';
    gameUndo.focus({preventScroll:true});
  });
  gameUndo.addEventListener('click',()=>{
    if(!beforeGaming)return;
    if(!setSelection(beforeGaming))return;
    gameStatus.textContent='Montaje anterior recuperado.';
    (gameApply.disabled?($('#cpu-controls').hidden?gameTitle:cpuGame):gameApply).focus({preventScroll:true});
  });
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
    trackEvent('benchmarks_opened',{source:$('#cpu-controls').hidden?'gpu':'cpu'});
  }
  function openBenchmarks(scroll){
    if(!gamingPanel)return;
    if(!gamingPanel.open)trackBenchmarksOpened();
    gamingPanel.open=true;
    if(scroll)gamingPanel.scrollIntoView?.({block:'start',behavior:'instant'});
    ensureGamingReady(gamingWantedCpu);
  }
  gamingPanel?.addEventListener('toggle',()=>{
    if(gamingPanel.open){trackBenchmarksOpened();ensureGamingReady(gamingWantedCpu);}
    else benchmarksOpenTracked=false;
  });
  const linkedBenchmarks=catalogParams.get('benchmarks');
  const linkedMode=linkedBenchmarks==='cpu'||linkedBenchmarks==='gpu'?linkedBenchmarks:null;
  if(location.hash==='#gaming'||location.hash==='#gaming-cpu'||(linkedMode&&!location.hash)){
    const wantCpu=location.hash==='#gaming-cpu'?true:linkedMode?linkedMode==='cpu':null;
    if(wantCpu!==null&&$('#cpu-controls').hidden===wantCpu)setGamingMode(wantCpu);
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
      if($('#cpu-controls').hidden)setGamingMode(true);
      openBenchmarks(false);
    }
  });
  // Con el hash ya en #gaming y el panel cerrado a mano, pulsar el enlace
  // no dispara hashchange: hay que abrirlo en el propio clic.
  for(const link of document.querySelectorAll('a[href="#gaming"],a[href="/#gaming"]')){
    link.addEventListener('click',()=>openBenchmarks(false));
  }
}
setupRealCatalog();

function setupUpgrade(products,budget,partName,current,select,icon,getGaming,loadGaming,prefetchFullCatalog){
  const rootDocument=document;
  const isActiveView=()=>typeof document!=='undefined'&&document===rootDocument;
  const panel=$('#upgrade'),field=name=>$('#upgrade-'+name);
  const locks=new Set();
  let original=null,applied=null;

  function reveal(source='open'){
    const wasHidden=panel.hidden;
    panel.hidden=false;
    if(wasHidden)trackEvent('upgrade_opened',{source});
    field('back').hidden=false;
    field('open').setAttribute('aria-expanded','true');
    field('title').focus();
    panel.scrollIntoView?.({block:'start'});
  }
  function allows(next){
    const blocked=[...locks].filter(type=>original[type]!==next[type]);
    if(!blocked.length)return true;
    field('alert').textContent='Cambio cancelado. Desmarca «Conservar» para cambiar: '+blocked.map(type=>slotLabels[type]).join(', ')+'.';
    reveal('blocked');
    return false;
  }
  const goal=field('goal'),profile=field('profile');
  let profiles=[],lastGpu;
  function suggest(){
    const build=current(),out=field('options');
    out.replaceChildren();
    if(!goal.value){field('test').hidden=true;return;}
    const gaming=getGaming();
    if(!gaming){
      field('test').hidden=true;
      out.append(node('p','Cargando sugerencias...'));
      const expectedGoal=goal.value;
      loadGaming().then(()=>{
        if(isActiveView()&&!panel.hidden&&original&&!applied&&goal.value===expectedGoal)suggest();
      },()=>{
        if(isActiveView()&&!panel.hidden&&original&&!applied&&goal.value===expectedGoal){
          out.replaceChildren(node('p','No se pudieron cargar las sugerencias. Comprueba tu conexión y vuelve a intentarlo.'));
        }
      });
      return;
    }
    const {upgradeProfiles,upgradeSuggestions,labs}=gaming;
    const gpu=goal.value==='fps'||goal.value==='power';
    if(gpu&&lastGpu!==build.gpu){
      lastGpu=build.gpu;
      profiles=upgradeProfiles(build.gpu);
      profile.replaceChildren(...profiles.map(({game,resolution,quality})=>
        node('option',game.name+' · '+resolution+' · '+quality+' · '+labs[game.lab].name+' '+game.date)));
    }
    field('test').hidden=!gpu||!profiles.length;
    const trial=gpu?profiles[profile.selectedIndex]:null;
    const {options,message}=upgradeSuggestions(build,locks,goal.value,trial);
    if(goal.value==='ssd')out.append(node('p','Mismo formato y al menos un 25 % más de capacidad.'));
    if(trial){
      const {game}=trial;
      const link=node('a',labs[game.lab].name+' · '+game.date);
      link.href=game.url;
      link.target='_blank';
      link.rel='noopener noreferrer';
      out.append(node('strong',game.name+' · '+trial.resolution+' · '+trial.quality));
      const note=node('p','FPS medios medidos con '+partName(products.get(game.cpu))+
        '. Tu equipo y la variante de gráfica pueden dar otros resultados. ');
      note.append(link);
      out.append(note);
    }
    if(message){out.append(node('p',message));return;}
    if(goal.value==='power')out.append(node('p','Iguala o supera los FPS de esta prueba con menor TDP. El ahorro eléctrico real puede variar.'));
    out.append(node('p','Sustituciones sin conflictos detectados. Revisa los avisos antes de aplicar.'));
    const cards=node('div','','upgrade-cards');
    out.append(cards);
    for(const {part,before,after,warnings,next} of options){
      const row=node('div','','upgrade-row'),info=node('div');
      info.append(node('strong',partName(part)));
      const format=n=>n.toLocaleString('es-ES');
      const values=node('div','','upgrade-values');
      const unit=gpu?' FPS':' GB';
      values.append(node('span',format(before)+unit),' → ',node('b',format(after)+unit));
      info.append(values);
      if(gpu)info.append(node('small','TDP '+products.get(build.gpu).spec.tdpW+' W → '+part.spec.tdpW+' W'));
      if(warnings.length){
        const details=node('details');
        details.append(node('summary','Avisos del montaje: '+warnings.length));
        for(const warning of warnings)details.append(node('p',warning));
        info.append(details);
      }
      const button=node('button','Probar','button muted');
      button.type='button';
      button.setAttribute('aria-label','Probar '+partName(part));
      button.onclick=()=>{
        goal.value='';
        if(select(next)){
          field('result').focus();
          field('result').scrollIntoView?.({block:'center'});
        }
      };
      row.append(info,button);
      cards.append(row);
    }
  }
  goal.onchange=profile.onchange=suggest;
  function metrics(build){
    const {game,idle,partial}=buildPower(build,products);
    const {issues,warnings}=realChecks(build);
    return (game?game+' W jugando y '+idle+' W en reposo'+(partial?' (datos incompletos)':''):'Consumo pendiente')+
      ' · Conflictos: '+issues.length+' · Avisos: '+warnings.length;
  }
  function cost(){
    if(!original)return;
    const next=current();
    const amounts=realSlotsFor(original,next).filter(type=>original[type]!==next[type]&&products.has(next[type]))
      .map(type=>budget.amountFor(next[type]));
    const missing=amounts.filter(value=>value==null).length;
    field('price').textContent=!amounts.length?'':missing?
      'Coste pendiente. Piezas nuevas sin importe en Mi presupuesto: '+missing+'.':
      'Piezas nuevas según Mi presupuesto: '+money(amounts.reduce((sum,value)=>sum+value,0))+' sin portes.';
  }
  function refresh(){
    if(panel.hidden)return;
    const next=current();
    const types=original?realSlotsFor(original,next):Object.keys(categories);
    const changed=types.filter(type=>next[type]!==original?.[type]);
    const used=types.filter(type=>products.has(next[type]));
    field('alert').textContent='';
    field('advice').hidden=!original||!!applied;
    if(!field('advice').hidden)suggest();
    field('start').hidden=!!original;
    field('start').disabled=!used.length;
    field('apply').hidden=!original||!!applied;
    field('apply').disabled=!changed.length||!used.length;
    field('restore').hidden=!applied;
    field('close').textContent=original&&!applied?'Descartar propuesta':'Cerrar';
    field('guide').textContent=!original?
      'Elige tus piezas o carga un montaje guardado. Usa esa selección como punto de partida para comparar mejoras.':
      applied?'Mejoras aplicadas. Puedes recuperar el original hasta cerrar este panel o recargar.':
      'Marca «Conservar» para bloquear piezas. Al recargar se descarta la propuesta y se mantienen los importes personales.';
    field('rows').replaceChildren();
    field('price').textContent='';
    if(!original){
      field('result').textContent='Piezas seleccionadas: '+used.length+' de '+types.length;
      return;
    }
    for(const type of types){
      const before=products.get(original[type]),after=products.get(next[type]);
      if(!before&&!after)continue;
      const row=node('div','','upgrade-row');
      const info=node('div');
      const heading=node('strong',slotLabels[type]);
      heading.prepend(icon(slotPartType(type)));
      info.append(heading);
      row.classList.toggle('is-changed',before!==after);
      if(before===after)info.append(node('span',partName(before)));
      else info.append(node('span','Antes: '+partName(before)),node('b','Ahora: '+partName(after)));
      row.append(info);
      if(!applied){
        const change=node('button','Cambiar','button muted');
        change.type='button';
        change.setAttribute('aria-label','Cambiar '+slotLabels[type]);
        change.disabled=locks.has(type);
        change.onclick=()=>$(type===secondaryStorageSlot?(products.has(next[type])?'#real-ssd2-change':'#real-ssd2-add'):'#real-slot-'+type).click();
        row.append(change);
      }
      if(!applied&&before===after){
        const label=node('label','Conservar');
        const box=node('input');
        box.type='checkbox';
        box.checked=locks.has(type);
        box.setAttribute('aria-label','Conservar '+slotLabels[type]);
        box.onchange=()=>{
          if(box.checked)locks.add(type);else locks.delete(type);
          row.querySelector('button').disabled=box.checked;
          suggest();
          field('alert').textContent='';
        };
        label.prepend(box);
        row.append(label);
      }else if(!applied&&before){
        const revert=node('button','Restaurar','button muted');
        revert.type='button';
        revert.onclick=()=>{select({...current(),[type]:original[type]});field('title').focus();};
        row.append(revert);
      }
      field('rows').append(row);
    }
    const comparison=node('div','','upgrade-comparison');
    for(const [title,build] of [['Antes',original],['Ahora',next]]){
      const card=node('div');
      card.append(node('strong',title+': '),metrics(build));
      comparison.append(card,'\n');
    }
    field('result').replaceChildren(
      node('strong','Cambios: '+changed.length+' · Piezas reutilizadas: '+used.filter(type=>original[type]===next[type]).length),
      comparison,node('small','Consumo estimado. Consulta los detalles en Consumo eléctrico.'));
    cost();
  }
  function close(){
    original=applied=null;
    goal.value='';
    locks.clear();
    panel.hidden=true;
    field('back').hidden=true;
    field('open').setAttribute('aria-expanded','false');
    field('open').focus();
  }
  field('back').onclick=()=>reveal('back');
  field('open').onclick=()=>{prefetchFullCatalog();loadGaming().catch(()=>{});reveal('open');refresh();};
  field('start').onclick=()=>{original={...current()};refresh();reveal('start');};
  field('apply').onclick=()=>{
    locks.clear();
    applied={...current()};
    const changes=original?Object.keys(applied).filter(type=>applied[type]!==original[type]).length:0;
    select(applied);
    trackEvent('upgrade_applied',{changes_count:changes});
    reveal();
  };
  function restore(){
    const saved=original;
    close();
    select(saved);
  }
  field('restore').onclick=restore;
  field('close').onclick=()=>original&&!applied?restore():close();
  $('#personal-budget').addEventListener('input',cost);
  $('#personal-clear').addEventListener('click',cost);
  return {allows,refresh,get drafting(){return !!original&&!applied;}};
}
