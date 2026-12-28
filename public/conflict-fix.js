import {nominalStorageGb, realById, realChecks, realProducts, realSlotsFor} from './real-catalog-core.js?v=3.49';
import {cheapestBasket, loadPublishedPrices, priceOrderKeys, publishedPrices} from './price-view.js?v=3.49';
import {distance} from './priced-alternatives.js?v=3.49';
import {reviewCountLabel} from './build-summary-view.js?v=3.49';
import {isBought, ownSlots} from './bought-parts.js?v=3.49';
import {mkBtn, node} from './dom-utils.js?v=3.49';

// Arreglo de un conflicto con piezas en oferta. Una propuesta solo vale si deja
// el PC entero sin conflictos, aunque para eso haya que cambiar varias piezas.
const maxChanges = 3,
  tries = 60,
  branches = 3;

// Si nada tan bueno como la pieza original encaja, lo razonable de cada tipo.
const strongCores = ({cores, threads}) => (threads > cores ? threads - cores : cores);
const relaxed = {
  // Entre marcas no se cuentan igual los núcleos: solo los de alto rendimiento.
  cpu: ({spec: from, model}, {spec: to, model: other}) =>
    strongCores(to) >= strongCores(from) &&
    to.boostGhz >= from.boostGhz - 0.2 &&
    !/X3D/.test(model) &&
    !/G[TE]?$|\b(?:5500|8\d00F)/.test(other),
  board: (from, to) => !/\b[AH]\d{3}/i.test(to.model) && to.spec.dimmSlots >= 2,
  psu: (from, to, chosen) =>
    to.spec.watts >= Math.max(550, realById.get(chosen.gpu)?.spec.psuMin ?? 0) &&
    /Bronze|Silver|Gold|Platinum|Titanium/.test(to.spec.efficiency ?? ''),
  case: (from, to) => /(?:^|\D)[2-9] ventiladores/.test(to.summary),
  cooler: (from, to) => to.spec.radiatorClass || to.spec.height >= 120,
  ssd: (from, to) => (nominalStorageGb(to) ?? 0) >= (nominalStorageGb(from) ?? 0)
};

function candidatesFor(slot, chosen, offers) {
  const from = realById.get(chosen[slot]);
  return (offers[from.type] ?? [])
    .flatMap(({part, total}) => {
      if (part.id === from.id) return [];
      const gap = distance[from.type](from, part, chosen) ?? (relaxed[from.type]?.(from, part, chosen) ? 0.5 : null);
      return gap === null ? [] : [{part, score: total * (1 + gap)}];
    })
    .sort((a, b) => a.score - b.score || a.part.id.localeCompare(b.part.id));
}

// Propuestas, de la mejor a la peor. `keep` es la pieza recién elegida: lo que
// se quiere conservar si se puede; `before`, el montaje de antes de elegirla.
// `fixed` son las que no se deben tocar.
export function conflictFixes(chosen, {rows = publishedPrices, now = Date.now(), keep = '', before = null, fixed = []} = {}) {
  const start = realChecks(chosen);
  if (!start.issues.length) return [];
  const keys = priceOrderKeys(realProducts, rows, now),
    offers = {};
  for (const part of realProducts) {
    const [pending, total] = keys.get(part.id) ?? [1];
    if (!pending && !part.browseOnly) (offers[part.type] ??= []).push({part, total});
  }
  const known = new Set(start.warnings),
    found = new Map();
  function solve(build, changed) {
    const {issueDetails} = realChecks(build, {includeIssueDetails: true}),
      types = issueDetails[0].types.filter(slot => !changed.includes(slot) && !fixed.includes(slot));
    for (const slot of types) {
      const slots = [...changed, slot],
        key = [...slots].sort().join();
      let clean = null,
        warned = null;
      const partial = [];
      for (const {part, score} of candidatesFor(slot, build, offers).slice(0, tries)) {
        const next = {...build, [slot]: part.id},
          after = realChecks(next, {includeIssueDetails: true});
        if (!after.issues.length) {
          if (after.warnings.every(note => known.has(note))) clean ??= {next, score};
          else warned ??= {next, score};
          if (clean) break;
        } else if (
          partial.length < branches &&
          slots.length < maxChanges &&
          // Lo que quede por arreglar tiene que poder arreglarse sin volver atrás.
          !after.issues.includes(issueDetails[0].message) &&
          after.issueDetails.every(({types: rest}) => rest.some(type => !slots.includes(type) && !fixed.includes(type)))
        )
          partial.push(next);
      }
      const done = clean ?? warned;
      if (done) {
        const total = costOf(done.next, slots, rows, now).total,
          rank = (clean ? 0 : 1e9) + total;
        if (!found.has(key) || rank < found.get(key).rank) found.set(key, {next: done.next, slots, rank});
      }
      // Con esta pieza sola ya se arregla: cambiar además otra sobra.
      if (!done) for (const next of partial) solve(next, slots);
    }
  }
  solve(chosen, []);
  // Lo más natural para la pieza recién elegida es volver a la que había.
  if (before && !fixed.includes(keep) && realById.has(before[keep]) && !realChecks(before).issues.length)
    found.set(keep, {next: before, slots: [keep], rank: 0});
  const all = [...found.values()],
    wanted = ['cpu', 'gpu', 'case'].includes(keep);
  return all
    .filter(({slots}) => !all.some(other => other.slots.length < slots.length && other.slots.every(slot => slots.includes(slot))))
    .sort((a, b) => (wanted && a.slots.includes(keep) - b.slots.includes(keep)) || a.slots.length - b.slots.length || a.rank - b.rank)
    .map(({next, slots}) => ({next, ...costOf(next, slots, rows, now, chosen)}));
}

// Lo que cuestan las piezas nuevas y, si las de antes también tienen oferta,
// cuánto cambia el total del PC.
function costOf(next, slots, rows, now, chosen = null) {
  const order = realSlotsFor(next).filter(slot => slots.includes(slot)),
    basketOf = build => {
      const filled = realSlotsFor(build).filter(slot => realById.has(build[slot])),
        ids = new Set(filled.map(slot => build[slot])),
        {picks, total} = cheapestBasket(
          filled.map(slot => realById.get(build[slot])),
          rows.filter(row => ids.has(row?.productId)),
          now
        );
      return {total, complete: slots.every(slot => picks[filled.indexOf(slot)]), picks: order.map(slot => picks[filled.indexOf(slot)])};
    };
  const after = basketOf(next);
  if (!chosen) return after;
  const before = basketOf(chosen);
  return {slots: order, total: after.total, offers: after.picks, delta: before.complete ? after.total - before.total : null};
}

const names = {
  cpu: 'el procesador',
  gpu: 'la gráfica',
  board: 'la placa',
  ram: 'la memoria',
  ssd: 'el disco',
  psu: 'la fuente',
  case: 'la caja',
  cooler: 'el disipador',
  ssd2: 'el segundo disco'
};
const list = new Intl.ListFormat('es');
export const slotNames = slots => list.format(slots.map(slot => names[slot]));

// El mismo aviso con su arreglo donde haga falta verlo: junto a las piezas, en
// la revisión y en la lista de compra (elementos con data-conflict-fix).
export function createConflictFix({partName, eur, loadCatalog, getChosen, getPrevious, setSelection, review}) {
  const hosts = [...document.querySelectorAll('[data-conflict-fix]')],
    euros = new Intl.NumberFormat('es-ES', {style: 'currency', currency: 'EUR', maximumFractionDigits: 0});
  let fixes = null,
    before = null,
    undo = null,
    last = null,
    keep = '',
    restoring = false,
    state = 'idle',
    drawn = '';
  const same = (a, b) => realSlotsFor(a, b).every(slot => a[slot] === b[slot]);

  function change(fix, slot, i) {
    const row = node('li'),
      copy = node('span');
    copy.append(
      node('strong', partName(realById.get(fix.next[slot]))),
      node('small', before?.[slot] === fix.next[slot] ? 'La que tenías antes' : 'En lugar de ' + partName(realById.get(getChosen()[slot])))
    );
    row.append(copy, node('b', fix.offers[i] ? eur.format(fix.offers[i].priceCents / 100) : 'Sin oferta'));
    return row;
  }
  function option(fix, first) {
    const box = node('div', '', 'conflict-option'),
      head = node('div', '', 'conflict-option-head'),
      changes = node('ul'),
      amount = fix.delta === null ? null : Math.round(fix.delta / 100),
      title = 'Cambiar ' + slotNames(fix.slots);
    head.append(node('strong', title));
    if (amount !== null) {
      const delta = node('span', amount ? (amount > 0 ? '+' : '−') + euros.format(Math.abs(amount)) : 'Mismo precio', 'price-delta');
      delta.dataset.dir = amount > 0 ? 'more' : amount < 0 ? 'less' : 'same';
      head.append(delta);
    }
    changes.setAttribute('role', 'list');
    changes.append(...fix.slots.map((slot, i) => change(fix, slot, i)));
    box.append(
      head,
      changes,
      mkBtn('Arreglar', first ? 'button' : 'button muted', 'Arreglar: ' + title.toLowerCase(), event => apply(fix, event))
    );
    return box;
  }
  function focusIn(host) {
    host.querySelector('button')?.focus({preventScroll: true});
  }
  function apply(fix, event) {
    const host = event.target.closest('[data-conflict-fix]'),
      previous = getChosen();
    undo = {previous, next: fix.next, keep, before};
    // Con piezas bloqueadas («Conservar») no cambia nada y se abre su panel.
    if (!setSelection(fix.next)) {
      undo = null;
      return;
    }
    focusIn(host);
  }
  function revert(event) {
    const host = event.target.closest('[data-conflict-fix]'),
      {previous, ...picked} = undo;
    restoring = true;
    if (setSelection(previous)) {
      ({keep, before} = picked);
      undo = null;
      focusIn(host);
    } else restoring = false;
  }
  function draw() {
    const chosen = getChosen(),
      {issues, warnings} = realChecks(chosen);
    // Los precios se refrescan a menudo: sin cambios no se vuelve a pintar.
    const key = JSON.stringify([chosen, state, issues, Boolean(undo), fixes?.map(({next, total, delta}) => [next, total, delta])]);
    if (key === drawn) return;
    drawn = key;
    for (const host of hosts) {
      const inside = host.contains(document.activeElement);
      // En la revisión, este recuadro sustituye a la lista de conflictos; sin
      // arreglo con oferta se queda la lista, que ofrece cada pieza.
      const reviewing = Boolean(host.closest('.real-build'));
      host.hidden = issues.length ? reviewing && !fixes?.length : !undo;
      host.dataset.state = issues.length ? 'issue' : 'done';
      if (undo && !issues.length) {
        const done = node('p', 'Arreglado. ' + reviewCountLabel(issues, warnings) + '.');
        done.setAttribute('role', 'status');
        host.replaceChildren(done, mkBtn('Deshacer', 'button muted', 'Deshacer el arreglo', revert));
      } else if (issues.length) {
        const text = node('div', '', 'conflict-text');
        text.append(
          node('strong', issues.length === 1 ? 'Hay una pieza que no encaja' : 'Hay piezas que no encajan'),
          ...issues.map(issue => node('p', issue))
        );
        host.replaceChildren(text);
        if (fixes?.length) host.append(...fixes.slice(0, 2).map((fix, i) => option(fix, !i)));
        else if (state === 'loading') host.append(node('p', 'Buscando cómo arreglarlo…', 'subtle'));
        else if (state === 'failed') {
          host.append(node('p', 'No se pudo buscar el arreglo. Comprueba tu conexión.', 'subtle'));
          host.append(mkBtn('Reintentar', 'button', '', retry), mkBtn('Elegir yo la pieza', 'button muted', '', review));
        } else {
          host.append(node('p', 'Ahora no hay ninguna oferta que lo arregle sin empeorar tu PC.', 'subtle'));
          host.append(mkBtn('Elegir yo la pieza', 'button muted', '', review));
        }
      } else host.replaceChildren();
      if (inside && !host.contains(document.activeElement)) focusIn(host);
    }
  }
  function retry() {
    state = 'idle';
    render();
  }
  function search() {
    const chosen = getChosen(),
      own = ownSlots(chosen),
      options = {keep, before, fixed: realSlotsFor(chosen).filter(slot => own.has(slot) || isBought(slot, chosen[slot]))};
    fixes = conflictFixes(chosen, options);
    // Lo ya comprado solo se toca si no hay otra salida.
    if (!fixes.length && options.fixed.length) fixes = conflictFixes(chosen, {keep, before});
    state = 'ready';
  }
  async function render() {
    const chosen = getChosen();
    if (last !== chosen) {
      const previous = getPrevious(),
        changed = previous && !restoring ? realSlotsFor(previous, chosen).filter(slot => previous[slot] !== chosen[slot]) : [];
      if (!restoring) {
        keep = changed.length === 1 ? changed[0] : '';
        before = keep ? previous : null;
      }
      restoring = false;
      fixes = null;
      last = chosen;
      if (state === 'failed') state = 'idle';
    }
    if (undo && !same(undo.next, chosen)) undo = null;
    if (!realChecks(chosen).issues.length) {
      fixes = null;
      draw();
      return;
    }
    if (state !== 'ready') {
      if (state === 'loading') return;
      // Sin conexión no se insiste solo: lo pide «Reintentar» u otro cambio de pieza.
      if (state === 'failed') {
        draw();
        return;
      }
      state = 'loading';
      draw();
      try {
        await Promise.all([loadCatalog(), loadPublishedPrices()]);
        state = 'ready';
      } catch {
        state = 'failed';
      }
      return render();
    }
    if (!fixes) search();
    draw();
  }
  return {render};
}
