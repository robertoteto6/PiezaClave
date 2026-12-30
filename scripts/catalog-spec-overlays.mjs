// Genera public/catalog-spec-overlays.js a partir de los complementos de
// especificaciones de data/spec-overlays/. Las fuentes conservan todos los
// campos investigados; a la web solo van los que la aplicación muestra o
// comprueba. No consulta feeds ni cambia fichas.
import {readFile,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {specOverlay20261229} from '../data/spec-overlays/2026-12-29.js';
import {specOverlay20261229Tarde} from '../data/spec-overlays/2026-12-29-tarde.js';

// De más antiguo a más reciente: si dos aportan el mismo campo, gana el último.
export const sources=[specOverlay20261229,specOverlay20261229Tarde];

// Al añadir una fila, un filtro o una comprobación que lea otro campo de las
// fuentes, apúntalo aquí y regenera. test/catalog-spec-overlays.test.js avisa.
export const servedKeys=['__ean','atxVersion','boostMhz','chipset','frontUsbC','nvmeLinks','pcie8Count','radiatorStack','tdpW','vramGb'];

export function mergeSpecOverlays(overlays,keys){
  const merged={};
  for(const overlay of overlays){
    for(const [id,fields] of Object.entries(overlay)){
      for(const [key,value] of Object.entries(fields)){
        if(!keys||keys.includes(key))(merged[id]??={})[key]=value;
      }
    }
  }
  return merged;
}

export function renderSpecOverlays(merged){
  return '// Generado por scripts/catalog-spec-overlays.mjs. No editar a mano.\n'+
    'export const catalogSpecOverlays={\n'+
    Object.entries(merged).map(([id,fields])=>JSON.stringify(id)+':'+JSON.stringify(fields)).join(',\n')+
    '\n};\n';
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
  const target=new URL('../public/catalog-spec-overlays.js',import.meta.url);
  const merged=mergeSpecOverlays(sources,servedKeys);
  const content=renderSpecOverlays(merged), count=Object.keys(merged).length;
  if(process.argv.includes('--write')){
    await writeFile(target,content);
    console.log('Complementos regenerados: '+count+' fichas.');
  }else if(await readFile(target,'utf8')!==content){
    throw Error('Complementos desactualizados. Ejecuta node scripts/catalog-spec-overlays.mjs --write.');
  }else{
    console.log('Complementos al día: '+count+' fichas.');
  }
}
