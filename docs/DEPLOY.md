# Despliegues y operación

Fusionar, desplegar y verificar son estados distintos. Registra el SHA completo, la versión, el entorno, el resultado y el enlace del despliegue en la PR.

| Entorno | Fuente | Comprobación |
| --- | --- | --- |
| Local | Checkout del SHA que se va a probar | `npm ci`, `npm run check` y las pruebas específicas. `npm run build` genera el HTML portátil, no el sitio de Pages. |
| Preview seleccionada | Rama de revisión habilitada en Pages, como `preview/pc-builder-3d` | Confirmar en Pages el SHA desplegado, revisar URL y comportamiento; no usar secretos de producción. |
| Producción | `main`, solo mediante el refresco automático o un build manual (ver [Cuándo se publica](#cuándo-se-publica)) | Confirmar el SHA y despliegue correcto en Cloudflare, cargar la web y probar el flujo afectado. |

El build de Pages documentado es `node scripts/pages-build.mjs`, con salida en `public/`. Confirma la configuración activa antes de cambiarla. Si se usa integración Git, revisa qué ramas generan previews; no habilites una preview para cada PR por defecto. GitHub Actions no es un mecanismo de despliegue.

## Cuándo se publica

Desde el 21-12-2026, **fusionar en `main` no publica la web**. En Pages está desactivado **Settings → Build → Branch control → Enable automatic production branch deployments**. Lo fusionado se acumula y sale junto en el siguiente refresco automático: 00:00 y 12:00 UTC (1:00 y 13:00 en Madrid en invierno, 2:00 y 14:00 en verano). Los deploy hooks y los builds lanzados a mano [siguen funcionando](https://developers.cloudflare.com/pages/configuration/branch-build-controls/) con ese ajuste desactivado.

El motivo es la cuota de TradeDoubler: [cada versión de un feed se puede descargar 3 veces en 24 horas](https://dev.tradedoubler.com/products/publisher), y cada build de producción descarga los feeds. Al superarla responde `429 Request Quota exceeded` y el build falla; se recupera al pasar la ventana o cuando la tienda publica una versión nueva del feed. El 21-12-2026 las fusiones seguidas la agotaron y bloquearon la publicación.

- El refresco usa 2 de las 3 descargas. Queda una para un build manual urgente si el feed no ha cambiado.
- Tras fusionar, no des el cambio por publicado hasta comprobar en Pages un despliegue correcto posterior con ese SHA o uno que lo incluya.
- Ante un 429, no relances builds: espera al siguiente refresco.
- No reactives el despliegue automático sin resolver antes la cuota.

## Precios

La única vía de refresco automático es el [Worker de Cloudflare](../cloudflare/price-refresh-worker/README.md): cada 12 horas inicia un build de Pages mediante un deploy hook, si está configurado. Sin variables de TradeDoubler, el build conserva el `price-data.js` versionado. Con ellas, si el sync no publica tras 3 intentos, el build falla con `[ALERTA pages-build]` y Cloudflare mantiene el despliegue anterior: un build fallido en Pages es una alerta de precios, no un fallo de código. Verifica los logs y que la fecha del dato en origen, caducidad y stock sean los esperados; no confundas un build correcto con precios recién verificados. Los feeds privados, credenciales y URL de deploy hook van solo en el entorno autorizado, nunca en Git ni en el frontend.

El antiguo programador de macOS (LaunchAgent `es.piezaclavepc.prices`) ya no forma parte del repo y se retiró del Mac de trabajo el 21-12-2026; Cloudflare es la única vía de refresco. Si apareciera en otro Mac, compruébalo con `launchctl print "gui/$(id -u)/es.piezaclavepc.prices"`, desactívalo como tu usuario (sin `sudo`) con `launchctl bootout "gui/$(id -u)/es.piezaclavepc.prices"` y retira `~/Library/LaunchAgents/es.piezaclavepc.prices.plist`. No elimines por esto la credencial `piezaclave-tradedoubler` del Llavero.

## Volver atrás

Identifica el último despliegue verificado y los precios que contenía. Para un incidente de producción, un responsable autorizado elige el rollback de Pages al despliegue anterior si está disponible (Workers & Pages → proyecto → Deployments → menú del despliegue → Rollback), verifica la web y registra el resultado. El rollback restaura el despliegue completo, incluido su `public/price-data.js`: comprueba que las ofertas siguen frescas (≤36 h) y no mantengas la versión si reincorpora datos caducados. Si se revierte código, usa una PR de reversión; no reescribas `main`. Si el problema es el feed, no reactives datos caducados y confirma cómo quedó el refresco antes de cerrar.
