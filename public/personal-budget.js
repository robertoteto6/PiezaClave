// Los importes personales se guardan en céntimos y nunca son ofertas comerciales.
const valid=value=>Number.isSafeInteger(value)&&value>=0&&value<=99999999;
export function parseAmount(raw){
  const text=raw.trim();
  if(!text)return null;
  const match=/^(\d{1,6})(?:[,.](\d{1,2}))?$/.exec(text);
  if(!match)return NaN;
  return Number(match[1])*100+Number((match[2]??'').padEnd(2,'0'));
}

// El límite se escribe igual en la portada y en Mi presupuesto. Las cantidades
// de energía y los precios unitarios mantienen su formato sin millares.
export function parseEuros(raw){
  const text=raw.trim().replace(/\s*(?:€|euros?|eur)$/i,'').trim();
  const match=/^(\d{1,3})([., ])(\d{3})(?:([.,])(\d{1,2}))?$/.exec(text);
  if(match&&match[2]===match[4])return null;
  const amount=parseAmount(match?match[1]+match[3]+(match[5]?','+match[5]:''):text);
  return amount||null;
}

export function readBudget(data,products){
  const amounts=new Map();
  if(Array.isArray(data?.amounts)){
    for(const entry of data.amounts){
      if(!Array.isArray(entry))continue;
      const [id,value]=entry;
      if(products.has(id)&&valid(value))amounts.set(id,value);
    }
  }
  return {limit:valid(data?.limit)&&data.limit>0?data.limit:null,amounts};
}

export function estimate(selection,{limit,amounts}){
  let subtotal=0,covered=0;
  const ids=Object.values(selection);
  for(const id of ids){
    const value=amounts.get(id);
    if(valid(value)){subtotal+=value;covered++;}
  }
  return {subtotal,covered,missing:ids.length-covered,remaining:limit===null?null:limit-subtotal};
}

export function compareEstimates(first,second,budget){
  const a=estimate(first,budget),b=estimate(second,budget);
  return {a,b,difference:a.missing||b.missing?null:b.subtotal-a.subtotal};
}

// Un importe sin anotar queda pendiente, incluso cuando hay un límite de gasto.
export function previewAmount(selection,type,id,amount,budget){
  if(amount!==null&&!valid(amount))throw new RangeError('Importe inválido');
  const previous=budget.amounts.get(selection[type]);
  const amounts=new Map(budget.amounts);
  if(amount===null)amounts.delete(id);
  else amounts.set(id,amount);
  const projected=estimate({...selection,[type]:id},{...budget,amounts});
  return {...projected,difference:valid(previous)&&amount!==null?amount-previous:null};
}

// Centésimas de W y de hora, millonésimas de €/kWh. Redondeo al final.
export function monthlyEnergy(watts,hours,rate){
  const power=parseAmount(watts),time=parseAmount(hours);
  if(Number.isNaN(power))return {error:'watts'};
  if(Number.isNaN(time)||time>2400)return {error:'hours'};
  if(power===null||time===null)return {};
  const units=power*time*30;
  const kWh=units/1e7;
  if(!rate.trim())return {kWh};
  const match=/^(\d{1,3})(?:[,.](\d{1,6}))?$/.exec(rate.trim());
  if(!match)return {kWh,error:'rate'};
  const micro=Number(match[1])*1e6+Number((match[2]??'').padEnd(6,'0'));
  return {kWh,cents:Number((BigInt(units)*BigInt(micro)+50000000000n)/100000000000n)};
}

// Escenarios orientativos de potencia continua. Solo la lectura de pared incluye pérdidas.
export function buildPower(selection,products){
  const spec=type=>products.get(selection[type])?.spec;
  const cpu=spec('cpu')?.tdpW,gpu=spec('gpu'),psu=spec('psu')?.watts;
  const recommended=gpu?.psuRecommended??gpu?.psuMin;
  const supply={recommended,margin:psu&&recommended?psu-recommended:null};
  if(!(cpu>0&&gpu?.tdpW>0))return supply;

  const modules=spec('ram')?.moduleCount??2;
  const cooling=spec('cooler')?.radiatorClass?10:3;
  const drives=(spec('ssd')?1:0)+(spec('ssd2')?1:0);
  const extraSsd=drives>1?1:0;
  const gameParts={cpu:Math.round(cpu*0.65),gpu:Math.round(gpu.tdpW*0.9),
    board:30,ram:modules*3,ssd:(drives||1)*5,cooler:cooling};
  const gameDC=Object.values(gameParts).reduce((sum,w)=>sum+w,0);
  const idleDC=cpu*0.1+gpu.tdpW*0.05+18+modules+1+extraSsd+cooling/2;
  return {...supply,gameParts,game:Math.round(gameDC/0.9),idle:Math.round(idleDC/0.85),
    partial:['board','ram','cooler'].some(type=>!spec(type))||!drives||!spec('ram')?.moduleCount};
}
