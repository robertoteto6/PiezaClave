# Licencias — Visor 3D PiezaClave

- **Three.js** 0.187 (WebGL2): MIT. Copia vendorizada y minificada en
  `public/builder3d/vendor-three.module.min.js`, con su licencia en
  `public/builder3d/THREE-LICENSE.txt`. Se carga solo al abrir la vista 3D.
- **Geometría, texturas y cableado:** 100 % procedurales propios de este
  proyecto (primitivas parametrizadas + texturas generadas en canvas).
  Sin modelos de fabricantes ni de marketplaces.
- **Modelos GLB:** ninguno incluido. El registro (`GLB_REGISTRY` en
  `public/builder3d/models.js`) está vacío a propósito: solo se añadirá un
  modelo propio o con licencia comercial verificada que cumpla
  `contrato-media-studio.md` (licencia registrada en los metadatos del GLB).
  Si un GLB falla la validación, el visor usa el procedural.
- **Fuentes/iconos:** se reutilizan los del configurador (Manrope OFL).
- Coste adicional: 0 €. Sin servicios ni dependencias nuevas de aplicación.
