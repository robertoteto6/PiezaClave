# Fidelidad del catálogo 3D (Night Shift 004)

Los modelos Blender PCM-013 son **recreaciones ilustrativas genéricas**
(`generic-illustrative`), no réplicas de fabricantes. Ninguna pieza real
del catálogo se adjudica a un GLB sin `productReviewed` y evidencia
documental. Esta nota registra una selección limitada de productos
reales investigados para identificar qué parámetros documentados
permitirían representar una pieza con el motor procedural/GLB genérico
sin inventar medidas. No se alteran precios ni enlaces de afiliación.

Verificación: 2026-12-15. Solo se anota lo que la fuente indica; si la
fuente no es la oficial del fabricante, se dice.

## Selección investigada

| Referencia | Dimensiones documentadas | Ventiladores | Color | Refrigeración / conectores | Fuente | Fidelidad posible |
|---|---|---|---|---|---|---|
| Noctua NH-D15 | 165 × 150 × 161 mm con ventiladores; 165 × 150 × 135 mm sin ellos | 2× NF-A15 140×150×25 mm | Beige/marrón | Doble torre por aire; holgura RAM 64 mm un ventilador / 32 mm doble | Ficha/datasheet Noctua reproducida en https://kur.lt/documents/4716123315360/cooler-noctua-nh-d15-14-cm-beige-brown-steel-1500-rpm-140-2-m3-h-24766-leaflet.pdf (copia del datasheet, no dominio oficial) | Paramétrica dimensional (altura/ancho/fondo/doble torre); **no** asignar el GLB torre 158: la altura no coincide |
| Fractal Design North (Mesh/TG) | Caja 447 × 215 × 469 mm (L×An×Al); GPU máx. 355 mm con ventiladores frontales, 300 mm con radiador frontal 360; fuente máx. 255 mm (1 bandeja HDD) / 155 mm (2) | 2× Aspect 140 mm PWM frontales incluidos | Charcoal Black / Chalk White | Radiadores: frontal 360, superior 240, trasero 120 | Product Sheet de Fractal Design reproducido en https://distrinode.ro/documents/7340172704713/pc-case-fractal-design-north-midi-tower-black-28063-other-digital-assets-02.pdf (copia, no dominio oficial) | Paramétrica dimensional de envolvente y límites; frontal de madera **no** representado por el GLB genérico: no adjudicar |
| Corsair RM750x (CP-9020285-NA) | 160 × 150 × 86 mm | 140 mm | Negro | ATX 3.1, modular completa; ATX 24-pin 610 mm, EPS 750 mm, 12V-2x6 650 mm | Oficial: https://www.corsair.com/ww/en/p/psu/CP-9020285-NA/rmx-series-rm750x-fully-modular-power-supply-cp-9020285-na | Paramétrica dimensional (longitud 160); **no** asignar el GLB fuente 150: la longitud no coincide |

## Reglas que se mantienen

- Sin dimensiones oficiales verificadas, la pieza se dibuja genérica y
  etiquetada como tal; nunca se inventa una medida.
- Un GLB genérico solo se registra para una referencia cuando sus
  parámetros (dimensiones, anclajes, conectores) coinciden con los
  documentados y hay revisión; en caso contrario, procedural.
- No se asigna una geometría genérica a miles de productos del
  catálogo: la adjudicación es por referencia revisada.
- Antes de cualquier `productReviewed` hace falta revisión industrial
  de encaje y la ficha oficial en dominio del fabricante.
