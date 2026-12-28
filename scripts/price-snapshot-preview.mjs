import {mkdir,writeFile} from 'node:fs/promises';
import {readJson} from '../lib/read-price-input.mjs';
import {preparePriceSnapshot,snapshotModule} from '../lib/price-snapshot.mjs';

async function main(){
  const [lote,politica,asOf,...extra]=process.argv.slice(2);
  if(!lote||!politica||!asOf||extra.length)throw Error('Uso: npm run prices:pilot:preview -- lote.json fuentes.json fecha-UTC');
  if(Math.abs(Date.now()-Date.parse(asOf))>3600000||Date.parse(asOf)>Date.now())throw Error('Usa la hora UTC real de comprobación, no una fecha histórica o futura.');
  const [rows,config]=await Promise.all([readJson(lote,'El lote'),readJson(politica,'La política')]);
  if(!config||typeof config!=='object'||Array.isArray(config))throw Error('La política debe ser un objeto por ID de fuente.');
  const prices=preparePriceSnapshot(rows,{sourcePolicy:new Map(Object.entries(config)),asOf});
  if(!prices.length)throw Error('No hay ofertas autorizadas y vigentes para revisar. No se generó un archivo.');
  await mkdir(new URL('../local-data/',import.meta.url),{recursive:true});
  await writeFile(new URL('../local-data/precios-para-revisar.js',import.meta.url),snapshotModule(prices,{compact:false}),{flag:'wx'});
  console.log('Ofertas para revisar: '+prices.length+'. Archivo: local-data/precios-para-revisar.js. No se publicó ni se modificó la web.');
}
main().catch(e=>{console.error(e.code==='EEXIST'?'Ya existe una revisión anterior. Renómbrala antes de generar otro lote.':e.message);process.exitCode=1;});
