// Diagnóstico ABS-023 de fallos de cableado (solo lectura sobre el worktree).
const root = process.argv[2] || new URL('../../', import.meta.url).pathname.replace(/\/$/, '');
const ad = await import('file://' + (root.startsWith('/') ? '' : '/') + root + '/public/builder3d/adapter.js');
const { realProducts, realStarter } = await import('file://' + (root.startsWith('/') ? '' : '/') + root + '/public/real-catalog.js');
const { selectionToModel, layoutFor, planCables, cableRoutes, validateCableRoutes } = ad;

const part = (id, type, model, spec) => ({ id, type, model, spec });
function modelFor({ form = 'ATX', gpu, cooler, ramModules = 2, ramH = 44, ssd = 'NVMe 2280', modular = 'modular', exact = false }) {
  const parts = {
    cpu: part('c', 'cpu', 'CPU AM5', { socket: 'AM5' }),
    gpu: gpu ? part('g', 'gpu', gpu.model ?? 'GPU', gpu.spec) : null,
    board: part('b', 'board', 'Placa', { form, socket: 'AM5', memory: 'DDR5', dimmSlots: 4, sataPorts: 4 }),
    ram: part('r', 'ram', 'RAM RGB', { memory: 'DDR5', moduleCount: ramModules, heightMm: ramH, capacityGb: 32 }),
    ssd: part('s', 'ssd', 'SSD', { storage: ssd, capacity: '1 TB' }),
    psu: part('p', 'psu', 'Fuente', { watts: 750, form: 'ATX', length: 140, modular }),
    case: part('k', 'case', 'Caja Mesh', { forms: ['ATX', 'mATX', 'Mini-ITX'], maxGpu: 405, maxCooler: 170, radiatorMounts: { front: [240, 360], top: [240, 360] },
      ...(exact ? { enclosureDims: { widthMm: 230, heightMm: 470, depthMm: 465 } } : {}) }),
    cooler: part('h', 'cooler', 'Cooler', cooler),
  };
  const selection = Object.fromEntries(Object.keys(parts).map(k => [k, parts[k] ? k : '-']));
  return selectionToModel(selection, id => parts[id]);
}
const GPU330 = { spec: { length: 330, height: 140, thickness: 62, connector: '2x8-pin' } };
const COOL360 = { radiatorClass: 360, radiatorLength: 397, radiatorWidth: 120, radiatorThickness: 27, radiatorFanThickness: 25 };

// [5] subida vertical gpu-power
{
  const model = modelFor({ gpu: GPU330, cooler: COOL360, ssd: 'SATA 2.5' });
  const L = layoutFor(model);
  const r = cableRoutes(model, L).find(x => x.id === 'gpu-power-0-0');
  const rise = r.pointsMm.filter(p => p[1] > L.shroudTopMm + 8 && p[1] < L.gpuSlotYMm + 10);
  console.log('[5] gpuSlotY', L.gpuSlotYMm, 'shroudTop', L.shroudTopMm, 'supports', r.supports?.length,
    'rise', rise.length, 'z-range', Math.round(Math.max(...rise.map(p => p[2])) - Math.min(...rise.map(p => p[2]))),
    'z', rise.map(p => Math.round(p[2])));
}
// [6] fittings en planCables con radiador
{
  const m = modelFor({ form: 'ATX', gpu: GPU330, cooler: COOL360, ramModules: 4, ramH: 58 });
  m.parts.psu.dims.lengthMm = 160;
  const L = layoutFor(m);
  const plan = planCables(m, L);
  console.log('[6] routes con fittings:', plan.routes.filter(r => r.fittings?.length).map(r => r.id + ':' + r.fittings.length),
    '| omitted:', JSON.stringify(plan.omitted));
}
// [10] realStarter
{
  const products = new Map(realProducts.map(p => [p.id, p]));
  const model = selectionToModel(realStarter, id => products.get(id)), L = layoutFor(model);
  const plan = planCables(model, L);
  console.log('[10] shell', JSON.stringify(L.shell), 'routes', plan.routes.length,
    'gpu-power?', plan.routes.filter(r => r.id.startsWith('gpu-power')).map(r => r.id),
    'omitted', JSON.stringify(plan.omitted));
  const issues = validateCableRoutes(model, L).slice(0, 6).map(i => i.route + ':' + i.kind + '@' + i.detail);
  console.log('[10] issues', JSON.stringify(issues));
}
// [17] GLB exacto AIO 360
{
  const FULL = { cpu: 'ejemplo-cpu-am5-glb', gpu: 'ejemplo-gpu-249-glb', board: 'ejemplo-placa-atx-glb',
    ram: 'ejemplo-ram-ddr5-glb', ssd: 'ejemplo-ssd-m2-glb', psu: 'ejemplo-fuente-atx-glb', cooler: 'ejemplo-aio360-glb', case: 'ejemplo-caja-atx-glb' };
  const products = new Map(realProducts.map(p => [p.id, p]));
  // fallback: el test usa su propio modelOf; aquí solo se muestra el shell resultante
  console.log('[17] (ver test) FULL=', Object.keys(FULL).length);
}
