# NS045 r2 — Physical Geometry & Visual Fidelity (tras ABS-038 + ABS-028)

Origen NS044 `583c94f646c062c11fc1153b588f998efb989e47`. ABS-038 `89d2c93a7af9e6b069c2e2628cee5fc9d2bbfbdf`
contrato 1.2.0 recibido por handoff 23/12/2026 (no está en robertoteto6/PiezaClave; valores del handoff).
ABS-028 incorporada: NS032 NO reincorporado (regresiones), derechos alineados, manifiesto con conteo explícito.
Sin motor, catálogo, main ni producción. 0 €. 24 GLB, 286 conectores,
`commercialDisplayAllowed=false` explícito y licencia solo experimental en todos.

## Contraste Claude (ABS-038) vs OpenCode (ABS-028)
ABS-038 manda en geometría (cotas VRM/EPS8/PCIe/bomba); ABS-028 manda en integración
(base ABS-034, no NS032), derechos y trazabilidad de manifiestos. Sin conflicto entre ambos
en este paquete: los hallazgos de motor de ABS-028 (suite, cableado) quedan fuera de activos.

## P1 Placas
- VRM/racor: VRM 24,0 vs base racor 22,98 (ABS-038). Receso lateral banda racor; cara este
  medida x=-83,00, punta racor -78,98 => holgura 4,02 mm sin solape xy. Corrige el 5,02 anterior.
- IO/EPS8: muesca en cubierta (boca x-90,5..-73,5 y133..143 z0..15 ABS-038), EPS8 modelado
  base+8 pines pitch 4,2+pestillo+borde en ATX original, pro, mATX, ITX. Boca z=15 eje +Z.
- mATX/ITX: boca EPS8 a 4 mm del ventilador trasero (ABS-038), keep-out declarado en extras.
- pro_atx_am5 LOD0/1 IHS 7,98 AM5; pf_itx AM4 ilustrativo 7,5 sin cota oficial.
- Anclajes EPS8/ATX24/PCIe/SYS_FAN/USB3 declarados boca+dirección; LOD0=LOD1 posiciones;
  una sola tapa IHS declarada.

## P2 GPU/PCIe
- Datum único: centro de contacto PCIe; bracket, dedos, ranura y chasis expresados desde él.
- 5,25 mm = grosor/2-|contact_z| (27,5-22,25 en 316): mezcla de datums, no error.
- 7,5 mm z y 46,5 vs 21 pared/chapa son datums del motor ausentes en la geometría del activo:
  cuantificados en extras `ns045.reference` para que Claude alinee; conectores no desplazados.
- case_air ranuras 20,0->20,32, primario y=260 (ventana Air 256 corregida), slotCentresMm.
  Montaje conjunto primario delta 0,00.

## P3 Líquida
- Rígida, swivel45 y swivel-up (racores arriba, logo original legible +Z sin girar modelo).
- Anclajes cold-plate/bocas (46,±13,0) y cuerpo 92x72x48 intactos; envolvente declarada.
  Swivel ilustrativo clase Kraken/TITAN (revisiones, no ficha oficial), sin atribución SKU.

## P4 Calidad / derechos / manifiesto
- Capturas original/NS044/NS045 misma escala + montaje r2. QA 24/24, conjunto 4/4, negativas 3/3.
- Licencia normalizada: solo experimental, sin comercial ni redistribución web (antes el texto
  decía lo contrario en GPU/caja/bomba). Procedencia base+ABS-038 en extras de cada GLB.
- Migración ns045-migration/2: records_changed=24 GLB, conectores=286 contados aparte
  (lección NS039 41->56). pf_dual228 y gpu_2fan-249 v1.1 LOD1: fuera de paquete, documentados.

| activo | tris | bytes | conectores | SHA-256 |
|---|---|---|---|---|
| motherboard_atx__grafito__v1.0__ns045exp.glb | 22836 | 1362924 | 24 | `f8a9f919650c9b6bfb606cd562395cc976d2aec80008b7077e3cd3480b64fa73` |
| motherboard_atx__grafito__lod1__v1.0__ns045exp.glb | 5774 | 358588 | 24 | `775cca4fa87e17fdb41d951652bd0b1c9d05c8b1a9700a4a78fce7a0c031cb59` |
| pro_atx__v1.0__ns045exp.glb | 16052 | 948380 | 24 | `02b285eb4944afe5593e71c07041db78651f407159595e69c13c70175e360f43` |
| pro_atx__lod1__v1.0__ns045exp.glb | 12660 | 723708 | 24 | `1cbe92dc039427e4a5f57e9750c63d07c708d4c443d374e4e8fe586f78e30ec3` |
| pf_matx__v1.0__ns045exp.glb | 16388 | 957156 | 23 | `c911eca20ae24698779aba5f15a57dd50d27de82cf10c93f04051c417df94b60` |
| pf_matx__lod1__v1.0__ns045exp.glb | 4752 | 275512 | 23 | `815967c5529ff1c4cd8e41e0a0cff5302943eaeac8834e2771a10760b19ab681` |
| pf_itx__v1.0__ns045exp.glb | 10536 | 620764 | 20 | `f52304751b406f5f4348acc814f156fd65871b1616e47f555499656530a59960` |
| pf_itx__lod1__v1.0__ns045exp.glb | 2616 | 158388 | 20 | `57d5064416af3d267fc7d53654bd77552176f9238aae86d17f4ff783ae4e43a1` |
| pro_atx_am5__v1.0__ns045exp.glb | 16052 | 948496 | 24 | `7db65ffa6e49fc323b88975eddb4bc005372af4d240751270027e417fd59977d` |
| pro_atx_am5__lod1__v1.0__ns045exp.glb | 12660 | 723876 | 24 | `035796cb072a1e67fb49a591132e1f8aeb481bf8d132fd830e621fc3aafcebd1` |
| case_air__black__v1.0__ns045exp.glb | 15340 | 906880 | 12 | `c600f839c360518feae3d3819fe6f41eff9bb2f47cfb8db026a296151e432d6c` |
| case_air__black__lod1__v1.0__ns045exp.glb | 4700 | 280576 | 12 | `994d32e6bb19a2a7546eef7d17bb3797ab31b45d2063b6326e0bac3d28cc4b6c` |
| gpu_3fan-316__grafito__v1.0__ns045exp.glb | 45552 | 2561716 | 2 | `b6273a9f219e58568b1c76011d91bfdba588cd8031100f7630d9cd50756cd8d2` |
| gpu_3fan-316__grafito__lod1__v1.0__ns045exp.glb | 16272 | 937776 | 2 | `891f012fc6ae44a2b0a1c9b652aecc287c652db6e4a2bc7e498a1367d6a12903` |
| gpu_3fan-330__blanco__v1.0__ns045exp.glb | 45888 | 2558200 | 3 | `e27f53af2c1ce6156a8a75b8f03ffed41f76894c99475fe7c38aa3fe06da2ace` |
| gpu_3fan-330__blanco__lod1__v1.0__ns045exp.glb | 16444 | 942616 | 3 | `c3ab51dc570ac7a8359ba6e1cf7478d1afd09e00a563b9b64f19ce1090c87576` |
| gpu_2fan-249__grafito__v1.0__ns045exp.glb | 33996 | 1921244 | 2 | `dcf1cd0a0897d94568685c5d204b12b633813a54968966d9338eb129a783c40d` |
| gpu_2fan-249__grafito__lod1__v1.0__ns045exp.glb | 13080 | 761756 | 2 | `ec5cb6bdc1c1d3d5778362e878afaf7e5d09e903055b6d1d0b0984e6a9d753cf` |
| aio_pump-72__grafito__v1.0__ns045exp.glb | 10384 | 570648 | 3 | `56e6913f955a2c0057012eb3fde9d8e071376e74afd70ea6f7d702ed41de2270` |
| aio_pump-72__grafito__lod1__v1.0__ns045exp.glb | 3888 | 206680 | 3 | `5ea5a1989adb69a06586fb11b3de7995d1937647f1530eb48d0697c1d6bbcddf` |
| aio_pump-72__grafito_swivel__v1.0__ns045exp.glb | 10528 | 576188 | 3 | `98384e79dd9c894ac1d46008207d487342e54700b5eb24e605fc7492df9efe10` |
| aio_pump-72__grafito_swivel__lod1__v1.0__ns045exp.glb | 3968 | 209912 | 3 | `430c616b2d2b87893c390157acd847578b2d9a721dd1a38a239559a1b7686e8e` |
| aio_pump-72__grafito_swivelup__v1.0__ns045exp.glb | 10528 | 576328 | 3 | `fd18caa24efa233da7ad2b1910e0f152b86d252abdb2749c1a73b340fc12c7f2` |
| aio_pump-72__grafito_swivelup__lod1__v1.0__ns045exp.glb | 3968 | 210052 | 3 | `518a77debf578e09978635a281336ea9e400e0d99b7e87ac1b00b93108661d85` |

## Limitaciones honestas
Receso/muesca por compresión local de vértices, no remallado CAD. Solo case_air corregido.
7,5 mm/46,5 vs 21 pendientes de alineación en motor por Claude. Sin FPS físico Huawei/iPhone
ni validación visual de Gabi. Preview laboratorio navegable, no visor integrado.
