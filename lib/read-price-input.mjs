import {open} from 'node:fs/promises';
import {TextDecoder} from 'node:util';

const MAX_BYTES=8*1024*1024;
export async function readText(path,label,maxBytes=MAX_BYTES){
  const file=await open(path,'r').catch(()=>{throw Error('No se pudo abrir '+label+'.');});
  try{
    const stat=await file.stat();
    if(!stat.isFile()||stat.size>maxBytes)throw Error(label+' supera el límite o no es un archivo.');
    const buffer=Buffer.alloc(stat.size+1);
    let offset=0;
    while(offset<buffer.length){
      const {bytesRead}=await file.read(buffer,offset,buffer.length-offset,offset);
      if(bytesRead===0)break;
      offset+=bytesRead;
    }
    if(offset!==stat.size)throw Error(label+' cambió mientras se leía.');
    try{return new TextDecoder('utf-8',{fatal:true}).decode(buffer.subarray(0,offset));}
    catch{throw Error(label+' no está codificado en UTF-8.');}
  }finally{await file.close();}
}
export async function readJson(path,label){
  const text=await readText(path,label);
  try{return JSON.parse(text);}
  catch{throw Error(label+' no contiene JSON válido.');}
}
