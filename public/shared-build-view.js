import {slotLabels} from './builder-common.js?v=3.49';
import {emptySlot, isFullCatalogLoaded, parseRealBuildCode, realById, realChecks, realSlotsFor} from './real-catalog-core.js?v=3.49';
import {cheapestBasket, loadPublishedPrices, publishedPrices} from './price-view.js?v=3.49';
import {exampleFor} from './example-builds.js?v=3.49';
import {fitList} from './fit-summary.js?v=3.49';
import {fitTitle} from './build-summary-view.js?v=3.49';
import {partFacts} from './part-facts.js?v=3.49';
import {$, mkBtn, node} from './dom-utils.js?v=3.49';

// Un PC que llega por enlace: se ve entero, con fotos y total, antes de tocar el
// montaje de quien lo abre. Solo se carga cuando la dirección trae uno.
export function createSharedBuild({code, partName, eur, makeSlotIcon, partPhoto, getChosen, loadCatalog, usePc, canKeep, close}) {
  const box = $('#shared-pc-content');
  const money = cents => eur.format(cents / 100);
  let build = parseRealBuildCode(code),
    failed = false,
    fitOpen = false,
    // «Usar este PC» de una guía de esta web ya es la decisión: no se pregunta otra vez.
    fromGuide = false;
  try {
    const from = new URL(document.referrer);
    fromGuide = from.origin === location.origin && from.pathname !== '/';
  } catch {
    /* sin página de origen */
  }
  const isOwn = () => Object.values(getChosen()).some(id => id !== emptySlot) && !exampleFor(getChosen());
  const message = text => box.replaceChildren(node('p', text, 'budget-start-message'));

  function row(slot, offer) {
    const part = realById.get(build[slot]),
      item = node('li'),
      copy = node('span', '', 'budget-start-part'),
      icon = makeSlotIcon(part?.type ?? slot),
      frame = node('span', '', 'shared-pc-frame'),
      photo =
        part &&
        partPhoto(part, 'shared-pc-photo', () => {
          frame.classList.remove('photo-tile');
          frame.replaceChildren(icon);
        });
    if (photo) {
      photo.alt = '';
      frame.classList.add('photo-tile');
    }
    frame.append(photo || icon);
    copy.append(node('small', slotLabels[slot]), node('strong', partName(part)));
    if (part) copy.append(node('small', partFacts(part)));
    item.append(frame, copy, node('b', offer ? money(offer.priceCents) : part ? 'Sin oferta' : ''));
    if (!offer) item.dataset.state = 'none';
    return item;
  }
  // «Todo encaja» o el aviso, con sus motivos a un toque.
  function fit() {
    const checks = realChecks(build, {includeIssueDetails: true, includeWarningDetails: true}),
      {issues, warnings, count} = checks,
      title = fitTitle(issues, warnings, count < 8),
      notes = [...issues, ...warnings],
      line = node('details', '', 'shared-pc-fit'),
      list = node('ul');
    line.dataset.level = issues.length ? 'issue' : warnings.length || count < 8 ? 'pending' : 'ok';
    line.open = fitOpen;
    line.addEventListener('toggle', () => (fitOpen = line.open));
    list.append(...notes.map(note => node('li', note)));
    line.append(node('summary', title), fitList(build, checks), ...(notes.length ? [list] : []));
    return line;
  }
  function render() {
    if (!build) {
      message(
        failed
          ? 'No se pudo cargar este PC. Comprueba tu conexión.'
          : isFullCatalogLoaded()
            ? 'Este enlace no contiene un PC válido. El tuyo no ha cambiado.'
            : 'Cargando el PC…'
      );
      if (failed) box.append(mkBtn('Reintentar', 'button', '', load));
      return;
    }
    const slots = realSlotsFor(build),
      filled = slots.filter(slot => realById.has(build[slot])),
      basket = cheapestBasket(
        filled.map(slot => realById.get(build[slot])),
        publishedPrices
      ),
      picks = new Map(filled.map((slot, i) => [slot, basket.picks[i]])),
      priced = basket.picks.filter(Boolean),
      without = filled.length - priced.length,
      shipping = basket.total - priced.reduce((sum, offer) => sum + offer.priceCents, 0),
      same = slots.every(slot => (build[slot] ?? emptySlot) === (getChosen()[slot] ?? emptySlot)),
      own = isOwn();
    const focused = document.activeElement?.closest?.('#shared-pc-content') ? document.activeElement.dataset.action : '';
    const head = node('div', '', 'budget-start-head'),
      list = node('ul', '', 'budget-start-parts shared-pc-parts'),
      actions = node('div', '', 'budget-start-actions');
    head.append(
      node('span', filled.length < 8 ? 'PC con ' + filled.length + (filled.length === 1 ? ' pieza' : ' piezas') : 'PC completo'),
      node('strong', priced.length ? money(basket.total) : 'Sin precio ahora'),
      node(
        'span',
        !priced.length
          ? 'Ninguna pieza tiene oferta'
          : without
            ? 'Falta el precio de ' + without + (without === 1 ? ' pieza' : ' piezas')
            : shipping
              ? 'Con ' + money(shipping) + ' de envío'
              : 'Envío incluido'
      )
    );
    list.setAttribute('role', 'list');
    list.append(...slots.map(slot => row(slot, picks.get(slot))));
    const use = mkBtn(same ? 'Ya es tu PC. Verlo' : 'Usar este PC', 'button', '', same ? close : apply),
      leave = mkBtn(own ? 'Seguir con el mío' : 'Ahora no', 'button muted', '', close);
    use.dataset.action = 'use';
    leave.dataset.action = 'leave';
    actions.append(
      use,
      ...(same ? [] : [leave]),
      ...(own && !same
        ? [node('span', canKeep() ? 'El tuyo se guarda en «Mis montajes».' : 'Podrás volver al tuyo después.', 'subtle')]
        : [])
    );
    box.replaceChildren(head, fit(), list, actions);
    if (focused) box.querySelector('[data-action="' + focused + '"]')?.focus({preventScroll: true});
  }
  async function apply() {
    await usePc({...build}, isOwn());
  }
  // Las piezas pueden estar sin cargar: sin ellas no se sabe si el enlace es válido.
  async function load() {
    failed = false;
    render();
    try {
      await Promise.all([loadCatalog(), loadPublishedPrices().catch(() => {})]);
    } catch {
      failed = true;
    }
    build ??= parseRealBuildCode(code);
    if (build && fromGuide && !isOwn()) {
      fromGuide = false;
      await apply();
      return;
    }
    render();
  }
  load();
  return {refresh: () => build && render()};
}
