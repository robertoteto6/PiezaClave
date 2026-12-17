# ABS-020 — Contrato de integración de activos 3D (borrador NS029-C)

Fecha: 17/12/2026. Destinatarios: Codex (geometría/GPU, pipeline Blender) y
ChatGPT (auditoría/transferencia). Autor: Muse (integración web).
Estado: **borrador de documentación; NS029 no está implementado** y este
contrato no habilita producción, `main` ni uso comercial.

Fuentes: informes NS020–NS028 en `hidden_files/`, benchmark/matriz/roadmap
NS025, `INFORME-CONSOLIDADO-AUDITORIA.md` (17/12/2026) y contrato GPU
existente `docs/builder3d/NS026-contrato-gpu-abs015.md` (en repo, rama
`ns026/consolidacion` `b81125c`). `docs/builder3d/STATUS.md` sigue siendo
la fuente de verdad del estado; si este borrador y STATUS discrepan, manda
STATUS y se corrige este documento.

Convención de lectura: **[EXISTENTE]** = ya consta en informes/código
descrito; **[PROPUESTA]** = campo/regla nueva de ABS-020 que Codex/ChatGPT
deben confirmar antes de darla por vigente; **[PENDIENTE]** = dato que no
consta en las fuentes leídas y no se inventa.

## 1. Alcance y reparto

- [EXISTENTE] Codex: pipeline industrial de geometría/GPU (Blender MCP
  local en el Huawei, herramientas restringidas); retoma ABS-015 (GPU)
  tras agotarse la cuota de OpenCode. Muse no duplica ese trabajo.
- [EXISTENTE] Muse: integración, materiales, interacción, cableado y
  optimización web del visor (Three.js WebGL2 vanilla, híbrido
  procedural/GLB, `public/builder3d/` aislado de la web principal,
  `api.js` 1.3.0).
- [EXISTENTE] El visor nunca se fusiona a `main` ni se despliega en
  producción sin autorización expresa y separada de Gabriel. Previews
  solo en ramas `preview/*` autorizadas.
- [PROPUESTA] ABS-020 generaliza el contrato GPU ABS-015 a todas las
  categorías (chasis, GPU, placa, RAM, PSU, almacenamiento, ventiladores,
  AIO, disipador de aire; CPU hoy procedural [EXISTENTE]) para que cada
  entrega de Codex llegue integrable sin reinterpretación.

## 2. Sistema de coordenadas y escala

- [EXISTENTE] Test vigente: **ningún escalado no uniforme sobre nodos GLB**
  en `viewer.js`/`models.js` (NS026). La geometría llega a tamaño real; el
  visor no la deforma para que «encaje».
- [EXISTENTE] Grosor de slots GPU: paso PCIe **20,32 mm**; el grosor físico
  y el paso son magnitudes distintas (corrección ABS-017 pendiente de
  aplicar, ver §11).
- [EXISTENTE] Dimensiones mecánicas de referencia ya usadas: patrón de
  ventilador 120 mm = 105×105 mm (NF-A12x25 G2: 120×120×27 mm con pads),
  pitch de tornillos 105/125, AIO 280 = 317×140 mm, cristal 4 mm.
- [PENDIENTE] La convención exacta de ejes/origen del visor (qué eje es
  frontal, dónde está el origen de cada categoría) no consta literal en
  los informes leídos: vive en `adapter.js`/`socket()` y en STATUS. Antes
  de la primera entrega ABS-020, Muse debe extraerla de ahí y fijarla en
  este contrato; Codex no debe asumirla de otro motor.
- [PROPUESTA] Cada activo declara en su manifiesto: unidad (mm en origen,
  conversión a metros del visor documentada una sola vez), eje frontal,
  origen semántico (p. ej. centro del conector PCIe en GPU, plano de
  montaje en ventilador) y envolvente (bounding box) en mm. Sin esa
  declaración, el activo no se integra: va a fallback (§12).

## 3. Manifiesto por activo

- [EXISTENTE] Precedentes: manifiestos PCM-023 (150/150 OK) y Noctua
  (4/4 OK) verificados por SHA-256 en NS021; inventario GLB NS020 con
  SHA-256 (190 GLB, 72.696.932 bytes); registro solo-metadatos
  `lab-assets.js` (84 entradas) sin binarios en `public/`.
- [PROPUESTA] Manifiesto mínimo por entrega (JSON, un activo por entrada):
  `assetId`, `categoria`, `version`, `lod` (0/1), `archivo`, `bytes`,
  `sha256`, `triangulos`, `envolventeMm {x,y,z}`, `origen`, `ejeFrontal`,
  `anclajes[]` (§4), `materiales[]` (§5), `derechos` (§10),
  `fuente` (propio/CAD oficial/licencia) y `notas`.
- [PROPUESTA] La transferencia de binarios es por ZIP privado fuera de
  `public/` con SHA-256 declarado (procedimiento ya usado en NS021/NS023);
  Muse verifica hash antes de registrar nada. Sin hash verificado no hay
  integración, aunque el modelo «se vea bien».

## 4. Anclajes (anchors)

- [EXISTENTE] Anclajes reales del GLB ya usados para que los conectores no
  floten (GPU, ATX/EPS/SATA/front-panel vía `socket()` en `adapter.js`;
  anclajes conservados al cambiar LOD). Asiento de terminales de
  precisión de laboratorio ≤0,5 mm (NS023).
- [EXISTENTE] Contrato ABS-015 ya exige anclas PCIe/power/fan en GPU.
- [PROPUESTA] Nombres de anclaje estables y semánticos por categoría, como
  nodos vacíos en el GLB o coordenadas en el manifiesto (a confirmar por
  Codex qué soporta su pipeline; una sola vía por entrega):
  - GPU: `pcie`, `power` (por conector), `fan-*` si animables.
  - Placa: `socket-cpu`, `ram-*`, `pcie-x16`, `atx-24`, `eps`, `sata-*`,
    `front-panel`, `fan-header-*`, taladros de fijación.
  - Chasis: bancos de ventilador/radiador documentados, bahías, paso de
    cables, panel I/O. [EXISTENTE] Sin banco documentado no se monta AIO:
    omisión honesta (Core/Line 280: 2+2), nunca bomba fantasma.
  - PSU: conectores modulares/no modulares desde `socket()` real.
  - Ventilador/AIO: patrón de taladros separado de centros de ventilador
    en radiador (corrección ABS-017 pendiente).
- [EXISTENTE] Lo no verificado se declara, no se inventa:
  `unknownMatingRoll=36` (signo del latch GPU sin inventar), perfiles
  USB-C frontal y PSU modular pendientes, radiador 280 Vista/Air sin
  fijación documentada.

## 5. Materiales

- [EXISTENTE] PBR canónico en el visor; el visor reasigna/ajusta materiales
  por nombre (NS028): cristal `case_glass`/`mat_glass` (opacidad 0,07,
  rugosidad 0,04, `envMapIntensity` 1,9, `FrontSide`), rejilla
  `mesh|grille|perforat` (opacidad 0,24, rugosidad 0,74, metalness 0,18,
  env 0,20), `envMapIntensity` por defecto de piezas GLB 0,52 (chapa clara
  de caja 0,06/0,14). Anisotropía de texturas procedurales/malla 16.
- [PROPUESTA] Codex entrega materiales con nombres semánticos estables
  (`mat_glass`, `mesh/grille`, metal pintado, cobre, plástico, RGB) y sin
  hornear iluminación en texturas; el ajuste fino de luz/entorno es del
  visor (PMREM, rim, sombra) y no debe venir «corregido» en el activo.
- [PENDIENTE] Presupuesto de texturas por activo (resolución/formato) no
  consta en los informes: a fijar con medición en Huawei, no por estética.

## 6. Nombres e identidad

- [EXISTENTE] `?debug=1` expone por componente GLB/procedural, `assetId`,
  versión, LOD y motivo de fallback. Registro de derechos independiente
  del motor con identidad/SHA exactos (NS011); lista cerrada Noctua con
  tests anti-extrapolación (NH-D15, NF-A12x25 sin G2, etc. bloqueados).
- [PROPUESTA] `assetId` inmutable por diseño+versión; un rediseño es
  versión nueva, nunca sobrescritura silenciosa del mismo id. Los nombres
  comerciales de fabricante solo se usan con evidencia/derechos (§10);
  los modelos ilustrativos no se atribuyen a fabricantes.

## 7. LOD

- [EXISTENTE] LOD0 (alta/ultra) y LOD1 (media) en uso; en WebGL por
  software el visor cae a baja/LOD1 sin MSAA ni render continuo (NS022).
  PCM-014 aportó 11 GLB LOD1; laboratorio PCM-022/023/Noctua: 76 diseños
  LOD0+LOD1. Referencia de coste: NF-A12x25 G2 LOD0 77.046 tri / LOD1
  37.958 tri (solo laboratorio).
- [EXISTENTE] Escena de referencia: ~262k triángulos Max/Vista ultra
  (NS020); NS028 (SwiftShader, alta/LOD0, build por defecto): 164.680 tri,
  104 draw calls. Draw calls NS019: 82–105 según chasis.
- [PROPUESTA] Cada diseño nuevo llega en LOD0+LOD1 con el mismo origen y
  anclajes; el LOD1 reduce triángulos sin mover conectores ni envolvente.
  Cifra objetivo de reducción: [PENDIENTE] de fijar con benchmark Huawei
  físico (decisión LOD Gabriel/Roberto, NS020 P5).

## 8. Cargador (loader) y puerta de derechos

- [EXISTENTE] Puerta de publicación/derechos **antes de caché y red**
  (NS011); loader de laboratorio con puerta de derechos + SHA-256 y
  dev-server que sirve `./lab/` solo con `BUILDER3D_LAB_DIR` local: los
  GLB de laboratorio nunca entran en `public/` ni en el build (NS021).
  `prefs.labAssets` es opt-in local.
- [EXISTENTE] Descargas GLB deduplicadas con cancelación; caché LRU
  (ensayo 64 MiB, no activa en móvil) con contabilidad por id/hash/LOD.
- [PROPUESTA] Todo activo ABS-020 entra por la misma puerta: derechos
  primero, hash después, red al final. Un activo sin derechos claros no
  se descarga en web aunque exista en laboratorio.

## 9. Formato glTF/GLB

- [EXISTENTE] GLB como formato de entrega (190 experimentales en visor;
  152 de laboratorio fuera de web). Conversión a GLB autorizada solo para
  los tres modelos Noctua citados en §10.
- [PENDIENTE] Extensiones glTF concretas (compresión Draco/meshopt,
  KTX2, etc.) no constan en los informes leídos: no asumirlas. Si Codex
  las propone, se validan contra Safari/iPhone y Huawei físicos antes de
  adoptarlas (C6 pendiente), no solo en Chromium/SwiftShader.
- [PROPUESTA] Ventiladores animables como nodos separados con eje
  declarado (ABS-015 ya lo pide para GPU); RGB como material/zona
  identificable, no horneado.

## 10. Licencias y derechos (líneas rojas)

- [EXISTENTE] 190 GLB propios: solo experimentales, publicación comercial
  bloqueada sin autorización documentada del titular. 152 GLB de
  laboratorio (PCM-022/023/Noctua): no usados en web pública.
- [EXISTENTE] Noctua (ticket 362719, 17/12/2026 11:08 CET): autorizados
  solo NH-U12A, NH-L12S y NF-A12x25 G2 — archivos oficiales, conversión a
  GLB y alojamiento en el configurador para visualización/compatibilidad
  dimensional, dimensiones exteriores exactas con modelos simplificados.
  No es licencia general; el uso en plataforma monetizada con afiliación
  sigue pendiente de respuesta interna (12:28 CET). CAD oficial de
  NH-U12A/L12S no confirmado; ningún genérico se presenta como oficial.
- [EXISTENTE] Material de Open Icecat nunca es entrada para generar
  modelos con IA sin autorización específica; la afiliación (Amazon/
  PCBox/Beep) no es licencia de propiedad intelectual. Sin correos ni
  acuerdos con fabricantes ni licencias ambiguas sin autorización de
  Gabriel. Ausencia de información nunca equivale a autorización.
- [PROPUESTA] Cada manifiesto declara `derechos: {experimental,
  webDistribution, commercialDisplay}` en falso salvo evidencia enlazada;
  el loader obedece esos campos, no la intención del que entrega.

## 11. Compatibilidad mecánica (ABS-016/017)

- [EXISTENTE] Registro ABS-016: 44 entradas clasificadas (A20/B5/C19 con
  estimación 10 y pendiente 9 según NS024; la auditoría lo resume
  A20/B5/C10+pendiente9), solo 18 como `constraint`, estimaciones nunca
  como restricción, tolerancias no inventadas, JS↔JSON idénticos
  (`standards_mm.json` en rama `ns026`). Llegó pegado en chat, no adjunto:
  verificación en fuentes primarias pendiente.
- [EXISTENTE] ABS-017 no adjunto a 17/12 23:18; correcciones pendientes al
  llegar: taladros vs centros de ventilador en radiador, grosor físico vs
  paso PCIe 20,32, patrones SFX, curvatura de cables como recomendación,
  coordenadas no verificadas como pendientes.
- Detalle máquina-legible en `COMPATIBILIDAD-MECANICA.json` (este directorio).

## 12. Fallback honesto

- [EXISTENTE] Fallback procedural parametrizado cuando falta GLB, el banco
  no está documentado o los derechos no permiten; CPU procedural. Motivo
  de fallback visible en `?debug=1`. Omisiones de cableado honestas:
  rutas premium Max/Vista 26, Air 23, Core/Line/Nano 17; omisiones 0 salvo
  Core/Line AIO sin banco (2+2).
- [PROPUESTA] Orden de degradación ABS-020: GLB autorizado → GLB
  experimental (solo donde la puerta lo permita) → procedural
  parametrizado → omisión declarada. Nunca: modelo de otro producto
  presentado como el elegido, ni conector flotante «aproximado».

## 13. Presupuestos de rendimiento

- [EXISTENTE] FramePolicy: presupuestos a probar 1,2 Mpx activos y
  1,8 Mpx inspección quieta; caché LRU ensayo 64 MiB. Criterio Huawei:
  mediana ≥55 FPS y p1 ≥40 (renders efectivos, no presentados) para
  mantener LOD0; ver `RENDIMIENTO-NS029.md`.
- [PENDIENTE] Presupuesto por activo (bytes/triángulos/draw calls por
  categoría) no consta fijado: ABS-015 (28 GPU / 56 GLB según encargo
  NS029, bytes aún pendientes de entrega) será la primera medición real
  para fijarlo. No se inventa una cifra en este borrador.

## 14. Integración y tests de aceptación

- [EXISTENTE] Tests del visor: 218/218 en NS026. `npm run check` local
  566/571 por `public/piezas.webp` ausente del snapshot (existe en `main`,
  blob `76dfae5`, servido en preview NS027); la cifra 571/571 **no está
  verificada** en el árbol `8ef9658` (checks NS028). Último check completo
  verde: 525/525 en NS020. CI de GitHub Actions no legible desde el
  conector.
- [PROPUESTA] Aceptación de una entrega ABS-020, en orden: (1) manifiesto
  + SHA-256 verificados; (2) derechos declarados y puerta respetada;
  (3) sin escalado no uniforme; (4) anclajes presentes y asiento ≤0,5 mm
  donde aplique; (5) LOD0/LOD1 mismo origen/envolvente; (6) tests del
  visor verdes y conteo real registrado (no el 571 supuesto); (7) captura
  antes/después misma build/cámara; (8) benchmark Huawei físico si cambia
  el coste de escena. Sin (1)–(3) no se integra; sin (8) no se promete
  rendimiento.
- [EXISTENTE] Procedimiento de checks sin clon local: ZIP `git archive`
  con SHA-256 o clon limpio en Huawei/Codex (checks NS028, vías A/B).
  Actions solo con OK expreso (minutos = posible gasto).

## 15. Qué falta para cerrar ABS-020

1. Convención de ejes/origen extraída de `adapter.js`/STATUS (§2).
2. Vía de anclajes confirmada por Codex: nodos GLB o manifiesto (§4).
3. Entrega ABS-015 con bytes/triángulos reales para fijar presupuestos (§13).
4. ABS-017 adjunto y verificación primaria ABS-016 (§11).
5. Respuesta Noctua sobre plataforma monetizada; CAD NH-U12A/L12S (§10).
6. C6 físico (Safari/iPhone, Android) y benchmark Huawei 30 min antes de
   adoptar extensiones glTF o prometer FPS presentados.
