# NS024 · Contratos para OpenCode (anclajes, unidades, ejes, metadatos, derechos, validación)

Documento de contrato de entrada para el trabajo de OpenCode en NS024.
**No sobrescribe nada de OpenCode**: no edita sus archivos, ramas ni
entregas. Si un contrato de aquí choca con algo ya entregado por
OpenCode, se escala al coordinador y manda su resolución; este
documento no se aplica por la fuerza sobre trabajo ajeno.

Fuente de cotas: `public/builder3d/mechanical-registry.js`
(`MECHANICAL_REGISTRY_VERSION`) y su exportación exacta
`docs/builder3d/standards_mm.json` (= `blenderStandardsMm()`).
Toda la hornada ABS-016 está **pendiente de verificación primaria**
contra norma/datasheet; la clase de cada entrada dice el tipo de
fuente declarada, no una verificación ya hecha.

## 1. Unidades

- Todo en **milímetros (mm)** en registro, metadatos y anclajes.
  Conteos (pines, slots) y designaciones de rosca (`#6-32`, `M3`,
  `M2x0.4`) van dentro de `value`, nunca como unidad alternativa.
- glTF/GLB trabaja en metros: la conversión es exactamente
  `m = mm / 1000` en la exportación, y los metadatos conservan los
  mm originales. Nada de factores «casi 1» ni reescalados a ojo.
- Blender: escena en mm o escala declarada en metadatos; el empty
  exportado lleva `unit: "mm"` para que nadie adivine.

## 2. Ejes y orientación

Convención de contrato para activos nuevos (no reinterpreta el
visor actual, que lleva el coordinador):

- Origen en el **anclaje principal** del activo, no en una esquina
  arbitraria del bounding box.
- `+X` ancho hacia la derecha mirando la cara principal,
  `+Y` arriba, `+Z` saliendo hacia el observador (mano derecha).
- La dirección de **inserción/asiento** se declara por anclaje
  (`insertionAxisMm`, vector unitario), nunca se deduce del nombre.
- Blender es Z-up y glTF/Three Y-up: la conversión
  Blender `(x, y, z_up)` → glTF `(x, z_up, -y)` se aplica una sola
  vez en la exportación y queda registrada en metadatos
  (`axisTransform`). Prohibido espejar (determinante −1): si un
  activo sale espejado, es un defecto, no una variante.
- Las cotas del registro no asignan ejes por sí solas (p. ej.
  ATX 305×244 es largo×ancho, no X×Y): quien modela declara qué
  eje lleva cada cota en los metadatos del activo.

## 3. Anclajes (anchors / empties)

- Cada anclaje: `id` estable en minúsculas con puntos/guiones,
  `posMm: [x, y, z]`, `insertionAxisMm` si aplica, y `kind` entre
  `hole | slot | io | mount | socket | port_g14` (los `EMPTY_*`
  del registro: `EMPTY_<kind>_<id con puntos como guiones bajos>`).
- El registro da la **cota**, no coordenadas que ABS-016 no aporta
  (p. ej. letras de taladro ATX sin XY primario): las posiciones se
  ponen al modelar y se declaran; nunca se inventan en el registro.
- `keepout` es metadato del anclaje/empty (tipo + cotas), no una
  malla de colisión por defecto. Solo bloquea compatibilidad lo
  que el registro marca `constraint: true`.
- Estimaciones y vacíos (`estimacion`/`pendiente`) llevan siempre
  `constraint: false`: referencia visual, jamás bloqueo ni
  geometría forzada. Un vacío (`value: null`) se modela como
  ausencia honesta, no con un valor plausible.
- Si cambian conectores/anclajes entre variantes, no se escala la
  geometría: variante nueva con anclajes propios (regla ya vigente
  en `asset-schema.js`). Ojo: la fidelidad A/B/C de
  `asset-schema.js` (activo) no es la clase A/B/C mecánica (dato);
  no mezclarlas en metadatos.

## 4. Metadatos mínimos por activo/entrega

- `registryVersion` usada y lista de `entryId` del registro que
  fijan cada cota crítica.
- Clase/clasificación y `validationState` heredados de cada
  entrada; si una cota se aparta del registro, se declara el
  desvío y su motivo, no se maquilla.
- `toleranceMm` solo si está documentada en fuente; si no,
  `null`. El `toleranceBudgetMm ≤ 1` de las entradas críticas es
  presupuesto de asiento/alineación al medir, no tolerancia de
  fabricación: no presentarlo como tal.
- Excepciones aplicables copiadas de la entrada (p. ej. SFX-L no
  oficial, D5 sin top, bracket PCIe pendiente de verificar, paso
  G1/4 de ABS-016 marcado probable error y prohibido como
  constraint; en G1/4 sella el O-ring y no se modela hélice).

## 5. Derechos

- Sin CAD, fotos ni fichas de fabricante como entrada para generar
  modelos sin autorización documentada del titular; la afiliación
  comercial no es licencia de propiedad intelectual, y el material
  de agregadores (p. ej. Icecat) nunca es entrada de generación
  sin autorización específica.
- Cada activo declara `rights`: fabricante si lo hay,
  `commercialDisplay` y/o `labOnly`. Lo `labOnly` no pasa a
  producción ni a preview pública por inercia; las autorizaciones
  concretas (p. ej. Noctua, acotada a sus tres referencias) no se
  extrapolan a catálogo ni a otros fabricantes.
- Los datos del registro son cotas funcionales transcritas de
  ABS-016 con su estado de validación; citar la fuente y la
  versión al reutilizarlos fuera del repo.

## 6. Validación de entrega

1. `validateMechanicalRegistry()` sin errores y
   `standards_mm.json` idéntico a `blenderStandardsMm()`
   (lo exige `test/builder3d-ns024-mechanical.test.js`).
2. Asientos críticos medidos contra su anclaje dentro del
   presupuesto ≤ 1 mm; el resto, declarado, no asumido.
3. Sin `constraint` derivado de estimación/vacío; sin tolerancias
   inventadas; sin coordenadas inventadas para vacíos.
4. Revisión visual antes de dar por bueno (capturas comparables,
   misma cámara): tests verdes no bastan.
5. Nada de esto autoriza despliegue, merge a `main` ni tocar
   `viewer.js`/`api.js`/`index.html`/`studio/*`: eso lo coordina
   el coordinador con autorización expresa de Gabriel.
