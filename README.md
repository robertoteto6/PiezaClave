# PiezaClave

[PiezaClave v1.0](https://piezaclave.pages.dev/#real-builder) permite montar un PC de gaming con fichas oficiales, comparar componentes y revisar incompatibilidades antes de guardar o exportar la selección. No muestra ofertas de compra verificadas. El simulador separado usa exclusivamente datos ficticios.

## Probar

- **Sin instalar nada:** descarga la vista HTML de la demo y ábrela en un navegador de escritorio. Si el visor de archivos del móvil no ejecuta JavaScript, usa el navegador o la versión servida.
- **Con el código:** en la carpeta del proyecto ejecuta `npm start` y abre `http://localhost:8080`. Requiere Node.js, pero el servidor local no necesita dependencias externas.
- **Para desarrollar o verificar:** usa Node.js 24 (24.15 o posterior) y ejecuta `npm ci` y `npm run check`. El entorno también admite Node.js 22.22.2 o posterior de la rama 22.

## Pruebas en navegador real

Después de `npm ci`, ejecuta `npm run test:browser:install` para descargar Chromium dentro del proyecto y `npm run test:browser` para lanzar las pruebas. No es necesario arrancar el servidor a mano. Si ya hay un Chromium de Playwright instalado en otro lugar, se puede indicar con `PLAYWRIGHT_BROWSERS_PATH`.

La suite comprueba escritorio (1440 px) y vistas móviles emuladas (320 y 375 px): selección, aviso de incompatibilidad, presets, presupuesto y navegación con teclado. No sustituye una revisión visual en Safari o en un dispositivo real. GitHub Actions ejecuta estas pruebas además de `npm run check`.

## Qué puedes hacer

Si es tu primera vez, elige un montaje de ejemplo: las tarjetas muestran plataforma, memoria de vídeo y coste simulado con envío. Luego ajusta el presupuesto y modifica las piezas.

- Elegir ocho tipos de piezas con tarjetas que muestran especificaciones y coste ilustrativo entregado. Busca por nombre, categoría o especificación (por ejemplo, AM5 o 32 GB) sin cambiar tu montaje.
- Ver antes de elegir qué conflictos nuevos introduciría una pieza. Puedes ocultar esas alternativas sin perder la selección. Los avisos de la cesta enlazan a los componentes implicados y ofrecen una sustitución directa cuando resuelve el conflicto sin introducir otros. Prueba cambiar a la CPU AM5 del preset equilibrado.
- Si no sabes qué elegir, pedir un montaje de ejemplo compatible para tu presupuesto. Prioriza el nivel de gráfica y procesador, y puedes revisarlo antes de aplicarlo.
- Cambiar presupuesto y comparar cuánto se ahorra repartiendo la cesta frente a la mejor tienda única. Cada opción desglosa las piezas, los portes y el número de envíos; las cestas incompletas no muestran un total. En el resumen del montaje puedes saltar directamente a la pieza que quieras cambiar.
- Guardar hasta seis montajes con nombre y presupuesto en el navegador, además de recuperar automáticamente el último montaje activo. Al servir la aplicación por HTTP/HTTPS puedes generar un enlace con la configuración. Los enlaces de localhost solo funcionan en tu equipo. Para llevar el montaje y el presupuesto a otro navegador sin depender de un enlace, usa **Descargar montaje** e **Importar montaje**. El archivo se lee localmente: no se sube a ningún servidor.
- Ordenar premontados por similitud o precio y ver la diferencia frente al montaje por piezas. La similitud no estima FPS ni garantiza la calidad de la fuente, placa o refrigeración.

## Catálogo de modelos reales

**Componentes reales** añade una segunda zona a la web: fichas oficiales por referencia exacta, buscador, categorías y dos montajes AM4/AM5 que puedes editar. Las comprobaciones técnicas son básicas. La selección queda en este navegador y puedes descargar una lista con las referencias y fichas; no se mezcla con la cesta, los precios ni los premontados ficticios.

[Fuentes, referencias, reglas y guía de mantenimiento del catálogo](docs/CATALOGO.md) · [Cobertura por marca y años](docs/COBERTURA-CATALOGO.md)

Para llevar tu montaje de componentes reales a otro navegador, abre **Exportar o compartir → Archivo del montaje**. El archivo JSON guarda las referencias y permite revisarlas antes de cargarlas. El archivo TXT es solo una lista para leer o enviar.

## Flujo de trabajo

1. Cambia la interfaz en `public/` o las reglas en `public/engine.js` y añade una prueba si cambia el comportamiento.
2. Ejecuta `npm run check`. Valida sintaxis, reglas, arranque HTTP, interacción en DOM y la demo sin servidor.
3. Revisa el diseño en un navegador a 375 y 1440 px antes de publicar. Recorre los controles con teclado, cambia un preset, fuerza una incompatibilidad y ajusta el presupuesto.
4. `npm run build` genera `dist/PiezaClave-Demo.html`. GitHub Actions valida los cambios de forma automática, pero no publica la demo. También se incluye una configuración de CI para GitLab.

[Arquitectura, límites y próximos pasos](docs/PLAN.md) · [Cambios de la versión en desarrollo](CHANGELOG.md) · [Guía de mantenimiento](AGENTS.md)
