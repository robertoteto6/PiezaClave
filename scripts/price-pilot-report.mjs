import {readJson} from '../lib/read-price-input.mjs';
import {comparePilot} from '../lib/price-pilot.mjs';
import {publicReadiness} from '../lib/price-public-readiness.mjs';

async function main(){
  const [batchPath,policyPath,asOf,zone,...extra]=process.argv.slice(2);
  if(!batchPath||!policyPath||!asOf||extra.length)throw Error('Uso: npm run prices:pilot:report -- lote.json fuentes.json fecha-UTC [zona]');
  const [batch,config]=await Promise.all([readJson(batchPath,'El lote'),readJson(policyPath,'La política')]);
  if(!config||typeof config!=='object'||Array.isArray(config))throw Error('La política debe ser un objeto por ID de fuente.');
  const sourcePolicy=new Map(Object.entries(config));
  const result=comparePilot(batch,{sourcePolicy,asOf,zone});
  const coverage=Object.entries(result.products).map(([id,entry])=>({
    id,status:entry.status,merchants:entry.ranked.length,exclusions:entry.excluded.map(x=>x.reason)
  }));
  // No imprime filas de origen, importes, enlaces ni identificadores comerciales.
  console.log(JSON.stringify({kind:'local-validation',asOf:result.asOf,zone:result.zone,
    rejected:result.rejected,notRanked:result.notRanked,coverage,
    publication:publicReadiness(batch,{sourcePolicy,asOf,zone:result.zone})},null,2));
}
main().catch(error=>{console.error(error.message);process.exitCode=1;});
