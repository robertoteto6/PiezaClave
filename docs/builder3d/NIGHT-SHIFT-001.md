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