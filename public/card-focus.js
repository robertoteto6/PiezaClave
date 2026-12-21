// Foco en las tarjetas del catálogo y en las filas del resumen. Se repintan
// enteras cuando termina de cargar el catálogo, y el botón que tenía el foco
// (o el que abrió un diálogo) deja de existir: al volver hay que buscar el
// mismo control de la misma pieza en el repintado.
const cards = '.real-card[data-part-id],.real-summary-row[data-part-id]';
const controls = [
  '[data-real-id]',
  '.trial-open',
  '[data-compare-id]',
  '[data-price-action]',
  '.real-amazon-action',
  '.real-photo-zoom',
  '.real-thumb-btn',
  '.part-link',
  '[data-analytics-event="official_click"]',
  '.real-summary-alternatives',
  '.real-summary-remove',
  'summary'
];

export function trackCardFocus(roots) {
  let last = null;
  const remember = event => {
    const target = event.target;
    if (!target?.closest || target.closest('dialog')) return;
    last = null;
    const root = roots.find(item => item.contains(target));
    const card = root && target.closest(cards);
    if (!card) return;
    const control = controls.find(selector => target.closest(selector));
    if (control) last = {root, partId: card.dataset.partId, control};
  };
  // Además del foco, el clic: Safari no enfoca los botones al pulsarlos.
  for (const name of ['focusin', 'click']) document.addEventListener(name, remember, true);
  // Solo actúa si el foco se ha perdido; nunca se lo quita a otro elemento.
  function restore() {
    const active = document.activeElement;
    // Al cerrarse un diálogo, el navegador aún puede dar por enfocado su botón.
    const lost = !active || active === document.body || active.closest('dialog:not([open])');
    if (!last || !lost || document.querySelector('dialog[open]')) return;
    const card = [...last.root.querySelectorAll(cards)].find(item => item.dataset.partId === last.partId);
    card?.querySelector(last.control)?.focus({preventScroll: true});
  }
  document.addEventListener('close', restore, true);
  return {restore};
}
