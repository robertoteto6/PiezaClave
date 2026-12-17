import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root=path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const read=async file=>JSON.parse((await fs.readFile(path.join(root,file),'utf8')).replace(/^\uFEFF/,''));
const data=await read('benchmark-huawei-validado.json');
const names=['max-lod0','max-lod1','vista-lod0','vista-lod1'];
const intervals=['p95','p99'];
const r3=x=>x==null ? null : Math.round(x*1000)/1000;
const med=a=>[...a].sort((x,y)=>x-y)[Math.floor(a.length/2)] ?? null;
const aggregate=(rows,selector)=>med(rows.map(selector).filter(x=>typeof x==='number'));
const header=['caso','pasada','valida','fps_media','fps_mediana','fps_p1','intervalo_render_p95_ms',
  'intervalo_render_p99_ms','triangulos_mediana','draw_calls_mediana','raf_hz','renders_efectivos',
  'gpu_ms_mediana','muestras_gpu','heap_js_mib_inicio','heap_js_mib_fin','ram_sistema_mib_inicio',
  'ram_sistema_mib_fin','carga_estable_ms','long_tasks_carga','long_tasks_medicion',
  'bloqueo_carga_ms','bloqueo_medicion_ms','eventos_error','motivos'];
const csvVal=v=>v==null?'':'"'+String(v).replaceAll('"','""')+'"';
const csv=[header.join(',')];
for(const r of data.runs) {
  const m=r.metrics;
  csv.push([r.case,r.pass,r.valid,m?.fps.mean,m?.fps.median,m?.fps.p1,
    ...intervals.map(k=>m?.effectiveIntervalsMs[k]),m?.triangles.median,m?.drawCalls.median,
    m?.raf.hz,m?.drawnFrames,m?.gpu?.gpuMs.median,m?.gpu?.gpuMs.n,r.loadMemory?.heapMiB,
    r.endMemory?.heapMiB,r.loadMemory?.systemUsedMiB,r.endMemory?.systemUsedMiB,r.timing?.loadReadyMs,
    r.loadLongTasks?.count,r.measureLongTasks?.count,r.loadLongTasks?.blockingOver50Ms,
    r.measureLongTasks?.blockingOver50Ms,m ? r.faults.length+m.glErrors.length : null,r.reasons.join(' | ')]
    .map(csvVal).join(','));
}
await fs.writeFile(path.join(root,'comparativa-lod-validada.csv'),'\uFEFF'+csv.join('\r\n')+'\r\n');
const summary=names.map(name=>{
  const rows=data.runs.filter(r=>r.case===name && r.valid);
  const met=pick=>aggregate(rows,r=>pick(r.metrics));
  return {name,valid:rows.length,fpsMean:met(m=>m.fps.mean),fpsMedian:met(m=>m.fps.median),
    fpsP1:met(m=>m.fps.p1),worstP1:rows.length?Math.min(...rows.map(r=>r.metrics.fps.p1)):null,
    p95:met(m=>m.effectiveIntervalsMs.p95),p99:met(m=>m.effectiveIntervalsMs.p99),
    triangles:met(m=>m.triangles.median),drawCalls:met(m=>m.drawCalls.median),
    gpuMs:met(m=>m.gpu?.gpuMs.median),loadMs:aggregate(rows,r=>r.timing.loadReadyMs),
    measureBlockMs:aggregate(rows,r=>r.measureLongTasks?.blockingOver50Ms),
    passes:rows.map(r=>({pass:r.pass,fps:r.metrics.fps,gpu:r.metrics.gpu?.gpuMs.median,
      cpu:r.metrics.renderCpuMs.median,longtask:r.measureLongTasks?.count})),
    thresholds:rows.length===3&&rows.every(r=>r.metrics.fps.median>=55&&r.metrics.fps.p1>=40)};
});
const thermal={};
for(const item of summary){
  const one=item.passes.find(p=>p.pass===1),three=item.passes.find(p=>p.pass===3);
  if(one&&three) thermal[item.name]={meanFpsPct:r3(100*(three.fps.mean/one.fps.mean-1)),
    p1FpsPct:r3(100*(three.fps.p1/one.fps.p1-1)),
    gpuMsPct:one.gpu&&three.gpu?r3(100*(three.gpu/one.gpu-1)):null};
}
const checks={
  runEnded:!!data.endTime && !data.fatal,
  expectedGrid:names.every(name=>[1,2,3].every(p=>data.runs.filter(r=>r.case===name&&r.pass===p).length===1))&&data.runs.length===12,
  positiveAndPaused:!!(data.controls?.drawing.renders>0 && data.controls?.paused.renders===0 && data.controls?.paused.raf>0),
  incompleteRejected:!!data.controls?.incomplete.includes('missing-geometry:gpu'),
  wrongRejected:!!data.controls?.wrong.includes('wrong-part:case'),
  validEvidence:data.runs.filter(r=>r.valid).every(r=>r.metrics.records.length===r.metrics.drawnFrames &&
    r.metrics.elapsedMs>=20000 && r.metrics.checks.every(c=>c.visible&&c.active) &&
    r.metrics.drawnFrames===r.metrics.rendererInvocations && r.metrics.glErrors.length===0 &&
    r.faults.length===0 && r.movement.movingIntervals>=.9*r.movement.intervals),
  captures:[],
};
for(const name of names) {
  const recorded=data.runs.find(r=>r.case===name&&r.capture)?.capture;
  if(!recorded) continue;
  const png=await fs.readFile(path.join(root,'capturas',recorded.file));
  if(png.subarray(0,8).toString('hex')==='89504e470d0a1a0a' &&
    png.readUInt32BE(16)===1200 && png.readUInt32BE(20)===720 &&
    recorded.parts.case==='ejemplo-caja-'+name.split('-')[0]+'-glb') checks.captures.push(name);
}
const output={checks,summary,thermal,overhead:data.overhead};
await fs.writeFile(path.join(root,'logs','validacion-y-resumen.json'),JSON.stringify(output,null,2));
console.log(JSON.stringify(output,null,2));

