import {test} from 'node:test';
import assert from 'node:assert/strict';
import {maxAgeHours,refreshDecision,runPagesBuild} from '../scripts/pages-build.mjs';
import worker,{checkPropelbonFeed,triggerDeployHook} from '../cloudflare/price-refresh-worker/src/index.js';

const fullEnv={TRADEDOUBLER_TOKEN:'token-de-prueba',TRADEDOUBLER_PUBLISHER_ID:'3513511'};

test('sin variables de TradeDoubler el build usa precios commiteados y no falla',()=>{
  const calls=[],warnings=[];
  const status=runPagesBuild({env:{},spawn:args=>{calls.push(args);return 0;},
    log:()=>{},warn:m=>warnings.push(m)});
  assert.equal(status,0);
  assert.deepEqual(calls,[['scripts/generate-static.mjs']]);
  assert.match(warnings.join(' '),/precios commiteados/);
  assert.deepEqual(refreshDecision({}).missing,
    ['TRADEDOUBLER_TOKEN','TRADEDOUBLER_PUBLISHER_ID']);
});

test('con variables el build refresca precios antes de generar estáticas',()=>{
  const calls=[];
  const status=runPagesBuild({env:fullEnv,spawn:args=>{calls.push(args);return 0;},
    log:()=>{},warn:()=>{}});
  assert.equal(status,0);
  assert.deepEqual(calls,[
    ['scripts/tradedoubler-sync.mjs','--write-public','--max-age-hours','36'],
    ['scripts/generate-static.mjs']
  ]);
});

test('deriva (2) o cuota 429 sin vigentes (3): sin reintento y build detenido',()=>{
  for(const code of [2,3]){
    const calls=[],errors=[];
    const status=runPagesBuild({env:fullEnv,retryDelayMs:0,sleep:()=>{},
      spawn:args=>{calls.push(args[0]);return args[0].includes('sync')?code:0;},
      log:()=>{},warn:()=>{},error:m=>errors.push(m)});
    assert.equal(status,code);
    // Un solo intento: reintentar descargaría los feeds y gastaría cuota.
    assert.deepEqual(calls,['scripts/tradedoubler-sync.mjs']);
    assert.match(errors.join(' '),/ALERTA pages-build/);
  }
});

test('un fallo transitorio del sync se recupera en el reintento',()=>{
  const calls=[];let syncCalls=0;
  const status=runPagesBuild({env:fullEnv,retryDelayMs:0,sleep:()=>{},
    spawn:args=>{calls.push(args[0]);return args[0].includes('sync')?(++syncCalls<3?1:0):0;},
    log:()=>{},warn:()=>{},error:()=>{}});
  assert.equal(status,0);
  assert.equal(calls.filter(c=>c.includes('sync')).length,3);
  assert.equal(calls.at(-1),'scripts/generate-static.mjs');
});

test('vigencia configurable solo entre 1 y 36 horas',()=>{
  assert.equal(maxAgeHours({}),36);
  assert.equal(maxAgeHours({TRADEDOUBLER_MAX_AGE_HOURS:'12'}),12);
  assert.equal(maxAgeHours({TRADEDOUBLER_MAX_AGE_HOURS:'48'}),null);
  assert.equal(maxAgeHours({TRADEDOUBLER_MAX_AGE_HOURS:'abc'}),null);
});

test('el Worker despertador hace POST al deploy hook y exige secreto https',async()=>{
  const seen=[];
  const status=await triggerDeployHook(
    {PAGES_DEPLOY_HOOK_URL:'https://api.cloudflare.com/client/v4/pages/webhooks/deploy_hooks/ejemplo'},
    async(url,opts)=>{seen.push([url,opts.method]);return {ok:true,status:200};});
  assert.equal(status,200);
  assert.equal(seen[0][1],'POST');
  await assert.rejects(()=>triggerDeployHook({},async()=>({ok:true,status:200})),/PAGES_DEPLOY_HOOK_URL/);
  await assert.rejects(()=>triggerDeployHook(
    {PAGES_DEPLOY_HOOK_URL:'http://ejemplo.test/hook'},
    async()=>({ok:true,status:200})),/https/);
  await assert.rejects(()=>triggerDeployHook(
    {PAGES_DEPLOY_HOOK_URL:'https://ejemplo.test/hook'},
    async()=>({ok:false,status:500})),/HTTP 500/);
});

test('healthcheck Propelbon: sin secretos no hace nada; 401 avisa sin filtrar la URL',async()=>{
  assert.equal(await checkPropelbonFeed({},async()=>{throw Error('no debe llamar');}),'skipped');
  const env={PROPELBON_NEOBYTE_FEED_URL:'https://api.example/feed?clave=secreta',
    STORE_ALERT_WEBHOOK_URL:'https://hooks.example/x'};
  const ok=await checkPropelbonFeed(env,async()=>({ok:true,status:200,body:{cancel:async()=>{}}}));
  assert.equal(ok,'ok');
  const seen=[];
  const alerted=await checkPropelbonFeed(env,async(url,opts)=>{
    seen.push([url,opts]);
    return url.includes('api.example')
      ?{ok:false,status:401,body:{cancel:async()=>{}}}
      :{ok:true,status:204};
  });
  assert.equal(alerted,'alerted');
  const body=JSON.parse(seen[1][1].body);
  assert.match(body.text,/HTTP 401/);
  assert.doesNotMatch(seen[1][1].body,/secreta|api\.example/);
});

test('el Worker no expone endpoint público',async()=>{
  const res=await worker.fetch(new Request('https://ejemplo.test/'));
  assert.equal(res.status,405);
});
