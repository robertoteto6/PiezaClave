// Núcleo del catálogo de modelos documentados con soporte de carga diferida.
import {normalizeBuildName,buildNameKey,savedBuildLimit,secondaryStorageSlot,slotLabels,slotPartType} from './builder-common.js?v=3.49';
export {secondaryStorageSlot};
export const realCheckedOn='2026-12-22';
const part=(id,type,brand,model,reference,source,spec,summary,year,extra={})=>({id,type,brand,model,reference,source,spec:{...spec,...(extra.cores?{cores:extra.cores}:{}),...(extra.threads?{threads:extra.threads}:{}),...(extra.tdpW?{tdpW:extra.tdpW}:{}),...(extra.boostGhz?{boostGhz:extra.boostGhz}:{}),...(extra.boostMhz?{boostMhz:extra.boostMhz}:{}),...(extra.efficiency?{efficiency:extra.efficiency}:{}),...(extra.atxVersion?{atxVersion:extra.atxVersion}:{}),...(extra.modular?{modular:extra.modular}:{})},summary,...(year?{year}:{}),...(extra.launchPrice?{launchPrice:extra.launchPrice}:{}),...(extra.ean?{ean:extra.ean}:{})});
const amd=(model,series)=>'https://www.amd.com/es/products/processors/desktops/ryzen/'+series+'-series/amd-ryzen-'+model+'.html';
const asus=model=>'https://www.asus.com/es/motherboards-components/graphics-cards/dual/'+model+'/techspec/';
const samsung=model=>'https://www.samsung.com/es/support/model/'+model+'/';
const desktopHdd=(brand,family,source,variants)=>variants.map(([reference,capacity,pack,ean])=>
  part(brand.toLowerCase()+'-'+reference.toLowerCase(),'ssd',brand,family+' '+capacity+' TB'+(pack?' '+pack:''),reference,source,
    {storage:'SATA 3.5',capacity:capacity+' TB'},'HDD de 3,5 pulgadas · SATA 6 Gb/s · '+capacity+' TB',undefined,ean?{ean}:{}));
const x300=desktopHdd('Toshiba','X300','https://www.toshiba-storage.com/products/toshiba-internal-hard-drives-x300/',[
  ['HDWR62AUZSVA',20,'Bulk'],['HDWR51JUZSVA',18,'Bulk'],['HDWR51GUZSVA',16,'Bulk'],
  ['HDWR51EEZSTA',14,'Retail'],['HDWR51EUZSVA',14,'Bulk'],['HDWR51CEZSTA',12,'Retail'],['HDWR51CUZSVA',12,'Bulk'],
  ['HDWR71AEZSTA',10,'Retail'],['HDWR71AUZSVA',10,'Bulk'],['HDWR780EZSTA',8,'Retail'],['HDWR780UZSVA',8,'Bulk'],
  ['HDWR760EZSTA',6,'Retail'],['HDWR760UZSVA',6,'Bulk'],['HDWR740EZSTA',4,'Retail'],['HDWR740UZSVA',4,'Bulk']
]);
const barracuda=[
  ...desktopHdd('Seagate','BarraCuda','https://www.seagate.com/www-content/datasheets/pdfs/3-5-barracudaDS1900-14-2007US-en_US.pdf',[
    ['ST8000DM004',8,undefined,'8719706003766'],['ST6000DM003',6,undefined,'8719706004626'],['ST4000DM004',4,undefined,'0763649094402'],['ST3000DM007',3,undefined,'8719706002806'],['ST2000DM005',2,undefined,'0763649094396']
  ]),
  ...desktopHdd('Seagate','BarraCuda','https://www.seagate.com/content/dam/seagate/es_es/content-fragments/products/datasheets/barracuda-3-5-hdd/barracuda-3-5-hdd-DS17-1-2501US-es_ES.pdf',[
    ['ST2000DM008',2,undefined,'0763649113653'],['ST1000DM014',1,undefined,'8719706028332']
  ]),
  ...desktopHdd('Seagate','BarraCuda','https://www.seagate.com/content/dam/seagate/migrated-assets/www-content/product-content/barracuda-fam/barracuda-new/en-us/docs/Seagate_BarraCuda_SATA_Product_Manual_210203200.pdf',[
    ['ST24000DM001',24,undefined,'8719706439480'],['ST20000DM001',20,undefined,'8719706439411'],['ST16000DM001',16,undefined,'8719706439428']
  ])
];
export const realProducts=[
  part('ryzen-7600','cpu','AMD','Ryzen 5 7600','100-100001015BOX',amd('5-7600','7000'),{socket:'AM5'},'6 núcleos · AM5 · TDP nominal de 65 W',2023,{cores:6,threads:12,tdpW:65,boostGhz:5.1,launchPrice:{amountCents:22900,currency:'USD',source:'https://www.amd.com/en/newsroom/press-releases/2023-1-4-amd-extends-its-leadership-with-the-introduction-o.html',year:2023},ean:'0730143314572'}),
  part('ryzen-9700x','cpu','AMD','Ryzen 7 9700X','100-100001404WOF',amd('7-9700x','9000'),{socket:'AM5'},'8 núcleos · AM5 · TDP nominal de 65 W en modo por defecto',2024,{cores:8,threads:16,tdpW:65,boostGhz:5.5,launchPrice:{amountCents:35900,currency:'USD',source:'https://www.guru3d.com/story/amd-ryzen-9000-series-processors-pricing-now-official/',year:2024},ean:'0730143315593'}),
  part('ryzen-5600','cpu','AMD','Ryzen 5 5600','100-100000927BOX','https://www.amd.com/es/support/downloads/drivers.html/processors/ryzen/ryzen-5000-series/amd-ryzen-5-5600.html',{socket:'AM4'},'6 núcleos · AM4 · TDP nominal de 65 W',2022,{cores:6,threads:12,tdpW:65,boostGhz:4.4,launchPrice:{amountCents:19900,currency:'USD',source:'https://www.amd.com/en/newsroom/press-releases/2022-3-15-amd-launches-the-ultimate-gaming-processor-brings.html',year:2022},ean:'0730143314190'}),
  part('asus-5060-dual-oc','gpu','ASUS','Dual GeForce RTX 5060 8 GB OC','DUAL-RTX5060-O8G',asus('dual-rtx5060-o8g'),{length:228,height:123,thickness:50,psuMin:550,connector:'8-pin',tdpW:145,boostMhz:2550},'8 GB GDDR7 · 228 mm · 1 × PCIe de 8 pines · ASUS recomienda 550 W',2025,{ean:'4711636057899'}),
  part('asus-5070-dual-oc','gpu','ASUS','Dual GeForce RTX 5070 12 GB OC','DUAL-RTX5070-O12G',asus('dual-rtx5070-o12g'),{length:249,height:126,thickness:50.6,psuMin:750,connector:'16-pin',tdpW:250,boostMhz:2542},'12 GB GDDR7 · 249 mm · 1 × 16 pines · ASUS recomienda 750 W',undefined,{ean:'4711636046213'}),
  part('msi-pro-b650m-a-wifi','board','MSI','PRO B650M-A WIFI','PRO B650M-A WIFI','https://es.msi.com/Motherboard/PRO-B650M-A-WIFI/Specification',{socket:'AM5',memory:'DDR5',form:'mATX',storage:['NVMe 2260','NVMe 2280'],sataPorts:4,sataM2Sizes:[],dimmSlots:4,wifi:'Wi-Fi 6E',nvmeSlots:2},'AM5 · micro-ATX · DDR5 · 2 ranuras M.2 PCIe 4.0 ×4 (2260/2280)',2022,{ean:'0824142301043'}),
  part('msi-b550m-pro-vdh-wifi','board','MSI','B550M PRO-VDH WIFI','B550M PRO-VDH WIFI','https://www.msi.com/Motherboard/B550M-PRO-VDH-WIFI/Specification',{socket:'AM4',memory:'DDR4',form:'mATX',storage:['NVMe 2242','NVMe 2260','NVMe 2280'],sataPorts:4,sataM2Sizes:[2242,2260,2280],dimmSlots:4,wifi:'Wi-Fi 5',nvmeSlots:2},'AM4 · micro-ATX · DDR4 · M.2 NVMe 2242/2260/2280',2020,{ean:'4719072733698'}),
  part('kingston-fury-16-3200','ram','Kingston','FURY Beast 16 GB DDR4-3200','KF432C16BBK2/16','https://www.kingston.com/datasheets/KF432C16BBK2_16.pdf',{memory:'DDR4',capacityGb:16,moduleCount:2,testedMt:3200,cas:16,heightMm:34,profiles:["XMP 2.0"]},'2 × 8 GB · DDR4 · perfil de 3200 MT/s CL16 · XMP 2.0 · 34 mm',undefined,{ean:'0740617319903'}),
  part('kingston-fury-32-6000','ram','Kingston','FURY Beast 32 GB DDR5-6000','KF560C36BBEK2-32','https://www.kingston.com/datasheets/KF560C36BBEK2-32.pdf',{memory:'DDR5',capacityGb:32,moduleCount:2,testedMt:6000,cas:36,heightMm:34.9,profiles:["EXPO","XMP 3.0"]},'2 × 16 GB · DDR5 · perfil de 6000 MT/s CL36 · EXPO y XMP 3.0 · 34,9 mm',undefined,{ean:'0740617330755'}),
  part('samsung-990-pro-1tb','ssd','Samsung','990 PRO 1 TB','MZ-V9P1T0BW',samsung('MZ-V9P1T0BW'),{storage:'NVMe 2280',capacity:'1 TB'},'1 TB · M.2 2280 · NVMe PCIe 4.0 · variante sin disipador',2022,{launchPrice:{amountCents:16999,currency:'USD',source:'https://news.samsung.com/us/samsung-990-pro-series-ssds-pre-order-november-1st/',year:2022},ean:'8806094215021'}),
  part('samsung-990-pro-2tb','ssd','Samsung','990 PRO 2 TB','MZ-V9P2T0BW',samsung('MZ-V9P2T0BW'),{storage:'NVMe 2280',capacity:'2 TB'},'2 TB · M.2 2280 · NVMe PCIe 4.0 · variante sin disipador',2022,{launchPrice:{amountCents:28999,currency:'USD',source:'https://news.samsung.com/us/samsung-990-pro-series-ssds-pre-order-november-1st/',year:2022},ean:'8806094215038'}),
  part('corsair-rm750e-2025','psu','Corsair','RM750e (2025)','CP-9020295-EU','https://www.corsair.com/eu/en/p/psu/cp-9020295-eu/rme-series-rm750e-fully-modular-low-noise-atx-power-supply-eu-cp-9020295-eu',{watts:750,form:'ATX',length:140,connectors:['8-pin','16-pin'],pcie8Count:2,pcie8Terminals:3,sataPower:true,has6Plus2:true},'750 W · ATX 3.1 · 140 mm · 12V-2x6 y 3 conectores 6+2 en 2 cables · 6× SATA',2025,{efficiency:'80 PLUS Gold',atxVersion:'3.1',modular:'modular',ean:'0840006691082'}),
  part('corsair-rm650e-2025','psu','Corsair','RM650e (2025)','CP-9020302-EU','https://www.corsair.com/eu/en/p/psu/cp-9020302-eu/rme-series-rm650e-fully-modular-low-noise-atx-power-supply-eu-cp-9020302-eu',{watts:650,form:'ATX',length:140,connectors:['8-pin','16-pin'],pcie8Count:2,pcie8Terminals:3,sataPower:true,has6Plus2:true},'650 W · ATX 3.1 · 140 mm · 12V-2x6 y 3 conectores 6+2 en 2 cables · 6× SATA',2025,{efficiency:'80 PLUS Gold',atxVersion:'3.1',modular:'modular',ean:'0840440485735'}),
  part('coolermaster-q300l','case','Cooler Master','MasterBox Q300L','MCB-Q300L-KANN-S00','https://www.coolermaster.com/es-global/products/masterbox-q300l.html',{forms:['mATX','Mini-ITX'],psuForm:'ATX',maxPsu:160,maxGpu:360,maxCooler:159,driveBays35:1,driveBays25:2,radiatorMounts:{front:[120,240],rear:[120]} },'Micro-ATX / Mini-ITX · GPU hasta 360 mm · refrigeración hasta 159 mm',2018,{ean:'4719512065488'}),
  part('fractal-pop-air-solid','case','Fractal Design','Pop Air Black Solid','FD-C-POA1A-01','https://www.fractal-design.com/es/products/cases/pop-series/pop-air/pop-air-black-solid/',{forms:['ATX','mATX','Mini-ITX'],psuForm:'ATX',maxPsu:170,maxGpu:405,maxCooler:170,driveBays35:2,driveBays25:2,radiatorMounts:{front:[120,240,280],top:[120,240],rear:[120]} },'ATX / micro-ATX / Mini-ITX · GPU hasta 405 mm con ventilador frontal · refrigeración hasta 170 mm',2022,{ean:'7340172703075'}),
  part('noctua-nh-u12s-redux','cooler','Noctua','NH-U12S redux','NH-U12S redux','https://www.noctua.at/en/products/nh-u12s-redux/specifications',{sockets:['AM4','AM5','LGA1150','LGA1151','LGA1155','LGA1156','LGA1200','LGA1700','LGA1851'],height:158},'158 mm · torre con ventilador NF-P12 redux-1700 PWM de 120 mm · AM4/AM5 y LGA1851/LGA1700/LGA1200/LGA115x',2021,{ean:'9010018000207'}),
  part('msi-mpg-b650i-edge-wifi','board','MSI','MPG B650I EDGE WIFI','MPG B650I EDGE WIFI','https://www.msi.com/Motherboard/MPG-B650I-EDGE-WIFI/Specification',{socket:'AM5',memory:'DDR5',form:'Mini-ITX',storage:['NVMe 2260','NVMe 2280'],sataPorts:4,sataM2Sizes:[],dimmSlots:2,wifi:'Wi-Fi 6E',nvmeSlots:2},'AM5 · DDR5 · Mini-ITX · M.2 NVMe 2260/2280 · 4 puertos SATA',2022,{ean:'4711377010146'}),
  part('noctua-nh-u9s-chromax-black','cooler','Noctua','NH-U9S chromax.black','NH-U9S chromax.black','https://www.noctua.at/en/products/nh-u9s-chromax-black/specifications',{sockets:['AM4','AM5','LGA1150','LGA1151','LGA1155','LGA1156','LGA1200','LGA1700','LGA1851','LGA1954'],height:125},'125 mm con ventilador · torre compacta con ventilador de 92 mm',2020,{ean:'9010018000252'}),
  part('coolermaster-nr200-black','case','Cooler Master','MasterBox NR200 negra','MCB-NR200-KNNN-S00','https://www.coolermaster.com/es-global/products/masterbox-nr200.html',{forms:['Mini-ITX'],psuForms:['SFX','SFX-L'],maxPsu:130,maxGpu:330,maxGpuHeight:156,maxGpuThickness:60,gpuConnectorIncluded:true,maxCooler:155,driveBays35:1,driveBays25:2,radiatorMounts:{side:[120,140,240,280],bottom:[120,240]}},'Mini-ITX · SFX/SFX-L hasta 130 mm · GPU hasta 330 × 156 × 60 mm (conector incluido en largo y alto) · refrigeración hasta 155 mm con GPU horizontal; 76 mm en vertical.',2020,{ean:'4719512106747'}),
  part('corsair-sf750-atx31','psu','Corsair','SF750 Platinum SFX (ATX 3.1)','CP-9020284-EU','https://www.corsair.com/eu/en/p/psu/cp-9020284-eu/sf-series-sf750-fully-modular-80-plus-platinum-sfx-power-supply-eu-cp-9020284-eu',{watts:750,form:'SFX',length:100,connectors:['8-pin','16-pin'],pcie8Count:2,sataPower:true,has6Plus2:true,efficiency:'80 PLUS Platinum',atxVersion:'3.1',modular:'modular',pcie8Terminals:2},'750 W · profundidad de 100 mm · 12V-2x6 y 2 cables PCIe 6+2 independientes',2024,{ean:'0840006676300'}),
  part('msi-pro-b850m-p-wifi','board','MSI','PRO B850M-P WIFI','PRO B850M-P WIFI','https://www.msi.com/Motherboard/PRO-B850M-P-WIFI/Specification',{socket:'AM5',memory:'DDR5',form:'mATX',storage:['NVMe 2260','NVMe 2280'],sataPorts:4,sataM2Sizes:[],dimmSlots:4,wifi:'Wi-Fi 7',nvmeSlots:3,frontUsbC:10,maxRamGb:256},'AM5 · DDR5 · mATX · M.2 NVMe 2260/2280 · 4 puertos SATA',2025,{ean:'4711377350181'}),
  part('corsair-vengeance-grey-32-6000-cl38','ram','Corsair','VENGEANCE Grey 32 GB DDR5-6000 CL38','CMK32GX5M2D6000Z38','https://www.corsair.com/es/es/p/memory/cmk32gx5m2d6000z38/vengeance-32gb-2-x-16gb-ddr5-dram-up-to-6000mt-s-cl38-amd-expo-intel-xmp-memory-kit-gray-cmk32gx5m2d6000z38',{memory:'DDR5',capacityGb:32,moduleCount:2,testedMt:6000,cas:38,heightMm:35,profiles:['EXPO','XMP 3.0']},'2 × 16 GB · DDR5 · perfil de 6000 MT/s CL38 · EXPO y XMP 3.0 · 35 mm',undefined,{ean:'0840440438649'}),
  part('bequiet-pure-base-501-dx-black','case','be quiet!','Pure Base 501 DX negra','BGW76','https://www.bequiet.com/en-eu/products/pure-base-501-dx-black',{forms:['ATX','mATX','Mini-ITX'],psuForm:'ATX',maxGpu:368,maxCooler:178,maxPsu:200,maxPsuWithBottomFan:180,driveBays25:5,driveBays35:2,radiatorMounts:{front:[120,140,240,280,360],top:[120,240],rear:[120,140]}},'GPU hasta 368 mm · disipador hasta 178 mm · fuente hasta 200 mm sin ventilador inferior (180 mm con él)',2025,{launchPrice:{amountCents:12490,currency:'EUR',source:'https://www.bequiet.com/en-eu/products/pure-base-501-dx-black',year:2025},ean:'4260052192832'}),
  part('bequiet-pure-rock-3-black','cooler','be quiet!','Pure Rock 3 Black','BK039','https://www.bequiet.com/en-eur/products/pure-rock-3-black',{sockets:['AM4','AM5','LGA1150','LGA1151','LGA1155','LGA1200','LGA1700','LGA1851'],height:154},'154 mm de altura · torre con un ventilador de 120 mm',2025,{launchPrice:{amountCents:3490,currency:'EUR',source:'https://www.bequiet.com/en-eur/products/pure-rock-3-black',year:2025},ean:'4260052192481'})
];
export const realStarter={cpu:'ryzen-7600',gpu:'asus-5070-dual-oc',board:'msi-pro-b650m-a-wifi',ram:'kingston-fury-32-6000',ssd:'samsung-990-pro-1tb',psu:'corsair-rm750e-2025',case:'fractal-pop-air-solid',cooler:'noctua-nh-u12s-redux'};
export const realPresets={
  // El ejemplo de la portada: piezas parecidas a realStarter, elegidas por tener oferta en tienda.
  am5:{...realStarter,board:'msi-pro-b850m-p-wifi',ram:'corsair-vengeance-grey-32-6000-cl38',case:'bequiet-pure-base-501-dx-black',cooler:'bequiet-pure-rock-3-black'},
  am4:{...realStarter,cpu:'ryzen-5600',gpu:'asus-5060-dual-oc',board:'msi-b550m-pro-vdh-wifi',ram:'kingston-fury-16-3200',psu:'corsair-rm650e-2025',case:'coolermaster-q300l'},
  '4k':{...realStarter,cpu:'ryzen-9700x',gpu:'msi-5080-gaming-trio-oc',board:'msi-mag-x870-tomahawk-wifi',ssd:'samsung-990-pro-2tb',psu:'corsair-rm850e-2025',case:'fractal-north-xl-black-tg',cooler:'bequiet-dark-rock-pro-5'},
  sff:{...realStarter,board:'msi-mpg-b650i-edge-wifi',psu:'corsair-sf750-atx31',case:'coolermaster-nr200-black',cooler:'noctua-nh-u9s-chromax-black'}
};
// Valores de las fichas oficiales de cada bloque. Los bloques diferidos
// registran sus propios metadatos al cargarse; aquí quedan los de las piezas base.
const connectionSpecs={
  'msi-mpg-b650i-edge-wifi':{frontUsbC:10,maxRamGb:128},
  'msi-pro-b650m-a-wifi':{frontUsbC:10,maxRamGb:256},
  'msi-b550m-pro-vdh-wifi':{frontUsbC:5,maxRamGb:128},
};
const sharedSlots={};
function applyConnectionSpecs(part){
  const extra=connectionSpecs[part.id], slots=sharedSlots[part.id];
  if(extra||slots)part.spec={...part.spec,...extra,...slots};
}
for(const part of realProducts)applyConnectionSpecs(part);
export function registerConnectionSpecs(specs,slots){
  if(specs)Object.assign(connectionSpecs,specs);
  if(slots)Object.assign(sharedSlots,slots);
  for(const part of realProducts)applyConnectionSpecs(part);
}
const byId=new Map(realProducts.map(p=>[p.id,p]));
export const realById=byId;
export const realBrands=[];
function syncBrands(){
  const sorted=[...new Set(realProducts.map(p=>p.brand))].sort((a,b)=>a.localeCompare(b,'es'));
  realBrands.splice(0,realBrands.length,...sorted);
}
syncBrands();
const biosEvidence=Object.create(null);
const normalize=value=>value.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase();
const compact=value=>normalize(value).replace(/[^\p{L}\p{N}]+/gu,'');
const indexEntry=p=>({
  ref:compact(p.reference),model:compact(p.model),label:compact(p.brand+' '+p.model),
  text:normalize([p.brand,p.model,p.reference,p.summary,p.year].join(' '))
});
const searchIndex=new Map(realProducts.map(p=>[p.id,indexEntry(p)]));

export const typeToCatalogChunk=Object.freeze({
  cpu:'cpu',gpu:'gpu',board:'board',ram:'ram',ssd:'ssd',psu:'psu',case:'case',cooler:'cooler'
});
export const catalogChunks=Object.freeze(['cpu','gpu','board','ram','ssd','psu','case','cooler']);
const loadedChunks=new Set();
const pendingChunks=new Map();
let loadedImages=null;

export function registerCatalogParts(items){
  if(!Array.isArray(items)||!items.length)return;
  chunkGroups.set('extra',[...(chunkGroups.get('extra')??[]),...items]);
  let added=false;
  for(const item of items){
    if(!item||byId.has(item.id))continue;
    applyConnectionSpecs(item);
    if(loadedImages?.[item.id])item.image=loadedImages[item.id];
    realProducts.push(item);
    byId.set(item.id,item);
    searchIndex.set(item.id,indexEntry(item));
    added=true;
  }
  if(added){syncBrands();rebuildCatalogOrder();}
}
// Orden canónico estable: base, cpu, gpu, placa, RAM, SSD, fuente, caja, refrigeración y HDD al final,
// sin depender del orden en que lleguen los bloques diferidos.
const baseProducts=[...realProducts];
const chunkGroups=new Map();
const chunkOrder=['cpu','gpu','board','ram','ssd','psu','case','cooler','hdd'];
function rebuildCatalogOrder(){
  const seen=new Set(),ordered=[];
  const add=item=>{if(item&&!seen.has(item.id)){seen.add(item.id);ordered.push(item);}};
  baseProducts.forEach(add);
  for(const key of chunkOrder)(chunkGroups.get(key)??[]).forEach(add);
  for(const [key,items] of chunkGroups)if(!chunkOrder.includes(key))items.forEach(add);
  realProducts.splice(0,realProducts.length,...ordered);
}
export function registerCatalogChunk(key,items,evidence,specs={}){
  if(specs.connectionSpecs||specs.sharedSlots)registerConnectionSpecs(specs.connectionSpecs,specs.sharedSlots);
  if(Array.isArray(items))chunkGroups.set(key,items);
  registerCatalogParts(items);
  rebuildCatalogOrder();
  if(evidence&&typeof evidence==='object')Object.assign(biosEvidence,evidence);
  loadedChunks.add(key);
}
registerCatalogChunk('hdd',[...x300,...barracuda]);
const imageChunkKey=type=>'images:'+type;
export function registerCatalogImages(images,type){
  if(!images||typeof images!=='object')return;
  if(!loadedImages)loadedImages={};
  Object.assign(loadedImages,images);
  for(const product of realProducts){
    const image=images[product.id];
    if(image)product.image=image;
  }
  if(type)loadedChunks.add(imageChunkKey(type));
  else for(const key of catalogChunks)loadedChunks.add(imageChunkKey(key));
}
const chunkLoaders={
  cpu:()=>import('./real-cpu-data.js?v=3.49').then(m=>registerCatalogChunk('cpu',m.default)),
  gpu:()=>import('./real-gpu-data.js?v=3.49').then(m=>registerCatalogChunk('gpu',m.default)),
  board:()=>import('./real-board-data.js?v=3.49').then(m=>registerCatalogChunk('board',m.default,m.boardCpuEvidence,{connectionSpecs:m.connectionSpecs,sharedSlots:m.sharedSlots})),
  ram:()=>import('./real-ram-data.js?v=3.49').then(m=>registerCatalogChunk('ram',m.default)),
  ssd:()=>import('./real-ssd-data.js?v=3.49').then(m=>registerCatalogChunk('ssd',m.default)),
  psu:()=>import('./real-psu-data.js?v=3.49').then(m=>registerCatalogChunk('psu',m.default)),
  case:()=>import('./real-case-data.js?v=3.49').then(m=>registerCatalogChunk('case',m.default,undefined,{connectionSpecs:m.connectionSpecs})),
  cooler:()=>import('./real-cooler-data.js?v=3.49').then(m=>registerCatalogChunk('cooler',m.default)),
  'images:cpu':()=>import('./real-image-cpu-data.js?v=3.49').then(m=>registerCatalogImages(m.realImages,'cpu')),
  'images:gpu':()=>import('./real-image-gpu-data.js?v=3.49').then(m=>registerCatalogImages(m.realImages,'gpu')),
  'images:board':()=>import('./real-image-board-data.js?v=3.49').then(m=>registerCatalogImages(m.realImages,'board')),
  'images:ram':()=>import('./real-image-ram-data.js?v=3.49').then(m=>registerCatalogImages(m.realImages,'ram')),
  'images:ssd':()=>import('./real-image-ssd-data.js?v=3.49').then(m=>registerCatalogImages(m.realImages,'ssd')),
  'images:psu':()=>import('./real-image-psu-data.js?v=3.49').then(m=>registerCatalogImages(m.realImages,'psu')),
  'images:case':()=>import('./real-image-case-data.js?v=3.49').then(m=>registerCatalogImages(m.realImages,'case')),
  'images:cooler':()=>import('./real-image-cooler-data.js?v=3.49').then(m=>registerCatalogImages(m.realImages,'cooler'))
};
export const isChunkLoaded=key=>loadedChunks.has(key);
export const isFullCatalogLoaded=()=>catalogChunks.every(key=>loadedChunks.has(key));
export const isImagesLoaded=type=>type?loadedChunks.has(imageChunkKey(type)):Object.keys(typeToCatalogChunk).every(key=>loadedChunks.has(imageChunkKey(key)));
export const isTypeLoaded=type=>type?loadedChunks.has(typeToCatalogChunk[type]):isFullCatalogLoaded();
export function loadCatalogChunk(key){
  if(!Object.hasOwn(chunkLoaders,key))return Promise.reject(new Error('Unknown catalog chunk: '+key));
  if(loadedChunks.has(key))return Promise.resolve();
  if(pendingChunks.has(key))return pendingChunks.get(key);
  const promise=chunkLoaders[key]().finally(()=>pendingChunks.delete(key));
  pendingChunks.set(key,promise);
  return promise;
}
export function loadCatalogForType(type,{withImages=true}={}){
  const types=type&&Object.hasOwn(typeToCatalogChunk,type)?[type]:Object.keys(typeToCatalogChunk);
  const keys=[
    ...types.map(t=>typeToCatalogChunk[t]),
    ...(withImages?types.map(imageChunkKey):[])
  ];
  return Promise.all(keys.map(loadCatalogChunk));
}
export function loadFullCatalog({withImages=true}={}){
  return loadCatalogForType('',{withImages});
}

// Marca explícita para las categorías sin elegir. Los campos ausentes siguen siendo inválidos.
export const emptySlot='-';
const realBuildTypes=Object.keys(realStarter);
// Huecos posibles: las ocho categorías y la unidad secundaria opcional. Sin
// segunda unidad, la selección no lleva esa clave (no se marca con emptySlot).
export const realBuildSlots=[...realBuildTypes,secondaryStorageSlot];
const selectablePart=(id,slot)=>{
  const part=byId.get(id);
  return part?.type===slotPartType(slot)&&!part.browseOnly?part:undefined;
};
export const hasSecondaryStorage=selection=>Boolean(selectablePart(selection?.[secondaryStorageSlot],secondaryStorageSlot));
// Huecos que se muestran o comparan: la unidad secundaria solo si alguna selección la usa.
export const realSlotsFor=(...selections)=>selections.some(hasSecondaryStorage)?realBuildSlots:realBuildTypes;
export function normalizeRealSelection(value){
  const selection=Object.fromEntries(Object.entries(realStarter).map(([type,fallback])=>{
    const id=value?.[type];return [type,id===emptySlot||selectablePart(id,type)?id:fallback];
  }));
  if(hasSecondaryStorage(value))selection[secondaryStorageSlot]=value[secondaryStorageSlot];
  return selection;
}
export function gpuPowerEvidence(connector,psu){
  if(connector==='none')return 'ok';
  if(!Array.isArray(psu?.connectors))return 'unknown';
  const has8=psu.connectors.includes('8-pin')||psu.connectors.includes('6+2-pin');
  const has6=psu.connectors.includes('6-pin')||psu.connectors.includes('6+2-pin')||psu.has6Plus2===true;
  const count=psu.pcie8Count, terminals=psu.pcie8Terminals;
  if(connector==='16-pin')return psu.connectors.includes('16-pin')?'ok':'mismatch';
  if(connector==='8-pin')return has8?'ok':'mismatch';
  if(connector==='6-pin')return has6?'ok':has8?'unknown':'mismatch';
  const need=connector==='8+6-pin'?2:connector==='2x8-pin'?2:connector==='3x8-pin'?3:null;
  if(need===null)return 'unknown';
  if(!has8)return 'mismatch';
  if(connector==='8+6-pin'){
    const separate6=psu.connectors.includes('6-pin');
    if(separate6)return 'ok';
    if((Number.isInteger(count)&&count<need)||(Number.isInteger(terminals)&&terminals<need))return 'mismatch';
    return has6&&Number.isInteger(count)?'ok':'unknown';
  }
  if(Number.isInteger(count))return count>=need?'ok':'mismatch';
  return Number.isInteger(terminals)&&terminals<need?'mismatch':'unknown';
}
const selectedSpec=(selection,slot)=>selectablePart(selection?.[slot],slot)?.spec;
export function realBiosEvidence(selection){
  const cpu=selectedSpec(selection,'cpu'), board=selectedSpec(selection,'board');
  if(!cpu||!board||cpu.socket!==board.socket||!Object.hasOwn(biosEvidence,selection.board))return null;
  const item=biosEvidence[selection.board];
  const version=Object.hasOwn(item.versions,selection.cpu)?item.versions[selection.cpu]:null;
  const source=(version&&item.cpuSources?.[selection.cpu])||item.source;
  return {version,source,brand:byId.get(selection.board).brand};
}
const radiatorPositionLabels={front:'frontal',top:'superior',rear:'trasera',side:'lateral',bottom:'inferior'};
function nominalRadiatorStack(cooler){
  if(!Number.isFinite(cooler?.radiatorThickness)||!Number.isFinite(cooler?.radiatorFanThickness))return undefined;
  return Number((cooler.radiatorThickness+cooler.radiatorFanThickness).toFixed(2));
}
function radiatorFit(cooler,box){
  if(!cooler?.radiatorClass||!box)return null;
  const size=cooler.radiatorClass, mounts=box.radiatorMounts;
  if(!mounts)return {size,status:'unknown',positions:[]};
  const candidates=Object.entries(radiatorPositionLabels).filter(([key])=>mounts[key]?.includes(size));
  if(!candidates.length)return {size,status:'unlisted',positions:[]};
  const failures=[], positions=[], fitNotes=[];
  const stackFromPlan=Number.isFinite(cooler.radiatorStack);
  const stack=stackFromPlan?cooler.radiatorStack:nominalRadiatorStack(cooler);
  for(const [key,label] of candidates){
    const baseLimit=box.radiatorLimits?.[key], sizeLimit=box.radiatorSizeLimits?.[key]?.[size];
    const limit=baseLimit&&sizeLimit?{...baseLimit,...sizeLimit}:sizeLimit??baseLimit;
    const conflicts=[], remaining=[], verified=[];
    if(limit){
      const maxStack=limit.stackAboveLength!==undefined&&Number.isFinite(cooler.radiatorLength)&&cooler.radiatorLength<=limit.stackAboveLength?undefined:limit.maxStack;
      for(const [actual,maximum,name] of [[cooler.radiatorLength,limit.maxLength,'longitud'],[cooler.radiatorWidth,limit.maxWidth,'anchura'],[cooler.radiatorThickness,limit.maxRadiatorThickness,'grosor del radiador sin ventiladores'],[cooler.radiatorFanThickness,limit.maxFanThickness,'grosor del ventilador'],[stack,maxStack,'grosor con ventiladores']]){
        if(!Number.isFinite(maximum))continue;
        if(!Number.isFinite(actual))remaining.push(name);
        else if(actual>maximum)conflicts.push(name+': '+formatRealMm(actual)+' frente a '+formatRealMm(maximum)+' de límite'+(name==='grosor con ventiladores'&&!stackFromPlan?' incluso antes de contar herrajes':''));
        else if(name==='grosor con ventiladores'){
          const margin=formatRealMm(maximum-actual);
          verified.push(stackFromPlan?margin+' de margen nominal de grosor con ventiladores':
            margin+' de margen calculado sumando radiador y ventilador; revisa tornillos y salientes');
        }
      }
    }
    if(conflicts.length){failures.push(label+' ('+conflicts.join('; ')+')');continue;}
    positions.push(label);
    if(box.radiatorPositionNotes?.[key])verified.push(box.radiatorPositionNotes[key]);
    if(box.radiatorSizeNotes?.[key]?.[size])verified.push(box.radiatorSizeNotes[key][size]);
    if(verified.length||remaining.length)fitNotes.push(label+': '+[...verified,...(remaining.length?['sin documentar '+remaining.join(', ')]:[])].join('; '));
  }
  return {size,status:positions.length?'positions':'dimensions',positions,failures,fitNotes};
}
const casePsuForms=box=>box?.psuForms??(box?.psuForm?[box.psuForm]:[]);
export function realPsuCaseLimits(selection){
  const box=selectedSpec(selection,'case');
  const positive=value=>Number.isFinite(value)&&value>0?value:null;
  return {forms:casePsuForms(box),length:positive(box?.maxPsu),withBottomFan:positive(box?.maxPsuWithBottomFan)};
}
const clearanceFields=[
  ['gpu','length','maxGpu'],
  ['psu','length','maxPsu'],
  ['cooler','height','maxCooler']
];
const millimeters=value=>Number.isFinite(value)&&value>=0?value:null;
export function realClearances(selection,{bottomFan=false,gpuDimensions=false}={}){
  const box=selectedSpec(selection,'case');
  const gpuFields=gpuDimensions?[
    ['gpu','height','maxGpuHeight'],
    ['gpu','thickness','maxGpuThickness']
  ].filter(([, ,limit])=>millimeters(box?.[limit])!==null):[];
  const fields=[clearanceFields[0],...gpuFields,...clearanceFields.slice(1)];
  return fields.map(([type,sizeKey,limitKey])=>{
    const spec=selectedSpec(selection,type);
    if(type==='cooler'&&spec?.radiatorClass)return {type,sizeMm:null,limitMm:null,marginMm:null,status:'radiador'};
    const sizeMm=millimeters(spec?.[sizeKey]);
    const limitMm=millimeters(box?.[bottomFan&&type==='psu'?'maxPsuWithBottomFan':limitKey]);
    const formats=casePsuForms(box);
    const status=type==='psu'&&spec?.form&&formats.length&&!formats.includes(spec.form)?'formato':
      sizeMm===null||limitMm===null?'no-documentado':'medido';
    const marginMm=status==='medido'?Number((limitMm-sizeMm).toFixed(2)):null;
    return {type,sizeMm,limitMm,marginMm,status,...(type==='gpu'&&sizeKey!=='length'?{dimension:sizeKey}:{})};
  });
}
const clearanceNumber=new Intl.NumberFormat('es-ES',{maximumFractionDigits:2});
export const formatRealMm=value=>clearanceNumber.format(value)+' mm';
export function realClearanceLabel(row){
  if(row.status==='formato')return 'Formato de fuente no admitido';
  if(row.status==='radiador')return 'Para AIO, consulta las posiciones de radiador en las comprobaciones.';
  if(row.marginMm===null)return 'Medidas no documentadas';
  if(row.marginMm===0)return 'Sin margen nominal';
  return row.marginMm<0?'Supera el límite en '+formatRealMm(-row.marginMm):formatRealMm(row.marginMm)+' de margen nominal';
}
export function realChecks(selection,{includeIssueDetails=false,includeWarningDetails=false}={}){
  const piece=type=>selectedSpec(selection,type);
  const cpu=piece('cpu'), gpu=piece('gpu'), board=piece('board'), ram=piece('ram'), ssd=piece('ssd'), psu=piece('psu'), box=piece('case'), cooler=piece('cooler');
  const ssd2=piece(secondaryStorageSlot);
  const issues=[], warnings=[], issueDetails=includeIssueDetails?[]:null;
  const warningDetails=includeWarningDetails?[]:null;
  function addWarning(types,message,details){
    // Dos unidades pueden pedir la misma comprobación genérica: se muestra una vez.
    if(warnings.includes(message))return;
    warnings.push(message);
    if(warningDetails)warningDetails.push({message,types:types.filter(type=>piece(type)),...details});
  }
  function addIssue(types,message,clearance){
    issues.push(message);
    if(issueDetails)issueDetails.push({message,types:types.filter(type=>piece(type)),...(clearance?{clearance}:{})});
  }
  if(cpu&&board&&cpu.socket!==board.socket)addIssue(["cpu","board"],'El procesador y la placa usan sockets distintos.');
  if(cpu&&board&&cpu.socket===board.socket&&cpu.platform&&board.platform&&board.platform!=='intel-10-only'&&cpu.platform!==board.platform)
    addIssue(["cpu","board"],'El chipset de la placa no corresponde a la generación del procesador.');
  if(cpu&&board&&cpu.socket===board.socket&&board.platform==='intel-10-only'){
    if(cpu.generation>10)addIssue(["cpu","board"],'La placa solo admite procesadores Intel de 10.ª generación.');
    if(!cpu.generation)addWarning(["board","cpu"],'Confirma que el procesador es compatible con la placa Intel de 10.ª generación.');
  }
  if(cpu&&board&&cpu.socket==='LGA1151'&&board.socket==='LGA1151'&&(!cpu.platform||!board.platform))
    addWarning(["board","cpu"],'Confirma la generación y el chipset: hay plataformas incompatibles con el mismo socket LGA1151.');
  const bios=realBiosEvidence(selection);
  if(bios)addWarning([],bios.version==='all'?
    bios.brand+' indica compatibilidad con todas las versiones de BIOS. Confirma el modelo exacto de la placa.':
    bios.version?'Para esta placa y CPU, '+bios.brand+' indica compatibilidad desde la BIOS '+bios.version+'. Comprueba la versión instalada.':
    'No hemos verificado la BIOS de esta combinación. Comprueba el procesador exacto en la lista oficial de '+bios.brand+'.',{evidence:bios});
  if(cpu&&board&&cpu.socket===board.socket){
    const cpuModel=byId.get(selection.cpu)?.model??'', boardModel=byId.get(selection.board)?.model??'';
    if(cpu.socket==='AM4'){
      const isZen1=/\bRyzen\s+[357]\s+1[2-8]00X?\b/i.test(cpuModel)&&!/\b1600\s+AF\b/i.test(cpuModel);
      const isZenPlusOrApu=/\b(?:Ryzen\s+[357]\s+(?:1600\s+AF|2[2-7]00(?:X|G|GE|E)?|3[24]00GE?)|Athlon\s+(?:2[024]0GE|3000G|300GE))\b/i.test(cpuModel);
      const isRyzen5000=/\bRyzen\s+[3579]\s+(?:PRO\s+)?5\d{3}/i.test(cpuModel);
      if(/\b(?:A520|B550)[A-Z0-9-]*\b/i.test(boardModel)&&(isZen1||isZenPlusOrApu))
        addWarning(["cpu","board"],'AMD no garantiza soporte oficial de procesadores Ryzen 1000/2000, APU 2000G/3000G ni Athlon Zen en chipsets A520/B550. Comprueba la lista oficial de CPU de esta placa.');
      else if(/\b(?:X570[A-Z0-9-]*|CROSSHAIR\s+VIII)\b/i.test(boardModel)&&isZen1)
        addWarning(["cpu","board"],'AMD no garantiza soporte oficial de procesadores Ryzen 1000 (1.ª generación) en placas X570. Comprueba la lista oficial de CPU de esta placa.');
      else if(!bios&&/\b(?:A320|A?B350|X370|B450|X470)[A-Z0-9-]*\b|\bCROSSHAIR\s+VII\b/i.test(boardModel)&&isRyzen5000)
        addWarning(["cpu","board"],'Las placas AM4 de serie 300/400 requieren una actualización de BIOS para procesadores Ryzen 5000. Comprueba la lista oficial de CPU y la versión instalada.');
    }else if(cpu.socket==='LGA1700'&&!bios&&cpu.generation>=13&&/\b(?:H610|B660|H670|Z690)[A-Z0-9-]*\b/i.test(boardModel)){
      addWarning(["cpu","board"],'Las placas Intel serie 600 suelen requerir actualización de BIOS para procesadores de 13.ª y 14.ª generación. Comprueba la lista oficial y la versión instalada.');
    }
  }
  const socketMemory={AM4:'DDR4',AM5:'DDR5',LGA1200:'DDR4',LGA1851:'DDR5',LGA4677:'DDR5'};
  if(cpu&&ram&&!board){
    const requiredDdr=socketMemory[cpu.socket];
    if(requiredDdr&&ram.memory!==requiredDdr)
      addIssue(["ram","cpu"],'El procesador ('+cpu.socket+') requiere memoria '+requiredDdr+', no '+ram.memory+'.');
  }
  if(ram?.excludeIntel800){
    const boardModel=board?byId.get(selection.board)?.model??'':'';
    const cpuModel=cpu?byId.get(selection.cpu)?.model??'':'';
    if(/\b(?:H810|B860|Q870|W880|Z890)\b/i.test(boardModel)||/^Core Ultra [579] [12]\d{2}/i.test(cpuModel))
      addIssue(["ram","cpu","board"],'G.Skill declara que esta referencia de RAM no es compatible con Intel Core Ultra 100/200 ni con chipsets Intel de la serie 800.');
  }
  if(ram&&board){
    if(ram.memory!==board.memory)addIssue(["ram","board"],'La memoria no coincide con la generación DDR de la placa.');
    else if(Number.isInteger(board.maxRamGb)&&ram.capacityGb>board.maxRamGb)
      addIssue(["ram","board"],'El kit de '+ram.capacityGb+' GB supera los '+board.maxRamGb+' GB de RAM que admite la placa.');
    else if(board.maxRamBios&&ram.capacityGb===board.maxRamGb)
      addWarning(["board","ram"],'Para usar '+board.maxRamGb+' GB de RAM, MSI exige una BIOS basada en '+board.maxRamBios+' o posterior. Comprueba la versión instalada.');
    if(Number.isInteger(ram.moduleCount)){
      if(Number.isInteger(board.dimmSlots)&&ram.moduleCount>board.dimmSlots)
        addIssue(["ram","board"],'El kit trae '+ram.moduleCount+' módulos de RAM, pero la placa solo dispone de '+board.dimmSlots+' ranuras.');
      else if(board.dimmSlots===undefined&&ram.moduleCount>2)
        addWarning(["board"],'Confirma que la placa tenga '+ram.moduleCount+' ranuras de RAM libres para este kit.');
    }
  }
  // Almacenamiento: los mensajes de la unidad principal no cambian; la segunda
  // unidad, si existe, suma puertos, bahías, alimentación y ranuras M.2.
  const drives=[['ssd',ssd],[secondaryStorageSlot,ssd2]].filter(([,drive])=>drive);
  if(ssd&&ssd2&&selection.ssd===selection[secondaryStorageSlot])
    addIssue(['ssd',secondaryStorageSlot],'El mismo modelo de unidad está en los dos huecos de almacenamiento. Confirma que tienes dos unidades físicas distintas.');
  const sataDrives=drives.filter(([,drive])=>['SATA 3.5','SATA 2.5'].includes(drive.storage));
  const sataSlots=sataDrives.map(([slot])=>slot);
  const forDrive=(slot,primary,secondary)=>slot==='ssd'?primary:secondary;
  if(sataDrives.length){
    const ports=board?.sataPorts;
    if(board&&Number.isInteger(ports)&&sataDrives.length>ports){
      addIssue([...sataSlots,'board'],sataDrives.length===1?
        forDrive(sataSlots[0],'La placa no dispone de un puerto SATA para esta unidad.','La placa no dispone de un puerto SATA para la 2.ª unidad de almacenamiento.'):
        ports===0?'La placa no dispone de puertos SATA para las dos unidades SATA.':'La placa solo documenta 1 puerto SATA para las dos unidades SATA.');
    }else if(board&&ports===undefined)addWarning(["board"],sataDrives.length===1?'Confirma que queda un puerto SATA libre en la placa.':'Confirma que quedan dos puertos SATA libres en la placa.');
    for(const [format,key,inches] of [['SATA 3.5','driveBays35','3,5'],['SATA 2.5','driveBays25','2,5']]){
      const group=sataDrives.filter(([,drive])=>drive.storage===format).map(([slot])=>slot);
      if(!group.length||!box)continue;
      const bays=box[key];
      if(bays===0)addIssue([...group,'case'],group.length===1?
        forDrive(group[0],'La caja no admite el formato de esta unidad SATA.','La caja no admite el formato de la 2.ª unidad de almacenamiento.'):
        'La caja no admite el formato de estas unidades SATA.');
      else if(bays===undefined)addWarning(["case"],group.length===1?'Confirma que la caja tiene una bahía adecuada para esta unidad SATA.':'Confirma que la caja tiene bahías adecuadas para las dos unidades SATA.');
      else if(group.length>bays){
        if(format==='SATA 3.5')addIssue([...group,'case'],'La caja documenta 1 bahía de 3,5 pulgadas para las dos unidades de 3,5 pulgadas.');
        else if(box.driveBays35===0)addIssue([...group,'case'],'La caja documenta 1 bahía de 2,5 pulgadas y ninguna de 3,5 pulgadas para las dos unidades de 2,5 pulgadas.');
        else addWarning(["case",...group],'La caja documenta 1 bahía de '+inches+' pulgadas. Confirma dónde montar la segunda unidad de '+inches+' pulgadas.');
      }
    }
    if(psu?.sataPower===false)addIssue([...sataSlots,'psu'],sataDrives.length===1?
      forDrive(sataSlots[0],'La fuente no tiene alimentación SATA para esta unidad.','La fuente no tiene alimentación SATA para la 2.ª unidad de almacenamiento.'):
      'La fuente no tiene alimentación SATA para estas unidades.');
    else if(psu&&psu.sataPower===undefined)addWarning(["psu"],'Confirma que la fuente incluye un cable de alimentación SATA.');
  }
  const disabledSataPorts=new Set();
  const collectDisabledSata=text=>{
    if(typeof text!=='string')return;
    for(const token of text.match(/\bSATA\d+\b/gi)??[])disabledSataPorts.add(token.toUpperCase());
  };
  for(const [slot,drive] of drives){
    if(sataSlots.includes(slot)||!board)continue;
    if(drive.storage==='M.2 SATA 2280'){
      const support=board.sataM2Sizes;
      if(support===undefined)addWarning(["board"],'Confirma que una ranura M.2 de la placa admita SATA y formato 2280; el soporte NVMe no basta.');
      else if(!support.includes(2280))addIssue([slot,"board"],forDrive(slot,'La placa no admite una unidad SATA M.2 2280 en sus ranuras M.2.','La placa no admite la 2.ª unidad de almacenamiento (SATA M.2 2280) en sus ranuras M.2.'));
      else if(board.sataM2DisabledPort){
        const sharedSlot=board.sharedSlot??(board.sataSharingSource?'M2_2':'M.2');
        collectDisabledSata(board.sataM2DisabledPort);
        addWarning(["board",slot],'Al ocupar '+sharedSlot+' con un SSD M.2 SATA, la placa desactiva '+(board.sataM2DisabledPort.includes(' y ')?'los puertos ':'el puerto ')+board.sataM2DisabledPort+'. Usa otro puerto para cualquier unidad SATA adicional.');
      }
    }else if(!board.storage.includes(drive.storage))addIssue([slot,"board"],forDrive(slot,'La placa no admite el formato o la interfaz de este SSD.','La placa no admite el formato o la interfaz de la 2.ª unidad de almacenamiento.'));
    else{
      if(drive.storage?.startsWith('NVMe ')&&board.nvmeDisabledPorts&&(!board.sharedNvme||board.sharedNvme.includes(drive.storage))){
        collectDisabledSata(board.nvmeDisabledPorts);
        addWarning(["board",slot],'Si instalas el SSD NVMe en '+(board.sharedSlot??'M.2')+', se desactiva '+board.nvmeDisabledPorts+'. Revisa las conexiones que quieres conservar.');
      }
      if(drive.storage?.startsWith('NVMe ')){
        const driveSummary=byId.get(selection[slot])?.summary??'';
        const ssdGen=/\bPCIe\s*5\.0\b/i.test(driveSummary)?5:/\bPCIe\s*4\.0\b/i.test(driveSummary)?4:null;
        if(ssdGen){
          let maxBoardGen=null;
          if(Array.isArray(board.nvmeLinks)&&board.nvmeLinks.length){
            const gens=board.nvmeLinks.flatMap(link=>[...link.matchAll(/PCIe\s*(\d+)\.0/gi)].map(m=>Number(m[1])));
            if(gens.length)maxBoardGen=Math.max(...gens);
          }else if(ssdGen===5&&['AM4','LGA1151','LGA1200'].includes(board.socket)){
            maxBoardGen=0;
          }
          if(maxBoardGen!==null&&maxBoardGen<ssdGen){
            const limitText=maxBoardGen>0?' (máximo PCIe '+maxBoardGen+'.0 documentado)':'';
            addWarning([slot,"board"],'El SSD es PCIe '+ssdGen+'.0, pero esta placa no dispone de ranuras M.2 PCIe '+ssdGen+'.0'+limitText+'. Funcionará con normalidad a menor velocidad máxima.');
          }
        }
      }
    }
  }
  if(board&&Number.isInteger(board.sataPorts)&&sataDrives.length&&disabledSataPorts.size){
    const remainingSata=Math.max(0,board.sataPorts-disabledSataPorts.size);
    if(sataDrives.length>remainingSata)
      addIssue([...sataSlots,'board'],'Al ocupar la ranura M.2 compartida se desactivan '+disabledSataPorts.size+(disabledSataPorts.size===1?' puerto SATA':' puertos SATA')+' y solo quedan '+remainingSata+' disponibles para el almacenamiento SATA.');
  }
  const m2Drives=drives.filter(([,drive])=>drive.storage==='M.2 SATA 2280'||drive.storage?.startsWith('NVMe '));
  if(board&&m2Drives.length===2){
    const slots=board.nvmeSlots;
    const bothM2Sata=m2Drives.every(([,drive])=>drive.storage==='M.2 SATA 2280');
    if(Number.isInteger(slots)&&slots<2&&m2Drives.every(([,drive])=>drive.storage.startsWith('NVMe ')))
      addIssue(['ssd',secondaryStorageSlot,'board'],'La placa documenta una sola ranura M.2 NVMe y el montaje lleva dos SSD NVMe.');
    else if(bothM2Sata&&board.sataM2Sizes?.includes(2280))
      addWarning(['ssd',secondaryStorageSlot,'board'],'Confirma que la placa admite M.2 SATA en dos ranuras M.2 distintas; muchas placas solo habilitan SATA en una de las ranuras M.2.');
    else if(!Number.isInteger(slots)||slots<2)addWarning(["board"],'Confirma que la placa tiene dos ranuras M.2 libres para las dos unidades.');
  }
  if(box?.frontUsbC&&board&&box.forms.includes(board.form)){
    if(board.frontUsbC===0)
      addWarning(["board","case"],'La placa no tiene conector interno USB-C frontal. El puerto USB-C de la caja quedará sin servicio salvo que añadas un adaptador compatible.');
    else if(board.frontUsbC===undefined)
      addWarning(["board","case"],'Confirma que la placa incluye un conector interno para el USB-C frontal de la caja. Un puerto trasero no basta.');
    else if(Number.isFinite(box.frontUsbC)&&board.frontUsbC<box.frontUsbC)
      addWarning(["board","case"],'El USB-C frontal de la caja admite '+box.frontUsbC+' Gbit/s, pero el conector de la placa limita la velocidad a '+board.frontUsbC+' Gbit/s.');
  }
  if(box&&board&&!box.forms.includes(board.form))addIssue(["board","case"],'El formato de la placa no cabe en la caja.');
  if(box&&board?.backConnect&&!box.backConnect)
    addIssue(["board","case"],'Esta placa tiene conectores traseros (back-connect) y requiere una caja compatible con recortes traseros.');
  if(box&&gpu&&gpu.length>box.maxGpu)addIssue(["gpu","case"],'La gráfica supera la longitud admitida por la caja.','gpu-length');
  if(box?.driveGpuLimits&&gpu&&Number.isFinite(gpu.length)&&gpu.length<=box.maxGpu){
    for(const [storageType,limit] of Object.entries(box.driveGpuLimits)){
      if(!Number.isFinite(limit)||gpu.length<=limit)continue;
      const matchingSlots=drives.filter(([,drive])=>drive.storage===storageType).map(([slot])=>slot);
      if(matchingSlots.length){
        const label=storageType==='SATA 3.5'?'con unidad HDD de 3,5 pulgadas (jaula de HDD)':'con unidad SATA de 2,5 pulgadas';
        addIssue(["gpu",...matchingSlots,"case"],'En esta caja, '+label+', la gráfica no puede superar '+formatRealMm(limit)+' (la elegida mide '+formatRealMm(gpu.length)+').','gpu-length');
      }
    }
  }
  if(box&&gpu&&(Number.isFinite(box.maxGpuHeight)||Number.isFinite(box.maxGpuThickness))){
    const pending=[];
    for(const [key,limit,label] of [['height',box.maxGpuHeight,'altura'],['thickness',box.maxGpuThickness,'grosor']]){
      if(!Number.isFinite(limit))continue;
      if(!Number.isFinite(gpu[key]))pending.push([key,label]);
      else if(gpu[key]>limit)addIssue(["gpu","case"],'La gráfica supera el límite de '+label+' de la caja.','gpu-'+key);
    }
    if(pending.length)addWarning(["gpu","case"],'Confirma las medidas pendientes de la gráfica ('+pending.map(([,label])=>label).join(' y ')+'): no están documentadas para esta variante.',{clearance:'gpu-'+pending[0][0]});
    // Si la ficha de la caja ya mide los límites con el conector incluido, no hay nada pendiente que confirmar.
    if(gpu.connector!=='none'&&!box.gpuConnectorIncluded)addWarning(["gpu","case"],'Comprueba que la gráfica y su conector de alimentación juntos no superen los límites de la caja.',{clearance:'gpu-length',clearanceAction:'Ver medidas de la gráfica'});
  }
  if(box&&psu){
    if(!casePsuForms(box).includes(psu.form)||(Number.isFinite(box.maxPsu)&&Number.isFinite(psu.length)&&psu.length>box.maxPsu))
      addIssue(["psu","case"],'El formato o la longitud de la fuente no encajan en la caja.','psu');
    else if(!Number.isFinite(box.maxPsu))addWarning(["psu","case"],'Confirma la longitud de la fuente y el espacio para sus cables; la caja no documenta un límite en milímetros.',{clearance:'psu'});
    else if(!Number.isFinite(psu.length))addWarning(["psu","case"],'Confirma la longitud de la fuente; no está documentada para esta referencia y la caja admite hasta '+formatRealMm(box.maxPsu)+'.',{clearance:'psu'});
    else if(Number.isFinite(box.maxPsuWithBottomFan)&&psu.length>box.maxPsuWithBottomFan)
      addWarning(["psu","case"],'La fuente ('+formatRealMm(psu.length)+') cabe sin ventilador inferior, pero supera el límite de '+formatRealMm(box.maxPsuWithBottomFan)+' si instalas un ventilador inferior.',{clearance:'psu'});
    const psuGpuRule=gpu&&Number.isFinite(gpu.length)&&gpu.length<=box.maxGpu?box.psuGpuLimits?.[psu.form]:undefined;
    if(psuGpuRule!==undefined){
      const limit=typeof psuGpuRule==='number'?psuGpuRule:
        Number.isFinite(psu.length)&&psu.length>psuGpuRule.aboveLength?psuGpuRule.maxGpu:undefined;
      if(Number.isFinite(limit)&&gpu.length>limit){
        const reason=typeof psuGpuRule==='number'?'fuente '+psu.form:'fuente '+psu.form+' de más de '+formatRealMm(psuGpuRule.aboveLength);
        if(psuGpuRule.warnOnly)
          addWarning(["gpu","psu","case"],'Con '+reason+', la longitud máxima de gráfica se reduce a '+formatRealMm(limit)+' según la posición de la fuente (la elegida mide '+formatRealMm(gpu.length)+').',{clearance:'gpu-length'});
        else
          addIssue(["gpu","psu","case"],'En esta caja, con '+reason+', la gráfica no puede superar '+formatRealMm(limit)+' (la elegida mide '+formatRealMm(gpu.length)+').','gpu-length');
      }
    }
  }
  if(box&&cooler&&!cooler.radiatorClass&&cooler.height>box.maxCooler)
    addIssue(["cooler","case"],'La refrigeración supera la altura admitida por la caja.','cooler');
  if(cpu&&cooler&&!cooler.radiatorClass&&Number.isFinite(cooler.height)&&cooler.height<=47&&Number.isFinite(cpu.tdpW)&&cpu.tdpW>=120)
    addWarning(["cooler","cpu"],'La refrigeración de perfil ultrabajo ('+formatRealMm(cooler.height)+') puede quedarse corta para un procesador de '+cpu.tdpW+' W de TDP. Confirma la capacidad térmica del fabricante o valora una refrigeración más capaz.');
  if(ram&&Number.isFinite(cooler?.ramMax)){
    const moduleHeight=ram.heightMm;
    if(!Number.isFinite(moduleHeight))
      addWarning(["ram","cooler"],'Confirma la altura de los módulos RAM: el montaje de serie de la refrigeración admite hasta '+formatRealMm(cooler.ramMax)+'.');
    else if(moduleHeight>cooler.ramMax){
      if(!Number.isFinite(cooler.alternateRamMax))
        addIssue(["ram","cooler"],'La RAM de '+formatRealMm(moduleHeight)+' supera los '+formatRealMm(cooler.ramMax)+' de espacio documentados para esta refrigeración.');
      else if(moduleHeight>cooler.alternateRamMax)
        addIssue(["ram","cooler"],'La RAM de '+formatRealMm(moduleHeight)+' supera los '+formatRealMm(cooler.alternateRamMax)+' del modo con más espacio documentado para esta refrigeración.');
      else if(Number.isFinite(cooler.alternateHeight)&&Number.isFinite(box?.maxCooler)&&cooler.alternateHeight>box.maxCooler&&cooler.height<=box.maxCooler)
        addIssue(["ram","cooler","case"],'La RAM de '+formatRealMm(moduleHeight)+' necesita otra posición del ventilador; ese montaje mide '+formatRealMm(cooler.alternateHeight)+' y supera la altura admitida por la caja.');
      else if(!Number.isFinite(box?.maxCooler)||cooler.height<=box.maxCooler){
        const option=cooler.alternateFan?'Opción documentada: '+cooler.alternateFan+'. ':'';
        const heightNote=Number.isFinite(cooler.alternateHeight)?'Altura resultante: '+formatRealMm(cooler.alternateHeight)+'. ':'';
        const boxNote=Number.isFinite(box?.maxCooler)?'Comprueba el encaje en la placa.':'Confirma el espacio disponible en la caja y la placa.';
        addWarning(["cooler","ram"],'La RAM de '+formatRealMm(moduleHeight)+' no cabe con el ventilador de serie. '+option+heightNote+boxNote);
      }
    }
  }
  const radiator=radiatorFit(cooler,box);
  if(radiator?.status==='unlisted')addIssue(["cooler","case"],'La caja no admite un radiador de '+radiator.size+' mm nominales en las posiciones documentadas.');
  if(radiator?.status==='unknown')addWarning(["case","cooler"],'Confirma que la caja admita un radiador de '+radiator.size+' mm nominales; no hay posiciones verificadas.');
  if(radiator?.status==='dimensions')addIssue(["cooler","case"],'El radiador y su montaje de serie superan los límites de la caja: '+radiator.failures.join('; ')+'.');
  if(radiator?.status==='positions')addWarning(["case","cooler"],'Radiador de '+radiator.size+' mm nominales: posición '+radiator.positions.join(', ')+'. '+(radiator.fitNotes.length?radiator.fitNotes.join('; ')+'. ':'')+(radiator.failures.length?'Posiciones descartadas por medidas: '+radiator.failures.join('; ')+'. ':'')+'Confirma el espacio de radiador y ventiladores junto a la gráfica, la RAM y la placa.');
  let frontRadGpuChecked=false;
  if(gpu&&radiator?.status==='positions'&&box?.radiatorGpuLimits){
    const blocked=[], unrestricted=[];
    let singleZero=false;
    for(const [key,label] of Object.entries(radiatorPositionLabels)){
      if(!radiator.positions.includes(label))continue;
      const posRule=box.radiatorGpuLimits[key];
      const maxGpuForRad=typeof posRule==='number'?posRule:posRule?.[radiator.size];
      if(!Number.isFinite(maxGpuForRad)){unrestricted.push(label);continue;}
      if(key==='front')frontRadGpuChecked=true;
      if(maxGpuForRad===0){
        blocked.push(label+' (sin tarjeta gráfica dedicada)');
        if(radiator.positions.length===1)singleZero=true;
      }else if(Number.isFinite(gpu.length)&&gpu.length>maxGpuForRad)
        blocked.push(label+' (gráfica de hasta '+formatRealMm(maxGpuForRad)+'; la elegida mide '+formatRealMm(gpu.length)+')');
      else unrestricted.push(label);
    }
    if(blocked.length&&!unrestricted.length){
      if(singleZero)
        addIssue(["gpu","cooler","case"],'En esta caja, el radiador de '+radiator.size+' mm nominales no es compatible con una tarjeta gráfica dedicada.');
      else
        addIssue(["gpu","cooler","case"],'La gráfica no cabe junto al radiador de '+radiator.size+' mm en las posiciones admitidas: '+blocked.join('; ')+'.','gpu-length');
    }else if(blocked.length&&unrestricted.length){
      addWarning(["gpu","cooler","case"],'Con esta gráfica, el radiador de '+radiator.size+' mm no cabe en posición '+blocked.join('; ')+'. Usa otra posición ('+unrestricted.join(', ')+').',{clearance:'gpu-length'});
    }
  }
  // Si el frente es la única posición documentada, el radiador y sus ventiladores
  // pueden recortar la longitud de gráfica publicada. Solo se avisa cuando el
  // margen medido es menor que ese grosor: no se presupone cómo midió la caja.
  const frontStack=!frontRadGpuChecked&&radiator?.status==='positions'&&radiator.positions.length===1&&radiator.positions[0]===radiatorPositionLabels.front?
    (Number.isFinite(cooler.radiatorStack)?cooler.radiatorStack:nominalRadiatorStack(cooler)):undefined;
  if(gpu&&Number.isFinite(frontStack)&&Number.isFinite(gpu.length)&&Number.isFinite(box.maxGpu)&&gpu.length<=box.maxGpu){
    const margin=Number((box.maxGpu-gpu.length).toFixed(2));
    if(margin<frontStack)addWarning(["gpu","cooler","case"],'El radiador solo tiene posición frontal documentada en esta caja. La gráfica deja '+formatRealMm(margin)+' hasta el límite publicado y el radiador con ventiladores mide '+formatRealMm(frontStack)+'. Confirma si la longitud máxima de gráfica se reduce con un radiador frontal.',{clearance:'gpu-length'});
  }
  if(ram&&radiator?.status==='positions'&&radiator.positions.includes(radiatorPositionLabels.top)){
    const topNote=[box?.radiatorPositionNotes?.top,box?.radiatorSizeNotes?.top?.[radiator.size]].filter(Boolean).join(' ');
    const ramLimitMatch=/\bRAM\b/i.test(topNote)&&topNote.match(/(?:hasta|menos de)\s+(\d+(?:[.,]\d+)?)\s*mm/i);
    const altPositions=radiator.positions.filter(p=>p!==radiatorPositionLabels.top);
    if(ramLimitMatch){
      const topRamLimit=Number(ramLimitMatch[1].replace(',','.'));
      if(Number.isFinite(topRamLimit)){
        if(Number.isFinite(ram.heightMm)&&ram.heightMm>topRamLimit){
          addWarning(["ram","cooler","case"],altPositions.length?
            'En posición superior, la RAM de '+formatRealMm(ram.heightMm)+' supera el límite documentado de '+formatRealMm(topRamLimit)+'. Valora otra posición de radiador ('+altPositions.join(', ')+') o módulos más bajos.':
            'La RAM mide '+formatRealMm(ram.heightMm)+' y supera el límite documentado para radiador superior en esta caja ('+formatRealMm(topRamLimit)+'). Confirma la holgura o elige módulos más bajos.');
        }else if(!Number.isFinite(ram.heightMm)){
          addWarning(["ram","cooler","case"],'Confirma la altura de la RAM: para radiador superior, la caja documenta un límite de '+formatRealMm(topRamLimit)+'.');
        }
      }
    }else if(/\bmemoria de perfil bajo\b/i.test(topNote)&&(!Number.isFinite(ram.heightMm)||ram.heightMm>35)){
      addWarning(["ram","cooler","case"],altPositions.length?
        'En posición superior, la caja exige memoria de perfil bajo sin cifra oficial publicada. Comprueba la holgura de la RAM o usa otra posición ('+altPositions.join(', ')+').':
        'Para radiador superior, la caja exige memoria de perfil bajo sin cifra oficial publicada. Comprueba la holgura de la RAM.');
    }
  }
  if(box?.gpuSlotNote&&gpu)addWarning(["case","gpu"],box.gpuSlotNote);
  if(cooler&&board?.coolerMount){
    const fit=board.coolerFit;
    if(fit?.rejected?.includes(selection.cooler))addIssue(["cooler","board"],'El fabricante descarta el encaje de la refrigeración con esta placa.');
    else if(!board.coolerMount.some(socket=>cooler.sockets.includes(socket)))
      addIssue(["cooler","board"],'La placa requiere anclaje de refrigeración Intel LGA115x aunque utilice un procesador AMD AM4.');
    else if(!fit?.confirmed?.includes(selection.cooler))
      addWarning(["cooler","board"],'El anclaje coincide; confirma el espacio alrededor del socket en la lista de compatibilidad de la placa o de la refrigeración.');
  }else if(cooler){
    // Mantén estable el mensaje al añadir la CPU para no atribuirle un conflicto previo.
    const socket=cpu?.socket??board?.socket;
    if(socket&&!cooler.sockets.includes(socket))
      addIssue(["cooler",cpu?"cpu":"board"],'La refrigeración no incluye anclaje para el socket '+socket+'.');
  }
  if(gpu&&psu){
    const brand=byId.get(selection.gpu).brand;
    if(psu.watts<gpu.psuMin)addIssue(["psu","gpu"],'La fuente queda por debajo '+(gpu.psuBasis||brand==='XFX'?'del mínimo de ':'de la recomendación de ')+brand+' para esa gráfica.');
    else if(gpu.psuRecommended&&psu.watts<gpu.psuRecommended)
      addWarning(["gpu","psu"],'La fuente alcanza el mínimo, pero '+brand+' recomienda '+gpu.psuRecommended+' W para esa gráfica.');
  }
  if(gpu&&psu){
    const power=gpuPowerEvidence(gpu.connector,psu);
    if(power==='mismatch')addIssue(["psu","gpu"],'La fuente no tiene todos los cables directos de alimentación que pide la gráfica.');
    if(power==='unknown')addWarning(["psu","gpu"],'Confirma el tipo y el número de cables PCIe independientes para esta gráfica.');
  }
  if(psu&&Number.isFinite(cpu?.tdpW)){
    if(Number.isFinite(gpu?.tdpW)){
      const combinedTdp=cpu.tdpW+gpu.tdpW;
      if(combinedTdp>=psu.watts)
        addIssue(["psu","cpu","gpu"],'La suma del TDP oficial de procesador y gráfica ('+combinedTdp+' W) alcanza o supera la potencia nominal de la fuente ('+psu.watts+' W).');
      else if(psu.watts>=gpu.psuMin&&combinedTdp>psu.watts*0.85)
        addWarning(["psu","cpu","gpu"],'El TDP combinado de procesador y gráfica ('+combinedTdp+' W) supera el 85 % de la fuente ('+psu.watts+' W). Confirma el margen para el resto del equipo y los picos de carga.');
    }else if(!gpu&&cpu.tdpW>=psu.watts){
      addIssue(["psu","cpu"],'El TDP oficial del procesador ('+cpu.tdpW+' W) alcanza o supera la potencia nominal de la fuente ('+psu.watts+' W).');
    }
  }
  return {issues,warnings,...(issueDetails?{issueDetails}:{}),...(warningDetails?{warningDetails}:{}),count:[cpu,gpu,board,ram,ssd,psu,box,cooler].filter(Boolean).length};
}
export function realCandidateChecker(selection,{slot}={}){
  const snapshot={...selection};
  const baselines=new Map(), evaluated=new Map();
  return id=>{
    if(evaluated.has(id))return evaluated.get(id);
    const part=byId.get(id);
    if(!part||part.browseOnly)return null;
    // Con slot (p. ej. la unidad secundaria) se evalúa la pieza en ese hueco.
    const type=slot&&slotPartType(slot)===part.type?slot:part.type;
    if(!baselines.has(type)){
      const cleared=realChecks({...snapshot,[type]:undefined});
      baselines.set(type,{issues:new Set(cleared.issues),warnings:new Set(cleared.warnings)});
    }
    const before=baselines.get(type);
    const after=realChecks({...snapshot,[type]:id});
    const issues=after.issues.filter(issue=>!before.issues.has(issue));
    const warnings=after.warnings.filter(note=>!before.warnings.has(note));
    const evaluation={issues,warnings,passes:issues.length===0&&warnings.length===0};
    evaluated.set(id,evaluation);
    return evaluation;
  };
}
export const realCompareLimit=3;
const caseRadiatorFields=Object.entries(radiatorPositionLabels).flatMap(([key,label])=>[
  ['Radiadores '+({front:'frontales',top:'superiores',rear:'traseros',side:'laterales',bottom:'inferiores'}[key]),key],
  ['Límites y condiciones · posición '+label,'radiator:'+key]
]);
const compareFields={
  cpu:[['Socket','socket'],['Núcleos','cores'],['Hilos','threads'],['TDP','tdpW',' W'],['Frecuencia boost','boostGhz',' GHz'],['EAN','ean'],['PVP oficial de lanzamiento','launchPrice']],
  gpu:[['Memoria','memory'],['Longitud','length',' mm'],['Altura','height',' mm'],['Grosor','thickness',' mm'],['Potencia de fuente publicada','psuMin',' W'],['Criterio de esa potencia','psuBasis'],['Fuente recomendada adicional','psuRecommended',' W'],['Conector de alimentación','connector'],['TDP/TBP','tdpW',' W'],['Frecuencia boost','boostMhz',' MHz'],['EAN','ean'],['PVP oficial de lanzamiento','launchPrice']],
  board:[['Socket','socket'],['Anclaje especial de refrigeración','coolerMount'],['Formato','form'],['Tipo de memoria','memory'],['Ranuras de RAM','dimmSlots'],['RAM máxima','maxRamGb',' GB'],['Conector USB-C frontal','frontUsbC'],['Wi-Fi integrado documentado','wifi'],['Ranuras para SSD NVMe documentadas','nvmeSlots'],['Formatos NVMe documentados','storage'],['Enlace PCIe por ranura NVMe','nvmeLinks'],['Formatos M.2 SATA documentados','sataM2Sizes'],['Puertos SATA','sataPorts'],['Puerto que se desactiva con M.2 SATA','sataM2DisabledPort'],['EAN','ean'],['PVP oficial de lanzamiento','launchPrice']],
  ram:[['Tipo de memoria','memory'],['Capacidad del kit','capacityGb',' GB'],['Módulos','moduleCount'],
    ['Velocidad del perfil','testedMt',' MT/s'],['Latencia CAS del perfil','cas'],['Perfiles publicados','profiles'],['Altura del módulo','heightMm',' mm'],['EAN','ean'],['PVP oficial de lanzamiento','launchPrice']],
  ssd:[['Capacidad nominal','capacity'],['Interfaz y formato','storage'],['EAN','ean'],['PVP oficial de lanzamiento','launchPrice']],
  psu:[['Potencia nominal','watts',' W'],['Formato','form'],['Longitud','length',' mm'],['Conectores de gráfica','connectors'],['Cables PCIe independientes documentados','pcie8Count'],['Terminales PCIe 6+2 documentados','pcie8Terminals'],['Eficiencia 80 PLUS','efficiency'],['Versión ATX','atxVersion'],['Modularidad','modular'],['EAN','ean'],['PVP oficial de lanzamiento','launchPrice']],
  case:[['Formatos de placa','forms'],['Puerto USB-C frontal','frontUsbC'],['Formatos de fuente','psuForms'],['Longitud máxima de fuente','maxPsu',' mm'],['Longitud máxima de fuente con ventilador inferior','maxPsuWithBottomFan',' mm'],['Longitud máxima de gráfica','maxGpu',' mm'],['Altura máxima de gráfica','maxGpuHeight',' mm'],['Grosor máximo de gráfica','maxGpuThickness',' mm'],['Altura máxima de refrigeración','maxCooler',' mm'],['Bahías de 2,5 pulgadas','driveBays25'],['Bahías de 3,5 pulgadas','driveBays35'],['Condiciones de espacio para gráfica','gpuSlotNote'],...caseRadiatorFields,['EAN','ean'],['PVP oficial de lanzamiento','launchPrice']],
  cooler:[['Sockets documentados','sockets'],['Altura de refrigeración de aire de serie','height',' mm'],['RAM máxima de serie','ramMax',' mm'],['RAM máxima en montaje alternativo','alternateRamMax',' mm'],['Altura en montaje alternativo','alternateHeight',' mm'],['Ajuste del ventilador','alternateFan'],['Clase nominal de radiador','radiatorClass',' mm'],['Longitud real del radiador','radiatorLength',' mm'],['Ancho real del radiador','radiatorWidth',' mm'],['Grosor del radiador sin ventiladores','radiatorThickness',' mm'],['Grosor total con ventiladores (plano)','radiatorStack',' mm'],['Grosor nominal (radiador más ventilador)','nominalRadiatorStack',' mm'],['EAN','ean'],['PVP oficial de lanzamiento','launchPrice']]
};
const compareNumber=new Intl.NumberFormat('es-ES',{useGrouping:false,maximumFractionDigits:2});
const compareValue=(value,unit='')=>value===undefined||value===null||value===''||(Array.isArray(value)&&value.length===0)
  ?null:Array.isArray(value)?[...value].sort((a,b)=>typeof a==='number'&&typeof b==='number'?a-b:String(a).localeCompare(String(b),'es')).join(' · '):
    value==='none'?'No requiere':(typeof value==='number'?compareNumber.format(value):String(value))+unit;
export function formatLaunchPrice(launchPrice){
  if(!launchPrice)return null;
  const amount=new Intl.NumberFormat('es-ES',{style:'currency',currency:launchPrice.currency}).format(launchPrice.amountCents/100);
  return amount+(launchPrice.year?' ('+launchPrice.year+')':'');
}
export function powerLineForPart(part){
  const spec=part.spec??{};
  if(part.type==='cpu'){
    const bits=[];
    if(spec.tdpW)bits.push('TDP '+spec.tdpW+' W');
    if(spec.cores)bits.push(spec.cores+' núcleos'+(spec.threads?' / '+spec.threads+' hilos':''));
    if(spec.boostGhz)bits.push('Boost hasta '+String(spec.boostGhz).replace('.',',')+' GHz');
    return bits.join(' · ')||null;
  }
  if(part.type==='gpu'){
    const bits=[];
    if(spec.tdpW)bits.push('TDP '+spec.tdpW+' W');
    if(spec.boostMhz)bits.push('Boost hasta '+spec.boostMhz+' MHz');
    return bits.join(' · ')||null;
  }
  if(part.type==='psu'){
    const bits=[spec.efficiency,spec.atxVersion?'ATX '+spec.atxVersion:null,spec.modular?({modular:'Modular','semi-modular':'Semi-modular','no modular':'No modular'})[spec.modular]??spec.modular:null].filter(Boolean);
    return bits.join(' · ')||null;
  }
  return null;
}
function radiatorConditionText(spec,position){
  const limitText=limit=>{
    if(!limit)return [];
    return [
      Number.isFinite(limit.maxLength)?'Longitud máxima del radiador: '+formatRealMm(limit.maxLength):null,
      Number.isFinite(limit.maxWidth)?'Anchura máxima del radiador: '+formatRealMm(limit.maxWidth):null,
      Number.isFinite(limit.maxRadiatorThickness)?'Grosor máximo del radiador sin ventiladores: '+formatRealMm(limit.maxRadiatorThickness):null,
      Number.isFinite(limit.maxFanThickness)?'Grosor máximo del ventilador: '+formatRealMm(limit.maxFanThickness):null,
      Number.isFinite(limit.maxStack)?'Grosor máximo con ventiladores: '+formatRealMm(limit.maxStack)+
        (Number.isFinite(limit.stackAboveLength)?' si el radiador mide más de '+formatRealMm(limit.stackAboveLength):''):null
    ].filter(Boolean);
  };
  const clauses=[
    ...limitText(spec?.radiatorLimits?.[position]),
    spec?.radiatorPositionNotes?.[position]
  ].filter(Boolean);
  const perSize=spec?.radiatorSizeLimits?.[position]??{}, notes=spec?.radiatorSizeNotes?.[position]??{};
  for(const size of [...new Set([...Object.keys(perSize),...Object.keys(notes)])].sort((a,b)=>a-b)){
    const lines=[...limitText(perSize[size]),notes[size]].filter(Boolean);
    if(lines.length)clauses.push('Para '+formatRealMm(Number(size))+' nominales: '+lines.join(', '));
  }
  return clauses.join(' · ')||null;
}
// La memoria de la GPU solo vive en el resumen libre (no hay campo estructurado
// para ella en los datos): se extrae de ahí con un patrón estricto, sin inventar
// nada. Formatos reales: "32 GB GDDR7", "8 o 16 GB GDDR7", "12 GB de VRAM", "GDDR5".
function gpuMemorySummary(part){
  const summary=part.summary??'';
  const variant=summary.match(/(\d+)\s+o\s+(\d+)\s?GB\s+(GDDR\dX?|HBM\dE?)/i);
  if(variant)return variant[1]+' o '+variant[2]+' GB '+variant[3].toUpperCase();
  const full=summary.match(/(\d+(?:[.,]\d+)?)\s?GB\s+(GDDR\dX?|HBM\dE?)/i);
  if(full)return full[1]+' GB '+full[2].toUpperCase();
  const capacity=summary.match(/(\d+(?:[.,]\d+)?)\s?GB\b/i);
  if(capacity)return capacity[1]+' GB';
  const type=summary.match(/(GDDR\dX?|HBM\dE?)/i);
  if(type)return type[1].toUpperCase();
  return null;
}
// Algunos kits de RAM antiguos solo tienen el tipo de memoria estructurado; el
// resto (capacidad, módulos, velocidad, CL, perfiles) vive en el resumen con el
// formato fijo "2 × 16 GB · DDR4 · 3600 MT/s CL18 · XMP 3.0". Solo se usa como
// respaldo cuando falta el campo estructurado; la altura no está en el resumen.
function ramSummaryField(part,key){
  const summary=part.summary??'';
  const kit=summary.match(/(\d+)\s*[×x]\s*(\d+)\s*GB/);
  if(key==='capacityGb'&&kit)return Number(kit[1])*Number(kit[2]);
  if(key==='moduleCount'&&kit)return Number(kit[1]);
  if(key==='testedMt'){
    const speed=summary.match(/(\d+)\s*MT\/s/);
    return speed?Number(speed[1]):null;
  }
  if(key==='cas'){
    const cas=summary.match(/CL(\d+)/);
    return cas?Number(cas[1]):null;
  }
  if(key==='profiles'){
    const profiles=[];
    const xmp=summary.match(/XMP\s+[\d.]+/);
    if(xmp)profiles.push(xmp[0]);
    if(/EXPO/.test(summary))profiles.push('EXPO');
    return profiles.length?profiles:null;
  }
  return null;
}
// Filas que no aplican a la pieza por su tipo de refrigeración: una líquida
// no tiene altura de torre ni RAM máxima, y uno de aire no tiene radiador.
// No es un dato que falte, así que no se marca como "No especificado".
const coolerAirKeys=['height','ramMax','alternateRamMax','alternateHeight','alternateFan'];
const coolerLiquidKeys=['radiatorClass','radiatorLength','radiatorWidth','radiatorThickness','radiatorStack','nominalRadiatorStack'];
function specCellValue(part,key,unit){
  const value=compareValue(comparisonField(part,key),unit);
  if(value!==null||part.type!=='cooler')return value;
  const liquid=part.spec?.radiatorClass!==undefined;
  if(liquid&&coolerAirKeys.includes(key))return 'No aplica';
  if(!liquid&&coolerLiquidKeys.includes(key))return 'No aplica';
  return null;
}
function comparisonField(part,key){
  const spec=part.spec;
  if(key==='frontUsbC'&&spec?.frontUsbC!==undefined)
    return spec.frontUsbC===0?'Sin conector':spec.frontUsbC===true?'Sí, velocidad sin documentar':spec.frontUsbC+' Gbit/s';
  if(key==='memory'&&part.type==='gpu')return gpuMemorySummary(part);
  if(key==='psuBasis'&&spec?.psuMin)return spec.psuBasis??(part.brand==='XFX'?'Mínimo del fabricante':'Recomendación del fabricante');
  if(key==='psuForms')return casePsuForms(spec);
  if(key==='nominalRadiatorStack')return nominalRadiatorStack(spec);
  if(key==='sataM2Sizes'&&spec?.sataM2Sizes?.length===0)return 'No admite M.2 SATA';
  if(key.startsWith('radiator:'))return radiatorConditionText(spec,key.slice('radiator:'.length));
  if(Object.hasOwn(radiatorPositionLabels,key))return spec?.radiatorMounts?.[key]?.map(size=>size+' mm');
  if(key==='ean')return part.ean;
  if(key==='launchPrice')return formatLaunchPrice(part.launchPrice);
  if(key==='modular'&&spec?.modular)return {modular:'Modular','semi-modular':'Semi-modular','no modular':'No modular'}[spec.modular]??spec.modular;
  const value=spec?.[key];
  if(value!==undefined&&value!==null)return value;
  if(part.type==='ram')return ramSummaryField(part,key);
  return value;
}
export function realSpecRows(part){
  if(!part||!compareFields[part.type])return [];
  return compareFields[part.type].map(([label,key,unit])=>[label,specCellValue(part,key,unit)]);
}
// Filas esenciales de la tarjeta: lo necesario para elegir y comparar a simple
// vista (compatibilidad, identidad y rendimiento/potencia principales). El resto
// (dimensiones, EAN, PVP, criterio de la potencia y demás filas secundarias) va
// en los detalles desplegables de la tarjeta. La comparación sigue mostrando la
// lista completa.
const cardFieldKeys={
  cpu:['socket','cores','threads','tdpW','boostGhz'],
  gpu:['memory','psuMin','connector','tdpW','boostMhz'],
  board:['socket','form','memory','dimmSlots','wifi','nvmeSlots'],
  ram:['memory','capacityGb','moduleCount','testedMt','cas','profiles'],
  ssd:['capacity','storage'],
  psu:['watts','efficiency','atxVersion','modular','connectors'],
  case:['forms','psuForms','maxGpu','maxCooler','driveBays25','driveBays35'],
  cooler:['sockets','height','ramMax','radiatorClass']
};
export function realCardRows(part){
  if(!part||!compareFields[part.type])return [];
  const keys=new Set(cardFieldKeys[part.type]);
  return compareFields[part.type].filter(([,key])=>keys.has(key)).map(([label,key,unit])=>[label,specCellValue(part,key,unit)]);
}
export function realDetailRows(part){
  if(!part||!compareFields[part.type])return [];
  const keys=new Set(cardFieldKeys[part.type]);
  return compareFields[part.type].filter(([,key])=>!keys.has(key)).map(([label,key,unit])=>[label,specCellValue(part,key,unit)]);
}
export function realComparison(ids){
  if(!Array.isArray(ids)||ids.length===0||ids.length>realCompareLimit||new Set(ids).size!==ids.length)return null;
  const parts=ids.map(id=>byId.get(id));
  const type=parts[0]?.type;
  if(!type||!parts.every(part=>part?.type===type))return null;
  const rows=[
    ['Referencia',parts.map(part=>part.reference)],
    ['Año de lanzamiento',parts.map(part=>compareValue(part.year))],
    ...compareFields[type].map(([label,key,unit])=>[label,parts.map(part=>specCellValue(part,key,unit))])
  ];
  return {type,parts,rows};
}
export function realShoppingList(selection){
  const safe=normalizeRealSelection(selection);
  const slots=realSlotsFor(safe);
  const items=slots.map(slot=>[slot,byId.get(safe[slot])]).filter(([,part])=>Boolean(part));
  const {issues,warnings,count}=realChecks(safe);
  const bios=realBiosEvidence(safe);
  return [
    'PiezaClave · Lista de componentes reales',
    'Sin precios ni disponibilidad de tiendas.',
    '',
    ...(count<realBuildTypes.length?['Montaje incompleto · '+count+' de '+realBuildTypes.length+' piezas.']:[]),
    ...items.flatMap(([slot,p])=>['- '+(slot===secondaryStorageSlot?'2.ª unidad: ':'')+p.brand+' '+p.model+' · '+p.reference,'  '+p.source]),
    '',
    ...(issues.length?['Incompatibilidades detectadas:',...issues.map(issue=>'- '+issue)]:['Sin conflictos en las comprobaciones básicas.']),
    ...(warnings.length?['Datos por comprobar:',...warnings.map(note=>'- '+note)]:[]),
    ...(bios?['Lista oficial de CPU y BIOS de '+bios.brand+': '+bios.source]:[]),
    '',
    'Espacio nominal en la caja:',
    ...realClearances(safe).map(row=>'- '+({gpu:'Tarjeta gráfica (longitud)',psu:'Fuente',cooler:'Refrigeración'}[row.type])+': '+realClearanceLabel(row)),
    ...realClearances(safe,{bottomFan:true}).filter(row=>row.type==='psu'&&row.limitMm!==null)
      .map(row=>'- Fuente con ventilador inferior: '+realClearanceLabel(row)),
    'Verifica BIOS, QVL, holguras con cables y refrigeración antes de comprar.',
    ''
  ].join('\n');
}
const mdCell=value=>String(value).replace(/[|\\]/g,ch=>'\\'+ch);
export function realMarkdownList(selection){
  const safe=normalizeRealSelection(selection);
  const slots=realSlotsFor(safe);
  const rows=slots.map(slot=>[slot,byId.get(safe[slot])]).filter(([,part])=>Boolean(part));
  const {issues,warnings,count}=realChecks(safe);
  const bios=realBiosEvidence(safe);
  const lines=[
    '### Montaje de PC · PiezaClave',
    '',
    ...(count<realBuildTypes.length?['*Montaje incompleto: '+count+' de '+realBuildTypes.length+' piezas principales.*','']:[]),
    '| Categoría | Componente | Referencia |',
    '| --- | --- | --- |',
    ...rows.map(([slot,p])=>'| '+mdCell(slotLabels[slot])+' | ['+mdCell(p.brand+' '+p.model)+']('+p.source+') | `'+mdCell(p.reference)+'` |'),
    ''
  ];
  if(issues.length){
    lines.push('**Incompatibilidades detectadas:**',...issues.map(issue=>'- '+issue),'');
  }else{
    lines.push('**Compatibilidad:** Sin conflictos en las comprobaciones básicas.','');
  }
  if(warnings.length){
    lines.push('**Datos por comprobar:**',...warnings.map(note=>'- '+note),'');
  }
  if(bios)lines.push('Lista oficial de CPU y BIOS ('+bios.brand+'): '+bios.source,'');
  lines.push('*Sin precios ni disponibilidad de tiendas. Generado con PiezaClave.*','');
  return lines.join('\n');
}
export const realPageSize=12;
export const realEras=Object.freeze({
  '2016-2019':[2016,2019],'2020-2022':[2020,2022],'2023-2026':[2023,2026]
});
function catalogScore(index,needle,phrase,terms){
  if(!terms.length)return 0;
  if(needle===index.ref)return 100;
  if(needle===index.model||needle===index.label)return 90;
  if(needle.length>=5&&(index.ref.startsWith(needle)||index.model.startsWith(needle)))return 70;
  if(index.text.includes(phrase))return 50;
  if(needle.length>=5&&(index.ref.includes(needle)||index.model.includes(needle)||index.label.includes(needle)))return 40;
  return terms.every(term=>index.text.includes(term)||(term.length>=5&&(index.ref.includes(term)||index.model.includes(term))))?20:-1;
}
const orderByName=(a,b)=>(a.brand+' '+a.model).localeCompare(b.brand+' '+b.model,'es',{numeric:true});
const storageFilters={
  nvme:format=>format?.startsWith('NVMe '),
  'nvme-2230':format=>format==='NVMe 2230',
  'nvme-2242':format=>format==='NVMe 2242',
  'sata-m2':format=>format==='M.2 SATA 2280',
  'sata-25':format=>format==='SATA 2.5',
  'sata-35':format=>format==='SATA 3.5'
};
const gpuConnectorFilters=new Set(['none','6-pin','8-pin','8+6-pin','2x8-pin','3x8-pin','16-pin','unknown']);
export function nominalStorageGb(part){
  const value=part.spec?.capacity;
  if(typeof value!=='string')return null;
  const parsed=/^(\d+(?:[.,]\d+)?)\s*(GB|TB)$/i.exec(value.trim());
  if(!parsed)return null;
  const amount=Number(parsed[1].replace(',','.'))*(parsed[2].toUpperCase()==='TB'?1000:1);
  return Number.isFinite(amount)&&amount>0?amount:null;
}
export function filterRealParts(query,type='',{brand='',era='',selectableOnly=false,order='',storage='',minStorageGb,minPsuWatts,psuForm,gpuMaxLength,gpuConnector,caseBoardForm,caseMinGpuRoom,coolingKind,maxAirHeight,radiatorSize,boardSocket,boardMemory,boardForms,ramGeneration,minRamGb,maxRamHeight,ramModuleCount,maxRamModules,maxPsuLength,casePsuMode,casePsuLimit}={}){
  const validBoardForms=['E-ATX','ATX','mATX','Mini-ITX'];
  const formats=type==='board'&&Array.isArray(boardForms)?boardForms.filter(form=>validBoardForms.includes(form)):[];
  const socket=type==='board'&&['AM4','AM5','LGA1151','LGA1200','LGA1700','LGA1851'].includes(boardSocket)?boardSocket:null;
  const memory=type==='board'&&['DDR4','DDR5'].includes(boardMemory)?boardMemory:null;
  const ramDdr=type==='ram'&&['DDR4','DDR5'].includes(ramGeneration)?ramGeneration:null;
  const minRam=type==='ram'&&Number.isFinite(minRamGb)&&minRamGb>=1?minRamGb:null;
  const ramModules=type==='ram'&&[1,2,4].includes(ramModuleCount)?ramModuleCount:null;
  const ramModuleLimit=type==='ram'&&Number.isInteger(maxRamModules)&&maxRamModules>0?maxRamModules:null;
  const ramHeight=type==='ram'&&Number.isFinite(maxRamHeight)&&maxRamHeight>=1?maxRamHeight:null;
  const cooling=type==='cooler'&&['air','liquid'].includes(coolingKind)?coolingKind:null;
  const maxHeight=cooling==='air'&&Number.isFinite(maxAirHeight)&&maxAirHeight>=1?maxAirHeight:null;
  const radiatorClass=cooling==='liquid'&&[120,240,280,360,420].includes(radiatorSize)?radiatorSize:null;
  const caseForm=type==='case'&&['E-ATX','ATX','mATX','Mini-ITX'].includes(caseBoardForm)?caseBoardForm:null;
  const minGpuRoom=type==='case'&&Number.isFinite(caseMinGpuRoom)&&caseMinGpuRoom>=1?caseMinGpuRoom:null;
  const minWatts=type==='psu'&&Number.isFinite(minPsuWatts)&&minPsuWatts>0?minPsuWatts:null;
  const form=type==='psu'&&['ATX','SFX','SFX-L'].includes(psuForm)?psuForm:null;
  const psuCase=type==='psu'&&['case','bottom'].includes(casePsuMode)?casePsuLimit:null;
  const psuCaseForms=psuCase?.forms??[];
  const validLength=value=>Number.isFinite(value)&&value>0?value:Infinity;
  const psuMax=type==='psu'?Math.min(validLength(maxPsuLength),validLength(casePsuMode==='bottom'?psuCase?.withBottomFan:psuCase?.length)):Infinity;
  const minCapacity=type==='ssd'&&Number.isFinite(minStorageGb)&&minStorageGb>0?minStorageGb:null;
  const storageMatch=type==='ssd'&&Object.hasOwn(storageFilters,storage)?storageFilters[storage]:null;
  const maxLength=type==='gpu'&&Number.isFinite(gpuMaxLength)&&gpuMaxLength>=1?gpuMaxLength:null;
  const connector=type==='gpu'&&gpuConnectorFilters.has(gpuConnector)?gpuConnector:null;
  const phrase=normalize(query).trim(), needle=compact(phrase);
  const terms=phrase.split(/\s+/).filter(Boolean);
  const bounds=Object.hasOwn(realEras,era)?realEras[era]:null;
  // Una secuencia numérica del SKU puede coincidir con otra GPU.
  const gpuQuery=/^(?:rtx|gtx|rx)\s*\d{3,4}$/.test(phrase);
  const candidates=realProducts.filter(p=>
    (!gpuQuery||p.type!=='gpu'||searchIndex.get(p.id).model.includes(needle))&&
    (!type||p.type===type)&&(!brand||p.brand===brand)&&(!selectableOnly||!p.browseOnly)&&(!storageMatch||storageMatch(p.spec?.storage))&&
    (minCapacity===null||(nominalStorageGb(p)??0)>=minCapacity)&&
    (minWatts===null||(Number.isFinite(p.spec?.watts)&&p.spec.watts>=minWatts))&&
    (form===null||p.spec?.form===form)&&
    (!psuCaseForms.length||psuCaseForms.includes(p.spec?.form))&&
    (psuMax===Infinity||(Number.isFinite(p.spec?.length)&&p.spec.length<=psuMax))&&
    (caseForm===null||p.spec?.forms?.includes(caseForm))&&
    (socket===null||p.spec?.socket===socket)&&(memory===null||p.spec?.memory===memory)&&
    (!formats.length||formats.includes(p.spec?.form))&&
    (ramDdr===null||p.spec?.memory===ramDdr)&&
    (ramModules===null||p.spec?.moduleCount===ramModules)&&
    (ramModuleLimit===null||(Number.isInteger(p.spec?.moduleCount)&&p.spec.moduleCount>0&&p.spec.moduleCount<=ramModuleLimit))&&
    (minRam===null||(Number.isFinite(p.spec?.capacityGb)&&p.spec.capacityGb>=minRam))&&
    (ramHeight===null||(Number.isFinite(p.spec?.heightMm)&&p.spec.heightMm<=ramHeight))&&
    (cooling!=='air'||(!p.spec?.radiatorClass&&Number.isFinite(p.spec?.height)&&p.spec.height>0))&&
    (cooling!=='liquid'||(Number.isFinite(p.spec?.radiatorClass)&&p.spec.radiatorClass>0))&&
    (maxHeight===null||p.spec.height<=maxHeight)&&
    (radiatorClass===null||p.spec.radiatorClass===radiatorClass)&&
    (minGpuRoom===null||(Number.isFinite(p.spec?.maxGpu)&&p.spec.maxGpu>=minGpuRoom))&&
    (era==='unknown'?!p.year:!bounds||(p.year>=bounds[0]&&p.year<=bounds[1]))&&
    (maxLength===null||(Number.isFinite(p.spec?.length)&&p.spec.length<=maxLength))&&
    (connector===null||p.spec?.connector===(connector==='unknown'?undefined:connector)));
  const matches=candidates.map(part=>({part,score:catalogScore(searchIndex.get(part.id),needle,phrase,terms)})).filter(x=>x.score>=0);
  if(order==='newest')matches.sort((a,b)=>(b.part.year??0)-(a.part.year??0)||orderByName(a.part,b.part));
  else if(order==='name')matches.sort((a,b)=>orderByName(a.part,b.part));
  else if(terms.length)matches.sort((a,b)=>b.score-a.score);
  return matches.map(x=>x.part);
}
export const realBuildParam='montaje-real';
// Versión 1: las ocho categorías. Versión 2: añade la unidad secundaria al final.
// Sin unidad secundaria se sigue generando la versión 1 para no romper enlaces.
export function parseRealBuildCode(code){
  if(typeof code!=='string'||code.length>512)return null;
  const [version,...ids]=code.split('.');
  const slots=version==='1'?realBuildTypes:version==='2'?realBuildSlots:null;
  if(!slots||ids.length!==slots.length)return null;
  for(const [index,slot] of slots.entries()){
    if(ids[index]===emptySlot&&slot!==secondaryStorageSlot)continue;
    if(!selectablePart(ids[index],slot))return null;
  }
  return Object.fromEntries(slots.map((slot,index)=>[slot,ids[index]]));
}
export function serializeRealBuildCode(selection){
  const secondary=hasSecondaryStorage(selection);
  const code=[secondary?'2':'1',...(secondary?realBuildSlots:realBuildTypes).map(slot=>selection?.[slot]??'')].join('.');
  return parseRealBuildCode(code)?code:null;
}
const realBuildFileFormat='PiezaClave-montaje-real';
export const realBuildFileLimit=4096;
export function serializeRealBuildFile(selection){
  const code=serializeRealBuildCode(selection);
  return code?JSON.stringify({format:realBuildFileFormat,version:1,code},null,2):null;
}
export function parseRealBuildFile(text){
  if(typeof text!=='string'||text.length>realBuildFileLimit)return null;
  try{
    const data=JSON.parse(text);
    if(data?.format!==realBuildFileFormat||data.version!==1)return null;
    return parseRealBuildCode(data.code);
  }catch{return null;}
}
export function realBuildDiff(first,second){
  const a=parseRealBuildCode(serializeRealBuildCode(first));
  const b=parseRealBuildCode(serializeRealBuildCode(second));
  if(!a||!b)return null;
  const slots=realSlotsFor(a,b);
  const differences=slots.filter(type=>a[type]!==b[type]).map(type=>({
    type,from:byId.get(a[type]),to:byId.get(b[type])
  }));
  return {differences,total:slots.length,checksA:realChecks(a),checksB:realChecks(b)};
}
export function normalizeRealSavedBuilds(input){
  if(!Array.isArray(input))return [];
  const entries=[], names=new Set();
  for(const entry of input.slice(0,50)){
    const name=normalizeBuildName(entry?.name), key=buildNameKey(name);
    if(!name||names.has(key)||!parseRealBuildCode(entry?.code))continue;
    names.add(key);
    entries.push({name,code:entry.code});
    if(entries.length>=savedBuildLimit)break;
  }
  return entries;
}
export function catalogBuildUrl(selection,from){
  const code=serializeRealBuildCode(selection);
  if(!code)return null;
  try{
    const url=new URL(from);
    if(!['http:','https:'].includes(url.protocol))return null;
    url.search='';
    url.searchParams.set(realBuildParam,code);
    url.hash='real-build-title';
    return url.href;
  }catch{return null;}
}
export const realCompareParam='comparar-piezas';
export function parseRealCompareCode(code){
  if(typeof code!=='string'||code.length>360)return null;
  const [version,...ids]=code.split('.');
  if(version!=='1'||ids.length<2||ids.length>realCompareLimit||new Set(ids).size!==ids.length)return null;
  const type=byId.get(ids[0])?.type;
  return type&&ids.every(id=>byId.get(id)?.type===type)?ids:null;
}
export function catalogComparisonUrl(ids,from){
  if(!Array.isArray(ids)||ids.length<2||ids.length>realCompareLimit||!ids.every(id=>typeof id==='string'))return null;
  const code=['1',...ids].join('.');
  if(!parseRealCompareCode(code))return null;
  try{
    const url=new URL(from);
    if(!['http:','https:'].includes(url.protocol))return null;
    url.search='';
    url.searchParams.set(realCompareParam,code);
    url.hash='real-comparison';
    return url.href;
  }catch{return null;}
}
export function catalogPartUrl(id,from){
  if(!byId.has(id))return null;
  try{
    const url=new URL(from);
    if(!['http:','https:'].includes(url.protocol))return null;
    url.search='';
    url.searchParams.set('pieza',id);
    url.hash='catalogo-real';
    return url.href;
  }catch{return null;}
}

// Se compara el montaje completo para conservar los conflictos de otras categorías.
export function previewPartChange(selection,id,current=realChecks(selection),{slot}={}){
  const part=byId.get(id);
  if(!part||part.browseOnly)return null;
  const target=slot&&slotPartType(slot)===part.type?slot:part.type;
  if(selection[target]===id)return null;
  const next={...selection,[target]:id};
  const after=realChecks(next);
  return {
    next,
    resolved:current.issues.filter(issue=>!after.issues.includes(issue)),
    introduced:after.issues.filter(issue=>!current.issues.includes(issue)),
    remaining:after.issues.filter(issue=>current.issues.includes(issue)),
    warnings:after.warnings,
    incomplete:after.count<realBuildTypes.length
  };
}

// Group only filtered results. Family labels never replace product IDs or specifications.
function familyName({type,brand,model,spec}){
  if(type==='gpu'){
    const chip=model.match(/\b(RTX|GTX|GT|RX|Arc)\s*([AB]?\d{3,4})(\s*(?:XTX|XT|GRE|Ti(?:\s*SUPER)?|SUPER))?\b/i);
    if(chip){
      const series=chip[1].toUpperCase();
      const line=series==='RX'?'AMD Radeon RX':series==='ARC'?'Intel Arc':'NVIDIA GeForce '+series;
      const suffix=(chip[3]||'').trim().toUpperCase().replace(/^TI\s*/,'Ti ').trim();
      return [line,chip[2].toUpperCase(),suffix].filter(Boolean).join(' ');
    }
  }
  let name=model;
  switch(type){
    case 'cpu':
      name=model.replace(/(\d{3,5})(?:KF|K|F|T|KS|X3D|XT|X|G|GE)$/i,'$1');
      break;
    case 'board':
      name=model.replace(/\s*\(rev\. [^)]+\)$/i,'').replace(/\s+(?:WIFI|WI-FI)(?:6E?|7)?$/i,'');
      break;
    case 'ram':
      name=model.replace(/\s+\d+\s*GB\b.*/i,'');
      if(name!==model && spec.memory && !name.includes(spec.memory))name+=' '+spec.memory;
      break;
    case 'ssd':
      name=model.replace(/\s+\d+(?:[.,]\d+)?\s*(?:TB|GB)\b/i,'');
      break;
    case 'psu':
      name=model.replace(new RegExp(spec.watts+'(?:\\s*W)?(?!\\d)','i'),'').replace(/-($| )/,'$1');
      break;
    case 'case':
    case 'cooler':
      name=model.replace(/\s+(?:negr[oa]|blanc[oa]|black|white)\b/i,'');
      break;
  }
  return brand+' '+(name.trim().replace(/ +/g,' ')||model);
}

export function groupRealFamilies(parts){
  const families=new Map();
  for(const part of parts){
    const name=familyName(part);
    const key=part.type+':'+name.toLowerCase();
    if(!families.has(key))families.set(key,{key,name,type:part.type,variants:[]});
    families.get(key).variants.push(part);
  }
  return [...families.values()];
}
