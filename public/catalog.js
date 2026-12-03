// Productos, comercios, precios y stock ficticios. No representan ofertas reales.
export const categories={cpu:'Procesador',gpu:'Tarjeta gráfica',board:'Placa base',ram:'Memoria RAM',ssd:'Almacenamiento',psu:'Fuente',case:'Caja',cooler:'Disipador'};
export const stores=[
  {id:'a',name:'Tienda demo A',shipping:695},
  {id:'b',name:'Tienda demo B',shipping:495},
  {id:'c',name:'Tienda demo C',shipping:995}
];
const p=(id,type,name,spec,euros)=>({id,type,name,spec, offers:euros.map((e,i)=>({store:stores[i].id,cents:Math.round(e*100),available:e>0}))});
export const products=[
  p('cpu4','cpu','Core Demo 4 · AM4',{socket:'AM4',tier:2,watts:65},[119,114,125]),
  p('cpu5','cpu','Core Demo 5 · AM5',{socket:'AM5',tier:3,watts:105},[184,189,178]),
  p('gpu1','gpu','Pixel 8 Demo',{tier:2,vram:8,length:240,watts:165,psuMin:500,connector:'PCIe 8 pines'},[269,259,272]),
  p('gpu2','gpu','Pixel 16 Demo',{tier:3,vram:16,length:315,watts:260,psuMin:700,connector:'PCIe 8 pines ×2'},[419,429,409]),
  p('mb4','board','Placa Demo A4',{socket:'AM4',memory:'DDR4',form:'mATX',nvme:true},[89,92,87]),
  p('mb5','board','Placa Demo B5',{socket:'AM5',memory:'DDR5',form:'ATX',nvme:true},[137,139,147]),
  p('ram4','ram','Kit Demo 16 GB',{memory:'DDR4',gb:16},[31,29,34]),
  p('ram5','ram','Kit Demo 32 GB',{memory:'DDR5',gb:32},[76,72,75]),
  p('ssd1','ssd','SSD Demo 1 TB',{gb:1000,bus:'NVMe'},[57,55,58]),
  p('ssd2','ssd','SSD Demo 2 TB',{gb:2000,bus:'NVMe'},[94,0,89]),
  p('psu5','psu','Fuente Demo 550 W',{watts:550,connector:['PCIe 8 pines']},[62,59,67]),
  p('psu7','psu','Fuente Demo 750 W',{watts:750,connector:['PCIe 8 pines','PCIe 8 pines ×2']},[82,86,84]),
  p('boxS','case','Caja Demo Compacta',{forms:['mATX'],maxGpu:300,maxCooler:150},[59,62,56]),
  p('boxL','case','Caja Demo Torre',{forms:['mATX','ATX'],maxGpu:350,maxCooler:170},[72,75,69]),
  p('coolS','cooler','Disipador Demo 140',{sockets:['AM4','AM5'],height:140,maxWatts:95},[25,27,24]),
  p('coolL','cooler','Disipador Demo 158',{sockets:['AM4','AM5'],height:158,maxWatts:150},[37,39,38])
];
export const presets={
  base:{cpu:'cpu4',gpu:'gpu1',board:'mb4',ram:'ram4',ssd:'ssd1',psu:'psu5',case:'boxS',cooler:'coolS'},
  alto:{cpu:'cpu5',gpu:'gpu2',board:'mb5',ram:'ram5',ssd:'ssd2',psu:'psu7',case:'boxL',cooler:'coolL'}
};
export const prebuilts=[
  {id:'p1',name:'PC Brisa (demo)',store:'b',cents:75900,available:true,cpu:2,gpu:2,ram:16,ssd:1000},
  {id:'p2',name:'PC Órbita (demo)',store:'a',cents:112900,available:true,cpu:3,gpu:3,ram:32,ssd:2000},
  {id:'p3',name:'PC Senda (demo)',store:'c',cents:98900,available:true,cpu:3,gpu:3,ram:16,ssd:1000},
  {id:'p4',name:'PC Delta (demo)',store:'c',cents:69900,available:true,cpu:2,gpu:2,ram:16,ssd:null}
];
