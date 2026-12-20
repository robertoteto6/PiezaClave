# ABS-033: comprobación entre cables EPS

La corrección `a094b04` centra la salida EPS en la ranura del cubrefuente. El arnés histórico de Muse reveló que desplazarla para todos los montajes añade pares próximos en casos sin omisión original. Además, en el montaje ABS-032 exacto, `D:\ABS-033\eps-interrutas.json` observa centros EPS a 1,52 mm de `atx24-3`, radios representados 3,6+2,55 mm, y otras proximidades con ATX y panel frontal. `cableConflict` y `validateCableRoutes` solo comprueban obstáculos estáticos; no detectan cruce entre rutas.

La variante centrada se mantiene como alternativa únicamente cuando la original colisiona con el cubrefuente y se acepta solo si los segmentos de cable no se interpenetran con otras rutas que se puedan planificar. En caso contrario se conserva un aviso explícito. Se exploraron 100 combinaciones de salida y corredor en `eps-clearance-sweep.json` sin una candidata libre de contactos, lo que no prueba imposibilidad general.

La prueba ABS-033 que exigía un EPS visible se corrige para exigir ausencia de intersecciones o un aviso concreto en el caso en que se ha demostrado el cruce. No se quita la prueba ni se reduce el radio o umbral. El aviso evita presentar como seguro un montaje con cables interpenetrados; no demuestra incompatibilidad física del hardware real.
