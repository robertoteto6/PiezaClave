import {test} from 'node:test';
import assert from 'node:assert/strict';
import {buildStoreAlert,sanitizeAlertReason,sendStoreAlert} from '../scripts/store-alert.mjs';

const degradedResult={
  asOf:'2026-12-28T00:00:16.000Z',
  canPublish:true,
  tiendasDegradadas:['neobyte'],
  ofertasConservadas:{neobyte:1457},
  porTienda:{pcbox:573,beep:567,mediamarkt:10,neobyte:1457},
  feedStats:{neobyte:{status:'unavailable-retained-previous',retainedOffers:1457,
    reason:'Propelbon devolvió HTTP 401 para Neobyte.'}},
  drift:{reasons:[],warnings:[]}
};

test('alerta: primer fallo con ofertas conservadas avisa con motivo y margen',()=>{
  const alert=buildStoreAlert(degradedResult);
  assert.equal(alert.severity,'aviso');
  assert.match(alert.text,/neobyte: feed caído \(Propelbon devolvió HTTP 401/);
  assert.match(alert.text,/Se conservan 1457 ofertas/);
  assert.match(alert.text,/caducan en ≤36 h/);
  assert.match(alert.text,/pcbox 573/);
});

test('alerta: degradada a 0 conservadas es crítica, la tienda desapareció',()=>{
  const alert=buildStoreAlert({...degradedResult,
    ofertasConservadas:{neobyte:0},
    porTienda:{pcbox:573,beep:567,mediamarkt:10},
    drift:{reasons:[],warnings:['neobyte-zero-offers']}});
  assert.equal(alert.severity,'critico');
  assert.match(alert.text,/0 ofertas conservadas: la tienda ha desaparecido/);
  // No se duplica el aviso de cero de la misma tienda degradada.
  assert.equal(alert.text.match(/neobyte:/g).length,1);
});

test('alerta: sin degradadas ni ceros no hay aviso; no publicar sí',()=>{
  assert.equal(buildStoreAlert({canPublish:true,tiendasDegradadas:[],
    drift:{reasons:[],warnings:[]}}),null);
  const alert=buildStoreAlert({canPublish:false,tiendasDegradadas:[],
    drift:{reasons:['no-publishable-offers'],warnings:[]}});
  assert.equal(alert.severity,'critico');
  assert.match(alert.text,/El sync no publica/);
});

test('alerta: el motivo se sanea de URLs y claves antes de salir',()=>{
  const reason=sanitizeAlertReason(
    'HTTP 401 en https://api.example/feed?token=secreto123 token=secreto123');
  assert.doesNotMatch(reason,/secreto123|api\.example/);
  assert.match(reason,/HTTP 401/);
});

test('alerta: sin webhook no se envía; con webhook va JSON text/content',async()=>{
  assert.equal((await sendStoreAlert(degradedResult,{env:{}})).status,'not-configured');
  assert.equal((await sendStoreAlert(
    {canPublish:true,tiendasDegradadas:[],drift:{reasons:[],warnings:[]}},
    {env:{STORE_ALERT_WEBHOOK_URL:'https://hooks.example/x'}})).status,'no-alert');
  assert.equal((await sendStoreAlert(degradedResult,
    {env:{STORE_ALERT_WEBHOOK_URL:'http://hooks.example/x'}})).status,'invalid-url');

  const seen=[];
  const sent=await sendStoreAlert(degradedResult,{
    env:{STORE_ALERT_WEBHOOK_URL:'https://hooks.example/x'},
    fetchImpl:async(url,opts)=>{seen.push([url,opts]);return {ok:true,status:204};}
  });
  assert.equal(sent.status,'sent');
  const body=JSON.parse(seen[0][1].body);
  assert.equal(body.text,body.content);
  assert.deepEqual(body.tiendasDegradadas,['neobyte']);
  assert.equal(body.ofertasConservadas.neobyte,1457);
  assert.doesNotMatch(seen[0][1].body,/hooks\.example/);
});

test('alerta: un fallo del canal no lanza ni bloquea el refresco',async()=>{
  const failed=await sendStoreAlert(degradedResult,{
    env:{STORE_ALERT_WEBHOOK_URL:'https://hooks.example/x'},
    fetchImpl:async()=>{throw Error('red caída');}
  });
  assert.equal(failed.status,'failed');
  const http=await sendStoreAlert(degradedResult,{
    env:{STORE_ALERT_WEBHOOK_URL:'https://hooks.example/x'},
    fetchImpl:async()=>({ok:false,status:500})
  });
  assert.equal(http.status,'http-500');
});
