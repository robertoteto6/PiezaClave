// Regenera únicamente el pequeño bloque de complementos de las fichas
// iniciales (portada, piezas base y HDD), a partir de las fuentes comunes.
// No importa otras categorías, no consulta feeds y no cambia fichas.
import {readFile,writeFile} from 'node:fs/promises';
import {realProducts} from '../public/real-catalog-core.js';
import {catalogSpecFields} from '../public/catalog-spec-overlays.js';

const base=Object.fromEntries(realProducts.map(({id})=>[id,catalogSpecFields(id)])
  .filter(([,fields])=>Object.keys(fields).length));
const target=new URL('../public/catalog-base-spec-overlays.js',import.meta.url);
const content='// Generado por scripts/catalog-base-overlay.mjs. No editar a mano.\n'+
  'export const baseCatalogSpecOverlay='+JSON.stringify(base,null,2)+';\n';
if(process.argv.includes('--write')){
  await writeFile(target,content);
  console.log('Complementos iniciales regenerados: '+Object.keys(base).length+' fichas.');
}else if(await readFile(target,'utf8')!==content){
  throw Error('Complementos iniciales desactualizados. Ejecuta node scripts/catalog-base-overlay.mjs --write.');
}else{
  console.log('Complementos iniciales al día: '+Object.keys(base).length+' fichas.');
}
