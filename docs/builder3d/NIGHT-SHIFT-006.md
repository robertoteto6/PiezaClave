# Night Shift 006 — preparación PCM-014 + PCM-015

Fecha: 15/12/2026. Rama única `preview/pc-builder-3d`, PR #341 borrador.
Sin `main`, producción ni gastos. Ultra intacto (LOD0).

## Estado heredado de Night Shift 005

Desde `d70360f`: realismo mecánico y cableado premium (`f5618b3`),
tests 57/57 (`55fb3f2`), informe/métricas/contrato PCM-014 (`27c17fe`),
paneles en caja GLB (`146de9c`) y ventiladores por componente con
aceleración, RGB modos/brillo, fusión por paneles y PCM-016 (`b378c46`).

## PCM-015 registrado

Seis chasis Air, Vista, Nano, Line, Max y Core, LOD0+LOD1 (12 GLB,
−68,9 % triángulos LOD1), en `GLB_ASSETS`/`GLB_LOD1`, registro
`ejemplo-caja-<id>-glb`, allowlist del servidor y `CHASSIS_PROFILES`
con layout individual por chasis (bandeja, placa, fuente ATX/SFX,
bancos, límites GPU/cooler). No se reutilizan offsets PCM-013 ni se
escala entre familias; Nano Mini-ITX/SFX y Core mATX quedan declarados.
Contrato: `PCM-015-INTEGRATION.json`.

## Transferencia pendiente: 23 binarios

11 LOD1 PCM-014 + 12 PCM-015, destinos nuevos sin solape con los
19 PCM-013 ni entre sí. ChatGPT puede transferirlos sin conflictos
sobre el HEAD de esta preparación, verificando SHA-256 del manifiesto.
Tras la transferencia: verificar 42 GLB servidos, LOD automático,
montajes por chasis (paneles, cámara posterior, cableado dinámico)
y rendimiento; benchmark físico RTX/Iris Xe/M5/iPhone pendiente.
