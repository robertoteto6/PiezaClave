import {open} from 'node:fs/promises';
import {comparePilot} from '../lib/price-pilot.mjs';

const MAX_BYTES=8*1024*1024;
async function readJson(path,label){
  const file=await open(path,'r').catch(()=>{throw Error('No se pudo abrir '+label+'.');});
  try{
    const stat=await file.stat();
    if(!stat.isFile()||stat.size>MAX_BYTES)throw Error(label+' debe ser un archivo de hasta 8 MiB.');
    const buffer=Buffer.alloc(stat.size+1);
    let offset=0;
    while(offset<buffer.length){
      const {bytesRead}=await file.read(buffer,offset,buffer.length-offset,offset);
      if(bytesRead===0)break;
      offset+=bytesRead;
    }
    if(offset!==stat.size)throw Error(label+' cambió mientras se leía.');
    try{return JSON.parse(buffer.subarray(0,offset).toString('utf8').replace(/^\uFEFF/,''));}
    catch{throw Error(label+' no contiene JSON válido.');}
  }finally{await file.close();}
}

async function main(){
  const [batchPath,policyPath,asOf,zone,...extra]=process.argv.slice(2);
  if(!batchPath||!policyPath||!asOf||extra.length)throw Error('Uso: npm run prices:pilot:report -- lote.json fuentes.json fecha-UTC [zona]');
  const [batch,config]=await Promise.all([readJson(batchPath,'El lote'),readJson(policyPath,'La política')]);
  if(!config||typeof config!=='object'||Array.isArray(config))throw Error('La política debe ser un objeto por ID de fuente.');
  const result=comparePilot(batch,{sourcePolicy:new Map(Object.entries(config)),asOf,zone});
  const coverage=Object.entries(result.products).map(([id,entry])=>({
    id,status:entry.status,merchants:entry.ranked.length,exclusions:entry.excluded.map(x=>x.reason)
  }));
  // No imprime filas de origen, importes, enlaces ni identificadores comerciales.
  console.log(JSON.stringify({kind:'local-validation',asOf:result.asOf,zone:result.zone,
    rejected:result.rejected,notRanked:result.notRanked,coverage},null,2));
}
main().catch(error=>{console.error(error.message);process.exitCode=1;});
