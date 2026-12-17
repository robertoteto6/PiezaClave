# NS026 fase 3 · Contrato comercial (datos de Roberto)

Módulo puro: `public/builder3d/studio/commerce.js`
(`COMMERCE_CONTRACT_VERSION = '1.0.0'`). El catálogo de ejemplo sigue
con `price: null, offer: null` en todas las piezas: **no se inventan
precios, enlaces, tiendas ni stock**. Cuando Roberto conecte el
catálogo real, entrega ofertas con este contrato y el visor las
valida antes de enseñar un solo euro.

## 1. Forma de una oferta

```json
{
  "id": "<id de pieza del catálogo>",
  "priceEUR": 0.00,
  "offerUrl": "https://…",
  "store": "<tienda visible>",
  "availability": "in-stock | low-stock | preorder | out-of-stock | unknown",
  "updatedAt": "<ISO 8601>",
  "shippingEUR": 0.00,
  "source": "<origen del dato: feed/API/proceso documentado>"
}
```

(El ejemplo usa ceros como forma, no como precio: `priceEUR` debe
ser > 0 para validar.)

## 2. Reglas de validación (`validateOffer`)

- `id`, `store` y `source` obligatorios y no vacíos. **Sin `source`
  no se publica precio**: cada euro debe ser trazable a su origen.
- `priceEUR`: número finito > 0. `null` significa «sin precio» y no
  es una oferta válida; la pieza se enseña sin precio.
- `offerUrl`: URL https absoluta, generada por el catálogo/feed,
  nunca construida por el visor.
- `updatedAt`: ISO 8601 parseable y no futura (tolerancia 5 min de
  reloj). **Sin fecha válida se rechaza**: un precio sin fecha es un
  precio inventado a efectos de la interfaz.
- `shippingEUR`: ≥ 0, o `null` si se desconoce. Desconocido no es 0:
  el total queda incompleto hasta conocerlo. Precio, portes, stock y
  procedencia son conceptos separados (guía del repo); internamente
  se redondea a céntimos.
- `availability` dentro del enum. `out-of-stock` es un dato válido
  pero no comprable: no entra en totales ni Quick Starts.
- Nada se corrige en silencio: `normalizeOffers` devuelve las
  rechazadas con motivos para que el catálogo las arregle en origen.
  Con varias ofertas válidas por pieza gana la de menor
  precio+portes conocidos.

## 3. Totales honestos

- `attachOffers(parts, offers)`: precio solo donde hay oferta válida;
  el resto conserva `price: null`.
- `buildTotal(selection, catalog, offers)`: `totalEUR` solo si todas
  las piezas elegidas tienen oferta y portes conocidos
  (`complete: true`). Si falta algo, `totalEUR: null` y
  `missing`/`unknownShipping` dicen qué falta. Un parcial nunca se
  presenta como total (la UI puede enseñar «≥ parcial» etiquetado).
- `replacementDelta(...)`: el delta al sustituir una pieza solo si
  antes y después están completos; si no, `deltaEUR: null`.

## 4. Quick Starts por presupuesto

`quickStartsByBudget({catalog, offers, budgets, requiredTypes, assess})`:

- Solo piezas con oferta válida, comprable y portes conocidos.
- Si alguna categoría requerida no tiene ninguna pieza con precio
  real, el resultado es `[]` (vacío honesto). Hoy, con el catálogo de
  ejemplo sin precios, siempre devuelve `[]`: correcto.
- Por presupuesto: la combinación completa de mayor total que no lo
  supera; `assess` opcional (p. ej. `assessCandidate`) descarta
  incompatibilidades conocidas. Sin compatibilidad documentada no se
  promete que la combinación encaje: se etiqueta como propuesta por
  precio pendiente de comprobación de encaje.

## 5. Límites

- La afiliación no es licencia de propiedad intelectual ni evidencia
  de identidad geométrica (ver COMMERCIAL-MAPPING.md y
  RIGHTS-REGISTRY.md): este contrato mueve precios, no derechos.
- Sin claves de API ni feeds de terceros como HTML en el frontend;
  las ofertas llegan ya normalizadas desde el sistema de Roberto.
- Cambios incompatibles del contrato suben la versión mayor de
  `COMMERCE_CONTRACT_VERSION` y se documentan aquí.
