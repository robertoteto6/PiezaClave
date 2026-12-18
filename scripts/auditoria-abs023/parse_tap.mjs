// ABS-023 · Parser de salida TAP de `node --test`.
// Uso: node scripts/parse_tap.mjs <archivo.tap> [salida.json]
// Extrae cada fallo con su prueba, archivo de origen, tipo y mensaje normalizado.
import { readFileSync, writeFileSync } from 'node:fs';

const [, , input, output] = process.argv;
if (!input) {
  console.error('Uso: node scripts/parse_tap.mjs <archivo.tap> [salida.json]');
  process.exit(2);
}

const buf = readFileSync(input);
const raw = buf[0] === 0xff && buf[1] === 0xfe ? buf.subarray(2).toString('utf16le')
  : buf[0] === 0xef && buf[1] === 0xbb ? buf.subarray(3).toString('utf8')
  : buf.toString('utf8');
const lines = raw.split(/\r?\n/);

const stats = {};
const failures = [];
let current = null;

for (let i = 0; i < lines.length; i++) {
  const line = lines[i];
  const stat = /^# (tests|suites|pass|fail|cancelled|skipped|todo|duration_ms) (.+)$/.exec(line);
  if (stat) { stats[stat[1]] = Number(stat[2]); continue; }

  const notOk = /^not ok \d+ - (.+)$/.exec(line);
  if (notOk) {
    current = { test: notOk[1], location: null, failureType: null, error: '' };
    failures.push(current);
    continue;
  }
  if (!current) continue;

  const loc = /^\s+location: '(.+)'\s*$/.exec(line);
  if (loc) { current.location = loc[1].replace(/\\\\/g, '\\'); continue; }
  const ft = /^\s+failureType: '(.+)'\s*$/.exec(line);
  if (ft) { current.failureType = ft[1]; continue; }
  const errInline = /^\s+error: '(.*)'\s*$/.exec(line);
  if (errInline) { current.error = errInline[1].replace(/''/g, "'"); continue; }
  const err = /^\s+error: \|-\s*$/.exec(line);
  if (err) {
    const buf = [];
    for (let j = i + 1; j < lines.length; j++) {
      if (/^\s{2}\.\.\.\s*$/.test(lines[j])) break;
      buf.push(lines[j].replace(/^\s{4}/, ''));
    }
    current.error = buf.join('\n').trim();
    continue;
  }
  if (/^\s{2}\.\.\.\s*$/.test(line)) current = null;
}

for (const f of failures) {
  f.file = f.location ? f.location.replace(/^.*[\\/]/, '') : null;
  f.errorFirst = (f.error.split(/\n/)[0] || '').replace(/\s+/g, ' ').slice(0, 400);
  f.errorKind = classify(f.errorFirst);
}

function classify(msg) {
  if (/did not match the regular expression/.test(msg)) return 'regex-fuente';
  if (/Expected values to be strictly equal/.test(msg) || /strictly deep equal/.test(msg)) return 'valor-esperado';
  if (/presupuesto|348 KB|349/.test(msg)) return 'presupuesto-tamano';
  if (/ENOENT|no such file|Cannot find/.test(msg)) return 'archivo-ausente';
  if (/is not a function|undefined/.test(msg)) return 'api-ausente';
  return 'otro';
}

const byKind = {};
const byFile = {};
for (const f of failures) {
  byKind[f.errorKind] = (byKind[f.errorKind] || 0) + 1;
  byFile[f.file] = (byFile[f.file] || 0) + 1;
}

const result = { input, stats, failureCount: failures.length, byKind, byFile, failures };
const json = JSON.stringify(result, null, 2);
if (output) writeFileSync(output, json);
console.log(json);
