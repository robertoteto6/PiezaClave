export const categories={cpu:'Procesador',gpu:'Tarjeta gráfica',board:'Placa base',ram:'Memoria RAM',ssd:'Almacenamiento',psu:'Fuente',case:'Caja',cooler:'Disipador'};

export const savedBuildLimit=6;
export function normalizeBuildName(value){
  if(typeof value!=='string')return '';
  const name=value.normalize('NFC').trim().replace(/\s+/gu,' ');
  return name.length<=40?name:'';
}
export const buildNameKey=name=>normalizeBuildName(name).toLocaleLowerCase('es');
export const noVerifiedPrice='Sin precio verificado';

// Enlaces de afiliado de Amazon (Programa de Afiliados de Amazon EU).
// Solo búsqueda: no se publica precio, stock ni disponibilidad, y el enlace
// no afirma que Amazon venda la pieza. La búsqueda usa el EAN verificado de
// la ficha cuando existe; si no, marca y modelo.
export const amazonAffiliateTag='piezaclave-21';
export function amazonSearchUrl(part){
  const query=part?.ean?part.ean:[part?.brand,part?.model].filter(Boolean).join(' ');
  if(!query)return null;
  return 'https://www.amazon.es/s?k='+encodeURIComponent(query)+'&tag='+amazonAffiliateTag;
}
