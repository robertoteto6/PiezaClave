// Todo lo que hay que pasar antes de una PR importante, en un solo comando.
// Los argumentos se entregan a Playwright, p. ej.: npm run test:pr -- --workers=4
// El nombre no puede empezar por «test-»: «node --test» lo ejecutaría como una prueba
// y cada ejecución de las unitarias volvería a lanzar todo esto.
import {readFileSync, writeFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
// El generador reescribe el sitemap versionado: se deja como estaba.
const sitemap = new URL('../public/sitemap.xml', import.meta.url);
const original = readFileSync(sitemap);
const steps = [
  // Sin pruebas: las unitarias se ejecutan una sola vez, en el paso de cobertura.
  ['scripts/check.mjs', '--sin-pruebas'],
  ['--run', 'test:coverage'],
  ['scripts/generate-static.mjs'],
  ['scripts/browser.mjs', 'test', ...process.argv.slice(2)]
];
// Con Ctrl+C se interrumpe el paso en curso, pero el sitemap se restaura igual.
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => {});
try {
  for (const args of steps) {
    const result = spawnSync(process.execPath, args, {cwd: root, stdio: 'inherit'});
    if (result.error) throw result.error;
    if (result.status !== 0) {
      process.exitCode = result.status ?? 1;
      break;
    }
  }
} finally {
  writeFileSync(sitemap, original);
}
