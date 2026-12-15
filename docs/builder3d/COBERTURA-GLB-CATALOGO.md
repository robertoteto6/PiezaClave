# Cobertura GLB del catálogo (Night Shift 005, 15/12/2026)

## Estado real

- Procedural paramétrico en las 8 categorías (CPU, GPU, placa, RAM, SSD,
  fuente, caja, refrigeración).
- Adaptador GLB en 7/8 categorías (sin CPU GLB).
- Biblioteca: 19 GLB PCM-013 en la rama (SHA-256 verificados) + 11 LOD1
  PCM-014 registrados, binarios pendientes de transferencia.
- `GLB_REGISTRY` adjudica solo 12 referencias experimentales de ejemplo
  (`ejemplo-*`). **Ninguna pieza real del catálogo usa GLB**: sin
  `productReviewed` no se adjudica un genérico a una referencia comercial.
- Terminal 16-pin PCM-013: montado sobre la GPU cuando el conector es
  16-pin, con caída al terminal procedural si no carga.

## Clasificación de fidelidad

| Nivel | Qué significa | Hoy |
|---|---|---|
| Ilustrativo genérico | Forma genérica etiquetada «Recreación ilustrativa» | GLB de ejemplo, CPU, ventiladores de caja |
| Paramétrico dimensional | Geometría generada desde medidas documentadas | GPU/RAM/fuente/AIO con datos; caja por límites internos |
| Específico revisado | Modelo de producto con `productReviewed` | Ninguno todavía |
| Datos insuficientes | Sin medidas clave: genérico + aviso, nunca «vale» | Torre sin altura, AIO incompleto, caja sin dimensiones externas |

## Candidatos de caja (perfiles paramétricos, sin clonar diseño)

Prioridad por datos oficiales verificables, no por popularidad inventada:

1. **NZXT H5 Flow** — torre mesh convencional, datos oficiales NZXT.
2. **Fractal Pop Air** — ya referenciada en código, datos oficiales Fractal.
3. **Fractal North** — minimalista; confirmar especificaciones en dominio oficial.
4. **LIAN LI O11 Dynamic EVO** — panorámica doble cámara; confirmar en oficial.
5. **Fractal Terra** — Mini-ITX SFF; ficha en copia, confirmar.
6. **Corsair 4000D Airflow** — oficial pero descatalogada y con discrepancia
   de longitud de fuente (180/220 mm): no usar hasta resolver.

Requisitos por perfil: dimensiones externas, límites GPU/cooler/fuente,
posiciones y formatos de ventilador (120/140), radiadores por posición,
anclajes de placa por formato, pasacables, cámara trasera y cristal.
Límites condicionales (p. ej. GPU máx. según radiador frontal) como datos,
no como texto libre.

## Comercial (bajo riesgo, sin tocar afiliación)

- Implementado: exportar imagen PNG del montaje, copiar enlace con
  calidad/cableado en la URL, diagnóstico JSON con `?debug=1`.
- Documentado para después: pieza seleccionada → ofertas existentes del
  configurador, comparativa visual de sustitución A/B, medición de clics
  a comercios con eventos propios sin alterar enlaces de afiliación.
