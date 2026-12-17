// NS026 · Resume una pasada de benchmark (JSON) con la estadística
// pura de studio/benchmark-stats.js. Uso:
//   node scripts/builder3d-benchmark/ns026-resumir.mjs pasada.json [minSegundos]
// No declara FPS presentados si la pasada no trae fuente de
// presentación; valida equipo/navegador/build/resolución/primer plano.
import { readFileSync } from 'node:fs';
import { summarizeRun, validateBenchmarkRun }
  from '../../public/builder3d/studio/benchmark-stats.js';

const [file, min] = process.argv.slice(2);
if (!file) {
  console.error('Uso: node ns026-resumir.mjs pasada.json [minSegundos]');
  process.exit(2);
}
const run = JSON.parse(readFileSync(file, 'utf8'));
const validation = validateBenchmarkRun(run,
  { minDurationS: Number(min ?? 0) || 0 });
console.log(JSON.stringify({ validation, summary: summarizeRun(run) }, null, 2));
process.exit(validation.ok ? 0 : 1);
