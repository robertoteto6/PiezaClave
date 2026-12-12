// Se filtran las fichas estáticas sin descargar todos los datos del configurador.
const normalize=text=>text.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]/g,'');
const query=document.querySelector('#directory-query');
const clear=document.querySelector('#directory-reset');
const count=document.querySelector('#directory-count');
const groups=Array.from(document.querySelectorAll('main>section'),section=>{
  const category=section.querySelector('h2').textContent;
  const link=document.querySelector('.part-types a[href="#'+section.id+'"]');
  const items=Array.from(section.querySelectorAll('.part-tile'),tile=>({
    tile,text:normalize(category+' '+tile.textContent)
  }));
  return {section,link,items};
});
function filter(){
  const words=query.value.trim().split(/\s+/).map(normalize).filter(Boolean);
  let total=0;
  for(const {section,link,items} of groups){
    let matches=0;
    for(const {tile,text} of items){
      tile.hidden=!words.every(word=>text.includes(word));
      if(!tile.hidden)matches++;
    }
    section.hidden=link.hidden=matches===0;
    total+=matches;
  }
  clear.hidden=!query.value;
  count.textContent=total===0?'Sin coincidencias en esta selección. Prueba en el catálogo completo.':
    total===1?'1 ficha encontrada':total+' fichas';
}
query.addEventListener('input',filter);
clear.addEventListener('click',()=>{
  query.value='';
  filter();
  query.focus();
});
window.addEventListener('pageshow',filter);
filter();
