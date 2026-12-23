import {secondaryStorageSlot, slotLabels} from './builder-common.js?v=3.49';
import {hasSecondaryStorage, nominalStorageGb, realById, realChecks} from './real-catalog-core.js?v=3.49';
import {cheapestBasket, pricesFor, publishedPrices} from './price-view.js?v=3.49';
import {parseEuros} from './budget-proposal.js?v=3.49';
import {createGamingProposal} from './gaming-proposal.js?v=3.49';
import {trackEvent} from './analytics.js?v=3.49';
import {$, mkBtn, node, setText} from './dom-utils.js?v=3.49';

// «Mejorar mi PC» en dos preguntas: qué y cuánto. Propone cambios con oferta
// vigente que no añaden conflictos y cuenta lo que hay que comprar.
const minGain = 1.15,
  minTests = 5;
const kilo = gb => (gb >= 1000 ? new Intl.NumberFormat('es-ES', {maximumFractionDigits: 1}).format(gb / 1000) + ' TB' : gb + ' GB');

export function createIdeas(gaming) {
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

  function gpuIdeas(chosen, now) {
    const current = gaming.gpuModelForPart(chosen.gpu);
    if (!current) return [];
    const before = realChecks(chosen),
      psus = market.pricedPsus(now),
      ideas = [];
    for (const [model, offers] of market.onSale(now)) {
      const {ratio, count} = market.compare(model, current);
      if (ratio < minGain || count < minTests) continue;
      // La más barata puede no caber en la caja o pedir otra fuente: se prueban varias.
      let cheapest = null;
      for (const {part} of offers.slice(0, 5)) {
        const adapted = gaming.adaptGpuBuild(chosen, model, {gpu: part.id, psus});
        if (!adapted || !clean(before, adapted.build)) continue;
        const buy = purchase(chosen, adapted.build, now);
        if (!buy || (cheapest && cheapest.total <= buy.total)) continue;
        cheapest = {
          goal: 'gpu',
          slot: 'gpu',
          next: adapted.build,
          ...buy,
          score: ratio,
          gain: '+' + Math.round((ratio - 1) * 100) + ' % de FPS',
          detail: 'De media en ' + count + ' pruebas de juegos con las dos gráficas.'
        };
        if (buy.slots.length === 1) break;
      }
      if (cheapest) ideas.push(cheapest);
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

  return function ideas(chosen, goal, limit = Infinity, now = Date.now()) {
    const all = {gpu: gpuIdeas, ram: ramIdeas, ssd: ssdIdeas},
      goals = goal === 'auto' ? Object.keys(all) : [goal],
      found = Object.fromEntries(goals.map(key => [key, all[key](chosen, now)])),
      ram = realById.get(chosen.ram)?.spec.capacityGb ?? 0,
      disk = nominalStorageGb(realById.get(chosen.ssd) ?? {}) ?? 0;
    let list;
    if (goal === 'auto') {
      // Con poca memoria o poco disco, eso se nota antes que otra gráfica.
      const order = [ram && ram < 16 && 'ram', disk && disk < 500 && 'ssd', 'gpu', ram < 32 && 'ram', 'ssd', 'ram'];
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
      next = list.length ? (goal === 'auto' && gpu?.total > limit ? gpu : null) : (gpu ?? byPrice(Object.values(found).flat()));
    return {list, next, measured: Boolean(gaming.gpuModelForPart(chosen.gpu))};
  };
}

export async function createEasyUpgrade({partName, eur, getChosen, setSelection, makeSlotIcon, offerLink, load}) {
  const box = $('#upgrade-ideas'),
    undo = $('#upgrade-undo'),
    input = $('#upgrade-limit'),
    goals = [...document.querySelectorAll('[data-upgrade-goal]')],
    limits = [...document.querySelectorAll('[data-upgrade-limit]')];
  const money = cents => eur.format(cents / 100);
  let goal = 'auto',
    limit = 60000,
    previous = null;
  box.replaceChildren(node('p', 'Buscando mejoras…'));
  const ideas = createIdeas(await load());

  function card(idea) {
    const {slot, slots, parts, offers, total, gain, detail, next} = idea,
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
      node('small', detail + (extra.length ? ' Incluye ' + extra.map(partName).join(' y ') + ', que hace falta para la gráfica.' : ''))
    );
    actions.append(
      mkBtn('Ponerla en mi PC', 'button', 'Poner ' + partName(parts[main]) + ' en mi PC', () => {
        const before = {...getChosen()};
        previous = before;
        if (!setSelection(next)) {
          previous = null;
          return;
        }
        trackEvent('upgrade_applied', {changes_count: slots.length});
        undo.hidden = false;
        undo.focus();
      }),
      ...parts.map((part, i) => {
        const offer = pricesFor(part).ranked.find(({merchantId}) => merchantId === offers[i].merchantId) ?? offers[i];
        const link = offerLink(part, offer);
        if (parts.length > 1) link.textContent = slotLabels[slots[i]] + ' en ' + offer.merchant;
        return link;
      })
    );
    item.append(actions);
    return item;
  }

  function render() {
    const chosen = getChosen(),
      gpu = realById.get(chosen.gpu),
      parts = ['cpu', 'gpu', 'ram', 'ssd'].map(slot => realById.get(chosen[slot])).filter(Boolean);
    setText(
      $('#upgrade-mine'),
      parts.length ? 'Tu PC: ' + parts.map(part => part.model).join(' · ') : 'Aún no has elegido las piezas de tu PC.'
    );
    for (const chip of goals) chip.setAttribute('aria-pressed', String(chip.dataset.upgradeGoal === goal));
    for (const chip of limits)
      chip.setAttribute('aria-pressed', String(!input.value && Number(chip.dataset.upgradeLimit || Infinity) * 100 === limit));
    undo.hidden = !previous;
    if (!parts.length) {
      box.replaceChildren();
      return;
    }
    const {list, next, measured} = ideas(chosen, goal, limit);
    box.replaceChildren(...list.map(card));
    if (goal === 'gpu' && !measured)
      box.append(
        node('p', gpu ? 'No hay pruebas de juegos con tu ' + gpu.model + ' para compararla.' : 'Elige primero tu tarjeta gráfica.')
      );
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
    } else if (!list.length) box.append(node('p', 'Ahora no hay ofertas que mejoren esto en tu PC.'));
  }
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
  undo.addEventListener('click', () => {
    const before = previous;
    previous = null;
    if (before) setSelection(before);
    $('#upgrade-title').focus();
  });
  $('#upgrade-parts').addEventListener('click', () => {
    $('#upgrade-close').click();
    $('#real-builder-parts-title').scrollIntoView({block: 'start'});
    $('#real-slot-cpu').focus({preventScroll: true});
  });
  return {render};
}
