# NS026 fase 4 · Contrato GPU para OpenCode (ABS-015)

Contrato de entrada para las GPU que produzca OpenCode. **No toca su
trabajo**: si algo choca con una entrega suya, se escala al
coordinador. Extiende `NS024-contratos-opencode.md` (unidades, ejes,
anclajes, derechos) y `asset-schema.js` (fidelidad A/B/C); aquí solo
lo específico de tarjeta gráfica. Cotas: registro mecánico
`mechanical-registry.js` / `standards_mm.json` (provisional ABS-016,
verificación primaria pendiente).

## 1. Escala y orientación (regla dura)

- GLB en metros (`m = mm / 1000`), metadatos en mm. **El visor no
  escala el GLB de forma no uniforme** (test NS026: ningún
  `scale.set`/`scale.x|y|z` sobre nodos GLB en `viewer.js`/
  `models.js`; los únicos `scale` permitidos son primitivas
  procedurales documentadas). Si la tarjeta no cabe, es otra
  variante, no un estiramiento.
- Origen en el ancla PCIe (ver §3), `+X` a lo largo de la tarjeta
  hacia el frontal de la caja, `+Y` arriba, `+Z` hacia el lateral
  con cristal (mano derecha). Conversión Blender Z-up → glTF Y-up
  una sola vez en exportación, declarada en metadatos
  (`axisTransform`), sin espejar (determinante +1).
- La cara del bracket queda en el plano del ancla; el backplate mira
  a `+Y`. Si un modelo llega girado, se corrige en origen, no con
  rotaciones mágicas en el visor sin documentar.

## 2. Dimensiones y grosor en slots

- `dimensionsMm: {x: largo, y: alto, z: grosor}` = envolvente real
  completa: bracket, backplate, salientes del disipador y conector
  de alimentación en su posición. Sin envolvente «sin bracket».
- Paso de slot PCIe del registro: `pcie.slot-pitch` = 20,32 mm.
  `slotsOccupied = ceil(grosorMm / 20.32)` declarado en metadatos
  (p. ej. 50,6 mm → 3 slots; 62 mm → 4). El grosor manda sobre el
  marketing («2,5 slots» se declara como grosor en mm + slots
  ocupados, no al revés).
- `pcie.card.full` (312 × 111,15) es envolvente de referencia con
  `constraint: false`: las GPU reales la exceden; nunca límite de
  compatibilidad. `pcie.bracket` y `pcie.contact-reference` están
  pendientes: no fijar bracket ni recortes con esos valores aún.

## 3. Anclas PCIe y de montaje

Anclas mínimas (`id`, `posMm[3]` desde el origen, `kind`):

- `pcie.finger` (`slot`): centro del peine PCIe, eje de inserción
  `-Y` declarado (`insertionAxisMm: [0,-1,0]`).
- `pcie.bracket` (`mount`): cara interior del bracket, con keepout
  del tornillo de fijación si consta.
- `power.<n>` (`socket`): cada conector de alimentación (16-pin,
  8-pin…), con su eje de inserción y keepout de cable (radio mínimo
  de curva del cable, no solo el conector): el cableado del visor
  asienta terminales sobre estas anclas.
- `fan.<n>` (`mount`): centro y eje de cada ventilador animable.
- `support.point` (`mount`, opcional): punto de apoyo de soporte
  anti-sag si el modelo lo declara.

Si cambian conectores/anclas entre variantes: variante nueva con
anclas propias, nunca escalar la geometría (asset-schema).

## 4. Ventiladores animables

- Cada ventilador: nodo separado `fan.<n>` con pivote en su eje de
  giro, aspas como un solo nodo giratorio y marco estático aparte.
  El visor gira el nodo; si las aspas vienen fusionadas con la
  carcasa, no es animable y se declara `fansAnimatable: false`.
- Sentido de giro y diámetro en metadatos (`fanDiameterMm`,
  `spinAxisMm` unitario). Sin ventiladores «de adorno» que no
  coincidan con los huecos de la carcasa.

## 5. Materiales

- PBR metálico/rugosidad (metalness/roughness), sin texturas con
  marcas/logotipos de fabricante sin autorización documentada.
- Carcasa, backplate, bracket, aspas y PCB como materiales
  distinguibles por nombre (`gpu.shroud`, `gpu.backplate`,
  `gpu.bracket`, `gpu.fan`, `gpu.pcb`) para variantes de color sin
  duplicar geometría.
- RGB, si lo hay: material emisivo separado y apagable
  (`gpu.rgb`), nunca horneado en la textura base.

## 6. LOD

- `lod.lod0` y `lod.lod1` por activo (asset-schema), misma
  envolvente, mismas anclas y mismos pivotes de ventilador en ambos:
  cambiar de LOD no mueve la tarjeta ni sus conectores.
- LOD1 simplifica detalle interno (aletas, tornillería), nunca la
  silueta ni el grosor. Presupuesto orientativo NS023: LOD1 ≈
  −60 % triángulos frente a LOD0, declarado en el manifiesto.

## 7. Manifiesto y licencias

Cada entrega GPU trae manifiesto con: `sku`/`geometryId`/`family`,
`fidelity` A/B/C, `dimensionsMm`, `slotsOccupied`, anclas (§3),
`connectorSignature` (p. ej. `16-pin`, `2x8-pin`), LOD con rutas y
SHA-256 por archivo, `registryVersion` y `entryId` usados, y
`rights` (`manufacturer`, `commercialDisplay`, `labOnly`).

- Sin CAD/fotos/fichas de fabricante como entrada sin autorización
  documentada del titular; afiliación ≠ licencia; material de
  agregadores (Icecat) nunca entrada de generación sin autorización
  específica. Lo `labOnly` no pasa a preview pública ni producción
  por inercia; autorizaciones acotadas (Noctua) no se extrapolan.
- Modelo ilustrativo se etiqueta como tal; «oficial» solo con
  fidelidad A y derechos que lo cubran.

## 8. Validación de entrega

1. `validateAssetIdentity()` sin errores + anclas de §3 presentes.
2. Envolvente medida del GLB = `dimensionsMm` (±1 mm, presupuesto de
   asiento del registro); slots coherentes con el grosor.
3. Asiento PCIe y terminales de alimentación ≤ 1 mm contra ancla en
   el banco visual; ventiladores giran sin rozar carcasa.
4. Revisión visual con capturas comparables (misma cámara/build):
   tests verdes no bastan.
5. Nada de esto autoriza despliegue, merge a `main` ni tocar el
   visor: lo coordina el coordinador con autorización de Gabriel.
