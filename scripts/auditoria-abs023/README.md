# Auditoría ABS-023 (OpenCode) — integración permanente

Scripts de auditoría de OpenCode (ABS-023, base NS028 `f2bfd8e`),
integrados en NS030 sin duplicarlos: misma lógica, solo rutas por
defecto portables (raíz del repo = dos niveles sobre `scripts/`,
salida en `./evidencia/` junto a los scripts). Sin rutas absolutas
de máquina; todo se puede redirigir con `--root`/`--out` o argumentos.

| Script | Qué audita | Uso |
|---|---|---|
| `auditar_glb.mjs` | 190 GLB: hash, bytes, contrato, licencia, derechos, dimensiones, anclajes, rotores, LOD y gate comercial | `node scripts/auditoria-abs023/auditar_glb.mjs [--root <repo>] [--out <dir>]` |
| `auditar_catalogo.mjs` | Catálogo real: EAN duplicados, referencias contradictorias, dimensiones ausentes, ofertas caducadas | idem |
| `comprobar_portabilidad.mjs` | Rutas absolutas, imports rotos, duplicados, EOL mixto | idem |
| `diag_cables.mjs` | Diagnóstico de omisiones/colisiones de cableado (fixtures ABS-023) | `node scripts/auditoria-abs023/diag_cables.mjs [<repo>]` |
| `probe_glb_fixture.mjs` | Sonda del fixture GLB/derechos (`glb:150`) | idem |
| `parse_tap.mjs` | TAP de `node --test` → JSON resumido | `node scripts/auditoria-abs023/parse_tap.mjs <in.tap> <out.json>` |
| `generar_errores_csv.mjs` | JSON de fallos → CSV de errores | `node scripts/auditoria-abs023/generar_errores_csv.mjs [<in.json>] [<out.csv>]` |

Notas:
- Solo lectura sobre el repo auditado; escriben únicamente en `--out`.
- No instalan dependencias ni generan geometría.
- Las pruebas de derechos comerciales forman parte de `auditar_glb`
  (gate comercial debe seguir bloqueando los activos experimentales);
  no desactivar restricciones para obtener verdes.
- Evidencia original de la entrega: ZIP
  `ABS-023-ENTREGA-COMPLETA-2026-12-18.zip` (SHA-256
  `9b263734e4666da6b623cf7e623946ccef2c44db2e2670a7deba833b6206b5e8`),
  HANDOFF en `docs/builder3d/NS030-CONSOLIDACION.md`.
