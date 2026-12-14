export const categories={cpu:'Procesador',gpu:'Tarjeta gráfica',board:'Placa base',ram:'Memoria RAM',ssd:'Almacenamiento',psu:'Fuente',case:'Caja',cooler:'Disipador'};
// Hueco opcional para una segunda unidad. Usa piezas de la categoría ssd y no
// cuenta para completar las ocho categorías obligatorias del montaje.
export const secondaryStorageSlot='ssd2';
export const slotLabels={...categories,[secondaryStorageSlot]:'2.ª unidad de almacenamiento'};
export const slotPartType=slot=>slot===secondaryStorageSlot?'ssd':slot;

export const savedBuildLimit=6;
export function normalizeBuildName(value){
  if(typeof value!=='string')return '';
  const name=value.normalize('NFC').trim().replace(/\s+/gu,' ');
  return name.length<=40?name:'';
}
export const buildNameKey=name=>normalizeBuildName(name).toLocaleLowerCase('es');
export const noVerifiedPrice='Sin precio verificado';

// Enlaces de afiliado de Amazon (Programa de Afiliados de Amazon EU).
// Fichas de Amazon.es revisadas por modelo y variante. Si cambia la identidad
// del producto, se conserva la búsqueda sin asumir una equivalencia.
const amazonAsins=new Map([
  ['intel-core-i5-12400f:5032037237758','B09NPJRDGD'],
  ['intel-core-i7-14700k:5032037278485','B0CGJ41C9W'],
  ['intel-core-i5-14400f:5032037279147','B0CQ3142LB'],
  ['intel-core-i5-14600k:5032037278447','B0CHBGVFHP'],
  ['intel-core-i5-14600kf:5032037278461','B0CHBH63YX'],
  ['ryzen-5600x:0730143312042','B08166SLDF'],
  ['ryzen-5800x:0730143312714','B0815XFSGK'],
  ['ryzen-5500:0730143314121','B09VCJ171S'],
  ['ryzen-5700x:0730143314275','B09VCHQHZ6'],
  ['ryzen-7700x:0730143314428','B0BBHHT8LY'],
  ['ryzen-7900x:0730143314558','B0BBJ59WJ4'],
  ['ryzen-7950x:0730143314534','B0BBHD5D8Y'],
  ['ryzen-5700x3d:0730143316088','B0CQ4H4H7X'],
  ['ryzen-8600g:0730143316163','B0CQ4GYTTX'],
  ['ryzen-8700g:0730143316125','B0CQ4JBKW3'],
  ['ryzen-9900x:0730143315296','B0D6NN87T8'],
  ['ryzen-9950x:0730143315272','B0D6NNRBGP'],
  ['msi-5080-gaming-trio-oc:0824142395721','B0BX6LGM2X'],
  ['msi-5070ti-ventus-oc:0824142402801','B0DV9GC9SR'],
  ['msi-5070-ventus-oc:0824142405666','B0DX7GG91F'],
  ['msi-5060ti-ventus-oc-plus:0824142418567','B0F32NJG9T'],
  ['msi-5060ti-ventus-oc-plus-8g:0824142420997','B0F32ND24S'],
  ['asrock-b650m-pro-rs:4710483943096','B0C6HWFVNS'],
  ['msi-b650-tomahawk-wifi:4711377010153','B0BHCCNSRH'],
  ['kingston-fury-32-6000-cl30:0740617342994','B0CYHC58P6'],
  ['corsair-vengeance-32-6000-cl30:0840006673293','B0CBRJ63RT'],
  ['western-digital-sn770-1tb:0718037887302','B09QV692XY'],
  ['western-digital-sn770-2tb:0718037887326','B09QV5KJHV'],
  ['western-digital-sn850x-1tb:0718037891392','B0B7CKVCCV'],
  ['western-digital-sn850x-2tb:0718037891408','B0B7CMZ3QH'],
  ['kingston-nv3-1tb:0740617344790','B0DBR3DZWG'],
  ['kingston-nv3-2tb:0740617344783','B0DBR6TRZQ'],
  ['ryzen-7600:0730143314572','B0BMQJWBDM'],
  ['ryzen-9700x:0730143315593','B0D6NMDNNX'],
  ['ryzen-5600:0730143314190','B09VCHR1VH'],
  ['ryzen-7800x3d:0730143314930','B0BTZB7F88'],
  ['ryzen-9800x3d:0730143315289','B0DKFMSMYK'],
  ['ryzen-9950x3d:0730143315555','B0DVZSG8D5'],
  ['ryzen-7600x:0730143314442','B0BBJDS62N'],
  ['ryzen-9600x:0730143315609','B0D6NN6TM7'],
  ['asus-5060-dual-oc:4711636057899','B0F8PR9L3X'],
  ['asus-5070-dual-oc:4711636046213','B0FB8W92JZ'],
  ['msi-pro-b650m-a-wifi:0824142301043','B0BDS8TC1G'],
  ['msi-b550m-pro-vdh-wifi:4719072733698','B08BCR4ZRS'],
  ['kingston-fury-16-3200:0740617319903','B097K2WBL3'],
  ['samsung-990-pro-1tb:8806094215021','B0B9C3ZVHR'],
  ['samsung-990-pro-2tb:8806094215038','B0BM459NHM'],
  ['corsair-rm750e-2025:0840006691082','B0DMTMK2Q5'],
  ['corsair-rm650e-2025:0840440485735','B0DMTLB5LJ'],
  ['coolermaster-q300l:4719512065488','B0785GRMPG'],
  ['noctua-nh-u12s-redux:9010018000207','B08WPDD6GD'],
  ['coolermaster-masterliquid-240-atmos-black:4719512139943','B0CFB96JBQ'],
]);
export function amazonAffiliateUrl(part){
  const asin=amazonAsins.get(part?.id+':'+part?.ean);
  return asin?'https://www.amazon.es/dp/'+asin+'?tag='+amazonAffiliateTag:amazonSearchUrl(part);
}
export const amazonAffiliateTag='piezaclave-21';
export function amazonSearchUrl(part){
  const query=part?.ean?part.ean:[part?.brand,part?.model].filter(Boolean).join(' ');
  if(!query)return null;
  return 'https://www.amazon.es/s?k='+encodeURIComponent(query)+'&tag='+amazonAffiliateTag;
}

// Rutas públicas de las páginas estáticas de categoría y ficha, generadas
// en el build por scripts/generate-static.mjs.
export const categorySlugs={cpu:'procesadores',gpu:'tarjetas-graficas',board:'placas-base',ram:'memoria-ram',ssd:'almacenamiento',psu:'fuentes-de-alimentacion',case:'cajas',cooler:'disipadores'};
export const partPagePath=part=>'/'+categorySlugs[part.type]+'/'+part.id+'/';
