// «Cómo montar un PC» con las piezas del montaje guardado en este navegador y los
// pasos para ir marcando. Sin montaje, la guía se queda en general.
import {$, mkBtn, node} from './dom-utils.js?v=3.49';
import {loadParts} from './static-page.js?v=3.49';

const buildKey = 'piezaclave-real-v1',
  stepsKey = 'piezaclave-pasos-montaje';
const labels = {
  cpu: 'Procesador',
  gpu: 'Tarjeta gráfica',
  board: 'Placa base',
  ram: 'Memoria RAM',
  ssd: 'Almacenamiento',
  ssd2: '2.ª unidad',
  psu: 'Fuente',
  case: 'Caja',
  cooler: 'Refrigeración'
};
const read = key => {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    return null;
  }
};
const write = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* los pasos se marcan igual, sin guardarse */
  }
};

// Lo que cambia en un paso según la pieza elegida, a partir de sus datos cortos.
export function stepNote(slot, {facts}) {
  if (slot === 'cooler' && /^Líquida/.test(facts))
    return 'La tuya es líquida: ahora va el bloque sobre el procesador; el radiador se atornilla a la caja, como indique su manual.';
  if ((slot === 'ssd' || slot === 'ssd2') && !/NVMe/.test(facts))
    return 'Este disco va con cables: uno de datos SATA a la placa y otro de corriente a la fuente. Se fija en la caja.';
  return '';
}

function setUpSteps(root) {
  const checks = [...root.querySelectorAll('[data-step]')],
    reset = $('#assembly-reset');
  const update = () => {
    const done = checks.filter(check => check.checked);
    $('#assembly-count').textContent = done.length === checks.length ? 'PC montado' : done.length + ' de ' + checks.length + ' pasos';
    $('#assembly-bar').value = done.length;
    reset.hidden = !done.length;
  };
  const save = () => {
    write(
      stepsKey,
      checks.filter(check => check.checked).map(check => check.dataset.step)
    );
    update();
  };
  const stored = read(stepsKey);
  if (Array.isArray(stored)) for (const check of checks) check.checked = stored.includes(check.dataset.step);
  for (const check of checks) check.addEventListener('change', save);
  reset.addEventListener('click', () => {
    for (const check of checks) check.checked = false;
    save();
    checks[0].focus();
  });
  update();
}

function partLink(slot, part) {
  const link = node('a', '', 'assembly-part'),
    copy = node('span');
  link.href = part.href;
  if (part.photo) {
    const photo = node('img');
    photo.alt = '';
    photo.width = photo.height = 48;
    photo.loading = 'lazy';
    photo.referrerPolicy = 'no-referrer';
    photo.addEventListener('error', () => photo.remove());
    photo.src = part.photo;
    link.append(photo);
  }
  copy.append(node('small', labels[slot]), part.name);
  link.append(copy);
  return link;
}

async function showBuild(root) {
  // Lo guardado manda; el enlace de la lista de compra trae los ejemplos sin guardar.
  const build = read(buildKey) ?? Object.fromEntries(new URLSearchParams(location.hash.slice(1))),
    intro = $('#assembly-build');
  const slots = Object.keys(labels).filter(slot => typeof build?.[slot] === 'string' && build[slot] !== '-');
  if (!slots.length) return;
  let parts;
  try {
    parts = new Map((await loadParts()).map(part => [part.id, part]));
  } catch {
    intro.replaceChildren(
      'No se pudieron cargar tus piezas. ',
      mkBtn('Reintentar', 'button muted', '', () => showBuild(root))
    );
    return;
  }
  const chosen = slots.filter(slot => parts.has(build[slot]));
  if (!chosen.length) return;
  for (const step of root.querySelectorAll('[data-types]')) {
    const own = step.dataset.types.split(' ').filter(slot => chosen.includes(slot));
    if (!own.length) continue;
    const box = node('div', '', 'assembly-parts');
    for (const slot of own) box.append(partLink(slot, parts.get(build[slot])));
    for (const slot of own) {
      const note = stepNote(slot, parts.get(build[slot]));
      if (note) box.append(node('p', note));
    }
    step.querySelector('label').after(box);
  }
  const edit = node('a', 'Cambiar piezas');
  edit.href = '/#real-builder';
  const missing = Object.keys(labels).filter(slot => slot !== 'ssd2' && !chosen.includes(slot));
  intro.replaceChildren(
    missing.length
      ? 'Con las piezas de tu montaje. Te falta elegir: ' + missing.map(slot => labels[slot].toLowerCase()).join(', ') + '. '
      : 'Con las piezas de tu montaje. ',
    edit
  );
}

if (typeof document !== 'undefined' && $('#assembly')) {
  setUpSteps($('#assembly'));
  showBuild($('#assembly'));
}
