import {slotLabels} from './builder-common.js?v=3.49';
import {loadPublishedPrices} from './price-view.js?v=3.49';
import {budgetProposal, parseEuros} from './budget-proposal.js?v=3.49';
import {gpuPlayable, gpuSummaryOf} from './part-facts.js?v=3.49';
import {$, mkBtn, node, setText} from './dom-utils.js?v=3.49';
import {trackEvent} from './analytics.js?v=3.49';

// «Tengo un presupuesto» con un importe libre: enseña el PC que sale por ese
// dinero antes de tocar el montaje. Se carga al pedir la primera propuesta.
export function createBudgetStart({partName, eur, makeSlotIcon, loadCatalog, getLimit, openPresets, usePc}) {
  const form = $('#budget-start-form'),
    input = $('#budget-start-amount'),
    result = $('#budget-start-result');
  const money = cents => eur.format(cents / 100);
  const number = new Intl.NumberFormat('es-ES', {useGrouping: 'always'});
  const amount = cents => number.format(cents / 100);
  let request = 0;

  function message(text) {
    result.replaceChildren(node('p', text, 'budget-start-message'));
  }
  function partRow(part, offer) {
    const item = node('li'),
      copy = node('span', '', 'budget-start-part');
    copy.append(node('small', slotLabels[part.type]), node('strong', partName(part)));
    item.append(makeSlotIcon(part.type), copy, node('b', money(offer.priceCents)));
    return item;
  }
  // A qué se puede jugar: los FPS medidos con esa gráfica. Sin pruebas no sale.
  function games(gpu) {
    const summary = gpuSummaryOf(gpu);
    if (!summary?.games.length) return [];
    const box = node('section', '', 'budget-start-games'),
      list = node('ul', '', 'real-play-games');
    list.setAttribute('role', 'list');
    for (const [game, fps, quality] of summary.games) {
      const item = node('li');
      item.append(node('span', game), node('strong', fps + ' FPS'), node('small', quality));
      list.append(item);
    }
    const playable = gpuPlayable(gpu);
    box.append(
      node('h3', playable ? 'Para ' + playable.verb + ' a ' + playable.resolution : 'Gráfica justa para ' + summary.resolution),
      ...(playable
        ? []
        : [
            node(
              'p',
              'No todos los juegos llegan a 60 FPS con la calidad probada: tendrás que bajarla o subir el presupuesto.',
              'budget-start-warning'
            )
          ]),
      list,
      node('small', 'FPS medidos con un procesador potente.')
    );
    return [box];
  }
  function show(limit, {build, parts, basket, total, fits}) {
    const head = node('div', '', 'budget-start-head'),
      list = node('ul', '', 'budget-start-parts'),
      shipping = total - basket.picks.reduce((sum, offer) => sum + offer.priceCents, 0);
    head.dataset.state = fits ? 'ok' : 'over';
    head.append(
      node('span', fits ? 'Tu PC completo' : 'Con ' + money(limit) + ' no llega. El más barato ahora:'),
      node('strong', money(total)),
      node('span', fits ? 'Te sobran ' + money(limit - total) : 'Faltan ' + money(total - limit))
    );
    list.setAttribute('role', 'list');
    list.append(...parts.map((part, i) => partRow(part, basket.picks[i])));
    if (shipping) {
      const item = node('li', '', 'budget-start-shipping');
      item.append(node('span', 'Envío'), node('b', money(shipping)));
      list.append(item);
    }
    const previous = getLimit();
    const remember = node('input');
    remember.type = 'checkbox';
    remember.checked = previous === null;
    const choice = node('label', '', 'budget-start-limit');
    choice.append(
      remember,
      previous === null
        ? 'Guardar ' + amount(limit) + ' € como mi límite'
        : 'Cambiar mi límite de ' + amount(previous) + ' € a ' + amount(limit) + ' €'
    );
    choice.hidden = previous === limit;
    const actions = node('div', '', 'budget-start-actions');
    actions.append(
      mkBtn('Usar este PC', 'button', '', () => {
        if (usePc(build, remember.checked ? limit : null)) trackEvent('build_preset_applied', {preset_id: 'presupuesto'});
      }),
      node('span', 'Pantalla, teclado, ratón y Windows van aparte.', 'subtle')
    );
    result.replaceChildren(head, choice, ...games(parts.find(part => part.type === 'gpu')), list, actions);
  }
  async function propose() {
    const limit = parseEuros(input.value),
      current = ++request;
    input.setAttribute('aria-invalid', String(!limit));
    if (!limit) {
      message('Escribe un importe en euros, por ejemplo 1.200.');
      input.focus();
      return;
    }
    input.value = amount(limit);
    message('Buscando piezas…');
    result.setAttribute('aria-busy', 'true');
    let proposal = null,
      failed = false;
    try {
      const [rows] = await Promise.all([loadPublishedPrices(), loadCatalog()]);
      proposal = budgetProposal(limit, rows);
    } catch {
      failed = true;
    }
    if (current !== request) return;
    result.removeAttribute('aria-busy');
    if (proposal) show(limit, proposal);
    else if (failed) message('No se pudo cargar el catálogo. Inténtalo de nuevo.');
    else {
      message('Ahora no hay ofertas suficientes para calcular un PC completo. Puedes explorar montajes de ejemplo sin cambiar tus piezas.');
      result.append(mkBtn('Ver ejemplos', 'button muted budget-start-message', '', openPresets));
    }
  }
  // Una edición invalida tanto la propuesta visible como una respuesta en vuelo.
  function resetResult() {
    request++;
    result.removeAttribute('aria-busy');
    setText(result, '');
  }
  input.addEventListener('input', resetResult);
  form.addEventListener('submit', event => {
    event.preventDefault();
    propose();
  });
  return {
    start(initial) {
      input.disabled = false;
      form.querySelector('button').disabled = false;
      input.removeAttribute('aria-invalid');
      input.value = initial;
      resetResult();
      if (initial) propose();
      else input.focus();
    }
  };
}
