# PC Gaming ES: guía de mantenimiento

- Haz cambios pequeños y comprobables. Antes de cerrar, ejecuta `npm ci` (si cambió el archivo de bloqueo) y `npm run check`.
- Al tocar el selector, prueba un preset, una pieza incompatible, un presupuesto bajo, la restauración y el orden de premontados. Las pruebas DOM cubren comportamiento, no sustituyen revisar el diseño en móvil y escritorio.
- Mantén etiquetas demo visibles mientras no exista una fuente autorizada. No simules un precio observado, stock verificado ni equivalencia exacta de piezas.
- Guarda el dinero en céntimos y conserva precio, portes, stock y procedencia como conceptos separados. No añadas dependencias a la aplicación sin justificarlo; las de pruebas van en desarrollo.
- Mantén el modelo y sus pruebas independientes de la interfaz. No incorpores feeds de terceros como HTML ni claves de API en el código o en el frontend.
- Este proyecto no publica automáticamente. GitHub/GitLab verifican cambios; el despliegue requiere una decisión separada.
