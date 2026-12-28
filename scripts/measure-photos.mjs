// Mide dónde está la pieza en cada foto y guarda el resultado en la tabla de
// public/photo-framing.js. Necesita un Chromium de Playwright o Google Chrome.
//
//   node scripts/measure-photos.mjs             mide las fotos nuevas
//   node scripts/measure-photos.mjs --all       vuelve a medirlas todas
//   --prices FICHERO   usa las ofertas de otro price-data.js (el publicado)
//
// Mide la portada de Icecat de cada ficha y las fotos de tienda de PCBox, Beep
// y MediaMarkt. Neobyte no deja leer sus fotos: esas no se piden.
// Ejecútalo después de update-icecat-images.mjs o de añadir fichas.
import {readFile, writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright';
import {realProducts} from '../public/real-catalog.js';
import {encodeFrame, frameCode, photoKey} from '../public/photo-framing.js';
import {feedThumb} from '../public/price-view.js';

const args = process.argv.slice(2);
const all = args.includes('--all');
const pricesAt = args.indexOf('--prices');
const pricesUrl = pricesAt >= 0 ? pathToFileURL(resolve(args[pricesAt + 1])) : new URL('../public/price-data.js', import.meta.url);
const {publishedPrices} = await import(pricesUrl.href);

const photos = new Map();
const add = (src, small) => {
  const key = photoKey(src);
  if (!key) return;
  // Dos fotos distintas no pueden compartir clave.
  const twin = photos.get(key);
  if (twin && key.length === 7 && twin.src !== src) throw Error('Clave repetida: ' + twin.src + ' y ' + src);
  photos.set(key, {src, small});
};
for (const {image} of realProducts) if (image) add(image.src, image.thumb);
for (const {imageUrl, imageUrls} of publishedPrices) for (const src of imageUrls ?? [imageUrl]) if (src) add(src, feedThumb(src));

const table = new Map([...photos].map(([key, {src}]) => [key, all ? undefined : frameCode(src)]));
const pending = [...photos].filter(([key]) => table.get(key) === undefined);
const failed = [];
if (pending.length) {
  const browser = await chromium.launch().catch(() => chromium.launch({channel: 'chrome'}));
  try {
    const page = await browser.newPage();
    // Un origen http de verdad: así las fotos se piden con CORS, como en la web.
    await page.route('http://fotos.localhost/**', async (route) => {
      const {pathname} = new URL(route.request().url());
      if (pathname === '/') return route.fulfill({contentType: 'text/html', body: '<!doctype html>'});
      return route.fulfill({contentType: 'text/javascript', body: await readFile(new URL('../public' + pathname, import.meta.url), 'utf8')});
    });
    await page.goto('http://fotos.localhost/');
    for (let at = 0; at < pending.length; at += 96) {
      const batch = pending.slice(at, at + 96);
      const results = await page.evaluate(async (urls) => {
        const {probeFrame} = await import('/photo-framing.js');
        const late = () => new Promise((resolve) => setTimeout(resolve, 8000, null));
        return Promise.all(urls.map((url) => Promise.race([probeFrame(url).then((frame) => ({frame}), () => null), late()])));
      }, batch.map(([, {small}]) => small));
      results.forEach((result, i) => {
        const [key, {src}] = batch[i];
        if (result) table.set(key, result.frame ? encodeFrame(result.frame) : '');
        else failed.push(src);
      });
    }
  } finally {
    await browser.close();
  }
}
const entries = [...table].filter(([, code]) => code !== undefined).map(([key, code]) => key + '.' + code).sort();
const lines = [];
for (let at = 0; at < entries.length; at += 9) lines.push(entries.slice(at, at + 9).join(' '));
const file = new URL('../public/photo-framing.js', import.meta.url);
const source = await readFile(file, 'utf8');
await writeFile(file, source.replace(/const frames = `[^`]*`;/, () => 'const frames = `\n' + lines.join('\n') + '\n`;'));
console.log(`Fotos: ${photos.size} · medidas ahora: ${pending.length - failed.length} · sin encuadre: ${entries.filter((entry) => entry.endsWith('.')).length} · fallidas: ${failed.length}`);
for (const src of failed.slice(0, 20)) console.log('  FALLA ' + src);
