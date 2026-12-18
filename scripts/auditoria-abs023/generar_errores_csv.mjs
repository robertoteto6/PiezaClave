#!/usr/bin/env node
// ABS-023 · Genera ABS-023-ERRORES.csv a partir de la reproducción TAP
// original (evidencia/test-windows.json, 32 fallos) y la clasificación
// revisada durante la auditoría. Uso:
//   node scripts/generar_errores_csv.mjs <test-windows.json> <salida.csv>
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const [, , input = new URL('./evidencia/test-windows.json', import.meta.url).pathname, output = new URL('./ABS-023-ERRORES.csv', import.meta.url).pathname] = process.argv;
const report = JSON.parse(readFileSync(resolve(input), 'utf8'));
const failures = report.failures ?? [];

// Mismo orden que el TAP original de Windows (32 fallos).
const mapping = [
  ['regex_obsoleta', 'corregida', 'NS014/NS028 movieron el apagado RGB a restoreRgbOff(viewer.js) y glbBaseColor(models.js); la prueba buscaba el patrón antiguo.', 'Prueba actualizada a los patrones vigentes en worktree codex/abs023-audit; comportamiento verificado.'],
  ['regex_obsoleta', 'corregida', 'NS023/NS028 redujeron el wordmark de tapa de 118 a 104 mm.', 'Prueba actualizada a Math.min(104, D * .24).'],
  ['regex_obsoleta', 'corregida', 'NS023/NS028 cambiaron silver (roughnessMap), whitePlastic, alphaTest .32→.45, tesela 34→52 mm y envMapIntensity GLB a .52.', 'Prueba actualizada a los valores vigentes; se conserva la intención (materiales mate, malla legible).'],
  ['regex_obsoleta', 'corregida', 'NS014 sacó fit-warning/checkChassisFit de index.html (hacia viewer.js/models.js) y cambió partBounds y depthTest (false para aristas sobre cristal).', 'Prueba actualizada a viewer.js/models.js; la comprobación funcional de checkChassisFit sigue en la misma prueba.'],
  ['cableado_real', 'pendiente', 'Ruta gpu-power-0-0 deriva 45 mm en z en la subida vertical (arco 67→111→94; gpuSlotYMm=259, shroudTopMm=112, 3 apoyos).', 'Requiere decisión de diseño de ruta y prueba dirigida; no se tocó adapter.js en ABS-023.'],
  ['cableado_real', 'pendiente', 'Fittings 0≠2: fittings solo se generan para hose-0/1 (adapter.js:2425) y RAM 4×58 omite hose por ram-0.', 'Revisar si los conectores de latiguillo aplican a otros cables o si la prueba debe ceñirse a hose; pendiente.'],
  ['geometria_prueba', 'pendiente', 'guidedTube devuelve 243 posiciones frente a 603 esperadas: decimación de puntos casi colineales (keptMm, NS019 ciclo6) reduce la malla.', 'Pendiente acordar umbral/expectativa (calidad visual vs conteo de vértices); documentado.'],
  ['cableado_prueba', 'pendiente', 'Con RAM 4×58 se omite hose por ram-0; contradice el comentario de cables.test.js:251-252.', 'Pendiente corregir ruta/omisión o actualizar el contrato de la prueba.'],
  ['cableado_real', 'pendiente', 'Codos fuera de tolerancia: aio-fans [49,428,33], hose-0 [-60,363,-134], hose-1 [-14,366,-131].', 'Requiere ajuste de rutas o validación de holgura; pendiente.'],
  ['cableado_real', 'pendiente', 'realStarter (shell 215×454×473.5) omite gpu-power-0 por el panel glass.', 'Revisar si gpu-power debe quedar fuera del panel de cristal o si la omisión es legítima; pendiente.'],
  ['regex_obsoleta', 'corregida', 'NS028 subió alphaTest .32→.45 (alma de malla más fina) y ciclo96 pasó la tesela de 34 a 52 mm.', 'Prueba actualizada a .45 y / 52.'],
  ['regex_obsoleta', 'corregida', 'El cableado se reconstruye como nextCables = makeCables(layout, model, detailLevel(), buildOptions).', 'Prueba actualizada al patrón vigente de viewer.js:1001.'],
  ['geometria_real', 'pendiente', 'ATX aio280: aio-top-0 intersecta aio-top-1.', 'Colocación de ventiladores AIO en la parte superior; requiere ajuste geométrico en adapter/fans; pendiente.'],
  ['geometria_real', 'pendiente', 'Mini-ITX aio280 con GPU180 y RAM 1×31: aio-top-0 intersecta aio-top-1.', 'Misma causa raíz que la anterior; pendiente.'],
  ['registro_datos', 'pendiente', 'El catálogo creció de 130 a 190 activos GLB; la prueba fija 130 y una suma de bytes obsoleta (58.858.980 B frente a 72.696.932 B reales).', 'Actualizar expectativas o derivarlas del registro; pendiente de revisión de datos.'],
  ['registro_datos', 'pendiente', 'entryAssets(ejemplo-caja-glb, 1) ahora incluye además pro_axis__lod1.', 'Revisar si el LOD1 de la caja debe agrupar el eje; pendiente.'],
  ['cableado_real', 'pendiente', 'Caja GLB: se omiten gpu-power-0/1 (glass), fan-rear y hose (fan:case-rear).', 'Misma familia de reglas de omisión por glass/emplazamiento; pendiente.'],
  ['prueba_contrato', 'pendiente', 'El fixture sintético no lleva rights (assertEntryUsable lo rechaza) y al añadirlos la prueba espera transformaciones del cargador antiguo (ahora el adaptador coloca con place()); además redistribution=false no bloquea con rights experimentales.', 'Prueba obsoleta respecto al contrato de derechos y colocación NS011/NS014+; requiere rediseño del fixture y revisar gating; no se parcheó a ciegas.'],
  ['cableado_real', 'pendiente', 'ATX/air omite gpu-power-0/1 por glass.', 'Misma regla de omisión por panel de cristal; pendiente.'],
  ['registro_datos', 'pendiente', 'PCM-014: hay 41 LOD1 registrados frente a 11 esperados (y GLB_LOD1 tiene 91 entradas).', 'Actualizar expectativa o revisar el registro; pendiente.'],
  ['registro_datos', 'pendiente', '190 GLB registrados frente a 130 esperados; 88 activos con prefijo pf_ y 96 sin sufijo __lod1.', 'Actualizar la prueba de registro al catálogo vigente; pendiente.'],
  ['registro_datos', 'pendiente', 'FAN_PROFILES tiene 36 perfiles frente a 26 esperados.', 'Actualizar expectativa o revisar perfiles añadidos; pendiente.'],
  ['servidor_datos', 'pendiente', 'La allowlist de server.mjs no incluye todos los GLB nuevos (ej. gpu_2fan-249__grafito).', 'Ampliar allowlist o generarla desde el registro; pendiente.'],
  ['regex_obsoleta', 'corregida', 'studio.js:1318 usa viewport.setAutoRotate(prefs.cinematic || prefs.autoRotate) desde NS016.', 'Prueba actualizada a la expresión vigente.'],
  ['regex_obsoleta', 'corregida', 'El comentario «hebras separables, no silueta negra maciza» desapareció; el código vigente describe conductores individuales 12V-2x6 (3 hebras).', 'Prueba actualizada al comentario/implementación vigente.'],
  ['regex_obsoleta', 'corregida', 'El comentario «techo blanco sin quemar» se sustituyó por «.95 quemaba blanco en software» en viewer.js:334.', 'Prueba actualizada al texto vigente.'],
  ['regex_obsoleta', 'corregida', 'Segunda aserción con el comentario obsoleto de hebras separables en el mismo archivo.', 'Prueba actualizada a /conductores individuales en 12V-2x6 \\(3 hebras/.'],
  ['regex_obsoleta', 'corregida', 'NS028 cambió environmentIntensity .75→.82 (viewer.js:316), envMapIntensity del cristal 1.4→1.9 (models.js:2033) y anisotropy 8→16 (components.js:18).', 'Prueba actualizada a los valores vigentes.'],
  ['prueba_obsoleta', 'corregida', 'NS022: initialAutoQuality({software:true}) devuelve «baja» (models.js:322), no «media».', 'Prueba actualizada a «baja».'],
  ['regex_obsoleta', 'corregida', 'NS014 movió las plantillas compacto/premium/movil y el aviso «comerciales certificadas» de index.html a studio/catalog.js.', 'Prueba actualizada para leer studio/catalog.js.'],
  ['regresion_funcional', 'pendiente', 'prefs.js y highlight.js solo los importan pruebas: viewer.js no parsea el enlace completo (shareUrl solo copia calidad y cableado) y mantiene un resaltado inline propio (clearHighlight/highlighted) en vez de usar highlight.js.', 'Hallazgo real de integración NS014; requiere cablear prefs.js/highlight.js en viewer/studio y decidir el resaltado único; pendiente.'],
  ['portabilidad_windows', 'corregida', 'performance.test.js sumaba Buffer.byteLength(code) sin normalizar: el checkout Windows con core.autocrlf=true añade \\r y da 349.740 B (>348 KB) frente a 349.740-… en LF.', 'Prueba normaliza CRLF→LF antes de medir bytes; el presupuesto pasa a medir contenido.'],
];

if (mapping.length !== failures.length) {
  console.error(`Desajuste: ${failures.length} fallos en el TAP y ${mapping.length} filas de clasificación`);
  process.exit(1);
}
const esc = v => {
  const s = String(v ?? '');
  return /["\n,]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
};
const rows = failures.map((f, i) => {
  const [clasificacion, estado, causa, accion] = mapping[i];
  const firstLine = (f.error ?? '').split(/\r?\n/).map(s => s.trim()).find(Boolean) ?? '';
  return {
    id: i + 1,
    archivo_linea: f.file,
    prueba: f.test,
    clasificacion,
    estado,
    causa_raiz: causa,
    primera_linea_error: firstLine.slice(0, 200),
    accion: accion,
  };
});
const headers = ['id', 'archivo_linea', 'prueba', 'clasificacion', 'estado', 'causa_raiz', 'primera_linea_error', 'accion'];
const csv = [headers.join(','), ...rows.map(r => headers.map(h => esc(r[h])).join(','))].join('\n') + '\n';
writeFileSync(resolve(output), csv, 'utf8');
const by = (key) => rows.reduce((acc, r) => ((acc[r[key]] = (acc[r[key]] ?? 0) + 1), acc), {});
console.log(JSON.stringify({ output: resolve(output), filas: rows.length, porClasificacion: by('clasificacion'), porEstado: by('estado') }, null, 2));
