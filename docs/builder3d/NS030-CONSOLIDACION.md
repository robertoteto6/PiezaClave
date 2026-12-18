# NS030 — Consolidación y pulido integral (checkpoint 18/12/2026)

Rama `ns030/consolidacion` desde NS029 `21c9edc`. Sin funcionalidades
nuevas, sin main/producción, sin activos labOnly, previews
NS027/NS028/NS029 intactas.

## Cierre NS029 verificado

Cloudflare sirve el commit AIO en la preview NS029: el `adapter.js`
servido contiene el marcador `NS029 P0 AIO` (verificado 18/12/2026
18:32 CET). La propagación de `699fff5` ya no está pendiente.

## Auditoría integral

198 combinaciones (9 cajas × 11 refrigeraciones × standard/premium)
con `planCables` + `validateCableRoutes` + `validateBuildDimensions`,
más validación visual en Chromium/SwiftShader (simulada, no física)
de Air+AIO360 blanca/grafito/pro, AIO240, plantilla premium y
montaje por defecto, antes/después misma cámara.

## Defectos corregidos

| Defecto | Causa | Solución | Prueba |
|---|---|---|---|
| Plantilla premium sin mazos GPU ni fan-rear | Barriga del mazo GPU (13–14 mm) cruzaba el cristal con riseX=-94; nacimiento fan-rear dentro del marco | Barriga topada por holgura real al cristal; pie del 2º mazo fuera del cristal; fan-rear sale por encima del marco si nace dentro | `test/ns030-consolidacion.test.mjs` |
| Caja genérica (bahía 3,5") sin mazo GPU | Punto de suelo del tramo bajo dentro de la jaula de bahías | Tramo bajo por detrás de la jaula y subida por corredor del cristal | idem |
| Caja genérica + AIO sin tubos (`hose:pump`) | Corredor de manguera pegado a la caja de la bomba | Corredor 8 mm hacia el cristal | idem |
| Recuadro naranja GPU ocupaba toda la caja | Malla fusionada por color de vértice con accesorios lejanos | Recorte x/z del helper a la envolvente real de la tarjeta | captura antes/después |
| Mazo GPU 12V leía como manguera gruesa | Hebras r2,7 sección 5,2×5,6 | Hebras r2,2 sección 4,6×5,0 | captura |
| Tests del repo no ejecutables | Importaban `../push/public/builder3d/...` (staging local) | Importan `../public/builder3d/...` | suite local 89/89 |

## Evidencia de Gabriel (18/12/2026 18:41 CET)

Dos capturas reales de la preview: Air + GPU triple grafito 316,
bloque CPU con racores sin tubos visibles, cable fino superior
suspendido, mazo GPU grueso y recuadros de selección enormes.
En local (SwiftShader) la misma combinación Air+AIO360 blanca monta
los dos tubos (17 recorridos, 0 omisiones) antes y después de NS030;
la desaparición en su sesión no se reprodujo con selección inicial,
modo premium ni RAM×4. Queda como defecto abierto a reproducir con
su montaje guardado exacto (posible estado guardado/calidad/cambio
de pieza en sesión). No se da por resuelto.

## Rendimiento Core

`planCables` Core es el más rápido de las 9 cajas (media 1,5 ms);
en SwiftShader NS029: Core 114 draw calls / 151k triángulos /
renderMsEma 53, mejor que Max/Vista/Nano. Sin regresión localizada;
benchmark físico Huawei/iPhone sigue pendiente (protocolo NS029).

## Pendientes abiertos

- Tubos AIO ausentes en la sesión real de Gabriel (sin reproducir).
- Conector fino suspendido junto al disipador (cabeceras GLB ≠
  boardHeaders) y bucle SFX Nano: siguen abiertos de NS029.
- Compacta procedural + AIO frontal 240: hose/front-audio omitidos
  por RAM; aio-control-usb por VRM. Declarado, no maquillado.
- Bend de manguera <30 mm en algunos bancos (glb/max/vista):
  radios 17–30 mm en la entrada al radiador.
- Checks globales 571/571 sin clon completo autorizado.
- C6 físico Huawei Iris Xe / iPhone Safari sin ejecutar.
- Confirmación Noctua plataforma monetizada; ABS-017 sin adjuntar.

## ABS-024B (Gemini) — referencia AIO verificada 18/12/2026

Solo referencia documental; no se aplica a componentes genéricos ni
se extrapola entre SKUs. Sin radio mínimo de curvatura numérico
confirmado: la heurística de curvatura es solo visual y nunca
bloquea compatibilidad.

| Producto | Tubos | Fuente verificada |
|---|---|---|
| ARCTIC Liquid Freezer III 360 | 450 mm, Ø ext 12,4 / int 6,0 mm; radiador 398×120×38 mm | arctic.de (oficial) |
| NZXT Kraken Plus 360 | 420 mm; radiador 401×120×27 mm | nzxt.com (oficial) |
| Corsair iCUE LINK TITAN 360 RX | 450 mm; radiador 396×120×27 mm | corsair.com (oficial) |
| Corsair H150i Elite Capellix XT | 450 mm; radiador 397×120×27 mm | ficha Corsair reproducida en retail |
| Lian Li Galahad II | 385 mm según ABS-024B | sin verificar en fuente oficial en esta sesión: no aplicar |

## ABS-023 (OpenCode, base NS028 f2bfd8e) — estado en NS030

| Hallazgo ABS-023 | Estado en NS030 |
|---|---|
| hose omitido por ram-0 (RAM 4×58) | No reproducido en Air+AIO360 con RAM 4×58 (2 tubos, 0 omisiones); su fixture puede diferir. Abierto a reproducir con fixture exacto de OpenCode |
| hose omitido por fan:case-rear (caja GLB) | Corregido: nacimiento fan-rear fuera del marco; auditoría 198 combos sin esa omisión |
| gpu-power-0/1 omitidos por glass | Corregido: barriga topada por holgura al cristal (premium, genérica, GLB) |
| aio-top-0 ∩ aio-top-1 (aio280) | En Air el 280 no tiene banco y se declara incompatibilidad sin montar; intersección en cajas con banco 280 sigue abierta |
| Deriva 45 mm gpu-power-0-0 | Sigue abierta (decisión de ruta) |
| prefs.js/highlight.js sin runtime | Confirmado: no existen en el árbol NS030; enlace Studio sí lleva build completo (`?build=`), botón del visor solo calidad/cableado. Abierto |
| Ofertas caducadas 517/517 | El selector solo muestra precio con oferta vigente; sin feed nuevo, «Sin precio vigente» |
