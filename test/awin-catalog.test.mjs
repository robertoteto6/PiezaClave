import {test} from 'node:test';
import assert from 'node:assert/strict';
import {awinEnabledStores,awinOffers} from '../lib/awin-catalog.mjs';

const asOf='2026-12-29T12:00:00.000Z';
const parts=[
  {id:'kingston-a400-240gb',brand:'Kingston',reference:'SA400S37/240G',type:'ssd',ean:'0740617261219'},
  {id:'gskill-ripjaws-v-16',brand:'G.Skill',reference:'F4-3200C16D-16GVKB',type:'ram',ean:'4719692009845'}
];
const row=(over={})=>({
  aw_product_id:'123456',merchant_product_id:'ZE-1',merchant_id:'132138',merchant_name:'Zona Épica',
  product_name:'Kingston A400 240GB',brand_name:'Kingston',product_GTIN:'0740617261219',ean:'',
  mpn:'SA400S37/240G',model_number:'',merchant_category:'Discos SSD',category_name:'SSD',
  search_price:'39.99',delivery_cost:'0.00',currency:'EUR',in_stock:'1',condition:'New',
  aw_deep_link:'https://www.awin1.com/pclick.php?p=123456&a=3177885&m=132138',
  merchant_deep_link:'https://zonaepica.com/kingston-a400/',merchant_image_url:'https://zonaepica.com/img/a400.jpg',
  valid_to:'',last_updated:'2026-12-29 10:00:00',...over
});

test('Awin apagado por defecto: sin variables no se activa ninguna tienda',()=>{
  assert.deepEqual(awinEnabledStores({}),[]);
  assert.deepEqual(awinEnabledStores({AWIN_ZONAEPICA:'1'}),[]);
  assert.deepEqual(awinEnabledStores({AWIN_ZONAEPICA:'0',AWIN_ZONAEPICA_FEED_URL:'https://api.example/feed'}),[]);
  assert.deepEqual(awinEnabledStores({AWIN_ZONAEPICA:'1',AWIN_ZONAEPICA_FEED_URL:'https://api.example/feed'}),['zonaepica']);
});

test('Zona Épica: GTIN exacto, envío 0 declarado y foto solo con puerta',()=>{
  const {offers,rejected}=awinOffers([row()],{store:'zonaepica',parts,asOf,feedPhotos:true});
  assert.equal(offers.length,1);
  assert.deepEqual(rejected,{});
  assert.equal(offers[0].merchantId,'zonaepica');
  assert.equal(offers[0].merchant,'Zona Épica');
  assert.equal(offers[0].priceCents,3999);
  assert.equal(offers[0].shippingCents,0);
  assert.equal(offers[0].imageUrl,'https://zonaepica.com/img/a400.jpg');
  const sinFotos=awinOffers([row()],{store:'zonaepica',parts,asOf});
  assert.equal(sinFotos.offers[0].imageUrl,undefined);
});

test('sin GTIN casa por marca+MPN exacto; delivery_cost vacío es envío por confirmar',()=>{
  const ram=row({aw_product_id:'222',product_GTIN:'',brand_name:'G.Skill',mpn:'F4-3200C16D-16GVKB',
    merchant_category:'Memorias RAM',search_price:'89.90',delivery_cost:'',
    aw_deep_link:'https://www.awin1.com/pclick.php?p=222&a=3177885&m=132138'});
  const {offers}=awinOffers([ram],{store:'zonaepica',parts,asOf});
  assert.equal(offers.length,1);
  assert.equal(offers[0].shippingCents,null);
});

test('rechaza portátil fuera de catálogo, GTIN inválido, sin stock y enlace ajeno',()=>{
  const rows=[
    row({aw_product_id:'1',product_name:'Portátil Lenovo',brand_name:'Lenovo',product_GTIN:'',mpn:'83Q7007JSP',
      merchant_category:'Portátiles',aw_deep_link:'https://www.awin1.com/pclick.php?p=1&a=3177885&m=132138'}),
    row({aw_product_id:'2',product_GTIN:'0740617261210',aw_deep_link:'https://www.awin1.com/pclick.php?p=2&a=3177885&m=132138'}),
    row({aw_product_id:'3',in_stock:'0',aw_deep_link:'https://www.awin1.com/pclick.php?p=3&a=3177885&m=132138'}),
    row({aw_product_id:'4',aw_deep_link:'https://www.awin1.com/pclick.php?p=4&a=999999&m=132138'}),
    row({aw_product_id:'5',merchant_id:'999',aw_deep_link:'https://www.awin1.com/pclick.php?p=5&a=3177885&m=132138'})
  ];
  const {offers,rejected}=awinOffers(rows,{store:'zonaepica',parts,asOf});
  assert.equal(offers.length,0);
  assert.equal(rejected['outside-catalogue'],1);
  assert.equal(rejected['invalid-gtin'],1);
  assert.equal(rejected['out-of-stock'],1);
  assert.equal(rejected['invalid-affiliate-link'],1);
  assert.equal(rejected['merchant-mismatch'],1);
});

test('dos filas para la misma ficha no se eligen a ciegas',()=>{
  const rows=[row(),row({aw_product_id:'654321',aw_deep_link:'https://www.awin1.com/pclick.php?p=654321&a=3177885&m=132138'})];
  const {offers,rejected}=awinOffers(rows,{store:'zonaepica',parts,asOf});
  assert.equal(offers.length,0);
  assert.equal(rejected['multiple-merchant-skus'],2);
});
