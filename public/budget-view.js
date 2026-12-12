import {categories} from './builder-common.js?v=3.18';
import {previewAmount,parseAmount,readBudget,estimate,compareEstimates} from './personal-budget.js?v=3.18';

const key='piezaclave-presupuesto-v1';
const currency=new Intl.NumberFormat('es-ES',{style:'currency',currency:'EUR'});
export const money=value=>currency.format(value/100);
export const editable=value=>value==null?'':(value/100).toFixed(2).replace('.',',');
export const amountLabel=result=>!result.covered?'Sin importes':
  (result.missing?'Subtotal':'Total')+' manual · '+money(result.subtotal);

export function setupBudget(products,initial){
  const view=document.querySelector('#personal-budget');
  if(location.hash==='#personal-budget')view.open=true;
  const limit=view.querySelector('#personal-limit');
  const rows=view.querySelector('#personal-rows');
  const clear=view.querySelector('#personal-clear');
  const warning=view.querySelector('#personal-storage');
  const comparison=document.querySelector('#personal-comparison');
  let selection=initial,compared=null,stored;
  try{stored=JSON.parse(localStorage.getItem(key));}catch{warning.hidden=false;}
  const budget=readBudget(stored,products);
  limit.value=editable(budget.limit);

  function compare(first,second){
    compared=[first,second];
    const {a,b,difference}=compareEstimates(first,second,budget);
    comparison.hidden=!a.covered&&!b.covered;
    if(comparison.hidden)return;
    const message=difference===null?'Faltan importes o piezas para calcular la diferencia.':
      difference===0?'Ambos suman lo mismo.':'B cuesta '+money(Math.abs(difference))+(difference>0?' más':' menos')+' que A.';
    comparison.textContent='Tus importes sin portes · A: '+amountLabel(a)+' · B: '+amountLabel(b)+'. '+message;
  }
  let refreshCosts=()=>{};
  function update(){
    refreshCosts();
    const result=estimate(selection,budget);
    const {remaining,covered,missing,subtotal}=result;
    const label=amountLabel(result);
    const status=remaining===null?'':remaining<0?'Superas el límite en '+money(-remaining):
      remaining===0?'Has alcanzado el límite.':'Margen disponible · '+money(remaining);
    view.dataset.over=String(remaining!==null&&remaining<0);
    view.querySelector('#personal-caption').textContent=covered?label+(status?' · '+status:''):
      budget.limit?'Límite · '+money(budget.limit):'Anotar mis importes';
    view.querySelector('#personal-total').textContent=label;
    view.querySelector('#personal-margin').textContent=status;
    view.querySelector('#personal-count').textContent=covered+' de '+(covered+missing)+' categorías con importe';
    const meter=view.querySelector('progress');
    meter.hidden=!budget.limit;
    meter.max=budget.limit??1;
    meter.value=Math.min(subtotal,meter.max);
    clear.disabled=!budget.limit&&!budget.amounts.size&&!view.querySelector('[aria-invalid=true]');
    if(compared)compare(...compared);
  }
  function save(){
    try{
      if(!budget.limit&&!budget.amounts.size)localStorage.removeItem(key);
      else localStorage.setItem(key,JSON.stringify({limit:budget.limit,amounts:[...budget.amounts]}));
      warning.hidden=true;
    }catch{warning.hidden=false;}
    update();
  }
  function bind(input,id,error){
    input.setAttribute('aria-describedby',error.id);
    input.oninput=()=>{
      const amount=parseAmount(input.value);
      const invalid=Number.isNaN(amount)||(!id&&amount===0);
      error.hidden=!invalid;
      input.setAttribute('aria-invalid',String(invalid));
      if(!id)budget.limit=invalid?null:amount;
      else if(invalid||amount===null)budget.amounts.delete(id);
      else budget.amounts.set(id,amount);
      save();
    };
    input.onblur=()=>{
      if(error.hidden)input.value=editable(id?budget.amounts.get(id):budget.limit);
    };
  }
  bind(limit,null,view.querySelector('#personal-limit-error'));
  function render(next){
    selection=next;
    rows.replaceChildren();
    for(const [type,category] of Object.entries(categories)){
      const part=products.get(next[type]);
      if(!part)continue;
      const row=document.querySelector('#personal-row').content.cloneNode(true);
      row.querySelector('strong').textContent=category;
      row.querySelector('small').textContent=part.brand+' '+part.model;
      const input=row.querySelector('input'),error=row.querySelector('.budget-error');
      input.id='personal-'+type;
      input.value=editable(budget.amounts.get(part.id));
      error.id=input.id+'-error';
      bind(input,part.id,error);
      rows.append(row);
    }
    view.querySelector('#personal-empty').hidden=Boolean(rows.childElementCount);
    update();
  }
  clear.addEventListener('click',()=>{
    if(!confirm('¿Borrar el límite y todos tus importes, incluidos los de otros montajes? Las piezas se conservarán.'))return;
    budget.limit=null;
    budget.amounts.clear();
    limit.value='';
    limit.removeAttribute('aria-invalid');
    view.querySelector('#personal-limit-error').hidden=true;
    render(selection);
    save();
    limit.focus();
  });
  render(initial);
  function preview(part,amount){
    return previewAmount(selection,part.type,part.id,amount,budget);
  }
  function applyAmount(id,amount){
    if(amount===null)budget.amounts.delete(id);
    else budget.amounts.set(id,amount);
    save();
  }
  return {render,compare,preview,applyAmount,onUpdate:fn=>{refreshCosts=fn;},amountFor:id=>budget.amounts.get(id)??null};
}

// Cada escenario sustituye una sola pieza del montaje actual.
export function setupCostComparison(budget,name,review){
  const panel=document.querySelector('#comparison-budget');
  const grid=panel.querySelector('#cost-options');
  const drafts=new Map();
  let parts=[];
  function calculate(part,card){
    const input=card.querySelector('input');
    const output=card.querySelector('output');
    const amount=parseAmount(input.value);
    const invalid=Number.isNaN(amount);
    input.setAttribute('aria-invalid',String(invalid));
    card.dataset.over='false';
    if(invalid||amount===null){
      output.textContent=invalid?'Usa un importe de 0 a 999999,99 con dos decimales como máximo.':'Importe pendiente';
      return;
    }
    const result=budget.preview(part,amount);
    const {difference,remaining,missing}=result;
    const lines=[amountLabel(result)];
    if(difference!==null)lines.push(!difference?'Sin cambio de coste':
      money(Math.abs(difference))+(difference>0?' más':' menos')+' que tu pieza');
    if(missing)lines.push('Categorías sin importe · '+missing);
    if(remaining!==null){
      card.dataset.over=String(remaining<0);
      lines.push((remaining<0?'Exceso':missing?'Margen provisional':'Margen')+' · '+money(Math.abs(remaining)));
    }
    output.replaceChildren(...lines.map(text=>{
      const row=document.createElement('span');
      row.textContent=text;
      return row;
    }));
  }
  function refresh(){
    if(!panel.open||panel.hidden)return;
    grid.replaceChildren(...parts.map(part=>{
      const card=document.createElement('div');
      const title=document.createElement('label');
      const info=document.createElement('small');
      title.textContent=name(part);
      card.append(title,info);
      if(part.browseOnly){
        info.textContent='Ficha informativa sin simulación de montaje.';
        return card;
      }
      const {label,conflict}=review(part);
      info.textContent=label;
      info.dataset.conflict=String(conflict);
      const input=document.createElement('input');
      input.id='cost-'+part.id;
      title.htmlFor=input.id;
      input.inputMode='decimal';
      input.autocomplete='off';
      input.placeholder='Importe en euros';
      input.value=drafts.get(part.id)??editable(budget.amountFor(part.id));
      const output=document.createElement('output');
      output.id=input.id+'-result';
      input.setAttribute('aria-describedby',output.id);
      card.append(input,output);
      input.oninput=()=>{
        drafts.set(part.id,input.value);
        calculate(part,card);
      };
      calculate(part,card);
      return card;
    }));
  }
  panel.addEventListener('toggle',refresh);
  panel.querySelector('#cost-reset').onclick=()=>{drafts.clear();refresh();};
  budget.onUpdate(refresh);
  return next=>{
    parts=next;
    panel.hidden=parts.length<2||parts.every(part=>part.browseOnly);
    if(panel.hidden){
      panel.open=false;
      drafts.clear();
      grid.replaceChildren();
      return;
    }
    for(const id of drafts.keys())if(!parts.some(part=>part.id===id))drafts.delete(id);
    refresh();
  };
}
