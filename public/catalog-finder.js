import {categories,partPagePath} from './builder-common.js?v=3.20';
import {filterRealParts,suggestSearch} from './real-catalog.js?v=3.20';

const make=(tag,text)=>{
  const item=document.createElement(tag);
  item.textContent=text;
  return item;
};
export function setupFinder(openResults){
  const dialog=document.querySelector('#catalog-finder');
  const input=dialog.querySelector('input');
  const list=dialog.querySelector('#finder-list');
  const count=dialog.querySelector('form > [role=status]');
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
    dialog.querySelector('#saved-queries').classList.toggle('finder-searching',Boolean(query));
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

// Se guardan los criterios, nunca el montaje, los importes ni una copia de los resultados.
export function setupSavedSearches(fields,restore){
  const key='piezaclave-busquedas-v1';
  const save=document.querySelector('#save-query');
  const message=document.querySelector('#save-query-status');
  const panel=document.querySelector('#saved-queries');
  const list=panel.querySelector('ul');
  const undo=panel.querySelector('button');
  const feedback=panel.querySelector('[role=status]');
  const dialog=document.querySelector('#catalog-finder');
  const limit=10;
  let entries=[],removed=null,current=null;
  function valid(entry){
    return typeof entry?.title==='string'&&entry.title.length>0&&entry.title.length<=1000&&
      entry.values&&typeof entry.values==='object'&&Object.keys(entry.values).length>0&&
      Object.entries(entry.values).every(([id,value])=>{
        const field=fields.find(item=>item.id===id);
        if(!field||typeof value!=='string'||value.length>240)return false;
        if(field.options)return Array.from(field.options).some(option=>option.value===value);
        if(field.type==='checkbox')return value==='yes';
        return field.type!=='number'||Number.isFinite(Number(value));
      });
  }
  try{
    const data=JSON.parse(localStorage.getItem(key));
    if(Array.isArray(data))entries=data.filter(valid).slice(0,limit);
  }catch{/* El guardado queda disponible durante la sesión. */}
  function persist(){
    try{
      localStorage.setItem(key,JSON.stringify(entries));
      return true;
    }catch{return false;}
  }
  function duplicate(){
    return entries.some(item=>JSON.stringify(item.values)===JSON.stringify(current?.values));
  }
  function updateButton(){
    save.hidden=!current;
    save.disabled=duplicate();
    save.textContent=save.disabled?'Búsqueda guardada':'Guardar búsqueda';
  }
  function draw(){
    updateButton();
    panel.hidden=!entries.length&&!removed;
    undo.hidden=!removed;
    list.replaceChildren(...entries.map((entry,index)=>{
      const item=make('li','');
      const open=make('button',entry.title);
      const remove=make('button','×');
      open.type=remove.type='button';
      remove.setAttribute('aria-label','Eliminar búsqueda '+entry.title);
      open.onclick=()=>{
        dialog.close();
        restore(()=>{
          for(const field of fields){
            const value=entry.values[field.id]??'';
            if(field.type==='checkbox')field.checked=value==='yes';
            else field.value=value;
          }
        });
      };
      remove.onclick=()=>{
        removed={entry,index};
        entries.splice(index,1);
        feedback.textContent=persist()?'Búsqueda eliminada.':'Eliminada solo en esta sesión.';
        draw();
        undo.focus();
      };
      item.append(open,remove);
      return item;
    }));
  }
  undo.onclick=()=>{
    if(!removed)return;
    const {index,entry}=removed;
    entries.splice(index,0,entry);
    removed=null;
    feedback.textContent=persist()?'Búsqueda recuperada.':'Recuperada solo en esta sesión.';
    draw();
    list.children[index].firstChild.focus();
  };
  save.onclick=()=>{
    if(!current||duplicate())return;
    if(entries.length>=limit){
      message.textContent='Tienes 10 búsquedas. Elimina una desde la lupa de la cabecera para guardar otra.';
      return;
    }
    if(!valid(current)){
      message.textContent='Acorta la consulta para poder guardarla.';
      return;
    }
    entries.unshift(current);
    removed=null;
    feedback.textContent='';
    message.textContent=persist()?'Guardada en este navegador. Ábrela desde la lupa de la cabecera.':'Disponible solo durante esta sesión desde la lupa de la cabecera.';
    draw();
  };
  draw();
  return (descriptors,type)=>{
    const values=Object.fromEntries(fields.map(field=>[field.id,
      field.type==='checkbox'?(field.checked?'yes':''):field.value]).filter(([,value])=>value));
    const title=[type&&categories[type],...descriptors.map(([,label,value])=>
      label==='Búsqueda'||label==='Tipo'?value:label+' · '+value)].filter(Boolean).join(' / ');
    current=title?{title,values}:null;
    message.textContent='';
    updateButton();
  };
}
