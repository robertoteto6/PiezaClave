import {test} from 'node:test';
import assert from 'node:assert/strict';
import {dropExtremePropelbonOffers,parseCsv,propelbonEnabledStores,propelbonOffers} from '../lib/propelbon-catalog.mjs';
import {mergePriceSnapshots} from '../lib/price-snapshot.mjs';
import {isExtremePrice,medianPriceCents} from '../lib/extreme-price.mjs';
import {feedPhotosFor} from '../public/price-view.js';

const asOf='2026-12-16T12:00:00.000Z';
const parts=[
  {id:'seagate-barracuda-4tb',brand:'Seagate',reference:'ST4000DM004',type:'ssd',ean:'0763649081723',spec:{storage:'SATA 3.5'}},
  {id:'gskill-ripjaws-v-16',brand:'G.Skill',reference:'F4-3200C16D-16GVKB',type:'ram',ean:'4719692009845'}
];
const neoRow=(over={})=>({
  id:'HD01SE05',title:'Seagate Barracuda 4TB',product_type:'Discos Duros HDD',
  price:'179.90 EUR',sale_price:'169.90 EUR',availability:'in_stock',condition:'new',
  brand:'Seagate',gtin:'0763649081723',mpn:'ST4000DM004',shipping_country:'ES',shipping_price:'5.90 EUR',
  link:'https://neobyte.boost.propelbon.com/ts/95060/tsc?tst=!!TIME_STAMP!!&amc=con.propelbon.1.569156.2&pid=HD01SE05&rmd=3&trg=https%3A%2F%2Fwww.neobyte.es%2Fseagate-barracuda-4tb-174.html',
  image_link:'https://neobyte.boost.propelbon.com/ts/95060/tsv?tst=!!TIME_STAMP!!&amc=con.propelbon.1.569156.2&pid=HD01SE05&rmd=3&trg=https%3A%2F%2Fwww.neobyte.es%2F9158-thickbox_default%2Fseagate.jpg',
  additional_image_link:'https://www.neobyte.es/9159-thickbox_default/seagate.jpg',
  ...over
});
const aussarRow=(over={})=>({
  PRODUCT_ID:'11832',PRODUCT_NAME:'G.Skill Ripjaws V 16GB',PRICE:'155.76',
  MANUFACTURER:'G SKILL',MANUFACTURER_ID:'F4-3200C16D-16GVKB',EAN:'4719692009845',
  DELIVERY_TIME:'1 - 3 work days',PRODUCT_GROUP:'Memoria',
  PRODUCT_URL:'https://aussar.boost.propelbon.com/ts/95740/tsc?tst=!!TIME_STAMP!!&amc=con.propelbon.1.569156.2&pid=11832&rmd=3&trg=https%3A%2F%2Fwww.aussar.es%2Fmemoria%2Fgskill.html',
  IMAGE_URL:'https://aussar.boost.propelbon.com/ts/95740/tsv?tst=!!TIME_STAMP!!&amc=con.propelbon.1.569156.2&pid=11832&rmd=3&trg=https%3A%2F%2Fwww.aussar.es%2F26640-large_default%2Fgskill.jpg',
  ...over
});

test('Propelbon apagado por defecto: sin variables no se activa ninguna tienda',()=>{
  assert.deepEqual(propelbonEnabledStores({}),[]);
  assert.deepEqual(propelbonEnabledStores({PROPELBON_NEOBYTE:'1'}),[]);
  assert.deepEqual(propelbonEnabledStores({PROPELBON_NEOBYTE:'0',PROPELBON_NEOBYTE_FEED_URL:'https://api.example/feed'}),[]);
  assert.deepEqual(propelbonEnabledStores({PROPELBON_NEOBYTE:'1',PROPELBON_NEOBYTE_FEED_URL:'https://api.example/feed'}),['neobyte']);
});

test('Neobyte: GTIN exacto, sale_price, envío y segunda imagen de galería',()=>{
  const {offers,rejected}=propelbonOffers([neoRow()],{store:'neobyte',parts,asOf,feedPhotos:true});
  assert.equal(offers.length,1);
  assert.deepEqual(rejected,{});
  const [o]=offers;
  assert.equal(o.merchantId,'neobyte');
  assert.equal(o.priceCents,16990);
  assert.equal(o.shippingCents,590);
  assert.equal(o.imageUrls.length,2);
  assert.match(o.url,/neobyte\.boost\.propelbon\.com\/ts\/95060\/tsc/);
  // Sin puerta de fotos no se publica ninguna imagen.
  const sinFotos=propelbonOffers([neoRow()],{store:'neobyte',parts,asOf});
  assert.equal(sinFotos.offers[0].imageUrl,undefined);
});

test('Neobyte: en gráficas y placas va primero la pieza sola, salvo las revisadas que no mejoran',()=>{
  const photoIds=(type,product_type,over)=>{
    const {offers}=propelbonOffers([neoRow({product_type,...over})],{store:'neobyte',parts:[{...parts[0],type}],asOf,feedPhotos:true});
    assert.equal(offers.length,1,type);
    assert.equal(offers[0].imageUrl,offers[0].imageUrls[0]);
    return offers[0].imageUrls.map(url=>/\/(\d+)-/.exec(url)[1]);
  };
  assert.deepEqual(photoIds('ssd','Discos Duros HDD'),['9158','9159']);
  assert.deepEqual(photoIds('gpu','Tarjetas Gráficas'),['9159','9158']);
  assert.deepEqual(photoIds('board','Placas Base'),['9159','9158']);
  const kept=neoRow().image_link.replace('9158','107953');
  assert.deepEqual(photoIds('gpu','Tarjetas Gráficas',{image_link:kept}),['107953','9159']);
});

test('Neobyte: rechaza GTIN inválido, marca distinta, sin stock y enlace ajeno',()=>{
  const rows=[neoRow({id:'A1',gtin:'0763649081724'}),neoRow({id:'A2',brand:'Western Digital'}),
    neoRow({id:'A3',availability:'out_of_stock'}),neoRow({id:'A4',link:'https://example.com/x'})];
  const {offers,rejected}=propelbonOffers(rows,{store:'neobyte',parts,asOf});
  assert.equal(offers.length,0);
  assert.equal(rejected['invalid-gtin'],1);
  assert.equal(rejected['brand-mismatch'],1);
  assert.equal(rejected['out-of-stock'],1);
  assert.equal(rejected['invalid-affiliate-link'],1);
});

test('Aussar: disponible sin envío (no ordena por total) y filtros de preventa/precio 0',()=>{
  const rows=[aussarRow(),aussarRow({PRODUCT_ID:'200',DELIVERY_TIME:'Not available - preorder'}),
    aussarRow({PRODUCT_ID:'201',PRICE:'0'})];
  const {offers,rejected}=propelbonOffers(rows,{store:'aussar',parts,asOf,feedPhotos:true});
  assert.equal(offers.length,1);
  assert.equal(offers[0].shippingCents,null);
  assert.equal(offers[0].priceCents,15576);
  assert.equal(rejected['preorder-or-unavailable'],1);
  assert.equal(rejected['invalid-or-zero-price'],1);
});

test('Aussar: dos filas para la misma ficha no se eligen a ciegas',()=>{
  const {offers,rejected}=propelbonOffers([aussarRow(),aussarRow({PRODUCT_ID:'300',PRODUCT_URL:aussarRow().PRODUCT_URL.replace('pid=11832','pid=300'),IMAGE_URL:aussarRow().IMAGE_URL.replace('pid=11832','pid=300')})],
    {store:'aussar',parts,asOf});
  assert.equal(offers.length,0);
  assert.equal(rejected['multiple-merchant-skus'],2);
});

test('CSV con comillas y comas dentro de campo',()=>{
  const rows=parseCsv('id,title,price\n1,"Disco, duro ""pro""",10.00 EUR\n2,Simple,5.00 EUR\n');
  assert.equal(rows.length,2);
  assert.equal(rows[0].title,'Disco, duro "pro"');
});

test('la segunda imagen sobrevive a la fusión y entra en la galería',()=>{
  // Ficha real del catálogo: la fusión valida contra él.
  const real={id:'kingston-a400-240gb',brand:'Kingston',reference:'SA400S37/240G',type:'ssd',ean:'0740617261219'};
  const row=neoRow({id:'SS01KG30',product_type:'SSD',brand:'Kingston',gtin:'0740617261219',mpn:'SA400S37/240G',
    link:'https://neobyte.boost.propelbon.com/ts/95060/tsc?tst=!!TIME_STAMP!!&amc=con.propelbon.1.569156.2&pid=SS01KG30&rmd=3&trg=https%3A%2F%2Fwww.neobyte.es%2Fkingston-a400-1708.html',
    image_link:'https://neobyte.boost.propelbon.com/ts/95060/tsv?tst=!!TIME_STAMP!!&amc=con.propelbon.1.569156.2&pid=SS01KG30&rmd=3&trg=https%3A%2F%2Fwww.neobyte.es%2F8932-thickbox_default%2Fkingston.jpg',
    additional_image_link:'https://www.neobyte.es/8933-thickbox_default/kingston.jpg'});
  const {offers}=propelbonOffers([row],{store:'neobyte',parts:[real],asOf,feedPhotos:true});
  const merged=mergePriceSnapshots([offers],{asOf});
  assert.equal(merged.rows.length,1);
  assert.equal(merged.rows[0].imageUrls.length,2);
  const photos=feedPhotosFor(real,merged.rows,Date.parse(asOf)+1000);
  assert.equal(photos.length,2);
  assert.ok(photos.every(p=>p.merchantId==='neobyte'));
});

test('precio extremo frente a otras tiendas queda fuera; sin comparación se publica',()=>{
  const offers=[{productId:'a',priceCents:1000},{productId:'b',priceCents:9000},
    {productId:'c',priceCents:5000},{productId:'d',priceCents:100}];
  const others=[{productId:'a',priceCents:10000},{productId:'b',priceCents:10000},
    {productId:'c',priceCents:10000}];
  const {offers:kept,dropped,droppedIds}=dropExtremePropelbonOffers(offers,others);
  assert.deepEqual(kept.map(o=>o.productId),['b','c','d']);
  assert.equal(dropped,1);
  assert.deepEqual(droppedIds,['a']);
});

test('mediana con nº par es la media de los centrales; límites 0,4×/2,5× inclusivos',()=>{
  // Revisión PR #404: PCBox 100 € y Beep 120 € → mediana 110 €, no 120 €.
  assert.equal(medianPriceCents([12000,10000]),11000);
  assert.equal(medianPriceCents([10000,12000,9000]),10000);
  assert.equal(medianPriceCents([]),null);
  assert.equal(isExtremePrice(4500,[10000,12000]),false,'45/110=0,41 se publica');
  assert.equal(isExtremePrice(28000,[10000,12000]),true,'280/110=2,55 fuera');
  assert.equal(isExtremePrice(4200,[10000,12000]),true,'42/110=0,38 fuera');
  // Límites exactos contra una tienda y contra varias.
  assert.equal(isExtremePrice(4000,[10000]),false);
  assert.equal(isExtremePrice(3999,[10000]),true);
  assert.equal(isExtremePrice(25000,[10000]),false);
  assert.equal(isExtremePrice(25001,[10000]),true);
  assert.equal(isExtremePrice(4400,[9000,10000,12000,13000]),false,'mediana 11000, 0,4× exacto');
  assert.equal(isExtremePrice(27501,[9000,10000,12000,13000]),true,'>2,5× de 11000');
  assert.equal(isExtremePrice(100,[]),false,'sin comparación se publica');
  // La propia tienda no se usa como referencia de sí misma.
  const self=dropExtremePropelbonOffers(
    [{productId:'a',merchantId:'neobyte',priceCents:100}],
    [{productId:'a',merchantId:'neobyte',priceCents:100}]);
  assert.equal(self.offers.length,1);
});

test('auditoría tiendas: MPN ambiguo, sale>list y envío absurdo quedan fuera; grupo Ticnova vota una vez',()=>{
  const dup=[...parts,{id:'seagate-otra',brand:'Seagate',reference:'ST4000DM004',type:'ssd',ean:'0763649081730'}];
  const amb=propelbonOffers([neoRow()],{store:'neobyte',parts:dup,asOf});
  assert.equal(amb.offers.length,0);
  assert.equal(amb.rejected['ambiguous-reference'],1);
  const rows=[neoRow({id:'B1',sale_price:'199.90 EUR'}),neoRow({id:'B2',shipping_price:'5000.00 EUR'}),
    neoRow({id:'B3',sale_price:'0.01 EUR'})];
  const bad=propelbonOffers(rows,{store:'neobyte',parts,asOf});
  assert.equal(bad.offers.length,0);
  assert.equal(bad.rejected['sale-above-list-price'],1);
  assert.equal(bad.rejected['invalid-shipping'],1);
  assert.equal(bad.rejected['invalid-or-zero-price'],1);
  // PCBox 100 € + Beep 1.000 € mismo grupo: referencia única 100 €,
  // el Neobyte correcto a 100 € no se descarta por mediana envenenada.
  const kept=dropExtremePropelbonOffers(
    [{productId:'a',merchantId:'neobyte',priceCents:10000,shippingCents:0}],
    [{productId:'a',merchantId:'pcbox',merchantGroup:'ticnova',priceCents:10000,shippingCents:0},
     {productId:'a',merchantId:'beep',merchantGroup:'ticnova',priceCents:100000,shippingCents:0}]);
  assert.equal(kept.offers.length,1);
});
