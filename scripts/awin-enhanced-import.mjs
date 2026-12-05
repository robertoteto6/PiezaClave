import {mkdir,realpath,writeFile} from 'node:fs/promises';
import {dirname,join,relative,isAbsolute} from 'node:path';
import {fileURLToPath} from 'node:url';
import {readJson,readText} from '../lib/read-price-input.mjs';
import {feedBytes,normalizeAwinExtract} from '../lib/awin-enhanced.mjs';

async function main(){
  const [file,manifest,policy,...extra]=process.argv.slice(2);
  if(!file||!manifest||!policy||extra.length)throw Error('Uso: npm run prices:pilot:import:awin -- local-data/feed.jsonl local-data/manifiesto.json local-data/fuentes.json');
  const repo=await realpath(fileURLToPath(new URL('../',import.meta.url)));
  const dir=join(repo,'local-data');
  await mkdir(dir,{recursive:true});
  if(relative(dir,await realpath(dir))!=='')throw Error('local-data no puede apuntar a otro directorio.');
  const inputPaths=await Promise.all([file,manifest,policy].map(path=>realpath(path).catch(()=>{throw Error('No se pudo abrir un archivo del piloto.');})));
  if(inputPaths.some(path=>relative(dir,dirname(path))!==''||!isAbsolute(path)))throw Error('Guarda los tres archivos en local-data/ sin enlaces externos.');
  const [body,settings,bySource]=await Promise.all([
    readText(inputPaths[0],'El extracto',feedBytes),
    readJson(inputPaths[1],'El manifiesto'),
    readJson(inputPaths[2],'La política')
  ]);
  if(!bySource||typeof bySource!=='object'||Array.isArray(bySource))throw Error('Se requiere una política por fuente.');
  const {rows,scanned,shippingPending,rejected}=normalizeAwinExtract(body,{manifest:settings,sourcePolicy:new Map(Object.entries(bySource)),asOf:new Date().toISOString()});
  const summary=JSON.stringify({leidas:scanned,observaciones:rows.length,portesPendientes:shippingPending,descartadas:rejected});
  if(!rows.length)throw Error('No hay filas aptas para el piloto. '+summary);
  await writeFile(join(dir,'lote-awin-para-revisar.json'),JSON.stringify(rows,null,2)+'\n',{flag:'wx',mode:0o600});
  console.log(summary+'\nLote privado: local-data/lote-awin-para-revisar.json. No se publicó ni se modificó la web.');
}

main().catch(e=>{
  console.error(e.code==='EEXIST'?'Ya existe un lote; revísalo antes de importar otro.':e.code?'No se pudo guardar el lote privado.':e.message);
  process.exitCode=1;
});
