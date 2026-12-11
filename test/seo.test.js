import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {server} from '../server.mjs';

const root = new URL('../', import.meta.url);
const read = (path) => readFile(new URL(path, root), 'utf8');
const site = 'https://piezaclavepc.es';

test('la portada lleva metadatos de búsqueda y datos estructurados válidos', async () => {
  const markup = await read('public/index.html');
  const description = markup.match(/<meta name="description" content="([^"]+)">/)?.[1];
  assert.ok(description, 'meta description');
  assert.ok(description.length >= 120 && description.length <= 160, 'descripción entre 120 y 160 caracteres');
  assert.ok(markup.includes(`<link rel="canonical" href="${site}/">`), 'canonical');
  assert.ok(markup.includes('<meta property="og:title"'), 'Open Graph');
  assert.ok(markup.includes('<meta name="twitter:card" content="summary">'), 'Twitter Card');
  const jsonLd = JSON.parse(markup.match(/<script type="application\/ld\+json">([\s\S]+?)<\/script>/)?.[1] ?? 'null');
  assert.equal(jsonLd['@type'], 'WebApplication');
  assert.equal(jsonLd.name, 'PiezaClave');
  assert.equal(jsonLd.url, site + '/');
  assert.equal(jsonLd.inLanguage, 'es');
});

test('la portada lleva el snippet de Google Tag Manager con el contenedor del sitio', async () => {
  const markup = await read('public/index.html');
  assert.ok(markup.includes("'GTM-MR9J3LQ8'"), 'ID del contenedor en el script de head');
  assert.ok(markup.includes('https://www.googletagmanager.com/gtm.js?id='), 'script gtm.js');
  assert.ok(markup.includes('<noscript><iframe src="https://www.googletagmanager.com/ns.html?id=GTM-MR9J3LQ8"'), 'noscript tras <body>');
  assert.ok(markup.indexOf('googletagmanager') < markup.indexOf('<meta name="theme-color"'), 'GTM antes de los metadatos SEO');
});

test('la portada enlaza el favicon como archivo real', async () => {
  const markup = await read('public/index.html');
  assert.ok(markup.includes('<link rel="icon" type="image/svg+xml" href="/favicon.svg">'), 'favicon como archivo');
  assert.ok(!markup.includes('data:image/svg+xml'), 'sin favicon en data URI');
  const favicon = await read('public/favicon.svg');
  assert.ok(favicon.includes("M12 3 21 8v8l-9 5-9-5V8z"), 'favicon con la marca del sitio');
});

test('los recursos de marca y la página 404 se sirven con su tipo de contenido', async () => {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const base = `http://127.0.0.1:${server.address().port}`;
    for (const [path, type] of [
      ['/favicon.svg', 'image/svg+xml'], ['/404.html', 'text/html'],
    ]) {
      const res = await fetch(base + path);
      assert.equal(res.status, 200, path);
      assert.ok(res.headers.get('content-type').startsWith(type), path);
    }
    for (const path of ['/no-existe', '/cpu', '/real-data.js']) {
      const res = await fetch(base + path);
      assert.equal(res.status, 404, path);
      const body = await res.text();
      assert.ok(body.includes('Página no encontrada'), path + ' muestra la página 404');
      assert.ok(body.includes('href="/"'), path + ' enlaza a la portada');
    }
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('el sitemap lleva la fecha de la última fusión a main', async () => {
  const sitemap = await read('public/sitemap.xml');
  assert.match(sitemap, /<lastmod>2026-12-11<\/lastmod>/);
});

test('robots.txt y sitemap.xml existen y se sirven con su tipo de contenido', async () => {
  const robots = await read('public/robots.txt');
  assert.match(robots, /Sitemap: https:\/\/piezaclavepc\.es\/sitemap\.xml/);
  const sitemap = await read('public/sitemap.xml');
  assert.match(sitemap, /<loc>https:\/\/piezaclavepc\.es\/<\/loc>/);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const base = `http://127.0.0.1:${server.address().port}`;
    for (const [path, type] of [['/robots.txt', 'text/plain'], ['/sitemap.xml', 'application/xml']]) {
      const res = await fetch(base + path);
      assert.equal(res.status, 200, path);
      assert.ok(res.headers.get('content-type').startsWith(type), path);
      assert.equal(await res.text(), await read('public' + path));
    }
    assert.equal((await fetch(base + '/no-existe')).status, 404);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('cada ficha del directorio se sirve sin JavaScript y enlaza su modelo y comparaciones',async ()=>{
  const {featuredParts,componentPath}=await import('../public/featured-parts.js');
  const {realProducts,realPresets,parseRealCompareCode,realCompareParam}=await import('../public/real-catalog.js');
  const sitemap=await read('public/sitemap.xml');
  const directory=await read('public/componentes/index.html');
  for(const id of Object.values(realPresets).flatMap(Object.values))assert.ok(featuredParts.includes(id),id);
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  try{
    const base='http://127.0.0.1:'+server.address().port;
    assert.equal(await (await fetch(base+'/componentes/')).text(),directory);
    assert.equal((await fetch(base+'/componentes/no-existe')).status,404);
    for(const id of featuredParts){
      const path=componentPath(id),part=realProducts.find(p=>p.id===id);
      assert.ok(directory.includes('href="'+path+'"'));
      assert.ok(sitemap.includes('<loc>'+site+path+'</loc>'));
      const response=await fetch(base+path);
      assert.equal(response.status,200);
      const html=await response.text();
      const data=JSON.parse(html.match(/<script type="application\/ld\+json">(.+?)<\/script>/)[1]);
      assert.equal(data.url,site+path);
      assert.equal(data.identifier,part.reference);
      assert.equal(data.name,part.brand+' '+part.model);
      assert.ok(html.includes('rel="canonical" href="'+data.url+'"'));
      assert.ok(html.includes('href="/?pieza='+id+'#catalogo-real"'));
      assert.ok(!data.offers&&!data.aggregateRating);
      const links=[...html.matchAll(/class="part-compare" href="([^"]+)"/g)];
      assert.ok(links.length);
      for(const [,link] of links){
        const ids=parseRealCompareCode(new URL(link,site).searchParams.get(realCompareParam));
        assert.equal(ids[0],id);
        assert.ok(featuredParts.includes(ids[1]));
      }
    }
  }finally{await new Promise(resolve=>server.close(resolve));}
});
