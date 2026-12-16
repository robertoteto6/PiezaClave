import {slotLabels} from './builder-common.js?v=3.31';
import {parseAmount} from './personal-budget.js?v=3.31';
import {money,editable,amountLabel} from './budget-view.js?v=3.31';

export function setupChangeTrial(budget,partName){
  const dialog=document.querySelector('#change-trial');
  const field=id=>dialog.querySelector('#trial-'+id);
  const input=field('amount'),impact=field('impact'),apply=field('apply');
  const checks=field('checks');
  field('close').onclick=field('cancel').onclick=()=>dialog.close();

  function group(level,title,messages=[]){
    const box=document.createElement('div');
    box.className='trial-'+level;
    const label=document.createElement('strong');
    label.textContent=title;
    box.append(label);
    if(messages.length){
      const list=document.createElement('ul');
      for(const message of messages){
        const li=document.createElement('li');
        li.textContent=message;
        list.append(li);
      }
      box.append(list);
    }
    checks.append(box);
  }

  return (current,part,change,onApply,slot=part.type)=>{
    field('category').textContent=slotLabels[slot];
    field('current').textContent=partName(current);
    const previous=budget.amountFor(current?.id);
    field('before').textContent=previous===null?'':money(previous)+' · Importe personal';
    field('next').textContent=partName(part);
    field('reference').textContent=part.reference;
    checks.replaceChildren();
    const {resolved,introduced,remaining,warnings,incomplete}=change;
    if(resolved.length)group('good','Conflictos que desaparecerían',resolved);
    if(introduced.length)group('bad','Conflictos nuevos',introduced);
    if(remaining.length)group('bad','Conflictos que se mantienen',remaining);
    if(warnings.length)group('pending','Por comprobar después del cambio',warnings);
    if(incomplete)group('pending','Montaje incompleto. Solo se comprueban las piezas elegidas.');
    if(!introduced.length&&!remaining.length&&!warnings.length&&!incomplete)
      group('good','Sin conflictos en las comprobaciones básicas.');
    const original=budget.amountFor(part.id);
    input.value=editable(original);
    function refresh(){
      const amount=parseAmount(input.value);
      const invalid=Number.isNaN(amount);
      input.setAttribute('aria-invalid',String(invalid));
      field('error').hidden=!invalid;
      apply.disabled=invalid;
      impact.textContent='';
      if(invalid)return;
      const result=budget.preview(part,amount,slot);
      const {remaining,missing,difference}=result;
      function line(kind,text){
        const row=document.createElement('span');
        row.className='trial-'+kind;
        row.textContent=text;
        impact.append(row);
      }
      if(difference!==null)line('delta',difference===0?'Mismo importe que la pieza actual.':
        money(Math.abs(difference))+(difference>0?' más que la pieza actual.':' menos que la pieza actual.'));
      if(result.covered)line('sum',amountLabel(result)+' sin portes');
      if(missing)line('missing','Categorías sin importe: '+missing);
      if(remaining!==null)line(remaining<0?'pending':'good',remaining<0?'Superas el límite en '+money(-remaining):
        'Margen disponible: '+money(remaining));
    }
    input.oninput=refresh;
    apply.onclick=()=>{
      const amount=parseAmount(input.value);
      if(Number.isNaN(amount))return;
      if(amount!==original)budget.applyAmount(part.id,amount);
      dialog.close();
      onApply();
    };
    refresh();
    dialog.showModal();
    dialog.scrollTop=0;
  };
}
