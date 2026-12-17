// NS024 C5 · FramePolicy: política adaptativa de calidad/memoria.
//
// Módulo puro y sin bucle propio: el shell nunca crea un segundo RAF;
// solo el motor (viewer.js) cambia DPR/LOD. Esta política calcula
// presupuestos y decisiones a partir de intervalos de renders
// EFECTIVOS (envíos del motor), que no son fotogramas presentados:
// en pantallas de 60 Hz la presentación física sigue limitada a
// 60/s aunque el envío supere esa cifra (ABS-012/ABS-013).

export const FRAME_POLICY_VERSION = '1.0.0';

// Presupuestos de píxeles a probar (NS024.md): activo e inspección
// quieta. Son techos de ensayo, no verdades de hardware.
export const PIXEL_BUDGET_ACTIVE = 1_200_000;
export const PIXEL_BUDGET_INSPECT = 1_800_000;
// Caché no activa de ensayo en móvil: 64 MiB estimados.
export const MOBILE_CACHE_BUDGET_BYTES = 64 * 1024 * 1024;

// DPR máximo que respeta el presupuesto de píxeles para un lienzo
// CSS dado, sin imponer suelo que lo exceda.
export function dprForBudget(cssWidth, cssHeight, budgetPx = PIXEL_BUDGET_ACTIVE, qualityCap = Infinity) {
  const area = Math.max(1, cssWidth) * Math.max(1, cssHeight);
  return Math.min(qualityCap, Math.sqrt(budgetPx / area));
}

const percentile = (sorted, q) => sorted.length
  ? sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))] : null;

// Ventana de intervalos (ms) entre comienzos de renders efectivos.
export function frameWindowStats(intervalsMs) {
  const clean = intervalsMs.filter(v => Number.isFinite(v) && v > 0);
  if (!clean.length) return { count: 0, medianMs: null, p99Ms: null, medianFps: null, p1Fps: null };
  const sorted = [...clean].sort((a, b) => a - b);
  const medianMs = percentile(sorted, .5);
  const p99Ms = percentile(sorted, .99);
  return {
    count: clean.length, medianMs, p99Ms,
    medianFps: medianMs ? 1000 / medianMs : null,
    // p1 de FPS = percentil 99 del intervalo (cola lenta).
    p1Fps: p99Ms ? 1000 / p99Ms : null,
  };
}

// Decisión adaptativa (NS024.md): dos ventanas activas con p99 > 25 ms
// o mediana > 18,18 ms bajan escala 0,1 hasta 0,7; si persiste,
// sombras y después LOD. Subida solo tras tres ventanas con margen y
// >= 6 s entre reconstrucciones. Nunca recompilar durante un gesto;
// el ajuste manual del usuario manda y no se toca.
export function createFramePolicy({ manual = false } = {}) {
  let scale = 1, badWindows = 0, goodWindows = 0, lastChangeAt = -Infinity, stage = 0;
  return {
    get scale() { return scale; },
    get stage() { return stage; }, // 0 escala · 1 sombras · 2 LOD
    observe(intervalsMs, { now = 0, gesturing = false, visible = true } = {}) {
      if (manual || gesturing || !visible) return { action: 'none', reason: manual ? 'manual' : gesturing ? 'gesto' : 'oculto' };
      const stats = frameWindowStats(intervalsMs);
      if (!stats.count) return { action: 'none', reason: 'sin-datos' };
      const bad = stats.p99Ms > 25 || stats.medianMs > 18.18;
      if (bad) {
        badWindows++; goodWindows = 0;
        if (badWindows < 2) return { action: 'none', reason: 'primera-ventana-mala', stats };
        badWindows = 0;
        if (scale > .7) {
          scale = Math.max(.7, Math.round((scale - .1) * 10) / 10);
          lastChangeAt = now;
          return { action: 'scale', scale, stats };
        }
        if (stage < 2) { stage++; lastChangeAt = now; return { action: stage === 1 ? 'shadows' : 'lod', stage, stats }; }
        return { action: 'none', reason: 'suelo', stats };
      }
      badWindows = 0;
      const margin = stats.p99Ms <= 16.7 && stats.medianMs <= 12;
      goodWindows = margin ? goodWindows + 1 : 0;
      if (goodWindows >= 3 && scale < 1 && now - lastChangeAt >= 6000) {
        scale = Math.min(1, Math.round((scale + .1) * 10) / 10);
        goodWindows = 0; lastChangeAt = now;
        return { action: 'scale', scale, stats };
      }
      return { action: 'none', reason: 'estable', stats };
    },
  };
}

// Contabilidad de caché compartida por id/hash/LOD. Los recursos
// compartidos se cuentan una vez; la expulsión LRU solo toca entradas
// con referencias a cero. El heap JS no es VRAM: esto estima bytes de
// buffers/índices/texturas declarados por el cargador.
export function createAssetCache({ budgetBytes = MOBILE_CACHE_BUDGET_BYTES } = {}) {
  const entries = new Map(); // key -> {bytes, refs, lastUsed}
  let clock = 0;
  const totalBytes = () => [...entries.values()].reduce((n, e) => n + e.bytes, 0);
  return {
    acquire(key, bytes) {
      const e = entries.get(key) ?? { bytes, refs: 0, lastUsed: 0 };
      e.refs++; e.lastUsed = ++clock; entries.set(key, e);
      return e;
    },
    release(key) {
      const e = entries.get(key);
      if (e) { e.refs = Math.max(0, e.refs - 1); e.lastUsed = ++clock; }
    },
    // Expulsa LRU sin referencias hasta caber en presupuesto.
    // Devuelve las claves expulsadas; nunca toca referencias > 0.
    evict() {
      const evicted = [];
      const idle = [...entries].filter(([, e]) => e.refs === 0)
        .sort((a, b) => a[1].lastUsed - b[1].lastUsed);
      for (const [key] of idle) {
        if (totalBytes() <= budgetBytes) break;
        entries.delete(key); evicted.push(key);
      }
      return evicted;
    },
    stats() {
      return { entries: entries.size, bytes: totalBytes(), budgetBytes,
        pinned: [...entries.values()].filter(e => e.refs > 0).length };
    },
  };
}
