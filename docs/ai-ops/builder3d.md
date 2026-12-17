# Builder3D · ai-ops (ligero)

Verdad = GitHub. Preview `preview/pc-builder-3d` = NS017 `d3f0025`
(despliegue controlado 16/12). NS018 `ec3a1d8` en rama temporal
`ns018/studio-cable-engine`, sin desplegar. NS019 en rama temporal
`ns019/studio-overnight` desde NS018 válido (checkpoint 149 local,
push pendiente de aprobación de Gabriel; detalle en
`docs/builder3d/MUSE-STATUS.md` §14 y borrador de informe final
NS019); sin main/producción/PR #353/Cloudflare sin autorización
expresa separada.

Reglas: un solo escritor; `docs/builder3d/MUSE-STATUS.md` checkpoint;
tests builder3d antes de cerrar; capturas SwiftShader = emulador, no
benchmark físico; 190 GLB experimentales, 0 comerciales; PCM-022
`webDistribution=false` nunca en web; sin inventar medidas/precios/
compatibilidad; validadores no se relajan para maquillar omisiones.
NS019 checkpoint 64-67 local: soporte antisag GPU GLB larga,
blanco Core rebalanceado, níquel/backplate mates, soporte en una
cubeta de fusión. Capturas auditoria-ns019ap/aq/ar (SwiftShader
emulador): Max/Nano/Vista/Core 26/15/23/17 rutas, omisiones solo
2 AIO sin banco Core, calls 128/111/116/122. Tests 147/147.
Push pendiente de aprobación; sin despliegue/main/producción.
Checkpoint 68-71 local: antisag fino grafito GLB+procedural,
ranuras cubrefuente grafito suave, backplate GLB mate sin
hotspot, luz interior reforzada solo Nano (<340 mm).
Capturas auditoria-ns019as (SwiftShader emulador):
Max/Vista/Nano/Core 26/23/15/17 rutas, omisiones solo 2 AIO
sin banco Core, calls 128/116/111/122. Tests 148/148.
Push pendiente de aprobación; sin despliegue/main/producción.
Checkpoint 72-78 local: fusión sin nombre GLB, mates
procedurales (roughnessMap), trim titanio Core, lamas
superiores .06, peine/manga GPU ceñidos, detalle Nano mate.
Capturas auditoria-ns019au (SwiftShader, GLB settled):
Max/Vista/Nano/Core 26/23/15/17 rutas, omisiones solo 2 AIO
sin banco Core, calls 128/117/112/122. Tests 149/149.
Push pendiente de aprobación; sin despliegue/main/producción.
Checkpoint 79 local: draw calls Max 128->100, Vista 117->87,
Nano 112->101, Core 122->104. Tests 149/149. Push pendiente
de aprobación; sin despliegue/main/producción.
Checkpoint 80-82 local: filtro superior Nano, detalle lateral
GPU GLB, frontal Core .62. Capturas auditoria-ns019aw
(SwiftShader): calls Max/Core/Nano/Vista 102/106/103/89,
rutas 26/17/15/23, omisiones solo 2 AIO Core. Tests 150/150.
Push pendiente de aprobación; sin despliegue/main/producción.
Checkpoint 83-86 local: panel Nano .14 mate, frontal Core
.47, antisag telescópico, blanco procedural mate. Capturas
auditoria-ns019ax (SwiftShader): calls Max/Core/Nano/Vista
102/106/103/89, rutas 26/17/15/23, omisiones solo 2 AIO
Core. Tests 151/151. Push pendiente de aprobación; sin
despliegue/main/producción.
Checkpoint 87-92 local: lamas mount/filter .07, panel Nano
.09, trim titanio en mount_front/fasteners/io, bandeja
negra legible, cubrefuente blanco .6, velos Nano suelo y
bandeja (x=trayXMm-3). Capturas auditoria-ns019ay/az3
(SwiftShader): calls Max/Core/Nano/Vista 102/107/108/88,
rutas 26/17/15/23, omisiones solo 2 AIO Core. Tests
154/154 (checkpoint 93-97). Push pendiente de aprobación; sin despliegue/
main/producción.
Checkpoint 98-99: ventilador trasero a la izquierda del escudo
E/S, rejilla al radio real (no 124 fija), banco inferior Vista
3x120 (case-bottom + rutas fan-bottom) y antisag sobre su marco.
Capturas auditoria-ns019bb/ (SwiftShader): calls
Max/Core/Nano/Vista 102/107/108/92, rutas 26/17/15/26,
omisiones solo 2 AIO Core. Tests 155/155 (checkpoint 98-99).
Push pendiente de aprobación; sin despliegue/main/producción.
Checkpoint 100-106: banco Vista cables pegados al marco, 12V
dia 8,4, perfil bajo Nano height 44,5 + ruta cooler-fan propia
(CPU_FAN borde superior), aletas GPU longitudinales, mangas
elipticas/velcro 9, zapata antisag estrecha. Capturas
auditoria-ns019bc/ (SwiftShader): calls 101/106/105/91, rutas
26/17/15/26, omisiones solo 2 AIO Core. Tests 157/157.
Cooler Nano sigue procedural (fallback pf_low por localizar).
Push pendiente de aprobacion; sin despliegue/main/produccion.
Checkpoint 107-111: pf_low GLB en Nano (base especular
corregida), specs GPU 228/304 + SFX, rama SFX frontal, doble
en gpuFansFromName, pasacables GLB, apoyos deduplicados.
Capturas auditoria-ns019bd/be (SwiftShader): calls
102/95/76/92, rutas 26/17/17/26, omisiones solo 2 AIO Core.
Tests 158/158. Push pendiente; sin despliegue/main/produccion.
Checkpoint 112-121: detalle Nano sobre GLB asentado, SFX mate,
12V sin asa (64 sobre GPU), PCIe Nano cenido, seleccion visible,
bracket trasero, UI baja compacta, Nano movil .42. Capturas
auditoria-ns019bg/bh/bi SwiftShader: calls 81/95/102/92/94/95,
rutas 17/17/26/26/23/17, omisiones solo 2+2 AIO Core/Line.
Tests builder3d 160/160. Push pendiente; sin despliegue/main/
produccion.
Checkpoint 122-128: seleccion UI=3D al arrancar/cambiar
chasis + bounds sin antisag, peine ATX 24x12, AIO sin banco
sin bomba fantasma, diagonal Nano fuera, trasera disco-hueco/
bracket ventilado/sin gofre, borde ranura a ras, rubber
oscuro, Personalizado entero, acciones movil misma altura.
Capturas auditoria-ns019bj SwiftShader: calls
103/91/82/93/95/91, rutas 26/17/17/26/23/17, omisiones solo
2+2 AIO Core/Line. Tests builder3d 161/161. Push pendiente;
sin despliegue/main/produccion.
Checkpoint 129-135: P0/P1 rendimiento (marcadores
instanciados, 1 diagnosticData/sync, hojas moviles inert
setSheet, rebuild cables ventana 140 ms, raycast proxies
muestreados) + trim Core/mangueras Air/Nano SFX/mazos Max
escalonados/12V panza. Capturas auditoria-ns019bk
SwiftShader: calls 103/91/82/93/95/91, rutas
26/17/17/26/23/17, omisiones solo 2+2 AIO Core/Line,
rebuilds 2-3/carga. Tests builder3d 162/162. Push
pendiente; sin despliegue/main/produccion.
Checkpoint 136-138: pick AABB dos fases, filtro puertos
gpu/cooler, getters ligeros Studio. Capturas
auditoria-ns019bl SwiftShader. Tests builder3d 163/163.
Push pendiente; sin despliegue/main/produccion.
Checkpoint 139-145 local: firma anti-rebuild, cotas
compartidas, honestidad montaje/encaje, inspeccion visible,
radiador aleteado, etiqueta anclada y labio de ranura.
Capturas auditoria-ns019bm/bm2/bm3 SwiftShader. Tests 164/164.
Push pendiente de aprobacion; sin despliegue/main/
produccion/PR #353.
Checkpoint 146-149 local: ATX24 abierto en z + manga
orientada, mazos PCIe 7,0x3,4, mangueras trenzadas 30x3,
marco Nano segmentado. Capturas auditoria-ns019bn/bn2
SwiftShader: rutas 26/17/17/26/23/17, omisiones solo 2+2
AIO Core/Line, calls 105/91/82/95/97/91. Tests 165/165.
Borrador informe final en MUSE-STATUS.md. Push pendiente
de aprobacion; sin despliegue/main/produccion/PR #353.
Checkpoint 150-153 + cierre NS019 17/12 ~09:19 CET:
ATX24 dy8,5 sin mangas por hebra, Nano comba frontal,
mangueras 12 seg, GPU Max pie -28; adapter.js
reconstruido tras borrado por script (equivalente segun
tests/capturas, no byte-identico, revisar). Auditoria
final auditoria-ns019-final SwiftShader: 6 chasis +
trasera Vista/Max/Nano + movil Nano/Vista, rutas
26/17/17/26/23/17, omisiones solo 2+2 AIO Core/Line,
calls 105/91/82/95/97/91, 0 errores consola, sin
overflow. Tests builder3d 166/166. Informe final en
MUSE-STATUS.md. Push pendiente de aprobacion de
Gabriel; preview NS017 d3f0025; sin despliegue/main/
produccion/PR #353. npm check completo pendiente sobre
arbol pusheado (snapshot sin public/piezas.webp).
NS020 17/12: preservacion+SHA256, HEADs main 0959724 /
preview d3f0025 / ns019 badb94a, arco Nano reaplicado,
socket real Nano, SATA limpio, elipse 12V circular,
tests 172/172 con builder3d-ns020.test.js.
NS020 Noctua: 3 productos autorizados (NH-U12A/NH-L12S/
NF-A12x25 G2), comercial pendiente, ficha NOCTUA-AUTORIZACION.

## NS021 17/12/2026
Laboratorio privado PCM-023/Noctua integrado solo-metadatos
(lab-assets.js, 84 entradas), GLB fuera de public/, dev-server con
BUILDER3D_LAB_DIR, prefs.labAssets opt-in, derechos experimental sin
web/comercial, tests 178/178. Sin despliegue/main/PR353/ZIP público.
