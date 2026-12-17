import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

const code = path.dirname(fileURLToPath(import.meta.url));
const evidence = path.dirname(code);
const publicDir = path.resolve(process.argv[2] ?? path.join(evidence, '../paquete'), 'visor/public');
const port = Number(process.argv[3] ?? 4198);
const allowed = new Set(['harness.html', 'harness.mjs', 'early.js']);
const mime = { '.js':'text/javascript', '.mjs':'text/javascript', '.css':'text/css',
  '.html':'text/html', '.json':'application/json', '.svg':'image/svg+xml', '.png':'image/png',
  '.glb':'model/gltf-binary', '.wasm':'application/wasm', '.webp':'image/webp' };
const json = value => JSON.stringify(value, null, 2);
const saveJson = (name, value) => fs.writeFile(path.join(evidence, name), json(value));
const events = path.join(evidence, 'logs', 'ejecucion-abs008.ndjson');
for (const dir of ['logs','capturas']) await fs.mkdir(path.join(evidence, dir), {recursive:true});

http.createServer(async (req, res) => {
  const reply = (status, type, body) => {
    res.writeHead(status, {'Content-Type':type, 'Cache-Control':'no-store'});
    res.end(body);
  };
  try {
    const url = new URL(req.url, 'http://127.0.0.1');
    const key = decodeURIComponent(url.pathname);
    if (req.method === 'POST') {
      if (req.headers.origin !== 'http://127.0.0.1:' + port) return reply(403,'text/plain','Origin');
      const chunks = [];
      let size = 0;
      for await (const chunk of req) {
        size += chunk.length;
        if(size > 20_000_000) throw Error('Body too large');
        chunks.push(chunk);
      }
      const body = Buffer.concat(chunks);
      if (key === '/save/log') await fs.appendFile(events, body.toString() + '\n');
      else if (key === '/save/results') await saveJson('benchmark-huawei-validado.json', JSON.parse(body));
      else if (/^\/save\/(?:max|vista)-lod[01]\.png$/.test(key)) {
        if (body.subarray(0,8).toString('hex') !== '89504e470d0a1a0a') throw Error('Invalid PNG');
        await fs.writeFile(path.join(evidence,'capturas',path.basename(key)),body);
      } else return reply(404,'text/plain','Route');
      return reply(200,'text/plain','OK');
    }
    if (key === '/system') return reply(200,'application/json',json({freeRamBytes:os.freemem(),totalRamBytes:os.totalmem()}));
    if (/(^|\/)(lab|private|privado|restringid\w*)(\/|$)/i.test(key)) return reply(403,'text/plain','Blocked');
    const localName = key === '/' ? 'harness.html' : key.slice(1);
    const isCode = allowed.has(localName);
    const root = isCode ? code : publicDir;
    const rel = isCode ? localName : key.slice(1) + (key.endsWith('/') ? 'index.html' : '');
    const file = path.resolve(root, rel);
    if (!file.startsWith(root + path.sep)) return reply(403,'text/plain','Path');
    let body = await fs.readFile(file);
    if (rel === 'builder3d/index.html') {
      // Attach error observers before the viewer module runs. Viewer files stay intact.
      body = body.toString().replace('<head>', '<head><script src="/early.js"></script>');
    }
    reply(200, mime[path.extname(file)] ?? 'application/octet-stream', body);
  } catch (error) {
    reply(error.code === 'ENOENT' ? 404 : 500,'text/plain',String(error.message));
  }
}).listen(port,'127.0.0.1',() => console.log('ABS-008 http://127.0.0.1:' + port + '/'));

