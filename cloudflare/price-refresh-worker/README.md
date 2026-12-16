# Refresco de precios cada 12 horas sin depender del Mac

Diseño: este Worker (plan gratuito) solo hace de despertador. Cada 12
horas llama al deploy hook de Cloudflare Pages; el build de Pages
(`node scripts/pages-build.mjs`) descarga los feeds de PCBox y Beep
con el sync existente, regenera `public/price-data.js` y genera las
páginas estáticas con precios frescos. Son 60 builds/mes de los 500
del plan gratuito de Pages. Si el sync falla o detecta una caída
anómala de ofertas, el build conserva los precios commiteados y no se
rompe.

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
`src/index.js`, añadir el cron `0 */12 * * *` en Settings → Triggers
y el secreto `PAGES_DEPLOY_HOOK_URL` en Settings → Variables.

## Verificación del primer refresco

1. Disparar un build manual (Deployments → Retry deployment, o un push
   a main) y mirar el log: debe decir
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
- Con vigencia de 36 h por oferta y refresco cada 12 h, hay dos ciclos
  de margen antes de que un lote caduque.
- El LaunchAgent del Mac (`scripts/install-price-scheduler.mjs`) puede
  desinstalarse cuando este refresco lleve un ciclo verificado; si
  ambos corren a la vez, el del Mac hace commit a main y este solo
  regenera en el build, sin conflicto de datos.
