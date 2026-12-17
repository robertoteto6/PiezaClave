// Servidor de desarrollo/pruebas específico del visor (NS012).
// Sirve solo public/builder3d/ sin depender de server.mjs, build.mjs ni
// scripts de la web principal:  node public/builder3d/dev-server.mjs [puerto]
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));
const port = Number(process.argv[2] ?? 4173);
// NS021: laboratorio privado PCM-023/Noctua. Solo si BUILDER3D_LAB_DIR
// apunta al directorio privado local; nunca en despliegue (este servidor
// no se ejecuta en Cloudflare) y los GLB no entran en public/.
const labDir = process.env.BUILDER3D_LAB_DIR || null;
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript',
  '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.glb': 'model/gltf-binary', '.txt': 'text/plain', '.svg': 'image/svg+xml',
  '.png': 'image/png',
};

const server = createServer(async (req, res) => {
  try {
    let path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    if (path === '/' || path === '/builder3d' || path === '/builder3d/') path = '/index.html';
    if (path.startsWith('/builder3d/')) path = path.slice('/builder3d'.length);
    // NS019 ciclo25: marca exacta de la raíz pública (favicon y
    // wordmark del cubrefuente) por lista blanca: antes 2×404 por
    // carga en el laboratorio aislado ensuciaban la consola.
    if (labDir && path.startsWith('/lab/')) {
      const f = normalize(join(labDir, path.slice(5)));
      if (!f.startsWith(normalize(labDir)) || !f.endsWith('.glb')) { res.writeHead(403).end(); return; }
      const body = await readFile(f);
      res.writeHead(200, { 'content-type': 'model/gltf-binary', 'cache-control': 'no-store' });
      res.end(body); return;
    }
    const brand = ['/favicon.svg', '/logo-wordmark.svg', '/logo.svg'].includes(path)
      ? normalize(join(root, '..', path)) : null;
    const file = brand ?? normalize(join(root, path));
    if (!brand && !file.startsWith(root)) { res.writeHead(403).end(); return; }
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(body);
  } catch { res.writeHead(404).end('not found'); }
});
server.listen(port, () => console.log(`builder3d lab http://localhost:${server.address().port}/builder3d/`));
