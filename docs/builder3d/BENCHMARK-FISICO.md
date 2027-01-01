# Benchmark físico — instrucciones (Gabriel y Roberto)

Objetivo: medir el visor en hardware real. Las cifras locales son
SwiftShader (WebGL por software) y **no** representan ninguna GPU.

Dispositivos: RTX 5070 (PC), Intel Iris Xe (portátil), MacBook Pro M5,
iPhone 13 Pro.

## Pasos (5 minutos por dispositivo)

1. Abrir la preview con diagnóstico:
   `https://preview-pc-builder-3d.piezaclave.pages.dev/builder3d/?debug=1`
2. Elegir montaje **B premium**. Girar 30 segundos, zoom dentro/fuera.
3. Cambiar calidad ULTRA → MEDIA → BAJA → AUTO. Confirmar que en MEDIA
   todas las piezas GLB reaparecen (LOD1) y en ULTRA vuelve el detalle.
4. Cableado **Premium**, retirar frontal/trasero, puntos de conexión.
5. Montajes A compacto y C móvil.
6. Pulsar **Exportar diagnóstico JSON** y guardar el fichero por
   dispositivo (`diagnostico-rtx5070.json`, etc.).
7. Anotar a ojo: fluidez al girar, ventiladores visibles tras la rejilla,
   cables sin flotar ni atravesar piezas, cristal sin velo excesivo.

El JSON incluye FPS, percentiles de frame (p50/p95/p99), draw calls,
triángulos, memoria de geometrías/texturas, caché GLB, primer render,
tiempo de sustitución, resolución, calidad/LOD y montaje. No contiene
datos personales.

## Criterio de publicación

No publicar a producción hasta: prueba en los cuatro dispositivos,
revisión visual de Gabriel y Roberto, y Actions resuelto por Roberto
(Billing → Actions). La fusión a `main` requiere autorización expresa
y separada.
