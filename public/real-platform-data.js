// Variantes de sobremesa documentadas. La selección solo usa campos verificados.
const part=(id,type,brand,model,reference,source,spec,summary,year,browseOnly=false)=>({
  id,type,brand,model,reference,source,spec,summary,...(year?{year}:{}),...(browseOnly?{browseOnly:true}:{})
});
const board=(id,brand,model,source,socket,memory,form,sizes,year,only=false)=>part(
  id,'board',brand,model,model,source,{socket,memory,form,storage:sizes.map(size=>'NVMe '+size)},
  socket+' · '+memory+' · '+form+' · M.2 NVMe '+sizes.join('/'),year,only
);
const ram=(id,brand,model,reference,source,memory,summary,year)=>part(
  id,'ram',brand,model,reference,source,{memory},summary,year
);
const ssd=(id,brand,model,reference,source,capacity,pcie,year,heatsink=false)=>part(
  id,'ssd',brand,model,reference,source,{storage:'NVMe 2280'},
  capacity+' · M.2 2280 · NVMe PCIe '+pcie+(heatsink?' · con disipador':''),year
);
const sata=(id,brand,model,reference,source,capacity,year)=>part(
  id,'ssd',brand,model,reference,source,{},capacity+' · 2,5 pulgadas · SATA',year,true
);
const msi=model=>'https://www.msi.com/Motherboard/'+model+'/Specification';
const rog=model=>'https://rog.asus.com/es/motherboards/rog-strix/rog-strix-'+model+'-model/spec/';
const asrock=model=>'https://www.asrock.com/MB/AMD/'+encodeURIComponent(model)+'/index.es.asp';
const giga=model=>'https://www.gigabyte.com/es/Motherboard/'+model+'/sp';
const kpdf=model=>'https://www.kingston.com/datasheets/'+model+'.pdf';
const samsung=model=>'https://www.samsung.com/es/support/model/'+model+'/';
const wd=name=>'https://documents.sandisk.com/content/dam/asset-library/es_es/assets/public/western-digital/product/internal-drives/wd-black-ssd/'+name+'.pdf';
const asusB760='https://dlcdnets.asus.com/pub/ASUS/mb/LGA1700/TUF_GAMING_B760-PLUS_WIFI_D4/E21224_TUF_GAMING_B760-PLUS_WIFI_D4_UM_WEB.pdf';
const asusB650='https://dlcdnets.asus.com/pub/ASUS/mb/Socket%20AM5/ROG_STRIX_B650E-F_GAMING_WIFI/E21240_ROG_STRIX_B650E-F_GAMING_WIFI_UM_V2_WEB.pdf';
const t500='https://uk.crucial.com/content/dam/crucial/ssd-products/t500/flyers/b2c/crucial-T500-b2c-product-flyer-en_combination.pdf#page=2';
const t700='https://www.crucial.com/content/dam/crucial/ssd-products/t700/flyers/product/b2c/crucial-t700-b2c-product-flyer-en.pdf#page=2';
const p3plus='https://eu.crucial.com/content/dam/crucial/ssd-products/p3-plus/flyers/b2c/crucial-p3plus-productflyer-consumer.pdf#page=2';
const fire530='https://www.seagate.com/files/www-content/datasheets/pdfs/firecuda-530-ssd-DS2059-3-2112ES-es_ES.pdf#page=2';
const fire540='https://www.seagate.com/content/dam/seagate/en/content-fragments/products/datasheets/firecuda-540-ssd/firecuda-540-ssd-DS2120-2-2304-en_US.pdf#page=3';
const sn8100='https://documents.sandisk.com/content/dam/asset-library/es_es/assets/public/sandisk/product/internal-drives/wd-black-ssd/data-sheet-wd-black-sn8100-nvme-ssd.pdf#page=2';

export default [
  // Placas antiguas LGA1151: el encaje físico no basta para decidir la generación de CPU.
  board('asus-z270f','ASUS','ROG STRIX Z270F GAMING','https://rog.asus.com/motherboards/rog-strix/rog-strix-z270f-gaming-model/spec/','LGA1151','DDR4','ATX',[2242,2260,2280],2017,true),
  board('msi-z390-a-pro','MSI','Z390-A PRO',msi('Z390-A-PRO'),'LGA1151','DDR4','ATX',[2242,2260,2280,22110],2018,true),
  board('asrock-b450m-pro4','ASRock','B450M Pro4',asrock('B450M Pro4'),'AM4','DDR4','mATX',[2242,2260,2280]),
  board('asrock-b550m-pro4','ASRock','B550M Pro4',asrock('B550M Pro4'),'AM4','DDR4','mATX',[2280]),
  board('asrock-b650m-pro-rs','ASRock','B650M Pro RS',asrock('B650M Pro RS'),'AM5','DDR5','mATX',[2260,2280]),
  board('asrock-b850-steel-legend-wifi','ASRock','B850 Steel Legend WiFi',asrock('B850 Steel Legend WiFi'),'AM5','DDR5','ATX',[2230,2260,2280],2025),
  board('asus-b550f-wifi-ii','ASUS','ROG STRIX B550-F GAMING WIFI II',rog('b550-f-gaming-wifi-ii'),'AM4','DDR4','ATX',[2242,2260,2280,22110]),
  board('asus-b650ef-wifi','ASUS','ROG STRIX B650E-F GAMING WIFI',asusB650,'AM5','DDR5','ATX',[2242,2260,2280,22110],2022),
  board('asus-tuf-b760-plus-wifi-d4','ASUS','TUF GAMING B760-PLUS WIFI D4',asusB760,'LGA1700','DDR4','ATX',[2242,2260,2280,22110],2023),
  board('gigabyte-b450-aorus-elite-v2','Gigabyte','B450 AORUS Elite V2 (rev. 1.x)',giga('B450-AORUS-Elite-V2-rev-1x'),'AM4','DDR4','ATX',[2242,2260,2280,22110]),
  board('gigabyte-b550-aorus-elite-ax-v2-r17','Gigabyte','B550 AORUS ELITE AX V2 (rev. 1.7)',giga('B550-AORUS-ELITE-AX-V2-rev-17'),'AM4','DDR4','ATX',[2242,2260,2280,22110]),
  board('gigabyte-b650-aorus-elite-ax-v2','Gigabyte','B650 AORUS ELITE AX V2',giga('B650-AORUS-ELITE-AX-V2'),'AM5','DDR5','ATX',[2280,2580,22110,25110]),
  board('gigabyte-z890-aorus-elite-wifi7','Gigabyte','Z890 AORUS ELITE WIFI7',giga('Z890-AORUS-ELITE-WIFI7'),'LGA1851','DDR5','ATX',[2280,2580,22110,25110],2024),
  board('msi-b550-tomahawk-wifi','MSI','MAG B550 TOMAHAWK WIFI',msi('MAG-B550-TOMAHAWK-WIFI'),'AM4','DDR4','ATX',[2242,2260,2280,22110]),
  board('msi-b650-tomahawk-wifi','MSI','MAG B650 TOMAHAWK WIFI',msi('MAG-B650-TOMAHAWK-WIFI'),'AM5','DDR5','ATX',[2260,2280,22110]),
  board('msi-z790-a-wifi-ddr5','MSI','PRO Z790-A WIFI',msi('PRO-Z790-A-WIFI'),'LGA1700','DDR5','ATX',[2242,2260,2280,22110]),
  board('msi-b860-tomahawk-wifi','MSI','MAG B860 TOMAHAWK WIFI',msi('MAG-B860-TOMAHAWK-WIFI'),'LGA1851','DDR5','ATX',[2242,2260,2280,22110]),

  ram('kingston-fury-32-3200','Kingston','FURY Beast 32 GB DDR4-3200','KF432C16BBK2/32',kpdf('KF432C16BBK2_32'),'DDR4','2 × 16 GB · DDR4 · 3200 MT/s CL16'),
  ram('kingston-fury-32-5600','Kingston','FURY Beast 32 GB DDR5-5600','KF556C40BBK2-32',kpdf('KF556C40BBK2-32'),'DDR5','2 × 16 GB · DDR5 · 5600 MT/s CL40'),
  ram('kingston-fury-32-6000-cl30','Kingston','FURY Beast 32 GB DDR5-6000 CL30','KF560C30BBEK2-32',kpdf('KF560C30BBEK2-32'),'DDR5','2 × 16 GB · DDR5 · EXPO de 6000 MT/s CL30'),
  ram('kingston-fury-64-6000','Kingston','FURY Beast 64 GB DDR5-6000','KF560C36BBEK2-64',kpdf('KF560C36BBEK2-64'),'DDR5','2 × 32 GB · DDR5 · EXPO de 6000 MT/s CL36'),
  ram('corsair-vengeance-rgb-pro-sl-16-3600','Corsair','VENGEANCE RGB PRO SL 16 GB DDR4-3600','CMH16GX4M2D3600C18','https://www.corsair.com/es/es/p/memory/cmh16gx4m2d3600c18/vengeance-rgb-pro-sl-16gb-2x8gb-ddr4-dram-3600mhz-c18-memory-kit-a-black-cmh16gx4m2d3600c18','DDR4','2 × 8 GB · DDR4 · 3600 MT/s CL18'),
  ram('corsair-vengeance-32-6000-cl30','Corsair','VENGEANCE 32 GB DDR5-6000 CL30','CMK32GX5M2B6000Z30','https://www.corsair.com/es/es/p/memory/cmk32gx5m2b6000z30/vengeance-32gb-2x16gb-ddr5-dram-6000mt-s-cl30-amd-expo-memory-black-cmk32gx5m2b6000z30','DDR5','2 × 16 GB · DDR5 · 6000 MT/s CL30 · EXPO y XMP'),
  ram('gskill-sniper-x-32-3600-cl18','G.Skill','Sniper X 32 GB DDR4-3600 CL18','F4-3600C18D-32GSXAS','https://www.gskill.com/specification/165/359/1599790199/F4-3600C18D-32GSXAS-Specification','DDR4','2 × 16 GB · DDR4 · 3600 MT/s CL18'),
  ram('kingston-fury-32-3600','Kingston','FURY Beast 32 GB DDR4-3600','KF436C18BBK2/32',kpdf('KF436C18BBK2_32'),'DDR4','2 × 16 GB · DDR4 · 3600 MT/s CL18'),
  ram('gskill-trident-z-neo-32-3600','G.Skill','Trident Z Neo 32 GB DDR4-3600','F4-3600C16D-32GTZNC','https://www.gskill.com/cn/specification/204/328/1562840211/F4-3600C16D-32GTZNC-Specification','DDR4','2 × 16 GB · DDR4 · 3600 MT/s CL16'),
  ram('gskill-flare-x5-32-6000','G.Skill','Flare X5 32 GB DDR5-6000','F5-6000J3636F16GX2-FX5','https://www.gskill.com/specification/165/396/1662622664/F5-6000J3636F16GX2-FX5-Specification','DDR5','2 × 16 GB · DDR5 · 6000 MT/s CL36 · EXPO'),
  ram('gskill-trident-z5-neo-rgb-32-6000-cl30','G.Skill','Trident Z5 Neo RGB White 32 GB DDR5-6000 CL30','F5-6000J3036F16GX2-TZ5NRW','https://www.gskill.com/product/165/390/1692584545/F5-6000J3036F16GX2-TZ5NRW','DDR5','2 × 16 GB · DDR5 · 6000 MT/s CL30 · EXPO'),
  // Date source (white 6400 CL32 32 GB): https://www.gskill.com/community/1502239313/1692699365/G.SKILL-Announces-New-DDR5-6400-Memory-Kits-for-AMD-AM5-Platform
  ram('gskill-trident-z5-neo-rgb-white-32-6400','G.Skill','Trident Z5 Neo RGB White 32 GB DDR5-6400','F5-6400J3239G16GX2-TZ5NRW','https://www.gskill.com/specification/165/390/1692585385/F5-6400J3239G16GX2-TZ5NRW-Specification','DDR5','2 × 16 GB · DDR5 · 6400 MT/s CL32 · EXPO',2023),
  // Date source (initial Flare X5X spec 6000 CL36 32 GB): https://www.gskill.com/community/1502239313/1788247311/G.SKILL-Launches-Flare-X5X-Series-DDR5-Memory-with-AMD-EXPO-Technology%3A-Featuring-Ultra-Low-Latency
  ram('gskill-flare-x5x-32-6000','G.Skill','Flare X5X 32 GB DDR5-6000','F5-6000A3636F16GX2-FX5XK','https://www.gskill.com/product/165/467/1792049808/F5-6000A3636F16GX2-FX5XK','DDR5','2 × 16 GB · DDR5 · 6000 MT/s CL36 · EXPO',2026),
  ram('gskill-sniper-x-16-3600','G.Skill','Sniper X 16 GB DDR4-3600','F4-3600C19D-16GSXK','https://www.gskill.com/community/1502239323/1532399960/G.SKILL-SNIPER-X-DDR4-3600-2x8GB-memory-receives-the-Great-Value-award-from-Techpowerup','DDR4','2 × 8 GB · DDR4 · 3600 MT/s CL19',2018),
  ram('gskill-trident-z5-rgb-32-6000','G.Skill','Trident Z5 RGB 32 GB DDR5-6000','F5-6000J3636F16GX2-TZ5RK','https://www.gskill.com/product/165/374/1640229752/F5-6000J3636F16GX2-TZ5RK-F5-6000J3636F16GA2-TZ5RK','DDR5','2 × 16 GB · DDR5 · 6000 MT/s CL36'),
  ram('crucial-ddr5-32-5600','Crucial','UDIMM 32 GB DDR5-5600','CT2K16G56C46U5','https://stage-uk.crucial.com/memory/ddr5/ct2k16g56c46u5','DDR5','2 × 16 GB · DDR5 · 5600 MT/s CL46'),

  ssd('samsung-970-evo-500gb','Samsung','970 EVO 500 GB','MZ-V7E500BW','https://download.semiconductor.samsung.com/resources/data-sheet/Samsung-NVMe-SSD-970-EVO-Data-Sheet_Rev.1.0.pdf#page=6','500 GB','3.0',2018),
  ssd('samsung-970-evo-plus-1tb','Samsung','970 EVO Plus 1 TB','MZ-V7S1T0BW','https://www.samsung.com/es/memory-storage/nvme-ssd/970-evo-plus-1tb-mz-v7s1t0bw/','1 TB','3.0',2019),
  ssd('samsung-980-pro-1tb','Samsung','980 PRO 1 TB','MZ-V8P1T0BW',samsung('MZ-V8P1T0BW'),'1 TB','4.0',2020),
  ssd('samsung-9100-pro-2tb','Samsung','9100 PRO 2 TB','MZ-VAP2T0BW','https://www.samsung.com/es/support/model.MZ-VAP2T0BW/','2 TB','5.0',2025),
  sata('samsung-870-evo-1tb','Samsung','870 EVO 1 TB','MZ-77E1T0BW','https://download.semiconductor.samsung.com/resources/data-sheet/Samsung_SSD_870_EVO_Data_Sheet_Rev1.1_230509_10129505074839.pdf#page=4','1 TB',2021),
  ssd('western-digital-sn750-1tb','Western Digital','WD_BLACK SN750 1 TB','WDS100T3X0C',wd('product-brief-wd-black-sn750-nvme-ssd'),'1 TB','3.0',2019),
  ssd('western-digital-sn770-1tb','Western Digital','WD_BLACK SN770 1 TB','WDS100T3X0E',wd('product-brief-wd-black-sn770-nvme-ssd'),'1 TB','4.0',2022),
  ssd('western-digital-sn770-2tb','Western Digital','WD_BLACK SN770 2 TB','WDS200T3X0E',wd('product-brief-wd-black-sn770-nvme-ssd'),'2 TB','4.0',2022),
  ssd('western-digital-sn850x-1tb','Western Digital','WD_BLACK SN850X 1 TB','WDS100T2X0E',wd('data-sheet-wd-black-sn850x-nvme-ssd'),'1 TB','4.0',2022),
  ssd('western-digital-sn850x-2tb','Western Digital','WD_BLACK SN850X 2 TB','WDS200T2X0E',wd('data-sheet-wd-black-sn850x-nvme-ssd'),'2 TB','4.0',2022),
  ssd('western-digital-sn850x-4tb','Western Digital','WD_BLACK SN850X 4 TB','WDS400T2X0E',wd('data-sheet-wd-black-sn850x-nvme-ssd'),'4 TB','4.0',2022),
  ssd('sandisk-wd-black-sn8100-1tb','Sandisk','WD_BLACK SN8100 1 TB','WDS100T1X0M-00CMT0',sn8100,'1 TB','5.0',2025),
  ssd('sandisk-wd-black-sn8100-2tb','Sandisk','WD_BLACK SN8100 2 TB','WDS200T1X0M-00CMT0',sn8100,'2 TB','5.0',2025),
  ssd('sandisk-wd-black-sn8100-4tb','Sandisk','WD_BLACK SN8100 4 TB','WDS400T1X0M-00CMT0',sn8100,'4 TB','5.0',2025),
  // Date source (Optimus brand launch): https://www.sandisk.com/company/newsroom/press-releases/2026/2026-01-05-Sandisk-unveils-Sandisk-optimus-ssd-product-brand
  ssd('sandisk-optimus-gx-pro-8100-2tb','Sandisk','Optimus GX PRO 8100 2 TB','SDSP82200TAN-000E0','https://www.sandisk.com/es-es/products/ssd/internal-ssd/sandisk-optimus-gx-pro-8100-internal-nvme-ssd?sku=SDSP82200TAN-000E0','2 TB','5.0',2026),
  ssd('kingston-kc3000-1tb','Kingston','KC3000 1024 GB','SKC3000S/1024G',kpdf('KC3000_en'),'1024 GB','4.0',2021),
  ssd('kingston-nv3-1tb','Kingston','NV3 1 TB','SNV3S/1000G',kpdf('snv3s_es'),'1 TB','4.0',2024),
  ssd('kingston-nv3-2tb','Kingston','NV3 2 TB','SNV3S/2000G',kpdf('snv3s_es'),'2 TB','4.0',2024),
  ssd('kingston-nv3-4tb','Kingston','NV3 4 TB','SNV3S/4000G',kpdf('snv3s_es'),'4 TB','4.0'),
  part('kingston-nv3-2230-1tb','ssd','Kingston','NV3 M.2 2230 1 TB','SNV3SM3/1000G',kpdf('snv3s_es'),{storage:'NVMe 2230'},'1 TB · M.2 2230 · NVMe PCIe 4.0',2025),
  ssd('kingston-renegadeg5-2tb','Kingston','FURY Renegade G5 2 TB','SFYR2S/2T0',kpdf('SFYR2S_en'),'2 TB','5.0',2025),
  ssd('crucial-p3-plus-1tb','Crucial','P3 Plus 1 TB','CT1000P3PSSD8',p3plus,'1 TB','4.0',2022),
  ssd('crucial-p3-plus-2tb','Crucial','P3 Plus 2 TB','CT2000P3PSSD8',p3plus,'2 TB','4.0',2022),
  ssd('crucial-t500-1tb','Crucial','T500 1 TB','CT1000T500SSD8',t500,'1 TB','4.0',2023),
  ssd('crucial-t500-2tb','Crucial','T500 2 TB','CT2000T500SSD8',t500,'2 TB','4.0',2023),
  ssd('crucial-t700-2tb','Crucial','T700 2 TB','CT2000T700SSD3',t700,'2 TB','5.0',2023),
  sata('crucial-mx500-1tb','Crucial','MX500 1 TB','CT1000MX500SSD1','https://content.crucial.com/content/dam/crucial/ssd-products/mx500/flyer/crucial-mx500-ssd-productflyer-es_es.pdf#page=2','1 TB'),
  ssd('seagate-firecuda-530-1tb','Seagate','FireCuda 530 1 TB','ZP1000GM30013',fire530,'1 TB','4.0',2021),
  ssd('seagate-firecuda-530-2tb','Seagate','FireCuda 530 2 TB','ZP2000GM30013',fire530,'2 TB','4.0',2021),
  ssd('seagate-firecuda-540-1tb','Seagate','FireCuda 540 1 TB','ZP1000GM30004',fire540,'1 TB','5.0',2023),
  ssd('seagate-firecuda-540-2tb','Seagate','FireCuda 540 2 TB','ZP2000GM30004',fire540,'2 TB','5.0',2023)
];
