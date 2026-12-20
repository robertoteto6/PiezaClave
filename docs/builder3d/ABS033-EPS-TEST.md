# ABS-033: altura de la prueba histórica EPS

`builder3d-cable-eps.test.js` identifica el tramo superior con `boardTop + 24`, mientras que NS029 desplazó el EPS a `boardTop + 18` para separarlo del cable del ventilador trasero, que permanece a +24. La decisión y sus razones geométricas están en `adapter.js` junto a `topRunY`, y las pruebas `ns029-cable-defecto.test.mjs` comprueban separación entre ejes y altura +18. Con +24 la prueba histórica filtra cero puntos (`air tramo superior 0`), aunque el recorrido real esté a la nueva altura.

La prueba se alinea a +18 y conserva sus exigencias de rectitud, deriva, apoyos y envolvente; las pruebas adicionales NS029 siguen comprobando la separación. No se altera el radio, los obstáculos ni el motor. Prueba experimental `D:\ABS-033\eps-historico-probe.tap`: 3/3.
