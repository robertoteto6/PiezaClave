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

El motivo es la cuota de TradeDoubler: [cada versión de un feed se puede descargar 3 veces en 24 horas](https://dev.tradedoubler.com/products/publisher), y cada build de producción descarga los feeds. Al superarla responde `429 Request Quota exceeded` y esa tienda no se actualiza (ver [Precios](#precios)); se recupera al pasar la ventana o cuando la tienda publica una versión nueva del feed. El 21-12-2026 las fusiones seguidas la agotaron y bloquearon la publicación.

- El refresco usa 2 de las 3 descargas. Queda una para un build manual urgente si el feed no ha cambiado.
- Tras fusionar, no des el cambio por publicado hasta comprobar en Pages un despliegue correcto posterior con ese SHA o uno que lo incluya.
- Ante un 429, no relances builds: el sync conserva las ofertas vigentes de la tienda afectada y despliega el resto (ver [Precios](#precios)); la tienda se recupera sola en el siguiente refresco si hay cuota o versión nueva del feed.
- No reactives el despliegue automático sin resolver antes la cuota.

## Caché de JS y CSS

`public/_headers` pide que el navegador guarde los JS y CSS y los revalide en cada visita (`max-age=0, must-revalidate`). No los marques como `immutable`: el catálogo se publica varias veces con la misma `?v=`, y quien ya los tuviera seguiría viendo los antiguos.

La Cache Rule «JS/CSS revalidar siempre» de Cloudflare debe tener **Browser TTL → Respect origin**. Con «Bypass cache» Cloudflare añade `no-store` y el navegador vuelve a descargarlo todo en cada visita. No borres la regla sin más: el dominio alarga a 4 horas la caché de archivos como `robots.txt`, y lo mismo podría pasar con `price-data.js`. Cambia la regla solo después de publicar estas cabeceras.

## Precios

La única vía de refresco automático es el [Worker de Cloudflare](../cloudflare/price-refresh-worker/README.md): cada 12 horas inicia un build de Pages mediante un deploy hook, si está configurado. Sin variables de TradeDoubler, el build conserva el `price-data.js` versionado. Los feeds privados, credenciales y URL de deploy hook van solo en el entorno autorizado, nunca en Git ni en el frontend.

### Feed caído o 429: conservar con fecha, desplegar el resto

Decisión de Roberto, 22-12-2026, tras el 429 de Beep que paró el refresco de la 1:00 y dejó producción en la PR #410: **una tienda no bloquea la web**.

- Si un feed falla (429 de cuota u otro error), **no se reintenta**: cada reintento vuelve a descargar los feeds y gasta la cuota de las demás descargas del día. Tampoco se descubre el feed de MediaMarkt tras un 429.
- Se conservan las ofertas anteriores de esa tienda **mientras no caduquen** (vigencia máxima 36 h), con su `observedAt`/`expiresAt` intactos: la fecha «Consultado» visible no se rejuvenece y al caducar la oferta deja de mostrarse. El lote anterior vigente se lee del `price-data.js` publicado en producción (el versionado puede estar caducado, porque el refresco no se commitea); `PRICE_DATA_PREVIOUS_URL=0` lo desactiva.
- El resto de tiendas y el catálogo se despliegan con normalidad. La tienda degradada queda en el log (`[AVISO sync-precios]`, `tiendasDegradadas`/`ofertasConservadas` en el resumen del sync).
- Si una tienda descargada bien pierde de golpe más del 30 % de sus ofertas, se publica lo que ha llegado y se completa con sus ofertas anteriores vigentes (`ofertasCompletadas`), con su fecha y caducidad. Si la caída es real, desaparecen solas en 36 h como mucho. Eso, una tienda a 0 o bajo el mínimo de 50 y una caída de fotos quedan como `[AVISO sync-precios]` y no paran el refresco.
- El build solo falla si **no queda ninguna oferta vigente de ninguna tienda** (código 2, o 3 si fue cuota 429; no se reintenta). Solo se reintenta un error de lanzamiento/red (código 1). Si el build falla, Cloudflare mantiene el despliegue anterior: es una alerta de precios, no un fallo de código.
- Verifica en los logs qué tiendas quedaron degradadas y que fecha en origen, caducidad y stock sean los esperados; no confundas un build correcto con precios recién verificados en todas las tiendas.

### Alerta externa de tienda degradada

El 28-12-2026 la clave de exportación de Propelbon dejó de valer (HTTP 401), Neobyte se conservó 36 h y desapareció en silencio: producción perdió 1.478 de 2.628 ofertas sin que nadie lo viera. Desde entonces el sync avisa fuera del log (`scripts/store-alert.mjs`):

- **En el primer fallo de feed**, con tienda, motivo saneado (sin URLs ni claves) y ofertas conservadas: quedan ≤36 h para arreglarlo sin perder la tienda.
- **Cuando una degradada llega a 0** ofertas conservadas (la desaparición) y cuando el sync no publica: alerta crítica. Una degradada a 0 también genera el aviso `zero-offers` de deriva, que antes se excluía.
- Canal: webhook genérico opcional. Configurar en Pages Production el secreto **`STORE_ALERT_WEBHOOK_URL`** con la URL de un webhook que acepte JSON (Slack/Discord leen `text`/`content`; un receptor propio puede leer el resto de campos). **Sin esa variable no se envía nada** y el log lo dice (`falta STORE_ALERT_WEBHOOK_URL`); un fallo del canal nunca bloquea el refresco.
- El Worker `price-refresh`, con cron cada 6 h, además comprueba entre refrescos (06:00 y 18:00 UTC) que la URL de exportación de Propelbon responde, si tiene los secretos `PROPELBON_NEOBYTE_FEED_URL` y `STORE_ALERT_WEBHOOK_URL`; sin ellos esa comprobación no hace nada. El refresco sigue a las 00:00 y 12:00 UTC. Ver [README del Worker](../cloudflare/price-refresh-worker/README.md).

El antiguo programador de macOS (LaunchAgent `es.piezaclavepc.prices`) ya no forma parte del repo y se retiró del Mac de trabajo el 21-12-2026; Cloudflare es la única vía de refresco. Si apareciera en otro Mac, compruébalo con `launchctl print "gui/$(id -u)/es.piezaclavepc.prices"`, desactívalo como tu usuario (sin `sudo`) con `launchctl bootout "gui/$(id -u)/es.piezaclavepc.prices"` y retira `~/Library/LaunchAgents/es.piezaclavepc.prices.plist`. No elimines por esto la credencial `piezaclave-tradedoubler` del Llavero.

## Volver atrás

Identifica el último despliegue verificado y los precios que contenía. Para un incidente de producción, un responsable autorizado elige el rollback de Pages al despliegue anterior si está disponible (Workers & Pages → proyecto → Deployments → menú del despliegue → Rollback), verifica la web y registra el resultado. El rollback restaura el despliegue completo, incluido su `public/price-data.js`: comprueba que las ofertas siguen frescas (≤36 h) y no mantengas la versión si reincorpora datos caducados. Si se revierte código, usa una PR de reversión; no reescribas `main`. Si el problema es el feed, no reactives datos caducados y confirma cómo quedó el refresco antes de cerrar.
