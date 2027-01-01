# PiezaClave Media Studio → visor web Three.js: inventario y contrato GLB


> **Estado Fases 2-6 (14/12/2026):** el visor web ya implementa el lado
> receptor de este contrato: parser GLB mínimo (`public/builder3d/glb-parse.js`),
> validación de `extras.piezaclave` (categoría, `units: "mm"`,
> `dimensionsMm`, licencia comercial verificada) y registro híbrido con
> fallback procedural (`public/builder3d/models.js`, vacío hasta tener un
> GLB que cumpla el contrato). No se ha modificado el repositorio de Media
> Studio; su exportador sigue siendo trabajo futuro de Codex/Gabi.
- **Fecha del estudio:** 14/12/2026 (solo lectura; no se modificó el repositorio).
- **Fuente:** `GABIDUCHE/piezaclave-media-studio`, PR #9 «PCM-012 · Astra Cinematic Studio y anuncio con Blender EEVEE», rama `codex/pcm-012-cinematic`, head `d5b722ae0e7865b5965f4b80d09c28f68299890f` (coincide con el `d5b722a` comunicado), base `master` en `375194de`.
- **Estado de la PR:** abierta, en borrador, sin merge, `mergeable_state: clean`, 20 commits, 101 ficheros cambiados (+9107/−2). Ojo: frente a `master` (esqueleto inicial) la PR acumula PCM-001 → PCM-012, no solo PCM-012; el delta propio de PCM-012 parte de `23ad922` (PCM-011).
- **Acceso:** **sí**. Cuenta conectada `GABIDUCHE`; el repositorio es **privado** y la identidad tiene permisos admin/push/pull sobre él. Se verificó con lecturas reales (PR, ficheros, árbol de la rama), no solo con el estado OAuth.
- **Naturaleza de este documento:** las secciones 1–4 son hechos observados en el código; la sección 5 es un **contrato propuesto** (hoy no existe ningún GLB ni pipeline de exportación en el repo).

## 1. Qué modelos existen (y dónde vive la geometría)

Conclusión central: **no hay activos 3D versionados**. Los 101 ficheros de la PR son `.py` (29), `.mjs` (28), `.json` (16), `.md` (14), `.js` (3), `.jpg` (2), `.ps1` (2), `.css` (2), `.txt` (2), `.html` (1), `.ttf` (1). **Cero** `.blend`, `.glb`, `.gltf`, `.fbx`, `.obj`, `.stl` o `.usd` en Git. Toda la geometría es **procedural, generada por código** en tres motores distintos, y los binarios (PNG, MP4, `scene.blend`) quedan en `exports/` local, fuera de Git (en el repo `exports/` solo contiene `.gitkeep`).

### 1.1 Blender (`bpy`) — `engine/cinema/rig.py` + `set.py` (PCM-012)

La fuente más rica y la única con materiales PBR reales (Principled BSDF). Blender 4.5.17 LTS portable, EEVEE Next / Cycles, AgX. Escala declarada en el docstring de `rig.py`: **1 unidad Blender = 1 decímetro (0,1 m)**.

- **GPU paramétrica** `gpu(owner, speed, count)`: número de ventiladores configurable (`clips.json` usa `model: 3` en todos los clips). Con 3 ventiladores: longitud `w = count + 0.16` = 3,16 dm ≈ **316 mm**, alto de carcasa 1,096 dm ≈ **110 mm**, grosor total ≈ 55 mm (z de −0,278 a +0,27 dm). Incluye backplate, PCB, 139 aletas de radiador, 4 heatpipes de cobre (curvas Bézier con bevel), dedos PCIe dorados (segmentos 15 + 69), shroud con placas facetadas alternando aluminio/acero, raíles superior/inferior con tiras LED (acento cian `0.01, 0.57, 1` y ámbar), bracket de E/S con 4 salidas de vídeo, conector de alimentación 2×6 pines y tornillos (cabeza + hexágono).
- **Ventilador** `fan(...)`: rotor de **11 álabes** con barrido y torsión paramétricos (14 estaciones por álabe), aro de 0,501 dm de radio (≈ **100 mm** de diámetro en la GPU), buje con tapa de aluminio, 9 anillos concéntricos decorativos y anillo luminoso opcional. El rotor es un *empty* `Rotor` con keyframes de rotación lineal (frame 1 → 151, `speed × 6.8` rad). En la caja se reutiliza escalado ×1,28 (≈125 mm, marco de ~120 mm) como 3 ventiladores frontales `Intake` con anillo LED.
- **PC completo** `system()` en `set.py`: chasis ≈ 400 × 414 × 228 mm (en ejes de escena), placa base con 5 ranuras PCIe, 4 módulos RAM con disipador y tira LED, bomba AIO con anillo luminoso y 2 tubos de goma, GPU instalada (con `scale.x = -1`, ver §4), panel de cristal ahumado (alpha 0,126, `BLENDED`), cubierta de fuente con rejilla, tornillería y cables. Animación de montaje por keyframes (bomba, GPU y cristal entran en escena). El set incluye además escritorio de nogal, monitor y teclado: **escenografía, no producto**.
- **Plano hero** `product()`: la misma GPU sobre losa de pizarra con 4 luces de área (Octa, Sky strip, Tungsten, White) y cámara con DOF.

Materiales (`palette()` en `rig.py`, Principled BSDF; valores de color tal como se escriben en `bpy`, es decir lineales):

| Material | Base color (lineal) | Metallic | Roughness | Extra |
|---|---|---:|---:|---|
| Gunmetal | 0,09 · 0,105 · 0,122 | 0,82 | 0,33 | |
| Anodized | 0,018 · 0,021 · 0,028 | 0,68 | 0,27 | |
| ABS | 0,025 · 0,027 · 0,035 | 0,17 | 0,32 | álabes, smooth shading |
| Cable (goma) | 0,007 · 0,009 · 0,012 | 0 | 0,47 | |
| Solder mask (PCB) | 0,012 · 0,024 · 0,021 | 0,32 | 0,36 | |
| Brushed aluminium | 0,38 · 0,407 · 0,425 | 0,88 | `finish` (0,32 en clips) | bump procedural (noise + coords de objeto) |
| Nickel | 0,56 · 0,59 · 0,63 | 0,92 | 0,21 | |
| Gold contacts | 0,82 · 0,437 · 0,116 | 0,92 | 0,23 | |
| Copper | 0,55 · 0,186 · 0,073 | 0,92 | 0,25 | |
| Accent / Amber | configurable | 0,32 / 0,20 | 0,19 / 0,25 | emisión 2,1 / 1,8 |
| Walnut, Slate, Display, Smoked glass | — | — | — | solo set; cristal alpha 0,126 |

### 1.2 ModernGL — `engine/unified/studio.py` + `engine/astra/stage.py` (PCM-007/011)

Mallas paramétricas propias con un shader a medida: atributos **posición + color por vértice + flag `finish`** (1 normal, 2 emisivo, 3 metal cepillado). **Sin normales** (se derivan con `dFdx/dFdy`, sombreado plano), **sin UV, sin índices, sin PBR**: la iluminación es un truco de bandas especulares cian/naranja en el fragment shader. Escala arbitraria (ancho de modelo = 2 unidades, X derecha, Y arriba, Z hacia la lente).

Modelos: `gpu` **de 2 ventiladores** (centros en x = ±0,47, 103 aletas, anillos menta/lila) + `rotor` de 11 álabes como malla separada que se dibuja girando; `chip` (CPU con contactos dorados), `ram`, `board` (placa base), `ssd` M.2, `cooler` (radiador), `plug` (conector), `case` (chasis con cubierta de fuente) y composición `tower()` que monta caja+placa+CPU+2×RAM+GPU+3 ventiladores para los planos de «¿cabe?». Es el motor rápido (5,29 s / 150 cuadros frente a 92,42 s de EEVEE a 540×960), pero su geometría es la menos reutilizable para web: habría que reconstruir normales, UV y materiales desde cero.

### 1.3 Three.js — `engine/cinematic/hardware-scene.js` (PCM-001)

Three 0.187 ya es dependencia (`engine/package.json`), con `MeshStandardMaterial`, `RoundedBoxGeometry`, `RoomEnvironment` + PMREM, ACES, sombras PCF e `InstancedMesh`. Pero la escena es un **macro de socket de CPU / placa base** (procesador que desciende sobre el socket, RAM, VRM, trazas y vías instanciadas, textura de tapa de 512×512 generada en canvas con texto «CPU / PROCESSOR»). **No hay GPU, ni caja, ni ventiladores en Three.js.** Sirve como referencia de iluminación/tono para el visor, no como fuente de modelos.

### 1.4 Otros activos

`engine/astra/pc.jpg` y `piezaclave.jpg` (capturas/marca para los vídeos), `engine/unified/Manrope.ttf` con su `OFL.txt`. Nada más con volumen.

## 2. Formatos

| Formato | Estado |
|---|---|
| Blender `.blend` | Solo **generado en local**: `set.py` guarda `scene.blend` (comprimido) junto a los PNG en `exports/PCM-012/<clip>/<huella-14>/`, donde la huella es SHA-256 de `options.json` + `set.py` + `rig.py`. No versionado; reproducible ejecutando el pipeline. |
| GLB / glTF | **No existe**: ni ficheros, ni código de exportación (`export_scene` no aparece), ni Draco/Meshopt/KTX2/Basis en todo el árbol. |
| ModernGL | Mallas en memoria (arrays NumPy `f4`, 7 floats/vértice); no se serializan a ningún formato. |
| Three.js | Geometrías construidas en JS en tiempo de ejecución; sin `GLTFLoader`. |
| Salida audiovisual | PNG por cuadro → MP4 H.264 + AAC (FFmpeg), solo en `exports/` local. |

## 3. Licencias y derechos

- **El repositorio no concede licencia alguna**: no hay `LICENSE` en la raíz y `engine/package.json` declara `"private": true` sin campo `license`. Es un repo privado; el código y los modelos son obra original de su titular («Producción propia, música y geometría originales», «Obra original PCM-001, derechos de sus titulares» en los guiones JSON). Publicar un GLB derivado en la web es decisión del titular, no un derecho de terceros.
- **Geometría 100 % propia**: el informe PCM-012 descarta explícitamente importar activos: Poly Haven / ambientCG (CC0) y Sketchfab «Black Graphics Card» / «Custom Gaming PC» (CC Attribution) quedaron como **candidatos descartados, ninguno importado**; BlenderKit sin aprobar por falta de ficha. No hay HDRI ni texturas externas. Esto simplifica mucho la publicación web: no hay atribuciones CC-BY que arrastrar.
- **Herramientas**: Blender GPL (el render/modelo producido es del autor; revisar con calma si algún día se redistribuyen los scripts `bpy` fuera del repo), ModernGL MIT 5.12, Three.js MIT 0.187, Playwright Apache-2.0, Manrope OFL 1.1 (con texto incluido), Kokoro Apache-2.0 (voz, fuera del visor), FFmpeg LGPL/GPL según build (solo se invoca el ejecutable). Remotion/GSAP/HyperFrames fueron evaluados y **no** se añadieron.
- **No transferible al visor**: capturas de la web con marcas de terceros, voz ElevenLabs (licencia del plan, PCM-010) y arte de marca. El propio informe exige la declaración «Recreación ilustrativa del hardware»: los modelos son **genéricos, no réplicas de un producto comercial** (sin logos ni diseño industrial de fabricante). Esa etiqueta debe viajar con el GLB (ver metadatos de fidelidad, §5.7).

## 4. Fricciones conocidas para exportar a GLB

1. **La clase `Batch` fusiona por (material, bevel)**: cada objeto resultante se llama como su material («Gunmetal», «ABS»…) y mezcla piezas sin relación semántica (aletas + raíles + tornillos en la misma malla). Para web hace falta reagrupar por pieza (shroud, backplate, rotor…) o aceptar mallas por material sin nodos manipulables.
2. **Sin UVs**: el bump de aluminio/nogal usa coordenadas de objeto y ruido procedural; no sobrevive a glTF. Hay que generar UV (o bake) o sustituir por normal/roughness tileable.
3. **Modificadores sin aplicar**: Bevel (3 segmentos, `harden_normals`) + Weighted Normal en casi todo. El exportador debe aplicarlos; el conteo de triángulos real será mayor que el de la malla base.
4. **Curvas** (heatpipes, tubos AIO, cables): convertir a malla antes de exportar.
5. **Escala negativa**: la GPU dentro del PC lleva `scale.x = -1` (espejo); exportado tal cual invierte winding/normales. Hay que hornear la transformación y corregir caras.
6. **Animación pensada para vídeo**: keyframes de cámara, luces, montaje y rotor a 30 fps con frames 1–151; para web interesa solo el giro del rotor (mejor procedural en el visor) y, si acaso, una animación de montaje limpia.
7. **Densidad desigual**: los aros usan 96 segmentos siempre (también los 9 anillos decorativos del buje: ~6.900 triángulos solo ahí). Estimación de la GPU de 3 ventiladores: ~44.000 triángulos antes de bevels (≈9.400 por ventilador). Viable para web tras simplificar anillos y aletas, pero no «gratis».
8. **Cristal** con alpha blend y alpha 0,126: en Three.js exigirá orden de transparencia y probablemente un material físico dedicado; no mezclarlo con la malla opaca.

## 5. Contrato de integración GLB para el visor Three.js (propuesto)

### 5.1 Entregable y nomenclatura

- Un **GLB autocontenido** por activo (sin referencias externas: texturas y buffers embebidos), glTF 2.0.
- Nombre de fichero: `<categoria>_<slug>__<variante>__v<mayor>.<menor>.glb`, todo en minúsculas ASCII, p. ej. `gpu_generica-3fan__negro-cian__v1.0.glb`, `case_atx-generica__cristal__v1.0.glb`, `fan_120mm__argb__v1.0.glb`. La versión sube cuando cambia geometría, pivote o dimensiones; un cambio solo de material sube la menor.
- Nodos, mallas, materiales y animaciones: regex `^[a-z][a-z0-9_]*$`, sin espacios ni acentos, nombres **estables entre versiones** (el visor los busca por nombre). Prefijos por rol:
  - raíz: `root_<categoria>` (único hijo de la escena);
  - piezas: `gpu_shroud`, `gpu_backplate`, `gpu_bracket`, `gpu_pcie_fingers`, `gpu_power_connector`, `case_glass`, `case_front`, `case_psu_shroud`, `mobo`, `ram_01…`, `aio_pump`, `aio_tubes`;
  - rotores: `fan_rotor_01`, `fan_rotor_02`, … (nodo vacío o malla cuyo pivote es el eje; ver §5.2);
  - materiales: `mat_gunmetal`, `mat_anodized`, `mat_abs`, `mat_pcb`, `mat_brushed_alu`, `mat_nickel`, `mat_gold`, `mat_copper`, `mat_rubber`, `mat_accent`, `mat_glass`;
  - animaciones (si se entregan): `anim_fan_spin`, `anim_assembly`. El giro de ventiladores lo hará el visor por código rotando `fan_rotor_*`; la animación horneada es opcional y no debe ser la única vía.
- Cada nodo manipulable lleva `extras.piezaclave_id` (string estable, p. ej. `"gpu.fan.01"`) para que renombrar la etiqueta visible no rompa el visor.

### 5.2 Escala, ejes, origen y pivotes

- **Unidades: metros** (estándar glTF). Conversión desde Blender PCM-012: 1 unidad = 0,1 m; la GPU de 3 ventiladores debe medir 0,316 m de largo. Tolerancia de caja envolvente: ±1 mm frente a las dimensiones declaradas en metadatos.
- **Ejes glTF: Y arriba, sistema dextrógiro, frente del producto hacia +Z.** El exportador de Blender ya convierte Z-up → Y-up; verificar que no queda rotación residual en `root_*`.
- Orígenes por categoría:
  - **GPU**: origen en el centro de la caja envolvente; largo en X con el bracket en `x = −L/2`, dedos PCIe hacia `y = −H/2`, cara del shroud/ventiladores hacia `z = +T/2`. Así el visor puede acotar longitud/grosor y simular holgura en caja sin conocer el modelo.
  - **Caja/PC**: origen en el centro de la base (suelo `y = 0`), frente en `z = +D/2`, panel de cristal en el lado `+X` (visible desde la cámara por defecto en (+X, +Y, +Z)); si el modelo real lo lleva en −X, se espeja en origen y se documenta, nunca con escala negativa.
  - **Ventilador suelto**: origen en el centro del marco, eje de giro = Z, cara de entrada de aire hacia +Z.
  - **Componentes** (RAM, SSD, CPU, placa): origen en el centro de la caja envolvente, conector/borde de inserción hacia −Y.
- **Pivotes**: cada `fan_rotor_*` rota sobre su propio eje sin traslación parásita; paneles y cristal son nodos separados para poder ocultarlos/explotar la vista; ningún nodo con escala distinta de 1 en el GLB final (transformaciones horneadas), prohibidas escalas negativas y cizallas.
- Sin cámaras ni luces dentro del GLB: la iluminación es del visor (RoomEnvironment/PMREM + ACES, como en `hardware-scene.js`).

### 5.3 Materiales PBR

- Solo **metallic-roughness core** de glTF como base garantizada: `baseColorFactor`/`baseColorTexture` (sRGB), `metallicFactor`, `roughnessFactor`, `emissiveFactor`/`emissiveTexture` para tiras LED (intensidad vía `KHR_materials_emissive_strength` si hace falta >1; el visor debe funcionar sin ella), `alphaMode` y `doubleSided` explícitos.
- La paleta de `rig.py` (§1.1) es la referencia de partida; los valores escritos en `bpy` son lineales y el exportador los traslada a factores lineales de glTF sin reinterpretarlos como sRGB.
- `doubleSided: true` solo en álabes de ventilador y cristal; el resto, una cara (rendimiento y sombras correctas).
- Cristal: material separado `mat_glass`, `alphaMode: BLEND`, alpha ≈ 0,12–0,2, roughness ≤ 0,2, `depthWrite` desactivado en el visor. `KHR_materials_transmission` solo como mejora opcional con fallback a blend.
- Extensiones opcionales admitidas si el visor las soporta con degradación elegante: `KHR_materials_specular`, `KHR_materials_ior`, `KHR_materials_clearcoat` (lacados). Prohibidas: extensiones propietarias y shaders a medida.
- Máximo **16 materiales** por GPU/componente y **24** por PC completo; compartir material entre piezas siempre que el acabado coincida (nada de un material por tornillo).

### 5.4 Texturas y KTX2

- Preferencia: **sin texturas** (factores PBR) para la gama genérica actual; el cepillado se resuelve con roughness/normal tileable solo si el primer plano lo exige.
- Si hay texturas: UV0 obligatoria (sin UDIM, sin solapes salvo piezas espejadas), atlas por activo, y entrega en **KTX2** (`KHR_texture_basisu`): ETC1S para baseColor/emissive, UASTC para normal y ORM. Empaquetado ORM estándar glTF: R = oclusión, G = roughness, B = metallic. BaseColor/emissive en sRGB; normal/ORM en lineal. Mipmaps generados, `wrapS/T` declarados (repeat solo en tileables).
- Tamaños máximos: 1024×1024 por atlas en GPU/componente, 2048×2048 en PC completo; ninguna textura suelta de 512 para un detalle menor. El visor cargará `KTX2Loader` con el transcodificador servido desde el propio dominio (sin CDN de terceros) y debe seguir funcionando si el navegador no soporta el formato destino (fallback a PNG/JPEG embebido solo en una variante `__compat` si se demuestra necesario).

### 5.5 Compresión de geometría: Meshopt primero, Draco como alternativa

- **Opción por defecto: Meshopt** (`EXT_meshopt_compression` + `KHR_mesh_quantization`, p. ej. vía `gltfpack -cc`), porque decodifica rápido en JS/WASM pequeño, comprime también animación y morphs, y no exige el decodificador pesado de Draco. El visor registra `MeshoptDecoder` en el `GLTFLoader`.
- **Draco** (`KHR_draco_mesh_compression`) solo si un activo concreto baja de forma sustancial frente a Meshopt y se acepta servir `DRACOLoader` + WASM desde el dominio. **Nunca ambos** en el mismo fichero.
- Cuantización con error posicional ≤ 0,1 mm en piezas de producto (la cota de holgura no debe mentir); normales cuantizadas a 8 bits como mínimo.
- Índices y atributos sin comprimir de reserva no se duplican: el GLB comprimido es el único entregable; la fuente editable (`.blend` o generador) queda en el repo de Media Studio.

### 5.6 Presupuesto de polígonos, draw calls y peso

Objetivos para móvil de gama media a 60 fps en el visor (un activo principal en pantalla):

| Activo | Triángulos (objetivo / techo) | Draw calls | Peso GLB comprimido |
|---|---:|---:|---:|
| GPU (2–3 ventiladores) | 60–80 k / 120 k | ≤ 40 | ≤ 3 MB |
| PC completo montado | 120–180 k / 250 k | ≤ 80 | ≤ 6 MB |
| Ventilador suelto | ≤ 10 k / 15 k | ≤ 8 | ≤ 0,8 MB |
| Componente (RAM, SSD, CPU…) | ≤ 20 k / 30 k | ≤ 16 | ≤ 1,5 MB |

- La GPU Blender actual (~44 k triángulos antes de bevels, §4) encaja si se simplifican los anillos de 96 segmentos del buje/aro (32–48 bastan) y se instancian o fusionan aletas y tornillos repetidos (`EXT_mesh_gpu_instancing` o malla compartida entre nodos; el visor de Three lo soporta vía `InstancedMesh` al cargar).
- LOD: entregar `lod0` (hero) y `lod1` (≈40 % de triángulos, mismos nombres/pivotes) en ficheros separados con sufijo `__lod1`; el visor elige por `devicePixelRatio`/distancia. Sin LOD dentro del mismo GLB (glTF no lo estandariza).
- Memoria de texturas descomprimida ≤ 32 MB por activo en pantalla.

### 5.7 Metadatos de fidelidad y procedencia

En `asset.extras.piezaclave` del GLB (y espejo en un JSON junto al fichero para indexar sin parsear el binario):

```json
{
  "schema": 1,
  "id": "gpu_generica-3fan__negro-cian",
  "version": "1.0",
  "category": "gpu",
  "fidelity": "generic-illustrative",
  "disclaimer_es": "Recreación ilustrativa del hardware. No es el modelo CAD del fabricante; verifica medidas en la ficha oficial.",
  "dimensions_mm": { "length": 316, "height": 110, "thickness": 55 },
  "dimension_tolerance_mm": 1,
  "fans": { "count": 3, "diameter_mm": 100, "rotor_nodes": ["fan_rotor_01", "fan_rotor_02", "fan_rotor_03"] },
  "slots_occupied": 2.7,
  "connectors": [{ "type": "pcie-16x", "position_m": [0.0, -0.055, 0.0] }],
  "source": {
    "repo": "GABIDUCHE/piezaclave-media-studio",
    "commit": "d5b722ae0e7865b5965f4b80d09c28f68299890f",
    "generator": "engine/cinema/rig.py gpu(count=3)",
    "tool": "Blender 4.5.17 LTS"
  },
  "license": "Obra original de PiezaClave; geometría propia sin activos de terceros",
  "verified_on": "2026-12-14"
}
```

- Niveles de `fidelity`: `generic-illustrative` (actual: proporciones plausibles, sin producto concreto), `dimensional` (caja envolvente y conectores medidos de ficha oficial, detalle genérico) y `product-accurate` (réplica verificada contra el producto; exige revisión de diseño industrial/marca antes de publicar). El visor muestra el disclaimer siempre que `fidelity != product-accurate`, y nunca presenta cotas de un modelo genérico como medidas de un producto a la venta.
- Si algún día entra un activo de terceros, `license` pasa a ser objeto con titular, licencia y URL, y la atribución se muestra en el visor (los CC-BY descartados en PCM-012 serían el caso típico).

### 5.8 Pipeline de exportación y validación (puertas de aceptación)

1. Generar la escena con el pipeline actual (`batch.py`/`set.py`) o un script de exportación hermano que reutilice `rig.py`, seleccionando solo nodos de producto (fuera set, cámaras y luces).
2. Reagrupar por pieza semántica (resolver §4.1), aplicar bevel/weighted-normal, convertir curvas a malla, hornear espejos (§4.5), generar UV0 si hay textura, renombrar según §5.1 y escalar dm → m.
3. Exportar GLB (Y-up) → optimizar con `gltfpack` (Meshopt + cuantización) → texturas a KTX2 si las hay.
4. Validación automática antes de publicar: validador glTF sin errores; caja envolvente dentro de tolerancia; nombres/pivotes presentes (`fan_rotor_*` gira sin bamboleo); presupuestos de §5.6; sin referencias externas; carga real en el visor Three.js (GLTFLoader + MeshoptDecoder + KTX2Loader) con captura de regresión visual frente al render EEVEE de referencia.
5. El visor degrada con gracia: si WebGL2 o el decodificador fallan, muestra póster PNG (render EEVEE) y las cotas en texto; nunca una pantalla en blanco.

## 6. Decisiones abiertas para el titular

- ¿Se publica el GLB genérico tal cual (fidelidad ilustrativa) o se invierte en modelos `dimensional` por producto con medidas de ficha oficial? El contrato soporta ambos; cambia el coste de producción, no el visor.
- ¿El `.blend` generado y el script de exportación se versionan en Media Studio (hoy `exports/` queda fuera de Git) para que el GLB sea reproducible desde el repo?
- Confirmar si la GPU del visor será la de 3 ventiladores de Blender (316 mm) o también la de 2 de ModernGL; la segunda exigiría portarla a Blender o reconstruirla, porque su malla no tiene normales/UV/materiales aprovechables.
