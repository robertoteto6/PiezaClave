// Build de Cloudflare Pages con refresco de precios PCBox/Beep/Neobyte.
//
// Comando de build en Pages: node scripts/pages-build.mjs
// (salida: public, igual que antes).
//
// Si TRADEDOUBLER_TOKEN y TRADEDOUBLER_PUBLISHER_ID están en el entorno
// (variables de Pages, solo en Production), descarga los feeds con el
// sync existente y regenera public/price-data.js antes de generar las
// páginas estáticas. Sin variables (local/preview) se usan los precios
// commiteados y el build sigue.
//
// Si un feed falla (p. ej. 429 de cuota de TradeDoubler), el sync
// conserva las ofertas anteriores vigentes de esa tienda, con su fecha
// y caducidad, y publica el resto: una tienda no bloquea la web. Lo
// mismo si una tienda pierde de golpe muchas ofertas. Solo falla si no
// queda ninguna oferta vigente (código 2, o 3 si fue cuota); en esos
// casos NO se reintenta, porque cada reintento vuelve a descargar los
// feeds y gasta cuota. Solo se reintenta un error de lanzamiento/red
// (código 1). Si el build falla, Cloudflare mantiene el despliegue
// anterior. Escape manual consciente: corregir la causa o desplegar
// sin variables.
//
// El refresco periódico lo dispara el Worker despertador de
// cloudflare/price-refresh-worker/ llamando al deploy hook de Pages
// cada 12 horas; este script no programa nada por sí mismo.
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../',import.meta.url));
export const REQUIRED_ENV=['TRADEDOUBLER_TOKEN','TRADEDOUBLER_PUBLISHER_ID'];
export const SYNC_ATTEMPTS=3;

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
function defaultSleep(ms){
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,ms);
}

export function runPagesBuild({env=process.env,spawn=defaultSpawn,log=console.log,warn=console.warn,
  error=console.error,sleep=defaultSleep,retryDelayMs=30000}={}){
  const decision=refreshDecision(env);
  const hours=maxAgeHours(env);
  if(!decision.refresh){
    warn('[pages-build] Sin '+decision.missing.join(' ni ')+
      ': se usan los precios commiteados en public/price-data.js.');
  }else if(hours===null){
    error('[ALERTA pages-build] TRADEDOUBLER_MAX_AGE_HOURS no válido (1-36) con el refresco configurado: build detenido.');
    return 1;
  }else{
    let status=1;
    for(let attempt=1;attempt<=SYNC_ATTEMPTS;attempt++){
      log('[pages-build] Refrescando precios desde los feeds (intento '+attempt+'/'+SYNC_ATTEMPTS+')...');
      try{
        status=spawn(['scripts/tradedoubler-sync.mjs','--write-public','--max-age-hours',String(hours)]);
      }catch(err){
        status=1;
        warn('[pages-build] Error lanzando el sync de precios: '+(err?.message??err));
      }
      if(status===0)break;
      // 2 = sin ofertas publicables y 3 = cuota 429 sin ofertas vigentes:
      // reintentar descargaría los feeds otra vez y gastaría cuota.
      if(status!==1)break;
      if(attempt<SYNC_ATTEMPTS){
        warn('[pages-build] El sync no publicó (código '+status+'); reintento en '+
          Math.round(retryDelayMs/1000)+' s.');
        sleep(retryDelayMs);
      }
    }
    if(status!==0){
      error('[ALERTA pages-build] El sync de precios no publicó (código '+status+
        (status===3?', cuota 429 sin ofertas vigentes que conservar':'')+
        '): build detenido para no desplegar precios caducados; '+
        'Cloudflare mantiene el despliegue anterior. Revisa el motivo [ALERTA sync-precios] en el log.');
      return status;
    }
    log('[pages-build] Precios refrescados en public/price-data.js.');
  }
  return spawn(['scripts/generate-static.mjs']);
}

if(process.argv[1]&&fileURLToPath(import.meta.url)===process.argv[1]){
  process.exitCode=runPagesBuild();
}
