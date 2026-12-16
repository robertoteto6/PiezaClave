// Worker despertador: cada 12 horas llama al deploy hook de Cloudflare
// Pages para que el build (scripts/pages-build.mjs) descargue los feeds
// de PCBox/Beep y regenere los precios. Sin lógica de precios aquí:
// el plan Workers Free solo da 10 ms de CPU por cron, suficiente para
// un único fetch.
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

export default {
  async scheduled(event,env,ctx){
    ctx.waitUntil(triggerDeployHook(env));
  },
  // Sin endpoint público: el refresco solo lo dispara el cron.
  fetch(){
    return new Response('Solo cron.',{status:405,headers:{'Allow':'POST'}});
  }
};
