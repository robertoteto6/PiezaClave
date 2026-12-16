// Build de Cloudflare Pages con refresco de precios PCBox/Beep.
//
// Comando de build en Pages: node scripts/pages-build.mjs
// (salida: public, igual que antes).
//
// Si TRADEDOUBLER_TOKEN y TRADEDOUBLER_PUBLISHER_ID están en el entorno
// (variables de Pages, solo en Production), descarga los feeds con el
// sync existente y regenera public/price-data.js antes de generar las
// páginas estáticas. Si faltan variables o el sync falla (red, deriva
// anómala, etc.), avisa y sigue con el price-data.js commiteado: el
// build nunca se rompe por los precios, y los builds locales/preview
// sin secretos funcionan igual que antes.
//
// El refresco periódico lo dispara el Worker despertador de
// cloudflare/price-refresh-worker/ llamando al deploy hook de Pages
// cada 12 horas; este script no programa nada por sí mismo.
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../',import.meta.url));
export const REQUIRED_ENV=['TRADEDOUBLER_TOKEN','TRADEDOUBLER_PUBLISHER_ID'];

export function refreshDecision(env=process.env){
  const missing=REQUIRED_ENV.filter(name=>!(env[name]??'').trim());
  return {refresh:missing.length===0,missing};
}

export function maxAgeHours(env=process.env){
  const raw=(env.TRADEDOUBLER_MAX_AGE_HOURS??'').trim();
  if(!raw)return 36;
  const value=/^\d{1,2}$/.test(raw)?Number(raw):NaN;
  return Number.isInteger(value)&&value>=1&&value<=36?value:null;
}

function defaultSpawn(args){
  const result=spawnSync(process.execPath,args,{cwd:root,stdio:'inherit'});
  if(result.error)throw result.error;
  return result.status??1;
}

export function runPagesBuild({env=process.env,spawn=defaultSpawn,log=console.log,warn=console.warn}={}){
  const decision=refreshDecision(env);
  const hours=maxAgeHours(env);
  if(!decision.refresh){
    warn('[pages-build] Sin '+decision.missing.join(' ni ')+
      ': se usan los precios commiteados en public/price-data.js.');
  }else if(hours===null){
    warn('[pages-build] TRADEDOUBLER_MAX_AGE_HOURS no válido (1-36): '+
      'se usan los precios commiteados en public/price-data.js.');
  }else{
    log('[pages-build] Refrescando precios PCBox/Beep desde TradeDoubler...');
    let status;
    try{
      status=spawn(['scripts/tradedoubler-sync.mjs','--write-public','--max-age-hours',String(hours)]);
    }catch(err){
      status=1;
      warn('[pages-build] Error lanzando el sync de precios: '+(err?.message??err));
    }
    if(status===0){
      log('[pages-build] Precios refrescados en public/price-data.js.');
    }else{
      warn('[pages-build] El sync de precios no publicó (código '+status+
        '): se conservan los precios commiteados en public/price-data.js.');
    }
  }
  return spawn(['scripts/generate-static.mjs']);
}

if(process.argv[1]&&fileURLToPath(import.meta.url)===process.argv[1]){
  process.exitCode=runPagesBuild();
}
