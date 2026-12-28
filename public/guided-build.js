import {categories} from './builder-common.js?v=3.49';
import {
  emptySlot,
  nominalStorageGb,
  realById,
  realCandidateChecker,
  realChecks,
  realProducts,
  realSlotsFor
} from './real-catalog-core.js?v=3.49';
import {loadPublishedPrices, pricesFailed, pricesFor, summarizeBuildPrices} from './price-view.js?v=3.49';
import {priceGaps} from './real-price-view.js?v=3.49';
import {platformOfCpu, pricedCatalog, graphicsForPlatform} from './budget-proposal.js?v=3.49';
import {gpuSummaryOf, partFacts} from './part-facts.js?v=3.49';
import {$, mkBtn, node, setText} from './dom-utils.js?v=3.49';

// «Montar desde cero», pieza a pieza: tres opciones con oferta que encajan con
// lo ya elegido, de menos a más, y el total sumando. Se carga al empezar.
const white = part => /\b(?:white|blanc[oa]|snow)\b/i.test(part.model);
const fans = part => /(?:^|\D)[2-9] ventiladores/.test(part.summary);
const wifi = part => /^Wi-Fi/.test(part.spec.wifi ?? '');
const wattsFor = build => Math.max(550, realById.get(build.gpu)?.spec.psuMin ?? 0);
const mainBoard = part => /B[5-8][56]0|[XZ][5-8][79]0/.test(part.model);
const kit = gb => part =>
  part.spec.moduleCount === 2 && part.spec.capacityGb === gb && part.spec.testedMt >= (part.spec.memory === 'DDR5' ? 5600 : 3200);
const fastDisk = gb => part =>
  part.spec.storage === 'NVMe 2280' && /PCIe [45]/.test(part.summary) && Math.abs(nominalStorageGb(part) - gb) <= gb * 0.05;
const psu = (extra, quality) => (part, build) =>
  part.spec.form === 'ATX' && part.spec.watts >= wattsFor(build) + extra && quality.test(part.spec.efficiency ?? '');
const air = height => part => !part.spec.radiatorClass && part.spec.height >= height;
const airflowCase = part => part.spec.psuForm === 'ATX' && fans(part);

// Cada paso: qué se elige, para qué sirve y sus tres opciones. De cada opción se
// enseña la más barata que cumple su regla; `base` vale para completar huecos.
export const guideSteps = [
  {
    slot: 'cpu',
    title: 'Elige el procesador',
    why: 'Es el cerebro del PC.',
    base: part => /^(?:Ryzen [579] [579]\d00|Core i[57]-1[2-4]|Core Ultra [57] )/.test(part.model),
    options: [
      ['Para empezar', part => /^Ryzen 5 5600(?!G)/.test(part.model)],
      ['Equilibrado', part => /^Ryzen 5 [79]600/.test(part.model)],
      ['Para jugar a tope', part => /^Ryzen 7 [79]800X3D/.test(part.model)]
    ]
  },
  {
    slot: 'board',
    title: 'Elige la placa base',
    why: 'Une todas las piezas.',
    base: mainBoard,
    options: [
      ['Económica', mainBoard],
      ['Con wifi', part => mainBoard(part) && wifi(part)],
      ['Con wifi y más conexiones', part => mainBoard(part) && wifi(part) && part.spec.form === 'ATX' && part.spec.nvmeSlots >= 3]
    ]
  },
  {
    slot: 'ram',
    title: 'Elige la memoria',
    why: '32 GB van sobrados para jugar.',
    base: part => kit(part.spec.capacityGb)(part) && part.spec.capacityGb >= 16,
    options: [
      ['Suficiente', kit(16)],
      ['Recomendada', kit(32)],
      ['Para edición y 3D', kit(64)]
    ]
  },
  {
    slot: 'gpu',
    title: 'Elige la gráfica',
    why: 'Es lo que más se nota al jugar.',
    // De todas las que corresponden al procesador: la más barata, la más
    // potente y una intermedia.
    base: (part, build) => graphicsForPlatform(platformOfCpu(realById.get(build.cpu))).some(rule => rule(part)),
    ladder: ['Económica', 'Equilibrada', 'La más potente'],
    options: build => graphicsForPlatform(platformOfCpu(realById.get(build.cpu))).map(rule => ['', rule])
  },
  {
    slot: 'ssd',
    title: 'Elige el disco',
    why: 'En 1 TB caben unos diez juegos grandes.',
    base: part => part.spec.storage === 'NVMe 2280' && nominalStorageGb(part) >= 500,
    options: [
      ['Lo justo', fastDisk(500)],
      ['Recomendado', fastDisk(1000)],
      ['Para muchos juegos', fastDisk(2000)]
    ]
  },
  {
    slot: 'case',
    title: 'Elige la caja',
    why: 'En todas estas caben tus piezas.',
    base: airflowCase,
    options: [
      ['Económica', airflowCase],
      ['Blanca', part => airflowCase(part) && white(part)],
      ['Con más espacio', part => airflowCase(part) && part.spec.maxGpu >= 380 && part.spec.maxCooler >= 170]
    ]
  },
  {
    slot: 'cooler',
    title: 'Elige el disipador',
    why: 'Mantiene fresco el procesador.',
    base: air(120),
    options: [
      ['Económico', air(150)],
      ['Blanco', part => air(150)(part) && white(part)],
      ['Doble torre', part => air(150)(part) && /doble torre|torre doble|dos torres/i.test(part.summary)]
    ]
  },
  {
    slot: 'psu',
    title: 'Elige la fuente',
    why: 'Todas cubren lo que pide tu gráfica.',
    base: psu(0, /Bronze|Silver|Gold|Platinum/),
    options: [
      ['Suficiente', psu(0, /Bronze|Silver|Gold|Platinum/)],
      ['Más eficiente', psu(0, /Gold|Platinum/)],
      ['Con margen para ampliar', psu(150, /Gold|Platinum/)]
    ]
  }
];
const slots = guideSteps.map(({slot}) => slot);
const filled = (build, slot) => (build[slot] ?? emptySlot) !== emptySlot;

// Hasta tres opciones para un paso, de la más barata a la más cara.
export function stepOptions(build, step, priced) {
  const {slot, options, ladder, base: usual = () => false} = guideSteps[step],
    // Al volver atrás manda lo elegido antes de este paso, no lo de después.
    around = filled(build, slot) ? Object.fromEntries(slots.map((key, i) => [key, i < step ? build[key] : emptySlot])) : build,
    check = realCandidateChecker(around),
    checked = new Map(),
    pool = priced[slot] ?? [];
  // En la caja elegida tiene que caber después alguna fuente y algún disipador.
  const leavesRoom = id =>
    slot !== 'case' ||
    guideSteps.slice(step + 1).every(({slot: later, base}) => {
      if (filled(around, later)) return true;
      const inside = {...around, case: id},
        works = realCandidateChecker(inside);
      return (priced[later] ?? []).some(({part}) => base(part, inside) && works(part.id)?.passes);
    });
  const fits = ({part: {id}}) => {
    if (!checked.has(id)) checked.set(id, Boolean(check(id)?.passes && leavesRoom(id)));
    return checked.get(id);
  };
  let found = [];
  const unused = entry => !found.some(({part}) => part === entry.part);
  for (const [label, rule] of typeof options === 'function' ? options(build) : options) {
    const entry = pool.find(option => unused(option) && rule(option.part, build) && fits(option));
    if (entry) found.push({label, ...entry});
  }
  if (ladder) {
    // Fuera las que cuestan más que otra más potente.
    found = found.filter(({total}, i) => found.slice(i + 1).every(better => better.total > total));
    if (found.length > 3) found = [found[0], found[Math.floor(found.length / 2)], found.at(-1)];
    found = found.map((entry, i) => ({...entry, label: ladder[i && i === found.length - 1 ? 2 : i]}));
  }
  // Si a una regla no le queda oferta, se completa con otras que encajan.
  for (const entry of pool) {
    if (found.length >= 3) break;
    if (unused(entry) && usual(entry.part, build) && fits(entry)) found.push({label: '', ...entry});
  }
  return found.sort((a, b) => a.total - b.total);
}

const boardFor = (cpu, ram) =>
  realProducts.some(({type, spec}) => type === 'board' && spec?.socket === cpu.spec.socket && spec.memory === ram.spec.memory);

// Pone la pieza y quita las de pasos posteriores que dejan de encajar con ella.
export function choosePart(build, step, id) {
  const slot = slots[step],
    dropped = [];
  let next = {...build, [slot]: id};
  const drop = later => {
    next = {...next, [later]: emptySlot};
    dropped.push(later);
  };
  for (;;) {
    const later = realChecks(next, {includeIssueDetails: true})
      .issueDetails.filter(({types}) => types.includes(slot))
      .flatMap(({types}) => types)
      .find(type => slots.indexOf(type) > step);
    if (!later) break;
    drop(later);
  }
  // Sin placa que las una, el procesador nuevo y la memoria no servirían juntos.
  const [cpu, ram] = [next.cpu, next.ram].map(key => realById.get(key));
  if (dropped.includes('board') && cpu && ram && !boardFor(cpu, ram)) drop('ram');
  return {next, dropped};
}

export function createGuidedBuild({
  partName,
  eur,
  partPhoto,
  makeSlotIcon,
  getChosen,
  setSelection,
  loadCatalog,
  seeAll,
  openShopping,
  openReview,
  open,
  close
}) {
  const box = $('#guided-content'),
    title = $('#dc-modal-title'),
    money = cents => eur.format(cents / 100);
  let step = 0,
    priceTime = 0,
    ready = false,
    failed = false,
    skipped = new Set(),
    note = '';
  const firstEmpty = (from = 0) => {
    const chosen = getChosen(),
      open = slots.map((slot, i) => i).filter(i => !filled(chosen, slots[i]) && !skipped.has(slots[i]));
    return open.find(i => i >= from) ?? open[0] ?? slots.length;
  };

  function photo(part) {
    const frame = node('span', '', 'guided-frame'),
      icon = makeSlotIcon(part.type),
      image = partPhoto(part, 'guided-photo', () => {
        frame.classList.remove('photo-tile');
        frame.replaceChildren(icon);
      });
    if (image) {
      image.alt = '';
      frame.classList.add('photo-tile');
    }
    frame.append(image || icon);
    return frame;
  }
  // FPS de las tres gráficas en la misma prueba. Llegan aparte: sin ellos se elige igual.
  async function addFrames(list, options) {
    const models = options.map(({part}) => gpuSummaryOf(part)?.model);
    if (models.length < 2 || !models.every(Boolean)) return;
    try {
      const [gaming, {sharedGame}] = await Promise.all([import('./gaming.js?v=3.49'), import('./games-view.js?v=3.49')]),
        found = sharedGame(gaming, models);
      if (!found) return;
      for (const [i, copy] of [...list.querySelectorAll('.guided-copy')].entries())
        if (found.fps[i])
          copy.append(
            node('small', found.fps[i] + ' FPS en ' + found.title + ' a ' + found.resolution + ' (' + found.quality + ')', 'guided-frames')
          );
    } catch {
      // Sin conexión no hay cifras.
    }
  }
  function option({part, label}) {
    const item = node('li'),
      current = getChosen()[part.type] === part.id,
      button = mkBtn('', 'guided-option', '', () => pick(part)),
      copy = node('span', '', 'guided-copy');
    if (label) copy.append(node('span', label, 'guided-label'));
    copy.append(node('strong', partName(part)), node('small', partFacts(part)));
    button.setAttribute('aria-pressed', String(current));
    const offer = pricesFor(part, undefined, priceTime).ranked[0],
      cost = node('span', '', 'guided-cost');
    cost.append(
      node('b', money(offer.priceCents)),
      node('small', offer.shippingCents ? 'Envío ' + money(offer.shippingCents) : 'Envío gratis')
    );
    button.dataset.partId = part.id;
    button.append(photo(part), copy, cost);
    item.append(button);
    return item;
  }
  function pick(part) {
    const {next, dropped} = choosePart(getChosen(), step, part.id);
    if (!setSelection(next, part.type)) return;
    skipped.delete(part.type);
    note = dropped.length
      ? 'Con este cambio hay que volver a elegir: ' + dropped.map(slot => categories[slot].toLowerCase()).join(', ') + '.'
      : '';
    go(firstEmpty(step + 1));
  }
  function go(next) {
    step = next;
    render();
    $('#guided').scrollTop = 0;
    box.querySelector('h3')?.focus({preventScroll: true});
  }
  function head(text, detail) {
    const top = node('div', '', 'guided-head'),
      heading = node('h3', text),
      bar = node('progress'),
      chosen = getChosen();
    heading.tabIndex = -1;
    bar.max = slots.length;
    bar.value = slots.filter(slot => filled(chosen, slot)).length;
    bar.setAttribute('aria-label', 'Piezas elegidas');
    bar.setAttribute('aria-valuetext', bar.value + ' de ' + slots.length);
    top.append(bar, heading, node('p', detail));
    if (note) {
      const status = node('p', note, 'guided-note');
      status.setAttribute('role', 'status');
      top.append(status);
    }
    return top;
  }
  function foot(...buttons) {
    const bottom = node('div', '', 'guided-foot'),
      total = node('p'),
      actions = node('div', '', 'guided-actions'),
      chosen = getChosen(),
      summary = summarizeBuildPrices(
        realSlotsFor(chosen)
          .map(slot => realById.get(chosen[slot]))
          .filter(Boolean),
        undefined,
        priceTime
      ),
      gaps = priceGaps(summary),
      partial = gaps || slots.some(slot => !filled(chosen, slot));
    if (!summary.count) total.append(node('span', '0 de ' + slots.length + ' piezas elegidas'));
    else if (!summary.covered)
      total.append(node('span', 'Total no disponible'), node('span', pricesFailed ? 'Error al cargar los precios' : gaps));
    else {
      total.append(node('span', partial ? 'Subtotal con envío' : 'Total con envío'), node('strong', money(summary.subtotal)));
      if (gaps) total.append(node('span', gaps));
    }
    total.setAttribute('role', 'status');
    actions.append(...buttons);
    bottom.append(total, actions);
    return bottom;
  }
  const back = () => mkBtn('Atrás', 'button muted', 'Volver al paso anterior', () => go(step - 1));

  function finish() {
    const chosen = getChosen(),
      left = slots.filter(slot => !filled(chosen, slot)),
      {issues, warnings} = realChecks(chosen),
      review = issues.length || warnings.length,
      list = node('ul', '', 'guided-left');
    list.setAttribute('role', 'list');
    for (const slot of left) {
      const item = node('li');
      item.append(
        makeSlotIcon(slot),
        node('strong', categories[slot]),
        mkBtn('Elegir', 'button muted', 'Elegir ' + categories[slot], () => {
          skipped.delete(slot);
          go(slots.indexOf(slot));
        })
      );
      list.append(item);
    }
    box.replaceChildren(
      head(
        left.length
          ? 'Te ' + (left.length === 1 ? 'falta 1 pieza' : 'faltan ' + left.length + ' piezas')
          : review
            ? 'Revisa tu PC'
            : 'Tu PC está listo',
        issues.length
          ? 'Hay piezas que no encajan.'
          : warnings.length
            ? 'Quedan datos de compatibilidad por comprobar.'
            : left.length
              ? 'Puedes elegirlas ahora o más tarde.'
              : 'Las ocho piezas encajan entre sí.'
      ),
      ...(left.length ? [list] : []),
      foot(
        mkBtn('Ver mi PC', 'button muted', '', close),
        review ? mkBtn('Revisar compatibilidad', 'button', '', openReview) : mkBtn('Lista de compra', 'button', '', openShopping)
      )
    );
  }
  function render() {
    if (!ready) {
      box.replaceChildren(
        node('p', failed ? 'No se pudo cargar el catálogo. Comprueba tu conexión.' : 'Buscando piezas…', 'budget-start-message')
      );
      if (failed) box.append(mkBtn('Reintentar', 'button', '', load));
      return;
    }
    // La lista, las etiquetas y el subtotal se comprueban en el mismo instante.
    priceTime = Date.now();
    setText(title, step < slots.length ? 'Paso ' + (step + 1) + ' de ' + slots.length : 'Montar desde cero');
    if (step === slots.length) return finish();
    const {slot, title: text, why} = guideSteps[step],
      chosen = getChosen(),
      options = stepOptions(chosen, step, pricedCatalog(undefined, priceTime)),
      list = node('ul', '', 'guided-options');
    list.setAttribute('role', 'list');
    list.append(...options.map(option));
    if (slot === 'gpu') addFrames(list, options);
    const skip = mkBtn(filled(chosen, slot) ? 'Dejar la mía' : 'Saltar', 'button muted', '', () => {
      if (!filled(chosen, slot)) skipped.add(slot);
      note = '';
      go(filled(chosen, slot) ? step + 1 : firstEmpty(step + 1));
    });
    box.replaceChildren(
      head(
        text,
        options.length
          ? why
          : pricesFailed
            ? 'No se pudieron cargar los precios. Puedes elegir una pieza del catálogo.'
            : 'Sin sugerencias con precio y envío confirmados. Puedes elegir una pieza del catálogo.'
      ),
      ...(options.length ? [list] : []),
      mkBtn('Ver todas las opciones', options.length ? 'button muted guided-all' : 'button guided-all', '', event => {
        seeAll(slot, event, {
          backLabel: 'Volver al paso ' + (step + 1),
          back() {
            open();
            go(step);
          },
          picked() {
            skipped.delete(slot);
            note = '';
            open();
            go(firstEmpty(step + 1));
          }
        });
      }),
      foot(...(step ? [back()] : []), skip)
    );
  }
  async function load() {
    failed = false;
    render();
    try {
      // Si falla solo el precio, «Ver todas las opciones» sigue disponible.
      await Promise.all([loadCatalog(), loadPublishedPrices().catch(() => {})]);
      ready = true;
    } catch {
      failed = true;
    }
    if (!box.closest('.dc-modal-open')) return;
    if (ready) go(firstEmpty());
    else render();
  }
  return {
    refreshPrices() {
      if (!ready || !box.closest('.dc-modal-open')) return;
      const active = document.activeElement,
        restore = box.contains(active),
        key = el => el.dataset.partId || el.getAttribute('aria-label') || el.textContent;
      render();
      if (restore) ([...box.querySelectorAll('button')].find(button => key(button) === key(active)) ?? box.querySelector('h3')).focus();
    },
    start() {
      skipped = new Set();
      note = '';
      if (ready) go(firstEmpty());
      else load();
    }
  };
}
