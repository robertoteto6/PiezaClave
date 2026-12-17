// NS029 · Motor puro de circuito de refrigeración líquida personalizada.
// Grafo de componentes y puertos: detecta circuitos abiertos, puertos
// sin conectar y piezas ausentes. NO simula térmica, presión ni caudal:
// esos valores se devuelven como null con `notSimulated: true`.

export const CUSTOM_LOOP_VERSION = '1.0.0';
export const NOT_SIMULATED = Object.freeze(['termica', 'presion', 'caudal']);

// Puertos por defecto de cada tipo de nodo. `required` = debe quedar
// conectado (o tapado explícitamente con `capped: true` en el puerto).
const P = (id, role, required = true) => Object.freeze({ id, role, required });
export const LOOP_NODE_KINDS = Object.freeze({
  deposito: Object.freeze({ label: 'Depósito', ports: Object.freeze([P('in', 'in'), P('out', 'out'), P('fill', 'fill', false)]) }),
  'bomba-d5': Object.freeze({ label: 'Bomba D5', ports: Object.freeze([P('in', 'in'), P('out', 'out')]) }),
  'bomba-ddc': Object.freeze({ label: 'Bomba DDC', ports: Object.freeze([P('in', 'in'), P('out', 'out')]) }),
  'deposito-bomba': Object.freeze({ label: 'Depósito con bomba', ports: Object.freeze([P('in', 'in'), P('out', 'out'), P('fill', 'fill', false)]) }),
  radiador: Object.freeze({ label: 'Radiador', ports: Object.freeze([P('in', 'inout'), P('out', 'inout')]) }),
  'bloque-cpu': Object.freeze({ label: 'Bloque CPU', ports: Object.freeze([P('in', 'in'), P('out', 'out')]) }),
  'bloque-gpu': Object.freeze({ label: 'Bloque GPU', ports: Object.freeze([P('in', 'in'), P('out', 'out')]) }),
  distro: Object.freeze({ label: 'Placa de distribución', ports: Object.freeze([
    P('pump-out', 'out'), P('pump-in', 'in'), P('cpu-in', 'inout', false),
    P('cpu-out', 'inout', false), P('gpu-in', 'inout', false),
    P('gpu-out', 'inout', false), P('rad-in', 'inout', false),
    P('rad-out', 'inout', false), P('drain', 'drain', false), P('fill', 'fill', false),
  ]) }),
  racor: Object.freeze({ label: 'Racor', ports: Object.freeze([P('a', 'inout'), P('b', 'inout')]) }),
  'tubo-rigido': Object.freeze({ label: 'Tubo rígido', ports: Object.freeze([P('a', 'inout'), P('b', 'inout')]) }),
  'tubo-flexible': Object.freeze({ label: 'Tubo flexible', ports: Object.freeze([P('a', 'inout'), P('b', 'inout')]) }),
  drenaje: Object.freeze({ label: 'Válvula de drenaje', ports: Object.freeze([P('in', 'in'), P('out', 'drain', false)]) }),
  sensor: Object.freeze({ label: 'Sensor en línea', ports: Object.freeze([P('a', 'inout'), P('b', 'inout')]) }),
});
export const TUBE_TYPES = Object.freeze(['rigido', 'flexible']);
const PUMP_KINDS = ['bomba-d5', 'bomba-ddc', 'deposito-bomba'];
const RESERVOIR_KINDS = ['deposito', 'deposito-bomba', 'distro'];
const BLOCK_KINDS = ['bloque-cpu', 'bloque-gpu'];

const isObj = v => v != null && typeof v === 'object' && !Array.isArray(v);

// Normaliza nodos/aristas sin mutar la entrada. Las aristas son tubos
// entre puertos: { id, from:{node,port}, to:{node,port}, tube }.
export function createLoopGraph({ nodes = [], edges = [] } = {}) {
  const normNodes = nodes.map(n => {
    const kind = LOOP_NODE_KINDS[n?.kind] ? n.kind : null;
    const declared = Array.isArray(n?.ports) ? n.ports : null;
    const ports = (declared ?? LOOP_NODE_KINDS[kind]?.ports ?? []).map(p => ({
      id: p.id, role: p.role ?? 'inout',
      required: p.required !== false, capped: p.capped === true,
    }));
    return { id: n?.id ?? null, kind, label: n?.label ?? LOOP_NODE_KINDS[kind]?.label ?? null, ports };
  });
  const normEdges = edges.map(e => ({
    id: e?.id ?? null,
    from: isObj(e?.from) ? { node: e.from.node, port: e.from.port } : null,
    to: isObj(e?.to) ? { node: e.to.node, port: e.to.port } : null,
    tube: TUBE_TYPES.includes(e?.tube) ? e.tube : null,
  }));
  return Object.freeze({
    nodes: Object.freeze(normNodes), edges: Object.freeze(normEdges),
  });
}

const key = (node, port) => `${node}::${port}`;

// Diagnóstico estructural completo del circuito.
export function diagnoseLoop(graph) {
  const g = isObj(graph) && Array.isArray(graph.nodes) ? graph : createLoopGraph(graph ?? {});
  const issues = [];
  const err = (code, detail) => issues.push({ code, severity: 'error', detail });
  const warn = (code, detail) => issues.push({ code, severity: 'aviso', detail });

  const byId = new Map();
  for (const n of g.nodes) {
    if (!n.id) err('nodo-sin-id', 'Hay un nodo sin id');
    else if (byId.has(n.id)) err('nodo-duplicado', `Id de nodo duplicado: ${n.id}`);
    else byId.set(n.id, n);
    if (!n.kind) err('tipo-desconocido', `Tipo de nodo no admitido en ${n.id ?? '(sin id)'}`);
  }

  // Uso de puertos: cada puerto admite una sola conexión.
  const portUse = new Map();
  const adjacency = new Map([...byId.keys()].map(id => [id, new Set()]));
  for (const e of g.edges) {
    if (!e.from || !e.to) { err('arista-incompleta', `Arista ${e.id ?? ''} sin extremos`); continue; }
    if (!e.tube) warn('tubo-sin-tipo', `Arista ${e.id ?? ''}: tipo de tubo no declarado (rígido/flexible)`);
    for (const end of [e.from, e.to]) {
      const node = byId.get(end.node);
      if (!node) { err('nodo-inexistente', `La arista ${e.id ?? ''} apunta a ${end.node}, que no existe`); continue; }
      if (!node.ports.some(p => p.id === end.port))
        err('puerto-inexistente', `${end.node} no tiene puerto ${end.port}`);
      const k = key(end.node, end.port);
      if (portUse.has(k)) err('puerto-doble', `Puerto ${k} conectado dos veces`);
      portUse.set(k, e.id);
    }
    if (e.from.node === e.to.node)
      err('auto-conexion', `Arista ${e.id ?? ''} conecta ${e.from.node} consigo mismo`);
    if (adjacency.has(e.from.node) && adjacency.has(e.to.node)) {
      adjacency.get(e.from.node).add(e.to.node);
      adjacency.get(e.to.node).add(e.from.node);
    }
  }

  // Puertos requeridos sin conectar ni tapar = circuito abierto.
  const unconnectedPorts = [];
  for (const n of g.nodes)
    for (const p of n.ports)
      if (p.required && !p.capped && !portUse.has(key(n.id, p.id))) {
        unconnectedPorts.push({ node: n.id, port: p.id, role: p.role });
        err('puerto-sin-conectar', `${n.label ?? n.id}: puerto ${p.id} sin conectar ni tapar`);
      }

  // Componentes conexas (solo nodos del circuito, no racores sueltos).
  const seen = new Set(), components = [];
  for (const id of byId.keys()) {
    if (seen.has(id)) continue;
    const stack = [id], comp = [];
    while (stack.length) {
      const cur = stack.pop();
      if (seen.has(cur)) continue;
      seen.add(cur); comp.push(cur);
      for (const nb of adjacency.get(cur) ?? []) stack.push(nb);
    }
    components.push(comp);
  }
  const wired = components.filter(c => c.length > 1 || g.edges.some(e => e.from?.node === c[0]));
  if (wired.length > 1)
    err('circuitos-separados', `Hay ${wired.length} grupos desconectados entre sí`);
  for (const c of components)
    if (c.length === 1 && !g.edges.some(e => e.from?.node === c[0] || e.to?.node === c[0]))
      warn('nodo-suelto', `${c[0]} no está conectado a nada`);

  // Un circuito cerrado simple: un solo grupo, sin puertos abiertos y
  // cada nodo del grupo con grado >= 2 (entra y sale).
  const degree = id => g.edges.filter(e => e.from?.node === id || e.to?.node === id).length;
  const mainGroup = wired[0] ?? [];
  const deadEnds = mainGroup.filter(id => degree(id) < 2);
  for (const id of deadEnds)
    err('circuito-abierto', `${id} es un extremo muerto: el circuito no cierra`);
  const closed = wired.length === 1 && unconnectedPorts.length === 0
    && deadEnds.length === 0 && mainGroup.length >= 3;

  // Piezas mínimas de un loop funcional.
  const kinds = new Set(g.nodes.map(n => n.kind));
  if (!PUMP_KINDS.some(k => kinds.has(k))) err('sin-bomba', 'Falta bomba (D5, DDC o depósito con bomba)');
  if (!RESERVOIR_KINDS.some(k => kinds.has(k))) warn('sin-deposito', 'Sin depósito ni distro: llenado y purga muy difíciles');
  if (!kinds.has('radiador')) err('sin-radiador', 'Falta radiador: el calor no sale del circuito');
  if (!BLOCK_KINDS.some(k => kinds.has(k))) err('sin-bloque', 'Falta bloque de CPU o GPU');
  const hasDrain = kinds.has('drenaje')
    || g.nodes.some(n => n.ports.some(p => p.role === 'drain' && portUse.has(key(n.id, p.id))));
  if (!hasDrain) warn('sin-drenaje', 'Sin punto de drenaje: vaciar el circuito será un problema');

  return {
    closed, issues, unconnectedPorts, components: wired,
    checkpoints: loopCheckpoints(g, { hasDrain }),
    // Explícito: este motor no simula física.
    simulation: { thermal: null, pressure: null, flow: null, notSimulated: [...NOT_SIMULATED] },
    status: issues.some(i => i.severity === 'error') ? 'incompleto'
      : issues.length ? 'con-avisos' : 'cerrado',
  };
}

// Puntos de control de montaje derivados solo de lo declarado.
export function loopCheckpoints(graph, { hasDrain = null } = {}) {
  const g = isObj(graph) && Array.isArray(graph.nodes) ? graph : createLoopGraph(graph ?? {});
  const kinds = new Set(g.nodes.map(n => n.kind));
  const drain = hasDrain ?? (kinds.has('drenaje')
    || g.nodes.some(n => n.ports.some(p => p.role === 'drain')));
  const tubeTypes = new Set(g.edges.map(e => e.tube).filter(Boolean));
  return [
    { id: 'prueba-fugas', label: 'Prueba de fugas antes de encender', applies: true },
    { id: 'llenado', label: 'Punto de llenado accesible',
      applies: RESERVOIR_KINDS.some(k => kinds.has(k)) },
    { id: 'drenaje', label: 'Drenaje en el punto bajo del circuito', applies: drain },
    { id: 'purga', label: 'Purga de aire tras el llenado', applies: true },
    { id: 'racores-rigido', label: 'Racores compatibles con tubo rígido (diámetro exacto)',
      applies: tubeTypes.has('rigido') },
    { id: 'racores-flexible', label: 'Racores de compresión para tubo flexible',
      applies: tubeTypes.has('flexible') },
    { id: 'bomba-no-seco', label: 'Nunca arrancar la bomba en seco',
      applies: PUMP_KINDS.some(k => kinds.has(k)) },
  ].filter(c => c.applies);
}

// Fixtures sintéticos de laboratorio (no son productos ni medidas).
export const SYNTHETIC_LOOP_FIXTURE = Object.freeze(createLoopGraph({
  nodes: [
    { id: 'dep', kind: 'deposito-bomba' },
    { id: 'rad', kind: 'radiador' },
    { id: 'cpu', kind: 'bloque-cpu' },
    { id: 'gpu', kind: 'bloque-gpu' },
    { id: 'dren', kind: 'drenaje' },
  ],
  edges: [
    { id: 'e1', from: { node: 'dep', port: 'out' }, to: { node: 'rad', port: 'in' }, tube: 'rigido' },
    { id: 'e2', from: { node: 'rad', port: 'out' }, to: { node: 'cpu', port: 'in' }, tube: 'rigido' },
    { id: 'e3', from: { node: 'cpu', port: 'out' }, to: { node: 'gpu', port: 'in' }, tube: 'flexible' },
    { id: 'e4', from: { node: 'gpu', port: 'out' }, to: { node: 'dren', port: 'in' }, tube: 'flexible' },
    { id: 'e5', from: { node: 'dren', port: 'out' }, to: { node: 'dep', port: 'in' }, tube: 'flexible' },
  ],
}));
export const SYNTHETIC_OPEN_LOOP_FIXTURE = Object.freeze(createLoopGraph({
  nodes: [{ id: 'dep', kind: 'deposito' }, { id: 'cpu', kind: 'bloque-cpu' }],
  edges: [{ id: 'e1', from: { node: 'dep', port: 'out' }, to: { node: 'cpu', port: 'in' }, tube: 'flexible' }],
}));
