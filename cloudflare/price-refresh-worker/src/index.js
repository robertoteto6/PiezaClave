// Worker despertador: cada 12 horas llama al deploy hook de Cloudflare
// Pages para que el build (scripts/pages-build.mjs) descargue los feeds
// de PCBox/Beep y regenere los precios. Sin lógica de precios aquí:
// el plan Workers Free solo da 10 ms de CPU por cron, suficiente para
// un único fetch.
//
// Entre refrescos (cron desplazado 6 h) puede comprobar que la URL de
// exportación de Propelbon sigue viva: si la clave caduca (Neobyte,
// 28-12-2026, HTTP 401), avisa por el mismo webhook de alertas antes
// de que el siguiente refresco la sufra. Opcional: sin los secretos
// PROPELBON_NEOBYTE_FEED_URL y STORE_ALERT_WEBHOOK_URL en el Worker,
// esa comprobación no hace nada.
//
// Secreto requerido: PAGES_DEPLOY_HOOK_URL (URL del deploy hook de
// producción del proyecto Pages). Nunca en el repositorio.
export async function triggerDeployHook(env,fetchImpl=fetch){
  const url=(env?.PAGES_DEPLOY_HOOK_URL??'').trim();
  if(!url)throw Error('Falta el secreto PAGES_DEPLOY_HOOK_URL.');
  let parsed;
  try{parsed=new URL(url);}catch{throw Error('PAGES_DEPLOY_HOOK_URL no es una URL válida.');}
  if(parsed.protocol!=='https:')throw Error('PAGES_DEPLOY_HOOK_URL debe ser https.');
  const res=await fetchImpl(url,{method:'POST'});
  if(!res.ok)throw Error('El deploy hook respondió HTTP '+res.status+'.');
  return res.status;
}

// Solo estado HTTP: no se lee ni se publica el feed, y la URL secreta
// nunca sale en el aviso. Devuelve 'skipped' sin secretos configurados.
export async function checkPropelbonFeed(env,fetchImpl=fetch){
  const feedUrl=(env?.PROPELBON_NEOBYTE_FEED_URL??'').trim();
  const webhook=(env?.STORE_ALERT_WEBHOOK_URL??'').trim();
  if(!feedUrl||!webhook)return 'skipped';
  let status;
  try{
    const res=await fetchImpl(feedUrl,{headers:{'accept-encoding':'gzip'}});
    status=res.status;
    // No descargar el CSV entero: basta el estado de la respuesta.
    try{await res.body?.cancel();}catch{/* ya cerrado */}
  }catch{
    status=0;
  }
  if(status>=200&&status<300)return 'ok';
  const text='[PiezaClave] Aviso: la URL de exportación de Propelbon (Neobyte) '+
    'responde '+(status?'HTTP '+status:'sin respuesta')+
    ' en la comprobación entre refrescos. Si es 401, la clave puede haber '+
    'caducado: rota el secreto PROPELBON_NEOBYTE_FEED_URL antes de que las '+
    'ofertas conservadas caduquen (≤36 h). Ver docs/PROPELBON.md.';
  const res=await fetchImpl(webhook,{
    method:'POST',
    headers:{'content-type':'application/json'},
    body:JSON.stringify({text,content:text,source:'piezaclave-feed-healthcheck',
      severity:'aviso',tienda:'neobyte',httpStatus:status||null})
  });
  if(!res.ok)throw Error('El webhook de alertas respondió HTTP '+res.status+'.');
  return 'alerted';
}

export default {
  async scheduled(event,env,ctx){
    // Cron cada 6 h: a las 00:00 y 12:00 UTC se refresca (como antes);
    // a las 06:00 y 18:00 UTC solo se comprueba el feed de Propelbon.
    const hour=new Date(event.scheduledTime).getUTCHours();
    ctx.waitUntil(hour%12===0?triggerDeployHook(env):checkPropelbonFeed(env));
  },
  // Sin endpoint público: el refresco solo lo dispara el cron.
  fetch(){
    return new Response('Solo cron.',{status:405,headers:{'Allow':'POST'}});
  }
};
