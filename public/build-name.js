import {categories, buildNameKey, normalizeBuildName} from './builder-common.js?v=3.49';
import {emptySlot, parseRealBuildCode, realById, realSlotsFor, serializeRealBuildCode} from './real-catalog-core.js?v=3.49';
import {cheapestBasket, loadPublishedPrices, summarizeBuildPrices} from './price-view.js?v=3.49';
import {$, node} from './dom-utils.js?v=3.49';
import {parseGpuChip} from './gpu-models.js?v=3.49';

// Deja sitio para « (2)» en los 40 caracteres que admite un nombre.
const maxLength = 36;
const euros = new Intl.NumberFormat('es-ES', {maximumFractionDigits: 0, useGrouping: 'always'});

// «PC de 1.830 € con RTX 5070». El importe solo aparece con el PC completo y
// con precio en todas sus piezas; va redondeado a decenas porque cambia a diario.
export function suggestedName(chosen, taken = [], rows = undefined, now = Date.now()) {
  const gpu = realById.get(chosen.gpu),
    main = (gpu && (parseGpuChip(gpu.model) ?? gpu.model)) || realById.get(chosen.cpu)?.model,
    parts = realSlotsFor(chosen)
      .map(slot => realById.get(chosen[slot]))
      .filter(Boolean),
    complete = Object.keys(categories).every(type => chosen[type] !== emptySlot),
    {count, covered, subtotal} = summarizeBuildPrices(parts, rows, now),
    price = complete && covered === count ? ' de ' + euros.format(Math.round(subtotal / 1000) * 10) + ' €' : '',
    base = (main ? ['PC' + price + ' con ' + main, 'PC con ' + main] : []).find(name => name.length <= maxLength) ?? 'Mi PC' + price;
  const used = new Set(taken.map(buildNameKey));
  let name = base;
  for (let copy = 2; used.has(buildNameKey(name)); copy++) name = base + ' (' + copy + ')';
  return name;
}

// Total de hoy de cada copia y lo que ha cambiado desde la primera vez que se vio
// aquí (al guardarla). Se compara solo con las ocho piezas con precio.
const priceKey = 'piezaclave-precio-guardado';
const day = new Intl.DateTimeFormat('es-ES', {day: 'numeric', month: 'long'});
export function savedPrice(code, first, now = Date.now(), rows = undefined) {
  const build = parseRealBuildCode(code),
    parts = build
      ? realSlotsFor(build)
          .map(slot => realById.get(build[slot]))
          .filter(Boolean)
      : [];
  if (!parts.length) return null;
  const {picks, total} = cheapestBasket(parts, rows, now),
    missing = picks.filter(pick => !pick).length;
  if (missing === parts.length) return null;
  const text = 'Hoy ' + euros.format(total / 100) + ' €';
  if (missing) return {text: text + ' · ' + (missing === 1 ? 'falta el precio de 1 pieza' : 'falta el precio de ' + missing + ' piezas')};
  const change = first ? Math.round((total - first.total) / 100) : 0;
  return {
    total,
    dir: change < 0 ? 'less' : change > 0 ? 'more' : 'same',
    text,
    change: change ? (change < 0 ? 'Baja ' : 'Sube ') + euros.format(Math.abs(change)) + ' € desde el ' + day.format(first.at) : ''
  };
}
function showSavedPrices(saved, rowOf) {
  if (!saved.length) return;
  loadPublishedPrices().then(
    () => {
      let stored = {};
      try {
        stored = JSON.parse(localStorage.getItem(priceKey)) ?? {};
      } catch {
        /* sin almacenamiento no hay con qué comparar */
      }
      const kept = {};
      for (const entry of saved) {
        const own = stored[entry.code],
          first = Number.isFinite(own?.total) && Number.isFinite(own?.at) ? own : null,
          price = savedPrice(entry.code, first),
          row = rowOf(entry);
        if (first) kept[entry.code] = first;
        else if (price?.total) kept[entry.code] = {total: price.total, at: Date.now()};
        if (!row) continue;
        const line = row.querySelector('.real-saved-price') ?? node('p', '', 'real-saved-price');
        line.hidden = !price;
        line.replaceChildren(node('strong', price?.text ?? ''));
        if (price?.change) {
          const change = node('span', price.change, 'price-delta');
          change.dataset.dir = price.dir;
          line.append(change);
        }
        if (!line.isConnected) row.querySelector('.real-saved-identity').after(line);
      }
      try {
        localStorage.setItem(priceKey, JSON.stringify(kept));
      } catch {
        /* solo esta sesión */
      }
    },
    () => {}
  );
}

// Nombres de «Mis montajes»: la propuesta al guardar y la ventana de cambiar nombre.
export function createBuildNames({input, status, getChosen, getSaved, persist, redraw, rowOf}) {
  let last = '';
  // Rellena el campo mientras no se haya escrito nada propio. Con el montaje ya
  // guardado queda vacío: otra copia igual necesita un nombre elegido. Con el
  // cursor dentro no se toca: movería la selección de quien está escribiendo.
  const suggest = () => {
    if (document.activeElement === input || (input.value && input.value !== last)) return;
    const saved = getSaved(),
      code = serializeRealBuildCode(getChosen());
    last =
      !code || saved.some(entry => entry.code === code)
        ? ''
        : suggestedName(
            getChosen(),
            saved.map(entry => entry.name)
          );
    input.value = last;
  };
  loadPublishedPrices().then(suggest, suggest);
  const renameDialog = $('#real-rename-dialog'),
    renameName = $('#real-rename-name'),
    renameError = $('#real-rename-error');
  let renamingEntry = null;
  function resetRenameError() {
    renameName.removeAttribute('aria-invalid');
    renameError.textContent = '';
  }
  function showRenameError(message) {
    renameName.setAttribute('aria-invalid', 'true');
    renameError.textContent = message;
    renameName.focus();
  }
  function rename(entry) {
    renamingEntry = entry;
    renameName.value = entry.name;
    resetRenameError();
    renameDialog.showModal();
    renameName.select();
  }
  $('#real-rename-cancel').addEventListener('click', () => renameDialog.close());
  renameDialog.addEventListener('close', () => {
    if (!renameDialog.open) renamingEntry = null;
  });
  renameName.addEventListener('input', resetRenameError);
  $('#real-rename-form').addEventListener('submit', event => {
    event.preventDefault();
    const entry = renamingEntry,
      name = normalizeBuildName(renameName.value),
      key = buildNameKey(name);
    if (!entry || !getSaved().includes(entry)) {
      renameDialog.close();
      return;
    }
    if (!name) {
      showRenameError('Escribe un nombre de hasta 40 caracteres.');
      return;
    }
    if (getSaved().some(item => item !== entry && buildNameKey(item.name) === key)) {
      showRenameError('Ya existe un montaje con ese nombre. Elige otro.');
      return;
    }
    const before = entry.name;
    renameDialog.close();
    if (before === name) return;
    entry.name = name;
    const saved = persist();
    redraw({before, after: name});
    (rowOf(entry)?.querySelector('.real-saved-rename') ?? input).focus();
    status.textContent = saved ? 'Montaje renombrado: ' + name + '.' : 'Renombrado solo en esta sesión; no se pudo actualizar el guardado.';
  });

  return {
    rename,
    refresh() {
      suggest();
      showSavedPrices(getSaved(), rowOf);
    }
  };
}
