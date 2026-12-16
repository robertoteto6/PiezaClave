# COMMERCIAL-MAPPING — NS011 (16/12/2026)

Separación estricta: identidad comercial / especificaciones y
compatibilidad / geometría / materiales y variantes / precios y
afiliación / licencias. `resolveCommercialMapping()` en `rights.js`
rechaza asociación por parecido de nombre y activo compartido sin
evidencia física. `MPN_REGISTRY` sigue vacío: ningún comercial asignado
sin `productReviewed`.

## Piloto 20 referencias (selección propuesta, sin asignar aún)

Criterio: cobertura comercial (Amazon/PCBox/Beep), peso visual en el
montaje y geometría propia genérica disponible con derechos claros.
MPN/dimensiones/ofertas se verifican contra catálogo antes de mapear;
no se inventan aquí.

- GPU (5): triple ventilador 316/330 mm, dual 249 mm, blanca, compacta.
- Cajas (5): Air/Vista/Nano/Line/Max/Core → 5 de los seis chasis propios.
- Refrigeración (5): torre 158, bajo perfil, AIO 240, AIO 360, ventilador
  120 (candidato Noctua NF-A12x25 si hay autorización CAD).
- RAM (5): DIMM 133/135 mm grafito/blanco/RGB, kit 2 y kit 4.

Estado: 0/20 mapeadas comercialmente (correcto: sin revisión de
identidad ni derechos no se asigna). Cobertura potencial con
geometría propia: 20/20 como `generic/dimensional` ilustrativo una
vez resuelta la autorización comercial de los GLB propios; `official`
solo Noctua en estudio. Esfuerzo de escala: por referencia, verificar
MPN+variante+dimensiones (catálogo/Icecat specs, no fotos para IA),
elegir activo por envolvente/anclajes, registrar derechos, test de
puerta. Sin réplicas desde fotos Icecat.

## Experiencia del comprador (contrato, sin tocar app.js)

Pieza seleccionada → nombre comercial, foto autorizada (Icecat en su
sistema), dimensiones verificadas, compatibilidad (HUD existente),
precio y alternativas y enlace afiliado: datos del catálogo vía
INTEGRATION-CONTRACT, nunca del motor gráfico. Distinción visual
discreta: «modelo ilustrativo» vs «modelo oficial» (fidelity), sin
jerga GLB/LOD en modo comercial.

## Preparación por tienda (16/12, sin equivalencias inventadas)

PCBox, Beep, MediaMarkt y Amazon se tratan como fuentes de oferta
afiliada, nunca como licencia de PI ni como evidencia de identidad
geométrica. Asociación futura por referencia, solo con: MPN y
variante exactos del catálogo, GTIN si existe, dimensiones de ficha
del fabricante, activo con envolvente/anclajes compatibles y entrada
en RIGHTS-REGISTRY autorizada para el uso previsto. Sin esos datos la
referencia queda `pendiente` y se representa con geometría genérica
ilustrativa o sin modelo; ningún parecido de nombre asigna activo.
MediaMarkt se incorpora al mismo contrato que PCBox/Beep/Amazon
(precio/enlace vía INTEGRATION-CONTRACT) sin asumir programa de
afiliación ni permisos de imagen propios.
