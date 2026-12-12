import {categories,partPagePath} from './builder-common.js?v=3.18';
import {filterRealParts,suggestSearch} from './real-catalog.js?v=3.18';

const make=(tag,text)=>{
  const item=document.createElement(tag);
  item.textContent=text;
  return item;
};
export function setupFinder(openResults){
  const dialog=document.querySelector('#catalog-finder');
  const input=dialog.querySelector('input');
  const list=dialog.querySelector('#finder-list');
  const count=dialog.querySelector('[role=status]');
  const submit=dialog.querySelector('[type=submit]');
  const trigger=document.querySelector('#finder-trigger');
  function choose(query,type='',brand=''){
    dialog.close();
    openResults(query,type,brand);
  }
  function option(label,action){
    const button=make('button',label);
    button.type='button';
    button.onclick=action;
    return button;
  }
  function render(){
    const query=input.value.trim();
    list.replaceChildren();
    list.classList.toggle('finder-types',!query);
    submit.hidden=!query;
    if(!query){
      count.textContent='Explorar por categoría';
      for(const [type,label] of Object.entries(categories)){
        const button=option(label,()=>choose('',type));
        button.dataset.type=type;
        list.append(button);
      }
      return;
    }
    const matches=filterRealParts(query);
    count.textContent=matches.length===0?'Sin coincidencias. Prueba otro modelo o referencia.':
      matches.length===1?'1 coincidencia':matches.length+' coincidencias';
    if(!matches.length){
      const fix=suggestSearch(query);
      if(fix&&filterRealParts(fix).length)list.append(option('¿Querías decir «'+fix+'»?',()=>{
        input.value=fix;
        input.focus();
        render();
      }));
    }
    for(const part of matches.slice(0,5)){
      const row=make('div','');
      const button=option('',()=>choose(part.reference,part.type,part.brand));
      button.dataset.type=part.type;
      const copy=make('span','');
      copy.append(make('strong',part.brand+' '+part.model),make('small',categories[part.type]+' · '+part.reference));
      button.append(copy);
      row.append(button);
      if(location.protocol!=='file:'){
        const link=make('a','Ficha');
        link.href=partPagePath(part);
        link.setAttribute('aria-label','Ficha de '+part.brand+' '+part.model);
        row.append(link);
      }
      list.append(row);
    }
    submit.textContent=matches.length?'Ver resultados en el catálogo':'Abrir filtros del catálogo';
  }
  function open(){
    input.value='';
    render();
    dialog.showModal();
    input.focus();
  }
  trigger.onclick=open;
  document.addEventListener('keydown',event=>{
    if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='k'&&!event.altKey&&!document.querySelector('dialog[open]')){
      event.preventDefault();
      open();
    }
  });
  input.oninput=render;
  dialog.querySelector('form').onsubmit=event=>{
    event.preventDefault();
    choose(input.value.trim());
  };
  dialog.querySelector('#finder-close').onclick=()=>dialog.close();
  dialog.addEventListener('keydown',event=>{
    if(event.isComposing||!['ArrowDown','ArrowUp'].includes(event.key))return;
    const items=[input,...list.querySelectorAll('button')];
    const index=items.indexOf(event.target);
    if(index<0)return;
    event.preventDefault();
    items[(index+(event.key==='ArrowDown'?1:-1)+items.length)%items.length].focus();
  });
}
