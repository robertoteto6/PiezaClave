// Fichas documentadas de GPU de sobremesa. Una entrada genérica no es un SKU de tienda.
const nvidia='https://www.nvidia.com/es-es/geforce/graphics-cards/compare/';
const amd6000='https://www.amd.com/en/products/graphics/desktops/radeon/6000-series.html';
const amd7000='https://www.amd.com/en/products/graphics/desktops/radeon/7000-series.html';
const amd9000='https://ir.amd.com/news-events/press-releases/detail/1238/amd-unveils-next-generation-amd-rdna-4-architecture-with-the-launch-of-amd-radeon-rx-9000-series-graphics-cards';
const amd500='https://ir.amd.com/news-events/press-releases/detail/763/radeontm-rx-500-series-the-most-compelling-graphics-card-upgrade-yet';
const amd5700='https://ir.amd.com/news-events/press-releases/detail/899/amd-unleashes-ultimate-pc-gaming-platform-with-worldwide-availability-of-amd-radeon-rx-5700-series-graphics-cards-and-amd-ryzen-3000-series-desktop-processors';
const amdVega='https://ir.amd.com/news-events/press-releases/detail/787/radeon-rx-vega-graphics-cards-and-radeon-packs-next-generation-enthusiast-gaming-available-now';
const intelA='https://www.intel.com/content/www/us/en/ark/products/series/227957/intel-arc-a-series-graphics.html';
const slug=value=>value.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const family=(brand,prefix,architecture,defaultSource,items)=>items.map(([name,year,memory,source=defaultSource])=>{
  const reference=prefix+name;
  return {id:slug(brand+'-'+reference),type:'gpu',brand,model:reference,reference,source,spec:{},browseOnly:true,
    summary:architecture+(memory?' · '+memory:'')+' · Modelo de GPU; el montaje requiere la tarjeta exacta.',
    ...(year?{year}:{})};
});
const board=(id,brand,model,reference,source,spec,summary,year)=>({
  id,type:'gpu',brand,model,reference,source,spec,summary,year
});

export default [
  ...family('NVIDIA','GeForce ','Blackwell',nvidia,[
    ['RTX 5090',2025,'32 GB GDDR7'],['RTX 5080',2025,'16 GB GDDR7'],
    ['RTX 5070 Ti',2025,'16 GB GDDR7'],['RTX 5070',2025,'12 GB GDDR7'],
    ['RTX 5060 Ti',2025,'8 o 16 GB GDDR7'],['RTX 5060',2025,'8 GB GDDR7'],['RTX 5050',2025,'8 GB GDDR6']
  ]),
  ...family('NVIDIA','GeForce ','Ada Lovelace',nvidia,[
    ['RTX 4090',2022,'24 GB GDDR6X'],['RTX 4080 SUPER',2024,'16 GB GDDR6X'],
    ['RTX 4080',2022,'16 GB GDDR6X'],['RTX 4070 Ti SUPER',2024,'16 GB GDDR6X'],
    ['RTX 4070 Ti',2023,'12 GB GDDR6X'],['RTX 4070 SUPER',2024,'12 GB GDDR6X'],
    ['RTX 4070',2023,'12 GB de VRAM'],['RTX 4060 Ti',2023,'8 o 16 GB GDDR6'],['RTX 4060',2023,'8 GB GDDR6']
  ]),
  ...family('NVIDIA','GeForce ','Ampere',nvidia,[
    ['RTX 3090 Ti',2022,'24 GB GDDR6X'],['RTX 3090',2020,'24 GB GDDR6X'],['RTX 3080 Ti',2021,'12 GB GDDR6X'],
    ['RTX 3080',2020,'10 o 12 GB GDDR6X'],['RTX 3070 Ti',2021,'8 GB GDDR6X'],
    ['RTX 3070',2020,'8 GB GDDR6'],['RTX 3060 Ti',2020,'8 GB de VRAM'],
    ['RTX 3060',2021,'8 o 12 GB GDDR6','https://www.nvidia.com/es-es/geforce/graphics-cards/30-series/rtx-3060-3060ti/'],
    ['RTX 3050 8 GB',2022,'8 GB GDDR6'],['RTX 3050 6 GB',2024,'6 GB GDDR6']
  ]),
  ...family('NVIDIA','GeForce ','Turing',nvidia,[
    ['RTX 2080 Ti',2018,'11 GB GDDR6'],['RTX 2080 SUPER',2019,'8 GB GDDR6'],['RTX 2080',2018,'8 GB GDDR6'],
    ['RTX 2070 SUPER',2019,'8 GB GDDR6'],['RTX 2070',2018,'8 GB GDDR6'],['RTX 2060 SUPER',2019,'8 GB GDDR6'],
    ['RTX 2060',2019,'6 o 12 GB GDDR6'],
    ['GTX 1660 Ti',2019,'6 GB GDDR6','https://www.nvidia.com/es-la/geforce/news/nvidia-geforce-gtx-1660-ti/'],
    ['GTX 1660 SUPER',2019,'6 GB GDDR6','https://www.nvidia.com/en-us/geforce/news/nvidia-geforce-gtx-1660-super-1650-super/'],
    ['GTX 1660',2019,'6 GB GDDR5','https://www.nvidia.com/es-la/geforce/news/nvidia-geforce-gtx-1660/'],
    ['GTX 1650 SUPER',2019,'4 GB GDDR6','https://www.nvidia.com/en-us/geforce/news/nvidia-geforce-gtx-1660-super-1650-super/'],
    ['GTX 1650',2019,'4 GB de VRAM'],['GTX 1630',2022,'4 GB GDDR6']
  ]),
  ...family('NVIDIA','GeForce ','Pascal',nvidia,[
    ['GTX 1080 Ti',2017,'11 GB GDDR5X','https://www.nvidia.com/en-us/geforce/news/nvidia-geforce-gtx-1080-ti/'],
    ['GTX 1070 Ti',2017,'8 GB GDDR5','https://www.nvidia.com/en-us/geforce/news/nvidia-geforce-gtx-1070-ti/'],
    ['GTX 1080 11 Gbps',2017,'8 GB GDDR5X','https://www.nvidia.com/en-us/geforce/news/nvidia-geforce-gtx-1080-11gbps-gddr5x/'],
    ['GTX 1060 9 Gbps',2017,'6 GB GDDR5','https://www.nvidia.com/en-us/geforce/news/geforce-gtx-1080-11gbps-gtx-1060-9gbps-custom-graphics-card-roundup/']
  ]),
  ...family('AMD','Radeon ','RDNA 4',amd9000,[
    ['RX 9070 XT',2025,'16 GB GDDR6'],['RX 9070',2025,'16 GB GDDR6'],
    ['RX 9070 GRE',2026,'12 GB GDDR6 · Lanzamiento global','https://www.amd.com/en/blogs/2026/amd-computex-2026-10-years-of-am4-am5-support-through.html'],
    ['RX 9060 XT',2025,'8 o 16 GB GDDR6','https://newsroom.amd.com/news/amd-introduces-new-radeon-graphics-cards-and-ryzen/'],
    ['RX 9060 XT LP',null,'16 GB GDDR6','https://www.amd.com/es/products/graphics/desktops/radeon/9000-series/amd-radeon-rx-9060xt-lp.html'],
    ['RX 9060',null,'8 GB GDDR6','https://www.amd.com/es/products/graphics/desktops/radeon/9000-series/amd-radeon-rx-9060.html']
  ]),
  ...family('AMD','Radeon ','RDNA 3',amd7000,[
    ['RX 7900 XTX',2022,'24 GB GDDR6'],['RX 7900 XT',2022,'20 GB GDDR6'],
    ['RX 7900 GRE',null,'16 GB GDDR6','https://www.amd.com/en/products/graphics/desktops/radeon/7000-series/amd-radeon-rx-7900-gre.html'],
    ['RX 7800 XT',2023,'16 GB GDDR6'],['RX 7700 XT',2023,'12 GB GDDR6'],
    ['RX 7600 XT',2024,'16 GB GDDR6'],['RX 7600',2023,'8 GB GDDR6']
  ]),
  ...family('AMD','Radeon ','RDNA 2',amd6000,[
    ['RX 6950 XT',2022,'16 GB GDDR6'],['RX 6900 XT',2020,'16 GB GDDR6'],['RX 6800 XT',2020,'16 GB GDDR6'],
    ['RX 6800',2020,'16 GB GDDR6'],['RX 6750 XT',2022,'12 GB GDDR6'],['RX 6700 XT',2021,'12 GB GDDR6'],
    ['RX 6700',2022,'10 GB GDDR6','https://www.amd.com/es/products/graphics/desktops/radeon/6000-series/amd-radeon-rx-6700.html'],
    ['RX 6650 XT',2022,'8 GB GDDR6'],['RX 6600 XT',2021,'8 GB GDDR6'],['RX 6600',2021,'8 GB GDDR6'],
    ['RX 6500 XT',2022,'4 u 8 GB GDDR6'],['RX 6400',2022,'4 GB GDDR6']
  ]),
  ...family('AMD','Radeon ','RDNA',amd5700,[
    ['RX 5700 XT',2019,'8 GB GDDR6'],['RX 5700',2019,'8 GB GDDR6'],
    ['RX 5600 XT',2020,'6 GB GDDR6','https://www.amd.com/en/support/downloads/drivers.html/graphics/radeon-rx/radeon-rx-5000-series/amd-radeon-rx-5600-xt.html'],
    ['RX 5500 XT',2019,'4 u 8 GB GDDR6','https://www.amd.com/en/support/downloads/drivers.html/graphics/radeon-rx/radeon-rx-5000-series/amd-radeon-rx-5500-xt.html']
  ]),
  ...family('AMD','Radeon ','Vega',amdVega,[
    ['VII',2019,'16 GB HBM2','https://ir.amd.com/news-events/press-releases/detail/871/amd-unveils-worlds-first-7nm-gaming-gpu-delivering-exceptional-performanceand-incredible-experiences-for-gamers-creators-and-enthusiasts'],
    ['RX Vega 64',2017,'8 GB HBM2'],['RX Vega 56',2017,'8 GB HBM2']
  ]),
  ...family('AMD','Radeon ','Polaris',amd500,[
    ['RX 590',2018,'8 GB GDDR5','https://www.amd.com/es/support/downloads/drivers.html/graphics/radeon-600-500-400/radeon-rx-500-series/radeon-rx-590.html'],
    ['RX 580',2017,'GDDR5'],['RX 570',2017,'GDDR5'],['RX 560',2017,'GDDR5'],['RX 550',2017,'GDDR5']
  ]),
  ...family('Intel','Arc ','Xe HPG (Alchemist)',intelA,[
    ['A770 16 GB',2022,'16 GB GDDR6','https://www.intel.com/content/www/us/en/products/sku/229151/intel-arc-a770-graphics-16gb/specifications.html'],
    ['A770 8 GB',2022,'8 GB GDDR6','https://www.intel.com/content/www/us/en/products/sku/227955/intel-arc-a770-graphics-8gb/specifications.html'],
    ['A750',2022,'8 GB GDDR6'],['A580',2023,'8 GB GDDR6'],['A380',2022,'6 GB GDDR6'],['A310',2022,'4 GB GDDR6']
  ]),
  ...family('Intel','Arc ','Xe2 (Battlemage)',intelA,[
    ['B580',2024,'12 GB GDDR6','https://www.intel.com/content/www/us/en/products/sku/241598/intel-arc-b580-graphics/specifications.html'],
    ['B570',2025,'10 GB GDDR6','https://www.intel.com/content/www/us/en/products/sku/241676/intel-arc-b570-graphics/specifications.html']
  ]),
  board('msi-4060-ventus-oc','MSI','GeForce RTX 4060 VENTUS 2X BLACK 8G OC','GeForce RTX 4060 VENTUS 2X BLACK 8G OC',
    'https://www.msi.com/Graphics-Card/GeForce-RTX-4060-VENTUS-2X-BLACK-8G-OC/Specification',
    {length:199,psuMin:550,connector:'8-pin'},'8 GB GDDR6 · 199 mm · 1 × PCIe de 8 pines · MSI recomienda 550 W',2023),
  board('asrock-b580-challenger-oc','ASRock','Intel Arc B580 Challenger 12GB OC','Intel Arc B580 Challenger 12GB OC',
    'https://www.asrock.com/Graphics-Card/Intel/Intel%20Arc%20B580%20Challenger%2012GB%20OC/index.us.asp',
    {length:249,psuMin:650,connector:'8-pin'},'12 GB GDDR6 · 249 mm · 1 × PCIe de 8 pines · ASRock recomienda 650 W',2024),
  board('gigabyte-rx7600-gaming-oc-8g','Gigabyte','Radeon RX 7600 GAMING OC 8G (rev. 1.0/1.1)','GV-R76GAMING OC-8GD',
    'https://www.gigabyte.com/es/Graphics-Card/GV-R76GAMING-OC-8GD-rev-10-11/sp',
    {length:282,psuMin:550,connector:'8-pin'},'8 GB GDDR6 · 282 mm · 1 × PCIe de 8 pines · Gigabyte recomienda 550 W',2023),
  board('sapphire-pulse-rx7600-8g','Sapphire','PULSE Radeon RX 7600 8G','11324-01-20G',
    'https://www.sapphiretech.com/es-es/consumer/pulse-radeon-rx-7600-8g-gddr6',
    {length:240,psuMin:550,connector:'8-pin'},'8 GB GDDR6 · 240 mm · 1 × PCIe de 8 pines · Sapphire recomienda 550 W',2023)
];
