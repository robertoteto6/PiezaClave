# PiezaClave: guía de mantenimiento

- Haz cambios pequeños y comprobables. Antes de cerrar, ejecuta `npm ci` (si cambió el archivo de bloqueo) y `npm run check`.
- Al tocar el selector, prueba un ejemplo, una pieza incompatible, la restauración y los estados de precio aplicables. Las pruebas DOM cubren comportamiento, no sustituyen revisar el diseño en móvil y escritorio.
- Mantén las pruebas sintéticas fuera de public/ y del archivo HTML exportado. No simules un precio observado, stock verificado ni equivalencia exacta de piezas.
- Guarda el dinero en céntimos y conserva precio, portes, stock y procedencia como conceptos separados. No añadas dependencias a la aplicación sin justificarlo; las de pruebas van en desarrollo.
- Mantén el modelo y sus pruebas independientes de la interfaz. No incorpores feeds de terceros como HTML ni claves de API en el código o en el frontend.
- Abre PR para revisión. No hagas push directo a `main`, despliegues ni cambios de permisos por iniciativa propia. Sigue [CONTRIBUTING.md](CONTRIBUTING.md) y [docs/DEPLOY.md](docs/DEPLOY.md).
