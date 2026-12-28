// Alerta externa de tienda degradada (incidente Neobyte 28-12-2026).
//
// El sync conserva las ofertas de una tienda cuyo feed falla durante
// 36 h y publica el resto; sin aviso externo, la tienda desaparece en
// silencio al caducar lo conservado. Este módulo avisa en el primer
// fallo —cuando aún quedan ~36 h para arreglarlo— y también cuando una
// degradada llega a 0 ofertas conservadas, que es la desaparición.
//
// Canal: webhook genérico opcional en STORE_ALERT_WEBHOOK_URL (secreto
// de Pages Production; ver docs/DEPLOY.md). Se envía JSON con `text` y
// `content` con el mismo mensaje, que es lo que esperan Slack y Discord;
// cualquier receptor propio puede leer el resto de campos. Sin variable
// no se envía nada y el sync sigue igual: la alerta nunca bloquea ni
// hace fallar el refresco, y su URL nunca se imprime en logs.

// El motivo del fallo puede traer URLs o claves si un proveedor las
// ecoa en su error: se sanea antes de salir del build.
export function sanitizeAlertReason(reason){
  return String(reason??'error')
    .replace(/https?:\/\/\S+/gi,'<url>')
    .replace(/(token|api[-_]?key|clave|secret)=[^\s&"']+/gi,'$1=<redacted>')
    .replace(/\s+/g,' ').trim().slice(0,200)||'error';
}

// Mensaje a partir del resumen del sync. null si no hay nada que avisar.
export function buildStoreAlert(result){
  const degraded=result?.tiendasDegradadas??[];
  const zeroWarnings=(result?.drift?.warnings??[]).filter(w=>w.endsWith('-zero-offers'));
  if(!degraded.length&&!zeroWarnings.length&&result?.canPublish!==false)return null;
  const lines=[];
  let severity='aviso';
  for(const store of degraded){
    const retained=result.ofertasConservadas?.[store]??0;
    const reason=sanitizeAlertReason(result.feedStats?.[store]?.reason);
    if(retained>0){
      lines.push(store+': feed caído ('+reason+'). Se conservan '+retained+
        ' ofertas anteriores; caducan en ≤36 h si no se arregla.');
    }else{
      severity='critico';
      lines.push(store+': feed caído ('+reason+') y 0 ofertas conservadas: '+
        'la tienda ha desaparecido de la web.');
    }
  }
  for(const warning of zeroWarnings){
    const store=warning.replace(/-zero-offers$/,'');
    if(degraded.includes(store))continue;
    severity='critico';
    lines.push(store+': 0 ofertas en este refresco.');
  }
  if(result?.canPublish===false){
    severity='critico';
    lines.push('El sync no publica: '+((result.drift?.reasons??[]).join(', ')||'sin ofertas vigentes')+
      '. Cloudflare mantiene el despliegue anterior.');
  }
  const porTienda=Object.entries(result?.porTienda??{})
    .map(([store,n])=>store+' '+n).join(', ');
  const text='[PiezaClave] '+(severity==='critico'?'ALERTA':'Aviso')+
    ' de tiendas en el refresco de precios'+(result?.asOf?' ('+result.asOf+')':'')+':\n'+
    lines.map(l=>'- '+l).join('\n')+
    (porTienda?'\nOfertas publicadas por tienda: '+porTienda+'.':'');
  return {
    severity,
    text,
    tiendasDegradadas:[...degraded],
    ofertasConservadas:{...(result?.ofertasConservadas??{})},
    porTienda:{...(result?.porTienda??{})},
    asOf:result?.asOf??null
  };
}

// Envía la alerta si hay webhook configurado. Nunca lanza: un fallo del
// canal de aviso no debe tumbar el refresco que sí publicó precios.
export async function sendStoreAlert(result,{env=process.env,fetchImpl=fetch,timeoutMs=10000}={}){
  const alert=buildStoreAlert(result);
  if(!alert)return {status:'no-alert'};
  const url=(env.STORE_ALERT_WEBHOOK_URL??'').trim();
  if(!url)return {status:'not-configured',alert};
  let parsed;
  try{parsed=new URL(url);}catch{return {status:'invalid-url',alert};}
  if(parsed.protocol!=='https:')return {status:'invalid-url',alert};
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),timeoutMs);
  try{
    const res=await fetchImpl(url,{
      method:'POST',
      headers:{'content-type':'application/json'},
      body:JSON.stringify({
        text:alert.text,
        content:alert.text,
        source:'piezaclave-sync-precios',
        severity:alert.severity,
        tiendasDegradadas:alert.tiendasDegradadas,
        ofertasConservadas:alert.ofertasConservadas,
        porTienda:alert.porTienda,
        asOf:alert.asOf
      }),
      signal:controller.signal
    });
    return {status:res.ok?'sent':'http-'+res.status,alert};
  }catch(err){
    return {status:'failed',error:sanitizeAlertReason(err?.message),alert};
  }finally{
    clearTimeout(timer);
  }
}
