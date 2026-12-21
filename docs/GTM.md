# GTM, Consent Mode y eventos

El código del sitio carga el contenedor `GTM-MR9J3LQ8` y publica eventos en `dataLayer`. Este documento fija el contrato con el contenedor: qué debe existir dentro de GTM para que la medición funcione y para que nada se dispare antes del consentimiento.

## Orden de carga (ya implementado en el código)

1. **Defaults de Consent Mode v2** (script inline en el `<head>` de la portada y de las páginas estáticas generadas), en dos capas: primero un default regional para EEE, Reino Unido y Suiza con `analytics_storage`, `ad_storage`, `ad_user_data` y `ad_personalization` en `denied` y `wait_for_update: 500` (ahí manda la CMP certificada de Google, ver «CMP de Google» abajo; una elección propia guardada no debe conceder nada en esas regiones sin cadena TCF); después el default global según la elección guardada `piezaclave-consent-v1` en `localStorage`, con `wait_for_update: 500` solo cuando aún no hay elección. Solo `functionality_storage` y `security_storage` van concedidos en el global.
2. **Snippet de GTM** (asíncrono).
3. `public/analytics.js`: muestra el aviso propio **Aceptar todo / Rechazar / Configurar** solo si no hay elección y la CMP de Google no aplica a la visita (sin doble banner; espera hasta 1,5 s a su API y, si no responde, actúa como antes). «Configurar» despliega dos casillas independientes (medición de uso y publicidad) y «Guardar mi elección» aplica solo las marcadas. La elección se guarda como JSON `{"analytics":bool,"ads":bool}` en la clave `piezaclave-consent-v1` (se siguen aceptando las cadenas heredadas `granted`/`denied`) y se envía con `gtag('consent', 'update', …)`; con la CMP activa esa función no pisa sus señales. El botón «Privacidad y cookies» del pie abre el flujo de revocación de Google (`googlefc.showRevocationMessage`) si la CMP aplica, y si no reabre el aviso propio con las casillas ya marcadas.
4. **AdSense directo deliberado** (`ca-pub-4781312631766864`, async, tras los defaults de Consent Mode y el snippet de GTM): no vive en GTM. Verificado en el contenedor el 2026-12-16: solo existe el tag GA4 `G-D7FJ104R9F` (con `analytics_storage` entre sus comprobaciones integradas), sin tag de AdSense, sin `page_view` duplicado y sin variables de embudo. El script directo es la vía recomendada por Google para verificación del sitio y Auto ads; respeta las señales `ad_storage` de Consent Mode al actualizarse el consentimiento.
5. **Contexto de página**: antes del snippet, cada plantilla publica `{page_type, page_path, …}` en `dataLayer` (`home` con `page_path: '/'`; `part` con `part_id` y `part_type`; `category` con `part_type`; `guide` con `guide_slug`; `guides`; `comparison` con `comparison_slug`). `page_path` es solo la ruta, sin query ni hash, para que los enlaces compartidos de montajes no contaminen los informes. Crea variables de capa de datos para cada clave y úsalas como condiciones de activación o dimensiones en GA4.

`public/analytics.js` también mide las Core Web Vitals de campo (FCP al momento; LCP, CLS e INP en `pagehide`) y la profundidad de scroll (25/50/75/90 %, una vez por umbral). Para que LCP/CLS/INP no se pierdan al cerrar la página, el tag de GA4 debe usar **transporte beacon** (`transport_type: 'beacon'`).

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

- Un único tag de configuración en el trigger de inicialización, con `transport_type: 'beacon'` (necesario para los eventos de Web Vitals emitidos en `pagehide`). Si la medición mejorada de GA4 está activada, desactiva su `page_view` automático para no contar dos veces: el `page_view` ya lo envía la configuración de GTM.
- Los eventos personalizados se mapean a eventos de GA4 con el mismo nombre (activador de evento personalizado → tag de evento de GA4 con el nombre del evento):
  - `consent_choice` (`choice`: `accepted` / `rejected` / `custom`, `consent_analytics`, `consent_ads`) — para `consent_rate`.
  - `consent_banner_shown` (`source: banner`) — denominador del `consent_rate`: solo cuando el aviso llega a mostrarse.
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
  - `build_preset_applied` (`preset_id`: `am4` / `am5` / `sff`).
  - `build_saved`, `build_loaded_saved` (`pieces_count`).
  - `build_exported` (`format`: `txt` / `json` / `link` / `compare_link` / `copy_list` / `copy_markdown`, `pieces_count`).
  - `catalog_no_results` (`part_type`, `has_filters`, `source`).
  - `catalog_search` (`part_type`, `query_length`, `results_count`, `source`: modo de compatibilidad) — deduplicado por tramos de longitud; nunca el texto buscado.
  - `part_to_builder` (`part_id`, `part_type`) — desde la ficha estática hacia el configurador.
  - `gaming_build_applied` (`metric`, `source`: `gpu` / `cpu`, `games_count`).
  - `upgrade_applied` (`changes_count`).
  - `amazon_click` (`part_id`, `part_type`, `link_kind`: `direct` / `search`, `store: 'amazon'`, `origin`, `guide_slug` cuando aplica) — clic en un enlace de Amazon; un solo evento por clic (no emite `store_click`).
  - `store_click` (`store`: `pcbox` / `beep` / `neobyte` / otras tiendas del comparador, `part_id`, `part_type`, `origin`: `part` / `guide` / `builder` / `comparison`, `guide_slug` cuando `origin` es `guide`, `price_total_cents` con el total mostrado en la ficha o el diálogo, envío incluido) — clic en «Ver oferta en <tienda>» desde la ficha estática, el configurador (`builder`) o el comparador/catálogo (`comparison`). `price_total_cents` solo se envía si la página muestra un total observado (no se estima y no se envía si falta el envío); Amazon no publica precio, así que su clic no lleva precio. El enlace conserva `rel="sponsored noopener noreferrer"` y el aviso de afiliación.
- Registra esos parámetros como dimensiones en GA4 cuando quieras explotarlos (Admin → Definiciones personalizadas).

### Clics en enlaces de tienda (verificado 2026-12-18)

- Un solo contenedor GTM y un solo `analytics.js` por página; `initTrackedClicks` registra un único listener delegado y emite exactamente un evento por clic (Amazon → `amazon_click`; PCBox/Beep/Neobyte y demás tiendas del comparador → `store_click`).
- El evento viaja por `dataLayer` como el resto: con `analytics_storage` denegado (o en EEE/UK/CH sin consentimiento en la CMP de Google) GA4 no lo envía; no hay `gtag` directo fuera de Consent Mode.
- Solo salen parámetros de la lista cerrada (`store`, `part_id`, `part_type`, `origin`, `guide_slug`, `price_total_cents`, `link_kind`); nunca correo, nombre ni importes personales. Los enlaces estáticos llevan `data-origin="part"` y el contexto de página (`page_type`, `guide_slug`) completa el origen en guías cuando aplica.
- Verifica en Vista previa: clic en oferta de ficha → un `store_click` con tienda/pieza/origen/total; clic en «Ver en Amazon» → un `amazon_click` con `store: 'amazon'`, sin `store_click`; clic en oferta del resumen → `origin: 'builder'`; en tarjeta del catálogo o diálogo de precios → `origin: 'comparison'`.

### AdSense

- AdSense se carga **directo en el código** (portada y estáticas), deliberadamente fuera de GTM: no crear tag de AdSense en el contenedor, duplicaría la carga.
- Los defaults de Consent Mode van antes del script. Fuera del EEE/Reino Unido/Suiza la elección del aviso propio actualiza `ad_storage`/`ad_user_data`/`ad_personalization` de forma granular, igual que `analytics_storage` para GA4; dentro manda la CMP de Google.
- Verifica en Vista previa que el consentimiento por defecto es `denied` y que al aceptar se emite la actualización concedida.

### CMP de Google (Privacidad y mensajería) y activación

Para servir anuncios personalizados en EEE, Reino Unido y Suiza, Google exige desde el 16-01-2024 (Suiza: 31-07-2024) una CMP certificada integrada con IAB TCF; el banner propio no lo es, así que sin la CMP solo caben anuncios no personalizados o limitados. La de Google es gratuita y se sirve con el código de AdSense ya presente, sin tag nuevo. Reparto exacto:

| Ámbito | Quién manda en EEE/UK/CH | Quién manda fuera |
| --- | --- | --- |
| `ad_storage`, `ad_user_data`, `ad_personalization` | CMP de Google (cadena TCF + Consent Mode) | Banner propio granular |
| `analytics_storage` | CMP de Google, si se activan los dos ajustes de abajo | Banner propio granular |
| Revocación | Botón del pie → `googlefc.showRevocationMessage` (+ enlace automático de AdSense en sitios aprobados) | Botón del pie → aviso propio |

Activación, en este orden y en la misma ventana (fusionar el código mucho antes de publicar el mensaje degrada la medición GA4 en el EEE: los defaults regionales parten denegados y la elección propia guardada solo se reaplica tras la espera de detección):

1. Comprueba que la **política de privacidad** está publicada en `https://piezaclavepc.es/privacidad/` (la genera `scripts/generate-static.mjs` desde el 17-12-2026, enlazada en el pie): el mensaje exige su URL al crearse.
2. En AdSense → **Privacidad y mensajería** → Normativa europea: crea el mensaje para `piezaclavepc.es`, idioma por defecto español, botón **«No dar mi consentimiento» activado** (tres botones: no consentir / consentir / gestionar opciones), URL de la política de privacidad y **Publicar**.
3. En los ajustes de Normativa europea activa **«Activar el modo de consentimiento para fines publicitarios»** y **«Activar el modo de consentimiento para fines analíticos»**: sin el segundo, la CMP no recogería `analytics_storage` y GA4 quedaría denegado en el EEE aunque el usuario consienta.
4. Fusiona este código y despliega. El banner propio se suprime solo donde la CMP confirma que aplica (`gdprApplies`), así que antes de publicar el mensaje el comportamiento es el de siempre, con hasta 1,5 s de espera en la primera visita.
5. Prueba con `?fc=alwaysshow&fctype=gdpr` en ventana privada: sale solo el mensaje de Google, sin banner propio; al consentir, la pestaña Consentimiento de Vista previa muestra los cuatro ámbitos concedidos y se emite `consent_choice` con `source: google_cmp`; al no consentir quedan denegados. Repite en una ficha estática y comprueba que «Privacidad y cookies» reabre el mensaje de Google con tres botones.

### Qué no debe entrar nunca en `dataLayer`

Importes personales («Mi presupuesto»), texto libre de búsqueda, nombres de los montajes guardados y el contenido del montaje. El código ya lo garantiza con una lista cerrada de parámetros en `public/analytics.js` (`sanitizeAnalyticsParams`) y `test/gtm.test.js` lo contrasta; no añadas eventos fuera de esa lista sin revisar ambos.

En consola queda `window.PiezaClaveAnalytics` (congelado) con `trackEvent`, `applyConsentChoice`, `applyConsentPreferences` y `getConsentPreferences` para depurar en Vista previa sin tocar código.

## Comprobación tras publicar un cambio en el contenedor

1. Vista previa de GTM en la portada y en una ficha: defaults `denied`, aviso visible.
2. Rechaza: ningún tag de GA4 dispara y `ad_storage` queda denegado; recarga y el aviso ya no aparece.
3. Acepta desde «Privacidad y cookies»: se emite `consent_choice` y los tags disparan.
4. En consola, `dataLayer` contiene los eventos de la tabla al montar una pieza, guardar/exportar y pulsar «Ver en Amazon».
5. En GA4 (tiempo real) aparece `page_view` una sola vez por carga y los eventos al interactuar.
