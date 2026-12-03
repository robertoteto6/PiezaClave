// Catálogo de modelos documentados. No es un feed de tiendas.
import cpuData from './real-cpu-data.js';
import gpuData from './real-gpu-data.js';
import platformData from './real-platform-data.js';
import enclosureData from './real-enclosure-data.js';
export const realCheckedOn='2026-12-03';
const part=(id,type,brand,model,reference,source,spec,summary,year)=>({id,type,brand,model,reference,source,spec,summary,...(year?{year}:{})});
const amd=(model,series)=>'https://www.amd.com/es/products/processors/desktops/ryzen/'+series+'-series/amd-ryzen-'+model+'.html';
const asus=model=>'https://www.asus.com/es/motherboards-components/graphics-cards/dual/'+model+'/techspec/';
const samsung=model=>'https://www.samsung.com/es/support/model/'+model+'/';
export const realProducts=[
  part('ryzen-7600','cpu','AMD','Ryzen 5 7600','100-100001015BOX',amd('5-7600','7000'),{socket:'AM5'},'6 núcleos · AM5 · TDP nominal de 65 W',2023),
  part('ryzen-9700x','cpu','AMD','Ryzen 7 9700X','100-100001404WOF',amd('7-9700x','9000'),{socket:'AM5'},'8 núcleos · AM5 · TDP nominal de 65 W en modo por defecto',2024),
  part('ryzen-5600','cpu','AMD','Ryzen 5 5600','100-100000927BOX','https://www.amd.com/es/support/downloads/drivers.html/processors/ryzen/ryzen-5000-series/amd-ryzen-5-5600.html',{socket:'AM4'},'6 núcleos · AM4 · TDP nominal de 65 W',2022),
  part('asus-5060-dual-oc','gpu','ASUS','Dual GeForce RTX 5060 8 GB OC','DUAL-RTX5060-O8G',asus('dual-rtx5060-o8g'),{length:228,psuMin:550,connector:'8-pin'},'8 GB GDDR7 · 228 mm · 1 × PCIe de 8 pines · ASUS recomienda 550 W'),
  part('asus-5070-dual-oc','gpu','ASUS','Dual GeForce RTX 5070 12 GB OC','DUAL-RTX5070-O12G',asus('dual-rtx5070-o12g'),{length:249,psuMin:750,connector:'16-pin'},'12 GB GDDR7 · 249 mm · 1 × 16 pines · ASUS recomienda 750 W'),
  part('msi-pro-b650m-a-wifi','board','MSI','PRO B650M-A WIFI','PRO B650M-A WIFI','https://es.msi.com/Motherboard/PRO-B650M-A-WIFI/Specification',{socket:'AM5',memory:'DDR5',form:'mATX',storage:['NVMe 2260','NVMe 2280']},'AM5 · micro-ATX · DDR5 · 2 ranuras M.2 PCIe 4.0 ×4 (2260/2280)'),
  part('msi-b550m-pro-vdh-wifi','board','MSI','B550M PRO-VDH WIFI','B550M PRO-VDH WIFI','https://www.msi.com/Motherboard/B550M-PRO-VDH-WIFI/Specification',{socket:'AM4',memory:'DDR4',form:'mATX',storage:['NVMe 2242','NVMe 2260','NVMe 2280']},'AM4 · micro-ATX · DDR4 · M.2 NVMe 2242/2260/2280'),
  part('kingston-fury-16-3200','ram','Kingston','FURY Beast 16 GB DDR4-3200','KF432C16BBK2/16','https://www.kingston.com/datasheets/KF432C16BBK2_16.pdf',{memory:'DDR4'},'2 × 8 GB · DDR4 · perfil XMP de 3200 MT/s CL16'),
  part('kingston-fury-32-6000','ram','Kingston','FURY Beast 32 GB DDR5-6000','KF560C36BBEK2-32','https://www.kingston.com/datasheets/KF560C36BBEK2-32.pdf',{memory:'DDR5'},'2 × 16 GB · DDR5 · perfil EXPO de 6000 MT/s CL36'),
  part('samsung-990-pro-1tb','ssd','Samsung','990 PRO 1 TB','MZ-V9P1T0BW',samsung('MZ-V9P1T0BW'),{storage:'NVMe 2280'},'1 TB · M.2 2280 · NVMe PCIe 4.0 · variante sin disipador',2022),
  part('samsung-990-pro-2tb','ssd','Samsung','990 PRO 2 TB','MZ-V9P2T0BW',samsung('MZ-V9P2T0BW'),{storage:'NVMe 2280'},'2 TB · M.2 2280 · NVMe PCIe 4.0 · variante sin disipador',2022),
  part('corsair-rm750e-2025','psu','Corsair','RM750e (2025)','CP-9020295-EU','https://www.corsair.com/eu/en/p/psu/cp-9020295-eu/rme-series-rm750e-fully-modular-low-noise-atx-power-supply-eu-cp-9020295-eu',{watts:750,form:'ATX',length:140,connectors:['8-pin','16-pin']},'750 W · ATX 3.1 · 140 mm de longitud · cable 12V-2x6 y PCIe 6+2',2025),
  part('corsair-rm650e-2025','psu','Corsair','RM650e (2025)','CP-9020302-EU','https://www.corsair.com/eu/en/p/psu/cp-9020302-eu/rme-series-rm650e-fully-modular-low-noise-atx-power-supply-eu-cp-9020302-eu',{watts:650,form:'ATX',length:140,connectors:['8-pin','16-pin']},'650 W · ATX 3.1 · 140 mm de longitud · cable 12V-2x6 y PCIe 6+2',2025),
  part('coolermaster-q300l','case','Cooler Master','MasterBox Q300L','MCB-Q300L-KANN-S00','https://www.coolermaster.com/es-global/products/masterbox-q300l.html',{forms:['mATX','Mini-ITX'],psuForm:'ATX',maxPsu:160,maxGpu:360,maxCooler:159},'Micro-ATX / Mini-ITX · GPU hasta 360 mm · disipador hasta 159 mm'),
  part('fractal-pop-air-solid','case','Fractal Design','Pop Air Black Solid','FD-C-POA1A-01','https://www.fractal-design.com/es/products/cases/pop-series/pop-air/pop-air-black-solid/',{forms:['ATX','mATX','Mini-ITX'],psuForm:'ATX',maxPsu:170,maxGpu:405,maxCooler:170},'ATX / micro-ATX / Mini-ITX · GPU hasta 405 mm con ventilador frontal · disipador hasta 170 mm'),
  part('noctua-nh-u12s-redux','cooler','Noctua','NH-U12S redux','NH-U12S redux','https://www.noctua.at/en/products/nh-u12s-redux/specifications',{sockets:['AM4','AM5'],height:158},'Anclaje AM4 y AM5 · 158 mm con ventilador',2021)
];
realProducts.push(...cpuData,...gpuData,...platformData,...enclosureData);
export const realStarter={cpu:'ryzen-7600',gpu:'asus-5070-dual-oc',board:'msi-pro-b650m-a-wifi',ram:'kingston-fury-32-6000',ssd:'samsung-990-pro-1tb',psu:'corsair-rm750e-2025',case:'fractal-pop-air-solid',cooler:'noctua-nh-u12s-redux'};
export const realPresets={
  am5:realStarter,
  am4:{...realStarter,cpu:'ryzen-5600',gpu:'asus-5060-dual-oc',board:'msi-b550m-pro-vdh-wifi',ram:'kingston-fury-16-3200',psu:'corsair-rm650e-2025',case:'coolermaster-q300l'}
};
const byId=new Map(realProducts.map(p=>[p.id,p]));
export const realBrands=[...new Set(realProducts.map(p=>p.brand))].sort((a,b)=>a.localeCompare(b,'es'));
export function normalizeRealSelection(value){
  return Object.fromEntries(Object.entries(realStarter).map(([type,fallback])=>{
    const id=value?.[type];const part=byId.get(id);return [type,part?.type===type&&!part.browseOnly?id:fallback];
  }));
}
export function realChecks(selection){
  const piece=type=>{const part=byId.get(selection[type]);return part?.type===type&&!part.browseOnly?part.spec:undefined;};
  const cpu=piece('cpu'), gpu=piece('gpu'), board=piece('board'), ram=piece('ram'), ssd=piece('ssd'), psu=piece('psu'), box=piece('case'), cooler=piece('cooler');
  const issues=[];
  if(cpu&&board&&cpu.socket!==board.socket)issues.push('El procesador y la placa usan zócalos distintos.');
  if(cpu&&board&&cpu.socket===board.socket&&cpu.platform&&board.platform&&cpu.platform!==board.platform)
    issues.push('El chipset de la placa no corresponde a la generación del procesador.');
  if(ram&&board&&ram.memory!==board.memory)issues.push('La memoria no coincide con la generación DDR de la placa.');
  if(ssd&&board&&!board.storage.includes(ssd.storage))issues.push('La placa no admite el formato o la interfaz de este SSD.');
  if(box&&board&&!box.forms.includes(board.form))issues.push('El formato de la placa no cabe en la caja.');
  if(box&&gpu&&gpu.length>box.maxGpu)issues.push('La gráfica supera la longitud admitida por la caja.');
  if(box&&psu&&(psu.form!==box.psuForm||psu.length>box.maxPsu))issues.push('El formato o la longitud de la fuente no encajan en la caja.');
  if(box&&cooler&&cooler.height>box.maxCooler)issues.push('El disipador supera la altura admitida por la caja.');
  if(cooler&&cpu&&!cooler.sockets.includes(cpu.socket))issues.push('El disipador no incluye anclaje para ese zócalo.');
  if(gpu&&psu&&psu.watts<gpu.psuMin)issues.push('La fuente queda por debajo de la recomendación de '+byId.get(selection.gpu).brand+' para esa gráfica.');
  if(gpu&&psu&&!psu.connectors.includes(gpu.connector))issues.push('La fuente no tiene el cable directo de alimentación que pide la gráfica.');
  return {issues,count:[cpu,gpu,board,ram,ssd,psu,box,cooler].filter(Boolean).length};
}
export function realShoppingList(selection){
  const safe=normalizeRealSelection(selection);
  const items=Object.values(safe).map(id=>byId.get(id));
  const {issues}=realChecks(safe);
  return [
    'PiezaClave · Lista de componentes reales',
    'Sin precios ni disponibilidad de tiendas.',
    '',
    ...items.flatMap(p=>['- '+p.brand+' '+p.model+' · '+p.reference,'  '+p.source]),
    '',
    ...(issues.length?['Incompatibilidades detectadas:',...issues.map(issue=>'- '+issue)]:['Sin conflictos en las comprobaciones básicas.']),
    'Verifica BIOS, QVL, holguras y refrigeración antes de comprar.',
    ''
  ].join('\n');
}
const normalize=value=>value.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase();
export const realPageSize=12;
export const realEras=Object.freeze({
  '2016-2019':[2016,2019],'2020-2022':[2020,2022],'2023-2026':[2023,2026]
});
const searchTextById=new Map(realProducts.map(p=>[p.id,normalize([p.brand,p.model,p.reference,p.summary,p.year].join(' '))]));
const orderByName=(a,b)=>(a.brand+' '+a.model).localeCompare(b.brand+' '+b.model,'es',{numeric:true});
export function filterRealParts(query,type='',{brand='',era='',selectableOnly=false,order=''}={}){
  const terms=normalize(query).trim().split(/\s+/).filter(Boolean);
  const bounds=Object.hasOwn(realEras,era)?realEras[era]:null;
  const matches=realProducts.filter(p=>
    (!type||p.type===type)&&(!brand||p.brand===brand)&&(!selectableOnly||!p.browseOnly)&&
    (era==='unknown'?!p.year:!bounds||(p.year>=bounds[0]&&p.year<=bounds[1]))&&
    terms.every(term=>searchTextById.get(p.id).includes(term)));
  if(order==='newest')return matches.sort((a,b)=>(b.year??0)-(a.year??0)||orderByName(a,b));
  if(order==='name')return matches.sort(orderByName);
  return matches;
}
