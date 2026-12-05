import {open} from 'node:fs/promises';

const MAX_BYTES=8*1024*1024;
export async function readJson(path,label){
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
