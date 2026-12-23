# GTM, Consent Mode y eventos

El código del sitio carga el contenedor `GTM-MR9J3LQ8` y publica eventos en `dataLayer`. Este documento fija el contrato con el contenedor: qué debe existir dentro de GTM para que la medición funcione y para que nada se dispare antes del consentimiento.

## Orden de carga (ya implementado en el código)

1. **Defaults de Consent Mode v2** (script inline en el `<head>` de la portada y de las páginas estáticas generadas), en dos capas: primero un default regional para EEE, Reino Unido y Suiza con `analytics_storage`, `ad_storage`, `ad_user_data` y `ad_personalization` en `denied` y `wait_for_update: 500` (ahí manda la CMP certificada de Google, ver «CMP de Google» abajo; una elección propia guardada no debe conceder publicidad en esas regiones sin cadena TCF); después el default global según la elección guardada `piezaclave-consent-v1` en `localStorage`, con `wait_for_update: 500` solo cuando aún no hay elección. Solo `functionality_storage` y `security_storage` van concedidos en el global. Como el default regional denegado manda sobre el global, el mismo script reaplica enseguida `gtag('consent','update',{analytics_storage:'granted'})` **solo si la elección guardada concede medición**: sin ese update, una visita recurrente EEE con medición aceptada cargaba GTM con `analytics_storage` denegado: el `page_view` de configuración salía sin consentimiento y el `view_item` se descartaba, porque `analytics.js` no reaplicaba la elección hasta 1,5 s después. Ese update no toca la publicidad, que conserva sus defaults: en EEE/UK/CH sigue denegada hasta que la conceda la CMP con su cadena TCF.
2. **Snippet de GTM** (asíncrono).
3. `public/analytics.js`: muestra el aviso propio solo si no hay elección propia, la CMP de Google no está enseñando su mensaje y tampoco ha decidido sobre la medición (`getGoogleConsentModeValues()` con valor 1 o 2). La CMP cuenta como activa con interfaz o cadena TCF (`googleCmpReadyForUi`: `cmpuishown`, `useractioncomplete` o `tcString` no vacía; espera hasta 1,5 s a su API). El estado de región parte desconocido (`eeaRegion = null`) y **solo pasa a `allowAds = true` cuando `__tcfapi` confirma `gdprApplies === false`**: tanto con `eeaRegion === true` sin cadena TCF como antes de resolver TCF (bloqueador/timeout), una elección guardada `ads: true` o heredada `'granted'` **nunca** concede `ad_storage`, `ad_user_data` ni `ad_personalization`, el botón principal cambia de «Aceptar todo» a **«Aceptar medición»**, el texto aclara que la publicidad personalizada queda desactivada sin la CMP certificada de Google y la casilla de publicidad se muestra deshabilitada. Fuera de EEE (`gdprApplies === false`) se mantienen «Aceptar todo / Rechazar / Configurar» con las dos casillas independientes. La elección se guarda como JSON `{"analytics":bool,"ads":bool}` en `piezaclave-consent-v1` (en EEE/región desconocida se guarda `ads: false` al elegir desde el aviso propio; las elecciones guardadas previas no se sobreescriben al reaplicar) y se envía con `gtag('consent', 'update', …)`. Con la CMP activa esa función no pisa sus señales y se borra la elección propia guardada, para que el `<head>` de la página siguiente no conceda una medición que la CMP haya denegado. El botón «Privacidad y cookies» del pie abre el flujo de revocación de Google (`googlefc.showRevocationMessage`) si la CMP está activa, y si no reabre el aviso propio.
4. **AdSense directo deliberado** (`ca-pub-4781312631766864`, async, tras los defaults de Consent Mode y el snippet de GTM): no vive en GTM. El script directo es la vía recomendada por Google para verificación del sitio y Auto ads; respeta las señales `ad_storage` de Consent Mode al actualizarse el consentimiento.
5. **Contexto de página y UTM de sesión**: antes del snippet, cada plantilla publica `{page_type, page_path, …}` en `dataLayer` (`home` con `page_path: '/'`; `part` con `part_id` y `part_type`; `category` con `part_type`; `guide` con `guide_slug`; `guides`; `comparison` con `comparison_slug`; `comparisons`; `privacy`). `page_path` es solo la ruta, sin query ni hash, para que los enlaces compartidos de montajes no contaminen los informes. Además, `initSessionUtms()` lee `utm_source`, `utm_medium`, `utm_campaign`, `utm_content` y `utm_term` validados con una expresión estricta (`UTM_VALUE`: alfanuméricos, `_`, `.`, `-` y espacios; rechaza correos, URLs o `+`) **solo en memoria** hasta que exista consentimiento confirmado de medición (`syncSessionUtms(true)`). **Antes del consentimiento no se guarda nada en `sessionStorage`, ni cookies, ni `dataLayer`.** Una vez concedida la medición se guardan en `sessionStorage` (`piezaclave-utm-v1`, sin cookies nuevas y solo durante la pestaña) y se empujan a `dataLayer` sin `event`. Al rechazar medición se descartan tanto los UTM en memoria como `piezaclave-utm-v1`. Crea variables de capa de datos para cada clave y úsalas como condiciones de activación o dimensiones en GA4.

`public/analytics.js` también mide las Core Web Vitals de campo (FCP al momento; LCP, CLS e INP en `pagehide`) y la profundidad de scroll (25/50/75/90 %, una vez por umbral). No hace falta configurar el transporte: comprobado el 23-12-2026 con el `gtm.js` publicado, la etiqueta envía lo pendiente al salir de la página (`consent_choice`, LCP y CLS incluidos).

La versión portátil (`dist/PiezaClave.html`) sale sin GTM, sin Consent Mode y sin aviso: abrir el archivo no contacta con Google. La página 404 tampoco lleva GTM ni analítica (es `noindex` y sin JS de la app); si algún día se quiere medir el índice de 404, hay que añadirle el mismo orden de carga (defaults → contexto → snippet).

## Checklist en el contenedor

### Consentimientos de cada tag

En **Admin → Consentimiento** de cada tag, o con «Requisitos de consentimiento adicionales»:

| Tag | Condición exigible |
| --- | --- |
| Configuración de GA4 | Solo con `analytics_storage` concedido |
| Eventos de GA4 (los de la tabla siguiente) | Solo con `analytics_storage` concedido |

Comprueba en **Vista previa** el orden completo: al cargar, ningún tag de medición/publicidad dispara; al aceptar, dispara GA4 y AdSense recibe `ad_storage` concedido; al rechazar, GA4 no dispara y AdSense queda sin personalización (pueden seguir llegando los *pings* de modelización de Consent Mode, es el comportamiento esperado).

### GA4

- Un único tag de configuración (`GA4 - PiezaClave`, Google Tag `G-D7FJ104R9F`, flujo `piezaclavepc.es`, ID `16521417692` en la propiedad `PiezaClave` / `p569040672`; no existe `G-7D5E7JNHW4`). El objetivo original era disparar en `Initialization` con `transport_type: 'beacon'`; el estado real auditado el 22-12-2026 (GTM v5) usa el trigger `All Pages`, sin `Additional Consent Checks` (`Sin establecer`) y sin parámetros de configuración. Comprobado que así procesa igualmente el consentimiento tardío en la misma página (`gcs=G100` → `G101`) y entrega los eventos a GA4 Realtime. Si la medición mejorada de GA4 está activada, desactiva su `page_view` automático para no contar dos veces (o mantén desactivado cualquier tag de evento `page_view` propio).
- **Sin `page_view` propio**: la etiqueta de Google no exige consentimiento y envía `page_view` en cada carga, también con `analytics_storage` denegado (`gcs=G100`, sin cookies). Si se acepta en la misma página, [GA4 reprocesa esos envíos](https://www.simoahava.com/gtmtips/consent-granted-reprocesses-previously-denied-hits/); un segundo `page_view` al aceptar contaría la visita dos veces, así que el código no lo emite. El tag de evento `page_view` publicado en la versión 5 del contenedor queda sin uso y se puede borrar.
- **Cola de eventos de carga**: los tags de evento sí exigen `analytics_storage`, así que `tab_session_start`, `consent_banner_shown` y `view_item` se encolan si al cargar no hay medición concedida y salen una sola vez tras concederla en el aviso propio o en la CMP. Rechazar no vacía la cola: si se acepta después desde el pie en la misma página, se emiten entonces.
- Los eventos personalizados se mapean a eventos de GA4 con el mismo nombre (activador de evento personalizado → tag de evento de GA4 con el nombre del evento):
  - `consent_choice` (`choice`: `accepted` / `rejected` / `custom`, `consent_analytics`, `consent_ads`) — para `consent_rate`.
  - `consent_banner_shown` (`source: banner`) — el aviso llegó a mostrarse. Solo llega a GA4 si después se acepta, así que no sirve como denominador del `consent_rate`.
  - `hash_navigation` (`source`: ancla conocida como `gaming`, `real-builder`, `catalogo-real`…) — una vez por ancla y página; los hashes arbitrarios no se publican.
  - `official_click` (`part_id`, `part_type`) — clic a la ficha oficial del fabricante, desde el configurador o una ficha.
  - `benchmark_csv_exported` (`source`: `gpu` / `cpu`).
  - `benchmarks_opened` (`source`: `gpu` / `cpu`), `upgrade_opened` (`source`: `open` / `start` / `back` / `blocked`), `compare_opened` (`pieces_count`), `part_compared` (`part_type`, `part_id`, `pieces_count`) — aperturas de las tres funciones principales; solo en la transición a abierto.
  - `tab_session_start` (`source`: tipo de navegación `navigate` / `reload` / `back_forward` / `prerender`) — una vez por sesión de pestaña, no en cada página.
  - `js_error` (`source`: `window_error` / `unhandled_rejection`; nunca el mensaje ni la traza) — una vez por clase y página.
  - `part_selected` (`part_type`, `part_id`, `source`: `catalog` / `comparison`; solo la primera de la sesión lleva `seconds_since_load`).
  - `web_vitals` (`metric_name`: `fcp` / `lcp` / `cls` / `inp`, `metric_rating`: `good` / `needs-improvement` / `poor`, `metric_value`: ms, o milésimas en `cls`).
  - `scroll_depth` (`scroll_percent`: 25 / 50 / 75 / 90).
  - `part_removed` (`part_type`, `part_id`).
  - `build_started_empty` (`source`: `start` / `summary`).
  - `build_preset_applied` (`preset_id`: `empezar` / `pequeno` / `directos` / `am5` / `crear` / `4k`, o `presupuesto` al usar el PC propuesto para un importe libre).
  - `build_saved`, `build_loaded_saved` (`pieces_count`).
  - `build_exported` (`format`: `txt` / `json` / `link` / `compare_link` / `copy_list` / `copy_markdown` / `share` / `whatsapp`, `pieces_count`).
  - `catalog_no_results` (`part_type`, `has_filters`, `source`).
  - `catalog_search` (`part_type`, `query_length`, `results_count`, `source`: modo de compatibilidad) — deduplicado por tramos de longitud; nunca el texto buscado.
  - `part_to_builder` (`part_id`, `part_type`) — desde la ficha estática hacia el configurador.
  - `gaming_build_applied` (`metric`, `source`: `gpu` / `cpu`, `games_count`).
  - `upgrade_applied` (`changes_count`).
  - `amazon_click` (`part_id`, `part_type`, `link_kind`: `direct` / `search`, `store: 'amazon'`, `origin`, `guide_slug` cuando aplica) — clic izquierdo o con rueda (`auxclick` botón central) en un enlace de Amazon; un solo evento por clic (no emite `store_click`).
  - `store_click` (`store`: `pcbox` / `beep` / `neobyte` / otras tiendas del comparador, `part_id`, `part_type`, `origin`: `part` / `guide` / `builder` / `comparison` / `shopping_list`, `guide_slug` cuando `origin` es `guide`, `price_total_cents` con el total mostrado en la ficha o el diálogo, envío incluido) — clic izquierdo o central en «Ver oferta en <tienda>» o foto de feed enlazada desde la ficha estática, el configurador (`builder`) o el comparador/catálogo (`comparison`). `price_total_cents` solo se envía si la página muestra un total observado (no se estima y no se envía si falta el envío); Amazon no publica precio, así que su clic no lleva precio. El enlace conserva `rel="sponsored noopener noreferrer"` y el aviso de afiliación.
  - `view_item` (`part_id`, `part_type`) — una vez por carga en fichas estáticas (`page_type: 'part'`). No incluye precios ni datos de Amazon.
  - `select_item` (`part_id`, `part_type`, `origin`: `catalog` / `quick_search` / `comparison` / `builder`) — clic al abrir la ficha estática desde una tarjeta del catálogo (`catalog`), el buscador rápido (`quick_search`) o el visor de fotos.
  - `price_compare_opened` (`part_id`, `part_type`, `origin`: `builder` / `comparison` / `shopping_list`) — equivalente de `begin_checkout`: al abrir el diálogo de comparación de precios para elegir tienda. No se emite `generate_lead` (PiezaClave no tiene formulario de lead ni solicitud de presupuesto).
- Registra esos parámetros como dimensiones en GA4 cuando quieras explotarlos (Admin → Definiciones personalizadas).

### Quién decide la medición y por qué se perdían los clics (2026-12-23)

En producción, la CMP de Google carga pero **no tiene ningún mensaje publicado** (iframe `googlefcInactive`) y **no expone `getGoogleConsentModeValues`**. `showRevocationMessage` existe, aunque no enseña nada. Con una visita limpia (`tcString` vacía) el aviso propio funciona y `store_click`, `amazon_click`, `view_item` y `consent_choice` salen con `gcs=G101`. Pero en un navegador con una cadena TCF guardada (cookie `FCCDCF`) el código daba la CMP por activa, leía su falta de dato como «denegado», borraba la elección propia, no enseñaba el aviso y «Privacidad y cookies» no hacía nada. Solo salía `page_view`, porque la etiqueta de Google no exige consentimiento. Reproducido con el `gtm.js` real y una CMP simulada en ese estado; falta comprobar que era el caso del dispositivo donde se vio el fallo.

Reglas desde este cambio:

- **La última elección explícita gana.** Aceptar o rechazar en el aviso propio decide `analytics_storage` también con la CMP activa, y se reaplica en cada página. Elegir en el mensaje de la CMP borra la elección propia anterior si la CMP gestiona la medición.
- **La publicidad no cambia**: en el EEE solo la concede la CMP. Con la CMP activa, el aviso propio envía únicamente `analytics_storage`.
- Valores 0, 3 o 4, o la función ausente, son «sin decisión»: a los 1,5 s se pregunta con el aviso propio. Un 2 es un rechazo: no se vuelve a preguntar, pero se puede cambiar desde el pie.
- **Los parámetros no pasan de un evento al siguiente.** GTM fusiona las entradas de `dataLayer`, así que un `amazon_click` posterior a un `store_click` llegaba con el `price_total_cents` de la tienda. `trackEvent` devuelve antes cada parámetro anterior a su valor de la página (o a `undefined`).

Cambios de GTM (requieren que el propietario publique; probados sobre una copia local del contenedor v5):

1. Quitar `transport_type` de los parámetros de los 7 tags de evento: solo crea un parámetro personalizado en GA4.
2. Borrar el tag de evento `page_view`: la web no emite ese evento, así que hoy no duplica nada, pero duplicaría si alguien lo emitiera.
3. Añadir **un solo** tag de evento GA4 con nombre `{{Event}}`, requisito `analytics_storage` y un activador de evento personalizado con expresión regular para los eventos sin tag. No incluir en ella los que ya tienen el suyo, o se contarían dos veces.
4. Apagar «Interacciones con formularios» en la detección automática de la etiqueta de Google.

### Auditoría en producción (2026-12-22, v3.49 y GTM v5)

Inspección en navegador limpio desde EEE (`cf-ray: …-LIS`) y lectura directa de `GTM-MR9J3LQ8` (versión 5 publicada el 22-12-2026) y GA4 `PiezaClave` (`p569040672`):

1. **ID de medición y filtros confirmados**: único flujo web `piezaclavepc.es` (`16521417692`) con ID **`G-D7FJ104R9F`** (no existe `G-7D5E7JNHW4`). El único filtro (`Internal Traffic`, excluir `traffic_type === internal`) está en estado **Prueba (`Testing`)** y no descarta datos.
2. **Flujo limpio v3.49 verificado de extremo a extremo**: con sesión limpia (`tcString: ''`, `.fc-*` = 0) apareció el banner propio («Aceptar medición»); antes de aceptar salió `page_view` con `gcs=G100`; tras aceptar salieron `user_engagement` y `consent_choice` con `gcs=G101` (`gcd=13q3r3q2q5l1`); al recargar y entrar en `/procesadores/ryzen-9700x/` el `<head>` concedió `analytics_storage` (`gcs=G101`, `gcd=13p3r3p2p5l1`) y al abrir el comparador salió `price_compare_opened` (`part_id=ryzen-9700x`, `origin=comparison`). Los hits tardaron ~5,1 s por batching de GA4 (HTTP `204`, aunque Chromium webview los registró como `net::ERR_ABORTED`) y llegaron sin duplicados a GA4 Realtime (`page_view` 5 — 4× `/` y 1× `/procesadores/ryzen-9700x/`, `view_item` 1, `consent_choice` 2, `price_compare_opened` 2). Estando rechazado no salió `price_compare_opened`.
3. **Nombre canónico del comparador confirmado**: código, trigger `CE - price_compare_opened`, tag `GA4 Event - price_compare_opened`, `g/collect` y GA4 Realtime usan **`price_compare_opened`** (no existe ningún tag `price_compare_open`).
4. **Fallo silencioso corregido en `public/analytics.js` (hipótesis 1)**: cuando la CMP se marca activa por `tcString` no vacía y deniega medición, `CONSENT_API_READY` borra `localStorage['piezaclave-consent-v1']` (desde v3.49). Si `showRevocationMessage` falta o falla y «Privacidad y cookies» cae al aviso propio: (a) `prefillConsentConfig()` no desmarcaba `analyticsBox` si `stored` pasaba a `null`, dejando la casilla marcada de forma obsoleta tras la carga inicial; y (b) `applyConsentPreferences()` devolvía `false` sin hacer nada (`if (googleCmpActive) return false;`), pero los handlers ocultaban igualmente el aviso fingiendo una aceptación. Ahora `prefillConsentConfig()` refleja siempre el estado real (de la CMP o de `localStorage`, o `false` si no hay ninguno) y se llama tras borrar `localStorage`; `showRevocationMessage` se encola envuelto en arrow para preservar `this = window.googlefc`; y si `applyConsentPreferences()` devuelve `false`, el banner permanece abierto mostrando un mensaje `role="status"` real y un botón «Cerrar aviso».
5. **Estado real de `GTM-MR9J3LQ8` v5 y hallazgos pendientes (sin publicar cambios sin aprobación)**:
   - Tag de configuración `GA4 - PiezaClave` (`G-D7FJ104R9F`): trigger `All Pages`, `Additional Consent Checks: Sin establecer`, `Opciones de configuración: Ninguna`, `Configuración de eventos compartidos: Ninguna`.
   - 7 tags de evento GA4 (todos con requisito adicional `analytics_storage`): `amazon_click`, `consent_choice`, `page_view` (sin uso desde v3.49), `price_compare_opened`, `select_item`, `store_click`, `view_item`. Faltan tags/triggers para `tab_session_start`, `consent_banner_shown`, `web_vitals`, `scroll_depth`, `official_click`, `part_to_builder`, `part_selected`, etc., y las DLVs `utm_content`/`utm_term`.
   - **`transport_type: 'beacon'` como parámetro de evento**: los 7 tags de evento declaran `transport_type: 'beacon'` en parámetros de evento, por lo que llega a `g/collect` y a GA4 Realtime como `ep.transport_type=beacon` (parámetro personalizado) y no cambia el transporte. Conviene quitarlo de los parámetros de evento (GA4 moderno usa `fetch` con `keepalive`/`sendBeacon` por defecto) o pasarlo a configuración si se requiere.
   - `Gestionar detección automática de eventos` en `GA4 - PiezaClave` mantiene `Interacciones con formularios: ON` (difiere de la UI de Medición mejorada de GA4, donde está OFF).
   - `Habilitar resumen de consentimiento (BETA)` está desactivado en GTM; en GA4, `Recogida de datos proporcionados por los usuarios` y la detección automática de PII están OFF; `analytics_storage` figura como «Señales de consentimiento inactivas» en `Configuración del consentimiento`.
   - Quedan por verificar en el dispositivo real donde se dio el fallo de las 13:40 CET (`tcString` previo, `localStorage`, `window.dataLayer`, `googlefc.getGoogleConsentModeValues()` y clics efectivos de `store_click`/`amazon_click`/`select_item`, no ejecutados en el sandbox webview para evitar redirecciones de afiliado).

### Auditoría en producción (2026-12-21) y cambios pendientes en GTM/GA4

Al auditar `https://piezaclavepc.es/` (v3.46) con navegador real desde EEE (`cf-ray: …-LIS`):

1. **`GTM-MR9J3LQ8` (versión 2) no tiene activadores ni tags de eventos personalizados**: solo contiene la Google Tag (`G-D7FJ104R9F`) con medición mejorada (`page_view`, `scroll`, `click`, `form_submit`). Todos los eventos propios (`store_click`, `amazon_click`, `consent_choice`, `view_item`, `select_item`, `price_compare_opened`, etc.) se quedaban en `dataLayer` y **no llegaban a GA4 (`g/collect`)**. En producción solo salían `page_view` (uno por carga, correcto) y `en=click` genérico de medición mejorada.
2. **Bloqueo de consentimiento en EEE**: `fundingchoicesmessages.google.com` devolvió `200 OK` y `gdprApplies === true`, pero no renderizó ninguna UI (`.fc-*` = 0, incluso con `?fc=alwaysshow&fctype=gdpr`) y «Privacidad y cookies» (`showRevocationMessage`) no abrió nada. El código ocultaba el aviso propio al ver `gdprApplies === true`. Corregido en `public/analytics.js` comprobando `googleCmpReadyForUi`: si la CMP no muestra interfaz ni cadena TCF en 1,5 s, el aviso propio permite aceptar/rechazar medición (manteniendo `ad_storage`/`ad_user_data`/`ad_personalization` en `denied` sin TCF).
3. **`form_submit` espurio al cerrar el diálogo de precios**: `#real-price-dialog` usaba `<form method="dialog">`. Sustituido por `<button type="button" id="real-price-close">` en `public/index.html` y `public/real-price-view.js`.
4. **Acciones manuales necesarias en GTM/GA4 (fuera de Git)**:
   - En **GTM-MR9J3LQ8**: crear Variables de capa de datos para `store`, `part_id`, `part_type`, `origin`, `guide_slug`, `comparison_slug`, `price_total_cents`, `link_kind`, `page_type`, `page_path`, `choice`, `consent_analytics`, `consent_ads`, `source`, `preset_id`, `format`, `metric`, `pieces_count`, `changes_count`, `games_count`, `has_filters`, `metric_name`, `metric_rating`, `metric_value`, `scroll_percent`, `seconds_since_load`, `query_length`, `results_count`, `utm_source`, `utm_medium`, `utm_campaign`, `utm_content` y `utm_term`.
   - En **GTM-MR9J3LQ8**: crear un activador de evento personalizado y un tag de evento GA4 (`G-D7FJ104R9F`, `transport_type: 'beacon'`, requisito `analytics_storage`) para cada evento de la lista, en prioridad: `store_click`, `amazon_click`, `view_item`, `select_item`, `price_compare_opened`, `official_click`, `part_to_builder`, `consent_choice`, `consent_banner_shown`, `part_selected`, `compare_opened`, `part_compared`, `web_vitals`, `scroll_depth`. Publicar el contenedor.
   - En **GA4 Admin → Flujo de datos → Ajustes de etiqueta**: desactivar **«Recoger datos proporcionados por el usuario automáticamente»** (`__ogt_1p_data_v2` aparecía con `isAutoCollectPiiEnabledFlag: true`, `autoEmailEnabled`, `autoPhoneEnabled`, `autoAddressEnabled`) y desactivar **Interacciones con formularios** en medición mejorada para evitar `form_submit` espurios.
   - En **AdSense → Privacidad y mensajería**: revisar por qué la CMP GDPR no se renderiza ni con `?fc=alwaysshow&fctype=gdpr` (mensaje sin publicar o sitio pendiente de aprobación).

### Clics en enlaces de tienda (verificado 2026-12-18; re-auditado 2026-12-21)

- Un solo contenedor GTM y un solo `analytics.js` por página; `initTrackedClicks` registra un único listener delegado para `click` y `auxclick` (botón central) y emite exactamente un evento por clic (Amazon → `amazon_click`; PCBox/Beep/Neobyte y demás tiendas del comparador → `store_click`).
- El evento viaja por `dataLayer` como el resto: con `analytics_storage` denegado (o en EEE/UK/CH sin consentimiento) GA4 no debe enviar eventos de negocio; no hay `gtag('event', …)` directo fuera de Consent Mode.
- Solo salen parámetros de la lista cerrada (`store`, `part_id`, `part_type`, `origin`, `guide_slug`, `price_total_cents`, `link_kind`, `utm_*` saneados); nunca correo, nombre ni importes personales. Las guías actuales solo enlazan internamente a fichas de pieza (no tienen enlaces directos de tienda/Amazon); en fichas los enlaces estáticos llevan `data-origin="part"` y el contexto de página (`page_type`, `guide_slug`) completa el origen si en el futuro se añaden enlaces en guías.
- Verifica en Vista previa (tras publicar el contenedor): clic en oferta de ficha → un `store_click` con tienda/pieza/origen/total; clic en «Ver en Amazon» → un `amazon_click` con `store: 'amazon'`, sin `store_click`; clic en oferta del resumen → `origin: 'builder'`; en tarjeta del catálogo o diálogo de precios → `origin: 'comparison'`; clic en título de ficha del catálogo → `select_item`; carga de ficha estática → `view_item`; abrir diálogo de precios → `price_compare_opened`.

### AdSense

- AdSense se carga **directo en el código** (portada y estáticas), deliberadamente fuera de GTM: no crear tag de AdSense en el contenedor, duplicaría la carga.
- Los defaults de Consent Mode van antes del script. Fuera del EEE/Reino Unido/Suiza la elección del aviso propio actualiza `ad_storage`/`ad_user_data`/`ad_personalization` de forma granular, igual que `analytics_storage` para GA4; dentro manda la CMP de Google.
- Verifica en Vista previa que el consentimiento por defecto es `denied` y que al aceptar se emite la actualización concedida.

### CMP de Google (Privacidad y mensajería) y activación

Para servir anuncios personalizados en EEE, Reino Unido y Suiza, Google exige desde el 16-01-2024 (Suiza: 31-07-2024) una CMP certificada integrada con IAB TCF; el banner propio no lo es, así que sin la CMP solo caben anuncios no personalizados o limitados. La de Google es gratuita y se sirve con el código de AdSense ya presente, sin tag nuevo. Reparto exacto:

| Ámbito | Quién manda en EEE/UK/CH | Quién manda fuera |
| --- | --- | --- |
| `ad_storage`, `ad_user_data`, `ad_personalization` | CMP de Google (cadena TCF + Consent Mode) | Banner propio granular |
| `analytics_storage` | La última elección explícita: la de la CMP si gestiona la medición, o la del aviso propio | Banner propio granular |
| Revocación | Botón del pie → `googlefc.showRevocationMessage` ; si en 1,2 s no aparece su mensaje (`ping.displayStatus`), el aviso propio (+ enlace automático de AdSense en sitios aprobados) | Botón del pie → aviso propio |

Activación, en este orden y en la misma ventana (fusionar el código mucho antes de publicar el mensaje degrada la medición GA4 en el EEE: los defaults regionales parten denegados y la elección propia guardada solo se reaplica tras la espera de detección):

1. Comprueba que la **política de privacidad** está publicada en `https://piezaclavepc.es/privacidad/` (la genera `scripts/generate-static.mjs` desde el 17-12-2026, enlazada en el pie): el mensaje exige su URL al crearse.
2. En AdSense → **Privacidad y mensajería** → Normativa europea: crea el mensaje para `piezaclavepc.es`, idioma por defecto español, botón **«No dar mi consentimiento» activado** (tres botones: no consentir / consentir / gestionar opciones), URL de la política de privacidad y **Publicar**.
3. En los ajustes de Normativa europea activa **«Activar el modo de consentimiento para fines publicitarios»** y **«Activar el modo de consentimiento para fines analíticos»**: sin el segundo, la CMP no recogería `analytics_storage` y GA4 quedaría denegado en el EEE aunque el usuario consienta.
4. Fusiona este código y despliega. El banner propio se suprime solo donde la CMP confirma que aplica (`gdprApplies`), así que antes de publicar el mensaje el comportamiento es el de siempre, con hasta 1,5 s de espera en la primera visita.
5. Prueba con `?fc=alwaysshow&fctype=gdpr` en ventana privada: sale solo el mensaje de Google, sin banner propio; al consentir, la pestaña Consentimiento de Vista previa muestra los cuatro ámbitos concedidos y se emite `consent_choice` con `source: google_cmp`; al no consentir quedan denegados. Repite en una ficha estática y comprueba que «Privacidad y cookies» reabre el mensaje de Google con tres botones.

### Qué no debe entrar nunca en `dataLayer`

Importes personales («Mi presupuesto»), texto libre de búsqueda, nombres de los montajes guardados y el contenido del montaje. El código ya lo garantiza con una lista cerrada de parámetros en `public/analytics.js` (`sanitizeAnalyticsParams`) y `test/gtm.test.js` lo contrasta; no añadas eventos fuera de esa lista sin revisar ambos.

En consola queda `window.PiezaClaveAnalytics` (congelado) con `trackEvent`, `applyConsentChoice`, `applyConsentPreferences` y `getConsentPreferences` para depurar en Vista previa sin tocar código.

Nota de caché: `analytics.js` y el resto de módulos se sirven con `Cache-Control: public, max-age=0, must-revalidate`: el navegador los guarda y pregunta en cada visita si han cambiado, así que los visitantes recurrentes reciben el script nuevo en cuanto se publica. Cada versión actualiza además `?v=<versión>` (`npm run release:assets`).

## Comprobación tras publicar un cambio en el contenedor

1. Vista previa de GTM en la portada y en una ficha: defaults `denied`, aviso visible.
2. Rechaza: ningún tag de GA4 dispara y `ad_storage` queda denegado; recarga y el aviso ya no aparece.
3. Acepta desde «Privacidad y cookies»: se emite `consent_choice` y los tags disparan.
4. En consola, `dataLayer` contiene los eventos de la tabla al montar una pieza, guardar/exportar y pulsar «Ver en Amazon».
5. En GA4 (tiempo real) aparece `page_view` una sola vez por carga y los eventos al interactuar.
