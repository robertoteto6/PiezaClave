import {realById, realClearances, gpuPowerEvidence} from './real-catalog-core.js?v=3.49';
import {node} from './dom-utils.js?v=3.49';

// «Todo encaja» con sus motivos, en lenguaje normal. Solo da por buena una fila
// si se han comparado datos de las dos piezas; lo demás queda «por mirar».
const rowOf = ({types, message}) =>
  /USB-C/.test(message)
    ? 'case'
    : types.some(type => type.startsWith('ssd')) || /SATA|M\.2/.test(message)
      ? 'ssd'
      : types.includes('case')
        ? 'case'
        : types.includes('ram') || /\bRAM\b/.test(message)
          ? types.includes('cooler')
            ? 'case'
            : 'ram'
          : types.includes('psu')
            ? 'psu'
            : types.includes('cooler')
              ? 'cooler'
              : 'cpu';

export function fitChecks(selection, {issueDetails, warningDetails}) {
  const spec = type => realById.get(selection[type])?.spec;
  const [cpu, gpu, board, ram, ssd, psu, box, cooler] = ['cpu', 'gpu', 'board', 'ram', 'ssd', 'psu', 'case', 'cooler'].map(spec);
  const spaces = realClearances(selection, {gpuDimensions: true}).filter(({type}) => spec(type));
  const inside = [board && 'la placa', gpu && 'la gráfica', cooler && 'la refrigeración', psu && 'la fuente'].filter(Boolean);
  // [clave, título, hay dos piezas que comparar, dato comprobado (o vacío)]
  const rows = [
    ['cpu', 'Procesador y placa', cpu && board, cpu?.socket === board?.socket && 'Usan el mismo socket, ' + cpu?.socket],
    ['ram', 'Memoria RAM', ram && board, ram?.memory === board?.memory && 'Es ' + ram?.memory + ', la que usa la placa'],
    ['ssd', 'Almacenamiento', ssd && board, ssd?.storage && 'La placa tiene conexión para él'],
    [
      'case',
      'Espacio en la caja',
      box && inside.length,
      spaces.every(({marginMm}) => marginMm >= 0 && marginMm !== null) &&
        (inside.length > 1 ? 'Caben ' + inside.slice(0, -1).join(', ') + ' y ' + inside.at(-1) : 'Cabe ' + inside[0])
    ],
    ['cooler', 'Refrigeración', cooler && cpu, cooler?.sockets?.includes(cpu?.socket) && 'Se puede montar en este procesador'],
    [
      'psu',
      'Fuente',
      psu && gpu,
      psu?.watts >= gpu?.psuMin &&
        !['mismatch', 'unknown'].includes(gpuPowerEvidence(gpu.connector, psu)) &&
        psu.watts + ' W, y la gráfica pide ' + gpu.psuMin + ' W'
    ]
  ];
  const issues = new Set(issueDetails.map(rowOf)),
    warnings = new Set(warningDetails.map(rowOf));
  const checks = rows
    .filter(([, , both]) => both)
    .map(([key, title, , proof]) =>
      issues.has(key)
        ? {key, title, level: 'issue', text: 'No encaja'}
        : warnings.has(key)
          ? {key, title, level: 'pending', text: 'Te falta mirar algo'}
          : proof
            ? {key, title, level: 'ok', text: proof}
            : {key, title, level: 'pending', text: 'Falta un dato para saberlo'}
    );
  return checks;
}

const marks = {ok: '✓', pending: '?', issue: '!'};
export function fitList(selection, checks) {
  const list = node('ul', '', 'fit-list');
  list.setAttribute('role', 'list');
  for (const {title, level, text} of fitChecks(selection, checks)) {
    const item = node('li'),
      mark = node('span', marks[level], 'fit-mark');
    mark.setAttribute('aria-hidden', 'true');
    item.dataset.level = level;
    item.append(mark, node('strong', title), node('span', text));
    list.append(item);
  }
  return list.children.length ? list : '';
}
