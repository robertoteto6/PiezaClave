import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {featuredParts,componentPath} from '../public/featured-parts.js';
import {categories} from '../public/builder-common.js';
import {realProducts,realSpecRows,realCardRows,catalogPartUrl,catalogComparisonUrl} from '../public/real-catalog.js';

const root=new URL('../public/',import.meta.url);
const site='https://piezaclavepc.es';
const home=await readFile(new URL('index.html',root),'utf8');
const style=home.match(/href="(\/style\.css\?v=[0-9.]+)"/)[1];
const brand=home.match(/<a [^>]*class="brand"[\s\S]*?<\/a>/)[0];
const escape=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const local=url=>url.slice(site.length);
const name=p=>p.brand+' '+p.model;
const path=p=>componentPath(p.id);
const tips={
  cpu:'Comprueba el zócalo de la placa y busca esta referencia en su lista de procesadores admitidos. Revisa también la versión mínima de BIOS.',
  gpu:'Mide el espacio disponible con los ventiladores o el radiador instalados. Reserva espacio para el cable de alimentación y revisa los conectores de la fuente.',
  board:'Contrasta la CPU con la lista de soporte de la placa y comprueba la generación de RAM y el formato de la caja.',
  ram:'Verifica la generación de memoria, las ranuras disponibles y el espacio bajo el disipador. La velocidad del perfil depende también de la CPU y la placa.',
  ssd:'Consulta en el manual de la placa qué ranura admite esta interfaz y longitud. Algunas ranuras comparten líneas o desactivan puertos SATA.',
  psu:'Comprueba el formato y el espacio para los cables en la caja. Revisa los conectores de la gráfica además de la potencia nominal.',
  case:'Contrasta el formato de placa y fuente con la caja. Mide el espacio para la gráfica y la refrigeración en la posición que vayas a utilizar.',
  cooler:'Confirma el anclaje del procesador y las holguras de la caja. Revisa la altura de la RAM o el espacio del radiador con sus ventiladores.'
};
const parts=featuredParts.map(id=>{
  const p=realProducts.find(part=>part.id===id);
  if(!p||p.browseOnly||!/^[-a-z0-9]+$/.test(id)||!p.source.startsWith('https://'))throw Error('Revisar ficha '+id);
  return p;
});
if(new Set(featuredParts).size!==parts.length)throw Error('Ficha duplicada');

function layout(route,title,description,content,data){
  const canonical=site+route;
  return `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${escape(title)} | PiezaClave</title>
  <meta name="description" content="${escape(description)}">
  <link rel="canonical" href="${canonical}">
  <meta property="og:url" content="${canonical}">
  <meta property="og:title" content="${escape(title)} | PiezaClave">
  <meta property="og:description" content="${escape(description)}">
  <meta property="og:type" content="website">
  <link rel="icon" type="image/svg+xml" href="/favicon.svg">
  <link rel="stylesheet" href="${style}">
  <script type="application/ld+json">${JSON.stringify({'@context':'https://schema.org',url:canonical,...data}).replaceAll('<','\\u003c')}</script>
</head>
<body><div class="shell component-pages">
  <header class="masthead">${brand}<a class="button muted" href="/#real-builder">Monta tu PC</a></header>
  <main>${content}</main>
  <footer><span>PiezaClave</span><a href="/#catalogo-real">Explorar el catálogo completo</a></footer>
</div></body>
</html>
`;
}
function tile(p){
  return `<a class="part-tile" data-type="${p.type}" href="${path(p)}"><strong>${escape(name(p))}</strong><small>${escape(p.reference)}</small></a>`;
}
const types=Object.keys(categories);
const index=layout('/componentes/','Fichas técnicas de componentes de PC',
  'Consulta referencias de procesadores, gráficas, placas y otros componentes de PC. Compara especificaciones y revisa la compatibilidad con tu montaje.',
  `<h1>Fichas de componentes</h1>
  <p class="subtle">Selección de ${parts.length} modelos con referencias y especificaciones del fabricante.</p>
  <form class="directory-search" action="/#catalogo-real" role="search">
    <label for="directory-query">Buscar en las fichas</label>
    <div><input id="directory-query" name="buscar" type="search" maxlength="100" placeholder="Modelo, marca o referencia">
    <button class="button muted" id="directory-reset" type="button" hidden>Limpiar</button></div>
    <span id="directory-count" role="status"></span>
    <button class="button muted" type="submit">Buscar en el catálogo completo →</button>
  </form>
  <script type="module" src="${style.replace('style.css','directory.js')}"></script>
  <nav class="part-types" aria-label="Categorías">${types.map(t=>`<a href="#${t}">${categories[t]}</a>`).join('')}</nav>
  ${types.map(t=>`<section id="${t}"><h2>${categories[t]}</h2><div class="part-tiles">${parts.filter(p=>p.type===t).map(tile).join('')}</div></section>`).join('\n')}`,
  {'@type':'CollectionPage',name:'Fichas de componentes de PC',inLanguage:'es'});

function detail(p){
  const title=name(p);
  const fields=realSpecRows(p).filter(([,value])=>value!=null&&value!=='No aplica');
  const facts=realCardRows(p).filter(([,v])=>v!=null&&v!=='No aplica').slice(0,3).map(([k,v])=>k+' '+v).join(' · ');
  const related=parts.filter(q=>q.type===p.type&&q!==p);
  const intro=title+' ('+p.reference+').';
  const description=[intro,facts+'.','Comprueba la compatibilidad con tu PC.'].reduce((text,phrase)=>
    text.length+phrase.length<160?text+' '+phrase:text,'').trim();
  return layout(path(p),title+' · Ficha técnica',description,`
    <nav class="part-crumbs" aria-label="Ruta"><a href="/componentes/">Fichas</a> / <a href="/componentes/#${p.type}">${categories[p.type]}</a></nav>
    <div class="part-hero" data-type="${p.type}">
      <div><p class="builder-kicker">${categories[p.type]}</p>
      <h1>${escape(title)}</h1>
      <p class="subtle">Referencia · ${escape(p.reference)}</p>
      <div class="part-actions"><a href="${escape(local(catalogPartUrl(p.id,site)))}">Ver en el configurador →</a>
      <a href="${escape(p.source)}" rel="noopener noreferrer">Ficha oficial</a></div></div>
      <small>Ilustración de categoría</small>
    </div>
    <div class="part-columns">
      <section><h2>Especificaciones</h2>
      <dl>${fields.map(([k,v])=>`<div><dt>${escape(k)}</dt><dd>${escape(v)}</dd></div>`).join('\n')}</dl>
      ${p.launchPrice?'<p class="subtle compact">El PVP de lanzamiento es histórico. El precio y la disponibilidad actuales están sin verificar.</p>':''}</section>
      <aside><h2>Antes de elegir</h2><p>${tips[p.type]}</p>
      <h2>Comparar con otro modelo</h2>
      ${related.map(q=>`<a class="part-compare" href="${escape(local(catalogComparisonUrl([p.id,q.id],site)))}">${escape(name(q))} →</a>`).join('\n')}</aside>
    </div>
    <section><h2>Otras fichas de la categoría</h2><div class="part-tiles">${related.slice(0,3).map(tile).join('')}</div></section>`,
    {'@type':'Product',name:title,brand:{'@type':'Brand',name:p.brand},identifier:p.reference,category:categories[p.type],description,
      additionalProperty:fields.map(([name,value])=>({'@type':'PropertyValue',name,value}))});
}
const outputs=new Map([['componentes/index.html',index],...parts.map(p=>['componentes/'+p.id+'.html',detail(p)])]);
const sitemap=new URL('sitemap.xml',root);
const base=(await readFile(sitemap,'utf8')).split('</url>')[0]+'</url>';
outputs.set('sitemap.xml',base+'\n'+['/componentes/',...parts.map(path)].map(route=>'  <url><loc>'+site+route+'</loc></url>').join('\n')+'\n</urlset>\n');
const write=process.argv.includes('--write');
if(write)await mkdir(new URL('componentes/',root),{recursive:true});
for(const [file,html] of outputs){
  const url=new URL(file,root);
  if(write)await writeFile(url,html);
  else if(await readFile(url,'utf8')!==html)throw Error('Regenera las fichas con npm run fichas: '+file);
}
