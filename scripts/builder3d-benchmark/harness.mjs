const frame = document.querySelector('#scene');
const button = document.querySelector('#run');
const status = document.querySelector('#status');
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const expected = {
  cpu:'ejemplo-cpu', ssd:'ejemplo-ssd-2280-glb', fans:'ventiladores-rgb',
  board:'ejemplo-placa-atx-glb', gpu:'ejemplo-gpu-330-glb',
  ram:'ejemplo-ram-4-glb', psu:'ejemplo-fuente-150-glb', cooler:'ejemplo-aio360-glb',
};
const cases = ['max','vista'].flatMap(chassis => [0,1].map(lod => ({
  chassis, lod, name:chassis + '-lod' + lod,
  quality: lod === 0 ? 'ultra' : 'media',
  selection:{...expected,case:'ejemplo-caja-' + chassis + '-glb'},
})));
const round = value => Math.round(value * 1000) / 1000;
const mib = bytes => bytes == null ? null : round(bytes / 1048576);
const take = (a,p) => a.length ? a[Math.max(0,Math.ceil(a.length*p)-1)] : null;
const stats = values => {
  const a = [...values].sort((x,y) => x-y);
  return {n:a.length, min:a[0] ?? null, mean:a.length ? round(a.reduce((x,y) => x+y,0)/a.length) : null,
    p1:take(a,.01),median:take(a,.5),p95:take(a,.95),p99:take(a,.99),max:a.at(-1) ?? null};
};
const say = message => { status.textContent = message; };
const post = async (endpoint, data) => {
  const response = await fetch('/save/' + endpoint,{method:'POST',
    body:data instanceof Blob ? data : JSON.stringify(data)});
  if (!response.ok) throw Error(await response.text());
};
const log = (event,data={}) => post('log',{time:new Date().toISOString(),event,...data});
const memory = async win => {
  const system = await (await fetch('/system')).json();
  return {heapMiB:mib(win.performance.memory?.usedJSHeapSize),
    systemUsedMiB:mib(system.totalRamBytes-system.freeRamBytes),
    systemTotalMiB:mib(system.totalRamBytes)};
};
const check = (condition,message) => {if (!condition) throw Error(message);};
function geometry(viewer) {
  return Object.fromEntries([...viewer._internals.parts].map(([type,group]) => {
    let meshes=0, triangles=0;
    group.traverse(object => {
      if (!object.isMesh || !object.geometry?.attributes.position) return;
      const g = object.geometry;
      meshes++;
      triangles += Math.floor((g.index?.count ?? g.attributes.position.count)/3) *
        (object.isInstancedMesh ? object.count : 1);
    });
    return [type,{meshes,triangles}];
  }));
}
function validate(spec,state,real,stable,ready) {
  const reasons = [];
  if (!ready || !stable || state.glbPending.length || state.entering || state.leaving) reasons.push('loading-or-unstable');
  if (state.effectiveQuality !== spec.quality || state.lod !== spec.lod) reasons.push('wrong-quality-or-lod');
  if (!state.prefs.glass || state.prefs.rgb || state.prefs.cableMode !== 'premium' ||
      state.prefs.backdrop !== 'estudio' || state.prefs.lighting !== 'neutra' ||
      state.exploded || state.prefs.cinematic) reasons.push('wrong-preferences');
  const assetKey = asset => [asset.assetId, asset.lod, asset.sha256].join(':');
  for (const [type,id] of Object.entries(spec.selection)) {
    if (type !== 'fans' && state.diagnostic.parts[type] !== id) reasons.push('wrong-part:' + type);
    if (type === 'fans') continue;
    const c = state.components[type];
    const wanted = c?.requestedAssets ?? [];
    if (!real[type]?.triangles) reasons.push('missing-geometry:' + type);
    if (wanted.length && (c.rendered !== 'glb' ||
        JSON.stringify(c.assets.map(assetKey).sort()) !== JSON.stringify(wanted.map(assetKey).sort())))
      reasons.push('missing-or-wrong-assets:' + type);
    if (['gpu','case'].includes(type) && c?.lod !== spec.lod) reasons.push('wrong-primary-lod:' + type);
  }
  if (!state.fans.length || state.fans.some(fan => fan.state === 'procedural-fallback')) reasons.push('missing-or-fallback-fans');
  return reasons;
}
function stableSignature(state,real) {
  return JSON.stringify({pending:state.glbPending,parts:state.diagnostic.parts,
    assets:Object.values(state.components).map(c=>c.assets.map(a=>a.assetId)),
    fans:state.fans.map(f=>[f.owner,f.placementId,f.assetId]),real,
    routes:state.wiring.routes,rebuilds:state.diagnostic.wiring.rebuilds});
}
function environment(win,viewer) {
  const canvas = viewer._internals.renderer.domElement;
  const r = canvas.getBoundingClientRect();
  const ir = frame.getBoundingClientRect();
  const active = !document.hidden && document.hasFocus() && !win.document.hidden;
  const visible = r.width>1 && r.height>1 && r.left>=-1 && r.top>=-1 &&
    r.right<=win.innerWidth+1 && r.bottom<=win.innerHeight+1 &&
    ir.left>=-1 && ir.top>=-1 && ir.right<=innerWidth+1 && ir.bottom<=innerHeight+1;
  return {active,visible,canvas:[canvas.width,canvas.height],
    css:[r.width,r.height], viewport:[innerWidth,innerHeight], dpr:win.devicePixelRatio};
}
function rendererName(gl) {
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
}
async function load(spec,{input=spec,timeoutMs=45000}={}) {
  const build = {v:1,selection:input.selection,prefs:{quality:input.quality,
    glass:true,rgb:false,cableMode:'premium',lighting:'neutra',backdrop:'estudio'},
    template:'personalizado'};
  const t = performance.now();
  const uid = crypto.randomUUID();
  await new Promise((resolve,reject) => {
    const timeout=setTimeout(()=>reject(Error('iframe navigation timeout')),20000);
    frame.addEventListener('load',()=>{clearTimeout(timeout);resolve();},{once:true});
    frame.src='/builder3d/?audit-id='+uid+'&build='+encodeURIComponent(btoa(JSON.stringify(build)).replace(/=+$/,''));
  });
  const win=frame.contentWindow;
  let viewer, state, real, signature, unchangedSince, reasons;
  let cpuFirstGeometryMs=null, settledMs=null;
  while (performance.now()-t<timeoutMs) {
    viewer=win.__builder3d;
    if (viewer && win.abs008Early) {
      state=viewer.getState();
      if(cpuFirstGeometryMs===null && state.triangles>0) cpuFirstGeometryMs=round(performance.now()-t);
      real=geometry(viewer);
      const current=stableSignature(state,real);
      if(signature!==current){signature=current;unchangedSince=performance.now();}
      const selection=win.__studio?.store.get().selection ?? {};
      const identity=Object.entries(spec.selection).every(([type,id])=>selection[type]===id);
      reasons=validate(spec,state,real,performance.now()-unchangedSince>=1400,identity);
      if (!reasons.length && !state.lost && !state.contextLost && !state.softwareGL) {
        settledMs=round(performance.now()-t); break;
      }
    }
    await sleep(250);
  }
  check(settledMs!==null,'Escena no válida: ' + JSON.stringify({reasons,pending:state?.glbPending,
    parts:state?.diagnostic.parts, components:Object.fromEntries(Object.entries(state?.components ?? {}).map(
      ([k,v])=>[k,{lod:v.lod,rendered:v.rendered,state:v.state}])), fans:state?.fans, faults:win.abs008Early?.faults}));
  const renderer=viewer._internals.renderer;
  const gl=renderer.getContext();
  const gpu=rendererName(gl);
  check(/Intel.*Iris.*Xe/i.test(gpu) && !/SwiftShader/i.test(gpu),'GPU inesperada: '+gpu);
  return {win,viewer,renderer,gl,gpu,state,real,settledMs,cpuFirstGeometryMs,signature};
}
function gpuTimer(gl) {
  const ext=gl.getExtension('EXT_disjoint_timer_query_webgl2');
  const values=[]; let pending=null, invalid=0, started=0;
  return {
    begin() {
      if (!ext || pending || gl.getQuery(ext.TIME_ELAPSED_EXT,gl.CURRENT_QUERY)) return false;
      pending=gl.createQuery();
      if (!pending) return false;
      gl.beginQuery(ext.TIME_ELAPSED_EXT,pending); started++; return true;
    },
    end() {gl.endQuery(ext.TIME_ELAPSED_EXT);},
    poll() {
      if (!pending || !gl.getQueryParameter(pending,gl.QUERY_RESULT_AVAILABLE)) return;
      if (gl.getParameter(ext.GPU_DISJOINT_EXT)) invalid++;
      else values.push(round(gl.getQueryParameter(pending,gl.QUERY_RESULT)/1e6));
      gl.deleteQuery(pending); pending=null;
    },
    result() {
      this.poll();
      const incomplete=Boolean(pending);
      if(pending) gl.deleteQuery(pending);
      return {supported:!!ext, started, invalid, incomplete, gpuMs:stats(values), samplesMs:values};
    }
  };
}
async function windowMeasure(ctx,ms,{instrument=true,gpuQueries=false}={}) {
  const {win,renderer,viewer,gl}=ctx;
  const realRender=renderer.render;
  const camera=viewer._internals.camera;
  const timer=gpuQueries ? gpuTimer(gl) : null;
  const samples=[], rafTimes=[], checks=[], glErrors=[], overhead=[];
  const base=renderer.info.render.frame;
  const clock=win.performance;
  let rafId, active=true, frames=0, lostFocus=false;
  const mark = () => {if(!document.hasFocus()||document.hidden) lostFocus=true;};
  window.addEventListener('blur',mark);
  document.addEventListener('visibilitychange',mark);
  const started=clock.now();
  const test = () => {
    const env=environment(win,viewer);
    checks.push({ms:round(clock.now()-started),...env,position:camera.position.toArray()});
    const code=gl.getError();
    if(code!==gl.NO_ERROR) glErrors.push({code,ms:round(clock.now()-started)});
  };
  if(instrument) renderer.render=function (...args) {
    const now=clock.now();
    const probe=timer && frames%120===15;
    if(probe) timer.poll();
    const query=probe && timer.begin();
    const cpuStart=clock.now();
    try {return Reflect.apply(realRender,this,args);}
    finally {
      const after=clock.now();
      if(query) timer.end();
      const info=this.info.render;
      if(info.calls>0 && info.triangles>0) {
        samples.push([now,after-cpuStart,info.calls,info.triangles]);
        if(frames%120===0) overhead.push((cpuStart-now)+(clock.now()-after));
      }
      frames++;
    }
  };
  const loop=t=>{if(active){rafTimes.push(t);rafId=win.requestAnimationFrame(loop);}};
  try {
    test(); rafId=win.requestAnimationFrame(loop);
    const interval=setInterval(test,750);
    try {await sleep(ms);} finally {clearInterval(interval);}
    test();
  } finally {
    active=false;win.cancelAnimationFrame(rafId);renderer.render=realRender;
    window.removeEventListener('blur',mark);
    document.removeEventListener('visibilitychange',mark);
  }
  const elapsed=clock.now()-started;
  const draws=renderer.info.render.frame-base;
  const intervals = samples.slice(1).map((s,i)=>round(s[0]-samples[i][0]));
  const validIntervals=intervals.filter(x=>x>0);
  return {elapsedMs:round(elapsed),rendererInvocations:draws,drawnFrames:instrument ? samples.length : null,
    fps:instrument ? {mean:round(samples.length*1000/elapsed),
      median:stats(validIntervals.map(x=>round(1000/x))).median,
      p1:stats(validIntervals.map(x=>round(1000/x))).p1} : null,
    effectiveIntervalsMs:stats(validIntervals),raf:{count:rafTimes.length,hz:round(rafTimes.length*1000/elapsed)},
    triangles:stats(samples.map(s=>s[3])),drawCalls:stats(samples.map(s=>s[2])),
    renderCpuMs:stats(samples.map(s=>round(s[1]))),overheadProbeMs:stats(overhead.map(round)),
    gpu:timer?.result() ?? null,checks,glErrors,lostFocus,
    records:samples.map(s=>[round(s[0]-started),round(s[1]),s[2],s[3]]), startedMs:started};
}


function taskSummary(entries,start,end) {
  const relevant=entries.filter(e=>e.start>=start && e.start<end);
  return {count:relevant.length,maxMs:relevant.length ? round(Math.max(...relevant.map(e=>e.duration))) : null,
    blockingOver50Ms:round(relevant.reduce((s,e)=>s+Math.max(0,e.duration-50),0)),entries:relevant};
}
async function setOrbit(viewer) {
  viewer.setView('perspective');
  viewer.setAutoRotate(true);
  await sleep(5000);
}
function moving(checks) {
  const shifts=checks.slice(1).map((s,i)=>Math.hypot(...s.position.map((x,j)=>x-checks[i].position[j])));
  return {total:round(shifts.reduce((x,y)=>x+y,0)),max:round(Math.max(0,...shifts)),
    movingIntervals:shifts.filter(x=>x>.001).length,intervals:shifts.length};
}
async function capture(ctx,spec) {
  const {win,viewer,renderer}=ctx;
  viewer.setAutoRotate(false);
  viewer.select(null);
  viewer.setView('perspective');
  await sleep(1100);
  const scene=viewer.getState();
  const reasons=validate(spec,scene,geometry(viewer),true,true);
  check(!reasons.length,'Captura rechazada: ' + reasons.join(', '));
  renderer.render(viewer._internals.scene,viewer._internals.camera);
  const source=renderer.domElement;
  const output=win.document.createElement('canvas');
  // Normalize both exports without changing the viewer or its render buffer.
  output.width=1200; output.height=720;
  const draw=output.getContext('2d');
  draw.fillStyle='#10151c'; draw.fillRect(0,0,1200,720);
  const ratio=Math.min(1200/source.width,720/source.height);
  const width=source.width*ratio, height=source.height*ratio;
  draw.drawImage(source,(1200-width)/2,(720-height)/2,width,height);
  const blob=await new Promise(resolve=>output.toBlob(resolve,'image/png'));
  await post(spec.name+'.png',blob);
  return {file:spec.name+'.png',resolution:[1200,720],renderBuffer:scene.diagnostic.canvas,
    camera:scene.camera,lighting:scene.prefs.lighting,background:scene.prefs.backdrop,
    parts:scene.diagnostic.parts,renderedAssets:Object.fromEntries(Object.entries(scene.components)
      .map(([type,c])=>[type,c.assets.map(a=>[a.assetId,a.lod])]))};
}
async function runCase(spec,pass,makeCapture) {
  const ctx=await load(spec), {win,viewer,gl}=ctx;
  const early=win.abs008Early;
  const ex=early.faults;
  const loadGlError=gl.getError();
  if(loadGlError!==gl.NO_ERROR) ex.push({kind:'gl-getError-after-load',code:loadGlError});
  const readyState=environment(win,viewer);
  const before=await memory(win);
  const warmStart=win.performance.now();
  await setOrbit(viewer);
  const warmEnd=win.performance.now();
  say('Pasada ' + pass + ' · ' + spec.name + ' · medición 20 s');
  await log('measure-start',{pass,case:spec.name,readyState,loadedMs:ctx.settledMs});
  const m=await windowMeasure(ctx,20000,{gpuQueries:true});
  const after=await memory(win);
  const endState=viewer.getState(), endGeometry=geometry(viewer);
  const movement=moving(m.checks);
  const reasons=validate(spec,endState,endGeometry,
    stableSignature(endState,endGeometry)===ctx.signature,true);
  if (!m.checks.every(c=>c.visible&&c.active) || m.lostFocus || !endState.visible) reasons.push('hidden-or-unfocused');
  if (new Set(m.checks.map(c=>c.canvas.join('x'))).size !== 1) reasons.push('changed-canvas-size');
  if (movement.total<.1 || movement.movingIntervals<movement.intervals*.90) reasons.push('insufficient-orbit');
  if (m.elapsedMs<20000 || m.drawnFrames!==m.rendererInvocations || !m.drawnFrames) reasons.push('frame-counter-or-window');
  early.flush?.();
  let shot=null;
  if (makeCapture && !reasons.length) {
    try {shot=await capture(ctx,spec);}
    catch(error) {await log('capture-error',{pass,case:spec.name,message:error.message});}
  } else viewer.setAutoRotate(false);
  if(ex.length || m.glErrors.length || endState.contextLost || endState.lost) reasons.push('graphics-or-js-errors');
  return {pass,case:spec.name,spec,valid:!reasons.length,reasons,gpuRenderer:ctx.gpu,
    timing:{loadReadyMs:ctx.settledMs,firstGeometryPollMs:ctx.cpuFirstGeometryMs,
      firstViewerRenderMs:ctx.state.diagnostic.firstRenderMs,
      lastSubstitutionDurationMs:ctx.state.diagnostic.lastSubstitutionMs},
    metrics:m,movement,loadMemory:before,endMemory:after,geometry:endGeometry,
    faults:ex,loadLongTasks:early.flush ? taskSummary(early.tasks,0,warmStart) : null,
    warmLongTasks:early.flush ? taskSummary(early.tasks,warmStart,warmEnd) : null,
    measureLongTasks:early.flush ? taskSummary(early.tasks,m.startedMs,m.startedMs+m.elapsedMs) : null,
    state:{parts:endState.diagnostic.parts,lod:endState.lod,quality:endState.effectiveQuality,
      components:endState.components,fans:endState.fans,resources:endState.memory,glbCache:endState.glbCache,
      wiring:{routes:endState.wiring.routes,omitted:endState.wiring.omitted}},
    capture:shot};
}
async function controls() {
  const spec=cases[0], ctx=await load(spec);
  const invalidScene={...ctx.state,glbPending:['gpu']};
  const missingGeometry={...ctx.real,gpu:{meshes:0,triangles:0}};
  const incomplete=validate(spec,invalidScene,missingGeometry,false,true);
  const wrong=validate(cases[3],ctx.state,ctx.real,true,true);
  check(incomplete.includes('loading-or-unstable')&&incomplete.includes('missing-geometry:gpu'),'control incomplete');
  check(wrong.includes('wrong-part:case')&&wrong.includes('wrong-quality-or-lod'),'control wrong');
  await setOrbit(ctx.viewer);
  const drawing=await windowMeasure(ctx,1450);
  frame.style.transform='translateX(200vw)';
  await sleep(500);
  let paused;
  try {paused=await windowMeasure(ctx,1450);}
  finally {frame.style.transform='';}
  check(drawing.drawnFrames>0 && paused.drawnFrames===0 && paused.raf.count>0,
    'control stop: active=' + drawing.drawnFrames + ' stopped=' + paused.drawnFrames + ' RAF=' + paused.raf.count);
  return {incomplete,wrong,
    drawing:{renders:drawing.drawnFrames,raf:drawing.raf.count,duration:drawing.elapsedMs},
    paused:{renders:paused.drawnFrames,raf:paused.raf.count,duration:paused.elapsedMs}};
}
async function overheadTest() {
  const ctx=await load(cases[0]);
  await setOrbit(ctx.viewer);
  const runs=[];
  for(const on of [false,true,true,false]){
    const m=await windowMeasure(ctx,4000,{instrument:on,gpuQueries:on});
    runs.push({instrumentAndGpuQueries:on,elapsedMs:m.elapsedMs,
      submittedHz:round(m.rendererInvocations*1000/m.elapsedMs),
      browserRafHz:m.raf.hz,checksValid:m.checks.every(c=>c.visible&&c.active)&&!m.lostFocus,
      overheadProbeMs:m.overheadProbeMs,gpuSamples:m.gpu?.gpuMs.n ?? 0});
  }
  ctx.viewer.setAutoRotate(false);
  return runs;
}
async function negativeBrowserTests() {
  const casesToReject=[
    {label:'incomplete', expected:cases[0],
      input:{...cases[0],selection:{...cases[0].selection,gpu:'-'}}, evidence:'wrong-part:gpu'},
    {label:'wrong-config', expected:cases[0], input:cases[3], evidence:'wrong-part:case'},
  ];
  const results=[];
  for(const item of casesToReject){
    say('Control negativo real · '+item.label);
    let rejected;
    try {await load(item.expected,{input:item.input,timeoutMs:6500});}
    catch(error) {rejected=error.message;}
    const state=frame.contentWindow.__builder3d?.getState();
    const result={label:item.label,expected:item.expected.name,actualParts:state?.diagnostic.parts,
      actualLod:state?.lod,actualQuality:state?.effectiveQuality,rejected:!!rejected?.includes(item.evidence),
      validationReasons:rejected?.split(',"pending"')[0] ?? null,measurements:0};
    results.push(result);
    await log('negative-browser-control',result);
  }
  say('Controles negativos terminados · '+results.filter(x=>x.rejected).length+'/'+results.length);
}
const schedule=[[0,1,2,3],[2,3,0,1],[1,0,3,2]];
// NS023: resolución/fullscreen configurables; el JSON registra el
// modo. FPS = renders efectivos enviados, RAF aparte, presentación
// física no observada (ver INFORME-ABS008).
const resSel=document.querySelector('#res');
resSel?.addEventListener('change',()=>{const f=document.querySelector('#scene');
  if(resSel.value==='full'){f.style.width='100%';f.style.height='100%';}
  else{const[w,hh]=resSel.value.split('x');f.style.width=w+'px';f.style.height=hh+'px';}});
document.querySelector('#fs')?.addEventListener('click',()=>
  document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.());
const proofsOnly=new URL(location.href).searchParams.has('controles');
if(proofsOnly) button.textContent='Probar escenas inválidas reales';
button.addEventListener('click',async ()=>{
  button.disabled=true;
  if(proofsOnly) return negativeBrowserTests();
  const result={method:'completed renderer.render with positive draws and triangles (submission proxy, not guaranteed display presentation)',
    framesRecordSchema:['msSinceStart','cpuRenderMs','drawCalls','triangles'],
    startTime:new Date().toISOString(),userAgent:navigator.userAgent,
    testInputs:cases,display:{resolutionPreset:resSel?.value??'full',fullscreen:Boolean(document.fullscreenElement),note:'renders efectivos != RAF != frames presentados'},schedule:schedule.map(row=>row.map(i=>cases[i].name)),
    controls:null, runs:[],overhead:null,fatal:null};
  try {
    await log('start',{viewport:[innerWidth,innerHeight],dpr:devicePixelRatio});
    say('Validando los controles de render, escena y configuración');
    result.controls=await controls();
    await log('controls',result.controls);
    for(const [index,row] of schedule.entries()) {
      for(const i of row) {
        const spec=cases[i], pass=index+1;
        say('Pasada '+pass+' · '+spec.name+' · cargando y calentando');
        try {result.runs.push(await runCase(spec,pass,!result.runs.some(r=>r.case===spec.name && r.capture)));}
        catch(error) {result.runs.push({pass,case:spec.name,valid:false,reasons:[String(error.message)]});}
        const r=result.runs.at(-1);
        await log('case-complete',{pass,case:spec.name,valid:r.valid,reasons:r.reasons,fps:r.metrics?.fps});
        await post('results',result);
      }
    }
    say('Comprobación de sobrecarga A/B');
    result.overhead=await overheadTest();
  } catch(error) {
    result.fatal=String(error.stack ?? error);
    await log('fatal',{error:result.fatal});
  } finally {
    result.endTime=new Date().toISOString();
    await post('results',result);
    await log('end',{valid:result.runs.filter(r=>r.valid).length,total:result.runs.length});
    say('Terminado · '+result.runs.filter(r=>r.valid).length+'/'+result.runs.length+' casos válidos' +
      (result.fatal?' · '+result.fatal.split('\n')[0]:''));
  }
});





