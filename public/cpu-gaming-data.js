// Pruebas de procesadores (datos, sin funciones de la app): las usan el comparador
// de CPU y la calculadora de cuello de botella.
export const cpuSource='https://www.techspot.com/review/3021-ryzen-5800x3d-cpu-gpu-scaling/';
export const processors=['ryzen-9800x3d','ryzen-7600x','ryzen-5800x3d','ryzen-5600'];
export const graphics=['RTX 5090','RTX 5080','RX 9070','RX 9060 XT 16 GB'];
export const resolutions=['1080p','1440p','4K'];

// TechSpot, 7 de agosto de 2025. Cada calidad tiene tres resoluciones en el
// orden anterior. Dentro de cada fila se agrupan por GPU las cuatro CPU.
// Cada pareja es [FPS medios, 1% low]. No se interpolan resultados.
export const cpuGames=[
  {name:'Rainbow Six Siege X',quality:["Medio · escala 100 %","Ultra+"],rows:[
    [[575,524],[446,392],[388,348],[337,294],[551,437],[452,396],[397,357],[331,291],[498,411],[498,411],[484,409],[446,383],[337,276],[334,272],[335,275],[333,272]],
    [[556,469],[418,380],[387,347],[340,289],[414,331],[403,325],[387,330],[326,267],[356,297],[356,297],[356,297],[351,294],[217,186],[215,184],[216,185],[214,183]],
    [[371,308],[370,308],[370,308],[339,283],[225,188],[225,184],[224,188],[224,188],[183,158],[183,158],[183,158],[183,158],[105,93],[104,93],[105,93],[104,92]],
    [[524,410],[414,302],[382,292],[307,229],[373,271],[360,262],[348,257],[282,198],[301,223],[300,223],[301,223],[299,222],[200,150],[197,149],[198,150],[196,149]],
    [[410,313],[392,288],[378,283],[297,200],[259,196],[258,194],[258,194],[257,192],[198,146],[195,145],[196,146],[196,146],[125,94],[125,93],[125,94],[122,92]],
    [[238,185],[238,185],[238,185],[237,184],[133,103],[132,100],[132,101],[131,100],[96,73],[95,72],[96,73],[96,73],[59,45],[59,44],[59,45],[58,44]]
  ]},
  {name:'Kingdom Come: Deliverance II',quality:["Medio","Ultra"],rows:[
    [[339,261],[247,205],[269,211],[194,158],[286,243],[257,199],[268,206],[202,158],[212,192],[212,191],[212,191],[209,154],[137,125],[136,125],[136,125],[136,125]],
    [[307,236],[247,204],[263,209],[194,158],[212,192],[209,164],[211,173],[199,159],[153,138],[153,138],[153,138],[153,138],[91,80],[91,80],[91,80],[91,80]],
    [[198,163],[195,154],[190,161],[187,152],[114,103],[114,103],[114,103],[114,103],[83,72],[83,72],[83,72],[83,72],[48,40],[48,40],[48,40],[48,40]],
    [[225,180],[195,159],[207,152],[148,120],[168,143],[167,131],[166,135],[147,119],[123,107],[122,107],[122,107],[122,107],[80,70],[80,70],[80,70],[80,70]],
    [[192,158],[188,154],[187,147],[147,118],[130,113],[128,112],[128,112],[126,95],[92,83],[92,82],[92,82],[92,82],[59,50],[59,50],[59,50],[59,50]],
    [[122,111],[121,109],[121,109],[120,97],[75,65],[75,65],[75,65],[74,64],[54,44],[54,44],[54,44],[54,44],[32,27],[32,27],[32,27],[32,27]]
  ]},
  {name:'Marvel Rivals',quality:["Medio","Ultra"],rows:[
    [[242,179],[175,136],[163,117],[120,90],[183,144],[170,133],[168,129],[118,84],[169,127],[166,124],[166,124],[123,91],[118,93],[118,93],[118,93],[115,77]],
    [[200,144],[170,119],[162,109],[112,85],[149,111],[149,110],[149,110],[111,78],[123,96],[123,96],[123,96],[116,85],[79,62],[79,62],[79,62],[77,61]],
    [[132,109],[131,107],[130,103],[112,84],[89,74],[89,74],[89,74],[89,72],[65,51],[65,51],[65,51],[65,51],[39,31],[39,31],[39,31],[39,31]],
    [[157,121],[130,96],[120,82],[91,72],[120,91],[118,89],[117,86],[91,72],[106,81],[106,80],[106,80],[97,78],[72,55],[72,55],[72,55],[72,51]],
    [[132,104],[126,92],[119,79],[89,68],[94,73],[94,72],[94,72],[87,67],[78,59],[78,59],[78,59],[78,59],[50,37],[50,37],[50,37],[50,37]],
    [[90,71],[89,70],[90,71],[84,67],[59,48],[59,48],[59,48],[58,47],[44,34],[44,34],[44,34],[44,34],[27,21],[27,21],[27,21],[27,21]]
  ]},
  {name:'Warhammer 40,000: Space Marine 2',quality:["Medio · TAA nativo","Ultra · TAA nativo · texturas 4K"],rows:[
    [[130,103],[92,78],[90,77],[73,63],[130,103],[91,77],[88,75],[72,61],[125,100],[94,81],[89,76],[77,64],[111,91],[91,80],[87,74],[77,64]],
    [[128,102],[90,79],[89,77],[70,57],[127,101],[90,77],[88,75],[70,57],[122,96],[93,80],[83,73],[76,64],[82,70],[82,70],[82,70],[75,64]],
    [[127,100],[89,76],[87,74],[66,55],[104,91],[89,76],[87,73],[66,55],[76,65],[76,64],[76,64],[76,64],[47,38],[47,38],[47,38],[47,38]],
    [[127,101],[90,77],[88,75],[72,61],[125,98],[90,76],[86,74],[71,60],[124,97],[93,80],[87,75],[76,66],[92,80],[90,79],[83,72],[76,66]],
    [[123,99],[90,76],[88,74],[71,60],[122,90],[90,76],[82,70],[71,60],[104,89],[92,81],[87,74],[71,61],[70,60],[70,60],[70,60],[70,60]],
    [[119,94],[89,75],[88,73],[66,54],[84,72],[82,70],[80,69],[66,54],[62,50],[62,50],[62,50],[62,50],[38,31],[38,31],[38,31],[38,31]]
  ]},
];

const amdTest={
  processors,graphics,resolutions,source:cpuSource,base:1,selected:0,
  label:'AMD · AM4 y AM5',credit:'TechSpot · 7 de agosto de 2025',
  setup:'Windows 11 24H2. AM4 con MSI X570S y 32 GB DDR4-3600 CL14. AM5 con Gigabyte X670E y 32 GB DDR5-6000 CL30.',
  doc:{campaign:'TechSpot · escalado CPU×GPU (Ryzen 5800X3D) · 7 de agosto de 2025',
    platforms:'AM5 (9800X3D, 7600X): Gigabyte X670E Aorus Master BIOS F37, 32 GB G.Skill Trident Z5 RGB DDR5-6000 CL30-38-38-96. AM4 (5800X3D, 5600): MSI MPG X570S Carbon MAX WiFi BIOS 7D52v1B1, 32 GB G.Skill Ripjaws V DDR4-3600 CL14-15-15-35',
    gpuVariants:'RTX 5090, RTX 5080, RX 9070 y RX 9060 XT 16 GB; variante de ensamblador no publicada',
    drivers:'GeForce Game Ready 580.88 WHQL · Radeon Adrenalin 25.6.3',os:'Windows 11 24H2',
    metric:'FPS medios y 1% low',passes:'3 pasadas por prueba'}
};
const intelTest={
  processors:['ryzen-9800x3d','ryzen-9700x','intel-core-ultra-7-265k','ryzen-7600x'],
  graphics,resolutions,source:'https://www.techspot.com/review/3026-core-ultra-7-vs-ryzen-5-cpu-gpu-scaling/',base:2,selected:0,
  label:'Intel Core Ultra y AMD Ryzen',credit:'TechSpot · 21 de agosto de 2025',
  setup:'Core Ultra 7 265K frente a tres Ryzen AM5. La fecha y los resultados de esta prueba se mantienen separados de la comparativa exclusiva de AMD.',
  doc:{campaign:'TechSpot · Core Ultra 7 frente a Ryzen 5 (escalado CPU×GPU) · 21 de agosto de 2025',
    metric:'FPS medios y 1% low; cada punto es la media de 3 pasadas',passes:'3 pasadas por prueba',
    notes:'El artículo no contiene tabla de equipo: placa, RAM, driver y sistema operativo no están publicados en esta campaña y no se toman de la anterior'}
};
const intelRows=[
  [
    [[575,524],[500,434],[405,353],[446,392],[551,437],[457,404],[404,403],[452,396],[498,411],[498,411],[463,396],[498,411],[337,276],[336,275],[336,275],[334,272]],
    [[556,469],[469,403],[394,341],[418,380],[414,331],[413,331],[379,313],[403,325],[356,297],[356,297],[354,295],[356,297],[217,186],[216,184],[215,184],[215,184]],
    [[371,308],[371,308],[368,307],[370,308],[225,188],[225,187],[222,183],[225,184],[183,158],[183,158],[183,158],[183,158],[105,93],[104,93],[104,93],[104,93]],
    [[524,410],[453,329],[396,331],[414,302],[373,271],[368,268],[350,265],[360,262],[301,223],[301,223],[297,222],[300,223],[200,150],[199,150],[197,147],[197,149]],
    [[410,313],[396,309],[381,307],[392,288],[259,196],[259,196],[255,192],[258,194],[198,146],[197,146],[196,146],[195,145],[125,94],[125,94],[125,93],[125,93]],
    [[238,185],[238,185],[238,185],[238,185],[133,103],[132,101],[132,100],[132,100],[96,73],[96,73],[96,73],[95,72],[59,45],[59,45],[59,44],[59,44]]
  ],
  [
    [[339,261],[275,226],[261,218],[259,205],[286,243],[276,221],[255,196],[257,199],[212,192],[212,192],[212,192],[212,191],[137,125],[137,125],[136,125],[136,125]],
    [[307,236],[274,224],[244,202],[247,204],[212,192],[210,180],[202,157],[209,164],[153,138],[153,138],[153,138],[153,138],[91,80],[91,80],[91,80],[91,80]],
    [[198,163],[196,158],[191,153],[195,154],[114,103],[114,103],[112,100],[114,103],[83,72],[83,72],[83,72],[83,72],[48,40],[48,40],[48,40],[48,40]],
    [[225,180],[212,177],[204,168],[195,159],[168,143],[168,140],[165,128],[167,131],[123,107],[123,107],[122,107],[122,107],[80,70],[80,70],[80,70],[80,70]],
    [[192,158],[189,156],[176,137],[188,154],[130,113],[130,113],[124,109],[128,112],[92,83],[92,82],[92,82],[92,82],[59,50],[59,50],[59,50],[59,50]],
    [[122,111],[121,110],[116,102],[121,109],[75,65],[75,65],[73,64],[75,65],[54,44],[54,44],[54,44],[54,44],[32,27],[32,27],[32,27],[32,27]]
  ],
  [
    [[242,179],[189,147],[180,133],[175,136],[183,144],[180,139],[179,131],[170,133],[169,127],[168,126],[168,126],[166,124],[118,93],[118,93],[118,93],[118,93]],
    [[200,144],[185,127],[176,127],[170,119],[149,111],[149,111],[148,107],[149,110],[123,96],[123,96],[123,96],[123,96],[79,62],[79,62],[79,62],[79,62]],
    [[132,109],[131,108],[131,107],[131,107],[89,74],[89,74],[89,74],[89,74],[65,51],[65,51],[65,51],[65,51],[39,31],[39,31],[39,31],[39,31]],
    [[157,121],[144,108],[135,104],[130,96],[120,91],[120,90],[118,90],[118,89],[106,81],[106,81],[106,81],[106,80],[72,55],[72,55],[72,55],[72,55]],
    [[132,104],[129,98],[129,99],[126,92],[94,73],[94,73],[94,73],[94,72],[78,59],[78,59],[78,59],[78,59],[50,37],[50,37],[50,37],[50,37]],
    [[90,71],[90,70],[89,70],[89,70],[59,48],[59,48],[59,48],[59,48],[44,34],[44,34],[44,34],[44,34],[27,21],[27,21],[27,21],[27,21]]
  ],
  [
    [[130,103],[111,91],[105,85],[92,78],[130,103],[111,90],[101,83],[91,77],[125,100],[119,97],[108,90],[94,81],[111,91],[109,89],[104,84],[91,80]],
    [[128,102],[111,90],[102,82],[90,79],[127,101],[111,90],[100,78],[90,77],[122,96],[119,92],[107,89],[93,80],[82,70],[82,70],[82,70],[82,70]],
    [[127,100],[109,87],[102,80],[89,76],[104,91],[102,89],[98,77],[89,76],[76,65],[76,65],[76,65],[76,64],[47,38],[47,38],[47,38],[47,38]],
    [[127,101],[110,88],[104,82],[90,77],[125,98],[110,87],[101,82],[90,76],[124,97],[112,91],[106,86],[93,80],[92,80],[92,80],[92,80],[90,79]],
    [[123,99],[109,88],[101,81],[90,76],[122,90],[109,88],[101,81],[90,76],[104,89],[103,87],[103,84],[92,81],[70,60],[70,60],[70,60],[70,60]],
    [[119,94],[101,81],[99,75],[89,75],[84,72],[84,72],[83,72],[82,70],[62,50],[62,50],[61,50],[62,50],[38,31],[38,31],[38,31],[38,31]]
  ],
];

// Cada prueba conserva sus propios ejes. Una resolución ausente nunca se estima.
export const cpuCatalog=cpuGames.map((game,i)=>({name:game.name,tests:[
  {...amdTest,quality:game.quality,rows:game.rows},
  {...intelTest,quality:game.quality,rows:intelRows[i]}
]}));
cpuCatalog.push(
  {name:'Fortnite',tests:[{
    label:'Intel y AMD',credit:'TechSpot · 5 de diciembre de 2024',source:'https://www.techspot.com/review/2931-amd-ryzen-9800x3d-vs-intel-core-14900k/',
    setup:'DirectX 12 y TAA. Core i9 con perfil Extreme y DDR5-7200. Ryzen de serie con DDR5-6000.',doc:{campaign:'TechSpot · Ryzen 7 9800X3D frente a Core i9-14900K · 5 de diciembre de 2024',platforms:'Core i9-14900K con perfil Extreme y DDR5-7200; Ryzen 7 9800X3D de serie con DDR5-6000 (placa, capacidad y latencias no publicadas)',gpuVariants:'RTX 4090; variante no publicada',metric:'FPS medios y 1% low'},
    quality:['Medio · DX12 · TAA'],resolutions:['1080p'],graphics:['RTX 4090'],
    processors:['ryzen-9800x3d','intel-core-i9-14900k'],base:1,selected:0,rows:[[[480,311],[376,242]]]
  }]},
  {name:'Counter-Strike 2',tests:[{
    label:'Intel y AMD',credit:'TechSpot · 6 de noviembre de 2024',source:'https://www.techspot.com/review/2915-amd-ryzen-7-9800x3d/',
    setup:'AM5 con DDR5-6000, AM4 con DDR4-3600, LGA1700 con DDR5-7200 y LGA1851 con DDR5-8200. Windows 11 24H2 en AMD y 23H2 en Intel.',doc:{campaign:'TechSpot · review Ryzen 7 9800X3D · 6 de noviembre de 2024',platforms:'Ryzen 9000/7000: Gigabyte X670E Aorus Master BIOS F33d, 32 GB DDR5-6000 CL30-38-38-96, Windows 11 24H2. Ryzen 5000: MSI MPG X570S Carbon MAX WiFi, 32 GB DDR4-3600 CL14-15-15-35. Core Ultra 200S: Asus ROG Maximus Z890 Hero BIOS 0805, 32 GB DDR5-8200 CL40-52-52-131, Windows 11 23H2. Intel 12.ª-14.ª gen: MSI MPG Z790 Carbon WiFi, 32 GB DDR5-7200 CL34-45-45-115, Windows 11 23H2',gpuVariants:'Asus ROG Strix RTX 4090 OC Edition',drivers:'GeForce Game Ready 565.90 WHQL',metric:'FPS medios y 1% low'},
    quality:['Medio'],resolutions:['1080p'],graphics:['RTX 4090'],base:6,selected:0,
    processors:['ryzen-9800x3d','ryzen-7800x3d','ryzen-7950x3d','ryzen-9700x','ryzen-9950x','ryzen-9600x','intel-core-i9-14900k','intel-core-ultra-9-285k','ryzen-7700x','ryzen-7950x','ryzen-7600x','ryzen-5800x3d','intel-core-i9-12900k'],
    rows:[[[668,362],[592,318],[577,298],[526,266],[523,264],[521,260],[517,279],[514,262],[514,258],[498,259],[498,251],[495,279],[428,238]]]
  }]},
  {name:'Valorant',tests:[{
    label:'Intel y AMD',credit:'Chimolog · 12 de diciembre de 2025',source:'https://chimolog.co/bto-valorant-specs/',
    setup:'The Range en dificultad alta con bots. La carga difiere de una partida real. 32 GB de memoria con velocidad según la plataforma.',doc:{campaign:'Chimolog · especificaciones para Valorant · 12 de diciembre de 2025',scene:'The Range en dificultad alta con bots; la carga difiere de una partida real',platforms:'Ryzen 7000-9000: ASUS TUF B850-PLUS WIFI, 32 GB DDR5 a 5200/5600 según CPU. Ryzen 5000: ASUS X570-E GAMING, 32 GB DDR4-3200. Intel 12.ª-14.ª gen: ASUS TUF Z790 PRO WiFi, 32 GB DDR5 a 4800/5600 según CPU. Core Ultra: ASUS TUF Z890-PLUS WIFI, 32 GB DDR5-5600',drivers:'GeForce Game Ready 581.94 Beta · Adrenalin 25.11.1 WHQL · Intel Arc 32.0.101.8331 WHQL',os:'Windows 11 Pro 25H2',gpuVariants:'RTX 5090 (confirmada expresamente en la sección de comparativa de 18 CPU; ensamblador no publicado)',metric:'FPS medios y 1% low'},
    quality:['Máxima · The Range'],resolutions,graphics:['RTX 5090'],base:9,selected:1,
    processors:["ryzen-9950x3d","ryzen-9800x3d","ryzen-9700x","ryzen-9600x","ryzen-7800x3d","ryzen-7700","ryzen-7500f","ryzen-5700x","ryzen-4500","intel-core-ultra-7-265k","intel-core-ultra-5-225","intel-core-ultra-3-205","intel-core-i7-14700","intel-core-i5-14400","ryzen-3600","intel-core-i5-12400","intel-core-i7-10700k","intel-core-i5-11400"],
    rows:[
      [[638.7,433],[629.1,423.5],[510.6,309.4],[500.1,316.9],[543.1,374.5],[432.2,279.4],[393.1,258.9],[344.1,217.9],[168.1,116.6],[352.1,224.3],[300.2,206.7],[290.6,196.1],[325.5,202.2],[265.2,180.2],[210.6,148.9],[250.1,173],[235.7,165.2],[197.3,133.5]],
      [[626.8,420.8],[634.2,422.4],[509.8,319],[499.5,315.4],[544.7,388.9],[429.8,275.2],[392.4,261.1],[342.2,216.8],[166.4,112],[339.6,214.2],[291.3,200.4],[290.3,194.8],[329.4,208.5],[266.5,179.4],[208.5,144.4],[257.8,174.5],[242.4,168.5],[199.6,140]],
      [[624.5,420],[627.2,419.5],[487,294.2],[489.6,311.6],[525.1,357.4],[430.2,273.6],[392.7,263],[345.3,214.5],[170.1,122.3],[338.4,211.9],[289.3,195.4],[277,183.1],[327.1,201.7],[234.8,146.5],[202.1,137.4],[254.8,177.2],[242.9,166.6],[200.4,137.6]]
    ]
  }]},
  {name:'Call of Duty: Warzone (2021)',tests:[{
    label:'Intel y AMD',credit:'TechSpot · 7 de julio de 2021',source:'https://www.techspot.com/review/2287-ryzen-5800x-vs-core-11700k-vs-ryzen-2700x/',
    setup:'Versión original de Warzone con 32 GB DDR4-3200 CL14. Esta prueba histórica no predice el rendimiento de las versiones actuales.',doc:{campaign:'TechSpot · Ryzen 5800X frente a Core 11700K y Ryzen 2700X · 7 de julio de 2021',platforms:'AM4: MSI X570 Unify, 32 GB DDR4-3200 CL14 dual-rank. LGA1200: Gigabyte Z590 Aorus Master, 32 GB DDR4-3200 CL14 dual-rank',gpuVariants:'RX 6900 XT; variante no publicada',metric:'FPS medios y 1% low',notes:'Prueba histórica de la versión original de Warzone; no predice el rendimiento actual'},
    quality:['Máxima · SMAA T2X'],resolutions,graphics:['RX 6900 XT'],base:1,selected:0,
    processors:['ryzen-5800x','intel-core-i7-11700k','intel-core-i7-10700k'],
    rows:[[[241,195],[233,186],[227,184]],[[194,154],[188,151],[183,150]],[[114,98],[112,97],[110,95]]]
  }]},
  {name:'Anno 117: Pax Romana',tests:[{
    label:'Techo de CPU · 720p',credit:'ComputerBase · 13 de noviembre de 2025',source:'https://www.computerbase.de/artikel/gaming/anno-117-cpu-benchmarks.95017/',
    setup:'720p con DLSS Ultra Performance para aislar el techo de CPU: no es comparable con perfiles 1080p/1440p/4K. El gráfico de ComputerBase identifica la segunda cifra como FPS del percentil 1; no equivale necesariamente al 1% low de TechSpot.',
    lowLabel:'Percentil 1 (FPS)',
    doc:{campaign:'ComputerBase · CPU-Benchmarks in Anno 117: Pax Romana · 13 de noviembre de 2025',
      scene:'Partida guardada de más de 40 horas (~42.000 habitantes), cámara máximamente alejada, velocidad de juego nivel 3',
      platforms:'18 CPU de serie; RAM según especificación AMD/Intel sin detalle por CPU; BIOS actualizadas; HVCI activado (placa y RAM concretas no publicadas)',
      gpuVariants:'Nvidia GeForce RTX 5090 Founders Edition',drivers:'GeForce 581.80',
      settings:'720p · DLSS Ultra Performance · preset Ultrahigh (detalles máximos) · ray tracing desactivado manualmente',
      metric:'FPS medios y FPS del percentil 1 (rótulo del gráfico; cálculo no detallado en el artículo)'},
    quality:['Ultrahigh · sin RT · DLSS Ultra Performance'],resolutions:['720p · techo CPU'],graphics:['RTX 5090'],base:0,selected:1,
    processors:["ryzen-9800x3d","ryzen-9950x3d","ryzen-7800x3d","intel-core-i9-14900k","ryzen-9700x","intel-core-i5-14600k","intel-core-i5-13600k","ryzen-9600x","intel-core-ultra-9-285k","intel-core-ultra-7-265k","intel-core-i5-12600k","intel-core-ultra-5-245k","ryzen-7600x","ryzen-5800x3d","intel-core-ultra-5-225f","ryzen-7500f","ryzen-5800x","ryzen-3600"],
    rows:[[[110.2,79.9],[108.8,79.1],[103.7,77.6],[86.6,70.1],[82.1,65.9],[81.9,63.9],[80.2,63.5],[78.8,62.8],[77.8,64.6],[76.5,63.2],[75.7,60.4],[74.9,60.6],[73.8,59.6],[73.4,52.9],[72.6,59.1],[71.2,57.6],[59.6,46.7],[47.3,37.2]]]
  }]}
);

// TechSpot, 13 de abril de 2026: los nueve Ryzen 5/7 X3D en 14 juegos a 1080p
// con RTX 5090, dos presets por juego. El artículo no publica tabla de sistema:
// placas, RAM, drivers y SO constan como no documentados en esta campaña; la
// tabla de la review hermana 3109 (5500X3D, mismos juegos) se cita etiquetada
// como referencia, no como equipo de la 3111. Orden: 9850X3D, 9800X3D,
// 7800X3D, 7600X3D, 7500X3D, 5800X3D, 5700X3D, 5600X3D y 5500X3D. La media
// geométrica calculada de estas filas reproduce el gráfico resumen publicado.
const x3dTest={
  label:'Ryzen X3D · AM4 y AM5',credit:'TechSpot · 13 de abril de 2026',
  source:'https://www.techspot.com/review/3111-every-ryzen-x3d-cpu/',
  setup:'1080p con RTX 5090 y dos presets por juego. El artículo no publica placas, RAM, drivers ni SO; la review hermana 3109 documenta X670E Aorus Master BIOS F41 con DDR5-6000 CL30 para AM5 y X570S Carbon MAX WiFi BIOS 7D52v1D1 con DDR4-3600 CL14 para AM4, con RTX 5090 Astral OC y driver 595.79 WHQL.',
  doc:{campaign:'TechSpot · We Tested Every Ryzen 5 and 7 X3D CPU · 13 de abril de 2026',
    platforms:'No publicadas en el artículo 3111. Referencia etiquetada de la review hermana 3109 (5500X3D, mismos 14 juegos): Ryzen 9000/7000 en Gigabyte X670E Aorus Master BIOS F41, 32 GB DDR5-6000 CL30-38-38-96; Ryzen 5000 en MSI MPG X570S Carbon MAX WiFi BIOS 7D52v1D1, 32 GB DDR4-3600 CL14-15-15-35',
    gpuVariants:'RTX 5090; variante no publicada en 3111 (3109: Asus ROG Astral RTX 5090 OC Edition)',
    drivers:'No publicado en 3111 (3109: GeForce Game Ready 595.79 WHQL)',
    metric:'FPS medios y 1% low a 1080p, dos presets por juego; definición del 1% low y pasadas no publicadas'},
  resolutions:['1080p'],graphics:['RTX 5090'],base:5,selected:1,
  processors:['ryzen-9850x3d','ryzen-9800x3d','ryzen-7800x3d','amd-ryzen-5-7600x3d','amd-ryzen-5-7500x3d','ryzen-5800x3d','ryzen-5700x3d','amd-ryzen-5-5600x3d','amd-ryzen-5-5500x3d']
};
for(const entry of [
  {name:"Arc Raiders",scene:"Gameplay, zona no nombrada",quality:["Medio", "Epic · TAAU · RT estático"],rows:[[[313, 210], [305, 196], [257, 159], [217, 128], [201, 130], [203, 131], [192, 125], [185, 121], [171, 120]], [[266, 165], [262, 161], [242, 151], [203, 118], [183, 110], [196, 119], [185, 111], [174, 107], [154, 98]]]},
  {name:"Assetto Corsa Competizione",scene:"Gameplay, circuito no nombrado",quality:["Medio", "Epic"],rows:[[[353, 288], [331, 265], [292, 233], [270, 216], [260, 208], [226, 182], [214, 172], [223, 176], [205, 163]], [[289, 235], [269, 216], [228, 187], [212, 177], [204, 171], [179, 149], [170, 141], [174, 144], [159, 129]]]},
  {name:"Baldur's Gate 3",scene:"Gameplay DX11, zona no nombrada",quality:["Medio", "Ultra"],rows:[[[270, 164], [262, 159], [218, 141], [178, 121], [172, 117], [175, 105], [165, 100], [152, 94], [137, 84]], [[228, 155], [226, 153], [184, 131], [162, 115], [156, 111], [146, 97], [140, 92], [142, 86], [134, 78]]]},
  {name:"Battlefield 6",scene:"Gameplay, zona no nombrada",quality:["Medio", "Overkill"],rows:[[[219, 155], [214, 151], [200, 122], [184, 104], [165, 106], [163, 105], [154, 99], [147, 92], [145, 91]], [[221, 141], [212, 137], [198, 120], [181, 103], [161, 103], [158, 102], [151, 98], [147, 92], [144, 91]]]},
  {name:"Borderlands 4",scene:"Gameplay, zona no nombrada",quality:["Medio", "Badass"],rows:[[[170, 139], [167, 137], [160, 125], [158, 122], [154, 114], [146, 111], [142, 105], [145, 107], [137, 101]], [[105, 85], [104, 82], [102, 82], [102, 82], [100, 77], [98, 73], [98, 73], [98, 73], [96, 71]]]},
  {name:"Counter-Strike 2",scene:"Repetición profesional (Pro Replay)",quality:["Medio", "Muy alta"],rows:[[[583, 338], [551, 321], [501, 291], [470, 273], [450, 264], [388, 226], [371, 219], [368, 218], [362, 211]], [[467, 321], [455, 313], [432, 276], [436, 252], [420, 244], [387, 223], [368, 212], [352, 206], [348, 201]]]},
  {name:"Cyberpunk 2077: Phantom Liberty",scene:"Gameplay, zona no nombrada",quality:["Medio", "Ray Tracing Ultra"],rows:[[[253, 172], [242, 164], [219, 156], [199, 147], [192, 141], [179, 133], [170, 126], [148, 112], [144, 102]], [[134, 103], [133, 103], [129, 99], [128, 96], [123, 92], [118, 95], [112, 90], [97, 73], [96, 70]]]},
  {name:"Horizon Zero Dawn Remastered",scene:"Benchmark integrado",quality:["Medio", "Muy alta"],rows:[[[279, 186], [273, 180], [241, 161], [215, 139], [209, 134], [195, 128], [185, 121], [177, 113], [166, 105]], [[245, 152], [233, 142], [210, 133], [182, 108], [175, 104], [167, 110], [161, 105], [145, 86], [134, 78]]]},
  {name:"Mafia: The Old Country",scene:"Gameplay, zona no nombrada",quality:["Medio", "Epic"],rows:[[[146, 103], [144, 100], [140, 97], [131, 92], [127, 89], [108, 77], [102, 73], [99, 68], [93, 62]], [[104, 81], [104, 81], [101, 78], [102, 78], [101, 76], [92, 62], [88, 59], [85, 58], [79, 55]]]},
  {name:"Marvel Rivals",scene:"Benchmark integrado",quality:["Medio", "Ultra"],rows:[[[265, 210], [249, 197], [239, 173], [204, 155], [197, 149], [178, 131], [168, 127], [159, 125], [147, 117]], [[160, 127], [160, 126], [155, 118], [148, 115], [143, 111], [130, 97], [123, 93], [120, 91], [106, 84]]]},
  {name:"Rainbow Six Siege X",scene:"Benchmark integrado",quality:["Medio", "Ultra+"],rows:[[[646, 574], [617, 546], [548, 484], [521, 446], [501, 431], [401, 347], [393, 341], [390, 338], [361, 310]], [[545, 426], [540, 424], [500, 392], [495, 366], [476, 353], [383, 317], [370, 301], [367, 284], [331, 250]]]},
  {name:"Spider-Man 2",scene:"Gameplay, zona no nombrada",quality:["Medio", "Ultimate Ray Tracing"],rows:[[[249, 216], [245, 214], [229, 182], [222, 166], [215, 161], [183, 138], [175, 132], [174, 132], [156, 119]], [[119, 95], [104, 86], [94, 79], [87, 72], [84, 69], [72, 57], [70, 56], [70, 56], [66, 55]]]},
  {name:"The Last of Us Part II Remastered",scene:"Gameplay, zona no nombrada",quality:["Medio", "Muy alta"],rows:[[[209, 186], [198, 174], [181, 161], [181, 152], [177, 146], [172, 147], [165, 135], [159, 127], [151, 117]], [[204, 180], [192, 165], [174, 151], [173, 147], [171, 141], [162, 139], [160, 131], [157, 127], [148, 115]]]},
  {name:"Warhammer 40,000: Space Marine 2",scene:"Gameplay, batalla de horda según el texto",quality:["Medio", "Ultra"],rows:[[[152, 134], [145, 124], [133, 113], [116, 99], [112, 96], [106, 93], [101, 88], [95, 84], [89, 77]], [[148, 125], [137, 114], [128, 110], [114, 94], [110, 91], [101, 89], [96, 85], [94, 80], [87, 72]]]}
]){
  const test={...x3dTest,quality:entry.quality,rows:entry.rows,
    doc:{...x3dTest.doc,scene:entry.scene}};
  const game=cpuCatalog.find(g=>g.name===entry.name);
  if(game)game.tests.push(test);else cpuCatalog.push({name:entry.name,tests:[test]});
}

// TechSpot, enero de 2026: CPU económicas y AM4 (7500F, 5800XT, 5700X, 5600X,
// Core Ultra 5 225F, 12400F con DDR5 y con DDR4, 5500) en 14 juegos a 1080p
// con RTX 5090, dos presets por juego. El artículo no publica tabla de sistema:
// placas, RAM exacta por plataforma, drivers y SO constan como no documentados;
// el texto solo cita DDR4-3600 para la comparación con la misma memoria y
// Windows 11 24H2 en la discusión. El 12400F aparece dos veces, una por tipo
// de memoria, con etiqueta propia. La media geométrica de las filas reproduce
// el gráfico resumen publicado en 31 de 32 valores (el 1% low Ultra del
// 5800XT da 89 frente a 91 publicados).
const budgetTest={
  label:'CPU económicas · 12400F, 5600X y pares',credit:'TechSpot · enero de 2026',
  source:'https://www.techspot.com/review/3079-amd-ryzen-am4-5600x-5700x-5800xt-revisit/',
  setup:'1080p con RTX 5090 y dos presets por juego. El artículo no publica placas, RAM exacta, drivers ni SO; el texto cita DDR4-3600 en la comparación con la misma memoria. El 12400F se midió con DDR5 y con DDR4 por separado.',
  doc:{campaign:'TechSpot · AMD Zen 3\'s Second Act: Revisiting the Ryzen 5600X, 5700X, and 5800XT · enero de 2026',
    platforms:'No publicadas en el artículo. El texto cita DDR4-3600 para la comparación del 5600X frente al 12400F con la misma memoria; el 12400F se probó además con DDR5 (velocidad no publicada)',
    gpuVariants:'RTX 5090; variante de ensamblador no publicada',
    drivers:'No publicado en el artículo',
    metric:'FPS medios y 1% low a 1080p, dos presets por juego; definición del 1% low y pasadas no publicadas'},
  resolutions:['1080p'],graphics:['RTX 5090'],base:6,selected:3,
  processors:['ryzen-7500f','ryzen-5800xt','ryzen-5700x','ryzen-5600x','intel-core-ultra-5-225f','intel-core-i5-12400f','intel-core-i5-12400f','ryzen-5500'],
  processorLabels:[null,null,null,null,null,'Core i5-12400F · DDR5','Core i5-12400F · DDR4',null]
};
for(const entry of [
  {name:"Rainbow Six Siege X",scene:"Benchmark integrado",quality:["Medio", "Ultra+"],rows:[[[405, 341], [371, 319], [366, 315], [354, 308], [319, 283], [301, 266], [281, 248], [259, 225]], [[398, 276], [341, 242], [335, 237], [328, 231], [302, 257], [280, 234], [266, 219], [240, 191]]]},
  {name:"Battlefield 6",scene:"Gameplay, zona no nombrada",quality:["Medio", "Overkill"],rows:[[[145, 93], [134, 87], [131, 86], [126, 84], [144, 100], [135, 97], [115, 75], [107, 72]], [[139, 88], [124, 86], [121, 84], [115, 78], [137, 95], [127, 90], [113, 74], [105, 68]]]},
  {name:"Arc Raiders",scene:"Gameplay, zona no nombrada",quality:["Medio", "Epic · TAAU · RT estático"],rows:[[[153, 94], [138, 90], [134, 83], [132, 79], [164, 114], [155, 93], [128, 77], [117, 71]], [[146, 90], [136, 80], [133, 76], [131, 71], [147, 94], [143, 91], [122, 71], [114, 68]]]},
  {name:"Borderlands 4",scene:"Gameplay, zona no nombrada",quality:["Medio", "Badass"],rows:[[[137, 109], [122, 95], [120, 92], [118, 91], [130, 102], [130, 102], [103, 76], [98, 74]], [[100, 77], [95, 70], [92, 68], [90, 67], [96, 70], [99, 76], [95, 69], [83, 54]]]},
  {name:"Marvel Rivals",scene:"Benchmark integrado",quality:["Medio", "Ultra"],rows:[[[169, 123], [140, 111], [136, 108], [131, 105], [157, 118], [142, 101], [107, 76], [114, 91]], [[125, 96], [104, 85], [100, 82], [98, 80], [122, 93], [109, 84], [88, 68], [86, 63]]]},
  {name:"Horizon Zero Dawn Remastered",scene:"Benchmark integrado",quality:["Medio", "Muy alta"],rows:[[[173, 115], [154, 103], [149, 99], [143, 96], [162, 111], [148, 100], [119, 82], [124, 84]], [[145, 91], [129, 81], [124, 77], [115, 70], [141, 93], [126, 81], [103, 68], [100, 59]]]},
  {name:"Cyberpunk 2077: Phantom Liberty",scene:"Gameplay, zona no nombrada",quality:["Medio", "Ray Tracing Ultra"],rows:[[[162, 116], [137, 103], [134, 100], [133, 98], [141, 107], [131, 104], [107, 73], [116, 83]], [[108, 85], [93, 73], [90, 70], [86, 68], [94, 74], [88, 71], [66, 51], [78, 57]]]},
  {name:"Counter-Strike 2",scene:"Repetición profesional (Pro Replay)",quality:["Medio", "Muy alta"],rows:[[[343, 203], [318, 191], [311, 185], [307, 180], [268, 173], [242, 149], [203, 127], [216, 137]], [[322, 187], [310, 180], [298, 172], [290, 165], [264, 170], [236, 144], [201, 124], [202, 125]]]},
  {name:"Warhammer 40,000: Space Marine 2",scene:"Gameplay, zona no nombrada",quality:["Medio", "Ultra"],rows:[[[97, 81], [82, 71], [81, 69], [80, 67], [92, 80], [84, 68], [68, 57], [71, 60]], [[95, 75], [82, 67], [80, 66], [78, 65], [91, 78], [84, 68], [68, 57], [66, 54]]]},
  {name:"The Last of Us Part II Remastered",scene:"Gameplay, zona no nombrada",quality:["Medio", "Muy alta"],rows:[[[160, 113], [141, 119], [140, 112], [139, 108], [162, 114], [144, 102], [119, 90], [109, 81]], [[156, 108], [139, 117], [136, 112], [133, 103], [160, 113], [138, 100], [112, 88], [107, 80]]]},
  {name:"Spider-Man 2",scene:"Gameplay, zona no nombrada",quality:["Medio", "Ultimate Ray Tracing"],rows:[[[170, 132], [141, 111], [138, 109], [135, 108], [187, 145], [151, 118], [118, 91], [122, 92]], [[80, 66], [65, 54], [65, 54], [63, 53], [80, 59], [68, 56], [51, 42], [57, 47]]]},
  {name:"Mafia: The Old Country",scene:"Gameplay, zona no nombrada",quality:["Medio", "Epic"],rows:[[[117, 84], [87, 57], [85, 55], [82, 53], [101, 67], [88, 52], [73, 41], [74, 49]], [[98, 64], [79, 55], [77, 53], [75, 51], [99, 65], [84, 50], [65, 37], [68, 46]]]},
  {name:"Assetto Corsa Competizione",scene:"Gameplay, circuito no nombrado",quality:["Medio", "Epic"],rows:[[[185, 151], [162, 137], [162, 136], [161, 134], [143, 113], [140, 118], [124, 106], [119, 103]], [[143, 121], [126, 111], [125, 110], [124, 108], [112, 91], [115, 97], [105, 90], [101, 88]]]},
  {name:"Baldur's Gate 3",scene:"Gameplay DX11, zona no nombrada",quality:["Medio", "Ultra"],rows:[[[125, 90], [113, 76], [110, 74], [107, 72], [112, 82], [116, 83], [89, 61], [90, 65]], [[111, 85], [104, 73], [102, 71], [100, 68], [105, 81], [106, 82], [84, 58], [86, 62]]]},
]){
  const test={...budgetTest,quality:entry.quality,rows:entry.rows,
    doc:{...budgetTest.doc,scene:entry.scene}};
  const game=cpuCatalog.find(g=>g.name===entry.name);
  if(game)game.tests.push(test);else cpuCatalog.push({name:entry.name,tests:[test]});
}

// TechSpot, abril de 2026: Ryzen 5 5500X3D frente a ocho CPU en 14 juegos a
// 1080p con RTX 5090, dos presets por juego. Orden: 7500X3D, 9600X, 14600K,
// 5600X3D, 5500X3D, 5600X, 225F, 3800X y 2700X. Cifras leídas de las gráficas
// PNG originales (OCR + lectura visual + geometría de barras); la media
// geométrica reproduce el gráfico resumen en 34 de 36 valores.
const r5500x3dTest={
  label:'5500X3D frente a 5600X, 225F, 9600X y 14600K',credit:'TechSpot · abril de 2026',
  source:'https://www.techspot.com/review/3109-amd-ryzen-5500x3d/',
  setup:'1080p con RTX 5090 y dos presets por juego. AM5 con X670E y DDR5-6000 CL30, AM4 con X570S y DDR4-3600 CL14, Core Ultra con Z890 y DDR5-8200 CUDIMM e Intel 14.ª gen con Z790 y DDR5-7200.',
  doc:{campaign:'TechSpot · AMD Ryzen 5 5500X3D Review: AM4 Keeps on Giving · abril de 2026',
    platforms:'Ryzen 9000/7000: Gigabyte X670E Aorus Master BIOS F41, 32 GB G.Skill Trident Z5 RGB DDR5-6000 CL30-38-38-96. Ryzen 5000 según la tabla del artículo (3800X y 2700X no tienen fila propia en la tabla): MSI MPG X570S Carbon MAX WiFi BIOS 7D52v1D1, 32 GB G.Skill Ripjaws V DDR4-3600 CL14-15-15-35. Core Ultra 200S (perfil por defecto): MSI Z890 Tomahawk WiFi II BIOS 7E32v1B12, 32 GB G.Skill Trident Z5 CK DDR5-8200 CL40-52-52-131 CUDIMM. Intel 14.ª gen (perfil por defecto): MSI MPG Z790 Carbon WiFi BIOS 7D89v1H, 32 GB G.Skill Trident Z5 RGB DDR5-7200 CL34-45-45-115',
    gpuVariants:'Asus ROG Astral GeForce RTX 5090 32GB OC Edition',
    drivers:'GeForce Game Ready 595.79 WHQL',
    metric:'FPS medios y 1% low a 1080p, dos presets por juego; definición del 1% low, pasadas y sistema operativo no publicados',
    notes:'El gráfico «14 Game Average (Against More CPUs)» solo publica medias de 14 juegos para CPU adicionales (9800X3D, 250K Plus, 5800X3D, 245K, 7500F, 10900K, 5800X, 9900K, 8700K, 1800X), sin desglose por juego: no se integra'},
  resolutions:['1080p'],graphics:['RTX 5090'],base:5,selected:4,
  processors:['amd-ryzen-5-7500x3d','ryzen-9600x','intel-core-i5-14600k','amd-ryzen-5-5600x3d','amd-ryzen-5-5500x3d','ryzen-5600x','intel-core-ultra-5-225f','ryzen-3800x','ryzen-2700x']
};
for(const entry of [
  {name:"Arc Raiders",scene:"Gameplay, zona no nombrada",quality:["Medio", "Epic · TAAU · RT estático"],rows:[[[201, 130], [202, 130], [170, 119], [185, 121], [171, 120], [132, 79], [164, 114], [118, 76], [102, 65]], [[183, 110], [201, 128], [167, 117], [174, 107], [154, 98], [131, 71], [147, 94], [111, 73], [96, 63]]]},
  {name:"Assetto Corsa Competizione",scene:"Gameplay, circuito no nombrado",quality:["Medio", "Epic"],rows:[[[260, 208], [215, 175], [194, 163], [223, 176], [205, 163], [161, 134], [143, 113], [117, 98], [98, 82]], [[204, 171], [173, 145], [152, 132], [174, 144], [159, 129], [124, 108], [112, 91], [95, 81], [81, 71]]]},
  {name:"Baldur's Gate 3",scene:"Gameplay DX11, zona no nombrada",quality:["Medio", "Ultra"],rows:[[[172, 117], [142, 97], [157, 112], [152, 94], [137, 84], [107, 72], [112, 82], [86, 57], [75, 52]], [[156, 111], [124, 93], [139, 106], [142, 86], [128, 81], [100, 68], [105, 81], [79, 55], [71, 50]]]},
  {name:"Battlefield 6",scene:"Gameplay, zona no nombrada",quality:["Medio", "Overkill"],rows:[[[165, 106], [163, 105], [172, 132], [147, 92], [145, 91], [126, 84], [144, 100], [111, 73], [89, 61]], [[161, 103], [157, 105], [170, 125], [147, 92], [144, 91], [115, 78], [137, 95], [103, 70], [88, 61]]]},
  {name:"Borderlands 4",scene:"Gameplay, zona no nombrada",quality:["Medio", "Badass"],rows:[[[154, 114], [158, 120], [164, 130], [145, 107], [137, 101], [118, 91], [130, 102], [98, 72], [84, 62]], [[100, 77], [99, 74], [101, 78], [98, 73], [96, 71], [90, 67], [96, 70], [89, 67], [70, 52]]]},
  {name:"Counter-Strike 2",scene:"Repetición profesional (Pro Replay)",quality:["Medio", "Muy alta"],rows:[[[450, 264], [431, 228], [318, 195], [368, 218], [362, 211], [307, 180], [268, 173], [205, 132], [160, 102]], [[420, 244], [379, 206], [316, 192], [352, 206], [348, 201], [290, 165], [264, 170], [201, 126], [156, 100]]]},
  {name:"Cyberpunk 2077: Phantom Liberty",scene:"Gameplay, zona no nombrada",quality:["Medio", "Ray Tracing Ultra"],rows:[[[192, 141], [168, 113], [156, 116], [148, 112], [144, 102], [133, 98], [141, 107], [109, 80], [87, 65]], [[123, 92], [110, 86], [116, 94], [97, 73], [96, 70], [86, 68], [94, 74], [77, 60], [63, 48]]]},
  {name:"Horizon Zero Dawn Remastered",scene:"Benchmark integrado",quality:["Medio", "Muy alta"],rows:[[[209, 134], [185, 124], [185, 126], [177, 113], [166, 105], [143, 96], [162, 111], [123, 86], [101, 69]], [[175, 104], [152, 94], [164, 109], [145, 86], [134, 78], [115, 70], [141, 93], [102, 64], [81, 50]]]},
  {name:"Mafia: The Old Country",scene:"Gameplay, zona no nombrada",quality:["Medio", "Epic"],rows:[[[127, 89], [124, 87], [122, 88], [99, 68], [93, 62], [82, 53], [101, 67], [73, 49], [58, 39]], [[101, 76], [100, 65], [98, 68], [85, 58], [79, 55], [75, 51], [99, 65], [66, 46], [54, 36]]]},
  {name:"Marvel Rivals",scene:"Benchmark integrado",quality:["Medio", "Ultra"],rows:[[[197, 149], [188, 136], [190, 152], [159, 125], [147, 117], [131, 105], [157, 118], [113, 90], [90, 68]], [[143, 111], [137, 105], [147, 116], [120, 91], [106, 84], [98, 80], [122, 93], [84, 66], [69, 53]]]},
  {name:"Rainbow Six Siege X",scene:"Benchmark integrado",quality:["Medio", "Ultra+"],rows:[[[501, 431], [498, 422], [419, 371], [390, 338], [361, 310], [354, 308], [319, 283], [255, 220], [217, 195]], [[476, 353], [468, 333], [401, 347], [367, 284], [331, 250], [328, 231], [302, 257], [237, 184], [206, 155]]]},
  {name:"Spider-Man 2",scene:"Gameplay, zona no nombrada",quality:["Medio", "Ultimate Ray Tracing"],rows:[[[215, 161], [186, 144], [195, 149], [174, 132], [156, 119], [135, 109], [187, 145], [121, 95], [96, 67]], [[84, 69], [85, 70], [93, 77], [70, 56], [66, 55], [63, 53], [80, 59], [56, 47], [46, 34]]]},
  {name:"The Last of Us Part II Remastered",scene:"Gameplay, zona no nombrada",quality:["Medio", "Muy alta"],rows:[[[177, 146], [167, 117], [181, 136], [159, 127], [151, 117], [139, 108], [162, 114], [110, 93], [89, 80]], [[171, 141], [166, 117], [180, 134], [157, 127], [148, 115], [133, 103], [160, 113], [107, 91], [88, 78]]]},
  {name:"Warhammer 40,000: Space Marine 2",scene:"Gameplay, zona no nombrada",quality:["Medio", "Ultra"],rows:[[[112, 96], [103, 88], [109, 94], [95, 84], [89, 77], [80, 67], [92, 80], [68, 56], [56, 49]], [[110, 91], [96, 79], [106, 90], [94, 80], [87, 72], [78, 65], [91, 78], [68, 55], [51, 42]]]},
]){
  const test={...r5500x3dTest,quality:entry.quality,rows:entry.rows,
    doc:{...r5500x3dTest.doc,scene:entry.scene}};
  const game=cpuCatalog.find(g=>g.name===entry.name);
  if(game)game.tests.push(test);else cpuCatalog.push({name:entry.name,tests:[test]});
}

// TechSpot, 16 de octubre de 2025: 33 CPU en Battlefield 6 multijugador con
// bots (Portal, mapa Empire State) a 1080p con RTX 5090, presets Low, High y
// Overkill con TAA nativo. El 7800X3D no se midió (prestado a otro medio; el
// texto solo estima su resultado): no se integra estimación alguna.
{
  const test={
    label:'33 CPU · multijugador con bots (Empire State)',credit:'TechSpot · 16 de octubre de 2025',
    source:'https://www.techspot.com/review/3043-battlefield-6-cpu-benchmark/',
    setup:'Partida con bots creada con Portal Builder en Empire State, recorrido de ida y vuelta por la calle principal, media de 3 pasadas con reinicio de partida. 1080p con RTX 5090, TAA nativo, CPU de serie con perfil de memoria cargado, sin PBO ni overclock de un clic.',
    doc:{campaign:'TechSpot · Battlefield 6 Benchmark: 33 CPUs Tested in Multiplayer · 16 de octubre de 2025',
      scene:'Multijugador con bots (Portal Builder) en Empire State, uno de los mapas más exigentes para CPU según el medio; recorrido de un extremo a otro de la calle y vuelta, partida reiniciada entre pasadas. No es la campaña ni una partida en línea real',
      platforms:'Ryzen 9000/7000: Gigabyte X670E Aorus Master BIOS F38e, 32 GB G.Skill Trident Z5 RGB DDR5-6000 CL30-38-38-96. Ryzen 5000/3000/2000: MSI MPG X570S Carbon MAX WiFi BIOS 7D52v1D1, 32 GB G.Skill Ripjaws V DDR4-3600 CL14-15-15-35. Core Ultra 200S: Asus ROG Maximus Z890 Hero BIOS 2201, 32 GB G.Skill Trident Z5 CK DDR5-8200 CL40-52-52-131 CUDIMM. Intel 12.ª y 14.ª gen: MSI MPG Z790 Carbon WiFi BIOS 7D89v1H, 32 GB G.Skill Trident Z5 RGB DDR5-7200 CL34-45-45-115. Intel 10.ª gen: Asus ROG Maximus XIII Hero BIOS 2302, 32 GB G.Skill Ripjaws V DDR4-3600 CL14-15-15-35. CPU de serie con perfil de memoria cargado; sin overclock, PBO desactivado en Ryzen y sin 200S Boost en Intel',
      gpuVariants:'Asus ROG Astral RTX 5090 OC Edition',
      drivers:'GeForce Game Ready 581.42 WHQL',
      settings:'1080p · presets Low, High y Overkill · TAA nativo (sin upscaling)',
      metric:'FPS medios y 1% low; cada resultado es la media de 3 pasadas (definición exacta del 1% low y sistema operativo no publicados)',
      notes:'La tabla de equipo del texto dice «low, medium, and overkill», pero las secciones y las tres gráficas originales dicen Low, High y Overkill: se sigue la gráfica. El 7800X3D no estaba disponible y su cifra del texto es una estimación, no una medición: excluido'},
    quality:['Baja · TAA nativo','Alta · TAA nativo','Overkill · TAA nativo'],
    resolutions:['1080p'],graphics:['RTX 5090'],base:14,selected:0,
    processors:["ryzen-9800x3d", "ryzen-9950x3d", "ryzen-9900x3d", "amd-ryzen-5-7600x3d", "ryzen-9950x", "ryzen-9700x", "intel-core-ultra-9-285k", "ryzen-7700x", "intel-core-i9-14900k", "intel-core-ultra-7-265k", "intel-core-i7-14700k", "intel-core-i9-12900k", "intel-core-i5-14600k", "ryzen-9600x", "ryzen-7600x", "intel-core-ultra-5-245k", "intel-core-i7-12700k", "ryzen-7500f", "ryzen-5800x3d", "intel-core-i5-12600k", "intel-core-i5-12400f", "ryzen-5800x", "intel-core-i9-11900k", "ryzen-8400f", "intel-core-i9-10900k", "ryzen-5600", "intel-core-i7-10700k", "ryzen-3600", "intel-core-i5-10600k", "ryzen-5500", "intel-core-i3-12100f", "ryzen-2700x", "ryzen-2600"],
    rows:[[[205, 155], [201, 152], [198, 150], [162, 143], [161, 132], [160, 132], [161, 140], [158, 130], [167, 146], [160, 136], [163, 140], [153, 124], [159, 133], [159, 131], [158, 130], [154, 131], [147, 117], [153, 126], [144, 111], [136, 104], [124, 95], [116, 86], [118, 93], [128, 97], [116, 91], [101, 74], [109, 84], [92, 67], [97, 73], [96, 70], [106, 70], [91, 65], [80, 59]], [[198, 147], [197, 145], [194, 142], [159, 132], [159, 127], [157, 126], [157, 131], [154, 124], [154, 129], [149, 125], [150, 126], [142, 112], [144, 116], [148, 118], [147, 117], [139, 111], [138, 108], [141, 112], [142, 106], [133, 101], [122, 93], [111, 83], [110, 81], [113, 84], [103, 79], [94, 70], [100, 75], [91, 68], [95, 70], [89, 67], [85, 51], [77, 59], [67, 52]], [[192, 136], [190, 134], [187, 132], [151, 119], [146, 115], [144, 114], [143, 118], [141, 112], [140, 116], [140, 116], [138, 114], [135, 110], [135, 110], [133, 109], [131, 108], [130, 109], [127, 104], [125, 101], [124, 89], [119, 92], [108, 84], [108, 80], [107, 79], [105, 78], [92, 66], [89, 64], [88, 65], [86, 62], [83, 63], [81, 60], [78, 47], [72, 51], [63, 49]]]
  };
  const game=cpuCatalog.find(g=>g.name==='Battlefield 6');
  if(game)game.tests.push(test);else cpuCatalog.push({name:'Battlefield 6',tests:[test]});
}
