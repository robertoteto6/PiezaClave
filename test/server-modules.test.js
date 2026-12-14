import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {server} from '../server.mjs';

// Integración: el servidor HTTP real debe servir TODOS los módulos JS que
// la app importa. La lista se deriva del grafo de imports real (index.html
// -> app.js -> ...), no de una lista manual: así un módulo nuevo olvidado
// en server.mjs (como pasó con real-image-data.js en la PR #313) rompe
// este test en vez de romper `npm start`.
async function importedModules() {
  const seen = new Set();
  const queue = [];
  const html = await readFile(new URL('../public/index.html', import.meta.url), 'utf8');
  for (const match of html.matchAll(/<script[^>]+src="\/([^"?]+\.js)(?:\?[^"]*)?"/g)) {
    queue.push(match[1]);
  }
  while (queue.length) {
    const name = queue.pop();
    if (seen.has(name)) continue;
    seen.add(name);
    const source = await readFile(new URL('../public/' + name, import.meta.url), 'utf8');
    // Resolver relativos al directorio del módulo (p. ej. builder3d/),
    // incluidos los import() dinámicos entre paréntesis.
    const dir = name.includes('/') ? name.slice(0, name.lastIndexOf('/') + 1) : '';
    for (const match of source.matchAll(/(?:from\s+|import\s*\(?\s*)['"]\.\/([^'"]+\.js)(?:\?[^'"]*)?['"]/g)) {
      queue.push(dir + match[1]);
    }
  }
  return [...seen].sort();
}

test('el servidor sirve la home y todos los módulos JS importados por la app', async (t) => {
  const modules = await importedModules();
  assert.ok(modules.includes('app.js'), 'grafo desde index.html: ' + modules.join(', '));
  assert.ok(modules.includes('real-catalog.js'), 'catálogo en el grafo');
  assert.ok(modules.includes('real-image-data.js'), 'mapa de fotos en el grafo');
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  const base = 'http://127.0.0.1:' + server.address().port;
  for (const path of ['/', ...modules.map((name) => '/' + name)]) {
    const response = await fetch(base + path);
    assert.equal(response.status, 200, path + ' debe servirse (¿falta en server.mjs?)');
    await response.text();
  }
});
