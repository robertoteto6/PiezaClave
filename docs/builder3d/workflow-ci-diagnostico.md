# Diagnóstico workflow «Verificar PiezaClave»

Fecha: 14/12/2026. Síntoma: falla en ~3 s en cada push a `preview/pc-builder-3d`.

## Comprobado

- `.github/workflows/check.yml` es sintácticamente válido: `actions/checkout@v6`,
  `actions/setup-node@v7`, Node 24, `cache: npm`, `npm ci`, `npm run check`,
  instalación de Chromium y `npm run test:browser`. Ambas actions existen.
- `package.json` y `package-lock.json` están en la raíz; la caché npm tiene lockfile.
- En local (Node 24.22.1) `npm run check` pasa completo en ~23 s. Un fallo en 3 s
  no puede ser de los tests: el job no llega a ejecutarlos.
- La integración de Muse no puede leer check-runs ni escribir en
  `.github/workflows/` (403 Resource not accessible by integration): falta el
  permiso Workflows en la instalación de la GitHub App.

## Causa raíz probable (externa al repo)

Límite de minutos de GitHub Actions agotado o límite de gasto en 0 en la cuenta
propietaria del repo privado (robertoteto6), o Actions restringido en
Settings → Actions → General. El job se rechaza al arrancar, de ahí los ~3 s.

## Qué debe revisar el propietario

1. GitHub → Settings de la cuenta robertoteto6 → Billing and plans →
   Actions: minutos incluidos usados y spending limit.
2. Repo → Settings → Actions → General: que Actions esté permitido y sin
   restricciones de runners.
3. Opcional: dar permiso Workflows a la GitHub App de Muse para poder
   mantener el workflow desde aquí.

## Arreglo recomendado en el repo (requiere permiso Workflows)

Cambiar el disparador a manual para no quemar minutos ni generar correos de
fallo en cada push de preview, conservando los mismos pasos:

```yaml
on:
  workflow_dispatch:
```

Y añadir `timeout-minutes: 20` y `concurrency` con cancelación. La preview de
Cloudflare no depende de este workflow y sigue desplegando.
