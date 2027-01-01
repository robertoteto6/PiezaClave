// La fachada completa a propósito: los montajes de prueba usan piezas de todos
// los bloques diferidos. No cambiar a real-catalog-core sin cargar antes cada
// bloque que usen platforms/makeBuild.
import {realProducts,realById,realStarter,realChecks,nominalStorageGb} from './real-catalog.js?v=3.49';

import {games} from './gaming-data.js?v=3.49';
import {benchmarkTitle} from './benchmark-identity.js?v=3.49';
export {benchmarkTitle};
import {profileRtMode,profileHasRayTracing,profileHasNoRayTracing,profileRtLabel} from './benchmark-rt.js?v=3.49';
export {profileRtMode,profileHasRayTracing,profileHasNoRayTracing,profileRtLabel};
import {campaigns,labs} from './gaming-campaigns.js?v=3.49';
import {gpuEntry,matchGpu,parseGpuVram} from './gpu-models.js?v=3.49';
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
  'RTX 5070':'asus-5070-dual-oc','RTX 5070 Ti':'msi-5070ti-ventus-oc','RTX 5080':'msi-5080-gaming-trio-oc',
  'RTX 4060 Ti 16 GB':'gigabyte-4060ti-gaming-oc-16g','RX 6800':'amd-rx-6800-reference',
  'RX 6750 XT':'sapphire-pulse-rx6750xt','Arc B570':'asrock-b570-challenger-oc',
  'RX 9060 XT 8 GB':'gigabyte-rx9060xt-gaming-oc-8g','RTX 3090':'msi-3090-ventus-3x-oc',
  'RTX 4080':'gigabyte-4080-gaming-oc','RTX 3070':'asus-dual-3070-o8g',
  'RTX 4070 Ti':'gigabyte-4070ti-gaming-oc','RTX 3080 Ti':'gigabyte-3080ti-gaming-oc','RTX 3070 Ti':'gigabyte-3070ti-gaming-oc'
};
const parts=realById;
const sources=['corsair-rm750e-2025','corsair-rm850x-2024','corsair-rm1000x-2024'];

export const cpuSocket=id=>parts.get(id)?.spec.socket;
// AM4 con X570: B550 no garantiza soporte de Ryzen 1000/2000 (aviso de
// realChecks) y los 2700X/2600 medidos en benchmarks quedarían sin montaje.
const platforms={
  AM5:{board:realStarter.board,ram:realStarter.ram},
  AM4:{board:'msi-mag-x570-tomahawk-wifi',ram:'kingston-fury-32-3600'},
  LGA1200:{board:'asus-strix-b560-f-wifi',ram:'kingston-fury-32-3200'},
  LGA1700:{board:'msi-z790-a-wifi-ddr5',ram:realStarter.ram},
  LGA1851:{board:'gigabyte-z890-aorus-elite-wifi7',ram:realStarter.ram}
};

// Selecciona la menor potencia del grupo que cubre la recomendación y los cables.
export function makeBuild(cpu,model){
  const gpu=cards[model], spec=parts.get(gpu)?.spec;
  const platform=platforms[cpuSocket(cpu)];
  if(!spec||!platform)return null;
  for(const psu of sources){
    if(!parts.get(psu)?.spec||parts.get(psu).spec.watts<(spec.psuRecommended??spec.psuMin))continue;
    const build={...realStarter,...platform,cpu,gpu,psu,cooler:'noctua-nh-d15s'};
    const {issues,warnings}=realChecks(build);
    if(!issues.length&&!warnings.length)return {build,warnings};
  }
  return null;
}

export {labs};

const normalizeText=value=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
const gpuEntries=Object.entries(cards).map(([model,id])=>gpuEntry(model,parts.get(id)??{id}));

export const gpuEntryFor=model=>gpuEntries.find(entry=>entry.model===model);
// Clave de GPU de benchmark de una ficha del catálogo, solo si no hay ambigüedad.
export function gpuModelForPart(partOrId){
  return matchGpu(typeof partOrId==='string'?parts.get(partOrId):partOrId,gpuEntries)?.model??null;
}

// La prueba de un juego en una resolución con más gráficas medidas y, a igualdad,
// la más reciente. Toma el primer perfil sin Ray Tracing; si no hay, el primero.
// La calidad con la que se midió, con el mismo nombre en toda la web.
export const qualityLabel=text=>text.replace(/^High\b/,'Alto');
// El ajuste «Overkill» casi nadie lo usa: si la misma campaña midió otro, se enseña ese.
// Con `strict` se queda: la resolución recomendada se decide con la prueba exigente.
export function bestTest(names,resolution,strict=false){
  let best=null;
  for(const [index,game] of games.entries()){
    if(!names.includes(game.name))continue;
    const own=[...game.profiles.keys()].filter(i=>game.profiles[i][0]===resolution);
    if(!own.length)continue;
    const plain=own.filter(i=>profileHasNoRayTracing(game.profiles[i]));
    const unknown=own.filter(i=>profileRtMode(game.profiles[i])==='unknown');
    const preferred=plain.length?plain:unknown.length?unknown:own;
    const profile=preferred.find(i=>strict||!/^Overkill\b/.test(game.profiles[i][1]))??preferred[0];
    const count=game.profiles[profile][2].length,year=gameYear(game);
    if(!best||count>best.count||(count===best.count&&year>best.year))best={index,profile,count,year,game,rows:game.profiles[profile][2]};
  }
  return best;
}
// El mismo juego con el título que usó cada medio.
export const gameTitles=new Map();
for(const {name} of games){
  const title=benchmarkTitle(name),list=gameTitles.get(title)??[];
  if(!list.includes(name))list.push(name);
  gameTitles.set(title,list);
}

export function gpuVendor(model){
  if(/^(RTX|GTX)\b/.test(model??''))return 'NVIDIA';
  if(/^RX\b/.test(model??''))return 'AMD';
  if(/^Arc\b/.test(model??''))return 'Intel';
  return null;
}

// Especificaciones reales de la ficha de referencia de la GPU en el catálogo.
export function gpuCardSpecs(model){
  if(!model||!Object.hasOwn(cards,model))return null;
  const part=parts.get(cards[model]);
  if(!part)return null;
  const vramGb=parseGpuVram(model)??parseGpuVram(part.summary)??parseGpuVram(part.model);
  const tdpW=Number.isFinite(part.spec?.tdpW)?part.spec.tdpW:null;
  const psuWatts=part.spec?.psuRecommended??part.spec?.psuMin??null;
  const lengthMm=Number.isFinite(part.spec?.length)?part.spec.length:null;
  return {id:part.id,vramGb,tdpW,psuWatts,lengthMm};
}

// Desglose de todos los perfiles medidos para una GPU dentro del mismo juego y
// campaña, más la pareja directa sin RT / con RT en la misma resolución si existe.
export function gameProfileBreakdown(gameIndex,model,{goal='max',metric='average',activeProfile=null}={}){
  const game=games[gameIndex];
  if(!game||!model||!Object.hasOwn(cards,model)||!['average','low'].includes(metric))return null;
  const numericGoal=goal!=='max'&&Number.isFinite(goal)&&goal>0?goal:null;
  const lowLabel=metricInfo(game).lowLabel;
  const entries=[];
  for(const [profileIndex,[resolution,rawQuality,rows]] of game.profiles.entries()){
    const row=rows.find(([m])=>m===model);
    if(!row)continue;
    const [,average,low]=row;
    const score=metric==='low'?low:average;
    entries.push({
      profileIndex,
      resolution,
      quality:qualityForModel(rawQuality,model),
      rawQuality,
      hasRayTracing:profileHasRayTracing(game.profiles[profileIndex]),
      rtMode:profileRtMode(game.profiles[profileIndex]),
      average,
      low,
      lowLabel,
      reaches:numericGoal===null||score>=numericGoal,
      stability:frametimeStability(average,low)
    });
  }
  let rtCounterpart=null;
  const current=Number.isInteger(activeProfile)?entries.find(e=>e.profileIndex===activeProfile):null;
  if(current&&current.rtMode!=='unknown'){
    const peer=entries.find(e=>e.rtMode!=='unknown'&&e.resolution===current.resolution&&e.hasRayTracing!==current.hasRayTracing);
    if(peer&&current.average>0&&current.low>0){
      rtCounterpart={
        profileIndex:peer.profileIndex,
        resolution:peer.resolution,
        quality:peer.quality,
        hasRayTracing:peer.hasRayTracing,
        average:peer.average,
        low:peer.low,
        avgDelta:+(peer.average-current.average).toFixed(1),
        avgPct:+(100*(peer.average-current.average)/current.average).toFixed(1),
        lowDelta:+(peer.low-current.low).toFixed(1),
        lowPct:+(100*(peer.low-current.low)/current.low).toFixed(1)
      };
    }
  }
  return {entries,rtCounterpart};
}

export function gameYear(game){
  const match=/(\d{4})/.exec(String(game?.date??''));
  return match?Number(match[1]):0;
}

export function filterGames({query='',resolution='',rayTracing='all',recentOnly=false,gpuModel='',compareModel=''}={}){
  const needle=normalizeText(query);
  const candidates=[];
  for(const [index,game] of games.entries()){
    if(recentOnly&&gameYear(game)<2025)continue;
    if(needle){
      const labName=labs[game.lab]?.name??'';
      if(!normalizeText(game.name+' '+labName+' '+game.date).includes(needle)&&!normalizeText(benchmarkTitle(game.name)+' '+labName+' '+game.date).includes(needle))continue;
    }
    const profiles=[];
    for(const [position,[res,,rows]] of game.profiles.entries()){
      if(resolution&&res!==resolution)continue;
      if(rayTracing==='on'&&!profileHasRayTracing(game.profiles[position]))continue;
      if(rayTracing==='off'&&!profileHasNoRayTracing(game.profiles[position]))continue;
      if(gpuModel&&!rows.some(([model])=>model===gpuModel))continue;
      if(compareModel&&!rows.some(([model])=>model===compareModel))continue;
      profiles.push(position);
    }
    if(profiles.length)candidates.push({index,game,profiles});
  }
  if(!recentOnly)return candidates;
  // La campaña reciente se elige entre las que cumplen el resto de filtros:
  // si la más nueva no tiene la resolución/RT/GPU pedida, no debe ocultar
  // una campaña reciente anterior que sí la tiene.
  const latestByName=new Map();
  for(const candidate of candidates){
    const {index,game}=candidate;
    const key=normalizeText(benchmarkTitle(game.name));
    const month=Number(/^(\d{2})\//.exec(String(game.date??''))?.[1]??0);
    const score=gameYear(game)*10000+month*100+game.profiles.reduce((sum,profile)=>sum+profile[2].length,0)/1000;
    if(score>(latestByName.get(key)?.score??0))latestByName.set(key,{index,score});
  }
  return candidates.filter(({index,game})=>latestByName.get(normalizeText(benchmarkTitle(game.name)))?.index===index);
}

// Compara la GPU seleccionada/recomendada frente a la GPU actual del montaje
// dentro de la misma prueba, sin extrapolar cifras entre campañas.
export function compareWithCurrentGpu(pick,currentRow,goal='max',metric='average'){
  if(!pick||!currentRow||!(currentRow.average>0)||!(currentRow.low>0))return null;
  const same=pick.model===currentRow.model;
  const avgDelta=+(pick.average-currentRow.average).toFixed(1);
  const avgPct=+(100*(pick.average-currentRow.average)/currentRow.average).toFixed(1);
  const lowDelta=+(pick.low-currentRow.low).toFixed(1);
  const lowPct=+(100*(pick.low-currentRow.low)/currentRow.low).toFixed(1);
  const numericGoal=goal!=='max'&&Number.isFinite(goal)&&goal>0?goal:null;
  const currentReachesTarget=numericGoal!==null&&currentRow[metric]>=numericGoal;
  const currentMargin=numericGoal!==null?+(currentRow[metric]-numericGoal).toFixed(1):null;
  return {
    same,avgDelta,avgPct,lowDelta,lowPct,currentReachesTarget,currentMargin,
    upgrade:pick[metric]>currentRow[metric],
    slower:pick[metric]<currentRow[metric]
  };
}

const intParam=(params,key,min=0,max=10000)=>{
  const raw=params.get(key);
  if(raw===null||!/^\d+$/.test(raw))return null;
  const value=Number(raw);
  return Number.isSafeInteger(value)&&value>=min&&value<=max?value:null;
};

export function serializeGamingParams(state){
  const params=new URLSearchParams();
  if(!state||!['gpu','cpu','card'].includes(state.mode))return params;
  params.set('benchmarks',state.mode);
  if(state.mode==='gpu'){
    if(Number.isInteger(state.game)&&state.game>=0&&state.game<games.length){
      params.set('g',String(state.game));
      if(Number.isInteger(state.profile)&&state.profile>=0&&state.profile<games[state.game].profiles.length){
        params.set('p',String(state.profile));
        if(Array.isArray(state.extra)&&state.extra.length){
          const allowed=companionProfiles(state.game,state.profile);
          const valid=[];
          const seenGames=new Set();
          for(const item of state.extra){
            if(valid.length>=2)break;
            if(!item||seenGames.has(item.index))continue;
            if(allowed.some(a=>a.index===item.index&&a.position===item.position)){
              seenGames.add(item.index);
              valid.push(item.index+'.'+item.position);
            }
          }
          if(valid.length)params.set('x',valid.join(','));
        }
      }
    }
    if(state.target==='max')params.set('fps','max');
    else if(Number.isInteger(state.target)&&state.target>=1&&state.target<=2000)params.set('fps',String(state.target));
    if(state.metric==='low'||state.metric==='average')params.set('m',state.metric);
    if(state.gpu&&Object.hasOwn(cards,state.gpu))params.set('gpu',state.gpu);
  }else if(state.mode==='card'){
    if(state.gpu&&Object.hasOwn(cards,state.gpu))params.set('gpu',state.gpu);
    if(state.compare&&Object.hasOwn(cards,state.compare)&&state.compare!==state.gpu)params.set('vs',state.compare);
    if(['1080p','1440p','UWQHD','4K'].includes(state.resolution))params.set('res',state.resolution);
    if(state.rayTracing==='on'||state.rayTracing==='off')params.set('rt',state.rayTracing);
    if(state.recentOnly)params.set('rec','1');
    if(Number.isInteger(state.target)&&state.target>=1&&state.target<=2000)params.set('fps',String(state.target));
    if(state.metric==='low'||state.metric==='average')params.set('m',state.metric);
    if(['desc','asc','name'].includes(state.sort)&&state.sort!=='desc')params.set('sort',state.sort);
  }else{
    for(const [key,field] of [['g','game'],['s','series'],['q','quality'],['r','resolution'],['gpu','gpu'],['base','base'],['sel','selected']]){
      if(Number.isInteger(state[field])&&state[field]>=0)params.set(key,String(state[field]));
    }
  }
  if(state.proposalMode==='adapt')params.set('b','adapt');
  return params;
}

export function parseGamingParams(input){
  const params=input instanceof URLSearchParams?input:new URLSearchParams(String(input??''));
  const mode=params.get('benchmarks');
  if(mode!=='gpu'&&mode!=='cpu'&&mode!=='card')return null;
  const proposalMode=params.get('b')==='adapt'?'adapt':'new';
  if(mode==='gpu'){
    const game=intParam(params,'g',0,games.length-1);
    const profile=game!==null?intParam(params,'p',0,games[game].profiles.length-1):null;
    const rawFps=params.get('fps');
    const target=rawFps==='max'?'max':intParam(params,'fps',1,2000);
    const rawMetric=params.get('m');
    const metric=rawMetric==='average'||rawMetric==='low'?rawMetric:null;
    const rawGpu=params.get('gpu');
    const gpu=rawGpu&&Object.hasOwn(cards,rawGpu)?rawGpu:null;
    const rawExtra=params.get('x');
    const extra=[];
    if(rawExtra&&game!==null&&profile!==null){
      const allowed=companionProfiles(game,profile);
      const seenGames=new Set();
      for(const part of rawExtra.split(',')){
        if(extra.length>=2)break;
        const match=/^(\d+)\.(\d+)$/.exec(part.trim());
        if(!match)continue;
        const index=Number(match[1]), position=Number(match[2]);
        if(seenGames.has(index))continue;
        if(allowed.some(a=>a.index===index&&a.position===position)){
          seenGames.add(index);
          extra.push({index,position});
        }
      }
    }
    return {mode,game,profile,target,metric,gpu,proposalMode,...(extra.length?{extra}:{})};
  }
  if(mode==='card'){
    const rawGpu=params.get('gpu');
    const gpu=rawGpu&&Object.hasOwn(cards,rawGpu)?rawGpu:null;
    const rawVs=params.get('vs');
    const compare=rawVs&&Object.hasOwn(cards,rawVs)&&rawVs!==gpu?rawVs:null;
    const rawRes=params.get('res');
    const resolution=['1080p','1440p','UWQHD','4K'].includes(rawRes)?rawRes:'';
    const rawRt=params.get('rt');
    const rayTracing=rawRt==='on'||rawRt==='off'?rawRt:'all';
    const recentOnly=params.get('rec')==='1';
    const target=intParam(params,'fps',1,2000);
    const rawMetric=params.get('m');
    const metric=rawMetric==='average'||rawMetric==='low'?rawMetric:null;
    const rawSort=params.get('sort');
    const sort=['desc','asc','name'].includes(rawSort)?rawSort:'desc';
    return {mode,gpu,compare,resolution,rayTracing,recentOnly,target,metric,sort,proposalMode};
  }
  return {
    mode,
    game:intParam(params,'g',0,200),
    series:intParam(params,'s',0,50),
    quality:intParam(params,'q',0,50),
    resolution:intParam(params,'r',0,50),
    gpu:intParam(params,'gpu',0,50),
    base:intParam(params,'base',0,100),
    selected:intParam(params,'sel',0,100),
    proposalMode
  };
}

// Reúne todas las mediciones reales de una GPU sin promediar juegos ni mezclar
// campañas; con compareModel solo conserva perfiles medidos en la misma prueba.
export function gpuPerformanceOverview(model,{query='',resolution='',rayTracing='all',recentOnly=false,target=60,metric='average',compareModel='',sort='desc'}={}){
  if(!model||!Object.hasOwn(cards,model)||!['average','low'].includes(metric))return null;
  const numericTarget=Number.isFinite(target)&&target>0?target:60;
  const effectiveCompare=compareModel&&compareModel!==model&&Object.hasOwn(cards,compareModel)?compareModel:'';
  const filtered=filterGames({query,resolution,rayTracing,recentOnly,gpuModel:model,compareModel:effectiveCompare});
  const rows=[];
  for(const {index,game,profiles} of filtered){
    const lowLabel=metricInfo(game).lowLabel;
    for(const position of profiles){
      const profile=game.profiles[position];
      const own=profile[2].find(([m])=>m===model);
      if(!own)continue;
      const other=effectiveCompare?profile[2].find(([m])=>m===effectiveCompare):null;
      if(effectiveCompare&&!other)continue;
      const [,average,low]=own;
      const score=metric==='low'?low:average;
      rows.push({
        gameIndex:index,
        profileIndex:position,
        game,
        profile,
        resolution:profile[0],
        quality:qualityForModel(profile[1],model),
        average,
        low,
        lowLabel,
        reaches:score>=numericTarget,
        compare:other?{
          model:effectiveCompare,
          average:other[1],
          low:other[2],
          avgDelta:+(average-other[1]).toFixed(1),
          avgPct:+(100*(average-other[1])/other[1]).toFixed(1),
          lowDelta:+(low-other[2]).toFixed(1),
          lowPct:+(100*(low-other[2])/other[2]).toFixed(1)
        }:null
      });
    }
  }
  const byMetric=(a,b)=>a[metric]-b[metric]||a.average-b.average;
  const sorted=[...rows];
  if(sort==='asc')sorted.sort(byMetric);
  else if(sort==='name')sorted.sort((a,b)=>a.game.name.localeCompare(b.game.name,'es')||a.resolution.localeCompare(b.resolution));
  else sorted.sort((a,b)=>byMetric(b,a));
  const minRow=rows.length?rows.reduce((a,b)=>byMetric(a,b)<=0?a:b):null;
  const maxRow=rows.length?rows.reduce((a,b)=>byMetric(a,b)>=0?a:b):null;
  const reachedCount=rows.filter(r=>r.reaches).length;
  const fasterCount=effectiveCompare?rows.filter(r=>r[metric]>r.compare[metric]).length:0;
  const slowerCount=effectiveCompare?rows.filter(r=>r[metric]<r.compare[metric]).length:0;
  const testCpu=rows[0]?.game.cpu??'ryzen-9800x3d';
  const pc=makeBuild(testCpu,model);
  return {
    model,
    compareModel:effectiveCompare,
    target:numericTarget,
    metric,
    rows:sorted,
    total:rows.length,
    reachedCount,
    minRow,
    maxRow,
    fasterCount,
    slowerCount,
    testCpu,
    build:pc?.build??null,
    warnings:pc?.warnings??[]
  };
}

export function gpuOverviewCsv(overview){
  if(!overview)return benchmarkCsv([]);
  const hasCompare=Boolean(overview.compareModel);
  const head=hasCompare
    ?['GPU','Juego','Resolución','Ajustes','FPS medios','Métrica baja','FPS bajos','Referencia','Media ref.','Bajos ref.','Dif. media (%)','Dif. bajos (%)','Laboratorio','Fecha','Fuente']
    :['GPU','Juego','Resolución','Ajustes','FPS medios','Métrica baja','FPS bajos','Cumple objetivo ('+overview.target+' FPS)','Laboratorio','Fecha','Fuente'];
  const lines=[head];
  for(const row of overview.rows){
    const lab=labs[row.game.lab]?.name??row.game.lab;
    if(hasCompare){
      lines.push([overview.model,row.game.name,row.resolution,row.quality,row.average,row.lowLabel,row.low,
        row.compare.model,row.compare.average,row.compare.low,row.compare.avgPct,row.compare.lowPct,lab,row.game.date,row.game.url]);
    }else{
      lines.push([overview.model,row.game.name,row.resolution,row.quality,row.average,row.lowLabel,row.low,
        row.reaches?'Sí':'No',lab,row.game.date,row.game.url]);
    }
  }
  return benchmarkCsv(lines);
}

// Conteos reales por resolución y rango observado de diferencias sin promediar campañas.
export function gpuResolutionSummary(overview){
  if(!overview?.rows?.length)return {byResolution:[],compareRange:null};
  const metric=overview.metric==='low'?'low':'average';
  const order=['1080p','1440p','UWQHD','4K'];
  const groups=new Map();
  for(const row of overview.rows){
    let bucket=groups.get(row.resolution);
    if(!bucket){
      bucket={resolution:row.resolution,total:0,reachedCount:0,minValue:Infinity,maxValue:-Infinity};
      groups.set(row.resolution,bucket);
    }
    bucket.total++;
    if(row.reaches)bucket.reachedCount++;
    const val=row[metric];
    if(val<bucket.minValue)bucket.minValue=val;
    if(val>bucket.maxValue)bucket.maxValue=val;
  }
  const byResolution=[
    ...order.filter(res=>groups.has(res)).map(res=>groups.get(res)),
    ...[...groups.entries()].filter(([res])=>!order.includes(res)).map(([,bucket])=>bucket)
  ];
  let compareRange=null;
  if(overview.compareModel){
    const pcts=overview.rows
      .map(r=>r.compare?(metric==='low'?r.compare.lowPct:r.compare.avgPct):null)
      .filter(Number.isFinite);
    if(pcts.length)compareRange={minPct:Math.min(...pcts),maxPct:Math.max(...pcts)};
  }
  return {byResolution,compareRange};
}

// Estabilidad objetiva a partir del cociente entre la métrica baja y los FPS medios.
// No atribuye causas no publicadas (p. ej. VRAM); describe solo la caída medida.
export function frametimeStability(average,low){
  if(!Number.isFinite(average)||!Number.isFinite(low)||average<=0||low<=0)return null;
  const ratio=Math.min(1,low/average);
  const pct=Math.round(ratio*100);
  if(ratio>=0.8)return {ratio,pct,tier:'stable',label:'Fluidez estable ('+pct+' %)'};
  if(ratio>=0.65)return {ratio,pct,tier:'moderate',label:'Caídas moderadas ('+pct+' %)'};
  return {ratio,pct,tier:'irregular',label:'Caídas acusadas ('+pct+' %)'};
}

// Resumen legible con fuente para compartir una comparativa en foros o mensajería.
export function formatGamingSummaryText({title,headline,metrics=[],source='',url='',parts=[],proposalLabel=''}={}){
  const lines=[];
  if(title)lines.push('PiezaClave · '+title);
  if(headline)lines.push(headline);
  for(const item of metrics)if(item)lines.push('- '+item);
  if(parts.length){
    lines.push('');
    lines.push(proposalLabel||'Propuesta de montaje:');
    for(const [label,value,changed] of parts)
      lines.push('  · '+label+': '+value+(changed?' [Cambia]':''));
  }
  if(source||url){
    lines.push('');
    lines.push('Fuente: '+[source,url].filter(Boolean).join(' · '));
  }
  return lines.join('\n');
}

const isPsuIssue=issue=>/fuente|vatios|\bW\b|conector|PCIe|16 pines|8 pines|ATX|SFX/i.test(issue);
const isCoolerIssue=issue=>/disipador|refrigeraci[oó]n|socket|altura m[aá]xima/i.test(issue);

// Adapta el montaje actual del usuario para la GPU del benchmark conservando el
// máximo de piezas compatibles y ajustando la fuente solo si la actual no cubre
// la potencia o conectores necesarios.
// `gpu` y `psus` permiten proponer piezas con oferta en lugar de las de referencia.
export function adaptGpuBuild(currentBuild, model, {testCpu, gpu: offered, psus = []} = {}) {
  const keeps = currentBuild && gpuModelForPart(currentBuild.gpu) === model;
  const gpu = keeps ? currentBuild.gpu : (offered ?? cards[model]),
    spec=parts.get(gpu)?.spec;
  if(!spec||!currentBuild||typeof currentBuild!=='object')return null;
  const next={...currentBuild,gpu};
  const reqWatts=spec.psuRecommended??spec.psuMin??0;
  let check=realChecks(next);
  const curPsu=parts.get(next.psu)?.spec;
  const needsPsu=!curPsu||curPsu.watts<reqWatts||check.issues.some(isPsuIssue);
  if(needsPsu){
    const preferred = [...psus, ...sources.map(id => parts.get(id)).filter(Boolean)];
    const preferredIds = new Set(preferred.map(part => part.id));
    const others=realProducts
      .filter(p=>p.type==='psu'&&!p.browseOnly&&!preferredIds.has(p.id)&&(p.spec.watts??0)>=reqWatts)
      .sort((a,b)=>(a.spec.watts??0)-(b.spec.watts??0));
    let best=null;
    for(const candidatePsu of [...preferred,...others]){
      if((candidatePsu.spec.watts??0)<reqWatts)continue;
      const attempt={...next,psu:candidatePsu.id};
      const attemptCheck=realChecks(attempt);
      if(attemptCheck.issues.some(isPsuIssue))continue;
      if(!best||attemptCheck.issues.length<best.check.issues.length||
        (attemptCheck.issues.length===best.check.issues.length&&attemptCheck.warnings.length<best.check.warnings.length)){
        best={psu:candidatePsu.id,check:attemptCheck};
        if(!attemptCheck.issues.length&&!attemptCheck.warnings.length)break;
      }
    }
    if(best){
      next.psu=best.psu;
      check=best.check;
    }
  }
  const changed=Object.keys(next).filter(key=>next[key]!==currentBuild[key]);
  return {
    build:next,
    changed,
    issues:check.issues,
    warnings:check.warnings,
    compatible:check.issues.length===0,
    sameCpuAsTest:testCpu?next.cpu===testCpu:null
  };
}

// Adapta el montaje actual del usuario a la CPU elegida, conservando GPU, caja,
// almacenamiento y fuente; cambia placa, RAM o disipador solo si el socket o la
// memoria lo exigen.
export function adaptCpuBuild(currentBuild,cpuId,{testGpuModel}={}){
  const socket=cpuSocket(cpuId), platform=platforms[socket];
  if(!socket||!platform||!currentBuild||typeof currentBuild!=='object')return null;
  const next={...currentBuild,cpu:cpuId};
  const caseSpec=parts.get(next.case)?.spec;
  const curBoard=parts.get(next.board);
  if(!curBoard||curBoard.spec.socket!==socket){
    const defaultBoard=parts.get(platform.board);
    const fitsCase=board=>!caseSpec?.forms?.length||caseSpec.forms.includes(board.spec.form);
    if(defaultBoard&&fitsCase(defaultBoard)){
      next.board=defaultBoard.id;
    }else{
      const curMem=parts.get(next.ram)?.spec?.memory;
      const candidates=realProducts.filter(p=>p.type==='board'&&!p.browseOnly&&p.spec.socket===socket&&fitsCase(p));
      const picked=candidates.find(b=>b.spec.memory===curMem)
        ??candidates.find(b=>b.spec.memory===parts.get(platform.ram)?.spec?.memory)
        ??candidates[0];
      if(picked)next.board=picked.id;
      else next.board=platform.board;
    }
  }
  const nextBoardSpec=parts.get(next.board)?.spec;
  const curRam=parts.get(next.ram);
  if(nextBoardSpec&&(!curRam||curRam.spec.memory!==nextBoardSpec.memory)){
    const defaultRam=parts.get(platform.ram);
    if(defaultRam&&defaultRam.spec.memory===nextBoardSpec.memory){
      next.ram=defaultRam.id;
    }else{
      next.ram=nextBoardSpec.memory==='DDR4'?'kingston-fury-32-3600':realStarter.ram;
    }
  }
  let check=realChecks(next);
  if(check.issues.some(isCoolerIssue)){
    for(const coolerId of ['noctua-nh-d15s','noctua-nh-u9s-chromax-black']){
      if(!parts.has(coolerId))continue;
      const attempt={...next,cooler:coolerId};
      const attemptCheck=realChecks(attempt);
      if(!attemptCheck.issues.some(isCoolerIssue)){
        next.cooler=coolerId;
        check=attemptCheck;
        break;
      }
    }
  }
  const changed=Object.keys(next).filter(key=>next[key]!==currentBuild[key]);
  const oldSocket=cpuSocket(currentBuild.cpu);
  const currentGpuModel=gpuModelForPart(next.gpu);
  return {
    build:next,
    changed,
    issues:check.issues,
    warnings:check.warnings,
    compatible:check.issues.length===0,
    platformChange:Boolean(oldSocket&&oldSocket!==socket),
    sameGpuAsTest:testGpuModel?currentGpuModel===testGpuModel:null
  };
}

// Etiqueta y descripción de la métrica de fluidez según la campaña, no el
// medio: ComputerBase identifica el percentil 1 en las gráficas, pero
// no se presupone que equivalga a 1% low de otro laboratorio. Sin campaña
// documentada no se afirma definición alguna.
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
  const vendor=/^RTX/.test(model??'')?'DLSS':/^GTX/.test(model??'')?'TSR':/^RX/.test(model??'')?'FSR':/^Arc/.test(model??'')?'XeSS':null;
  if(!vendor)return quality;
  // ComputerBase 2026 publica modo y versión por familia de GPU, no un
  // único FSR para todas las Radeon ni XeSS para todos los juegos de Arc.
  const explicit=/DLSS 4\.0 (?:Calidad|Nativo)(?:\/(?:FSR (?:4\.1|3\.1|2) (?:Calidad|Nativo)|XeSS (?:Ultra Calidad|Nativo)))+/g;
  quality=quality.replace(explicit,group=>{
    const options=group.split('/');
    const fsr=options.filter(option=>option.startsWith('FSR'));
    if(vendor==='FSR'&&fsr.length>1){
      return fsr.find(option=>option.startsWith(/^RX 9\d{3}\b/.test(model)?'FSR 4.1':'FSR 3.1'))??group;
    }
    return options.find(option=>option.startsWith(vendor))
      ??(vendor==='XeSS'?fsr.find(option=>option.startsWith('FSR 3.1'))??fsr[0]:undefined)??group;
  });
  return quality.replace(/(?:DLSS|FSR|XeSS|TSR)(?: [\d.]+)?(?:\/(?:DLSS|FSR|XeSS|TSR)(?: [\d.]+)?)+/g,group=>{
    const options=group.split('/');
    // DLSS requiere GeForce RTX; GTX no dispone de DLSS. En Arc sin XeSS/TSR documentados
    // solo queda FSR de los métodos del perfil.
    return options.find(option=>option.startsWith(vendor))
      ??options.find(option=>option.startsWith('TSR'))
      ??(['XeSS','TSR'].includes(vendor)?options.find(option=>option.startsWith('FSR')):undefined)??group;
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
    [prefix+'Ray Tracing (hardware)',profile?profileRtLabel(profile):null],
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
