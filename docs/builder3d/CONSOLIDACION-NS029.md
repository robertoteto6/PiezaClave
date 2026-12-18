# NS029 · Consolidación y preparación de producción 3D

Desde `1be5bfa` / preview `31921b4`. Previews NS027/NS028 intactas,
sin `main`, producción ni gastos. GLB restringidos nunca en preview pública.

## Importador de manifiestos originales ABS-015 / ABS-020

`public/builder3d/studio/manifest-adapter.js` adapta el esquema original
de Codex sin exigir regenerarlo:

- ABS-015 `{schema:1, base, entries[]}` y ABS-020
  `{schema:1, mode:"private-only", base, assets{}}`, con
  `ABS-020-REGISTRO-MECANICO.json` y `ABS-020-LICENCIAS.csv` como
  suplementos (conflicto = rechazo; registro solo, sin LOD, se rechaza).
- Identidad: `sku` = MPN del fabricante, casa exacto contra
  sku/mpn/reference del catálogo central y fabricante coincidente.
  EAN ausente queda `null`, nunca inventado. Las GEN-* sin fuente ni
  cotas oficiales entran como `generico-ilustrativo` sin identidad.
- Estado honesto: entregas reales = `especifico-experimental`
  (labOnly, private-review). Reclamar validado/comercial contradicho
  por anclajes ilustrativos o `physicalFitCertified:false` se rechaza
  entero con motivos.
- Origen PCIe `pcie.finger` en `[0,0,0]` obligatorio en GPU;
  matrices de ejes rígidas ortonormales con determinante +1;
  ejes de inserción/giro unitarios y ortogonales. Anclajes
  `pcie-edge/bracket/power-connector/fan-pivot` conservan
  `status:illustrative`, `constraint:false`, `certified:false`:
  ilustrativos, no certificados, nunca restricción mecánica.
- Validación: dimensiones vs oficiales vs span min/max vs
  `measured`/`errorsMm`, Khronos, LOD0 obligatorio, SHA-256 formato
  y consistencia manifiesto↔rights↔CSV↔master, licencias
  contradictorias, duplicados. Hash contra binario GLB: lo verifica
  el cargador antes de cargar (no hay binarios en el árbol).
- Verificado con archivos reales: ABS-015 28/28 (21 específico-
  experimental + 7 genérico), ABS-020+CSV+registro 3/3.
  Relación catálogo por SKU exacto: ABS-015 15/28, ABS-020 1/3
  (snapshot ABS-021; el resto no casa por MPN exacto y queda sin
  asignar, no por parecido de nombre).

Uso e incorporación automática futura:

```js
import { importOriginalManifests } from './asset-import.js';
const r = importOriginalManifests(transferJson, {
  products,            // catálogo central completo
  licensesCsv,         // opcional, suplemento ABS-020
  mechanicalRegistry,  // opcional, suplemento ABS-020
  previousEntries,     // registro previo: reimportar = no-op
});
```

Futuros lotes de Codex con el mismo esquema entran sin código nuevo;
el diff incremental devuelve added/updated/unchanged/rejected e
incidencias dimensionales para Codex, sin deformar GLB.

## Sustitución automática

`resolveSpecificSubstitution` (pura): específico validado sustituye
a genérico/paramétrico solo con licencia que permite el entorno.
Experimental/labOnly (todas las entregas ABS-015/020 actuales) solo
sustituye en privado/lab, marcado experimental; en preview pública
devuelve el fallback con motivos. LOD automático por calidad/
presupuesto de triángulos (`selectImportedLod`). Nunca degrada una
específica validada.

## Auditoría paramétrica y 89 sin representación

5.469 productos: paramétricos 3.056, genéricos 2.324, sin
representación 89, específicos 0. Hallazgo: 6.310 cotas presentes,
0 fiables por cota (procedencia de catálogo sin fuente por cota);
paramétrico = envolvente de catálogo, no medida certificada.
0 cotas fuera de rango plausible y 0 sospechosos de orientación en
los checks por categoría. Exterior de caja desconocido 613/613;
colisión cooler/RAM desconocida en 351/373 aire y 487/487 AIO.

Los 89 son GPU de chip/referencia (NVIDIA 43, AMD 38, Intel 8),
`browseOnly`, sin cotas/EAN/conector y SKU = nombre de modelo.
Desbloqueo: reclasificar como chip sin modelo propio o cotas solo
con ficha oficial de la tarjeta de referencia, caso a caso.

## Auditoría visual (SwiftShader, 25 capturas)

Nano/Core/Air/Vista/Max × perspectiva/frontal/trasera/interior/
detalle, 0 errores, 0 cables omitidos, 93–119 draw calls.
Defectos: P0 disipador Core atraviesa panel trasero; P1 hueco Max
trasera, cristal Vista casi opaco de frente, extremos de cable
sueltos (EPS, CPU fan, SFX Nano), bucles flotantes Max/Vista,
frontal de rejilla casi negro con ventiladores invisibles, moiré.
SwiftShader exagera moiré/luz; geometría y recorridos son fiables.
No es validación Safari/Huawei físico.

## Pruebas

Tests locales NS029 78/78 (66 previos + 12 adaptador). Checks
globales 571/571 y C6 físico siguen pendientes (sin clon local).

## Siguiente encargo Codex

Cola priorizada top 50 (GPU 24, AIO 5, aire 5, PSU 8, RAM 8) con
dimensiones del catálogo, SKU/EAN y requisitos visuales/mecánicos
en el paquete de evidencias NS029 (`cola-codex-siguiente.json`).
Entregar con el mismo esquema ASSET-TRANSFER; el importador lo
incorpora sin cambios. Anclajes certificados y EAN/MPN exactos
desbloquean validación; licencia web/comercial documentada
desbloquea preview pública y producción.
