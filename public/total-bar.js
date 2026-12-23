import {$, mkBtn, node, setText} from './dom-utils.js?v=3.49';

// Barra inferior del móvil: repite el total de «Monta tu PC» y abre la lista
// de compra. Se esconde cuando ese recuadro ya está a la vista o estorbaría.
let bar = null;
export function setupTotalBar(openShopping, openReview) {
  if (bar) return;
  const money = $('.real-builder-footer'),
    [total, state] = $('#real-build-price').children,
    consent = $('#consent-banner'),
    header = $('#real-quick-search');
  bar = node('aside', '', 'total-bar');
  bar.setAttribute('aria-label', 'Total de mi montaje');
  bar.hidden = true;
  const copy = node('p'),
    amount = node('strong'),
    note = node('span');
  copy.append(amount, note);
  // Con piezas que no encajan, lo primero es arreglarlo.
  const broken = () => state.dataset.state === 'issue',
    action = mkBtn('Lista de compra', 'button', '', () => (broken() ? openReview : openShopping)());
  bar.append(copy, action);
  document.body.append(bar);

  let moneyVisible = true;
  const sync = () => {
    setText(amount, total.textContent);
    setText(note, state.textContent);
    note.dataset.state = state.dataset.state ?? '';
    setText(action, broken() ? 'Arreglar' : 'Lista de compra');
    const active = document.activeElement;
    const typing = header.contains(active) || Boolean(active?.matches('textarea,select,input:not([type=checkbox],[type=radio])'));
    bar.hidden = moneyVisible || typing || !consent.hidden;
  };
  new IntersectionObserver(entries => {
    moneyVisible = entries.at(-1).isIntersecting;
    sync();
  }).observe(money);
  const watch = new MutationObserver(sync);
  watch.observe($('#real-build-price'), {subtree: true, childList: true, characterData: true, attributes: true});
  watch.observe(consent, {attributes: true, attributeFilter: ['hidden']});
  document.addEventListener('focusin', sync);
  document.addEventListener('focusout', () => queueMicrotask(sync));
}
