import {slotLabels, slotPartType} from './builder-common.js?v=3.49';
import {emptySlot, realById, realBuildDiff, isTypeLoaded} from './real-catalog-core.js?v=3.49';
import {exampleBuilds, exampleFor} from './example-builds.js?v=3.49';
import {cheapestBasket} from './price-view.js?v=3.49';
import {trackEvent} from './analytics.js?v=3.49';
import {$, node} from './dom-utils.js?v=3.49';

// Montajes de ejemplo: tarjetas con su precio de hoy, vista previa de los
// cambios, aplicar (con carga diferida del catálogo que falte) y deshacer.
// app.js guarda la selección y carga este módulo cuando la portada ya está lista.
const realPresets = Object.fromEntries(exampleBuilds.map(({key, build}) => [key, build]));
function presetCard({key, name, use, spec, icon}) {
  const button = node('button', '', 'button muted real-preset-card'),
    top = node('span', '', 'real-preset-top'),
    current = node('small', 'En uso', 'real-preset-current'),
    meta = node('span', '', 'real-preset-meta'),
    svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'),
    path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  button.type = 'button';
  button.dataset.realPreset = key;
  button.setAttribute('aria-label', name);
  meta.id = 'real-preset-' + key + '-spec';
  button.setAttribute('aria-describedby', meta.id);
  svg.setAttribute('class', 'real-preset-icon');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  path.setAttribute('d', icon);
  svg.append(path);
  current.setAttribute('aria-hidden', 'true');
  current.hidden = true;
  top.append(svg, current);
  const price = node('strong', '', 'real-preset-price');
  price.hidden = true;
  meta.append(node('span', use, 'real-preset-use'), node('span', spec, 'real-preset-spec'), price);
  button.append(top, node('strong', name, 'real-preset-title'), meta);
  return button;
}
export function createPresets({getChosen, setSelection, allowsSelection, ensureCatalogForType, isActiveView, partName, eur}) {
  const presetButtons = exampleBuilds.map(presetCard);
  const presetName = button => button.getAttribute('aria-label');
  $('.real-preset-controls').replaceChildren(...presetButtons);
  const presetUndo = $('#real-preset-undo'),
    presetStatus = $('#real-preset-status');
  const presetPreview = $('#real-preset-preview'),
    presetPreviewToggle = $('#real-preset-preview-toggle');
  const presetChoice = $('#real-preset-preview-choice'),
    presetPreviewCount = $('#real-preset-preview-count');
  const presetPreviewParts = $('#real-preset-preview-parts'),
    presetPreviewChecks = $('#real-preset-preview-checks');
  const presetPreviewApply = $('#real-preset-preview-apply');
  const presetMissingTypes = preset => [
    ...new Set(
      Object.entries(preset)
        .filter(([slot, id]) => typeof id === 'string' && id !== emptySlot && !realById.has(id) && !isTypeLoaded(slotPartType(slot)))
        .map(([slot]) => slotPartType(slot))
    )
  ];
  const presetAvailable = preset =>
    Object.entries(preset).every(([slot, id]) => {
      if (typeof id !== 'string' || id === emptySlot) return true;
      const part = realById.get(id);
      return Boolean(part) && part.type === slotPartType(slot) && !part.browseOnly;
    });
  let presetRequestToken = 0,
    pendingPresetButton = null,
    presetPreviewRequestToken = 0,
    pendingPresetPreviewKey = null;
  function cancelPendingPreset() {
    presetRequestToken++;
    if (pendingPresetButton) {
      pendingPresetButton.removeAttribute('aria-busy');
      pendingPresetButton = null;
    }
    if (presetStatus.textContent === 'Cargando ejemplo…') presetStatus.textContent = '';
  }
  function finishPendingPreset(button) {
    if (pendingPresetButton === button) pendingPresetButton = null;
    button.removeAttribute('aria-busy');
  }
  function cancelPendingPresetPreview() {
    presetPreviewRequestToken++;
    pendingPresetPreviewKey = null;
    presetPreviewApply.removeAttribute('aria-busy');
    presetPreviewApply.disabled = true;
  }
  let previousPresetSelection = null,
    lastPresetButton = null;
  const isActive = preset => exampleFor(getChosen())?.build === preset;
  function markActive() {
    const active = exampleFor(getChosen())?.key;
    for (const button of presetButtons) {
      const inUse = button.dataset.realPreset === active;
      button.setAttribute('aria-pressed', String(inUse));
      button.querySelector('.real-preset-current').hidden = !inUse;
    }
  }
  // El precio sale de las ofertas vigentes; si falta la de alguna pieza, no se enseña.
  function showPrices(now = Date.now()) {
    for (const button of presetButtons) {
      const parts = Object.values(realPresets[button.dataset.realPreset]).map(id => realById.get(id)),
        known = parts.every(Boolean) && cheapestBasket(parts, undefined, now),
        price = button.querySelector('.real-preset-price');
      price.hidden = !known || known.picks.includes(undefined);
      price.textContent = price.hidden ? '' : eur.format(known.total / 100);
    }
  }
  async function opened() {
    showPrices();
    const types = new Set(exampleBuilds.flatMap(({build}) => presetMissingTypes(build)));
    await Promise.allSettled([...types].map(type => ensureCatalogForType(type)));
    showPrices();
  }
  function refreshPreview() {
    if (presetPreview.open) showPresetPreview({load: false});
  }
  function clearUndo() {
    previousPresetSelection = null;
    lastPresetButton = null;
    presetUndo.hidden = true;
    presetStatus.textContent = '';
  }
  function clearPresetPreview(message) {
    presetPreviewCount.textContent = message;
    presetPreviewParts.hidden = true;
    presetPreviewParts.replaceChildren();
    presetPreviewChecks.hidden = true;
    presetPreviewChecks.replaceChildren();
    presetPreviewApply.disabled = true;
  }
  async function showPresetPreview({load = true} = {}) {
    const key = presetChoice.value,
      preset = realPresets[key];
    if (!preset) return;
    const missing = presetMissingTypes(preset);
    if (!load && (pendingPresetPreviewKey === key || missing.length)) return;
    const request = ++presetPreviewRequestToken;
    pendingPresetPreviewKey = null;
    if (missing.length) {
      pendingPresetPreviewKey = key;
      clearPresetPreview('Cargando ejemplo…');
      presetPreviewApply.setAttribute('aria-busy', 'true');
      try {
        await Promise.all(missing.map(type => ensureCatalogForType(type)));
      } catch {
        if (!isActiveView() || request !== presetPreviewRequestToken) return;
        pendingPresetPreviewKey = null;
        presetPreviewApply.removeAttribute('aria-busy');
        if (!presetPreview.open) return;
        presetPreviewApply.disabled = true;
        presetPreviewCount.textContent = 'No se pudo cargar la vista previa. Comprueba tu conexión.';
        return;
      }
      if (!isActiveView() || request !== presetPreviewRequestToken) return;
      pendingPresetPreviewKey = null;
      presetPreviewApply.removeAttribute('aria-busy');
      if (!presetPreview.open) return;
    }
    if (request !== presetPreviewRequestToken || !presetPreview.open) return;
    presetPreviewApply.removeAttribute('aria-busy');
    if (!presetAvailable(preset)) {
      clearPresetPreview('No se pudo cargar la vista previa.');
      return;
    }
    const diff = realBuildDiff(getChosen(), preset);
    if (!diff) return;
    const {differences, total, checksB} = diff,
      count = differences.length;
    presetPreviewCount.textContent =
      count === 0
        ? 'Ya usas esta configuración.'
        : count === 1
          ? 'Cambiaría 1 de ' + total + ' piezas.'
          : 'Cambiarían ' + count + ' de ' + total + ' piezas.';
    presetPreviewParts.hidden = !count;
    presetPreviewParts.replaceChildren(
      ...differences.map(({type, from, to}) => {
        const item = node('li'),
          values = node('div', '', 'real-preset-preview-models');
        for (const [side, label, part] of [
          ['current', 'Tu pieza', from],
          ['example', 'Con el ejemplo', to]
        ]) {
          const line = node('p', '', 'real-preset-preview-value');
          line.dataset.side = side;
          line.append(node('span', label, 'real-preset-preview-label'), node('span', partName(part), 'real-preset-preview-model'));
          values.append(line);
        }
        item.append(node('strong', slotLabels[type]), values);
        return item;
      })
    );
    presetPreviewChecks.replaceChildren();
    if (checksB.issues.length || checksB.warnings.length) {
      presetPreviewChecks.append(node('strong', 'Antes de montar este ejemplo'));
      const list = node('ul');
      list.append(
        ...checksB.issues.map(note => node('li', 'Incompatibilidad: ' + note)),
        ...checksB.warnings.map(note => node('li', 'Por comprobar: ' + note))
      );
      presetPreviewChecks.append(list);
    }
    presetPreviewChecks.hidden = !presetPreviewChecks.childElementCount;
    presetPreviewApply.disabled = !count || Boolean(checksB.issues.length);
  }
  for (const button of presetButtons) {
    const option = node('option', presetName(button));
    option.value = button.dataset.realPreset;
    presetChoice.append(option);
  }
  presetChoice.value = presetButtons.findLast(button => !isActive(realPresets[button.dataset.realPreset])).dataset.realPreset;
  presetChoice.addEventListener('change', () => showPresetPreview());
  presetPreview.addEventListener('toggle', () => {
    if (presetPreview.open) showPresetPreview();
    else cancelPendingPresetPreview();
  });
  $('#real-preset-preview-close').addEventListener('click', () => {
    presetPreview.open = false;
    presetPreviewToggle.focus();
  });
  presetPreviewApply.addEventListener('click', () => {
    const button = presetButtons.find(item => item.dataset.realPreset === presetChoice.value);
    if (!button || presetPreviewApply.disabled) return;
    const preset = realPresets[presetChoice.value];
    if (!preset || !presetAvailable(preset)) return;
    presetPreview.open = false;
    button.click();
    if (isActive(preset)) button.focus();
  });
  presetPreview.hidden = false;
  function commitPreset(button, preset, previous) {
    if (!setSelection({...preset})) return false;
    previousPresetSelection = previous;
    lastPresetButton = button;
    trackEvent('build_preset_applied', {preset_id: button.dataset.realPreset});
    presetStatus.textContent = 'Ejemplo cargado: ' + presetName(button) + '.';
    presetUndo.hidden = false;
    return true;
  }
  for (const button of presetButtons)
    button.addEventListener('click', async () => {
      const preset = realPresets[button.dataset.realPreset];
      if (!preset) return;
      if (isActive(preset)) {
        cancelPendingPreset();
        return;
      }
      const previous = {...getChosen()};
      const missing = presetMissingTypes(preset);
      if (!missing.length) {
        if (presetAvailable(preset)) commitPreset(button, preset, previous);
        else {
          cancelPendingPreset();
          presetStatus.textContent = 'No se pudo cargar el ejemplo.';
        }
        return;
      }
      if (pendingPresetButton === button) return;
      cancelPendingPreset();
      if (!allowsSelection(preset)) return;
      const request = presetRequestToken;
      pendingPresetButton = button;
      button.setAttribute('aria-busy', 'true');
      presetStatus.textContent = 'Cargando ejemplo…';
      const selectionAtRequest = getChosen();
      try {
        await Promise.all(missing.map(type => ensureCatalogForType(type)));
      } catch {
        if (!isActiveView() || request !== presetRequestToken) return;
        finishPendingPreset(button);
        presetStatus.textContent = 'No se pudo cargar el ejemplo. Comprueba tu conexión.';
        return;
      }
      if (!isActiveView() || request !== presetRequestToken) return;
      finishPendingPreset(button);
      if (getChosen() !== selectionAtRequest || !presetAvailable(preset)) {
        if (getChosen() === selectionAtRequest) presetStatus.textContent = 'No se pudo cargar el ejemplo.';
        return;
      }
      commitPreset(button, preset, previous);
    });
  presetUndo.addEventListener('click', () => {
    if (!previousPresetSelection) return;
    const previous = previousPresetSelection,
      trigger = lastPresetButton;
    if (!setSelection(previous)) return;
    presetStatus.textContent = 'Montaje anterior recuperado.';
    trigger.focus({preventScroll: true});
  });
  markActive();
  return {cancelPending: cancelPendingPreset, clearUndo, markActive, refreshPreview, opened, showPrices};
}
