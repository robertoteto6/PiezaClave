# Contribuir a PiezaClave

## Antes de cambiar algo

1. Crea o elige una issue y anota responsable, alcance, criterio de aceptación y rama destino. Usa el tablero compartido si el equipo tiene uno. No asignes la misma tarea a dos agentes.
2. Parte de `main` actualizado para web, catálogo y precios. Para el visor experimental parte de `preview/pc-builder-3d`; coordina la entrega de geometrías con Media Studio, sin mezclarla con cambios comerciales.
3. Trabaja en una rama propia y, si compartís un equipo, en un worktree separado. Abre una PR borrador si aún faltan pruebas. Evita pushes directos a `main`.

## Pruebas y revisión

- Consulta [.nvmrc](.nvmrc) y `engines` en [package.json](package.json): Node 22 requiere al menos 22.22.2, Node 24 al menos 24.15.0 y Node 26 cualquier versión desde 26.0.0. Anota las versiones exactas de Node y npm; para reproducir un despliegue usa las mismas que Pages, que toma la línea de `.nvmrc` (hoy Node 22). Cambiar `.nvmrc` cambia el Node del build de producción: hazlo en una PR propia.
- Si cambia el comportamiento, añade o ajusta una prueba. Las reglas viven en `public/real-catalog-core.js` (con `public/real-catalog.js` como fachada que registra los bloques diferidos).
- En un checkout limpio: `npm ci` y `npm run check` (sintaxis, ESLint, Prettier en los módulos nuevos, cobertura del catálogo, fichas y pruebas). Formatea los módulos nuevos con `npm run format`; el código denso anterior a la división de `app.js` aún no pasa por Prettier. El workflow de GitHub Actions está desactivado actualmente; comprueba su estado en la pestaña Actions del repositorio. La evidencia de pruebas debe quedar en la PR.
- Si cambias la interfaz: `npm run test:browser:install` una vez y `npm run test:browser`. Comprueba móvil y escritorio; para cambios del visor valida Safari en un iPhone y monta al menos un equipo con sus GLB reales.
- Si cambias el catálogo: confirma modelo, MPN/GTIN cuando exista, variantes y fuentes; actualiza la cobertura y deja constancia de los descartes importantes. Si cambias ofertas o fotos, revisa los requisitos de autorización, identidad, stock, portes, condición y fecha.
- En la PR deja SHA probado, comandos, resultados y pruebas pendientes. Si el HEAD cambia, vuelve a comprobar lo afectado. Revisión humana antes de fusionar cambios de producción, precios, consentimiento o licencias.

## Versiones

Solo cuando corresponda publicar una versión: `npm version X.Y.0 --no-git-tag-version --ignore-scripts`, después `npm run release:assets`. Comprueba que coincidan paquete, lockfile, versión visible y recursos; actualiza [CHANGELOG.md](CHANGELOG.md) y ejecuta la suite. No es necesario incrementar la versión por cada PR. Consulta [cómo verificar un despliegue](docs/DEPLOY.md).
