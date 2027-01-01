# Contribuir a PiezaClave

## Antes de cambiar algo

El proyecto tiene dos frentes con responsables distintos: la web, el catálogo y los precios (`main`), y el visor 3D experimental (`preview/pc-builder-3d`), que lleva otro compañero.

1. Para la web, el catálogo y los precios, parte de `main` actualizado y anota en la PR el alcance y el criterio de aceptación. Una issue es opcional; úsala cuando la tarea vaya a durar varios días o la vaya a retomar otra persona o un agente. No encargues la misma tarea a dos agentes a la vez.
2. Para el visor 3D, parte de `preview/pc-builder-3d` y coordina con el responsable del 3D cualquier cambio que toque sus geometrías o esa rama. No mezcles cambios del visor con cambios comerciales (precios, afiliación, catálogo) en la misma PR.
3. Trabaja en una rama propia (y en un worktree separado si trabajáis a la vez en la misma máquina). Abre una PR borrador si aún faltan pruebas. Evita pushes directos a `main`.

## Pruebas y revisión

- Consulta [.nvmrc](.nvmrc) y `engines` en [package.json](package.json): Node 22 requiere al menos 22.22.2, Node 24 al menos 24.15.0 y Node 26 cualquier versión desde 26.0.0. Anota las versiones exactas de Node y npm; para reproducir un despliegue usa las mismas que Pages, que toma la línea de `.nvmrc` (hoy Node 22). Cambiar `.nvmrc` cambia el Node del build de producción: hazlo en una PR propia.
- Si cambia el comportamiento, añade o ajusta una prueba. Las reglas viven en `public/real-catalog-core.js` (con `public/real-catalog.js` como fachada que registra los bloques diferidos).
- En un checkout limpio: `npm ci` y `npm run check` (sintaxis, ESLint, Prettier en los módulos nuevos, cobertura del catálogo, fichas y pruebas). Formatea los módulos nuevos con `npm run format`; el código denso anterior a la división de `app.js` aún no pasa por Prettier. El workflow de GitHub Actions está desactivado actualmente; comprueba su estado en la pestaña Actions del repositorio. La evidencia de pruebas debe quedar en la PR.
- Antes de una PR importante: `npm run test:browser:install` una vez y `npm run test:pr`, que pasa de una sola vez lo de `check`, la cobertura y el navegador (genera antes las fichas y deja el sitemap como estaba). Usa todos los núcleos; si el equipo va justo, `npm run test:pr -- --workers=50%`. Una prueba de navegador que falla se repite una vez: si pasa sale como `flaky` (revísala), y en `test-results/` queda la traza del reintento. Para depurar una concreta, `npm run test:browser -- -g 'nombre' --retries=0 --trace on`.
- En `e2e/`, una prueba que fija su propio ancho antes de cargar la página lleva `anchoPropio`, para que `movil-estrecho` no repita lo que ya hace `movil`.
- Si cambias la interfaz: `npm run test:browser:install` una vez y `npm run test:browser`. Comprueba móvil y escritorio; para cambios del visor valida Safari en un iPhone y monta al menos un equipo con sus GLB reales.
- Si cambias el catálogo: confirma modelo, MPN/GTIN cuando exista, variantes y fuentes; actualiza la cobertura y deja constancia de los descartes importantes. Si añades fotos de catálogo, ejecuta después `node scripts/measure-photos.mjs`, que mide las nuevas para encuadrarlas. Si cambias ofertas o fotos, revisa los requisitos de autorización, identidad, stock, portes, condición y fecha.
- En la PR deja SHA probado, comandos, resultados y pruebas pendientes. Si el HEAD cambia, vuelve a comprobar lo afectado. Revisión humana antes de fusionar cambios de producción, precios, consentimiento o licencias.

## Versiones

Solo cuando corresponda publicar una versión: `npm version X.Y.0 --no-git-tag-version --ignore-scripts`, después `npm run release:assets`. Comprueba que coincidan paquete, lockfile, versión visible y recursos; actualiza [CHANGELOG.md](CHANGELOG.md) y ejecuta la suite. No es necesario incrementar la versión por cada PR. Consulta [cómo verificar un despliegue](docs/DEPLOY.md).
