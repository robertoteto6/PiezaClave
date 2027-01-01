import {mkdir,realpath,writeFile,link,unlink,rename,rm} from 'node:fs/promises';
import {createHash,randomUUID} from 'node:crypto';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {readText} from '../lib/read-price-input.mjs';
import {previewTradeDoubler,splitUnlimitedFeed,tdStores} from '../lib/tradedoubler-catalog.mjs';
import {planTradeDoublerCheckout,prepareTradeDoublerFeedSnapshot,prepareTradeDoublerSnapshot,tradeDoublerBatchId} from '../lib/tradedoubler-publication.mjs';
import {compareTradeDoublerBatches,summarizeTradeDoubler} from '../lib/tradedoubler-coverage.mjs';
import {mergePriceSnapshots,snapshotModule} from '../lib/price-snapshot.mjs';
import {realProducts} from '../public/real-catalog.js';

const root=fileURLToPath(new URL('../local-data',import.meta.url));
const publicPriceFile=fileURLToPath(new URL('../public/price-data.js',import.meta.url));
const safeJson=(s,label)=>{try{return JSON.parse(s);}catch{throw Error(label+' no contiene JSON válido.');}};
async function readLocal(file,maxBytes){
  const path=await realpath(file).catch(()=>{throw Error('No se pudo abrir un archivo local.');});
  if(dirname(path)!==root)throw Error('Guarda los archivos directamente en local-data/.');
  return readText(path,'El archivo',maxBytes);
}
async function writePrivateFile(name,content){
  const temp=join(root,'.td-'+randomUUID()+'.tmp');
  await writeFile(temp,content,{flag:'wx',mode:0o600});
  try{await link(temp,join(root,name));}finally{await unlink(temp);}
}
async function writePrivateJson(name,content){
  await writePrivateFile(name,JSON.stringify(content,null,2)+'\n');
}
async function writePublicModule(content){
  const temp=join(dirname(publicPriceFile),'.price-data-'+randomUUID()+'.tmp');
  try{
    await writeFile(temp,content,{flag:'wx'});
    await rename(temp,publicPriceFile);
  }finally{
    await rm(temp,{force:true});
  }
}
async function main(){
  const [store,publisherId,...args]=process.argv.slice(2);
  await mkdir(root,{mode:0o700,recursive:true});
  if(await realpath(root)!==root)throw Error('local-data no puede ser un enlace.');
  if(store==='--checkout-plan'){
    if(!/^\d{1,12}$/.test(publisherId??'')||![2,4].includes(args.length)||
      (args.length===4&&!['--limit','--product'].includes(args[2])))throw Error(
        'Uso: --checkout-plan ID_WEB local-data/lote-pcbox.json local-data/lote-beep.json [--limit N | --product ID]');
    const batches=[];
    for(const file of args.slice(0,2))batches.push(safeJson(await readLocal(file,48*1024*1024),'El lote'));
    const asOf=new Date().toISOString();
    const options=args[2]==='--limit'?{limit:/^\d{1,2}$/.test(args[3])?Number(args[3]):NaN}:
      args[2]==='--product'?{productId:args[3]}:{};
    const plan=planTradeDoublerCheckout(batches,{parts:realProducts,publisherId,asOf,...options});
    const output=plan.items.length?'tradedoubler-checkout-'+asOf.replace(/[:.]/g,'-')+'.json':null;
    if(output)await writePrivateJson(output,{asOf,...plan});
    console.log(JSON.stringify({status:plan.status,fichas:plan.items.length,
      ofertas:plan.items.reduce((total,x)=>total+x.offers.length,0),descartes:plan.rejections,
      output:output?'local-data/'+output:null,publicadas:0},null,2));
    return;
  }
  if(store==='--publish-preview'){
    const usage='Uso: --publish-preview ID_WEB local-data/lote-pcbox.json local-data/lote-beep.json [local-data/lote-mediamarkt.json] [--max-age-hours 24|36] [--extra local-data/otras-tiendas.json] [--write-public]';
    if(!/^\d{1,12}$/.test(publisherId??'')||args.length<2)throw Error(usage);
    const batchFiles=[], extraFiles=[];
    let maxAgeHours=36, writePublic=false, allowSingleStore=false;
    for(let i=0;i<args.length;i++){
      if(args[i]==='--max-age-hours'){
        const raw=args[++i];
        maxAgeHours=/^\d{1,2}$/.test(raw??'')?Number(raw):NaN;
      }else if(args[i]==='--extra'){
        const file=args[++i];
        if(!file)throw Error(usage);
        extraFiles.push(file);
      }else if(args[i]==='--write-public'){
        writePublic=true;
      }else if(args[i]==='--allow-single-store'){
        allowSingleStore=true;
      }else if(args[i].startsWith('--')){
        throw Error(usage);
      }else{
        batchFiles.push(args[i]);
      }
    }
    if(batchFiles.length<1||batchFiles.length>3||(!allowSingleStore&&batchFiles.length<2))throw Error(usage);
    const batches=[];
    for(const file of batchFiles)batches.push(safeJson(await readLocal(file,48*1024*1024),'El lote'));
    const asOf=new Date().toISOString();
    const td=prepareTradeDoublerFeedSnapshot(batches,{
      parts:realProducts,publisherId,asOf,maxAgeHours,requireAllStores:!allowSingleStore,enabled:true
    });
    const extraLists=[];
    for(const file of extraFiles){
      const data=safeJson(await readLocal(file,16*1024*1024),'El lote adicional');
      if(!Array.isArray(data))throw Error('Cada archivo --extra debe ser un array JSON de ofertas normalizadas.');
      extraLists.push(data);
    }
    const merged=mergePriceSnapshots([td.rows,...extraLists],{asOf});
    const byMerchant=Object.create(null), byProduct=new Map();
    for(const row of merged.rows){
      byMerchant[row.merchantId]=(byMerchant[row.merchantId]??0)+1;
      byProduct.set(row.productId,(byProduct.get(row.productId)??0)+1);
    }
    const multiStoreProducts=[...byProduct.values()].filter(count=>count>=2).length;
    const earliestExpiresAt=merged.rows.length?merged.rows.reduce((min,r)=>r.expiresAt<min?r.expiresAt:min,merged.rows[0].expiresAt):null;
    let output=null;
    if(merged.rows.length){
      const header=writePublic
        ?'// Ofertas vigentes generadas desde feeds validados el '+asOf+'. Confirmar precio y envío en tienda.'
        :'// Lote para revisión generado el '+asOf+': no publicar sin verificar permisos, enlaces y vigencia.';
      const mod=snapshotModule(merged.rows,{header,compact:writePublic});
      if(writePublic){
        await writePublicModule(mod);
        output='public/price-data.js';
      }else{
        output='tradedoubler-precios-'+asOf.replace(/[:.]/g,'-')+'.js';
        await writePrivateFile(output,mod);
        output='local-data/'+output;
      }
    }
    console.log(JSON.stringify({
      status:merged.rows.length?(writePublic?'published':'ready-for-review'):td.status,
      ofertas:merged.rows.length,
      fichasConPrecio:byProduct.size,
      fichasComparablesVariasTiendas:multiStoreProducts,
      porTienda:byMerchant,
      descartesFeed:td.rejections,
      descartesFusion:merged.rejected,
      primeraCaducidad:earliestExpiresAt,
      output
    },null,2));
    return;
  }
  if(store==='--publication-check'){
    if(!/^\d{1,12}$/.test(publisherId??'')||args.length<2||args.length>3){
      throw Error('Uso: --publication-check ID_WEB local-data/lote-pcbox.json local-data/lote-beep.json [local-data/comprobaciones.json]');
    }
    const batches=[];
    for(const file of args.slice(0,2))batches.push(safeJson(await readLocal(file,48*1024*1024),'El lote'));
    const approvals=args[2]?safeJson(await readLocal(args[2],8*1024*1024),'Las comprobaciones'):[];
    const review=prepareTradeDoublerSnapshot(batches,{parts:realProducts,publisherId,
      asOf:new Date().toISOString(),approvals,enabled:true});
    console.log(JSON.stringify({status:review.status,ofertasAptasParaRevision:review.rows.length,descartesVerificacion:review.rejections,descartesCotizacion:review.quoteRejections,publicadas:0},null,2));
    return;
  }
  if(store==='--report'){
    const argv=[publisherId,...args];
    const strict=argv.at(-1)==='--require-stable';
    const files=strict?argv.slice(0,-1):argv;
    const mark=files.indexOf('--previous');
    const inputs=mark<0?files:files.slice(0,mark);
    const previous=mark<0?[]:files.slice(mark+1);
    if(inputs.length<2||inputs.length>3||inputs.some(f=>!f)||(mark>=0&&(previous.length<2||previous.length>3))||(strict&&mark<0)){
      throw Error('Uso: --report lote-pcbox.json lote-beep.json [lote-mediamarkt.json] [--previous anterior-pcbox.json anterior-beep.json [anterior-mediamarkt.json] [--require-stable]]');
    }
    const batches=[];
    for(const file of inputs)batches.push(safeJson(await readLocal(file,48*1024*1024),'El lote'));
    let result;
    if(previous.length){
      const older=[];
      for(const file of previous)older.push(safeJson(await readLocal(file,48*1024*1024),'El lote anterior'));
      result=compareTradeDoublerBatches(batches,older,realProducts);
    }else{
      result=summarizeTradeDoubler(batches,realProducts);
    }
    if(strict&&result.batchDecision==='retain-previous-for-review')process.exitCode=2;
    console.log(JSON.stringify(result,null,2));
    return;
  }
  const whole=args[0]==='--unlimited';
  const expected=whole&&/^\d+$/.test(args[1]??'')?Number(args[1]):null;
  let rest=whole?args.slice(2):args;
  let feedId;
  if(rest[0]==='--feed-id'){feedId=/^\d{1,12}$/.test(rest[1]??'')?Number(rest[1]):NaN;rest=rest.slice(2);}
  const files=rest;
  if(!Object.hasOwn(tdStores,store)||!/^\d{1,12}$/.test(publisherId??'')||!files.length||files.length>500){
    throw Error('Uso: node scripts/tradedoubler-catalog-preview.mjs pcbox|beep|mediamarkt ID_WEB [--feed-id N] local-data/pagina.json [...]');
  }
  if(whole&&(!expected||files.length!==1))throw Error('Uso: tienda ID_WEB --unlimited TOTAL_DEL_PANEL local-data/catalogo.json');
  let pages=[];
  let bytes=0;
  const hash=createHash('sha256');
  for(const file of files){
    const page=await readLocal(file,whole?100*1024*1024:8*1024*1024);
    bytes+=Buffer.byteLength(page);
    hash.update(String(Buffer.byteLength(page))+':').update(page);
    if(bytes>100*1024*1024)throw Error('El lote local excede 100 MiB.');
    pages.push(safeJson(page,'La página'));
  }
  if(whole)pages=splitUnlimitedFeed(pages[0],expected);
  const result=previewTradeDoubler(pages,{store,publisherId,parts:realProducts,asOf:new Date().toISOString(),feedId});
  result.inputSha256=hash.digest('hex');
  result.batchId=tradeDoublerBatchId(store,result.asOf,result.inputSha256);
  const output='tradedoubler-'+result.batchId+'.json';
  await writePrivateJson(output,result);

  console.log(JSON.stringify({store,total:result.total,leidas:result.scanned,completo:result.complete,
    ofertas:result.observations.length,candidatos:result.catalogueReview.length,fotosPorRevisar:result.photoReview.length,
    descartes:result.rejected,output:'local-data/'+output},null,2));
}
main().catch(e=>{console.error(e.code==='EEXIST'?'Ya existe un lote; revísalo antes de importar otro.':e.code?'No se pudo leer o guardar el lote local.':e.message);process.exitCode=1;});
