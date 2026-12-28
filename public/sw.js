/* global self, Response */
// Solo intervenimos si falla la navegación. El catálogo, los precios y los
// recursos de terceros conservan la política de caché de la web.
self.addEventListener('fetch', event => {
  const {request} = event;
  if (request.mode !== 'navigate' || request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith(fetch(request).catch(offlinePage));
});

function offlinePage() {
  return new Response(
    `<!doctype html>
<html lang="es-ES">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="theme-color" content="#06111d">
  <title>Sin conexión | PiezaClave</title>
  <style>
    body{margin:0;min-height:100vh;display:grid;place-items:center;background:#06111d;color:#fff;font:1rem/1.5 system-ui;text-align:center}
    main{padding:24px;max-width:23rem}
    strong{color:#64dcff} h1{font-size:1.6rem;margin:10px 0} p{margin:0 0 24px;color:#c5d6e5}
    button{font:inherit;font-weight:700;color:#06111d;background:#64dcff;border:0;border-radius:10px;padding:12px 24px;cursor:pointer}
  </style>
</head>
<body>
  <main>
    <strong>PiezaClave</strong>
    <h1>Sin conexión</h1>
    <p>Comprueba tu conexión a internet para cargar el configurador y consultar los precios.</p>
    <button onclick="location.reload()">Reintentar</button>
  </main>
</body>
</html>`,
    {status: 503, headers: {'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store'}}
  );
}
