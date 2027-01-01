// /cuello-de-botella/: el formulario y el resultado. Los datos vienen en la
// propia página, generados con el mismo motor que usa la portada.
import {$, node, extLink} from './dom-utils.js?v=3.49';
import {bottleneck, verdictText} from './bottleneck.js?v=3.49';

const limitLabels = {
  cpu: 'Posible límite CPU',
  gpu: 'Posible límite GPU',
  even: 'Referencias próximas',
  context: 'Condiciones distintas',
  measured: 'Medición directa'
};

export function createCalculator(doc = document) {
  const data = JSON.parse($('#bottleneck-data').textContent),
    cpuField = $('#bottleneck-cpu'),
    gpuField = $('#bottleneck-gpu'),
    out = $('#bottleneck-result'),
    cpus = new Map(data.cpus.map(cpu => [cpu.id, cpu])),
    radios = [...doc.querySelectorAll('input[name="bottleneck-resolution"]')],
    resolution = () => radios.find(radio => radio.checked).value;

  // Lo que venga en la dirección manda; si no, el montaje guardado en este navegador.
  function initial() {
    const params = new URLSearchParams(doc.location.search);
    let stored = null;
    if (!params.has('cpu') && !params.has('gpu'))
      try {
        stored = JSON.parse(doc.defaultView.localStorage.getItem('piezaclave-real-v1'));
      } catch {
        /* sin almacenamiento */
      }
    const cpu = params.get('cpu') ?? stored?.cpu,
      gpu = params.get('gpu') ?? stored?.gpu,
      model = data.gpuParts[gpu] ?? gpu;
    if (cpus.has(cpu)) cpuField.value = cpu;
    if (data.gpus[model]) gpuField.value = model;
    const wanted = radios.find(radio => radio.value === params.get('res'));
    if (wanted) wanted.checked = true;
    // Venir con una pieza sin pruebas no puede quedar en silencio.
    return [params.get('cpu') && !cpuField.value && 'procesador', params.get('gpu') && !gpuField.value && 'gráfica'].filter(Boolean);
  }

  function source(label, fps, quality, from) {
    const item = node('p'),
      detail = node('small', quality + ' · ');
    detail.append(extLink(from.label, from.url));
    item.append(node('span', label), node('strong', fps + ' FPS'), detail);
    return item;
  }

  function render(missing = []) {
    const cpu = cpus.get(cpuField.value),
      model = gpuField.value;
    if (!cpu || !model) {
      out.replaceChildren(
        node(
          'p',
          missing.length
            ? 'No tenemos pruebas de juegos de tu ' + missing.join(' ni de tu ') + '. Elige en la lista las que sí están medidas.'
            : 'Elige tu gráfica y tu procesador para consultar mediciones y referencias comparables.'
        )
      );
      return;
    }
    const chosen = resolution(),
      result = bottleneck(data, cpu.id, model, chosen),
      {title, text} = verdictText(result, cpu.name, model, chosen),
      box = node('div', '', 'bottleneck-verdict');
    box.dataset.verdict = result.warning ? 'warning' : result.verdict;
    box.append(node('h2', title), node('p', text));
    if (cpu.via) box.append(node('p', 'Medido con el ' + cpu.viaName + ', el mismo procesador en otra versión.', 'bottleneck-note'));
    const goal = 'auto',
      upgrade = node('a', 'Explorar mejoras con precio', 'button');
    upgrade.href = '/?' + new URLSearchParams({mejorar: goal, 'mi-cpu': cpu.id, 'mi-gpu': data.gpus[model]});
    const actions = node('div', '', 'static-actions');
    actions.append(upgrade);
    box.append(actions);
    const list = node('ul', '', 'bottleneck-games');
    for (const row of result.rows) {
      const item = node('li'),
        head = node('div', '', 'bottleneck-game');
      item.dataset.limit = row.limit;
      head.append(node('h3', row.game), node('span', limitLabels[row.limit]));
      if (row.measured)
        item.append(
          head,
          source(
            'CPU y GPU medidas juntas',
            row.average,
            row.resolution + ' · ' + row.quality + ' · ' + row.lowLabel + ': ' + row.low + ' FPS',
            row.source
          )
        );
      else
        item.append(
          head,
          source('Prueba de CPU', row.cpu, row.cpuResolution + ' · ' + row.cpuReferenceGpu + ' · ' + row.cpuQuality, row.cpuSource),
          source('Prueba de GPU', row.gpu, row.gpuResolution + ' · ' + row.gpuReferenceCpu + ' · ' + row.gpuQuality, row.gpuSource)
        );
      list.append(item);
    }
    out.replaceChildren(box, ...(result.rows.length ? [list] : []));
  }

  function update() {
    const params = new URLSearchParams();
    if (cpuField.value) params.set('cpu', cpuField.value);
    if (gpuField.value) params.set('gpu', gpuField.value);
    params.set('res', resolution());
    doc.defaultView.history.replaceState(null, '', doc.location.pathname + '?' + params);
    render();
  }

  const missing = initial();
  for (const field of [cpuField, gpuField, ...radios]) {
    field.disabled = false;
    field.addEventListener('change', update);
  }
  render(missing);
}

if (typeof document !== 'undefined' && $('#bottleneck-data')) createCalculator();
