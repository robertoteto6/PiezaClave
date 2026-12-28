# Refresco de precios cada 12 horas sin depender del Mac

Diseño: este Worker (plan gratuito) solo hace de despertador. Cada 12
horas (00:00 y 12:00 UTC) llama al deploy hook de Cloudflare Pages; el build de Pages
(`node scripts/pages-build.mjs`) descarga los feeds de TradeDoubler
(PCBox, Beep y MediaMarkt) y, si están activados, los de Propelbon
(Neobyte; ver [PROPELBON.md](../../docs/PROPELBON.md)), regenera
`public/price-data.js` y genera las páginas estáticas con precios
frescos. Son 60 builds/mes de los 500 del plan gratuito de Pages.

Si falla el feed de una tienda (429 de cuota u otro error), no se
reintenta: se conservan sus ofertas anteriores mientras no caduquen y se
publica el resto. El build solo se detiene, con `[ALERTA pages-build]`,
si no queda ninguna oferta vigente o si una tienda descargada bien trae
una caída anómala de ofertas; entonces Cloudflare mantiene el despliegue
anterior. Un build fallido es, por tanto, una alerta de precios, no un
fallo de código (ver [DEPLOY.md](../../docs/DEPLOY.md#precios)). Sin las
variables de TradeDoubler, el build conserva el `price-data.js`
versionado.

## Configuración (una sola vez, en Cloudflare)

### 1. Variables de entorno en Pages (solo Production)

Workers & Pages → proyecto `piezaclave` → Settings →
Environment variables → Production:

- `TRADEDOUBLER_TOKEN`: token de Products API (fila PRODUCTS / SITE /
  PiezaClave 3513511 en TradeDoubler → Ajustes → Tokens). Marcar como
  secreto/encriptada si el panel lo ofrece.
- `TRADEDOUBLER_PUBLISHER_ID`: `3513511`.
- Opcional: `TRADEDOUBLER_MAX_AGE_HOURS` (1–36, por defecto 36).

No ponerlas en Preview: las vistas previas usan los precios
commiteados y no gastan descargas de feed.

### 2. Comando de build en Pages

Workers & Pages → `piezaclave` → Settings → Builds & deployments:

- Build command: `node scripts/pages-build.mjs`
- Build output directory: `public` (sin cambio).

### 3. Deploy hook de producción

Workers & Pages → `piezaclave` → Settings → Builds & deployments →
Deploy hooks → Add deploy hook: nombre `refresco-precios`, rama
`main`. Copiar la URL generada; es un secreto (quien la tenga puede
disparar builds).

### 4. Desplegar este Worker y su secreto

Con Wrangler (desde esta carpeta):

```sh
npx wrangler deploy
npx wrangler secret put PAGES_DEPLOY_HOOK_URL
# pegar la URL del deploy hook cuando lo pida; no va en Git ni en chat
```

Alternativa sin terminal: Workers & Pages → Create → Worker, pegar
`src/index.js`, añadir el cron `0 */6 * * *` en Settings → Triggers
y el secreto `PAGES_DEPLOY_HOOK_URL` en Settings → Variables.

## Alerta de tienda degradada y healthcheck (opcional)

El sync avisa fuera del log si un feed falla o una tienda llega a 0,
mediante el secreto `STORE_ALERT_WEBHOOK_URL` en Pages Production
(webhook JSON tipo Slack/Discord; ver
[DEPLOY.md](../../docs/DEPLOY.md#alerta-externa-de-tienda-degradada)).
Sin esa variable no se envía ninguna alerta.

Este Worker corre cada 6 horas: a las 06:00 y 18:00 UTC comprueba que
la URL de exportación de Propelbon (Neobyte) sigue respondiendo y avisa
por el mismo webhook si devuelve error (p. ej. 401 por clave caducada,
incidente del 28-12-2026). Para activarlo, añadir al Worker los
secretos `PROPELBON_NEOBYTE_FEED_URL` (la misma URL de exportación que
en Pages) y `STORE_ALERT_WEBHOOK_URL`, y redesplegar el Worker con el
cron `0 */6 * * *`. Sin esos secretos la comprobación no hace nada y el
refresco de las 00:00/12:00 UTC no cambia.

## Verificación del primer refresco

1. Disparar un build manual (Deployments → Retry deployment; un push a
   main ya no publica) y mirar el log: debe decir
   `[pages-build] Precios refrescados en public/price-data.js.` y el
   resumen JSON del sync con ofertas por tienda.
2. Abrir una ficha con precio (p. ej. una RTX 5070) y comprobar que la
   fecha de consulta es de hoy.
3. El cron corre a las 00:00 y 12:00 UTC; en Workers & Pages →
   `piezaclave-price-refresh` → Logs se ve cada ejecución, y en Pages
   → Deployments aparece un build nuevo cada 12 horas aunque no haya
   commits.

## Límites y notas

- Workers Free: 5 cron triggers por cuenta y 10 ms de CPU por
  ejecución; este Worker usa uno y un solo `fetch`, sobra.
- Pages Free: 500 builds/mes; 60 son del refresco.
- TradeDoubler permite 3 descargas de cada versión de un feed en 24 h y
  este refresco usa 2. Por eso los despliegues automáticos de `main`
  están desactivados en Pages (ver
  [Cuándo se publica](../../docs/DEPLOY.md#cuándo-se-publica)).
- Con vigencia de 36 h por oferta y refresco cada 12 h, hay dos ciclos
  de margen antes de que un lote caduque.
- Esta es la única vía automática mantenida. Si el LaunchAgent anterior sigue instalado, consulta [cómo retirarlo](../../docs/DEPLOY.md#precios).
