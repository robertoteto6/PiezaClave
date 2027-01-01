# PiezaClave 3D Studio — arquitectura (NS014, 16/12/2026)

Base: NS013 `727165b` en `preview/pc-builder-3d`. NS014 trabaja en
rama temporal derivada de la preview (sin `preview/*`, para no
consumir compilaciones de Cloudflare), sin tocar `main`, la portada
de Roberto ni la PR #353. Aislamiento NS012 y derechos NS011 intactos:
ningún activo comercial habilitado, ningún precio inventado.

## Qué cambió

`/builder3d/` deja de ser una página de prueba con desplegables
técnicos y pasa a ser **PiezaClave 3D Studio**, una aplicación
independiente a pantalla completa:

- **Escritorio:** cabecera compacta con identidad PiezaClave y
  acciones (deshacer/rehacer/compartir/guardar/restaurar), espacios
  de trabajo, panel lateral de componentes, visor 3D central grande,
  ficha contextual de la pieza seleccionada (plegable) y barra
  inferior de montaje/presupuesto. Paneles plegables y
  redimensionables por arrastre y teclado.
- **Móvil:** visor protagonista, panel inferior desplegable
  («Componentes y opciones»), objetivos ≥44 px, safe areas,
  `viewport-fit=cover`, sin overflow horizontal y sin conflicto
  scroll/gestos 3D (el escenario conserva `touch-action:none`).
- **Espacios:** Montaje · Estética · Inspección · Presupuesto. Sin
  jerga interna en la interfaz normal; diagnóstico solo con
  `?debug=1`. Indicación permanente de representación ilustrativa.

## Módulos (responsabilidades separadas)

| Archivo | Responsabilidad |
|---|---|
| `public/builder3d/index.html` | Solo monta Studio; sin datos ni lógica |
| `public/builder3d/studio/catalog.js` | Proveedor de catálogo sustituible, categorías, piezas de ejemplo, plantillas |
| `public/builder3d/studio/state.js` | Estado puro: selección, preferencias, undo/redo, enlace compartible, guardado local, holguras |
| `public/builder3d/studio/studio.js` | Interfaz: paneles, espacios, selector visual, ficha, presupuesto |
| `public/builder3d/studio/studio.css` | Layout Studio escritorio/móvil |
| `viewer.js` / `adapter.js` / `models.js` | Motor, compatibilidad y cableado existentes (sin reescribir) |
| `rights.js` / `official.js` | Derechos NS011 y registro comercial PCM-021, separados y vacíos |

El motor gana una opción aditiva `chrome:'minimal'`: Studio pone su
interfaz y el visor aporta solo el escenario 3D (controles internos
ocultos pero vivos). Por defecto el visor sigue completo para la
futura integración de Roberto. API pública **1.2.0** (`api.js`):
`mountStudio(root, {catalog})`, `experimentalCatalog`,
`createCatalogProvider`, `STUDIO_TEMPLATES`, además de todo lo de
1.1.0. Ningún recurso 3D se carga fuera de `/builder3d/`.

## Catálogo sustituible

La interfaz consume `listCategories/listCategory/getPart/search/
tagsFor`. Hoy sirve piezas de ejemplo (mismos ids/datos que el
laboratorio NS013, nombres visibles sin jerga) en 9 categorías:
procesador, gráfica, placa, RAM, almacenamiento, fuente, caja,
refrigeración y ventiladores (perfil visual: el motor elige el
ventilador que encaja en cada emplazamiento, sin forzar marcos).
`price`/`offer` son `null`: el Presupuesto dice «sin datos
comerciales» hasta que el catálogo real traiga ofertas documentadas.
Conectar el catálogo real = otro proveedor con la misma forma.

## Experiencia

- Selección bidireccional lista ↔ modelo 3D, con ficha contextual.
- Selector visual por categoría con búsqueda, filtro por etiqueta,
  sustitución y retirada; cámara conservada al sustituir (el motor
  solo reconstruye las piezas que cambian, `diffModels`).
- Plantillas Compacto/Gaming/Premium/Personalizado; enlaces legacy
  `?preset=compacto|premium|movil|muestra017` siguen resolviendo.
- Guardado local automático + Guardar/Restaurar, deshacer/rehacer
  (botones y Ctrl+Z/Y), enlace compartible `?build=…` con selección
  y preferencias.
- Estética: RGB/efecto, cristal, etiquetas, giro, cableado, calidad.
  Inspección: medidas/holguras, puntos de conexión, paneles,
  cinematográfico, separar piezas y «¿Encaja en la caja?».
  Presupuesto: lista por categoría sin precios inventados.
- Carga con indicador, error con reintento, accesibilidad por
  teclado (tabs con flechas, foco visible, aria-live) y
  `prefers-reduced-motion` heredado del motor.

## Referencias (sin copiar diseño ni recursos)

BuildCores diferencia con 3D + compatibilidad + precios y quick
starts; PCPartPicker con lista por categorías, filtrado compatible
continuo, notas en lenguaje claro y total/precio histórico.
Oportunidad PiezaClave: montaje 3D en español con encaje/holguras
explicados, precios españoles cuando el catálogo real conecte, y
honestidad de representación (ilustrativo vs. oficial con derechos)
como rasgo visible, no letra pequeña.

## Validación

Servidor local independiente (`dev-server.mjs`), Chromium headless
SwiftShader (**emulador, no GPU/iPhone físicos**): capturas antes/
después a 375/390/768/1024/1440/1920 px, flujo de interacción
(espacios, selector, búsqueda, sustitución con cámara conservada,
undo/redo, enlace, guardado, panel móvil) y suite
`node --test test/builder3d-*.test.js` (70 de NS013 + 5 NS014).
Evidencia en `MUSE-STATUS.md` y capturas locales
`~/workspace/piezaclave-3d/ns014-studio/capturas/`.
