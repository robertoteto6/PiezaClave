# PiezaClave PC Builder 3D — Fases 2 a 6 (experimental)

Visor 3D integrado en el configurador, en la rama experimental
`preview/pc-builder-3d` (PR #341 en borrador). No fusionar a `main` ni
desplegar en producción sin autorización expresa y separada.

## Qué hace

- **Sincronización real (Fase 2):** el configurador es la única fuente de
  verdad. `setSelection()` es el único punto de cambio (elegir, eliminar,
  vaciar, presets, guardados, importar archivo, enlace compartido, mejora,
  gaming, deshacer) y notifica al visor, que vuelve a leer la selección.
  No hay estado paralelo de piezas; solo se guardan preferencias visuales.
- **Modelos parametrizados (Fase 3):** geometría procedural propia generada
  desde datos documentados del catálogo (ver `COBERTURA-DIMENSIONAL.md`),
  con etiqueta de fidelidad por pieza: parametrizada / parcial / ilustrativa.
  Soporte híbrido GLB con fallback procedural (`models.js`): biblioteca
  Blender PCM-013 (19 GLB ilustrativos con licencia verificada) con
  adaptadores por categoría, LOD y carga diferida; solo referencias
  experimentales de ejemplo, ninguna pieza real adjudicada (ver
  `NIGHT-SHIFT-003.md` y `ASSET-TRANSFER-REQUEST.json`).
- **Fidelidad visual (iteración 14/12/2026):** generadores por categoría
  con rasgos reales parametrizados: GPU (carcasa, ventiladores sin marco
  encastrados, backplate con ventana de aletas, heatpipes, bracket con
  puertos, conectores de alimentación documentados 16/8/6 pines (el tipo exacto del de 16 no consta) y
  número de ventiladores si el nombre comercial lo declara
  Dual/Triple/2X/3X), placa (VRM aleteado, chipset, PCIe/DIMM/M.2 según
  ranuras documentadas, SATA según puertos, E/S con antenas Wi-Fi si
  consta, serigrafía genérica), CPU con IHS y zócalo, RAM con disipador y
  difusor RGB solo si el nombre lo declara, torre de aire aleteada con
  heatpipes (perfil bajo down-draft si la altura documentada es ≤75 mm),
  AIO con bomba/pantalla si consta, radiador aleteado y racores, fuente
  con rejilla concéntrica, etiqueta de vatios/eficiencia y sockets solo
  si consta modular/semi, SSD M.2/SATA con chips, contactos y disipador
  si el nombre lo declara, y caja con **malla realmente perforada**
  (alphaTest/discard, agujeros de ~3,3 mm en tesela de 16 mm, sin
  transparencia ordenada ni sombra sólida) en frontal, superior y hueco
  trasero: se ven los ventiladores y la luz interior a través de la
  rejilla. Etiquetas genéricas seguras, sin marcas ni logotipos de
  fabricantes (solo el wordmark propio de PiezaClave).
- **Ventiladores sin clipping:** la placa se alinea por arriba (E/S junto
  al trasero) y el slot x16 va a distancia fija bajo el socket en
  cualquier formato (antes en mATX/Mini-ITX el ventilador de la torre
  atravesaba la gráfica). Todas las posiciones salen de `fanPlacements`
  (adapter.js) con holguras calculadas — frontales con paso de 130 mm,
  trasero librando el bloque E/S, AIO superior desplazado hacia el
  cristal librando la RAM, AIO frontal sustituyendo a los frontales con
  fondo/alto de envolvente suficientes, torre con fondo de aletas según
  la RAM (ventilador en aspiración trasera si no cabe delante) y
  down-draft sobre el disipador — y `test/builder3d-fans.test.js`
  comprueba que ninguna caja envolvente de ventilador intersecta GPU,
  RAM, placa, cristal ni paneles en una matriz de formatos,
  refrigeraciones, gráficas y RAM. La envolvente sigue siendo
  ilustrativa: crecerla no afirma compatibilidad real.
- **Cableado apoyado/guiado (no flota):** todas las rutas salen de
  `cableRoutes` (adapter.js) y `components.js` dibuja exactamente esa
  geometría. ATX 24 pines en seis hilos con peines, EPS CPU por el canal
  frontal y el borde superior de la placa con clips, PCIe/16 pines (con
  hilos de sensado) emergiendo de la ranura longitudinal del cubrefuente,
  subiendo pegado a la cara de la gráfica con caída natural y entrando
  por arriba con radio amplio, SATA alimentación/datos descansando sobre
  el cubrefuente, frontal de la caja y ventiladores/bomba AIO a sus
  cabeceras CPU_FAN/SYS_FAN. Cada cable nace en un conector insertado en
  la fuente (modular o mazo fijo) y muere en otro insertado en
  placa/gráfica/disco/cabecera, con pestillo y alivio de tensión; el
  recorrido va apoyado en el suelo bajo el cubrefuente, guiado por el
  canal de pasacables con bridas de velcro y clips a la bandeja, o
  colgando con caída parabólica entre apoyos. Los pasacables y las
  ranuras del cubrefuente se dibujan en las mismas posiciones que usan
  las rutas. `test/builder3d-cables.test.js` muestrea cada ruta y
  comprueba que no atraviesa gráfica, RAM, placa, cristal, paneles ni
  ventiladores, que cruza el cubrefuente solo por sus ranuras y que
  cada cable principal tiene conectores en ambos extremos y apoyos, en
  una matriz de 45 combinaciones (formatos × gráficas × refrigeración)
  más SATA, fuente no modular y RAM de 4 módulos. Es genérico: el
  catálogo no documenta cables, pasacables ni posición exacta de
  cabeceras; no afirma compatibilidad ni longitudes reales de cable.
- **Compatibilidad dimensional (Fase 4):** botón «Medidas» con líneas de
  longitud de gráfica, altura de disipador y longitud de fuente frente a
  los límites documentados de la caja, más la lista textual de holguras
  (margen / justo / supera / no documentado) y los avisos de las reglas del
  configurador. Nunca se afirma compatibilidad sin dato.
- **Interacción:** órbita 360°, zoom rueda/pellizco, pan con botón derecho
  o Mayús (corregido el bug de Fase 1: `pointermove` usa `buttons`, no
  `button`), vistas con transición, explosionada con slider, etiquetas,
  cristal, RGB opcional, giro automático, pantalla completa, selección
  bidireccional visor ↔ listado (resalta la pieza y permite localizarla),
  teclado completo y `prefers-reduced-motion`. Las preferencias visuales y
  la pieza enfocada viajan en el enlace (`calidad`, `cableado`, `vista`,
  `explosionada`, toggles y `pieza`), de modo que «Copiar enlace»
  reproduce la escena al abrirla.
- **Selección legible:** el resaltado se aplica una vez por material
  compartido y se restaura exacto al deseleccionar (sin dejar piezas
  teñidas). La captura PNG compone el fondo del estudio para no exportar
  transparencia.
- **UI:** escritorio con el visor junto al listado (sticky) y móvil con
  pestañas «Piezas / Vista 3D».
- **Rendimiento (Fase 5):** Three.js se carga con dynamic import solo al
  abrir la vista 3D; el configurador convencional no lo descarga. Render
  bajo demanda, pausa fuera de pantalla/pestaña oculta, DPR adaptativo por
  FPS medidos, calidad automática/alta/media/baja, sombras desactivables
  en baja y liberación completa al cerrar (renderer, listeners, observers,
  geometrías, texturas compartidas y contexto WebGL). Fallback sin WebGL2.
- **HTML portable:** el visor no se incluye en `dist/PiezaClave.html`
  (stub en `scripts/build.mjs`); al abrirlo allí se muestra el aviso de no
  disponible y el configurador funciona igual.

## Arquitectura

| Archivo | Rol |
| --- | --- |
| `public/builder3d/adapter.js` | Puro y testeable: selección → parámetros con fidelidad, holguras y layout. Sin estado. |
| `public/builder3d/integration.js` | Panel, pestañas móvil, carga diferida, resumen textual, selección bidireccional. |
| `public/builder3d/viewer.js` | Escena Three.js, cámara, sustitución animada, medidas, destroy completo. |
| `public/builder3d/components.js` | Generadores procedurales por categoría + cableado + fantasmas de hueco vacío. |
| `public/builder3d/models.js` | Registro GLB híbrido con fallback procedural. |
| `public/builder3d/glb-parse.js` | Parser GLB mínimo puro + validación del contrato. |
| `public/builder3d/prefs.js` | Estado visual del enlace: validación al abrir y parámetros al copiar. |
| `public/builder3d/highlight.js` | Resaltado por material (deduplicado) y restauración exacta. |
| `public/builder3d/index.html` | Página de prueba con piezas de ejemplo (`/builder3d/`). |
| `test/builder3d-*.test.js` | Tests del adaptador, GLB e integración. |
| `e2e/builder3d.mjs` | Validación en navegador (Playwright) del flujo completo. |

Cambios fuera del visor, mínimos y necesarios: enganche en `app.js`
(import + `notify()` en `setSelection` + setup), panel en `index.html`,
armazón CSS en `style.css`, rutas en `server.mjs`, stub del HTML portable
en `scripts/build.mjs` y sintaxis de `public/builder3d` en
`scripts/check.mjs`.

## Registro de diseño por componente

Cada categoría tiene su generador y su ficha de fidelidad en
`COBERTURA-DIMENSIONAL.md`. Para añadir un modelo exacto GLB de una pieza
concreta: registrarlo en `GLB_REGISTRY` (`models.js`) con su licencia y
cumplir el contrato de `contrato-media-studio.md`; si falla, se usa el
procedural parametrizado.

## Limitaciones conocidas

- La carcasa de la caja es una envolvente ilustrativa: el catálogo no
  documenta dimensiones externas de ninguna caja. Los límites internos sí
  son los documentados.
- Diseño concreto de cada pieza genérico etiquetado; el número de
  ventiladores de gráfica solo es dato si el nombre comercial lo declara
  (Dual/Triple/2X/3X/Mini), si no se estima por longitud y se etiqueta.
  Ventiladores incluidos de la caja: genéricos (no documentados).
- El color solo se aplica si el nombre comercial dice White/Black/Blanco/
  Negro/gris/silver. RGB, mesh, cristal, pantalla y disipador de SSD
  igual: solo si el nombre comercial lo declara.
- GLB PCM-013: 19/19 binarios transferidos y verificados por SHA-256
  (d70360f); registro solo de referencias experimentales de ejemplo,
  ninguna pieza real adjudicada sin revisión. PCM-014 añade 11 LOD1
  registrados, pendientes de transferencia binaria.
- Los FPS de las métricas locales son de SwiftShader (WebGL por software),
  no de una GPU real.

## Night Shift 001 (14/12/2026)

- **Integración en rama única:** todo el trabajo 3D concurrente quedó en
  `preview/pc-builder-3d` (PR #341 en borrador): cableado apoyado/guiado,
  ventiladores sin clipping, correcciones ChatGPT `3fe8b38` (anclajes GPU
  compartidos y fidelidad explícita), fantasma de caja de Roberto,
  validación de trayectos completos con mangueras AIO y logo `v=real2`
  sincronizado desde `main` hacia preview. `main` no se tocó.
- **Cableado:** `planCables` filtra mazos completos con
  `cableConflict`/`segmentContact` contra obstáculos reales (incluidos
  paneles del cubrefuente con huecos); `guidedTube` dibuja exactamente
  los puntos certificados. `validateCableRoutes` añade cristal, tapa,
  ranuras del cubrefuente, extremos en conector del mazo, apoyos y
  curvatura. `cablePlan` suma omisiones honestas (sin fuente/placa,
  conector GPU no documentado, 0 SATA documentados, PCIe insuficientes).
  El hilo de sensado sin terminal se omite a propósito.
- **GLB endurecido:** límites de tamaño/chunks/accessors, transformaciones
  compuestas, rechazo de escala negativa, caja envolvente frente a
  dimensiones declaradas, presupuestos, doble esquema de metadatos y
  colocación por categoría con fallback (ver `HANDOFF-CODEX.md`).
  Registro sigue vacío por licencias; sin modelos Codex incorporados.
- **Rendimiento:** materiales cacheados por pieza y fusión de mallas
  estáticas (`mergeStatic`); recuperación de contexto WebGL.
  Métricas locales SwiftShader en el informe Night Shift, no GPU real.
- Detalle y pendientes en `NIGHT-SHIFT-001.md`.

## Night Shift 004 (15/12/2026)

- Montajes experimentales A/B/C, calidad ULTRA/ALTA/MEDIA/BAJA + auto
  con histéresis, caché de sombras y animación de ensamblaje.
- Codo gpu-power AIO 240 + triple 316 resuelto; 52/52 tests del visor.
- Transferencia de 18 GLB completada después por ChatGPT (d70360f,
  19/19 SHA verificados); PCM-014 completado por Codex (e4ac620).
- Detalle y métricas en `NIGHT-SHIFT-004.md`.
