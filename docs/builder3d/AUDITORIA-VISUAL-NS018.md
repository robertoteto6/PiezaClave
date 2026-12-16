# Auditoría visual exhaustiva NS018 (079ae68) — despliegue detenido

Fecha: 16/12/2026 noche. Método: servidor local + Chromium
SwiftShader (emulador, no físico), 1600×1000, DSF2 en la primera
pasada. Capturas en `~/workspace/piezaclave-3d/ns018/auditoria-hires/`
(29), `auditoria-valida/` (18, montajes válidos por chasis con los
190 GLB descargados de la preview NS017) y `auditoria-despues/`.
Sin errores de consola. Preview sigue en NS017 (`d3f0025`); NS018
NO desplegado.

## Defectos visibles (antes de corregir)

1. **Banner con jerga interna**: «5 cables… Alimentación del
   procesador: Fan:aio-front-0», «Cable del montaje: Ram-3»,
   «Gpu-body». Contradice el español natural de NS018.
2. **Vista trasera losa negra**: rejilla, I/O y fuente ilegibles.
3. **Air/Vista/Max AIO360 premium**: Air 5 omitidos (EPS, USB3,
   audio, control AIO, ventiladores radiador), Vista 3 (un PCIe GPU,
   ventilador trasero, USB3), Max 1 (USB3 contra RAM). Las
   mangueras ya llegan (0 omisiones hose), pero el radiador superior
   apenas se lee y las mangueras caen junto a la RAM.
4. **RAM cian con RGB apagado** (difusor emisivo del GLB no
   gobernado por el interruptor RGB) y GPU blanca lavada.
5. **Nano**: panel de malla de acero tapa el interior con
   `glass:false`; artefactos de damero; interior invisible en
   perspectiva. 0 cables omitidos en su montaje válido.
6. **Core/Line AIO240 sin banco**: se muestra como prueba visual con
   radiador frontal enorme (Core, caja blanca lavada) o mangueras
   finas colgando a la esquina (Line); doble banner solapa
   «Pantalla completa». Aviso «en core/line» en minúscula.
7. **Cableado posterior**: no se lee gestión tras bandeja en vista
   trasera; conexiones modulares de la fuente no visibles.
8. Caso/cooler caen a procedural en captura local si el GLB tarda
   en parsear (SwiftShader); en preview con 190 GLB debe
   reverificarse en hardware real.

## Correcciones aplicadas en rama temporal (sin desplegar)

- Causas de omisión traducidas a español natural
  (`obstacleLabel` en studio.js): «Choca con un ventilador del
  radiador», «…con un módulo de memoria», etc. Etiquetas USB/audio
  frontales añadidas (antes «Cable del montaje»).
- Luz de relleno trasera neutra en viewer.js.
- Aviso de radiador: «en la caja Core/Line» (models.js).
- Tests 101/101. Captura después: banner corregido verificado en
  DOM y trasera algo más legible (el panel sigue casi negro: es
  material, no solo luz).

## Pendientes que NO resuelve esto

Omisiones Air/Vista/Max (router), RAM emisiva, Nano malla,
radiadores sin banco en Core/Line, cableado posterior legible,
benchmark físico RTX 5070/Huawei Iris Xe/iPhone, revisión
Gabriel/Roberto. Los 68 GLB PCM-022 resolverían terminales y
fundas en primer plano, no el router ni estos defectos de layout;
ver NS018-PCM022-023.md. `webDistribution=false`: no servir en
Cloudflare.

## NS019 · Después (mismos montajes/cámaras, sin desplegar)

Router premium: Air/Vista/Max/Nano 0 omisiones y 0 issues en los
montajes de auditoría; Core/Line solo omisión honesta de banco.
RAM RGB off desaturada, Nano malla perforada, trasera con detalle
procedural y bandeja retirable, UI sin vistas duplicadas ni
truncados, oclusión por primer opaco. Capturas:
`~/workspace/piezaclave-3d/ns018/auditoria-ns019/` frente a
`auditoria-valida/` (antes). SwiftShader = emulador; benchmark
físico y revisión Gabriel/Roberto siguen pendientes.
