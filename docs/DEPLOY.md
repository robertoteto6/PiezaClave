# Despliegues y operación

Fusionar, desplegar y verificar son estados distintos. Registra el SHA completo, la versión, el entorno, el resultado y el enlace del despliegue en la PR.

| Entorno | Fuente | Comprobación |
| --- | --- | --- |
| Local | Checkout del SHA que se va a probar | `npm ci`, `npm run check` y las pruebas específicas. `npm run build` genera el HTML portátil, no el sitio de Pages. |
| Preview seleccionada | Rama de revisión habilitada en Pages, como `preview/pc-builder-3d` | Confirmar en Pages el SHA desplegado, revisar URL y comportamiento; no usar secretos de producción. |
| Producción | `main` | Confirmar el SHA y despliegue correcto en Cloudflare, cargar la web y probar el flujo afectado. |

El build de Pages documentado es `node scripts/pages-build.mjs`, con salida en `public/`. Confirma la configuración activa antes de cambiarla. Si se usa integración Git, revisa qué ramas generan previews; no habilites una preview para cada PR por defecto. GitHub Actions no es un mecanismo de despliegue.

## Precios

La única vía de refresco automático es el [Worker de Cloudflare](../cloudflare/price-refresh-worker/README.md): cada 12 horas inicia un build de Pages mediante un deploy hook, si está configurado. Sin variables de TradeDoubler, el build conserva el `price-data.js` versionado. Con ellas, si el sync no publica tras 3 intentos, el build falla con `[ALERTA pages-build]` y Cloudflare mantiene el despliegue anterior: un build fallido en Pages es una alerta de precios, no un fallo de código. Verifica los logs y que la fecha del dato en origen, caducidad y stock sean los esperados; no confundas un build correcto con precios recién verificados. Los feeds privados, credenciales y URL de deploy hook van solo en el entorno autorizado, nunca en Git ni en el frontend.

El antiguo programador de macOS (LaunchAgent `es.piezaclavepc.prices`) ya no forma parte del repo y se retiró del Mac de trabajo el 21-12-2026; Cloudflare es la única vía de refresco. Si apareciera en otro Mac, compruébalo con `launchctl print "gui/$(id -u)/es.piezaclavepc.prices"`, desactívalo como tu usuario (sin `sudo`) con `launchctl bootout "gui/$(id -u)/es.piezaclavepc.prices"` y retira `~/Library/LaunchAgents/es.piezaclavepc.prices.plist`. No elimines por esto la credencial `piezaclave-tradedoubler` del Llavero.

## Volver atrás

Identifica el último despliegue verificado y los precios que contenía. Para un incidente de producción, un responsable autorizado elige el rollback de Pages al despliegue anterior si está disponible (Workers & Pages → proyecto → Deployments → menú del despliegue → Rollback), verifica la web y registra el resultado. El rollback restaura el despliegue completo, incluido su `public/price-data.js`: comprueba que las ofertas siguen frescas (≤36 h) y no mantengas la versión si reincorpora datos caducados. Si se revierte código, usa una PR de reversión; no reescribas `main`. Si el problema es el feed, no reactives datos caducados y confirma cómo quedó el refresco antes de cerrar.
