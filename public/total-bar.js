import {$, mkBtn, node, setText} from './dom-utils.js?v=3.49';

// En el móvil el importe y el siguiente paso siguen a la vista al desplazarse.
let bar = null;
export function setupTotalBar(openShopping, openReview, openGuide) {
  if (bar) return;
  const money = $('.real-builder-footer'),
    [total, state] = $('#real-build-price').children,
    identity = $('#real-builder-identity'),
    consent = $('#consent-banner'),
    header = $('#real-quick-search');
  bar = node('aside', '', 'total-bar');
  bar.setAttribute('aria-label', 'Total de mi montaje');
  bar.hidden = true;
  const copy = node('p'),
    amount = node('strong'),
    note = node('span');
  copy.append(amount, note);
  // Solo tiene sentido comprar después de elegir piezas y resolver conflictos.
  const next = () => {
    if (state.dataset.state === 'issue') return {label: 'Arreglar', open: openReview};
    if (state.dataset.state === 'empty') return {label: 'Elegir piezas', open: openGuide};
    return {label: 'Lista de compra', open: openShopping};
  };
  const action = mkBtn('', 'button', '', () => next().open());
  bar.append(copy, action);
  document.body.append(bar);

  let moneyVisible = true;
  const sync = () => {
    setText(amount, total.textContent);
    setText(note, (identity.hasAttribute('data-example') ? 'Ejemplo · ' : '') + state.textContent);
    note.dataset.state = state.dataset.state ?? '';
    setText(action, next().label);
    const active = document.activeElement;
    const editing = header.contains(active) || active?.closest('.real-filters,textarea,select,input:not([type=checkbox],[type=radio])');
    bar.hidden = moneyVisible || Boolean(editing) || !consent.hidden;
  };
  new IntersectionObserver(entries => {
    moneyVisible = entries.at(-1).isIntersecting;
    sync();
  }).observe(money);
  // Reserva su altura real y retírala si tapa más de un tercio de la pantalla.
  const fit = () => {
    const height = bar.offsetHeight;
    if (!height) return;
    const fits = height <= window.innerHeight / 3;
    bar.style.visibility = fits ? '' : 'hidden';
    document.documentElement.style.setProperty('--bar-height', (fits ? height : 0) + 'px');
  };
  if (window.ResizeObserver) new window.ResizeObserver(fit).observe(bar);
  window.addEventListener('resize', fit);
  const watch = new MutationObserver(sync);
  watch.observe($('#real-build-price'), {subtree: true, childList: true, characterData: true, attributes: true});
  watch.observe(identity, {attributes: true, attributeFilter: ['data-example']});
  watch.observe(consent, {attributes: true, attributeFilter: ['hidden']});
  document.addEventListener('focusin', sync);
  document.addEventListener('focusout', () => queueMicrotask(sync));
}
