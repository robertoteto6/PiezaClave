# Despliegues y operación

Fusionar, desplegar y verificar son estados distintos. Registra el SHA completo, la versión, el entorno, el resultado y el enlace del despliegue en la PR.

| Entorno | Fuente | Comprobación |
| --- | --- | --- |
| Local | Checkout del SHA que se va a probar | `npm ci`, `npm run check` y las pruebas específicas. `npm run build` genera el HTML portátil, no el sitio de Pages. |
| Preview seleccionada | Rama de revisión habilitada en Pages, como `preview/pc-builder-3d` | Confirmar en Pages el SHA desplegado, revisar URL y comportamiento; no usar secretos de producción. |
| Producción | `main` | Confirmar el SHA y despliegue correcto en Cloudflare, cargar la web y probar el flujo afectado. |

El build de Pages documentado es `node scripts/pages-build.mjs`, con salida en `public/`. Confirma la configuración activa antes de cambiarla. Si se usa integración Git, revisa qué ramas generan previews; no habilites una preview para cada PR por defecto. GitHub Actions no es un mecanismo de despliegue.

## Precios

El único refresco automático que mantiene el repositorio es el [Worker de Cloudflare](../cloudflare/price-refresh-worker/README.md): cada 12 horas inicia un build de Pages mediante un deploy hook, si está configurado. El build puede conservar el lote versionado si el sync no se aplica. Verifica los logs y que la fecha del dato en origen, caducidad y stock sean los esperados; no confundas un build correcto con precios recién verificados. Los feeds privados, credenciales y URL de deploy hook van solo en el entorno autorizado, nunca en Git ni en el frontend.

El programador anterior de macOS se retiró del repo: un LaunchAgent instalado no desaparece por actualizar la rama. Antes de desactivarlo, comprueba que Cloudflare completa un ciclo de refresco. En el Mac que lo tenga instalado, comprueba el estado:

```sh
launchctl print "gui/$(id -u)/es.piezaclavepc.prices"
```

Si sigue cargado, descárgalo con `launchctl bootout "gui/$(id -u)/es.piezaclavepc.prices"` y retira únicamente `~/Library/LaunchAgents/es.piezaclavepc.prices.plist` para que no vuelva a cargarse al iniciar sesión. Conserva los logs si los necesitas para diagnóstico. No elimines credenciales por este cambio.

## Volver atrás

Identifica el último despliegue verificado y los precios que contenía. Para un incidente de producción, un responsable autorizado elige el rollback de Pages al despliegue anterior si está disponible, verifica la web y registra el resultado. Si se revierte código, usa una PR de reversión; no reescribas `main`. Si el problema es el feed, no reactives datos caducados y confirma cómo quedó el refresco antes de cerrar.
