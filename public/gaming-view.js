// Vista interactiva diferida para «Generar PC por juego y FPS» (GPU y CPU).
// Se importa bajo demanda al abrir el panel para no engordar el grafo inicial.
const slotShort={cpu:'CPU',gpu:'GPU',ssd:'Disco',board:'Placa',ram:'RAM',psu:'Fuente',case:'Caja',cooler:'Refrigeración'};

export function createGamingView({
  realById,categories,getChosen,setSelection,partName,node,extLink,eur,
  downloadLocalFile,onGamingApplied,onBenchmarkCsvExported,$,$$,getGamingMod,getCpuGamingMod
}){
  const gameTitle=$('#game-title'), gameProfile=$('#game-profile'), gameTarget=$('#game-target');
  const gameMetric=$('#game-metric'), gameApply=$('#game-apply'), gameUndo=$('#game-undo');
  const gameStatus=$('#game-status'), gameGpu=$('#game-gpu'), gameGpuHint=$('#game-gpu-hint');
  const gameSearch=$('#game-search'), gameRecent=$('#game-recent'), gameFiltersClear=$('#game-filters-clear');
  const gameFilterCount=$('#game-filter-count');
  const buildNewBtn=$('#game-build-new'), buildAdaptBtn=$('#game-build-adapt'), buildSummary=$('#game-build-summary');
  const barsSection=$('#game-bars-section'), barsHead=$('#game-bars-head'), barsList=$('#game-bars');
  const extraSelects=[$('#game-extra-1'),$('#game-extra-2')];
  const limitInput=$('#game-limit'), costs=$('#game-costs'), quotes=new Map();

  const cpuGame=$('#cpu-game'), cpuSeries=$('#cpu-series'), cpuQuality=$('#cpu-quality');
  const cpuGpu=$('#cpu-gpu'), cpuResolution=$('#cpu-resolution'), cpuBase=$('#cpu-base'), cpuSelected=$('#cpu-selected');
  const cpuNumber=new Intl.NumberFormat('es-ES',{maximumFractionDigits:1});
  const fps=value=>value.toFixed(1).replace('.',',');

  let gamingBuild=null, gamingCompatible=false, gamingChangedCount=0, beforeGaming=null;
  let proposalMode='new';
  let filters={query:'',resolution:'',rayTracing:'all',recentOnly:false};
  let filteredGames=[], companions=[], comparisonModel='';
  let gpuInit=false, cpuInit=false, previousBase=0, previousSelection=0;
  let lastViewMode='gpu';

  const cpuName=id=>realById.get(id)?.model??id;
  const activeFilterCount=()=>Number(Boolean(filters.query.trim()))+Number(Boolean(filters.resolution))+
    Number(filters.rayTracing!=='all')+Number(filters.recentOnly);

  function currentGameIndex(){
    const raw=gameTitle.value;
    return raw===''?-1:Number(raw);
  }
  function currentProfileIndex(){
    const raw=gameProfile.value;
    return raw===''?-1:Number(raw);
  }
  function choices(select,labels,index=0){
    select.replaceChildren(...labels.map(label=>node('option',label)));
    select.selectedIndex=index;
  }

  function syncGameButton(){
    const chosen=getChosen();
    const same=Boolean(gamingBuild&&Object.keys(categories).every(type=>chosen[type]===gamingBuild[type]));
    gameApply.disabled=!gamingBuild||!gamingCompatible||same;
    if(same){
      gameApply.textContent=proposalMode==='adapt'?'Montaje en uso':'Montaje en uso';
    }else if(!gamingCompatible&&gamingBuild){
      gameApply.textContent='No compatible con tu montaje';
    }else if(proposalMode==='adapt'&&gamingChangedCount>0){
      gameApply.textContent=gamingChangedCount===1?'Aplicar cambio (1 pieza)':'Aplicar cambios ('+gamingChangedCount+' piezas)';
    }else{
      gameApply.textContent='Aplicar las 8 piezas';
    }
  }

  function renderProposal({newBuild,newNotes,adapted,testDisclaimer}){
    const chosen=getChosen();
    const isAdapt=proposalMode==='adapt';
    const active=isAdapt?adapted:{
      build:newBuild,
      changed:newBuild?Object.keys(categories).filter(type=>newBuild[type]!==chosen[type]):[],
      issues:[],
      warnings:[],
      compatible:Boolean(newBuild)
    };
    const build=active?.build??null;
    gamingBuild=build;
    gamingCompatible=Boolean(active?.compatible);
    gamingChangedCount=active?.changed?.length??0;
    syncGameButton();
    gameStatus.textContent='';
    const partsEl=$('#game-parts');
    partsEl.replaceChildren();
    if(!build){
      buildSummary.textContent='';
      $('#game-notes').textContent='Sin montaje compatible para esta combinación.';
      return;
    }
    const changedSet=new Set(active.changed??[]);
    for(const [type,title] of Object.entries(categories)){
      const label=slotShort[type]??title;
      const dt=node('dt',label);
      const dd=node('dd',partName(realById.get(build[type])));
      if(changedSet.has(type)){
        dd.className='game-part-changed';
        dd.append(' ',node('span','Cambia','game-part-tag'));
      }else if(isAdapt){
        dd.className='game-part-kept';
      }
      partsEl.append(dt,dd);
    }
    if(isAdapt){
      if(!active.compatible){
        buildSummary.textContent='No se puede adaptar directamente tu montaje actual: '+active.issues.join(' ')+' Cambia la pieza en conflicto o usa «Montaje nuevo».';
        buildSummary.dataset.state='warn';
      }else if(changedSet.size===0){
        buildSummary.textContent='Tu montaje actual ya coincide con esta propuesta sin cambiar ninguna pieza.';
        buildSummary.dataset.state='ok';
      }else{
        const labels=[...changedSet].map(type=>slotShort[type]??type);
        const kept=Object.keys(categories).length-changedSet.size;
        buildSummary.textContent='Conserva '+kept+' de tus piezas y cambia solo '+labels.join(', ')+'.';
        buildSummary.dataset.state='ok';
      }
      const notes=[testDisclaimer,'Revisa la BIOS antes de comprar.',...(active.warnings??[])].filter(Boolean).join(' ');
      $('#game-notes').textContent=notes;
    }else{
      buildSummary.textContent=changedSet.size
        ?'Propuesta completa de 8 piezas ('+changedSet.size+(changedSet.size===1?' diferencia':' diferencias')+' frente a tu montaje actual).'
        :'Propuesta completa de 8 piezas (coincide con tu montaje actual).';
      buildSummary.dataset.state='neutral';
      $('#game-notes').textContent=newNotes;
    }
  }

  function renderBenchmarkDoc(rows){
    const dl=$('#game-doc');
    dl.replaceChildren(...rows.flatMap(([label,value])=>{
      const dd=node('dd',value??'No documentado');
      if(!value)dd.className='game-doc-missing';
      return [node('dt',label),dd];
    }));
  }

  function selectedCompanions(){
    return extraSelects.filter(select=>select.value!=='').map(select=>companions[Number(select.value)]);
  }

  function syncCompanions(){
    if(!getGamingMod())return;
    const selected=selectedCompanions();
    for(const select of extraSelects){
      const other=extraSelects.find(s=>s!==select);
      const used=other.value===''?null:companions[Number(other.value)].index;
      for(const option of select.options)option.disabled=option.value!==''&&companions[Number(option.value)].index===used;
    }
    $('#game-more summary').textContent=selected.length?'Juegos adicionales ('+selected.length+')':'Añadir hasta dos juegos';
    showGame();
  }

  function updateCompanions(){
    const gamingMod=getGamingMod();
    if(!gamingMod)return;
    const gameIdx=currentGameIndex(), profileIdx=currentProfileIndex();
    if(gameIdx<0||profileIdx<0){
      companions=[];
      $('#game-more').hidden=true;
      showGame();
      return;
    }
    const {games,companionProfiles,metricInfo}=gamingMod;
    const previous=extraSelects.map(select=>select.value===''?null:companions[Number(select.value)]);
    companions=companionProfiles(gameIdx,profileIdx);
    $('#game-more').hidden=!companions.length;
    gameMetric.options[1].textContent=metricInfo(games[gameIdx]).lowLabel;
    const taken=new Set();
    for(const [i,select] of extraSelects.entries()){
      const empty=node('option','Ninguno');
      empty.value='';
      select.replaceChildren(empty,...companions.map((item,index)=>{
        const option=node('option',item.name+' · '+item.quality);
        option.value=String(index);
        return option;
      }));
      const old=previous[i];
      if(!old||taken.has(old.index))continue;
      const match=companions.findIndex(item=>item.index===old.index&&item.quality===old.quality);
      if(match>=0){select.value=String(match);taken.add(old.index);}
    }
    syncCompanions();
  }

  function syncFilterControls(){
    for(const btn of $$('[data-game-res]'))
      btn.setAttribute('aria-pressed',String(btn.dataset.gameRes===filters.resolution));
    for(const btn of $$('[data-game-rt]'))
      btn.setAttribute('aria-pressed',String(btn.dataset.gameRt===filters.rayTracing));
    gameRecent.setAttribute('aria-pressed',String(filters.recentOnly));
    const active=activeFilterCount();
    gameFiltersClear.hidden=active===0;
    const gamingMod=getGamingMod();
    if(!gamingMod)return;
    gameFilterCount.textContent=active
      ?filteredGames.length+' de '+gamingMod.games.length+(filteredGames.length===1?' prueba':' pruebas')
      :'';
  }

  function applyGameFilters(preserveGame=true){
    const gamingMod=getGamingMod();
    if(!gamingMod)return;
    const {games,labs,filterGames}=gamingMod;
    const previousGameIdx=preserveGame?currentGameIndex():-1;
    filteredGames=filterGames(filters);
    syncFilterControls();
    if(!filteredGames.length){
      const empty=node('option','Sin pruebas con estos filtros');
      empty.value='';
      gameTitle.replaceChildren(empty);
      gameTitle.disabled=true;
      gameProfile.replaceChildren(node('option','—'));
      gameProfile.disabled=true;
      updateCompanions();
      return;
    }
    gameTitle.disabled=false;
    gameProfile.disabled=false;
    gameTitle.replaceChildren(...filteredGames.map(({index,game})=>{
      const option=node('option',game.name+' · '+labs[game.lab].name+' '+game.date);
      option.value=String(index);
      return option;
    }));
    const keep=filteredGames.findIndex(item=>item.index===previousGameIdx);
    gameTitle.selectedIndex=keep>=0?keep:0;
    updateGameProfiles();
  }

  function updateGameProfiles(){
    const gamingMod=getGamingMod();
    if(!gamingMod)return;
    const gameIdx=currentGameIndex();
    const entry=filteredGames.find(item=>item.index===gameIdx);
    if(!entry){
      gameProfile.replaceChildren();
      updateCompanions();
      return;
    }
    const {game,profiles}=entry;
    const previousRes=gameProfile.selectedOptions[0]?.dataset.resolution;
    const previousIdx=currentProfileIndex();
    gameProfile.replaceChildren(...profiles.map(i=>{
      const [resolution,quality]=game.profiles[i];
      const option=node('option',resolution+' · '+quality);
      option.value=String(i);
      option.dataset.resolution=resolution;
      return option;
    }));
    const exact=profiles.indexOf(previousIdx);
    const sameRes=previousRes?[...gameProfile.options].findIndex(x=>x.dataset.resolution===previousRes):-1;
    gameProfile.selectedIndex=exact>=0?exact:Math.max(0,sameRes);
    updateCompanions();
  }

  function showGameEvidence(pick,lab,metric,goal){
    const {qualityForModel,metricInfo,benchmarkDocumentationFor}=getGamingMod();
    const results=$('#game-results-list');
    results.replaceChildren();
    for(const {game,profile,average,low} of pick.results){
      const entry=node('div','','game-evidence');
      const link=node('a',game.name);
      link.href=game.url;
      link.target='_blank';
      link.rel='noopener noreferrer';
      link.setAttribute('aria-label',game.name+' · prueba de '+lab.name+' (abre otra pestaña)');
      const score=metric==='average'?average:low;
      const state=goal==='max'?'':score>=goal?' · Alcanza el objetivo':' · Por debajo del objetivo';
      const quality=qualityForModel(profile[1],pick.model);
      entry.append(link,node('small',profile[0]+' · '+quality));
      if(pick.results.length>1)entry.append(node('span',fps(average)+' FPS medios · '+metricInfo(game).lowLabel+' de '+fps(low)+' FPS'+state));
      results.append(entry);
    }
    const game=pick.results[0].game;
    results.prepend(node('p','Referencia de '+lab.name+' · '+game.date));
    $('#game-context').textContent=metricInfo(game).description+' La CPU y el modelo de GPU coinciden con la prueba. El montaje completo puede rendir de otra forma por la memoria, la variante de GPU y las actualizaciones. Los campos «No documentado» no los publica el medio en esta campaña.';
    $('#game-source').textContent=lab.name+' · '+game.date+' · CPU de la prueba: '+partName(realById.get(game.cpu));
    renderBenchmarkDoc(benchmarkDocumentationFor(pick.results,pick.model));
  }

  function updateCosts(options,metric){
    const {gamingBuildKey,gamingCents}=getGamingMod();
    const signature=JSON.stringify(options.map(row=>[gamingBuildKey(row.build),row[metric]]));
    if(costs.dataset.signature===signature)return;
    costs.dataset.signature=signature;
    costs.replaceChildren();
    for(const row of options){
      const key=gamingBuildKey(row.build);
      const label=node('label',row.model+' · '+fps(row[metric])+' FPS');
      const input=node('input');
      input.inputMode='decimal';
      input.placeholder='Total del PC (€)';
      input.maxLength=10;
      input.value=quotes.get(key)??'';
      input.dataset.build=key;
      input.setAttribute('aria-invalid',String(!!input.value&&!gamingCents(input.value)));
      label.append(input);
      costs.append(label);
    }
  }

  function renderGpuBars({options,pick,autoPick,manual,goal,metric,lowLabel,resolution,multi,profileQuality,currentGpuModel}){
    const peakAvg=Math.max(...options.map(row=>row.average));
    const currentRow=currentGpuModel?options.find(row=>row.model===currentGpuModel):null;
    const hasLine=goal!=='max'&&goal<=peakAvg;
    const targetPct=hasLine?Math.min(100,100*goal/peakAvg):null;

    barsSection.hidden=false;
    const title=node('h3','Comparativa de FPS · '+options.length+' gráficas','game-bars-title');
    const subtitle=node('p',resolution+(multi?' · Peor resultado entre los juegos elegidos':' · '+profileQuality)+' · Pulsa cualquier gráfica para probarla en el montaje.','game-bars-sub');
    const legend=node('div','','game-bars-legend');
    const swatchAvg=node('span','FPS medios','game-legend-item game-legend-avg');
    const swatchLow=node('span',lowLabel,'game-legend-item game-legend-low');
    legend.append(swatchAvg,swatchLow);
    if(goal!=='max'){
      const goalPill=node('span',hasLine?'Objetivo: '+goal+' FPS':'Objetivo: '+goal+' FPS (supera el máx. medido)','game-legend-item game-legend-goal');
      legend.append(goalPill);
    }
    if(currentRow){
      const myPill=node('span','Tu GPU: '+currentRow.model+' · '+fps(currentRow.average)+' / '+fps(currentRow.low)+' FPS','game-legend-item game-legend-current');
      legend.append(myPill);
    }else if(getChosen().gpu&&realById.has(getChosen().gpu)){
      legend.append(node('span','Tu GPU actual no figura en esta prueba','game-legend-item game-legend-absent'));
    }
    barsHead.replaceChildren(title,subtitle,legend);

    barsList.replaceChildren();
    const sorted=[...options].sort((a,b)=>b[metric]-a[metric]||b.average-a.average);
    for(const row of sorted){
      const isPick=row===pick;
      const isCurrent=row===currentRow;
      const meets=goal==='max'||row[metric]>=goal;
      const btn=node('button','','game-bar-row'+(isPick?' game-pick':'')+(isCurrent?' game-current':''));
      btn.type='button';
      btn.dataset.gpu=row.model;
      btn.dataset.meets=String(meets);
      btn.setAttribute('aria-pressed',String(isPick));
      btn.setAttribute('aria-label','Elegir '+row.model+': '+fps(row.average)+' FPS medios, '+lowLabel+' '+fps(row.low)+' FPS'+(isCurrent?', tu GPU actual':'')+(isPick?', seleccionada':''));

      const nameCol=node('span','','game-bar-name');
      nameCol.append(node('span',row.model,'game-bar-model'));
      const badges=node('span','','game-bar-badges');
      if(isPick)badges.append(node('span',manual?'Elegida':'Recomendada','game-badge game-badge-pick'));
      else if(row===autoPick&&manual)badges.append(node('span','Auto','game-badge game-badge-auto'));
      if(isCurrent)badges.append(node('span','Tu GPU','game-badge game-badge-current'));
      if(badges.childNodes.length)nameCol.append(badges);

      const track=node('span','','game-bar-track');
      track.setAttribute('aria-hidden','true');
      const avgBar=node('span','','game-bar-fill game-bar-avg'+(metric==='average'?' is-primary':''));
      avgBar.style.width=(100*row.average/peakAvg)+'%';
      const lowBar=node('span','','game-bar-fill game-bar-low'+(metric==='low'?' is-primary':''));
      lowBar.style.width=(100*row.low/peakAvg)+'%';
      track.append(avgBar,lowBar);
      if(hasLine){
        const line=node('span','','game-target-line');
        line.style.left=targetPct+'%';
        track.append(line);
      }

      const values=node('span','','game-bar-values');
      const avgVal=node('strong',fps(row.average),metric==='average'?'is-primary':'');
      const lowVal=node('small',fps(row.low),metric==='low'?'is-primary':'');
      values.append(avgVal,lowVal);

      btn.append(nameCol,track,values);
      btn.addEventListener('click',()=>{
        gameGpu.value=row.model;
        showGame();
        [...barsList.children].find(el=>el.dataset.gpu===row.model)?.focus({preventScroll:true});
      });
      barsList.append(btn);
    }
  }

  function renderGpuComparison(chart,options,pick,lowLabel){
    const {gamingCsv,compareGaming,qualityForModel}=getGamingMod();
    const download=node('button','Descargar CSV · '+options.length+' gráficas','button muted');
    download.type='button';
    download.addEventListener('click',()=>{
      downloadLocalFile(gamingCsv(options),'text/csv;charset=utf-8','PiezaClave-FPS.csv');
      onBenchmarkCsvExported({source:'gpu'});
    });
    chart.append(download);
    const others=options.filter(row=>row!==pick).reverse();
    if(!others.length){
      chart.append(node('p','Se necesitan dos gráficas con datos comunes para comparar.'));
      return;
    }
    const label=node('label','Comparar '+pick.model+' con la referencia');
    const select=node('select');
    select.id='game-reference';
    select.append(...others.map(row=>node('option',row.model)));
    if(others.some(row=>row.model===comparisonModel))select.value=comparisonModel;
    label.append(select);
    const output=node('div');
    output.setAttribute('aria-live','polite');
    chart.append(label,output);
    const signed=value=>(value>0?'+':'')+fps(value);
    function refresh(){
      const reference=others[select.selectedIndex];
      const comparison=compareGaming(pick,reference);
      output.replaceChildren();
      if(!comparison){
        output.append(node('p','Sin mediciones comparables.'));
        return;
      }
      const {rows,average,low}=comparison;
      if(rows.length>1){
        output.append(node('p','Índice de '+pick.model+' · FPS medios '+fps(average)+' · '+lowLabel+' '+fps(low)),
          node('p','Referencia = 100. Media geométrica de las razones por juego, con el mismo peso. El objetivo sigue dependiendo del peor resultado.'));
      }
      for(const row of rows){
        const table=node('table','','gpu-duel');
        const quality=qualityForModel(row.profile[1],pick.model);
        const otherQuality=qualityForModel(row.profile[1],reference.model);
        const settings=quality===otherQuality?quality:pick.model+' · '+quality+' / '+reference.model+' · '+otherQuality;
        table.createCaption().textContent=row.game.name+' · '+row.profile[0]+' · '+settings;
        const header=table.createTHead().insertRow();
        for(const text of ['FPS',pick.model,reference.model,'Diferencia']){const cell=node('th',text);cell.scope='col';header.append(cell);}
        const body=table.createTBody();
        for(const [name,data] of [['Media',row.average],[lowLabel,row.low]]){
          const line=body.insertRow();
          const rowHead=node('th',name);rowHead.scope='row';
          line.append(rowHead,node('td',fps(data.value)),node('td',fps(data.origin)));
          const delta=node('td',signed(data.delta));
          delta.append(node('small',signed(100*(data.ratio-1))+' %'));
          line.append(delta);
        }
        output.append(table);
      }
    }
    select.addEventListener('change',()=>{
      comparisonModel=select.value;
      refresh();
    });
    refresh();
  }

  function showGame(){
    lastViewMode='gpu';
    const gamingMod=getGamingMod();
    if(!gamingMod)return;
    const {games,gamingPlan,gamingCents,budgetPlan,metricInfo,labs,gpuModelForPart,adaptGpuBuild}=gamingMod;
    const gameIdx=currentGameIndex(), profileIdx=currentProfileIndex();
    const answer=$('#game-answer');
    if(gameIdx<0||profileIdx<0){
      renderProposal({newBuild:null,newNotes:'',adapted:null});
      answer.dataset.reached='false';
      const clearBtn=node('button','Limpiar filtros','button muted');
      clearBtn.type='button';
      clearBtn.addEventListener('click',clearGameFilters);
      answer.replaceChildren(node('p','Ninguna prueba coincide con los filtros activos.'),clearBtn);
      barsSection.hidden=true;
      for(const id of ['context','source','chart','results-list','doc'])$('#game-'+id).replaceChildren();
      gameGpu.replaceChildren(node('option','Automática'));
      gameGpu.disabled=true;
      gameGpuHint.textContent='';
      return;
    }
    const game=games[gameIdx], goal=gameTarget.value==='max'?'max':Number(gameTarget.value), metric=gameMetric.value;
    const all=gamingPlan(gameIdx,profileIdx,goal,metric,selectedCompanions());
    const limited=limitInput.value.trim()!=='', limit=gamingCents(limitInput.value);
    updateCosts(all?.options??[],metric);
    const totals=new Map([...quotes].map(([key,value])=>[key,gamingCents(value)]));
    const plan=limited?budgetPlan(all,limit,totals,goal,metric):all;
    const invalid=costs.querySelector('[aria-invalid=true]');
    limitInput.setAttribute('aria-invalid',String(limited&&!limit));
    $('#game-cost-guide').textContent=realById.get(game.cpu).model+' · '+(metric==='average'?'FPS medios':metricInfo(game).lowLabel)+
      '. Con límite solo se comparan los PC con importe válido. Deja el límite vacío para comparar todas las gráficas.';
    $('#game-budget-status').textContent=(invalid?'Revisa los importes marcados. Usa números positivos con hasta dos decimales. ':'')+
      (!limited?'':!limit?'Introduce un límite positivo con hasta dos decimales.':
        (plan?.options.length??0)+' de '+(all?.options.length??0)+' montajes con total personal dentro de '+eur.format(limit/100)+'.');
    $('#game-budget summary').textContent=limited?'Editar presupuesto':'Filtrar por presupuesto';

    const requested=gameGpu.value;
    const auto=node('option','Automática');
    auto.value='';
    gameGpu.replaceChildren(auto,...(plan?.options??[]).map(row=>node('option',row.model)));
    const manual=plan?.options.find(row=>row.model===requested);
    const pick=manual??plan?.pick;
    gameGpu.value=manual?.model??'';
    gameGpu.disabled=!plan;
    gameGpuHint.replaceChildren();
    if(plan){
      if(manual){
        gameGpuHint.append('Selección automática para este objetivo: '+plan.pick.model+' · '+fps(plan.pick[metric])+' FPS. ');
        const reset=node('button','Usar automática','game-inline-reset');
        reset.type='button';
        reset.addEventListener('click',()=>{gameGpu.value='';showGame();});
        gameGpuHint.append(reset);
      }else{
        gameGpuHint.textContent=(requested&&limited?'Se ha restablecido la selección automática. ':requested?'Sin datos comunes para '+requested+'. Se ha restaurado la selección automática. ':'')+
          plan.options.length+' gráficas con mediciones en todos los perfiles elegidos.';
      }
    }
    if(!plan){
      renderProposal({newBuild:null,newNotes:'',adapted:null});
      answer.dataset.reached='false';
      answer.textContent=limited&&all?'Sin montajes dentro del presupuesto. Revisa el límite y los totales de los PC.':'Sin propuestas compatibles para esta prueba.';
      barsSection.hidden=true;
      for(const id of ['context','source','chart','results-list','doc'])$('#game-'+id).replaceChildren();
      return;
    }
    const {options}=plan;
    const reached=goal==='max'?pick[metric]===options.at(-1)[metric]:pick[metric]>=goal;
    const [resolution,profileQuality]=game.profiles[profileIdx];
    const lab=labs[game.lab], multi=pick.results.length>1;
    const lowLabel=metricInfo(game).lowLabel;
    const label=metric==='average'?'FPS medios':lowLabel;
    const stats=node('div','','game-stats');
    for(const [name,value] of [['FPS medios',pick.average],[lowLabel,pick.low]]){
      const stat=node('div');
      stat.append(node('strong',fps(value)),node('span',name));
      stats.append(stat);
    }
    answer.dataset.reached=String(reached);
    const outcome=goal==='max'?(reached?'Mayor rendimiento medido según '+label+'.':
      'A '+fps(options.at(-1)[metric]-pick[metric])+' FPS del máximo en '+label+'.'):reached?
      'Objetivo de '+goal+' FPS alcanzado en '+(multi?'todos los juegos.':'la prueba.'):
      'Faltan '+fps(goal-pick[metric])+' FPS para llegar a '+goal+' FPS.';
    answer.replaceChildren(node('h3',pick.model+' · '+resolution),stats,node('strong',outcome),
      node('p',multi?'Cada cifra muestra el valor más bajo entre los juegos elegidos. La selección se basa en '+label+'.':
        manual?'Resultados de la gráfica elegida.':goal==='max'||!reached?'Mejor resultado entre las gráficas comparadas.':'Resultado más cercano al objetivo entre los que lo alcanzan.'));
    if(limited){
      const reason=manual?'Selección manual.':goal!=='max'&&reached?'El menor coste entre los que alcanzan el objetivo.':'El mayor rendimiento dentro del presupuesto.';
      answer.querySelector('p').textContent=reason+(multi?' Cada cifra corresponde al peor resultado entre los juegos.':'');
      answer.append(node('p','Total personal de '+eur.format(pick.cents/100)+' · Quedan '+eur.format((limit-pick.cents)/100)+'.'));
    }
    showGameEvidence(pick,lab,metric,goal);
    const chosen=getChosen();
    const adapted=adaptGpuBuild(chosen,pick.model,{testCpu:game.cpu});
    const testDisclaimer=adapted&&adapted.sameCpuAsTest===false
      ?'Tu procesador ('+partName(realById.get(chosen.cpu))+') difiere del de la prueba ('+partName(realById.get(game.cpu))+'); los FPS medidos corresponden al equipo del benchmark.'
      :'Conserva tu configuración actual compatible con la gráfica elegida.';
    renderProposal({
      newBuild:pick.build,
      newNotes:['Sin conflictos básicos. Revisa la BIOS antes de comprar.',...pick.warnings].join(' '),
      adapted,
      testDisclaimer
    });

    const currentGpuModel=gpuModelForPart(chosen.gpu);
    renderGpuBars({options,pick,autoPick:plan.pick,manual:Boolean(manual),goal,metric,lowLabel,resolution,multi,profileQuality,currentGpuModel});

    const chart=$('#game-chart');
    chart.replaceChildren(node('p',label+' · '+resolution+(multi?' · Peor resultado por gráfica':' · '+pick.results[0].profile[1])));
    renderGpuComparison(chart,options,pick,lowLabel);
  }

  function updateCpuSeries(){
    const cpuMod=getCpuGamingMod();
    if(!cpuMod)return;
    const {cpuCatalog}=cpuMod;
    const tests=cpuCatalog[cpuGame.selectedIndex].tests;
    choices(cpuSeries,tests.map(test=>test.label),Math.max(0,tests.findIndex(test=>test.label===cpuSeries.value)));
    cpuSeries.disabled=tests.length===1;
    updateCpuOptions();
  }

  function updateCpuOptions(){
    const cpuMod=getCpuGamingMod();
    if(!cpuMod)return;
    const {cpuCatalog}=cpuMod;
    const test=cpuCatalog[cpuGame.selectedIndex].tests[cpuSeries.selectedIndex];
    for(const [select,labels,initial] of [[cpuQuality,test.quality,0],[cpuResolution,test.resolutions,0],[cpuGpu,test.graphics,1]]){
      const previous=labels.indexOf(select.value);
      choices(select,labels,previous<0?Math.min(initial,labels.length-1):previous);
      select.disabled=labels.length===1;
    }
    const names=test.processors.map(cpuName);
    choices(cpuBase,names,test.base);
    choices(cpuSelected,names,test.selected);
    previousBase=test.base;
    previousSelection=test.selected;
    if(!$('#cpu-controls').hidden)showCpu();
  }

  function selectCpuIndex(index){
    if(index===cpuBase.selectedIndex){
      cpuBase.selectedIndex=previousSelection;
    }
    cpuSelected.selectedIndex=index;
    previousBase=cpuBase.selectedIndex;
    previousSelection=cpuSelected.selectedIndex;
    showCpu();
  }

  function renderCpuBars({scores,from,to,lowLabel,gameName,resolution,quality,gpuName}){
    const chosenCpu=getChosen().cpu;
    const peakAvg=Math.max(...scores.map(score=>score.average));
    const currentScore=scores.find(score=>score.id===chosenCpu);
    barsSection.hidden=false;
    const title=node('h3','Comparativa visual de procesadores · '+scores.length+' CPU','game-bars-title');
    const subtitle=node('p',gameName+' · '+gpuName+' · '+resolution+' · '+quality+' · Pulsa cualquier procesador para probarlo en el montaje.','game-bars-sub');
    const legend=node('div','','game-bars-legend');
    legend.append(
      node('span','FPS medios','game-legend-item game-legend-avg'),
      node('span',lowLabel,'game-legend-item game-legend-low')
    );
    if(currentScore){
      legend.append(node('span','Tu CPU: '+cpuName(currentScore.id)+' · '+cpuNumber.format(currentScore.average)+' / '+cpuNumber.format(currentScore.low)+' FPS','game-legend-item game-legend-current'));
    }else if(chosenCpu&&realById.has(chosenCpu)){
      legend.append(node('span','Tu CPU actual no figura en esta comparativa','game-legend-item game-legend-absent'));
    }
    barsHead.replaceChildren(title,subtitle,legend);

    barsList.replaceChildren();
    const ranked=scores.map((score,index)=>({score,index})).sort((a,b)=>b.score.average-a.score.average);
    for(const {score,index} of ranked){
      const isSelected=score===to;
      const isBase=score===from;
      const isCurrent=score.id===chosenCpu;
      const btn=node('button','','game-bar-row'+(isSelected?' game-pick':'')+(isBase?' cpu-bar-ref':'')+(isCurrent?' game-current':''));
      btn.type='button';
      btn.dataset.cpu=score.id;
      btn.setAttribute('aria-pressed',String(isSelected));
      btn.setAttribute('aria-label','Elegir '+cpuName(score.id)+': '+cpuNumber.format(score.average)+' FPS medios, '+lowLabel+' '+cpuNumber.format(score.low)+' FPS'+(isCurrent?', tu CPU actual':'')+(isSelected?', montaje':'')+(isBase?', referencia':''));

      const nameCol=node('span','','game-bar-name');
      nameCol.append(node('span',cpuName(score.id),'game-bar-model'));
      const badges=node('span','','game-bar-badges');
      if(isSelected)badges.append(node('span','Montaje','game-badge game-badge-pick'));
      if(isBase)badges.append(node('span','Referencia','game-badge game-badge-ref'));
      if(isCurrent)badges.append(node('span','Tu CPU','game-badge game-badge-current'));
      if(badges.childNodes.length)nameCol.append(badges);

      const track=node('span','','game-bar-track');
      track.setAttribute('aria-hidden','true');
      const avgBar=node('span','','game-bar-fill game-bar-avg is-primary');
      avgBar.style.width=(100*score.average/peakAvg)+'%';
      const lowBar=node('span','','game-bar-fill game-bar-low');
      lowBar.style.width=(100*score.low/peakAvg)+'%';
      track.append(avgBar,lowBar);

      const values=node('span','','game-bar-values');
      values.append(node('strong',cpuNumber.format(score.average),'is-primary'),node('small',cpuNumber.format(score.low)));

      btn.append(nameCol,track,values);
      btn.addEventListener('click',()=>{
        selectCpuIndex(index);
        [...barsList.children].find(el=>el.dataset.cpu===score.id)?.focus({preventScroll:true});
      });
      barsList.append(btn);
    }
  }

  function cpuScaling(game,test,matrix,from,to){
    const {cpuCsv}=getCpuGamingMod();
    const panel=node('div','','cpu-scaling');
    const reference=cpuName(from.id), selected=cpuName(to.id), lowLabel=test.lowLabel??'1% low';
    panel.append(node('h3','Efecto del cambio de CPU'),
      node('p',selected+' frente a '+reference+' · '+cpuQuality.value));
    const percent=n=>(n>0?'+':'')+cpuNumber.format(n)+' %';
    if(matrix.flat().length>1){
      panel.append(node('p','Cada casilla muestra la diferencia en FPS medios y, debajo, en '+lowLabel+'. Selecciona una para ver el montaje.'));
      const table=node('table');
      table.setAttribute('aria-label','Diferencias frente a '+reference);
      const header=table.createTHead().insertRow();
      for(const text of ['GPU',...test.resolutions]){const cell=node('th',text);cell.scope='col';header.append(cell);}
      const body=table.createTBody();
      for(const [g,group] of matrix.entries()){
        const row=body.insertRow();
        const rowHead=node('th',test.graphics[g]);rowHead.scope='row';row.append(rowHead);
        for(const [r,cell] of group.entries()){
          const button=node('button',percent(cell.averagePct));
          button.type='button';
          button.append(node('small',percent(cell.lowPct)));
          button.setAttribute('aria-pressed',String(g===cpuGpu.selectedIndex&&r===cpuResolution.selectedIndex));
          button.setAttribute('aria-label',cell.card+' · '+cell.size+' · Media '+percent(cell.averagePct)+' · '+lowLabel+' '+percent(cell.lowPct));
          button.addEventListener('click',()=>{
            cpuGpu.selectedIndex=g;
            cpuResolution.selectedIndex=r;
            showCpu();
            $('#game-results-list .cpu-scaling [aria-pressed=true]')?.focus({preventScroll:true});
          });
          row.insertCell().append(button);
        }
      }
      panel.append(table);
    }
    const download=node('button','Descargar comparación de CPU · CSV','button muted');
    download.type='button';
    download.addEventListener('click',()=>{
      downloadLocalFile(cpuCsv(game,test,cpuQuality.value,matrix,reference,selected),'text/csv;charset=utf-8','PiezaClave-CPU.csv');
      onBenchmarkCsvExported({source:'cpu'});
    });
    panel.append(download);
    return panel;
  }

  function showCpu(){
    lastViewMode='cpu';
    const cpuMod=getCpuGamingMod(), gamingMod=getGamingMod();
    if(!cpuMod||!gamingMod)return;
    const {cpuCatalog,cpuComparison}=cpuMod;
    const {adaptCpuBuild}=gamingMod;
    const game=cpuCatalog[cpuGame.selectedIndex], test=game.tests[cpuSeries.selectedIndex];
    const {scores,from,to,matrix,averageDelta,lowDelta,build,platformChange}=cpuComparison(
      cpuGame.selectedIndex,cpuQuality.selectedIndex,cpuResolution.selectedIndex,
      cpuGpu.selectedIndex,cpuBase.selectedIndex,cpuSelected.selectedIndex,cpuSeries.selectedIndex);
    const delta=n=>(n>0?'+':'')+cpuNumber.format(n);
    const current=matrix[cpuGpu.selectedIndex][cpuResolution.selectedIndex];
    const lowLabel=test.lowLabel??'1% low';
    const stats=node('div','','game-stats');
    for(const [label,value,diff,pct] of [['FPS medios',to.average,averageDelta,current.averagePct],[lowLabel,to.low,lowDelta,current.lowPct]]){
      const stat=node('div');
      stat.append(node('strong',cpuNumber.format(value)),node('span',label),node('small',delta(diff)+' FPS · '+delta(pct)+' % frente a la referencia'));
      stats.append(stat);
    }
    const answer=$('#game-answer');
    answer.dataset.reached='true';
    answer.replaceChildren(node('h3',cpuName(to.id)+' · '+cpuGpu.value),stats,
      node('p',game.name+' · '+cpuResolution.value+' · '+cpuQuality.value),
      node('strong',from===to?'Elige otro procesador para comparar.':
        'Frente a '+cpuName(from.id)+' · '+delta(current.averagePct)+' % en FPS medios'));

    const chosen=getChosen();
    const results=$('#game-results-list');
    const table=node('table','','cpu-scores');
    table.setAttribute('aria-label','Rendimiento por procesador con '+cpuGpu.value);
    const head=table.createTHead().insertRow();
    for(const title of ['Procesador','Media',lowLabel]){const cell=node('th',title);cell.scope='col';head.append(cell);}
    const body=table.createTBody();
    for(const score of scores){
      const row=body.insertRow(), title=node('th',cpuName(score.id));
      title.scope='row';
      const tags=[];
      if(score===to){row.className='cpu-chosen';tags.push('Montaje');}
      else if(score===from){row.className='cpu-baseline';tags.push('Referencia');}
      if(score.id===chosen.cpu)tags.push('Tu CPU');
      if(tags.length)title.append(node('small',tags.join(' · ')));
      row.append(title,node('td',cpuNumber.format(score.average)),node('td',cpuNumber.format(score.low)));
    }
    const source=extLink(test.credit,test.source);
    const platforms=[from.socket,to.socket].sort().join(' y ');
    results.replaceChildren(source,node('p',platformChange?
      'Entre '+platforms+' cambia la placa y puede cambiar la RAM. La diferencia corresponde al conjunto.':
      'Con la misma gráfica, una diferencia pequeña puede deberse a la variación de la prueba.'),table);
    if(from!==to)results.insertBefore(cpuScaling(game,test,matrix,from,to),table);
    $('#game-source').textContent=test.setup;
    const doc=test.doc??{};
    renderBenchmarkDoc([
      ['Campaña',doc.campaign??test.credit],['Plataformas (placa y RAM)',doc.platforms??null],
      ['Gráfica de la prueba',doc.gpuVariants??test.graphics.join(', ')],['Drivers',doc.drivers??null],
      ['Sistema operativo',doc.os??null],['Escena o ruta',doc.scene??null],
      ['Ajustes',doc.settings??(cpuResolution.value+' · '+cpuQuality.value)],
      ['Métrica',doc.metric??'FPS medios y 1% low'],['Pasadas',doc.passes??null],
      ['Notas',doc.notes??null]
    ]);
    $('#game-context').textContent=(test.lowLabel?'La segunda cifra es la métrica publicada por el medio, no un 1% low. ':'El 1% low refleja los momentos de menor fluidez. ')+'La prueba no identifica por sí sola el componente limitante. Los campos «No documentado» no los publica el medio en esta campaña.';

    const adapted=adaptCpuBuild(chosen,to.id,{testGpuModel:cpuGpu.value});
    const testDisclaimer=adapted&&adapted.sameGpuAsTest===false
      ?'Tu gráfica actual ('+partName(realById.get(chosen.gpu))+') difiere de la usada en esta prueba ('+cpuGpu.value+'); los FPS corresponden a la gráfica del benchmark.'
      :'Conserva tu gráfica y el resto de piezas compatibles con este procesador.';
    renderProposal({
      newBuild:build,
      newNotes:'La propuesta conserva los modelos de CPU y GPU. La placa, la memoria y la variante de la gráfica pueden diferir del equipo probado. Revisa la BIOS.',
      adapted,
      testDisclaimer
    });
    renderCpuBars({scores,from,to,lowLabel,gameName:game.name,resolution:cpuResolution.value,quality:cpuQuality.value,gpuName:cpuGpu.value});
  }

  function clearGameFilters(){
    filters={query:'',resolution:'',rayTracing:'all',recentOnly:false};
    gameSearch.value='';
    applyGameFilters(true);
  }

  function recalculateBudget(){
    if(!getGamingMod())return;
    gameGpu.value='';
    showGame();
  }

  function setProposalMode(mode){
    proposalMode=mode;
    buildNewBtn.setAttribute('aria-pressed',String(mode==='new'));
    buildAdaptBtn.setAttribute('aria-pressed',String(mode==='adapt'));
    if(lastViewMode==='cpu')showCpu();
    else showGame();
  }

  // Event listeners
  gameSearch.addEventListener('input',()=>{
    filters.query=gameSearch.value;
    applyGameFilters(true);
  });
  for(const btn of $$('[data-game-res]')){
    btn.addEventListener('click',()=>{
      filters.resolution=btn.dataset.gameRes;
      applyGameFilters(true);
    });
  }
  for(const btn of $$('[data-game-rt]')){
    btn.addEventListener('click',()=>{
      filters.rayTracing=btn.dataset.gameRt;
      applyGameFilters(true);
    });
  }
  gameRecent.addEventListener('click',()=>{
    filters.recentOnly=!filters.recentOnly;
    applyGameFilters(true);
  });
  gameFiltersClear.addEventListener('click',clearGameFilters);

  buildNewBtn.addEventListener('click',()=>setProposalMode('new'));
  buildAdaptBtn.addEventListener('click',()=>setProposalMode('adapt'));

  gameTitle.addEventListener('change',updateGameProfiles);
  gameProfile.addEventListener('change',updateCompanions);
  for(const select of extraSelects)select.addEventListener('change',syncCompanions);
  for(const select of [gameMetric,gameTarget,gameGpu])select.addEventListener('change',showGame);

  costs.addEventListener('input',({target})=>{
    const gamingMod=getGamingMod();
    if(!gamingMod)return;
    quotes.set(target.dataset.build,target.value);
    target.setAttribute('aria-invalid',String(!!target.value&&!gamingMod.gamingCents(target.value)));
    recalculateBudget();
  });
  limitInput.addEventListener('input',recalculateBudget);
  $('#game-clear').addEventListener('click',()=>{
    quotes.clear();
    delete costs.dataset.signature;
    limitInput.value='';
    recalculateBudget();
  });

  cpuGame.addEventListener('change',updateCpuSeries);
  cpuSeries.addEventListener('change',updateCpuOptions);
  for(const select of [cpuQuality,cpuGpu,cpuResolution])select.addEventListener('change',showCpu);
  for(const select of [cpuBase,cpuSelected])select.addEventListener('change',()=>{
    if(!getCpuGamingMod())return;
    if(cpuBase.selectedIndex===cpuSelected.selectedIndex){
      if(select===cpuBase)cpuSelected.selectedIndex=previousBase;
      else cpuBase.selectedIndex=previousSelection;
    }
    previousBase=cpuBase.selectedIndex;
    previousSelection=cpuSelected.selectedIndex;
    showCpu();
  });

  gameApply.addEventListener('click',()=>{
    if(!gamingBuild||gameApply.disabled)return;
    const previous={...getChosen()};
    if(!setSelection({...gamingBuild}))return;
    beforeGaming=previous;
    gameUndo.hidden=false;
    onGamingApplied({
      metric:gameMetric.value,
      source:$('#cpu-controls').hidden?'gpu':'cpu',
      mode:proposalMode,
      games_count:1+selectedCompanions().length
    });
    gameStatus.textContent=proposalMode==='adapt'
      ?'Cambios aplicados sobre tu montaje. Puedes revisarlos en Piezas de mi PC.'
      :'Montaje aplicado. Puedes revisarlo en Piezas de mi PC.';
    gameUndo.focus({preventScroll:true});
  });
  gameUndo.addEventListener('click',()=>{
    if(!beforeGaming)return;
    if(!setSelection(beforeGaming))return;
    gameStatus.textContent='Montaje anterior recuperado.';
    (gameApply.disabled?($('#cpu-controls').hidden?gameTitle:cpuGame):gameApply).focus({preventScroll:true});
  });

  return {
    initGpu(){
      if(gpuInit||!getGamingMod())return;
      gpuInit=true;
      applyGameFilters(false);
    },
    initCpu(){
      if(cpuInit||!getCpuGamingMod())return;
      cpuInit=true;
      choices(cpuGame,getCpuGamingMod().cpuCatalog.map(game=>game.name));
      updateCpuSeries();
    },
    showGame,
    showCpu,
    syncGameButton,
    clearUndo(){
      beforeGaming=null;
      gameUndo.hidden=true;
      gameStatus.textContent='';
    },
    onSelectionChanged(){
      if(!$('#gaming')?.open)return syncGameButton();
      if(!$('#cpu-controls').hidden&&cpuInit)showCpu();
      else if(gpuInit)showGame();
      else syncGameButton();
    },
    isGpuInit:()=>gpuInit,
    isCpuInit:()=>cpuInit
  };
}
