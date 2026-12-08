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


// Variantes ensambladas: referencias, geometría, recomendaciones de fuente y conectores
// de la ficha del ensamblador; las capacidades son de la tarjeta concreta.
const gpuBoardRows=[
  ["zotac-rtx2060super-mini","Zotac","GeForce RTX 2060 SUPER MINI","ZT-T20610E-10M",2019,209.6,550,"8-pin","8 GB GDDR6","https://www.zotac.com/fi/product/graphics_card/zotac-gaming-geforce-rtx-2060-super-mini","",{"height":119.3,"thickness":41}],
  ["msi-rtx2060super-ventus-gp-oc","MSI","GeForce RTX 2060 SUPER VENTUS GP OC","GeForce RTX 2060 SUPER VENTUS GP OC",null,232,550,"8-pin","8 GB GDDR6","https://www.msi.com/Graphics-Card/GeForce-RTX-2060-SUPER-VENTUS-GP-OC/Specification","",{"height":127,"thickness":42}],
  ["gigabyte-rtx2060super-windforce-oc-r10-r11","Gigabyte","GeForce RTX 2060 SUPER WINDFORCE OC 8G rev. 1.0/1.1","GV-N206SWF2OC-8GD rev. 1.0/1.1",null,265,550,"8-pin","8 GB GDDR6","https://www.gigabyte.com/Graphics-Card/GV-N206SWF2OC-8GD-rev-10-11/sp","",{"height":121,"thickness":40}],
  ["gigabyte-rtx2060super-windforce-oc-r20","Gigabyte","GeForce RTX 2060 SUPER WINDFORCE OC 8G rev. 2.0","GV-N206SWF2OC-8GD rev. 2.0",null,265,550,"8-pin","8 GB GDDR6","https://www.gigabyte.com/us/Graphics-Card/GV-N206SWF2OC-8GD-rev-20/sp","",{"height":121,"thickness":40}],
  ["msi-rtx2070super-ventus-oc","MSI","GeForce RTX 2070 SUPER VENTUS OC","GeForce RTX 2070 SUPER VENTUS OC",null,257,650,"8+6-pin","8 GB GDDR6","https://www.msi.com/Graphics-Card/GeForce-RTX-2070-SUPER-VENTUS-OC/Specification","",{"height":127,"thickness":41}],
  ["msi-rtx2070super-gaming-x","MSI","GeForce RTX 2070 SUPER GAMING X","GeForce RTX 2070 SUPER GAMING X",null,297,650,"8+6-pin","8 GB GDDR6","https://www.msi.com/Graphics-Card/GeForce-RTX-2070-SUPER-GAMING-X/Specification","",{"height":143,"thickness":56}],
  ["gigabyte-rtx2070super-gaming-oc-3x-r10-r11","Gigabyte","GeForce RTX 2070 SUPER GAMING OC 3X 8G rev. 1.0/1.1","GV-N207SGAMING OC-8GD rev. 1.0/1.1",null,286.5,650,"8+6-pin","8 GB GDDR6","https://www.gigabyte.com/uk/Graphics-Card/GV-N207SGAMING-OC-8GD-rev-10-11/sp","",{"height":114.5,"thickness":50.2}],
  ["sapphire-rx5700xt-pulse","Sapphire","PULSE Radeon RX 5700 XT 8 GB","11293-01-20G",null,254,600,"8+6-pin","8 GB GDDR6","https://www.sapphiretech.com/es-es/consumer/pulse-radeon-rx-5700-xt-8g-gddr6","",{"height":135,"thickness":46.5,"psuBasis":"Mínimo del fabricante","psuRecommended":650}],
  ["msi-rx5700xt-gaming-x","MSI","Radeon RX 5700 XT GAMING X","Radeon RX 5700 XT GAMING X",null,297,750,"2x8-pin","8 GB GDDR6","https://www.msi.com/Graphics-Card/radeon-rx-5700-xt-gaming-x/Specification","",{"height":140}],
  ["msi-rx5600xt-gaming-x","MSI","Radeon RX 5600 XT GAMING X","Radeon RX 5600 XT GAMING X",null,297,450,"2x8-pin","6 GB GDDR6","https://www.msi.com/Graphics-Card/Radeon-RX-5600-XT-GAMING-X/Specification","",{"height":140,"thickness":58}],
  ["msi-rx5500xt-gaming-x-8g","MSI","Radeon RX 5500 XT GAMING X 8G","Radeon RX 5500 XT GAMING X 8G",null,247,450,"8-pin","8 GB GDDR6","https://www.msi.com/Graphics-Card/Radeon-RX-5500-XT-GAMING-X-8G/Specification","",{"height":128,"thickness":47}],
  ["gigabyte-rx5700xt-gaming-oc-r1","Gigabyte","Radeon RX 5700 XT GAMING OC 8G rev. 1.0","GV-R57XTGAMING OC-8GD rev. 1.0",null,279.85,600,"8+6-pin","8 GB GDDR6","https://www.gigabyte.com/eu/Graphics-Card/GV-R57XTGAMING-OC-8GD-rev-10/sp","",{"height":114.35,"thickness":49.55}],
  ["gigabyte-rx5700xt-gaming-oc-r2","Gigabyte","Radeon RX 5700 XT GAMING OC 8G rev. 2.0","GV-R57XTGAMING OC-8GD rev. 2.0",null,279.85,600,"8+6-pin","8 GB GDDR6","https://www.gigabyte.com/eu/Graphics-Card/GV-R57XTGAMING-OC-8GD-rev-20/sp","",{"height":114.35,"thickness":49.55}],
  ["gigabyte-rx5700xt-gaming-r1","Gigabyte","Radeon RX 5700 XT GAMING 8G rev. 1.0","GV-R57XTGAMING-8GD rev. 1.0",null,279.85,600,"8+6-pin","8 GB GDDR6","https://www.gigabyte.com/eu/Graphics-Card/GV-R57XTGAMING-8GD-rev-10/sp","",{"height":114.35,"thickness":49.55}],
  ["gigabyte-rx5600xt-gaming-oc","Gigabyte","Radeon RX 5600 XT GAMING OC 6G (ficha original)","GV-R56XTGAMING OC-6GD",null,279.85,450,"8-pin","6 GB GDDR6","https://www.gigabyte.com/uk/Graphics-Card/GV-R56XTGAMING-OC-6GD/sp","",{"height":114.35,"thickness":49.55}],
  ["gigabyte-rx5600xt-gaming-oc-r2","Gigabyte","Radeon RX 5600 XT GAMING OC 6G rev. 2.0","GV-R56XTGAMING OC-6GD rev. 2.0",null,279.82,450,"8-pin","6 GB GDDR6","https://www.gigabyte.com/es/Graphics-Card/GV-R56XTGAMING-OC-6GD-rev-20/sp","",{"height":115.96,"thickness":40.4}],
  ["gigabyte-gtx1050-oc-lp","Gigabyte","GeForce GTX 1050 OC Low Profile 2G","GV-N1050OC-2GL",null,167,300,"none","2 GB GDDR5","https://www.gigabyte.com/Graphics-Card/GV-N1050OC-2GL/sp","",{"height":68.9,"thickness":37}],
  ["gigabyte-gtx1050ti-oc-lp","Gigabyte","GeForce GTX 1050 Ti OC Low Profile 4G","GV-N105TOC-4GL",null,167,300,"none","4 GB GDDR5","https://www.gigabyte.com/Graphics-Card/GV-N105TOC-4GL/sp","",{"height":68.9,"thickness":37}],
  ["gigabyte-gtx1050ti-oc-4g-r10-r12","Gigabyte","GeForce GTX 1050 Ti OC 4G rev. 1.0/1.1/1.2","GV-N105TOC-4GD rev. 1.0/1.1/1.2",null,191,300,"none","4 GB GDDR5","https://www.gigabyte.com/uk/Graphics-Card/GV-N105TOC-4GD-rev-10-rev11-rev12/sp","",{"height":111,"thickness":36}],
  ["gigabyte-gtx1070-mini-itx-8g-r10","Gigabyte","GeForce GTX 1070 Mini ITX 8G rev. 1.0","GV-N1070IX-8GD rev. 1.0",null,169,500,"8-pin","8 GB GDDR5","https://www.gigabyte.com/Graphics-Card/GV-N1070IX-8GD-rev-10/sp","",{"height":131,"thickness":37}],
  ["gigabyte-gtx1070-mini-itx-oc-8g","Gigabyte","GeForce GTX 1070 Mini ITX OC 8G","GV-N1070IXOC-8GD",null,169,500,"8-pin","8 GB GDDR5","https://www.gigabyte.com/eu/Graphics-Card/GV-N1070IXOC-8GD/sp","",{"height":131,"thickness":37}],
  ["msi-gtx1050ti-gaming-x-4g","MSI","GeForce GTX 1050 Ti GAMING X 4G","GeForce GTX 1050 Ti GAMING X 4G",null,229,300,"6-pin","4 GB GDDR5","https://www.msi.com/Graphics-Card/GeForce-GTX-1050-Ti-GAMING-X-4G/Specification","",{"height":131,"thickness":39}],
  ["msi-gtx1060-aero-itx-3g-oc","MSI","GeForce GTX 1060 AERO ITX 3G OC","GeForce GTX 1060 AERO ITX 3G OC",null,175,400,"6-pin","3 GB GDDR5","https://www.msi.com/Graphics-Card/GeForce-GTX-1060-AERO-ITX-3G-OC/Specification","",{"height":115,"thickness":38}],
  ["msi-gtx1060-aero-itx-6g","MSI","GeForce GTX 1060 AERO ITX 6G","GeForce GTX 1060 AERO ITX 6G",null,175,400,"6-pin","6 GB GDDR5","https://www.msi.com/Graphics-Card/GeForce-GTX-1060-AERO-ITX-6G/Specification","",{"height":115,"thickness":38}],
  ["msi-gtx1060-aero-itx-6g-oc","MSI","GeForce GTX 1060 AERO ITX 6G OC","GeForce GTX 1060 AERO ITX 6G OC",null,175,400,"6-pin","6 GB GDDR5","https://www.msi.com/Graphics-Card/GeForce-GTX-1060-AERO-ITX-6G-OC/Specification","",{"height":115,"thickness":38}],
  ["msi-gtx1070-aero-itx-8g-oc","MSI","GeForce GTX 1070 AERO ITX 8G OC","GeForce GTX 1070 AERO ITX 8G OC",null,175,500,"8-pin","8 GB GDDR5","https://www.msi.com/Graphics-Card/GeForce-GTX-1070-AERO-ITX-8G-OC/Specification","",{"height":129,"thickness":37}],
  ["msi-gtx1070ti-gaming-8g","MSI","GeForce GTX 1070 Ti GAMING 8G","GeForce GTX 1070 Ti GAMING 8G",null,279,500,"8+6-pin","8 GB GDDR5","https://www.msi.com/Graphics-Card/GeForce-GTX-1070-Ti-GAMING-8G/Specification","",{"height":140,"thickness":42}],
  ["msi-gtx1080-gaming-x-8g","MSI","GeForce GTX 1080 GAMING X 8G","GeForce GTX 1080 GAMING X 8G",null,279,500,"8+6-pin","8 GB GDDR5X","https://www.msi.com/Graphics-Card/GeForce-GTX-1080-GAMING-X-8G/Specification","",{"height":140,"thickness":42}],
  ["msi-gtx1080ti-gaming-x-11g","MSI","GeForce GTX 1080 Ti GAMING X 11G","GeForce GTX 1080 Ti GAMING X 11G",null,290,600,"2x8-pin","11 GB GDDR5X","https://www.msi.com/Graphics-Card/geforce-gtx-1080-ti-gaming-x-11g/Specification","",{"height":140,"thickness":51}],
  ["gigabyte-gtx1650-d6-oc-rev1","Gigabyte","GeForce GTX 1650 D6 OC 4G rev. 1.0","GV-N1656OC-4GD rev. 1.0",null,153,300,"none","4 GB GDDR6","https://www.gigabyte.com/es/Graphics-Card/GV-N1656OC-4GD-rev-10/sp","",{"height":116,"thickness":36}],
  ["gigabyte-gtx1650-d6-oc-rev2","Gigabyte","GeForce GTX 1650 D6 OC 4G rev. 2.0","GV-N1656OC-4GD rev. 2.0",null,172,300,"6-pin","4 GB GDDR6","https://www.gigabyte.com/es/Graphics-Card/GV-N1656OC-4GD-rev-20/sp","",{"height":122,"thickness":40}],
  ["gigabyte-gtx1650-d6-oc-rev3","Gigabyte","GeForce GTX 1650 D6 OC 4G rev. 3.0","GV-N1656OC-4GD rev. 3.0",null,172,300,"6-pin","4 GB GDDR6","https://www.gigabyte.com/eu/Graphics-Card/GV-N1656OC-4GD-rev-30/sp","",{"height":122,"thickness":40}],
  ["gigabyte-gtx1650-d6-oc-rev4","Gigabyte","GeForce GTX 1650 D6 OC 4G rev. 4.0","GV-N1656OC-4GD rev. 4.0",null,170,300,"8-pin","4 GB GDDR6","https://www.gigabyte.com/es/Graphics-Card/GV-N1656OC-4GD-rev-40/sp","",{"height":121.3,"thickness":36.4}],
  ["gigabyte-gtx1660-super-oc","Gigabyte","GeForce GTX 1660 SUPER OC 6G","GV-N166SOC-6GD",null,225.65,450,"8-pin","6 GB GDDR6","https://www.gigabyte.com/Graphics-Card/GV-N166SOC-6GD/sp","",{"height":122.02,"thickness":40.5}],
  ["asus-dual-gtx1650-o4gd6p-evo","ASUS","Dual GeForce GTX 1650 OC 4 GB GDDR6 EVO","DUAL-GTX1650-O4GD6-P-EVO",null,212,300,"6-pin","4 GB GDDR6","https://www.asus.com/es/motherboards-components/graphics-cards/dual/dual-gtx1650-o4gd6-p-evo/techspec/","",{"height":121,"thickness":40}],
  ["msi-gtx1650-d6-ventus-xs-ocv1","MSI","GeForce GTX 1650 D6 VENTUS XS OCV1","GeForce GTX 1650 D6 VENTUS XS OCV1",null,179,300,"6-pin","4 GB GDDR6","https://www.msi.com/Graphics-Card/GeForce-GTX-1650-D6-VENTUS-XS-OCV1/Specification","",{"height":115,"thickness":42}],
  ["msi-gtx1650-super-ventus-xs-oc","MSI","GeForce GTX 1650 SUPER VENTUS XS OC","GeForce GTX 1650 SUPER VENTUS XS OC",null,180,350,"6-pin","4 GB GDDR6","https://www.msi.com/Graphics-Card/GeForce-GTX-1650-SUPER-VENTUS-XS-OC/Specification","",{"height":115,"thickness":42}],
  ["msi-gtx1660-ventus-xs-oc","MSI","GeForce GTX 1660 VENTUS XS 6G OC","GeForce GTX 1660 VENTUS XS 6G OC",null,204,450,"8-pin","6 GB GDDR5","https://www.msi.com/Graphics-Card/GeForce-GTX-1660-VENTUS-XS-6G-OC/Specification","",{"height":128,"thickness":42}],
  ["msi-gtx1660-ti-ventus-xs-oc","MSI","GeForce GTX 1660 Ti VENTUS XS 6G OC","GeForce GTX 1660 Ti VENTUS XS 6G OC",null,204,450,"8-pin","6 GB GDDR6","https://www.msi.com/Graphics-Card/GeForce-GTX-1660-Ti-VENTUS-XS-6G-OC/Specification","",{"height":128,"thickness":42}],
  ["sapphire-pulse-rx6600","Sapphire","PULSE Radeon RX 6600 8 GB","11310-01-20G",2021,193,500,"8-pin","8 GB GDDR6","https://www.sapphiretech.com/en/news/sapphire-pulse-rx-6600","",{psuBasis:"Mínimo del fabricante",height:120.05,thickness:40.05}],
  ["sapphire-pulse-rx6650xt","Sapphire","PULSE Radeon RX 6650 XT 8 GB","11319-03-20G",2022,240,500,"8-pin","8 GB GDDR6","https://www.sapphiretech.com/es-es/consumer/pulse-radeon-rx-6650-xt-8g-gddr6","",{psuBasis:"Mínimo del fabricante",height:119.85,thickness:44.75}],
  ["sapphire-pulse-rx6700xt","Sapphire","PULSE Radeon RX 6700 XT 12 GB","11306-02-20G",2021,260,650,"8+6-pin","12 GB GDDR6","https://www.sapphiretech.com/es-es/consumer/pulse-radeon-rx-6700-xt-12g-gddr6","",{psuBasis:"Mínimo del fabricante",height:119.85,thickness:49}],
  ["sapphire-pulse-rx6750xt","Sapphire","PULSE Radeon RX 6750 XT 12 GB","11318-03-20G",2022,280,650,"8+6-pin","12 GB GDDR6","https://www.sapphiretech.com/es-es/consumer/pulse-radeon-rx-6750-xt-12g-gddr6","",{psuBasis:"Mínimo del fabricante",height:122.75,thickness:50.47}],
  ["powercolor-fighter-rx6500xt-itx","PowerColor","Fighter Radeon RX 6500 XT ITX 4 GB","AXRX 6500XT 4GBD6-DH",null,165,400,"6-pin","4 GB GDDR6","https://www.powercolor.com/product-detail49.htm"," con soporte",{psuBasis:"Mínimo del fabricante",height:125,thickness:40}],
  ["powercolor-fighter-rx6650xt","PowerColor","Fighter Radeon RX 6650 XT 8 GB","AXRX 6650XT 8GBD6-3DH",null,212,600,"8-pin","8 GB GDDR6","https://www.powercolor.com/product-detail25.htm"," con soporte",{psuBasis:"Mínimo del fabricante",height:129,thickness:39}],
  ["powercolor-fighter-rx6700","PowerColor","Fighter Radeon RX 6700 10 GB","AXRX 6700 10GBD6-3DH/OC",null,228,650,"8+6-pin","10 GB GDDR6","https://www.powercolor.com/product-detail119.htm"," de tarjeta",{psuBasis:"Mínimo del fabricante",height:109,thickness:32}],
  ["powercolor-fighter-rx6700xt","PowerColor","Fighter Radeon RX 6700 XT 12 GB","AXRX 6700XT 12GBD6-3DH",null,228,650,"8+6-pin","12 GB GDDR6","https://www.powercolor.com/product-detail69.htm"," de tarjeta",{psuBasis:"Mínimo del fabricante",height:109,thickness:39}],
  ["gigabyte-rx6700xt-gaming-oc","Gigabyte","Radeon RX 6700 XT GAMING OC 12G","GV-R67XTGAMING OC-12GD",null,281,650,"8+6-pin","12 GB GDDR6","https://www.gigabyte.com/us/Graphics-Card/GV-R67XTGAMING-OC-12GD/sp","",{height:115,thickness:49}],
  ["xfx-swft309-rx6700-core","XFX","Speedster SWFT 309 Radeon RX 6700 Core 10 GB","RX-67XLKWFDV",2022,304,650,"2x8-pin","10 GB GDDR6","https://helpdesk.xfxforce.com/shop/xfx-speedster-swft-309-amd-radeon-tm-rx-6700-core-gaming-graphics","",{psuBasis:"Mínimo del fabricante",psuRecommended:750,height:123,thickness:42}],
  ["xfx-swft309-rx6700xt-core","XFX","Speedster SWFT 309 Radeon RX 6700 XT Core 12 GB","RX-67XTYJFDV",2021,304,650,"2x8-pin","12 GB GDDR6","https://helpdesk.xfxforce.com/shop/xfx-speedster-swft309-amd-radeon-tm-rx-6700xt-core-gaming-graphics-card-with-12gb-gddr6-hdmi-3xdp-amd-rdna-tm-2-","",{psuBasis:"Mínimo del fabricante",psuRecommended:750,height:123,thickness:42}],
  ["msi-5090-gaming-trio-oc","MSI","GeForce RTX 5090 32G GAMING TRIO OC","GeForce RTX 5090 32G GAMING TRIO OC",2025,359,1000,"16-pin","32 GB GDDR7","https://www.msi.com/Graphics-Card/GeForce-RTX-5090-32G-GAMING-TRIO-OC/Specification"],
  ["msi-5080-gaming-trio-oc","MSI","GeForce RTX 5080 16G GAMING TRIO OC","GeForce RTX 5080 16G GAMING TRIO OC",2025,338,850,"16-pin","16 GB GDDR7","https://www.msi.com/Graphics-Card/GeForce-RTX-5080-16G-GAMING-TRIO-OC/Specification"],
  ["msi-5070ti-ventus-oc","MSI","GeForce RTX 5070 Ti 16G VENTUS 3X OC","GeForce RTX 5070 Ti 16G VENTUS 3X OC",2025,303,750,"16-pin","16 GB GDDR7","https://www.msi.com/Graphics-Card/GeForce-RTX-5070-Ti-16G-VENTUS-3X-OC/Specification","",{height:121,thickness:49}],
  ["msi-5070-ventus-oc","MSI","GeForce RTX 5070 12G VENTUS 3X OC","GeForce RTX 5070 12G VENTUS 3X OC",2025,302,650,"16-pin","12 GB GDDR7","https://www.msi.com/Graphics-Card/GeForce-RTX-5070-12G-VENTUS-3X-OC/Specification","",{height:121,thickness:49}],
  ["msi-5060ti-ventus-oc-plus","MSI","GeForce RTX 5060 Ti 16G VENTUS 2X OC PLUS","GeForce RTX 5060 Ti 16G VENTUS 2X OC PLUS",2025,227,600,"8-pin","16 GB GDDR7","https://www.msi.com/Graphics-Card/GeForce-RTX-5060-Ti-16G-VENTUS-2X-OC-PLUS/Specification"],
  ["msi-5060ti-ventus-oc-plus-8g","MSI","GeForce RTX 5060 Ti 8G VENTUS 2X OC PLUS","GeForce RTX 5060 Ti 8G VENTUS 2X OC PLUS",2025,227,600,"8-pin","8 GB GDDR7","https://www.msi.com/Graphics-Card/GeForce-RTX-5060-Ti-8G-VENTUS-2X-OC-PLUS/Specification","",{height:126,thickness:41}],
  ["msi-4070super-ventus-oc","MSI","GeForce RTX 4070 SUPER 12G VENTUS 2X OC","GeForce RTX 4070 SUPER 12G VENTUS 2X OC",2024,242,650,"16-pin","12 GB GDDR6X","https://www.msi.com/Graphics-Card/GeForce-RTX-4070-SUPER-12G-VENTUS-2X-OC/Specification"],
  ["msi-3060-ventus-oc","MSI","GeForce RTX 3060 VENTUS 2X 12G OC","GeForce RTX 3060 VENTUS 2X 12G OC",2021,235,550,"8-pin","12 GB GDDR6","https://www.msi.com/Graphics-Card/GeForce-RTX-3060-VENTUS-2X-12G-OC/Specification"],
  ["msi-2060-ventus-xs-oc","MSI","GeForce RTX 2060 VENTUS XS 6G OC","GeForce RTX 2060 VENTUS XS 6G OC",2019,205,500,"8-pin","6 GB GDDR6","https://www.msi.com/Graphics-Card/GeForce-RTX-2060-VENTUS-XS-6G-OC/Specification"],
  ["msi-1660-super-ventus-xs-oc","MSI","GeForce GTX 1660 SUPER VENTUS XS OC","GeForce GTX 1660 SUPER VENTUS XS OC",2019,204,450,"8-pin","6 GB GDDR6","https://www.msi.com/Graphics-Card/GeForce-GTX-1660-SUPER-VENTUS-XS-OC/Specification"],
  ["msi-rx580-armor-oc","MSI","Radeon RX 580 ARMOR 8G OC","Radeon RX 580 ARMOR 8G OC",2017,269,500,"8-pin","8 GB GDDR5","https://www.msi.com/Graphics-Card/Radeon-RX-580-ARMOR-8G-OC/Specification"],
  ["msi-1060-gaming-x-plus","MSI","GeForce GTX 1060 GAMING X+ 6G","GeForce GTX 1060 GAMING X+ 6G",2017,277,400,"8-pin","6 GB GDDR5","https://www.msi.com/Graphics-Card/geforce-gtx-1060-gaming-x-plus-6g/Specification"],
  ["asus-dual-4060ti-o8g","ASUS","Dual GeForce RTX 4060 Ti 8 GB OC","DUAL-RTX4060TI-O8G",2023,227.2,650,"8-pin","8 GB GDDR6","https://www.asus.com/uk/motherboards-components/graphics-cards/dual/dual-rtx4060ti-o8g/techspec/"],
  ["asus-dual-4060-o8g","ASUS","Dual GeForce RTX 4060 8 GB OC","DUAL-RTX4060-O8G",2023,227.2,550,"8-pin","8 GB GDDR6","https://www.asus.com/us/motherboards-components/graphics-cards/dual/dual-rtx4060-o8g/techspec/","",{height:123.24,thickness:49.6}],
  ["asus-dual-4060-o8g-v2","ASUS","Dual GeForce RTX 4060 V2 8 GB OC","DUAL-RTX4060-O8G-V2",null,202.2,550,"8-pin","8 GB GDDR6","https://www.asus.com/lk/motherboards-components/graphics-cards/dual/dual-rtx4060-o8g-v2/techspec/","",{height:120.3,thickness:40.1}],
  ["asus-dual-4060ti-o8g-v2","ASUS","Dual GeForce RTX 4060 Ti V2 8 GB OC","DUAL-RTX4060TI-O8G-V2",null,202,650,"8-pin","8 GB GDDR6","https://www.asus.com/es/motherboards-components/graphics-cards/dual/dual-rtx4060ti-o8g-v2/techspec/"],
  ["gigabyte-4060ti-gaming-oc-16g","Gigabyte","GeForce RTX 4060 Ti GAMING OC 16G","GV-N406TGAMING OC-16GD",2023,281,500,"8-pin","16 GB GDDR6","https://www.aorus.com/graphics-cards/GV-N406TGAMING-OC-16GD/specification","",{height:117,thickness:53}],
  ["asus-dual-rx7600-o8g","ASUS","Dual Radeon RX 7600 8 GB OC","DUAL-RX7600-O8G",2023,245,550,"8-pin","8 GB GDDR6","https://www.asus.com/sg/motherboards-components/graphics-cards/dual/dual-rx7600-o8g/techspec/","",{height:134,thickness:49}],
  ["asus-dual-rx7600-o8g-v2","ASUS","Dual Radeon RX 7600 V2 8 GB OC","DUAL-RX7600-O8G-V2",null,205,550,"8-pin","8 GB GDDR6","https://www.asus.com/motherboards-components/graphics-cards/dual/dual-rx7600-o8g-v2/techspec/","",{height:128,thickness:49}],
  ["asus-dual-3060-o12g-v2","ASUS","Dual GeForce RTX 3060 V2 12 GB OC","DUAL-RTX3060-O12G-V2",null,200,650,"8-pin","12 GB GDDR6","https://www.asus.com/uk/motherboards-components/graphics-cards/dual/dual-rtx3060-o12g-v2/techspec/"],
  ["asus-prime-5070ti-16g","ASUS","Prime GeForce RTX 5070 Ti 16 GB","PRIME-RTX5070TI-16G",2025,304,750,"16-pin","16 GB GDDR7","https://www.asus.com/uk/motherboards-components/graphics-cards/prime/prime-rtx5070ti-16g/techspec/"],
  ["asus-prime-5070ti-o16g","ASUS","Prime GeForce RTX 5070 Ti 16 GB OC","PRIME-RTX5070TI-O16G",2025,304,750,"16-pin","16 GB GDDR7","https://www.asus.com/uk/motherboards-components/graphics-cards/prime/prime-rtx5070ti-o16g/techspec/"],
  ["asus-tuf-5080-o16g","ASUS","TUF Gaming GeForce RTX 5080 16 GB OC","TUF-RTX5080-O16G-GAMING",2025,348,850,"16-pin","16 GB GDDR7","https://www.asus.com/uk/motherboards-components/graphics-cards/tuf-gaming/tuf-rtx5080-o16g-gaming/techspec/"],
  ["asus-tuf-4090-o24g","ASUS","TUF Gaming GeForce RTX 4090 24 GB OC","TUF-RTX4090-O24G-GAMING",2022,348.2,850,"16-pin","24 GB GDDR6X","https://www.asus.com/es/motherboards-components/graphics-cards/tuf-gaming/tuf-rtx4090-o24g-gaming/techspec/","",{height:150,thickness:72.6}],
  ["asus-dual-4070s-o12g","ASUS","Dual GeForce RTX 4070 SUPER 12 GB OC","DUAL-RTX4070S-O12G",2024,267.01,750,"16-pin","12 GB GDDR6X","https://www.asus.com/uk/motherboards-components/graphics-cards/dual/dual-rtx4070s-o12g/techspec/"],
  ["asus-dual-4070-o12g","ASUS","Dual GeForce RTX 4070 12 GB OC","DUAL-RTX4070-O12G",2023,267.01,650,"8-pin","12 GB GDDR6X","https://www.asus.com/motherboards-components/graphics-cards/dual/dual-rtx4070-o12g/techspec/","",{height:133.94,thickness:51.13}],
  ["gigabyte-4070-windforce-oc-r10","Gigabyte","GeForce RTX 4070 WINDFORCE OC 12G rev. 1.0","GV-N4070WF3OC-12GD rev. 1.0",2023,261,650,"8-pin","12 GB GDDR6X","https://www.gigabyte.com/Graphics-Card/GV-N4070WF3OC-12GD-rev-10/sp","",{height:126,thickness:50}],
  ["gigabyte-5070-gaming-oc","Gigabyte","GeForce RTX 5070 GAMING OC 12G","GV-N5070GAMING OC-12GD",2025,327,750,"16-pin","12 GB GDDR7","https://www.gigabyte.com/es/Graphics-Card/GV-N5070GAMING-OC-12GD/sp","",{height:132,thickness:56}],
  ["gigabyte-5060-gaming-oc","Gigabyte","GeForce RTX 5060 GAMING OC 8G","GV-N5060GAMING OC-8GD",2025,281,550,"8-pin","8 GB GDDR7","https://www.gigabyte.com/es/Graphics-Card/GV-N5060GAMING-OC-8GD/sp"],
  ["gigabyte-5060-gaming-oc-v2","Gigabyte","GeForce RTX 5060 GAMING OC V2 8G","GV-N5060GAMING OCV2-8GD",null,281,550,"8-pin","8 GB GDDR7","https://www.gigabyte.com/es/Graphics-Card/GV-N5060GAMING-OCV2-8GD/sp"],
  ["gigabyte-rx9070xt-gaming-oc","Gigabyte","Radeon RX 9070 XT GAMING OC 16G","GV-R9070XTGAMING OC-16GD",2025,288,850,"3x8-pin","16 GB GDDR6","https://www.gigabyte.com/es/Graphics-Card/GV-R9070XTGAMING-OC-16GD/sp"],
  ["gigabyte-rx9070-gaming-oc","Gigabyte","Radeon RX 9070 GAMING OC 16G","GV-R9070GAMING OC-16GD",2025,288,750,"2x8-pin","16 GB GDDR6","https://www.gigabyte.com/es/Graphics-Card/GV-R9070GAMING-OC-16GD/sp"],
  ["gigabyte-rx9060xt-gaming-oc","Gigabyte","Radeon RX 9060 XT GAMING OC 16G","GV-R9060XTGAMING OC-16GD",2025,281,450,"8-pin","16 GB GDDR6","https://www.gigabyte.com/es/Graphics-Card/GV-R9060XTGAMING-OC-16GD/sp"],
  ["gigabyte-1070ti-gaming","Gigabyte","GeForce GTX 1070 Ti Gaming 8G","GV-N107TGAMING-8GD",2017,280,500,"8-pin","8 GB GDDR5","https://www.gigabyte.com/uk/Graphics-Card/GV-N107TGAMING-8GD/sp"],
  ["gigabyte-1070ti-windforce","Gigabyte","GeForce GTX 1070 Ti WINDFORCE 8G","GV-N107TWF2-8GD",2017,280,500,"8-pin","8 GB GDDR5","https://www.gigabyte.com/us/Graphics-Card/GV-N107TWF2-8GD/sp"],
  ["asrock-rx6600-challenger-d","ASRock","Radeon RX 6600 Challenger D 8GB","RX6600 CLD 8G",2021,269,500,"8-pin","8 GB GDDR6","https://www.asrock.com/Graphics-Card/AMD/Radeon%20RX%206600%20Challenger%20D%208GB/"],
  ["asrock-rx7800xt-challenger-oc","ASRock","Radeon RX 7800 XT Challenger 16GB OC","RX7800XT CL 16GO",2023,267,750,"2x8-pin","16 GB GDDR6","https://www.asrock.com/Graphics-Card/AMD/Radeon%20RX%207800%20XT%20Challenger%2016GB%20OC/"],
  ["asrock-rx9060xt-steel-legend-oc","ASRock","Radeon RX 9060 XT Steel Legend 16GB OC","RX9060XT SL 16GO",2025,298,550,"8-pin","16 GB GDDR6","https://www.asrock.com/Graphics-Card/AMD/Radeon%20RX%209060%20XT%20Steel%20Legend%2016GB%20OC/"],
  ["asrock-rx9060xt-challenger","ASRock","Radeon RX 9060 XT Challenger 16GB","RX9060XT CL 16G",2025,249,550,"8-pin","16 GB GDDR6","https://www.asrock.com/Graphics-Card/AMD/Radeon%20RX%209060%20XT%20Challenger%2016GB/"],
  ["asrock-rx9060xt-challenger-oc","ASRock","Radeon RX 9060 XT Challenger 16GB OC","RX9060XT CL 16GO",2025,249,550,"8-pin","16 GB GDDR6","https://www.asrock.com/Graphics-Card/AMD/Radeon%20RX%209060%20XT%20Challenger%2016GB%20OC/"],
  ["asrock-rx9070xt-steel-legend","ASRock","Radeon RX 9070 XT Steel Legend 16GB","RX9070XT SL 16G",2025,298,800,"2x8-pin","16 GB GDDR6","https://www.asrock.com/Graphics-Card/AMD/Radeon%20RX%209070%20XT%20Steel%20Legend%2016GB/"],
  ["asrock-rx7900xtx-phantom-gaming","ASRock","Radeon RX 7900 XTX Phantom Gaming 24GB OC","RX7900XTX PG 24GO",null,330,1000,"3x8-pin","24 GB GDDR6","https://pg.asrock.com/Graphics-Card/AMD/Radeon%20RX%207900%20XTX%20Phantom%20Gaming%2024GB%20OC/"],
  ["asrock-a380-challenger-itx","ASRock","Intel Arc A380 Challenger ITX 6GB OC","A380 CLI 6GO",2022,190,500,"8-pin","6 GB GDDR6","https://www.asrock.com/Graphics-Card/Intel/Intel%20Arc%20A380%20Challenger%20ITX%206GB%20OC/"],
  ["sapphire-pulse-rx9070","Sapphire","PULSE Radeon RX 9070 16G","11349-03-20G",2025,280,650,"2x8-pin","16 GB GDDR6","https://www.sapphiretech.com/en/consumer/pulse-radeon-rx-9070-16g-gddr6","",{height:120.25,thickness:51.5}],
  ["sapphire-pulse-rx9070xt","Sapphire","PULSE Radeon RX 9070 XT 16G","11348-03-20G",2025,320,750,"2x8-pin","16 GB GDDR6","https://www.sapphiretech.com/en/consumer/pulse-radeon-rx-9070-xt-16g-gddr6","",{height:120.25,thickness:61.6}],
  ["sapphire-pure-rx7900gre","Sapphire","PURE Radeon RX 7900 GRE 16G","11325-03-20G",2024,320,700,"2x8-pin","16 GB GDDR6","https://www.sapphiretech.com/en/consumer/pure-radeon-rx-7900-gre-16g-gddr6","",{psuBasis:"Mínimo del fabricante",height:128.75,thickness:52.57}],
  ["sapphire-pulse-rx7800xt","Sapphire","PULSE Radeon RX 7800 XT 16G","11330-02-20G",2023,280,700,"2x8-pin","16 GB GDDR6","https://www.sapphiretech.com/en/consumer/pulse-radeon-rx-7800-xt-16g-gddr6"],
  ["gigabyte-rx7800xt-gaming-oc","Gigabyte","Radeon RX 7800 XT GAMING OC 16G","GV-R78XTGAMING OC-16GD",2023,302,700,"2x8-pin","16 GB GDDR6","https://www.gigabyte.com/Graphics-Card/GV-R78XTGAMING-OC-16GD/sp","",{height:130,thickness:56}],
  ["sapphire-pulse-rx7700xt","Sapphire","PULSE Radeon RX 7700 XT 12G","11335-04-20G",2023,280,700,"2x8-pin","12 GB GDDR6","https://www.sapphiretech.com/en/consumer/pulse-radeon-rx-7700-xt-12g-gddr6"],
  ["gigabyte-rx7700xt-gaming-oc","Gigabyte","Radeon RX 7700 XT GAMING OC 12G","GV-R77XTGAMING OC-12GD",2023,302,700,"2x8-pin","12 GB GDDR6","https://www.gigabyte.com/uk/Graphics-Card/GV-R77XTGAMING-OC-12GD/sp","",{height:130,thickness:56}],
  ["palit-5070-infinity3","Palit","GeForce RTX 5070 Infinity 3","NE75070019K9-GB2050S",2025,291.9,650,"16-pin","12 GB GDDR7","https://www.palit.com/palit/vgapro.php?id=5455&lang=esla&pn=NE75070019K9-GB2050S&tab=sp"],
  ["xfx-qick319-rx7800xt-core","XFX","Speedster QICK 319 Radeon RX 7800 XT Core Edition","RX-78TQICKF9",2023,335,700,"2x8-pin","16 GB GDDR6","https://helpdesk.xfxforce.com/shop/xfx-speedster-qick-319-radeon-tm-rx-7800-xt-core-edition"],
  ["xfx-swft210-rx6600-core","XFX","Speedster SWFT 210 Radeon RX 6600 Core 8 GB","RX-66XL8LFDR",2021,241,550,"8-pin","8 GB GDDR6","https://helpdesk.xfxforce.com/shop/xfx-speedster-swft-210-amd-radeon-tm-rx-6600-core-gaming-graphics-card-with-8gb-gddr6-amd-rdna-tm-2"],
  ["xfx-mercury-rx9070xt-rgb","XFX","Mercury Radeon RX 9070 XT OC Gaming Edition RGB","RX-97TRGBBB9",2025,360,850,"3x8-pin","16 GB GDDR6","https://helpdesk.xfxforce.com/shop/xfx-mercury-amd-radeon-rx-9070xt-oc-gaming-edition-with-rgb"],
  ["xfx-swift-rx9060xt-oc-16","XFX","Swift Radeon RX 9060 XT OC Gaming Edition 16 GB","RX-96TSW16BQ",2025,270,450,"8-pin","16 GB GDDR6","https://es.xfxforce.com/shop/xfx-swift-amd-radeon-rx-9060xt-oc-gaming-edition-16gb"],
  ["xfx-swft210-rx6600xt-core","XFX","Speedster SWFT 210 Radeon RX 6600 XT Core 8 GB","RX-66XT8DFDQ",2021,241,650,"8-pin","8 GB GDDR6","https://helpdesk.xfxforce.com/shop/xfx-speedster-swft210-amd-radeon-tm-rx-6600-xt-core-gaming"],
  ["xfx-swft210-rx6650xt-core","XFX","Speedster SWFT 210 Radeon RX 6650 XT Core 8 GB","RX-665X8DFDY",2022,241,500,"8-pin","8 GB GDDR6","https://www.xfxforce.com/shop/xfx-speedster-swft210-amd-radeon-tm-rx-6650-xt-core"],
  ["xfx-swift-rx9060xt-oc-triple-16","XFX","Swift Radeon RX 9060 XT OC Triple Fan Gaming Edition 16 GB","RX-96TS316B7",2025,290,450,"8-pin","16 GB GDDR6","https://www.xfxforce.com/shop/xfx-swift-amd-radeon-rx-9060xt-oc-triple-fan-gaming-edition-16gb"],
  ["xfx-merc319-rx7800xt-black","XFX","Speedster MERC 319 Radeon RX 7800 XT Black Edition","RX-78TMERCB9",2023,326,700,"2x8-pin","16 GB GDDR6","https://helpdesk.xfxforce.com/shop/xfx-speedster-merc319-radeon-tm-rx-7800-xt-black-edition"],
  ["powercolor-hellhound-rx7800xt","PowerColor","Hellhound Radeon RX 7800 XT 16 GB","RX7800XT 16G-L/OC",2023,332,750,"2x8-pin","16 GB GDDR6","https://powercolor.com/product-detail31.htm"," con soporte"],
  ["powercolor-hellhound-rx7800xt-white","PowerColor","Hellhound Spectral White Radeon RX 7800 XT 16 GB","RX7800XT 16G-L/OC/WHITE",2023,332,750,"2x8-pin","16 GB GDDR6","https://powercolor.com/product-detail36.htm"," con soporte"],
  ["powercolor-reaper-rx9070xt","PowerColor","Reaper Radeon RX 9070 XT 16 GB","RX9070XT 16G-A",2025,304,750,"2x8-pin","16 GB GDDR6","https://www.powercolor.com/product-detail212.htm"," con soporte"],
  ["powercolor-reaper-rx9070","PowerColor","Reaper Radeon RX 9070 16 GB","RX9070 16G-A",2025,304,650,"2x8-pin","16 GB GDDR6","https://www.powercolor.com/product-detail215.htm"," con soporte"],
  ["powercolor-fighter-rx6600","PowerColor","Fighter Radeon RX 6600 8 GB","AXRX 6600 8GBD6-3DH",2021,200,500,"8-pin","8 GB GDDR6","https://www.powercolor.com/product-detail23.htm"],
  ["powercolor-fighter-rx6600xt","PowerColor","Fighter Radeon RX 6600 XT 8 GB","AXRX 6600XT 8GBD6-3DH",2021,200,500,"8-pin","8 GB GDDR6","https://www.powercolor.com/product-detail198.htm"],
  ["powercolor-hellhound-rx7900xt","PowerColor","Hellhound Radeon RX 7900 XT 20 GB","RX7900XT 20G-L/OC",2022,338,750,"2x8-pin","20 GB GDDR6","https://www.powercolor.com/product-detail120.htm"," con soporte"],
  ["powercolor-reddevil-rx9070xt","PowerColor","Red Devil Radeon RX 9070 XT 16 GB","RX9070XT 16G-E/OC",2025,352,900,"3x8-pin","16 GB GDDR6","https://www.powercolor.com/product-detail210.htm"," con soporte"],
  ["pny-4060-verto-dual","PNY","GeForce RTX 4060 8 GB VERTO Dual Fan","VCG40608DFXPB1",2023,210,550,"8-pin","8 GB GDDR6","https://www.pny.com/file%20library/company/support/product%20brochures/geforce%20graphics/english/pny-geforce-rtx-4060-8gb-df-b-1.pdf#page=1"],
  ["pny-4060-verto-dual-oc","PNY","GeForce RTX 4060 8 GB XLR8 VERTO Dual Fan OC","VCG40608DFXPB1-O",2023,210,550,"8-pin","8 GB GDDR6","https://www.pny.com/file%20library/company/support/product%20brochures/geforce%20graphics/english/xlr8-geforce-rtx-4060-8gb-df-oc.pdf#page=1"],
  ["pny-5060ti-verto-dual-16","PNY","GeForce RTX 5060 Ti 16 GB Dual Fan","VCG5060T16DFXPB1",2025,245,600,"8-pin","16 GB GDDR7","https://www.pny.com/File%20Library/Company/Support/Product%20Brochures/GeForce%20Graphics/English/rtx-5060-ti-16gb-dual-fan-brochure.pdf#page=2"],
  ["pny-5060ti-verto-dual-16-oc","PNY","GeForce RTX 5060 Ti 16 GB Dual Fan OC","VCG5060T16DFXPB1-O",2025,245,600,"8-pin","16 GB GDDR7","https://www.pny.com/file%20library/company/support/product%20brochures/geforce%20graphics/english/rtx-5060-ti-16gb-dual-fan-oc-brochure.pdf#page=2"],
  ["pny-5080-triple-argb-oc","PNY","GeForce RTX 5080 16 GB ARGB Triple Fan OC","VCG508016TFXXPB1-O",2025,328.7,850,"16-pin","16 GB GDDR7","https://www.pny.com/file%20library/company/support/product%20brochures/geforce%20graphics/english/rtx-5080-16gb-triple-fan-argb-oc-brochure.pdf#page=2"," (conversión de 12,94 pulgadas)"],
  ["zotac-3060-twin-edge-12","Zotac","Gaming GeForce RTX 3060 Twin Edge 12 GB","ZT-A30600E-10M",2021,224.1,600,"8-pin","12 GB GDDR6","https://www.zotac.com/us/product/graphics_card/zotac-gaming-geforce-rtx-3060-twin-edge"],
  ["zotac-5060-twin-edge-oc","Zotac","Gaming GeForce RTX 5060 Twin Edge OC 8 GB","ZT-B50600H-10A",2025,220.5,550,"8-pin","8 GB GDDR7","https://www.zotac.com/product/graphics_card/zotac-gaming-geforce-rtx-5060-twin-edge-oc"],
  ["zotac-4070super-twin-edge-oc-white","Zotac","Gaming GeForce RTX 4070 SUPER Twin Edge OC White 12 GB","ZT-D40720Q-10M",2024,234.1,650,"16-pin","12 GB GDDR6X","https://www.zotac.com/ba/product/graphics_card/zotac-gaming-geforce-rtx-4070-super-twin-edge-oc-white-edition-12gb-gddr6x-0"],
  ["zotac-5070-solid-oc","Zotac","Gaming GeForce RTX 5070 SOLID OC 12 GB","ZT-B50700J-10A",2025,304.4,650,"16-pin","12 GB GDDR7","https://www.zotac.com/id/product/graphics_card/zotac-gaming-geforce-rtx-5070-solid-oc"],
  ["asus-rog-astral-5090-o32g","ASUS","ROG Astral GeForce RTX 5090 32 GB OC","ROG-ASTRAL-RTX5090-O32G-GAMING",2025,357.6,1000,"16-pin","32 GB GDDR7","https://rog.asus.com/ca-en/graphics-cards/graphics-cards/rog-astral/rog-astral-rtx5090-o32g-gaming/spec/","",{height:149.3,thickness:76}],
  ["asus-rog-astral-5080-o16g","ASUS","ROG Astral GeForce RTX 5080 16 GB OC","ROG-ASTRAL-RTX5080-O16G-GAMING",2025,357.6,850,"16-pin","16 GB GDDR7","https://rog.asus.com/ca-en/graphics-cards/graphics-cards/rog-astral/rog-astral-rtx5080-o16g-gaming/spec/","",{height:149.3,thickness:76}],
  ["gigabyte-5090-aorus-master-32g","Gigabyte","AORUS GeForce RTX 5090 MASTER 32G","GV-N5090AORUS M-32GD",2025,360,1000,"16-pin","32 GB GDDR7","https://www.gigabyte.com/Graphics-Card/GV-N5090AORUS-M-32GD/sp","",{height:150,thickness:75}],
  ["msi-5090-suprim-soc","MSI","GeForce RTX 5090 32G SUPRIM SOC","GeForce RTX 5090 32G SUPRIM SOC",2025,359,1000,"16-pin","32 GB GDDR7","https://www.msi.com/Graphics-Card/GeForce-RTX-5090-32G-SUPRIM-SOC/Specification","",{height:150,thickness:76}],
  ["gigabyte-5070ti-gaming-oc","Gigabyte","GeForce RTX 5070 Ti GAMING OC 16G","GV-N507TGAMING OC-16GD",2025,342,750,"16-pin","16 GB GDDR7","https://www.gigabyte.com/ca/Graphics-Card/GV-N507TGAMING-OC-16GD/sp","",{height:142,thickness:70}],
  ["asus-tuf-5070ti-o16g","ASUS","TUF Gaming GeForce RTX 5070 Ti 16 GB OC","TUF-RTX5070TI-O16G-GAMING",2025,329,850,"16-pin","16 GB GDDR7","https://www.asus.com/uk/motherboards-components/graphics-cards/tuf-gaming/tuf-rtx5070ti-o16g-gaming/techspec/","",{height:140,thickness:62.5}],
  ["asus-dual-5060ti-o8g","ASUS","Dual GeForce RTX 5060 Ti 8 GB OC","DUAL-RTX5060TI-O8G",2025,229,550,"8-pin","8 GB GDDR7","https://www.asus.com/motherboards-components/graphics-cards/dual/dual-rtx5060ti-o8g/techspec/","",{height:120,thickness:50}],
  ["asus-dual-5050-o8g","ASUS","Dual GeForce RTX 5050 8 GB OC","DUAL-RTX5050-O8G",2025,203,550,"8-pin","8 GB GDDR6","https://www.asus.com/motherboards-components/graphics-cards/dual/dual-rtx5050-o8g/techspec/","",{height:120.2,thickness:40}],
  ["msi-5050-ventus-2x-oc","MSI","GeForce RTX 5050 8G VENTUS 2X OC","GeForce RTX 5050 8G VENTUS 2X OC",2025,197,550,"8-pin","8 GB GDDR6","https://www.msi.com/Graphics-Card/GeForce-RTX-5050-8G-VENTUS-2X-OC/Specification","",{height:120,thickness:41}],
  ["sapphire-nitro-rx9070xt","Sapphire","NITRO+ Radeon RX 9070 XT 16G","11348-01-20G",2025,330.8,750,"16-pin","16 GB GDDR6","https://www.sapphiretech.com/en/consumer/nitro-radeon-rx-9070-xt-16g-gddr6","",{psuBasis:"Mínimo del fabricante",height:128.5,thickness:65.68}],
  ["asus-prime-rx9070xt-o16g","ASUS","Prime Radeon RX 9070 XT 16 GB OC","PRIME-RX9070XT-O16G",2025,312,750,"3x8-pin","16 GB GDDR6","https://www.asus.com/motherboards-components/graphics-cards/prime/prime-rx9070xt-o16g/techspec/","",{height:130,thickness:50}],
  ["sapphire-pulse-rx9060xt-8g","Sapphire","PULSE Radeon RX 9060 XT 8G","11350-05-20G",2025,200,450,"8-pin","8 GB GDDR6","https://www.sapphiretech.com/en/consumer/pulse-radeon-rx-9060-xt-8g-m-gddr6","",{psuBasis:"Mínimo del fabricante",height:109.25,thickness:40.6}],
  ["asrock-b570-challenger-oc","ASRock","Intel Arc B570 Challenger 10GB OC","B570 CL 10GO",2025,249,600,"8-pin","10 GB GDDR6","https://www.asrock.com/Graphics-Card/Intel/Intel%20Arc%20B570%20Challenger%2010GB%20OC/index.us.asp","",{height:132,thickness:41}],
  ["asrock-a770-phantom-gaming-oc","ASRock","Intel Arc A770 Phantom Gaming D 8GB OC","A770 PGD 8GO",2022,305,700,"2x8-pin","8 GB GDDR6","https://www.asrock.com/Graphics-Card/Intel/Intel%20Arc%20A770%20Phantom%20Gaming%20D%208GB%20OC/","",{height:131,thickness:56}],
  ["msi-5060-ventus-2x-oc","MSI","GeForce RTX 5060 8G VENTUS 2X OC","GeForce RTX 5060 8G VENTUS 2X OC",2025,197,550,"8-pin","8 GB GDDR7","https://www.msi.com/Graphics-Card/GeForce-RTX-5060-8G-VENTUS-2X-OC/Specification","",{height:120,thickness:41}],
  ["pny-5060-verto-dual-oc","PNY","GeForce RTX 5060 8 GB Dual Fan OC","VCG50608DFXPB1-O",2025,200,550,"8-pin","8 GB GDDR7","https://www.pny.com/File%20Library/Company/Support/Product%20Brochures/GeForce%20Graphics/English/rtx-5060-8gb-dual-fan-oc-brochure.pdf","",{height:120,thickness:39.8}],
  ["asus-dual-5060ti-o16g","ASUS","Dual GeForce RTX 5060 Ti 16 GB OC","DUAL-RTX5060TI-O16G",2025,229,550,"8-pin","16 GB GDDR7","https://www.asus.com/uk/motherboards-components/graphics-cards/dual/dual-rtx5060ti-o16g/techspec/","",{height:120,thickness:50}],
  ["gigabyte-5060ti-gaming-oc-16g","Gigabyte","GeForce RTX 5060 Ti GAMING OC 16G","GV-N506TGAMING OC-16GD",2025,281,650,"8-pin","16 GB GDDR7","https://www.gigabyte.com/Graphics-Card/GV-N506TGAMING-OC-16GD/sp","",{height:119,thickness:40}],
  ["gigabyte-5060ti-windforce-oc-8g","Gigabyte","GeForce RTX 5060 Ti WINDFORCE OC 8G","GV-N506TWF2OC-8GD",2025,208,650,"8-pin","8 GB GDDR7","https://www.aorus.com/Graphics-Cards/GV-N506TWF2OC-8GD/specification","",{height:120,thickness:40}],
  ["zotac-5060ti-twin-edge-oc-16","Zotac","Gaming GeForce RTX 5060 Ti Twin Edge OC 16 GB","ZT-B50620H-10A",2025,220.5,600,"8-pin","16 GB GDDR7","https://www.zotac.com/product/graphics_card/zotac-gaming-geforce-rtx-5060-ti-16gb-twin-edge-oc","",{height:120.25,thickness:41.6}],
  ["asus-prime-5070-o12g","ASUS","Prime GeForce RTX 5070 12 GB OC","PRIME-RTX5070-O12G",2025,304,750,"16-pin","12 GB GDDR7","https://www.asus.com/motherboards-components/graphics-cards/prime/prime-rtx5070-o12g/techspec/","",{height:126,thickness:50}],
  ["gigabyte-5070-windforce-oc-sff","Gigabyte","GeForce RTX 5070 WINDFORCE OC SFF 12G","GV-N5070WF3OC-12GD",2025,282,750,"16-pin","12 GB GDDR7","https://www.gigabyte.com/Graphics-Card/GV-N5070WF3OC-12GD/sp","",{height:110,thickness:50}],
  ["msi-5070-gaming-trio-oc","MSI","GeForce RTX 5070 12G GAMING TRIO OC","G5070-12GTC",2025,338,650,"16-pin","12 GB GDDR7","https://www.msi.com/Graphics-Card/GeForce-RTX-5070-12G-GAMING-TRIO-OC/Specification","",{height:140,thickness:50}],
  ["zotac-5070ti-solid-oc","Zotac","Gaming GeForce RTX 5070 Ti SOLID OC 16 GB","ZT-B50710J-10P",2025,329.7,750,"16-pin","16 GB GDDR7","https://zotacweb.xenyo.net/download/mediadrivers/External/GraphicsCard/5070Ti/Brochure/ZT-B50710J-10P-brochure.pdf","",{height:137.8,thickness:67.8}],
  ["asus-dual-rx9060xt-16g","ASUS","Dual Radeon RX 9060 XT 16 GB","DUAL-RX9060XT-16G",2025,202,550,"8-pin","16 GB GDDR6","https://www.asus.com/ch-en/motherboards-components/graphics-cards/dual/dual-rx9060xt-16g/techspec/","",{height:120,thickness:49}],
  ["asus-prime-rx9070-o16g","ASUS","Prime Radeon RX 9070 16 GB OC","PRIME-RX9070-O16G",2025,312,650,"2x8-pin","16 GB GDDR6","https://www.asus.com/uk/motherboards-components/graphics-cards/prime/prime-rx9070-o16g/techspec/","",{height:130,thickness:50}],
  ["xfx-swift-rx9070-oc-triple-16","XFX","Swift Radeon RX 9070 OC Triple Fan Gaming Edition 16 GB","RX-97SWFB3B9",2025,325,800,"2x8-pin","16 GB GDDR6","https://de.xfxforce.com/shop/xfx-swift-amd-radeon-rx-9070-oc-triple-fan-gaming-edition","",{psuBasis:"Mínimo del fabricante",height:150,thickness:65}],
  ["asrock-b580-steel-legend-oc","ASRock","Intel Arc B580 Steel Legend 12GB OC","B580 SL 12GO",2024,298,650,"2x8-pin","12 GB GDDR6","https://www.asrock.com/Graphics-Card/Intel/Intel%20Arc%20B580%20Steel%20Legend%2012GB%20OC/index.us.asp","",{height:131,thickness:51}],
  ["acer-b580-nitro-oc","Acer","Nitro Intel Arc B580 OC 12GB","DP.Z4BWW.P01",2024,268,600,"8-pin","12 GB GDDR6","https://store.acer.com/en-ie/dp-z4bww-p01-acer-nitro-graphics-card-intel-arc-b580-oc-12gb","",{height:113,thickness:40}],
  ["acer-b570-nitro-oc","Acer","Nitro Intel Arc B570 OC 10GB","DP.Z4CWW.P01",2024,268,600,"8-pin","10 GB GDDR6","https://store.acer.com/en-ie/dp-z4cww-p01-acer-nitro-graphics-card-intel-arc-b570-oc-10gb","",{height:113,thickness:40}],
];
const boardConnectorLabel={none:'Sin conector de alimentación auxiliar','6-pin':'1 × PCIe de 6 pines','8+6-pin':'1 × PCIe de 8 pines y 1 × PCIe de 6 pines','8-pin':'1 × PCIe de 8 pines','16-pin':'1 × 16 pines','2x8-pin':'2 × PCIe de 8 pines','3x8-pin':'3 × PCIe de 8 pines'};
const gpuBoardVariants=gpuBoardRows.map(([id,brand,model,reference,year,length,psuMin,connector,memory,source,lengthNote='',dimensions={}])=>board(
  id,brand,model,reference,source,{length,psuMin,connector,...dimensions},
  memory+' · '+String(length).replace('.',',')+' mm'+lengthNote+' · '+boardConnectorLabel[connector]+' · '+(dimensions.psuBasis||brand==='XFX'?'Mínimo de fuente según '+brand+': ':brand+' recomienda ')+psuMin+' W'+(dimensions.psuRecommended?' · recomienda '+dimensions.psuRecommended+' W':''),
  year??undefined
));

export default [
  ...gpuBoardVariants,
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
    {length:240,psuMin:550,connector:'8-pin'},'8 GB GDDR6 · 240 mm · 1 × PCIe de 8 pines · Sapphire recomienda 550 W',2023),
];
