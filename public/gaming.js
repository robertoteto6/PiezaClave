// La fachada completa a propósito: los montajes de prueba usan piezas de todos
// los bloques diferidos. No cambiar a real-catalog-core sin cargar antes cada
// bloque que usen platforms/makeBuild.
import {realProducts,realById,realPresets,realChecks,nominalStorageGb} from './real-catalog.js?v=3.37';

import {games} from './gaming-data.js?v=3.37';
import {campaigns} from './gaming-campaigns.js?v=3.37';
export {games,campaigns};
export const gpuModels=()=>Object.keys(cards);

const cards={
  'GTX 1660 Super':'gigabyte-gtx1660-super-oc','GTX 1650 Super':'msi-gtx1650-super-ventus-xs-oc',
  'Arc A380':'asrock-a380-challenger-itx','Arc A750':'intel-arc-a750-limited-edition',
  'RX 6500 XT':'powercolor-fighter-rx6500xt-itx','RTX 5050':'asus-dual-5050-o8g',
  'RX 6900 XT':'sapphire-nitro-rx6900xt',
  'RX 9060 XT 16 GB':'sapphire-pulse-rx9060xt-16g',
  'RTX 5090':'msi-5090-gaming-trio-oc',
  'RTX 5060 Ti 8 GB':'msi-5060ti-ventus-oc-plus-8g',
  'RTX 4060 Ti 8 GB':'asus-dual-4060ti-o8g',
  'RTX 3060 Ti':'msi-3060ti-ventus-2x-oc',
  'RTX 3080':'asus-tuf-rtx3080-o10g',
  'RX 9070':'gigabyte-rx9070-gaming-oc',
  'RX 7900 XT':'powercolor-hellhound-rx7900xt',
  'RX 7900 GRE':'sapphire-pure-rx7900gre',
  'RX 7700 XT':'sapphire-pulse-rx7700xt',
  'RX 6700 XT':'sapphire-pulse-rx6700xt',
  'RX 6800 XT':'sapphire-nitro-rx6800xt',
  'RX 6650 XT':'sapphire-pulse-rx6650xt',
  'RX 7600 XT':'asus-dual-rx7600xt-o16g',
  'RTX 3050 8 GB':'asus-dual-rtx3050-o8g',
  'Arc B580':'asrock-b580-steel-legend-oc',
  'Arc A770':'acer-bifrost-a770-oc',
  'RX 6600':'sapphire-pulse-rx6600','RX 7600':'asus-dual-rx7600-o8g',
  'RX 7800 XT':'sapphire-pulse-rx7800xt','RX 7900 XTX':'sapphire-nitro-rx7900xtx',
  'RX 9070 XT':'gigabyte-rx9070xt-gaming-oc','RX 9070 GRE':'sapphire-pulse-rx9070-gre',
  'RTX 3060':'asus-dual-3060-o12g-v2','RTX 4060':'asus-dual-4060-o8g',
  'RTX 4070':'msi-4070-ventus-2x-oc','RTX 4070 Super':'msi-4070super-ventus-oc',
  'RTX 4070 Ti Super':'asus-tuf-4070tis-o16g','RTX 4080 Super':'zotac-4080super-trinity-black',
  'RTX 4090':'asus-tuf-4090-o24g','RTX 5060':'asus-5060-dual-oc','RTX 5060 Ti 16 GB':'pny-5060ti-verto-dual-16',
  'RTX 5070':'asus-5070-dual-oc','RTX 5070 Ti':'msi-5070ti-ventus-oc','RTX 5080':'msi-5080-gaming-trio-oc'
};
const parts=realById;
const sources=['corsair-rm750e-2025','corsair-rm850x-2024','corsair-rm1000x-2024'];

export const cpuSocket=id=>parts.get(id)?.spec.socket;
const platforms={
  AM5:{board:realPresets.am5.board,ram:realPresets.am5.ram},
  AM4:{board:realPresets.am4.board,ram:'kingston-fury-32-3600'},
  LGA1200:{board:'asus-strix-b560-f-wifi',ram:'kingston-fury-32-3200'},
  LGA1700:{board:'msi-z790-a-wifi-ddr5',ram:realPresets.am5.ram},
  LGA1851:{board:'gigabyte-z890-aorus-elite-wifi7',ram:realPresets.am5.ram}
};

// Selecciona la menor potencia del grupo que cubre la recomendación y los cables.
export function makeBuild(cpu,model){
  const gpu=cards[model], spec=parts.get(gpu)?.spec;
  const platform=platforms[cpuSocket(cpu)];
  if(!spec||!platform)return null;
  for(const psu of sources){
    if(!parts.get(psu)?.spec||parts.get(psu).spec.watts<(spec.psuRecommended??spec.psuMin))continue;
    const build={...realPresets.am5,...platform,cpu,gpu,psu,cooler:'noctua-nh-d15s'};
    const {issues,warnings}=realChecks(build);
    if(!issues.length&&!warnings.length)return {build,warnings};
  }
  return null;
}

export const labs={cb:{name:'ComputerBase'},kg:{name:'KitGuru'},ts:{name:'TechSpot'}};

// Etiqueta y descripción de la métrica de fluidez según la campaña, no el
// medio: ComputerBase no define el percentil en sus artículos antiguos pero
// el parcours 2026 sí publica percentil 1. Sin campaña documentada no se
// afirma definición alguna.
export function metricInfo(game){
  const campaign=campaigns[game?.campaign]??{};
  return {
    lowLabel:campaign.lowLabel??'Métrica de fluidez',
    description:campaign.metricDescription??'La definición de la métrica de fluidez no está documentada en esta campaña.'
  };
}

// Método de reescalado que corresponde a la GPU elegida dentro de un perfil
// con varios métodos documentados («DLSS 4.5/FSR 3.1/XeSS 2», «DLSS/FSR»,
// «DLSS/TSR»). Si el método del fabricante no consta, se conserva el texto.
export function qualityForModel(quality,model){
  const vendor=/^(RTX|GTX)/.test(model??'')?'DLSS':/^RX/.test(model??'')?'FSR':/^Arc/.test(model??'')?'XeSS':null;
  if(!vendor)return quality;
  return quality.replace(/(?:DLSS|FSR|XeSS|TSR)(?: [\d.]+)?(?:\/(?:DLSS|FSR|XeSS|TSR)(?: [\d.]+)?)+/g,group=>{
    const options=group.split('/');
    // DLSS es imposible fuera de Nvidia: en Arc sin XeSS/TSR documentados
    // solo queda FSR de los métodos del perfil.
    return options.find(option=>option.startsWith(vendor))
      ??options.find(option=>option.startsWith('TSR'))
      ??(vendor==='XeSS'?options.find(option=>option.startsWith('FSR')):undefined)??group;
  });
}

// Filas de documentación de un benchmark: [etiqueta, valor publicado o null].
// null se muestra como «No documentado»: nunca se infiere de otra campaña.
// La metodología común de la campaña se muestra una vez y cada juego
// seleccionado aporta su escena, versión, perfil y ajustes/advertencias, sin
// que el perfil sustituya a los ajustes documentados ni al revés.
function campaignRows(campaign){
  return [
    ['Campaña',campaign.title?campaign.title+' · '+campaign.date:null],
    ['Procesador de la prueba',campaign.cpu??null],
    ['Placa base',campaign.board??null],
    ['Memoria RAM',campaign.ram??null],
    ['Gráficas probadas',campaign.gpuVariants??null],
    ['Drivers',campaign.drivers??null],
    ['Sistema operativo',campaign.os??null],
    ['Métrica',campaign.metric??null],
    ['Pasadas',campaign.passes??null],
    ['Herramienta de captura',campaign.captureTool??null]
  ];
}
function gameRows(game,profile,model,prefix){
  const doc=game?.doc??{};
  return [
    [prefix+'Escena o ruta',doc.scene??null],
    [prefix+'Versión del juego',doc.version??null],
    [prefix+'Perfil',profile?profile[0]+' · '+(model?qualityForModel(profile[1],model):profile[1]):null],
    [prefix+'Ajustes y advertencias',doc.settings??null]
  ];
}
export function benchmarkDocumentation(game,profile,model){
  return [...campaignRows(campaigns[game?.campaign]??{}),...gameRows(game,profile,model,'')];
}
export function benchmarkDocumentationFor(results,model){
  if(!results?.length)return [];
  const rows=campaignRows(campaigns[results[0].game?.campaign]??{});
  for(const {game,profile} of results)
    rows.push(...gameRows(game,profile,model,results.length>1?game.name+' · ':''));
  return rows;
}

// Cada alternativa mantiene sus propios ajustes. No se combinan distintas campañas.
export function companionProfiles(gameIndex,profileIndex){
  const game=games[gameIndex],profile=game?.profiles?.[profileIndex];
  if(!profile)return [];
  return games.flatMap((other,index)=>{
    if(other===game||!game.campaign||other.campaign!==game.campaign)return [];
    return other.profiles.flatMap(([resolution,quality,rows],position)=>
      resolution===profile[0]&&rows.some(([model])=>profile[2].some(([m])=>m===model))
        ?[{index,position,quality,name:other.name}]:[]);
  });
}

export function gamingPlan(gameIndex,profileIndex,target,metric,extra=[]){
  const game=games[gameIndex],profile=game?.profiles?.[profileIndex];
  if(!profile||(target!=='max'&&(!Number.isFinite(target)||target<=0))||!['average','low'].includes(metric))return null;
  if(!Array.isArray(extra)||extra.length>2||new Set(extra.map(x=>x.index)).size!==extra.length)return null;
  const tests=[{game,profile}];
  const allowed=companionProfiles(gameIndex,profileIndex);
  for(const {index,position} of extra){
    if(!allowed.some(item=>item.index===index&&item.position===position))return null;
    tests.push({game:games[index],profile:games[index].profiles[position]});
  }
  const options=[];
  for(const [model] of profile[2]){
    const scores=tests.map(test=>test.profile[2].find(([gpu])=>gpu===model));
    if(scores.some(row=>!row))continue;
    const pc=makeBuild(game.cpu,model);
    if(!pc)continue;
    // La carga más exigente determina el objetivo. Nunca promediamos juegos.
    const results=scores.map(([,average,low],i)=>({...tests[i],average,low}));
    options.push({...pc,model,results,average:Math.min(...results.map(r=>r.average)),low:Math.min(...results.map(r=>r.low))});
  }
  options.sort((a,b)=>a[metric]-b[metric]);
  const pick=target==='max'?options.at(-1):options.find(row=>row[metric]>=target)??options.at(-1);
  return pick?{options,pick,reached:target==='max'||pick[metric]>=target}:null;
}

// Importes personales en céntimos. La misma GPU puede llevar otra CPU o fuente.
export const gamingBuildKey=build=>JSON.stringify(Object.entries(build).sort());
export function gamingCents(value){
  const match=/^(\d{1,7})(?:[,.](\d{1,2}))?$/.exec(value.trim());
  return match?(Number(match[1])*100+Number((match[2]??'').padEnd(2,'0'))||null):null;
}

export function budgetPlan(plan,limit,totals,target,metric){
  if(!plan||!Number.isSafeInteger(limit)||limit<=0)return null;
  const options=[];
  for(const row of plan.options){
    const cents=totals.get(gamingBuildKey(row.build));
    if(Number.isSafeInteger(cents)&&cents>0&&cents<=limit)options.push({...row,cents});
  }
  if(!options.length)return null;
  const qualified=target==='max'?[]:options.filter(row=>row[metric]>=target);
  const candidates=qualified.length?qualified:options.filter(row=>row[metric]===options.at(-1)[metric]);
  const pick=candidates.reduce((a,b)=>a.cents<b.cents?a:b);
  return {options,pick,reached:target==='max'||pick[metric]>=target};
}

// Solo se comparan dos filas del mismo ensayo, con los mismos ajustes.
export function upgradeProfiles(gpu){
  return games.flatMap(game=>game.profiles.flatMap(([resolution,quality,rows])=>{
    const scores=new Map(rows.map(([model,fps])=>[cards[model],fps]));
    return scores.has(gpu)?[{game,resolution,quality,scores}]:[];
  }));
}

export function upgradeSuggestions(build,locks,goal,profile){
  const type={ram:'ram',ssd:'ssd',fps:'gpu',power:'gpu'}[goal];
  const base=parts.get(build[type]);
  if(locks.has(type))return {message:'Desmarca «Conservar» en la pieza que quieres cambiar.'};
  if(!base)return {message:'Elige primero la pieza que quieres mejorar.'};
  if(!parts.has(build.board)||type==='gpu'&&(!parts.has(build.psu)||!parts.has(build.case)))
    return {message:type==='gpu'?'Selecciona placa, fuente y caja para comprobar la gráfica.':'Selecciona la placa para comprobar el cambio.'};
  if(type==='gpu'&&!profile?.scores.has(base.id))
    return {message:'No hay pruebas comparables para esta referencia de gráfica.'};
  const capacity=p=>type==='ssd'?nominalStorageGb(p):p.spec.capacityGb;
  const before=type==='gpu'?profile.scores.get(base.id):capacity(base);
  if(!before)return {message:'Falta la capacidad de la pieza actual en su ficha.'};
  const options=[];
  for(const part of realProducts){
    if(part.type!==type||part.browseOnly||part.id===base.id)continue;
    const after=type==='gpu'?profile.scores.get(part.id):capacity(part);
    if(!after)continue;
    if(goal==='power'){
      if(after<before||!(part.spec.tdpW<base.spec.tdpW))continue;
    }else if(after<=before)continue;
    if(type==='ssd'&&(part.spec.storage!==base.spec.storage||after<before*1.25))continue;
    if(type==='ram'&&(part.spec.memory!==base.spec.memory||!part.spec.moduleCount||
      /CUDIMM|RDIMM|SO-DIMM/i.test(part.model)))continue;
    const next={...build,[type]:part.id};
    const {issues,warnings}=realChecks(next);
    if(issues.length)continue;
    options.push({part,before,after,warnings,next});
  }
  const speedGap=p=>Math.abs((p.spec.testedMt??0)-(base.spec.testedMt??0));
  options.sort((a,b)=>a.warnings.length-b.warnings.length||
    (type==='ram'?speedGap(a.part)-speedGap(b.part):0)||
    (goal==='power'?a.part.spec.tdpW-b.part.spec.tdpW:0)||
    (type==='gpu'?b.after-a.after:a.after-b.after)||
    Number(b.part.brand===base.brand)-Number(a.part.brand===base.brand));
  return options.length?{options:options.slice(0,3)}:
    {message:'Sin mejoras para este objetivo y montaje. Revisa los conflictos o prueba otro objetivo o ensayo.'};
}

// Comparar solo filas de un mismo plan. Cada juego pesa lo mismo en el índice.
export function compareGaming(candidate,reference){
  if(!candidate?.results?.length||candidate.results.length!==reference?.results?.length)return null;
  const rows=[];
  for(const result of candidate.results){
    const base=reference.results.find(r=>r.game===result.game&&r.profile===result.profile);
    if(!base)return null;
    const row={game:result.game,profile:result.profile};
    for(const key of ['average','low']){
      const value=result[key],origin=base[key];
      if(![value,origin].every(n=>Number.isFinite(n)&&n>0))return null;
      row[key]={value,origin,delta:value-origin,ratio:value/origin};
    }
    rows.push(row);
  }
  const index=key=>100*Math.exp(rows.reduce((sum,row)=>sum+Math.log(row[key].ratio),0)/rows.length);
  return {rows,average:index('average'),low:index('low')};
}

export function gamingCsv(options){
  const lines=[['GPU','Juego','Resolución','Ajustes','FPS medios','Métrica baja','FPS bajos','CPU de prueba','Laboratorio','Fecha','Fuente']];
  for(const {model,results} of options){
    for(const {game,profile,average,low} of results){
      const lab=labs[game.lab];
      lines.push([model,game.name,profile[0],qualityForModel(profile[1],model),average,metricInfo(game).lowLabel,low,parts.get(game.cpu).model,lab.name,game.date,game.url]);
    }
  }
  return benchmarkCsv(lines);
}

export function benchmarkCsv(lines){
  return '\uFEFF'+lines.map(line=>line.map(field=>'"'+String(field).replaceAll('"','""')+'"').join(',')).join('\r\n')+'\r\n';
}
