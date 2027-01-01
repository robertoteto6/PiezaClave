import {test} from 'node:test';
import assert from 'node:assert/strict';
import {realProducts,realStarter,realChecks,normalizeRealSelection,filterRealParts,realShoppingList,realBrands,realEras,gpuPowerEvidence,realCandidateChecker,realComparison,realPsuCaseLimits,realClearances,realClearanceLabel,catalogBuildUrl,parseRealBuildCode,realBuildParam,serializeRealBuildCode,normalizeRealSavedBuilds,realBuildDiff,serializeRealBuildFile,parseRealBuildFile,realBuildFileLimit,realBiosEvidence,realCompareParam,parseRealCompareCode,catalogComparisonUrl,secondaryStorageSlot,formatLaunchPrice} from '../public/real-catalog.js';
import {boardCpuEvidence} from '../public/real-board-data.js';
import {fixedBuilds} from './fixtures/fixed-builds.js';
import {applyCatalogSpecFields} from '../public/real-catalog-core.js?v=3.49';
import {mergeSpecOverlays,sources} from '../scripts/catalog-spec-overlays.mjs';

test('la holgura ampliada de GPU separa longitud, altura, grosor y medidas pendientes',()=>{
  const base=fixedBuilds.sff, gpuRows=selection=>realClearances(selection,{gpuDimensions:true}).filter(row=>row.type==='gpu');
  assert.equal(realClearances(base).length,3);
  assert.deepEqual(gpuRows(base).map(row=>[row.dimension??'length',row.sizeMm,row.limitMm,row.marginMm]),[
    ['length',249,330,81],['height',126,156,30],['thickness',50.6,60,9.4]
  ]);
  assert.equal(gpuRows(fixedBuilds.am5).length,1);
  const pending=gpuRows({...base,gpu:'galax-5060-black-lp-8gb'}).find(row=>row.dimension==='height');
  assert.equal(pending.limitMm,156);
  assert.equal(pending.sizeMm,null);
  assert.equal(pending.marginMm,null);
  assert.equal(pending.status,'no-documentado');
  assert.equal(gpuRows({...base,gpu:'sapphire-pulse-rx9070xt'}).find(row=>row.dimension==='thickness').marginMm,-1.6);
});

test('los atajos de espacio tienen una medida específica y no se añaden a un conflicto ajeno',()=>{
  const base=fixedBuilds.sff, review=selection=>realChecks(selection,{includeIssueDetails:true,includeWarningDetails:true});
  const warned=review({...fixedBuilds.am5,case:'msi-mag-forge-320r-airflow-black'});
  assert.equal(warned.warningDetails.find(({clearance})=>clearance==='gpu-length')?.clearanceAction,'Ver medidas de la gráfica');
  const pending=review({...base,gpu:'galax-5060-black-lp-8gb'});
  assert.equal(pending.warningDetails.find(({message})=>message.includes('medidas pendientes'))?.clearance,'gpu-height');
  const mismatch=review({...base,gpu:'sapphire-pulse-rx9070xt',cpu:fixedBuilds.am4.cpu});
  assert.equal(mismatch.issueDetails.find(({message})=>message.includes('grosor'))?.clearance,'gpu-thickness');
  assert.equal(mismatch.issueDetails.find(({message})=>message.includes('sockets'))?.clearance,undefined);
});

test('los avisos detallados mantienen mensaje y orden y apuntan a las piezas elegidas',()=>{
  const build={...fixedBuilds.am5,case:'msi-mag-forge-320r-airflow-black'};
  const plain=realChecks(build);
  const review=realChecks(build,{includeIssueDetails:true,includeWarningDetails:true});
  assert.equal(plain.warningDetails,undefined);
  assert.deepEqual(review.warningDetails.map(warning=>warning.message),plain.warnings);
  const clearance=review.warningDetails.find(({message})=>message.startsWith('Comprueba que la gráfica y su conector'));
  assert.deepEqual(clearance.types,['gpu','case']);
  assert.ok(review.warningDetails.every(({types})=>types.every(type=>build[type])));
  const biosBuild={...fixedBuilds.am4,board:'asrock-b450m-pro4'};
  const bios=realBiosEvidence(biosBuild);
  assert.ok(bios);
  const biosWarnings=realChecks(biosBuild,{includeWarningDetails:true}).warningDetails;
  assert.deepEqual(biosWarnings.find(({evidence})=>evidence)?.evidence,bios);
});

test('el filtro de fuente combina longitud manual, formatos de caja y ventilador inferior',()=>{
  const mini=realPsuCaseLimits({case:'coolermaster-nr200-black'});
  assert.deepEqual(mini,{forms:['SFX','SFX-L'],length:130,withBottomFan:null});
  const options={casePsuMode:'case',casePsuLimit:mini,minPsuWatts:850};
  const ids=opts=>filterRealParts('','psu',opts).map(p=>p.id);
  assert.ok(ids(options).includes('asus-rog-loki-850p'));
  assert.ok(!ids(options).includes('corsair-rm850x-2024'));
  assert.ok(!ids({...options,psuForm:'ATX'}).length);
  assert.ok(!ids({...options,maxPsuLength:124.9}).includes('asus-rog-loki-850p'));
  assert.ok(ids({...options,maxPsuLength:125}).includes('asus-rog-loki-850p'));
  const box=realPsuCaseLimits({case:'bequiet-pure-base-501-dx-black'});
  assert.deepEqual(box,{forms:['ATX'],length:200,withBottomFan:180});
  const unknown=realPsuCaseLimits({case:'lianli-a4-h2ox5-black'});
  assert.equal(unknown.length,null);
  assert.ok(ids({casePsuMode:'case',casePsuLimit:unknown}).includes('asus-rog-loki-850p'));
  assert.ok(!ids({casePsuMode:'case',casePsuLimit:unknown}).includes('corsair-rm850x-2024'));
  const fixture={...box,length:165,withBottomFan:150};
  assert.ok(ids({casePsuMode:'case',casePsuLimit:fixture}).includes('bequiet-pure-power-13m-850'));
  assert.ok(!ids({casePsuMode:'bottom',casePsuLimit:fixture}).includes('bequiet-pure-power-13m-850'));
});

test('las fuentes compactas distinguen fondo, formato y el cable de 16 pines',()=>{
  const models=[
    ["lianli-sp750-black","SP750 BLACK","SFX",100],
    ["lianli-sp750-white","SP750 WHITE","SFX",100],
    ["lianli-sp850-black","SP850 BLACK","SFX",100],
    ["lianli-sp850-white","SP850 WHITE","SFX",100],
    ["lianli-sp850p","SP0850P","SFX",100],
    ["lianli-sp1000p","SP1000P","SFX",100],
    ["asus-rog-loki-750p","ROG-LOKI-750P-SFX-L-GAMING","SFX-L",125],
    ["asus-rog-loki-850p","ROG-LOKI-850P-SFX-L-GAMING","SFX-L",125],
    ["asus-rog-loki-1000p","ROG-LOKI-1000P-SFX-L-GAMING","SFX-L",125]
  ];
  for(const [id,reference,form,length] of models){
    const p=realProducts.find(part=>part.id===id);
    assert.deepEqual([p.reference,p.spec.form,p.spec.length],[reference,form,length]);
    assert.ok(filterRealParts(reference,'psu',{psuForm:form}).includes(p));
    assert.ok(!filterRealParts(reference,'psu',{psuForm:form==='SFX'?'SFX-L':'SFX'}).includes(p));
  }
  const spec=id=>realProducts.find(p=>p.id===id).spec;
  assert.equal(gpuPowerEvidence('16-pin',spec('lianli-sp750-black')),'mismatch');
  assert.equal(gpuPowerEvidence('16-pin',spec('lianli-sp850-black')),'ok');
  assert.equal(gpuPowerEvidence('3x8-pin',spec('lianli-sp850-black')),'mismatch');
  assert.equal(gpuPowerEvidence('3x8-pin',spec('asus-rog-loki-850p')),'mismatch','Loki 850P: 2 cables PCIe documentados (adaptador 16→2×8 y 1-to-1), no 3 independientes');
  const box='coolermaster-nr200-black';
  assert.equal(realClearances({case:box,psu:'asus-rog-loki-850p'}).find(x=>x.type==='psu').marginMm,5);
  assert.equal(realClearances({case:box,psu:'lianli-sp850-black'}).find(x=>x.type==='psu').marginMm,30);
});

test('las comprobaciones indican las piezas implicadas sin cambiar el resultado anterior',()=>{
  const chosen={...realStarter,cpu:'ryzen-5600'};
  const plain=realChecks(chosen);
  const detailed=realChecks(chosen,{includeIssueDetails:true});
  assert.deepEqual(detailed.issues,plain.issues);
  assert.deepEqual(detailed.issueDetails.map(issue=>issue.message),plain.issues);
  const socket=detailed.issueDetails.find(issue=>issue.message.includes('sockets distintos'));
  assert.deepEqual(socket.types,['cpu','board']);
  assert.deepEqual(realChecks(realStarter,{includeIssueDetails:true}).issueDetails,[]);
});
test('las MSI B760I comparten SATA8 solo al instalar M.2 SATA y distinguen la RAM',()=>{
  const sata='samsung-860-evo-m2-500gb';
  const d4='msi-mpg-b760i-edge-wifi-ddr4', d5='msi-mpg-b760i-edge-wifi';
  for(const board of [d4,d5]){
    const withSata=realChecks({...realStarter,board,ssd:sata});
    assert.ok(withSata.warnings.some(w=>w.includes('desactiva el puerto SATA8')));
    assert.ok(!withSata.issues.some(w=>w.includes('no admite una unidad SATA M.2')));
    assert.ok(!realChecks({...realStarter,board}).warnings.some(w=>w.includes('SATA8')));
  }
  assert.deepEqual(new Map(realComparison([d4,d5]).rows).get('Tipo de memoria'),['DDR4','DDR5']);
  assert.match(realChecks({...realStarter,board:'asus-rog-strix-b760-i-gaming-wifi',ssd:sata}).issues.join(' '),/no admite una unidad SATA M.2/);
  const gigabyte=new Map(realComparison(['gigabyte-b760i-aorus-pro-ddr4-r10','gigabyte-b760i-aorus-pro-ddr4-r11']).rows);
  assert.deepEqual(gigabyte.get('Wi-Fi integrado documentado'),['Wi-Fi 6','Wi-Fi 6E']);
});
test('los filtros de placa acotan formato, socket y DDR sin deducir BIOS',()=>{
  const mini=filterRealParts('','board',{boardSocket:'AM5',boardMemory:'DDR5',boardForms:['Mini-ITX']});
  assert.ok(mini.length>0&&mini.every(part=>part.spec.socket==='AM5'&&part.spec.memory==='DDR5'&&part.spec.form==='Mini-ITX'));
  const twoFormats=filterRealParts('','board',{boardSocket:'AM5',boardMemory:'DDR5',boardForms:['mATX','Mini-ITX']});
  assert.ok(twoFormats.length>mini.length&&twoFormats.every(part=>part.spec.form!=='ATX'));
  assert.ok(filterRealParts('Z270','board',{boardSocket:'LGA1151'}).some(part=>part.spec.platform==='intel-100-200'));
  assert.equal(filterRealParts('ryzen 5 7600','cpu',{boardSocket:'AM4',boardForms:['ATX']})[0]?.id,'ryzen-7600');
});
test('las Mini-ITX AM5 cuentan solo ranuras M.2 de almacenamiento y conservan la revisión',()=>{
  const revs=[0,1,2].map(n=>realProducts.find(part=>part.id==='gigabyte-b650i-ax-r1'+n));
  assert.equal(new Set(revs.map(part=>part.reference)).size,3);
  assert.ok(revs.every(part=>part.spec.nvmeSlots===1&&part.spec.wifi==='Wi-Fi 6E'&&part.spec.form==='Mini-ITX'));
  const msi='msi-mpg-b850i-edge-ti-wifi';
  const rows=new Map(realComparison([revs[0].id,msi]).rows);
  assert.deepEqual(rows.get('Ranuras para SSD NVMe documentadas'),['1','2']);
  assert.deepEqual(rows.get('Wi-Fi integrado documentado'),['Wi-Fi 6E','Wi-Fi 7']);
  assert.match(realChecks({...fixedBuilds.sff,board:msi,ssd:'western-digital-sn770m-1000'}).issues.join(' '),/no admite el formato o la interfaz/);
  assert.equal(realChecks({...fixedBuilds.sff,board:msi}).issues.length,0);
});
test('la altura de los IS-55 la determina cada ficha, no el nombre de familia',()=>{
  const black=realProducts.find(part=>part.reference==='IS-55 BLACK');
  const argb=realProducts.find(part=>part.reference==='IS-55 ARGB');
  const white=realProducts.find(part=>part.reference==='IS-55 ARGB WHITE');
  assert.deepEqual([black,argb,white].map(part=>part.spec.height),[57,55,55]);
  const options=filterRealParts('','cooler',{brand:'ID-COOLING',coolingKind:'air',maxAirHeight:55});
  assert.ok(!options.includes(black)&&options.includes(argb)&&options.includes(white));
  const box={...fixedBuilds.sff,case:'lianli-a4-h2ox5-black'};
  assert.match(realChecks({...box,cooler:black.id}).issues.join(' '),/refrigeración supera la altura/);
  assert.equal(realClearances({...box,cooler:argb.id}).find(row=>row.type==='cooler').marginMm,0);
  assert.equal(realProducts.find(part=>part.reference==='AXP90-X36').spec.height,36);
  assert.ok(!realProducts.find(part=>part.reference==='BK034').spec.sockets.includes('LGA1851'));
});
test('separa cotas de aire de la clase nominal de radiador',()=>{
  const models=(query,filters)=>filterRealParts(query,'cooler',filters).map(part=>part.reference);
  assert.deepEqual(models('BK043',{coolingKind:'air',maxAirHeight:155}),['BK043']);
  assert.deepEqual(models('BK043',{coolingKind:'air',maxAirHeight:154.9}),[]);
  assert.deepEqual(models('ACFRE00135A',{coolingKind:'air',maxAirHeight:360}),[]);
  assert.deepEqual(models('ACFRE00135A',{coolingKind:'liquid',radiatorSize:280}),['ACFRE00135A']);
  assert.deepEqual(models('ACFRE00135A',{coolingKind:'liquid',radiatorSize:240}),[]);
  assert.equal(filterRealParts('ryzen 5 7600','cpu',{coolingKind:'air',maxAirHeight:1})[0]?.id,'ryzen-7600');
});
test('los Pure Rock y Noctua usan cotas y sockets de la referencia exacta',()=>{
  const models=['BK039','BK040','BK042','BK043','BK047','NH-D12L chromax.black','NH-U12A chromax.black'];
  const parts=models.map(ref=>realProducts.find(part=>part.reference===ref));
  assert.deepEqual(parts.map(part=>part.spec.height),[154,154,155,155,127,145,158]);
  assert.ok(parts.every(part=>part.type==='cooler'&&!part.browseOnly&&part.spec.sockets.includes('AM5')));
  assert.deepEqual(parts[4].spec.sockets,['AM4','AM5','LGA1700','LGA1851']);
  const compare=realClearances({...fixedBuilds.sff,cooler:parts[3].id}).find(row=>row.type==='cooler');
  assert.equal(compare.marginMm,0);
  assert.match(realChecks({...fixedBuilds.sff,cooler:parts[6].id}).issues.join(' '),/refrigeración supera la altura/);
});
test('la comparación de cajas separa tamaños nominales de condiciones documentadas',()=>{
  const models=['nzxt-h5-flow-2022-black','nzxt-h5-flow-rgb-2024-white','nzxt-h7-flow-2024-white'];
  const rows=new Map(realComparison(models).rows);
  assert.deepEqual(rows.get('Límites y condiciones · posición frontal'),['Grosor máximo con ventiladores: 45 mm',null,null]);
  const top=rows.get('Límites y condiciones · posición superior');
  assert.equal(top[0],null);
  assert.match(top[1],/55 mm.*280 mm nominales.*memoria de perfil bajo/);
  assert.match(top[2],/Para 140 mm nominales:.*57 mm.*Para 280 mm nominales:.*57 mm/);
  assert.doesNotMatch(top[2],/240|360/);
  assert.match(rows.get('Condiciones de espacio para gráfica')[0],/sin ventiladores ni radiador frontal/);
  assert.match(new Map(realComparison(['fractal-mood-black']).rows).get('Límites y condiciones · posición frontal')[0],/328 mm.*148 mm.*67 mm si el radiador mide más de 178 mm/);
});
test('las RTX 2060 y 2070 SUPER distinguen tamaño, cable y revisión',()=>{
  const mini='zotac-rtx2060super-mini', ventus='msi-rtx2070super-ventus-oc';
  assert.deepEqual(filterRealParts('RTX 2060 SUPER','gpu',{selectableOnly:true,gpuMaxLength:209.59}).map(p=>p.id),[]);
  assert.deepEqual(filterRealParts('RTX 2060 SUPER','gpu',{selectableOnly:true,gpuMaxLength:209.6}).map(p=>p.id),[mini]);
  const rows=new Map(realComparison([mini,ventus]).rows);
  assert.deepEqual(rows.get('Longitud'),['209,6 mm','257 mm']);
  assert.deepEqual(rows.get('Conector de alimentación'),['8-pin','8+6-pin']);
  assert.deepEqual(rows.get('Potencia de fuente publicada'),['550 W','650 W']);
  assert.deepEqual(filterRealParts('GV-N206SWF2OC-8GD','gpu').map(p=>p.reference),['GV-N206SWF2OC-8GD rev. 1.0/1.1','GV-N206SWF2OC-8GD rev. 2.0']);
});
test('las Radeon RX 5000 diferencian revisión, fuente y conector del ensamblador',()=>{
  const models=['gigabyte-rx5600xt-gaming-oc','gigabyte-rx5600xt-gaming-oc-r2','sapphire-rx5700xt-pulse'];
  const rows=new Map(realComparison(models).rows);
  assert.deepEqual(rows.get('Grosor'),['49,55 mm','40,4 mm','46,5 mm']);
  assert.deepEqual(rows.get('Conector de alimentación'),['8-pin','8-pin','8+6-pin']);
  assert.deepEqual(rows.get('Criterio de esa potencia'),['Recomendación del fabricante','Recomendación del fabricante','Mínimo del fabricante']);
  assert.equal(rows.get('Fuente recomendada adicional')[2],'650 W');
  for(const [length, expected] of [[279.81,[]],[279.82,[models[1]]],[279.85,models.slice(0,2).reverse()]]){
    assert.deepEqual(filterRealParts('GV-R56XTGAMING OC-6GD','gpu',{gpuMaxLength:length}).map(p=>p.id).sort(),[...expected].sort());
  }
  assert.equal(realProducts.find(p=>p.id==='msi-rx5700xt-gaming-x').spec.thickness,58);
});
test('las H5 de 2026 no confunden el techo de malla, el de cristal ni las dos cotas laterales',()=>{
  const models=['CC-H53FB-01','CC-H53FW-01','CC-H53FB-P1','CC-H53FW-P1'].map(ref=>realProducts.find(p=>p.reference===ref));
  assert.ok(models.every(p=>p.year===2026&&p.spec.maxGpu===420&&p.spec.maxCooler===172));
  assert.deepEqual(models.map(p=>Boolean(p.spec.radiatorMounts.top)),[true,true,false,false]);
  const check=(part,cooler)=>realChecks({...realStarter,case:part.id,cooler});
  const large='arctic-liquid-freezer-iii-240-black', kraken='nzxt-kraken-240-2023-black';
  assert.match(check(models[2],large).issues.join(' '),/lateral.*radiador sin ventiladores: 38 mm frente a 30 mm/);
  assert.match(check(models[0],kraken).warnings.join(' '),/posición superior, lateral.*0 mm de margen/);
  assert.match(check(models[2],kraken).warnings.join(' '),/posición lateral\./);
  assert.doesNotMatch(check(models[2],kraken).warnings.join(' '),/posición superior/);
  const rows=new Map(realComparison([models[0].id,models[2].id]).rows);
  assert.ok(rows.get('Límites y condiciones · posición lateral').every(s=>/radiador sin ventiladores: 30 mm.*ventilador: 30 mm/.test(s)));
  assert.match(rows.get('Límites y condiciones · posición superior')[1],/cristal no admite radiadores/);
});
test('las referencias NZXT H5 y H7 conservan su revisión y sus cotas',()=>{
  const models=['CC-H51FB-01','CC-H51FW-R1','CC-H52FW-R1','CM-H72FW-01'];
  const parts=models.map(ref=>realProducts.find(part=>part.reference===ref));
  assert.deepEqual(parts.map(part=>part.year),[2022,2023,2024,2024]);
  assert.deepEqual(parts.map(part=>part.spec.maxGpu),[365,365,410,410]);
  assert.deepEqual(parts.map(part=>part.spec.maxCooler),[165,165,170,185]);
  assert.ok(parts.every(part=>!part.browseOnly));
});
test('el filtro físico distingue posición, grosor y clase nominal en cajas NZXT',()=>{
  const check=(box, cooler)=>realChecks({...realStarter,case:box,cooler});
  const old='nzxt-h5-flow-2022-black', h5='nzxt-h5-flow-rgb-2024-white', h7='nzxt-h7-flow-2024-white';
  const aio280='arctic-liquid-freezer-iii-280-black', aio240='arctic-liquid-freezer-iii-240-black';
  assert.match(check(old,aio280).issues.join(' '),/frontal.*68 mm frente a 45 mm/);
  const recent=check(h5,aio280).warnings.join(' ');
  assert.match(recent,/posición frontal\./);
  assert.match(recent,/superior.*68 mm frente a 55 mm/);
  assert.match(check(h7,aio280).warnings.join(' '),/superior.*68 mm frente a 57 mm/);
  assert.match(check(h7,aio240).warnings.join(' '),/posición frontal, superior\./);
  assert.match(check(h5,'coolermaster-masterliquid-atmos-ii-240-white').warnings.join(' '),/superior: 1,5 mm de margen/);
});
test('las Fractal Mini no aceptan radiador frontal de 360 ni placa ATX',()=>{
  const mini='fractal-define-mini-c-tg', large='fractal-define-c-tg';
  const base={...realStarter,board:'msi-b550m-pro-vdh-wifi',cpu:'ryzen-5600',ram:'kingston-fury-16-3200',case:mini};
  const front360='arctic-liquid-freezer-iii-360-black', aio240='arctic-liquid-freezer-iii-240-black';
  assert.match(realChecks({...base,cooler:front360}).issues.join(' '),/no admite un radiador de 360 mm/);
  assert.doesNotMatch(realChecks({...base,case:large,cooler:front360}).issues.join(' '),/no admite un radiador/);
  assert.match(realChecks({...base,cooler:aio240}).warnings.join(' '),/superior: hasta 40 mm de altura para componentes en la placa/);
  assert.match(realChecks({...base,board:'msi-b650-tomahawk-wifi',cooler:aio240}).issues.join(' '),/formato de la placa no cabe/);
  assert.equal(filterRealParts('FD-CA-MESH-C-MINI-BKO-TGD','case')[0]?.spec.maxGpu,315);
});
test('distingue la suma nominal del grosor medido en plano para los AIO de 240 mm',()=>{
  const black='coolermaster-masterliquid-atmos-ii-240-black', white='coolermaster-masterliquid-atmos-ii-240-white';
  const compact={...fixedBuilds.sff,case:'lianli-a4-h2ox5-black',cooler:black};
  assert.match(realChecks(compact).warnings.join(' '),/1,5 mm de margen calculado.*tornillos/);
  assert.doesNotMatch(realChecks(compact).issues.join(' '),/grosor con ventiladores/);
  assert.match(realChecks({...compact,cooler:'nzxt-kraken-240-2023-black'}).issues.join(' '),/56 mm frente a 55 mm.*herrajes/);
  const comparison=realComparison([black,white,'arctic-liquid-freezer-iii-240-black']);
  assert.deepEqual(comparison.rows.find(([label])=>label.startsWith('Grosor nominal'))[1],['53,5 mm','53,5 mm','63 mm']);
  assert.deepEqual(comparison.rows.find(([label])=>label.startsWith('Grosor total con'))[1],[null,null,'66 mm']);
});

test('un radiador nominalmente admitido puede ser demasiado grueso con ventiladores',()=>{
  const black='fractal-mood-black', gray='fractal-mood-light-gray', dan='lianli-a4-h2ox5-black';
  const compact={...fixedBuilds.sff,case:black,cooler:'arctic-liquid-freezer-iii-240-black'};
  assert.match(realChecks(compact).warnings.join(' '),/frontal.*1 mm de margen nominal de grosor/);
  const larger={...compact,case:gray,cooler:'arctic-liquid-freezer-iii-280-black'};
  assert.match(realChecks(larger).issues.join(' '),/frontal.*68 mm frente a 67 mm/);
  assert.match(realChecks({...compact,case:dan}).issues.join(' '),/superior.*66 mm frente a 55 mm/);
  assert.match(realChecks({...compact,case:dan}).warnings.join(' '),/Confirma la longitud de la fuente/);
  assert.match(realChecks({...compact,case:dan,cooler:'arctic-liquid-freezer-iii-240-argb-white'}).issues.join(' '),/superior.*63 mm frente a 55 mm/);
  assert.match(realChecks({...compact,case:dan,cooler:'arctic-liquid-freezer-iii-280-black'}).issues.join(' '),/no admite un radiador de 280 mm nominales/);
});

test('la altura de la RAM y el modo del ventilador se comprueban por separado',()=>{
  const tall='corsair-dominator-platinum-rgb-32-6000-cl30';
  const compact={...realStarter,cooler:'noctua-nh-l12sx77',ram:tall};
  assert.equal(realProducts.find(p=>p.id===tall).spec.heightMm,56);
  assert.equal(realClearances(compact).find(row=>row.type==='cooler').sizeMm,77);
  assert.match(realChecks(compact).warnings.join(' '),/56 mm.*encima.*93 mm/);
  assert.match(realChecks({...compact,case:undefined}).warnings.join(' '),/93 mm.*espacio disponible en la caja/);
  assert.doesNotMatch(realChecks({...compact,ram:'corsair-vengeance-32-6000-cl30'}).warnings.join(' '),/ventilador de serie/);
  assert.doesNotMatch(realChecks({...compact,ram:realStarter.ram}).warnings.join(' '),/Confirma la altura.*44 mm|ventilador de serie/);
  const tower={...compact,cooler:'noctua-nh-d15-g2',case:'corsair-4000d-airflow-black'};
  assert.match(realChecks(tower).warnings.join(' '),/retirar el ventilador frontal.*168 mm/);
  const small=realChecks({...tower,case:'coolermaster-q300l'});
  assert.match(small.issues.join(' '),/refrigeración supera la altura/);
  assert.doesNotMatch(small.warnings.join(' '),/Opción documentada/);
  assert.equal(realCandidateChecker(compact)(tall).passes,false);
  assert.equal(realCandidateChecker(compact)('corsair-vengeance-32-6000-cl30').passes,true);
});

test('las placas Mini-ITX AM5 conservan longitudes NVMe y puertos SATA por variante',()=>{
  const models=[
    ['asus-rog-strix-b650e-i-gaming-wifi',[2242,2260,2280],2],
    ['msi-mpg-b650i-edge-wifi',[2260,2280],4],
    ['asrock-b650e-pg-itx-wifi',[2280],2]
  ];
  for(const [board,lengths,sataPorts] of models){
    const part=realProducts.find(p=>p.id===board), build={...realStarter,board};
    assert.equal(part.spec.form,'Mini-ITX');
    assert.deepEqual(part.spec.storage,lengths.map(size=>'NVMe '+size));
    assert.equal(part.spec.sataPorts,sataPorts);
    assert.deepEqual(realChecks(build).issues,[]);
  }
});
test('el filtro por módulos distingue cantidad exacta y ranuras máximas',()=>{
  const results=opts=>filterRealParts('','ram',{ramGeneration:'DDR5',minRamGb:32,...opts}).map(p=>p.id);
  const one='adata-xpg-lancer-rgb-32-6000', two='adata-xpg-lancer-blade-rgb-32-6000', four='kingston-fury-128-5600';
  assert.ok(results({ramModuleCount:1}).includes(one));
  assert.ok(!results({ramModuleCount:1}).includes(two));
  assert.ok(results({ramModuleCount:2}).includes(two));
  assert.ok(!results({ramModuleCount:2}).includes(one));
  assert.ok(results({ramModuleCount:4}).includes(four));
  assert.ok(results({maxRamModules:2}).includes(one));
  assert.ok(results({maxRamModules:2}).includes(two));
  assert.ok(!results({maxRamModules:2}).includes(four));
  // Lote 148: el kit ya estructura moduleCount=2 y entra en el filtro.
  assert.ok(filterRealParts('CT2K16G56C46U5','ram',{maxRamModules:2}).length);
  assert.deepEqual(filterRealParts('','board',{ramModuleCount:2,maxRamModules:2}),filterRealParts('','board'));
});

test('la RAM combina generación, capacidad y altura sin asumir medidas que faltan',()=>{
  const results=opts=>filterRealParts('','ram',opts).map(p=>p.id);
  const opts={ramGeneration:'DDR5',minRamGb:32,maxRamHeight:34.9};
  assert.ok(results(opts).includes('kingston-fury-32-6000'));
  assert.ok(results(opts).includes('kingston-fury-64-6000'));
  assert.ok(!results({...opts,maxRamHeight:34.8}).includes('kingston-fury-32-6000'));
  assert.ok(!results(opts).includes('kingston-fury-32-3200'));
  assert.ok(!results(opts).includes('kingston-fury-16-6000-cl36'));
  assert.ok(!results(opts).includes('corsair-dominator-platinum-rgb-32-6000-cl30'));
  assert.ok(results({ramGeneration:'DDR5'}).includes('crucial-ddr5-32-5600'));
  assert.ok(!results(opts).includes('crucial-ddr5-32-5600'));
  assert.deepEqual(filterRealParts('','board',opts),filterRealParts('','board'));
});

test('las medidas de RAM verifican módulos, decimales y diferencias entre variantes',()=>{
  const models=[
    ["corsair-vengeance-rgb-pro-sl-16-3600","CMH16GX4M2D3600C18",16,2,44],
    ["teamgroup-vulcan-z-16-3200","TLZGD416G3200HC16FDC01",16,2,32],
    ["teamgroup-delta-rgb-32-5200","FF3D532G5200HC40CDC01",32,2,46.1],
    ["teamgroup-expert-32-6000","CTCED532G6000HC30DC01",32,2,32],
    ["adata-xpg-lancer-blade-rgb-32-6000","AX5U6000C3016G-DTLABRBK",32,2,40],
    ["teamgroup-vulcan-black-32-5600","FLBD532G5600HC38JDC01",32,2,32.7],
    ["teamgroup-xtreem-black-32-7200","FFXD532G7200HC34ADC01",32,2,48.8],
    ["adata-xpg-lancer-rgb-32-6000","AX5U6000C3032G-CLARBK",32,1,43.56]
  ];
  for(const [id,reference,capacityGb,moduleCount,heightMm] of models){
    const p=realProducts.find(part=>part.id===id);
    assert.equal(p.reference,reference);
    assert.deepEqual([p.spec.capacityGb,p.spec.moduleCount,p.spec.heightMm],[capacityGb,moduleCount,heightMm]);
    assert.ok(filterRealParts(reference,'ram',{minRamGb:capacityGb,maxRamHeight:heightMm}).includes(p));
    assert.ok(!filterRealParts(reference,'ram',{minRamGb:capacityGb,maxRamHeight:heightMm-0.01}).includes(p));
  }
  const cooler='noctua-nh-l12sx77';
  assert.match(realChecks({cooler,ram:'teamgroup-delta-rgb-32-5200'}).warnings.join(' '),/46,1 mm.*encima/);
  assert.doesNotMatch(realChecks({cooler,ram:'corsair-vengeance-rgb-pro-sl-16-3600'}).warnings.join(' '),/ventilador de serie|Confirma la altura/);
});

test('los kits Kingston tienen altura y perfiles por referencia exacta',()=>{
  const models=[
    ["kingston-fury-16-3200","KF432C16BBK2/16","DDR4",16,3200,16,34,["XMP 2.0"],{timings:"16-18-18",voltageV:1.35,warranty:"Limitada de por vida",rgb:false}],
    ["kingston-fury-32-6000","KF560C36BBEK2-32","DDR5",32,6000,36,34.9,["EXPO","XMP 3.0"],{timings:"36-38-38",voltageV:1.35,warranty:"Limitada de por vida",rgb:false}],
    ["kingston-fury-32-3200","KF432C16BBK2/32","DDR4",32,3200,16,34,["XMP 2.0"],{timings:"16-20-20",voltageV:1.35,warranty:"Limitada de por vida",rgb:false}],
    ["kingston-fury-32-5600","KF556C40BBK2-32","DDR5",32,5600,40,34.9,["XMP 3.0"],{timings:"40-40-40",voltageV:1.25,warranty:"Limitada de por vida",rgb:false}],
    ["kingston-fury-64-6000","KF560C36BBEK2-64","DDR5",64,6000,36,34.9,["EXPO","XMP 3.0"],{warranty:"Limitada de por vida",voltageV:1.35,timings:"36-38-38",rgb:false,ecc:false,registered:false,chipBrand:"SK hynix"}],
    ["kingston-fury-32-3600","KF436C18BBK2/32","DDR4",32,3600,18,34,["XMP 2.0"],{timings:"18-22-22",voltageV:1.35,warranty:"Limitada de por vida",rgb:false}]
  ];
  // La web solo recibe los campos que usa: el resto se comprueba sobre la ficha
  // combinada con las fuentes completas de data/spec-overlays/.
  const researched=mergeSpecOverlays(sources);
  for(const [id,reference,memory,capacityGb,testedMt,cas,heightMm,profiles,extra={}] of models){
    const p=realProducts.find(part=>part.id===id);
    assert.equal(p.reference,reference);
    const complete=structuredClone(p);
    applyCatalogSpecFields(complete,researched[id]);
    assert.deepEqual(complete.spec,{memory,capacityGb,moduleCount:2,testedMt,cas,heightMm,profiles,...extra});
    assert.equal(new URL(p.source).hostname,'www.kingston.com');
    assert.doesNotMatch(realChecks({ram:id,cooler:'noctua-nh-l12sx77'}).warnings.join(' '),/Confirma la altura de los módulos RAM|no cabe con el ventilador/);
    assert.match(realChecks({ram:id,cooler:'noctua-nh-d15-g2'}).warnings.join(' '),/no cabe con el ventilador de serie.*retirar el ventilador frontal/);
  }
  // Lote 128: la Trident Z Neo ya documenta 44 mm; el aviso se prueba con un
  // kit sin altura oficial verificada (Crucial Pro OC).
  assert.match(realChecks({ram:'crucial-pro-oc-32-6000',cooler:'noctua-nh-l12sx77'}).warnings.join(' '),/Confirma la altura de los módulos RAM/);
});

test('los kits Flare X5 retienen módulos y exclusiones de la referencia exacta',()=>{
  const gh2='gskill-flare-x5-32-6000-cl30-gh2';
  const base={board:'gigabyte-z890-aorus-elite-wifi7'};
  assert.match(realChecks({...base,ram:gh2}).issues.join(' '),/G.Skill declara.*serie 800/);
  assert.match(realChecks({cpu:'intel-core-ultra-7-265k',ram:gh2}).issues.join(' '),/Intel Core Ultra 100\/200/);
  assert.deepEqual(realChecks({...base,ram:'gskill-flare-x5-32-6000-cl32'}).issues,[]);
  assert.deepEqual(realChecks({...realStarter,ram:gh2}).issues,[]);
  const a=realProducts.find(p=>p.id==='gskill-flare-x5-16-6000-cl36');
  const b=realProducts.find(p=>p.id==='gskill-flare-x5-64-6000-cl36');
  const c=realProducts.find(p=>p.id==='corsair-vengeance-32-6000-cl30');
  assert.deepEqual([a.spec.moduleCount,b.spec.moduleCount,b.spec.capacityGb,c.spec.heightMm],[1,2,64,35]);
});
test('la evidencia de BIOS usa modelo exacto, conserva ceros y enlaza su fuente',()=>{
  let total=0;
  for(const [board,record] of Object.entries(boardCpuEvidence)){
    for(const [cpu,version] of Object.entries(record.versions)){
      total++;
      const evidence=realBiosEvidence({board,cpu});
      assert.equal(evidence?.version,version);
      assert.equal(new URL(evidence.source).protocol,'https:');
      assert.ok(realChecks({board,cpu}).warnings.some(w=>w.includes(version==='all'?'todas las versiones de BIOS':'BIOS '+version+'.')));
    }
  }
  assert.equal(total,2089);
  assert.equal(Object.keys(boardCpuEvidence).length,41);
  assert.equal(realBiosEvidence({cpu:'ryzen-9800x3d',board:'asus-b650ef-wifi'}).version,'2613');
  assert.equal(realBiosEvidence({cpu:'ryzen-9800x3d',board:'asus-tuf-b850-plus-wifi'}).version,'all');
  assert.equal(realBiosEvidence({cpu:'ryzen-7600',board:'asus-b650ef-wifi'}).version,'0602');
  assert.equal(realBiosEvidence({cpu:'ryzen-5600',board:'asrock-b450m-pro4'}).version,'P5.30');
  assert.equal(realBiosEvidence({cpu:'ryzen-5600',board:'asrock-b550m-pro4'}).version,'P2.30');
  assert.equal(realBiosEvidence({cpu:'ryzen-5700x3d',board:'asrock-b450m-pro4'}).version,'P8.01');
  assert.equal(realBiosEvidence({cpu:'ryzen-5600',board:'asus-b650ef-wifi'}),null);
  const unlisted={cpu:'intel-core-i7-11700f',board:'asus-tuf-z490-plus-wifi'};
  assert.equal(realBiosEvidence(unlisted).version,null);
  assert.match(realChecks(unlisted).warnings.join(' '),/No hemos verificado la BIOS/);
  assert.deepEqual(realChecks(unlisted).issues,[]);
  assert.equal(realBiosEvidence({...unlisted,board:'msi-h410m-a-pro'}),null);
  assert.match(realChecks({...unlisted,board:'msi-h410m-a-pro'}).issues.join(' '),/10.ª generación/);
});
test('una placa AM4 puede exigir anclaje Intel y tener exclusiones mecánicas',()=>{
  const board='asrock-x570-phantom-gaming-itx-tb3';
  const base={...fixedBuilds.am4,board};
  assert.equal(normalizeRealSelection(base).board,board);
  assert.match(realChecks(base).issues.join(' '),/fabricante descarta el encaje de la refrigeración/);
  const known=realChecks({...base,cooler:'noctua-nh-u9s-chromax-black'});
  assert.deepEqual(known.issues,[]);
  assert.equal(known.warnings.length,1);
  assert.match(known.warnings[0],/P3\.50/);
  assert.match(realChecks({...base,cooler:'arctic-freezer36'}).issues.join(' '),/requiere anclaje.*LGA115x/);
  const unknown=realChecks({...base,cooler:'deepcool-ak400-black'});
  assert.deepEqual(unknown.issues,[]);
  assert.match(unknown.warnings.join(' '),/espacio alrededor del socket/);
  assert.match(realChecks({...base,cpu:'ryzen-7600'}).issues.join(' '),/sockets distintos/);
  assert.match(realChecks({...base,ssd:'seagate-st8000dm004',cooler:'noctua-nh-u9s-chromax-black'}).warnings.join(' '),/P3\.50/);
});
test('holguras nominales: margen positivo, justo, negativo con decimales y no documentado',()=>{
  const results=selection=>Object.fromEntries(realClearances(selection).map(row=>[row.type,row]));
  assert.deepEqual(results(realStarter).gpu,{type:'gpu',sizeMm:249,limitMm:405,marginMm:156,status:'medido'});
  assert.equal(results(fixedBuilds.am4).cooler.marginMm,1);
  assert.equal(realClearanceLabel(results({...fixedBuilds.am4,cooler:'arctic-freezer36'}).cooler),'Sin margen nominal');
  const long=results({...realStarter,case:'fractal-meshify-c-dark-tg',gpu:'asus-tuf-4090-o24g'}).gpu;
  assert.equal(long.marginMm,-33.2);
  assert.equal(realClearanceLabel(long),'Supera el límite en 33,2 mm');
  assert.equal(results({...realStarter,case:'nzxt-h510-black'}).gpu.status,'no-documentado');
  assert.equal(results({...realStarter,case:'ryzen-7600'}).gpu.marginMm,null);
  assert.equal(results({}).psu.sizeMm,null);
  assert.match(realShoppingList(fixedBuilds.am4),/Refrigeración: 1 mm de margen nominal/);
  const optional={...realStarter,case:'bequiet-pure-base-501-dx-white'};
  assert.equal(results(optional).psu.marginMm,60);
  assert.equal(realClearances(optional,{bottomFan:true}).find(row=>row.type==='psu').marginMm,40);
  assert.equal(realClearances(realStarter,{bottomFan:true}).find(row=>row.type==='psu').limitMm,null);
  assert.match(realShoppingList(optional),/Fuente con ventilador inferior: 40 mm de margen nominal/);
});
test('comparación técnica: conserva variantes, unidades y huecos documentales',()=>{
  const ids=['asus-5060-dual-oc','asus-5070-dual-oc'];
  const comparison=realComparison(ids);
  assert.equal(comparison.type,'gpu');
  assert.deepEqual(comparison.parts.map(p=>p.id),ids);
  const rows=new Map(comparison.rows);
  assert.deepEqual(rows.get('Longitud'),['228 mm','249 mm']);
  assert.deepEqual(rows.get('Potencia de fuente publicada'),['550 W','750 W']);
  assert.deepEqual(rows.get('Referencia'),['DUAL-RTX5060-O8G','DUAL-RTX5070-O12G']);
  assert.deepEqual(rows.get('Año de lanzamiento'),['2025','2025']);
  const only=realProducts.find(p=>p.type==='psu'&&p.browseOnly);
  assert.ok(only);
  const sourceRows=new Map(realComparison(['corsair-rm750e-2025',only.id]).rows);
  assert.deepEqual(sourceRows.get('Potencia nominal'),['750 W',only.spec.watts===undefined?null:only.spec.watts+' W']);
  assert.equal(realComparison(['intel-core-i9-10900x']).parts[0].browseOnly,true);
  for(const invalid of [null,[],['no-existe'],['ryzen-7600','asus-5070-dual-oc'],['ryzen-7600','ryzen-7600'],[...ids,...ids]])assert.equal(realComparison(invalid),null);
  for(const part of realProducts)assert.equal(realComparison([part.id]).type,part.type);
});
test('catálogo: identidades únicas, ocho categorías y fichas HTTPS sin ofertas simuladas',()=>{
  assert.equal(new Set(realProducts.map(p=>p.id)).size,realProducts.length);
  assert.equal(new Set(realProducts.map(p=>p.type)).size,8);
  const identity=p=>JSON.stringify([p.brand.toUpperCase(),p.reference.toUpperCase()]);
  const selectable=realProducts.filter(p=>!p.browseOnly);
  assert.equal(new Set(selectable.map(identity)).size,selectable.length);
  for(const p of realProducts){
    assert.match(p.id,/^[a-z0-9][a-z0-9-]+$/);
    if(p.year!==undefined)assert.ok(Number.isInteger(p.year)&&p.year>=2013&&p.year<=2026,p.id);
    assert.ok(p.spec&&typeof p.spec==='object'&&!Array.isArray(p.spec),p.id);
    if(!p.browseOnly){
      if(p.type==='gpu')assert.ok(['8-pin','16-pin','2x8-pin','3x8-pin','6-pin','8+6-pin','none'].includes(p.spec.connector),p.id);
      if(p.type==='board'&&p.spec.socket==='LGA1151')assert.ok(['intel-100-200','intel-300'].includes(p.spec.platform),p.id);
      if(p.type==='psu'&&p.spec.pcie8Count!==undefined)assert.ok(Number.isInteger(p.spec.pcie8Count)&&p.spec.pcie8Count>=0,p.id);
      const shape={
        cpu:{socket:'string'},gpu:{length:'number',psuMin:'number',connector:'string'},
        board:{socket:'string',memory:'string',form:'string',storage:'list'},
        ram:{memory:'string'},ssd:{storage:'string'},
        psu:{watts:'number',form:'string',length:'number',connectors:'list'},
        case:{forms:'list',maxPsu:p.spec.maxPsu===null?'explicitUnknown':'number',maxGpu:'number',maxCooler:'number'},
        cooler:p.spec.radiatorClass?{sockets:'list',radiatorClass:'number',radiatorLength:'number',radiatorWidth:'number',radiatorThickness:'number'}:{sockets:'list',height:'number'}
      };
      if(p.type==='case'){
        const formats=p.spec.psuForms??[p.spec.psuForm];
        assert.ok(formats.length&&formats.every(form=>['ATX','SFX','SFX-L'].includes(form)),p.id);
        assert.equal(new Set(formats).size,formats.length,p.id);
      }
      for(const field of p.type==='gpu'?['height','thickness']:p.type==='case'?['maxGpuHeight','maxGpuThickness']:[]){
        const value=p.spec[field];
        if(value!==undefined)assert.ok(Number.isFinite(value)&&value>0,p.id+' '+field);
      }
      if(p.type==='case'&&p.spec.gpuConnectorIncluded!==undefined)assert.equal(typeof p.spec.gpuConnectorIncluded,'boolean',p.id+' gpuConnectorIncluded');
      for(const [field,kind] of Object.entries(shape[p.type])){
        const value=p.spec[field];
        assert.ok(kind==='list'?Array.isArray(value)&&value.every(x=>typeof x==='string'&&x.length):
          kind==='number'?Number.isFinite(value)&&value>0:kind==='explicitUnknown'?value===null:typeof value==='string'&&value.length,p.id+' '+field);
      }
    }
    assert.ok(p.reference&&p.summary);
    assert.equal(new URL(p.source).protocol,'https:');
    assert.ok(!('offers' in p)&&!('stock' in p)&&!('price' in p));
  }
});

test('lote 288: altas del feed con EAN, ficha oficial y specs de su categoría',()=>{
  const byId=id=>realProducts.find(part=>part.id===id);
  const entries=[
    ['asus-tuf-b850m-plus','board','ASUS','90MB1IX0-M0EAY0','4711387775172'],
    ['hiditec-gdx850-v3','psu','Hiditec','PSU010050','8436545693926'],
    ['nox-urano-pro-white-850w','psu','NOX','NXURPRO850BZWH','8436587976025'],
    ['abysm-oceanic-lcd-240-black','cooler','Abysm','AB324011','8436617920431'],
    ['abysm-danube-sava-h400-white','case','Abysm','AB123015','6974560225866'],
    ['crucial-e100-1tb','ssd','Crucial','CT1000E100SSD8','0649528946157']
  ];
  for(const [id,type,brand,reference,ean] of entries){
    const part=byId(id);
    assert.ok(part,id);
    assert.deepEqual([part.type,part.brand,part.reference,part.ean],[type,brand,reference,ean],id);
    assert.equal(part.browseOnly,undefined,id);
    assert.match(part.source,/^https:\/\//,id);
  }
  const board=byId('asus-tuf-b850m-plus');
  assert.deepEqual([board.spec.socket,board.spec.memory,board.spec.form,board.spec.wifi],[
    'AM5','DDR5','mATX','Sin Wi-Fi integrado'
  ]);
  assert.deepEqual(board.spec.storage,['NVMe 2242','NVMe 2260','NVMe 2280']);
  assert.deepEqual([board.spec.nvmeSlots,board.spec.sataPorts,board.spec.dimmSlots],[3,4,4]);
  const casePart=byId('abysm-danube-sava-h400-white');
  assert.deepEqual([casePart.spec.maxGpu,casePart.spec.maxCooler,casePart.spec.maxPsu,casePart.spec.frontUsbC],[410,180,null,10]);
  assert.deepEqual(casePart.spec.radiatorMounts,{top:[120,240,280,360],rear:[120]});
  const cooler=byId('abysm-oceanic-lcd-240-black');
  assert.deepEqual([cooler.spec.radiatorClass,cooler.spec.radiatorLength,cooler.spec.radiatorWidth,cooler.spec.radiatorThickness,cooler.spec.radiatorFanThickness],[240,277,120,27,25]);
  for(const socket of ['AM4','AM5','LGA1700','LGA1851'])assert.ok(cooler.spec.sockets.includes(socket),socket);
  assert.deepEqual([byId('hiditec-gdx850-v3').spec.watts,byId('hiditec-gdx850-v3').spec.pcie8Count,byId('hiditec-gdx850-v3').spec.pcie8Terminals],[850,3,6]);
  const nox=byId('nox-urano-pro-white-850w');
  assert.equal(nox.spec.pcie8Count,undefined);
  assert.deepEqual([nox.spec.watts,nox.spec.length,nox.spec.pcie8Terminals,nox.spec.modular],[850,140,4,'no modular']);
  assert.deepEqual([byId('crucial-e100-1tb').spec.storage,byId('crucial-e100-1tb').spec.capacity],['NVMe 2280','1 TB']);
  for(const id of ['asus-tuf-b850m-plus','hiditec-gdx850-v3','crucial-e100-1tb']){
    assert.deepEqual(realChecks({...fixedBuilds.am5,[byId(id).type]:id}),{issues:[],warnings:[],count:8},id);
  }
  assert.match(realChecks({...fixedBuilds.am5,psu:'nox-urano-pro-white-850w'}).issues.join(' '),/cables directos/);
});

test('los montajes de referencia pasan los controles; mezclar plataformas o una fuente insuficiente avisa',()=>{
  for(const preset of [fixedBuilds.am4,fixedBuilds.am5,fixedBuilds['4k'],fixedBuilds.sff])assert.deepEqual(realChecks(preset),{issues:[],warnings:[],count:8});
  assert.match(realChecks({...realStarter,cpu:'ryzen-5600'}).issues.join(' '),/sockets distintos.*AM4.*AM5/);
  assert.match(realChecks({...realStarter,ram:'kingston-fury-16-3200'}).issues.join(' '),/generación DDR.*DDR4.*DDR5/);
  assert.match(realChecks({...realStarter,psu:'corsair-rm650e-2025'}).issues.join(' '),/recomendación de ASUS/);
  assert.deepEqual(realChecks({cpu:'asus-5070-dual-oc'}),{issues:[],warnings:[],count:0});
});

test('los kits exactos distinguen tamaño, perfil y número de ranuras comprobado',()=>{
  const tall='kingston-fury-rgb-32-6000-cl30', low='kingston-fury-32-6000-cl30';
  const compact={...fixedBuilds.sff,ram:'kingston-fury-128-5600'};
  assert.match(realChecks(compact).issues.join(' '),/4 módulos de RAM.*2 ranuras/);
  assert.deepEqual(realChecks({...realStarter,ram:compact.ram}).issues,[]);
  // Lotes 127/128/145/146: ya no queda ninguna placa sin dimmSlots; la
  // B560M Steel Legend (último ejemplo del aviso) ya documenta 4 ranuras.
  assert.deepEqual(realChecks({...realStarter,ram:compact.ram,board:'asrock-b650m-pro-rs'}).warnings,[]);
  assert.deepEqual(realChecks({...realStarter,ram:compact.ram,board:'asus-proart-x870e-creator-wifi'}).warnings,[]);
  assert.deepEqual(realChecks({...realStarter,ram:compact.ram,board:'asrock-b560m-steel-legend'}).warnings,[]);
  const old={...fixedBuilds.am4,ram:'kingston-fury-128-3200'};
  assert.deepEqual(realChecks(old).issues,[]);
  assert.match(realChecks({...old,board:'asrock-x570-phantom-gaming-itx-tb3'}).issues.join(' '),/4 módulos de RAM.*2 ranuras/);
  const metrics=new Map(realComparison([low,tall]).rows);
  assert.deepEqual(metrics.get('Capacidad del kit'),['32 GB','32 GB']);
  assert.deepEqual(metrics.get('Módulos'),['2','2']);
  assert.deepEqual(metrics.get('Velocidad del perfil'),['6000 MT/s','6000 MT/s']);
  assert.deepEqual(metrics.get('Altura del módulo'),['34,9 mm','42,23 mm']);
  assert.deepEqual(metrics.get('Perfiles publicados'),['EXPO · XMP 3.0','EXPO · XMP 3.0']);
});
test('los NVMe compactos distinguen 2230, 2242 y 2280 sin cambiar el ID publicado',()=>{
  const nv3=realProducts.find(part=>part.id==='kingston-nv3-2230-1tb');
  assert.equal(nv3.reference,'SNV3SM3/1T0');
  assert.equal(nv3.spec.storage,'NVMe 2230');
  const micro='corsair-mp600-micro-r2-2tb';
  const compact='western-digital-sn770m-2000';
  assert.match(realChecks({...realStarter,ssd:micro}).issues.join(' '),/no admite el formato/);
  assert.deepEqual(realChecks({...realStarter,ssd:micro,board:'asus-rog-strix-b650e-i-gaming-wifi'}).issues,[]);
  assert.deepEqual(realChecks({...realStarter,ssd:compact,board:'asrock-b850-steel-legend-wifi'}).issues,[]);
  assert.match(realChecks({...realStarter,ssd:micro,board:'asrock-b850-steel-legend-wifi'}).issues.join(' '),/no admite el formato/);
  assert.equal(filterRealParts('MP600','ssd',{storage:'nvme-2242'}).length,3);
  assert.equal(filterRealParts('MP600','ssd',{storage:'nvme-2230'}).length,5);
  assert.deepEqual(new Map(realComparison([compact,micro]).rows).get('Interfaz y formato'),['NVMe 2230','NVMe 2242']);
});
test('comparar montajes devuelve solo los cambios exactos y sus propios avisos',()=>{
  const mini={...fixedBuilds.sff}, am4={...fixedBuilds.am4};
  const diff=realBuildDiff(am4,mini);
  assert.equal(diff.total,8);
  assert.deepEqual(diff.differences.map(x=>x.type),['cpu','gpu','board','ram','psu','case','cooler']);
  const graphics=diff.differences.find(x=>x.type==='gpu');
  assert.equal(graphics.from.reference,'DUAL-RTX5060-O8G');
  assert.equal(graphics.to.reference,'DUAL-RTX5070-O12G');
  assert.deepEqual(diff.checksA.warnings,[]);
  assert.deepEqual(diff.checksB.warnings,[]);
  assert.match(realBuildDiff(am4,{...fixedBuilds.am5,case:'msi-mag-forge-320r-airflow-black'}).checksB.warnings.join(' '),/conector de alimentación juntos/);
  assert.deepEqual(realBuildDiff(mini,mini).differences,[]);
  assert.equal(realBuildDiff(mini,{...am4,gpu:'ryzen-7600'}),null);
  assert.deepEqual([mini,am4],[fixedBuilds.sff,fixedBuilds.am4]);
});
test('los montajes reales guardados validan referencias y no reemplazan nombres repetidos',()=>{
  const mini=serializeRealBuildCode(fixedBuilds.sff), am5=serializeRealBuildCode(fixedBuilds.am5);
  assert.deepEqual(normalizeRealSavedBuilds(null),[]);
  assert.deepEqual(normalizeRealSavedBuilds([
    {name:'  PC   pequeño ',code:mini},{name:'pc pequeño',code:am5},
    {name:'otro',code:'1.incompleto'},{name:'AM5',code:am5},{name:'',code:am5}
  ]),[{name:'PC pequeño',code:mini},{name:'AM5',code:am5}]);
  assert.equal(serializeRealBuildCode({...fixedBuilds.sff,psu:'ryzen-7600'}),null);
  assert.equal(normalizeRealSavedBuilds(Array.from({length:10},(_,i)=>({name:'PC '+i,code:mini}))).length,6);
});
test('el enlace real exige ocho IDs fiables y no transporta el estado demo',()=>{
  const href=catalogBuildUrl(fixedBuilds.sff,'https://piezaclave.example/?pieza=ryzen-7600&build=demo#antiguo');
  const link=new URL(href);
  assert.equal(link.hash,'#real-build-title');
  assert.deepEqual([...link.searchParams.keys()],[realBuildParam]);
  const code=link.searchParams.get(realBuildParam);
  assert.deepEqual(parseRealBuildCode(code),fixedBuilds.sff);
  assert.equal(parseRealBuildCode(code.replace('asus-5070-dual-oc','nvidia-geforce-rtx-5070')),null);
  assert.equal(parseRealBuildCode(code.replace('asus-5070-dual-oc','ryzen-7600')),null);
  assert.equal(parseRealBuildCode('2'+code.slice(1)),null);
  assert.equal(parseRealBuildCode(code.split('.').slice(0,-1).join('.')),null);
  assert.equal(parseRealBuildCode('1.'+'a'.repeat(512)),null);
  assert.equal(catalogBuildUrl({...realStarter,psu:'ryzen-7600'},href),null);
  assert.equal(catalogBuildUrl(realStarter,'file:///tmp/index.html'),null);
});
test('las familias Samsung 970 y Kingston KC600 conservan capacidad, referencia e interfaz',()=>{
  const nvme=filterRealParts('970','ssd',{brand:'Samsung',storage:'nvme'});
  assert.equal(nvme.length,10);
  assert.deepEqual(nvme.filter(p=>p.model.startsWith('970 EVO ')).map(p=>p.year).sort(),[2018,2018,2018,2018,2019,2019,2019,2019]);
  const pro=filterRealParts('MZ-V7P1T0BW','ssd',{storage:'nvme'})[0];
  const sata=filterRealParts('SKC600/1024G','ssd',{storage:'sata-25'})[0];
  assert.equal(pro?.spec.capacity,'1 TB');
  assert.equal(sata?.spec.capacity,'1024 GB');
  assert.deepEqual(filterRealParts('SKC600','ssd',{storage:'nvme'}),[]);
  assert.deepEqual(filterRealParts('KC600','ssd',{storage:'sata-m2'}),[]);
  assert.equal(filterRealParts('KC600','ssd',{storage:'sata-25'}).length,4);
  const rows=new Map(realComparison([pro.id,sata.id]).rows);
  assert.deepEqual(rows.get('Interfaz y formato'),['NVMe 2280','SATA 2.5']);
  assert.deepEqual(realChecks({...realStarter,ssd:pro.id}).issues,[]);
  // Lote 279: ya no queda caja seleccionable sin bahías 2,5 documentadas.
  assert.equal(realProducts.some(p=>p.type==='case'&&!p.browseOnly&&p.spec.driveBays25===undefined),false);
});

test('capacidad mínima: GB y TB nominales, límites exactos y combinación por interfaz',()=>{
  const results=(q,minStorageGb,storage='')=>filterRealParts(q,'ssd',{storage,minStorageGb}).map(p=>p.id);
  assert.deepEqual(results('MZ-V9S1T0BW',1000),['samsung-990-evo-plus-1tb']);
  assert.deepEqual(results('MZ-V9S1T0BW',1001),[]);
  assert.deepEqual(results('MZ-V9S2T0BW',2000,'nvme'),['samsung-990-evo-plus-2tb']);
  assert.deepEqual(results('MZ-V9S2T0BW',2000,'sata-25'),[]);
  assert.deepEqual(results('SKC600/1024G',1024,'sata-25'),['kingston-kc600-1024gb']);
  assert.deepEqual(results('SKC600/1024G',1025),[]);
  assert.deepEqual(results('SA400S37/960G',1000,'sata-25'),[]);
  assert.ok(results('ST8000DM004',8000,'sata-35').length);
  assert.equal(filterRealParts('ryzen 5 7600','cpu',{minStorageGb:8000})[0]?.id,'ryzen-7600');
});

test('el catálogo histórico distingue 860 QVO, A2000 y SN550 por referencia e interfaz',()=>{
  const sata=filterRealParts('860 QVO','ssd',{storage:'sata-25'});
  assert.equal(sata.length,3);
  assert.ok(sata.every(p=>p.year===2018&&!p.browseOnly));
  assert.equal(filterRealParts('A2000','ssd',{storage:'nvme'}).length,3);
  const wd=filterRealParts('SN550','ssd',{storage:'nvme'});
  assert.deepEqual(wd.map(p=>p.year).sort(),[2019,2019,2019,2020]);
  const a=filterRealParts('SA2000M8/500G','ssd',{storage:'nvme'})[0];
  const q=filterRealParts('MZ-76Q2T0BW','ssd',{storage:'sata-25'})[0];
  const w=filterRealParts('WDS200T2B0C','ssd',{storage:'nvme'})[0];
  const rows=new Map(realComparison([q.id,a.id,w.id]).rows);
  assert.deepEqual(rows.get('Capacidad nominal'),['2 TB','500 GB','2 TB']);
  assert.deepEqual(rows.get('Interfaz y formato'),['SATA 2.5','NVMe 2280','NVMe 2280']);
  assert.deepEqual(filterRealParts('WDS200T2B0C','ssd',{storage:'sata-25'}),[]);
});

test('SATA M.2 no es NVMe ni un disco de bahía; se comprueba por placa',()=>{
  const sata='western-digital-blue-sa510-m2-1tb';
  const s25='western-digital-blue-sa510-1tb';
  const p=realProducts.find(part=>part.id===sata);
  assert.equal(p.reference,'WDS100T3B0B');
  assert.equal(realProducts.find(part=>part.id===s25).reference,'WDS100T3B0A');
  assert.deepEqual(realChecks({...fixedBuilds.am4,ssd:sata}),{issues:[],warnings:[],count:8});
  const am5=realChecks({...realStarter,ssd:sata});
  assert.deepEqual(am5.issues,['La placa no admite una unidad SATA M.2 2280 en sus ranuras M.2.']);
  assert.deepEqual(realChecks({...realStarter,ssd:s25}).issues,[]);
  assert.match(realChecks({...fixedBuilds.sff,ssd:sata}).issues.join(' '),/no admite una unidad SATA M.2/);
  assert.deepEqual(realChecks({...fixedBuilds.am4,board:'asrock-b450m-pro4',ssd:sata}).issues,[]);
  // Lote 279: la PURE B850M documenta M.2 solo PCIe (sataM2Sizes []), ya no es desconocido.
  const unknown=realChecks({...realStarter,board:'sapphire-pure-b850m-wifi',ssd:sata});
  assert.match(unknown.issues.join(' '),/no admite una unidad SATA M.2/);
  assert.match(realChecks({...realStarter,board:'asrock-b650m-pro-rs',ssd:sata}).issues.join(' '),/no admite una unidad SATA M.2/);
  const rows=new Map(realComparison([sata,s25,'samsung-990-pro-2tb']).rows);
  assert.deepEqual(rows.get('Interfaz y formato'),['M.2 SATA 2280','SATA 2.5','NVMe 2280']);
  assert.deepEqual(rows.get('Capacidad nominal'),['1 TB','1 TB','2 TB']);
  assert.deepEqual(filterRealParts('SA510','ssd',{storage:'sata-m2'}).map(x=>x.spec.storage),Array(4).fill('M.2 SATA 2280'));
  assert.equal(filterRealParts('SA510','ssd',{storage:'nvme'}).length,0);
  assert.equal(filterRealParts('DUAL-RTX5070-O12G','gpu',{storage:'sata-m2'})[0]?.id,'asus-5070-dual-oc');
});
test('los AIO distinguen el tamaño nominal de la longitud real y no heredan la altura de aire',()=>{
  const mini={...fixedBuilds.am4};
  const rad240='arctic-liquid-freezer-iii-240-black', rad360='arctic-liquid-freezer-iii-360-black';
  assert.match(realChecks({...mini,cooler:rad240}).warnings.join(' '),/240 mm nominales: posición frontal/);
  assert.deepEqual(realChecks({...mini,cooler:rad240}).issues,[]);
  assert.deepEqual(realChecks({...mini,cooler:rad360}).issues,['La caja no admite un radiador de 360 mm nominales en las posiciones documentadas.']);
  assert.doesNotMatch(realChecks({...mini,cooler:rad360}).issues.join(' '),/altura admitida/);
  assert.match(realChecks({...realStarter,case:'corsair-5000d-airflow-black',cooler:rad360}).warnings.join(' '),/frontal, superior, lateral/);
  assert.match(realChecks({...fixedBuilds.sff,cooler:rad240}).warnings.join(' '),/240 mm nominales: posición lateral, inferior/);
  const rows=new Map(realComparison([rad240,rad360]).rows);
  assert.deepEqual(rows.get('Longitud real del radiador'),['277 mm','398 mm']);
  assert.equal(realClearances({...mini,cooler:rad240}).find(row=>row.type==='cooler').status,'radiador');
  assert.equal(realCandidateChecker(mini)(rad240).passes,false);
});
test('las variantes RDNA 2 conservan conectores y distintos umbrales de fuente',()=>{
  const fighter='powercolor-fighter-rx6700xt', swft='xfx-swft309-rx6700xt-core';
  const compact={...fixedBuilds.sff};
  const cards=new Map(realComparison([fighter,swft]).rows);
  assert.deepEqual(cards.get('Conector de alimentación'),['8+6-pin','2x8-pin']);
  assert.deepEqual(cards.get('Potencia de fuente publicada'),['650 W','650 W']);
  assert.deepEqual(cards.get('Fuente recomendada adicional'),[null,'750 W']);
  assert.deepEqual(realChecks({...compact,gpu:fighter}).issues,[]);
  assert.deepEqual(realChecks({...compact,gpu:swft}).issues,[]);
  const low={...fixedBuilds.am4,gpu:swft};
  assert.match(realChecks(low).warnings.join(' '),/XFX recomienda 750 W/);
  const six={...compact,gpu:'powercolor-fighter-rx6500xt-itx'};
  assert.deepEqual(realChecks(six).issues,[]);
  assert.notEqual(realProducts.find(p=>p.id===swft)?.reference,
    realProducts.find(p=>p.id==='xfx-swft309-rx6700-core')?.reference);
});
test('el ejemplo compacto no muestra avisos y distingue formato de fuente y grosor',()=>{
  const sff=fixedBuilds.sff, base=realChecks(sff);
  assert.deepEqual(normalizeRealSelection(sff),sff);
  assert.equal(base.count,8);
  assert.deepEqual(base.issues,[]);
  assert.deepEqual(base.warnings,[]);
  assert.equal(realClearances(sff).find(p=>p.type==='psu').marginMm,30);
  const atx={...sff,psu:'corsair-rm750e-2025'};
  assert.match(realChecks(atx).issues.join(' '),/fuente no encajan/);
  assert.equal(realClearances(atx).find(p=>p.type==='psu').status,'formato');
  const large=realChecks({...sff,gpu:'asus-tuf-4090-o24g',psu:'corsair-sf850-atx31'});
  assert.match(large.issues.join(' '),/supera la longitud/);
  assert.match(large.issues.join(' '),/límite de grosor/);
  const xt={...sff,gpu:'sapphire-pulse-rx9070xt'};
  assert.equal(realClearances(xt).find(row=>row.type==='gpu').marginMm,10);
  assert.deepEqual(realChecks(xt).issues,['La gráfica supera el límite de grosor de la caja.']);
  assert.deepEqual(realChecks({...sff,gpu:'sapphire-pulse-rx9070'}).issues,[]);
  assert.match(realChecks({...sff,gpu:'galax-5060-black-lp-8gb'}).warnings.join(' '),/altura y grosor/);
  assert.doesNotMatch(realChecks({...sff,gpu:'galax-5060-black-lp-8gb'}).warnings.join(' '),/conector de alimentación juntos/);
  assert.deepEqual(realCandidateChecker(sff)('asus-5060-dual-oc'),{issues:[],warnings:[],passes:true});
  assert.equal(realCandidateChecker(sff)('sapphire-pulse-rx9070xt').passes,false);
  const forge={...sff,case:'msi-mag-forge-320r-airflow-black',psu:'corsair-rm750e-2025'};
  assert.deepEqual(realChecks(forge),{issues:[],warnings:['Comprueba que la gráfica y su conector de alimentación juntos no superen los límites de la caja.'],count:8});
  assert.deepEqual(new Map(realComparison(['coolermaster-nr200-black','coolermaster-q300l']).rows).get('Formatos de fuente'),['SFX · SFX-L','ATX']);
});
test('las Pascal compactas y de gama alta conservan la alimentación del modelo exacto',()=>{
  const models=[
    ['gigabyte-gtx1050-oc-lp',167,68.9,'none',300],
    ['gigabyte-gtx1050ti-oc-lp',167,68.9,'none',300],
    ['msi-gtx1050ti-gaming-x-4g',229,131,'6-pin',300],
    ['msi-gtx1060-aero-itx-3g-oc',175,115,'6-pin',400],
    ['msi-gtx1060-aero-itx-6g-oc',175,115,'6-pin',400],
    ['msi-gtx1080-gaming-x-8g',279,140,'8+6-pin',500],
    ['msi-gtx1080ti-gaming-x-11g',290,140,'2x8-pin',600]
  ];
  for(const [id,length,height,connector,psuMin] of models){
    const part=realProducts.find(p=>p.id===id);
    assert.deepEqual([part.spec.length,part.spec.height,part.spec.connector,part.spec.psuMin],[length,height,connector,psuMin]);
    assert.equal(normalizeRealSelection({gpu:id}).gpu,id);
  }
  assert.match(realProducts.find(p=>p.id===models[3][0]).summary,/^3 GB GDDR5/);
  assert.match(realProducts.find(p=>p.id===models[4][0]).summary,/^6 GB GDDR5/);
  const twoEight={connectors:['8-pin'],pcie8Count:2};
  assert.equal(gpuPowerEvidence('8+6-pin',twoEight),'unknown');
  assert.equal(gpuPowerEvidence('2x8-pin',twoEight),'ok');
});

test('el filtro de gráfica exige longitud documentada y distingue sin cable de sin datos',()=>{
  const base='GV-N1656OC-4GD';
  const by=(opts)=>filterRealParts(base,'gpu',opts).map(p=>p.id);
  const id=rev=>'gigabyte-gtx1650-d6-oc-rev'+rev;
  assert.deepEqual(by({gpuConnector:'none',gpuMaxLength:153}),[id(1)]);
  assert.deepEqual(by({gpuConnector:'none',gpuMaxLength:152.9}),[]);
  assert.deepEqual(by({gpuConnector:'8-pin',gpuMaxLength:170}),[id(4)]);
  assert.deepEqual(by({gpuConnector:'6-pin',gpuMaxLength:171.9}),[]);
  assert.deepEqual(by({gpuConnector:'6-pin',gpuMaxLength:172}),[id(2),id(3)]);
  const general=filterRealParts('GTX 1650','gpu',{gpuConnector:'unknown'});
  assert.ok(general.some(p=>p.browseOnly));
  assert.ok(general.every(p=>p.spec.connector===undefined));
  assert.ok(!filterRealParts('GTX 1650','gpu',{gpuMaxLength:500}).some(p=>p.browseOnly));
  assert.deepEqual(filterRealParts('NV3','ssd',{gpuMaxLength:10,gpuConnector:'none'}),filterRealParts('NV3','ssd'));
});
test('la misma referencia GTX 1650 D6 OC tiene medidas y cables distintos por revisión',()=>{
  const models=[['none',153,116,36],['6-pin',172,122,40],['6-pin',172,122,40],['8-pin',170,121.3,36.4]];
  const noCable={connectors:[]};
  const onlySix={connectors:['6-pin']};
  const savedIds=[];
  for(const [index,[connector,length,height,thickness]] of models.entries()){
    const revision=index+1;
    const id='gigabyte-gtx1650-d6-oc-rev'+revision;
    const gpu=realProducts.find(p=>p.id===id);
    assert.ok(gpu&&!gpu.browseOnly);
    assert.equal(gpu.reference,'GV-N1656OC-4GD rev. '+revision+'.0');
    assert.deepEqual([gpu.spec.length,gpu.spec.height,gpu.spec.thickness,gpu.spec.connector,gpu.spec.psuMin,gpu.spec.displayOutputs,gpu.spec.maxResolution,gpu.spec.multiDisplay,gpu.spec.recommendedPsuW,gpu.spec.tdpW,gpu.spec.boostMhz],[length,height,thickness,connector,300,'1x DisplayPort 1.4, 1x HDMI 2.0b, 1x DVI-D','7680x4320',3,300,75,revision===4?1620:1635]);
    assert.equal(gpuPowerEvidence(gpu.spec.connector,noCable),revision===1?'ok':'mismatch');
    assert.equal(gpuPowerEvidence(gpu.spec.connector,onlySix),revision<4?'ok':'mismatch');
    assert.equal(normalizeRealSelection({gpu:id}).gpu,id);
    savedIds.push(id);
  }
  assert.match(realProducts.find(gpu=>gpu.id===savedIds[0]).summary,/Sin conector de alimentación auxiliar/);
  const comparison=new Map(realComparison([savedIds[0],savedIds[3]]).rows);
  assert.deepEqual(comparison.get('Conector de alimentación'),['No requiere','8-pin']);
});

test('potencia mínima y formato solo acotan fuentes con esos datos documentados',()=>{
  const models=(q,opts)=>filterRealParts(q,'psu',opts).map(p=>p.id);
  assert.deepEqual(models('CP-9020284-EU',{psuForm:'SFX',minPsuWatts:750}),['corsair-sf750-atx31']);
  assert.deepEqual(models('CP-9020284-EU',{psuForm:'ATX',minPsuWatts:750}),[]);
  assert.deepEqual(models('CP-9020284-EU',{psuForm:'SFX',minPsuWatts:751}),[]);
  assert.deepEqual(models('CP-9020271-EU',{psuForm:'ATX',minPsuWatts:1000}),['corsair-rm1000x-2024']);
  const all=filterRealParts('','psu',{psuForm:'ATX',minPsuWatts:850});
  assert.ok(all.length>1&&all.every(p=>p.spec.form==='ATX'&&Number.isFinite(p.spec.watts)&&p.spec.watts>=850));
  assert.equal(filterRealParts('ryzen 5 7600','cpu',{psuForm:'SFX',minPsuWatts:1500})[0]?.id,'ryzen-7600');
});
test('el filtro de caja combina formato documentado y hueco nominal sin redondear',()=>{
  const models=(query,filters)=>filterRealParts(query,'case',filters).map(part=>part.id);
  const mini='FD-CA-MESH-C-MINI-BKO-TGD';
  assert.deepEqual(models(mini,{caseBoardForm:'ATX',caseMinGpuRoom:300}),[]);
  assert.deepEqual(models(mini,{caseBoardForm:'mATX',caseMinGpuRoom:315}),['fractal-meshify-c-mini-dark-tg']);
  assert.deepEqual(models(mini,{caseBoardForm:'mATX',caseMinGpuRoom:315.1}),[]);
  assert.deepEqual(models(mini,{caseBoardForm:'Mini-ITX',caseMinGpuRoom:0}),['fractal-meshify-c-mini-dark-tg']);
  assert.equal(filterRealParts('ryzen 5 7600','cpu',{caseBoardForm:'ATX',caseMinGpuRoom:999})[0]?.id,'ryzen-7600');
});
test('las fuentes modulares distinguen cuatro terminales de cuatro cables independientes',()=>{
  const models=['corsair-rm750x-2024','corsair-rm850x-2024','corsair-rm1000x-2024','bequiet-pure-power-13m-1000'].map(id=>realProducts.find(p=>p.id===id));
  const specs=models.map(p=>p.spec);
  assert.deepEqual(specs.map(p=>p.length),[160,160,160,160]);
  assert.deepEqual(specs.map(p=>p.pcie8Count),[2,3,4,undefined]);
  assert.deepEqual(specs.map(p=>p.pcie8Terminals),[2,3,4,4]);
  assert.deepEqual(specs.map(p=>gpuPowerEvidence('3x8-pin',p)),['mismatch','ok','ok','unknown']);
  assert.ok(specs.every(p=>gpuPowerEvidence('16-pin',p)==='ok'&&p.sataPower));
  assert.equal(filterRealParts('BP024EU','psu')[0]?.spec.pcie8Terminals,2);
});
test('las Corsair CX y CX-M no cuentan terminales de un mismo cable como cables independientes',()=>{
  const models=[['cx550',125,1,2],['cx650',125,1,2],['cx750',125,2,3],['cx650m',140,1,2],['cx750m',140,2,4]];
  for(const [model,length,cables,heads] of models){
    const psu=realProducts.find(p=>p.id==='corsair-'+model+'-eu');
    assert.match(psu.reference,/-EU$/);
    assert.deepEqual([psu.spec.length,psu.spec.pcie8Count,psu.spec.pcie8Terminals],[length,cables,heads]);
    assert.equal(gpuPowerEvidence('2x8-pin',psu.spec),cables===2?'ok':'mismatch');
    assert.equal(gpuPowerEvidence('6-pin',psu.spec),'ok');
    assert.equal(gpuPowerEvidence('3x8-pin',psu.spec),'mismatch');
    assert.equal(gpuPowerEvidence('16-pin',psu.spec),'mismatch');
  }
  const cards=new Map(realComparison(['corsair-cx650-eu','corsair-cx750m-eu']).rows);
  assert.deepEqual(cards.get('Cables PCIe independientes documentados'),['1','2']);
  assert.deepEqual(cards.get('Terminales PCIe 6+2 documentados'),['2','4']);
  const build={...realStarter,gpu:'xfx-swft309-rx6700xt-core'};
  assert.match(realChecks({...build,psu:'corsair-cx650-eu'}).issues.join(' '),/cables directos/);
  assert.deepEqual(realChecks({...build,psu:'corsair-cx750m-eu'}).issues,[]);
});
test('la alimentación de GPU separa ausencia, cable no documentado y cantidad comprobada',()=>{
  const supply={connectors:['8-pin','16-pin']};
  assert.equal(gpuPowerEvidence('none',{connectors:[]}), 'ok');
  assert.equal(gpuPowerEvidence('16-pin',supply), 'ok');
  assert.equal(gpuPowerEvidence('8-pin',supply), 'ok');
  assert.equal(gpuPowerEvidence('6-pin',supply), 'unknown');
  assert.equal(gpuPowerEvidence('6-pin',{...supply,has6Plus2:true}), 'ok');
  assert.equal(gpuPowerEvidence('2x8-pin',supply), 'unknown');
  assert.equal(gpuPowerEvidence('2x8-pin',{...supply,pcie8Count:1}), 'mismatch');
  assert.equal(gpuPowerEvidence('2x8-pin',{...supply,pcie8Count:2}), 'ok');
  assert.equal(gpuPowerEvidence('3x8-pin',{...supply,pcie8Count:2}), 'mismatch');
  assert.equal(gpuPowerEvidence('8+6-pin',{...supply,pcie8Count:2}), 'unknown');
  assert.equal(gpuPowerEvidence('8+6-pin',{...supply,pcie8Count:2,has6Plus2:true}), 'ok');
  assert.equal(gpuPowerEvidence('8+6-pin',{...supply,connectors:['8-pin','6-pin'],pcie8Count:1}), 'ok');
  assert.equal(gpuPowerEvidence('2x8-pin',{connectors:['16-pin']}), 'mismatch');
});
test('el montaje real diferencia chipsets Intel y verifica cables GPU si consta su número',()=>{
  const find=(type,ref)=>realProducts.find(p=>p.type===type&&p.reference===ref).id;
  const legacy=find('cpu','i7-7700K'), newer=find('cpu','i9-9900K');
  const z390=find('board','Z390-A PRO');
  assert.match(realChecks({cpu:legacy,board:z390}).issues.join(' '),/chipset/);
  assert.deepEqual(realChecks({cpu:newer,board:z390}).issues,[]);
  const gen11=find('cpu','i7-11700K'), gen10=find('cpu','i5-10400F');
  const h410=find('board','H410M-A PRO');
  assert.match(realChecks({cpu:gen11,board:h410}).issues.join(' '),/10.ª generación/);
  assert.deepEqual(realChecks({cpu:gen10,board:h410}).issues,[]);
  const selection={...realStarter,gpu:'gigabyte-rx9070-gaming-oc',psu:'bequiet-pure-power-12m-750'};
  assert.match(realChecks(selection).warnings.join(' '),/cables PCIe independientes/);
  assert.deepEqual(realChecks({...selection,psu:'seasonic-vertex-gx31-750'}).warnings,[]);
});
test('un HDD SATA exige puerto, alimentación y bahía; los datos ausentes no son compatibilidad verificada',()=>{
  const hdd=realProducts.find(p=>p.reference==='ST8000DM004');
  assert.ok(hdd);
  const known={...realStarter,ssd:hdd.id};
  assert.deepEqual(realChecks(known),{issues:[],warnings:[],count:8});
  // Lote 279: ya no queda caja seleccionable sin bahías 3,5 documentadas.
  assert.equal(realProducts.some(p=>p.type==='case'&&!p.browseOnly&&p.spec.driveBays35===undefined),false);
});
test('la selección recuperada no admite IDs desconocidos ni piezas de otra categoría',()=>{
  assert.deepEqual(normalizeRealSelection(null),realStarter);
  assert.deepEqual(normalizeRealSelection({cpu:'asus-5060-dual-oc',gpu:'gpu1',ssd:'samsung-990-pro-2tb',bad:'x'}),
    {...realStarter,ssd:'samsung-990-pro-2tb'});
});
test('la lista de piezas escrita enlaza la BIOS documentada sin añadir precio ni stock',()=>{
  const text=realShoppingList({...fixedBuilds.am4,board:'asrock-b450m-pro4'});
  assert.match(text,/BIOS P5\.30/);
  assert.match(text,/Lista oficial de CPU y BIOS de ASRock: https:\/\/www\.asrock\.com\/support\/cpu\.es\.asp\?s=AM4&u=695/);
  assert.match(text,/DUAL-RTX5060-O8G/);
  assert.match(text,/Espacio nominal en la caja/);
  assert.doesNotMatch(text,/\d\s*€|en stock/i);
});
test('la lista de compra conserva referencias, fuentes y advertencias, no inventa precios',()=>{
  const text=realShoppingList({...realStarter,psu:'corsair-rm650e-2025'});
  assert.match(text,/DUAL-RTX5070-O12G/);
  assert.match(text,/https:\/\/www\.asus\.com\//);
  assert.match(text,/recomendación de ASUS/);
  assert.doesNotMatch(text,/€/);
});
test('la búsqueda no distingue mayúsculas y encuentra referencias exactas y palabras en distinto orden',()=>{
  assert.ok(filterRealParts('5070 ASUS','gpu').some(p=>p.id==='asus-5070-dual-oc'));
  assert.deepEqual(filterRealParts('MZ-V9P2T0BW','ssd').map(p=>p.id),['samsung-990-pro-2tb']);
  assert.deepEqual(filterRealParts('RTX','cpu'),[]);
});
test('buscador tolerante a separadores y con prioridad a la referencia exacta',()=>{
  assert.equal(filterRealParts('mzv9p2t0bw')[0].id,'samsung-990-pro-2tb');
  assert.equal(filterRealParts('DUAL RTX 5070 O12G','gpu')[0].id,'asus-5070-dual-oc');
  assert.equal(filterRealParts('i5 12400f','cpu')[0].reference,'i5-12400F');
  assert.ok(filterRealParts('990PRO','ssd').length>=2);
  assert.deepEqual(filterRealParts('mzv9p2t0bw','cpu'),[]);
});
test('el filtro aísla los efectos de la pieza y no confunde un dato pendiente con compatibilidad',()=>{
  const existing={...realStarter,ram:'kingston-fury-16-3200',psu:'bequiet-pure-power-12m-750'};
  const copy={...existing};
  const check=realCandidateChecker(existing);
  assert.equal(check('asus-5070-dual-oc').passes,true);
  assert.equal(check('kingston-fury-16-3200').passes,false);
  const otherDdr4=realProducts.find(p=>p.type==='ram'&&p.id!==existing.ram&&!p.browseOnly&&p.spec.memory==='DDR4');
  assert.match(check(otherDdr4.id).issues.join(' '),/generación DDR/);
  const gpu='gigabyte-rx9070-gaming-oc';
  assert.match(check(gpu).warnings.join(' '),/cables PCIe independientes/);
  assert.equal(check(gpu).passes,false);
  assert.equal(realCandidateChecker({...existing,psu:'seasonic-vertex-gx31-750'})(gpu).passes,true);
  assert.equal(check(realProducts.find(p=>p.browseOnly).id),null);
  assert.equal(check('inventada'),null);
  assert.deepEqual(existing,copy);
});
test('el enlace de comparación conserva solo referencias válidas del mismo tipo',()=>{
  const models=['gigabyte-gtx1650-d6-oc-rev4','gigabyte-gtx1650-d6-oc-rev1','msi-gtx1650-d6-ventus-xs-ocv1'];
  const href=catalogComparisonUrl(models,'https://piezaclave.example/?montaje-real=privado&pieza=1&utm_source=otra#demo');
  const u=new URL(href);
  assert.deepEqual([...u.searchParams.keys()],[realCompareParam]);
  assert.equal(u.hash,'#real-comparison');
  assert.deepEqual(parseRealCompareCode(u.searchParams.get(realCompareParam)),models);
  assert.equal(catalogComparisonUrl(models,'file:///vista.html'),null);
  assert.equal(catalogComparisonUrl([models[0]],href),null);
  for(const ids of [[models[0],models[0]],[models[0],'ryzen-7600'],[models[0],'inexistente'],[...models,'a']]){
    assert.equal(parseRealCompareCode(['1',...ids].join('.')),null);
  }
  assert.equal(parseRealCompareCode(['2',...models].join('.')),null);
  assert.equal(parseRealCompareCode('1.'+'a'.repeat(360)),null);
});
test('el catálogo pone antes lo que tiene oferta y puede ir de menor a mayor precio',()=>{
  const keys=new Map([['asus-prime-a520m-r',[0,9000]],['asus-prime-a520m-k',[0,5000]],['msi-z390-a-pro',[1,4000]]]);
  const ids=order=>filterRealParts('','board',{order,pricesOf:()=>keys}).map(p=>p.id);
  assert.deepEqual(ids('price').slice(0,3),['asus-prime-a520m-k','asus-prime-a520m-r','msi-z390-a-pro']);
  const usual=filterRealParts('','board').map(p=>p.id).filter(id=>keys.get(id)?.[0]===0);
  assert.deepEqual(ids('').slice(0,3),[...usual,'msi-z390-a-pro'],'sin escribir nada se respeta el orden del catálogo');
  assert.equal(ids('').length,filterRealParts('','board').length);
});
test('filtra por marca y época sin incorporar piezas solo informativas al montaje',()=>{
  assert.equal(realBrands.length,new Set(realProducts.map(p=>p.brand)).size);
  for(const [era,[min,max]] of Object.entries(realEras)){
    const parts=filterRealParts('','',{era});
    assert.ok(parts.length>0,era);
    assert.ok(parts.every(p=>p.year>=min&&p.year<=max));
  }
  assert.ok(filterRealParts('','',{era:'unknown'}).every(p=>!p.year));
  const sorted=filterRealParts('','',{order:'newest'});
  assert.ok(sorted.every((p,i)=>i===0||(sorted[i-1].year??0)>=(p.year??0)));
  const card=realProducts.find(p=>p.browseOnly);
  assert.ok(card);
  assert.ok(filterRealParts(card.reference,card.type,{brand:card.brand}).some(x=>x.id===card.id));
  assert.ok(!filterRealParts(card.reference,card.type,{selectableOnly:true}).some(x=>x.id===card.id));
  assert.equal(normalizeRealSelection({[card.type]:card.id})[card.type],realStarter[card.type]);
});

test('la copia en archivo valida el formato y las ocho referencias antes de restaurar',()=>{
  const file=serializeRealBuildFile(fixedBuilds.sff);
  assert.deepEqual(parseRealBuildFile(file),fixedBuilds.sff);
  const data=JSON.parse(file);
  assert.equal(parseRealBuildFile(JSON.stringify({...data,version:2})),null);
  assert.equal(parseRealBuildFile(JSON.stringify({...data,format:'PiezaClave-montaje'})),null);
  assert.equal(parseRealBuildFile(file.replace('asus-5070-dual-oc','ryzen-7600')),null);
  assert.equal(parseRealBuildFile(file+' '.repeat(realBuildFileLimit)),null);
  assert.equal(parseRealBuildFile('not-json'),null);
  assert.equal(serializeRealBuildFile({...fixedBuilds.sff,gpu:'ryzen-7600'}),null);
});

test('los campos nuevos opcionales (PVP de lanzamiento, EAN y potencia) tienen forma válida',()=>{
  const validEan=code=>{
    if(!/^\d+$/.test(code))return false;
    if(![8,12,13,14].includes(code.length))return false;
    const digits=[...code].map(Number);
    const check=digits.pop();
    let sum=0;
    for(let i=digits.length-1,weight=3;i>=0;i--,weight=weight===3?1:3)sum+=digits[i]*weight;
    return (10-(sum%10))%10===check;
  };
  for(const part of realProducts){
    if(part.launchPrice){
      assert.equal(typeof part.launchPrice.amountCents,'number',part.id);
      assert.ok(Number.isInteger(part.launchPrice.amountCents)&&part.launchPrice.amountCents>0,part.id);
      assert.ok(['EUR','USD'].includes(part.launchPrice.currency),part.id);
      assert.match(part.launchPrice.source,/^https:\/\//,part.id);
      if(part.launchPrice.region!==undefined)assert.match(part.launchPrice.region,/^[A-Z]{2,3}$/,part.id);
      if(part.launchPrice.year!==undefined)assert.ok(Number.isInteger(part.launchPrice.year)&&part.launchPrice.year>=2000&&part.launchPrice.year<=2030,part.id);
    }
    if(part.ean!==undefined)assert.ok(validEan(part.ean),part.id+' EAN no válido: '+part.ean);
    const spec=part.spec??{};
    if(spec.tdpW!==undefined)assert.ok(typeof spec.tdpW==='number'&&spec.tdpW>0,part.id);
    if(spec.boostGhz!==undefined)assert.ok(typeof spec.boostGhz==='number'&&spec.boostGhz>0,part.id);
    if(spec.boostMhz!==undefined)assert.ok(typeof spec.boostMhz==='number'&&spec.boostMhz>0,part.id);
    if(spec.threads!==undefined)assert.ok(Number.isInteger(spec.threads)&&spec.threads>0,part.id);
    if(spec.cores!==undefined)assert.ok(Number.isInteger(spec.cores)&&spec.cores>0,part.id);
    if(spec.efficiency!==undefined)assert.ok(['80 PLUS','80 PLUS Bronze','80 PLUS Silver','80 PLUS Gold','80 PLUS Platinum','80 PLUS Titanium','Cybenetics Gold','Cybenetics Platinum'].includes(spec.efficiency),part.id);
    if(spec.atxVersion!==undefined)assert.ok(['2.3','2.31','2.32','2.4','2.41','2.52','2.53','3.0','3.1'].includes(spec.atxVersion),part.id);
    if(spec.modular!==undefined)assert.ok(['modular','semi-modular','no modular'].includes(spec.modular),part.id);
  }
  assert.ok(realProducts.some(part=>part.launchPrice));
  assert.ok(realProducts.some(part=>part.ean));
  assert.ok(realProducts.some(part=>part.spec?.tdpW));
  assert.ok(realProducts.some(part=>part.spec?.efficiency));
});

test('el PVP de lanzamiento en euros de los componentes principales es el oficial del fabricante',()=>{
  // Importe, año, región y fuente exacta verificados contra la nota oficial
  // (o su reproducción fiel) de cada fabricante. La Fractal es el UVP alemán
  // reproducido por GamesUnit, no un PVP español, y así se acredita.
  const expected={
    'samsung-990-pro-1tb':[21199,2022,'ES','https://news.samsung.com/es/samsung-electronics-presenta-la-ssd-990-pro-de-alto-rendimiento-optimizada-para-gaming-y-aplicaciones-creativas'],
    'samsung-990-pro-2tb':[38799,2022,'ES','https://news.samsung.com/es/samsung-electronics-presenta-la-ssd-990-pro-de-alto-rendimiento-optimizada-para-gaming-y-aplicaciones-creativas'],
    'fractal-pop-air-solid':[8499,2022,'DE','https://www.gamesunit.de/artikel/openly-expressive-entdecke-die-neue-pop-serie-von-fractal-design-170224.html'],
    'noctua-nh-u12s-redux':[4990,2021,'EUR','https://noctua.at/en/noctua-presents-redux-line-cpu-cooler-and-second-fan-kit'],
    'noctua-nh-u9s-chromax-black':[6490,2020,'EUR','https://www.noctua.at/en/news/noctua-expands-chromax-black-line-of-cpu-coolers'],
    'bequiet-pure-base-501-dx-black':[12490,2025,'EUR','https://www.bequiet.com/en-eu/products/pure-base-501-dx-black'],
    'bequiet-pure-rock-3-black':[3490,2025,'EUR','https://www.bequiet.com/en-eur/products/pure-rock-3-black']
  };
  for(const [id,[amountCents,year,region,source]] of Object.entries(expected)){
    const part=realProducts.find(candidate=>candidate.id===id);
    assert.ok(part,id);
    assert.equal(part.launchPrice?.currency,'EUR',id);
    assert.equal(part.launchPrice?.amountCents,amountCents,id);
    assert.equal(part.launchPrice?.year,year,id);
    assert.equal(part.launchPrice?.region,region,id);
    assert.equal(part.launchPrice?.source,source,id);
  }
  const fractal=realProducts.find(candidate=>candidate.id==='fractal-pop-air-solid');
  assert.match(formatLaunchPrice(fractal.launchPrice),/84,99\s€ \(2022\), Alemania/);
  const samsung=realProducts.find(candidate=>candidate.id==='samsung-990-pro-1tb');
  assert.match(formatLaunchPrice(samsung.launchPrice),/211,99\s€ \(2022\), España/);
  // El i9-10900X sí está en el catálogo, como ficha diferida (browseOnly) y
  // con su PVP de lanzamiento en dólares; no se duplica ni se convierte.
  const i9=realProducts.find(candidate=>candidate.id==='intel-core-i9-10900x');
  assert.ok(i9);
  assert.equal(i9.browseOnly,true);
  assert.deepEqual(
    [i9.launchPrice?.amountCents,i9.launchPrice?.currency,i9.launchPrice?.year],
    [59000,'USD',2019]
  );
});

test('la comparación muestra núcleos, hilos, TDP, boost, EAN y PVP de lanzamiento cuando existen',()=>{
  const rowsByLabel=comparison=>Object.fromEntries(comparison.rows.map(([label,values])=>[label,values]));
  const xeon=rowsByLabel(realComparison(['intel-xeon-w-3275','intel-xeon-w-3265']));
  assert.deepEqual(xeon['Núcleos'],['28','24']);
  assert.deepEqual(xeon['Hilos'],['56','48']);
  assert.deepEqual(xeon['TDP'],['205 W','205 W']);
  assert.deepEqual(xeon['Frecuencia boost'],['4,6 GHz','4,6 GHz']);
  assert.deepEqual(xeon['EAN'],[null,null]);
  const cases=rowsByLabel(realComparison(['hyte-y60-white','fractal-define-7-compact-white-solid']));
  assert.deepEqual(cases['PVP oficial de lanzamiento'],['199,99\u00A0US$ (2022)','109,99\u00A0€ (2020), Alemania']);
  assert.deepEqual(cases['EAN'],['1220000350380','7340172702764']);
  const psus=rowsByLabel(realComparison(['coolermaster-gx-iii-gold-1050-atx31-white','msi-mag-a750gn-pcie5']));
  assert.deepEqual(psus['Eficiencia 80 PLUS'],['80 PLUS Gold','80 PLUS Gold']);
  assert.deepEqual(psus['Versión ATX'],['3.1','3.1']);
  assert.deepEqual(psus['Modularidad'],['Modular','No modular']);
});

test('la capacidad total de RAM se comprueba independientemente del número de ranuras',()=>{
  const board='asus-z270f',ram='kingston-fury-128-3200';
  const result=realChecks({board,ram},{includeIssueDetails:true});
  assert.equal(result.issues.length,1);
  assert.match(result.issues[0],/128 GB supera los 64 GB/);
  assert.deepEqual(result.issueDetails[0].types,['ram','board']);
  assert.deepEqual(realCandidateChecker({ram})(board).issues,result.issues);
  assert.deepEqual(realChecks({board,ram:'kingston-fury-64-3200'}).issues,[]);
  assert.deepEqual(realChecks({board:'msi-z390-a-pro',ram}).issues,[]);
  assert.deepEqual(realChecks({board:fixedBuilds.am4.board,ram}).issues,[]);
  assert.equal(realChecks({board,ram:'kingston-fury-128-5600'}).issues.length,1);
});

test('la placa permite comprobar el anclaje antes de elegir CPU sin duplicar conflictos',()=>{
  const {board,cpu}=realStarter,cooler='noctua-nh-l9i-17xx';
  const result=realChecks({board,cooler},{includeIssueDetails:true});
  assert.match(result.issues[0],/anclaje.*AM5/);
  assert.deepEqual(result.issueDetails[0].types,['cooler','board']);
  assert.deepEqual(realCandidateChecker({board})(cooler).issues,result.issues);
  assert.deepEqual(realChecks({board,cooler,cpu}).issues,result.issues);
  assert.deepEqual(realCandidateChecker({board,cooler})(cpu).issues,[]);
  assert.deepEqual(realChecks({board,cooler:realStarter.cooler}).issues,[]);
  assert.deepEqual(realChecks({cooler}).issues,[]);
});

test('USB-C frontal distingue ausencia, límite, datos pendientes y conexión sin limitación conocida',()=>{
  const box='nzxt-h5-flow-2024-black';
  const check=board=>realChecks({case:box,board},{includeWarningDetails:true});
  const absent=check('msi-b450-tomahawk-max');
  assert.deepEqual(absent.issues,[]);
  assert.deepEqual(absent.warningDetails[0].types,['board','case']);
  assert.match(absent.warnings[0],/no tiene conector interno/);
  assert.match(check(realStarter.board).warnings[0],/20 Gbit.*10 Gbit/);
  assert.match(check(fixedBuilds.am4.board).warnings[0],/5 Gbit/);
  assert.match(check('gigabyte-b860-aorus-elite-wifi7').warnings[0],/Confirma/);
  assert.deepEqual(check('msi-mag-b850-tomahawk-max-wifi').warnings,[]);
  assert.deepEqual(realChecks({board:realStarter.board,case:'corsair-4000d-airflow-black'}).warnings,[]);
  assert.deepEqual(realCandidateChecker({board:realStarter.board})(box).warnings,check(realStarter.board).warnings);
  const rows=new Map(realComparison(['msi-b450-tomahawk-max',realStarter.board,'gigabyte-b860-aorus-elite-wifi7']).rows);
  assert.deepEqual(rows.get('Conector USB-C frontal'),['Sin conector','10 Gbit/s',null]);
});

test('la interfaz del SSD y la ranura determinan qué conexión queda inactiva',()=>{
  const sata='western-digital-blue-sa510-m2-1tb',nvme=realStarter.ssd;
  for(const [board,onSata,onNvme] of [
    ['msi-b450-tomahawk-max',/SATA5 y SATA6/,/SATA5 y SATA6/],
    ['msi-x370-gaming-pro-carbon',/M2_2.*SATA3/,/M2_2.*PCI_E6/],
    // Sin conexiones que se desactiven: solo queda el aviso de velocidad de sus ranuras PCIe 3.0.
    ['msi-z390-a-pro',/SATA2/,null]
  ]){
    const check=ssd=>realChecks({board,ssd});
    assert.deepEqual(check(sata).issues,[]);
    assert.match(check(sata).warnings[0],onSata);
    if(onNvme)assert.match(check(nvme).warnings[0],onNvme);
    else{
      assert.equal(check(nvme).warnings.length,1);
      assert.match(check(nvme).warnings[0],/^El SSD es PCIe 4\.0.*máximo PCIe 3\.0 documentado/);
    }
    assert.doesNotMatch(check('western-digital-blue-sa510-1tb').warnings.join(' '),/desactiva/);
  }
});

test('el aviso de BIOS para 128 GB se limita a las referencias y la capacidad documentadas',()=>{
  const ram='kingston-fury-128-3200';
  for(const board of ['msi-x370-gaming-pro-carbon','msi-b450-tomahawk-max']){
    const result=realChecks({board,ram});
    assert.deepEqual(result.issues,[]);
    assert.match(result.warnings.join(' '),/128 GB.*ComboPI 1\.0\.0\.3/);
    for(const kit of ['kingston-fury-64-3200','kingston-fury-128-5600'])
      assert.doesNotMatch(realChecks({board,ram:kit}).warnings.join(' '),/ComboPI/);
  }
  assert.doesNotMatch(realChecks({board:'msi-z390-a-pro',ram}).warnings.join(' '),/ComboPI/);
});

test('ningún archivo de public/ tiene claves de objeto duplicadas',async()=>{
  const {build}=await import('esbuild');
  const {readdir}=await import('node:fs/promises');
  const files=(await readdir(new URL('../public/',import.meta.url))).filter(name=>name.endsWith('.js'));
  assert.ok(files.length>0);
  for(const file of files){
    const result=await build({entryPoints:['public/'+file],bundle:false,write:false,logLevel:'silent'});
    const duplicates=result.warnings.filter(warning=>warning.id==='duplicate-object-key');
    assert.deepEqual(duplicates.map(warning=>warning.location.line),[],file+' sin duplicate-object-key');
  }
});

test('los SN770M conservan su EAN oficial y no el de la Corsair MP700 PRO',()=>{
  const byId=new Map(realProducts.map(part=>[part.id,part]));
  assert.equal(byId.get('western-digital-sn770m-500').ean,'0718037902975');
  assert.equal(byId.get('western-digital-sn770m-1000').ean,'0718037902951');
  assert.equal(byId.get('western-digital-sn770m-2000').ean,'0718037902968');
  assert.equal(byId.get('corsair-mp700-pro-1tb-air-cooler').ean,'0840006675129');
});

test('refrigeración de aire con ramMax sin modo alternativo marca conflicto y nunca imprime undefined ni NaN',()=>{
  const tall='corsair-dominator-platinum-rgb-32-6000-cl30';
  const noAlt=realChecks({...realStarter,cooler:'thermalright-phantom-spirit-120-evo',ram:tall},{includeIssueDetails:true});
  assert.equal(noAlt.issues.length,1);
  assert.match(noAlt.issues[0],/56 mm supera los 42 mm de espacio documentados/);
  assert.deepEqual(noAlt.issueDetails[0].types,['ram','cooler']);
  assert.doesNotMatch([...noAlt.issues,...noAlt.warnings].join(' '),/undefined|NaN/);

  const noAltHeight=realChecks({...realStarter,cooler:'deepcool-ak620-black',ram:'teamgroup-delta-rgb-32-5200'});
  assert.deepEqual(noAltHeight.issues,[]);
  assert.match(noAltHeight.warnings.join(' '),/46,1 mm no cabe con el ventilador de serie.*retirar el ventilador frontal/);
  assert.doesNotMatch(noAltHeight.warnings.join(' '),/Altura resultante|undefined|NaN/);
});

test('gpuPowerEvidence tolera fuentes sin lista de conectores y rechaza terminales insuficientes',()=>{
  assert.equal(gpuPowerEvidence('none',{}),'ok');
  assert.equal(gpuPowerEvidence('8-pin',{}),'unknown');
  assert.equal(gpuPowerEvidence('16-pin',null),'unknown');
  assert.equal(gpuPowerEvidence('2x8-pin',{connectors:['8-pin'],pcie8Terminals:1}),'mismatch');
  assert.equal(gpuPowerEvidence('3x8-pin',{connectors:['8-pin'],pcie8Terminals:2}),'mismatch');
  assert.equal(gpuPowerEvidence('8+6-pin',{connectors:['8-pin'],has6Plus2:true,pcie8Terminals:1}),'mismatch');
  // Tener terminales suficientes sin documentar cables independientes sigue siendo unknown.
  assert.equal(gpuPowerEvidence('2x8-pin',{connectors:['8-pin'],pcie8Terminals:2}),'unknown');
  assert.equal(gpuPowerEvidence('3x8-pin',{connectors:['8-pin'],pcie8Terminals:4}),'unknown');
});

test('avisa cuando la fuente cabe de serie pero supera el límite con ventilador inferior',()=>{
  const fit=realChecks({...realStarter,case:'bequiet-pure-base-501-dx-black',psu:'lianli-edge-eg850-black'},{includeWarningDetails:true});
  assert.deepEqual(fit.issues,[]);
  const note=fit.warningDetails.find(({message})=>message.includes('ventilador inferior'));
  assert.ok(note);
  assert.match(note.message,/182 mm.*180 mm/);
  assert.equal(note.clearance,'psu');
  assert.deepEqual(note.types,['psu','case']);
  assert.doesNotMatch(realChecks({...realStarter,case:'bequiet-pure-base-501-dx-black'}).warnings.join(' '),/ventilador inferior/);
});

test('radiadores: fusiona límites por tamaño, valida conflictos con GPU y avisa por RAM sin altura o perfil bajo',()=>{
  const h6Long=realChecks({...realStarter,case:'nzxt-h6-2026-black',cooler:'deepcool-lt720-black'});
  assert.match(h6Long.issues.join(' '),/superior.*longitud: 402 mm frente a 400 mm/);

  const h9Thick=realChecks({...realStarter,case:'nzxt-h9-flow-2025-black',cooler:'arctic-liquid-freezer-iii-pro-420-black'});
  assert.deepEqual(h9Thick.issues,[]);
  assert.match(h9Thick.warnings.join(' '),/posición frontal.*descartadas por medidas: superior.*68 mm frente a 62 mm/);

  const ridge280Gpu=realChecks({...fixedBuilds.sff,case:'fractal-ridge-black',cooler:'arctic-liquid-freezer-iii-280-black'},{includeIssueDetails:true});
  assert.match(ridge280Gpu.issues.join(' '),/280 mm nominales no es compatible con una tarjeta gráfica dedicada/);
  assert.deepEqual(ridge280Gpu.issueDetails[0].types,['gpu','cooler','case']);
  assert.deepEqual(realChecks({...fixedBuilds.sff,case:'fractal-ridge-black',cooler:'arctic-liquid-freezer-iii-280-black',gpu:'-'}).issues,[]);

  const ridge120Long=realChecks({...fixedBuilds.sff,case:'fractal-ridge-black',cooler:'bequiet-pure-loop-2-120'});
  assert.match(ridge120Long.issues.join(' '),/hasta 175 mm.*mide 249 mm/);
  assert.deepEqual(realChecks({...fixedBuilds.sff,case:'fractal-ridge-black',cooler:'bequiet-pure-loop-2-120',gpu:'gigabyte-gtx1050-oc-lp'}).issues,[]);

  const terra120Long=realChecks({...fixedBuilds.sff,case:'fractal-terra-jade',cooler:'bequiet-pure-loop-2-120'});
  assert.match(terra120Long.issues.join(' '),/hasta 200 mm.*mide 249 mm/);

  const unknownRamH=realChecks({...realStarter,case:'nzxt-h5-2026-black',cooler:'nzxt-kraken-280-2023-black',ram:'crucial-pro-oc-32-6000'});
  assert.match(unknownRamH.warnings.join(' '),/Confirma la altura de la RAM.*34,8 mm/);

  const lowProfileNote=realChecks({...realStarter,case:'nzxt-h5-flow-2024-black',cooler:'thermalright-frozen-warframe-280-argb-black',ram:'corsair-dominator-platinum-rgb-32-6000-cl30'});
  assert.match(lowProfileNote.warnings.join(' '),/memoria de perfil bajo.*frontal/);
});

test('dos SSD SATA 2,5" en caja con 1 bahía 2,5" y sin bahías 3,5" marca conflicto',()=>{
  const a4=realChecks({
    ...fixedBuilds.sff,
    case:'lianli-a4-h2ox5-black',
    cooler:'noctua-nh-l9a-am5',
    ssd:'samsung-870-evo-1tb',
    [secondaryStorageSlot]:'samsung-870-evo-2tb'
  },{includeIssueDetails:true});
  const bayIssue=a4.issueDetails.find(({message})=>/1 bahía de 2,5 pulgadas y ninguna de 3,5 pulgadas/.test(message));
  assert.ok(bayIssue);
  assert.deepEqual(bayIssue.types,['ssd',secondaryStorageSlot,'case']);
});

test('TDP combinado oficial de CPU y GPU comprueba desbordamiento y margen estrecho de fuente',()=>{
  const overflow=realChecks({...realStarter,cpu:'ryzen-7900x',gpu:'manli-polarfox-5070ti-oc',psu:'bequiet-system-power-10-450'},{includeIssueDetails:true});
  const tdpIssue=overflow.issueDetails.find(({message})=>/TDP oficial de procesador y gráfica \(470 W\)/.test(message));
  assert.ok(tdpIssue);
  assert.deepEqual(tdpIssue.types,['psu','cpu','gpu']);
});

test('los filtros de catálogo admiten E-ATX y radiadores de 120 y 420 mm',()=>{
  const eatxBoards=filterRealParts('','board',{boardForms:['E-ATX']});
  assert.ok(eatxBoards.length>0&&eatxBoards.every(p=>p.spec.form==='E-ATX'));
  const eatxCases=filterRealParts('','case',{caseBoardForm:'E-ATX'});
  assert.ok(eatxCases.length>0&&eatxCases.every(p=>p.spec.forms.includes('E-ATX')));
  const rad120=filterRealParts('','cooler',{coolingKind:'liquid',radiatorSize:120});
  assert.ok(rad120.length>0&&rad120.every(p=>p.spec.radiatorClass===120));
  const rad420=filterRealParts('','cooler',{coolingKind:'liquid',radiatorSize:420});
  assert.ok(rad420.length>0&&rad420.every(p=>p.spec.radiatorClass===420));
});

test('CPU y RAM detectan generación DDR incompatible incluso antes de elegir placa',()=>{
  const am5Ddr4=realChecks({cpu:'ryzen-7800x3d',ram:'kingston-fury-16-3200'},{includeIssueDetails:true});
  assert.equal(am5Ddr4.issues.length,1);
  assert.match(am5Ddr4.issues[0],/AM5.*DDR5, no DDR4/);
  assert.deepEqual(am5Ddr4.issueDetails[0].types,['ram','cpu']);
  assert.equal(realCandidateChecker({cpu:'ryzen-7800x3d'})('kingston-fury-16-3200').passes,false);
  assert.equal(realCandidateChecker({cpu:'ryzen-7800x3d'})('kingston-fury-32-6000').passes,true);
  assert.match(realChecks({cpu:'ryzen-5600',ram:'kingston-fury-32-6000'}).issues.join(' '),/AM4.*DDR4, no DDR5/);
  assert.match(realChecks({cpu:'intel-core-ultra-7-265k',ram:'kingston-fury-16-3200'}).issues.join(' '),/LGA1851.*DDR5, no DDR4/);
  // LGA1700 admite tanto DDR4 como DDR5 según la placa.
  assert.deepEqual(realChecks({cpu:'intel-core-i5-14600k',ram:'kingston-fury-16-3200'}).issues,[]);
  assert.deepEqual(realChecks({cpu:'intel-core-i5-14600k',ram:'kingston-fury-32-6000'}).issues,[]);
});

test('alertas de chipset AM4 e Intel serie 600 sin duplicar evidencia de BIOS ya documentada',()=>{
  assert.match(realChecks({cpu:'ryzen-2600',board:'msi-b550m-pro-vdh-wifi'}).warnings.join(' '),/A520\/B550/);
  assert.match(realChecks({cpu:'ryzen-1600',board:'gigabyte-x570-aorus-elite-r10'}).warnings.join(' '),/Ryzen 1000.*X570/);
  assert.match(realChecks({cpu:'ryzen-5600',board:'msi-b450-tomahawk-max'}).warnings.join(' '),/serie 300\/400.*BIOS.*Ryzen 5000/);
  // Con evidencia de BIOS oficial en boardCpuEvidence no se añade el aviso genérico.
  const evidenced=realChecks({cpu:'ryzen-5600',board:'asrock-b450m-pro4'});
  assert.equal(evidenced.warnings.length,1);
  assert.match(evidenced.warnings[0],/BIOS P5\.30/);
  assert.match(realChecks({cpu:'intel-core-i5-14400f',board:'asus-prime-h610m-a-wifi-d4'}).warnings.join(' '),/Intel serie 600.*BIOS/);
  assert.deepEqual(realChecks({cpu:'intel-core-i5-12400f',board:'asus-prime-h610m-a-wifi-d4'}).warnings,[]);
});

test('fuente y radiador aplican límites reales de longitud de GPU documentados en la caja',()=>{
  const ch160Atx=realChecks({...fixedBuilds.sff,case:'deepcool-ch160-black',psu:'corsair-rm750e-2025',gpu:'asus-5070-dual-oc'},{includeIssueDetails:true});
  assert.match(ch160Atx.issues.join(' '),/fuente ATX.*230 mm.*249 mm/);
  assert.equal(ch160Atx.issueDetails[0].clearance,'gpu-length');
  assert.deepEqual(ch160Atx.issueDetails[0].types,['gpu','psu','case']);
  assert.deepEqual(realChecks({...fixedBuilds.sff,case:'deepcool-ch160-black',psu:'corsair-sf750-atx31',gpu:'asus-5070-dual-oc'}).issues,[]);

  const z20LongPsu=realChecks({...realStarter,case:'jonsbo-z20',psu:'corsair-rm850x-2024',gpu:'msi-5080-gaming-trio-oc'});
  assert.match(z20LongPsu.issues.join(' '),/fuente ATX de más de 140 mm.*273 mm.*338 mm/);
  assert.doesNotMatch(realChecks({...realStarter,case:'jonsbo-z20',psu:'corsair-rm750e-2025',gpu:'msi-5080-gaming-trio-oc'}).issues.join(' '),/273 mm/);

  const defineFrontOnly=realChecks({...realStarter,case:'fractal-define-7-compact-black-solid',cooler:'arctic-liquid-freezer-iii-360-black',gpu:'msi-5080-gaming-trio-oc',psu:'corsair-rm850e-2025'});
  assert.match(defineFrontOnly.issues.join(' '),/frontal \(gráfica de hasta 305 mm; la elegida mide 338 mm\)/);

  const defineTopAlt=realChecks({...realStarter,case:'fractal-define-7-compact-black-solid',cooler:'arctic-liquid-freezer-iii-240-black',gpu:'msi-5080-gaming-trio-oc',psu:'corsair-rm850e-2025'});
  assert.deepEqual(defineTopAlt.issues,[]);
  assert.match(defineTopAlt.warnings.join(' '),/no cabe en posición frontal.*Usa otra posición \(superior\)/);

  const h3Front=realChecks({...realStarter,case:'nzxt-h3-flow-2025-black',cooler:'arctic-liquid-freezer-iii-280-black',gpu:'msi-5080-gaming-trio-oc',psu:'corsair-rm850e-2025'});
  assert.match(h3Front.issues.join(' '),/hasta 317 mm; la elegida mide 338 mm/);
});

test('dos SSD M.2 SATA emiten aviso específico de soporte SATA en ambas ranuras',()=>{
  const dualM2Sata=realChecks({...fixedBuilds.am4,ssd:'western-digital-blue-sa510-m2-1tb',[secondaryStorageSlot]:'samsung-860-evo-m2-500gb'},{includeWarningDetails:true});
  assert.deepEqual(dualM2Sata.issues,[]);
  const note=dualM2Sata.warningDetails.find(({message})=>/M\.2 SATA en dos ranuras M\.2 distintas/.test(message));
  assert.ok(note);
  assert.deepEqual(note.types,['ssd',secondaryStorageSlot,'board']);
});

test('placas back-connect exigen caja compatible con recortes traseros',()=>{
  const mismatch=realChecks({...realStarter,board:'msi-b850-gaming-plus-wifi-pz',case:'fractal-pop-air-solid'},{includeIssueDetails:true});
  assert.equal(mismatch.issues.length,1);
  assert.match(mismatch.issues[0],/back-connect.*recortes traseros/);
  assert.deepEqual(mismatch.issueDetails[0].types,['board','case']);
  assert.deepEqual(realChecks({...realStarter,board:'msi-b850-gaming-plus-wifi-pz',case:'msi-mag-pano-100r-pz-black'}).issues,[]);
  // Las cajas back-connect siguen admitiendo placas estándar.
  assert.deepEqual(realChecks({...realStarter,case:'msi-mag-pano-100r-pz-black'}).issues,[]);
});

test('unidades HDD/SATA en cajas con jaula o hueco compartido reducen la longitud máxima de gráfica',()=>{
  const pb600Hdd=realChecks({...realStarter,case:'bequiet-pure-base-600-black',gpu:'msi-5080-gaming-trio-oc',psu:'corsair-rm850e-2025',ssd:'seagate-st8000dm004'},{includeIssueDetails:true});
  assert.equal(pb600Hdd.issues.length,1);
  assert.match(pb600Hdd.issues[0],/jaula de HDD.*280 mm.*338 mm/);
  assert.equal(pb600Hdd.issueDetails[0].clearance,'gpu-length');
  assert.deepEqual(pb600Hdd.issueDetails[0].types,['gpu','ssd','case']);
  assert.deepEqual(realChecks({...realStarter,case:'bequiet-pure-base-600-black',gpu:'msi-5080-gaming-trio-oc',psu:'corsair-rm850e-2025'}).issues,[]);

  const ridgeSata=realChecks({...fixedBuilds.sff,case:'fractal-ridge-black',cooler:'noctua-nh-l9a-am5',gpu:'gigabyte-5070-gaming-oc',ssd:'samsung-870-evo-1tb'},{includeIssueDetails:true});
  assert.equal(ridgeSata.issues.length,1);
  assert.match(ridgeSata.issues[0],/SATA de 2,5 pulgadas.*325 mm.*327 mm/);
  assert.deepEqual(ridgeSata.issueDetails[0].types,['gpu','ssd','case']);
  assert.deepEqual(realChecks({...fixedBuilds.sff,case:'fractal-ridge-black',cooler:'noctua-nh-l9a-am5',gpu:'gigabyte-5070-gaming-oc'}).issues,[]);
});

test('SSD NVMe PCIe 5.0 avisa si la placa no dispone de ranuras M.2 PCIe 5.0',()=>{
  const onAm4=realChecks({...fixedBuilds.am4,ssd:'samsung-9100-pro-2tb'},{includeWarningDetails:true});
  assert.deepEqual(onAm4.issues,[]);
  const am4Note=onAm4.warningDetails.find(({message})=>/PCIe 5\.0.*menor velocidad/.test(message));
  assert.ok(am4Note);
  assert.deepEqual(am4Note.types,['ssd','board']);

  const onB760=realChecks({board:'msi-mpg-b760i-edge-wifi',ssd:'samsung-9100-pro-2tb'});
  assert.match(onB760.warnings.join(' '),/máximo PCIe 4\.0 documentado/);
  assert.deepEqual(realChecks({board:'asus-rog-strix-b860-i-gaming-wifi',ssd:'samsung-9100-pro-2tb'}).warnings,[]);
});

test('refrigeración de aire de perfil ultrabajo avisa con procesadores de TDP alto',()=>{
  const hot=realChecks({...realStarter,cpu:'ryzen-7900x',cooler:'noctua-nh-l9a-am5'},{includeWarningDetails:true});
  assert.deepEqual(hot.issues,[]);
  const note=hot.warningDetails.find(({message})=>/perfil ultrabajo \(37 mm\).*170 W/.test(message));
  assert.ok(note);
  assert.deepEqual(note.types,['cooler','cpu']);
  assert.deepEqual(realChecks({...realStarter,cooler:'noctua-nh-l9a-am5'}).warnings,[]);
});

test('lote local 290: altas con EAN y specs de su categoría',()=>{
  const byId=id=>realProducts.find(part=>part.id===id);
  const entries=[
    ['mars-gaming-mc-blaze-black','case','Mars Gaming','MCBLAZE','8435693110590'],
    ['unykach-atilius-3-1-750w-gold','psu','UNYKAch','UK213750','8436617921391'],
    ['lexar-nm610-pro-1tb','ssd','Lexar','LNM610P01T-RNNNG','0843367128723'],
    ['lexar-ares-rgb-32-6800-cl34','ram','Lexar','LD5U16G68C34LA-RGD','0843367133543'],
    ['gigabyte-b650-gaming-x-ax-v2-r13','board','Gigabyte','B650 GAMING X AX V2','4719331860073'],
    ['zotac-5050-low-profile-8gb','gpu','Zotac','ZT-B50500L-10L','8886307702029'],
    ['mars-gaming-ml-proii120-white','cooler','Mars Gaming','MLPROII120W','8435693112273']
  ];
  for(const [id,type,brand,reference,ean] of entries){
    const part=byId(id);
    assert.ok(part,id);
    assert.deepEqual([part.type,part.brand,part.reference,part.ean],[type,brand,reference,ean],id);
    assert.equal(part.browseOnly,undefined,id);
  }
  // Revisión de avisos 290: URL oficial exacta (no de categoría) en las Thermalright
  const exactSources={
    'thermalright-assassin-x-120-refined-se-plus':'https://www.thermalright.com/product/assassin-x-120-refined-se-plus/',
    'thermalright-assassin-x-120-r-digital-argb-white':'https://www.thermalright.com/product/assassin-x-120-r-digital-argb-white/',
    'thermalright-frozen-warframe-240-argb-black':'https://www.thermalright.com/product/frozen-warframe-240-black-argb/'
  };
  for(const [id,source] of Object.entries(exactSources)){
    assert.equal(byId(id)?.source,source,id);
  }
  // EAN que se mantienen tras verificar segundas fuentes / alternativo EU no probado para rev. 1.3
  assert.equal(byId('thermalright-assassin-spirit-120-evo')?.ean,'0814256016377');
  assert.equal(byId('nox-hummer-horus-black')?.ean,'8436587972706');
  assert.equal(byId('gigabyte-b650m-d3hp-r13')?.ean,'0889523039083');
});

test('tanda local 291: altas con EAN y specs de su categoría',()=>{
  const byId=id=>realProducts.find(part=>part.id===id);
  const entries=[
    ['mars-gaming-mc-3tlite-black','case','Mars Gaming','MC3TLITE','8435693111436'],
    ['nox-hummer-m-240-argb-white','cooler','Nox','NXHUMMERM240ARGBW','8436587975448'],
    ['tacens-sagitta20-white','case','Tacens','2SAGITTA20W','8435693113119'],
    ['mars-gaming-mcvpro-black','case','Mars Gaming','MCVPRO','8435693115557'],
    ['mars-gaming-mcvpro-white','case','Mars Gaming','MCVPROW','8435693115564'],
    ['mars-gaming-mc-nebula-white','case','Mars Gaming','MCNEBULAW','8435693113171']
  ];
  for(const [id,type,brand,reference,ean] of entries){
    const part=byId(id);
    assert.ok(part,id);
    assert.deepEqual([part.type,part.brand,part.reference,part.ean],[type,brand,reference,ean],id);
    assert.equal(part.browseOnly,undefined,id);
  }
  // Specs oficiales exactas de la tanda 291
  assert.deepEqual(byId('mars-gaming-mc-3tlite-black').spec.forms,['mATX','Mini-ITX']);
  assert.equal(byId('mars-gaming-mc-3tlite-black').spec.maxGpu,275);
  assert.equal(byId('mars-gaming-mc-3tlite-black').spec.maxCooler,158);
  assert.equal(byId('mars-gaming-mcvpro-black').spec.maxGpu,430);
  assert.equal(byId('mars-gaming-mcvpro-white').spec.maxCooler,160);
  assert.equal(byId('mars-gaming-mcvpro-black').spec.frontUsbC,true);
  assert.equal(byId('tacens-sagitta20-white').spec.frontUsbC,5);
  assert.equal(byId('tacens-sagitta20-black').spec.frontUsbC,5);
  assert.equal(byId('nox-hummer-m-240-argb-white').spec.radiatorClass,240);
  assert.equal(byId('nox-hummer-m-240-argb-white').source,byId('nox-hummer-m-240-argb-black').source);
});

test('tanda local 292: 25 altas mainstream y detalle en 8 placas',()=>{
  const byId=id=>realProducts.find(part=>part.id===id);
  const entries=[
    ['gigabyte-b650m-s2h','board','4719331856298'],['asus-prime-a520m-k','board','4718017826921'],
    ['asus-prime-b760m-a-wifi-d4','board','4711081982661'],['asus-prime-b760m-a-wifi','board','4711387131435'],
    ['asus-prime-b760m-k-d4','board','4711387006917'],['asus-prime-b760m-k','board','4711387198506'],
    ['asus-prime-b760m-f','board','4711387598658'],['gigabyte-b760m-d3hp','board','4719331864347'],
    ['gigabyte-b760m-d3hp-wifi6','board','4719331867638'],['gigabyte-b760m-gaming-plus-wifi-ddr4','board','4719331862855'],
    ['unykach-revelat-mesh-black','case','8436617921124'],['nox-hummer-galaxy-black','case','8436587976285'],
    ['mars-gaming-mc-x2-black','case','8435693101949'],['mars-gaming-mc-3tcorelcd-black','case','8435693113126'],
    ['mars-gaming-mc-revpro-black','case','8435693115212'],['mars-gaming-mcpu-x3-black','cooler','8435693113355'],
    ['mars-gaming-mcpu44-black','cooler','8437023094891'],['kingston-valueram-ddr4-3200-32gb-kvr32n22d8','ram','0740617305975'],
    ['samsung-990-1tb','ssd','8806099020699'],['gigabyte-ssd-480gb-sata','ssd','4719331804787'],
    ['asus-3050-lp-brk-oc-6g','gpu','4711387515259'],['gigabyte-3050-windforce-oc-v2-6g','gpu','4719331355081'],
    ['msi-3050-ventus-2x-6g-oc','gpu','4711377176811'],['zotac-3050-twin-edge-oc-6g','gpu','4895173630590'],
    ['asus-dual-3050-o8g-v2','gpu','4711081772453']
  ];
  for(const [id,type,ean] of entries){
    const part=byId(id); assert.ok(part,id);
    assert.deepEqual([part.type,part.ean],[type,ean],id);
  }
  assert.equal(byId('gigabyte-b760m-d3hp').spec.maxRamGb,256);
  assert.equal(byId('asus-prime-b760m-a-wifi').spec.frontUsbC,5);
  assert.equal(byId('mars-gaming-mc-revpro-black').spec.maxGpu,420);
  assert.equal(byId('msi-b650-tomahawk-wifi').spec.frontUsbC,10);
  assert.equal(byId('msi-b650-tomahawk-wifi').spec.maxRamGb,256);
  assert.equal(byId('gigabyte-b850m-aorus-elite-wifi6e').spec.frontUsbC,20);
  assert.equal(byId('asrock-a620m-pro-rs').spec.maxRamGb,192);
});
test('tanda local 293: 7 altas con precio Neobyte',()=>{
  const byId=id=>realProducts.find(part=>part.id===id);
  const entries=[['mars-gaming-mc-onyx-white','case','8435693113942'],['mars-gaming-mc-mirage','case','8435693112570'],['mars-gaming-mc-lcdpro-white','case','8435693112716'],['nox-hummer-ether-white-black','case','8436587976094'],['nox-hummer-ether-white','case','8436587975943'],['abysm-arian-frame-a400-white','case','8436617921513'],['mars-gaming-mpiii550p-black','psu','8435693107422']];
  for(const [id,type,ean] of entries){const part=byId(id);assert.ok(part,id);assert.deepEqual([part.type,part.ean],[type,ean],id);}
});

test('tanda local 294: 4 cajas y detalle oficial',()=>{
  const byId=id=>realProducts.find(part=>part.id===id);
  const entries=[['mars-gaming-mc-prisma-black','8435693112983'],['mars-gaming-mc-curv-white','8435693111467'],['mars-gaming-mc-revpro-white','8435693115229'],['unykach-mir-100-black','6974560221158']];
  for(const [id,ean] of entries){const part=byId(id);assert.ok(part,id);assert.deepEqual([part.type,part.ean],['case',ean],id);}
  assert.equal(byId('asrock-b550m-pro4').spec.maxRamGb,128);
  assert.equal(byId('asus-rog-strix-b760-i-gaming-wifi').spec.frontUsbC,10);
  assert.equal(byId('aerocool-mirage-l240-black').spec.radiatorFanThickness,25);
  assert.equal(byId('corsair-frame-5000d-wood-rs-black').spec.maxPsu,250);
});
test('tanda local 295: 9 altas mainstream y detalle placas',()=>{
  const byId=id=>realProducts.find(part=>part.id===id);
  const entries=[['aerocool-p500c-white','4711530960509'],['asus-prime-h810m-e-csm','4711636188203'],['asus-tuf-gaming-lc-iii-240-argb','4711636159050'],['asus-dual-rx7600-o8g-evo','4711387779392'],['msi-3050-lp-e-6g-oc','4711377265584']];
  for(const [id,ean] of entries){const part=byId(id);assert.ok(part,id);assert.equal(part.ean,ean,id);}
  assert.equal(byId('asus-rog-strix-b650e-i-gaming-wifi').spec.frontUsbC,10);
  assert.equal(byId('gigabyte-b650m-ds3h-r1x').spec.maxRamGb,256);
});
test('tanda local 296: 7 altas mainstream con precio Neobyte',()=>{
  const byId=id=>realProducts.find(part=>part.id===id);
  const entries=[['gigabyte-h610m-k-ddr4','4719331851675'],['gigabyte-b550m-k','4719331852764'],['gigabyte-a520m-h-argb','4719331879822'],['gigabyte-3050-windforce-oc-v2-8g','4719331314798'],['lexar-nq790-1tb','0843367132218'],['corsair-vengeance-grey-16-5600-cl40','0840440423522'],['corsair-vengeance-rgb-grey-16-5600-cl40','0840440426554']];
  for(const [id,ean] of entries){const part=byId(id);assert.ok(part,id);assert.equal(part.ean,ean,id);}
});
test('tanda local 297: 17 altas mainstream con precio observado',()=>{
  const byId=id=>realProducts.find(part=>part.id===id);
  const entries=[['gigabyte-h810m-k','4719331868697'],['asus-prime-h810m-k','4711636292290'],['asrock-b760-pro-rs','4710483942044'],['zotac-3050-eco-solo-8gb','4895173627774'],['inno3d-3050-twin-x2-v2-6g','4895223104408'],['mars-gaming-mc-cube-white','8435693114819'],['unykach-aquastorm-240-black','6974560220922'],['gigabyte-gp-p550ss','4719331554187'],['corsair-vengeance-white-32-6000-cl38','0840440438656'],['lexar-nm610-pro-2tb','0843367128716'],['teamgroup-cx2-1tb','0765441051942']];
  for(const [id,ean] of entries){const part=byId(id);assert.ok(part,id);assert.equal(part.ean,ean,id);}
});
test('tanda local 298: 15 altas mainstream con precio observado',()=>{
  const byId=id=>realProducts.find(part=>part.id===id);
  const entries=[['msi-pro-b850-s-evo-wifi','4711377422765'],['gigabyte-b650e-eagle-wifi6e','4719331877798'],['asus-prime-z790-p','4711081937449'],['deepcool-cg590u-5f-black','6933412765639'],['coolermaster-elite-690-wood-white','4719512160886'],['asus-tuf-gaming-850w-platinum','4711636489911'],['gigabyte-5070ti-windforce-oc-v2-16g','4719331357023'],['asus-dual-5060-o8g-a','4711636627450']];
  for(const [id,ean] of entries){const part=byId(id);assert.ok(part,id);assert.equal(part.ean,ean,id);}
});

test('tanda local 299: 37 altas mainstream con precio observado',()=>{
  const byId=id=>realProducts.find(part=>part.id===id);
  const entries=[['msi-b760m-gaming-plus-wifi','4711377154017'],['asrock-a520m-hdv','4710483932267'],['corsair-frame-4500x-rs-r-argb-black','0840440402770'],['deepcool-pf700','6933412711537'],['zotac-5070-twin-edge-oc-white','8886307702388'],['thermalright-frozen-notte-360-black-argb-v2','0814256005333'],['kingston-fury-beast-32-5600-cl40-single','0740617326567'],['corsair-vengeance-grey-16-6000-cl36','0840440426332']];
  for(const [id,ean] of entries){const part=byId(id);assert.ok(part,id);assert.equal(part.ean,ean,id);}
});

test('tanda local 300: 7 altas mainstream con precio observado y detalle de placas',()=>{
  const byId=id=>realProducts.find(part=>part.id===id);
  const entries=[['antec-ax20','0761345100601'],['antec-performance-p7-s','0761345102582'],['gigabyte-gaming-240','4719331555856'],['gigabyte-gaming-360','4719331555337'],['asus-proart-lc-420','4711387367629'],['asus-rog-strix-lc-iii-240-argb-white','4711387453117'],['corsair-nautilus-360-rs-lcd-white','0840440400363']];
  for(const [id,ean] of entries){const part=byId(id);assert.ok(part,id);assert.equal(part.ean,ean,id);}
  assert.equal(byId('msi-mpg-b550-gaming-plus').spec.frontUsbC,5);
  assert.equal(byId('gigabyte-b850m-aorus-elite-wifi6e-ice').spec.maxRamGb,256);
});

test('lote 301: 15 altas mainstream con EAN y detalle de placas',()=>{
  const byId=id=>realProducts.find(part=>part.id===id);
  const entries=[['asus-proart-rtx4060-o8g','4711387299401'],['xfx-swft210-rx7600-core','0840191500725'],['lexar-thor-oc-32-6000-cl32','0843367132621'],['lexar-thor-oc-32-6000-cl38','0843367136094'],['corsair-vengeance-grey-32-6000-cl36','0840006679707'],['mars-gaming-mc-view3-black','8435693114437'],['corsair-frame-4000x-rs-white','0840440488835'],['antec-p30-argb-black','0761345102551'],['antec-cx705-argb-black','0761345102544'],['unykach-revelat-mesh-edge-black','8436617921322'],['coolbox-powerline-iii-750w','8436556143021'],['mars-gaming-mpb750sim-white','8435693110064'],['nox-urano-pro-white-550w','8436587976056'],['asus-tuf-gaming-lc-iii-240-argb-white','4711636158961'],['nox-hummer-m-240-lcd-white','8436587976353']];
  for(const [id,ean] of entries){const part=byId(id);assert.ok(part,id);assert.equal(part.ean,ean,id);}
  assert.equal(byId('msi-mag-b850-tomahawk-max-wifi').spec.frontUsbC,20);
  assert.equal(byId('msi-pro-b850-p-wifi').spec.frontUsbC,5);
  assert.equal(byId('msi-pro-h810m-b').spec.maxRamGb,128);
  assert.equal(byId('asrock-b850-steel-legend-wifi').spec.maxRamGb,256);
});

test('lote 302: 13 altas mainstream con EAN y detalle de placas',()=>{
  const byId=id=>realProducts.find(part=>part.id===id);
  const entries=[['gigabyte-4060-gaming-oc-8g','4719331313692'],['corsair-vengeance-rgb-white-32-6000-cl36','0840006674900'],['lexar-nq790-2tb','0843367132225'],['mars-gaming-mc-view3-white','8435693114444'],['mars-gaming-mc-cube-black','8435693114802'],['mars-gaming-mcv-one-black','8435693110873'],['mars-gaming-mpb750si-white','8435693108351'],['mars-gaming-mpb650si-black','8435693108306'],['nox-hummer-m-240-lcd-black','8436587976346'],['nox-hummer-m-360-lcd-white','8436587976278'],['nox-hummer-h-200-argb','8436587976223'],['mars-gaming-ml-vision240-black','8435693108610'],['mars-gaming-ml-vision240-white','8435693108634']];
  for(const [id,ean] of entries){const part=byId(id);assert.ok(part,id);assert.equal(part.ean,ean,id);}
  assert.equal(byId('msi-h810m-gaming-wifi6e').spec.frontUsbC,10);
  assert.equal(byId('asrock-b860m-x-gen5-wifi').spec.frontUsbC,5);
  assert.equal(byId('asus-prime-z890m-plus-wifi').spec.frontUsbC,5);
  assert.equal(byId('asus-rog-strix-b850-i-gaming-wifi7-w').spec.maxRamGb,128);
  assert.equal(byId('gigabyte-z890-aorus-pro-ice').spec.maxRamGb,256);
});

test('lote 303: 15 altas mainstream con EAN y detalle de placas',()=>{
  const byId=id=>realProducts.find(part=>part.id===id);
  const entries=[['gigabyte-4060-eagle-oc-ice-8g','4719331354336'],['corsair-vengeance-rgb-white-32-6000-cl30','0840006677109'],['lexar-nm620-1tb','0843367123162'],['teamgroup-cx2-512gb','0765441051935'],['lexar-nq790-4tb','0843367132232'],['mars-gaming-mc-lcdpro-black','8435693112709'],['mars-gaming-mc-pulsar-black','8435693113188'],['aerocool-aero-one-duo-white','4710562753868'],['mars-gaming-mpb750si-black','8435693108344'],['gigabyte-gaming-360-ice','4719331555344'],['gigabyte-eagle-360-ice','4719331557126'],['nox-hummer-m-360-argb-white','8436587974199'],['aerocool-mirage-l360-black','4710562757958'],['deepcool-ak500-wh','6933412727965'],['arctic-freezer-36-s-a-rgb-black','4895265001000']];
  for(const [id,ean] of entries){const part=byId(id);assert.ok(part,id);assert.equal(part.ean,ean,id);}
  assert.equal(byId('asrock-b860m-h2').spec.frontUsbC,5);
  assert.equal(byId('asrock-b860m-cw').spec.frontUsbC,10);
  assert.equal(byId('asrock-b860m-cw').spec.maxRamGb,256);
  assert.equal(byId('gigabyte-x870-aorus-stealth-ice').spec.frontUsbC,20);
  assert.equal(byId('asus-proart-z890-creator-wifi').spec.maxRamGb,256);
  assert.equal(byId('asrock-a620am-pro-rs').spec.maxRamGb,256);
});

test('lote 304: 13 altas mainstream con EAN y detalle de placas',()=>{
  const byId=id=>realProducts.find(part=>part.id===id);
  const entries=[['msi-4060-ventus-2x-white-oc','4711377129480'],['crucial-e100-480gb','0649528946133'],['crucial-e100-2tb','0649528946164'],['teamgroup-cx2-256gb','0765441051928'],['nox-hummer-anvil-black','8436587976308'],['nox-hummer-anvil-white','8436587976315'],['corsair-3000d-airflow-white','0840006610632'],['mars-gaming-mpb850si-black','8435693109549'],['arctic-freezer-36-s','4895265000966'],['arctic-freezer-36-s-black','4895265000980'],['arctic-freezer-36-s-a-rgb-white','4895265001017'],['corsair-nautilus-ii-360-rs-lcd-black','0840440426509'],['corsair-nautilus-ii-360-rs-lcd-white','0840440426516']];
  for(const [id,ean] of entries){const part=byId(id);assert.ok(part,id);assert.equal(part.ean,ean,id);}
  assert.equal(byId('nzxt-n7-b850-white').spec.frontUsbC,20);
  assert.equal(byId('nzxt-n7-b850-white').spec.maxRamGb,192);
  assert.equal(byId('asus-tuf-h770-pro-wifi').spec.frontUsbC,5);
  assert.equal(byId('asus-tuf-b550-plus-wifi-ii').spec.frontUsbC,0);
  assert.equal(byId('asus-rog-strix-x670e-a-gaming-wifi').spec.maxRamGb,192);
  assert.equal(byId('gigabyte-x670-aorus-elite-ax-r10').spec.maxRamGb,128);
});

test('lote 305: 14 altas mainstream con EAN y detalle de placas',()=>{
  const byId=id=>realProducts.find(part=>part.id===id);
  const entries=[['asus-dual-4060-o8g-evo','4711387473184'],['kingston-fury-renegade-32-6000-cl32','0740617329803'],['pny-cs1030-2tb','0751492641645'],['teamgroup-mp33-1tb','0765441048003'],['adata-ultimate-su650-256gb','4711085931511'],['nox-infinity-iota-black','8436587976001'],['nox-infinity-iota-white','8436587976018'],['mars-gaming-mpb850si-white','8435693109556'],['coolbox-powerline-iii-850w','8436556143038'],['bequiet-light-loop-io-lcd-360-white','4260052193235'],['bequiet-light-loop-io-lcd-240-black','4260052193242'],['bequiet-light-loop-io-lcd-240-white','4260052193259'],['mars-gaming-ml-lcd360-black','8435693106593'],['mars-gaming-ml-lcd360-white','8435693106616']];
  for(const [id,ean] of entries){const part=byId(id);assert.ok(part,id);assert.equal(part.ean,ean,id);}
  assert.equal(byId('gigabyte-b550m-aorus-elite-r10-r12').spec.frontUsbC,0);
  assert.equal(byId('gigabyte-b550-aorus-pro-v2-r10').spec.frontUsbC,5);
  assert.equal(byId('asrock-h670-steel-legend').spec.frontUsbC,20);
  assert.equal(byId('asrock-h670-steel-legend').spec.maxRamGb,128);
  assert.equal(byId('asus-strix-b560-f-wifi').spec.frontUsbC,5);
  assert.equal(byId('msi-h510m-a-pro').spec.maxRamGb,64);
});

test('lote 306: 16 altas mainstream con EAN y detalle de placas',()=>{
  const byId=id=>realProducts.find(part=>part.id===id);
  const entries=[['corsair-vengeance-rgb-white-32-6000-cl30-expo','0840440496069'],['kingston-fury-beast-rgb-white-64-6000-cl36','0740617333480'],['lexar-nq790-512gb','0843367144433'],['lexar-nm620-2tb','0843367123179'],['lexar-eq790-1tb-heatsink','4895217918707'],['nox-hummer-bios-black','8436587975318'],['nox-hummer-bios-white','8436587975509'],['nox-hummer-element-white','8436587975271'],['mars-gaming-mpb850sim-white','8435693110101'],['mars-gaming-mpb850psi-white','8435693111498'],['nox-hummer-m-360-lcd-black','8436587976247'],['mars-gaming-ml-lcd240-white','8435693105091'],['mars-gaming-ml-lcd240-black','8435693105077'],['mars-gaming-ml-pro360-black','8435693105398'],['mars-gaming-ml-proii360-black','8435693112334'],['mars-gaming-ml-proii240-white','8435693112310']];
  for(const [id,ean] of entries){const part=byId(id);assert.ok(part,id);assert.equal(part.ean,ean,id);}
  assert.equal(byId('asus-prime-h770-plus-d4').spec.frontUsbC,0);
  assert.equal(byId('msi-mag-z490-tomahawk').spec.frontUsbC,5);
  assert.equal(byId('asus-tuf-z490-plus-wifi').spec.frontUsbC,10);
  assert.equal(byId('sapphire-pure-b850a-wifi-7').spec.maxRamGb,256);
  assert.equal(byId('biostar-b860mt-e-pro').spec.frontUsbC,10);
  assert.equal(byId('gigabyte-h410m-s2h-r1x').spec.maxRamGb,64);
});

test('lote 307: 26 altas de tiendas asociadas con EAN',()=>{
  const byId=id=>realProducts.find(part=>part.id===id);
  const entries=[['mars-gaming-mc-visionm-black','8435693109839'],['mars-gaming-mc-infiniolite-black','8435693113409'],['mars-gaming-mc-infiniolite-white','8435693113416'],['mars-gaming-mc-s2-white','8435693102014'],['mars-gaming-mc-ipro-white','8435693105299'],['mars-gaming-mc-lcd-black','8435693105510'],['msi-b840-gaming-plus-wifi','4711377286589'],['msi-pro-b550-s-wifi6e','4711377466530'],['msi-pro-a520m-wifi6e','4711377476874'],['msi-pro-h610m-g','4719072942663'],['msi-pro-h610m-e-ddr4','4711377002660'],['kingston-fury-16-6000-cl30','0740617343427'],['kingston-fury-beast-rgb-16-6400-cl32-single','0740617343120'],['kingston-fury-beast-rgb-16-5600-cl40-kit','0740617328486'],['kingston-fury-beast-rgb-16-5200-cl40-single','0740617328639'],['kingston-fury-renegade-16-3200','0740617338522'],['kingston-fury-32-3200-bb1','0740617319873'],['kingston-fury-16-3200-single-bb1','0740617319880'],['fractal-radius-360-rgb-black','7340172714682'],['mars-gaming-ml-lcdpro360-black','8435693112433'],['mars-gaming-ml-visionii360-black','8435693112518'],['mars-gaming-mcpu-xu9-black','8435693106654'],['mars-gaming-mcpu-xu9-white','8435693109341'],['mars-gaming-mcpu-xpro-black','8435693115175'],['mars-gaming-mcpu-xu6-white','8435693109327'],['mars-gaming-mcpu-x5-black','8435693109396']];
  for(const [id,ean] of entries){const part=byId(id);assert.ok(part,id);assert.equal(part.ean,ean,id);}
  assert.equal(byId('msi-b840-gaming-plus-wifi').spec.maxRamGb,256);
  assert.equal(byId('mars-gaming-mc-infiniolite-black').spec.maxGpu,325);
  assert.equal(byId('kingston-fury-16-6000-cl30').spec.testedMt,6000);
  assert.equal(byId('fractal-radius-360-rgb-black').spec.radiatorClass,360);
});

test('lote 308: 21 altas de tiendas asociadas con EAN',()=>{
  const byId=id=>realProducts.find(part=>part.id===id);
  const entries=[['mars-gaming-mc-3tcorem-black','8435693108146'],['mars-gaming-mc-3tcorem-white','8435693108153'],['nox-hummer-vision-black','8436587974625'],['nox-hummer-astra-black','8436587973956'],['tacens-radix-vii-ag-600s','8435693107545'],['asus-prime-b660m-a-d4-csm','4711081508045'],['asus-prime-h610m-a-csm','4711387293911'],['asus-tuf-gaming-b760m-plus-wifi-ii','4711387461365'],['gigabyte-b760m-e-r10','4719331856052'],['asus-prime-b850-plus-csm','4711387982037'],['msi-pro-b550m-b','4711377428927'],['gigabyte-b550-eagle-wifi6','4719331868406'],['kingston-fury-beast-rgb-32-4800-cl38','0740617328660'],['kingston-fury-renegade-rgb-16-6400-cl32-single','0740617329759'],['kingston-fury-beast-rgb-white-32-5200-cl40-single','0740617333909'],['kingston-fury-renegade-32-6400-cl32-single','0740617339536'],['lexar-eq790-2tb','4895217918103'],['mars-gaming-ml-vision360-black','8435693108658'],['mars-gaming-ml-pro240-black','8435693103882'],['mars-gaming-mcpu33-black','8437023094884'],['nox-hummer-h-400','8436587975288']];
  for(const [id,ean] of entries){const part=byId(id);assert.ok(part,id);assert.equal(part.ean,ean,id);}
  assert.equal(byId('asus-prime-b850-plus-csm').spec.wifi,'Sin Wi-Fi integrado');
  assert.equal(byId('msi-pro-b550m-b').spec.maxRamGb,64);
  assert.equal(byId('kingston-fury-beast-rgb-white-32-5200-cl40-single').spec.testedMt,5200);
  assert.equal(byId('mars-gaming-ml-pro240-black').spec.radiatorClass,240);
});

test('Frozen Warframe 240 ARGB: EAN y fuente por color',()=>{
  const byId=id=>realProducts.find(part=>part.id===id);
  // La oferta blanca de Neobyte casaba con la negra: el EAN europeo de la
  // blanca estaba en la ficha negra y la blanca llevaba otro código.
  assert.equal(byId('thermalright-frozen-warframe-240-argb-black').ean,'0814256017039');
  assert.equal(byId('thermalright-frozen-warframe-240-argb-white').ean,'0814256017046');
  assert.equal(byId('thermalright-frozen-warframe-240-argb-white').source,
    'https://www.thermalright.com/product/frozen-warframe-240-white-argb/');
});

test('lote 309: 22 altas de tiendas asociadas con EAN',()=>{
  const byId=id=>realProducts.find(part=>part.id===id);
  const entries=[['asus-tuf-gaming-b760m-btf-wifi','4711387324547'],['asus-prime-h610m-a-wifi','4711387301777'],['asus-prime-h610m-k-d4','4711081565499'],['asrock-b760m-h2-m2','4710483944215'],['asus-prime-h610m-r-d4','4711081758372'],['gigabyte-b760m-d3hp-ddr4','4719331862848'],['kingston-fury-beast-rgb-32-5200-cl40','0740617328561'],['kingston-fury-beast-rgb-white-32-5200-cl40-kit','0740617333862'],['kingston-fury-beast-rgb-32-5600-cl36-single','0740617331936'],['corsair-vengeance-rgb-64-5200-cl40-expo','0840006600121'],['corsair-vengeance-48-5600-cl40','0840006665021'],['gskill-trident-z5-rgb-silver-32-6000-cl40','4713294230676'],['goodram-px700-1tb','5908267965047'],['mars-gaming-mc-ipro-black','8435693105282'],['mars-gaming-mc-volt-white','8435693108573'],['mars-gaming-mc-t800-black','8435693115151'],['mars-gaming-mc-t800-white','8435693115168'],['mars-gaming-mcpubk-black','8437023608913'],['corsair-icue-h150i-elite-capellix-xt-black','0840006683490'],['corsair-icue-h100i-elite-capellix-xt-black','0840006683476'],['coolermaster-masterliquid-240l-core-argb-black','4719512137680'],['arctic-freezer34-esports-duo-grey-white','4895213702218']];
  for(const [id,ean] of entries){const part=byId(id);assert.ok(part,id);assert.equal(part.ean,ean,id);}
  assert.equal(byId('asrock-b760m-h2-m2').spec.maxRamGb,128);
  assert.equal(byId('kingston-fury-beast-rgb-32-5600-cl36-single').spec.testedMt,5600);
  assert.equal(byId('goodram-px700-1tb').brand,'GOODRAM');
  assert.equal(byId('mars-gaming-mcpubk-black').spec.height,129);
  assert.equal(byId('mars-gaming-mc-t800-black').spec.maxGpu,300);
});

test('lote 310: 22 altas de tiendas asociadas con EAN',()=>{
  const byId=id=>realProducts.find(part=>part.id===id);
  const entries=[['msi-z890-gaming-wifi','4711377291545'],['asus-tuf-gaming-a620-pro-wifi','4711387206812'],['asrock-b850m-x-r20','4711581490758'],['asus-prime-h610m-e-csm','4711387259795'],['asus-prime-h610m-d','4711387339893'],['msi-pro-h610m-e','4711377125147'],['asrock-h610m-h2-m2-d5','4710483943775'],['corsair-vengeance-rgb-white-64-5200-cl40','0840006664673'],['corsair-vengeance-rgb-32-5600-cl40','0840006600213'],['corsair-vengeance-64-6000-cl30-xmp','0840006672456'],['goodram-px700-2tb','5908267965054'],['mars-gaming-mc-vault-black','8435693107941'],['mars-gaming-mc-vault-white','8435693107958'],['mars-gaming-mc-air-black','8435693107989'],['mars-gaming-mc-air-white','8435693107996'],['mars-gaming-mc-3c-white','8435693107682'],['nox-hummer-astra-neo-white','8436587974878'],['mars-gaming-mc-view-black','8435693103905'],['unykach-aquastorm-360-black','6974560220939'],['unykach-aquastorm-white-360','6974560221202'],['hiditec-c40-pro','8436545693889'],['asus-tuf-gaming-lc-120-argb','4711081233077']];
  for(const [id,ean] of entries){const part=byId(id);assert.ok(part,id);assert.equal(part.ean,ean,id);}
  assert.equal(byId('msi-z890-gaming-wifi').spec.maxRamGb,256);
  assert.equal(byId('asrock-b850m-x-r20').spec.wifi,'Sin Wi-Fi integrado');
  assert.equal(byId('corsair-vengeance-64-6000-cl30-xmp').spec.testedMt,6000);
  assert.equal(byId('goodram-px700-2tb').spec.capacity,'2 TB');
  assert.equal(byId('mars-gaming-mc-vault-black').spec.maxGpu,358);
  assert.equal(byId('hiditec-c40-pro').spec.height,164.5);
  assert.ok(!byId('unykach-aquastorm-360-black').spec.sockets.includes('LGA1851'));
  assert.ok(byId('unykach-aquastorm-white-360').spec.sockets.includes('LGA1851'));
});

test('lote 311: 35 altas con oferta directa Neobyte y EAN',()=>{
  const byId=id=>realProducts.find(part=>part.id===id);
  const entries=[['asus-prime-h610m-k','4711387336328'],['asrock-h610m-hdv-m2-r20','4710483939860'],['gigabyte-x870-aorus-elite-x3d-ice','4719331876678'],['asrock-h610m-hvs-m2-d5-gen5','4711581492448'],['asrock-a620am-p','4711581495111'],['asrock-a620am-hvs','4711581490802'],['asrock-b760m-hdv-m2-d4','4710483942020'],['asrock-h610m-h2-m2','4710483946929'],['kingston-fury-beast-rgb-32-6000-cl36','0740617345902'],['corsair-vengeance-rgb-32-6400-cl36','0840006666073'],['kingston-valueram-32-5600-cl46','0740617352481'],['lexar-ddr5-udimm-16-5600-cl46','0843367132782'],['samsung-990-2tb','8806099020705'],['lexar-ns100-1tb','0843367117222'],['goodram-cx400-gen2-1tb','5908267923467'],['teamgroup-nv5000-1tb','4711430808550'],['adata-ultimate-su630-480gb','4713218469182'],['mars-gaming-mc-volt-black','8435693108566'],['mars-gaming-mc-lcd-white','8435693105527'],['mars-gaming-mc100-black','8437023094396'],['nox-hummer-ether-black','8436587975936'],['mars-gaming-mc-mirage-white','8435693112587'],['tacens-aerom-black','8435693108122'],['tacens-radix-vii-ag-800s','8435693107583'],['mars-gaming-mpb750psid-black','8435693115908'],['mars-gaming-mpb750sim-black','8435693110040'],['mars-gaming-ml-lcdpro240-black','8435693112396'],['mars-gaming-ml-lcdpro240-white','8435693112419'],['mars-gaming-ml-arc360-black','8435693115458'],['mars-gaming-ml-arc360-white','8435693115465'],['mars-gaming-ml-visionii240-black','8435693112471'],['mars-gaming-ml-two240-black','8435693111931'],['mars-gaming-ml-proii240-black','8435693112297'],['mars-gaming-ml-proii120-black','8435693112259'],['deepcool-lt360-vision-argb-white','6933412730163']];
  for(const [id,ean] of entries){const part=byId(id);assert.ok(part,id);assert.equal(part.ean,ean,id);}
  assert.equal(byId('gigabyte-x870-aorus-elite-x3d-ice').spec.socket,'AM5');
  assert.equal(byId('gigabyte-x870e-aorus-elite-x3d-ice').ean,undefined);
});

test('lote 312: 40 altas con oferta directa afiliada y EAN',()=>{
  const byId=id=>realProducts.find(part=>part.id===id);
  const entries=[['asus-prime-a620am-a-csm','4711636234405'],['gigabyte-b840m-h','4719331877880'],['gigabyte-b840m-gaming-plus-wifi6e','4719331879815'],['gigabyte-b550m-ds3h-r2','4719331870454'],['msi-pro-b840-s-evo-wifi6e','4711377404167'],['gigabyte-h610m-d3w-ddr4','4719331865245'],['gigabyte-h610m-d3w','4719331877804'],['asus-prime-b850m-a-csm','4711636054720'],['msi-b840m-gaming-plus-wifi6e','4711377361811'],['corsair-vengeance-16-5200-cl40','0840006670162'],['adata-premier-8-4800-cl40','4711085936417'],['kingston-valueram-8-5600-cl46','0740617332841'],['lexar-ns100-256gb','0843367116195'],['lexar-ns100-512gb','0843367116201'],['goodram-cx400-gen2-256gb','5908267923443'],['goodram-cx400-gen2-512gb','5908267923450'],['adata-ultimate-su630-240gb','4713218469175'],['lexar-nq100-512gb','0843367140015'],['teamgroup-mp33-pro-1tb','0765441052437'],['mars-gaming-mc-2000-black','8435693103998'],['mars-gaming-mc51-black','4711099470389'],['mars-gaming-mc-revmax-black','8435693115281'],['mars-gaming-mc-3tcorelcd-white','8435693113133'],['mars-gaming-mpb850psid-black','8435693115915'],['mars-gaming-mpb650psid-black','8435693115403'],['mars-gaming-mpb1000psi-black','8435693110163'],['mars-gaming-mpb650sim-black','8435693112679'],['nox-urano-pro-550-bronze','8436587975561'],['nox-urano-pro-750-bronze','8436587975547'],['nox-urano-pro-white-650w','8436587976049'],['mars-gaming-ml-visionpro360-black','8435693110712'],['mars-gaming-ml-visionpro240-black','8435693110675'],['mars-gaming-ml-visionii360-white','8435693112532'],['mars-gaming-ml-two360-black','8435693111979'],['mars-gaming-ml-two120-black','8435693111894'],['mars-gaming-ml-two120-white','8435693111917'],['mars-gaming-mcpu-lcdpro-black','8435693112860'],['jonsbo-tg-360-argb-black','6970620552996'],['jonsbo-tg-360-argb-white','6970620553009'],['montech-hyperflow-argb-240-black','4710562740820']];
  for(const [id,ean] of entries){const part=byId(id);assert.ok(part,id);assert.equal(part.ean,ean,id);}
  const gx750=realProducts.find(part=>part.ean==='4711173878575');
  const gx1000=realProducts.find(part=>part.ean==='4711173878551');
  assert.equal(gx750.spec.watts,750);
  assert.equal(gx1000.spec.watts,1000);
});

test('lote 313: 44 altas con oferta directa afiliada y EAN',()=>{
  const byId=id=>realProducts.find(part=>part.id===id);
  const entries=[['asus-prime-b840m-a-csm','4711387797204'],['gigabyte-b650m-aorus-elite','4719331849818'],['gigabyte-b760-gaming-x-ddr4-gen5','4719331873448'],['gigabyte-h610m-s2h-v2','4719331859817'],['gigabyte-b550m-gaming-x-wifi6','4719331870096'],['msi-pro-a620am-b-evo','4711377397216'],['asus-prime-b650m-a-ii-csm','4711387025543'],['msi-pro-h810m-e','4711377424028'],['gigabyte-b450m-d3hp','4719331884246'],['gigabyte-b850m-d3hp','4719331867058'],['gigabyte-h810m-s2h','4719331869168'],['msi-pro-b550-s','4711377471282'],['kingston-fury-beast-rgb-white-32-5600-cl36-single','0740617333510'],['adata-premier-32-4800-cl40','4711085936479'],['kingston-fury-beast-16-3600-cl18-single','0740617319767'],['apacer-as350x-256','4712389918864'],['apacer-as350x-512','4712389918871'],['apacer-as350x-1tb','4712389918888'],['apacer-as2280p4-1tb','4712389918253'],['apacer-as2280q4x-512','4712389920201'],['pny-cs2230-500','0751492756264'],['lexar-nm610-pro-500','0843367128730'],['pny-cs900-500','0751492629957'],['mars-gaming-mc-geo-white','8435693107972'],['mars-gaming-mc-rev-black','8435693109365'],['mars-gaming-mc-rev-white','8435693109372'],['mars-gaming-mc-onyx-black','8435693113935'],['mars-gaming-mc-kx-black','8435693102557'],['mars-gaming-mc777-white','8437023094488'],['mars-gaming-mc-fusion-white','8435693108177'],['mars-gaming-mpb850sim-black','8435693110088'],['mars-gaming-mpb1000sim-white','8435693110149'],['mars-gaming-mpb1000si-black','8435693110637'],['nox-urano-pro-white-750w','8436587976032'],['mars-gaming-ml-two360-white','8435693111993'],['mars-gaming-ml-lcdpro360-white','8435693112457'],['mars-gaming-ml-visionpro360-white','8435693110736'],['mars-gaming-ml-visionii240-white','8435693112495'],['montech-hyperflow-argb-360-white','4710562743821'],['montech-lightflow-argb-360-white','4710562749571'],['deepcool-le360-v2-white','6933412729303'],['zalman-zet5-white','8800263650545'],['zalman-alpha2-a36-black','8809213764981'],['zalman-alpha2-se-a36-white','8800263650897']];
  for(const [id,ean] of entries){const part=byId(id);assert.ok(part,id);assert.equal(part.ean,ean,id);}
});

test('lote 314: 40 altas con oferta directa afiliada y EAN',()=>{
  const byId=id=>realProducts.find(part=>part.id===id);
  const entries=[['gigabyte-b760m-gaming-x-wifi6e-gen5','4719331872953'],['gigabyte-z790-d-ax','4719331860592'],['asus-prime-z790m-plus','4711387025741'],['gigabyte-z790-eagle-ax','4719331860998'],['gigabyte-b760-gaming-x-wifi6e-gen5','4719331871673'],['gigabyte-b760-gaming-x-gen5','4719331872120'],['asus-prime-b760m-a-csm','4711387140710'],['asus-prime-b860m-a-csm','4711387819869'],['asus-prime-b760m-r-d4','4711387423769'],['gigabyte-b760m-ds3h-gen5','4719331872793'],['adata-premier-16-4800-cl40','4711085936448'],['patriot-signature-32-3200-cl22','0814914027158'],['corsair-vengeance-lpx-white-16-3200-cl16','0840006643326'],['corsair-vengeance-grey-16-6000-cl38','0840440439158'],['patriot-viper-venom-16-6000-cl36','4711378432992'],['lexar-udimm-8-3200','0843367123797'],['adata-premier-16-3200-cl22','4711085931443'],['adata-xpg-gammix-d35-8-3200','4711085942791'],['lexar-nq100-1tb','0843367140022'],['intenso-top-sata-256gb','4034303016693'],['intenso-top-sata-512gb','4034303017546'],['intenso-top-sata-2tb','4034303032280'],['sharkoon-mk6-rgb-black','4044951041794'],['sharkoon-tg4-rgb-black','4044951026685'],['corsair-3500x-rs-r-argb-black','0840440407096'],['corsair-3200d-rs-black','0840440414643'],['nox-hummer-signal-argb-white','8436587975967'],['tacens-anima-apiii750','8435693103257'],['tacens-anima-apiii850','8435693107279'],['zalman-teramax-ii-se-750w','8800263650439'],['montech-lightflow-argb-240-white','4710562746846'],['montech-hyperflow-digital-240-black','4710562742794'],['jonsbo-th-240-black','6970620554396'],['deepcool-lm360-black','6933412729471'],['asus-max-gaming-lc-360-argb-lcd-white','4711636155533'],['cougar-poseidon-vistek-argb-240-black','4710483779947'],['xpg-levante-ii-360-argb-white','4711085949899'],['fsp-ae24-b-black','4711498481535'],['corsair-nautilus-360-rs-lcd-black','0840440400356'],['corsair-icue-h100i-elite-capellix-xt-white','0840006683513']];
  for(const [id,ean] of entries){const part=byId(id);assert.ok(part,id);assert.equal(part.ean,ean,id);}
});

test('lote 315: 31 altas con oferta directa afiliada y EAN',()=>{
  const byId=id=>realProducts.find(part=>part.id===id);
  const entries=[['gigabyte-z790-eagle','4719331860981'],['gigabyte-b760-ds3h-gen5','4719331872892'],['gigabyte-b760-ds3h-ddr4','4719331850746'],['asus-prime-b760m-plus','4711387469910'],['asrock-b760m-pro-rs','4710483942723'],['asrock-b760m-steel-legend-wifi','4710483941795'],['asus-prime-b660-plus-d4','4711081523017'],['asrock-b650-pg-lightning','4710483940910'],['gigabyte-b760m-h-ddr4','4719331854645'],['gigabyte-h610m-k-v2','4719331860134'],['gigabyte-h610m-h-v2','4719331859985'],['asus-prime-h610m-d-d4','4711081540489'],['asus-prime-h610m-e-d4-csm','4711081514800'],['lexar-udimm-32-3200','0843367123810'],['kingston-valueram-16-5600-cl46','0740617332827'],['kingston-fury-beast-16-5200-cl40-single','0740617324372'],['kingston-fury-beast-16-5600-cl36-single','0740617330809'],['kingston-fury-beast-rgb-16-6000-cl30-single','0740617342956'],['intenso-top-sata-128gb','4034303016679'],['nox-infinity-zeta-black','8436587974212'],['nox-hummer-tgm-black','8436532169502'],['nox-hummer-vault','8436587971778'],['asus-max-gaming-lc-360-argb-lcd-black','4711636154529'],['asus-rog-ryuo-iii-240-argb','4711081927617'],['phanteks-glacier-one-360m25g2-black','0886523703242'],['cougar-poseidon-vistek-argb-360-white','4710483779954'],['cougar-poseidon-vistek-pro-argb-240-black','4710483779701'],['deepcool-le360-v2-black','6933412729228'],['deepcool-lt360-white','6933412728924'],['xpg-levante-ii-360-argb-black','4711085949882'],['antec-vortex-view-360-argb-lcd-black','0761345400640']];
  for(const [id,ean] of entries){const part=byId(id);assert.ok(part,id);assert.equal(part.ean,ean,id);}
});

test('lote 316: 21 altas con oferta directa afiliada y EAN',()=>{
  const byId=id=>realProducts.find(part=>part.id===id);
  const entries=[['msi-mag-z790-tomahawk-wifi','4711377025492'],['msi-z790-gaming-plus-wifi','4711377134712'],['asrock-b860-pro-rs-wifi','4711581490239'],['gigabyte-z890-aorus-elite-x-ice','4719331864989'],['gigabyte-z890-eagle-wifi7-plus','4719331880842'],['asus-prime-b860-plus-csm','4711387814857'],['gigabyte-z890-d-plus','4719331880644'],['kingston-fury-64-5600-cl36','0740617331745'],['kingston-valueram-64-6400-cl52','0740617348170'],['kingston-fury-rgb-32-6000-cl36','0740617331899'],['mars-gaming-mc51-white','4711099470396'],['abysm-danube-sava-h500-white','6974560223275'],['mars-gaming-mc-f-black','8435693103271'],['corsair-3500x-lx-r-rgb-black','0840440407119'],['corsair-air-5400-rs-r-argb-black','0840440406556'],['nox-hummer-aero-white','8436587975981'],['coolbox-infinite-liquid240-argb-white','8436624420146'],['noctua-nl-lc1-24','9010018000542'],['phanteks-glacier-one-360d30-x2-black','0886523003915'],['coolermaster-masterliquid-atmos-ii-360-pixel-led-black','4719512159637'],['msi-mag-coreliquid-240r-v2-white','4719072901004']];
  for(const [id,ean] of entries){const part=byId(id);assert.ok(part,id);assert.equal(part.ean,ean,id);}
});

test('lote 317: 13 altas con oferta directa afiliada y EAN',()=>{
  const byId=id=>realProducts.find(part=>part.id===id);
  const entries=[['asus-rog-strix-b760-g-gaming-wifi','4711387120002'],['asus-pro-h610m-c-d4-csm','4711081699132'],['gigabyte-b760m-aorus-elite-wifi6e-gen5','4719331872069'],['gigabyte-b550-x-eagle-wifi6e','4719331883331'],['msi-b760-gaming-plus-wifi-ddr4','4711377247900'],['asrock-h810m-h','4711581490833'],['kingston-valueram-48-5600-cl46','0740617336771'],['kingston-fury-beast-32-6000-cl30-single','0740617343410'],['kingston-fury-beast-16-6000-cl30-single','0740617343038'],['corsair-vengeance-rgb-8-5200-cl40','0840440422679'],['asus-rog-ryujin-iii-240-argb','4711387048177'],['fsp-ae36-b-black','4711498481559'],['phanteks-glacier-one-360d30-x2-white','0886523003922']];
  for(const [id,ean] of entries){const part=byId(id);assert.ok(part,id);assert.equal(part.ean,ean,id);}
});

test('lote 318: 6 altas con oferta directa afiliada y EAN',()=>{
  const byId=id=>realProducts.find(part=>part.id===id);
  const entries=[['kingston-fury-renegade-rgb-48-6400-cl32-single','0740617338669'],['cooler-master-masterframe-500-mesh-silver','4719512160329'],['sharkoon-ak6-rgb-white','4044951041701'],['antec-cx-m2-argb-black','0761345103336'],['corsair-air-5400-rs-r-argb-white','0840440406563'],['lian-li-sx1000p-white','4718466021144']];
  for(const [id,ean] of entries){const part=byId(id);assert.ok(part,id);assert.equal(part.ean,ean,id);}
});

test('lote 319: 2 altas con oferta directa afiliada y EAN',()=>{
  const byId=id=>realProducts.find(part=>part.id===id);
  const entries=[['gigabyte-z890-aorus-master-ai-top','4719331866006'],['arctic-xtender-black-mirror-glass','4895265000577']];
  for(const [id,ean] of entries){const part=byId(id);assert.ok(part,id);assert.equal(part.ean,ean,id);}
});

test('lote 320: 4 altas con oferta directa afiliada y EAN',()=>{
  const byId=id=>realProducts.find(part=>part.id===id);
  const entries=[['corsair-5000t-lx-rgb-white','0840440487746'],['coolermaster-v4-alpha-3dhp-black','4719512158838'],['coolermaster-hyper-612-apex-black','4719512154946'],['coolermaster-hyper-212-spectrum-v3','4719512132128']];
  for(const [id,ean] of entries){const part=byId(id);assert.ok(part,id);assert.equal(part.ean,ean,id);}
});

test('lote 321: 5 altas con oferta directa afiliada y EAN',()=>{const byId=id=>realProducts.find(part=>part.id===id);for(const [id,ean] of [['sparkle-a310-eco','4711342290368'],['sparkle-a310-omni-view','4711342290801'],['corsair-frame-4000d-lcd-rs-argb-white','0840440408031'],['corsair-air-5400-lx-r-rgb-white','0840440406587'],['coolermaster-mwe-bronze-650-v3-230v','4719512145227']]){const part=byId(id);assert.ok(part,id);assert.equal(part.ean,ean,id);}});

test('lote 322: 4 altas con oferta directa afiliada y EAN',()=>{const byId=id=>realProducts.find(part=>part.id===id);for(const [id,ean] of [["cooler-master-elite-481-wood-white", "4719512160824"], ["cooler-master-masterframe-360-panorama-black", "4719512163412"], ["cooler-master-masterframe-360-stage-lcd-black", "4719512163436"], ["cougar-atlas-750w-atx31", "4711649770198"]]){const part=byId(id);assert.ok(part,id);assert.equal(part.ean,ean,id);}});

test('lote 323: 1 alta con oferta directa afiliada y EAN',()=>{const part=realProducts.find(p=>p.id==='lian-li-sx1200p-black');assert.ok(part);assert.equal(part.ean,'4718466021229');});
test('lote 324: 4 altas con oferta directa afiliada y EAN',()=>{const entries=[['gigabyte-5080-windforce-oc-v2-sff','4719331357375'],['phanteks-glacier-one-420d30-x2-white','0886523003960'],['corsair-3200d-rs-white','0840440414650'],['gigabyte-gp-p650ss','4719331554095']];for(const [id,ean] of entries){const part=realProducts.find(p=>p.id===id);assert.ok(part,id);assert.equal(part.ean,ean,id);}});
