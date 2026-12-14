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
