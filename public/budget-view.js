import {categories,slotLabels} from './builder-common.js?v=3.49';
import {pricesFor,summarizeBuildPrices} from './price-view.js?v=3.49';
import {ownSlots} from './bought-parts.js?v=3.49';
import {buildPower,monthlyEnergy,previewAmount,parseAmount,parseEuros,readBudget,estimate,compareEstimates} from './personal-budget.js?v=3.49';

const key='piezaclave-presupuesto-v1';
const currency=new Intl.NumberFormat('es-ES',{style:'currency',currency:'EUR'});
export const money=value=>currency.format(value/100);
export const editable=value=>value==null?'':(value/100).toFixed(2).replace('.',',');
export const amountLabel=result=>!result.covered?'Sin importes':
  (result.missing?'Subtotal':'Total')+' manual · '+money(result.subtotal);

export function setupBudget(products,initial,onUpdate){
  let lastPower=null;
  const renderEnergy=setupEnergy(products,nextPower=>{lastPower=nextPower;});
  const view=document.querySelector('#personal-budget');
  if(location.hash==='#personal-budget')view.open=true;
  const limit=view.querySelector('#personal-limit');
  const rows=view.querySelector('#personal-rows');
  const clear=view.querySelector('#personal-clear');
  const warning=view.querySelector('#personal-storage');
  const comparison=document.querySelector('#personal-comparison');
  let stored;
  try{stored=JSON.parse(localStorage.getItem(key));}catch{warning.hidden=false;}
  const pendingAmounts=Array.isArray(stored?.amounts)?stored.amounts.filter(entry=>Array.isArray(entry)&&!products.has(entry[0])&&Number.isSafeInteger(entry[1])&&entry[1]>=0&&entry[1]<=99999999):[];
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
  // Tus importes mandan; el resto usa la oferta del día, como el total de la portada.
  function update(){
    const own=estimate(selection,budget), have=ownSlots(selection),
      rest=Object.keys(selection).filter(slot=>!have.has(slot)).map(slot=>selection[slot]).filter(id=>!budget.amounts.has(id));
    const offers=summarizeBuildPrices(rest.map(id=>products.get(id)).filter(Boolean));
    const subtotal=own.subtotal+(offers.subtotal??0), covered=own.covered+offers.covered, missing=Math.max(0,own.missing-offers.covered-have.size);
    const remaining=budget.limit===null?null:budget.limit-subtotal;
    const status=remaining===null?'':remaining<0?'Te pasas '+money(-remaining):'Te quedan '+money(remaining);
    const label=!covered?'Sin precios ahora':(missing?'Llevas ':'Total: ')+money(subtotal);
    view.dataset.over=String(remaining!==null&&remaining<0);
    view.querySelector('#personal-caption').textContent=covered?label+(status?' · '+status:''):
      budget.limit?'Límite · '+money(budget.limit):'';
    view.querySelector('#personal-total').textContent=status||label;
    view.querySelector('#personal-margin').textContent=status?label:'';
    view.querySelector('#personal-count').textContent=missing?(missing===1?'Falta 1 pieza':'Faltan '+missing+' piezas')+' por elegir o sin precio':'';
    view.querySelector('#personal-own-count').textContent=own.covered||'';
    for(const input of rows.querySelectorAll('input')){
      const offer=pricesFor(products.get(input.dataset.part)).ranked[0];
      input.placeholder=offer?editable(offer.total):'Sin precio';
    }
    const meter=view.querySelector('progress');
    meter.hidden=!budget.limit;
    meter.max=budget.limit??1;
    meter.value=Math.min(subtotal,meter.max);
    clear.disabled=!budget.limit&&!budget.amounts.size&&!pendingAmounts.length&&!view.querySelector('[aria-invalid=true]');
    if(compared)compare(...compared);
    onUpdate?.({budget:{subtotal,covered,missing,remaining,limit:budget.limit},power:lastPower});
  }
  function save(){
    try{
      const remaining=pendingAmounts.filter(([id])=>!products.has(id));
      const allAmounts=[...budget.amounts,...remaining];
      if(!budget.limit&&!allAmounts.length)localStorage.removeItem(key);
      else localStorage.setItem(key,JSON.stringify({limit:budget.limit,amounts:allAmounts}));
      warning.hidden=true;
    }catch{warning.hidden=false;}
    update();
  }
  function syncAmountInputs(id,except){
    if(!id)return;
    for(const slot of Object.keys(slotLabels)){
      if(selection[slot]!==id)continue;
      const other=view.querySelector('#personal-'+slot);
      if(!other||other===except)continue;
      other.value=editable(budget.amounts.get(id));
      other.removeAttribute('aria-invalid');
      const otherError=other.closest('.budget-row')?.querySelector('.budget-error');
      if(otherError)otherError.hidden=true;
    }
  }
  function bind(input,id,error){
    input.setAttribute('aria-describedby',error.id);
    input.oninput=()=>{
      const amount=id?parseAmount(input.value):parseEuros(input.value);
      const invalid=id?Number.isNaN(amount):Boolean(input.value.trim()&&amount===null);
      error.hidden=!invalid;
      input.setAttribute('aria-invalid',String(invalid));
      if(!id)budget.limit=invalid?null:amount;
      else if(invalid||amount===null)budget.amounts.delete(id);
      else budget.amounts.set(id,amount);
      save();
      syncAmountInputs(id,input);
    };
    input.onblur=()=>{
      if(error.hidden)input.value=editable(id?budget.amounts.get(id):budget.limit);
    };
  }
  const limitError=view.querySelector('#personal-limit-error');
  bind(limit,null,limitError);
  function setLimit(cents){
    budget.limit=cents;
    limit.value=editable(cents);
    limit.removeAttribute('aria-invalid');
    limitError.hidden=true;
    save();
  }
  function render(next){
    selection=next;
    renderEnergy(next);
    rows.replaceChildren();
    for(const [type,category] of Object.entries(slotLabels)){
      const part=products.get(next[type]);
      if(!part)continue;
      const row=document.querySelector('#personal-row').content.cloneNode(true);
      row.querySelector('strong').textContent=category;
      row.querySelector('small').textContent=part.brand+' '+part.model;
      const input=row.querySelector('input'),error=row.querySelector('.budget-error');
      input.id='personal-'+type;
      input.dataset.part=part.id;
      input.value=editable(budget.amounts.get(part.id));
      error.id=input.id+'-error';
      bind(input,part.id,error);
      rows.append(row);
    }
    view.querySelector('#personal-empty').hidden=Boolean(rows.childElementCount);
    update();
  }
  let selection=initial,compared=null;
  clear.addEventListener('click',()=>{
    if(!confirm('¿Borrar el límite y todos tus importes, incluidos los de otros montajes? Las piezas se conservarán.'))return;
    budget.limit=null;
    budget.amounts.clear();
    pendingAmounts.length=0;
    limit.value='';
    limit.removeAttribute('aria-invalid');
    view.querySelector('#personal-limit-error').hidden=true;
    render(selection);
    save();
    limit.focus();
  });
  render(initial);
  function hydrate(fullCatalog=false){
    if(!pendingAmounts.length)return;
    const recovered=readBudget({amounts:pendingAmounts},products).amounts;
    let changed=false;
    for(let i=pendingAmounts.length-1;i>=0;i--){
      const [id]=pendingAmounts[i];
      if(!products.has(id)){
        if(fullCatalog){pendingAmounts.splice(i,1);changed=true;}
        continue;
      }
      if(recovered.has(id)&&!budget.amounts.has(id)){budget.amounts.set(id,recovered.get(id));changed=true;}
      pendingAmounts.splice(i,1);
    }
    if(changed){
      try{
        const remaining=pendingAmounts.filter(([id])=>!products.has(id));
        const allAmounts=[...budget.amounts,...remaining];
        if(!budget.limit&&!allAmounts.length)localStorage.removeItem(key);
        else localStorage.setItem(key,JSON.stringify({limit:budget.limit,amounts:allAmounts}));
      }catch{warning.hidden=false;}
      render(selection);
    }
  }
  function preview(part,amount,slot=part.type){
    return previewAmount(selection,slot,part.id,amount,budget);
  }
  function applyAmount(id,amount){
    if(amount===null)budget.amounts.delete(id);
    else budget.amounts.set(id,amount);
    save();
    syncAmountInputs(id,null);
  }
  return {get limit(){return budget.limit;},setLimit,render,refresh:update,compare,preview,applyAmount,hydrate,get hasPendingStored(){return pendingAmounts.length>0;},amountFor:id=>budget.amounts.get(id)??null};
}

function setupEnergy(products,onPower){
  const panel=document.querySelector('#energy');
  const mode=panel.querySelector('#energy-mode');
  const output=panel.querySelector('output');
  let power;
  const fields=['watts','hours','rate'];
  const errors={
    watts:'Usa de 0 a 999999 W con hasta dos decimales.',
    hours:'Usa de 0 a 24 horas con hasta dos decimales.',
    rate:'Usa una tarifa de 0 a 999,999999 €/kWh.'
  };
  function update(){
    const inputs=fields.map(name=>panel.querySelector('#energy-'+name));
    const manual=mode.value==='manual';
    panel.querySelector('#energy-measured').hidden=!manual;
    const watts=manual?inputs[0].value:String(power[mode.value]??'');
    const {kWh,cents,error}=monthlyEnergy(watts,inputs[1].value,inputs[2].value);
    inputs.forEach((input,i)=>input.setAttribute('aria-invalid',String(fields[i]===error)));
    const energy=kWh===undefined?'':kWh.toLocaleString('es-ES',{maximumFractionDigits:7})+' kWh en 30 días';
    const prompt=manual?'Indica la potencia y las horas de uso.':
      watts?'Indica las horas de uso.':'Selecciona CPU y gráfica con TDP disponible o usa una medición propia.';
    output.textContent=error?[energy,errors[error]].filter(Boolean).join(' · '):
      energy?energy+(cents===undefined?'':' · '+money(cents)):prompt;
  }
  panel.addEventListener('input',update);
  return selection=>{
    power=buildPower(selection,products);
    const {game,idle,gameParts,partial,recommended,margin}=power;
    const summary=panel.querySelector('#energy-summary');
    summary.replaceChildren();
    if(game){
      for(const [label,value] of [['Jugando',game],['En reposo',idle]]){
        const stat=document.createElement('div'),watts=document.createElement('strong');
        watts.textContent=value+' W';
        stat.append(label,watts);
        summary.append(stat);
      }
      const note=document.createElement('small');
      note.textContent='Potencia estimada en el enchufe.'+(partial?
        ' Si faltan datos, suponemos dos módulos de RAM, un SSD, placa y refrigeración por aire.':'');
      summary.append(note);
    }else summary.textContent='Selecciona procesador y gráfica para estimar la potencia.';
    panel.querySelector('#energy-supply').textContent=recommended?
      'Fuente de referencia para la gráfica: '+recommended+' W'+
      (margin===null?'':margin<0?' · Faltan '+(-margin)+' W':' · Margen sobre esa referencia: '+margin+' W'):'';
    panel.querySelector('#energy-parts').textContent=gameParts?
      'Juego antes de pérdidas: '+Object.entries(gameParts).map(([key,w])=>
        (key==='cooler'?'Refrigeración':categories[key])+' '+w+' W').join(' · '):'';
    onPower?.(power);
    update();
  };
}
