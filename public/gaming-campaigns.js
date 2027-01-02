export const labs={cb:{name:'ComputerBase'},kg:{name:'KitGuru'},ts:{name:'TechSpot'}};
// Documentación publicada por cada medio para cada campaña de benchmarks.
// Solo se recoge lo que la fuente publica: un campo ausente significa que el
// medio no lo documenta en esa campaña y la interfaz lo muestra como
// «No documentado». Nunca se rellena por inferencia de otra campaña.
// Cada juego de gaming-data.js referencia su campaña con `campaign` y puede
// añadir `doc` con escena, versión o ajustes propios de ese juego.
export const campaigns={
  'cb-fortnite-2024-04-19':{
    lab:'cb',title:'Fortnite — benchmark ComputerBase',date:'19 de abril de 2024',
    url:'https://www.computerbase.de/artikel/gaming/fortnite-benchmark-test.87822/',
    cpu:'AMD Ryzen 9 7950X3D (de serie)',board:'Asus ROG Crosshair X670E Hero · BIOS 1415',
    ram:'48 GB (2×24) G.Skill TridentZ Neo DDR5-6000 CL36-36-36-72',
    gpuVariants:'28 modelos por nombre de GPU; variante de ensamblador no publicada',
    drivers:'AMD Adrenalin 24.3.1 · Nvidia GeForce 552.12 · Intel Arc 5382',
    os:'Windows 11 23H2 · HVCI activo · ReBAR en gráficas compatibles',
    lowLabel:'Percentil 1',metricDescription:'Las gráficas de ComputerBase identifican FPS medios y percentil 1 (1% Perzentil); no se presupone que su cálculo sea igual a 1% low de otros medios.',
    metric:'FPS medios y percentil 1 (etiqueta de las gráficas)'
  },
  'cb-pubg-2024-04-23':{
    lab:'cb',title:'PUBG: Battlegrounds — benchmark ComputerBase',date:'23 de abril de 2024',
    url:'https://www.computerbase.de/artikel/gaming/pubg-battlegrounds-benchmark-test.87841/',
    cpu:'AMD Ryzen 9 7950X3D (de serie)',board:'Asus ROG Crosshair X670E Hero · BIOS 1415',
    ram:'48 GB (2×24) G.Skill TridentZ Neo DDR5-6000 CL36-36-36-72',
    gpuVariants:'28 modelos por nombre de GPU; variante de ensamblador no publicada',
    drivers:'AMD Adrenalin 24.3.1 · Nvidia GeForce 552.12 · Intel Arc 5382',
    os:'Windows 11 23H2 · HVCI activo',
    lowLabel:'Percentil 1',metricDescription:'Las gráficas de ComputerBase identifican FPS medios y percentil 1 (1% Perzentil); no se presupone que su cálculo sea igual a 1% low de otros medios.',
    metric:'FPS medios y percentil 1 (etiqueta de las gráficas)'
  },
  'cb-cs2-2024-04-29':{
    lab:'cb',title:'Counter-Strike 2 — benchmark ComputerBase',date:'29 de abril de 2024',
    url:'https://www.computerbase.de/artikel/gaming/counter-strike-2-benchmark-test.87904/',
    cpu:'AMD Ryzen 9 7950X3D (de serie)',board:'Asus ROG Crosshair X670E Hero · BIOS 1415',
    ram:'48 GB (2×24) G.Skill TridentZ Neo DDR5-6000 CL36-36-36-72',
    gpuVariants:'28 modelos por nombre de GPU; variante de ensamblador no publicada',
    drivers:'AMD Adrenalin 24.3.1 · Nvidia GeForce 552.12 · Intel Arc 5382',
    os:'Windows 11 23H2 · HVCI activo',
    lowLabel:'Percentil 1',metricDescription:'Las gráficas de ComputerBase identifican FPS medios y percentil 1 (1% Perzentil); no se presupone que su cálculo sea igual a 1% low de otros medios.',
    metric:'FPS medios y percentil 1 (etiqueta de las gráficas)'
  },
  'cb-palworld-2024-05-13':{
    lab:'cb',title:'Palworld (Early Access) — benchmark ComputerBase',date:'13 de mayo de 2024',
    url:'https://www.computerbase.de/artikel/gaming/palworld-early-access-benchmark-test.88052/',
    cpu:'AMD Ryzen 9 7950X3D (de serie)',board:'Asus ROG Crosshair X670E Hero · BIOS 1415',
    ram:'48 GB (2×24) G.Skill TridentZ Neo DDR5-6000 CL36-36-36-72',
    gpuVariants:'28 modelos por nombre de GPU; variante de ensamblador no publicada',
    drivers:'AMD Adrenalin 24.3.1 · Nvidia GeForce 552.22 · Intel Arc 5444',
    os:'Windows 11 23H2 · HVCI activo',
    lowLabel:'Percentil 1',metricDescription:'Las gráficas de ComputerBase identifican FPS medios y percentil 1 (1% Perzentil); no se presupone que su cálculo sea igual a 1% low de otros medios.',
    metric:'FPS medios y percentil 1 (etiqueta de las gráficas)'
  },
  'cb-hunt-2024-08':{
    lab:'cb',title:'Hunt: Showdown 1896 — benchmark ComputerBase',date:'agosto de 2024',
    url:'https://www.computerbase.de/artikel/gaming/hunt-showdown-1896-benchmark-test.89195/seite-2',
    cpu:'AMD Ryzen 9 7950X3D (de serie)',board:'Asus ROG Crosshair X670E Hero · BIOS 2204',
    ram:'48 GB (2×24) G.Skill TridentZ Neo DDR5-6000 CL36-36-36-72',
    gpuVariants:'Modelos según gráfico; variante de ensamblador no publicada',
    drivers:'AMD Adrenalin 24.7.1 · Nvidia GeForce 560.81 · Intel Arc 5971',
    os:'Windows 11 23H2 · HVCI activo',
    lowLabel:'Percentil 1',metricDescription:'Las gráficas de ComputerBase identifican FPS medios y percentil 1 (1% Perzentil); no se presupone que su cálculo sea igual a 1% low de otros medios.',
    metric:'FPS medios y percentil 1 (etiqueta de las gráficas)'
  },
  'cb-rtx5060-2025-06-02':{
    lab:'cb',title:'GeForce RTX 5060 — recorrido de 23 juegos de ComputerBase',date:'2 de junio de 2025',
    url:'https://www.computerbase.de/artikel/grafikkarten/nvidia-geforce-rtx-5060-test.92811/',
    cpu:'AMD Ryzen 7 9800X3D (de serie)',board:'Asus ROG Crosshair X670E Hero · BIOS 2602',
    ram:'48 GB (2×24) Corsair Dominator RGB DDR5-6000 30-38-38-96 según la tabla del medio (el texto dice DDR5-6200: contradicción publicada sin resolver)',
    gpuVariants:'RTX 5060 Asus Prime OC (OC de fábrica); FE explícitas en RTX 3060 Ti, 3080 10 GB, 4090, 5080 y 5090; variante del resto no publicada. A 1080p solo 11 GPU lentas; campo completo a 1440p; sin 4K',
    drivers:'Por GPU: Radeon 24.20.19.05 (antiguas) y 24.30.31.03 (RX 9070/9070 XT) · GeForce 566.14 (antiguas), 571.86 (4090/4080 Super reprobadadas), 572.02 (5080), 572.43 (5070 Ti), 572.50 (5070), 575.94 (5060 Ti), 576.52 (5060) · Arc 6299 y 6249/6251 (B580)',
    os:'Windows 11 24H2 · VBS+HVCI · ReBAR en todas',
    lowLabel:'Percentil 1',metricDescription:'Las gráficas de ComputerBase identifican FPS medios y percentil 1 (1% Perzentil); no se presupone que su cálculo sea igual a 1% low de otros medios.',
    metric:'FPS medios y percentil 1 (etiqueta de las gráficas; pasadas y herramienta no acreditadas). Sin frame generation; DLSS Ray Reconstruction activado cuando existe'
  },
  'cb-valorant-2025-08-05':{
    lab:'cb',title:'Valorant (Unreal Engine 5) — benchmark ComputerBase',date:'5 de agosto de 2025',
    url:'https://www.computerbase.de/artikel/gaming/valorant-unreal-engine-5-benchmark-test.93727/seite-2',
    cpu:'AMD Ryzen 7 9800X3D (de serie)',board:'Asus ROG Crosshair X670E Hero · BIOS 2506',
    ram:'48 GB (2×24) G.Skill TridentZ Neo DDR5-6000 CL30-38-38-96',
    gpuVariants:'Modelos según gráfico; variante de ensamblador no publicada',
    drivers:'AMD Adrenalin 25.6.3 · Nvidia GeForce 577.00 · Intel Arc 6972',
    os:'Windows 11 24H2 · HVCI activo',
    lowLabel:'Percentil 1',metricDescription:'Las gráficas de ComputerBase identifican FPS medios y percentil 1 (1% Perzentil); no se presupone que su cálculo sea igual a 1% low de otros medios.',
    metric:'FPS medios y percentil 1 (etiqueta de las gráficas)'
  },
  'ts-rtx5070-2025-03-04':{
    lab:'ts',title:'GeForce RTX 5070 — review de TechSpot (16 juegos)',date:'4 de marzo de 2025',
    url:'https://www.techspot.com/review/2960-nvidia-geforce-rtx-5070/',
    cpu:'AMD Ryzen 7 9800X3D',board:'MSI MPG X870E Carbon WiFi · BIOS 7E49v1A23 · ReBAR',
    ram:'G.Skill Trident Z5 RGB DDR5-6000 CL30-38-38-96 (capacidad no publicada)',
    gpuVariants:'15 modelos en la tabla de equipo, pero 20 en las gráficas raster individuales; RTX 4060 Ti 8/16 GB diferenciadas. La review no identifica qué RTX 5070 (FE, Asus Prime o Gigabyte Eagle) generó los FPS',
    drivers:'Nvidia GeForce Game Ready 572.60 · AMD Adrenalin 24.12.1',
    os:'Windows 11 24H2',
    lowLabel:'1% low',metricDescription:'TechSpot publica FPS medios y 1% low; en esta campaña no define el 1% low ni las pasadas.',
    metric:'FPS medios y 1% low (definición, pasadas y herramienta no publicadas en la review). 1440p y 4K'
  },
  'kg-rtx5070-2025-03-04':{
    lab:'kg',title:'GeForce RTX 5070 — review de KitGuru',date:'4 de marzo de 2025 (actualizada el 15 de abril de 2025)',
    url:'https://www.kitguru.net/components/graphic-cards/dominic-moass/nvidia-rtx-5070-review/',
    cpu:'AMD Ryzen 7 9800X3D',board:'MSI MPG X870E Carbon WiFi (BIOS no publicada)',
    ram:'64 GB (2×32) Kingston Fury Beast DDR5-6000 CL30 (resto de latencias no publicado)',
    gpuVariants:'Variantes explícitas (FE en la mayoría de Nvidia; MSI Ventus 3X en 5070 Ti y 4070 Ti Super; Gigabyte Gaming en 4070 Ti; Sapphire Nitro+ 7900 GRE y Pulse 7700 XT), todas a relojes de referencia: el OC de fábrica se deshace',
    drivers:'AMD Adrenalin 24.12.1 · Nvidia 566.14 (no serie 50), 571.86 (5090), 572.02 (5080), 572.43 (5070 Ti), 572.50 de prensa (5070)',
    os:'Windows 11 23H2 · ReBAR en gráficas compatibles',
    lowLabel:'1% low',metricDescription:'KitGuru publica la media de las medias y el 1% low (percentil 99) con FrameView, en 3 pasadas por juego.',
    metric:'Media de las medias y 1% low (percentil 99) con FrameView, 3 pasadas por juego',
    passes:'3 pasadas por juego',captureTool:'FrameView'
  },
  'cb-parcours-2026':{
    lab:'cb',title:'Parcours de gráficas 2026 de ComputerBase (23 juegos)',
    date:'cabecera 6 de mayo de 2026, con actualizaciones hasta el 17 de julio de 2026 (RTX 5080 añadida el 22 de mayo, RX 9070 GRE el 29 de mayo y Arc Pro B70, RX 9070 y RTX 5070 el 17 de julio): no es una única fecha de medición',
    url:'https://www.computerbase.de/artikel/grafikkarten/nvidia-geforce-amd-radeon-benchmark-test-2026.97097/',
    cpu:'AMD Ryzen 7 9800X3D (de serie) · Noctua NH-D15 G2',
    board:'MSI MPG X870E Carbon WIFI · BIOS 7E49v1A95',
    ram:'48 GB (2×24) Corsair Dominator RGB DDR5-6000 30-38-38-96',
    gpuVariants:'16 modelos a 1440p, 13 a UWQHD y 10 a 4K, por nombre y VRAM; variante de ensamblador no publicada. La Arc Pro B70 32 GB se excluye de las filas: no tiene ficha en el catálogo',
    drivers:'AMD Adrenalin 26.3.1 · Nvidia GeForce 596.21 · Intel Arc 8629',
    os:'Windows 11 25H2 · ReBAR · VBS/HVCI · fuente Asus ROG Thor Platinum III 1200 W · SSD Team Group MP44 8 TB · caja Fractal Design Torrent',
    lowLabel:'Percentil 1',metricDescription:'ComputerBase publica FPS medios y percentil 1 (Perzentil-FPS) en esta campaña; no documenta las pasadas ni la herramienta de captura.',
    metric:'FPS medios y percentil 1 (Perzentil-FPS) en 1440p, UWQHD y 4K, raster y ray tracing; sin 1080p ni frame generation. DLSS 4.0 preset K (no 4.5); FSR 4.1/3.1 según GPU y juego, FSR 2 en Alan Wake 2. XeSS Ultra Calidad o nativo donde se usa; modos y calidad visual no intercambiables. DLSS/FSR Ray Reconstruction donde está disponible y beneficia, excepto Crimson Desert. Los ratings de media geométrica del artículo no se incorporan como juego'
  },
  'ts-battlefield6-2025-10-09':{
    lab:'ts',title:'Battlefield 6 — benchmark de 43 GPU de TechSpot',date:'10 de octubre de 2025',
    url:'https://www.techspot.com/review/3042-battlefield-6-benchmark/',
    cpu:'AMD Ryzen 7 9800X3D',board:'MSI MPG X870E Carbon WiFi · BIOS 7E49v1A64 · ReBAR',
    ram:'32 GB G.Skill Trident Z5 RGB DDR5-6000 CL30-38-38-96',
    gpuVariants:'43 modelos por nombre y VRAM; variante de ensamblador no publicada. RX 6950 XT y Arc A580 se excluyen de las filas: solo tienen ficha informativa en el catálogo',
    drivers:'Nvidia GeForce Game Ready 581.42 · AMD Radeon Adrenalin 25.9.2 · Intel Arc 32.0.101.8136',
    os:'Windows 11 24H2 · caja MSI MEG Maestro 700L PZ · fuente Kolink Regulator Gold 1200 W · SSD TeamGroup T-Force Cardea Z44Q 4 TB',
    lowLabel:'1% low',metricDescription:'TechSpot publica FPS medios y 1% low; en esta campaña no define el 1% low ni las pasadas.',
    metric:'FPS medios y 1% low (definición, pasadas y herramienta no publicadas) en 1080p, 1440p y 4K, presets Overkill y High con TAA nativo; sin RT por hardware en la versión de lanzamiento'
  },
  'ts-borderlands4-2025-09-14':{
    lab:'ts',title:'Borderlands 4 — benchmark de GPU de TechSpot',date:'15 de septiembre de 2025',
    url:'https://www.techspot.com/review/3033-borderlands-4-benchmark/',
    cpu:'AMD Ryzen 7 9800X3D',board:'MSI MPG X870E Carbon WiFi · BIOS 7E49v1A64 · ReBAR',
    ram:'32 GB G.Skill Trident Z5 RGB DDR5-6000 CL30-38-38-96',
    gpuVariants:'42 modelos por nombre y VRAM; variante de ensamblador no publicada. RX 6950 XT y Arc A580 se excluyen de las filas: solo tienen ficha informativa en el catálogo',
    drivers:'Nvidia GeForce Game Ready 581.29 · AMD Radeon Adrenalin 25.9.1 · Intel Arc 101.7029 Beta',
    os:'Windows 11 24H2 · caja MSI MEG Maestro 700L PZ · fuente Kolink Regulator Gold 1200 W · SSD TeamGroup T-Force Cardea Z44Q 4 TB',
    lowLabel:'1% low',metricDescription:'TechSpot publica FPS medios y 1% low; en esta campaña no define el 1% low ni las pasadas.',
    metric:'FPS medios y 1% low (definición, pasadas y herramienta no publicadas) en 1080p, 1440p y 4K, presets Badass y Medium con TSR nativo; Lumen por software, sin RT por hardware'
  },
  'ts-doom-dark-ages-2025-05-10':{
    lab:'ts',title:'Doom: The Dark Ages — benchmark de 36 GPU de TechSpot',date:'10 de mayo de 2025',
    url:'https://www.techspot.com/review/2984-doom-dark-ages-benchmark/',
    cpu:'AMD Ryzen 7 9800X3D',board:'MSI MPG X870E Carbon WiFi · BIOS 7E49v1A23 · ReBAR',
    ram:'32 GB G.Skill Trident Z5 RGB DDR5-6000 CL30-38-38-96',
    gpuVariants:'36 modelos por nombre y VRAM; variante de ensamblador no publicada. RX 6950 XT se excluye de las filas: solo tiene ficha informativa en el catálogo',
    drivers:'Nvidia GeForce Game Ready 576.31 · AMD Radeon Adrenalin 25.5.1 · driver Intel Arc no publicado',
    os:'Windows 11 24H2 · caja MSI MEG Maestro 700L PZ · fuente Kolink Regulator Gold 1200 W · SSD TeamGroup T-Force Cardea Z44Q 4 TB',
    lowLabel:'1% low',metricDescription:'TechSpot publica FPS medios y 1% low; en esta campaña no define el 1% low ni las pasadas.',
    metric:'FPS medios y 1% low (definición, pasadas y herramienta no publicadas) en 1080p, 1440p y 4K, presets Ultra Nightmare y Medium con TAA nativo, sin reescalado ni frame generation; RT siempre activo por el motor'
  },
  'ts-rx9060xt-2025-06-04':{
    lab:'ts',title:'Radeon RX 9060 XT 16 GB — review de TechSpot (18 juegos + RT)',date:'4 de junio de 2025',
    url:'https://www.techspot.com/review/2996-amd-radeon-9060-xt/',
    cpu:'AMD Ryzen 7 9800X3D',board:'MSI MPG X870E Carbon WiFi · BIOS 7E49v1A23 · ReBAR',
    ram:'G.Skill Trident Z5 RGB DDR5-6000 CL30-38-38-96 (capacidad no publicada)',
    gpuVariants:'20 modelos raster y 16 RT por nombre y VRAM según los gráficos (la tabla de equipo de la review lista otro conjunto, RTX 4070–5090 y RX 7700 XT–9070 XT: discrepancia de la fuente); RX 9060 XT 16 GB ASRock Steel Legend, variante del resto no publicada. Sin RX 9060 XT 8 GB en esta campaña',
    drivers:'Nvidia GeForce Game Ready 572.60 · AMD Radeon Adrenalin 24.12.1 / 24.30.31.03 (sin asignación por GPU en la fuente)',
    os:'Windows 11 24H2 · caja MSI MEG Maestro 700L PZ · fuente MSI MPG A1000G 1000 W · SSD MSI Spatium M470 1 TB',
    lowLabel:'1% low',metricDescription:'TechSpot publica FPS medios y 1% low; en esta campaña no define el 1% low ni las pasadas.',
    metric:'FPS medios y 1% low (definición, pasadas y herramienta no publicadas en la review). 18 juegos raster a 1080p y 1440p, sin 4K, y 7 juegos RT a 1080p y 1440p con escalado Calidad salvo Spider-Man Remastered, cuyo gráfico no menciona escalado'
  },
  'ts-rtx5060ti16-2025-04-16':{
    lab:'ts',title:'GeForce RTX 5060 Ti 16 GB — review de TechSpot (16 juegos + RT)',date:'16 de abril de 2025',
    url:'https://www.techspot.com/review/2979-nvidia-geforce-rtx-5060-ti-16gb/',
    cpu:'AMD Ryzen 7 9800X3D',board:'MSI MPG X870E Carbon WiFi · BIOS 7E49v1A23 · ReBAR',
    ram:'G.Skill Trident Z5 RGB DDR5-6000 CL30-38-38-96 (capacidad no publicada)',
    gpuVariants:'22 modelos raster y 19 RT por nombre y VRAM; la review tenía tres RTX 5060 Ti 16 GB (MSI Ventus, Asus TUF Gaming y Gigabyte Gaming OC) y no dice cuál generó los FPS; variante del resto no publicada. Sin RTX 5060 ni RTX 5060 Ti 8 GB en esta campaña',
    drivers:'Nvidia GeForce Game Ready 572.83 · AMD Radeon Adrenalin 25.3.2',
    os:'Windows 11 24H2 · caja MSI MEG Maestro 700L PZ · fuente MSI MPG A1000G 1000 W · SSD MSI Spatium M470 1 TB',
    lowLabel:'1% low',metricDescription:'TechSpot publica FPS medios y 1% low; en esta campaña no define el 1% low ni las pasadas.',
    metric:'FPS medios y 1% low (definición, pasadas y herramienta no publicadas en la review). 16 juegos raster a 1440p y 4K, sin 1080p, y 7 juegos RT a 1440p y 4K con escalado Calidad'
  },
  'kg-rx9070xt-2025-03-05':{
    lab:'kg',title:'AMD RX 9070 XT — review de KitGuru (ASRock Taichi)',date:'5 de marzo de 2025 (actualizada el 28 de marzo de 2025)',
    url:'https://www.kitguru.net/components/graphic-cards/dominic-moass/amd-rx-9070-xt-review-ft-asrock/',
    cpu:'AMD Ryzen 7 9800X3D',board:'MSI MPG X870E Carbon WiFi (BIOS no publicada)',
    ram:'64 GB (2×32) Kingston Fury Beast DDR5-6000 CL30 (resto de latencias no publicado)',
    gpuVariants:'ASRock RX 9070 XT Taichi 16 GB con BIOS Quiet a relojes de referencia y Sapphire RX 9070 Pulse 16 GB; resto como en la review de la RTX 5070 (FE en la mayoría de Nvidia; MSI Ventus 3X en 5070 Ti y 4070 Ti Super; Gigabyte Gaming en 4070 Ti; Sapphire Nitro+ 7900 GRE y Pulse 7700 XT), todas a relojes de referencia: el OC de fábrica se deshace',
    drivers:'AMD Adrenalin 24.12.1 (serie 9070: 24.30.31.03 de prensa) · Nvidia 566.14 (no serie 50), 571.86 (5090), 572.02 (5080), 572.43 (5070 Ti), 572.50 de prensa (5070)',
    os:'Windows 11 23H2 · ReBAR en gráficas compatibles',
    lowLabel:'1% low',metricDescription:'KitGuru publica la media de las medias y el 1% low (percentil 99) con FrameView, en 3 pasadas por juego.',
    metric:'Media de las medias y 1% low (percentil 99) con FrameView, 3 pasadas por juego',
    passes:'3 pasadas por juego',captureTool:'FrameView'
  },
  'kg-rx9060xt-2025-06-04':{
    lab:'kg',title:'Radeon RX 9060 XT 16 GB — review de KitGuru (12 juegos + RT)',date:'4 de junio de 2025',
    url:'https://www.kitguru.net/components/graphic-cards/dominic-moass/amd-rx-9060-xt-16gb-review-ft-asus/all/1/',
    cpu:'AMD Ryzen 7 9800X3D',board:'MSI MPG X870E Carbon WiFi (BIOS no publicada)',
    ram:'64 GB (2×32) Kingston Fury Beast DDR5-6000 CL30 (resto de latencias no publicado)',
    gpuVariants:'Variantes explícitas (ASUS RX 9060 XT Prime 16 GB; Palit RTX 5060 Ti Dual 8 GB e Infinity 3 16 GB; FE en RTX 5070, 4070 Super, 4070, 4060 Ti 8 GB, 3070 y 3060 Ti; resto según lista de la review), todas a relojes de referencia: el OC de fábrica se deshace',
    drivers:'AMD Adrenalin 25.3.1 (RX 9060 XT con 25.10.09.01 de prensa) · Nvidia 572.70 (RTX 5060 Ti 8/16 GB con 575.94 de prensa) · Intel Arc 101.6651',
    os:'Windows 11 23H2 · ReBAR en gráficas compatibles · SSD Kingston NV3 4 TB · caja MSI MPG Gungnir 300R Airflow · fuente MSI MEG Ai1300P',
    lowLabel:'1% low',metricDescription:'KitGuru publica la media de las medias y el 1% low (percentil 99) con FrameView, en 3 pasadas por juego.',
    metric:'Media de las medias y 1% low (percentil 99) con FrameView, 3 pasadas por juego. 12 juegos raster y 8 RT a 1080p, 1440p y 4K',
    passes:'3 pasadas por juego',captureTool:'FrameView'
  },
};
