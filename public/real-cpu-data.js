// CPUs de sobremesa, seleccionadas de tablas Intel ARK y fichas/lanzamientos AMD.
// Los números de modelo identifican la CPU; no identifican un embalaje u oferta.
// El zócalo no sustituye la lista de procesadores y versiones BIOS de cada placa.
const intel = [
  ["https://www.intel.com/content/www/us/en/ark/products/series/230485/13th-generation-intel-core-i9-processors.html","LGA1700",13,null,[["i9-13900KS",2023,24],["i9-13900",2023,24],["i9-13900F",2023,24],["i9-13900T",2023,24],["i9-13900K",2022,24],["i9-13900KF",2022,24]]],
  ["https://www.intel.com/content/www/us/en/ark/products/series/230486/13th-generation-intel-core-i7-processors.html","LGA1700",13,null,[["i7-13700",2023,16],["i7-13700F",2023,16],["i7-13700T",2023,16],["i7-13700K",2022,16],["i7-13700KF",2022,16]]],
  ["https://www.intel.com/content/www/us/en/ark/products/series/230487/13th-generation-intel-core-i5-processors.html","LGA1700",13,null,[["i5-13400",2023,10],["i5-13400F",2023,10],["i5-13400T",2023,10],["i5-13500",2023,14],["i5-13500T",2023,14],["i5-13600",2023,14],["i5-13600T",2023,14],["i5-13600K",2022,14],["i5-13600KF",2022,14]]],
  ["https://www.intel.com/content/www/us/en/ark/products/series/230488/13th-generation-intel-core-i3-processors.html","LGA1700",13,null,[["i3-13100",2023,4],["i3-13100F",2023,4],["i3-13100T",2023,4]]],
  ["https://www.intel.com/content/www/us/en/ark/products/series/217839/12th-generation-intel-core-i9-processors.html","LGA1700",12,null,[["i9-12900KS",2022,16],["i9-12900",2022,16],["i9-12900F",2022,16],["i9-12900T",2022,16],["i9-12900K",2021,16],["i9-12900KF",2021,16]]],
  ["https://www.intel.com/content/www/us/en/ark/products/series/217837/12th-generation-intel-core-i7-processors.html","LGA1700",12,null,[["i7-12700",2022,12],["i7-12700F",2022,12],["i7-12700T",2022,12],["i7-12700K",2021,12],["i7-12700KF",2021,12]]],
  ["https://www.intel.com/content/www/us/en/ark/products/series/217838/12th-generation-intel-core-i5-processors.html","LGA1700",12,null,[["i5-12400",2022,6],["i5-12400F",2022,6],["i5-12400T",2022,6],["i5-12500",2022,6],["i5-12500T",2022,6],["i5-12600",2022,6],["i5-12600T",2022,6],["i5-12600K",2021,10],["i5-12600KF",2021,10]]],
  ["https://www.intel.com/content/www/us/en/ark/products/series/217840/12th-generation-intel-core-i3-processors.html","LGA1700",12,null,[["i3-12100",2022,4],["i3-12100F",2022,4],["i3-12100T",2022,4],["i3-12300",2022,4],["i3-12300T",2022,4]]],
  ["https://www.intel.com/content/www/us/en/ark/products/series/202984/11th-generation-intel-core-i9-processors.html","LGA1200",11,null,[["i9-11900",2021,8],["i9-11900F",2021,8],["i9-11900K",2021,8],["i9-11900KF",2021,8],["i9-11900T",2021,8]]],
  ["https://www.intel.com/content/www/us/en/ark/products/series/202986/11th-generation-intel-core-i7-processors.html","LGA1200",11,null,[["i7-11700",2021,8],["i7-11700F",2021,8],["i7-11700K",2021,8],["i7-11700KF",2021,8],["i7-11700T",2021,8]]],
  ["https://www.intel.com/content/www/us/en/ark/products/series/202985/11th-generation-intel-core-i5-processors.html","LGA1200",11,null,[["i5-11400",2021,6],["i5-11400F",2021,6],["i5-11400T",2021,6],["i5-11500",2021,6],["i5-11500T",2021,6],["i5-11600",2021,6],["i5-11600K",2021,6],["i5-11600KF",2021,6],["i5-11600T",2021,6]]],
  ["https://www.intel.com/content/www/us/en/ark/products/series/195735/10th-generation-intel-core-i9-processors.html","LGA1200",10,null,[["i9-10850K",2020,10],["i9-10900",2020,10],["i9-10900F",2020,10],["i9-10900K",2020,10],["i9-10900KF",2020,10],["i9-10900T",2020,10]]],
  ["https://www.intel.com/content/www/us/en/ark/products/series/195734/10th-generation-intel-core-i7-processors.html","LGA1200",10,null,[["i7-10700",2020,8],["i7-10700F",2020,8],["i7-10700K",2020,8],["i7-10700KF",2020,8],["i7-10700T",2020,8]]],
  ["https://www.intel.com/content/www/us/en/ark/products/series/195732/10th-generation-intel-core-i5-processors.html","LGA1200",10,null,[["i5-10505",2021,6],["i5-10400",2020,6],["i5-10400F",2020,6],["i5-10400T",2020,6],["i5-10500",2020,6],["i5-10500T",2020,6],["i5-10600",2020,6],["i5-10600K",2020,6],["i5-10600KF",2020,6],["i5-10600T",2020,6]]],
  ["https://www.intel.com/content/www/us/en/ark/products/series/195733/10th-generation-intel-core-i3-processors.html","LGA1200",10,null,[["i3-10105",2021,4],["i3-10105F",2021,4],["i3-10105T",2021,4],["i3-10305",2021,4],["i3-10305T",2021,4],["i3-10325",2021,4],["i3-10100F",2020,4],["i3-10100",2020,4],["i3-10100T",2020,4],["i3-10300",2020,4],["i3-10300T",2020,4],["i3-10320",2020,4]]],
  ["https://www.intel.com/content/www/us/en/ark/products/series/186673/9th-generation-intel-core-i9-processors.html","LGA1151",9,"intel-300",[["i9-9900KS",2019,8],["i9-9900",2019,8],["i9-9900T",2019,8],["i9-9900KF",2019,8],["i9-9900K",2018,8]]],
  ["https://www.intel.com/content/www/us/en/ark/products/series/134907/9th-generation-intel-core-i7-processors.html","LGA1151",9,"intel-300",[["i7-9700",2019,8],["i7-9700F",2019,8],["i7-9700T",2019,8],["i7-9700KF",2019,8],["i7-9700K",2018,8]]],
  ["https://www.intel.com/content/www/us/en/ark/products/series/134902/9th-generation-intel-core-i5-processors.html","LGA1151",9,"intel-300",[["i5-9400T",2019,6],["i5-9500",2019,6],["i5-9500F",2019,6],["i5-9500T",2019,6],["i5-9600",2019,6],["i5-9600T",2019,6],["i5-9400",2019,6],["i5-9400F",2019,6],["i5-9600KF",2019,6],["i5-9600K",2018,6]]],
  ["https://www.intel.com/content/www/us/en/ark/products/series/134901/9th-generation-intel-core-i3-processors.html","LGA1151",9,"intel-300",[["i3-9100",2019,4],["i3-9100F",2019,4],["i3-9100T",2019,4],["i3-9300",2019,4],["i3-9300T",2019,4],["i3-9320",2019,4],["i3-9350K",2019,4],["i3-9350KF",2019,4]]],
  ["https://www.intel.com/content/www/us/en/ark/products/series/122593/8th-generation-intel-core-i7-processors.html","LGA1151",8,"intel-300",[["i7-8086K",2018,6],["i7-8700T",2018,6],["i7-8700",2017,6],["i7-8700K",2017,6]]],
  ["https://www.intel.com/content/www/us/en/ark/products/series/122597/8th-generation-intel-core-i5-processors.html","LGA1151",8,"intel-300",[["i5-8400T",2018,6],["i5-8500",2018,6],["i5-8500T",2018,6],["i5-8600",2018,6],["i5-8600T",2018,6],["i5-8400",2017,6],["i5-8600K",2017,6]]],
  ["https://www.intel.com/content/www/us/en/ark/products/series/122588/8th-generation-intel-core-i3-processors.html","LGA1151",8,"intel-300",[["i3-8100T",2018,4],["i3-8300",2018,4],["i3-8300T",2018,4],["i3-8100",2017,4],["i3-8350K",2017,4]]],
  ["https://www.intel.com/content/www/us/en/ark/products/series/95544/7th-generation-intel-core-i7-processors.html","LGA1151",7,"intel-100-200",[["i7-7700",2017,4],["i7-7700K",2017,4],["i7-7700T",2017,4]]],
  ["https://www.intel.com/content/www/us/en/ark/products/series/95543/7th-generation-intel-core-i5-processors.html","LGA1151",7,"intel-100-200",[["i5-7400",2017,4],["i5-7400T",2017,4],["i5-7500",2017,4],["i5-7500T",2017,4],["i5-7600",2017,4],["i5-7600K",2017,4],["i5-7600T",2017,4]]],
  ["https://www.intel.com/content/www/us/en/ark/products/series/95545/7th-generation-intel-core-i3-processors.html","LGA1151",7,"intel-100-200",[["i3-7100",2017,2],["i3-7100T",2017,2],["i3-7300",2017,2],["i3-7300T",2017,2],["i3-7320",2017,2],["i3-7350K",2017,2]]],
  ["https://www.intel.com/content/www/us/en/ark/products/series/241071/intel-core-ultra-processors-series-2.html","LGA1851",0,null,[["Ultra 5 250K Plus",2026,18],["Ultra 5 250KF Plus",2026,18],["Ultra 7 270K Plus",2026,24],["Ultra 5 225",2025,10],["Ultra 5 225F",2025,10],["Ultra 5 225T",2025,10],["Ultra 5 235",2025,14],["Ultra 5 235T",2025,14],["Ultra 5 245",2025,14],["Ultra 5 245T",2025,14],["Ultra 7 265",2025,20],["Ultra 7 265F",2025,20],["Ultra 7 265T",2025,20],["Ultra 9 285",2025,24],["Ultra 9 285T",2025,24],["Ultra 5 245K",2024,14],["Ultra 5 245KF",2024,14],["Ultra 7 265K",2024,20],["Ultra 7 265KF",2024,20],["Ultra 9 285K",2024,24]]],
  ["https://www.intel.com/content/www/us/en/ark/products/series/236143/intel-core-i9-processors-14th-gen.html","LGA1700",14,null,[["i9-14900KS",2024,24],["i9-14900",2024,24],["i9-14900F",2024,24],["i9-14900T",2024,24],["i9-14900K",2023,24],["i9-14900KF",2023,24]]],
  ["https://www.intel.com/content/www/us/en/ark/products/series/236170/intel-core-i7-processors-14th-gen.html","LGA1700",14,null,[["i7-14700",2024,20],["i7-14700F",2024,20],["i7-14700T",2024,20],["i7-14700K",2023,20],["i7-14700KF",2023,20]]],
  ["https://www.intel.com/content/www/us/en/ark/products/series/236175/intel-core-i5-processors-14th-gen.html","LGA1700",14,null,[["i5-14400",2024,10],["i5-14400F",2024,10],["i5-14400T",2024,10],["i5-14500",2024,14],["i5-14500T",2024,14],["i5-14600",2024,14],["i5-14600T",2024,14],["i5-14600K",2023,14],["i5-14600KF",2023,14]]],
  ["https://www.intel.com/content/www/us/en/ark/products/series/236176/intel-core-i3-processors-14th-gen.html","LGA1700",14,null,[["i3-14100",2024,4],["i3-14100F",2024,4],["i3-14100T",2024,4]]]
];
const amd = [
  [2017,"AM4","https://ir.amd.com/news-events/press-releases/detail/753/amd-ryzentm-7-desktop-processors-featuring-record-breaking-overclocking-performance-available-worldwide-today","7 1700:8,7 1700X:8,7 1800X:8"],
  [2017,"AM4","https://www.amd.com/en/newsroom/press-releases/2017-4-11-worldwide-release-of-amd-ryzen-5-desktop-processor.html","5 1400:4,5 1500X:4,5 1600:6,5 1600X:6"],
  [2017,"AM4","https://ir.amd.com/news-events/press-releases/detail/780/amd-completes-ryzen-mainstream-desktop-lineup-with-the-release-of-ryzen-3-processors","3 1200:4,3 1300X:4"],
  [2018,"AM4","https://ir.amd.com/news-events/press-releases/detail/814/first-amd-ryzen-desktop-apus-featuring-worlds-most-powerful-graphics-on-a-desktop-processor1-available-worldwide-today","3 2200G:4,5 2400G:4"],
  [2018,"AM4","https://ir.amd.com/news-events/press-releases/detail/823/2nd-generation-amd-ryzen-processors-ultimate-desktop-cpus-for-high-performance-computing-available-april-19-worldwide","5 2600:6,5 2600X:6,7 2700:8,7 2700X:8"],
  [2019,"AM4","https://ir.amd.com/news-events/press-releases/detail/899/amd-unleashes-ultimate-pc-gaming-platform-with-worldwide-availability-of-amd-radeon-rx-5700-series-graphics-cards-and-amd-ryzen-3000-series-desktop-processors","5 3600:6,5 3600X:6,7 3700X:8,7 3800X:8,9 3900X:12"],
  [2019,"AM4","https://www.amd.com/en/support/downloads/drivers.html/processors/ryzen/ryzen-3000-series/amd-ryzen-9-3950x.html","9 3950X:16"],
  [2019,"AM4","https://www.amd.com/es/support/downloads/drivers.html/processors/ryzen/ryzen-3000-series/amd-ryzen-3-3200g.html","3 3200G:4"],
  [2019,"AM4","https://www.amd.com/en/support/downloads/drivers.html/processors/ryzen/ryzen-3000-series/amd-ryzen-5-3400g.html","5 3400G:4"],
  [2020,"AM4","https://ir.amd.com/news-events/press-releases/detail/942/amd-expands-3rd-gen-amd-ryzen-desktop-processor-family-unleashing-powerful-zen-2-core-for-the-mainstream","3 3100:4,3 3300X:4"],
  [2020,"AM4","https://ir.amd.com/news-events/press-releases/detail/955/amd-offers-enthusiasts-more-choice-than-ever-before-with-new-ryzen-3000xt-processors","5 3600XT:6,7 3800XT:8,9 3900XT:12"],
  [2020,"AM4","https://www.amd.com/en/newsroom/press-releases/2020-7-21-amd-ryzen-4000-series-desktop-processors-with-amd-.html","3 4300G:4,5 4600G:6,7 4700G:8"],
  [2020,"AM4","https://ir.amd.com/news-events/press-releases/detail/972/amd-launches-amd-ryzen-5000-series-desktop-processors-the-fastest-gaming-cpus-in-the-world","5 5600X:6,7 5800X:8,9 5900X:12,9 5950X:16"],
  [2021,"AM4","https://www.amd.com/en/newsroom/press-releases/2021-5-31-amd-showcases-industry-leading-innovation-across-t.html","5 5600G:6,7 5700G:8"],
  [2022,"AM4","https://www.amd.com/en/newsroom/press-releases/2022-3-15-amd-launches-the-ultimate-gaming-processor-brings.html","3 4100:4,5 4500:6,5 5500:6,7 5700X:8,7 5800X3D:8"],
  [2022,"AM5","https://www.amd.com/en/newsroom/press-releases/2022-8-29-amd-launches-ryzen-7000-series-desktop-processors-.html","5 7600X:6,7 7700X:8,9 7900X:12,9 7950X:16"],
  [2023,"AM5","https://www.amd.com/en/newsroom/press-releases/2023-1-4-amd-extends-its-leadership-with-the-introduction-o.html","7 7700:8,7 7800X3D:8,9 7900:12,9 7900X3D:12,9 7950X3D:16"],
  [2023,"AM5","https://www.amd.com/en/products/processors/desktops/ryzen/7000-series/amd-ryzen-5-7500F.html","5 7500F:6"],
  [2024,"AM4","https://www.amd.com/en/newsroom/press-releases/2024-1-8-amd-reveals-next-gen-desktop-processors-for-extrem.html","5 5500GT:6,5 5600GT:6,7 5700:8,7 5700X3D:8"],
  [2024,"AM4","https://www.amd.com/es/products/processors/desktops/ryzen/5000-series/amd-ryzen-9-5900xt.html","9 5900XT:16"],
  [2024,"AM4","https://www.amd.com/es/products/processors/desktops/ryzen/5000-series/amd-ryzen-7-5800xt.html","7 5800XT:8"],
  [2024,"AM5","https://www.amd.com/en/newsroom/press-releases/2024-1-8-amd-reveals-next-gen-desktop-processors-for-extrem.html","3 8300G:4,5 8500G:6,5 8600G:6,7 8700G:8"],
  [2024,"AM5","https://www.amd.com/en/products/processors/desktops/ryzen/8000-series/amd-ryzen-5-8400f.html","5 8400F:6"],
  [2024,"AM5","https://www.amd.com/en/products/processors/desktops/ryzen/8000-series/amd-ryzen-7-8700f.html","7 8700F:8"],
  [2024,"AM5","https://www.amd.com/en/newsroom/press-releases/2024-6-2-amd-unveils-next-gen-zen-5-ryzen-processors-to-p.html","5 9600X:6,9 9900X:12,9 9950X:16"],
  [2024,"AM5","https://www.amd.com/en/products/processors/desktops/ryzen/9000-series/amd-ryzen-7-9800X3d.html","7 9800X3D:8"],
  [2025,"AM5","https://www.amd.com/en/products/processors/desktops/ryzen/7000-series/amd-ryzen-5-7400f.html","5 7400F:6"],
  [2025,"AM5","https://www.amd.com/en/products/processors/desktops/ryzen/9000-series/amd-ryzen-5-9600.html","5 9600:6"],
  [2025,"AM5","https://www.amd.com/en/products/processors/desktops/ryzen/9000-series/amd-ryzen-5-9500F.html","5 9500F:6"],
  [2025,"AM5","https://www.amd.com/en/products/processors/desktops/ryzen/9000-series/amd-ryzen-7-9700f.html","7 9700F:8"],
  [2025,"AM5","https://www.amd.com/en/products/processors/desktops/ryzen/9000-series/amd-ryzen-9-9900x3d.html","9 9900X3D:12"],
  [2025,"AM5","https://www.amd.com/en/products/processors/desktops/ryzen/9000-series/amd-ryzen-9-9950x3d.html","9 9950X3D:16"],
  [2026,"AM5","https://www.amd.com/es/products/processors/desktops/ryzen/9000-series/amd-ryzen-7-9850x3d.html","7 9850X3D:8"],
  [2026,"AM5","https://www.amd.com/es/products/processors/desktops/ryzen/9000-series/amd-ryzen-9-9950x3d2-dual-edition.html","9 9950X3D2 Dual Edition:16"]
];
const slug=value=>value.toLowerCase().replace(/ +/g,'-');
export default [
  ...intel.flatMap(([source,socket,generation,platform,rows])=>rows.map(([name,year,cores])=>{
    const model='Core '+name;
    const reference=generation?name:name.split(' ').slice(2).join(' ');
    return {
      id:'intel-'+slug(model),type:'cpu',brand:'Intel',model,reference,source,year,
      spec:{socket,...(generation?{generation}:{}),...(platform?{platform}:{})},
      summary:cores+' n\u00facleos \u00b7 '+socket+' \u00b7 '+(generation?generation+'.\u00aa generaci\u00f3n Core':'Core Ultra serie 200S')
    };
  })),
  ...amd.flatMap(([year,socket,source,rows])=>rows.split(',').map(row=>{
    const [name,cores]=row.split(':');
    const model='Ryzen '+name;
    const reference=name.slice(2)==='1600'?'YD1600BBAEBOX':name.slice(2);
    return {
      id:'ryzen-'+slug(name.slice(2)),type:'cpu',brand:'AMD',model,reference,source,year,
      spec:{socket},summary:cores+' n\u00facleos \u00b7 '+socket
    };
  }))
];
