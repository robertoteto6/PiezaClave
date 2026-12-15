# Licencias — Visor 3D PiezaClave

- **Three.js** 0.187 (WebGL2): MIT. Copia vendorizada y minificada en
  `public/builder3d/vendor-three.module.min.js`, con su licencia en
  `public/builder3d/THREE-LICENSE.txt`. Se carga solo al abrir la vista 3D.
- **Geometría, texturas y cableado:** 100 % procedurales propios de este
  proyecto (primitivas parametrizadas + texturas generadas en canvas).
  Sin modelos de fabricantes ni de marketplaces.
- **Modelos GLB:** biblioteca propia PCM-013 (19 binarios en la rama,
  SHA-256 verificados) y PCM-014 (11 LOD1 registrados, binarios
  pendientes de transferencia). Geometría original de PiezaClave con
  licencia experimental de uso comercial y redistribución web solo
  para la integración PiezaClave, registrada en metadatos y en
  `GLB_ASSETS`. Solo referencias experimentales de ejemplo; ninguna
  pieza real adjudicada sin `productReviewed`. Si un GLB falla la
  validación o falta el binario, el visor usa el procedural.
- **Fuentes/iconos:** se reutilizan los del configurador (Manrope OFL).
- Coste adicional: 0 €. Sin servicios ni dependencias nuevas de aplicación.
