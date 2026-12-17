# ABS-008 · Validación gráfica física de NS022

17 de diciembre de 2026. **NS022 supera la validación gráfica de Max y Vista en el Huawei y aporta evidencia suficiente para continuar con NS023 dentro del alcance ensayado.** Las 12 pasadas cumplieron ≥55 FPS medianos y ≥40 FPS en el percentil 1. No se observaron pérdidas de contexto ni errores gráficos o JavaScript en las pasadas aceptadas. Las cuatro capturas conservan la composición, con diferencias leves de detalle y sombreado. En el tamaño de visor probado, los FPS corresponden a renders con geometría enviados por el motor. La presentación física de esos fotogramas queda fuera del alcance de la medición.

| Configuración | Pasadas | FPS medio | FPS mediano | FPS p1 | Peor p1 | Intervalo p95 / p99 | Triángulos | Draw calls | GPU mediana | Carga estable |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Max LOD0 ultra | 3 | 119,57 | 120,48 | 89,29 | 84,75 | 9,5 / 11,2 ms | 262.252 | 105 | 4,63 ms | 2,48 s |
| Max LOD1 media | 3 | 119,08 | 120,48 | 91,74 | 86,96 | 9,3 / 10,9 ms | 95.176 | 94 | 4,11 ms | 2,40 s |
| Vista LOD0 ultra | 3 | 119,42 | 120,48 | 95,24 | 91,74 | 9,0 / 10,5 ms | 262.858 | 95 | 4,94 ms | 2,51 s |
| Vista LOD1 media | 3 | 119,01 | 120,48 | 90,09 | 88,50 | 9,2 / 11,1 ms | 98.826 | 84 | 4,36 ms | 2,42 s |

Cada fila resume las medianas de tres repeticiones salvo «Peor p1». Las 240 muestras GPU fueron válidas y ninguna consulta quedó pendiente. LOD1 redujo los triángulos un 63,7 % en Max y un 62,4 % en Vista. La mediana del tiempo GPU bajó un 11,1 % y un 11,8 %, respectivamente. La mediana de FPS se mantuvo, cerca de la cadencia RAF disponible. El p1 mejoró en Max y bajó en Vista. Estos datos no justifican reducir LOD0 por defecto en este equipo.

Durante la carga se observaron entre 2 y 4 long tasks y entre 90 y 214 ms de bloqueo calculado como exceso sobre 50 ms. Hubo cero long tasks observadas durante calentamiento y medición. El heap JS observado osciló entre 44,3 y 341,2 MiB. La memoria usada del sistema osciló entre 12.792 y 13.565 MiB, con otros procesos incluidos. Los puntos de memoria son instantáneas y no permiten atribuir el crecimiento al visor.

## Controles y sobrecarga

- Con la escena visible, el arnés contó 172 renders efectivos y 172 callbacks RAF en 1,46 s. Al sacar la escena de campo con la pestaña activa, contó 0 renders y 176 RAF durante otros 1,46 s.
- La validación de preparación rechazó un estado de prueba con un GLB pendiente y sin geometría GPU. En una segunda prueba se cargó realmente un Max sin GPU y se rechazó antes de abrir cualquier ventana de medición. Se cargó también Vista LOD1/media cuando se esperaba Max LOD0/ultra y se rechazó por chasis, calidad y LOD.
- En Max LOD0 se compararon cuatro ventanas de unos 4 s, en orden A/B/B/A. El contador propio de Three.js midió 119,895 y 118,163 renders/s sin envoltorio ni consultas GPU, frente a 116,598 y 119,823 con ambos activos. La media pasó de 119,029 a 118,211 renders/s, una diferencia del −0,69 %. Las tasas se solapan y el ensayo breve no resuelve efectos pequeños. El presupuesto de CPU de los renders y la comprobación de visibilidad se registran en el JSON por separado.

## Evolución térmica

No se observó una caída sostenida entre las pasadas 1 y 3. La media de FPS por configuración varió entre −1,08 % y +0,26 %. La mediana GPU empeoró un 5,57 % en Vista LOD0 y mejoró en las otras tres configuraciones. El p1 bajó hasta un 6,67 % en un caso y todos los casos conservaron margen sobre 40 FPS. Windows expuso una sola zona ACPI (`\_TZ.TZ00`), estable en 301 K (≈27,85 °C), con límite pasivo informado del 100 %. Esa zona no identifica la unión de CPU o GPU. La evidencia descarta una degradación sostenida observable en este ensayo corto, con atribución térmica limitada por la telemetría disponible.

## Auditoría y método

El ejecutor de ABS-007 contaba callbacks de `requestAnimationFrame` en el iframe. NS022 puede omitir el render cuando el escenario queda fuera de vista, la pestaña se oculta o se pierde el contexto. La tabla del ejecutor crecía sobre el iframe. La espera anterior aceptaba un contador positivo estable sin verificar activos ni identidad. Se preservaron el JSON, CSV y el informe de ABS-007 en `ABS-007`.

El arnés nuevo abre cada configuración en un documento fresco, comprueba los nueve identificadores de selección contra el estado de Studio y los ocho grupos físicos contra el diagnóstico y la geometría. Exige coincidencia entre los GLB solicitados por el registro y los instalados en la escena, incluido ID, versión efectiva por ID/LOD y hash expuesto por el registro. Comprueba el LOD de los activos principales de GPU y caja, ausencia de cargas pendientes, estabilidad mínima de 1,4 s y ausencia de animaciones de sustitución. Hay geometría procedural prevista en las categorías sin un GLB registrado para ese montaje. El CPU tenía 132 triángulos en los dos niveles. Se guardó la lista de ventiladores y de GLB de cada componente. Las preferencias comprobadas incluyen cristal, RGB, cableado, fondo e iluminación.

En cada ventana se calentó con la órbita nativa durante 5 s y se midió durante al menos 20 s. El arnés contabiliza cada retorno de `renderer.render` que dejó llamadas de dibujo y triángulos positivos, y contrasta el total con `renderer.info.render.frame`. Guarda los intervalos entre esos renders y el tiempo de CPU dentro de la llamada, independiente del cronómetro GPU. También registra RAF de forma separada. El término «FPS efectivos» describe envíos de trabajo de render, con geometría confirmada. La prueba no observa directamente el compositor ni la presentación en la pantalla. Por eso una cadencia de envío próxima a 120 Hz puede coexistir con los 60 Hz informados por WMI para la pantalla.

Se comprobaron actividad, geometría visible, tamaño del canvas y movimiento mediante muestras cada 750 ms y al principio y fin. También se monitorizaron cambios de visibilidad y pérdida de foco del navegador. Se recogieron eventos de pérdida o restauración de contexto desde antes de arrancar el visor, errores JavaScript, rechazos, errores de recursos, `console.error` y códigos devueltos por `gl.getError()` después de cargar y durante las ventanas. El muestreo de WebGL no permite descartar un código transitorio ya consumido por otro lector. Una escena inesperada, cambio de tamaño, ausencia de órbita, ventana insuficiente o error observado invalida la corrida.

El tiempo de GPU usa consultas asíncronas de `EXT_disjoint_timer_query_webgl2`, una aproximadamente cada 120 llamadas durante la medición. Se descartan resultados marcados como disjoint y se separan las consultas pendientes. El valor mide el trabajo gráfico de las llamadas muestreadas y no el intervalo entre fotogramas ni su presentación. Los triángulos y draw calls de la tabla son medianas de los contadores por render, sujetos a la cámara y al motor. La geometría estática por componente se conserva aparte.

## Entorno, carga y memoria

Huawei Windows 11 Home, Intel Core i9-13900H, 16 GB nominales, Intel Iris Xe y controlador 31.0.101.4502. Alimentación externa, plan Equilibrado. Chromium integrado con WebGL2 mediante ANGLE y Direct3D 11 sobre Iris Xe. Viewport de 694 × 782 CSS px, DPR 1,25. El canvas ocupó unos 677 × 473 CSS px. Los búferes de render nativos fueron 880 × 614 en ultra y 846 × 591 en media. Esta validación corresponde a ese tamaño y al equipo probado. El plan de energía permaneció como estaba y la prueba inicial en Brave se descartó porque el navegador ocultó el nombre del renderizador.

El JSON separa el primer render informado por el visor, el primer sondeo con geometría y la espera hasta la escena estable. Esta última incluye el periodo deliberado de estabilidad. La memoria del heap JavaScript se tomó antes y después de cada ventana, con memoria usada del sistema y recursos de Three.js como referencias diferentes. El navegador no proporciona aquí RAM privada del visor ni VRAM en bytes. El bloqueo observado es la suma del exceso sobre 50 ms de las long tasks de cada fase. No se encontró una CLI Lighthouse instalada. Los resultados de PerformanceObserver describen este escenario local y no constituyen una puntuación Lighthouse, su TBT de navegación ni una medición PageSpeed.

## Comparación visual

Se exportaron cuatro imágenes con perspectiva, iluminación neutra, cristal, RGB desactivado y la misma selección de componentes dentro de cada chasis. El ángulo fue equivalente entre los dos niveles y el radio de cámara fue idéntico dentro de cada par. Las imágenes se normalizaron a 1200 × 720 con márgenes comunes, a partir de los búferes nativos de cada calidad. Las capturas se hicieron fuera de la ventana cronometrada. El movimiento de ventiladores puede dar pequeñas diferencias de fase.

La silueta, colocación de la GPU, módulos RAM y recorrido general de los cables se mantienen en ambos chasis. Se observan diferencias leves de sombreado y detalle fino en ventiladores, rejillas y bordes, sin piezas ausentes ni degradación apreciable del montaje a esta escala. Como referencia descriptiva, el error medio RGB por canal fue de 1,865/255 en Max y 2,348/255 en Vista tras reducir las imágenes a 240 × 144, incluidos los márgenes. Esta diferencia mezcla geometría, sombras, muestreo y animación. El ensayo conserva los perfiles originales ultra/LOD0 y media/LOD1, por lo que la comparación no aísla el efecto del LOD.

![Comparación visual de Max y Vista](capturas/comparacion.png)

