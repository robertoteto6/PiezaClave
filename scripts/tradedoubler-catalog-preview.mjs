import {realpath,writeFile} from 'node:fs/promises';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {readText} from '../lib/read-price-input.mjs';
import {previewTradeDoubler,splitUnlimitedFeed,tdStores} from '../lib/tradedoubler-catalog.mjs';
import {summarizeTradeDoubler} from '../lib/tradedoubler-coverage.mjs';
import {realProducts} from '../public/real-catalog.js';

const root=fileURLToPath(new URL('../local-data',import.meta.url));
const safeJson=(s,label)=>{try{return JSON.parse(s);}catch{throw Error(label+' no contiene JSON válido.');}};
async function readLocal(file,maxBytes){
  const path=await realpath(file).catch(()=>{throw Error('No se pudo abrir un archivo local.');});
  if(dirname(path)!==root)throw Error('Guarda los archivos directamente en local-data/.');
  return readText(path,'El archivo',maxBytes);
}
async function main(){
  const [store,publisherId,...args]=process.argv.slice(2);
  if(await realpath(root)!==root)throw Error('local-data no puede ser un enlace.');
  if(store==='--report'){
    const files=[publisherId,...args];
    if(files.length!==2||files.some(f=>!f))throw Error('Uso: --report local-data/lote-pcbox.json local-data/lote-beep.json');
    const batches=[];
    for(const file of files)batches.push(safeJson(await readLocal(file,48*1024*1024),'El lote'));
    console.log(JSON.stringify(summarizeTradeDoubler(batches,realProducts),null,2));
    return;
  }
  const whole=args[0]==='--unlimited';
  const expected=whole&&/^\d+$/.test(args[1]??'')?Number(args[1]):null;
  const files=whole?args.slice(2):args;
  if(!Object.hasOwn(tdStores,store)||!/^\d{1,12}$/.test(publisherId??'')||!files.length||files.length>500){
    throw Error('Uso: node scripts/tradedoubler-catalog-preview.mjs pcbox|beep ID_WEB local-data/pagina.json [...]');
  }
  if(whole&&(!expected||files.length!==1))throw Error('Uso: tienda ID_WEB --unlimited TOTAL_DEL_PANEL local-data/catalogo.json');
  let pages=[];
  let bytes=0;
  for(const file of files){
    const page=await readLocal(file,whole?100*1024*1024:8*1024*1024);
    bytes+=Buffer.byteLength(page);
    if(bytes>100*1024*1024)throw Error('El lote local excede 100 MiB.');
    pages.push(safeJson(page,'La página'));
  }
  if(whole)pages=splitUnlimitedFeed(pages[0],expected);
  const result=previewTradeDoubler(pages,{store,publisherId,parts:realProducts,asOf:new Date().toISOString()});
  const output='tradedoubler-'+store+'-para-revisar.json';
  await writeFile(join(root,output),JSON.stringify(result,null,2)+'\n',{flag:'wx',mode:0o600});
  console.log(JSON.stringify({store,total:result.total,leidas:result.scanned,completo:result.complete,
    ofertas:result.observations.length,candidatos:result.catalogueReview.length,fotosPorRevisar:result.photoReview.length,
    descartes:result.rejected,output:'local-data/'+output},null,2));
}
main().catch(e=>{console.error(e.code==='EEXIST'?'Ya existe un lote; revísalo antes de importar otro.':e.code?'No se pudo leer o guardar el lote local.':e.message);process.exitCode=1;});
