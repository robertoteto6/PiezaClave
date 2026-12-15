import {realpath,writeFile} from 'node:fs/promises';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {readText} from '../lib/read-price-input.mjs';
import {previewTradeDoubler,tdStores} from '../lib/tradedoubler-catalog.mjs';
import {realProducts} from '../public/real-catalog.js';

const root=fileURLToPath(new URL('../local-data',import.meta.url));
const safeJson=(s,label)=>{try{return JSON.parse(s);}catch{throw Error(label+' no contiene JSON válido.');}};
async function main(){
  const [store,publisherId,...files]=process.argv.slice(2);
  if(!Object.hasOwn(tdStores,store)||!/^\d{1,12}$/.test(publisherId??'')||!files.length||files.length>500){
    throw Error('Uso: node scripts/tradedoubler-catalog-preview.mjs pcbox|beep ID_WEB local-data/pagina.json [...]');
  }
  if(await realpath(root)!==root)throw Error('local-data no puede ser un enlace.');
  const pages=[];
  let bytes=0;
  for(const file of files){
    const path=await realpath(file).catch(()=>{throw Error('No se pudo abrir una página local.');});
    if(dirname(path)!==root)throw Error('Guarda las páginas directamente en local-data/.');
    const page=await readText(path,'La página');
    bytes+=Buffer.byteLength(page);
    if(bytes>80*1024*1024)throw Error('El lote local excede 80 MiB.');
    pages.push(safeJson(page,'La página'));
  }
  const result=previewTradeDoubler(pages,{store,publisherId,parts:realProducts,asOf:new Date().toISOString()});
  const output='tradedoubler-'+store+'-para-revisar.json';
  await writeFile(join(root,output),JSON.stringify(result,null,2)+'\n',{flag:'wx',mode:0o600});
  console.log(JSON.stringify({store,total:result.total,leidas:result.scanned,completo:result.complete,
    ofertas:result.observations.length,candidatos:result.catalogueReview.length,fotosPorRevisar:result.photoReview.length,
    descartes:result.rejected,output:'local-data/'+output},null,2));
}
main().catch(e=>{console.error(e.code==='EEXIST'?'Ya existe un lote; revísalo antes de importar otro.':e.code?'No se pudo leer o guardar el lote local.':e.message);process.exitCode=1;});
