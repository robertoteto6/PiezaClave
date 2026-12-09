// Variantes de sobremesa documentadas. La selección solo usa campos verificados.
const part=(id,type,brand,model,reference,source,spec,summary,year,browseOnly=false)=>({
  id,type,brand,model,reference,source,spec,summary,...(year?{year}:{}),...(browseOnly?{browseOnly:true}:{})
});
const board=(id,brand,model,source,socket,memory,form,sizes,year,only=false,platform,sataPorts,sataM2Sizes,dimmSlots)=>part(
  id,'board',brand,model,model,source,{socket,memory,form,storage:sizes.map(size=>'NVMe '+size),...(platform?{platform}:{}),...(sataPorts===undefined?{}:{sataPorts}),...(sataM2Sizes===undefined?{}:{sataM2Sizes}),...(dimmSlots===undefined?{}:{dimmSlots})},
  socket+' · '+memory+' · '+form+' · M.2 NVMe '+sizes.join('/')+(sataPorts===undefined?'':' · '+sataPorts+' puertos SATA')+(sataM2Sizes?.length?' · M.2 SATA '+sataM2Sizes.join('/') :''),year,only
);
const miniItxAm5=(id,brand,model,source,nvmeLinks,wifi)=>part(
  id,'board',brand,model,model,source,
  {socket:'AM5',memory:'DDR5',form:'Mini-ITX',storage:['NVMe 2280'],sataPorts:2,sataM2Sizes:[],dimmSlots:2,nvmeSlots:nvmeLinks.length,nvmeLinks,wifi},
  'AM5 · Mini-ITX · 2 DDR5 · '+nvmeLinks.length+' M.2 NVMe 2280 · 2 SATA · '+wifi
);
const intelMiniItx=(id,brand,model,source,socket,memory,sizes,sataPorts,nvmeLinks,wifi,sataSharingSource)=>part(
  id,'board',brand,model,model,source,
  {socket,memory,form:'Mini-ITX',storage:sizes.map(size=>'NVMe '+size),sataPorts,sataM2Sizes:sataSharingSource?[2280]:[],dimmSlots:2,nvmeSlots:nvmeLinks.length,nvmeLinks,wifi,
    ...(sataSharingSource?{sataM2DisabledPort:'SATA8',sataSharingSource}:{})},
  socket+' · Mini-ITX · 2 '+memory+' · '+nvmeLinks.length+' M.2 NVMe '+sizes.join('/')+' · '+sataPorts+' SATA · '+wifi+
    (sataSharingSource?' · M.2 SATA 2280 en M2_2 desactiva SATA8':'')
);
const ram=(id,brand,model,reference,source,memory,summary,year)=>part(
  id,'ram',brand,model,reference,source,{memory},summary,year
);
const ramMeasured=(id,brand,model,reference,source,memory,summary,capacityGb,moduleCount,heightMm,testedMt,cas,profiles)=>part(
  id,'ram',brand,model,reference,source,
  {memory,capacityGb,moduleCount,heightMm,testedMt,cas,...(profiles?.length?{profiles}:{})},
  summary+' · '+String(heightMm).replace('.',',')+' mm'+(profiles?.length?' · '+profiles.join(' y '):'')
);
const profiledDdr5=(id,brand,model,reference,source,capacityGb,moduleCount,cas,heightMm,profiles,excludeIntel800=false)=>part(
  id,'ram',brand,model,reference,source,
  {memory:'DDR5',capacityGb,moduleCount,testedMt:6000,cas,heightMm,profiles,...(excludeIntel800?{excludeIntel800:true}:{})},
  moduleCount+' × '+capacityGb/moduleCount+' GB · DDR5 · perfil 6000 MT/s CL'+cas+' · '+heightMm+' mm · '+profiles.join(' y ')+
  (excludeIntel800?' · no compatible con Intel Core Ultra 100/200 ni chipset Intel serie 800':'')
);
const flare=(id,model,reference,slug,capacity,modules,cas,profiles,excludeIntel800)=>profiledDdr5(
  id,'G.Skill',model,reference,'https://www.gskill.com/specification/165/396/'+slug+'/'+reference+'-Specification',
  capacity,modules,cas,33,profiles,excludeIntel800
);
const ssd=(id,brand,model,reference,source,capacity,pcie,year,heatsink=false)=>part(
  id,'ssd',brand,model,reference,source,{storage:'NVMe 2280',capacity},
  capacity+' · M.2 2280 · NVMe PCIe '+pcie+(heatsink?' · con disipador':''),year
);
const sata=(id,brand,model,reference,source,capacity,year)=>part(
  id,'ssd',brand,model,reference,source,{storage:'SATA 2.5',capacity},capacity+' · 2,5 pulgadas · SATA',year
);
const compactNvme=(id,brand,model,reference,source,capacity,size,year)=>part(
  id,'ssd',brand,model,reference,source,{storage:'NVMe '+size,capacity},
  capacity+' · M.2 '+size+' · NVMe PCIe 4.0 · verifica el anclaje de '+(size===2230?'30':'42')+' mm',year
);
const sataM2=(id,brand,model,reference,source,capacity,year)=>part(
  id,'ssd',brand,model,reference,source,{storage:'M.2 SATA 2280',capacity},capacity+' · M.2 2280 SATA · requiere ranura SATA, no solo NVMe',year
);
const msi=model=>'https://www.msi.com/Motherboard/'+model+'/Specification';
const rog=model=>'https://rog.asus.com/es/motherboards/rog-strix/rog-strix-'+model+'-model/spec/';
const asrock=model=>'https://www.asrock.com/MB/AMD/'+encodeURIComponent(model)+'/index.es.asp';
const giga=model=>'https://www.gigabyte.com/es/Motherboard/'+model+'/sp';
const kpdf=model=>'https://www.kingston.com/datasheets/'+model+'.pdf';
const kit=(id,model,reference,doc,memory,capacityGb,moduleCount,testedMt,cas,heightMm,profiles)=>part(
  id,'ram','Kingston',model,reference,kpdf(doc),{memory,capacityGb,moduleCount,testedMt,cas,heightMm,profiles},
  moduleCount+' × '+(capacityGb/moduleCount)+' GB · '+memory+' · perfil de '+testedMt+' MT/s CL'+cas+' · '+profiles.join(' y ')+' · '+String(heightMm).replace('.',',')+' mm'
);
const samsung=model=>'https://www.samsung.com/es/support/model/'+model+'/';
const wd=name=>'https://documents.sandisk.com/content/dam/asset-library/es_es/assets/public/western-digital/product/internal-drives/wd-black-ssd/'+name+'.pdf';
const asusB760='https://dlcdnets.asus.com/pub/ASUS/mb/LGA1700/TUF_GAMING_B760-PLUS_WIFI_D4/E21224_TUF_GAMING_B760-PLUS_WIFI_D4_UM_WEB.pdf';
const asusB650='https://dlcdnets.asus.com/pub/ASUS/mb/Socket%20AM5/ROG_STRIX_B650E-F_GAMING_WIFI/E21240_ROG_STRIX_B650E-F_GAMING_WIFI_UM_V2_WEB.pdf';
const t500='https://uk.crucial.com/content/dam/crucial/ssd-products/t500/flyers/b2c/crucial-T500-b2c-product-flyer-en_combination.pdf#page=2';
const t700='https://media.bechtle.com/asrc/180712/1c4b3d4ee288fc9434f5175bf56070570/c3/-/5155009003ff4a289a0a84d361ec76e2/crucial-t700-ssd-1tb-data-sheet-1';
const p3plus='https://eu.crucial.com/content/dam/crucial/ssd-products/p3-plus/flyers/b2c/crucial-p3plus-productflyer-consumer.pdf#page=2';
const fire530='https://www.seagate.com/files/www-content/datasheets/pdfs/firecuda-530-ssd-DS2059-3-2112ES-es_ES.pdf#page=2';
const fire540='https://www.seagate.com/content/dam/seagate/en/content-fragments/products/datasheets/firecuda-540-ssd/firecuda-540-ssd-DS2120-2-2304-en_US.pdf#page=3';
const sn8100='https://documents.sandisk.com/content/dam/asset-library/es_es/assets/public/sandisk/product/internal-drives/wd-black-ssd/data-sheet-wd-black-sn8100-nvme-ssd.pdf#page=2';

// Solo combinaciones verificadas de esta revisión; las tablas de fabricante son más extensas.
const asrockCpuList=id=>'https://www.asrock.com/support/cpu.es.asp?s=AM4&u='+id;
const asrockBios=(model,for5600,for5700x3d)=>({
  source:asrock(model)+'#CPU',
  versions:{'ryzen-5600':for5600,'ryzen-5700x3d':for5700x3d},
  cpuSources:{'ryzen-5600':asrockCpuList(695),'ryzen-5700x3d':asrockCpuList(759)}
});
export const boardCpuEvidence={
  'asrock-b450m-pro4':asrockBios('B450M Pro4','P5.30','P8.01'),
  'asrock-b550m-pro4':asrockBios('B550M Pro4','P2.30','P3.20'),
  'asrock-x570-phantom-gaming-itx-tb3':{
    ...asrockBios('X570 Phantom Gaming-ITX/TB3','P3.50','P5.50'),
    source:'https://pg.asrock.com/mb/AMD/X570%20Phantom%20Gaming-ITXTB3/#CPU'
  },
  'asus-tuf-z490-plus-wifi':{
    source:'https://www.asus.com/us/supportonly/tuf%20gaming%20z490-plus%20%28wi-fi%29/helpdesk_cpu/',
    versions:{'intel-core-i5-11600k':'2207','intel-core-i7-11700k':'2207','intel-core-i9-11900k':'2207','intel-core-i9-10900k':'0321'}
  },
  'asus-b650ef-wifi':{
    source:'https://www.asus.com/uk/supportonly/rog%20strix%20b650e-f%20gaming%20wifi/helpdesk_cpu/',
    versions:{'ryzen-7600':'0602','ryzen-7800x3d':'1409','ryzen-9700x':'2613','ryzen-9800x3d':'2613'}
  }
};
export default [
  // Placas antiguas LGA1151: las familias del chipset se guardan por separado.
  board('asus-z270f','ASUS','ROG STRIX Z270F GAMING','https://rog.asus.com/motherboards/rog-strix/rog-strix-z270f-gaming-model/spec/','LGA1151','DDR4','ATX',[2242,2260,2280],2017,false,'intel-100-200'),
  board('msi-z390-a-pro','MSI','Z390-A PRO',msi('Z390-A-PRO'),'LGA1151','DDR4','ATX',[2242,2260,2280,22110],2018,false,'intel-300'),
  board('asrock-b450m-pro4','ASRock','B450M Pro4',asrock('B450M Pro4'),'AM4','DDR4','mATX',[2242,2260,2280],undefined,false,undefined,undefined,[2230,2242,2260,2280]),
  board('asrock-b550m-pro4','ASRock','B550M Pro4',asrock('B550M Pro4'),'AM4','DDR4','mATX',[2280],undefined,false,undefined,undefined,[2280]),
  board('asrock-b650m-pro-rs','ASRock','B650M Pro RS',asrock('B650M Pro RS'),'AM5','DDR5','mATX',[2260,2280]),
  board('asrock-b850-steel-legend-wifi','ASRock','B850 Steel Legend WiFi',asrock('B850 Steel Legend WiFi'),'AM5','DDR5','ATX',[2230,2260,2280],2025),
  board('asus-b550f-wifi-ii','ASUS','ROG STRIX B550-F GAMING WIFI II',rog('b550-f-gaming-wifi-ii'),'AM4','DDR4','ATX',[2242,2260,2280,22110],undefined,false,undefined,6,[2242,2260,2280,22110]),
  board('asus-b650ef-wifi','ASUS','ROG STRIX B650E-F GAMING WIFI',asusB650,'AM5','DDR5','ATX',[2242,2260,2280,22110],2022),
  board('asus-tuf-b760-plus-wifi-d4','ASUS','TUF GAMING B760-PLUS WIFI D4',asusB760,'LGA1700','DDR4','ATX',[2242,2260,2280,22110],2023),
  board('asus-tuf-b760m-plus-wifi-d4','ASUS','TUF GAMING B760M-PLUS WIFI D4','https://www.asus.com/motherboards-components/motherboards/tuf-gaming/tuf-gaming-b760m-plus-wifi-d4/techspec/','LGA1700','DDR4','mATX',[2242,2260,2280],2023,false,undefined,4,undefined,4),
  board('gigabyte-b450-aorus-elite-v2','Gigabyte','B450 AORUS Elite V2 (rev. 1.x)',giga('B450-AORUS-Elite-V2-rev-1x'),'AM4','DDR4','ATX',[2242,2260,2280,22110]),
  board('gigabyte-b550-aorus-elite-ax-v2-r17','Gigabyte','B550 AORUS ELITE AX V2 (rev. 1.7)',giga('B550-AORUS-ELITE-AX-V2-rev-17'),'AM4','DDR4','ATX',[2242,2260,2280,22110]),
  board('gigabyte-b650-aorus-elite-ax-v2','Gigabyte','B650 AORUS ELITE AX V2',giga('B650-AORUS-ELITE-AX-V2'),'AM5','DDR5','ATX',[2280,2580,22110,25110]),
  board('gigabyte-z890-aorus-elite-wifi7','Gigabyte','Z890 AORUS ELITE WIFI7',giga('Z890-AORUS-ELITE-WIFI7'),'LGA1851','DDR5','ATX',[2280,2580,22110,25110],2024),
  board('msi-b550-tomahawk-wifi','MSI','MAG B550 TOMAHAWK WIFI',msi('MAG-B550-TOMAHAWK-WIFI'),'AM4','DDR4','ATX',[2242,2260,2280,22110],undefined,false,undefined,undefined,[2242,2260,2280,22110]),
  board('msi-b650-tomahawk-wifi','MSI','MAG B650 TOMAHAWK WIFI',msi('MAG-B650-TOMAHAWK-WIFI'),'AM5','DDR5','ATX',[2260,2280,22110],undefined,false,undefined,6),
  board('msi-z790-a-wifi-ddr5','MSI','PRO Z790-A WIFI',msi('PRO-Z790-A-WIFI'),'LGA1700','DDR5','ATX',[2242,2260,2280,22110],undefined,false,undefined,undefined,[2242,2260,2280]),
  board('gigabyte-z790-aorus-elite-ax','Gigabyte','Z790 AORUS ELITE AX (rev. 1.x)',giga('Z790-AORUS-ELITE-AX-rev-1x'),'LGA1700','DDR5','ATX',[2280,22110],2022,false,undefined,6,[22110,2280],4),
  board('asus-prime-z790-p-wifi','ASUS','PRIME Z790-P WIFI','https://www.asus.com/motherboards-components/motherboards/prime/prime-z790-p-wifi/techspec/','LGA1700','DDR5','ATX',[2242,2260,2280,22110],2022,false,undefined,4,[2242,2260,2280,22110],4),
  board('msi-b860-tomahawk-wifi','MSI','MAG B860 TOMAHAWK WIFI',msi('MAG-B860-TOMAHAWK-WIFI'),'LGA1851','DDR5','ATX',[2242,2260,2280,22110],undefined,false,undefined,4),

  // Segunda tanda: más plataformas DDR4 históricas, AM5 y LGA1851.
  board('asus-prime-z370-a','ASUS','PRIME Z370-A','https://www.asus.com/es/motherboards-components/motherboards/prime/prime-z370-a/techspec/','LGA1151','DDR4','ATX',[2242,2260,2280],2017,false,'intel-300'),
  board('asrock-b365m-pro4','ASRock','B365M Pro4','https://download.asrock.com/Manual/B365M%20Pro4.pdf#page=8','LGA1151','DDR4','mATX',[2242,2260,2280],undefined,false,'intel-300'),
  board('gigabyte-ga-ab350-gaming-3','Gigabyte','GA-AB350-Gaming 3 (rev. 1.x)',giga('GA-AB350-Gaming-3-rev-1x'),'AM4','DDR4','ATX',[2242,2260,2280,22110],2017),
  board('msi-x370-gaming-pro-carbon','MSI','X370 GAMING PRO CARBON',msi('X370-GAMING-PRO-CARBON'),'AM4','DDR4','ATX',[2242,2260,2280,22110],2017),
  board('asrock-ab350-pro4','ASRock','AB350 Pro4',asrock('AB350 Pro4'),'AM4','DDR4','ATX',[2242,2260,2280],2017),
  board('asus-crosshair-vii-hero','ASUS','ROG CROSSHAIR VII HERO','https://rog.asus.com/es/motherboards/rog-crosshair/rog-crosshair-vii-hero-model/spec/','AM4','DDR4','ATX',[2242,2260,2280,22110],2018),
  board('gigabyte-x570-aorus-elite-r10','Gigabyte','X570 AORUS ELITE (rev. 1.0)',giga('X570-AORUS-ELITE-rev-10'),'AM4','DDR4','ATX',[2242,2260,2280,22110],2019),
  board('msi-b450-tomahawk-max','MSI','B450 TOMAHAWK MAX',msi('B450-TOMAHAWK-MAX'),'AM4','DDR4','ATX',[2242,2260,2280,22110]),
  intelMiniItx("asrock-b760m-itx-d4-wifi","ASRock","B760M-ITX/D4 WiFi","https://www.asrock.com/mb/Intel/B760M-ITXD4%20WiFi/index.es.asp","LGA1700","DDR4",[2280],4,["PCIe 4.0 ×4"],"Wi-Fi 6E"),
  intelMiniItx("msi-mpg-b760i-edge-wifi-ddr4","MSI","MPG B760I EDGE WIFI DDR4","https://jp.msi.com/Motherboard/MPG-B760I-EDGE-WIFI-DDR4/Specification","LGA1700","DDR4",[2280],4,["PCIe 4.0 ×4","PCIe 4.0 ×4"],"Wi-Fi 6E","https://download-2.msi.com/archive/mnu_exe/mb/MPGB760IEDGEWIFIDDR4.pdf#page=16"),
  intelMiniItx("msi-mpg-b760i-edge-wifi","MSI","MPG B760I EDGE WIFI","https://www.msi.com/Motherboard/MPG-B760I-EDGE-WIFI/Specification","LGA1700","DDR5",[2280],4,["PCIe 4.0 ×4","PCIe 4.0 ×4"],"Wi-Fi 6E","https://download.msi.com/archive/mnu_exe/mb/MPGB760IEDGEWIFI.pdf#page=16"),
  intelMiniItx("asus-rog-strix-b760-i-gaming-wifi","ASUS","ROG STRIX B760-I GAMING WIFI","https://rog.asus.com/es/motherboards/rog-strix/rog-strix-b760-i-gaming-wifi-model/spec/","LGA1700","DDR5",[2242,2260,2280],4,["PCIe 4.0 ×4","PCIe 4.0 ×4"],"Wi-Fi 6E"),
  intelMiniItx("gigabyte-b760i-aorus-pro-ddr4-r10","Gigabyte","B760I AORUS PRO DDR4 (rev. 1.0)","https://www.gigabyte.com/es/Motherboard/B760I-AORUS-PRO-DDR4-rev-1x/sp","LGA1700","DDR4",[2280],4,["PCIe 4.0 ×4/×2","PCIe 4.0 ×4/×2"],"Wi-Fi 6"),
  intelMiniItx("gigabyte-b760i-aorus-pro-ddr4-r11","Gigabyte","B760I AORUS PRO DDR4 (rev. 1.1)","https://www.gigabyte.com/es/Motherboard/B760I-AORUS-PRO-DDR4-rev-1x/sp","LGA1700","DDR4",[2280],4,["PCIe 4.0 ×4/×2","PCIe 4.0 ×4/×2"],"Wi-Fi 6E"),
  intelMiniItx("asus-rog-strix-b860-i-gaming-wifi","ASUS","ROG STRIX B860-I GAMING WIFI","https://rog.asus.com/es/motherboards/rog-strix/rog-strix-b860-i-gaming-wifi/spec/","LGA1851","DDR5",[2242,2260,2280],4,["PCIe 5.0 ×4","PCIe 4.0 ×4"],"Wi-Fi 7"),
  intelMiniItx("asrock-b860i-lightning-wifi","ASRock","B860I Lightning WiFi","https://pg.asrock.com/mb/Intel/B860I%20Lightning%20WiFi/index.es.asp","LGA1851","DDR5",[2280],3,["PCIe 5.0 ×4","PCIe 4.0 ×4"],"Wi-Fi 6E"),
  miniItxAm5("asrock-a620i-lightning-wifi","ASRock","A620I Lightning WiFi","https://pg.asrock.com/MB/AMD/A620I%20Lightning%20WiFi/index.es.asp",["PCIe 4.0 ×4","PCIe 3.0 ×4"],"Wi-Fi 6E"),
  miniItxAm5("asrock-b850i-lightning-wifi","ASRock","B850I Lightning WiFi","https://download.asrock.com/Manual/B850I%20Lightning%20WiFi_Spanish.pdf#page=8",["Hasta PCIe 5.0 ×4 según CPU","PCIe 4.0 ×4"],"Wi-Fi 6E"),
  miniItxAm5("msi-mpg-b850i-edge-ti-wifi","MSI","MPG B850I EDGE TI WIFI","https://es.msi.com/Motherboard/MPG-B850I-EDGE-TI-WIFI/Specification",["Hasta PCIe 5.0 ×4 según CPU","PCIe 4.0 ×4"],"Wi-Fi 7"),
  miniItxAm5("asus-rog-strix-b850-i-gaming-wifi","ASUS","ROG STRIX B850-I GAMING WIFI","https://rog.asus.com/motherboards/rog-strix/rog-strix-b850-i-gaming-wifi/spec/",["Hasta PCIe 5.0 ×4 según CPU","Hasta PCIe 5.0 ×4 según CPU"],"Wi-Fi 7"),
  miniItxAm5("gigabyte-b650i-ax-r10","Gigabyte","B650I AX (rev. 1.0)","https://www.gigabyte.com/es/Motherboard/B650I-AX-rev-10/sp",["PCIe 4.0 ×4/×2"],"Wi-Fi 6E"),
  miniItxAm5("gigabyte-b650i-ax-r11","Gigabyte","B650I AX (rev. 1.1)","https://www.gigabyte.com/Motherboard/B650I-AX-rev-11/sp",["PCIe 4.0 ×4/×2"],"Wi-Fi 6E"),
  miniItxAm5("gigabyte-b650i-ax-r12","Gigabyte","B650I AX (rev. 1.2)","https://www.gigabyte.com/es/Motherboard/B650I-AX-rev-12/sp",["PCIe 4.0 ×4/×2"],"Wi-Fi 6E"),
  board('asus-rog-strix-b650e-i-gaming-wifi','ASUS','ROG STRIX B650E-I GAMING WIFI',rog('b650e-i-gaming-wifi'),'AM5','DDR5','Mini-ITX',[2242,2260,2280],undefined,false,undefined,2,[],2),
  board('msi-mpg-b650i-edge-wifi','MSI','MPG B650I EDGE WIFI',msi('MPG-B650I-EDGE-WIFI'),'AM5','DDR5','Mini-ITX',[2260,2280],undefined,false,undefined,4,[],2),
  board('asrock-b650e-pg-itx-wifi','ASRock','B650E PG-ITX WiFi','https://pg.asrock.com/MB/AMD/B650E%20PG-ITX%20WiFi/index.es.asp','AM5','DDR5','Mini-ITX',[2280],undefined,false,undefined,2,[],2),
  // Esta placa AM4 usa orificios Intel LGA115X para el disipador: no aplicar la regla AM4 genérica.
  part('asrock-x570-phantom-gaming-itx-tb3','board','ASRock','X570 Phantom Gaming-ITX/TB3','X570 Phantom Gaming-ITX/TB3',
    'https://pg.asrock.com/mb/AMD/X570%20Phantom%20Gaming-ITXTB3/',
    {socket:'AM4',memory:'DDR4',form:'Mini-ITX',storage:['NVMe 2280'],sataPorts:4,sataM2Sizes:[],dimmSlots:2,
      coolerMount:['LGA1150','LGA1151','LGA1155','LGA1156'],
      coolerFit:{confirmed:['noctua-nh-u9s-chromax-black','noctua-nh-d9l-chromax-black','noctua-nh-l9x65-chromax-black','noctua-nh-d15-chromax-black'],
        rejected:['noctua-nh-u12s-redux','noctua-nh-u12a','noctua-nh-l12s','noctua-nh-d15-g2','noctua-nh-d15s-chromax-black']}},
    'AM4 · Mini-ITX · DDR4 · M.2 NVMe 2280 · 4 SATA · anclaje de disipador Intel LGA115x, no AM4',2019),
  board('msi-h410m-a-pro','MSI','H410M-A PRO',msi('H410M-A-PRO'),'LGA1200','DDR4','mATX',[2242,2260,2280],undefined,false,'intel-10-only'),
  board('asrock-b460m-pro4','ASRock','B460M Pro4','https://www.asrock.com/mb/Intel/B460M%20Pro4/index.asp','LGA1200','DDR4','mATX',[2242,2260,2280],undefined,false,'intel-10-only',6),
  board('asus-tuf-z490-plus-wifi','ASUS','TUF GAMING Z490-PLUS (WI-FI)','https://www.asus.com/es/motherboards-components/motherboards/all-series/tuf-gaming-z490-plus-wi-fi/techspec/','LGA1200','DDR4','ATX',[2280]),
  board('msi-mag-z490-tomahawk','MSI','MAG Z490 TOMAHAWK',msi('MAG-Z490-TOMAHAWK'),'LGA1200','DDR4','ATX',[2280],undefined,true),
  board('asus-prime-h510m-a','ASUS','PRIME H510M-A','https://dlcdnets.asus.com/pub/ASUS/mb/LGA1200/PRIME_H510M-A/E17772_PRIME_H510M-A_UM_WEB.pdf#page=11','LGA1200','DDR4','mATX',[2280],2021),
  board('asus-strix-b560-f-wifi','ASUS','ROG STRIX B560-F GAMING WIFI',rog('b560-f-gaming-wifi'),'LGA1200','DDR4','ATX',[2242,2260,2280],2021),
  board('gigabyte-b560m-ds3h-v2','Gigabyte','B560M DS3H V2 (rev. 1.x)',giga('B560M-DS3H-V2-rev-1x'),'LGA1200','DDR4','mATX',[2260,2280]),
  board('asrock-b560m-steel-legend','ASRock','B560M Steel Legend','https://www.asrock.com/MB/Intel/B560M%20Steel%20Legend/index.asp','LGA1200','DDR4','mATX',[2242,2260,2280,22110],2021,false,undefined,6),
  board('asus-proart-x870e-creator-wifi','ASUS','ProArt X870E-CREATOR WIFI','https://www.asus.com/es/motherboards-components/motherboards/proart/proart-x870e-creator-wifi/techspec/','AM5','DDR5','ATX',[2242,2260,2280,22110],2024,false,undefined,4),
  board('gigabyte-x870e-aorus-elite-wifi7-r10','Gigabyte','X870E AORUS ELITE WIFI7 (rev. 1.0/1.1)',giga('X870E-AORUS-ELITE-WIFI7-rev-10-11'),'AM5','DDR5','ATX',[2280,2580,22110,25110],2024,false,undefined,4),
  board('asrock-b860m-pro-rs-wifi','ASRock','B860M Pro RS WiFi','https://www.asrock.com/MB/Intel/B860M%20Pro%20RS%20WiFi/index.es.asp','LGA1851','DDR5','mATX',[2230,2242,2260,2280],2025,false,undefined,4),
  board('asrock-b860m-pro-a-wifi','ASRock','B860M Pro-A WiFi','https://www.asrock.com/MB/Intel/B860M%20Pro-A%20WiFi/index.es.asp','LGA1851','DDR5','mATX',[2230,2242,2260,2280],2025,false,undefined,4,undefined,4),
  board('msi-pro-z890-a-wifi','MSI','PRO Z890-A WIFI',msi('PRO-Z890-A-WIFI'),'LGA1851','DDR5','ATX',[2242,2260,2280,22110],2024,false,undefined,4),

  // Tercera tanda: placas AM5 e Intel Core Ultra con especificaciones de almacenamiento.
  board('asus-crosshair-x870e-dark-hero','ASUS','ROG CROSSHAIR X870E DARK HERO','https://rog.asus.com/es/motherboards/rog-crosshair/rog-crosshair-x870e-dark-hero/spec/','AM5','DDR5','ATX',[2242,2260,2280,22110],2026,false,undefined,4),
  board('asrock-x870e-nova-wifi','ASRock','X870E Nova WiFi','https://download.asrock.com/Manual/X870E%20Nova%20WiFi.pdf#page=8','AM5','DDR5','ATX',[2280],2024),
  board('asrock-x870-steel-legend-wifi','ASRock','X870 Steel Legend WiFi',asrock('X870 Steel Legend WiFi'),'AM5','DDR5','ATX',[2230,2260,2280],2024,false,undefined,4,undefined,4),
  board('gigabyte-b850-aorus-elite-wifi7-r1x','Gigabyte','B850 AORUS ELITE WIFI7 (rev. 1.x)',giga('B850-AORUS-ELITE-WIFI7-rev-1x'),'AM5','DDR5','ATX',[2280,2580,22110,25110],undefined,false,undefined,4),
  board('gigabyte-x870e-aorus-master-x3d-ice','Gigabyte','X870E AORUS MASTER X3D ICE',giga('X870E-AORUS-MASTER-X3D-ICE'),'AM5','DDR5','ATX',[2280,2580],undefined,false,undefined,2),
  board('msi-mag-x870-tomahawk-wifi','MSI','MAG X870 TOMAHAWK WIFI',msi('MAG-X870-TOMAHAWK-WIFI'),'AM5','DDR5','ATX',[2260,2280,22110],2024,false,undefined,4),
  part('msi-mag-x870e-tomahawk-max-wifi-pz','board','MSI','MAG X870E TOMAHAWK MAX WIFI PZ','MAG X870E TOMAHAWK MAX WIFI PZ',msi('MAG-X870E-TOMAHAWK-MAX-WIFI-PZ'),{socket:'AM5',memory:'DDR5',form:'ATX',storage:['NVMe 2260','NVMe 2280','NVMe 22110'],sataPorts:4},'AM5 · DDR5 · ATX con conectores traseros · M.2 NVMe · 4 puertos SATA. Requiere una caja compatible con conectores traseros.',undefined,true),
  board('asus-rog-strix-b850-e','ASUS','ROG STRIX B850-E GAMING WIFI','https://rog.asus.com/es/motherboards/rog-strix/rog-strix-b850-e-gaming-wifi/spec/','AM5','DDR5','ATX',[2242,2260,2280],2025,false,undefined,4),
  board('asus-rog-strix-z890-f','ASUS','ROG STRIX Z890-F GAMING WIFI','https://dlcdnets.asus.com/pub/ASUS/mb/LGA1851/ROG_STRIX_Z890-F_GAMING_WIFI/E24219_ROG_STRIX_Z890-F_GAMING_WIFI_EM_WEB.pdf#page=9','LGA1851','DDR5','ATX',[2242,2260,2280,22110],2024,false,undefined,4),
  board('msi-mpg-z890-carbon-wifi','MSI','MPG Z890 CARBON WIFI',msi('MPG-Z890-CARBON-WIFI'),'LGA1851','DDR5','ATX',[2260,2280,22110],2024,false,undefined,4),
  board('gigabyte-b860m-ds3h-wifi6e-r20','Gigabyte','B860M DS3H WIFI6E (rev. 2.0)',giga('B860M-DS3H-WIFI6E-rev-20'),'LGA1851','DDR5','mATX',[2280],undefined,false,undefined,4),
  board('asrock-z890-steel-legend-wifi','ASRock','Z890 Steel Legend WiFi','https://asrock.com/MB/Intel/Z890%20Steel%20Legend%20WiFi/index.es.asp','LGA1851','DDR5','ATX',[2230,2242,2260,2280],2024,false,undefined,4),

  // Cuarta tanda: B850/B860/X870/Z890 actuales (revisión 2026-12-08).
  board('asus-tuf-b850-plus-wifi','ASUS','TUF GAMING B850-PLUS WIFI','https://www.asus.com/motherboards-components/motherboards/tuf-gaming/tuf-gaming-b850-plus-wifi/techspec/','AM5','DDR5','ATX',[2242,2260,2280,22110],2025,false,undefined,4,undefined,4),
  board('msi-pro-b850-p-wifi','MSI','PRO B850-P WIFI',msi('PRO-B850-P-WIFI'),'AM5','DDR5','ATX',[2260,2280,22110],2025,false,undefined,4,undefined,4),
  board('msi-pro-b850m-a-wifi','MSI','PRO B850M-A WIFI',msi('PRO-B850M-A-WIFI'),'AM5','DDR5','mATX',[2260,2280],2025,false,undefined,4,undefined,4),
  board('gigabyte-b850-gaming-x-wifi6e','Gigabyte','B850 GAMING X WIFI6E',giga('B850-GAMING-X-WIFI6E'),'AM5','DDR5','ATX',[2280,2580,22110,25110],2025,false,undefined,4,undefined,4),
  board('asrock-b850-pro-rs','ASRock','B850 Pro RS','https://download.asrock.com/Manual/B850%20Pro%20RS%20WiFi.pdf','AM5','DDR5','ATX',[2230,2242,2260,2280],2025,false,undefined,4,undefined,4),
  board('asus-prime-b860-plus-wifi','ASUS','PRIME B860-PLUS WIFI','https://www.asus.com/motherboards-components/motherboards/prime/prime-b860-plus-wifi/techspec/','LGA1851','DDR5','ATX',[2242,2260,2280,22110],2025,false,undefined,4,undefined,4),
  board('asus-prime-b860m-a-wifi','ASUS','PRIME B860M-A WIFI','https://www.asus.com/motherboards-components/motherboards/prime/prime-b860m-a-wifi/techspec/','LGA1851','DDR5','mATX',[2242,2260,2280],2025,false,undefined,4,undefined,4),
  board('asus-tuf-b860-plus-wifi','ASUS','TUF GAMING B860-PLUS WIFI','https://www.asus.com/motherboards-components/motherboards/tuf-gaming/tuf-gaming-b860-plus-wifi/techspec/','LGA1851','DDR5','ATX',[2242,2260,2280,22110],2025,false,undefined,4,undefined,4),
  board('asus-rog-strix-b860-g-gaming-wifi','ASUS','ROG STRIX B860-G GAMING WIFI',"https://rog.asus.com/motherboards/rog-strix/rog-strix-b860-g-gaming-wifi/spec/",'LGA1851','DDR5','mATX',[2230,2242,2260,2280],2025,false,undefined,4,undefined,4),
  board('asus-rog-strix-b860-f-gaming-wifi','ASUS','ROG STRIX B860-F GAMING WIFI','https://rog.asus.com/motherboards/rog-strix/rog-strix-b860-f-gaming-wifi/spec/','LGA1851','DDR5','ATX',[2242,2260,2280,22110],2025,false,undefined,4,undefined,4),
  board('msi-pro-b860m-p','MSI','PRO B860M-P','https://download.msi.com/archive/mnu_exe/mb/PROB860M-PWIFI6E_PROB860M-P_English.pdf','LGA1851','DDR5','mATX',[2260,2280],2025,false,undefined,4,undefined,4),
  board('gigabyte-b860-gaming-x-wifi6e','Gigabyte','B860 GAMING X WIFI6E',giga('B860-GAMING-X-WIFI6E'),'LGA1851','DDR5','ATX',[2280,2580,22110,25110],2025,false,undefined,4,undefined,4),
  board('asus-rog-strix-x870-f-gaming-wifi','ASUS','ROG STRIX X870-F GAMING WIFI','https://rog.asus.com/motherboards/rog-strix/rog-strix-x870-f-gaming-wifi/spec/','AM5','DDR5','ATX',[2242,2260,2280,22110],2024,false,undefined,2,undefined,4),
  board('msi-pro-x870-p-wifi','MSI','PRO X870-P WIFI',msi('PRO-X870-P-WIFI'),'AM5','DDR5','ATX',[2260,2280,22110],2024,false,undefined,4,undefined,4),
  board('asus-tuf-z890-plus-wifi','ASUS','TUF GAMING Z890-PLUS WIFI','https://www.asus.com/us/motherboards-components/motherboards/tuf-gaming/tuf-gaming-z890-plus-wifi/techspec/','LGA1851','DDR5','ATX',[2242,2260,2280,22110],2024,false,undefined,4,[2242,2260,2280],4),
  board('asus-prime-z890-p-wifi','ASUS','PRIME Z890-P WIFI','https://www.asus.com/motherboards-components/motherboards/prime/prime-z890-p-wifi/techspec/','LGA1851','DDR5','ATX',[2242,2260,2280,22110],2024,false,undefined,4,[2242,2260,2280],4),
  board('msi-mag-z890-tomahawk-wifi','MSI','MAG Z890 TOMAHAWK WIFI',msi('MAG-Z890-TOMAHAWK-WIFI'),'LGA1851','DDR5','ATX',[2242,2260,2280,22110],2024,false,undefined,4,[2242,2260,2280],4),

  kit("kingston-fury-16-2666","FURY Beast 16 GB DDR4-2666","KF426C16BBK2/16","KF426C16BBK2_16","DDR4",16,2,2666,16,34,["XMP 2.0"]),
  kit("kingston-fury-64-3200","FURY Beast 64 GB DDR4-3200","KF432C16BBK2/64","KF432C16BBK2_64","DDR4",64,2,3200,16,34,["XMP 2.0"]),
  kit("kingston-fury-64-3600","FURY Beast 64 GB DDR4-3600","KF436C18BBK2/64","KF436C18BBK2_64","DDR4",64,2,3600,18,34,["XMP 2.0"]),
  kit("kingston-fury-128-3200","FURY Beast 128 GB DDR4-3200","KF432C16BBK4/128","KF432C16BBK4_128","DDR4",128,4,3200,16,34,["XMP 2.0"]),
  kit("kingston-fury-16-6000-cl36","FURY Beast 16 GB DDR5-6000 CL36","KF560C36BBEK2-16","KF560C36BBEK2-16","DDR5",16,2,6000,36,34.9,["EXPO","XMP 3.0"]),
  kit('kingston-fury-16-5600-cl36','FURY Beast 16 GB DDR5-5600 CL36','KF556C36BBEK2-16','KF556C36BBEK2-16','DDR5',16,2,5600,36,34.9,['EXPO','XMP 3.0']),
  kit("kingston-fury-64-6000-cl30","FURY Beast 64 GB DDR5-6000 CL30","KF560C30BBEK2-64","KF560C30BBEK2-64","DDR5",64,2,6000,30,34.9,["EXPO","XMP 3.0"]),
  kit("kingston-fury-renegade-96-6000-cl32","FURY Renegade 96 GB DDR5-6000 CL32","KF560C32RSK2-96","KF560C32RSK2-96","DDR5",96,2,6000,32,39.2,["XMP 3.0"]),
  kit("kingston-fury-rgb-32-6000-cl30","FURY Beast RGB 32 GB DDR5-6000 CL30","KF560C30BBEAK2-32","KF560C30BBEAK2-32","DDR5",32,2,6000,30,42.23,["EXPO","XMP 3.0"]),
  kit("kingston-fury-128-5600","FURY Beast 128 GB DDR5-5600","KF556C40BBK4-128","KF556C40BBK4-128","DDR5",128,4,5600,40,34.9,["XMP 3.0"]),
  kit('kingston-fury-32-3200','FURY Beast 32 GB DDR4-3200','KF432C16BBK2/32','KF432C16BBK2_32','DDR4',32,2,3200,16,34,['XMP 2.0']),
  kit('kingston-fury-32-5600','FURY Beast 32 GB DDR5-5600','KF556C40BBK2-32','KF556C40BBK2-32','DDR5',32,2,5600,40,34.9,['XMP 3.0']),
  kit('kingston-fury-32-5600-cl36','FURY Beast 32 GB DDR5-5600 CL36','KF556C36BBK2-32','KF556C36BBK2-32','DDR5',32,2,5600,36,34.9,['EXPO','XMP 3.0']),
  kit('kingston-fury-32-6000-cl30','FURY Beast 32 GB DDR5-6000 CL30','KF560C30BBEK2-32','KF560C30BBEK2-32','DDR5',32,2,6000,30,34.9,['EXPO','XMP 3.0']),
  kit('kingston-fury-64-6000','FURY Beast 64 GB DDR5-6000','KF560C36BBEK2-64','KF560C36BBEK2-64','DDR5',64,2,6000,36,34.9,['EXPO','XMP 3.0']),
  ramMeasured('corsair-vengeance-rgb-pro-sl-16-3600','Corsair','VENGEANCE RGB PRO SL 16 GB DDR4-3600','CMH16GX4M2D3600C18','https://www.corsair.com/es/es/p/memory/cmh16gx4m2d3600c18/vengeance-rgb-pro-sl-16gb-2x8gb-ddr4-dram-3600mhz-c18-memory-kit-a-black-cmh16gx4m2d3600c18','DDR4','2 × 8 GB · DDR4 · 3600 MT/s CL18',16,2,44,3600,18,["XMP 2.0"]),
  profiledDdr5('corsair-dominator-platinum-rgb-32-6000-cl30','Corsair','DOMINATOR PLATINUM RGB 32 GB DDR5-6000 CL30','CMT32GX5M2B6000Z30','https://www.corsair.com/ww/es/p/memory/cmt32gx5m2b6000z30/dominator-platinum-rgb-32gb-2x16gb-ddr5-dram-6000mt-s-c30-amd-expo-memory-kit-cmt32gx5m2b6000z30',32,2,30,56,['EXPO']),
  profiledDdr5('corsair-vengeance-32-6000-cl30','Corsair','VENGEANCE 32 GB DDR5-6000 CL30','CMK32GX5M2B6000Z30','https://www.corsair.com/es/es/p/memory/cmk32gx5m2b6000z30/vengeance-32gb-2x16gb-ddr5-dram-6000mt-s-cl30-amd-expo-memory-black-cmk32gx5m2b6000z30',32,2,30,35,['EXPO','XMP 3.0']),
  ram('gskill-sniper-x-32-3600-cl18','G.Skill','Sniper X 32 GB DDR4-3600 CL18','F4-3600C18D-32GSXAS','https://www.gskill.com/specification/165/359/1599790199/F4-3600C18D-32GSXAS-Specification','DDR4','2 × 16 GB · DDR4 · 3600 MT/s CL18'),
  kit('kingston-fury-32-3600','FURY Beast 32 GB DDR4-3600','KF436C18BBK2/32','KF436C18BBK2_32','DDR4',32,2,3600,18,34,['XMP 2.0']),
  ram('gskill-trident-z-neo-32-3600','G.Skill','Trident Z Neo 32 GB DDR4-3600','F4-3600C16D-32GTZNC','https://www.gskill.com/cn/specification/204/328/1562840211/F4-3600C16D-32GTZNC-Specification','DDR4','2 × 16 GB · DDR4 · 3600 MT/s CL16'),
  flare('gskill-flare-x5-32-6000','Flare X5 32 GB DDR5-6000 CL36','F5-6000J3636F16GX2-FX5','1662622664',32,2,36,['EXPO','XMP 3.0']),
  flare('gskill-flare-x5-32-6000-cl32','Flare X5 32 GB DDR5-6000 CL32','F5-6000J3238F16GX2-FX5','1661410273',32,2,32,['EXPO','XMP 3.0']),
  flare('gskill-flare-x5-32-6000-cl30-gh2','Flare X5 32 GB DDR5-6000 CL30 GH2','F5-6000J3038F16GH2-FX5','1765260340',32,2,30,['EXPO'],true),
  flare('gskill-flare-x5-16-6000-cl36','Flare X5 16 GB DDR5-6000 CL36','F5-6000J3636F16GX1-FX5','1770272894',16,1,36,['EXPO','XMP 3.0']),
  flare('gskill-flare-x5-64-6000-cl36','Flare X5 64 GB DDR5-6000 CL36','F5-6000J3636F32GX2-FX5','1730883223',64,2,36,['EXPO','XMP 3.0']),
  ram('gskill-trident-z5-neo-rgb-32-6000-cl30','G.Skill','Trident Z5 Neo RGB White 32 GB DDR5-6000 CL30','F5-6000J3036F16GX2-TZ5NRW','https://www.gskill.com/product/165/390/1692584545/F5-6000J3036F16GX2-TZ5NRW','DDR5','2 × 16 GB · DDR5 · 6000 MT/s CL30 · EXPO'),
  // Date source (white 6400 CL32 32 GB): https://www.gskill.com/community/1502239313/1692699365/G.SKILL-Announces-New-DDR5-6400-Memory-Kits-for-AMD-AM5-Platform
  ram('gskill-trident-z5-neo-rgb-white-32-6400','G.Skill','Trident Z5 Neo RGB White 32 GB DDR5-6400','F5-6400J3239G16GX2-TZ5NRW','https://www.gskill.com/specification/165/390/1692585385/F5-6400J3239G16GX2-TZ5NRW-Specification','DDR5','2 × 16 GB · DDR5 · 6400 MT/s CL32 · EXPO',2023),
  // Date source (initial Flare X5X spec 6000 CL36 32 GB): https://www.gskill.com/community/1502239313/1788247311/G.SKILL-Launches-Flare-X5X-Series-DDR5-Memory-with-AMD-EXPO-Technology%3A-Featuring-Ultra-Low-Latency
  ram('gskill-flare-x5x-32-6000','G.Skill','Flare X5X 32 GB DDR5-6000','F5-6000A3636F16GX2-FX5XK','https://www.gskill.com/product/165/467/1792049808/F5-6000A3636F16GX2-FX5XK','DDR5','2 × 16 GB · DDR5 · 6000 MT/s CL36 · EXPO',2026),
  ram('gskill-sniper-x-16-3600','G.Skill','Sniper X 16 GB DDR4-3600','F4-3600C19D-16GSXK','https://www.gskill.com/community/1502239323/1532399960/G.SKILL-SNIPER-X-DDR4-3600-2x8GB-memory-receives-the-Great-Value-award-from-Techpowerup','DDR4','2 × 8 GB · DDR4 · 3600 MT/s CL19',2018),
  ram('gskill-trident-z5-rgb-32-6000','G.Skill','Trident Z5 RGB 32 GB DDR5-6000','F5-6000J3636F16GX2-TZ5RK','https://www.gskill.com/product/165/374/1640229752/F5-6000J3636F16GX2-TZ5RK-F5-6000J3636F16GA2-TZ5RK','DDR5','2 × 16 GB · DDR5 · 6000 MT/s CL36'),
  ram('crucial-ddr5-32-5600','Crucial','UDIMM 32 GB DDR5-5600','CT2K16G56C46U5','https://stage-uk.crucial.com/memory/ddr5/ct2k16g56c46u5','DDR5','2 × 16 GB · DDR5 · 5600 MT/s CL46'),

  ramMeasured('teamgroup-vulcan-z-16-3200','TeamGroup','T-FORCE VULCAN Z Grey 16 GB DDR4-3200','TLZGD416G3200HC16FDC01','https://images.teamgroupinc.com/products/memory/u-dimm/ddr4/vulcan-z/edm/vulcan-z-en.pdf#page=5','DDR4','2 × 8 GB · DDR4 · 3200 MT/s CL16',16,2,32,3200,16,[]),
  ramMeasured('teamgroup-delta-rgb-32-5200','TeamGroup','T-FORCE DELTA RGB Black 32 GB DDR5-5200','FF3D532G5200HC40CDC01','https://images.teamgroupinc.com/products/memory/u-dimm/ddr5/delta-rgb/edm/delta-rgb-en.pdf#page=4','DDR5','2 × 16 GB · DDR5 · 5200 MT/s CL40',32,2,46.1,5200,40,[]),
  ramMeasured('teamgroup-expert-32-6000','TeamGroup','T-CREATE EXPERT Black 32 GB DDR5-6000','CTCED532G6000HC30DC01','https://images.teamgroupinc.com/products/memory/u-dimm/ddr5/expert/spec-sheet/expert-en.pdf#page=9','DDR5','2 × 16 GB · DDR5 · 6000 MT/s CL30',32,2,32,6000,30,["XMP 3.0","EXPO"]),
  ram('patriot-signature-premium-16-3200','Patriot','Signature Line Premium 16 GB DDR4-3200','PSP416G3200KH1','https://www.patriotmemory.com/products/signature-line-premium-ddr4','DDR4','2 × 8 GB · DDR4 · 3200 MT/s CL22'),
  ram('patriot-signature-32-4800','Patriot','Signature Line 32 GB DDR5-4800','PSD532G4800K','https://www.patriotmemory.com/products/signature-line-ddr5','DDR5','2 × 16 GB · DDR5 · 4800 MT/s CL40'),
  ramMeasured('adata-xpg-lancer-blade-rgb-32-6000','ADATA','XPG LANCER BLADE RGB Black 32 GB DDR5-6000','AX5U6000C3016G-DTLABRBK','https://webapi3.adata.com/storage/downloadfile/datasheet_xpg_lancer_blade_rgb_ddr5_memory_20250318.pdf#page=2','DDR5','2 × 16 GB · DDR5 · 6000 MT/s CL30',32,2,40,6000,30,["XMP 3.0","EXPO"]),

  ramMeasured('teamgroup-vulcan-black-32-5600','TeamGroup','T-FORCE VULCAN Black 32 GB DDR5-5600','FLBD532G5600HC38JDC01','https://www.teamgroupinc.com/en/product-detail/memory/T-FORCE/vulcan-ddr5-black/vulcan-ddr5-black-FLBD532G5600HC38JDC01/','DDR5','2 × 16 GB · DDR5 · 5600 MT/s CL38',32,2,32.7,5600,38,[]),
  ramMeasured('teamgroup-xtreem-black-32-7200','TeamGroup','T-FORCE XTREEM Black 32 GB DDR5-7200','FFXD532G7200HC34ADC01','https://www.teamgroupinc.com/en/product-detail/memory/T-FORCE/xtreem-ddr5-black/xtreem-ddr5-black-FFXD532G7200HC34ADC01/','DDR5','2 × 16 GB · DDR5 · 7200 MT/s CL34',32,2,48.8,7200,34,["XMP 3.0","EXPO"]),
  ram('patriot-signature-32-5600','Patriot','Signature Line 32 GB DDR5-5600','PSD532G5600K','https://www.patriotmemory.com/products/signature-line-ddr5','DDR5','2 × 16 GB · DDR5 · 5600 MT/s CL46'),
  ram('patriot-signature-64-5600','Patriot','Signature Line 64 GB DDR5-5600','PSD564G5600K','https://www.patriotmemory.com/products/signature-line-ddr5','DDR5','2 × 32 GB · DDR5 · 5600 MT/s CL46'),
  ramMeasured('adata-xpg-lancer-rgb-32-6000','ADATA','XPG LANCER RGB Black 32 GB DDR5-6000','AX5U6000C3032G-CLARBK','https://webapi3.adata.com/storage/downloadfile/datasheet_xpg_lancer_rgb_ddr5_memory_20250916.pdf#page=2','DDR5','1 × 32 GB · DDR5 · 6000 MT/s CL30',32,1,43.56,6000,30,["XMP 3.0","EXPO"]),
  ram('adata-xpg-spectrix-d35g-16-3200','ADATA','XPG SPECTRIX D35G Black 16 GB DDR4-3200','AX4U320016G16A-SBKD35G','https://webapi3.adata.com/storage/downloadfile/datasheet_xpg_spectrix_d35g_ddr4_rgb_memory_20250926.pdf#page=2','DDR4','1 × 16 GB · DDR4 · 3200 MT/s CL16'),
  ram('crucial-pro-oc-32-6000','Crucial','Pro OC Black 32 GB DDR5-6000','CP2K16G60C36U5B','https://qa-cloud.crucial.com/memory/ddr5/cp2k16g60c36u5b','DDR5','2 × 16 GB · DDR5 · 6000 MT/s CL36',2024),
  ram('crucial-pro-oc-white-64-6400','Crucial','Pro OC White 64 GB DDR5-6400','CP2K32G64C40U5W','https://qa-cloud.crucial.com/memory/ddr5/cp2k32g64c40u5w','DDR5','2 × 32 GB · DDR5 · 6400 MT/s CL40'),

  // Cuarta tanda: kits DDR5-6400 y DDR4-3600 (revisión 2026-12-08).
  kit('kingston-fury-32-6400-cl32','FURY Beast 32 GB DDR5-6400 CL32','KF564C32BBEK2-32','KF564C32BBEK2-32','DDR5',32,2,6400,32,34.9,['EXPO','XMP 3.0']),
  // Altura no publicada por Corsair para este SKU: sin altura medida, la ficha no afirma holgura de RAM.
  ram('corsair-vengeance-32-6400-cl32','Corsair','VENGEANCE 32 GB DDR5-6400 CL32','CMK32GX5M2B6400C32','https://www.corsair.com/us/en/p/memory/cmk32gx5m2b6400c32/vengeance-32gb-2x16gb-ddr5-dram-6400mhz-c32-memory-kit-black-cmk32gx5m2b6400c32','DDR5','2 × 16 GB · DDR5 · 6400 MT/s CL32 · XMP 3.0'),
  // Altura 44 mm según FAQ oficial de G.Skill (Trident Z5 RGB: 44 mm); OcUK indica 43,5 mm para este SKU y Tom's Hardware 42 mm; se registra el valor oficial, el más conservador.
  ramMeasured('gskill-trident-z5-rgb-64-6400-cl32','G.Skill','Trident Z5 RGB 64 GB DDR5-6400 CL32','F5-6400J3239G32GX2-TZ5RK','https://www.gskill.com/search?keywords=F5-6400J3239G32GX2-TZ5RK','DDR5','2 × 32 GB · DDR5 · 6400 MT/s CL32',64,2,44,6400,32,['XMP 3.0']),
  // Altura 44 mm según FAQ oficial de G.Skill (Trident Z5 RGB: 44 mm); idealo indica 42 mm para este SKU; se registra el valor oficial, el más conservador.
  ramMeasured('gskill-trident-z5-rgb-32-6400-cl32','G.Skill','Trident Z5 RGB 32 GB DDR5-6400 CL32','F5-6400J3239G16GX2-TZ5RK','https://www.gskill.com/search?keywords=F5-6400J3239G16GX2-TZ5RK','DDR5','2 × 16 GB · DDR5 · 6400 MT/s CL32',32,2,44,6400,32,['XMP 3.0']),
  ramMeasured('teamgroup-delta-rgb-64-6000-cl30','TeamGroup','T-FORCE DELTA RGB Black 64 GB DDR5-6000 CL30','FF3D564G6000HC30CDC01','https://images.teamgroupinc.com/products/memory/u-dimm/ddr5/delta-rgb/edm/delta-rgb-en.pdf#page=4','DDR5','2 × 32 GB · DDR5 · 6000 MT/s CL30',64,2,46.1,6000,30,['XMP 3.0']),
  kit('kingston-fury-renegade-64-6400-cl32','FURY Renegade 64 GB DDR5-6400 CL32','KF564C32RSK2-64','KF564C32RSK2-64','DDR5',64,2,6400,32,39.2,['XMP 3.0']),
  kit('kingston-fury-renegade-32-6400-cl32','FURY Renegade 32 GB DDR5-6400 CL32','KF564C32RSK2-32','KF564C32RSK2-32','DDR5',32,2,6400,32,39.2,['XMP 3.0']),
  // Altura 34 mm según el texto comercial de Corsair («low-profile height of just 34 mm»); la tabla de especificaciones actual de la ficha no incluye altura; distribuidores indican 33,53 mm y 31 mm.
  ramMeasured('corsair-vengeance-lpx-32-3600-cl18','Corsair','VENGEANCE LPX 32 GB DDR4-3600 CL18','CMK32GX4M2D3600C18','https://www.corsair.com/fr/en/p/memory/cmk32gx4m2d3600c18/vengeancea-lpx-32gb-2-x-16gb-ddr4-dram-3600mhz-c18-memory-kit-black-cmk32gx4m2d3600c18','DDR4','2 × 16 GB · DDR4 · 3600 MT/s CL18',32,2,34,3600,18,['XMP 2.0']),
  // Altura 34 mm según el texto comercial de Corsair («low-profile height of just 34 mm»); los distribuidores indican 33,53 mm y 33 mm.
  ramMeasured('corsair-vengeance-lpx-16-3600-cl18','Corsair','VENGEANCE LPX 16 GB DDR4-3600 CL18','CMK16GX4M2D3600C18','https://www.corsair.com/uk/en/p/memory/cmk16gx4m2d3600c18/vengeancea-lpx-16gb-2-x-8gb-ddr4-dram-3600mhz-c18-memory-kit-black-cmk16gx4m2d3600c18','DDR4','2 × 8 GB · DDR4 · 3600 MT/s CL18',16,2,34,3600,18,['XMP 2.0']),
  // Altura 34 mm seg\u00fan el texto comercial de Corsair (\u00ablow-profile height of just 34 mm\u00bb); las tablas de distribuidor indican 33,53 mm.
  ramMeasured('corsair-vengeance-lpx-16-3200-cl16','Corsair','VENGEANCE LPX 16 GB DDR4-3200 CL16','CMK16GX4M2B3200C16','https://www.corsair.com/fr/sv/p/memory/cmk16gx4m2b3200c16/vengeancea-lpx-16gb-2-x-8gb-ddr4-dram-3200mhz-c16-memory-kit-black-cmk16gx4m2b3200c16','DDR4','2 \u00d7 8 GB \u00b7 DDR4 \u00b7 3200 MT/s CL16',16,2,34,3200,16,['XMP 2.0']),
  // Altura 34 mm según el texto comercial de Corsair («low-profile height of just 34 mm»); idealo indica 55 mm para este SKU (valor de embalaje, no del módulo).
  ramMeasured('corsair-vengeance-lpx-32-3200-cl16','Corsair','VENGEANCE LPX 32 GB DDR4-3200 CL16','CMK32GX4M2B3200C16','https://www.newegg.com/corsair-vengeance-lpx-32gb-ddr4-3200-cas-latency-cl16-desktop-memory-black/p/N82E16820233894?cm_re=ddr4_3200-_-20-233-894-_-Product','DDR4','2 × 16 GB · DDR4 · 3200 MT/s CL16',32,2,34,3200,16,['XMP 2.0']),
  ramMeasured('gskill-ripjaws-s5-32-6000-cl30','G.Skill','Ripjaws S5 32 GB DDR5-6000 CL30','F5-6000J3040F16GX2-RS5K','https://www.gskill.com/products/4/165/377/Ripjaws-S5-DDR5-Intel-XMP','DDR5','2 × 16 GB · DDR5 · 6000 MT/s CL30',32,2,33,6000,30,['XMP 3.0']),
  ramMeasured('gskill-ripjaws-s5-32-6400-cl32','G.Skill','Ripjaws S5 32 GB DDR5-6400 CL32','F5-6400J3239G16GX2-RS5K','https://www.gskill.com/search?keywords=F5-6400J3239G16GX2-RS5K','DDR5','2 × 16 GB · DDR5 · 6400 MT/s CL32',32,2,33,6400,32,['XMP 3.0']),
  ramMeasured('gskill-ripjaws-s5-64-6400-cl32','G.Skill','Ripjaws S5 64 GB DDR5-6400 CL32','F5-6400J3239G32GX2-RS5K','https://www.gskill.com/search?keywords=F5-6400J3239G32GX2-RS5K','DDR5','2 × 32 GB · DDR5 · 6400 MT/s CL32',64,2,33,6400,32,['XMP 3.0']),
  // Sexta tanda: kits DDR5 de gama alta y DDR5-7200 (revisión 2026-12-08).
  // Altura no publicada por Corsair para este SKU: sin altura medida, la ficha no afirma holgura de RAM. Distribuidores indican 56,75 mm (Canada Computers) y la ficha de Corsair da 2,26 pulgadas (57,4 mm) como dimensión del embalaje/producto; valores no coincidentes, se omite la altura.
  ram('corsair-dominator-titanium-rgb-32-6000-cl30','Corsair','DOMINATOR TITANIUM RGB 32 GB DDR5-6000 CL30','CMP32GX5M2B6000C30','https://www.corsair.com/uk/en/p/memory/cmp32gx5m2b6000c30/dominator-titanium-rgb-2x16gb-ddr5-dram-6000mt-s-cl30-intel-xmp-memory-kit-cmp32gx5m2b6000c30','DDR5','2 × 16 GB · DDR5 · 6000 MT/s CL30 · XMP 3.0'),
  ramMeasured('patriot-viper-venom-32-6000-cl30','Patriot','Viper Venom 32 GB DDR5-6000 CL30','PVV532G600C30K','https://patriot-cms-media.sgp1.cdn.digitaloceanspaces.com/Product_Sheet_Viper_Venom_V26_Q3a_b76ebb043d.pdf','DDR5','2 × 16 GB · DDR5 · 6000 MT/s CL30',32,2,43,6000,30,['XMP 3.0','EXPO']),
  // Altura 44 mm según FAQ oficial de G.Skill (Trident Z5 RGB: 44 mm); Canada Computers indica 44 mm para este SKU.
  ramMeasured('gskill-trident-z5-rgb-64-6000-cl30','G.Skill','Trident Z5 RGB 64 GB DDR5-6000 CL30','F5-6000J3040G32GX2-TZ5RK','https://www.gskill.com/search?keywords=F5-6000J3040G32GX2-TZ5RK','DDR5','2 × 32 GB · DDR5 · 6000 MT/s CL30',64,2,44,6000,30,['XMP 3.0']),
  kit('kingston-fury-renegade-32-7200-cl38','FURY Renegade 32 GB DDR5-7200 CL38','KF572C38RSK2-32','KF572C38RSK2-32','DDR5',32,2,7200,38,39.2,['XMP 3.0']),
  ramMeasured('teamgroup-delta-rgb-64-6000-cl38','TeamGroup','T-FORCE DELTA RGB Black 64 GB DDR5-6000 CL38','FF3D564G6000HC38ADC01','https://images.teamgroupinc.com/products/memory/u-dimm/ddr5/delta-rgb/edm/delta-rgb-en.pdf#page=4','DDR5','2 × 32 GB · DDR5 · 6000 MT/s CL38',64,2,46.1,6000,38,['XMP 3.0']),

  ssd('samsung-970-evo-250gb','Samsung','970 EVO 250 GB','MZ-V7E250BW','https://images.samsung.com/is/content/samsung/p5/at/pdf/display_datenblaetter/Datenblatt_SSD_970_EVO.PDF#page=2','250 GB','3.0 ×4',2018),
  ssd('samsung-970-evo-1tb','Samsung','970 EVO 1 TB','MZ-V7E1T0BW','https://images.samsung.com/is/content/samsung/p5/at/pdf/display_datenblaetter/Datenblatt_SSD_970_EVO.PDF#page=2','1 TB','3.0 ×4',2018),
  ssd('samsung-970-evo-2tb','Samsung','970 EVO 2 TB','MZ-V7E2T0BW','https://images.samsung.com/is/content/samsung/p5/at/pdf/display_datenblaetter/Datenblatt_SSD_970_EVO.PDF#page=2','2 TB','3.0 ×4',2018),
  ssd('samsung-970-pro-512gb','Samsung','970 PRO 512 GB','MZ-V7P512BW','https://download.semiconductor.samsung.com/resources/data-sheet/Samsung_NVMe_SSD_970_PRO_Data_Sheet_Rev.1.0.pdf#page=6','512 GB','3.0 ×4',2018),
  ssd('samsung-970-pro-1tb','Samsung','970 PRO 1 TB','MZ-V7P1T0BW','https://download.semiconductor.samsung.com/resources/data-sheet/Samsung_NVMe_SSD_970_PRO_Data_Sheet_Rev.1.0.pdf#page=6','1 TB','3.0 ×4',2018),
  ssd('samsung-970-evo-plus-250gb','Samsung','970 EVO Plus 250 GB','MZ-V7S250BW','https://download.semiconductor.samsung.com/resources/data-sheet/Samsung_NVMe_SSD_970_EVO_Plus_Data_Sheet_Rev.3.0_10129514071343.pdf#page=4','250 GB','3.0 ×4',2019),
  ssd('samsung-970-evo-plus-500gb','Samsung','970 EVO Plus 500 GB','MZ-V7S500BW','https://download.semiconductor.samsung.com/resources/data-sheet/Samsung_NVMe_SSD_970_EVO_Plus_Data_Sheet_Rev.3.0_10129514071343.pdf#page=4','500 GB','3.0 ×4',2019),
  ssd('samsung-970-evo-plus-2tb','Samsung','970 EVO Plus 2 TB','MZ-V7S2T0BW','https://download.semiconductor.samsung.com/resources/data-sheet/Samsung_NVMe_SSD_970_EVO_Plus_Data_Sheet_Rev.3.0_10129514071343.pdf#page=4','2 TB','3.0 ×4',2019),
  sata('samsung-860-qvo-1tb','Samsung','860 QVO 1 TB','MZ-76Q1T0BW','https://download.semiconductor.samsung.com/resources/data-sheet/Samsung%20SSD%20860%20QVO%20Data%20Sheet_Rev1.pdf#page=6','1 TB',2018),
  sata('samsung-860-qvo-2tb','Samsung','860 QVO 2 TB','MZ-76Q2T0BW','https://download.semiconductor.samsung.com/resources/data-sheet/Samsung%20SSD%20860%20QVO%20Data%20Sheet_Rev1.pdf#page=6','2 TB',2018),
  sata('samsung-860-qvo-4tb','Samsung','860 QVO 4 TB','MZ-76Q4T0BW','https://download.semiconductor.samsung.com/resources/data-sheet/Samsung%20SSD%20860%20QVO%20Data%20Sheet_Rev1.pdf#page=6','4 TB',2018),
  ssd('kingston-a2000-250gb','Kingston','A2000 250 GB','SA2000M8/250G','https://www.kingston.com/datasheets/SA2000_es.pdf#page=2','250 GB','3.0 ×4',2019),
  ssd('kingston-a2000-500gb','Kingston','A2000 500 GB','SA2000M8/500G','https://www.kingston.com/datasheets/SA2000_es.pdf#page=2','500 GB','3.0 ×4',2019),
  ssd('kingston-a2000-1tb','Kingston','A2000 1 TB','SA2000M8/1000G','https://www.kingston.com/datasheets/SA2000_es.pdf#page=2','1 TB','3.0 ×4',2019),
  ssd('western-digital-blue-sn550-250gb','Western Digital','WD Blue SN550 250 GB','WDS250G2B0C','https://documents.sandisk.com/content/dam/asset-library/es_es/assets/public/western-digital/product/internal-drives/wd-blue-nvme-ssd/product-brief-wd-blue-sn550-nvme-ssd.pdf#page=2','250 GB','3.0 ×4',2019),
  ssd('western-digital-blue-sn550-500gb','Western Digital','WD Blue SN550 500 GB','WDS500G2B0C','https://documents.sandisk.com/content/dam/asset-library/es_es/assets/public/western-digital/product/internal-drives/wd-blue-nvme-ssd/product-brief-wd-blue-sn550-nvme-ssd.pdf#page=2','500 GB','3.0 ×4',2019),
  ssd('western-digital-blue-sn550-1tb','Western Digital','WD Blue SN550 1 TB','WDS100T2B0C','https://documents.sandisk.com/content/dam/asset-library/es_es/assets/public/western-digital/product/internal-drives/wd-blue-nvme-ssd/product-brief-wd-blue-sn550-nvme-ssd.pdf#page=3','1 TB','3.0 ×4',2019),
  ssd('western-digital-blue-sn550-2tb','Western Digital','WD Blue SN550 2 TB','WDS200T2B0C','https://documents.sandisk.com/content/dam/asset-library/es_es/assets/public/western-digital/product/internal-drives/wd-blue-nvme-ssd/product-brief-wd-blue-sn550-nvme-ssd.pdf#page=3','2 TB','3.0 ×4',2020),
  sata('kingston-kc600-256gb','Kingston','KC600 256 GB','SKC600/256G','https://www.kingston.com/datasheets/KC600_es.pdf#page=2','256 GB',2019),
  sata('kingston-kc600-512gb','Kingston','KC600 512 GB','SKC600/512G','https://www.kingston.com/datasheets/KC600_es.pdf#page=2','512 GB',2019),
  sata('kingston-kc600-1024gb','Kingston','KC600 1024 GB','SKC600/1024G','https://www.kingston.com/datasheets/KC600_es.pdf#page=2','1024 GB'),
  sata('kingston-kc600-2048gb','Kingston','KC600 2048 GB','SKC600/2048G','https://www.kingston.com/datasheets/KC600_es.pdf#page=2','2048 GB'),
  ssd('samsung-970-evo-500gb','Samsung','970 EVO 500 GB','MZ-V7E500BW','https://images.samsung.com/is/content/samsung/p5/at/pdf/display_datenblaetter/Datenblatt_SSD_970_EVO.PDF#page=2','500 GB','3.0',2018),
  ssd('samsung-970-evo-plus-1tb','Samsung','970 EVO Plus 1 TB','MZ-V7S1T0BW','https://www.samsung.com/es/memory-storage/nvme-ssd/970-evo-plus-1tb-mz-v7s1t0bw/','1 TB','3.0',2019),
  ssd('samsung-980-pro-1tb','Samsung','980 PRO 1 TB','MZ-V8P1T0BW',samsung('MZ-V8P1T0BW'),'1 TB','4.0',2020),
  ssd('samsung-9100-pro-2tb','Samsung','9100 PRO 2 TB','MZ-VAP2T0BW','https://www.samsung.com/es/support/model.MZ-VAP2T0BW/','2 TB','5.0',2025),
  sata('samsung-870-evo-1tb','Samsung','870 EVO 1 TB','MZ-77E1T0BW','https://download.semiconductor.samsung.com/resources/data-sheet/Samsung_SSD_870_EVO_Data_Sheet_Rev1.1_230509_10129505074839.pdf#page=4','1 TB',2021),
  sata('samsung-860-evo-500gb','Samsung','860 EVO 500 GB','MZ-76E500BW','https://download.semiconductor.samsung.com/resources/data-sheet/Samsung_SSD_860_EVO_Data_Sheet_Rev1.pdf#page=6','500 GB',2018),
  sata('samsung-860-evo-1tb','Samsung','860 EVO 1 TB','MZ-76E1T0BW','https://download.semiconductor.samsung.com/resources/data-sheet/Samsung_SSD_860_EVO_Data_Sheet_Rev1.pdf#page=6','1 TB',2018),
  sata('western-digital-blue-sa510-1tb','Western Digital','WD Blue SA510 1 TB','WDS100T3B0A','https://documents.sandisk.com/content/dam/asset-library/es_es/assets/public/western-digital/product/internal-drives/wd-blue-ssd/product-brief-wd-blue-sa510-sata-ssd.pdf#page=2','1 TB'),
  sata('kingston-a400-480gb','Kingston','A400 480 GB','SA400S37/480G','https://www.kingston.com/en/memory/search?partid=SA400S37%2F480G','480 GB'),
  sata('crucial-bx500-1tb','Crucial','BX500 1 TB','CT1000BX500SSD1','https://uk.crucial.com/content/dam/crucial/ssd-products/bx500/flyer/b2c/crucial-bx500-b2c-product-flyer-en.pdf#page=2','1 TB'),
  sata("samsung-870-evo-250gb","Samsung","870 EVO 250 GB","MZ-77E250BW","https://download.semiconductor.samsung.com/resources/data-sheet/Samsung_SSD_870_EVO_Data_Sheet_Rev1.1_230509_10129505081200.pdf#page=4","250 GB",2021),
  sata("samsung-870-evo-500gb","Samsung","870 EVO 500 GB","MZ-77E500BW","https://download.semiconductor.samsung.com/resources/data-sheet/Samsung_SSD_870_EVO_Data_Sheet_Rev1.1_230509_10129505081200.pdf#page=4","500 GB",2021),
  sata("samsung-870-evo-2tb","Samsung","870 EVO 2 TB","MZ-77E2T0BW","https://download.semiconductor.samsung.com/resources/data-sheet/Samsung_SSD_870_EVO_Data_Sheet_Rev1.1_230509_10129505081200.pdf#page=4","2 TB",2021),
  sata("samsung-870-evo-4tb","Samsung","870 EVO 4 TB","MZ-77E4T0BW","https://download.semiconductor.samsung.com/resources/data-sheet/Samsung_SSD_870_EVO_Data_Sheet_Rev1.1_230509_10129505081200.pdf#page=4","4 TB",2021),
  sata("samsung-870-qvo-1tb","Samsung","870 QVO 1 TB","MZ-77Q1T0BW","https://semiconductor.samsung.com/resources/data-sheet/Samsung_SSD_870_QVO_Data_Sheet_Rev1.1.pdf#page=6","1 TB",2020),
  sata("samsung-870-qvo-2tb","Samsung","870 QVO 2 TB","MZ-77Q2T0BW","https://semiconductor.samsung.com/resources/data-sheet/Samsung_SSD_870_QVO_Data_Sheet_Rev1.1.pdf#page=6","2 TB",2020),
  sata("samsung-870-qvo-4tb","Samsung","870 QVO 4 TB","MZ-77Q4T0BW","https://semiconductor.samsung.com/resources/data-sheet/Samsung_SSD_870_QVO_Data_Sheet_Rev1.1.pdf#page=6","4 TB",2020),
  sata("samsung-870-qvo-8tb","Samsung","870 QVO 8 TB","MZ-77Q8T0BW","https://semiconductor.samsung.com/resources/data-sheet/Samsung_SSD_870_QVO_Data_Sheet_Rev1.1.pdf#page=6","8 TB",2020),
  sata("samsung-860-evo-250gb","Samsung","860 EVO 250 GB","MZ-76E250BW","https://download.semiconductor.samsung.com/resources/data-sheet/Samsung_SSD_860_EVO_Data_Sheet_Rev1.pdf#page=6","250 GB",2018),
  sata("samsung-860-evo-2tb","Samsung","860 EVO 2 TB","MZ-76E2T0BW","https://download.semiconductor.samsung.com/resources/data-sheet/Samsung_SSD_860_EVO_Data_Sheet_Rev1.pdf#page=6","2 TB",2018),
  sata("samsung-860-evo-4tb","Samsung","860 EVO 4 TB","MZ-76E4T0BW","https://download.semiconductor.samsung.com/resources/data-sheet/Samsung_SSD_860_EVO_Data_Sheet_Rev1.pdf#page=6","4 TB",2018),
  sataM2("samsung-860-evo-m2-250gb","Samsung","860 EVO M.2 250 GB","MZ-N6E250BW","https://download.semiconductor.samsung.com/resources/data-sheet/Samsung_SSD_860_EVO_M2_Data_Sheet_Rev1.pdf#page=6","250 GB",2018),
  sataM2("samsung-860-evo-m2-500gb","Samsung","860 EVO M.2 500 GB","MZ-N6E500BW","https://download.semiconductor.samsung.com/resources/data-sheet/Samsung_SSD_860_EVO_M2_Data_Sheet_Rev1.pdf#page=6","500 GB",2018),
  sataM2("samsung-860-evo-m2-1tb","Samsung","860 EVO M.2 1 TB","MZ-N6E1T0BW","https://download.semiconductor.samsung.com/resources/data-sheet/Samsung_SSD_860_EVO_M2_Data_Sheet_Rev1.pdf#page=6","1 TB",2018),
  sataM2("samsung-860-evo-m2-2tb","Samsung","860 EVO M.2 2 TB","MZ-N6E2T0BW","https://download.semiconductor.samsung.com/resources/data-sheet/Samsung_SSD_860_EVO_M2_Data_Sheet_Rev1.pdf#page=6","2 TB",2018),
  sata("western-digital-blue-sa510-250gb","Western Digital","WD Blue SA510 250 GB","WDS250G3B0A","https://documents.sandisk.com/content/dam/asset-library/en_us/assets/public/western-digital/product/internal-drives/wd-blue-ssd/product-brief-wd-blue-sa510-sata-ssd.pdf#page=2","250 GB"),
  sata("western-digital-blue-sa510-500gb","Western Digital","WD Blue SA510 500 GB","WDS500G3B0A","https://documents.sandisk.com/content/dam/asset-library/en_us/assets/public/western-digital/product/internal-drives/wd-blue-ssd/product-brief-wd-blue-sa510-sata-ssd.pdf#page=2","500 GB"),
  sata("western-digital-blue-sa510-2tb","Western Digital","WD Blue SA510 2 TB","WDS200T3B0A","https://documents.sandisk.com/content/dam/asset-library/en_us/assets/public/western-digital/product/internal-drives/wd-blue-ssd/product-brief-wd-blue-sa510-sata-ssd.pdf#page=2","2 TB"),
  sata("western-digital-blue-sa510-4tb","Western Digital","WD Blue SA510 4 TB","WDS400T3B0A","https://documents.sandisk.com/content/dam/asset-library/en_us/assets/public/western-digital/product/internal-drives/wd-blue-ssd/product-brief-wd-blue-sa510-sata-ssd.pdf#page=2","4 TB"),
  sataM2("western-digital-blue-sa510-m2-250gb","Western Digital","WD Blue SA510 M.2 250 GB","WDS250G3B0B","https://documents.sandisk.com/content/dam/asset-library/en_us/assets/public/western-digital/product/internal-drives/wd-blue-ssd/product-brief-wd-blue-sa510-sata-ssd.pdf#page=2","250 GB"),
  sataM2("western-digital-blue-sa510-m2-500gb","Western Digital","WD Blue SA510 M.2 500 GB","WDS500G3B0B","https://documents.sandisk.com/content/dam/asset-library/en_us/assets/public/western-digital/product/internal-drives/wd-blue-ssd/product-brief-wd-blue-sa510-sata-ssd.pdf#page=2","500 GB"),
  sataM2("western-digital-blue-sa510-m2-1tb","Western Digital","WD Blue SA510 M.2 1 TB","WDS100T3B0B","https://documents.sandisk.com/content/dam/asset-library/en_us/assets/public/western-digital/product/internal-drives/wd-blue-ssd/product-brief-wd-blue-sa510-sata-ssd.pdf#page=2","1 TB"),
  sataM2("western-digital-blue-sa510-m2-2tb","Western Digital","WD Blue SA510 M.2 2 TB","WDS200T3B0B","https://documents.sandisk.com/content/dam/asset-library/en_us/assets/public/western-digital/product/internal-drives/wd-blue-ssd/product-brief-wd-blue-sa510-sata-ssd.pdf#page=2","2 TB"),
  sata("kingston-a400-120gb","Kingston","A400 120 GB","SA400S37/120G","https://www.kingston.com/datasheets/sa400s37_es.pdf#page=2","120 GB"),
  sata("kingston-a400-240gb","Kingston","A400 240 GB","SA400S37/240G","https://www.kingston.com/datasheets/sa400s37_es.pdf#page=2","240 GB"),
  sata("kingston-a400-960gb","Kingston","A400 960 GB","SA400S37/960G","https://www.kingston.com/datasheets/sa400s37_es.pdf#page=2","960 GB"),
  sataM2("kingston-a400-m2-240gb","Kingston","A400 M.2 240 GB","SA400M8/240G","https://www.kingston.com/datasheets/sa400s37_es.pdf#page=2","240 GB"),
  sataM2("kingston-a400-m2-480gb","Kingston","A400 M.2 480 GB","SA400M8/480G","https://www.kingston.com/datasheets/sa400s37_es.pdf#page=2","480 GB"),
  sata("crucial-mx500-250gb","Crucial","MX500 250 GB","CT250MX500SSD1","https://content.crucial.com/content/dam/crucial/ssd-products/mx500/flyer/crucial-mx500-ssd-productflyer-es_es.pdf#page=2","250 GB"),
  sata("crucial-mx500-500gb","Crucial","MX500 500 GB","CT500MX500SSD1","https://content.crucial.com/content/dam/crucial/ssd-products/mx500/flyer/crucial-mx500-ssd-productflyer-es_es.pdf#page=2","500 GB"),
  sata("crucial-mx500-2tb","Crucial","MX500 2 TB","CT2000MX500SSD1","https://content.crucial.com/content/dam/crucial/ssd-products/mx500/flyer/crucial-mx500-ssd-productflyer-es_es.pdf#page=2","2 TB"),
  sata("crucial-mx500-4tb","Crucial","MX500 4 TB","CT4000MX500SSD1","https://content.crucial.com/content/dam/crucial/ssd-products/mx500/flyer/crucial-mx500-ssd-productflyer-es_es.pdf#page=2","4 TB"),
  sata("crucial-bx500-240gb","Crucial","BX500 240 GB","CT240BX500SSD1","https://eu.crucial.com/content/dam/crucial/ssd-products/bx500/flyer/archive/crucial-bx500-ssd-productflyer.pdf#page=2","240 GB"),
  sata("crucial-bx500-480gb","Crucial","BX500 480 GB","CT480BX500SSD1","https://eu.crucial.com/content/dam/crucial/ssd-products/bx500/flyer/archive/crucial-bx500-ssd-productflyer.pdf#page=2","480 GB"),
  sata("crucial-bx500-500gb","Crucial","BX500 500 GB","CT500BX500SSD1","https://eu.crucial.com/content/dam/crucial/ssd-products/bx500/flyer/archive/crucial-bx500-ssd-productflyer.pdf#page=2","500 GB"),
  sata("crucial-bx500-2tb","Crucial","BX500 2 TB","CT2000BX500SSD1","https://eu.crucial.com/content/dam/crucial/ssd-products/bx500/flyer/archive/crucial-bx500-ssd-productflyer.pdf#page=2","2 TB"),
  sata("crucial-bx500-4tb","Crucial","BX500 4 TB","CT4000BX500SSD1","https://eu.crucial.com/content/dam/crucial/ssd-products/bx500/flyer/b2c/crucial-bx500-b2c-product-flyer-en.pdf#page=2","4 TB"),
  sata('crucial-bx500-120gb','Crucial','BX500 120 GB','CT120BX500SSD1','https://eu.crucial.com/content/dam/crucial/ssd-products/bx500/flyer/archive/crucial-bx500-ssd-productflyer.pdf#page=2','120 GB',2018),
  ssd('western-digital-sn750-1tb','Western Digital','WD_BLACK SN750 1 TB','WDS100T3X0C',wd('product-brief-wd-black-sn750-nvme-ssd'),'1 TB','3.0',2019),
  ssd('western-digital-sn770-1tb','Western Digital','WD_BLACK SN770 1 TB','WDS100T3X0E',wd('product-brief-wd-black-sn770-nvme-ssd'),'1 TB','4.0',2022),
  ssd('western-digital-sn770-2tb','Western Digital','WD_BLACK SN770 2 TB','WDS200T3X0E',wd('product-brief-wd-black-sn770-nvme-ssd'),'2 TB','4.0',2022),
  ssd('western-digital-sn850x-1tb','Western Digital','WD_BLACK SN850X 1 TB','WDS100T2X0E',wd('data-sheet-wd-black-sn850x-nvme-ssd'),'1 TB','4.0',2022),
  ssd('western-digital-sn850x-2tb','Western Digital','WD_BLACK SN850X 2 TB','WDS200T2X0E',wd('data-sheet-wd-black-sn850x-nvme-ssd'),'2 TB','4.0',2022),
  ssd('western-digital-sn850x-4tb','Western Digital','WD_BLACK SN850X 4 TB','WDS400T2X0E',wd('data-sheet-wd-black-sn850x-nvme-ssd'),'4 TB','4.0',2022),
  ssd('western-digital-sn850x-8tb','Western Digital','WD_BLACK SN850X 8 TB','WDS800T2X0E',wd('data-sheet-wd-black-sn850x-nvme-ssd'),'8 TB','4.0',2024),
  ssd('sandisk-wd-black-sn8100-1tb','Sandisk','WD_BLACK SN8100 1 TB','WDS100T1X0M-00CMT0',sn8100,'1 TB','5.0',2025),
  ssd('sandisk-wd-black-sn8100-2tb','Sandisk','WD_BLACK SN8100 2 TB','WDS200T1X0M-00CMT0',sn8100,'2 TB','5.0',2025),
  ssd('sandisk-wd-black-sn8100-4tb','Sandisk','WD_BLACK SN8100 4 TB','WDS400T1X0M-00CMT0',sn8100,'4 TB','5.0',2025),
  // Date source (Optimus brand launch): https://www.sandisk.com/company/newsroom/press-releases/2026/2026-01-05-Sandisk-unveils-Sandisk-optimus-ssd-product-brand
  ssd('sandisk-optimus-gx-pro-8100-2tb','Sandisk','Optimus GX PRO 8100 2 TB','SDSP82200TAN-000E0','https://www.sandisk.com/es-es/products/ssd/internal-ssd/sandisk-optimus-gx-pro-8100-internal-nvme-ssd?sku=SDSP82200TAN-000E0','2 TB','5.0',2026),
  ssd('kingston-kc3000-1tb','Kingston','KC3000 1024 GB','SKC3000S/1024G',kpdf('KC3000_en'),'1024 GB','4.0',2021),
  ssd('kingston-nv3-1tb','Kingston','NV3 1 TB','SNV3S/1000G',kpdf('snv3s_es'),'1 TB','4.0',2024),
  ssd('kingston-nv3-2tb','Kingston','NV3 2 TB','SNV3S/2000G',kpdf('snv3s_es'),'2 TB','4.0',2024),
  ssd('kingston-nv3-4tb','Kingston','NV3 4 TB','SNV3S/4000G',kpdf('snv3s_es'),'4 TB','4.0'),
  compactNvme('kingston-nv3-2230-1tb','Kingston','NV3 M.2 2230 1 TB','SNV3SM3/1T0',kpdf('snv3s_es'),'1 TB',2230,2025),
  compactNvme("kingston-nv3-2230-500gb","Kingston","NV3 M.2 2230 500 GB","SNV3SM3/500G","https://www.kingston.com/datasheets/snv3s_es.pdf#page=2","500 GB",2230),
  compactNvme("kingston-nv3-2230-2tb","Kingston","NV3 M.2 2230 2 TB","SNV3SM3/2T0","https://www.kingston.com/datasheets/snv3s_es.pdf#page=2","2 TB",2230),
  compactNvme("western-digital-sn770m-500","Western Digital","WD_BLACK SN770M 500 GB","WDS500G3X0G","https://documents.sandisk.com/content/dam/asset-library/en_us/assets/public/western-digital/product/internal-drives/wd-black-ssd/data-sheet-wd-black-sn770m-nvme-ssd.pdf#page=2","500 GB",2230),
  compactNvme("western-digital-sn770m-1000","Western Digital","WD_BLACK SN770M 1 TB","WDS100T3X0G","https://documents.sandisk.com/content/dam/asset-library/en_us/assets/public/western-digital/product/internal-drives/wd-black-ssd/data-sheet-wd-black-sn770m-nvme-ssd.pdf#page=2","1 TB",2230),
  compactNvme("western-digital-sn770m-2000","Western Digital","WD_BLACK SN770M 2 TB","WDS200T3X0G","https://documents.sandisk.com/content/dam/asset-library/en_us/assets/public/western-digital/product/internal-drives/wd-black-ssd/data-sheet-wd-black-sn770m-nvme-ssd.pdf#page=2","2 TB",2230),
  compactNvme("corsair-mp600-mini-1tb","Corsair","MP600 MINI 1 TB","CSSD-F1000GBMP600MN","https://www.corsair.com/es/es/p/data-storage/cssd-f1000gbmp600mn/mp600-mini-1tb-gen4-pcie-x4-nvme-m-2-2230-ssd-cssd-f1000gbmp600mn","1 TB",2230),
  compactNvme("corsair-mp600-mini-r2-1tb","Corsair","MP600 MINI R2 1 TB","CSSD-F1000GBMP600MNR2","https://www.corsair.com/es/es/p/data-storage/cssd-f1000gbmp600mnr2/mp600-mini-1tb-gen4-pcie-x4-nvme-m-2-2230-ssd-cssd-f1000gbmp600mnr2","1 TB",2230),
  compactNvme("corsair-mp600-mini-r2-2tb","Corsair","MP600 MINI R2 2 TB","CSSD-F2000GBMP600MNR2","https://www.corsair.com/es/es/p/data-storage/cssd-f2000gbmp600mnr2/mp600-mini-2tb-gen4-pcie-x4-nvme-m-2-2230-ssd-cssd-f2000gbmp600mnr2","2 TB",2230),
  compactNvme("corsair-mp600-core-mini-1tb","Corsair","MP600 CORE MINI 1 TB","CSSD-F1000GBMP600CMN","https://www.corsair.com/es/es/explorer/diy-builder/storage/corsair-mp600-core-mini-everything-you-should-know/","1 TB",2230),
  compactNvme("corsair-mp600-core-mini-2tb","Corsair","MP600 CORE MINI 2 TB","CSSD-F2000GBMP600CMN","https://www.corsair.com/es/es/p/data-storage/cssd-f2000gbmp600cmn/mp600-core-mini-2tb-pcie-4-0-gen4-x4-nvme-m-2-ssd-cssd-f2000gbmp600cmn","2 TB",2230),
  compactNvme("corsair-mp600-micro-1tb","Corsair","MP600 MICRO 1 TB","CSSD-F1000GBMP600MCR","https://www.corsair.com/es/es/explorer/diy-builder/storage/everything-you-need-to-know-about-the-corsair-mp600-micro/","1 TB",2242),
  compactNvme("corsair-mp600-micro-r2-1tb","Corsair","MP600 MICRO R2 1 TB","CSSD-F1000GBMP600MCR2","https://www.corsair.com/es/es/p/data-storage/cssd-f1000gbmp600mcr2/mp600-micro-1tb-pcie-4-0-gen4-x4-nvme-m-2-2242-ssd-cssd-f1000gbmp600mcr2","1 TB",2242),
  compactNvme("corsair-mp600-micro-r2-2tb","Corsair","MP600 MICRO R2 2 TB","CSSD-F2000GBMP600MCR2","https://www.corsair.com/es/es/p/data-storage/cssd-f2000gbmp600mcr2/mp600-micro-2tb-pcie-4-0-gen4-x4-nvme-m-2-2242-ssd-cssd-f2000gbmp600mcr2","2 TB",2242),
  compactNvme("sabrent-rocket-2230-256","Sabrent","Rocket 2230 256 GB","SB-2130-256","https://sabrent.com/products/sb-2130-256","256 GB",2230),
  compactNvme("sabrent-rocket-2230-512","Sabrent","Rocket 2230 512 GB","SB-2130-512","https://sabrent.com/products/sb-2130-512","512 GB",2230),
  compactNvme("sabrent-rocket-2230-1000","Sabrent","Rocket 2230 1 TB","SB-2130-1TB","https://sabrent.com/products/sb-2130-1tb","1 TB",2230),
  compactNvme("sabrent-rocket-q4-2230-2tb","Sabrent","Rocket Q4 2230 2 TB","SB-213Q-2TB","https://sabrent.com/products/sb-213q-2tb","2 TB",2230),
  ssd('kingston-renegadeg5-2tb','Kingston','FURY Renegade G5 2 TB','SFYR2S/2T0',kpdf('SFYR2S_en'),'2 TB','5.0',2025),
  ssd('kingston-renegadeg5-1tb','Kingston','FURY Renegade G5 1 TB','SFYR2S/1T0',kpdf('SFYR2S_en'),'1 TB','5.0',2025),
  ssd('crucial-p3-plus-1tb','Crucial','P3 Plus 1 TB','CT1000P3PSSD8',p3plus,'1 TB','4.0',2022),
  ssd('crucial-p3-plus-2tb','Crucial','P3 Plus 2 TB','CT2000P3PSSD8',p3plus,'2 TB','4.0',2022),
  ssd('crucial-t500-1tb','Crucial','T500 1 TB','CT1000T500SSD8',t500,'1 TB','4.0',2023),
  ssd('crucial-t500-2tb','Crucial','T500 2 TB','CT2000T500SSD8',t500,'2 TB','4.0',2023),
  ssd('crucial-t700-2tb','Crucial','T700 2 TB','CT2000T700SSD3',t700,'2 TB','5.0',2023),
  ssd('crucial-t700-4tb','Crucial','T700 4 TB','CT4000T700SSD3',t700,'4 TB','5.0',2023),
  sata('crucial-mx500-1tb','Crucial','MX500 1 TB','CT1000MX500SSD1','https://content.crucial.com/content/dam/crucial/ssd-products/mx500/flyer/crucial-mx500-ssd-productflyer-es_es.pdf#page=2','1 TB'),
  ssd('seagate-firecuda-530-1tb','Seagate','FireCuda 530 1 TB','ZP1000GM30013',fire530,'1 TB','4.0',2021),
  ssd('seagate-firecuda-530-2tb','Seagate','FireCuda 530 2 TB','ZP2000GM30013',fire530,'2 TB','4.0',2021),
  ssd('seagate-firecuda-540-1tb','Seagate','FireCuda 540 1 TB','ZP1000GM30004',fire540,'1 TB','5.0',2023),
  ssd('seagate-firecuda-540-2tb','Seagate','FireCuda 540 2 TB','ZP2000GM30004',fire540,'2 TB','5.0',2023),
  ssd('teamgroup-mp44-2tb','TeamGroup','MP44 2 TB','TM8FPW002T0C101','https://www.teamgroupinc.com/es/product-detail/ssd/teamgroup/mp44/mp44-TM8FPW002T0C101/','2 TB','4.0'),
  ssd('teamgroup-cardea-a440-pro-1tb','TeamGroup','T-FORCE CARDEA A440 PRO 1 TB','TM8FPR001T0C128','https://www.teamgroupinc.com/es/product-detail/ssd/T-FORCE/cardea-a440-pro/cardea-a440-pro-TM8FPR001T0C128/','1 TB','4.0',2021,true),
  ssd('lexar-nm790-2tb','Lexar','NM790 2 TB','LNM790X002T-RNNNG','https://resources.lexar.com/download/1048/documents/13165/lexar-productsheet-ssd-nm790-en-202410.pdf','2 TB','4.0'),
  ssd('lexar-nm790-4tb','Lexar','NM790 4 TB','LNM790X004T-RNNNG','https://resources.lexar.com/download/1048/documents/13165/lexar-productsheet-ssd-nm790-en-202410.pdf','4 TB','4.0'),
  ssd('adata-xpg-s70-blade-1tb','ADATA','XPG GAMMIX S70 BLADE 1 TB','AGAMMIXS70B-1T-CS','https://webapi3.adata.com/storage/downloadfile/datasheet_xpg_gammix_s70_blade_pcie_gen4_x4_m2_ssd_20240531.pdf','1 TB','4.0',2021,true),
  ssd('adata-xpg-s70-blade-2tb','ADATA','XPG GAMMIX S70 BLADE 2 TB','AGAMMIXS70B-2T-CS','https://webapi3.adata.com/storage/downloadfile/datasheet_xpg_gammix_s70_blade_pcie_gen4_x4_m2_ssd_20240531.pdf','2 TB','4.0',2021,true),
  ssd('solidigm-p44-pro-1tb','Solidigm','P44 Pro 1 TB','SSDPFKKW010X7X1','https://www.solidigm.com/content/dam/solidigm/en/site/products/documents/pcn/PCN0000019775-00.pdf','1 TB','4.0',2022),
  ssd('solidigm-p44-pro-2tb','Solidigm','P44 Pro 2 TB','SSDPFKKW020X7X1','https://www.solidigm.com/content/dam/solidigm/en/site/products/documents/pcn/PCN0000019775-00.pdf','2 TB','4.0',2022),
  ssd('solidigm-p41-plus-2tb','Solidigm','P41 Plus 2 TB','SSDPFKNU020TZX1','https://www.solidigm.com/content/dam/solidigm/en/site/products/documents/pcn/PCN0000019685-01.pdf#page=2','2 TB','4.0',2022),
  // Referencia comercial exacta por capacidad; el fabricante no publica el MPN en la ficha enlazada.
  ssd('sk-hynix-gold-p31-1tb','SK hynix','Gold P31 1 TB','Gold P31 1TB','https://ssd.skhynix.com/gold_p31/','1 TB','3.0',2020),
  ssd('sk-hynix-platinum-p41-2tb','SK hynix','Platinum P41 2 TB','Platinum P41 2TB','https://ssd.skhynix.com/platinum_p41/','2 TB','4.0',2022),
  part('samsung-990-evo-plus-1tb','ssd','Samsung','990 EVO Plus 1 TB','MZ-V9S1T0BW',samsung('MZ-V9S1T0BW'),{storage:'NVMe 2280',capacity:'1 TB'},'1 TB · M.2 2280 · NVMe PCIe 4.0 ×4 / 5.0 ×2',2024),
  part('samsung-990-evo-plus-2tb','ssd','Samsung','990 EVO Plus 2 TB','MZ-V9S2T0BW','https://download.semiconductor.samsung.com/resources/data-sheet/samsung_nvme_ssd_990_evo_plus_datasheet_rev.1.0_10139908981125.pdf#page=4',{storage:'NVMe 2280',capacity:'2 TB'},'2 TB · M.2 2280 · NVMe PCIe 4.0 ×4 / 5.0 ×2',2024),
  ssd('western-digital-sn7100-1tb','Western Digital','WD_BLACK SN7100 1 TB','WDS100T4X0E-00CJA0','https://documents-uat.sandisk.com/content/dam/asset-library/en_us/assets/public/western-digital/product/internal-drives/wd-black-ssd/data-sheet-wd-black-sn7100-nvme-ssd.pdf#page=2','1 TB','4.0'),
  ssd('crucial-t705-2tb','Crucial','T705 2 TB','CT2000T705SSD3','https://eu.crucial.com/content/dam/crucial/ssd-products/t705/flyers/b2c/crucial-t705-b2c-product-flyer-en.pdf#page=2','2 TB','5.0',2024),
  ssd('teamgroup-ge-pro-2tb','TeamGroup','T-FORCE GE PRO 2 TB','TM8FFS002T0C129','https://www.teamgroupinc.com/es/product-detail/ssd/t-force/ge-pro/ge-pro-TM8FFS002T0C129/','2 TB','5.0'),
  ssd('patriot-p400-v4-1tb','Patriot','P400 V4 1 TB','P400VP1TBM28H','https://cross-reference.patriotmemory.com/','1 TB','4.0'),

  // Cuarta tanda: capacidades que faltaban en PCIe 5.0 y 4.0 (revisión 2026-12-08).
  ssd('samsung-9100-pro-1tb','Samsung','9100 PRO 1 TB','MZ-VAP1T0BW','https://www.samsung.com/es/support/model.MZ-VAP1T0BW/','1 TB','5.0',2025),
  ssd('samsung-9100-pro-4tb','Samsung','9100 PRO 4 TB','MZ-VAP4T0BW','https://www.samsung.com/es/support/model.MZ-VAP4T0BW/','4 TB','5.0',2025),
  ssd('samsung-9100-pro-8tb','Samsung','9100 PRO 8 TB','MZ-VAP8T0BW','https://www.samsung.com/es/support/model.MZ-VAP8T0BW/','8 TB','5.0',2025),
  ssd('samsung-990-pro-4tb','Samsung','990 PRO 4 TB','MZ-V9P4T0BW',samsung('MZ-V9P4T0BW'),'4 TB','4.0',2023),
  ssd('crucial-t705-1tb','Crucial','T705 1 TB','CT1000T705SSD3','https://eu.crucial.com/content/dam/crucial/ssd-products/t705/flyers/b2c/crucial-t705-b2c-product-flyer-en.pdf#page=2','1 TB','5.0',2024),
  ssd('crucial-t705-4tb','Crucial','T705 4 TB','CT4000T705SSD3','https://eu.crucial.com/content/dam/crucial/ssd-products/t705/flyers/b2c/crucial-t705-b2c-product-flyer-en.pdf#page=2','4 TB','5.0',2024),
  ssd('crucial-p310-1tb','Crucial','P310 1 TB','CT1000P310SSD8','https://www.crucial.com/P310','1 TB','4.0',2025),
  ssd('crucial-p310-2tb','Crucial','P310 2 TB','CT2000P310SSD8','https://www.crucial.com/P310','2 TB','4.0',2025),
  ssd('crucial-p310-4tb','Crucial','P310 4 TB','CT4000P310SSD8','https://www.crucial.com/P310','4 TB','4.0',2025),
  ssd('kingston-kc3000-2tb','Kingston','KC3000 2048 GB','SKC3000D/2048G',kpdf('KC3000_en'),'2048 GB','4.0',2021),
  ssd('kingston-kc3000-4tb','Kingston','KC3000 4096 GB','SKC3000D/4096G',kpdf('KC3000_en'),'4096 GB','4.0',2021),
  ssd('kingston-fury-renegade-1tb','Kingston','FURY Renegade 1 TB','SFYRS/1000G','https://www.kingston.com/en/company/press/article/64924','1 TB','4.0',2021),
  ssd('kingston-fury-renegade-4tb','Kingston','FURY Renegade 4 TB','SFYRD/4000G','https://www.kingston.com/en/company/press/article/64924','4 TB','4.0',2021),
  ssd('western-digital-sn7100-2tb','Western Digital','WD_BLACK SN7100 2 TB','WDS200T4X0E-00CJA0','https://documents-uat.sandisk.com/content/dam/asset-library/en_us/assets/public/western-digital/product/internal-drives/wd-black-ssd/data-sheet-wd-black-sn7100-nvme-ssd.pdf#page=2','2 TB','4.0',2024),
  ssd('western-digital-sn7100-4tb','Western Digital','WD_BLACK SN7100 4 TB','WDS400T4X0E-00CJA0','https://documents-uat.sandisk.com/content/dam/asset-library/en_us/assets/public/western-digital/product/internal-drives/wd-black-ssd/data-sheet-wd-black-sn7100-nvme-ssd.pdf#page=2','4 TB','4.0',2025),
  board('asus-tuf-b850m-plus-wifi','ASUS','TUF GAMING B850M-PLUS WIFI','https://www.asus.com/motherboards-components/motherboards/tuf-gaming/tuf-gaming-b850m-plus-wifi/techspec/','AM5','DDR5','mATX',[2242,2260,2280],2025,false,undefined,4,undefined,4),
  board('msi-mag-b850m-mortar-wifi','MSI','MAG B850M MORTAR WIFI',msi('MAG-B850M-MORTAR-WIFI'),'AM5','DDR5','mATX',[2260,2280],2025,false,undefined,4,undefined,4),
  board('gigabyte-b850m-aorus-elite-wifi6e','Gigabyte','B850M AORUS ELITE WIFI6E',giga('B850M-AORUS-ELITE-WIFI6E'),'AM5','DDR5','mATX',[2280,2580,22110,25110],2025,false,undefined,4,undefined,4),
  board('gigabyte-b850m-gaming-x-wifi6e','Gigabyte','B850M GAMING X WIFI6E (rev. 1.x)',giga('B850M-GAMING-X-WIFI6E-rev-1x'),'AM5','DDR5','mATX',[2280,2580,22110,25110],2025,false,undefined,4,undefined,4),
  board('gigabyte-b850m-ds3h-r12','Gigabyte','B850M DS3H (rev. 1.2)','https://www.gigabyte.com/hu/Motherboard/B850M-DS3H-rev-12/sp','AM5','DDR5','mATX',[2280,2580,22110,25110],2025,false,undefined,4,undefined,4),
  board('asrock-b850m-steel-legend-wifi','ASRock','B850M Steel Legend WiFi',asrock('B850M Steel Legend WiFi'),'AM5','DDR5','mATX',[2260,2280],2025,false,undefined,4,undefined,4),
  board('msi-mag-b860m-mortar-wifi','MSI','MAG B860M MORTAR WIFI',msi('MAG-B860M-MORTAR-WIFI'),'LGA1851','DDR5','mATX',[2242,2260,2280],2025,false,undefined,4,undefined,4),
  board('gigabyte-b860m-aorus-elite-wifi6e','Gigabyte','B860M AORUS ELITE WIFI6E',giga('B860M-AORUS-ELITE-WIFI6E'),'LGA1851','DDR5','mATX',[2280,2580,22110,25110],2025,false,undefined,4,undefined,4),
  board('asrock-b860m-steel-legend-wifi','ASRock','B860M Steel Legend WiFi','https://www.asrock.com/MB/Intel/B860M%20Steel%20Legend%20WiFi/index.es.asp','LGA1851','DDR5','mATX',[2280],2025,false,undefined,4,undefined,4),
  board('asus-rog-strix-x870e-e-gaming-wifi','ASUS','ROG STRIX X870E-E GAMING WIFI',"https://rog.asus.com/motherboards/rog-strix/rog-strix-x870e-e-gaming-wifi/spec/",'AM5','DDR5','ATX',[2242,2260,2280,22110],2024,false,undefined,4,undefined,4),
  board('msi-mpg-x870e-carbon-wifi','MSI','MPG X870E CARBON WIFI',msi('MPG-X870E-CARBON-WIFI'),'AM5','DDR5','ATX',[2260,2280,22110],2024,false,undefined,4,undefined,4),
  board('gigabyte-x870e-aorus-pro-ice','Gigabyte','X870E AORUS PRO ICE',giga('X870E-AORUS-PRO-ICE'),'AM5','DDR5','ATX',[2280,2580,22110,25110],2024,false,undefined,4,undefined,4),
  board('asus-tuf-b650m-plus-wifi','ASUS','TUF GAMING B650M-PLUS WIFI','https://www.asus.com/motherboards-components/motherboards/tuf-gaming/tuf-gaming-b650m-plus-wifi/techspec/','AM5','DDR5','mATX',[2242,2260,2280],2022,false,undefined,4,undefined,4),
  board('asus-tuf-b650-plus-wifi','ASUS','TUF GAMING B650-PLUS WIFI','https://www.asus.com/motherboards-components/motherboards/tuf-gaming/tuf-gaming-b650-plus-wifi/techspec/','AM5','DDR5','ATX',[2242,2260,2280,22110],2022,false,undefined,4,undefined,4),
  board('msi-mag-b650m-mortar-wifi','MSI','MAG B650M MORTAR WIFI',msi('MAG-B650M-MORTAR-WIFI'),'AM5','DDR5','mATX',[2260,2280],2022,false,undefined,6,undefined,4),
  // Quinta tanda: placas AM5/LGA1700 de entrada y mATX (revisión 2026-12-08).
  board('asus-prime-b650m-a-wifi-ii','ASUS','PRIME B650M-A WIFI II','https://www.asus.com/in/motherboards-components/motherboards/prime/prime-b650m-a-wifi-ii/techspec/','AM5','DDR5','mATX',[2242,2260,2280],2022,false,undefined,4,undefined,4),
  board('asus-prime-b650-plus','ASUS','PRIME B650-PLUS','https://www.asus.com/motherboards-components/motherboards/prime/prime-b650-plus/techspec/','AM5','DDR5','ATX',[2242,2260,2280,22110],2022,false,undefined,4,undefined,4),
  board('asus-prime-b650m-k','ASUS','PRIME B650M-K','https://www.asus.com/ea-sw/motherboards-components/motherboards/prime/prime-b650m-k/techspec/','AM5','DDR5','mATX',[2242,2260,2280],2023,false,undefined,4,undefined,2),
  board('asus-prime-b850m-a-wifi','ASUS','PRIME B850M-A WIFI','https://www.asus.com/motherboards-components/motherboards/prime/prime-b850m-a-wifi/techspec/','AM5','DDR5','mATX',[2242,2260,2280],2025,false,undefined,4,undefined,4),
  board('asus-prime-b840m-a-wifi','ASUS','PRIME B840M-A WIFI','https://www.asus.com/motherboards-components/motherboards/prime/prime-b840m-a-wifi/techspec/','AM5','DDR5','mATX',[2242,2260,2280],2025,false,undefined,4,undefined,4),
  board('asus-prime-a620m-k','ASUS','PRIME A620M-K','https://www.asus.com/me-en/motherboards-components/motherboards/prime/prime-a620m-k/techspec/','AM5','DDR5','mATX',[2242,2260,2280],undefined,false,undefined,4,undefined,2),
  board('gigabyte-b650m-ds3h-r1x','Gigabyte','B650M DS3H (rev. 1.x)',giga('B650M-DS3H-rev-1x'),'AM5','DDR5','mATX',[2280,2580,22110,25110],undefined,false,undefined,4,undefined,4),
  board('gigabyte-b550m-ds3h-r1x','Gigabyte','B550M DS3H (rev. 1.x)',giga('B550M-DS3H-rev-1x'),'AM4','DDR4','mATX',[2280,22110],undefined,false,undefined,4,[2280,22110],4),
  board('gigabyte-b760m-ds3h-ddr4-r1x','Gigabyte','B760M DS3H DDR4 (rev. 1.x)',giga('B760M-DS3H-DDR4-rev-1x'),'LGA1700','DDR4','mATX',[2280],undefined,false,undefined,4,undefined,4),
  board('asrock-b650m-hdv-m2','ASRock','B650M-HDV/M.2',asrock('B650M-HDV/M.2'),'AM5','DDR5','mATX',[2260,2280],undefined,false,undefined,4,undefined,2),
  board('asrock-a620m-pro-rs-wifi','ASRock','A620M Pro RS WiFi',asrock('A620M Pro RS WiFi'),'AM5','DDR5','mATX',[2260,2280],undefined,false,undefined,4,undefined,4),
  board('msi-pro-b760m-p-ddr4','MSI','PRO B760M-P DDR4',msi('PRO-B760M-P-DDR4'),'LGA1700','DDR4','mATX',[2242,2260,2280],2023,false,undefined,4,[2242,2260,2280],4),
  board('msi-pro-b760m-a-wifi-ddr4','MSI','PRO B760M-A WIFI DDR4',msi('PRO-B760M-A-WIFI-DDR4'),'LGA1700','DDR4','mATX',[2242,2260,2280],2023,false,undefined,4,[2242,2260,2280],4),
  board('asus-prime-h610m-a-wifi-d4','ASUS','PRIME H610M-A WIFI D4','https://www.asus.com/motherboards-components/motherboards/prime/prime-h610m-a-wifi-d4/techspec/','LGA1700','DDR4','mATX',[2242,2260,2280],undefined,false,undefined,4,undefined,2),
  // Sexta tanda: placas B850/B860/X870/B650 (revisión 2026-12-08).
  board('asus-rog-strix-b850-f-gaming-wifi','ASUS','ROG STRIX B850-F GAMING WIFI',"https://rog.asus.com/motherboards/rog-strix/rog-strix-b850-f-gaming-wifi/spec/",'AM5','DDR5','ATX',[2242,2260,2280,22110],2025,false,undefined,2,undefined,4),
  board('msi-mag-b850-tomahawk-max-wifi','MSI','MAG B850 TOMAHAWK MAX WIFI',msi('MAG-B850-TOMAHAWK-MAX-WIFI'),'AM5','DDR5','ATX',[2260,2280,22110],2025,false,undefined,4,undefined,4),
  board('gigabyte-x870-aorus-elite-wifi7','Gigabyte','X870 AORUS ELITE WIFI7 (rev. 1.2)',giga('X870-AORUS-ELITE-WIFI7-rev-12'),'AM5','DDR5','ATX',[2280,2580,22110,25110],2024,false,undefined,4,undefined,4),
  board('asus-tuf-b860m-plus-wifi','ASUS','TUF GAMING B860M-PLUS WIFI','https://www.asus.com/motherboards-components/motherboards/tuf-gaming/tuf-gaming-b860m-plus-wifi/techspec/','LGA1851','DDR5','mATX',[2242,2260,2280],2025,false,undefined,4,undefined,4),
  board('msi-b650-gaming-plus-wifi','MSI','B650 GAMING PLUS WIFI',msi('B650-GAMING-PLUS-WIFI'),'AM5','DDR5','ATX',[2260,2280,22110],undefined,false,undefined,4,undefined,4),
  board('gigabyte-b850-eagle-wifi6e','Gigabyte','B850 EAGLE WIFI6E (rev. 1.x)','https://www.aorus.com/motherboards/B850-EAGLE-WIFI6E-rev-1x/specification','AM5','DDR5','ATX',[2280,22110],2025,false,undefined,4,undefined,4),
  // Octava tanda: placas B850/B860/Z890 (revisión 2026-12-08).
  board('asus-rog-strix-z890-a-gaming-wifi','ASUS','ROG STRIX Z890-A GAMING WIFI','https://rog.asus.com/motherboards/rog-strix/rog-strix-z890-a-gaming-wifi/spec/','LGA1851','DDR5','ATX',[2242,2260,2280,22110],2024,false,undefined,4,[2242,2260,2280],4),
  board('asus-rog-strix-b850-a-gaming-wifi','ASUS','ROG STRIX B850-A GAMING WIFI','https://rog.asus.com/motherboards/rog-strix/rog-strix-b850-a-gaming-wifi/spec/','AM5','DDR5','ATX',[2242,2260,2280,22110],2025,false,undefined,2,undefined,4),
  board('msi-mpg-b850-edge-ti-wifi','MSI','MPG B850 EDGE TI WIFI',msi('MPG-B850-EDGE-TI-WIFI'),'AM5','DDR5','ATX',[2260,2280,22110],2025,false,undefined,4,undefined,4),
  board('gigabyte-b860-aorus-elite-wifi7','Gigabyte','B860 AORUS ELITE WIFI7',giga('B860-AORUS-ELITE-WIFI7'),'LGA1851','DDR5','ATX',[2280,2580,22110,25110],2025,false,undefined,4,undefined,4),
  board('asrock-b850m-pro-rs-wifi','ASRock','B850M Pro RS WiFi',asrock('B850M Pro RS WiFi'),'AM5','DDR5','mATX',[2280],2025,false,undefined,4,undefined,4),
  board('msi-b650m-gaming-plus-wifi','MSI','B650M GAMING PLUS WIFI',msi('B650M-GAMING-PLUS-WIFI'),'AM5','DDR5','mATX',[2260,2280],2024,false,undefined,4,undefined,4),
  // Novena tanda: placas B650/X870 y LGA1700 (revisión 2026-12-08).
  board('msi-mpg-b650-carbon-wifi','MSI','MPG B650 CARBON WIFI',msi('MPG-B650-CARBON-WIFI'),'AM5','DDR5','ATX',[2260,2280,22110],2023,false,undefined,4,undefined,4),
  board('asrock-b650-steel-legend-wifi','ASRock','B650 Steel Legend WiFi',asrock('B650 Steel Legend WiFi'),'AM5','DDR5','ATX',[2242,2260,2280,22110],2023,false,undefined,4,undefined,4),
  board('asus-rog-strix-b760-f-gaming-wifi','ASUS','ROG STRIX B760-F GAMING WIFI','https://rog.asus.com/motherboards/rog-strix/rog-strix-b760-f-gaming-wifi/spec/','LGA1700','DDR5','ATX',[2242,2260,2280,22110],2023,false,undefined,4,undefined,4),
  board('msi-pro-z790-p-wifi','MSI','PRO Z790-P WIFI',msi('PRO-Z790-P-WIFI'),'LGA1700','DDR5','ATX',[2242,2260,2280,22110],2023,false,undefined,4,undefined,4),
  board('asus-prime-x870-p-wifi','ASUS','PRIME X870-P WIFI','https://www.asus.com/motherboards-components/motherboards/prime/prime-x870-p-wifi/techspec/','AM5','DDR5','ATX',[2242,2260,2280,22110],2024,false,undefined,4,undefined,4),
  board('gigabyte-x870-gaming-wifi6','Gigabyte','X870 GAMING WIFI6 (rev. 1.x)','https://www.gigabyte.com/Motherboard/X870-GAMING-WIFI6-rev-1x/sp','AM5','DDR5','ATX',[2242,2260,2280,22110],2024,false,undefined,4,undefined,4),
  // Décima tanda: placas B850/B860/X870/Z890 (revisión 2026-12-09).
  board('asus-tuf-x870-plus-wifi','ASUS','TUF GAMING X870-PLUS WIFI','https://www.asus.com/motherboards-components/motherboards/tuf-gaming/tuf-gaming-x870-plus-wifi/techspec/','AM5','DDR5','ATX',[2242,2260,2280,22110],2024,false,undefined,2,undefined,4),
  board('asrock-x870-pro-rs-wifi','ASRock','X870 Pro RS WiFi',asrock('X870 Pro RS WiFi'),'AM5','DDR5','ATX',[2230,2242,2260,2280],2024,false,undefined,4,[2280],4),
  board('msi-mpg-z890-edge-ti-wifi','MSI','MPG Z890 EDGE TI WIFI',msi('MPG-Z890-EDGE-TI-WIFI'),'LGA1851','DDR5','ATX',[2260,2280,22110],2024,false,undefined,4,[2260,2280,22110],4),
  board('asus-rog-strix-b860-a-gaming-wifi','ASUS','ROG STRIX B860-A GAMING WIFI','https://rog.asus.com/motherboards/rog-strix/rog-strix-b860-a-gaming-wifi/spec/','LGA1851','DDR5','ATX',[2242,2260,2280,22110],2025,false,undefined,4,undefined,4),
  board('gigabyte-b860m-gaming-x-wifi6e','Gigabyte','B860M GAMING X WIFI6E (rev. 1.x)',giga('B860M-GAMING-X-WIFI6E-rev-1x'),'LGA1851','DDR5','mATX',[2280,2580,22110,25110],2025,false,undefined,4,undefined,4),
  board('msi-pro-b860-p-wifi','MSI','PRO B860-P WIFI',msi('PRO-B860-P-WIFI'),'LGA1851','DDR5','ATX',[2242,2260,2280],2025,false,undefined,4,undefined,4),
  // Undécima tanda: placas B850/B860/X870 (revisión 2026-12-09).
  board('asus-rog-strix-x870-a-gaming-wifi','ASUS','ROG STRIX X870-A GAMING WIFI','https://rog.asus.com/motherboards/rog-strix/rog-strix-x870-a-gaming-wifi/spec/','AM5','DDR5','ATX',[2242,2260,2280,22110],2024,false,undefined,2,undefined,4),
  intelMiniItx('msi-mpg-b860i-edge-ti-wifi','MSI','MPG B860I EDGE TI WIFI',msi('MPG-B860I-EDGE-TI-WIFI'),'LGA1851','DDR5',[2280],2,['PCIe 5.0 ×4','PCIe 4.0 ×4'],'Wi-Fi 7'),
  miniItxAm5('gigabyte-b850i-aorus-pro-r10','Gigabyte','B850I AORUS PRO (rev. 1.0)',giga('B850I-AORUS-PRO-rev-10'),['Hasta PCIe 5.0 ×4 según CPU','PCIe 4.0 ×4'],'Wi-Fi 7'),
  board('asus-prime-b850-plus-wifi','ASUS','PRIME B850-PLUS WIFI','https://www.asus.com/motherboards-components/motherboards/prime/prime-b850-plus-wifi/techspec/','AM5','DDR5','ATX',[2242,2260,2280,22110],2025,false,undefined,4,undefined,4),
  board('msi-pro-b860m-a-wifi','MSI','PRO B860M-A WIFI',msi('PRO-B860M-A-WIFI'),'LGA1851','DDR5','mATX',[2242,2260,2280],2025,false,undefined,4,undefined,4),
  board('asrock-b860-pro-rs','ASRock','B860 Pro RS','https://www.asrock.com/MB/Intel/B860%20Pro%20RS/index.asp','LGA1851','DDR5','ATX',[2230,2242,2260,2280],2025,false,undefined,4,undefined,4),
  // Duodécima tanda: placas B860/Z890 (revisión 2026-12-09).
  board('asrock-b860-steel-legend-wifi','ASRock','B860 Steel Legend WiFi','https://www.asrock.com/MB/Intel/B860%20Steel%20Legend%20WiFi/index.asp','LGA1851','DDR5','ATX',[2230,2242,2260,2280],2025,false,undefined,4,undefined,4),
  intelMiniItx('gigabyte-b860i-aorus-pro-ice','Gigabyte','B860I AORUS PRO ICE',giga('B860I-AORUS-PRO-ICE'),'LGA1851','DDR5',[2280],2,['PCIe 5.0 ×4','PCIe 4.0 ×4'],'Wi-Fi 7'),
  board('asus-rog-strix-z890-e-gaming-wifi','ASUS','ROG STRIX Z890-E GAMING WIFI','https://rog.asus.com/motherboards/rog-strix/rog-strix-z890-e-gaming-wifi/spec/','LGA1851','DDR5','ATX',[2242,2260,2280,22110],2024,false,undefined,4,[2242,2260,2280],4),
  board('msi-pro-z890-p-wifi','MSI','PRO Z890-P WIFI',msi('PRO-Z890-P-WIFI'),'LGA1851','DDR5','ATX',[2242,2260,2280,22110],2024,false,undefined,4,[2242,2260,2280],4),
  intelMiniItx('msi-mpg-z890i-edge-ti-wifi','MSI','MPG Z890I EDGE TI WIFI',msi('MPG-Z890I-EDGE-TI-WIFI'),'LGA1851','DDR5',[2280],2,['PCIe 5.0 ×4','PCIe 4.0 ×4','PCIe 4.0 ×4','PCIe 4.0 ×4'],'Wi-Fi 7'),
  board('gigabyte-b860-aorus-elite-wifi7-ice','Gigabyte','B860 AORUS ELITE WIFI7 ICE',giga('B860-AORUS-ELITE-WIFI7-ICE'),'LGA1851','DDR5','ATX',[2280,2580,22110,25110],2025,false,undefined,4,undefined,4),
  profiledDdr5('corsair-vengeance-rgb-32-6000-cl30','Corsair','VENGEANCE RGB 32 GB DDR5-6000 CL30','CMH32GX5M2B6000Z30K','https://www.corsair.com/us/en/p/memory/cmh32gx5m2b6000z30k/vengeance-rgb-32gb-2x16gb-ddr5-dram-6000mt-s-cl30-amd-expo-intel-xmp-memory-kit-cmh32gx5m2b6000z30k',32,2,30,44,['EXPO','XMP 3.0']),
  profiledDdr5('corsair-vengeance-rgb-64-6000-cl30','Corsair','VENGEANCE RGB 64 GB DDR5-6000 CL30','CMH64GX5M2B6000Z30','https://www.corsair.com/us/en/p/memory/cmh64gx5m2b6000z30/vengeance-rgb-64gb-2x32gb-ddr5-dram-6000mt-s-cl30-amd-expo-memory-kit-cmh64gx5m2b6000z30',64,2,30,44,['EXPO','XMP 3.0']),
  profiledDdr5('corsair-vengeance-64-6000-cl30','Corsair','VENGEANCE 64 GB DDR5-6000 CL30','CMK64GX5M2B6000Z30','https://www.corsair.com/eu/en/p/memory/cmk64gx5m2b6000z30/vengeance-64gb-2x32gb-ddr5-dram-6000mt-s-cl30-amd-expo-memory-kit-cmk64gx5m2b6000z30',64,2,30,35,['EXPO','XMP 3.0']),
  ramMeasured('gskill-trident-z5-neo-rgb-64-6000-cl30','G.Skill','Trident Z5 Neo RGB 64 GB DDR5-6000 CL30','F5-6000J3036G32GX2-TZ5NR','https://www.gskill.com/search?keywords=F5-6000J3036G32GX2-TZ5NR','DDR5','2 × 32 GB · DDR5 · 6000 MT/s CL30',64,2,44,6000,30,['EXPO','XMP 3.0']),
  ramMeasured('gskill-flare-x5-64-6000-cl30','G.Skill','Flare X5 64 GB DDR5-6000 CL30','F5-6000J3040G32GX2-FX5','https://www.gskill.com/search?keywords=F5-6000J3040G32GX2-FX5','DDR5','2 × 32 GB · DDR5 · 6000 MT/s CL30',64,2,33,6000,30,['EXPO']),
  kit("kingston-fury-rgb-64-6000-cl30","FURY Beast RGB 64 GB DDR5-6000 CL30","KF560C30BBEAK2-64","KF560C30BBEAK2-64","DDR5",64,2,6000,30,42.23,["EXPO","XMP 3.0"]),
  // Altura 42,23 mm seg\u00fan el datasheet de Kingston para FURY Beast RGB; Icecat indica 44 mm.
  kit('kingston-fury-rgb-64-6400-cl32','FURY Beast RGB 64 GB DDR5-6400 CL32','KF564C32BBEAK2-64','KF564C32BBEAK2-64','DDR5',64,2,6400,32,42.23,['EXPO','XMP 3.0']),
  ramMeasured('teamgroup-delta-rgb-32-6000-cl30','TeamGroup','T-FORCE DELTA RGB Black 32 GB DDR5-6000 CL30','FF3D532G6000HC30DC01','https://images.teamgroupinc.com/products/memory/u-dimm/ddr5/delta-rgb/edm/delta-rgb-en.pdf#page=4','DDR5','2 × 16 GB · DDR5 · 6000 MT/s CL30',32,2,46.1,6000,30,['EXPO','XMP 3.0']),
  ram('crucial-ddr5-64-5600','Crucial','UDIMM 64 GB DDR5-5600','CT2K32G56C46U5','https://www.crucial.com/memory/ddr5/ct2k32g56c46u5','DDR5','2 × 32 GB · DDR5 · 5600 MT/s CL46'),
  ramMeasured('gskill-ripjaws-v-32-3600-cl16','G.Skill','Ripjaws V 32 GB DDR4-3600 CL16','F4-3600C16D-32GVKC','https://www.gskill.com/specification/165/184/1562831784/F4-3600C16D-32GVKC-Specification','DDR4','2 × 16 GB · DDR4 · 3600 MT/s CL16',32,2,42,3600,16,['XMP 2.0']),
  // Altura 42 mm seg\u00fan G.Skill; idealo indica 40 mm para este SKU; se registra el valor oficial, el m\u00e1s conservador.
  ramMeasured('gskill-ripjaws-v-16-3200-cl16','G.Skill','Ripjaws V 16 GB DDR4-3200 CL16','F4-3200C16D-16GVKB','https://www.gskill.com/product/165/184/1536110676/F4-3200C16D-16GVKB','DDR4','2 \u00d7 8 GB \u00b7 DDR4 \u00b7 3200 MT/s CL16',16,2,42,3200,16,['XMP 2.0']),
  // Quinta tanda: kits DDR5-5600/6000/6400 y DDR4 (revisión 2026-12-08).
  ramMeasured('corsair-vengeance-64-5600-cl40','Corsair','VENGEANCE 64 GB DDR5-5600 CL40','CMK64GX5M2B5600C40','https://www.corsair.com/eu/en/p/memory/cmk64gx5m2b5600c40/vengeance-64gb-2x32gb-ddr5-dram-5600mt-s-cl40-amd-expo-intel-xmp-memory-kit-cmk64gx5m2b5600c40','DDR5','2 × 32 GB · DDR5 · 5600 MT/s CL40',64,2,35,5600,40,['XMP 3.0']),
  ramMeasured('corsair-vengeance-32-5600-cl36','Corsair','VENGEANCE 32 GB DDR5-5600 CL36','CMK32GX5M2B5600Z36','https://www.corsair.com/es/en/p/memory/cmk32gx5m2b5600z36/vengeance-32gb-2x16gb-ddr5-dram-5600mt-s-c36-amd-expo-memory-kit-cmk32gx5m2b5600z36','DDR5','2 × 16 GB · DDR5 · 5600 MT/s CL36',32,2,35,5600,36,['EXPO','XMP 3.0']),
  ramMeasured('gskill-ripjaws-s5-64-6000-cl30','G.Skill','Ripjaws S5 64 GB DDR5-6000 CL30','F5-6000J3040G32GX2-RS5K','https://www.gskill.com/search?keywords=F5-6000J3040G32GX2-RS5K','DDR5','2 × 32 GB · DDR5 · 6000 MT/s CL30',64,2,33,6000,30,['XMP 3.0']),
  ramMeasured('kingston-fury-rgb-16-6000-cl36','Kingston','FURY Beast RGB 16 GB DDR5-6000 CL36','KF560C36BBEAK2-16','https://www.kingston.com/datasheets/KF560C36BBEAK2-16.pdf','DDR5','2 × 8 GB · DDR5 · 6000 MT/s CL36 · RGB',16,2,42.23,6000,36,['EXPO','XMP 3.0']),
  ram('crucial-pro-32-5600','Crucial','Pro Black 32 GB DDR5-5600','CP2K16G56C46U5','https://www.crucial.com/memory/ddr5/cp2k16g56c46u5','DDR5','2 × 16 GB · DDR5 · 5600 MT/s CL46 · XMP 3.0 y EXPO'),
  ram('crucial-pro-64-5600','Crucial','Pro Black 64 GB DDR5-5600','CP2K32G56C46U5','https://www.crucial.com/memory/ddr5/cp2k32g56c46u5','DDR5','2 \u00d7 32 GB \u00b7 DDR5 \u00b7 5600 MT/s CL46 \u00b7 XMP 3.0 y EXPO'),
  ramMeasured('teamgroup-delta-rgb-32-6400-cl32','TeamGroup','T-FORCE DELTA RGB Black 32 GB DDR5-6400 CL32','FF3D532G6400HC32ADC01','https://images.teamgroupinc.com/products/memory/u-dimm/ddr5/delta-rgb/edm/delta-rgb-en.pdf#page=4','DDR5','2 × 16 GB · DDR5 · 6400 MT/s CL32',32,2,46.1,6400,32,['XMP 3.0','EXPO']),
  // Octava tanda: kits DDR5 (revisión 2026-12-08).
  ramMeasured('gskill-trident-z5-rgb-96-6400-cl32','G.Skill','Trident Z5 RGB 96 GB DDR5-6400 CL32','F5-6400J3239F48GX2-TZ5RK','https://www.gskill.com/search?keywords=F5-6400J3239F48GX2-TZ5RK','DDR5','2 × 48 GB · DDR5 · 6400 MT/s CL32',96,2,44,6400,32,['XMP 3.0']),
  ramMeasured('corsair-vengeance-32-6000-cl36','Corsair','VENGEANCE 32 GB DDR5-6000 CL36','CMK32GX5M2B6000C36','https://www.corsair.com/es/en/p/memory/cmk32gx5m2b6000c36/vengeance-32gb-2x16gb-ddr5-dram-6000mhz-c36-memory-kit-black-cmk32gx5m2b6000c36','DDR5','2 × 16 GB · DDR5 · 6000 MT/s CL36',32,2,35,6000,36,['XMP 3.0']),
  ramMeasured('patriot-viper-venom-64-6000-cl30','Patriot','Viper Venom 64 GB DDR5-6000 CL30','PVV564G600C30K','https://patriot-cms-media.sgp1.cdn.digitaloceanspaces.com/Product_Sheet_Viper_Venom_V26_Q3a_b76ebb043d.pdf','DDR5','2 × 32 GB · DDR5 · 6000 MT/s CL30',64,2,43,6000,30,['XMP 3.0','EXPO']),
  ramMeasured('teamgroup-vulcan-black-64-6000-cl30','TeamGroup','T-FORCE VULCAN Black 64 GB DDR5-6000 CL30','FLBD564G6000HC30CDC01','https://www.teamgroupinc.com/en/product-detail/memory/T-FORCE/vulcan-ddr5-black/vulcan-ddr5-black-FLBD564G6000HC30CDC01/','DDR5','2 × 32 GB · DDR5 · 6000 MT/s CL30',64,2,32.7,6000,30,['XMP 3.0','EXPO']),
  kit('kingston-fury-renegade-rgb-64-6400-cl32','FURY Renegade RGB 64 GB DDR5-6400 CL32','KF564C32RSAK2-64','KF564C32RSAK2-64','DDR5',64,2,6400,32,44,['XMP 3.0']),
  // Novena tanda: kits DDR5 (revisión 2026-12-08).
  ramMeasured('gskill-trident-z5-rgb-32-6000-cl30','G.Skill','Trident Z5 RGB 32 GB DDR5-6000 CL30','F5-6000J3038F16GX2-TZ5RK','https://www.gskill.com/specification/165/371/1703480019/F5-6000J3038F16GX2-TZ5RK-Specification','DDR5','2 × 16 GB · DDR5 · 6000 MT/s CL30',32,2,44,6000,30,['XMP 3.0','EXPO']),
  ramMeasured('corsair-vengeance-64-6400-cl32','Corsair','VENGEANCE 64 GB DDR5-6400 CL32','CMK64GX5M2B6400C32','https://www.corsair.com/es/en/p/memory/cmk64gx5m2b6400c32/vengeance-64gb-2x32gb-ddr5-dram-6400mhz-c32-memory-kit-black-cmk64gx5m2b6400c32','DDR5','2 × 32 GB · DDR5 · 6400 MT/s CL32',64,2,35,6400,32,['XMP 3.0']),
  ramMeasured('kingston-fury-beast-rgb-32-6400-cl32','Kingston','FURY Beast RGB 32 GB DDR5-6400 CL32','KF564C32BBAK2-32','https://www.kingston.com/datasheets/KF564C32BBAK2-32.pdf','DDR5','2 × 16 GB · DDR5 · 6400 MT/s CL32',32,2,42.23,6400,32,['XMP 3.0','EXPO']),
  ramMeasured('teamgroup-delta-rgb-32-6000-cl38','TeamGroup','T-FORCE DELTA RGB Black 32 GB DDR5-6000 CL38','FF3D532G6000HC38ADC01','https://images.teamgroupinc.com/products/memory/u-dimm/ddr5/delta-rgb/edm/delta-rgb-en.pdf#page=9','DDR5','2 × 16 GB · DDR5 · 6000 MT/s CL38',32,2,46.1,6000,38,['XMP 3.0','EXPO']),
  ramMeasured('adata-xpg-lancer-blade-32-6000-cl30','ADATA','XPG LANCER BLADE 32 GB DDR5-6000 CL30','AX5U6000C3016G-DTLABBK','https://www.adata.com/en/xpg/lancer-blade-ddr5/','DDR5','2 × 16 GB · DDR5 · 6000 MT/s CL30',32,2,38,6000,30,['XMP 3.0','EXPO']),
  // Décima tanda: kits DDR5 (revisión 2026-12-09).
  kit('kingston-fury-renegade-rgb-32-6400-cl32','FURY Renegade RGB 32 GB DDR5-6400 CL32','KF564C32RSAK2-32','KF564C32RSAK2-32','DDR5',32,2,6400,32,44,['XMP 3.0']),
  ramMeasured('corsair-vengeance-rgb-32-6400-cl32','Corsair','VENGEANCE RGB 32 GB DDR5-6400 CL32','CMH32GX5M2B6400C32','https://www.corsair.com/fr/en/p/memory/cmh32gx5m2b6400c32/vengeance-rgb-32gb-2x16gb-ddr5-dram-6400mhz-c32-memory-kit-black','DDR5','2 × 16 GB · DDR5 · 6400 MT/s CL32',32,2,44,6400,32,['XMP 3.0']),
  ramMeasured('gskill-trident-z5-rgb-32-6400-cl30','G.Skill','Trident Z5 RGB 32 GB DDR5-6400 CL30','F5-6400J3039G16GX2-TZ5RK','https://www.gskill.com/search?keywords=F5-6400J3039G16GX2-TZ5RK','DDR5','2 × 16 GB · DDR5 · 6400 MT/s CL30',32,2,44,6400,30,['XMP 3.0']),
  ramMeasured('teamgroup-delta-rgb-32-6800-cl34','TeamGroup','T-FORCE DELTA RGB Black 32 GB DDR5-6800 CL34','FF3D532G6800HC34BDC01','https://images.teamgroupinc.com/products/memory/u-dimm/ddr5/delta-rgb/edm/delta-rgb-en.pdf','DDR5','2 × 16 GB · DDR5 · 6800 MT/s CL34',32,2,46.1,6800,34,['XMP 3.0']),
  ramMeasured('patriot-viper-venom-32-6400-cl32','Patriot','Viper Venom 32 GB DDR5-6400 CL32','PVV532G640C32K','https://www.patriotmemory.com/products/viper-venom-ddr5','DDR5','2 × 16 GB · DDR5 · 6400 MT/s CL32',32,2,43,6400,32,['XMP 3.0','EXPO']),
  // Undécima tanda: kits DDR5 de 64 GB (revisión 2026-12-09).
  ramMeasured('corsair-vengeance-rgb-64-6400-cl32','Corsair','VENGEANCE RGB 64 GB DDR5-6400 CL32','CMH64GX5M2B6400C32','https://www.corsair.com/us/en/p/memory/cmh64gx5m2b6400c32/vengeance-rgb-64gb-2x32gb-ddr5-dram-6400mts-c32-memory-kit-black-cmh64gx5m2b6400c32','DDR5','2 × 32 GB · DDR5 · 6400 MT/s CL32',64,2,44,6400,32,['XMP 3.0']),
  kit('kingston-fury-64-6400-cl32','FURY Beast 64 GB DDR5-6400 CL32','KF564C32BBK2-64','KF564C32BBK2-64','DDR5',64,2,6400,32,34.9,['EXPO','XMP 3.0']),
  ramMeasured('adata-xpg-lancer-blade-64-6000-cl30','ADATA','XPG LANCER BLADE 64 GB DDR5-6000 CL30','AX5U6000C3032G-DTLABBK','https://www.adata.com/en/xpg/lancer-blade-ddr5/','DDR5','2 × 32 GB · DDR5 · 6000 MT/s CL30',64,2,38,6000,30,['XMP 3.0','EXPO']),
  ramMeasured('teamgroup-delta-rgb-64-6400-cl30','TeamGroup','T-FORCE DELTA RGB Black 64 GB DDR5-6400 CL30','FF3D564G6400HC30CDC01','https://images.teamgroupinc.com/products/memory/u-dimm/ddr5/delta-rgb/edm/delta-rgb-en.pdf','DDR5','2 × 32 GB · DDR5 · 6400 MT/s CL30',64,2,46.1,6400,30,['XMP 3.0','EXPO']),
  ramMeasured('patriot-viper-venom-64-6400-cl32','Patriot','Viper Venom 64 GB DDR5-6400 CL32','PVV564G640C32K','https://www.patriotmemory.com/products/viper-venom-ddr5','DDR5','2 × 32 GB · DDR5 · 6400 MT/s CL32',64,2,43,6400,32,['XMP 3.0','EXPO']),
  // Duodécima tanda: kits de 96 GB y DDR4 de 64 GB (revisión 2026-12-09).
  ramMeasured('corsair-vengeance-96-6000-cl30','Corsair','VENGEANCE 96 GB DDR5-6000 CL30','CMK96GX5M2B6000C30','https://www.corsair.com/es/en/p/memory/cmk96gx5m2b6000c30/vengeance-96gb-2x48gb-ddr5-dram-6000mhz-c30-memory-kit-black-cmk96gx5m2b6000c30','DDR5','2 × 48 GB · DDR5 · 6000 MT/s CL30',96,2,35,6000,30,['XMP 3.0']),
  flare('gskill-flare-x5-96-6000-cl30','Flare X5 96 GB DDR5-6000 CL30','F5-6000J3036F48GX2-FX5','1731653457',96,2,30,['EXPO','XMP 3.0']),
  ramMeasured('gskill-trident-z5-rgb-96-6000-cl30','G.Skill','Trident Z5 RGB 96 GB DDR5-6000 CL30','F5-6000J3036F48GX2-TZ5RK','https://www.gskill.com/search?keywords=F5-6000J3036F48GX2-TZ5RK','DDR5','2 × 48 GB · DDR5 · 6000 MT/s CL30',96,2,44,6000,30,['XMP 3.0']),
  kit('kingston-fury-renegade-rgb-96-6000-cl32','FURY Renegade RGB 96 GB DDR5-6000 CL32','KF560C32RSAK2-96','KF560C32RSAK2-96','DDR5',96,2,6000,32,44,['XMP 3.0']),
  ramMeasured('gskill-ripjaws-v-64-3600-cl16','G.Skill','Ripjaws V 64 GB DDR4-3600 CL16','F4-3600C16D-64GVK','https://www.gskill.com/search?keywords=F4-3600C16D-64GVK','DDR4','2 × 32 GB · DDR4 · 3600 MT/s CL16',64,2,42,3600,16,['XMP 2.0']),
  ssd('crucial-t500-4tb','Crucial','T500 4 TB','CT4000T500SSD8',t500,'4 TB','4.0',2024),
  ssd('crucial-t500-500gb','Crucial','T500 500 GB','CT500T500SSD8',t500,'500 GB','4.0',2023),
  ssd('crucial-t700-1tb','Crucial','T700 1 TB','CT1000T700SSD3',t700,'1 TB','5.0',2023),
  ssd('kingston-renegadeg5-4tb','Kingston','FURY Renegade G5 4 TB','SFYR2S/4T0',kpdf('SFYR2S_en'),'4 TB','5.0',2025),
  ssd('kingston-renegadeg5-8tb','Kingston','FURY Renegade G5 8 TB','SFYR2D/8T1',kpdf('SFYR2S_en'),'8 TB','5.0',2025),
  ssd('sabrent-rocket-4-plus-2tb','Sabrent','Rocket 4 Plus 2 TB','SB-RKT4P-2TB','https://sabrent.com/products/sb-rkt4p-2tb','2 TB','4.0',2021),
  ssd('sabrent-rocket-5-2tb','Sabrent','Rocket 5 2 TB','SB-RKT5-2TB','https://sabrent.com/products/sb-rkt5-2tb','2 TB','5.0',2024),
  ssd('sk-hynix-platinum-p41-1tb','SK hynix','Platinum P41 1 TB','Platinum P41 1TB','https://ssd.skhynix.com/platinum_p41/','1 TB','4.0',2022),
  ssd('kingston-kc3000-512gb','Kingston','KC3000 512 GB','SKC3000S/512G',kpdf('KC3000_en'),'512 GB','4.0',2021),
  // Quinta tanda: capacidades que faltaban en Gen4/Gen5 y gama de entrada (revisión 2026-12-08).
  ssd('western-digital-blue-sn580-1tb','Western Digital','WD Blue SN580 1 TB','WDS100T3B0E','https://documents.sandisk.com/content/dam/asset-library/en_us/assets/public/western-digital/product/internal-drives/wd-blue-ssd/product-brief-wd-blue-sn580-nvme-ssd.pdf','1 TB','4.0',2023),
  ssd('western-digital-blue-sn580-250gb','Western Digital','WD Blue SN580 250 GB','WDS250G3B0E','https://documents.sandisk.com/content/dam/asset-library/en_us/assets/public/western-digital/product/internal-drives/wd-blue-ssd/product-brief-wd-blue-sn580-nvme-ssd.pdf','250 GB','4.0',2023),
  ssd('western-digital-blue-sn580-500gb','Western Digital','WD Blue SN580 500 GB','WDS500G3B0E','https://documents.sandisk.com/content/dam/asset-library/en_us/assets/public/western-digital/product/internal-drives/wd-blue-ssd/product-brief-wd-blue-sn580-nvme-ssd.pdf','500 GB','4.0',2023),
  ssd('western-digital-blue-sn580-2tb','Western Digital','WD Blue SN580 2 TB','WDS200T3B0E','https://documents.sandisk.com/content/dam/asset-library/en_us/assets/public/western-digital/product/internal-drives/wd-blue-ssd/product-brief-wd-blue-sn580-nvme-ssd.pdf','2 TB','4.0'),
  ssd('western-digital-blue-sn5000-1tb','Western Digital','WD Blue SN5000 1 TB','WDS100T4B0E','https://www.sandisk.com/en-gb/products/ssd/internal-ssd/wd-blue-sn5000-nvme-ssd','1 TB','4.0',2024),
  ssd('western-digital-blue-sn5000-2tb','Western Digital','WD Blue SN5000 2 TB','WDS200T4B0E','https://www.sandisk.com/en-gb/products/ssd/internal-ssd/wd-blue-sn5000-nvme-ssd','2 TB','4.0',2024),
  ssd('western-digital-blue-sn5000-4tb','Western Digital','WD Blue SN5000 4 TB','WDS400T4B0E','https://www.sandisk.com/en-gb/products/ssd/internal-ssd/wd-blue-sn5000-nvme-ssd','4 TB','4.0',2024),
  ssd('western-digital-blue-sn5000-500gb','Western Digital','WD Blue SN5000 500 GB','WDS500G4B0E','https://www.sandisk.com/en-gb/products/ssd/internal-ssd/wd-blue-sn5000-nvme-ssd','500 GB','4.0',2024),
  part('samsung-990-evo-plus-4tb','ssd','Samsung','990 EVO Plus 4 TB','MZ-V9S4T0BW','https://download.semiconductor.samsung.com/resources/data-sheet/samsung_nvme_ssd_990_evo_plus_datasheet_rev.1.0_10139908981125.pdf#page=4',{storage:'NVMe 2280',capacity:'4 TB'},'4 TB · M.2 2280 · NVMe PCIe 4.0 ×4 / 5.0 ×2',2024),
  ssd('crucial-p3-plus-500gb','Crucial','P3 Plus 500 GB','CT500P3PSSD8',p3plus,'500 GB','4.0',2022),
  ssd('crucial-p3-plus-4tb','Crucial','P3 Plus 4 TB','CT4000P3PSSD8',p3plus,'4 TB','4.0',2022),
  ssd('kingston-nv3-500gb','Kingston','NV3 500 GB','SNV3S/500G',kpdf('snv3s_es'),'500 GB','4.0',2024),
  ssd('lexar-nm790-1tb','Lexar','NM790 1 TB','LNM790X001T-RNNNG','https://resources.lexar.com/download/1048/documents/13165/lexar-productsheet-ssd-nm790-en-202410.pdf','1 TB','4.0'),
  ssd('samsung-980-pro-2tb','Samsung','980 PRO 2 TB','MZ-V8P2T0BW',samsung('MZ-V8P2T0BW'),'2 TB','4.0',2020),
  ssd('seagate-firecuda-530-4tb','Seagate','FireCuda 530 4 TB','ZP4000GM30013',fire530,'4 TB','4.0',2021),
  // Sexta tanda: gama de entrada NV2, Crucial P3 Gen3, 990 EVO y FireCuda 530 500 GB (revisión 2026-12-08).
  ssd('kingston-nv2-1tb','Kingston','NV2 1 TB','SNV2S/1000G',kpdf('SNV2S_en'),'1 TB','4.0',2022),
  ssd('kingston-nv2-2tb','Kingston','NV2 2 TB','SNV2S/2000G',kpdf('SNV2S_en'),'2 TB','4.0',2022),
  ssd('crucial-p3-1tb','Crucial','P3 1 TB','CT1000P3SSD8','https://www.digitec.ch/Files/6/6/1/6/2/3/1/3/crucial-p3-productflyer-consumer.pdf','1 TB','3.0',2022),
  part('samsung-990-evo-1tb','ssd','Samsung','990 EVO 1 TB','MZ-V9E1T0BW',samsung('MZ-V9E1T0BW'),{storage:'NVMe 2280',capacity:'1 TB'},'1 TB · M.2 2280 · NVMe PCIe 4.0 ×4 / 5.0 ×2',2024),
  part('samsung-990-evo-2tb','ssd','Samsung','990 EVO 2 TB','MZ-V9E2T0BW',samsung('MZ-V9E2T0BW'),{storage:'NVMe 2280',capacity:'2 TB'},'2 TB · M.2 2280 · NVMe PCIe 4.0 ×4 / 5.0 ×2',2024),
  ssd('seagate-firecuda-530-500gb','Seagate','FireCuda 530 500 GB','ZP500GM30013',fire530,'500 GB','4.0',2021),
  // Octava tanda: SSD NVMe (revisión 2026-12-08).
  ssd('kingston-nv2-250gb','Kingston','NV2 250 GB','SNV2S/250G',kpdf('SNV2S_en'),'250 GB','4.0',2022),
  ssd('kingston-nv2-500gb','Kingston','NV2 500 GB','SNV2S/500G',kpdf('SNV2S_en'),'500 GB','4.0',2022),
  ssd('kingston-nv2-4tb','Kingston','NV2 4 TB','SNV2S/4000G',kpdf('SNV2S_en'),'4 TB','4.0',2022),
  ssd('crucial-p3-2tb','Crucial','P3 2 TB','CT2000P3SSD8','https://www.digitec.ch/Files/6/6/1/6/2/3/1/3/crucial-p3-productflyer-consumer.pdf','2 TB','3.0',2022),
  ssd('kingston-fury-renegade-500gb','Kingston','FURY Renegade 500 GB','SFYRS/500G','https://www.kingston.com/en/company/press/article/64924','500 GB','4.0',2021),
  ssd('kingston-fury-renegade-2tb','Kingston','FURY Renegade 2 TB','SFYRD/2000G','https://www.kingston.com/en/company/press/article/64924','2 TB','4.0',2021),
  ssd('sabrent-rocket-4-plus-1tb','Sabrent','Rocket 4 Plus 1 TB','SB-RKT4P-1TB','https://sabrent.com/products/sb-rkt4p-1tb','1 TB','4.0',2021),
  ssd('sabrent-rocket-4-plus-4tb','Sabrent','Rocket 4 Plus 4 TB','SB-RKT4P-4TB','https://sabrent.com/products/sb-rkt4p-4tb','4 TB','4.0',2021),
  ssd('adata-xpg-s70-blade-4tb','ADATA','XPG GAMMIX S70 BLADE 4 TB','AGAMMIXS70B-4T-CS','https://webapi3.adata.com/storage/downloadfile/datasheet_xpg_gammix_s70_blade_pcie_gen4_x4_m2_ssd_20240531.pdf','4 TB','4.0',2021,true),
  // Novena tanda: SSD NVMe (revisión 2026-12-08).
  ssd('samsung-980-pro-500gb','Samsung','980 PRO 500 GB','MZ-V8P500BW','https://download.semiconductor.samsung.com/resources/data-sheet/Samsung_SSD_980_PRO_Data_Sheet_v2.0.pdf','500 GB','4.0',2020),
  ssd('wd-black-sn770-500gb','Western Digital','WD_BLACK SN770 500 GB','WDS500G3X0E','https://www.westerndigital.com/products/internal-drives/wd-black-sn770-nvme-ssd','500 GB','4.0',2022),
  ssd('crucial-p3-500gb','Crucial','P3 500 GB','CT500P3SSD8','https://www.crucial.com/ssd/p3/CT500P3SSD8','500 GB','3.0',2022),
  ssd('lexar-nm790-8tb','Lexar','NM790 8 TB','LNM790X008T-RNNNG','https://www.lexar.com/product/lexar-nm790-m-2-2280-pcie-gen4x4-nvme-ssd/','8 TB','4.0',2025),
  ssd('solidigm-p41-plus-1tb','Solidigm','P41 Plus 1 TB','SSDPFKNU010TZX1','https://www.solidigm.com/en/products/client-ssds/p41-plus.html','1 TB','4.0',2022),
  ssd('adata-xpg-s70-blade-512gb','ADATA','XPG GAMMIX S70 BLADE 512 GB','AGAMMIXS70B-512G-CS','https://webapi3.adata.com/storage/downloadfile/datasheet_xpg_gammix_s70_blade_pcie_gen4_x4_m2_ssd_20240531.pdf','512 GB','4.0',2021),
  // Décima tanda: SSD (revisión 2026-12-09).
  ssd('samsung-980-pro-250gb','Samsung','980 PRO 250 GB','MZ-V8P250BW','https://download.semiconductor.samsung.com/resources/data-sheet/Samsung-NVMe-SSD-980-PRO-Data-Sheet_Rev.2.1.pdf','250 GB','4.0',2020),
  ssd('western-digital-sn770-250gb','Western Digital','WD_BLACK SN770 250 GB','WDS250G3X0E',wd('product-brief-wd-black-sn770-nvme-ssd'),'250 GB','4.0',2022),
  ssd('sk-hynix-platinum-p41-500gb','SK hynix','Platinum P41 500 GB','Platinum P41 500GB','https://ssd.skhynix.com/platinum_p41/','500 GB','4.0',2022),
  ssd('solidigm-p44-pro-512gb','Solidigm','P44 Pro 512 GB','SSDPFKKW512H7X1','https://www.solidigm.com/content/dam/solidigm/en/site/products/documents/pcn/PCN0000019775-00.pdf','512 GB','4.0',2022),
  ssd('samsung-990-pro-1tb-heatsink','Samsung','990 PRO with Heatsink 1 TB','MZ-V9P1T0CW','https://download.semiconductor.samsung.com/resources/data-sheet/samsung_nvme_ssd_990_pro_with_heatsink_datasheet_rev.3.0.pdf','1 TB','4.0',2022,true),
  ssd('crucial-t705-2tb-heatsink','Crucial','T705 with Heatsink 2 TB','CT2000T705SSD5','https://eu.crucial.com/content/dam/crucial/ssd-products/t705/flyers/b2c/crucial-t705-b2c-product-flyer-en.pdf#page=2','2 TB','5.0',2024,true),
  // Undécima tanda: SSD (revisión 2026-12-09).
  ssd('samsung-9100-pro-1tb-heatsink','Samsung','9100 PRO with Heatsink 1 TB','MZ-VAP1T0CW','https://semiconductor.samsung.com/resources/data-sheet/Samsung_NVMe_SSD_9100_PRO_with_Heatsink_Datasheet_Rev.1.0.pdf','1 TB','5.0',2025,true),
  ssd('samsung-990-pro-2tb-heatsink','Samsung','990 PRO with Heatsink 2 TB','MZ-V9P2T0CW','https://download.semiconductor.samsung.com/resources/data-sheet/samsung_nvme_ssd_990_pro_with_heatsink_datasheet_rev.3.0.pdf','2 TB','4.0',2022,true),
  ssd('crucial-t705-1tb-heatsink','Crucial','T705 with Heatsink 1 TB','CT1000T705SSD5','https://eu.crucial.com/content/dam/crucial/ssd-products/t705/flyers/b2c/crucial-t705-b2c-product-flyer-en.pdf#page=2','1 TB','5.0',2024,true),
  ssd('solidigm-p41-plus-512gb','Solidigm','P41 Plus 512 GB','SSDPFKNU512GZX1','https://www.solidigm.com/en/products/client-ssds/p41-plus.html','512 GB','4.0',2022),
  ssd('teamgroup-mp44-1tb','TeamGroup','MP44 1 TB','TM8FPW001T0C101','https://www.teamgroupinc.com/es/product-detail/ssd/teamgroup/mp44/mp44-TM8FPW001T0C101/','1 TB','4.0',2023),
  ssd('crucial-p310-500gb','Crucial','P310 500 GB','CT500P310SSD8','https://www.crucial.com/P310','500 GB','4.0',2025),
  // Duodécima tanda: SSD con disipador y SN7100 500 GB (revisión 2026-12-09).
  ssd('samsung-990-pro-4tb-heatsink','Samsung','990 PRO with Heatsink 4 TB','MZ-V9P4T0CW','https://download.semiconductor.samsung.com/resources/data-sheet/samsung_nvme_ssd_990_pro_with_heatsink_datasheet_rev.3.0.pdf','4 TB','4.0',2023,true),
  ssd('crucial-t705-4tb-heatsink','Crucial','T705 with Heatsink 4 TB','CT4000T705SSD5','https://eu.crucial.com/content/dam/crucial/ssd-products/t705/flyers/b2c/crucial-t705-b2c-product-flyer-en.pdf#page=2','4 TB','5.0',2024,true),
  ssd('samsung-9100-pro-2tb-heatsink','Samsung','9100 PRO with Heatsink 2 TB','MZ-VAP2T0CW','https://semiconductor.samsung.com/resources/data-sheet/Samsung_NVMe_SSD_9100_PRO_with_Heatsink_Datasheet_Rev.1.0.pdf','2 TB','5.0',2025,true),
  ssd('samsung-9100-pro-4tb-heatsink','Samsung','9100 PRO with Heatsink 4 TB','MZ-VAP4T0CW','https://semiconductor.samsung.com/resources/data-sheet/Samsung_NVMe_SSD_9100_PRO_with_Heatsink_Datasheet_Rev.1.0.pdf','4 TB','5.0',2025,true),
  ssd('samsung-9100-pro-8tb-heatsink','Samsung','9100 PRO with Heatsink 8 TB','MZ-VAP8T0CW','https://semiconductor.samsung.com/resources/data-sheet/Samsung_NVMe_SSD_9100_PRO_with_Heatsink_Datasheet_Rev.1.0.pdf','8 TB','5.0',2025,true),
  ssd('western-digital-sn7100-500gb','Western Digital','WD_BLACK SN7100 500 GB','WDS500G4X0E-00CJA0','https://documents-uat.sandisk.com/content/dam/asset-library/en_us/assets/public/western-digital/product/internal-drives/wd-black-ssd/data-sheet-wd-black-sn7100-nvme-ssd.pdf#page=2','500 GB','4.0',2024),
];
