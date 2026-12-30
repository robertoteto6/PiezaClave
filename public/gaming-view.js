// Vista interactiva diferida para «Generar PC por juego y FPS» (GPU, resumen por GPU y CPU).
// Se importa bajo demanda al abrir el panel para no engordar el grafo inicial.
import {createGamingProposal} from './gaming-proposal.js?v=3.49';
import {downloadLocalFile} from './output-actions.js?v=3.49';
import {cheapestBasket} from './price-view.js?v=3.49';

export function createGamingView({
  realById,categories,getChosen,setSelection,partName,node,extLink,eur,
  onGamingApplied,onBenchmarkCsvExported,setMode,
  initialParams,$,$$,getGamingMod,getCpuGamingMod
}){
  const gameTitle=$('#game-title'), gameProfile=$('#game-profile'), gameTarget=$('#game-target');
  const gameCustomWrap=$('#game-custom-wrap'), gameTargetCustom=$('#game-target-custom');
  const gameMetric=$('#game-metric'), gameApply=$('#game-apply'), gameUndo=$('#game-undo');
  const gameShare=$('#game-share'), gameCopySummary=$('#game-copy-summary');
  const gameStatus=$('#game-status'), gameGpu=$('#game-gpu'), gameGpuHint=$('#game-gpu-hint');
  const gameSearch=$('#game-search'), gameRecent=$('#game-recent'), gameMyGpu=$('#game-my-gpu');
  const gameFiltersClear=$('#game-filters-clear'), gameFilterCount=$('#game-filter-count');
  const buildNewBtn=$('#game-build-new'), buildAdaptBtn=$('#game-build-adapt');
  const buildSummary=$('#game-build-summary'), verifiedPriceEl=$('#game-verified-price');
  const barsSection=$('#game-bars-section'), barsHead=$('#game-bars-head'), barsList=$('#game-bars');
  const extraSelects=[$('#game-extra-1'),$('#game-extra-2')], extraClear=$('#game-extra-clear');
  const limitInput=$('#game-limit'), costs=$('#game-costs'), quotes=new Map();

  const cardGpu=$('#card-gpu'), cardVs=$('#card-vs'), cardTarget=$('#card-target');
  const cardMetric=$('#card-metric'), cardSort=$('#card-sort'), cardSearch=$('#card-search');
  const cardRecent=$('#card-recent'), cardFiltersClear=$('#card-filters-clear'), cardQuickHint=$('#card-quick-hint');

  const cpuGame=$('#cpu-game'), cpuSeries=$('#cpu-series'), cpuQuality=$('#cpu-quality');
  const cpuGpu=$('#cpu-gpu'), cpuResolution=$('#cpu-resolution'), cpuBase=$('#cpu-base'), cpuSelected=$('#cpu-selected');
  const cpuSwap=$('#cpu-swap'), cpuMyHint=$('#cpu-my-hint');
  const cpuNumber=new Intl.NumberFormat('es-ES',{maximumFractionDigits:1});
  const fps=value=>value.toFixed(1).replace('.',',');
  const signedFps=value=>(value>0?'+':'')+fps(value);
  const signedPct=value=>(value>0?'+':'')+cpuNumber.format(value)+' %';

  let gamingBuild=null, gamingCompatible=false, gamingChangedCount=0, beforeGaming=null;
  let proposalMode='new';
  let filters={query:'',resolution:'',rayTracing:'all',recentOnly:false,onlyMyGpu:false};
  let cardFilters={query:'',resolution:'',rayTracing:'all',recentOnly:false,reach:'all'};
  let chartFilter={vendor:'',minVram:0,onlyReached:false};
  let cpuSocketFilter='';
  let lastSummaryPayload=null;
  let filteredGames=[], companions=[], comparisonModel='';
  let gpuInit=false, cardInit=false, cpuInit=false, previousBase=0, previousSelection=0;
  let lastViewMode='gpu', urlStateConsumed=false;

  let proposals = null;
  const proposal = () => (proposals ??= createGamingProposal(getGamingMod()));
  const cpuName=id=>realById.get(id)?.model??id;
  const activeFilterCount=()=>Number(Boolean(filters.query.trim()))+Number(Boolean(filters.resolution))+
    Number(filters.rayTracing!=='all')+Number(filters.recentOnly)+Number(filters.onlyMyGpu);
  const activeCardFilterCount=()=>Number(Boolean(cardFilters.query.trim()))+Number(Boolean(cardFilters.resolution))+
    Number(cardFilters.rayTracing!=='all')+Number(cardFilters.recentOnly);

  function currentGameIndex(){
    const raw=gameTitle.value;
    return raw===''?-1:Number(raw);
  }
  function currentProfileIndex(){
    const raw=gameProfile.value;
    return raw===''?-1:Number(raw);
  }
  function resolvedGoal(){
    if(gameTarget.value==='max')return 'max';
    if(gameTarget.value==='custom'){
      const n=Math.round(Number(gameTargetCustom.value));
      return Number.isFinite(n)&&n>=15&&n<=2000?n:100;
    }
    return Number(gameTarget.value);
  }
  function syncCustomGoalVisibility(){
    gameCustomWrap.hidden=gameTarget.value!=='custom';
  }
  function choices(select,labels,index=0){
    select.replaceChildren(...labels.map(label=>node('option',label)));
    select.selectedIndex=index;
  }
  function currentUserGpuModel(){
    const gamingMod=getGamingMod();
    return gamingMod?gamingMod.gpuModelForPart(getChosen().gpu):null;
  }

  function syncGameButton(){
    const chosen=getChosen();
    const same=Boolean(gamingBuild&&Object.keys(categories).every(type=>chosen[type]===gamingBuild[type]));
    gameApply.disabled=!gamingBuild||!gamingCompatible||same;
    if(same){
      gameApply.textContent='Montaje en uso';
    }else if(!gamingCompatible&&gamingBuild){
      gameApply.textContent='No compatible con tu montaje';
    }else if(proposalMode==='adapt'&&gamingChangedCount>0){
      gameApply.textContent=gamingChangedCount===1?'Aplicar cambio (1 pieza)':'Aplicar cambios ('+gamingChangedCount+' piezas)';
    }else{
      gameApply.textContent='Usar este PC';
    }
  }

  // Total de lo que hay que comprar: el PC entero o solo las piezas que cambian.
  // Devuelve el precio de cada pieza en esa compra; el envío se cuenta aparte.
  function renderVerifiedPrice(build, changed) {
    verifiedPriceEl.replaceChildren();
    const prices = new Map(),
      slots = build ? Object.keys(categories).filter(type => realById.has(build[type]) && (!changed || changed.has(type))) : [];
    if (!slots.length) return prices;
    const {picks, total} = cheapestBasket(slots.map(type => realById.get(build[type]))),
      bought = picks.filter(Boolean);
    if (!bought.length) return prices;
    slots.forEach((type, i) => prices.set(type, picks[i]?.priceCents ?? null));
    const pending = slots.length - bought.length,
      shipping = total - bought.reduce((sum, offer) => sum + offer.priceCents, 0);
    verifiedPriceEl.append(
      node('span', changed ? (slots.length === 1 ? 'La pieza nueva cuesta' : 'Las piezas nuevas cuestan') : 'Total del PC'),
      node('strong', eur.format(total / 100)),
      node(
        'span',
        (pending ? (pending === 1 ? 'Falta 1 pieza sin precio' : 'Faltan ' + pending + ' piezas sin precio') + ' · ' : '') +
          (shipping ? 'Incluye ' + eur.format(shipping / 100) + ' de envío' : 'Envío gratis')
      )
    );
    verifiedPriceEl.dataset.state = pending ? 'pending' : '';
    return prices;
  }

  function renderProposal({newBuild, newNotes, adapted, testDisclaimer, instead = null}) {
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
    const goalSummary=$('#game-goal-summary');
    goalSummary.hidden=true;
    goalSummary.replaceChildren();
    const prices = renderVerifiedPrice(build, isAdapt ? new Set(active?.changed) : null);
    if(!build){
      buildSummary.textContent='';
      $('#game-notes').textContent='Sin montaje compatible para esta combinación.';
      return;
    }
    const changedSet=new Set(active.changed??[]);
    for(const [type,title] of Object.entries(categories)){
      const label=title;
      const dt=node('dt',label);
      const dd = node('dd', partName(realById.get(build[type]))),
        cents = prices.get(type);
      if (!isAdapt) {
        if (cents !== undefined) dd.append(' ', node('span', cents === null ? 'Sin oferta' : eur.format(cents / 100), 'game-part-price'));
      } else if (changedSet.has(type)) {
        dd.className='game-part-changed';
        dd.append(' ',node('span','Cambia','game-part-tag'));
      } else {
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
        const labels=[...changedSet].map(type=>categories[type]??type);
        const kept=Object.keys(categories).length-changedSet.size;
        buildSummary.textContent='Conserva '+kept+' de tus piezas. Cambia: '+labels.join(', ')+'.';
        buildSummary.dataset.state='ok';
      }
      const notes=[testDisclaimer,'Revisa la BIOS antes de comprar.',...(active.warnings??[])].filter(Boolean).join(' ');
      $('#game-notes').textContent=notes;
    }else{
      buildSummary.textContent = instead
        ? 'La ' +
          instead.model +
          ' no tiene oferta ahora. Va una ' +
          instead.by +
          ', un ' +
          instead.gain +
          ' % más rápida de media en ' +
          instead.count +
          ' pruebas iguales.'
        : '';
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

  function formatGpuSpecsText(model){
    const specs=getGamingMod()?.gpuCardSpecs?.(model);
    if(!specs)return '';
    const bits=[];
    if(specs.vramGb)bits.push(specs.vramGb+' GB VRAM');
    if(specs.tdpW)bits.push(specs.tdpW+' W TDP');
    if(specs.psuWatts)bits.push('Fuente rec. '+specs.psuWatts+' W');
    return bits.join(' · ');
  }

  function syncCardGoalFromGame(){
    const goal=resolvedGoal();
    if(typeof goal!=='number'||!Number.isFinite(goal)||goal<=0)return;
    for(const option of cardTarget.querySelectorAll('option[data-custom-goal]'))option.remove();
    let match=[...cardTarget.options].find(opt=>opt.value===String(goal));
    if(!match){
      match=node('option',String(goal));
      match.value=String(goal);
      match.dataset.customGoal='true';
      cardTarget.append(match);
    }
    cardTarget.value=match.value;
  }

  function openCardOverviewFor(model,compareWith=''){
    if(!getGamingMod())return;
    if(!cardInit)initCard();
    cardGpu.value=model;
    cardVs.value=compareWith&&compareWith!==model?compareWith:'';
    syncCardGoalFromGame();
    cardMetric.value=gameMetric.value;
    setMode?.('card');
  }

  // ---- Tres preguntas: juego, resolución y FPS ----
  // Mueven los mismos controles que «Más opciones», que siguen siendo la fuente.
  const quickTitle=$('#game-quick-title'), quickRes=[...$$('[data-quick-res]')], quickFps=[...$$('[data-quick-fps]')];
  const quickQuality = $('#game-quick-quality'),
    quickQualityChips = quickQuality.lastElementChild;
  const quickTest=(title,resolution)=>getGamingMod().bestTest(getGamingMod().gameTitles.get(title)??[],resolution,true);
  function syncQuick(){
    const {games,gameTitles}=getGamingMod(), game=games[currentGameIndex()];
    if(!game)return;
    if(!quickTitle.options.length)
      quickTitle.append(...[...gameTitles.keys()].sort((a,b)=>a.localeCompare(b,'es')).map(title=>node('option',title)));
    quickTitle.value=[...gameTitles].find(([,names])=>names.includes(game.name))[0];
    const resolution=game.profiles[currentProfileIndex()]?.[0];
    for(const button of quickRes){
      button.setAttribute('aria-pressed',String(button.dataset.quickRes===resolution));
      button.disabled=!quickTest(quickTitle.value,button.dataset.quickRes);
      button.title=button.disabled?'Sin pruebas de este juego en '+button.dataset.quickRes:'';
    }
    for(const button of quickFps)button.setAttribute('aria-pressed',String(button.dataset.quickFps===gameTarget.value));
  }
  // Calidades medidas en la misma resolución, sin trazado de rayos.
  function sameResolution(gameIdx, profileIdx) {
    const {games, profileHasRayTracing} = getGamingMod(),
      {profiles} = games[gameIdx];
    return [...profiles.keys()].filter(
      index => profiles[index][0] === profiles[profileIdx][0] && !profileHasRayTracing(profiles[index][1])
    );
  }
  // Lo que cuesta el PC para una prueba y si llega al objetivo. Null sin oferta en todo.
  function costOf(gameIdx, profileIdx, goal, metric) {
    const options = getGamingMod().gamingPlan(gameIdx, profileIdx, goal, metric)?.options ?? [],
      row = proposal().choose(options, goal, metric),
      pc = row && proposal().pc(row.model, goal);
    return pc?.basket.picks.every(Boolean) ? {total: pc.basket.total, reached: goal === 'max' || row[metric] >= goal} : null;
  }
  // La calidad con la que se empieza: la primera (la más alta) si no encarece el PC
  // más de un cuarto frente a la más barata que llega al objetivo.
  function sensibleProfile(gameIdx, profileIdx) {
    const goal = resolvedGoal(),
      metric = gameMetric.value;
    if (goal === 'max') return profileIdx;
    const costs = sameResolution(gameIdx, profileIdx).map(index => ({index, ...costOf(gameIdx, index, goal, metric)}));
    const reaching = costs.filter(({reached}) => reached),
      cheapest = Math.min(...reaching.map(({total}) => total));
    return reaching.find(({total}) => total <= cheapest * 1.25)?.index ?? profileIdx;
  }
  // Vuelve a elegir la calidad, salvo que se haya elegido a mano.
  let qualityPicked = false;
  gameProfile.addEventListener('change', () => (qualityPicked = true));
  function chooseQuality() {
    const gameIdx = currentGameIndex(),
      profileIdx = currentProfileIndex();
    if (qualityPicked || gameIdx < 0 || profileIdx < 0 || getGamingMod().profileHasRayTracing(getGamingMod().games[gameIdx].profiles[profileIdx][1])) return;
    const next = String(sensibleProfile(gameIdx, profileIdx));
    if ([...gameProfile.options].some(option => option.value === next)) gameProfile.value = next;
  }
  // Otra calidad medida en la misma resolución, con lo que cuesta el PC en cada una.
  function syncQuickQuality(gameIdx, profileIdx, goal, metric) {
    const {profiles} = getGamingMod().games[gameIdx],
      same = sameResolution(gameIdx, profileIdx);
    syncQuickTip(gameIdx, profileIdx, goal, metric);
    quickQuality.hidden = same.length < 2;
    if (quickQuality.hidden) return;
    const focused = quickQualityChips.contains(document.activeElement);
    quickQualityChips.replaceChildren(
      ...same.map(index => {
        const cost = costOf(gameIdx, index, goal, metric);
        const chip = node('button', profiles[index][1].split(' · ')[0], 'game-chip');
        chip.type = 'button';
        chip.setAttribute('aria-pressed', String(index === profileIdx));
        if (cost) chip.append(' ', node('small', eur.format(cost.total / 100)));
        chip.addEventListener('click', () => {
          qualityPicked = true;
          gameGpu.value = '';
          switchToGameProfile(index);
        });
        return chip;
      })
    );
    if (focused) quickQualityChips.querySelector('[aria-pressed=true]')?.focus({preventScroll: true});
  }
  // Si unos FPS menos dejan el PC en la mitad o menos, se dice.
  const quickTip = $('#game-quick-tip');
  function syncQuickTip(gameIdx, profileIdx, goal, metric) {
    const lower = quickFps[quickFps.findIndex(button => button.dataset.quickFps === String(goal)) - 1]?.dataset.quickFps,
      now = lower && costOf(gameIdx, profileIdx, goal, metric),
      less = now && costOf(gameIdx, profileIdx, Number(lower), metric);
    quickTip.hidden = !less?.reached || less.total * 2 > now.total;
    if (quickTip.hidden) return;
    const change = node('button', 'Ver el de ' + lower + ' FPS', 'game-inline-reset');
    change.type = 'button';
    change.addEventListener('click', () => {
      const target = quickFps.find(button => button.dataset.quickFps === lower);
      target.click();
      target.focus();
    });
    quickTip.replaceChildren('Con ' + lower + ' FPS el PC cuesta ' + eur.format(less.total / 100) + '. ', change);
  }
  function applyQuick(resolution=quickRes.find(button=>button.getAttribute('aria-pressed')==='true')?.dataset.quickRes){
    const title=quickTitle.value;
    const test=[resolution,'1440p','1080p','4K'].map(value=>quickTest(title,value)).find(Boolean);
    if(!test)return;
    filters={query:'',resolution:'',rayTracing:'all',recentOnly:false,onlyMyGpu:false};
    gameSearch.value='';
    for(const select of extraSelects)select.value='';
    gameGpu.value='';
    applyGameFilters(true);
    gameTitle.value=String(test.index);
    updateGameProfiles();
    gameProfile.value=String(test.profile);
    qualityPicked=false;
    chooseQuality();
    updateCompanions();
  }
  quickTitle.addEventListener('change',()=>applyQuick());
  for(const button of quickRes)button.addEventListener('click',()=>applyQuick(button.dataset.quickRes));
  for(const button of quickFps)button.addEventListener('click',()=>{
    gameTarget.value=button.dataset.quickFps;
    if(selectedCompanions().length)return showGame();
    chooseQuality();
    updateCompanions();
  });
  $('#game-quick-back').addEventListener('click',()=>{setMode?.('gpu');quickTitle.focus();});

  function openGameFromCard(gameIndex,profileIndex,model){
    if(!getGamingMod())return;
    filters={query:'',resolution:'',rayTracing:'all',recentOnly:false,onlyMyGpu:false};
    gameSearch.value='';
    if(!gpuInit)initGpu();
    else applyGameFilters(false);
    const cardGoal=Number(cardTarget.value);
    if(Number.isFinite(cardGoal)&&cardGoal>0){
      const match=[...gameTarget.options].find(opt=>opt.value===String(cardGoal));
      if(match){
        gameTarget.value=match.value;
      }else{
        gameTarget.value='custom';
        gameTargetCustom.value=String(cardGoal);
      }
      syncCustomGoalVisibility();
    }
    gameMetric.value=cardMetric.value;
    gameTitle.value=String(gameIndex);
    updateGameProfiles();
    gameProfile.value=String(profileIndex);
    updateCompanions();
    gameGpu.value=model;
    setMode?.('gpu');
  }

  function switchToGameProfile(profileIndex,keepGpuModel){
    if(!getGamingMod())return;
    const gameIdx=currentGameIndex();
    if(gameIdx<0)return;
    const hasOption=[...gameProfile.options].some(opt=>opt.value===String(profileIndex));
    if(!hasOption){
      filters.resolution='';
      filters.rayTracing='all';
      applyGameFilters(true);
      if(currentGameIndex()!==gameIdx){
        gameTitle.value=String(gameIdx);
        updateGameProfiles();
      }
    }
    gameProfile.value=String(profileIndex);
    updateCompanions();
    if(keepGpuModel&&[...gameGpu.options].some(opt=>opt.value===keepGpuModel)){
      gameGpu.value=keepGpuModel;
      showGame();
    }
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
    if(extraClear)extraClear.hidden=selected.length===0;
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

  function syncMyGpuChip(){
    const myGpu=currentUserGpuModel();
    if(!myGpu){
      if(filters.onlyMyGpu)filters.onlyMyGpu=false;
      gameMyGpu.hidden=true;
      gameMyGpu.setAttribute('aria-pressed','false');
      return null;
    }
    gameMyGpu.hidden=false;
    gameMyGpu.textContent='Con mi '+myGpu;
    gameMyGpu.setAttribute('aria-pressed',String(filters.onlyMyGpu));
    return myGpu;
  }

  function syncFilterControls(){
    const myGpu=syncMyGpuChip();
    for(const btn of $$('[data-game-res]'))
      btn.setAttribute('aria-pressed',String(btn.dataset.gameRes===filters.resolution));
    for(const btn of $$('[data-game-rt]'))
      btn.setAttribute('aria-pressed',String(btn.dataset.gameRt===filters.rayTracing));
    gameRecent.setAttribute('aria-pressed',String(filters.recentOnly));
    const active=activeFilterCount();
    gameFiltersClear.hidden=active===0;
    const gamingMod=getGamingMod();
    if(!gamingMod)return myGpu;
    gameFilterCount.textContent=active
      ?filteredGames.length+' de '+gamingMod.games.length+(filteredGames.length===1?' prueba':' pruebas')
      :'';
    return myGpu;
  }

  function applyGameFilters(preserveGame=true){
    const gamingMod=getGamingMod();
    if(!gamingMod)return;
    const {labs,filterGames}=gamingMod;
    const myGpu=syncMyGpuChip();
    const previousGameIdx=preserveGame?currentGameIndex():-1;
    filteredGames=filterGames({
      query:filters.query,
      resolution:filters.resolution,
      rayTracing:filters.rayTracing,
      recentOnly:filters.recentOnly,
      gpuModel:filters.onlyMyGpu&&myGpu?myGpu:''
    });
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

  function showGameEvidence(pick,lab,metric,goal,currentGpuModel,gameIdx,profileIdx){
    const {qualityForModel,metricInfo,benchmarkDocumentationFor,gameProfileBreakdown}=getGamingMod();
    const results=$('#game-results-list');
    results.replaceChildren();
    const limiting=pick.results.length>1
      ?pick.results.reduce((a,b)=>a[metric]<=b[metric]?a:b)
      :null;
    for(const item of pick.results){
      const {game,profile,average,low}=item;
      const entry=node('div','','game-evidence'+(item===limiting?' is-limiting':''));
      const headRow=node('span','','game-evidence-head');
      const link=node('a',game.name);
      link.href=game.url;
      link.target='_blank';
      link.rel='noopener noreferrer';
      link.setAttribute('aria-label',game.name+' · prueba de '+lab.name+' (abre otra pestaña)');
      headRow.append(link);
      if(item===limiting)headRow.append(' ',node('span','Más exigente','game-badge game-badge-warn'));
      const score=metric==='average'?average:low;
      const state=goal==='max'?'':score>=goal?' · Alcanza el objetivo':' · Por debajo del objetivo';
      const quality=qualityForModel(profile[1],pick.model);
      entry.append(headRow,node('small',profile[0]+' · '+quality));
      if(pick.results.length>1)entry.append(node('span',fps(average)+' FPS medios · '+metricInfo(game).lowLabel+' de '+fps(low)+' FPS'+state));
      results.append(entry);
    }
    const game=pick.results[0].game;
    results.prepend(node('p','Referencia de '+lab.name+' · '+game.date));

    // En modo de un solo juego, muestra todas las resoluciones/ajustes medidos
    // para esa GPU dentro del mismo título y el impacto real del RT si existe.
    if(pick.results.length===1&&gameProfileBreakdown){
      const breakdown=gameProfileBreakdown(gameIdx,pick.model,{goal,metric,activeProfile:profileIdx});
      if(breakdown?.rtCounterpart){
        const rt=breakdown.rtCounterpart;
        const rtBtn=node('button','','game-rt-impact');
        rtBtn.type='button';
        rtBtn.dataset.profileIndex=String(rt.profileIndex);
        rtBtn.dataset.rtDir=rt.hasRayTracing?'on':'off';
        const heading=rt.hasRayTracing
          ?'Con Ray Tracing ('+rt.resolution+' · '+rt.quality+')'
          :'Sin Ray Tracing ('+rt.resolution+' · '+rt.quality+')';
        rtBtn.append(
          node('span',heading,'game-rt-title'),
          node('strong',signedPct(rt.avgPct)+' ('+signedFps(rt.avgDelta)+' FPS medios · '+fps(rt.average)+' FPS)','game-rt-delta '+(rt.avgDelta>=0?'is-up':'is-down'))
        );
        rtBtn.addEventListener('click',()=>switchToGameProfile(rt.profileIndex,pick.model));
        results.append(rtBtn);
      }
      if(breakdown&&breakdown.entries.length>1){
        const box=node('div','','game-profiles-box');
        box.append(node('p','Otros perfiles de '+game.name+' con '+pick.model+':','game-profiles-label'));
        const strip=node('div','','game-profiles-strip');
        strip.setAttribute('role','group');
        strip.setAttribute('aria-label','Otros perfiles medidos de '+game.name+' con '+pick.model);
        for(const item of breakdown.entries){
          const isCurrentProfile=item.profileIndex===profileIdx;
          const tile=node('button','','game-profile-tile'+(isCurrentProfile?' is-active':''));
          tile.type='button';
          tile.dataset.profileIndex=String(item.profileIndex);
          tile.dataset.meets=String(item.reaches);
          tile.setAttribute('aria-pressed',String(isCurrentProfile));
          tile.setAttribute('aria-label',item.resolution+' · '+item.quality+': '+fps(item.average)+' FPS medios, '+item.lowLabel+' '+fps(item.low)+' FPS');
          const top=node('span','','game-profile-top');
          top.append(node('strong',item.resolution));
          if(item.hasRayTracing)top.append(node('span','RT','game-badge game-badge-ref'));
          if(goal!=='max')top.append(node('span',item.reaches?'≥ '+goal:'< '+goal,'game-badge '+(item.reaches?'game-badge-ok':'game-badge-miss')));
          tile.append(
            top,
            node('span',item.quality,'game-profile-quality'),
            node('span',fps(item.average)+' / '+fps(item.low)+' FPS','game-profile-fps')
          );
          if(!isCurrentProfile)tile.addEventListener('click',()=>switchToGameProfile(item.profileIndex,pick.model));
          strip.append(tile);
        }
        box.append(strip);
        results.append(box);
      }
    }

    const allGamesBtn=node('button','Ver todos los juegos de '+pick.model,'game-inline-reset game-open-card');
    allGamesBtn.type='button';
    allGamesBtn.addEventListener('click',()=>openCardOverviewFor(pick.model,currentGpuModel&&currentGpuModel!==pick.model?currentGpuModel:''));
    results.append(allGamesBtn);
    $('#game-context').textContent=metricInfo(game).description+' La CPU y el modelo de GPU coinciden con la prueba. El montaje completo puede rendir de otra forma por la memoria, la variante de GPU y las actualizaciones. Los campos «No documentado» no los publica el medio en esta campaña.';
    $('#game-source').textContent=lab.name+' · '+game.date+' · CPU de la prueba: '+partName(realById.get(game.cpu));
    renderBenchmarkDoc(benchmarkDocumentationFor(pick.results,pick.model));
  }

  const gamingEuros = cents => (cents / 100).toFixed(2).replace('.', ',') + ' €';
  function updateCosts(options, metric, totals) {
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
      input.placeholder = totals.has(key) ? gamingEuros(totals.get(key)) : 'Total del PC (€)';
      input.maxLength=10;
      input.value=quotes.get(key)??'';
      input.dataset.build=key;
      input.setAttribute('aria-invalid',String(!!input.value&&!gamingCents(input.value)));
      label.append(input);
      costs.append(label);
    }
  }

  function renderGpuBars({options,pick,autoPick,manual,goal,metric,lowLabel,resolution,multi,profileQuality,currentGpuModel}){
    const {gpuVendor,gpuCardSpecs}=getGamingMod();
    const peakAvg=Math.max(...options.map(row=>row.average));
    const currentRow=currentGpuModel?options.find(row=>row.model===currentGpuModel):null;
    const refRow=currentRow??pick;
    const hasLine=goal!=='max'&&goal<=peakAvg;
    const targetPct=hasLine?Math.min(100,100*goal/peakAvg):null;

    const specsByModel=new Map(options.map(row=>[row.model,gpuCardSpecs?.(row.model)??null]));
    const vendorsPresent=['NVIDIA','AMD','Intel'].filter(v=>options.some(row=>gpuVendor(row.model)===v));
    if(chartFilter.vendor&&!vendorsPresent.includes(chartFilter.vendor))chartFilter.vendor='';
    const vramTiers=[12,16].filter(tier=>
      options.some(row=>(specsByModel.get(row.model)?.vramGb??0)>=tier)&&
      options.some(row=>(specsByModel.get(row.model)?.vramGb??0)<tier)
    );
    if(chartFilter.minVram&&!vramTiers.includes(chartFilter.minVram))chartFilter.minVram=0;
    const hasBelowGoal=goal!=='max'&&options.some(row=>row[metric]<goal);
    const hasReachedGoal=goal!=='max'&&options.some(row=>row[metric]>=goal);
    if(chartFilter.onlyReached&&(goal==='max'||!hasReachedGoal))chartFilter.onlyReached=false;

    const visible=[...options]
      .filter(row=>(!chartFilter.vendor||gpuVendor(row.model)===chartFilter.vendor)&&
        (!chartFilter.minVram||(specsByModel.get(row.model)?.vramGb??0)>=chartFilter.minVram)&&
        (!chartFilter.onlyReached||row[metric]>=goal))
      .sort((a,b)=>b[metric]-a[metric]||b.average-a.average);

    barsSection.hidden=false;
    const title=node('h3','Comparativa de FPS · '+(visible.length===options.length?options.length+' gráficas':visible.length+' de '+options.length+' gráficas'),'game-bars-title');
    const subtitle=node('p',resolution+(multi?' · Peor resultado entre los juegos elegidos':' · '+profileQuality)+' · Pulsa cualquier gráfica para probarla en el montaje.','game-bars-sub');

    const legend=node('div','','game-bars-legend');
    legend.append(
      node('span','FPS medios','game-legend-item game-legend-avg'),
      node('span',lowLabel,'game-legend-item game-legend-low')
    );
    if(goal!=='max'){
      legend.append(node('span',hasLine?'Objetivo: '+goal+' FPS':'Objetivo: '+goal+' FPS (supera el máx. medido)','game-legend-item game-legend-goal'));
    }
    if(currentRow){
      legend.append(node('span','Tu GPU: '+currentRow.model+' · '+fps(currentRow.average)+' / '+fps(currentRow.low)+' FPS','game-legend-item game-legend-current'));
    }else if(getChosen().gpu&&realById.has(getChosen().gpu)){
      legend.append(node('span','Tu GPU actual no figura en esta prueba · Dif. % frente a '+pick.model,'game-legend-item game-legend-absent'));
    }else if(refRow){
      legend.append(node('span','Dif. % frente a '+refRow.model,'game-legend-item game-legend-absent'));
    }

    const toolbar=node('div','','game-bars-toolbar');
    if(vendorsPresent.length>1){
      const group=node('div','','game-chip-group');
      group.setAttribute('role','group');
      group.setAttribute('aria-label','Filtrar gráficas por fabricante');
      for(const [value,label] of [['','Todas'],...vendorsPresent.map(v=>[v,v])]){
        const chip=node('button',label,'game-chip');
        chip.type='button';
        chip.dataset.chartVendor=value;
        chip.setAttribute('aria-pressed',String(chartFilter.vendor===value));
        chip.addEventListener('click',()=>{
          chartFilter.vendor=value;
          renderGpuBars({options,pick,autoPick,manual,goal,metric,lowLabel,resolution,multi,profileQuality,currentGpuModel});
        });
        group.append(chip);
      }
      toolbar.append(group);
    }
    if(vramTiers.length){
      const vramGroup=node('div','','game-chip-group');
      vramGroup.setAttribute('role','group');
      vramGroup.setAttribute('aria-label','Filtrar gráficas por memoria VRAM');
      for(const [val,label] of [[0,'Toda VRAM'],...vramTiers.map(t=>[t,'≥ '+t+' GB'])]){
        const chip=node('button',label,'game-chip');
        chip.type='button';
        chip.dataset.chartVram=String(val);
        chip.setAttribute('aria-pressed',String(chartFilter.minVram===val));
        chip.addEventListener('click',()=>{
          chartFilter.minVram=val;
          renderGpuBars({options,pick,autoPick,manual,goal,metric,lowLabel,resolution,multi,profileQuality,currentGpuModel});
        });
        vramGroup.append(chip);
      }
      toolbar.append(vramGroup);
    }
    if(hasBelowGoal&&hasReachedGoal){
      const onlyGoal=node('button','Solo ≥ '+goal+' FPS','game-chip');
      onlyGoal.type='button';
      onlyGoal.id='game-chart-only-reached';
      onlyGoal.setAttribute('aria-pressed',String(chartFilter.onlyReached));
      onlyGoal.addEventListener('click',()=>{
        chartFilter.onlyReached=!chartFilter.onlyReached;
        renderGpuBars({options,pick,autoPick,manual,goal,metric,lowLabel,resolution,multi,profileQuality,currentGpuModel});
      });
      toolbar.append(onlyGoal);
    }

    barsHead.replaceChildren(title,subtitle,legend,...(toolbar.childNodes.length?[toolbar]:[]));

    barsList.replaceChildren();
    if(!visible.length){
      barsList.append(node('p','Ninguna gráfica coincide con el filtro de la tabla.','game-bars-empty'));
      return;
    }
    for(const row of visible){
      const isPick=row===pick;
      const isCurrent=row===currentRow;
      const meets=goal==='max'||row[metric]>=goal;
      const specs=specsByModel.get(row.model);
      const btn=node('button','','game-bar-row'+(isPick?' game-pick':'')+(isCurrent?' game-current':''));
      btn.type='button';
      btn.dataset.gpu=row.model;
      if(specs?.vramGb)btn.dataset.vram=String(specs.vramGb);
      btn.dataset.meets=String(meets);
      btn.setAttribute('aria-pressed',String(isPick));
      btn.setAttribute('aria-label','Elegir '+row.model+(specs?.vramGb?' ('+specs.vramGb+' GB)':'')+': '+fps(row.average)+' FPS medios, '+lowLabel+' '+fps(row.low)+' FPS'+(isCurrent?', tu GPU actual':'')+(isPick?', seleccionada':''));

      const nameCol=node('span','','game-bar-name');
      nameCol.append(node('span',row.model,'game-bar-model'));
      const badges=node('span','','game-bar-badges');
      if(specs?.vramGb)badges.append(node('span',specs.vramGb+' GB','game-badge game-badge-socket'));
      if(isPick)badges.append(node('span',manual?'Elegida':'Recomendada','game-badge game-badge-pick'));
      else if(row===autoPick&&manual)badges.append(node('span','Auto','game-badge game-badge-auto'));
      if(isCurrent)badges.append(node('span','Tu GPU','game-badge game-badge-current'));
      const stab=getGamingMod().frametimeStability(row.average,row.low);
      if(stab?.tier==='irregular')badges.append(node('span','Caídas '+stab.pct+' %','game-badge game-badge-warn'));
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
      values.append(
        node('strong',fps(row.average),metric==='average'?'is-primary':''),
        node('small',fps(row.low),metric==='low'?'is-primary':'')
      );
      if(refRow&&row!==refRow&&refRow[metric]>0){
        const relPct=100*(row[metric]-refRow[metric])/refRow[metric];
        const deltaEl=node('span',signedPct(relPct),'game-bar-delta '+(relPct>0.5?'is-up':relPct<-0.5?'is-down':'is-flat'));
        deltaEl.title=refRow===currentRow?'Frente a tu '+refRow.model:'Frente a '+refRow.model;
        values.append(deltaEl);
      }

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
    const {games,gamingPlan,gamingCents,gamingBuildKey,budgetPlan,metricInfo,labs,gpuModelForPart,adaptGpuBuild,compareWithCurrentGpu,frametimeStability}=gamingMod;
    syncCustomGoalVisibility();
    syncMyGpuChip();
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
    syncQuick();
    const game=games[gameIdx], goal=resolvedGoal(), metric=gameMetric.value;
    syncQuickQuality(gameIdx, profileIdx, goal, metric);
    const all=gamingPlan(gameIdx,profileIdx,goal,metric,selectedCompanions());
    const limited=limitInput.value.trim()!=='', limit=gamingCents(limitInput.value);
    // Cada gráfica, con un PC equilibrado de ofertas del día en lugar del equipo de la prueba.
    const pcs = new Map();
    for (const row of all?.options ?? []) {
      const pc = proposal().pc(row.model, goal);
      if (pc) {
        row.build = pc.build;
        pcs.set(row, pc);
      }
    }
    const best = all && proposal().choose(all.options, goal, metric);
    if (best) all.pick = best;
    const totals = new Map();
    for (const [row, {basket}] of pcs) if (basket.picks.every(Boolean)) totals.set(gamingBuildKey(row.build), basket.total);
    updateCosts(all?.options ?? [], metric, totals);
    for (const [key, value] of quotes) if (value.trim()) totals.set(key, gamingCents(value));
    const plan=limited?budgetPlan(all,limit,totals,goal,metric):all;
    const invalid=costs.querySelector('[aria-invalid=true]');
    limitInput.setAttribute('aria-invalid',String(limited&&!limit));
    $('#game-cost-guide').textContent=realById.get(game.cpu).model+' · '+(metric==='average'?'FPS medios':metricInfo(game).lowLabel)+
      '. Cada PC cuenta las ofertas del día; si escribes un importe, manda el tuyo. Deja el límite vacío para comparar todas las gráficas.';
    $('#game-budget-status').textContent=(invalid?'Revisa los importes marcados. Usa números positivos con hasta dos decimales. ':'')+
      (!limited?'':!limit?'Introduce un límite positivo con hasta dos decimales.':
        (plan?.options.length ?? 0) + ' de ' + (all?.options.length ?? 0) + ' montajes dentro de ' + eur.format(limit / 100) + '.');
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
    const stability=frametimeStability(pick.average,pick.low);
    for(const [name,value,sub] of [['FPS medios',pick.average,null],[lowLabel,pick.low,stability]]){
      const stat=node('div');
      stat.append(node('strong',fps(value)),node('span',name));
      if(sub){
        const tag=node('small',sub.label,'game-stability');
        tag.dataset.tier=sub.tier;
        stat.append(tag);
      }
      stats.append(stat);
    }
    answer.dataset.reached=String(reached);
    const outcome=goal==='max'?(reached?'Mayor rendimiento medido según '+label+'.':
      'A '+fps(options.at(-1)[metric]-pick[metric])+' FPS del máximo en '+label+'.'):reached?
      'Objetivo de '+goal+' FPS alcanzado en '+(multi?'todos los juegos.':'la prueba.'):
      'Faltan '+fps(goal-pick[metric])+' FPS para llegar a '+goal+' FPS.';
    const limitingGame=multi?pick.results.reduce((a,b)=>a[metric]<=b[metric]?a:b):null;
    const specLine=formatGpuSpecsText(pick.model);
    const answerNodes=[node('h3',pick.model+' · '+resolution)];
    if(specLine)answerNodes.push(node('p',specLine,'game-spec-line'));
    answerNodes.push(stats,node('strong',outcome),
      node('p',multi?'Limitado por '+limitingGame.game.name+' ('+fps(limitingGame[metric])+' FPS). Cada cifra muestra el valor más bajo entre los juegos elegidos según '+label+'.':
        manual?'Resultados de la gráfica elegida.':goal==='max'||!reached?'Mejor resultado entre las gráficas comparadas.':
          best?'La forma más barata hoy de alcanzarlo.':'Resultado más cercano al objetivo entre los que lo alcanzan.'));
    answer.replaceChildren(...answerNodes);
    if(limited){
      const reason=manual?'Selección manual.':goal!=='max'&&reached?'El menor coste entre los que alcanzan el objetivo.':'El mayor rendimiento dentro del presupuesto.';
      const desc=[...answer.querySelectorAll('p')].at(-1);
      if(desc)desc.textContent=reason+(multi?' Limitado por '+limitingGame.game.name+' ('+fps(limitingGame[metric])+' FPS).':'');
      answer.append(node('p', 'Total de ' + eur.format(pick.cents / 100) + ' · Quedan ' + eur.format((limit - pick.cents) / 100) + '.'));
    }

    const chosen=getChosen();
    const currentGpuModel=gpuModelForPart(chosen.gpu);
    const currentRow=currentGpuModel?options.find(row=>row.model===currentGpuModel):null;
    const cmp=compareWithCurrentGpu(pick,currentRow,goal,metric);
    if(cmp){
      const vsBox=node('div','','game-vs-mine');
      if(cmp.same){
        vsBox.dataset.tone='same';
        vsBox.textContent='Coincide con tu GPU actual ('+currentRow.model+').';
      }else if(cmp.currentReachesTarget&&cmp.slower){
        vsBox.dataset.tone='already';
        vsBox.append(node('span','Tu '+currentRow.model+' actual ya alcanza '+fps(currentRow[metric])+' FPS (+'+fps(cmp.currentMargin)+' sobre '+goal+' FPS) en esta prueba. '));
        const jump=node('button','Ver mi '+currentRow.model,'game-inline-reset');
        jump.type='button';
        jump.addEventListener('click',()=>{gameGpu.value=currentRow.model;showGame();});
        vsBox.append(jump);
      }else{
        vsBox.dataset.tone=cmp.upgrade?'up':'down';
        vsBox.append(node('span','Frente a tu '+currentRow.model+' ('+fps(currentRow.average)+' / '+fps(currentRow.low)+' FPS): '+
          signedFps(cmp.avgDelta)+' FPS ('+signedPct(cmp.avgPct)+') en media · '+
          signedFps(cmp.lowDelta)+' FPS ('+signedPct(cmp.lowPct)+') en '+lowLabel+'.'));
      }
      answer.append(vsBox);
    }

    showGameEvidence(pick,lab,metric,goal,currentGpuModel,gameIdx,profileIdx);
    const pc = pcs.get(pick),
      instead = pc?.instead ? {...pc.instead, by: pc.model} : null;
    const adapted = adaptGpuBuild(chosen, pick.model, {
      testCpu: game.cpu,
      gpu: pc?.parts.find(part => part.type === 'gpu').id,
      psus: proposal().pricedPsus()
    });
    const testDisclaimer=adapted&&adapted.sameCpuAsTest===false
      ?'Tu procesador ('+partName(realById.get(chosen.cpu))+') difiere del de la prueba ('+partName(realById.get(game.cpu))+'); los FPS medidos corresponden al equipo del benchmark.'
      :'Conserva tu configuración actual compatible con la gráfica elegida.';
    renderProposal({
      newBuild:pick.build,
      newNotes: [
        pc
          ? 'FPS medidos con un ' + partName(realById.get(game.cpu)) + '; con otro procesador pueden ser algo menores.'
          : 'Sin conflictos básicos.',
        'Revisa la BIOS antes de comprar.',
        ...pick.warnings
      ].join(' '),
      adapted,
      testDisclaimer,
      instead
    });

    if(gamingBuild){
      // La medición pertenece a la gráfica probada, incluso si se ofrece otra.
      const summary=$('#game-goal-summary');
      const profile=limitingGame?.profile??game.profiles[profileIdx];
      const detail=[pick.model,limitingGame?.game.name,profile[0],gamingMod.qualityForModel(profile[1],pick.model)].filter(Boolean);
      summary.dataset.reached=String(reached);
      summary.replaceChildren(
        node('strong',fps(pick[metric])+' FPS · '+(goal==='max'?outcome:reached?'Objetivo de '+goal+' FPS alcanzado':'No se alcanzan los '+goal+' FPS')),
        node('small',label+' en la prueba · '+detail.join(' · '))
      );
      summary.hidden=false;
    }

    const activeProposalBuild=gamingBuild;
    const activeChanged=new Set(activeProposalBuild?Object.keys(categories).filter(type=>activeProposalBuild[type]!==chosen[type]):[]);
    const summaryMetrics=multi
      ?pick.results.map(r=>r.game.name+' ('+r.profile[0]+' · '+gamingMod.qualityForModel(r.profile[1],pick.model)+'): '+fps(r.average)+' FPS medios · '+metricInfo(r.game).lowLabel+': '+fps(r.low)+' FPS')
      :[
        'Perfil: '+resolution+' · '+gamingMod.qualityForModel(profileQuality,pick.model),
        'FPS medios: '+fps(pick.average)+' FPS · '+lowLabel+': '+fps(pick.low)+' FPS'+(stability?' · '+stability.label:'')
      ];
    if(cmp&&!cmp.same)summaryMetrics.push('Frente a tu '+currentRow.model+': '+signedFps(cmp.avgDelta)+' FPS ('+signedPct(cmp.avgPct)+') en media');
    lastSummaryPayload={
      title:pick.model+' en '+game.name+(multi?' (+'+(pick.results.length-1)+(pick.results.length===2?' juego':' juegos')+')':'')+' ('+resolution+')',
      headline:outcome,
      metrics:summaryMetrics,
      source:lab.name+' ('+game.date+')',
      url:[...new Set(pick.results.map(r=>r.game.url))].join(' · '),
      proposalLabel:proposalMode==='adapt'?'Adaptar mi PC:':'Propuesta de montaje (8 piezas):',
      parts:activeProposalBuild?Object.entries(categories).map(([type,t])=>[t,partName(realById.get(activeProposalBuild[type])),activeChanged.has(type)]):[]
    };

    renderGpuBars({options,pick,autoPick:plan.pick,manual:Boolean(manual),goal,metric,lowLabel,resolution,multi,profileQuality,currentGpuModel});

    const chart=$('#game-chart');
    chart.replaceChildren(node('p',label+' · '+resolution+(multi?' · Peor resultado por gráfica':' · '+pick.results[0].profile[1])));
    renderGpuComparison(chart,options,pick,lowLabel);
  }

  // ---- Modo «Rendimiento de una GPU» ----
  function syncCardFilterControls(){
    for(const btn of $$('[data-card-res]'))
      btn.setAttribute('aria-pressed',String(btn.dataset.cardRes===cardFilters.resolution));
    for(const btn of $$('[data-card-rt]'))
      btn.setAttribute('aria-pressed',String(btn.dataset.cardRt===cardFilters.rayTracing));
    cardRecent.setAttribute('aria-pressed',String(cardFilters.recentOnly));
    cardFiltersClear.hidden=activeCardFilterCount()===0;
  }

  function initCard(){
    const gamingMod=getGamingMod();
    if(cardInit||!gamingMod)return;
    cardInit=true;
    const models=[...gamingMod.gpuModels()].sort((a,b)=>a.localeCompare(b,'es'));
    cardGpu.replaceChildren(...models.map(model=>node('option',model)));
    const none=node('option','Sin comparar');
    none.value='';
    cardVs.replaceChildren(none,...models.map(model=>node('option',model)));
    const myGpu=currentUserGpuModel();
    cardGpu.value=myGpu&&models.includes(myGpu)?myGpu:models.includes('RTX 5070')?'RTX 5070':models[0];
    cardVs.value='';
    syncCardFilterControls();
    if(!applyInitialUrlState('card'))showCard();
  }

  function renderCardQuickHint(model,vsModel){
    cardQuickHint.replaceChildren();
    const myGpu=currentUserGpuModel();
    if(myGpu&&myGpu!==model){
      const viewMine=node('button','Ver mi '+myGpu,'game-inline-reset');
      viewMine.type='button';
      viewMine.addEventListener('click',()=>{cardGpu.value=myGpu;if(cardVs.value===myGpu)cardVs.value='';showCard();});
      cardQuickHint.append(viewMine);
      if(vsModel!==myGpu){
        const cmpMine=node('button','Comparar frente a mi '+myGpu,'game-inline-reset');
        cmpMine.type='button';
        cmpMine.addEventListener('click',()=>{cardVs.value=myGpu;showCard();});
        cardQuickHint.append(cmpMine);
      }
    }
    if(vsModel){
      const swap=node('button','⇄ Intercambiar '+model+' y '+vsModel,'game-inline-reset');
      swap.type='button';
      swap.addEventListener('click',()=>{
        cardGpu.value=vsModel;
        cardVs.value=model;
        showCard();
      });
      cardQuickHint.append(swap);
    }
  }

  function showCard(){
    lastViewMode='card';
    const gamingMod=getGamingMod();
    if(!gamingMod)return;
    const {gpuPerformanceOverview,gpuOverviewCsv,adaptGpuBuild,frametimeStability,labs}=gamingMod;
    syncCardFilterControls();
    const model=cardGpu.value;
    if(cardVs.value===model)cardVs.value='';
    const vsModel=cardVs.value;
    const target=Number(cardTarget.value)||60;
    const metric=cardMetric.value;
    const sort=cardSort.value;
    renderCardQuickHint(model,vsModel);

    const overview=gpuPerformanceOverview(model,{
      query:cardFilters.query,
      resolution:cardFilters.resolution,
      rayTracing:cardFilters.rayTracing,
      recentOnly:cardFilters.recentOnly,
      target,metric,compareModel:vsModel,sort
    });
    const answer=$('#game-answer'), results=$('#game-results-list');
    if(!overview){
      renderProposal({newBuild:null,newNotes:'',adapted:null});
      answer.textContent='Selecciona una tarjeta gráfica para ver sus pruebas.';
      barsSection.hidden=true;
      return;
    }

    const chosen=getChosen();
    const pc = proposal().pc(model, target),
      instead = pc?.instead ? {...pc.instead, by: pc.model} : null;
    const adapted = adaptGpuBuild(chosen, model, {
      testCpu: overview.testCpu,
      gpu: pc?.parts.find(part => part.type === 'gpu').id,
      psus: proposal().pricedPsus()
    });
    const testDisclaimer=adapted&&adapted.sameCpuAsTest===false
      ?'Cada prueba usa el procesador documentado de su campaña (p. ej. '+partName(realById.get(overview.testCpu))+'); tu procesador actual ('+partName(realById.get(chosen.cpu))+') puede dar cifras distintas.'
      :'Conserva tu configuración actual compatible con '+model+'.';
    renderProposal({
      newBuild: pc?.build ?? overview.build,
      newNotes:['Sin conflictos básicos. Revisa la BIOS antes de comprar.',...overview.warnings].join(' '),
      adapted,
      testDisclaimer,
      instead
    });
    const activeCardBuild=gamingBuild;
    const activeCardChanged=new Set(activeCardBuild?Object.keys(categories).filter(type=>activeCardBuild[type]!==chosen[type]):[]);
    lastSummaryPayload={
      title:'Rendimiento de '+model+(vsModel?' frente a '+vsModel:''),
      headline:overview.total
        ?(vsModel?model+' supera a '+vsModel+' en '+overview.fasterCount+' de '+overview.total+' pruebas comunes.'
          :overview.reachedCount+' de '+overview.total+' pruebas alcanzan '+target+' FPS ('+(metric==='low'?'métrica baja':'FPS medios')+').')
        :'Sin pruebas con los filtros activos.',
      metrics:[
        ...(overview.minRow?['Prueba más exigente: '+overview.minRow.game.name+' ('+overview.minRow.resolution+') · '+fps(overview.minRow[metric])+' FPS']:[]),
        ...(overview.maxRow&&overview.maxRow!==overview.minRow?['Mayor rendimiento: '+overview.maxRow.game.name+' ('+overview.maxRow.resolution+') · '+fps(overview.maxRow[metric])+' FPS']:[])
      ],
      source:'ComputerBase, TechSpot y KitGuru (mediciones por campaña)',
      url:buildShareUrl()??'',
      proposalLabel:proposalMode==='adapt'?'Adaptar mi PC:':'Propuesta de montaje (8 piezas):',
      parts:activeCardBuild?Object.entries(categories).map(([type,t])=>[t,partName(realById.get(activeCardBuild[type])),activeCardChanged.has(type)]):[]
    };

    const metricName=metric==='low'?'métrica baja':'FPS medios';
    const ratioPct=overview.total?Math.round(100*overview.reachedCount/overview.total):0;
    answer.dataset.reached=String(overview.total>0&&overview.reachedCount>0);

    const stats=node('div','','game-stats');
    const s1=node('div');
    s1.append(node('strong',overview.reachedCount+' / '+overview.total),node('span','Cumplen ≥ '+target+' FPS'),node('small',overview.total?ratioPct+' % en '+metricName:'Sin pruebas con estos filtros'));
    stats.append(s1);
    if(overview.minRow){
      const s2=node('div');
      s2.append(node('strong',fps(overview.minRow[metric])),node('span','Prueba más exigente'),node('small',overview.minRow.game.name+' · '+overview.minRow.resolution));
      stats.append(s2);
    }
    if(overview.maxRow&&overview.maxRow!==overview.minRow){
      const s3=node('div');
      s3.append(node('strong',fps(overview.maxRow[metric])),node('span','Mayor rendimiento'),node('small',overview.maxRow.game.name+' · '+overview.maxRow.resolution));
      stats.append(s3);
    }

    const headline=overview.total===0
      ?'Ninguna prueba coincide con los filtros actuales.'
      :vsModel
        ?model+' supera a '+vsModel+' en '+overview.fasterCount+' de '+overview.total+' pruebas comunes ('+metricName+').'
        :overview.reachedCount+' de '+overview.total+' pruebas medidas alcanzan '+target+' FPS en '+metricName+'.';
    const resSummary=gamingMod.gpuResolutionSummary?.(overview)??{byResolution:[],compareRange:null};
    const cardSpecLine=formatGpuSpecsText(model);
    const cardAnswerNodes=[node('h3',model+(vsModel?' frente a '+vsModel:''))];
    if(cardSpecLine)cardAnswerNodes.push(node('p',cardSpecLine,'game-spec-line'));
    cardAnswerNodes.push(stats,node('strong',headline));
    if(resSummary.compareRange){
      cardAnswerNodes.push(node('p','Rango observado en '+overview.total+' pruebas comunes: de '+signedPct(resSummary.compareRange.minPct)+' a '+signedPct(resSummary.compareRange.maxPct)+' (sin promediar campañas).','card-compare-range'));
    }
    cardAnswerNodes.push(node('p','Cada fila muestra una medición real de su campaña, sin promediar juegos ni mezclar metodologías. Pulsa cualquier juego para ver todas las gráficas y su documentación.'));
    if(resSummary.byResolution.length>1){
      const resGrid=node('div','','card-res-grid');
      resGrid.setAttribute('role','group');
      resGrid.setAttribute('aria-label','Resumen por resolución');
      for(const item of resSummary.byResolution){
        const btn=node('button','','card-res-tile');
        btn.type='button';
        btn.dataset.cardResJump=item.resolution;
        btn.setAttribute('aria-label',item.resolution+': '+item.reachedCount+' de '+item.total+' pruebas alcanzan '+target+' FPS (entre '+fps(item.minValue)+' y '+fps(item.maxValue)+' FPS). Filtrar por '+item.resolution);
        btn.append(
          node('strong',item.resolution),
          node('span',item.reachedCount+' / '+item.total+' ≥ '+target+' FPS'),
          node('small',fps(item.minValue)+'–'+fps(item.maxValue)+' FPS')
        );
        btn.addEventListener('click',()=>{
          cardFilters.resolution=item.resolution;
          showCard();
        });
        resGrid.append(btn);
      }
      cardAnswerNodes.push(resGrid);
    }
    answer.replaceChildren(...cardAnswerNodes);

    const csvBtn=node('button','Descargar CSV · '+overview.total+(overview.total===1?' prueba':' pruebas'),'button muted');
    csvBtn.type='button';
    csvBtn.disabled=!overview.total;
    csvBtn.addEventListener('click',()=>{
      downloadLocalFile(gpuOverviewCsv(overview),'text/csv;charset=utf-8','PiezaClave-'+model.replace(/\s+/g,'-')+'.csv');
      onBenchmarkCsvExported({source:'card'});
    });
    results.replaceChildren(csvBtn);
    $('#game-source').textContent='Este resumen reúne mediciones reales de distintas campañas de ComputerBase, TechSpot y KitGuru para '+model+'.';
    renderBenchmarkDoc([
      ['Gráfica consultada',model],
      ['Referencia comparada',vsModel||'Ninguna (solo mediciones propias)'],
      ['Pruebas mostradas',String(overview.total)],
      ['Regla de comparación',vsModel?'Solo se muestran perfiles donde ambas GPU se midieron en la misma campaña y ajustes':'Sin promedios entre juegos: cada fila conserva su propia campaña y resolución']
    ]);
    $('#game-context').textContent='Pulsa cualquier fila de la lista inferior para abrir ese juego en «Gráficas por FPS» con el equipo de prueba, drivers y enlace exacto a la fuente.';

    if(!overview.total){
      barsSection.hidden=false;
      barsHead.replaceChildren(node('h3','Sin pruebas con estos filtros','game-bars-title'));
      const clearBtn=node('button','Limpiar filtros','button muted');
      clearBtn.type='button';
      clearBtn.addEventListener('click',clearCardFilters);
      barsList.replaceChildren(node('p','Prueba quitando algún filtro de resolución, Ray Tracing o gráfica de comparación.','game-bars-empty'),clearBtn);
      return;
    }

    const peakAvg=Math.max(...overview.rows.map(row=>Math.max(row.average,row.compare?.average??0)));
    const hasLine=target<=peakAvg;
    const targetPct=hasLine?Math.min(100,100*target/peakAvg):null;
    const visibleRows=cardFilters.reach==='pass'?overview.rows.filter(r=>r.reaches)
      :cardFilters.reach==='miss'?overview.rows.filter(r=>!r.reaches)
      :overview.rows;

    barsSection.hidden=false;
    const title=node('h3','Rendimiento de '+model+' · '+(visibleRows.length===overview.total?overview.total+(overview.total===1?' prueba':' pruebas'):visibleRows.length+' de '+overview.total+' pruebas'),'game-bars-title');
    const sub=node('p',(vsModel?'Solo pruebas comunes con '+vsModel+' en la misma campaña. ':'')+'Pulsa cualquier juego para abrir la comparativa completa de gráficas.','game-bars-sub');
    const legend=node('div','','game-bars-legend');
    legend.append(
      node('span','FPS medios ('+model+')','game-legend-item game-legend-avg'),
      node('span','Métrica baja','game-legend-item game-legend-low'),
      node('span',hasLine?'Objetivo: '+target+' FPS':'Objetivo: '+target+' FPS (supera el máx. mostrado)','game-legend-item game-legend-goal')
    );
    if(vsModel)legend.append(node('span','Referencia: '+vsModel,'game-legend-item game-legend-ref'));

    const cardToolbar=node('div','','game-bars-toolbar');
    const reachGroup=node('div','','game-chip-group');
    reachGroup.setAttribute('role','group');
    reachGroup.setAttribute('aria-label','Filtrar juegos por cumplimiento del objetivo');
    for(const [val,label] of [['all','Todas ('+overview.total+')'],['pass','≥ '+target+' FPS ('+overview.reachedCount+')'],['miss','< '+target+' FPS ('+(overview.total-overview.reachedCount)+')']]){
      const chip=node('button',label,'game-chip');
      chip.type='button';
      chip.dataset.cardReach=val;
      chip.setAttribute('aria-pressed',String(cardFilters.reach===val));
      chip.addEventListener('click',()=>{cardFilters.reach=val;showCard();});
      reachGroup.append(chip);
    }
    cardToolbar.append(reachGroup);
    barsHead.replaceChildren(title,sub,legend,cardToolbar);

    barsList.replaceChildren();
    if(!visibleRows.length){
      barsList.append(node('p','Ninguna prueba en este subgrupo.','game-bars-empty'));
      return;
    }
    for(const row of visibleRows){
      const lab=labs[row.game.lab]?.name??row.game.lab;
      const btn=node('button','','game-bar-row card-game-row');
      btn.type='button';
      btn.dataset.gameIndex=String(row.gameIndex);
      btn.dataset.profileIndex=String(row.profileIndex);
      btn.dataset.meets=String(row.reaches);
      btn.setAttribute('aria-label','Abrir '+row.game.name+' ('+row.resolution+'): '+fps(row.average)+' FPS medios, '+row.lowLabel+' '+fps(row.low)+' FPS');

      const nameCol=node('span','','game-bar-name');
      nameCol.append(
        node('span',row.game.name,'game-bar-model'),
        node('span',row.resolution+' · '+row.quality+' · '+lab+' '+row.game.date,'card-game-meta')
      );
      const badges=node('span','','game-bar-badges');
      badges.append(node('span',row.reaches?'≥ '+target+' FPS':'< '+target+' FPS','game-badge '+(row.reaches?'game-badge-ok':'game-badge-miss')));
      const rowStab=frametimeStability(row.average,row.low);
      if(rowStab?.tier==='irregular')badges.append(node('span','Caídas '+rowStab.pct+' %','game-badge game-badge-warn'));
      nameCol.append(badges);

      const track=node('span','','game-bar-track');
      track.setAttribute('aria-hidden','true');
      const avgBar=node('span','','game-bar-fill game-bar-avg'+(metric==='average'?' is-primary':''));
      avgBar.style.width=(100*row.average/peakAvg)+'%';
      const lowBar=node('span','','game-bar-fill game-bar-low'+(metric==='low'?' is-primary':''));
      lowBar.style.width=(100*row.low/peakAvg)+'%';
      track.append(avgBar,lowBar);
      if(row.compare){
        const refBar=node('span','','game-bar-fill game-bar-ref');
        refBar.style.width=(100*row.compare[metric]/peakAvg)+'%';
        track.append(refBar);
      }
      if(hasLine){
        const line=node('span','','game-target-line');
        line.style.left=targetPct+'%';
        track.append(line);
      }

      const values=node('span','','game-bar-values');
      values.append(
        node('strong',fps(row.average),metric==='average'?'is-primary':''),
        node('small',fps(row.low),metric==='low'?'is-primary':'')
      );
      if(row.compare){
        const pct=metric==='low'?row.compare.lowPct:row.compare.avgPct;
        const deltaEl=node('span',signedPct(pct),'game-bar-delta '+(pct>0.5?'is-up':pct<-0.5?'is-down':'is-flat'));
        deltaEl.title=vsModel+': '+fps(row.compare.average)+' / '+fps(row.compare.low)+' FPS';
        values.append(deltaEl);
      }

      btn.append(nameCol,track,values);
      btn.addEventListener('click',()=>openGameFromCard(row.gameIndex,row.profileIndex,model));
      barsList.append(btn);
    }
  }

  function clearCardFilters(){
    cardFilters={query:'',resolution:'',rayTracing:'all',recentOnly:false,reach:'all'};
    cardSearch.value='';
    showCard();
  }

  // ---- Modo «Comparar procesadores» ----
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
    const names=test.processors.map((id,i)=>test.processorLabels?.[i]??cpuName(id));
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

  function renderCpuMyHint(cpuCatalog,activeGameIdx,activeSeriesIdx){
    const chosenCpu=getChosen().cpu;
    cpuMyHint.replaceChildren();
    if(!chosenCpu||!realById.has(chosenCpu))return;
    const activeTest=cpuCatalog[activeGameIdx]?.tests[activeSeriesIdx];
    if(activeTest?.processors.includes(chosenCpu))return;
    const matches=[];
    for(const [g,game] of cpuCatalog.entries()){
      for(const [s,test] of game.tests.entries()){
        if(test.processors.includes(chosenCpu))matches.push({g,s,name:game.name,label:test.label});
      }
    }
    if(!matches.length)return;
    cpuMyHint.append(node('span','Tu '+cpuName(chosenCpu)+' sí aparece en: '));
    for(const item of matches.slice(0,3)){
      const btn=node('button',item.name,'game-inline-reset');
      btn.type='button';
      btn.addEventListener('click',()=>{
        cpuGame.selectedIndex=item.g;
        updateCpuSeries();
        if(cpuSeries.selectedIndex!==item.s){
          cpuSeries.selectedIndex=item.s;
          updateCpuOptions();
        }
        const test=cpuCatalog[item.g].tests[item.s];
        const idx=test.processors.indexOf(chosenCpu);
        if(idx>=0)selectCpuIndex(idx);
      });
      cpuMyHint.append(btn);
    }
  }

  function renderCpuBars({scores,from,to,lowLabel,gameName,resolution,quality,gpuName}){
    const chosen=getChosen();
    const chosenCpu=chosen.cpu;
    const mySocket=realById.get(chosenCpu)?.spec?.socket??realById.get(chosen.board)?.spec?.socket??null;
    const peakAvg=Math.max(...scores.map(score=>score.average));
    const currentScore=scores.find(score=>score.id===chosenCpu);
    const socketsPresent=[...new Set(scores.map(s=>s.socket).filter(Boolean))];
    if(cpuSocketFilter&&!socketsPresent.includes(cpuSocketFilter))cpuSocketFilter='';

    const ranked=scores
      .map((score,index)=>({score,index}))
      .filter(({score})=>!cpuSocketFilter||score.socket===cpuSocketFilter)
      .sort((a,b)=>b.score.average-a.score.average);

    barsSection.hidden=false;
    const title=node('h3','Comparativa visual de procesadores · '+(ranked.length===scores.length?scores.length+' CPU':ranked.length+' de '+scores.length+' CPU'),'game-bars-title');
    const subtitle=node('p',gameName+' · '+gpuName+' · '+resolution+' · '+quality+' · Pulsa cualquier procesador para probarlo en el montaje.','game-bars-sub');
    const legend=node('div','','game-bars-legend');
    legend.append(
      node('span','FPS medios','game-legend-item game-legend-avg'),
      node('span',lowLabel,'game-legend-item game-legend-low')
    );
    if(currentScore){
      legend.append(node('span','Tu CPU: '+(currentScore.label??cpuName(currentScore.id))+' · '+cpuNumber.format(currentScore.average)+' / '+cpuNumber.format(currentScore.low)+' FPS','game-legend-item game-legend-current'));
    }else if(chosenCpu&&realById.has(chosenCpu)){
      legend.append(node('span','Tu CPU actual no figura en esta comparativa','game-legend-item game-legend-absent'));
    }

    const toolbar=node('div','','game-bars-toolbar');
    if(socketsPresent.length>1){
      const group=node('div','','game-chip-group');
      group.setAttribute('role','group');
      group.setAttribute('aria-label','Filtrar procesadores por socket');
      for(const [val,label] of [['','Todos los sockets'],...socketsPresent.map(s=>[s,s])]){
        const chip=node('button',label,'game-chip');
        chip.type='button';
        chip.dataset.cpuSocket=val;
        chip.setAttribute('aria-pressed',String(cpuSocketFilter===val));
        chip.addEventListener('click',()=>{
          cpuSocketFilter=val;
          renderCpuBars({scores,from,to,lowLabel,gameName,resolution,quality,gpuName});
        });
        group.append(chip);
      }
      toolbar.append(group);
      if(mySocket&&socketsPresent.includes(mySocket)){
        const myBtn=node('button','Solo mi socket ('+mySocket+')','game-chip game-chip-mine');
        myBtn.type='button';
        myBtn.id='cpu-chart-my-socket';
        myBtn.setAttribute('aria-pressed',String(cpuSocketFilter===mySocket));
        myBtn.addEventListener('click',()=>{
          cpuSocketFilter=cpuSocketFilter===mySocket?'':mySocket;
          renderCpuBars({scores,from,to,lowLabel,gameName,resolution,quality,gpuName});
        });
        toolbar.append(myBtn);
      }
    }

    barsHead.replaceChildren(title,subtitle,legend,...(toolbar.childNodes.length?[toolbar]:[]));

    barsList.replaceChildren();
    for(const {score,index} of ranked){
      const isSelected=score===to;
      const isBase=score===from;
      const isCurrent=score.id===chosenCpu;
      const btn=node('button','','game-bar-row'+(isSelected?' game-pick':'')+(isBase?' cpu-bar-ref':'')+(isCurrent?' game-current':''));
      btn.type='button';
      btn.dataset.cpu=score.id;
      btn.setAttribute('aria-pressed',String(isSelected));
      btn.setAttribute('aria-label','Elegir '+(score.label??cpuName(score.id))+': '+cpuNumber.format(score.average)+' FPS medios, '+lowLabel+' '+cpuNumber.format(score.low)+' FPS'+(isCurrent?', tu CPU actual':'')+(isSelected?', montaje':'')+(isBase?', referencia':''));

      const nameCol=node('span','','game-bar-name');
      nameCol.append(node('span',(score.label??cpuName(score.id)),'game-bar-model'));
      const badges=node('span','','game-bar-badges');
      if(score.socket)badges.append(node('span',score.socket,'game-badge game-badge-socket'));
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
      if(!isBase&&from?.average>0){
        const relPct=100*(score.average-from.average)/from.average;
        const deltaEl=node('span',signedPct(relPct),'game-bar-delta '+(relPct>0.5?'is-up':relPct<-0.5?'is-down':'is-flat'));
        deltaEl.title='Frente a '+(from.label??cpuName(from.id));
        values.append(deltaEl);
      }

      btn.append(nameCol,track,values);
      btn.addEventListener('click',()=>{
        selectCpuIndex(index);
        [...barsList.children].find(el=>el.dataset.cpu===score.id)?.focus({preventScroll:true});
      });
      barsList.append(btn);
    }
  }

  function cpuScaling(game,test,matrix,from,to){
    const {cpuCsv,cpuScalingSummary}=getCpuGamingMod();
    const panel=node('div','','cpu-scaling');
    const reference=(from.label??cpuName(from.id)), selected=(to.label??cpuName(to.id)), lowLabel=test.lowLabel??'1% low';
    panel.append(node('h3','Efecto del cambio de CPU'),
      node('p',selected+' frente a '+reference+' · '+cpuQuality.value));
    const takeaway=cpuScalingSummary(matrix,cpuGpu.selectedIndex,cpuResolution.selectedIndex,reference,selected,lowLabel);
    if(takeaway){
      const box=node('p',takeaway.text,'cpu-scaling-summary');
      box.dataset.tier=takeaway.tier;
      panel.append(box);
    }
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
    const {adaptCpuBuild,frametimeStability}=gamingMod;
    const game=cpuCatalog[cpuGame.selectedIndex], test=game.tests[cpuSeries.selectedIndex];
    const {scores,from,to,matrix,averageDelta,lowDelta,build,platformChange}=cpuComparison(
      cpuGame.selectedIndex,cpuQuality.selectedIndex,cpuResolution.selectedIndex,
      cpuGpu.selectedIndex,cpuBase.selectedIndex,cpuSelected.selectedIndex,cpuSeries.selectedIndex);
    const delta=n=>(n>0?'+':'')+cpuNumber.format(n);
    const current=matrix[cpuGpu.selectedIndex][cpuResolution.selectedIndex];
    const lowLabel=test.lowLabel??'1% low';
    const stats=node('div','','game-stats');
    const cpuStab=frametimeStability(to.average,to.low);
    for(const [label,value,diff,pct,sub] of [['FPS medios',to.average,averageDelta,current.averagePct,null],[lowLabel,to.low,lowDelta,current.lowPct,cpuStab]]){
      const stat=node('div');
      stat.append(node('strong',cpuNumber.format(value)),node('span',label),node('small',delta(diff)+' FPS · '+delta(pct)+' % frente a la referencia'));
      if(sub){
        const tag=node('small',sub.label,'game-stability');
        tag.dataset.tier=sub.tier;
        stat.append(tag);
      }
      stats.append(stat);
    }
    const answer=$('#game-answer');
    answer.dataset.reached='true';
    answer.replaceChildren(node('h3',(to.label??cpuName(to.id))+' · '+cpuGpu.value),stats,
      node('p',game.name+' · '+cpuResolution.value+' · '+cpuQuality.value),
      node('strong',from===to?'Elige otro procesador para comparar.':
        'Frente a '+(from.label??cpuName(from.id))+' · '+delta(current.averagePct)+' % en FPS medios'));

    const chosen=getChosen();
    const results=$('#game-results-list');
    const table=node('table','','cpu-scores');
    table.setAttribute('aria-label','Rendimiento por procesador con '+cpuGpu.value);
    const head=table.createTHead().insertRow();
    for(const title of ['Procesador','Media',lowLabel]){const cell=node('th',title);cell.scope='col';head.append(cell);}
    const body=table.createTBody();
    for(const score of scores){
      const row=body.insertRow(), title=node('th',(score.label??cpuName(score.id)));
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
    const activeCpuBuild=gamingBuild;
    const activeCpuChanged=new Set(activeCpuBuild?Object.keys(categories).filter(type=>activeCpuBuild[type]!==chosen[type]):[]);
    lastSummaryPayload={
      title:(to.label??cpuName(to.id))+' frente a '+(from.label??cpuName(from.id))+' en '+game.name,
      headline:cpuGpu.value+' · '+cpuResolution.value+' · '+cpuQuality.value,
      metrics:[
        (to.label??cpuName(to.id))+': '+cpuNumber.format(to.average)+' FPS medios · '+lowLabel+': '+cpuNumber.format(to.low)+' FPS'+(cpuStab?' · '+cpuStab.label:''),
        'Diferencia frente a '+(from.label??cpuName(from.id))+': '+delta(averageDelta)+' FPS ('+delta(current.averagePct)+' %) en media · '+delta(lowDelta)+' FPS ('+delta(current.lowPct)+' %) en '+lowLabel
      ],
      source:test.credit,
      url:test.source,
      proposalLabel:proposalMode==='adapt'?'Adaptar mi PC:':'Propuesta de montaje (8 piezas):',
      parts:activeCpuBuild?Object.entries(categories).map(([type,t])=>[t,partName(realById.get(activeCpuBuild[type])),activeCpuChanged.has(type)]):[]
    };
    renderCpuMyHint(cpuCatalog,cpuGame.selectedIndex,cpuSeries.selectedIndex);
    renderCpuBars({scores,from,to,lowLabel,gameName:game.name,resolution:cpuResolution.value,quality:cpuQuality.value,gpuName:cpuGpu.value});
  }

  function clearGameFilters(){
    filters={query:'',resolution:'',rayTracing:'all',recentOnly:false,onlyMyGpu:false};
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
    else if(lastViewMode==='card')showCard();
    else showGame();
  }

  function buildShareUrl(){
    const gamingMod=getGamingMod();
    if(!gamingMod)return null;
    const state=lastViewMode==='cpu'
      ?{mode:'cpu',game:cpuGame.selectedIndex,series:cpuSeries.selectedIndex,quality:cpuQuality.selectedIndex,
        resolution:cpuResolution.selectedIndex,gpu:cpuGpu.selectedIndex,base:cpuBase.selectedIndex,
        selected:cpuSelected.selectedIndex,proposalMode}
      :lastViewMode==='card'
        ?{mode:'card',gpu:cardGpu.value,compare:cardVs.value||null,resolution:cardFilters.resolution,
          rayTracing:cardFilters.rayTracing,recentOnly:cardFilters.recentOnly,
          target:Number(cardTarget.value)||60,metric:cardMetric.value,sort:cardSort.value,proposalMode}
        :{mode:'gpu',game:currentGameIndex(),profile:currentProfileIndex(),
          extra:selectedCompanions().map(({index,position})=>({index,position})),
          target:resolvedGoal(),metric:gameMetric.value,gpu:gameGpu.value||null,proposalMode};
    const params=gamingMod.serializeGamingParams(state);
    const origin=/^https?:$/.test(location.protocol)?location.origin+location.pathname:'https://piezaclavepc.es/';
    return origin+'?'+params.toString()+'#gaming';
  }

  function applyInitialUrlState(mode){
    if(urlStateConsumed||!initialParams)return false;
    const gamingMod=getGamingMod();
    if(!gamingMod)return false;
    const parsed=gamingMod.parseGamingParams(initialParams);
    if(!parsed||parsed.mode!==mode)return false;
    urlStateConsumed=true;
    if(parsed.proposalMode==='adapt'){
      proposalMode='adapt';
      buildNewBtn.setAttribute('aria-pressed','false');
      buildAdaptBtn.setAttribute('aria-pressed','true');
    }
    if(mode==='gpu'){
      // Lo que las tres preguntas no enseñan se abre para que se vea.
      if(parsed.extra?.length||parsed.gpu||parsed.metric==='low')$('#game-advanced').open=true;
      if(parsed.game!==null){
        gameTitle.value=String(parsed.game);
        updateGameProfiles();
        if(parsed.profile!==null){
          gameProfile.value=String(parsed.profile);
          updateCompanions();
        }
      }
      if(parsed.extra?.length){
        for(const [i,item] of parsed.extra.entries()){
          if(!extraSelects[i])break;
          const idx=companions.findIndex(c=>c.index===item.index&&c.position===item.position);
          if(idx>=0)extraSelects[i].value=String(idx);
        }
        syncCompanions();
      }
      if(parsed.metric)gameMetric.value=parsed.metric;
      if(parsed.target!==null){
        const presetOption=[...gameTarget.options].find(opt=>opt.value===String(parsed.target));
        if(presetOption){
          gameTarget.value=presetOption.value;
        }else if(typeof parsed.target==='number'){
          gameTarget.value='custom';
          gameTargetCustom.value=String(parsed.target);
        }
        syncCustomGoalVisibility();
      }
      if(parsed.gpu){
        showGame();
        gameGpu.value=parsed.gpu;
      }
      showGame();
    }else if(mode==='card'){
      if(parsed.gpu)cardGpu.value=parsed.gpu;
      if(parsed.compare)cardVs.value=parsed.compare;
      if(parsed.resolution)cardFilters.resolution=parsed.resolution;
      if(parsed.rayTracing)cardFilters.rayTracing=parsed.rayTracing;
      if(parsed.recentOnly)cardFilters.recentOnly=true;
      if(parsed.target&&[...cardTarget.options].some(opt=>opt.value===String(parsed.target)))cardTarget.value=String(parsed.target);
      if(parsed.metric)cardMetric.value=parsed.metric;
      if(parsed.sort)cardSort.value=parsed.sort;
      showCard();
    }else{
      const cpuMod=getCpuGamingMod();
      if(!cpuMod)return false;
      const {cpuCatalog}=cpuMod;
      if(parsed.game!==null&&parsed.game<cpuCatalog.length){
        cpuGame.selectedIndex=parsed.game;
        updateCpuSeries();
      }
      const game=cpuCatalog[cpuGame.selectedIndex];
      if(parsed.series!==null&&parsed.series<game.tests.length){
        cpuSeries.selectedIndex=parsed.series;
        updateCpuOptions();
      }
      const test=game.tests[cpuSeries.selectedIndex];
      if(parsed.quality!==null&&parsed.quality<test.quality.length)cpuQuality.selectedIndex=parsed.quality;
      if(parsed.resolution!==null&&parsed.resolution<test.resolutions.length)cpuResolution.selectedIndex=parsed.resolution;
      if(parsed.gpu!==null&&parsed.gpu<test.graphics.length)cpuGpu.selectedIndex=parsed.gpu;
      if(parsed.base!==null&&parsed.base<test.processors.length)cpuBase.selectedIndex=parsed.base;
      if(parsed.selected!==null&&parsed.selected<test.processors.length&&parsed.selected!==cpuBase.selectedIndex)
        cpuSelected.selectedIndex=parsed.selected;
      previousBase=cpuBase.selectedIndex;
      previousSelection=cpuSelected.selectedIndex;
      showCpu();
    }
    return true;
  }

  // Event listeners — GPU mode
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
  gameMyGpu.addEventListener('click',()=>{
    filters.onlyMyGpu=!filters.onlyMyGpu;
    applyGameFilters(true);
  });
  gameFiltersClear.addEventListener('click',clearGameFilters);

  // Event listeners — Card overview mode
  cardSearch.addEventListener('input',()=>{
    cardFilters.query=cardSearch.value;
    showCard();
  });
  for(const btn of $$('[data-card-res]')){
    btn.addEventListener('click',()=>{
      cardFilters.resolution=btn.dataset.cardRes;
      showCard();
    });
  }
  for(const btn of $$('[data-card-rt]')){
    btn.addEventListener('click',()=>{
      cardFilters.rayTracing=btn.dataset.cardRt;
      showCard();
    });
  }
  cardRecent.addEventListener('click',()=>{
    cardFilters.recentOnly=!cardFilters.recentOnly;
    showCard();
  });
  cardFiltersClear.addEventListener('click',clearCardFilters);
  for(const select of [cardGpu,cardVs,cardTarget,cardMetric,cardSort])select.addEventListener('change',showCard);

  // Event listeners — shared & CPU mode
  buildNewBtn.addEventListener('click',()=>setProposalMode('new'));
  buildAdaptBtn.addEventListener('click',()=>setProposalMode('adapt'));

  gameTitle.addEventListener('change',updateGameProfiles);
  gameProfile.addEventListener('change',updateCompanions);
  for(const select of extraSelects)select.addEventListener('change',syncCompanions);
  extraClear?.addEventListener('click',()=>{
    for(const select of extraSelects)select.value='';
    syncCompanions();
  });
  for(const select of [gameMetric,gameTarget,gameGpu])select.addEventListener('change',showGame);
  gameTargetCustom.addEventListener('input',()=>{
    if(gameTarget.value==='custom')showGame();
  });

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
  cpuSwap.addEventListener('click',()=>{
    if(!getCpuGamingMod())return;
    const oldBase=cpuBase.selectedIndex;
    cpuBase.selectedIndex=cpuSelected.selectedIndex;
    cpuSelected.selectedIndex=oldBase;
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
      metric:lastViewMode==='card'?cardMetric.value:gameMetric.value,
      source:lastViewMode,
      changes_count:gamingChangedCount,
      games_count:lastViewMode==='gpu'?1+selectedCompanions().length:1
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
    const focusTarget=lastViewMode==='cpu'?cpuGame:lastViewMode==='card'?cardGpu:gameTitle;
    (gameApply.disabled?focusTarget:gameApply).focus({preventScroll:true});
  });
  gameShare.addEventListener('click',async ()=>{
    const shareUrl=buildShareUrl();
    if(!shareUrl)return;
    try{
      if(navigator.clipboard?.writeText){
        await navigator.clipboard.writeText(shareUrl);
        gameStatus.textContent='Enlace de esta prueba copiado al portapapeles.';
        return;
      }
    }catch{/* fallback sin portapapeles */}
    gameStatus.textContent='Enlace de esta prueba: '+shareUrl;
  });
  gameCopySummary.addEventListener('click',async ()=>{
    const gamingMod=getGamingMod();
    if(!gamingMod||!lastSummaryPayload)return;
    const text=gamingMod.formatGamingSummaryText(lastSummaryPayload);
    try{
      if(navigator.clipboard?.writeText){
        await navigator.clipboard.writeText(text);
        gameStatus.textContent='Resumen copiado al portapapeles.';
        return;
      }
    }catch{/* fallback sin portapapeles */}
    gameStatus.textContent=text;
  });

  function initGpu(){
    if(gpuInit||!getGamingMod())return;
    gpuInit=true;
    applyGameFilters(false);
    if(!applyInitialUrlState('gpu')&&currentGameIndex()>=0){chooseQuality();updateCompanions();}
  }

  function initCpu(){
    if(cpuInit||!getCpuGamingMod())return;
    cpuInit=true;
    choices(cpuGame,getCpuGamingMod().cpuCatalog.map(game=>game.name));
    updateCpuSeries();
    applyInitialUrlState('cpu');
  }
  const views={gpu:[()=>gpuInit,initGpu,showGame],card:[()=>cardInit,initCard,showCard],cpu:[()=>cpuInit,initCpu,showCpu]};

  return {
    // La primera vez prepara el modo; después lo repinta.
    show(mode){
      const [ready,init,repaint]=views[mode];
      if(ready())repaint();else init();
    },
    // Desde el buscador: el juego, con la resolución que ya hubiera.
    openTitle(title){
      if(!gpuInit)initGpu();
      if(![...quickTitle.options].some(option=>option.value===title))return;
      quickTitle.value=title;
      applyQuick();
    },
    syncGameButton,
    clearUndo(){
      beforeGaming=null;
      gameUndo.hidden=true;
      gameStatus.textContent='';
    },
    onSelectionChanged(){
      if(!$('#gaming')?.open)return syncGameButton();
      if(lastViewMode==='cpu'&&cpuInit)showCpu();
      else if(lastViewMode==='card'&&cardInit)showCard();
      else if(gpuInit){
        if(filters.onlyMyGpu)applyGameFilters(true);
        else showGame();
      }else syncGameButton();
    }
  };
}
