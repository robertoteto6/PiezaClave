import {benchmarkCsv,makeBuild,cpuSocket} from './gaming.js?v=3.49';
import {cpuCatalog} from './cpu-gaming-data.js?v=3.49';

export * from './cpu-gaming-data.js?v=3.49';

export function cpuComparison(game,quality,resolution,gpu,base,selected,series=0){
  const valid=(n,list)=>Number.isInteger(n)&&n>=0&&n<list.length;
  if(!valid(game,cpuCatalog)||!valid(series,cpuCatalog[game].tests))return null;
  const test=cpuCatalog[game].tests[series];
  if(!valid(quality,test.quality)||!valid(resolution,test.resolutions)||!valid(gpu,test.graphics)||
    !valid(base,test.processors)||!valid(selected,test.processors))return null;
  const sample=(g,r,c)=>test.rows[quality*test.resolutions.length+r][g*test.processors.length+c];
  const matrix=test.graphics.map((card,g)=>test.resolutions.map((size,r)=>{
    const [average,low]=sample(g,r,selected);
    const [baseAverage,baseLow]=sample(g,r,base);
    return {card,size,average,low,baseAverage,baseLow,
      averagePct:100*(average-baseAverage)/baseAverage,lowPct:100*(low-baseLow)/baseLow};
  }));
  const scores=test.processors.map((id,i)=>{
    const [average,low]=sample(gpu,resolution,i);
    return {id,average,low,socket:cpuSocket(id),label:test.processorLabels?.[i]};
  });
  const from=scores[base],to=scores[selected];
  const proposal=makeBuild(to.id,test.graphics[gpu]);
  return {scores,from,to,matrix,averageDelta:+(to.average-from.average).toFixed(1),lowDelta:+(to.low-from.low).toFixed(1),
    platformChange:from.socket!==to.socket,build:proposal?.build??null};
}

export function cpuCsv(game,test,quality,matrix,reference,selected){
  const lowLabel=test.lowLabel??'1% low';
  const lines=[['Juego','Prueba','Calidad','GPU','Resolución','CPU de referencia','Media de referencia',lowLabel+' de referencia',
    'CPU seleccionada','Media',lowLabel,'Diferencia media (%)','Diferencia '+lowLabel+' (%)','Equipo','Fecha y medio','Fuente']];
  for(const row of matrix.flat()){
    lines.push([game.name,test.label,quality,row.card,row.size,reference,row.baseAverage,row.baseLow,
      selected,row.average,row.low,row.averagePct.toFixed(2),row.lowPct.toFixed(2),test.setup,test.credit,test.source]);
  }
  return benchmarkCsv(lines);
}

// Lectura objetiva de la matriz CPU×GPU: resume la diferencia medida en la
// casilla activa y, si el resto de la matriz muestra un salto mayor, lo señala
// sin inferir causas ni promediar escenarios.
export function cpuScalingSummary(matrix,gpuIndex,resIndex,fromName,toName,lowLabel='1% low'){
  const current=matrix?.[gpuIndex]?.[resIndex];
  if(!current)return null;
  const fmt=n=>(n>0?'+':'')+n.toFixed(1).replace('.',',')+' %';
  const all=matrix.flat();
  const peak=all.reduce((best,cell)=>Math.abs(cell.averagePct)>Math.abs(best.averagePct)?cell:best,current);
  const absAvg=Math.abs(current.averagePct);
  const peakNote=peak!==current&&Math.abs(peak.averagePct)>=absAvg+5
    ?' En la misma prueba, la mayor diferencia está en '+peak.size+' con '+peak.card+' ('+fmt(peak.averagePct)+').'
    :'';
  if(absAvg<2&&Math.abs(current.lowPct)<2){
    return {
      tier:'minimal',
      text:'Con '+current.card+' a '+current.size+', la diferencia medida entre '+toName+' y '+fromName+' es mínima ('+fmt(current.averagePct)+' en media, '+fmt(current.lowPct)+' en '+lowLabel+').'+peakNote
    };
  }
  if(current.averagePct>=10){
    return {
      tier:'strong',
      text:'Con '+current.card+' a '+current.size+', '+toName+' aporta una ganancia clara frente a '+fromName+' ('+fmt(current.averagePct)+' en media y '+fmt(current.lowPct)+' en '+lowLabel+').'+peakNote
    };
  }
  if(current.averagePct<=-10){
    return {
      tier:'drop',
      text:'Con '+current.card+' a '+current.size+', '+toName+' rinde claramente por debajo de '+fromName+' ('+fmt(current.averagePct)+' en media y '+fmt(current.lowPct)+' en '+lowLabel+').'+peakNote
    };
  }
  return {
    tier:'moderate',
    text:'Con '+current.card+' a '+current.size+', la diferencia medida entre '+toName+' y '+fromName+' es moderada ('+fmt(current.averagePct)+' en media y '+fmt(current.lowPct)+' en '+lowLabel+').'+peakNote
  };
}
