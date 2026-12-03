import {categories,products,stores,prebuilts} from './catalog.js';
export const lookup = new Map(products.map(p=>[p.id,p]));
export const storeMap = new Map(stores.map(s=>[s.id,s]));
export function buildOf(selection) {
  return Object.fromEntries(Object.keys(categories).map(type=>{
    const part=lookup.get(selection[type]);
    if (!part || part.type!==type) throw new Error('Pieza no válida: '+type);
    return [type,part];
  }));
}
export function compatibilityIssues(build) {
  const {cpu,gpu,board,ram,ssd,psu,case:box,cooler}=Object.fromEntries(Object.entries(build).map(([k,p])=>[k,p.spec]));
  return [
    [cpu.socket===board.socket,'cpu-socket',['cpu','board'],'El procesador y la placa usan zócalos distintos.'],
    [board.memory===ram.memory,'memory-generation',['ram','board'],'La memoria no coincide con la generación DDR de la placa.'],
    [box.forms.includes(board.form),'board-size',['case','board'],'La placa no cabe en la caja.'],
    [gpu.length<=box.maxGpu,'gpu-length',['case','gpu'],'La gráfica supera la longitud máxima de la caja.'],
    [cooler.height<=box.maxCooler,'cooler-height',['cooler','case'],'El disipador supera la altura máxima de la caja.'],
    [cooler.sockets.includes(cpu.socket),'cooler-socket',['cooler','cpu'],'El disipador no admite el zócalo del procesador.'],
    [cpu.watts<=cooler.maxWatts,'cooler-power',['cooler','cpu'],'El disipador no cumple el umbral térmico orientativo de la CPU.'],
    [ssd.bus!=='NVMe'||board.nvme,'ssd-bus',['ssd','board'],'La placa no admite el SSD NVMe.'],
    [psu.watts>=gpu.psuMin,'psu-power',['psu','gpu'],'La fuente no alcanza la potencia recomendada para esta gráfica.'],
    [psu.connector.includes(gpu.connector),'psu-connectors',['psu','gpu'],'La fuente no tiene la configuración de conectores requerida por la gráfica.']
  ].filter(([ok])=>!ok).map(([,id,types,message])=>({id,types,message}));
}
export function compatibility(build){return compatibilityIssues(build).map(issue=>issue.message);}
export function compatibilityFixes(build, issues, issue, catalog=products){
  const active=new Set(issues.map(x=>x.id));
  return catalog.flatMap(part=>{
    if(!issue.types.includes(part.type)||build[part.type].id===part.id)return [];
    const next=compatibilityIssues({...build,[part.type]:part});
    if(next.some(x=>x.id===issue.id||!active.has(x.id)))return [];
    return [{part,resolved:issues.length-next.length}];
  }).sort((a,b)=>b.resolved-a.resolved||a.part.name.localeCompare(b.part.name,'es'));
}
export function partOffers(part, channels=stores) {
  const byId=new Map(channels.map(s=>[s.id,s]));
  return part.offers.filter(o=>o.available && byId.has(o.store)).map(o=>({
    ...o, delivered:o.cents+byId.get(o.store).shipping
  })).sort((a,b)=>a.delivered-b.delivered || a.cents-b.cents);
}
export function quote(build, selectedStores){
  const parts=Object.values(build);
  const lines=parts.map(part=>({part,offer:partOffers(part,selectedStores).sort((a,b)=>a.cents-b.cents)[0]??null}));
  const missing=lines.filter(line=>!line.offer).map(line=>line.part.name);
  const sellers=[...new Set(lines.flatMap(line=>line.offer?[line.offer.store]:[]))];
  const subtotal=lines.reduce((n,line)=>n+(line.offer?.cents??0),0);
  const shipping=sellers.reduce((n,id)=>n+selectedStores.find(s=>s.id===id).shipping,0);
  return {lines,sellers,missing,subtotal,shipping,total:missing.length?null:subtotal+shipping};
}
export function baskets(build, channels=stores){
  if (channels.length>12) throw new Error('Demasiadas tiendas para búsqueda exhaustiva');
  const single=channels.map(store=>({...quote(build,[store]),store}));
  const candidates=[];
  for(let mask=1;mask<2**channels.length;mask++){
    const result=quote(build,channels.filter((_,i)=>mask & (1<<i)));
    if(result.total!==null) candidates.push(result);
  }
  candidates.sort((a,b)=>a.total-b.total || a.sellers.length-b.sellers.length);
  return {best:candidates[0]??null,single};
}
const criteria={gpu:50,cpu:25,ram:15,ssd:10};
export function prebuiltMatches(build, systems=prebuilts){
  const ref={gpu:build.gpu.spec.tier,cpu:build.cpu.spec.tier,ram:build.ram.spec.gb,ssd:build.ssd.spec.gb};
  return systems.filter(p=>p.available).map(p=>{
    const keys=Object.keys(criteria);
    const unknown=keys.filter(k=>!Number.isFinite(p[k])||p[k]<=0);
    // Similarity is symmetric. Missing specs contribute zero, so incomplete listings are penalised.
    const score=Math.round(keys.reduce((sum,k)=>sum+(unknown.includes(k)?0:criteria[k]*Math.min(ref[k],p[k])/Math.max(ref[k],p[k])),0));
    return {...p,score,unknown,total:p.cents+storeMap.get(p.store).shipping};
  }).sort((a,b)=>b.score-a.score || a.total-b.total || a.id.localeCompare(b.id));
}
