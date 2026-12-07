import {comparePilot} from '../lib/price-pilot.mjs';
import {asOf,pilotIds,policy,scenario} from './price-fixtures.mjs';

const result=comparePilot(scenario(),{sourcePolicy:policy(),asOf});
console.log(JSON.stringify({
  synthetic:true, message:'DATOS SINTÉTICOS. No son ofertas ni precios de tiendas.',
  asOf:result.asOf, zone:result.zone,
  rejected:result.rejected, notRanked:result.notRanked,
  coverage:pilotIds.map(id=>({id,status:result.products[id].status,merchants:result.products[id].ranked.length,
    exclusions:result.products[id].excluded.map(x=>x.reason)}))
},null,2));
