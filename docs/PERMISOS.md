# Permisos, afiliación y uso de datos de terceros

Registro único de qué puede publicar PiezaClave, de quién viene el permiso,
cuándo se obtuvo y qué sigue pendiente. **Regla general: nada se publica
sin programa aprobado y permiso claro para ese uso concreto** (precio,
foto, enlace e historial son permisos distintos). Si un estado cambia,
se actualiza este documento en el mismo PR que aplica el cambio.

Última revisión: 2026-12-29. Esto no es asesoramiento jurídico: es el
registro interno de autorizaciones y términos revisados. Las condiciones
específicas de cada programa (panel de la red) prevalecen sobre los
términos generales.

## Resumen de estado

| Fuente | Precios | Fotos | Enlaces afiliados | Historial/alertas | Estado |
|---|---|---|---|---|---|
| PCBox (Tradedoubler) | ✅ | ✅ | ✅ | ⏳ confirmación pedida | En vivo |
| Beep (Tradedoubler) | ✅ | ✅ | ✅ | ⏳ confirmación pedida | En vivo |
| MediaMarkt (Tradedoubler) | ✅ | ✅ | ✅ | ⏳ confirmación pedida | En vivo desde 2026-12-22 (10 ofertas a 23-12-2026) |
| HP Store ES (Tradedoubler) | ❌ | ❌ | ❌ | ❌ | Solicitud pendiente |
| Neobyte (Propelbon) | ✅ | ✅ | ✅ | ⏳ confirmación pedida | En vivo desde 2026-12-18 |
| Aussar (Propelbon) | ❌ apagado | ❌ | ❌ | ❌ | Feed roto, no activar |
| Amazon Afiliados | ❌ sin precios/stock | ❌ | ✅ | ❌ prohibido | En vivo, solo enlaces |
| Zona Épica (Awin) | ⏳ apagada | ⏳ apagada | ⏳ apagada | ❌ | Aprobada 2026-12-29, feed sin activar |
| Awin (PcComponentes, Coolmod…) | ❌ | ❌ | ❌ | ❌ | Sin aprobar |
| Open Icecat | — | ✅ | — | — | En vivo |
| Google AdSense | — | — | — | — | Revisión en curso |

## Tradedoubler — PCBox, Beep, MediaMarkt, HP

Cuenta publisher activada el 2026-12-13; sitio PiezaClave (ID 3513511)
verificado por Tradedoubler el 2026-12-14. Solicitudes presentadas ese
día para MediaMarkt, Beep y PCBox.

### PCBox y Beep

- **Aceptados** (confirmado el 2026-12-15): 6 % de comisión, cookie de
  30 días, validación de ventas de 60 días, umbral de pago 50 €.
- **Comparadores de precio autorizados** expresamente en el panel, sin
  restricción constatada a mostrar precios y stock. Deep linking
  autorizado en PCBox.
- En la interfaz salen como dos tiendas independientes, sin mención a
  ningún grupo (decisión de Roberto, 2026-12-15).
- **Fotos del feed**: autorización escrita de Publisher.ES@tradedoubler.com
  el 2026-12-16 10:38 CET: los feeds están para usarse cumpliendo los
  T&C del programa y las imágenes se pueden usar (en cualquier programa);
  los enlaces del feed ya llevan el tracking. Confirmado de nuevo el
  2026-12-17 14:36 CET para **miniaturas VTEX redimensionadas por URL**
  («puedes usar las imágenes sin problema siempre y cuando sean las
  ofrecidas por el feed»).
- Condiciones que aplicamos: foto solo si la identidad casa (GTIN exacto
  verificado, o marca+MPN exacto único cuando el feed no declara GTIN
  válido, decisión de Roberto del 2026-12-17; si el feed declara un GTIN
  que no casa, no hay foto), foto enlazada a la oferta de esa tienda,
  cae si el producto sale del feed, nunca como og:image ni en JSON-LD,
  nunca en el sitemap de imágenes.
- Precios: refresco automático cada 12 h en Cloudflare; validez 36 h;
  comparador con envío, total, fecha de consulta y aviso de afiliación;
  JSON-LD con `offers` solo mientras la oferta está vigente y en stock según
  el feed: mismo precio de producto que la ficha, sin envío, con la URL de
  la ficha y sin enlace de afiliado. Sin oferta vigente no hay `Product`.

### MediaMarkt España (programa 270504, feed 24915)

- **Aceptado** el 2026-12-16: Gaming/Gaming de PC 3 %, PC y portátiles
  1 %, Apple 2 %, cookie de **1 día**, comparadores y Google CSS
  autorizados, deep linking autorizado.
- **Marketplace sin comisión** y ventas a Canarias sin comisión: esas
  filas no se publican como oferta comisionable.
- El feed conecta desde el 2026-12-17 (el error PF_392 era retraso de
  conexión tras la aceptación, confirmado por Tradedoubler ese día),
  pero hasta el 2026-12-22 no publicó ninguna oferta. Ese día se
  comprobó en mediamarkt.es que la tienda vende directamente 9 SSD del
  catálogo con el mismo EAN (Samsung 990 y 990 PRO, Sandisk Optimus); el
  resto de componentes son de marketplace. El log del build detalla en
  `feedStats.mediamarkt` las fichas que llegan en el feed y se descartan. Identidad solo por GTIN exacto verificado contra el
  título; reacondicionados con EAN interno excluidos.
- **Envío**: el feed lo declara por producto en `offers[].shippingCost`
  como `ES:::0.00 EUR` (a veces sin espacio), comprobado el 2026-12-24 en
  la vista previa del panel: 0 € en los 10 productos publicados. No se
  deduce de la regla «gratis desde 49 €» de su web, porque el feed trae
  portes en artículos más caros (voluminosos y reacondicionados). Lo que
  no se entienda queda «por confirmar» y sale en
  `feedStats.mediamarkt.enviosSinLeer`.

### HP Store España (programa 245745)

- **Solicitud presentada, pendiente de aprobación** (constaba ya el
  2026-12-16): 2–5 % por categoría, 0,32 € por visita única, feed
  disponible, comparadores/CSS autorizados según el panel.
- **Nada de HP se publica** hasta que el programa apruebe: ni precios,
  ni fotos, ni enlaces.

### Historial de precios y alertas (Tradedoubler)

- El Publisher Agreement público no regula el feed ni prohíbe almacenar
  precios históricos; obliga a cumplir las reglas de cada programa
  (§2.3) y limita el email marketing a lo que permita el anunciante
  (§2.2). Fuente:
  https://publishers.tradedoubler.com/files/legal/en-publisher-agreement.pdf
- **Confirmación expresa pedida el 2026-12-18** a
  Publisher.ES@tradedoubler.com para PCBox, Beep y MediaMarkt: guardar
  observaciones diarias, mostrar gráfica histórica en la ficha y enviar
  alertas de bajada a quien lo pida enlazando a nuestra ficha, y
  retención máxima. **Hasta que respondan no se publica gráfica ni
  alertas**; guardar la serie en interno sin publicar sí está en marcha
  como diseño seguro (ver sección de historial).

## Propelbon — Neobyte y Aussar

Cuenta PiezaClavePC (ad space 569156) creada el 2026-12-16. Detalle
operativo en `docs/PROPELBON.md`. Pendiente del titular de la cuenta:
completar los datos de cobro en el panel; sin ellos no hay pago aunque se venda.

### Neobyte-ES (feed 4657)

- **Confirmación escrita de Propelbon el 2026-12-18 08:28 CET**
  (Jacob González): estando aceptados en el programa se puede publicar
  en el comparador con **precios, enlaces e imágenes**; cookie de
  30 días; umbral mínimo de pago en España **50 €**; validación a mes
  vencido y después 30 días de facturación al cliente antes de pagar
  al afiliado (cobro a unos dos meses de la venta).
- **Variantes redimensionadas de las imágenes del feed** (`home_default`
  y `large_default` de PrestaShop, misma foto en menor tamaño): Roberto
  confirma el 2026-12-21 que Propelbon las cubre con el mismo permiso de
  imágenes. Quien pinta la foto cae a la original si la variante falla.
- En gráficas y placas se publica primero la segunda foto del feed (la
  pieza sola) y después la de la caja; son las mismas dos fotos. Neobyte
  no permite la sonda de bordes (sin CORS), así que no llevan zoom
  automático.
- Comisión 1,75 % por venta, tope 21 €/conversión.
- Activado solo Neobyte el 2026-12-18 por orden de Roberto, tras
  auditoría de fotos y ratios extremos. Segunda imagen del feed en la
  galería, foto ligada a la oferta.
- **Historial/alertas: confirmación pedida el 2026-12-18** a
  info@propelbon.com; sin respuesta no se publica gráfica ni alertas
  de Neobyte.

### Aussar-ES (feed 4345)

- Programa activo y «Comparators / CSS Partners» permitido en el
  panel (1,5 %, tope 40 €), **pero sigue apagado**: el feed llevaba
  sin importar desde el 2026-12-06 y no trae stock ni coste de envío.
  Propelbon respondió el 2026-12-18 que están con los problemas del
  feed y que envío y disponibilidad están solicitados pero sin añadir.
- No activar hasta que el feed refresque de verdad y traiga envío y
  disponibilidad, con auditoría previa como la de Neobyte.

## Amazon Afiliados

- Registrado el 2026-12-11, ID **piezaclave-21**; enlaces en producción
  desde el 2026-12-12 con aviso de afiliación y `rel="sponsored"`.
  Revisión definitiva tras tres ventas adscritas.
- **Sin precios, sin stock, sin disponibilidad**: solo botón «Ver en
  Amazon» (directo al producto con ASIN verificado o búsqueda por EAN
  verificado o marca/modelo). Los precios solo podrían venir de la API
  oficial (Creators API, exige 10 ventas cualificadas en 30 días), con
  fecha/hora y aviso de cambio.
- **Historial y alertas de precios: prohibidos** por las Políticas del
  Programa («su Sitio no deberá contar con funciones de seguimiento
  y/o alertas de precios» salvo acuerdo expreso de Amazon). Amazon
  queda fuera de serie histórica, gráfica y alertas, sin excepción.
- Sin acceso automatizado a la cuenta de afiliados: Amazon lo bloquea
  para agentes de IA; la revisión la hace Roberto en persona.

## Awin

Publisher PiezaClavePc (3177885), registrado el 2026-12-05. Perfil
completado el 2026-12-14.

### Zona Épica

- **Aprobada el 2026-12-29** (aid 132138, primer programa Awin
  aprobado): 3 % default / 5 % Ofertas TOP, cookie 30 días,
  comparadores permitidos, feed de 812 productos. Envío gratis a
  España peninsular según su programa; el envío publicado saldrá del
  `delivery_cost` del feed, nunca asumido.
- Integración preparada y **apagada por defecto**: solo se descarga
  con `AWIN_ZONAEPICA=1` y la URL secreta del feed
  (`AWIN_ZONAEPICA_FEED_URL`, lleva la data feed key dentro) en
  Cloudflare; fotos solo con `AWIN_FEED_PHOTOS=1`, ligadas a la oferta.
- Su surtido es sobre todo portátiles, móviles, tablets y consolas,
  fuera del catálogo de componentes: **antes de activarla hay que
  cruzar el feed real** y ver en `feedStats.zonaepica` cuántas fichas
  casan por GTIN/MPN exacto. Si casa cero o casi cero, no se activa.
- Sin historial ni alertas de precios de Zona Épica.

| Programa | Estado | Fecha / re-solicitud |
|---|---|---|
| Coolmod | Rechazado | Re-solicitar desde 2027-01-11 |
| MSI Spain | Rechazado | Re-solicitar desde 2027-01-10 |
| Reichelt elektronik ES | Rechazado 2026-12-15 | El programa en España se cierra; no es un rechazo a PiezaClave |
| PcComponentes ES | Rechazado 2026-12-18 | Motivo estratégico: no aceptan nuevos afiliados en España; re-solicitar desde **2027-01-18** |
| Zona Épica | Aprobada 2026-12-29 | Feed sin activar, ver arriba |
| Powerplanet | Pendiente | — |
| GAME ES | Rechazado 2026-12-22 | «El espacio no complementa la marca del anunciante» |
| alternate ES | Pendiente | — |
| Fnac ES | Rechazado 2026-12-28 | «Aún no colabora con este tipo de publisher» |
| Caseking | Pendiente | — |

Comisiones publicadas al aprobar (referencia): PcComponentes 1,5 % en
componentes/periféricos y 1 % en ordenadores; Coolmod 1 % en GPU/CPU y
2 % en RAM; Powerplanet 5 % base, 2 % para comparadores. Los feeds de
PcComponentes/Coolmod/Powerplanet solo son accesibles tras la
aprobación; la aprobación concede uso de imágenes ligado a promocionar
la tienda.

### PcComponentes: contacto directo

- Tras el rechazo en Awin, correo directo enviado el **2026-12-18** a
  **afiliados@pccomponentes.com** presentando PiezaClave (catálogo
  verificado, benchmarks documentados, precios de PCBox/Beep/Neobyte,
  indexación) por si encaja en una futura valoración.
- **Pendiente de respuesta.** Mientras no haya acuerdo: ningún precio,
  foto, enlace ni uso de marca de PcComponentes en la web. Tempest,
  marca propia de PcComponentes, tampoco entra en el catálogo por no
  tener fuente oficial ni presencia en las tiendas activas.

## Open Icecat — fotografías

- Cuenta gratuita Open Icecat (usuario PiezaClavePc) confirmada el
  2026-12-13. Es la fuente de fotos de catálogo con licencia.
- Solo se publican imágenes públicas `ProductImage` de la galería
  Icecat (tope 8 por ficha desde la cosecha completa del 2026-12-17),
  con crédito a Icecat; og:image, JSON-LD y sitemap de imágenes usan
  solo la foto principal Icecat, nunca fotos de tienda.
- **Nunca** imágenes de Google, de tiendas o de fabricantes sin
  licencia, ni kits de prensa como permiso general. Las fotos de
  tienda solo vienen de feeds de programas aprobados (arriba) y caen
  con la oferta.
- **Portada elegida dentro de la galería** (desde el 2026-12-22): cuando
  la principal de Icecat enseña el producto junto a su caja,
  `public/photo-covers.js` pone delante otra foto de la misma galería
  Icecat. Es solo el orden: misma fuente, licencia y crédito. og:image,
  JSON-LD y sitemap usan esa misma portada.
- **Encuadre de la pieza** (desde el 2026-12-18; medido de antemano desde
  el 2026-12-28): las fotos con fondo blanco se escalan y centran por CSS
  (tope 2,4) para que el componente no se vea pequeño en su lienzo.
  `scripts/measure-photos.mjs` abre una vez la miniatura de cada foto y
  guarda en `public/photo-framing.js` solo las medidas del borde, nunca la
  imagen; una foto nueva sin medir se mide en el navegador. Es escala de
  presentación sobre el hotlink autorizado: no se recorta ni republica
  ningún binario. Se aplica en tarjetas, buscador, guías, comparativas y
  portada de la ficha; **el visor muestra la foto intacta**. Vale para
  Icecat y para las fotos de feed de programas aprobados. Neobyte no deja
  leer sus fotos: no se miden y salen enteras.
- **Fotos de tienda que solo enseñan la caja** (desde el 2026-12-28): la
  lista `boxedPhotos` de `public/price-view.js`, revisada a mano, las pone
  detrás de las de la pieza. Es solo el orden: siguen ligadas a su oferta.

## Google AdSense y consentimiento (CMP)

- Cuenta de Roberto (editor pub-4781312631766864); script en producción
  desde el 2026-12-12. La revisión del sitio se solicitó el
  2026-12-17 (antes nunca se había pedido); `ads.txt` consta
  «Autorizado» desde ese día; Auto ads activados; sin unidades de
  anuncio creadas. **Los anuncios no sirven hasta que Google apruebe
  el sitio** en la revisión (estima días, hasta 2–4 semanas).
- Mensaje GDPR de Google (Funding Choices) publicado el 2026-12-17 con
  tres botones (Consentir / No consentir / Gestionar opciones) y
  Consent Mode publicitario y analítico activados: en Europa manda la
  CMP de Google y fuera sigue el banner propio, sin doble banner.
  Página `/privacidad/` en vivo desde el 2026-12-17 como exige el
  editor del mensaje.
- Analytics GA4 vía GTM con Consent Mode; AdSense directo en código,
  no en GTM (decisión de Roberto, 2026-12-16).

## Historial de precios y alertas: diseño seguro

Viable en PCBox, Beep, MediaMarkt y Neobyte según los términos
revisados el 2026-12-18; **prohibido en Amazon** (arriba). Publicar
gráfica o alertas exige antes la confirmación escrita pedida ese día
a Tradedoubler y Propelbon. Mientras tanto solo se guarda la serie en
interno, sin publicar.

1. Serie propia mínima: fecha, tienda, productId/EAN, precio, envío,
   total, stock. Sin imágenes, sin descripciones, sin enlaces de
   tracking históricos; la alerta enlaza a la ficha PiezaClave y el
   clic sale por la oferta vigente.
2. Gráfica etiquetada «precio observado en el feed de <tienda>», con
   fecha de cada punto, huecos cuando no hubo oferta y aviso de que
   el precio válido es el de la tienda al comprar. Nunca presentar
   un precio histórico como precio actual.
3. Alertas solo con consentimiento expreso (doble opt-in por email),
   baja en un clic, finalidad única de alerta de precio (RGPD/LSSI),
   sin mezclar con newsletter comercial.
4. Nada de «precio anterior» tipo rebaja sin cumplir la regla Omnibus
   (precio más bajo de los 30 días anteriores si se anuncia una
   reducción): la gráfica ayuda a cumplirla, no la sustituye.
5. Si una tienda sale del programa, se retira su serie pública.

## Otros contactos y reglas

- **idealo**: correo de partnership enviado el 2026-12-13 preguntando
  por afiliación; sin respuesta a 2026-12-18. Nada publicado.
- **Fuentes del catálogo**: solo fuente oficial del fabricante; valen
  reproducciones fieles e íntegras de documentos oficiales citando el
  original (aceptado 2026-12-10); prensa independiente no vale como
  fuente de datos; nunca se convierte moneda. Excepciones acotadas y
  registradas: EAN de tiendas/agregadores para Sapphire (2026-12-10)
  y PVP de lanzamiento de los X3D/5600XT/5600T solo de prensa,
  mantenidos sin extender la regla.
- **Enlaces de afiliación**: siempre `rel="sponsored noopener
  noreferrer"` y aviso de afiliación visible en pie y fichas. Sin
  enlaces ni feeds de un programa antes de su aprobación.
- **Secretos**: tokens y URLs de exportación de feeds viven solo como
  secretos en Cloudflare; nunca en el repo, en logs ni en este
  documento.
- **Internacional**: afiliación fuera de España aparcada por decisión
  de Roberto el 2026-12-17 («primero España»); el informe de
  viabilidad de 2026-12-18 (Awin Alemania/UK con la cuenta actual)
  no autoriza registrar ni publicar nada sin su OK.
