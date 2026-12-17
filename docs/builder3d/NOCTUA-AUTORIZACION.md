# NOCTUA — autorización 3D (ficha permanente, NS020 17/12/2026)

Reutiliza la estructura de `RIGHTS-REGISTRY.md` / `rights.js`
(`noctuaRights()`, `NOCTUA_AUTHORIZED_PRODUCTS`). Sin datos
personales ni correspondencia completa en el repo: el texto original
se conserva como evidencia fuera del repo público, referenciado por
ticket y fecha.

## Autorización

- Titular: Noctua. Canal: Sales B2B, ticket **362719**.
- Fecha: **17/12/2026 11:08 CET**. Estado: autorización expresa.
- Alcance exacto, solo tres productos:
  1. **NH-U12A** (disipador por aire)
  2. **NH-L12S** (disipador perfil bajo)
  3. **NF-A12x25 G2** (ventilador 120 mm)
- Permitido: usar los archivos 3D oficiales de esos productos,
  convertirlos a GLB, alojarlos en el configurador y mostrarlos para
  visualización y compatibilidad dimensional.
- Naturaleza del modelo: dimensiones exteriores exactas, geometría
  simplificada. No reclamar detalle interno ni rendimiento.
- Recursos de marca: URL facilitada por Noctua en la respuesta
  (registrar la exacta al recibirla en el hilo; no inventarla aquí).
  Fuente CAD pública: https://www.noctua.at/en/3d-cad-models

## Distinción de permisos (ninguno se deduce de otro)

| Uso | Estado |
|---|---|
| Visualización en configurador | ✅ autorizado (3 productos) |
| Conversión a GLB | ✅ autorizado |
| Modificación | ✅ solo la necesaria para convertir/simplificar |
| Alojamiento web en el configurador | ✅ autorizado |
| Redistribución fuera del configurador | ❌ no consta |
| Visualización comercial en plataforma monetizada con afiliación | ⏳ **pendiente de confirmación** (Gabriel ya escribió; sin respuesta a 17/12) |
| Uso como entrada de generación IA | ❌ no autorizado |
| Otros productos Noctua | ❌ no autorizado (anti-extrapolación) |
| Producción / despliegue | ❌ no habilitado por esta autorización |

En `rights.js`: `reviewState: 'restringido'`,
`commercialDisplay: false`, `webDistribution: true`,
`glbConversion: true`, `aiUse: false`, `fidelity: 'dimensional'`.
La puerta bloquea comercial hasta confirmación escrita y bloquea
todo uso hasta que el GLB exista con identidad/SHA verificados.

## Contrato de integración GLB (Codex, PCM-023)

Por producto, entrega privada fuera de `public/` hasta registro:
archivo oficial origen + GLB convertido (LOD0 y LOD1), dimensiones
exteriores medidas contra ficha oficial, anclajes (socket/ventilador/
tornillería), orientación y origen según contrato del visor,
SHA-256 y bytes de cada GLB, y declaración de simplificaciones.
Ningún GLB Noctua se registra ni se sirve sin: identidad exacta
(producto = uno de los tres), SHA en el registro, y puerta de
derechos en el modo correspondiente. Si llega la confirmación
monetizada, se actualiza solo `commercialDisplay` con su evidencia;
si la respuesta es negativa, quedan solo visualización no comercial.

## Procedimiento reutilizable (otros fabricantes)

1. Identificar programa CAD oficial y condiciones públicas.
2. Pedir autorización escrita acotada: productos exactos, conversión
   GLB, alojamiento, visualización, monetización/afiliación,
   territorio y duración, en preguntas separadas.
3. Registrar respuesta como ficha (esta estructura) sin datos
   personales; conservar original fuera del repo.
4. Codificar permisos separados en `rights.js` con lista cerrada de
   productos y tests anti-extrapolación.
5. Recibir activos por ruta privada, verificar identidad/SHA/
   dimensiones, registrar y solo entonces servir en el modo autorizado.
