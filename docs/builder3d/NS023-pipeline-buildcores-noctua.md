# NS023 · Pipeline, BuildCores y Noctua CAD

## Pipeline de activos (estudio, sin dependencias nuevas)
| Herramienta | Uso | Licencia | Decisión |
|---|---|---|---|
| FreeCAD | STEP oficial → malla, medidas | LGPL | Codex, offline |
| Blender | limpieza, LOD, GLB | GPL | Codex, offline |
| build123d / CadQuery | paramétrico B | Apache-2.0 | candidato Codex |
| glTF Transform | validar/optimizar GLB | MIT | candidato CI local |
| Meshopt | compresión geometría | MIT | NO: loader actual no lo soporta |
| KTX2 | texturas GPU | — | NO: GLB sin UV/texturas hoy |
| WebP | miniaturas UI | — | sí, ya en uso web |
| trimesh | auditoría mallas | MIT | candidato Codex |
| Khronos validator | conformidad glTF | Apache-2.0 | candidato |
| Playwright | capturas/regresión | Apache-2.0 | ya usado vía Chromium local |
Sin R2/servicios de pago. Contrato Codex: GLB LOD0/LOD1 + manifiesto
SHA-256 + anclas (posMm, eje, up) + dimensiones + derechos/fidelidad
A/B/C (ver `asset-schema.js`); nada entra a `public/` sin derechos.

## BuildCores (solo análisis público, 17/12/2026)
Público: 5.000+ modelos 3D, 50.000+ piezas, compatibilidad, precios,
apps iOS/Android, Pro con airflow/FPS estimados, extensión PCPartPicker.
No se copia código/modelos/texturas/BD; OpenDB no se importa.
Diferenciación PiezaClave: precisión de conectores/cableado real,
líquida con continuidad, oficiales con derechos documentados,
móvil pulgar-primero y mercado español (precios/tiendas ES).
Futuro solo documentado: comparación, mediciones, export, compartir, SDK.

## Noctua NH-U12A / NH-L12S
Noctua publica CAD STEP de muchos productos (dimensiones exteriores
y de montaje exactas, interior simplificado) en
https://www.noctua.at/en/3d-cad-models — verificado 17/12/2026.
La página confirma ventiladores; no se confirmó en abierto el STEP
de los disipadores NH-U12A/NH-L12S. Bloqueo registrado: encargo a
Codex de verificar la sección de descargas de ambos productos y,
si existe STEP oficial, convertir a GLB LOD0/LOD1 para lab privado
con la autorización ya concedida (ticket 362719). Comercial sigue
bloqueado hasta confirmación de afiliación. Sin sustitutos genéricos
etiquetados como oficiales; fallback genérico etiquetado C.
