import {categories, secondaryStorageSlot, slotLabels} from './builder-common.js?v=3.49';
import {emptySlot, hasSecondaryStorage, nominalStorageGb, realById, realChecks, realProducts} from './real-catalog-core.js?v=3.49';
import {cheapestBasket, nextPriceChange, pricesFailed, pricesFor, pricesPending, publishedPrices} from './price-view.js?v=3.49';
import {parseEuros, platformsForGpu} from './budget-proposal.js?v=3.49';
import {createGamingProposal} from './gaming-proposal.js?v=3.49';
import {cpuGain} from './performance-compare.js?v=3.49';
import {exampleFor} from './example-builds.js?v=3.49';
import {parseGpuChip, parseGpuVram} from './gpu-models.js?v=3.49';
import {readOwnPc, rememberOwnPc, ownSlots} from './bought-parts.js?v=3.49';
import {gpuSummaryOf} from './part-facts.js?v=3.49';
import {trackEvent} from './analytics.js?v=3.49';
import {$, mkBtn, node, setText} from './dom-utils.js?v=3.49';

// «Mejorar mi PC» en dos preguntas: qué y cuánto. Propone cambios con oferta
// vigente que no añaden conflictos y cuenta lo que hay que comprar.
const minGain = 1.15,
  minTests = 5,
  minGames = 3;
// Un procesador medido de cada plataforma de budget-proposal.js, de menor a mayor.
const platformCpus = ['ryzen-5500', 'ryzen-5600x', 'ryzen-5700x', 'ryzen-7600x', 'ryzen-7800x3d'];
const mainstreamBoard = /B[5-8][56]0|X[5-8]70|Z[6-8]90/;
const kilo = gb => (gb >= 1000 ? new Intl.NumberFormat('es-ES', {maximumFractionDigits: 1}).format(gb / 1000) + ' TB' : gb + ' GB');

// Gráficas sin pruebas nuestras: una medida que rinde igual o más. Solo sirve para
// no proponer un cambio a peor; la comparación con la suya no se enseña.
const ceilings = {
  'GTX 1660 Super': [
    'GTX 1050',
    'GTX 1050 Ti',
    'GTX 1060',
    'GTX 1630',
    'GTX 1650',
    'GTX 1660',
    'GTX 1660 Ti',
    'RX 550',
    'RX 560',
    'RX 570',
    'RX 580',
    'RX 590',
    'RX 5500 XT',
    'RX 6400',
    'Arc A310'
  ],
  'RX 6700 XT': [
    'GTX 1070',
    'GTX 1070 Ti',
    'GTX 1080',
    'RTX 2060',
    'RTX 2060 Super',
    'RTX 2070',
    'RX 5600 XT',
    'RX 5700',
    'RX 5700 XT',
    'RX 6600 XT',
    'RX 6700',
    'Arc A580'
  ],
  'RTX 4060 Ti 8 GB': ['GTX 1080 Ti', 'RTX 2070 Super', 'RTX 2080', 'RTX 2080 Super'],
  'RTX 3080': ['RTX 2080 Ti', 'RTX 3070 Ti'],
  'RTX 3090': ['RTX 3080 Ti'],
  'RTX 4080': ['RTX 3090 Ti'],
  'RTX 4070 Ti Super': ['RTX 4070 Ti'],
  'RX 7900 XT': ['RX 6900 XT', 'RX 6950 XT']
};
// La gráfica que más pruebas comparte con las demás: ordena las que no coinciden.
const hub = 'RX 7600';

const plain = text => text.toLowerCase().replace(/[^a-z0-9]/g, '');
// «i5 12400f», «3600» o «gtx 1060 6gb»: la opción que nombran, si solo hay una.
export function findOption(text, options) {
  const wanted = plain(text);
  if (wanted.length < 3) return null;
  const exact = options.find(({label}) => plain(label) === wanted);
  if (exact) return exact;
  const chip = parseGpuChip(text),
    byChip = chip ? options.filter(({label}) => parseGpuChip(label) === chip) : [],
    word = options.filter(({label}) => plain(label.split(/[\s-]/).at(-1)) === wanted),
    list = byChip.length ? byChip : word.length ? word : options.filter(({label}) => plain(label).endsWith(wanted));
  return list.length === 1 ? list[0] : (byChip.find(({label}) => plain(label).startsWith(wanted)) ?? findByWords(text, options));
}
const memory = /\b(\d{1,2})\s*gb?\b/g;
// Sin la marca ni la memoria, y con «1060ti» separado.
const words = text =>
  text
    .toLowerCase()
    .replace(memory, ' ')
    .replace(/(\d{3})(ti|super|xtx|xt|gre)\b/g, '$1 $2')
    .split(/[^a-z0-9]+/)
    .filter(word => word && !['nvidia', 'geforce', 'amd', 'radeon', 'intel'].includes(word));
// Series y gamas que se pueden callar. «Ti» o «XT» no: son otra pieza.
const family = /^(gtx|rtx|rx|arc|core|ryzen|i[3579]|[3579])$/;
// «nvidia 1060 6gb» o «ryzen 3600»: cada palabra escrita está en el nombre.
function findByWords(text, options) {
  const wanted = words(text);
  if (!wanted.some(word => /\d{3}/.test(word))) return null;
  const matches = options.filter(({label}) => {
    const own = words(label);
    return wanted.every(word => own.includes(word)) && own.every(word => wanted.includes(word) || family.test(word));
  });
  // Si solo cambia la memoria, la que se ha dicho o la menor.
  if (new Set(matches.map(({label}) => words(label).join(' '))).size !== 1) return null;
  const size = [...text.toLowerCase().matchAll(memory)][0]?.[1];
  return matches.find(({label}) => size && parseGpuVram(label) === Number(size)) ?? matches[0];
}
// Gráficas por chip y procesadores de sobremesa, para decir qué PC se tiene.
export function ownedOptions(gaming) {
  const parts = realProducts.filter(part => !part.browseOnly),
    gpus = new Map(
      gaming.gpuModels().flatMap(model => {
        const id = gaming.gpuCardSpecs(model)?.id;
        return realById.has(id) ? [[model, id]] : [];
      })
    ),
    measured = new Set([...gpus.keys()].map(parseGpuChip)),
    list = map => [...map].map(([label, id]) => ({label, id})).sort((a, b) => a.label.localeCompare(b.label, 'es', {numeric: true}));
  for (const part of parts) {
    const chip = part.type === 'gpu' ? parseGpuChip(part.model) : null;
    if (chip && !measured.has(chip) && !gpus.has(chip)) gpus.set(chip, part.id);
  }
  // Las que ya no están en el catálogo se reconocen por su chip, sin ficha.
  for (const chip of Object.values(ceilings).flat()) if (!gpus.has(chip)) gpus.set(chip, emptySlot);
  const cpus = parts.filter(part => part.type === 'cpu' && !/Xeon|Threadripper/.test(part.model));
  return {gpu: list(gpus), cpu: list(new Map(cpus.map(part => [part.model, part.id])))};
}

export function createIdeas(gaming, cpuCatalog = []) {
  const market = createGamingProposal(gaming);

  // Un cambio vale si no añade conflictos ni avisos a los que ya había.
  function clean(before, next) {
    const after = realChecks(next);
    return after.issues.every(issue => before.issues.includes(issue)) && after.warnings.every(note => before.warnings.includes(note));
  }
  function purchase(chosen, next, now) {
    const slots = Object.keys(next).filter(slot => next[slot] !== chosen[slot]),
      parts = slots.map(slot => realById.get(next[slot])),
      basket = cheapestBasket(parts, publishedPrices, now);
    return basket.picks.every(Boolean) ? {slots, parts, offers: basket.picks, total: basket.total} : null;
  }

  const power = model => (model === hub ? 1 : market.compare(model, hub).ratio);
  // Lo que se sabe de cambiar a otra gráfica: cuánto mejora la actual si hay
  // pruebas con las dos; si no, los FPS de la nueva, siempre que sea más rápida.
  function gpuGain(model, part, own, ceiling) {
    if (own) {
      const {ratio, count, games} = market.compare(model, own);
      if (count >= minTests && games >= minGames)
        return ratio < minGain
          ? null
          : {
              score: ratio,
              gain: '+' + Math.round((ratio - 1) * 100) + '\u00a0% de FPS',
              detail: 'De media en ' + count + ' pruebas de juegos con las dos gráficas.'
            };
    }
    const summary = gpuSummaryOf(part),
      ratio = ceiling && power(ceiling) ? power(model) / power(ceiling) : 0;
    if (ratio < minGain || !summary?.games.length) return null;
    const [[game, fps, quality], ...rest] = summary.games;
    return {
      score: ratio,
      gain: fps + ' FPS en ' + game,
      detail:
        'Medido a ' +
        summary.resolution +
        ', ' +
        quality +
        (rest.length
          ? '. También ' +
            new Intl.ListFormat('es').format(rest.map(([name, value, settings]) => value + ' en ' + name + ' (' + settings + ')'))
          : '') +
        '. Es más rápida que la tuya, pero no hay pruebas con las dos para decir cuánto.'
    };
  }
  function gpuIdeas(chosen, now, oldChip) {
    const own = gaming.gpuModelForPart(chosen.gpu),
      chip = parseGpuChip(realById.get(chosen.gpu)?.model) ?? oldChip,
      ceiling = own ?? Object.keys(ceilings).find(model => ceilings[model].includes(chip));
    if (!ceiling) return [];
    const before = realChecks(chosen),
      psus = market.pricedPsus(now),
      ideas = [];
    for (const [model, offers] of market.onSale(now)) {
      const gain = gpuGain(model, offers[0].part, own, ceiling);
      if (!gain) continue;
      // La más barata puede no caber en la caja o pedir otra fuente: se prueban varias.
      let cheapest = null;
      for (const {part} of offers.slice(0, 5)) {
        const adapted = gaming.adaptGpuBuild(chosen, model, {gpu: part.id, psus});
        if (!adapted) continue;
        // Sin saber su fuente no se añade otra: se dice cuánta potencia pide.
        const blind = !realById.has(chosen.psu),
          next = blind ? {...adapted.build, psu: emptySlot} : adapted.build,
          watts = part.spec.psuRecommended ?? part.spec.psuMin;
        if (!clean(before, next)) continue;
        const buy = purchase(chosen, next, now);
        if (!buy || (cheapest && cheapest.total <= buy.total)) continue;
        cheapest = {
          goal: 'gpu',
          slot: 'gpu',
          next,
          ...buy,
          ...gain,
          detail: gain.detail + (blind && watts ? ' Pide una fuente de ' + watts + ' W: mira la tuya.' : '')
        };
        if (buy.slots.length === 1) break;
      }
      if (cheapest) ideas.push(cheapest);
    }
    return ideas;
  }

  // El procesador se queda corto si uno de la altura de la gráfica rinde un 10 % más.
  function cpuHoldsBack(chosen) {
    const cpu = realById.get(chosen.cpu),
      gpu = realById.get(chosen.gpu);
    if (!cpu || !gpu) return false;
    return platformCpus
      .slice(0, platformsForGpu(gpu)[0] + 1)
      .some(id => id !== cpu.id && cpuGain(cpuCatalog, realById.get(id), cpu, realById)?.ratio >= 1.1);
  }

  // Las piezas que obliga a cambiar: placa y memoria si cambia el zócalo, y
  // disipador si el actual no sirve. Null si no hay forma limpia con ofertas.
  function fitCpu(chosen, cpu, before, priced) {
    const withCooler = next =>
      clean(before, next)
        ? next
        : ((priced.cooler ?? [])
            .filter(({part}) => part.spec.radiatorClass || part.spec.height >= 150)
            .slice(0, 6)
            .map(({part}) => ({...next, cooler: part.id}))
            .find(option => clean(before, option)) ?? null);
    const next = {...chosen, cpu: cpu.id};
    if ((realById.get(chosen.board) ?? realById.get(chosen.cpu))?.spec.socket === cpu.spec.socket) return withCooler(next);
    const ram = realById.get(chosen.ram)?.spec,
      boards = (priced.board ?? []).filter(({part}) => part.spec.socket === cpu.spec.socket && mainstreamBoard.test(part.model));
    for (const {part: board} of boards.slice(0, 8)) {
      const {memory} = board.spec,
        kit =
          ram?.memory === memory
            ? chosen.ram
            : (priced.ram ?? []).find(
                ({part: {spec}}) =>
                  spec.memory === memory &&
                  spec.moduleCount === 2 &&
                  spec.capacityGb >= Math.max(16, ram?.capacityGb ?? 0) &&
                  spec.testedMt >= (memory === 'DDR5' ? 5600 : 3200)
              )?.part.id,
        option = kit && withCooler({...next, board: board.id, ram: kit});
      if (option) return option;
    }
    return null;
  }

  function cpuIdeas(chosen, now) {
    const current = realById.get(chosen.cpu);
    if (!current) return [];
    const before = realChecks(chosen),
      priced = market.priced(now),
      holdsBack = cpuHoldsBack(chosen),
      ideas = [];
    for (const {part} of priced.cpu ?? []) {
      const gain = cpuGain(cpuCatalog, part, current, realById);
      if (!gain || gain.ratio < minGain) continue;
      const next = fitCpu(chosen, part, before, priced),
        buy = next && purchase(chosen, next, now);
      if (!buy) continue;
      const [tested, reference] = gain.via.map(id => realById.get(id).model);
      ideas.push({
        goal: 'cpu',
        slot: 'cpu',
        next,
        ...buy,
        score: gain.ratio,
        gain: 'Hasta +' + Math.round((gain.ratio - 1) * 100) + '\u00a0% de FPS',
        detail:
          (holdsBack ? 'Tu procesador se queda corto para tu gráfica. ' : '') +
          'Medido a 1080p en ' +
          gain.count +
          ' juegos con una gráfica muy potente' +
          (gain.bound ? ' (' + tested + ' frente a ' + reference + ')' : '') +
          '. Con una más sencilla se nota menos.' +
          (!realById.has(chosen.board) && !buy.slots.includes('board') ? ' Mira en la web de tu placa que lo admite.' : '')
      });
    }
    return ideas;
  }

  function ramIdeas(chosen, now) {
    const own = realById.get(chosen.ram)?.spec;
    if (!own?.capacityGb) return [];
    const before = realChecks(chosen),
      speed = Math.min(own.testedMt ?? Infinity, own.memory === 'DDR5' ? 5600 : 3200),
      sizes = new Set(),
      ideas = [];
    for (const {part} of market.priced(now).ram ?? []) {
      const {memory, capacityGb, moduleCount, testedMt} = part.spec;
      if (memory !== own.memory || capacityGb < own.capacityGb * 1.5 || moduleCount !== 2 || testedMt < speed || sizes.has(capacityGb))
        continue;
      const next = {...chosen, ram: part.id};
      if (!clean(before, next)) continue;
      const buy = purchase(chosen, next, now);
      if (!buy) continue;
      sizes.add(capacityGb);
      ideas.push({
        goal: 'ram',
        slot: 'ram',
        next,
        ...buy,
        // 32 GB es lo razonable para jugar; más solo si ya se tienen.
        score: capacityGb <= 32 || own.capacityGb >= 32 ? 1000 - Math.abs(capacityGb - Math.max(32, own.capacityGb * 2)) : 0,
        gain: 'De ' + own.capacityGb + ' a ' + capacityGb + ' GB',
        detail: 'Sustituye a tu memoria actual.'
      });
    }
    return ideas;
  }

  function ssdIdeas(chosen, now) {
    const second = hasSecondaryStorage(chosen),
      size = slot => nominalStorageGb(realById.get(chosen[slot]) ?? {}) ?? 0,
      total = size('ssd') + (second ? size(secondaryStorageSlot) : 0),
      before = realChecks(chosen);
    if (!total) return [];
    // Primero añadir una segunda unidad; si no cabe, cambiar la más pequeña.
    const smallest = second && size(secondaryStorageSlot) < size('ssd') ? secondaryStorageSlot : 'ssd';
    for (const slot of second ? [smallest] : [secondaryStorageSlot, 'ssd']) {
      const sizes = new Set(),
        ideas = [];
      for (const {part} of market.priced(now).ssd ?? []) {
        const gb = nominalStorageGb(part),
          after = total + gb - (slot === secondaryStorageSlot && !second ? 0 : size(slot));
        if (!gb || after < total * 1.25 || gb > 4000 || sizes.has(gb) || /\bHDD\b/.test(part.summary)) continue;
        const next = {...chosen, [slot]: part.id};
        if (!clean(before, next)) continue;
        const buy = purchase(chosen, next, now);
        if (!buy) continue;
        sizes.add(gb);
        ideas.push({
          goal: 'ssd',
          slot,
          next,
          ...buy,
          score: gb,
          gain: 'De ' + kilo(total) + ' a ' + kilo(after),
          detail: slot === 'ssd' || second ? 'Sustituye a ' + realById.get(chosen[slot]).model + '.' : 'Se añade a la unidad que ya tienes.'
        });
      }
      if (ideas.length) return ideas;
    }
    return [];
  }

  // La que más mejora sin pasarse; entre casi iguales, la más barata.
  function best(ideas, limit) {
    const affordable = ideas.filter(idea => idea.total <= limit);
    if (!affordable.length) return null;
    const top = Math.max(...affordable.map(idea => idea.score));
    return affordable.filter(idea => idea.score >= top * 0.97).sort((a, b) => a.total - b.total)[0];
  }

  // `oldChip`: la gráfica que se tiene, si ya no está en el catálogo.
  return function ideas(chosen, goal, limit = Infinity, now = Date.now(), oldChip = null) {
    const all = {gpu: gpuIdeas, cpu: cpuIdeas, ram: ramIdeas, ssd: ssdIdeas},
      holdsBack = cpuHoldsBack(chosen),
      // Sin preguntar por él, el procesador solo se propone si frena a la gráfica.
      goals = goal === 'auto' ? Object.keys(all).filter(key => key !== 'cpu' || holdsBack) : [goal],
      found = Object.fromEntries(goals.map(key => [key, all[key](chosen, now, oldChip)])),
      ram = realById.get(chosen.ram)?.spec.capacityGb ?? 0,
      disk = nominalStorageGb(realById.get(chosen.ssd) ?? {}) ?? 0;
    let list;
    if (goal === 'auto') {
      // Con poca memoria o poco disco, eso se nota antes que otra gráfica.
      const order = [ram && ram < 16 && 'ram', disk && disk < 500 && 'ssd', holdsBack && 'cpu', 'gpu', ram < 32 && 'ram', 'ssd', 'ram'];
      // Sin pedir más espacio, con 2 TB más sobra.
      found.ssd = found.ssd.filter(idea => idea.score <= 2000);
      list = [...new Set(order.filter(Boolean))].map(key => best(found[key], limit)).filter(Boolean);
    } else {
      const top = best(found[goal], limit);
      list = top ? [top, best(found[goal], top.total * 0.75)].filter(Boolean) : [];
    }
    // Lo siguiente que se notaría gastando más: la gráfica o, sin ella, lo más barato.
    const byPrice = ideas => [...ideas].sort((a, b) => a.total - b.total)[0] ?? null,
      gpu = byPrice(found.gpu ?? []),
      next = list.length
        ? goal === 'auto' && !holdsBack && gpu?.total > limit
          ? gpu
          : null
        : (gpu ?? byPrice(Object.values(found).flat()));
    const cpu = realById.get(chosen.cpu),
      others = platformCpus.concat('ryzen-9800x3d').map(id => realById.get(id));
    return {
      list,
      next,
      holdsBack,
      measured: {
        gpu: Boolean(gaming.gpuModelForPart(chosen.gpu)),
        cpu: Boolean(cpu && others.some(part => part !== cpu && cpuGain(cpuCatalog, part, cpu, realById)))
      }
    };
  };
}

export async function createEasyUpgrade({partName, eur, getChosen, setSelection, makeSlotIcon, offerLink, load}) {
  const box = $('#upgrade-ideas'),
    undo = $('#upgrade-undo'),
    input = $('#upgrade-limit'),
    goals = [...document.querySelectorAll('[data-upgrade-goal]')],
    limits = [...document.querySelectorAll('[data-upgrade-limit]')];
  const money = cents => eur.format(cents / 100);
  const ask = $('#upgrade-own'),
    fields = {cpu: $('#upgrade-own-cpu'), gpu: $('#upgrade-own-gpu')};
  let goal = 'auto',
    limit = 60000,
    // Montaje de antes y lo recién aplicado: {before, ownPc} y {idea}.
    previous = null,
    done = null,
    ideas = null,
    owned = null,
    // Lo que se ha dicho aquí del PC propio, sin tocar el montaje.
    told = {},
    oldChip = null,
    // Las piezas vienen de un enlace: mandan sobre el montaje hasta aplicar o cerrar.
    linked = false;
  // Un ejemplo de la portada no es el PC de nadie.
  const hasBuild = () => ['cpu', 'gpu'].some(slot => realById.has(getChosen()[slot])) && !exampleFor(getChosen());
  const known = () => !linked && hasBuild();
  const mine = () => (known() ? getChosen() : {...Object.fromEntries(Object.keys(categories).map(slot => [slot, emptySlot])), ...told});
  box.replaceChildren(node('p', 'Buscando mejoras…'));

  function card(idea) {
    const {slot, slots, parts, total, gain, detail, next} = idea,
      main = slots.indexOf(slot),
      item = node('article', '', 'upgrade-idea'),
      name = node('strong', partName(parts[main])),
      actions = node('div', '', 'upgrade-idea-actions');
    name.prepend(makeSlotIcon(parts[main].type));
    const extra = parts.filter((_, i) => i !== main);
    item.append(
      node('span', gain, 'upgrade-idea-gain'),
      node('span', money(total), 'upgrade-idea-price'),
      name,
      node(
        'small',
        detail +
          (extra.length
            ? ' Incluye ' +
              new Intl.ListFormat('es').format(extra.map(partName)) +
              (extra.length > 1 ? ', que hacen falta' : ', que hace falta') +
              ' para ' +
              (slot === 'cpu' ? 'el procesador.' : 'la gráfica.')
            : '')
      )
    );
    actions.append(
      mkBtn('Ponerla en mi PC', 'button', 'Poner ' + partName(parts[main]) + ' en mi PC', () => {
        const ownPc = readOwnPc(),
          // Lo que se ha escrito aquí es de quien pregunta; un montaje puede estar por comprar.
          upgrading = !known() || ownSlots(getChosen()).size > 0;
        previous = {before: {...getChosen()}, ownPc};
        done = idea;
        if (upgrading) {
          const base = known() ? ownPc : {own: told, added: {}};
          rememberOwnPc({
            own: Object.fromEntries(Object.entries(base.own).filter(([key, id]) => id !== emptySlot && next[key] === id)),
            added: {...base.added, ...Object.fromEntries(slots.map(key => [key, next[key]]))}
          });
        }
        const fromLink = linked;
        linked = false;
        if (!setSelection(next)) {
          linked = fromLink;
          previous = done = null;
          rememberOwnPc(ownPc);
          return;
        }
        trackEvent('upgrade_applied', {changes_count: slots.length});
        render();
        box.querySelector('h3')?.focus();
      }),
      ...links(idea)
    );
    item.append(actions);
    return item;
  }
  function links({slots, parts, offers}) {
    return parts.map((part, i) => {
      const offer = pricesFor(part).ranked.find(({merchantId}) => merchantId === offers[i].merchantId) ?? offers[i];
      const link = offerLink(part, offer);
      if (parts.length > 1) link.textContent = slotLabels[slots[i]] + ' en ' + offer.merchant;
      return link;
    });
  }
  // Tras ponerla: lo que se ha hecho y dónde comprarlo, sin proponer otra encima.
  function doneCard(idea) {
    const item = node('article', '', 'upgrade-idea upgrade-done'),
      title = node('h3', 'Hecho: ya está en tu PC'),
      actions = node('div', '', 'upgrade-idea-actions'),
      buy = links(idea);
    title.tabIndex = -1;
    for (const link of buy) link.classList.remove('muted');
    if (buy.length === 1) buy[0].textContent = 'Comprar en ' + idea.offers[0].merchant;
    actions.append(
      ...buy,
      mkBtn('Ver mi PC', 'button muted', '', () => {
        $('#upgrade-dismiss').click();
        $('#real-builder-parts-title').scrollIntoView({block: 'start'});
        $('#real-slot-' + idea.parts[idea.slots.indexOf(idea.slot)].type).focus({preventScroll: true});
      }),
      mkBtn('Buscar otra mejora', 'button muted', '', () => {
        done = null;
        render();
        goals.find(chip => chip.dataset.upgradeGoal === goal).focus();
      })
    );
    item.append(
      title,
      node('strong', new Intl.ListFormat('es').format(idea.parts.map(partName))),
      node('span', idea.gain, 'upgrade-idea-gain'),
      node('span', money(idea.total), 'upgrade-idea-price'),
      actions
    );
    return item;
  }

  function render() {
    const chosen = mine(),
      cpu = realById.get(chosen.cpu),
      gpu = realById.get(chosen.gpu),
      parts = ['cpu', 'gpu', 'ram', 'ssd'].map(slot => realById.get(chosen[slot])).filter(Boolean);
    if (done && Object.keys(done.next).some(slot => done.next[slot] !== getChosen()[slot])) done = null;
    $('.upgrade-ask').hidden = Boolean(done);
    if (done) {
      ask.hidden = $('.upgrade-mine').hidden = true;
      undo.hidden = !previous;
      box.replaceChildren(doneCard(done));
      return;
    }
    ask.hidden = known();
    $('.upgrade-mine').hidden = !ask.hidden;
    setText($('#upgrade-mine'), 'Tu PC: ' + parts.map(part => part.model).join(' · '));
    for (const chip of goals) chip.setAttribute('aria-pressed', String(chip.dataset.upgradeGoal === goal));
    for (const chip of limits)
      chip.setAttribute('aria-pressed', String(!input.value && Number(chip.dataset.upgradeLimit || Infinity) * 100 === limit));
    undo.hidden = !previous;
    if (!parts.length && (known() || !oldChip)) {
      box.replaceChildren(...(ideas ? [node('p', 'Escribe tu gráfica, tu procesador o los dos y te proponemos mejoras.')] : []));
      return;
    }
    // Los botones responden mientras llegan las pruebas y los precios.
    if (!ideas) return;
    const {list, next, measured, holdsBack} = ideas(chosen, goal, limit, undefined, known() ? null : oldChip);
    box.replaceChildren(...list.map(card));
    if (['ram', 'ssd'].includes(goal) && !realById.has(chosen[goal]))
      box.append(
        node('p', 'Para esto necesitamos saber ' + (goal === 'ram' ? 'tu memoria' : 'tu disco') + '. Elígela en «Piezas de mi PC».')
      );
    else if (goal === 'gpu' && !measured.gpu && !list.length && !next)
      box.append(
        node('p', gpu ? 'No hay pruebas de juegos con tu ' + gpu.model + ' para compararla.' : 'Elige primero tu tarjeta gráfica.')
      );
    else if (goal === 'cpu' && !measured.cpu)
      box.append(node('p', cpu ? 'No hay pruebas de juegos con tu ' + cpu.model + ' para compararlo.' : 'Elige primero tu procesador.'));
    else if (next) {
      box.append(
        node(
          'p',
          list.length
            ? 'Si llegas a ' + money(next.total) + ', la gráfica es lo que más se nota:'
            : 'Con ' + money(limit) + ' no hay ninguna mejora que se note. La primera cuesta ' + money(next.total) + ':'
        ),
        card(next)
      );
    } else if (!list.length)
      box.append(
        node(
          'p',
          goal === 'auto' && !gpu && !oldChip
            ? 'Con tu gráfica también podemos decirte qué se nota más.'
            : pricesPending
              ? 'Buscando ofertas vigentes…'
              : pricesFailed
                ? 'No se pudieron cargar las ofertas vigentes. Comprueba tu conexión y vuelve a abrirlo.'
                : nextPriceChange() === null
                  ? 'Ahora mismo no hay ofertas vigentes para proponer mejoras con precio. Puedes comparar piezas en «Más opciones: elegir pieza a pieza».'
                  : 'Ahora no hay ofertas que mejoren esto en tu PC.'
        )
      );
    if (linked && hasBuild())
      box.prepend(node('p', 'Estas propuestas son para las piezas de arriba. Si pones una, sustituye a tu montaje y puedes deshacerlo.'));
    // Con una gráfica sencilla, otro procesador apenas sube los FPS.
    if (goal === 'cpu' && list.length && gpu && !holdsBack && platformsForGpu(gpu)[1] < 4)
      box.prepend(node('p', 'Con tu ' + gpu.model + ', en juegos se nota más cambiar la gráfica que el procesador.'));
  }
  // En el HTML vienen desactivados: antes de cargar esto no harían nada.
  for (const chip of [...goals, ...limits]) chip.disabled = false;
  for (const chip of goals)
    chip.addEventListener('click', () => {
      goal = chip.dataset.upgradeGoal;
      render();
    });
  for (const chip of limits)
    chip.addEventListener('click', () => {
      input.value = '';
      input.setAttribute('aria-invalid', 'false');
      limit = Number(chip.dataset.upgradeLimit || Infinity) * 100;
      render();
    });
  input.addEventListener('input', () => {
    const value = parseEuros(input.value);
    input.setAttribute('aria-invalid', String(Boolean(input.value) && !value));
    if (value) {
      limit = value;
      render();
    }
  });
  const later = {};
  // Que no se reconoce se dice al acabar de escribir, no a media palabra.
  function sayUnknown(slot) {
    clearTimeout(later[slot]);
    if (!owned || !fields[slot].value.trim() || findOption(fields[slot].value, owned[slot])) return;
    const state = $('#upgrade-own-' + slot + '-state');
    state.classList.add('is-unknown');
    setText(state, 'No lo reconocemos: elige uno de la lista');
  }
  function typed(slot) {
    const match = owned && findOption(fields[slot].value, owned[slot]);
    told = {...told, [slot]: match?.id ?? emptySlot};
    if (slot === 'gpu') oldChip = match?.id === emptySlot ? match.label : null;
    const state = $('#upgrade-own-' + slot + '-state');
    state.classList.remove('is-unknown');
    setText(state, match ? '✓ ' + match.label : '');
    clearTimeout(later[slot]);
    later[slot] = setTimeout(sayUnknown, 1200, slot);
    render();
  }
  for (const [slot, field] of Object.entries(fields)) {
    field.addEventListener('input', () => typed(slot));
    field.addEventListener('change', () => sayUnknown(slot));
  }
  // Las dos piezas por las que se pregunta desde la calculadora.
  function askAbout({goal: wanted, ...ids}) {
    const labels = Object.entries(ids).map(([slot, id]) => [slot, owned[slot]?.find(option => option.id === id)?.label]);
    if (!labels.some(([, label]) => label)) return;
    linked = true;
    done = null;
    if (goals.some(chip => chip.dataset.upgradeGoal === wanted)) goal = wanted;
    for (const [slot, label] of labels) {
      fields[slot].value = label ?? '';
      typed(slot);
    }
  }
  undo.addEventListener('click', () => {
    const last = previous;
    previous = done = null;
    linked = false;
    if (last) {
      rememberOwnPc(last.ownPc);
      setSelection(last.before);
    }
    $('#upgrade-title').focus();
  });
  // Al volver a abrirlo se empieza de nuevo.
  $('#upgrade-dismiss').addEventListener('click', () => {
    done = null;
    linked = false;
  });
  $('#upgrade-parts').addEventListener('click', () => {
    $('#upgrade-close').click();
    $('#real-builder-parts-title').scrollIntoView({block: 'start'});
    $('#real-slot-cpu').focus({preventScroll: true});
  });
  const [gaming, {cpuCatalog}] = await Promise.all([load(), import('./cpu-gaming.js?v=3.49')]);
  ideas = createIdeas(gaming, cpuCatalog);
  owned = ownedOptions(gaming);
  for (const [slot, options] of Object.entries(owned))
    $('#upgrade-own-' + slot + '-list').replaceChildren(
      ...options.map(({label}) => {
        const option = node('option');
        option.value = label;
        return option;
      })
    );
  return {render, ask: askAbout};
}
