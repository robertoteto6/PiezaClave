# Propelbon: Neobyte y Aussar (preparado, apagado por defecto)

Integración preparada el 2026-12-16. **Sin variables de entorno no se
descarga ni se publica nada**: fusionar este código no cambia la web.

## Estado de los programas

- **Neobyte-ES** (anunciante 95060, feed 4657, 17.697 productos, 2×/día):
  1,75 % por venta, tope 21 €. El panel no confirma uso en comparadores
  (solo «CSS Partners») ni duración de cookie; consulta enviada a
  info@propelbon.com el 2026-12-16. No activar hasta la respuesta.
- **Aussar-ES** (anunciante 95740, feed 4345, 6.386 productos):
  1,5 % por venta, tope 40 €, «Comparators / CSS Partners» permitido.
  Pero el feed llevaba 10 días sin importar (06-12-2026), no trae stock
  ni coste de envío y ~40 % de filas son preventa. No activar hasta
  verificar cadencia real de refresco y envío.

## Variables en Cloudflare Pages (Production)

| Variable | Tipo | Valor |
|---|---|---|
| `PROPELBON_NEOBYTE` | texto | `1` para activar Neobyte |
| `PROPELBON_NEOBYTE_FEED_URL` | **secreto** | URL de exportación API del feed 4657 (panel Propelbon → Product data feeds → API export) |
| `PROPELBON_AUSSAR` | texto | `1` para activar Aussar |
| `PROPELBON_AUSSAR_FEED_URL` | **secreto** | URL de exportación API del feed 4345 |
| `PROPELBON_FEED_PHOTOS` | texto | `1` para publicar fotos de feed (tras auditoría visual y confirmación T&C de imágenes) |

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
  URL directa de la tienda decodificada del tracking; confirmar con
  Propelbon que el T&C lo permite antes de `PROPELBON_FEED_PHOTOS=1`.

## Cifras medidas con los feeds del 2026-12-16

- Neobyte: 898 ofertas publicables (883 fichas por GTIN exacto en el
  informe de cobertura; la normalización UPC/EAN suma el resto), 848 con
  segunda imagen.
- Aussar: 593 ofertas disponibles tras filtros (913 casadas brutas, 416
  en preventa).
- Unión estimada con PCBox/Beep: de 259 a ~1.400 fichas con precio.

## Checklist antes de activar

1. Respuesta de Propelbon: comparador, imágenes, cookie, validación, pago.
2. Datos de facturación y banco en el panel de Propelbon (en blanco el
   2026-12-16; sin eso no pagan).
3. Aussar: confirmar refresco del feed y coste de envío.
4. Auditoría visual de fotos candidatas (`fotoCandidatas` del log).
5. Actualizar el aviso de afiliación del pie y de las fichas estáticas
   para nombrar Propelbon (Neobyte, Aussar) junto a TradeDoubler.
6. Revisar ratios de precio extremos (DeepCool Mystique 240 y Corsair
   Titan 360 RX White salían a ~0,5× de PCBox/Beep).
