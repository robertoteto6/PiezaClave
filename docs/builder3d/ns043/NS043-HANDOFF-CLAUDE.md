# NS043 Handoff Claude/Codex
Rama `ns043/board-dimensional-fidelity`, laboratorio `public/builder3d/asset-lab-ns043.html`.
- 8 GLB experimentales en `NS043-ASSETS.zip` (binarios fuera del snapshot Git, como NS038/NS039).
- Datum: z=0 cara componentes PCB, +Z cristal. Anclar CPU/RAM/PCIe a conectores extras (ids cpu.ihs, dimm.A1.., pcie.x16.N, power.atx24/eps8).
- Contacto disipador/bomba: base = techo IHS (AM5 7,98 / LGA1700 7,03 / AM4-illus 7,5). No usar 10,4.
- PCIe grid 20,32 (paso entre slots montados 40,64); bracket al primario.
- QA: NS035 8/8, NS043 geométrico 8/8 + 12/12 negativas. Scripts en evidencias.
- No repetir: inventario NS034, negativas NS035, conectores NS036-039, placas NS041, pila NS042.
- Pendiente vuestro: ABS-036 fase 5 con arnés NS041, datum limits.cooler=IHS, centros ranura chasis.
Hashes completos en NS043-MIGRACION.json.
