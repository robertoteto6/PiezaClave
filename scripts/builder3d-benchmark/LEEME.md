# Reproducir ABS-008

El arnés usa Node.js y un navegador Chromium ya instalados. Requiere el paquete NS022 extraído mediante el ZIP de SHA-256 `c3b86fe1da5de607f517a25da4d90b36e335e6b51e7c60bf1ba3895e437c454d`. En una copia aislada de las evidencias, arranca el servidor desde su carpeta raíz.

```powershell
node .\codigo\servidor-auditoria.mjs 'RUTA-ABSOLUTA-AL-PAQUETE-EXTRAIDO' 4198
```

Abre `http://127.0.0.1:4198/` en el Huawei con WebGL acelerado. Mantén la pestaña en primer plano y pulsa el botón de ejecución. La prueba rechaza navegadores que ocultan la identidad de la GPU y ventanas de medición que pierden visibilidad o actividad. Tras completar el ensayo, `http://127.0.0.1:4198/?controles=1` ejecuta los dos controles de navegación con configuraciones inválidas. El arnés escribe resultados y capturas junto a la carpeta `codigo`. Ejecuta `node .\codigo\resumir.mjs` para regenerar el CSV y verificar los entregables.

`servidor-auditoria.mjs` sirve únicamente en localhost y añade una referencia a `early.js` a la respuesta HTML, antes de que arranque el módulo del visor. Los archivos originales del visor permanecen intactos. `harness.mjs` envuelve la instancia local de `renderer.render` solo durante las ventanas instrumentadas y restaura el método al terminar. El JSON registra los cuatro campos de cada muestra en el orden indicado por `framesRecordSchema`. Las listas de RAF, GPU y llamadas efectivas tienen ámbitos distintos.

Los controles no fuerzan una pérdida real de contexto. El arnés registra eventos, errores JavaScript, mensajes de consola de nivel error y valores WebGL observados por muestreo. El conteo de renders representa envíos de trabajo con geometría verificable y se contrasta con el contador interno de Three.js. Confirmar qué frames presenta físicamente el compositor requeriría una traza independiente.

El archivo `logs/ejecucion-abs008.ndjson` conserva también los intentos previos rechazados. El subdirectorio `ABS-007` contiene una copia de los entregables originales.

## NS023
Arnés reutilizado tal cual (método ABS-008) con selector de resolución
(880×614 histórico, 1280×720, 1600×900, 1920×1080, ventana completa) y
botón de pantalla completa; el JSON registra el modo. Limitaciones
heredadas: la validación física fue a 880×614 Ultra, pantalla 60 Hz,
sin temperatura de unión ni Lighthouse; FPS = renders efectivos
enviados por el motor, RAF se registra aparte y la presentación
física no se observa.
