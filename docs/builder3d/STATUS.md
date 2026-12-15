# PiezaClave 3D — STATUS (fuente única de verdad)

Actualizado 15/12/2026. Rama única `preview/pc-builder-3d`, PR #341 borrador.
Sin main, producción, merge ni gastos. Ultra = LOD0 intacto.

## Completado y verificado

- 42 GLB PCM-013/014/015 en preview: descarga 200, SHA-256 y bytes exactos
  contra registro (25,36 MB). HEAD binarios `274aaba`.
- Seis chasis Air/Vista/Nano/Line/Max/Core seleccionables en la página
  experimental, layout por perfil individual (bandeja/placa/cubrefuente/
  banco frontal propios, sin offsets PCM-013), GLB LOD0 y LOD1 cargando
  sin fallback en los seis. Air sin omisiones de cableado.
- LOD automático por calidad: ultra/alta LOD0, media/baja/auto-degradado
  LOD1 en GPU, placa, RAM, fuente, SSD, caja y refrigeración.
- Presets A/B/C, RGB apagado/rainbow, móvil 375 sin overflow.
  Métricas SwiftShader (no GPU física): B ultra 255.430 tri / 123 calls;
  B baja 95.544 / 113; C móvil 43.420 / 175.
- PCM-016 preparado en código: 88 GLB registrados (130 total), LOD1 por
  activo, 26 perfiles de ventilador, fidelidad dimensional/ilustrativa
  separada, adaptadores placa Mini-ITX/mATX, SFX, bajo perfil, CPU,
  RAM y GPU paramétricas. Ningún comercial asignado sin productReviewed.
- Tests visor 66/66 verdes en local.
- Auditoría placa captura Gabi: ventana de aletas del backplate GPU
  oscura (no placa plateada), RAM opaca, encuadre de foco menos
  cerrado, resolución móvil mínima 68 % (antes 50 %). Commit 8bbddbd.
- Mobile 2.0: objetivos 44 px, sin scroll horizontal en toolbar/
  chips, panel «Más», safe areas/dvh, inmersivo CSS sin fullscreen
  (iPhone), pinch con pan por centroide y fin de gesto sin salto.

## Pendiente / dependencias

- Transferencia de los 88 binarios PCM-016 por ChatGPT en un único commit
  binario a destinos exactos (`PCM-016-INTEGRATION.json`), sin código.
  Hasta entonces caen a procedural sin romperse; no declarar cargados.
- Cableado Vista/Nano/Core: omisiones honestas documentadas (cubrefuente/
  cámara trasera Vista, top-panel Nano, GPU en Core) — rutas por cámara
  trasera pendientes, validadores sin relajar.
- Benchmark físico RTX 5070 / Iris Xe / M5 / iPhone y revisión visual
  Gabriel/Roberto. GitHub Actions bloqueado por cuota de Roberto.
- Night Shifts 007–011 solo tras dependencias satisfechas (binarios
  PCM-016 para Fan Studio/product fidelity con activos reales).

## HEAD

- Binarios: `274aaba390510721232e66c0050eee57a7d8d349`
- Código NS006+PCM-016: commit de esta actualización (ver PR #341).
