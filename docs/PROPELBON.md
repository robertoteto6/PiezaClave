# Propelbon: Neobyte activado, Aussar apagado

Integración preparada el 2026-12-16. **Sin variables de entorno no se
descarga ni se publica nada**: fusionar este código no cambia la web.

## Estado de los programas

- **Neobyte-ES** (anunciante 95060, feed 4657, 17.697 productos, 2×/día):
  1,75 % por venta, tope 21 €. Propelbon confirmó por escrito el
  2026-12-18 que se puede publicar en el comparador con precios, enlaces
  e imágenes estando aceptados en el programa; cookie 30 días, umbral de
  pago 50 € en España, validación a mes vencido y después 30 días de
  facturación al cliente antes de pagar al afiliado. Activado solo
  Neobyte por orden de Roberto ese día.
- **Aussar-ES** (anunciante 95740, feed 4345, 6.386 productos):
  1,5 % por venta, tope 40 €, «Comparators / CSS Partners» permitido.
  Pero el feed llevaba 10 días sin importar (06-12-2026), no trae stock
  ni coste de envío y ~40 % de filas son preventa. Propelbon respondió el
  2026-12-18 que están con los problemas del feed y que envío y
  disponibilidad están solicitados pero sin añadir. Aussar sigue apagado
  hasta que el feed refresque de verdad.

## Variables en Cloudflare Pages (Production)

| Variable | Tipo | Valor |
|---|---|---|
| `PROPELBON_NEOBYTE` | texto | `1` para activar Neobyte |
| `PROPELBON_NEOBYTE_FEED_URL` | **secreto** | URL de exportación API del feed 4657 (panel Propelbon → Product data feeds → API export) |
| `PROPELBON_AUSSAR` | texto | `1` para activar Aussar |
| `PROPELBON_AUSSAR_FEED_URL` | **secreto** | URL de exportación API del feed 4345 |
| `PROPELBON_FEED_PHOTOS` | texto | `1` para publicar fotos de feed (solo tras la auditoría visual previa del checklist; T&C de imágenes confirmado 2026-12-18) |

La URL de exportación lleva la clave API: solo como secreto en Cloudflare,
nunca en el repo ni en logs (el sync no la imprime).

## Cómo funciona al activar

El build de Pages (`scripts/pages-build.mjs` → `tradedoubler-sync.mjs`)
descarga cada feed activado en CSV, cruza por GTIN exacto con GS1 válido
+ marca canónica + categoría del tipo de ficha + referencia sin conflicto,
y fusiona las ofertas con PCBox/Beep/MediaMarkt en `price-data.js` con la
misma caducidad (36 h) y control de deriva. Un fallo de Propelbon no
bloquea las demás tiendas y queda en `feedStats` del log.

- Neobyte: precio `sale_price` si existe, envío del feed (5,90 € típico),
  solo `in_stock` y nuevo; segunda imagen (`additional_image_link`) en la
  galería.
- Aussar: sin envío en el feed → `shippingCents: null`, se muestra como
  «Envío por confirmar» y no ordena por total; se filtran preventa
  (`DELIVERY_TIME` no disponible), precio 0 y fichas con varias filas.
- Fotos ligadas a la oferta (caen si sale del feed), con la misma lista
  de exclusiones que TradeDoubler. La foto principal se sirve desde la
  URL directa de la tienda decodificada del tracking. Propelbon
  confirmó el permiso de imágenes el 2026-12-18 y cubre también las
  variantes redimensionadas del feed (confirmado el 2026-12-21; ver
  [PERMISOS.md](PERMISOS.md#neobyte-es-feed-4657)). Antes de
  `PROPELBON_FEED_PHOTOS=1` sigue siendo obligatoria la auditoría visual
  del punto 4 del checklist.

## Cifras medidas con los feeds del 2026-12-16

- Neobyte: 898 ofertas publicables (883 fichas por GTIN exacto en el
  informe de cobertura; la normalización UPC/EAN suma el resto), 848 con
  segunda imagen.
- Aussar: 593 ofertas disponibles tras filtros (913 casadas brutas, 416
  en preventa).
- Unión estimada con PCBox/Beep: de 259 a ~1.400 fichas con precio.

## Checklist de activación (Neobyte, 2026-12-18)

1. ✅ Respuesta de Propelbon: comparador, imágenes, cookie, validación, pago.
2. ⏳ Datos de cobro en el panel de Propelbon: sin ellos no se paga la
   comisión. Es una tarea del titular de la cuenta, fuera del repo.
3. Aussar: sigue apagado; confirmar refresco del feed y coste de envío.
4. Auditoría de fotos **previa** a publicarlas, en este orden: (a) sync
   de revisión sin escribir en producción (`--write-preview`) con
   `PROPELBON_FEED_PHOTOS=1` solo en ese entorno, para obtener
   `fotoCandidatas` con principal y secundarias; (b) revisión visual en
   navegador real de esa lista —las imágenes directas de neobyte.es
   devuelven 403 a peticiones de servidor (muro anti-bot), pero cargan
   en navegador, verificado el 2026-12-18—; (c) cualquier fallo entra en
   `lib/feed-photo-exclusions.mjs` y se repite el sync de revisión;
   (d) solo con la lista limpia se pone `PROPELBON_FEED_PHOTOS=1` en
   Cloudflare Production. Nunca se audita sobre fotos ya publicadas en
   producción: la primera publicación ya va auditada.
5. ✅ Aviso de afiliación del pie y de las fichas estáticas nombra
   Propelbon (Neobyte) junto a TradeDoubler.
6. ✅ Ratios extremos revisados con el feed del 2026-12-16 contra
   PCBox/Beep: 950 ofertas, 681 fichas nuevas con precio, ninguna por
   debajo de 0,4× ni por encima de 1,5×; solo DeepCool Mystique 240
   (0,49×) y Corsair Titan 360 RX White (0,56×), ya conocidas. El sync
   descarta además cualquier oferta Propelbon a <0,4× o >2,5× de la
   mediana de las demás tiendas (TradeDoubler, listas extra validadas y
   la otra tienda Propelbon si estuviera activa), con la misma función
   compartida que MediaMarkt (`lib/extreme-price.mjs`, mediana con nº
   par = media de los centrales, límites inclusivos). Los IDs
   descartados quedan en `feedStats.<tienda>.extremePriceDroppedIds`
   del log del build para revisión.

## Incidente 28-12-2026 y rotación de la clave de exportación

La URL de exportación guardada en Cloudflare el 18-12 dejó de valer
(HTTP 401) tras unos 8-9 días de uso; el programa y el feed 4657 nunca
estuvieron caídos. Neobyte se conservó 36 h y cayó a 0 en el refresco
de las 01:00 del 28-12 (total 1.150 ofertas) sin aviso externo.
Actualizar el secreto con la URL vigente del panel y desplegar a mano
recuperó Neobyte el mismo día (1.478 ofertas, total 2.628).

- No consta si la clave caduca periódicamente o fue una rotación
  puntual: consulta a Propelbon (Jacob González) preparada el
  28-12-2026, pendiente de envío y respuesta. Hasta saberlo, asumir que puede volver a pasar
  en un plazo parecido y vigilar la alerta de tienda degradada
  ([DEPLOY.md](DEPLOY.md#alerta-externa-de-tienda-degradada)).
- **Runbook de rotación** (probado el 28-12): panel Propelbon →
  Product data feeds → feed 4657 → API export → copiar la URL vigente
  → Cloudflare Pages `piezaclave` → Settings → Variables and secrets
  (Production) → actualizar el secreto `PROPELBON_NEOBYTE_FEED_URL`
  (confirmar `PROPELBON_NEOBYTE=1`) → despliegue manual → comprobar en
  el log `feedStats.neobyte` sin 401 y ofertas por tienda, y una ficha
  con oferta Neobyte en producción. La URL nunca va al repo ni al chat.
- Registrar aquí cada rotación: 18-12-2026 (alta), 28-12-2026
  (tras el 401).

## Vigencia y feed congelado

La vigencia de las ofertas Propelbon cuenta desde el `Last-Modified` de
la exportación si lo declara: un feed congelado caduca a las 36 h de esa
fecha y la tienda cae a 0, lo que retiene el lote y hace fallar el build
de producción con alerta. `feedStats.<tienda>` registra `feedSha256` y
`feedLastModified` para detectar repetición entre builds. Sin
`Last-Modified` no hay fecha del feed que acreditar: se usa la hora del
sync y el hash es la señal de congelación a vigilar en el log.
