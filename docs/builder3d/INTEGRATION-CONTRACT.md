# INTEGRATION-CONTRACT — NS011 (16/12/2026)

Interfaz catálogo/ofertas ↔ visor, aislada en `public/builder3d/`.
No se modifican `app.js/index.html/style.css/build.mjs/server.mjs` ni
pruebas compartidas sin Roberto; el hook comercial será parche aislado
para su revisión. No fusionar main en preview sin coordinación.

## Entrada (catálogo → visor), por pieza seleccionada

```json
{ "mpn": "…", "gtin": "…", "name": "…", "manufacturer": "…",
  "variant": "…", "dimsMm": [0,0,0], "specsRef": "…",
  "photo": { "source": "icecat", "url": "…", "tour3d": null },
  "offers": [{ "shop": "amazon|pcbox|beep", "priceEur": 0, "url": "…" }],
  "alternatives": ["mpn…"] }
```

## Resolución (visor)

1. Identidad por MPN/GTIN exactos; nunca por nombre parecido.
2. Geometría: activo del registro cuyo envolvente/anclajes encajan;
   compartido solo con evidencia física.
3. Derechos: `publicationGate()` debe dar `commercial: true` para
   publicar; si no, procedural/ilustrativo etiquetado o nada.
4. Foto/Tours3d Icecat se muestran junto al modelo, en su sistema
   autorizado; jamás como entrada de generación de geometría/IA.
5. Salida al comprador: nombre, foto autorizada, dimensiones,
   compatibilidad, precio, alternativas, tienda afiliada y etiqueta
   ilustrativo/oficial. Sin datos internos en modo comercial;
   `?debug=1` conserva diagnóstico y estado de derechos.

## Solicitudes concretas para Codex

- Aclarar titularidad y sustituir la licencia experimental de los 190
  GLB por autorización comercial documentada (o confirmar que no).
- Metadatos por activo: autor, fecha, fuente de dimensiones (nunca
  fotos Icecat), rasgos distintivos/marcas a evitar en genéricos.
- Si Noctua autoriza: pipeline CAD→GLB con LOD, anclajes y hash,
  sin alterar dimensiones de montaje.
