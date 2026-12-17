# NS026 fase 2 · C6 físico (iPhone/Android) + benchmark Huawei 30 min

**Estado: instrucciones listas, medición NO ejecutada.** Nada de este
documento declara resultados físicos: Chromium emulado/SwiftShader no
es Safari ni Android reales, y renders efectivos ≠ RAF ≠ frames
presentados (lección ABS-008/NS023). C6 y el benchmark quedan
pendientes de hardware hasta que alguien ejecute esto y adjunte los
JSON resultantes.

Estadística pura: `public/builder3d/studio/benchmark-stats.js`
(`frameIntervalStats`, `summarizeRun`, `validateBenchmarkRun`).
Resumidor CLI: `scripts/builder3d-benchmark/ns026-resumir.mjs`.
Arnés previo reutilizable: `scripts/builder3d-benchmark/` (LEEME.md,
método ABS-008, selector de resolución y pantalla completa).

## 0. Preparación común

1. Servir el build exacto a probar en red local (anotar commit/build
   en cada pasada; sin build declarado la pasada se rechaza).
   ```powershell
   node .\scripts\builder3d-benchmark\servidor-auditoria.mjs 'RUTA-ABSOLUTA' 4198
   ```
   o el servidor de desarrollo del visor, siempre en `127.0.0.1`/LAN,
   nunca producción para medir.
2. URL de entrada móvil: `http://<host>:4198/builder3d/?mobile=1`
   (bandera reversible NS024; `?mobile=0` vuelve a escritorio).
3. Anotar por pasada: equipo, SO, navegador y versión, resolución
   CSS × DPR, build, hora, batería y si carga. Pestaña en primer
   plano durante toda la ventana; si se oculta, pasada inválida.
4. No declarar «FPS presentados» sin fuente de presentación (traza
   del navegador/compositor). Sin esa fuente se reportan renders
   efectivos y RAF por separado, etiquetados como tales.

## 1. C6 iPhone (Safari real)

Equipo de referencia: iPhone 13 Pro. Safari, no Chrome iOS (mismo
WebKit, pero se valida el navegador que usará el usuario).

1. Abrir la URL, esperar carga completa del montaje por defecto.
2. Gestos: órbita 1 dedo, pinch 2 dedos (sin salto al apoyar el
   segundo dedo — regresión C3), pan 2 dedos, 3 dedos congela y al
   volver a 2 recalibra sin salto. Zoom/pan por pasos en Vistas.
3. Hoja inferior: niveles 0/1/2 con tirador y toque, categorías,
   buscar (teclado no destruye la escena; VisualViewport), filtro
   «Encajan», elegir GPU y otra categoría (sustitución en 1 toque).
4. Modos: Presupuesto («Sin precios» con catálogo de ejemplo),
   Inspección (medidas, despiece, conectores, conexiones, airflow
   ilustrativo), Estética, Más (A/B: guardar A, cambiar pieza,
   ver diferencia; exportar JSON; abrir escritorio y volver con
   `?mobile=1` sin perder selección).
5. Guardar (botón guardar), recargar la página: la selección se
   restaura desde localStorage. Deshacer/rehacer tras 2 cambios.
6. Inmersivo (sin Fullscreen API), rotación a horizontal y vuelta,
   safe-area (notch/home indicator) sin controles tapados, controles
   ≥ 44 px, texto de input sin zoom automático (16 px).
7. VoiceOver: recorrer cabecera, categorías y lista; cada control
   anuncia nombre y estado (aria-pressed/current); mensajes
   aria-live al elegir pieza.
8. Contexto: bloquear pantalla 30 s y desbloquear; cambiar de app y
   volver. La vista se recupera o avisa («Vista 3D interrumpida»)
   sin quedarse en negro; registrar si hubo context lost/restored.
9. Registrar: vídeo o capturas por paso, errores de consola si los
   hay (Web Inspector remoto si hay Mac), y veredicto por paso
   (pasa/falla/no probado). Un paso no probado no se marca pasa.

## 2. C6 Android (Chrome real)

Misma lista que iPhone, con TalkBack en vez de VoiceOver, más:

1. Botón atrás del sistema: no debe perder el montaje sin avisar
   (anotar comportamiento real, no el deseado).
2. Barra de URL que se colapsa al hacer scroll/gesto: el lienzo no
   salta ni recorta la hoja inferior (dvh).
3. `performance.memory` puede existir en Chrome: si se captura heap,
   se registra como muestra; en Safari su ausencia es null honesto.

## 3. Benchmark Huawei 30 min (reproducible)

Equipo: portátil Huawei Windows 11, i9-13900H, Iris Xe, 16 GB.
Objetivo NS023/NS024: ≥ 55 FPS medianos y p1 ≥ 40 en el montaje de
referencia, sin bajar la calidad por defecto sin decisión expresa.

1. Enchufado, plan de energía equilibrado (anotarlo), navegador con
   WebGL acelerado por hardware (el arnés rechaza GPU oculta).
   Cerrar apps pesadas; anotar resolución y refresco de pantalla.
2. Carga en frío: recarga dura, medir `loadMs` hasta montaje estable
   (sin GLB pendientes) — 3 repeticiones, se reportan las 3.
3. Pasada larga 30 min con el arnés ABS-008
   (`scripts/builder3d-benchmark/harness.html`): montajes Max y Vista,
   LOD0/LOD1, órbita continua y cambios de pieza periódicos según el
   guion del arnés. Ventana en primer plano los 30 min.
4. Registrar por pasada (JSON `piezaclave-builder3d-benchmark-v1`):
   `device, browser, build, resolution, durationS, foreground:true,
   loadMs, renderIntervalsMs, rafIntervalsMs, memorySamplesMiB`
   (heap cada 30 s si existe), `contextLost, contextRestored, errors`
   y solo si hay traza de compositor: `presentedIntervalsMs` +
   `presentedSource`.
5. Context recovery controlado: forzar pérdida de contexto
   (extensión/devtools `WEBGL_lose_context` si está disponible) una
   vez por pasada y comprobar restauración sin recargar; si no se
   puede forzar, se anota «no probado», no se simula.
6. Estabilidad: sin errores JS, sin crecimiento de heap sostenido
   (comparar primera/última muestra y máximo), sin degradación de
   FPS entre el minuto 2 y el 28 (reportar ambos tramos).
7. Resumir y validar:
   ```powershell
   node .\scripts\builder3d-benchmark\ns026-resumir.mjs pasada.json 1800
   ```
   Código de salida 1 = pasada inválida como evidencia (motivos en
   `validation.errors`); no se corrige a mano para que pase.
8. Publicar junto al JSON: capturas del montaje medido y la tabla
   mediana/p1 por LOD, etiquetando renders/RAF/presentados sin
   mezclarlos. Temperatura de unión y Lighthouse solo si se miden.

## 4. Criterio de cierre

C6 se cierra con las dos listas ejecutadas en hardware real y
evidencia adjunta; el benchmark, con JSON válido de 30 min que pase
`validateBenchmarkRun(..., {minDurationS:1800})`. Hasta entonces:
**pendiente de hardware**, sin declarar físico.
