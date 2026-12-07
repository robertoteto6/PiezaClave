import {readFileSync,writeFileSync} from 'node:fs';
import {realProducts,realEras} from '../public/real-catalog.js';

const labels={cpu:'Procesadores',gpu:'Tarjetas gráficas',board:'Placas base',ram:'Memoria RAM',ssd:'Almacenamiento',psu:'Fuentes',case:'Cajas',cooler:'Disipadores'};
const heading=['Sección','Total','Montaje','Solo ficha',...Object.keys(realEras),'Sin año','Marcas'];
const rows=Object.entries(labels).map(([type,label])=>{
  const parts=realProducts.filter(p=>p.type===type);
  const known=Object.values(realEras).map(([first,last])=>parts.filter(p=>p.year>=first&&p.year<=last).length);
  return [label,parts.length,parts.filter(p=>!p.browseOnly).length,parts.filter(p=>p.browseOnly).length,
    ...known,parts.filter(p=>!p.year).length,[...new Set(parts.map(p=>p.brand))].sort((a,b)=>a.localeCompare(b,'es')).join(', ')];
});
const row=cells=>'| '+cells.join(' | ')+' |';
const table=[row(heading),row(heading.map(()=> '---')),...rows.map(row)].join('\n');
const mode=process.argv[2];
if(!mode)console.log(table);
else {
  if(!['--write','--check'].includes(mode))throw Error('Modo esperado: --write o --check.');
  const doc=new URL('../docs/COBERTURA-CATALOGO.md',import.meta.url);
  const old=readFileSync(doc,'utf8').replace(/\r\n/g,'\n');
  const area=/<!-- coverage:start -->\n[\s\S]*?<!-- coverage:end -->/;
  if(!area.test(old))throw Error('No se encontró la sección de cobertura.');
  const next=old.replace(area,'<!-- coverage:start -->\n\n'+table+'\n\n<!-- coverage:end -->');
  if(mode==='--write')writeFileSync(doc,next,'utf8');
  else if(old!==next)throw Error('Cobertura desactualizada: ejecuta npm run catalog:coverage -- --write.');
}
