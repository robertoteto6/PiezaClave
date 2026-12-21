# NS036 — Physical Connector Fidelity
Base NS033 b0c830a; NS035 0f87ab4 conservado. ABS-035 leído (HANDOFF-MUSE, CONTRATOS, ESPECIFICACION §1).
## Corrección a NS034
NS034 contó nodos conector (144) y concluyó posiciones ~0 sin axis. Era incompleto: los conectores reales están en `asset.extras.piezaclave.connectors` — **936 conectores en 190 GLB, 900 con axis declarado y posición sobre geometría (≤2 mm), 36 sin axis (todos GPU pcie-16x/16-pin/8-pin)**. Los 152 nodos tipo plug_*/gpu_power_connector/radiator_port/aio_fitting son geometría: su origen local es 0 pero su bbox transformado por jerarquía coincide con la posición declarada.
## GPU (P0)
19 registros alimentación (16-pin 11, 8-pin 8 incl. LOD1): posición declarada = cara z-mínima exacta del bbox `gpu_power_connector`, carcasa se extiende +Z hacia PCB. Eje salida propuesto **-Z local** (=+Y chasis con base GPU de models.js), axis_source=geometry-inferred/illustrative, NO declarado: Codex debe escribirlo en binario + nuevo SHA + models.js. Latch/up: no modelado separable, queda pendiente (GPU_ROLL_EVIDENCE). LOD0/LOD1 idénticos en posición/eje en todos los pares; sin LOD1: cable_16pin, gpu_2fan-249 v1.1.
## pro_atx ATX24
24-pin [109,53.5,2.25]mm axis +Z local = vertical hacia cristal en chasis. Geometría: un solo mesh `mobo`, sin conector acodado separable. Conclusión: **el activo es vertical; el axis es correcto y el procedural (ángulo frontal, 28-29mm por debajo) es el que debe cambiar** (ABS-036 S9). Cabeceras eps/cpu-fan/sys-fan/front-panel/usb/audio/argb/sata: no modeladas ni declaradas — no inventadas, listadas pendientes.
## Líquida
Bomba hose [46,∓13,0] +X, fitting bbox x18-46mm (boca en 46, Ø18 bbox/Ø11.6 boca ABS-035), pair 1/2 por orden. Radiador240/360 hose [128.5/188.5,∓22,13.5] +Z, port bbox z-13.25..13.5. LOD idénticos. insertion_m/mouth_radius_m/articulation: no declarados en GLB (mouth medido ABS-035 5.8/5.4mm); sin evidencia swivel → rígido, no declarar articulación.
## Fuentes/ventiladores
psu_150 modular x10 -Y declarado sobre geometría. Fan_120/140 sin conectores declarados (PWM no modelado como anclaje); pro_pwm/pro_argb sí declaran pwm/argb+exit. Clips frontales: sin anclaje en activo, soporte es del plan (NS033), no del GLB.
## Validación
Extractor independiente (jerarquía TRS/matrix, bbox transformado, proximidad geometría) 1.6s/190; negativas jerarquía 6/6; NS035 190/190 se reutiliza, no sustituye precisión física.
