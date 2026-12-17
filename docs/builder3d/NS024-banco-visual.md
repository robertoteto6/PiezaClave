# NS024 · Banco visual (rejillas, materiales, RGB, tornillos, cableado, líquida)

**Estado: banco preparado, medición pendiente de hardware.**
Este documento define el banco y el método; no contiene resultados
medidos. Ninguna cifra de calidad o rendimiento se da por buena
hasta medirla en hardware real (RTX 5070, portátil Huawei con
Iris Xe e iPhone de Gabriel) y registrarla con fecha, equipo y
build. SwiftShader/emulación sirve para detectar regresiones
gruesas, no para declarar FPS ni ausencia de moiré.

Principio rector: **no sacrificar el primer plano por el plano
general**. Cada técnica se evalúa a dos distancias —vista completa
del chasis y zoom de detalle (tornillo, terminal, rejilla a
pantalla completa)— y solo se acepta si el detalle cercano no
pierde legibilidad. Si una optimización solo gana en lejos y
ensucia cerca, se rechaza o se hace dependiente de distancia/LOD
con transición declarada.

## 1. Rejillas y moiré

Casos del banco: rejilla frontal/trasera, malla de PSU, perforado
de bandeja y radiador, a tres distancias y dos ángulos rasantes.

- `alphaTest` como base para rejillas recortadas (sin orden de
  transparencia), con umbral registrado por material; comparar
  contra el valor vigente antes de cambiarlo.
- Mipmaps generados siempre en texturas de rejilla; sin mipmaps el
  moiré de lejos es inaceptable aunque cerca se vea «nítido».
- Anisotropía **4–8** como rango del banco (medir 4 vs 8 vs el
  máximo del equipo): subir solo si el ángulo rasante mejora sin
  coste medible en el Huawei.
- `alphaToCoverage` como variante a medir donde haya MSAA: puede
  suavizar el borde del recorte, pero exige comprobar que no
  introduce halos ni depende de un MSAA que el móvil no tenga.
- `fwidth` (derivadas en shader) para escalar el umbral de alpha
  con la huella del píxel: variante avanzada, solo si alphaTest +
  mipmaps + anisotropía no resuelven el moiré medido.
- Texturas: **KTX2** (GPU) preferente para rejillas/materiales
  grandes y **WebP** como alternativa donde KTX2 no encaje;
  registrar tamaño en disco, en VRAM y tiempo de decodificación.
  Ninguna compresión que destruya el patrón de la rejilla a zoom.

## 2. Materiales

- PBR coherente: metal/pintura/plástico/cristal con roughness y
  metalness declarados por familia, sin placas «lavadas» ni
  negros aplastados; comprobar con la misma iluminación y cámara
  en antes/después.
- Cristal: transparencia sin ordenar mal lo que hay detrás
  (cables, RGB) y sin coste desproporcionado en móvil.
- Cada cambio de material se juzga en cerca (textura, borde,
  reflejo) y en lejos (lectura del conjunto), no solo en captura
  de marketing.

## 3. RGB

- Emisivo sin quemar el detalle del ventilador/tira a zoom y sin
  halos falsos de lejos; color declarado por preset, no por
  captura.
- Medir coste de los efectos (bloom o sustitutos) por separado:
  si el Huawei no lo sostiene, modo económico declarado, no
  degradación silenciosa del detalle cercano.

## 4. Tornillos y herraje

- Cabeza, huella (Phillips/hex) y asiento legibles a zoom;
  tornillo asentado sobre su taladro del registro mecánico
  (`hole`/`mount`), sin flotar ni atravesar la chapa.
- LOD de tornillo solo si a la distancia de cambio no se percibe
  el salto en la captura comparativa.

## 5. Cableado

- Recorrido lógico, radio de curvatura creíble, terminales
  asentados en su puerto también por detrás; cero cables
  flotantes, atravesando componentes o con codos imposibles.
- Mazo y funda con detalle cercano (trenzado/relieve) que no se
  convierta en ruido/moiré de lejos: mismo tratamiento de
  mipmaps/anisotropía que las rejillas.

## 6. Refrigeración líquida

- Tubos flexibles/rígidos con diámetros del registro (estimación
  de mercado, `constraint: false`), radio de curvatura según la
  estimación registrada y fittings G1/4 sin hélice modelada
  (sella el O-ring).
- Bomba/depósito con envolventes del registro y sus excepciones
  (D5 sin top, top DDC en rango, depósitos sin norma): el banco
  visual no convierte una estimación en cota verificada.

## 7. Método de medición (calidad + rendimiento)

Por cada variante y equipo, registrar en una tabla con fecha y
build (HEAD):

1. **Calidad**: capturas antes/después con misma cámara, misma
   build salvo la variante, en lejos y en zoom de detalle;
   veredicto explícito de moiré, borde, halo y legibilidad
   cercana. Sin captura comparable no hay «mejora».
2. **Rendimiento**: FPS medio y p1, tiempo de frame, draw calls,
   triángulos, tamaño de texturas en VRAM y tiempo de carga, en
   la misma escena y recorrido de cámara. Objetivo de referencia
   en el Huawei: 60 FPS estables cuando el rendimiento lo
   permita, conservando modo económico.
3. **Decisión**: se acepta solo si mejora lo medido sin degradar
   el primer plano; si calidad y rendimiento tiran en contra, se
   documenta el compromiso y decide Gabriel, no el banco.
4. Repetir en RTX 5070 (techo), Huawei/Iris Xe (equipo limitante
   de escritorio) e iPhone (móvil/Safari real); un resultado en
   un equipo no se extrapola a los otros.

## 8. Pendientes declarados

- Medición completa en los tres equipos: **pendiente**.
- Elección final alphaTest/alphaToCoverage/fwidth y nivel de
  anisotropía: pendiente de la medición, no de este documento.
- Migración de texturas a KTX2/WebP: pendiente de medir tamaño,
  VRAM y decodificación por equipo.
