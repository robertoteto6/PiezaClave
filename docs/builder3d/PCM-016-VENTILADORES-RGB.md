# PCM-016 — Ventiladores, RGB y metadatos (backlog NS005/006)

Sin duplicar Codex: esto define geometrías/metadatos que Media Studio
debería entregar; el visor ya consume `fanType` y velocidades por
componente.

## Animación actual en el visor

- Antes: 7 rad/s fijos (~67 RPM visuales), reposo ~30 FPS.
- Ahora: velocidad visual por componente (GPU 18, refrigeración 16,
  caja 14, fuente 10 rad/s), independiente del framerate (`dt`),
  aceleración/desaceleración progresiva al sustituir piezas.
- Las RPM reales (~1200 = 126 rad/s) aliasarían a 60 FPS; el rango
  elegido se lee fluido sin estrobo. Desenfoque de aspas: no se añadió
  disco translúcido (coste de draw calls y orden de transparencia);
  queda como opción si el benchmark físico lo pide.
- Reposo: ultra/alta renderizan a ~60 FPS, media/baja ~30 FPS
  (económico), software 80 ms. Objetivo Iris Xe: 60 FPS estables en
  alta cuando el hardware lo permita; sin declarar sin probar.

## RGB/ARGB

- Apagado efectivo: materiales a gris oscuro y emisivo a cero.
- Modos arcoíris/estático/respiración, color y brillo persistentes.
- Cable ARGB premium solo si caja o refrigeración declaran RGB; PWM
  siempre según ventiladores instalados. Sin LED documentado no se
  inventa cadena ARGB.
- Compatible GLB/LOD1: materiales con `userData.rgb` o emisivo.

## Arquitectura extensible (metadatos PCM-016)

Tipos de ventilador: `standard`, `reverse` (giro invertido ya
soportado), `infinity-mirror`, `lcd`, `modular` (marco desmontable).
Cada activo debería declarar: tipo, diámetro, grosor, rotor y eje,
flujo (intake/exhaust), conector PWM/ARGB/propietario, LED
(zona, difusor), pantalla LCD (resolución, anclaje), módulos
acoplables y límites de triángulos/tamaño por LOD. Anclajes a
conservar: centro del rotor, marco, tornillos y salida de cable.
