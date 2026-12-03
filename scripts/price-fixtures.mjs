// Exclusivamente sintético. Se usan dominios reservados .example; no representa comercios.
import {realProducts} from '../public/real-catalog.js';

export const asOf='2026-12-03T14:00:00Z';
export const pilotIds=['asus-5060-dual-oc','asus-5070-dual-oc','kingston-fury-16-3200','kingston-fury-32-6000','samsung-990-pro-1tb','samsung-990-pro-2tb'];
const catalogs=new Map(realProducts.map(p=>[p.id,p]));
export const policy=()=>new Map(['a','b'].map(id=>[id,{allowed:true,healthy:true,merchantId:id,hosts:[id+'.example'],maxAgeMinutes:60}]));
export function offer(sourceId,productId=pilotIds[0],patch={}){
  const {brand,reference}=catalogs.get(productId);
  return {sourceId,merchantId:sourceId,sellerId:'seller-'+sourceId,offerId:productId,brand,reference,
    zone:'ES-PENINSULA',observedAt:'2026-12-03T13:49:00Z',url:'https://'+sourceId+'.example/p/'+productId,
    currency:'EUR',priceCents:20000,shippingCents:499,vatIncluded:true,stock:'in-stock',condition:'new',...patch};
}

export const scenario=()=>[
  offer('a',pilotIds[0],{priceCents:20000,shippingCents:799}),
  offer('b',pilotIds[0],{priceCents:20300,shippingCents:0}),
  offer('a',pilotIds[1],{shippingCents:null}),
  offer('b',pilotIds[1]),
  offer('a',pilotIds[2]),offer('b',pilotIds[2],{priceCents:20499,shippingCents:0}),
  offer('a',pilotIds[3],{observedAt:'2026-12-03T12:50:00Z'}),offer('b',pilotIds[3],{stock:'out-of-stock'}),
  offer('a',pilotIds[4],{stock:'unknown'}),offer('b',pilotIds[4],{reference:'MZ-V9P9T0BW'}),
  offer('a',pilotIds[5],{condition:'refurbished'}),offer('b',pilotIds[5],{zone:'ES-CANARIAS'})
];
