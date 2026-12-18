#!/usr/bin/env node
// ABS-023 · Comprobación de portabilidad Windows/Linux y salud estática.
// Solo lectura sobre el worktree auditado. Comprueba:
//   - rutas absolutas locales en código (C:\..., /Users/..., /home/..., /mnt/...)
//   - importaciones relativas que no resuelven a un archivo existente
//   - scripts de package.json que referencian archivos ausentes
//   - dependencias declaradas no instaladas en node_modules
//   - finales de línea (CRLF/LF) por archivo de código
//   - comandos dependientes de shell en package.json
//   - archivos con contenido normalizado duplicado
//
// Uso: node scripts/comprobar_portabilidad.mjs --root <worktree> [--out <dir>]
import { readdirSync, readFileSync, statSync, existsSync, writeFileSync, mkdirSync, lstatSync } from 'node:fs';
import { join, relative, resolve, extname, dirname } from 'node:path';
import { createHash } from 'node:crypto';

const args = process.argv.slice(2);
const arg = (flag, fallback) => { const i = args.indexOf(flag); return i >= 0 && args[i + 1] ? args[i + 1] : fallback; };
const ROOT = resolve(arg('--root', new URL('../../', import.meta.url).pathname));
const OUT = resolve(arg('--out', new URL('./evidencia/', import.meta.url).pathname));

const SKIP_DIRS = new Set(['.git', 'node_modules', 'dist', 'models', '.codex']);
const walk = (dir, acc = []) => {
  for (const name of readdirSync(dir)) {
    if (SKIP_DIRS.has(name)) continue;
    const full = join(dir, name);
    let st;
    try { st = lstatSync(full); } catch { continue; }
    if (st.isSymbolicLink()) continue;
    if (st.isDirectory()) walk(full, acc);
    else if (st.isFile()) acc.push(full);
  }
  return acc;
};
const files = walk(ROOT);
const rel = f => relative(ROOT, f).replace(/\\/g, '/');
const findings = [];
const add = (codigo, severidad, archivo, detalle) => findings.push({ codigo, severidad, archivo, detalle });

const CODE_EXT = new Set(['.js', '.mjs', '.cjs', '.json', '.html', '.css', '.yml', '.yaml', '.ps1', '.sh']);
const codeFiles = files.filter(f => CODE_EXT.has(extname(f).toLowerCase()));
const isVendor = f => /vendor-three|node_modules/.test(f);
const read = f => readFileSync(f, 'utf8');

// 1. Rutas absolutas locales --------------------------------------------
const absPatterns = [
  [/(?<![\\A-Za-z0-9_])[A-Za-z]:[\\/]/, 'ruta Windows absoluta'],
  [/(^|[^\w:])\/(?:Users|home|mnt)\/[A-Za-z0-9_.-]+\//, 'ruta POSIX absoluta'],
  [/file:\/\/\/(?:[A-Za-z]:|\/)/, 'URL file:/// absoluta'],
];
let absChecked = 0;
for (const f of codeFiles) {
  if (isVendor(f)) continue;
  absChecked++;
  const text = read(f);
  text.split(/\r?\n/).forEach((line, i) => {
    if (/\bhttps?:\/\//.test(line)) return;
    for (const [re, label] of absPatterns) {
      if (re.test(line)) add('RUTA_ABSOLUTA', 'alta', rel(f), `${label} en línea ${i + 1}: ${line.trim().slice(0, 160)}`);
    }
  });
}

// 2. Importaciones relativas --------------------------------------------
const importRe = /(?:from\s+|import\s*\(\s*)['"](\.{1,2}\/[^'"]+)['"]/g;
const importFiles = files.filter(f => /\.(?:m?js)$/.test(f) && !isVendor(f) && !/(^|\/)(public\/(?:real-|gaming-|app\.js|analytics\.js|builder-common\.js|change-trial|personal-budget|budget-view|price-view|cpu-gaming))/.test(rel(f)));
let importsChecked = 0, importsTotal = 0;
for (const f of importFiles) {
  const text = read(f);
  for (const m of text.matchAll(importRe)) {
    const spec = m[1].split('?')[0];
    if (/\.(?:css|svg|webp|png|glb|wasm)$/.test(spec)) continue;
    importsTotal++;
    const target = resolve(dirname(f), spec);
    if (!existsSync(target)) {
      add('IMPORT_INEXISTENTE', 'alta', rel(f), `no resuelve «${m[1]}» → ${relative(ROOT, target).replace(/\\/g, '/')}`);
    } else importsChecked++;
  }
}

// 3. package.json: scripts y dependencias --------------------------------
const pkgPath = join(ROOT, 'package.json');
let pkg = null;
if (existsSync(pkgPath)) {
  pkg = JSON.parse(read(pkgPath));
  for (const [name, cmd] of Object.entries(pkg.scripts ?? {})) {
    const tokens = String(cmd).split(/\s+/);
    for (const tok of tokens) {
      if (/^(?:scripts|lib|test|public)[/\\][^\s]+\.(?:m?js)$/.test(tok)) {
        if (!existsSync(join(ROOT, tok))) add('SCRIPT_ARCHIVO_AUSENTE', 'alta', 'package.json', `script «${name}» referencia ${tok}`);
      }
    }
    if (/powershell|cmd(\.exe)?\s+\/c|\brm -rf\b|\bcp -r\b|\bcopy \b|\bdel \b/i.test(cmd))
      add('SCRIPT_DEPENDIENTE_SHELL', 'media', 'package.json', `script «${name}» usa sintaxis de shell: ${cmd}`);
  }
  for (const dep of Object.keys(pkg.devDependencies ?? {})) {
    if (!existsSync(join(ROOT, 'node_modules', dep, 'package.json')))
      add('DEPENDENCIA_AUSENTE', 'media', 'package.json', `devDependency ${dep} no instalada en node_modules`);
  }
  const nodeMajor = Number(process.versions.node.split('.')[0]);
  const engines = String(pkg.engines?.node ?? '');
  if (engines && !new RegExp(`(?:\\^|\\||>=)\\s*${nodeMajor}(?:\\.|\\b)`).test(engines))
    add('NODE_FUERA_DE_RANGO', 'media', 'package.json', `Node ${process.versions.node} fuera de engines.node (${engines})`);
}

// 4. Finales de línea ----------------------------------------------------
const eol = { crlf: [], lf: [], mixed: [] };
for (const f of codeFiles) {
  if (isVendor(f) || extname(f).toLowerCase() === '.json' && f.endsWith('package-lock.json')) continue;
  const buf = readFileSync(f);
  if (buf.includes(0)) continue;
  const text = buf.toString('utf8');
  const crlf = (text.match(/\r\n/g) ?? []).length;
  const lfOnly = (text.match(/(?<!\r)\n/g) ?? []).length;
  if (crlf && lfOnly) eol.mixed.push(rel(f));
  else if (crlf) eol.crlf.push(rel(f));
  else if (lfOnly) eol.lf.push(rel(f));
}
// Pruebas que comparan fuente con expresiones regulares multilínea o miden bytes:
// el CRLF del checkout Windows (core.autocrlf=true) altera el resultado.
const sourceRegexTests = [];
for (const f of files.filter(f => /\/test\/.*\.(?:m?js)$/.test(rel(f)))) {
  const text = read(f);
  if (/readFileSync\(|read\('public\//.test(text) && /\\n/.test(text))
    sourceRegexTests.push(rel(f));
}
for (const f of sourceRegexTests)
  add('PRUEBA_SENSIBLE_EOL', 'media', f, 'lee fuentes y compara con regex multilínea o bytes; revisar normalización LF');
if (eol.mixed.length) add('MEZCLA_EOL', 'baja', 'varios', `${eol.mixed.length} archivos con CRLF y LF mezclados: ${eol.mixed.slice(0, 8).join(', ')}`);

// 5. Código duplicado (contenido normalizado idéntico) -------------------
const normHash = new Map();
for (const f of codeFiles) {
  if (isVendor(f)) continue;
  const ext = extname(f).toLowerCase();
  if (ext === '.json' || ext === '.html' || ext === '.css') continue;
  if (statSync(f).size < 400) continue;
  const norm = read(f).replace(/\r\n/g, '\n').split('\n').map(l => l.replace(/\s+$/, '')).join('\n').trim();
  const h = createHash('sha256').update(norm).digest('hex');
  if (!normHash.has(h)) normHash.set(h, []);
  normHash.get(h).push(rel(f));
}
const dupFiles = [...normHash.values()].filter(v => v.length > 1);
for (const group of dupFiles) add('ARCHIVO_DUPLICADO', 'media', group[0], `contenido idéntico (normalizado LF): ${group.join(' | ')}`);

// Resumen -----------------------------------------------------------------
const byCode = {};
for (const f of findings) byCode[f.codigo] = (byCode[f.codigo] ?? 0) + 1;
const summary = {
  root: ROOT, generatedAt: new Date().toISOString(),
  node: process.versions.node, platform: process.platform,
  filesTotal: files.length, codeFiles: codeFiles.length,
  absolutePathScan: { checked: absChecked },
  imports: { files: importFiles.length, total: importsTotal, resolved: importsChecked },
  eol: { crlf: eol.crlf.length, lf: eol.lf.length, mixed: eol.mixed.length },
  duplicateFileGroups: dupFiles.length,
  findings: findings.length, byCode,
};
mkdirSync(OUT, { recursive: true });
writeFileSync(join(OUT, 'portabilidad.json'), JSON.stringify({ summary, eol, findings }, null, 2), 'utf8');
const esc = v => { const s = String(v ?? ''); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
writeFileSync(join(OUT, 'portabilidad.csv'),
  'codigo,severidad,archivo,detalle\n' + findings.map(f => [f.codigo, f.severidad, f.archivo, f.detalle].map(esc).join(',')).join('\n') + '\n', 'utf8');
console.log(JSON.stringify(summary, null, 2));
for (const f of findings.filter(f => f.severidad === 'alta')) console.log('ALTA ' + f.codigo + ' ' + f.archivo + ': ' + f.detalle);
const high = findings.some(f => f.severidad === 'alta');
process.exit(high ? 1 : 0);
