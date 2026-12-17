// NS026 fase 2 · Estadística pura del benchmark Huawei/C6.
//
// Distingue tres cosas que no deben mezclarse (lección ABS-008):
// renders efectivos enviados por el motor, callbacks RAF y frames
// PRESENTADOS por el compositor. Solo lo último es «FPS presentados»
// y exige una fuente que lo observe (p. ej. traza del navegador);
// este módulo nunca convierte renders en presentados. Sin DOM: el
// arnés (scripts/builder3d-benchmark/) y los tests consumen esto.

export const BENCHMARK_SCHEMA = 'piezaclave-builder3d-benchmark-v1';

const round = (n, d = 3) => n == null ? null
  : Math.round(n * 10 ** d) / 10 ** d;
const percentile = (sorted, p) => sorted.length
  ? sorted[Math.min(sorted.length - 1, Math.max(0, Math.ceil(sorted.length * p) - 1))]
  : null;

// Intervalos entre frames (ms) -> FPS. p1Fps es el FPS del percentil
// 99 de intervalo (peor 1 %): así se lee «p1» en ABS-008/NS023.
export function frameIntervalStats(intervalsMs) {
  const values = (Array.isArray(intervalsMs) ? intervalsMs : [])
    .filter(v => Number.isFinite(v) && v > 0);
  if (!values.length)
    return { n: 0, medianFps: null, p1Fps: null, meanFps: null,
      worstMs: null, longFrames50Ms: 0, longFrames100Ms: 0 };
  const sorted = [...values].sort((a, b) => a - b);
  const medianMs = percentile(sorted, .5);
  const p99Ms = percentile(sorted, .99);
  const meanMs = values.reduce((a, b) => a + b, 0) / values.length;
  return {
    n: values.length,
    medianFps: round(1000 / medianMs, 2),
    p1Fps: round(1000 / p99Ms, 2),
    meanFps: round(1000 / meanMs, 2),
    worstMs: round(sorted.at(-1), 2),
    longFrames50Ms: values.filter(v => v > 50).length,
    longFrames100Ms: values.filter(v => v > 100).length,
  };
}

// Resumen de una pasada: carga, memoria, estabilidad y contexto.
// memorySamplesMiB: muestras de heap (performance.memory si existe;
// en Safari puede no existir -> null honesto, nunca estimado).
export function summarizeRun(run = {}) {
  const memory = (Array.isArray(run.memorySamplesMiB) ? run.memorySamplesMiB : [])
    .filter(Number.isFinite);
  return {
    schema: BENCHMARK_SCHEMA,
    label: run.label ?? null,
    durationS: Number.isFinite(run.durationS) ? run.durationS : null,
    loadMs: Number.isFinite(run.loadMs) ? round(run.loadMs, 1) : null,
    presented: run.presentedIntervalsMs
      ? { source: run.presentedSource ?? 'sin-declarar',
          ...frameIntervalStats(run.presentedIntervalsMs) }
      : null,
    rendered: frameIntervalStats(run.renderIntervalsMs),
    raf: frameIntervalStats(run.rafIntervalsMs),
    memoryMiB: memory.length ? {
      samples: memory.length, first: round(memory[0], 1),
      last: round(memory.at(-1), 1),
      max: round(Math.max(...memory), 1),
      growth: round(memory.at(-1) - memory[0], 1),
    } : null,
    contextLost: run.contextLost ?? 0,
    contextRestored: run.contextRestored ?? 0,
    errors: Array.isArray(run.errors) ? run.errors.length : 0,
  };
}

// Una pasada solo es válida como evidencia física si declara equipo,
// navegador, resolución/DPR, duración y que la pestaña estuvo en
// primer plano; y «presentados» solo si hay fuente de presentación.
// Devuelve motivos de rechazo, no maquilla la pasada.
export function validateBenchmarkRun(run = {}, { minDurationS = 0 } = {}) {
  const errors = [];
  if (run.schema !== BENCHMARK_SCHEMA) errors.push('schema distinto de ' + BENCHMARK_SCHEMA);
  for (const field of ['device', 'browser', 'build', 'resolution'])
    if (!run[field]) errors.push(field + ' sin declarar');
  if (!Number.isFinite(run.durationS) || run.durationS < minDurationS)
    errors.push('duración < ' + minDurationS + ' s');
  if (run.foreground !== true)
    errors.push('pestaña no confirmada en primer plano');
  if (run.presentedIntervalsMs && !run.presentedSource)
    errors.push('FPS presentados sin fuente de presentación declarada');
  if ((run.contextLost ?? 0) > (run.contextRestored ?? 0))
    errors.push('contexto perdido sin restaurar');
  return { ok: errors.length === 0, errors };
}
