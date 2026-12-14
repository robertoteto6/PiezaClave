# Night Shift 001 · Visor experimental

## 1 · Anclajes y recorridos

Inicio en 1833cbe tras 3fe8b38 y 44531bf. El commit concurrente 063cb29 quedó incorporado en 2e6b9dd. Se conservan las reglas de fidelidad de ventiladores y de 16 pines. La salida parte de gpuPowerPorts tanto para la carcasa como para los mazos. Se omite el hilo auxiliar que no tenía terminal.

El techo del compartimento se divide alrededor de aberturas calculadas. Las rutas se redondean antes de verificar todos sus tramos contra cajas dilatadas por el radio. La malla usa exactamente los mismos anillos. Se incluyen torre, depósito, ventiladores, bandeja, paneles, fuente, bahías y placa. Un mazo inseguro se omite entero y se cuenta en el visor. Se esconden conexiones mientras se desmontan las piezas. Los pequeños detalles decorativos, accesorios y cruces entre hilos no se certifican. Es una escena ilustrativa.

35 pruebas del visor correctas con Node 24, incluyendo 135 combinaciones de formatos, gráfica, RAM alta, AIO y longitudes de fuente, además de la matriz anterior. Captura base local en Intel Iris Xe con 1444 llamadas, 100348 triángulos y 732 geometrías. La captura del primer prototipo motivó reducir la abertura de la tapa.

## Diagnóstico independiente

La comprobación inicial de 1833cbe falló en dos reglas GPU recuperadas y dos pruebas de exportación. En copia aislada de main 655c6af también fallan las dos pruebas portables con CRLF. Con LF pasa la de recursos externos y persiste la aserción de logo incrustado de performance.test.js en esa revisión. El reemplazo de AdSense de scripts/build.mjs exige LF. No se toca la exportación ni se sincroniza a ciegas el cambio posterior de logo de main.

La primera preview de Cloudflare estaba verde. GitHub Actions no inició el trabajo por una restricción de facturación comunicada en la anotación del check. Sin cambios de cuenta, CI o producción.

## Reanudación

Continuar con geometría, materiales y rendimiento. Comprobar la rama PCM-013 por GitHub al cerrar los bloques. No se encontró todavía al integrar el cableado. Presupuesto adicional de 0 €.
## 2 · Escena y navegación

Cloudflare confirmó 96f6445 en https://f87668c0.piezaclave.pages.dev/builder3d/ y se cargó en Chrome. Sin rama pública de intercambio PCM-013 en este checkpoint.

La escena usa geometría instanciada por pieza, aspas contenidas en el aro, filtro superior abierto, detalles de PCB, RAM, torre, GPU y un entorno PMREM recuperable. La selección de Interior oculta el lateral y centra la cámara. Las etiquetas se distribuyen en los márgenes. En el montaje inicial se ofrece el panel de acero retirado. Se corrigió el solape de los ventiladores de GPU con el PCB real detectado en esa configuración. Ver COBERTURA-DIMENSIONAL.md.

En la prueba de 36 cambios rápidos sobre la Intel Iris Xe, la última escena quedó con 728 llamadas, 383 geometrías y 25 texturas. Se recuperó el contexto WebGL y se comprobaron etiquetas hasta 320 px. La prueba integrada con SwiftShader pasó en móvil y escritorio antes de añadir las fichas del fabricante. Pendiente repetir la suite final y comprobar GLB.

## 3 · Intercambio GLB

Cloudflare confirmó 2b49b7d en https://28659964.piezaclave.pages.dev/. Se capturaron el configurador y el modo interior en escritorio y móvil. La referencia PCM-013 no está disponible por GitHub en esta comprobación. Ver HANDOFF-CODEX.md. El cargador rechaza datos no soportados, conserva la jerarquía y comprueba la licencia local y el hash antes de aceptar un modelo. Los ensayos incluyen una carga con ejes transformados y recuperación desde caché. Pasan 40 pruebas del visor.

La exportación de la base común 28c1670 sin el visor falla también en la aserción de favicon externo con LF. La rama experimental mantiene una URL absoluta al favicon en datos estructurados. En main la exportación cambió y el test falla en el logo. No se ha alterado ninguna de esas comprobaciones. Pendiente completar la última pasada, capturas, demo y métricas.

## 4 · Cierre y reanudación

El despliegue de 62ffa59 se confirmó en https://8d344dcd.piezaclave.pages.dev/. La revisión reveló que la placa quedaba detrás de la bandeja al separar el equipo. Se redistribuyeron las ocho piezas y se dejó el bastidor en la caja al retirar el lateral. La ventana del cubrefuente muestra ahora la propia fuente, que sale con su etiqueta al desmontarla. Las sombras se reutilizan en reposo. Se añadió la comprobación de navegación por teclado de pestañas y el resumen estático en ausencia de WebGL.

### Validación

- Node 24.24.0 instalado en la zona local ignorada, sin tocar las dependencias del repositorio. Pasan las 40 pruebas builder3d. En npm run check con la plantilla LF de Git pasaron 284 de 285 pruebas. Único fallo de favicon en la exportación portátil. La plantilla local volvió a su estado original CRLF. Con CRLF hay además un fallo conocido de retirada del script externo. No se editaron el exportador ni sus pruebas.
- Playwright en Chrome, e2e/builder3d.mjs, pasó en escritorio y móvil con SwiftShader. Incluye la carga diferida de Three.js y GLB, apertura y cierre, cambio de preset, selección, etiquetas, pestañas con flechas y alternativa sin WebGL. Es una prueba funcional. No acredita la velocidad de un teléfono.
- e2e/builder3d-stress.mjs pasó en Intel Iris Xe con 36 sustituciones rápidas, 8 etiquetas visibles sin solape a 1360, 390 y 320 px, restauración de WebGL y destrucción del canvas. Tras estabilizarse quedaron 390 geometrías y 25 texturas en esa prueba. No se ha realizado una auditoría completa con lector de pantalla.
- Datos en night-shift-metrics.json. Comparativa en Chrome sin interfaz sobre Intel Iris Xe mediante D3D11, visor de ejemplos con torre y GPU dual, sin lateral. Mismo tamaño CSS y giro automático. La resolución interna nueva parte de un factor superior para mejorar nitidez. En movimiento se pasó de 1444 a 744 llamadas y de 100348 a 90442 triángulos. Los buffers de atributos, índices e instancias distintos suman 1185980 bytes frente a 1706952. No es memoria total de vídeo. En reposo se midieron 435 llamadas. El objetivo de 80 para un futuro activo GLB completo no se alcanza con el conjunto procedural.
- Cuatro intervalos de giro con 116, 120, 120 y 120 fotogramas enviados por segundo en local. Antes se observaron 113, 120, 120 y 120 en preview. No se atribuye mejora de FPS. Son contadores del renderizador, no fotogramas físicos presentados en pantalla. El primer fotograma se observó en unos 1,81 s en local. La carga del documento y la primera renderización son medidas distintas.
- Se generaron capturas y una demostración MP4 local sin sonido en local-data/night, fuera de Git. Se comprobó su decodificación con Chrome.

### Pendiente

La preview se mantiene en https://preview-pc-builder-3d.piezaclave.pages.dev/ y la prueba independiente en /builder3d/. Comprobar la referencia de PCM-013 antes de reanudar la incorporación de recursos. Hasta ahora no se ha podido obtener la rama prevista. Ningún modelo de terceros incorporado. Los mazos del frontal que chocan con la GPU del montaje inicial se omiten con aviso. El siguiente paso es documentar cabeceras y pasos tras la bandeja. Los accesorios y cruces entre mazos no se validan entre sí.

La rama principal sigue en 655c6af. Antes de sincronizarla conviene resolver en origen el contrato de exportación del logo y ensayar en una copia aislada la incorporación de los cambios de marca junto con la exclusión de Three.js del HTML portátil. No se ha actualizado main ni publicado en producción. No se han modificado DNS, cuentas ni facturación. Coste adicional de 0 €.
