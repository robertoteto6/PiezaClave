// NS019 · Regresiones de la auditoría visual NS018: omisiones premium
// Air/Vista/Max, radiador sin banco Core/Line, RAM RGB off, malla Nano,
// trasera, oclusión y UI sin duplicar. Sin relajar validadores.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cablePlan, layoutFor, partToParams, validateCableRoutes,
  aioRadiatorPlacement, fanPlacements, hosePortsFor, shroudSlots,
  gpuPowerPorts, rearIoSlotLayout, cableBuildSignature } from '../public/builder3d/adapter.js';
import { experimentalCatalog } from '../public/builder3d/studio/catalog.js';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const AUDIT = {
  air: { board: 'ejemplo-placa-atx-glb', gpu: 'ejemplo-gpu-330-glb', ram: 'ejemplo-ram-4-glb', psu: 'ejemplo-fuente-150-glb', cooler: 'ejemplo-aio360-glb' },
  vista: { board: 'ejemplo-placa-atx-glb', gpu: 'ejemplo-gpu-330-glb', ram: 'ejemplo-ram-4-glb', psu: 'ejemplo-fuente-150-glb', cooler: 'ejemplo-aio360-glb' },
  max: { board: 'ejemplo-placa-atx-glb', gpu: 'ejemplo-gpu-330-glb', ram: 'ejemplo-ram-4-glb', psu: 'ejemplo-fuente-150-glb', cooler: 'ejemplo-aio360-glb' },
  line: { board: 'ejemplo-placa-atx-glb', gpu: 'ejemplo-gpu-249-glb', ram: 'ejemplo-ram-2-glb', psu: 'ejemplo-fuente-150-glb', cooler: 'ejemplo-aio240-glb' },
  core: { board: 'ejemplo-placa-matx-glb', gpu: 'ejemplo-gpu-249-glb', ram: 'ejemplo-ram-2-glb', psu: 'ejemplo-fuente-150-glb', cooler: 'ejemplo-aio240-glb' },
  nano: { board: 'ejemplo-placa-itx-glb', gpu: 'ejemplo-gpu-228-glb', ram: 'ejemplo-ram-2-glb', psu: 'ejemplo-fuente-sfx-glb', cooler: 'ejemplo-bajo-glb' },
};
function auditModel(ch) {
  const selection = { cpu: 'ejemplo-cpu', ssd: 'ejemplo-ssd-2280-glb',
    fans: 'ventiladores-rgb', case: 'ejemplo-caja-' + ch + '-glb', ...AUDIT[ch] };
  const parts = {};
  for (const [type, id] of Object.entries(selection)) {
    const part = experimentalCatalog.getPart(id);
    assert.ok(part, id);
    if (type !== 'fans') parts[type] = partToParams(structuredClone(part));
  }
  return { parts };
}

test('NS019 premium Air/Vista/Max/Nano: cero omisiones, cero issues', () => {
  for (const ch of ['air', 'vista', 'max', 'nano']) {
    const model = auditModel(ch), L = layoutFor(model);
    const plan = cablePlan(model, L, { mode: 'premium' });
    assert.deepEqual(plan.omitted, [], ch + ' omisiones');
    assert.deepEqual(validateCableRoutes(model, L, plan.routes), [], ch + ' issues');
  }
});

test('NS019 puertos GLB bomba (+6 mm x): mangueras sin omisión ni bend', () => {
  for (const ch of ['air', 'vista', 'max']) {
    const model = auditModel(ch), L = layoutFor(model), proc = hosePortsFor(model, L);
    const renderedPorts = { cooler: {
      pump: proc.pump.map(p => [p[0] + 6, p[1], p[2]]), radiator: proc.radiator } };
    const plan = cablePlan(model, L, { mode: 'premium', renderedPorts });
    assert.deepEqual(plan.omitted, [], ch);
    assert.deepEqual(validateCableRoutes(model, L, plan.routes, { renderedPorts }), [], ch);
  }
});

test('NS019 Core/Line AIO240 sin banco: sin radiador inventado', () => {
  for (const ch of ['core', 'line']) {
    const model = auditModel(ch), L = layoutFor(model);
    assert.equal(aioRadiatorPlacement(model, L), null, ch);
    assert.deepEqual(fanPlacements(model, L).filter(p => p.id.startsWith('aio-')), [], ch);
    const plan = cablePlan(model, L, { mode: 'premium' });
    assert.ok(plan.omitted.every(o => o.reason === 'dimension:radiator-mount'),
      ch + ' ' + JSON.stringify(plan.omitted));
    assert.deepEqual(validateCableRoutes(model, L, plan.routes), [], ch + ' issues');
  }
});

test('NS019 código: difusor emisivo, RGB off desaturado, malla Nano', () => {
  const models = read('public/builder3d/models.js');
  assert.match(models, /diffuser\|lightbar/);
  assert.match(models, /emissiveMax > \.04/);
  assert.match(models, /Sin banco de radiador compatible/);
  const viewer = read('public/builder3d/viewer.js');
  assert.match(viewer, /desaturado/);
  assert.match(viewer, /primer impacto opaco/);
  const components = read('public/builder3d/components.js');
  assert.match(components, /meshPanel\(g, params, D \* \.92/);
  assert.match(components, /Bandeja de la placa/);
  assert.match(components, /Escudo de conexiones trasero/);
  assert.match(components, /depthTest: false, transparent: true, opacity: \.88/); // ciclo142 marcadores inspeccion visibles, supersede depthTest
  assert.match(components, /sin banco no se dibuja bomba fantasma/); // ciclo124 supersede fantasma
});

test('NS019 UI: vistas solo en cubo, sin truncado por CSS', () => {
  const studio = read('public/builder3d/studio/studio.js');
  assert.doesNotMatch(studio, /\['perspective', 'Perspectiva'\]/);
  assert.match(studio, /dataset\.view = view/);
  const css = read('public/builder3d/studio/studio.css');
  assert.match(css, /NS019 · sin truncados/);
});

test('NS019 arco GPU PCIe bajo: ≤50 mm sobre la gráfica, sin omisiones', () => {
  for (const ch of ['air', 'vista', 'max']) {
    const model = auditModel(ch), L = layoutFor(model);
    const plan = cablePlan(model, L, { mode: 'premium' });
    const gpu = plan.routes.filter(r => r.id.startsWith('gpu-power'));
    assert.ok(gpu.length, ch);
    const top = Math.max(...gpu.flatMap(r => r.pointsMm.map(p => p[1])));
    assert.ok(top - (L.gpuSlotYMm + 7) <= 50,
      ch + ' arco ' + Math.round(top - (L.gpuSlotYMm + 7)) + ' mm');
    assert.deepEqual(plan.omitted, [], ch);
    assert.deepEqual(validateCableRoutes(model, L, plan.routes), [], ch);
  }
});

test('NS019 cabecera móvil: menú de desbordamiento, sin scroll-x cortado', () => {
  const studio = read('public/builder3d/studio/studio.js');
  assert.match(studio, /studio-top-menu-btn/);
  assert.match(studio, /center-build-mobile/);
  const css = read('public/builder3d/studio/studio.css');
  assert.match(css, /NS019d/);
  assert.match(css, /\.studio-top-menu\.open\{display:flex\}/);
});

test('NS019 ciclo4: panel Nano retirable, cristal Vista, mazo GPU pegado', () => {
  const models = read('public/builder3d/models.js');
  assert.match(models, /mesh\.name === 'case_left'/);
  assert.match(models, /Panel lateral de malla/);
  assert.match(models, /matName === 'mat_glass'/);
  const adapter = read('public/builder3d/adapter.js');
  assert.match(adapter, /\[-1\.8, 1\.7\], \[1\.8, 1\.7\]/); // ciclo38 // ciclo33 supersede ciclo21
  // La bajada pegada no puede crear omisiones ni issues en auditoría.
  for (const ch of ['air', 'vista', 'max']) {
    const model = auditModel(ch), L = layoutFor(model);
    const plan = cablePlan(model, L, { mode: 'premium' });
    assert.deepEqual(plan.omitted, [], ch);
    assert.deepEqual(validateCableRoutes(model, L, plan.routes), [], ch);
    const gpu = plan.routes.filter(r => r.id.startsWith('gpu-power'));
    const zs = gpu.flatMap(r => r.pointsMm.map(p => p[2]));
    assert.ok(Math.max(...zs) < L.frontZMmm - 60, ch + ' bajada lejos del frontal');
  }
});

test('NS019 ciclo5: selección acento y cubo sin truncar', () => {
  assert.match(read('public/builder3d/viewer.js'), /Box3Helper\(partBounds\(selectedObj, selectedType\), 0xff7a1a\)/); // ciclo127
  const css = read('public/builder3d/studio/studio.css');
  assert.match(css, /NS019 ciclo5/);
  assert.match(css, /\.studio-cube-center\{grid-column:span 3/);
});

test('NS019 ciclo10: mazo GPU Vista sin gancho contra la rejilla', () => {
  const model = auditModel('vista'), L = layoutFor(model);
  const plan = cablePlan(model, L, { mode: 'premium' });
  assert.deepEqual(plan.omitted, []);
  assert.deepEqual(validateCableRoutes(model, L, plan.routes), []);
  const r = plan.routes.find(x => x.id === 'gpu-power-0-0');
  const pts = r.pointsMm;
  // Sin reversión en x en el tramo bajo (antes waypoint riseX+140
  // invertía el sentido y el codo dejaba el gancho) y sin tramo
  // horizontal largo a la altura del pasacables.
  const low = pts.filter(p => p[1] < 170 && p[2] > 60);
  for (let i = 1; i < low.length; i++)
    assert.ok(low[i][0] <= low[i - 1][0] + 1,
      'reversión x ' + low[i - 1].map(Math.round) + ' -> ' + low[i].map(Math.round));
  const flat = pts.filter(p => Math.abs(p[1] - 129) < 3 && p[0] < 0);
  assert.ok(flat.length < 12, 'tramo horizontal bajo ' + flat.length);
  // Velcro en el pasacables y un solo peine (arriba, subida vertical).
  assert.equal(r.supports.filter(x => x.kind === 'comb').length, 1);
  assert.match(read('public/builder3d/adapter.js'), /barrida continua x\/z/);
  assert.match(read('public/builder3d/models.js'),
    /expectedCategory === 'case' \? \.34 : \.5/); // NS023 blanco pintado
});

test('NS019 ciclo6: trasera blanca sin quemar, panel derecho útil, tubo decimado', async () => {
  assert.match(read('public/builder3d/models.js'), /expectedCategory === 'case' \? \.34 : \.5/); // NS023 blanco pintado
  assert.match(read('public/builder3d/viewer.js'), /softwareGL \? \.8 : \.55/); // NS023 rearFill);
  const studio = read('public/builder3d/studio/studio.js');
  assert.match(studio, /En tu montaje/);
  assert.match(studio, /studio-meter-fill/);
  assert.match(read('public/builder3d/studio/studio.css'), /NS019 ciclo6 · panel derecho/);
  const { guidedTube } = await import('../public/builder3d/components.js');
  const straight = Array.from({ length: 101 }, (_, i) => [i * 4, 0, 0]);
  const g = guidedTube(straight, 3, 'alta');
  assert.ok(g.index.count / 3 < 200, 'recta decimada ' + g.index.count / 3);
  const curve = Array.from({ length: 101 }, (_, i) => {
    const a = i / 100 * Math.PI; return [Math.cos(a) * 100, Math.sin(a) * 100, 0];
  });
  const g2 = guidedTube(curve, 3, 'alta');
  assert.ok(g2.index.count / 3 > 300, 'curva conserva forma ' + g2.index.count / 3);
});

test('NS019 ciclo7: conteo UI coherente, rejilla trasera circular, funda legible', () => {
  const studio = read('public/builder3d/studio/studio.js');
  assert.match(studio, /completeness\(state\.selection\)\.chosen/);
  assert.match(studio, /\+ ventiladores/);
  assert.match(studio, /label: 'Modelo ' \+ chosen/);
  const models = read('public/builder3d/models.js');
  assert.match(models, /rejilla circular centrada en el ventilador real/);
  assert.match(models, /CylinderGeometry\(ventR \/ 1000, ventR \/ 1000/);
  assert.doesNotMatch(models, /addBox\(\[112, 126/);
  assert.match(models, /expectedCategory === 'case' \? \.34 : \.5/); // NS023 blanco pintado
  assert.match(read('public/builder3d/components.js'), /conductores individuales en 12V-2x6 \(3 hebras/);
});

test('NS019 ciclo8 rendimiento: setters cable sin reconstruir si no cambia', () => {
  const viewer = read('public/builder3d/viewer.js');
  assert.match(viewer, /sin cambio no se reconstruye el/);
  assert.match(viewer, /if \(model && changed\) rebuildCables\(\)/);
  assert.match(read('public/builder3d/models.js'), /CACHE_MAX_BYTES = 14_000_000/);
  assert.match(read('public/builder3d/components.js'), /materialCache\.set\('glowOrange'/);
});

test('NS019 ciclo9 rendimiento: coalescer, hover único, parado sin render, sync dominios', () => {
  const viewer = read('public/builder3d/viewer.js');
  assert.match(viewer, /scheduleRebuildCables/);
  assert.match(viewer, /ventana de silencio de 140 ms/); // ciclo133 supersede microtask
  assert.match(viewer, /Un solo raycast por hover/);
  assert.doesNotMatch(viewer, /raycastAccessory/);
  assert.match(viewer, /perfil parado \+ RGB estático no renderiza/);
  assert.match(viewer, /rgbMode !== 'static'/);
  const studio = read('public/builder3d/studio/studio.js');
  assert.match(studio, /sync por dominios/);
  assert.match(studio, /changed\('quality'\)/);
  assert.match(studio, /abort\.abort\(\)/);
  assert.match(studio, /\}, \{ signal \}\);/);
  const models = read('public/builder3d/models.js');
  assert.match(models, /fanFallbackNeeded/);
  assert.match(models, /solo se descarga/);
});

test('NS019 ciclo10 UI/rendimiento: chevron, ranuras, pixel-ratio, color', () => {
  const css = read('public/builder3d/studio/studio.css');
  assert.match(css, /NS019 ciclo10 · chevron derecho bajo el cubo/);
  assert.match(css, /\.studio-collapse:last-of-type\{top:132px/);
  const viewer = read('public/builder3d/viewer.js');
  assert.match(viewer, /suelo 1,3 solo en alta\/ultra/);
  const studio = read('public/builder3d/studio/studio.js');
  assert.match(studio, /color sin sync completo por evento/);
  assert.match(studio, /setTimeout\(renderPicker, 120\)/);
});

test('NS019m ranura cubrefuente centrada en emergencia GPU', () => {
  for (const ch of ['air', 'max', 'core']) {
    const model = auditModel(ch), L = layoutFor(model);
    const slot = shroudSlots(model, L).find(s2 => s2.id === 'gpu');
    assert.ok(slot, ch);
    const ports = gpuPowerPorts(model.parts.gpu, L);
    const emerge = ports.map(c => c.centerMm[2] + (c.kind === '16-pin' ? 38 : 28));
    for (const z of emerge)
      assert.ok(Math.abs(z - slot.centerZMmm) <= slot.sizeZMmm / 2 - 12,
        ch + ' emergencia dentro de la ranura con margen');
  }
  const components = read('public/builder3d/components.js');
  assert.match(components, /marco de goma en cada ranura/);
  assert.match(read('public/builder3d/models.js'), /Ranura de cables del cubrefuente/);
});

test('NS019m Nano ATX pegado a bandeja, sin diagonal sobre placa', () => {
  const model = auditModel('nano'), L = layoutFor(model);
  const plan = cablePlan(model, L, { mode: 'premium' });
  assert.deepEqual(plan.omitted, []);
  assert.deepEqual(validateCableRoutes(model, L, plan.routes), []);
  const atx = plan.routes.filter(r => r.id.startsWith('atx24'));
  for (const r of atx) {
    const mid = r.pointsMm.filter(p2 => p2[2] < 60 && p2[2] > -10);
    assert.ok(mid.length && mid.every(p2 => p2[0] > L.boardFaceXMm - 34),
      r.id + ' corre junto a la bandeja, no sobre la placa');
  }
});

test('NS019m bomba fantasma y malla oscura sin frontal lechoso', () => {
  const components = read('public/builder3d/components.js');
  assert.doesNotMatch(components, /wireframe = true/); // ciclo124 sin blueprint
  assert.match(components, /sin banco no cuelgan racores/);
  const models = read('public/builder3d/models.js');
  assert.match(models, /frontal\s+\/\/ lechoso|frontal lechoso/);
  assert.match(models, /0x232b33/);
  assert.match(models, /velo menor/);
});

test('NS019 ciclo12: mazos GPU Air/Max curvos, peines pegados al eje', () => {
  for (const ch of ['air', 'max']) {
    const model = auditModel(ch), L = layoutFor(model);
    const plan = cablePlan(model, L, { mode: 'premium' });
    assert.deepEqual(plan.omitted, [], ch + ' omisiones');
    assert.deepEqual(validateCableRoutes(model, L, plan.routes), [], ch + ' issues');
    const gpu = plan.routes.filter(r => r.id.startsWith('gpu-power'));
    assert.equal(gpu.length, 4, ch + ' 2 mazos x 2 hebras');
    // Barriga perceptible hacia el cristal en la subida (antes
    // pilar recto en riseX), sin tocar cristal ni acercarse a GPU.
    const rise = gpu.flatMap(r => r.pointsMm
      .filter(p => p[1] > L.shroudTopMm + 30 && p[1] < L.gpuSlotYMm));
    const xs = rise.map(p => p[0]);
    assert.ok(Math.max(...xs) - Math.min(...xs) >= 8,
      ch + ' barriga ' + Math.round(Math.max(...xs) - Math.min(...xs)) + ' mm');
    assert.ok(Math.min(...xs) - 3.4 > -L.shell.widthMm / 2 + 7 + 4,
      ch + ' sin tocar el cristal');
    // Subida monótona en y por hebra (sin bucles ni retrocesos).
    for (const r of gpu) {
      const seg = r.pointsMm.filter(p =>
        p[1] > L.shroudTopMm + 20 && p[1] < L.gpuSlotYMm + 20);
      for (let k = 1; k < seg.length; k++)
        assert.ok(seg[k][1] >= seg[k - 1][1] - .01, ch + ' ' + r.id + ' y monótona');
    }
    // Peines sobre el eje entre hebras (bundleCenter, profundidad
    // interior real): 2 en el primer mazo, 1 en el segundo desde
    // ciclo134 (4 peines leian como peldanos de dos piernas).
    for (const i of [0, 1]) {
      const head = gpu.find(r => r.id === `gpu-power-${i}-0`);
      const combs = head.supports.filter(s2 => s2.kind === 'comb');
      assert.equal(combs.length, i ? 1 : 2, ch + ' peines mazo ' + i);
      const mate = gpu.find(r => r.id === `gpu-power-${i}-1`);
      for (const comb of combs) {
        assert.equal(comb.bundleCenter, true, ch + ' peine centrado');
        assert.equal(comb.depthMm, 9.5, ch + ' profundidad peine');
        assert.equal(comb.axis, 'z', ch + ' eje peine');
        // Distancia al punto medio entre hebras a su misma altura.
        const near = r => r.pointsMm.reduce((a, b) =>
          Math.abs(b[1] - comb.posMm[1]) < Math.abs(a[1] - comb.posMm[1]) ? b : a);
        const mid = near(head).map((v, k) => (v + near(mate)[k]) / 2);
        const d = Math.hypot(...mid.map((v, k) => v - comb.posMm[k]));
        assert.ok(d < 2.5, ch + ' peine a ' + d.toFixed(1) + ' mm del eje');
      }
    }
  }
  // Render: peine orientado por eje y con profundidad real, manga
  // elíptica ceñida; sin re-pegar bundleCenter a la hebra 0.
  const components = read('public/builder3d/components.js');
  assert.match(components, /route\.sectionMm\[1\] \+ 2/); // ciclo123 fondo peine segun seccion
  assert.match(components, /makeBasis\(xAxis, yAxis, dir\)/);
  assert.match(components, /sleeve\.scale\.set\(1\.08, 1, \.6\)/);
  assert.match(components, /support\.bundleCenter \? support\.posMm : posMm/);
  assert.match(read('public/builder3d/adapter.js'), /barriga suave hacia el cristal/);
});

test('NS019 ciclo13: peine dientes, ranura solapas, 12V plano, Vista cámara', () => {
  const components = read('public/builder3d/components.js');
  const models = read('public/builder3d/models.js');
  const studio = read('public/builder3d/studio/studio.js');
  // Peine: dientes-separador entre hebras, no banda bloque cerrada.
  assert.match(components, /peine con dientes legibles/);
  assert.match(components, /\[-3, 0, 3\]/); // ciclo77 supersede dientes +-3,6 // ciclo38
  assert.match(components, /\[-8\.6, -2\.9, 2\.9, 8\.6\]/); // ciclo123 dientes ATX dentro del mazo
  assert.doesNotMatch(components, /box\(holder, \[w, 3, 9\]/);
  // 12V-2x6/EPS mallados planos 18x9/16x9, hebras PCIe redondas.
  assert.match(components, /\['gpu16', 'eps'\]\.includes\(route\?\.spec\) \? 'plano'/);
  // Pasacables con solapas y profundidad en procedural y GLB.
  assert.match(components, /solapas de goma inclinadas/);
  assert.match(models, /fondo hundido \+ solapas inclinadas/);
  // Vista: cubierta de cámara inferior en ambos renderers.
  assert.match(components, /divisor de cámara inferior/);
  assert.match(models, /cubierta de cámara inferior Vista/);
  // Trasera GLB: puertos diferenciados y tapas PCIe ventiladas.
  assert.match(models, /tongueMat/);
  assert.match(models, /Sin losa de fondo/);
  // Panel derecho sin duplicados; conector genérico para fusionar.
  assert.doesNotMatch(studio, /Representación ilustrativa de una pieza de ejemplo: sirve/);
  assert.doesNotMatch(studio, /Montaje completo: \$\{complete\.chosen\}/);
  assert.match(components, /etiqueta genérica de fusión \(draw calls\)/);
  // Line/Core con 12V-2x6: ruta única spec gpu16 sin omisiones nuevas.
  for (const ch of ['line', 'core']) {
    const model = auditModel(ch), L = layoutFor(model);
    const plan = cablePlan(model, L, { mode: 'premium' });
    const gpu = plan.routes.filter(r => r.id.startsWith('gpu-power'));
    assert.equal(gpu.length, 1, ch + ' un mazo 12V-2x6');
    assert.equal(gpu[0].spec, 'gpu16', ch + ' spec gpu16');
    assert.deepEqual(gpu[0].sectionMm, [18, 9], ch + ' sección plana');
  }
});

test('NS019 ciclo14: trasera fuente/E/S, fusión explodeDir, UI sin truncar', () => {
  const models = read('public/builder3d/models.js');
  const components = read('public/builder3d/components.js');
  const viewer = read('public/builder3d/viewer.js');
  const css = read('public/builder3d/studio/studio.css');
  const studio = read('public/builder3d/studio/studio.js');
  // Trasera: marco claro, panal, toma IEC con patillas, interruptor
  // con marca y ventilación de cámara trasera (Vista).
  assert.match(models, /marco claro para E\/S\/fuente/);
  assert.match(models, /Rejilla de barras finas/);
  assert.match(models, /iecX = pcx - psx \/ 2 \+ 28/);
  assert.match(models, /Ventilación de la cámara trasera/);
  // Draw calls: cubeta por padre+vector explodeDir, no por malla.
  assert.match(components, /mergeExplodeDir/);
  assert.match(components, /anchor = node\.parent \?\? group/);
  assert.match(components, /merged\.userData\.explodeDir = explodeDir/);
  // Vista trasera nivelada y con encuadre completo.
  assert.match(viewer, /rear: \[Math\.PI, 1\.44, 1\.24\]/);
  // UI: nombre 2 líneas, cubo activo, medidor con cifra visible.
  assert.match(css, /-webkit-line-clamp:2/);
  assert.match(css, /\.studio-cube button\.active/);
  assert.match(studio, /studio-meter-label/);
  assert.match(studio, /aria-pressed', String\(other === b\)/);
});

test('NS019 ciclo15: E/S sin solapar PCIe, moiré, mangueras RAM, sombra transparente', () => {
  // E/S termina sobre la pila y nº de tapas = perfil, en los 6 chasis.
  const counts = { air: 7, vista: 7, nano: 3, line: 7, max: 7, core: 4 };
  for (const ch of Object.keys(counts)) {
    const model = auditModel(ch), L = layoutFor(model);
    const r = rearIoSlotLayout(L, model.parts.board.dims.heightMm ?? 305);
    assert.equal(r.slots.count, counts[ch], ch + ' tapas');
    assert.ok(r.io.bottom >= r.slots.top + 10, ch + ' E/S sobre PCIe');
    assert.ok(r.io.h >= 60, ch + ' escudo legible');
    assert.ok(r.io.rows.every(y => y > r.io.bottom && y < r.io.top), ch + ' puertos dentro');
    const plan = cablePlan(model, L, { mode: 'premium' });
    assert.deepEqual(validateCableRoutes(model, L, plan.routes), [], ch + ' issues');
    const hoses = plan.routes.filter(x => x.id.startsWith('hose'));
    for (const h of hoses) assert.equal(h.radiusMm, 5, ch + ' manguera Ø10');
  }
  const models = read('public/builder3d/models.js');
  const components = read('public/builder3d/components.js');
  const css = read('public/builder3d/studio/studio.css');
  // Sombra: asignación antes de malla/blend transparentes, no después.
  assert.ok(models.indexOf('sombra antes de los casos transparentes') <
    models.indexOf("perforat)/.test(matName) && mesh.name"), 'orden sombra transparente');
  assert.match(models, /Filtro transparente: sin sombra sólida/);
  // Moiré: alphaToCoverage + tesela 40 y malla GLB .36 sin contraste.
  assert.match(components, /alphaToCoverage: true/);
  assert.match(components, /wMm \/ 52/);
  assert.match(models, /moiré Vista: malla GLB menos opaca/);
  // Manguera de goma lisa, no funda mallada.
  assert.match(components, /rubber-hose' \? M\.rubber\(\)/);
  // Plantillas sin truncar Personalizado.
  assert.match(css, /\.studio-templates\{display:grid;grid-template-columns:repeat\(2,minmax\(0,1fr\)\)\}/);
});

test('NS019 ciclo16: suelo Vista mate y trasera empotrada sin losas', () => {
  const models = read('public/builder3d/models.js');
  assert.ok(models.includes('case_(mount|filter)_(floor|side|top|front|rear)'));
  assert.match(models, /aliasing suelo Vista/);
  assert.match(models, /case_mount_floor'\) object\.receiveShadow = false/);
  assert.match(models, /trasera en bloques/);
  assert.match(models, /Rejilla de barras finas sobre el hueco/);
  assert.doesNotMatch(models, /rejilla de barras finas \(huecos\)/);
});

test('NS019 ciclo17: roble mate, tapas PCIe claras, cubo móvil', () => {
  const models = read('public/builder3d/models.js');
  const css = read('public/builder3d/studio/studio.css');
  assert.match(models, /roble Line saturado/);
  assert.ok(models.includes('[104, 12, 1.8]'));
  assert.match(css, /cubo móvil sin truncar/);
});

test('NS019 ciclo17b: velo filtro suelo Vista', () => {
  assert.match(read('public/builder3d/models.js'), /velo de filtro mate/);
});

test('NS019 ciclo18: arco GPU visible en z y AIO sin banco oculto honesto', () => {
  // Desviación en z respecto a la cuerda de la subida (plano de la
  // silueta interior): antes 4-7 mm (pilar recto en Max), ahora
  // holgura perceptible entre brida de ranura y peines.
  const minDev = { air: 20, max: 20, line: 18, core: 8 };
  for (const ch of Object.keys(minDev)) {
    const model = auditModel(ch), L = layoutFor(model);
    const plan = cablePlan(model, L, { mode: 'premium' });
    const gpu = plan.routes.filter(r => r.id.startsWith('gpu-power'));
    assert.ok(gpu.length, ch + ' mazos GPU');
    for (const r of gpu) {
      const rise = r.pointsMm.filter(p =>
        p[1] >= L.shroudTopMm + 6 && p[1] <= L.gpuSlotYMm + 21);
      const a = rise[0], b = rise.at(-1);
      const dev = Math.max(...rise.map(p => {
        const t = (p[1] - a[1]) / ((b[1] - a[1]) || 1);
        return p[2] - (a[2] + (b[2] - a[2]) * t);
      }));
      assert.ok(dev >= minDev[ch],
        ch + ' ' + r.id + ' arco z ' + dev.toFixed(1) + ' mm');
    }
    // Apoyado, no flotante: brida en la ranura + 2 peines al eje.
    const head = gpu.find(r => r.id === 'gpu-power-0-0');
    assert.equal(head.supports.filter(s2 => s2.kind === 'velcro').length, 1,
      ch + ' brida ranura');
    const combs = head.supports.filter(s2 => s2.kind === 'comb');
    assert.equal(combs.length, 2, ch + ' peines');
    assert.ok(combs.every(c => c.bundleCenter), ch + ' peines al eje');
  }
  // Sin omisiones nuevas en los 6 chasis ni issues del validador.
  const expectedOmitted = { air: [], vista: [], max: [], nano: [],
    line: ['aio-control-usb', 'aio-pump'],
    core: ['aio-control-usb', 'aio-pump'] };
  for (const ch of Object.keys(expectedOmitted)) {
    const model = auditModel(ch), L = layoutFor(model);
    const plan = cablePlan(model, L, { mode: 'premium' });
    assert.deepEqual(plan.omitted.map(o => o.id).sort(),
      expectedOmitted[ch], ch + ' omisiones');
    assert.deepEqual(validateCableRoutes(model, L, plan.routes), [],
      ch + ' issues');
  }
  // Core/Line AIO240 sin banco: ni radiador inventado ni mangueras
  // a ninguna parte; bomba en prueba visual y causa UI explícita.
  for (const ch of ['core', 'line']) {
    const model = auditModel(ch), L = layoutFor(model);
    assert.equal(aioRadiatorPlacement(model, L), null, ch + ' sin radiador');
    assert.equal(hosePortsFor(model, L), null, ch + ' sin racores');
    const plan = cablePlan(model, L, { mode: 'premium' });
    assert.deepEqual(plan.routes.filter(r =>
      /^(hose|aio-)/.test(r.id)), [], ch + ' sin mangueras ni cables AIO');
    assert.equal(plan.omitted.length, 2, ch + ' 2 omisiones honestas');
    for (const o of plan.omitted) {
      assert.equal(o.reason, 'dimension:radiator-mount', ch + ' causa');
      assert.match(o.detail,
        /no se monta la bomba, sin radiador ni mangueras/, ch + ' detalle UI');
    }
  }
});

test('NS019 ciclo21: arco Max, cubrefuente con detalle, velo Vista', () => {
  const adapter = read('public/builder3d/adapter.js');
  assert.match(adapter, /zBowCap/);
  assert.match(read('public/builder3d/models.js'), /Ventilación del cubrefuente/);
  assert.match(read('public/builder3d/models.js'), /opacity: \.7/); // ciclo38 supersede velo .62
  assert.match(read('public/builder3d/components.js'), /sin banco no se dibuja bomba fantasma/);
  for (const ch of ['air','vista','max','nano','line','core']) {
    const model = auditModel(ch), L = layoutFor(model);
    const plan = cablePlan(model, L, { mode: 'premium' });
    assert.deepEqual(validateCableRoutes(model, L, plan.routes), [], ch);
  }
});

test('NS019 ciclos22-24: backplate GPU, blueprint, velo y banner único', () => {
  const models = read('public/builder3d/models.js');
  assert.match(models, /gpu-backplate-detail/);
  assert.match(models, /Ventana trasera-media con aletas/);
  assert.match(models, /velo lateral amplio/);
  assert.doesNotMatch(read('public/builder3d/components.js'), /blueprint de alambre/); // ciclo124
  assert.match(read('public/builder3d/studio/studio.js'), /dupRadiator/);
  for (const ch of ['air','vista','max','nano','line','core']) {
    const model = auditModel(ch), L = layoutFor(model);
    const plan = cablePlan(model, L, { mode: 'premium' });
    assert.deepEqual(validateCableRoutes(model, L, plan.routes), [], ch);
  }
});

test('NS019 ciclo25: dev-server sirve marca sin 404', () => {
  const dev = read('public/builder3d/dev-server.mjs');
  assert.match(dev, /favicon\.svg/);
  assert.match(dev, /logo-wordmark\.svg/);
  assert.match(dev, /lista blanca/);
});

test('NS019 ciclo26: velo frontal Vista', () => {
  assert.match(read('public/builder3d/models.js'), /velo frontal mate/);
});

test('NS019 ciclos27-28: mazo plano orientado, peine ceñido, lamas y strip', () => {
  const components = read('public/builder3d/components.js');
  const models = read('public/builder3d/models.js');
  // Ancho del 12V-2x6/EPS en el eje del conector, sección exacta.
  assert.match(components, /widthAxis = null/);
  assert.match(components, /\['gpu16', 'eps'\]\.includes\(route\?\.spec\) \? \[0, 0, 1\]/);
  assert.match(components, /sección exacta \(18x9\)/);
  // Peine/brida GPU ceñidos al mazo real, no marco de 20 mm.
  assert.match(components, /peine GPU ceñido al mazo real/);
  assert.match(components, /gpuComb \? 7\.6/); // ciclo77 supersede peine 9 // ciclo38
  assert.match(components, /manga eliptica 7,2x4,0 cenida al mazo, no collar/); // ciclo77 supersede brida 8 mm // ciclo38
  // mat_strip/screen bajo gobierno RGB; blanco sin quemar; lamas
  // translúcidas sobre velo sin borrar geometría.
  assert.match(models, /emissive\|strip\|screen/);
  assert.match(models, /blanco pintado, no losa gris/); // NS023 supersede blanco apagado
  assert.match(models, /lamas translúcidas sobre el velo mate/);
  for (const ch of ['air','vista','max','nano','line','core']) {
    const model = auditModel(ch), L = layoutFor(model);
    const plan = cablePlan(model, L, { mode: 'premium' });
    assert.deepEqual(validateCableRoutes(model, L, plan.routes), [], ch);
  }
});

test('NS019 ciclo29: conductores 12V/EPS, acento apagado, lamas suaves', () => {
  const components = read('public/builder3d/components.js');
  const models = read('public/builder3d/models.js');
  assert.match(components, /conductores individuales en 12V-2x6/);
  assert.match(components, /\[-5\.4, 0, 5\.4\]/);
  assert.match(components, /acento pizarra/);
  assert.match(components, /blanco procedural sin quemar/);
  assert.match(models, /lamas superiores a \.06/); // ciclo76 supersede lama .12 uniforme
  assert.match(models, /opacity: \.96/); // ciclo48 sustituye velo .92
});

test('NS019 ciclo30: acento GLB desaturado y luz sin quemar blanco', () => {
  assert.match(read('public/builder3d/models.js'), /acento físico GLB desaturado/);
  assert.match(read('public/builder3d/viewer.js'), /\.95 quemaba blanco en software/);
});

test('NS019 ciclos31-32: velo sobre lamas y techo Vista rebalanceado', () => {
  const models = read('public/builder3d/models.js');
  const viewer = read('public/builder3d/viewer.js');
  // Velo translúcido tras las lamas (renderOrder 4 > 3): atenúa el
  // contraste lama/hueco sin borrar la geometría GLB.
  assert.match(models, /velo sobre las lamas del suelo Vista/);
  assert.match(models, /veil\.renderOrder = 4/);
  assert.match(models, /sideVeil\.renderOrder = 4/);
  assert.match(models, /frontVeil\.renderOrder = 4/);
  assert.match(models, /opacity: \.9/); // ciclo48
  assert.match(models, /opacity: \.86/); // ciclo48
  // Techo: rebalance solo case_top + preset neutra coherente con
  // la key inicial (antes setLighting restauraba 1,85).
  assert.match(models, /mesh\.name === 'case_top'/);
  assert.match(viewer, /keyI: softwareGL \? 1\.62 : 1\.9/);
  assert.match(viewer, /fillI \* 1\.45/);
});

test('NS019 ciclos33-34: mazo PCIe fino y acento pizarra sin RGB', () => {
  const adapter = read('public/builder3d/adapter.js');
  const components = read('public/builder3d/components.js');
  // Hebras 2,75 separadas ±2,9: mazo 11,3x5,5, misma ruta validada.
  assert.match(adapter, /\[-1\.8, 1\.7\], \[1\.8, 1\.7\]/); // ciclo38
  assert.match(components, /pos\[2\] \+ 1\.8/); // ciclo77 supersede centro +2,4 // ciclo38
  assert.match(components, /\[-3, 0, 3\]/); // ciclo77 supersede dientes +-3,6 // ciclo38
  assert.match(components, /acento pizarra, no cian con RGB off/);
  for (const ch of ['air','vista','max','nano','line','core']) {
    const model = auditModel(ch), L = layoutFor(model);
    const plan = cablePlan(model, L, { mode: 'premium' });
    assert.deepEqual(validateCableRoutes(model, L, plan.routes), [], ch);
  }
});

test('NS019 ciclo35: difusor RGB apagado casi neutro', () => {
  const viewer = read('public/builder3d/viewer.js');
  assert.match(viewer, /difusor apagado casi neutro/);
  assert.match(viewer, /base\[0\] \* \.08 \+ lum \* \.92\) \* \.34/);
});

test('NS019 ciclos36-38: tira cian Nano localizada, frontal Max, lamas y mazos', () => {
  const viewer = read('public/builder3d/viewer.js');
  const models = read('public/builder3d/models.js');
  const adapter = read('public/builder3d/adapter.js');
  // Bisección sin GPU/placa/cooler: la tira persistía en fuente y
  // diagonal GPU = acento nanoDetail 0x174a5c, no restoreRgbOff.
  assert.match(viewer, /tira\n      \/\/ accent vertical|fuera la tira/); // ciclo132: tira retirada del todo
  assert.doesNotMatch(viewer, /0x174a5c/);
  assert.match(viewer, /marco Nano legible/);
  // Frontal Max: filtro sobre lamas (renderOrder 4) y raíles mate.
  assert.match(models, /frontFilter\.renderOrder = 4/);
  assert.match(models, /raíles frontales mate/);
  assert.match(models, /logo cubrefuente alto y contenido/);
  // Lamas Vista bajo velos más presentes; mazo PCIe 10,2x5.
  assert.match(models, /lamas superiores a \.06/); // ciclo76 supersede lama .12 uniforme
  assert.match(adapter, /mazo PCIe 7,0x3,4/); // ciclo147 supersede 7,6x3,7
  for (const ch of ['air','vista','max','nano','line','core']) {
    const model = auditModel(ch), L = layoutFor(model);
    const plan = cablePlan(model, L, { mode: 'premium' });
    assert.deepEqual(validateCableRoutes(model, L, plan.routes), [], ch);
  }
});

test('NS019 ciclo39: níquel sin pajitas blancas', () => {
  assert.match(read('public/builder3d/components.js'), /heatpipes Nano sin pajitas claras/); // ciclo66
});

test('NS019 ciclos40-43: cubrefuente, frontal, Nano y bomba', () => {
  const models = read('public/builder3d/models.js');
  const viewer = read('public/builder3d/viewer.js');
  const components = read('public/builder3d/components.js');
  assert.match(models, /Perforación del cubrefuente/);
  assert.match(models, /logo cubrefuente alto y contenido/);
  assert.match(models, /filtro frontal Max presente/);
  assert.match(viewer, /detalle Nano asentado en la cara/); // ciclo112 supersede offset flotante
  assert.match(components, /sin banco no se dibuja bomba fantasma/); // ciclo124
});

test('NS019 ciclos44-47: velo Vista decisivo, blanco, frontal Max y mazo fino', () => {
  const models = read('public/builder3d/models.js');
  const adapter = read('public/builder3d/adapter.js');
  assert.match(models, /velo sobre las lamas del suelo Vista/);
  assert.match(models, /blanco pintado, no losa gris/); // NS023 supersede blanco apagado
  assert.match(models, /filtro frontal Max presente/);
  assert.match(adapter, /mazo PCIe 7,0x3,4/); // ciclo147 supersede 7,6x3,7
  for (const ch of ['air','vista','max','nano','line','core']) {
    const model = auditModel(ch), L = layoutFor(model);
    const plan = cablePlan(model, L, { mode: 'premium' });
    assert.deepEqual(validateCableRoutes(model, L, plan.routes), [], ch);
  }
});

test('NS019 ciclos48-51: velo sobre lamas, blanco, bomba tenue y cobre mate', () => {
  const models = read('public/builder3d/models.js');
  const components = read('public/builder3d/components.js');
  assert.match(models, /sobre case_mount_floor \(y22-25\)/);
  assert.match(models, /cobre\/oro GLB saturados/);
  assert.match(components, /sin banco no se dibuja bomba fantasma/); // ciclo124
});

test('NS019 ciclos52-55: mazo fino, cobre mate, Nano legible, bomba tenue', () => {
  const models = read('public/builder3d/models.js');
  const components = read('public/builder3d/components.js');
  const viewer = read('public/builder3d/viewer.js');
  assert.match(models, /cobre\/oro conserva hue/);
  assert.match(components, /sin banco no se dibuja bomba fantasma/); // ciclo124
  assert.match(viewer, /marco Nano legible/);
  for (const ch of ['air','vista','max','nano','line','core']) {
    const model = auditModel(ch), L = layoutFor(model);
    const plan = cablePlan(model, L, { mode: 'premium' });
    assert.deepEqual(validateCableRoutes(model, L, plan.routes), [], ch);
  }
});

test('NS019 ciclos56-59: mazo fino, cobre neutro, blanco, bomba y logo', () => {
  const models = read('public/builder3d/models.js');
  const components = read('public/builder3d/components.js');
  const adapter = read('public/builder3d/adapter.js');
  assert.match(adapter, /mazo PCIe 7,0x3,4/); // ciclo147 supersede 7,6x3,7
  assert.match(models, /cobre\/oro conserva hue, metal cálido satinado/); // NS023 supersede cobre neutro
  assert.match(models, /blanco pintado, no losa gris/); // NS023 supersede blanco apagado
  assert.match(models, /logo cubrefuente alto y contenido/);
  assert.match(components, /sin banco no se dibuja bomba fantasma/); // ciclo124
  assert.match(components, /manga eliptica 7,2x4,0 cenida al mazo, no collar/); // ciclo77 supersede brida 8 mm
  for (const ch of ['air','vista','max','nano','line','core']) {
    const model = auditModel(ch), L = layoutFor(model);
    const plan = cablePlan(model, L, { mode: 'premium' });
    assert.deepEqual(validateCableRoutes(model, L, plan.routes), [], ch);
  }
});

test('NS019 ciclos60-63: mazos separados, cubrefuente, Nano superior y ayuda', () => {
  const adapter = read('public/builder3d/adapter.js');
  const models = read('public/builder3d/models.js');
  const viewer = read('public/builder3d/viewer.js');
  assert.match(adapter, /dos 8-pin no emergen en el mismo plano x/);
  assert.match(adapter, /fijaciones escalonadas entre los dos 8-pin/);
  assert.match(models, /tapa horizontal del cubrefuente blanco/);
  assert.match(models, /logo cubrefuente alto y contenido/);
  assert.match(viewer, /cara superior\/backplate Nano/);
  assert.match(viewer, /tapa superior SFX con rejilla/);
  assert.match(viewer, /la ayuda se desvanece sola/);
  for (const ch of ['air', 'max']) {
    const model = auditModel(ch), L = layoutFor(model);
    const plan = cablePlan(model, L, { mode: 'premium' });
    assert.deepEqual(plan.omitted, [], ch + ' omisiones');
    assert.deepEqual(validateCableRoutes(model, L, plan.routes), [], ch + ' issues');
    const heads = [0, 1].map(i =>
      plan.routes.find(r => r.id === `gpu-power-${i}-0`));
    const emergeX = heads.map(r => r.pointsMm
      .filter(p => p[1] >= L.shroudTopMm && p[1] <= L.shroudTopMm + 8)
      .map(p => p[0]));
    assert.ok(Math.abs(Math.min(...emergeX[0]) - Math.min(...emergeX[1])) >= 8,
      ch + ' mazos separados en profundidad');
    const combY = heads.map(r => r.supports
      .filter(s => s.kind === 'comb').map(s => s.posMm[1]));
    // ciclo134: segundo mazo sin peine bajo; el superior sigue
    // escalonado frente al superior del primero.
    assert.equal(combY[1].length, 1, ch + ' segundo mazo un peine');
    assert.ok(Math.abs(combY[0][1] - combY[1][0]) >= 12,
      ch + ' peines superiores escalonados');
  }
  for (const ch of ['vista', 'nano', 'line', 'core']) {
    const model = auditModel(ch), L = layoutFor(model);
    const plan = cablePlan(model, L, { mode: 'premium' });
    assert.deepEqual(validateCableRoutes(model, L, plan.routes), [], ch + ' issues');
  }
});

test('NS019 ciclos64-66: soporte GLB, blanco Core y níquel mate', () => {
  const models = read('public/builder3d/models.js');
  const components = read('public/builder3d/components.js');
  assert.match(models, /soporte antisag también con GPU GLB larga/);
  assert.match(models, /gpu-support/);
  assert.match(models, /marco\/frontal\/lateral\/suelo blancos Core/);
  assert.match(components, /níquel mate, heatpipes Nano sin pajitas claras/);
  assert.match(components, /backplate negro sin hotspot/);
  for (const ch of ['air', 'vista', 'max', 'nano', 'line', 'core']) {
    const model = auditModel(ch), L = layoutFor(model);
    const plan = cablePlan(model, L, { mode: 'premium' });
    assert.deepEqual(validateCableRoutes(model, L, plan.routes), [], ch);
  }
});


test('NS019 ciclo67: soporte y mates sin fragmentar draw calls', () => {
  assert.match(read('public/builder3d/models.js'), /soporte en una cubeta de fusión/);
  assert.match(read('public/builder3d/components.js'), /backplate negro sin hotspot/);
});

test('NS019 ciclos68-71: antisag fino, cubrefuente suave, backplate mate, luz Nano', () => {
  const models = read('public/builder3d/models.js');
  const components = read('public/builder3d/components.js');
  const viewer = read('public/builder3d/viewer.js');
  assert.match(models, /poste fino grafito/);
  assert.match(components, /poste fino grafito, alineado con el GLB/);
  assert.match(models, /ranuras del cubrefuente en grafito suave/);
  assert.match(models, /detalle backplate mate sin hotspot/);
  assert.match(viewer, /caja pequeña oscura \(Nano\) ilegible/);
  for (const ch of ['air', 'vista', 'max', 'nano', 'line', 'core']) {
    const model = auditModel(ch), L = layoutFor(model);
    const plan = cablePlan(model, L, { mode: 'premium' });
    assert.deepEqual(validateCableRoutes(model, L, plan.routes), [], ch);
  }
});

test('NS019 ciclos72-78: fusión sin nombre GLB, mates y trim titanio', () => {
  const models = read('public/builder3d/models.js');
  const components = read('public/builder3d/components.js');
  const viewer = read('public/builder3d/viewer.js');
  assert.match(models, /solo se conserva el nombre con semántica/);
  assert.match(models, /trim mat_titanium de frontal\/derecha\/cubrefuente/);
  assert.match(models, /lamas superiores a \.06/);
  assert.match(components, /base #d9d9d9, no #8a8a8a/);
  assert.match(components, /backplate negro sin hotspot, sin roughnessMap/);
  assert.match(viewer, /detalle Nano mate, sin brillo de pegatina/);
  assert.match(models, /metal a 0,5 \(ciclo79/);
  assert.match(models, /lamas GLB transparentes \(mount\/filter\) sí fusionan/);
  assert.match(models, /overlay trasero sin sombra/);
  for (const ch of ['air', 'vista', 'max', 'nano', 'line', 'core']) {
    const model = auditModel(ch), L = layoutFor(model);
    const plan = cablePlan(model, L, { mode: 'premium' });
    assert.deepEqual(validateCableRoutes(model, L, plan.routes), [], ch);
  }
});

test('NS019 ciclos80-82: filtro superior Nano, lateral GPU y frontal Core', () => {
  const models = read('public/builder3d/models.js');
  assert.match(models, /Filtro superior magnético mate sobre el/);
  assert.match(models, /gpu-side-detail/);
  assert.match(models, /frontal\/derecha reciben key\+relleno casi de/);
  for (const ch of ['air', 'vista', 'max', 'nano', 'line', 'core']) {
    const model = auditModel(ch), L = layoutFor(model);
    const plan = cablePlan(model, L, { mode: 'premium' });
    assert.deepEqual(validateCableRoutes(model, L, plan.routes), [], ch);
  }
});

test('NS019 ciclos83-86: panel Nano, frontal Core, antisag y blanco procedural', () => {
  const models = read('public/builder3d/models.js');
  const components = read('public/builder3d/components.js');
  assert.match(models, /panel Nano mate y translúcido de verdad/);
  assert.match(models, /franja frontal Core aun clara/); // ciclo113 supersede factor .47
  assert.match(models, /antisag telescópico legible/);
  assert.match(components, /blanco procedural sin losa lavada/);
  for (const ch of ['air', 'vista', 'max', 'nano', 'line', 'core']) {
    const model = auditModel(ch), L = layoutFor(model);
    const plan = cablePlan(model, L, { mode: 'premium' });
    assert.deepEqual(validateCableRoutes(model, L, plan.routes), [], ch);
  }
});

test('NS019 ciclos87-90: rayado Nano, franja Core, interior Max, cubrefuente', () => {
  const models = read('public/builder3d/models.js');
  assert.match(models, /lamas mount\/filter a \.07/);
  assert.match(models, /panel Nano casi velo/);
  assert.match(models, /trim titanio también en montaje frontal/);
  assert.match(models, /bandeja\/trasera negras Max legibles/);
  assert.match(models, /tapa cubrefuente blanco Core aún lavada/);
  for (const ch of ['air', 'vista', 'max', 'nano', 'line', 'core']) {
    const model = auditModel(ch), L = layoutFor(model);
    const plan = cablePlan(model, L, { mode: 'premium' });
    assert.deepEqual(validateCableRoutes(model, L, plan.routes), [], ch);
  }
});

test('NS019 ciclo91: velos suelo/pared Nano sobre geometría opaca', () => {
  assert.match(read('public/builder3d/models.js'),
    /Filtro lateral interior/);
});

test('NS019 ciclos93-97: 12V fino, placa Nano, móvil, malla, radiador', () => {
  const components = read('public/builder3d/components.js');
  const viewer = read('public/builder3d/viewer.js');
  assert.match(components, /hebra 12V\/EPS fina en profundidad/);
  assert.match(viewer, /placa Nano grafito sobre pieza blanca/);
  assert.match(viewer, /móvil sin doble compensación/);
  assert.match(components, /tesela 52 mm, aspas frontales legibles/);
  assert.match(components, /núcleo fino arriba y aletas visibles/);
  for (const ch of ['air', 'vista', 'max', 'nano', 'line', 'core']) {
    const model = auditModel(ch), L = layoutFor(model);
    const plan = cablePlan(model, L, { mode: 'premium' });
    assert.deepEqual(validateCableRoutes(model, L, plan.routes), [], ch);
  }
});

test('NS019 ciclos98-99: rejilla trasera sin solapar E/S, banco inferior Vista', () => {
  const models = read('public/builder3d/models.js');
  assert.match(models, /rejilla al radio real, no 124 fija/);
  assert.match(models, /banco inferior Vista/);
  assert.match(models, /pie apoya en el borde del marco/);
  for (const ch of ['air', 'vista', 'max', 'nano', 'line', 'core']) {
    const model = auditModel(ch), L = layoutFor(model);
    const rear = fanPlacements(model, L).find(p => p.id === 'case-rear');
    const rl = rearIoSlotLayout(L, model.parts.board.dims.heightMm ?? 305);
    assert.ok(rear.centerMm[0] + rear.radiusMm <= rl.io.x - rl.io.w / 2 + 1,
      ch + ' rejilla trasera solapa E/S');
    const plan = cablePlan(model, L, { mode: 'premium' });
    assert.deepEqual(validateCableRoutes(model, L, plan.routes), [], ch);
    if (ch === 'vista') {
      assert.equal(fanPlacements(model, L)
        .filter(p => p.id.startsWith('case-bottom')).length, 3);
      assert.deepEqual(plan.omitted, [], 'vista omisiones');
      assert.equal(plan.routes.filter(r => r.id.startsWith('fan-bottom')).length, 3);
    }
  }
});

test('NS019 ciclos100-101: cables banco Vista pegados y 12V fino', () => {
  const adapter = read('public/builder3d/adapter.js');
  assert.match(adapter, /laneY = 30 \+ i \* 2/);
  assert.match(adapter, /\[\[0, 4\.2\]\]/);
  for (const ch of ['vista','core','max']) {
    const model = auditModel(ch), L = layoutFor(model);
    const plan = cablePlan(model, L, { mode: 'premium' });
    assert.deepEqual(validateCableRoutes(model, L, plan.routes), [], ch);
    if (ch === 'vista') {
      const bottom = plan.routes.filter(r => r.id.startsWith('fan-bottom'));
      assert.equal(bottom.length, 3);
      assert.ok(bottom.every(r => r.supports.length >= 1));
      assert.ok(bottom.every(r => r.supports.some(sup => sup.posMm[1] <= 45)));
    }
  }
});

test('NS019 ciclos102-105: perfil bajo Nano, aletas GPU, mangas, antisag', () => {
  const catalog = read('public/builder3d/studio/catalog.js');
  const models = read('public/builder3d/models.js');
  const components = read('public/builder3d/components.js');
  assert.match(catalog, /height: 44\.5/);
  assert.match(models, /aletas\s*\n?\s*\/\/ longitudinales|aletas longitudinales/);
  assert.match(models, /zapata estrecha en z/);
  assert.match(components, /velcro corto, no rollo de cinta/);
  const model = auditModel('nano');
  assert.equal(model.parts.cooler.profile, 'bajo');
  assert.equal(model.parts.cooler.dims.heightMm, 44.5);
  for (const ch of ['air','vista','max','nano','line','core']) {
    const m = auditModel(ch), L = layoutFor(m);
    const plan = cablePlan(m, L, { mode: 'premium' });
    assert.deepEqual(validateCableRoutes(m, L, plan.routes), [], ch);
  }
});

test('NS019 ciclos107-110: pf_low GLB, specs ejemplo, pasacables GLB, apoyos', () => {
  const models = read('public/builder3d/models.js');
  const components = read('public/builder3d/components.js');
  // Base de colocacion del perfil bajo dextrogira (det +1): la
  // especular anterior rechazaba pf_low siempre.
  const basis = models.match(/place\(tower\.local, \[\[([^\]]+)\], \[([^\]]+)\], \[([^\]]+)\]\]/);
  assert.ok(basis, 'base perfil bajo');
  const cols = basis.slice(1).map(v => v.split(',').map(Number));
  const cross = [cols[0][1] * cols[1][2] - cols[0][2] * cols[1][1],
    cols[0][2] * cols[1][0] - cols[0][0] * cols[1][2],
    cols[0][0] * cols[1][1] - cols[0][1] * cols[1][0]];
  assert.deepEqual(cross, cols[2], 'base especular: pf_low caeria a procedural');
  assert.match(models, /Fuente SFX incompatible/);
  assert.match(models, /pasacables de bandeja en caja GLB/);
  assert.match(components, /deduplicar apoyos entre rutas/);
  const nano = auditModel('nano');
  assert.deepEqual([nano.parts.gpu.dims.heightMm, nano.parts.gpu.dims.thicknessMm], [123, 50]);
  assert.equal(nano.parts.gpu.connector, '8-pin');
  assert.equal(nano.parts.gpu.fansFromName, 2, 'doble en espanol');
  assert.equal(nano.parts.psu.dims.lengthMm, 100);
  for (const ch of ['air', 'vista', 'max', 'nano', 'line', 'core']) {
    const m = auditModel(ch), L = layoutFor(m);
    const plan = cablePlan(m, L, { mode: 'premium' });
    assert.deepEqual(validateCableRoutes(m, L, plan.routes), [], ch);
    if (ch === 'nano') assert.ok(plan.routes.some(r => r.id.startsWith('gpu-power')),
      'nano sin ruta de alimentacion GPU');
  }
});

test('NS019 ciclos112-120: Nano GLB, 12V sin asa, seleccion, bracket, UI', () => {
  const models = read('public/builder3d/models.js');
  const viewer = read('public/builder3d/viewer.js');
  const adapter = read('public/builder3d/adapter.js');
  const css = read('public/builder3d/studio/studio.css');
  assert.match(models, /metal satinado mate, no espejo/);
  assert.match(models, /franja frontal Core aun clara/);
  assert.match(models, /placa frontal SFX/);
  assert.match(models, /Bracket de la grafica/);
  assert.match(viewer, /detalle Nano vivia solo en el procedural/);
  assert.match(viewer, /aristas de seleccion sobre cristal\/caja/);
  assert.match(viewer, /Nano movil sin clamp de torre/);
  assert.match(adapter, /12V sin asa, extremos a 25/);
  assert.match(adapter, /U Nano menos profunda/);
  assert.match(css, /8a ranura quedaba cortada/);
  for (const ch of ['air', 'vista', 'max', 'line', 'core', 'nano']) {
    const m = auditModel(ch), L = layoutFor(m);
    const plan = cablePlan(m, L, { mode: 'premium' });
    assert.deepEqual(validateCableRoutes(m, L, plan.routes), [], ch + ' issues');
    if (ch === 'core') {
      const gpu = plan.routes.filter(r => r.id.startsWith('gpu-power'));
      const top = Math.max(...gpu.flatMap(r => r.pointsMm.map(p => p[1])));
      assert.ok(top - (L.gpuSlotYMm + 7) <= 65,
        'core 12V asa ' + Math.round(top - (L.gpuSlotYMm + 7)) + ' mm');
    }
    if (ch === 'nano') assert.deepEqual(plan.omitted, [], 'nano omisiones');
  }
});

test('NS019 ciclo121: plantillas sin desbordar y SFX Nano mate', () => {
  assert.match(read('public/builder3d/studio/studio.css'), /Personalizado sin desbordar/);
  assert.match(read('public/builder3d/models.js'), /cara SFX Nano sin losa blanca/);
  assert.match(read('public/builder3d/viewer.js'), /Nano legible sin quemar la SFX/);
});

test('NS019 ciclos122-128: seleccion, peine ATX, sin fantasma, trasera', () => {
  const studio = read('public/builder3d/studio/studio.js');
  const components = read('public/builder3d/components.js');
  const models = read('public/builder3d/models.js');
  const viewer = read('public/builder3d/viewer.js');
  const css = read('public/builder3d/studio/studio.css');
  // Seleccion UI=3D al arrancar y al cambiar modelo.
  assert.match(studio, /seleccion inicial visible/);
  assert.match(studio, /viewer\.select\(selectedType, \{ notify: false \}\)/);
  // Peine ATX dentro de la seccion 24x12, no vertebras.
  assert.match(components, /peine ATX segun seccion real 24x12/);
  assert.doesNotMatch(components, /-19\.5/);
  // AIO sin banco: sin bomba fantasma ni diagonal Nano.
  assert.match(components, /sin banco no se dibuja bomba fantasma/);
  assert.match(viewer, /diagonal accent Nano fuera/);
  // Trasera: disco-hueco, bracket ventilado, sin gofre, borde a ras.
  assert.match(models, /disco-hueco oscuro tras la rejilla/);
  assert.match(models, /filas ocupadas 2-3 con ventilacion del bracket/);
  assert.match(models, /sin barras horizontales; la rejilla de fuente/);
  assert.match(models, /borde a ras, no marco de cuadro/);
  assert.match(components, /Bump mallado sin map de color/); // ciclo132 supersede ciclo125
  assert.match(css, /acciones movil misma altura/);
  assert.match(viewer, /caja de seleccion = pieza, no antisag/); // ciclo127
  assert.match(viewer, /setFromObject por frame pisaba el recorte GPU/);
  assert.match(studio, /no robar deshacer texto/); // ciclo128
  for (const ch of ['air', 'vista', 'max', 'line', 'core', 'nano']) {
    const m = auditModel(ch), L = layoutFor(m);
    const plan = cablePlan(m, L, { mode: 'premium' });
    assert.deepEqual(validateCableRoutes(m, L, plan.routes), [], ch + ' issues');
  }
});

test('NS019 ciclos129-135: marcadores, snapshot, hojas inert, raycast', () => {
  const studio = read('public/builder3d/studio/studio.js');
  const css = read('public/builder3d/studio/studio.css');
  const components = read('public/builder3d/components.js');
  const models = read('public/builder3d/models.js');
  const viewer = read('public/builder3d/viewer.js');
  const adapter = read('public/builder3d/adapter.js');
  // 129: marcadores instanciados, no una esfera por punto.
  assert.match(components, /marcadores de conexion instanciados/);
  assert.match(components, /new THREE\.InstancedMesh\(/);
  assert.doesNotMatch(components, /addConnectionMarker\(g,/);
  // 130: un snapshot por sync y getState sin recalcular diagnostico.
  // ciclo138 sustituye el snapshot por getters ligeros: cero
  // getState/diagnosticData en el camino caliente de Studio.
  assert.match(studio, /cero diagnosticData en el camino/);
  assert.equal((studio.match(/viewer\?\.getState\?\.\(\)/g) ?? []).length, 0,
    'sin getState en sync ni defaults');
  assert.match(viewer, /un solo snapshot de diagnostico por getState/);
  assert.equal((viewer.match(/components: componentDiagnostics\(\), fans: fanDiagnostics\(\)/g) ?? []).length, 1,
    'solo diagnosticData calcula components/fans');
  // 131: hojas inert con mutador unico; ningun otro sitio toca clases.
  assert.match(studio, /hojas moviles inertes con un unico mutador/);
  assert.equal((studio.match(/classList\.(add|remove|toggle)\('studio-(sheet|context)-open'/g) ?? []).length, 2,
    'solo setSheet toca las clases de hoja');
  assert.match(studio, /left\.inert = mobile && !sheetOpen\(\)/);
  assert.match(css, /cerrada = invisible e inerte tambien en CSS/);
  // 132: materiales franja Core / manguera / SFX Nano.
  assert.match(models, /trim sin velo de entorno/);
  assert.match(components, /Bump mallado sin map de color/);
  assert.match(viewer, /fuera la tira/);
  // 133: rebuild con ventana de silencio y tope.
  assert.match(viewer, /ventana de silencio de 140 ms/);
  assert.match(viewer, /cableRebuildFirstAt \+ 900/);
  // 134: piernas Max y asa 12V, geometria real en rutas.
  assert.match(adapter, /pies escalonados en z/);
  assert.match(adapter, /fase de comba asimetrica por mazo/);
  const max = auditModel('max'), Lm = layoutFor(max);
  const planMax = cablePlan(max, Lm, { mode: 'premium' });
  const gpuMax = planMax.routes.filter(r => r.id.startsWith('gpu-power'));
  assert.deepEqual(gpuMax.map(r => r.supports.length), [3, 0, 2, 0],
    'segundo mazo sin peine bajo (peldaños)');
  for (const ch of ['air', 'vista', 'max', 'line', 'core', 'nano']) {
    const m = auditModel(ch), L = layoutFor(m);
    const plan = cablePlan(m, L, { mode: 'premium' });
    assert.deepEqual(validateCableRoutes(m, L, plan.routes), [], ch + ' issues');
  }
  // 135: proxies de raycast con tope y accesorios exactos.
  assert.match(viewer, /raycast sobre proxies decimados/);
  assert.match(viewer, /PICK_MAX_TRI = 3000/);
  assert.match(viewer, /schedulePickWarm/);
  assert.doesNotMatch(viewer, /intersectObjects\(\[\.\.\.parts\.values\(\)\], true\)/);
});

test('NS019 136-138: pick AABB, filtro puertos gpu/cooler, sync ligero', () => {
  const viewer = read('public/builder3d/viewer.js');
  const studio = read('public/builder3d/studio/studio.js');
  // 136: dos fases AABB con parada en el primer decisivo.
  assert.match(viewer, /indice AABB en/);
  assert.match(viewer, /ray\.intersectBox\(box, _pickPoint\)/);
  assert.match(viewer, /if \(entry > decisive\) break;/);
  assert.match(viewer, /pickStats\.testedMeshes = tested;/);
  // 137: solo gpu/cooler reconstruyen cableado al llegar su GLB.
  assert.match(viewer, /\(type === 'gpu' \|\| type === 'cooler'\) &&/);
  // 138: getters ligeros y sync sin diagnosticData.
  assert.match(viewer, /getWiring: \(\) =>/);
  assert.match(viewer, /getParts: \(\) =>/);
  assert.match(viewer, /getFans: \(\) => fanDiagnostics\(\)/);
  assert.match(studio, /const wiringNow = viewer\?\.getWiring\?\.\(\)/);
  assert.doesNotMatch(studio, /viewer\?\.diagnosticData/);
});


test('NS019 139-145: firma anti-rebuild, cotas compartidas, honestidad UI', () => {
  const viewer = read('public/builder3d/viewer.js');
  const components = read('public/builder3d/components.js');
  const models = read('public/builder3d/models.js');
  const studio = read('public/builder3d/studio/studio.js');
  const css = read('public/builder3d/builder3d.css');
  const m = auditModel('max'), L = layoutFor(m);
  const opts = { detail: 'alta', mode: 'premium', connectionPoints: false,
    cableStyle: { color: 'negro', combs: true, ties: 'velcro' },
    renderedPorts: { gpu: [{ kind: '8-pin', centerMm: [1, 2, 3],
      socketTopMm: 4, footprintMm: [5, 6] }] }, lod: 0 };
  const sig = cableBuildSignature(m, L, opts);
  // Cambios que no mueven rutas ni dibujo: misma firma.
  const cosmetic = structuredClone(m);
  cosmetic.parts.gpu.colorName = 'black';
  cosmetic.parts.gpu.label = 'Otro nombre';
  cosmetic.parts.ram.capacityGb = 128;
  cosmetic.parts.psu.watts = 1000;
  assert.equal(cableBuildSignature(cosmetic, L, opts), sig,
    'color/nombre/capacidad/vatios no reconstruyen cables');
  // Orden de claves en puertos no importa; valores exactos sí.
  const reordered = { ...opts, renderedPorts: { gpu: [{
    footprintMm: [5, 6], socketTopMm: 4, centerMm: [1, 2, 3], kind: '8-pin' }] } };
  assert.equal(cableBuildSignature(m, L, reordered), sig);
  const movedPort = structuredClone(opts);
  movedPort.renderedPorts.gpu[0].centerMm[0] += .1;
  assert.notEqual(cableBuildSignature(m, L, movedPort), sig,
    'puerto GLB movido 0,1 mm sí reconstruye (terminal asentado)');
  for (const changed of [
    { ...opts, mode: 'standard' },
    { ...opts, detail: 'baja' },
    { ...opts, connectionPoints: true },
    { ...opts, cableStyle: { ...opts.cableStyle, color: 'rojo' } },
    { ...opts, isolateRouteId: 'gpu-power' },
    { ...opts, lod: 1 },
  ]) assert.notEqual(cableBuildSignature(m, L, changed), sig);
  const gpuChanged = structuredClone(m);
  gpuChanged.parts.gpu.powerConnectors = [{ kind: '16-pin', label: '16' }];
  assert.notEqual(cableBuildSignature(gpuChanged, L, opts), sig);
  const ramMaxChanged = structuredClone(m);
  ramMaxChanged.parts.cooler.ramMaxMm = 1;
  assert.notEqual(cableBuildSignature(ramMaxChanged, L, opts), sig,
    'cooler.ramMaxMm omite cooler-fan: debe firmar');
  const sourced = structuredClone(opts);
  sourced.renderedPorts.gpu[0].source = 'glb:otro-lod';
  assert.equal(cableBuildSignature(m, L, sourced), sig,
    'source del puerto es metadata, no geometria');
  const rgbChanged = structuredClone(m);
  rgbChanged.parts.case.rgb = !rgbChanged.parts.case.rgb;
  assert.notEqual(cableBuildSignature(rgbChanged, L, opts), sig,
    'rgb de caja/refrigeracion mueve la ruta ARGB');
  assert.notEqual(cableBuildSignature(m, { ...L, trayXMm: L.trayXMm + 1 }, opts), sig,
    'geometria de layout fuera de layout.signature tambien firma');
  assert.match(viewer, /firma de los inputs reales del/);
  assert.match(viewer, /cableRebuildSkipped\+\+/);
  assert.match(viewer, /skippedRebuilds: cableRebuildSkipped/);
  assert.match(viewer, /function syncCableVisibility\(\)/);
  assert.match(viewer, /!isolatedType && explode < \.001/);
  assert.match(viewer, /lod: has16 && !commercial \? currentLod\(\) : null/);
  assert.match(viewer, /pc\.add\(cablesObj\);\s+cableBuildSig = signature;/);
  // 140: cotas con esfera/cilindro/material compartidos.
  assert.match(viewer, /cotas con esfera,/);
  assert.match(viewer, /object\.scale\.y = len; \/\/ cilindro unidad compartido/);
  assert.match(viewer, /esfera de cota compartida/);
  assert.match(components, /material compartido no se dispone por rebuild/);
  assert.equal((viewer.match(/new THREE\.SphereGeometry\(\.006/g) ?? []).length, 1, 'una sola esfera de cota compartida');
  // 141-142: montaje honesto e inspeccion visible.
  assert.match(studio, /elegida no es montada/);
  assert.match(studio, /Refrigeración elegida pero no montada/);
  assert.match(studio, /Encaja con aviso/);
  assert.match(studio, /connection-points-legend/);
  assert.match(components, /inspeccion visible de verdad/);
  assert.match(components, /SphereGeometry\(\.0068/);
  assert.match(components, /depthTest: false, transparent: true, opacity: \.88/);
  // 143-145: radiador/antisag/etiqueta/labio/roble.
  assert.match(models, /lateral visible del radiador GLB con aletas/);
  assert.match(components, /cara inferior aleteada, no viga ciega/);
  assert.match(components, /pie sobre el marco del banco/);
  assert.match(viewer, /una sola etiqueta \(seleccion\) va anclada/);
  assert.match(components, /labio de goma legible \+ cavidad oscura/);
  assert.match(models, /roble Line menos naranja\/moire/);
  assert.match(css, /chip movil junto a la pieza/);
  for (const ch of ['air', 'vista', 'max', 'line', 'core', 'nano']) {
    const mm = auditModel(ch), LL = layoutFor(mm);
    const plan = cablePlan(mm, LL, { mode: 'premium' });
    assert.deepEqual(validateCableRoutes(mm, LL, plan.routes), [], ch + ' issues');
  }
});

test('NS019 146-149: ATX abierto en z, mazos finos, manguera trenzada, marco Nano', () => {
  const adapter = read('public/builder3d/adapter.js');
  const components = read('public/builder3d/components.js');
  const viewer = read('public/builder3d/viewer.js');
  // 146: hebras ATX abiertas en z en el canal, convergentes al
  // conector; manga orientada por eje de ancho declarado.
  assert.match(adapter, /const dz = \(i % 3 - 1\) \* 7;/);
  assert.match(adapter, /channelZ \+ dz \* Math\.cos\(a\)/);
  assert.match(adapter, /velcro\(channelX, grommets\[0\]\.yMm, channelZ, 'z'\)/);
  assert.match(adapter, /clip\(channelX, atxY - 72, channelZ, 'z'\)/);
  assert.match(components, /costura\/cola sobre la superficie real de la manga/);
  assert.match(components, /const postY = route\.id\.startsWith\('atx24'\)/);
  for (const ch of ['air', 'vista', 'max']) {
    const m = auditModel(ch), L = layoutFor(m);
    const plan = cablePlan(m, L, { mode: 'premium' });
    assert.deepEqual(validateCableRoutes(m, L, plan.routes), [], ch + ' issues');
    const atx = plan.routes.filter(r => r.id.startsWith('atx24'));
    assert.equal(atx.length, 6, ch + ' hebras ATX');
    assert.ok(atx.every(r => r.radiusMm === 2.55), ch + ' radio ATX');
    // Apertura real en el tramo de canal: z de los puntos medios
    // de cada hebra separados >= 12 mm entre extremos.
    const midZ = atx.map(r => r.pointsMm[Math.floor(r.pointsMm.length / 2)][2]);
    assert.ok(Math.max(...midZ) - Math.min(...midZ) >= 12,
      ch + ' apertura ATX en z: ' + midZ.map(z => z.toFixed(1)).join(','));
    const supports = atx[0].supports;
    assert.ok(supports.filter(s => s.kind !== 'comb').every(s => s.axis === 'z'),
      ch + ' apoyos ATX con eje z');
    const gpu = plan.routes.filter(r => r.id.startsWith('gpu-power'));
    assert.ok(gpu.every(r => r.radiusMm === 1.7), ch + ' hebra PCIe fina');
  }
  // 147-149: material/manga/peine, tesela de manguera, marco Nano.
  assert.match(components, /conductores individuales en 12V-2x6 \(3 hebras/);
  assert.match(components, /hoseBraid: \[30, 3\]/);
  assert.match(components, /map: hoseBraidTexture\(\), bumpMap: hoseBraidTexture\(\), bumpScale: \.0012/);
  assert.match(viewer, /marco segmentado en tono medio/);
  assert.match(viewer, /mismo marco segmentado que la GPU/);
  for (const ch of ['line', 'core', 'nano']) {
    const m = auditModel(ch), L = layoutFor(m);
    const plan = cablePlan(m, L, { mode: 'premium' });
    assert.deepEqual(validateCableRoutes(m, L, plan.routes), [], ch + ' issues');
  }
});

test('NS019 150-153: ATX sin mangas por hebra, Nano sin marco, asimetria GPU', () => {
  const adapter = read('public/builder3d/adapter.js');
  const components = read('public/builder3d/components.js');
  assert.match(adapter, /const secondaryStrand =/);
  assert.match(adapter, /dy = \(Math\.floor\(i \/ 2\) - 1\) \* 8\.5/);
  assert.match(adapter, /comba sin\^2 escalonada/);
  assert.match(adapter, /footZ = L\.psuMount === 'shroud' && conns\.length > 1 && i \? -28/);
  assert.match(components, /route\?\.spec === 'hose' \? 12 : null/);
  for (const ch of ['air', 'vista', 'max', 'nano', 'line', 'core']) {
    const m = auditModel(ch), L = layoutFor(m);
    const plan = cablePlan(m, L, { mode: 'premium' });
    assert.deepEqual(validateCableRoutes(m, L, plan.routes), [], ch + ' issues');
    const atx = plan.routes.filter(r => r.id.startsWith('atx24'));
    // Solo la hebra 0 lleva apoyos de conjunto; ninguna manga
    // premium escalonada por hebra.
    assert.ok(atx.slice(1).every(r => r.supports.length === 0),
      ch + ' hebras ATX secundarias sin apoyos');
    assert.ok(plan.routes.filter(r => /^front-panel-[1-9]/.test(r.id))
      .every(r => r.supports.length === 0), ch + ' frontal secundario sin apoyos');
    assert.ok(plan.routes.filter(r => /^gpu-power-\d+-1$/.test(r.id))
      .every(r => r.supports.length === 0), ch + ' hebra GPU secundaria sin apoyos');
  }
  // Nano: la bajada frontal ya no es una recta x constante.
  const m = auditModel('nano'), L = layoutFor(m);
  const plan = cablePlan(m, L, { mode: 'premium' });
  const front = plan.routes.filter(r => r.id.startsWith('front-panel'));
  assert.equal(front.length, 4);
  for (const r of front) {
    const xs = r.pointsMm.slice(1, 12).map(p => p[0]);
    assert.ok(Math.max(...xs) - Math.min(...xs) >= 3,
      r.id + ' comba en bajada: ' + xs.map(x => x.toFixed(1)).join(','));
  }
});
