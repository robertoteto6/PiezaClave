# PCM-014 · Encargo LOD1 para Codex (placa, caja, ventiladores, RAM, AIO, radiadores, torre, fuente y SSD)

Encargo de generación de activos para Codex / PiezaClave Media Studio, a partir de la biblioteca PCM-013 integrada en Night Shift 003 (`docs/builder3d/NIGHT-SHIFT-003.md`). Todas las cifras de coste actual salen del `manifest.json` final de PCM-013 (`GABIDUCHE/piezaclave-media-studio`, `codex/pcm-013-shared-assets` @ `b3c4c579917f8b1e40ff1865e7065aebfe25458f`, 19 GLB, 16.411.340 bytes) y coinciden con `GLB_ASSETS` en `public/builder3d/models.js`. Sin cifras inventadas: los objetivos de reducción son techos de aceptación, no resultados.

## Por qué

- Night Shift 003 dejó LOD1 **solo para GPU**. El visor ya degrada por calidad (`lodForQuality`: media/baja, móvil/pocos núcleos o distancia > 1,35 m en auto = LOD1), pero placa, caja, ventiladores, RAM, AIO, radiadores, torre, fuente y SSD se dibujan siempre a geometría completa.
- Montaje Blender completo medido en Night Shift 003: 397.486 triángulos con pasada de sombras y 424 draw calls (SwiftShader, no GPU real); en calidad baja sin sombras, 195.148 triángulos y 204 draw calls. La GPU ya iba en LOD1 en esa medición: el resto del coste es lo que este encargo ataca.
- Precedente GPU de PCM-013, mismo patrón que se pide aquí (mismos anclajes y mismas primitivas/draw calls):

| GPU | Triángulos | Bytes | Primitivas |
|---|---:|---:|---:|
| `gpu_2fan-249__grafito` v1.1 → LOD1 | 33.996 → 13.080 (−61,5 %) | 1.724.896 → 690.844 (−59,9 %) | 24 → 24 |
| `gpu_3fan-316__grafito` v1.0 → LOD1 | 45.552 → 16.272 (−64,3 %) | 2.297.656 → 849.368 (−63,0 %) | 27 → 27 |
| `gpu_3fan-330__blanco` v1.0 → LOD1 | 45.888 → 16.444 (−64,2 %) | 2.292.292 → 853.344 (−62,8 %) | 27 → 27 |

Es decir, reducciones del 61–64 % en triángulos y del 60–63 % en bytes sin tocar anclajes ni primitivas. Los techos de abajo piden algo parecido o algo menos (45–60 % según pieza).

## Orden de impacto y coste actual

Ordenado por impacto en escena, no por coste unitario: cuentan las instancias por montaje (ventiladores y RAM se clonan; los bytes se descargan una vez por activo, pero los triángulos se dibujan por instancia y con pasada de sombras), la presencia en todo montaje completo y las primitivas (draw calls). Torre y AIO son alternativas entre sí; radiador 240 y 360 también.

| # | Activo LOD1 pedido | Triángulos | Primitivas | Bytes | Objetivo triángulos | Objetivo bytes | Objetivo primitivas |
|---:|---|---:|---:|---:|---:|---:|---:|
| 1 | `fan_120__grafito__lod1` v1.0 | 13.968 | 7 | 679.084 | ≤ 5.587 (−60 %) | ≤ 305.587 | ≤ 7 |
| 2 | `motherboard_atx__grafito__lod1` v1.0 | 22.596 | 7 | 1.206.704 | ≤ 9.038 (−60 %) | ≤ 543.016 | ≤ 7 |
| 3 | `ram_dimm-133__grafito__lod1` v1.0 | 5.384 | 7 | 295.852 | ≤ 2.422 (−55 %) | ≤ 133.133 | ≤ 7 |
| 4 | `case_mid__grafito__lod1` v1.0 | 11.396 | 15 | 624.636 | ≤ 5.128 (−55 %) | ≤ 281.086 | ≤ 15 |
| 5 | `cooler_tower-158__grafito__lod1` v1.0 | 12.312 | 12 | 607.676 | ≤ 4.924 (−60 %) | ≤ 273.454 | ≤ 12 |
| 6 | `psu_150__grafito__lod1` v1.0 | 10.096 | 10 | 515.492 | ≤ 4.543 (−55 %) | ≤ 231.971 | ≤ 10 |
| 7 | `aio_pump-72__grafito__lod1` v1.0 | 9.952 | 14 | 498.204 | ≤ 3.980 (−60 %) | ≤ 224.191 | ≤ 14 |
| 8 | `radiator_360__grafito__lod1` v1.0 | 7.640 | 10 | 391.584 | ≤ 3.438 (−55 %) | ≤ 176.212 | ≤ 10 |
| 9 | `fan_140__grafito__lod1` v1.0 | 13.968 | 7 | 680.032 | ≤ 5.587 (−60 %) | ≤ 306.014 | ≤ 7 |
| 10 | `radiator_240__grafito__lod1` v1.0 | 6.052 | 10 | 313.512 | ≤ 2.723 (−55 %) | ≤ 141.080 | ≤ 10 |
| 11 | `ssd_m2-2280__grafito__lod1` v1.0 | 1.416 | 5 | 80.764 | ≤ 778 (−45 %) | ≤ 48.458 | ≤ 5 |

Suma de los 11 activos pedidos (una instancia de cada uno): 114.780 triángulos, 104 primitivas, 5.893.540 bytes. Fuera de alcance: las GPU (ya tienen LOD1) y `cable_16pin__grafito` (1.644 triángulos, 6 primitivas, 84.856 bytes; catalogado pero el terminal visible sigue siendo el procedural guiado).

Los dos techos (triángulos **y** bytes) deben cumplirse a la vez. En PCM-013 casi todo el peso son atributos de geometría (`attributesBytes` ≈ bytes totales), así que diezmar índices sin reducir vértices no basta para cumplir el techo de bytes.

## Detalle por activo (en orden de impacto)

### 1. `fan_120__grafito` v1.0 → `fan_120__grafito__lod1` v1.0

- **Coste actual (manifiesto):** 13.968 triángulos, 7 primitivas, 679.084 bytes, 3 nodos, `attributesBytes` 672.960.
- **Objetivo LOD1:** ≤ 5.587 triángulos (−60 % o más), ≤ 305.587 bytes, ≤ 7 primitivas, 3 nodos (misma jerarquía y nombres que el original).
- **Motivo / impacto:** 3 frontales + trasero en caja y 2/3 en AIO 240/360: hasta 7 instancias en un montaje con caja + AIO 360 (97.776 triángulos dibujados); los bytes se descargan una vez, la geometría se dibuja por instancia.
- **Qué simplificar:** Segmentos de aro/marco, pala y buje; detalle repetitivo del marco.
- **Qué no tocar:** Rotor como nodo separado y giratorio, silueta 120×120×25 y hueco central; las palas deben seguir leyéndose a través de la malla frontal de la caja.
- **Dimensiones obligatorias:** 120×120×25 mm (width=120, height=120, depth=25); `dimension_tolerance_mm` 1. Mismo pivote/origen y mismos ejes que el original (centrado en el origen).
- **Nodos rotor obligatorios:** `fan_rotor_01` (1 ventilador, diámetro 108.0 mm), pivote centrado y eje local +Z, como valida el visor; el rotor sigue siendo nodo separado y animable.
- **Anclajes:** ninguno en el manifiesto (`connectors: []`); no inventar conectores.
- **Original que no se sobrescribe:** `assets/shared3d/fan/fan_120__grafito__v1.0.glb`, SHA-256 `01855857a93d7d5225ac07a36711d7ad95c6594b51a9a985fcc24be5583298e6`, commit generador `1636143ea29a8896e5a7d6309baca5d940c491a2`.
- **Destino LOD1:** `assets/shared3d/fan/fan_120__grafito__lod1__v1.0.glb` (id `fan_120__grafito__lod1`, versión `1.0`, siguiendo el patrón de las GPU `__lod1__v1.0.glb`).

### 2. `motherboard_atx__grafito` v1.0 → `motherboard_atx__grafito__lod1` v1.0

- **Coste actual (manifiesto):** 22.596 triángulos, 7 primitivas, 1.206.704 bytes, 2 nodos, `attributesBytes` 1.200.024.
- **Objetivo LOD1:** ≤ 9.038 triángulos (−60 % o más), ≤ 543.016 bytes, ≤ 7 primitivas, 2 nodos (misma jerarquía y nombres que el original).
- **Motivo / impacto:** Pieza única pero la mayor de las pedidas: 22.596 triángulos y 1.206.704 bytes, presente en todo montaje completo.
- **Qué simplificar:** Componentes pequeños y repetitivos, puertos y cilindros; detalle que no define socket, ranuras ni conectores.
- **Qué no tocar:** Socket CPU, 4 ranuras DIMM, 3 PCIe x16 y 24-pin en sus posiciones exactas; cara de componentes y envolvente 244×305×36.
- **Dimensiones obligatorias:** 244×305×36 mm (width=244, height=305, depth=36); `dimension_tolerance_mm` 1. Mismo pivote/origen y mismos ejes que el original (centrado en el origen).
- **Nodos rotor:** ninguno (`fans.count` 0); no añadir rotores.
- **Anclajes obligatorios** (`connectors`, posición exacta en metros y eje si lo hay):
  - `cpu` @ `[-0.015, 0.0735, -0.005550000000000001]`, eje `+Z`
  - `dimm` @ `[0.059, 0.0715, -0.004]`, eje `+Z`
  - `dimm` @ `[0.07, 0.0715, -0.004]`, eje `+Z`
  - `dimm` @ `[0.081, 0.0715, -0.004]`, eje `+Z`
  - `dimm` @ `[0.092, 0.0715, -0.004]`, eje `+Z`
  - `pcie-16x` @ `[-0.037, -0.0125, -0.004]`, eje `+Z`
  - `pcie-16x` @ `[-0.037, -0.0605, -0.004]`, eje `+Z`
  - `pcie-16x` @ `[-0.037, -0.1085, -0.004]`, eje `+Z`
  - `24-pin` @ `[0.109, 0.0535, 0.00225]`, eje `+Z`
- **Original que no se sobrescribe:** `assets/shared3d/motherboard/motherboard_atx__grafito__v1.0.glb`, SHA-256 `561d0491cca9758aaf6e5d3345ff9c33861701a6a79a846d1ea8b339859a3c0f`, commit generador `77bd97c37c75e3fbda952706a7844cfd5f3a88dc`.
- **Destino LOD1:** `assets/shared3d/motherboard/motherboard_atx__grafito__lod1__v1.0.glb` (id `motherboard_atx__grafito__lod1`, versión `1.0`, siguiendo el patrón de las GPU `__lod1__v1.0.glb`).

### 3. `ram_dimm-133__grafito` v1.0 → `ram_dimm-133__grafito__lod1` v1.0

- **Coste actual (manifiesto):** 5.384 triángulos, 7 primitivas, 295.852 bytes, 2 nodos, `attributesBytes` 289.776.
- **Objetivo LOD1:** ≤ 2.422 triángulos (−55 % o más), ≤ 133.133 bytes, ≤ 7 primitivas, 2 nodos (misma jerarquía y nombres que el original).
- **Motivo / impacto:** Se clona por módulo: 10.768 triángulos con 2 módulos y 21.536 con 4, aunque el GLB se descargue una vez.
- **Qué simplificar:** Aletas/disipador, chips y detalle repetitivo de la cara.
- **Qué no tocar:** Contactos DIMM en el borde −Y, altura 40 y grosor 8: debe seguir entrando en las ranuras reales sin tocar torre/AIO.
- **Dimensiones obligatorias:** 133×40×8 mm (width=133, height=40, depth=8); `dimension_tolerance_mm` 1. Mismo pivote/origen y mismos ejes que el original (centrado en el origen).
- **Nodos rotor:** ninguno (`fans.count` 0); no añadir rotores.
- **Anclajes obligatorios** (`connectors`, posición exacta en metros y eje si lo hay):
  - `dimm` @ `[0.0, -0.02, 0.0]`, eje `-Y`
- **Original que no se sobrescribe:** `assets/shared3d/ram/ram_dimm-133__grafito__v1.0.glb`, SHA-256 `57d95ff64b0a7cb1d350ac4f44519148e14220ef6dac246db4642cc59bc5893a`, commit generador `ddc44d6eb7f85cf9cfe4b806f7ed55484388aeab`.
- **Destino LOD1:** `assets/shared3d/ram/ram_dimm-133__grafito__lod1__v1.0.glb` (id `ram_dimm-133__grafito__lod1`, versión `1.0`, siguiendo el patrón de las GPU `__lod1__v1.0.glb`).

### 4. `case_mid__grafito` v1.0 → `case_mid__grafito__lod1` v1.0

- **Coste actual (manifiesto):** 11.396 triángulos, 15 primitivas, 624.636 bytes, 9 nodos, `attributesBytes` 612.120.
- **Objetivo LOD1:** ≤ 5.128 triángulos (−55 % o más), ≤ 281.086 bytes, ≤ 15 primitivas, 9 nodos (misma jerarquía y nombres que el original).
- **Motivo / impacto:** Siempre presente, 11.396 triángulos y 15 primitivas (la cifra más alta de las pedidas: coste de draw calls además de triángulos).
- **Qué simplificar:** Malla/perforaciones, rejillas y detalle repetitivo de paneles; el cristal puede quedar como superficie simple.
- **Qué no tocar:** Origen en centro del suelo, cristal en −X, bandeja en x=77 mm, cubrefuente, aperturas de bandeja/cubrefuente y anclajes de ventilador; nombres de malla `case_glass` y `case_psu_shroud` (el visor los trata de forma especial).
- **Dimensiones obligatorias:** 230×470×465 mm (width=230, height=470, depth=465); `dimension_tolerance_mm` 1. Mismo pivote/origen y mismos ejes que el original (origen en centro del suelo, `layout.origin: floor-center`).
- **Nodos rotor:** ninguno (`fans.count` 0); no añadir rotores.
- **Anclajes obligatorios** (`connectors`, posición exacta en metros y eje si lo hay):
  - `board-origin` @ `[0.077, 0.12, -0.2105]`, eje `-X`
  - `grommet` @ `[0.077, 0.1775, 0.064]`, eje `-X`
  - `grommet` @ `[0.077, 0.2775, 0.064]`, eje `-X`
  - `grommet` @ `[0.077, 0.3775, 0.064]`, eje `-X`
  - `shroud-slot` @ `[-0.0115, 0.1045, -0.096]`, eje `+Y`
  - `shroud-slot` @ `[-0.0115, 0.1045, 0.008]`, eje `+Y`
  - `front-fan` @ `[0.0, 0.114, 0.2135]`, eje `-Z`
  - `top-fan` @ `[0.0, 0.45, -0.12]`, eje `-Y`
  - `front-fan` @ `[0.0, 0.234, 0.2135]`, eje `-Z`
  - `top-fan` @ `[0.0, 0.45, 0.0]`, eje `-Y`
  - `front-fan` @ `[0.0, 0.354, 0.2135]`, eje `-Z`
  - `top-fan` @ `[0.0, 0.45, 0.12]`, eje `-Y`
- **`layout` obligatorio e idéntico al original:** `{"origin": "floor-center", "glassSide": "-X", "trayFaceXMm": 77.0, "openings": [{"kind": "tray", "center_mm": [79.0, 177.5, 64.0], "size_mm": [4, 65, 49.0]}, {"kind": "tray", "center_mm": [79.0, 277.5, 64.0], "size_mm": [4, 65, 49.0]}, {"kind": "tray", "center_mm": [79.0, 377.5, 64.0], "size_mm": [4, 65, 49.0]}, {"kind": "shroud", "center_mm": [-11.5, 102, -96], "size_mm": [119, 5, 36]}, {"kind": "shroud", "center_mm": [-11.5, 102, 8], "size_mm": [119, 5, 36]}], "interiorBoundsMm": {"min": [-98.0, 105, -215.5], "max": [77.0, 450, 212.5]}, "exclusionsMm": [{"name": "psu", "min": [-115.0, 0, -232.5], "max": [115.0, 105, 154.5]}, {"name": "tray-and-cables", "min": [77.0, 105, -232.5], "max": [115.0, 470, 232.5]}]}`
- **Original que no se sobrescribe:** `assets/shared3d/case/case_mid__grafito__v1.0.glb`, SHA-256 `07727db05b372a0b6a352914d9862623d93b150ba6687a4152e695053437b460`, commit generador `77bd97c37c75e3fbda952706a7844cfd5f3a88dc`.
- **Destino LOD1:** `assets/shared3d/case/case_mid__grafito__lod1__v1.0.glb` (id `case_mid__grafito__lod1`, versión `1.0`, siguiendo el patrón de las GPU `__lod1__v1.0.glb`).

### 5. `cooler_tower-158__grafito` v1.0 → `cooler_tower-158__grafito__lod1` v1.0

- **Coste actual (manifiesto):** 12.312 triángulos, 12 primitivas, 607.676 bytes, 4 nodos, `attributesBytes` 598.512.
- **Objetivo LOD1:** ≤ 4.924 triángulos (−60 % o más), ≤ 273.454 bytes, ≤ 12 primitivas, 4 nodos (misma jerarquía y nombres que el original).
- **Motivo / impacto:** Pieza única de 12.312 triángulos en montajes por aire; alternativa a todo el conjunto AIO.
- **Qué simplificar:** Aletas del radiador de la torre, heatpipes y segmentos del ventilador integrado.
- **Qué no tocar:** Base/placa fría sobre la CPU, altura 158 (holgura con el cristal) y rotor separado y giratorio.
- **Dimensiones obligatorias:** 126×158×88 mm (width=126, height=158, depth=88); `dimension_tolerance_mm` 1. Mismo pivote/origen y mismos ejes que el original (centrado en el origen).
- **Nodos rotor obligatorios:** `fan_rotor_01` (1 ventilador, diámetro 108 mm), pivote centrado y eje local +Z, como valida el visor; el rotor sigue siendo nodo separado y animable.
- **Anclajes obligatorios** (`connectors`, posición exacta en metros y eje si lo hay):
  - `cold-plate` @ `[0.0, -0.079, -0.011]`, eje `-Y`
- **Original que no se sobrescribe:** `assets/shared3d/cooler/cooler_tower-158__grafito__v1.0.glb`, SHA-256 `302e4147aa03673fcdecca0b97950db412a62fe25ddcfb96505e32134a16c95d`, commit generador `ddc44d6eb7f85cf9cfe4b806f7ed55484388aeab`.
- **Destino LOD1:** `assets/shared3d/cooler/cooler_tower-158__grafito__lod1__v1.0.glb` (id `cooler_tower-158__grafito__lod1`, versión `1.0`, siguiendo el patrón de las GPU `__lod1__v1.0.glb`).

### 6. `psu_150__grafito` v1.0 → `psu_150__grafito__lod1` v1.0

- **Coste actual (manifiesto):** 10.096 triángulos, 10 primitivas, 515.492 bytes, 5 nodos, `attributesBytes` 506.784.
- **Objetivo LOD1:** ≤ 4.543 triángulos (−55 % o más), ≤ 231.971 bytes, ≤ 10 primitivas, 5 nodos (misma jerarquía y nombres que el original).
- **Motivo / impacto:** Siempre presente, 10.096 triángulos; en gran parte oculta bajo el cubrefuente, así que tolera más simplificación visual que piezas vistas.
- **Qué simplificar:** Rejilla del ventilador, detalle de carcasa y sockets modulares.
- **Qué no tocar:** Los 10 sockets modulares en la cara −Y (hacia el frontal, por donde entra el cableado) y rotor del ventilador.
- **Dimensiones obligatorias:** 150×150×86 mm (width=150, height=150, depth=86); `dimension_tolerance_mm` 1. Mismo pivote/origen y mismos ejes que el original (centrado en el origen).
- **Nodos rotor obligatorios:** `fan_rotor_01` (1 ventilador, diámetro 116.0 mm), pivote centrado y eje local +Z, como valida el visor; el rotor sigue siendo nodo separado y animable.
- **Anclajes obligatorios** (`connectors`, posición exacta en metros y eje si lo hay):
  - `modular` @ `[-0.05, -0.075, -0.022]`, eje `-Y`
  - `modular` @ `[-0.025, -0.075, -0.022]`, eje `-Y`
  - `modular` @ `[0.0, -0.075, -0.022]`, eje `-Y`
  - `modular` @ `[0.025, -0.075, -0.022]`, eje `-Y`
  - `modular` @ `[0.05, -0.075, -0.022]`, eje `-Y`
  - `modular` @ `[-0.05, -0.075, 0.002]`, eje `-Y`
  - `modular` @ `[-0.025, -0.075, 0.002]`, eje `-Y`
  - `modular` @ `[0.0, -0.075, 0.002]`, eje `-Y`
  - `modular` @ `[0.025, -0.075, 0.002]`, eje `-Y`
  - `modular` @ `[0.05, -0.075, 0.002]`, eje `-Y`
- **Original que no se sobrescribe:** `assets/shared3d/psu/psu_150__grafito__v1.0.glb`, SHA-256 `d8bb3e796b9be3d4796e01d09fb2a9b501831990787f827ad2daf46e3d46e3f9`, commit generador `77bd97c37c75e3fbda952706a7844cfd5f3a88dc`.
- **Destino LOD1:** `assets/shared3d/psu/psu_150__grafito__lod1__v1.0.glb` (id `psu_150__grafito__lod1`, versión `1.0`, siguiendo el patrón de las GPU `__lod1__v1.0.glb`).

### 7. `aio_pump-72__grafito` v1.0 → `aio_pump-72__grafito__lod1` v1.0

- **Coste actual (manifiesto):** 9.952 triángulos, 14 primitivas, 498.204 bytes, 4 nodos, `attributesBytes` 487.872.
- **Objetivo LOD1:** ≤ 3.980 triángulos (−60 % o más), ≤ 224.191 bytes, ≤ 14 primitivas, 4 nodos (misma jerarquía y nombres que el original).
- **Motivo / impacto:** 9.952 triángulos y 14 primitivas en una pieza pequeña de 92×72×48; solo en montajes AIO, pero muy visible junto a la RAM.
- **Qué simplificar:** Curvas de la carcasa/bloque y detalle decorativo; primitivas que no separen materiales ni racores.
- **Qué no tocar:** Placa fría contra la CPU y los 2 racores `hose` en +X: de ellos salen los tubos guiados del visor, sin atravesar RAM/GPU/cristal.
- **Dimensiones obligatorias:** 92×72×48 mm (width=92, height=72, depth=48); `dimension_tolerance_mm` 1. Mismo pivote/origen y mismos ejes que el original (centrado en el origen).
- **Nodos rotor:** ninguno (`fans.count` 0); no añadir rotores.
- **Anclajes obligatorios** (`connectors`, posición exacta en metros y eje si lo hay):
  - `cold-plate` @ `[-0.01, 0.0, -0.024]`, eje `-Z`
  - `hose` @ `[0.046, -0.013, 0.0]`, eje `+X`
  - `hose` @ `[0.046, 0.013, 0.0]`, eje `+X`
- **Original que no se sobrescribe:** `assets/shared3d/aio/aio_pump-72__grafito__v1.0.glb`, SHA-256 `4e700d0e0f406d7839f742946fe4d93e8f02bb8af2cab47944f384e55ca87f96`, commit generador `ddc44d6eb7f85cf9cfe4b806f7ed55484388aeab`.
- **Destino LOD1:** `assets/shared3d/aio/aio_pump-72__grafito__lod1__v1.0.glb` (id `aio_pump-72__grafito__lod1`, versión `1.0`, siguiendo el patrón de las GPU `__lod1__v1.0.glb`).

### 8. `radiator_360__grafito` v1.0 → `radiator_360__grafito__lod1` v1.0

- **Coste actual (manifiesto):** 7.640 triángulos, 10 primitivas, 391.584 bytes, 4 nodos, `attributesBytes` 383.568.
- **Objetivo LOD1:** ≤ 3.438 triángulos (−55 % o más), ≤ 176.212 bytes, ≤ 10 primitivas, 4 nodos (misma jerarquía y nombres que el original).
- **Motivo / impacto:** 7.640 triángulos; con bomba y 3 ventiladores el conjunto AIO 360 suma 59.496 triángulos antes de LOD.
- **Qué simplificar:** Aletas y tubos repetitivos del núcleo; marco y depósitos con menos segmentos.
- **Qué no tocar:** Longitud 397, grosor 27 y los 2 racores `hose`: los tubos guiados entran por ellos y las mangueras pasan entre ventiladores.
- **Dimensiones obligatorias:** 397×120×27 mm (width=397, height=120, depth=27); `dimension_tolerance_mm` 1. Mismo pivote/origen y mismos ejes que el original (centrado en el origen).
- **Nodos rotor:** ninguno (`fans.count` 0); no añadir rotores.
- **Anclajes obligatorios** (`connectors`, posición exacta en metros y eje si lo hay):
  - `hose` @ `[0.1885, -0.022, 0.0135]`, eje `+Z`
  - `hose` @ `[0.1885, 0.022, 0.0135]`, eje `+Z`
- **Original que no se sobrescribe:** `assets/shared3d/radiator/radiator_360__grafito__v1.0.glb`, SHA-256 `46dce186162156b93339eac04aa56e3f44789e0e137e77cd6420dfd91a900c07`, commit generador `ddc44d6eb7f85cf9cfe4b806f7ed55484388aeab`.
- **Destino LOD1:** `assets/shared3d/radiator/radiator_360__grafito__lod1__v1.0.glb` (id `radiator_360__grafito__lod1`, versión `1.0`, siguiendo el patrón de las GPU `__lod1__v1.0.glb`).

### 9. `fan_140__grafito` v1.0 → `fan_140__grafito__lod1` v1.0

- **Coste actual (manifiesto):** 13.968 triángulos, 7 primitivas, 680.032 bytes, 3 nodos, `attributesBytes` 673.920.
- **Objetivo LOD1:** ≤ 5.587 triángulos (−60 % o más), ≤ 306.014 bytes, ≤ 7 primitivas, 3 nodos (misma jerarquía y nombres que el original).
- **Motivo / impacto:** Mismo coste por instancia que el 120 (13.968 triángulos, 680.032 bytes), pero hoy solo se usa como ventilador suelto de 140 (`tryLoadGlbFan`); caja y AIO registrados usan el 120, por eso va detrás pese a su coste unitario. Si un montaje usa varios 140, su prioridad sube a la del 120.
- **Qué simplificar:** Igual que el 120: aro/marco, pala y buje.
- **Qué no tocar:** Rotor separado y giratorio y silueta 140×140×25; no reutilizar el LOD1 del 120 escalado: activo propio con su hash.
- **Dimensiones obligatorias:** 140×140×25 mm (width=140, height=140, depth=25); `dimension_tolerance_mm` 1. Mismo pivote/origen y mismos ejes que el original (centrado en el origen).
- **Nodos rotor obligatorios:** `fan_rotor_01` (1 ventilador, diámetro 128.0 mm), pivote centrado y eje local +Z, como valida el visor; el rotor sigue siendo nodo separado y animable.
- **Anclajes:** ninguno en el manifiesto (`connectors: []`); no inventar conectores.
- **Original que no se sobrescribe:** `assets/shared3d/fan/fan_140__grafito__v1.0.glb`, SHA-256 `2b77c828bc5d84346fa6bf8a46d752f3dd3f15366551d48d8f0993b95f05611f`, commit generador `1636143ea29a8896e5a7d6309baca5d940c491a2`.
- **Destino LOD1:** `assets/shared3d/fan/fan_140__grafito__lod1__v1.0.glb` (id `fan_140__grafito__lod1`, versión `1.0`, siguiendo el patrón de las GPU `__lod1__v1.0.glb`).

### 10. `radiator_240__grafito` v1.0 → `radiator_240__grafito__lod1` v1.0

- **Coste actual (manifiesto):** 6.052 triángulos, 10 primitivas, 313.512 bytes, 4 nodos, `attributesBytes` 305.496.
- **Objetivo LOD1:** ≤ 2.723 triángulos (−55 % o más), ≤ 141.080 bytes, ≤ 10 primitivas, 4 nodos (misma jerarquía y nombres que el original).
- **Motivo / impacto:** 6.052 triángulos; alternativa al 360 (nunca van los dos), por eso detrás de él.
- **Qué simplificar:** Aletas y tubos repetitivos del núcleo; marco y depósitos con menos segmentos.
- **Qué no tocar:** Longitud 277, grosor 27 y los 2 racores `hose` en su posición exacta.
- **Dimensiones obligatorias:** 277×120×27 mm (width=277, height=120, depth=27); `dimension_tolerance_mm` 1. Mismo pivote/origen y mismos ejes que el original (centrado en el origen).
- **Nodos rotor:** ninguno (`fans.count` 0); no añadir rotores.
- **Anclajes obligatorios** (`connectors`, posición exacta en metros y eje si lo hay):
  - `hose` @ `[0.1285, -0.022, 0.0135]`, eje `+Z`
  - `hose` @ `[0.1285, 0.022, 0.0135]`, eje `+Z`
- **Original que no se sobrescribe:** `assets/shared3d/radiator/radiator_240__grafito__v1.0.glb`, SHA-256 `aa07be3f16b14be1cda0392d633ef4911b3be84482e35b435405eb426956bba2`, commit generador `ddc44d6eb7f85cf9cfe4b806f7ed55484388aeab`.
- **Destino LOD1:** `assets/shared3d/radiator/radiator_240__grafito__lod1__v1.0.glb` (id `radiator_240__grafito__lod1`, versión `1.0`, siguiendo el patrón de las GPU `__lod1__v1.0.glb`).

### 11. `ssd_m2-2280__grafito` v1.0 → `ssd_m2-2280__grafito__lod1` v1.0

- **Coste actual (manifiesto):** 1.416 triángulos, 5 primitivas, 80.764 bytes, 2 nodos, `attributesBytes` 76.032.
- **Objetivo LOD1:** ≤ 778 triángulos (−45 % o más), ≤ 48.458 bytes, ≤ 5 primitivas, 2 nodos (misma jerarquía y nombres que el original).
- **Motivo / impacto:** Solo 1.416 triángulos y 80.764 bytes: impacto despreciable frente al resto; se pide por completitud del sistema LOD, el último y sin bloquear la entrega de los demás.
- **Qué simplificar:** Chips y detalle de la cara; superficie simple para la zona de etiqueta si existe.
- **Qué no tocar:** Conector M.2 en −Y y formato 22×80×4; no deformar la placa del SSD.
- **Dimensiones obligatorias:** 22×80×4 mm (width=22, height=80, depth=4); `dimension_tolerance_mm` 1. Mismo pivote/origen y mismos ejes que el original (centrado en el origen).
- **Nodos rotor:** ninguno (`fans.count` 0); no añadir rotores.
- **Anclajes obligatorios** (`connectors`, posición exacta en metros y eje si lo hay):
  - `m2` @ `[0.0, -0.04, -0.00145]`, eje `-Y`
- **Original que no se sobrescribe:** `assets/shared3d/ssd/ssd_m2-2280__grafito__v1.0.glb`, SHA-256 `f45b36a43db72bf556c4201ec0bd0470df02b1363d3927daeb7883fcf1790c8e`, commit generador `77bd97c37c75e3fbda952706a7844cfd5f3a88dc`.
- **Destino LOD1:** `assets/shared3d/ssd/ssd_m2-2280__grafito__lod1__v1.0.glb` (id `ssd_m2-2280__grafito__lod1`, versión `1.0`, siguiendo el patrón de las GPU `__lod1__v1.0.glb`).

## Reglas innegociables

1. **No sobrescribir originales.** Cada LOD1 es un activo nuevo
   (`<id>__lod1`, fichero `<id>__lod1__v1.0.glb`, versión `1.0`) junto al
   original, que conserva ruta, bytes y SHA-256 intactos. Nada de
   sustituir el GLB completo por el reducido ni de renombrar originales.
2. **Hashes y metadatos propios.** Cada LOD1 lleva su propia entrada de
   manifiesto (schema 1) con su SHA-256, bytes, triángulos, primitivas,
   nodos y `attributesBytes` medidos sobre el fichero entregado, su
   `source.commit` generador, `generator`, `tool` y `verified_on`. No
   copiar el hash ni las cifras del original.
3. **Mismos pivotes, dimensiones y ejes.** `dimensions_mm` y
   `dimension_tolerance_mm` idénticos a los del original; envolvente
   real dentro de esa tolerancia; raíz horneada en identidad; origen
   centrado salvo la caja (`floor-center`); sin reescalar, rotar ni
   espejar la pieza. El adaptador del visor rechaza y cae a procedural
   si escala, ejes u origen no coinciden.
4. **Mismos anclajes y rotores.** `connectors` idénticos en tipo,
   posición y eje (listados arriba por activo); `fans` idéntico en
   número, diámetro y nombres `fan_rotor_NN`, con pivote centrado y eje
   local +Z. En la caja, además, `layout` idéntico y nombres de malla
   `case_glass` / `case_psu_shroud` conservados.
5. **Misma identidad y licencia.** `category`, `fidelity:
   generic-illustrative`, `disclaimer_es` («Recreación ilustrativa.
   Consulta la ficha del fabricante para comprobar medidas.») y
   `license` («PiezaClave original geometry. Commercial use and web
   redistribution authorized for experimental PiezaClave integration
   only.») como en PCM-013, con `commercialUse` y `redistribution` en
   verdadero y `registry.url` `./models/<fichero LOD1>`. Sin
   `productReviewed` y sin atribuir el modelo a ningún producto real.
6. **Formato que el visor acepta.** GLB autocontenido, sin texturas,
   imágenes, animaciones, skins, cámaras ni extensiones (el parser
   rechaza `extensionsUsed`/`extensionsRequired`: nada de Draco ni
   meshopt), primitivas triangulares y materiales PBR simples como los
   actuales. Conservar colores, metalness/roughness y transparencia
   (en especial el cristal de la caja); no fusionar primitivas de
   materiales distintos si eso cambia el aspecto o los nombres
   funcionales.
7. **Silueta y lectura.** El LOD1 se usa en calidad media/baja, móvil y
   lejos (> 1,35 m), pero debe seguir pareciéndose a la pieza: misma
   silueta, ventiladores visibles tras rejillas/malla, cables entrando
   en los mismos conectores y sin atravesar piezas vecinas. Si un
   techo obliga a deformar la silueta o mover un anclaje, se entrega
   el mejor LOD1 que no lo haga y se declara la cifra real alcanzada,
   no se maquilla el manifiesto.
8. **Sin tocar el visor ni producción.** Este encargo es solo de
   activos y manifiesto en el repo de Media Studio. No editar
   PiezaClave, no fusionar a `main`, no desplegar: la integración
   (registro en `GLB_ASSETS`/`GLB_REGISTRY`, allowlist y transferencia
   binaria) es una tarea posterior y separada. Ojo al integrar: hoy
   `entryAssets` solo sustituye el activo principal por su `lod1`, así
   que los LOD1 de ventilador/radiador dentro de caja y AIO necesitarán
   ese ajuste de cableado en el visor; los activos deben venir ya
   nombrados y metadatados para que sea un cambio mecánico.

## Entrega esperada de Codex

- Los 11 GLB LOD1 en las rutas destino indicadas, en el orden de
  impacto de la tabla (si hay que entregar por tandas: primero
  ventilador 120, placa y RAM; el SSD puede ir el último sin bloquear).
- Manifiesto actualizado con las 11 entradas nuevas y las 19 de PCM-013
  intactas (mismos hashes), más una tabla antes/después por activo con
  triángulos, primitivas, bytes y SHA-256 reales de cada LOD1.
- Verificación por activo: envolvente y centro contra
  `dimensions_mm`, anclajes y rotores contra el original, y apertura
  del GLB sin extensiones ni referencias externas. Declarar cualquier
  techo no alcanzado con su cifra real y el motivo.
- Nada de declarar rendimiento en GPU/móvil reales: eso se prueba al
  integrar en el visor, como quedó pendiente en Night Shift 003.
