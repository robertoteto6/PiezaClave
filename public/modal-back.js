// El botón Atrás cierra la ventana abierta en lugar de salir de la página. Al
// abrirla se añade una entrada al historial con la misma dirección. Si se cierra
// de otra forma, la entrada se queda, vale para la siguiente ventana y Atrás la
// salta: retirarla al cerrar movería el foco y volvería a lanzar los enlaces «#».
export function createModalBack({box, isOpen, close}) {
  const view = window,
    {history, location} = view,
    marked = () => history.state?.modal === 'open';
  let inside = marked(),
    // Dirección al cerrar la ventana: puede no ser la que había al abrirla.
    address = null;

  function push() {
    // La página de debajo se queda donde está al volver a ella.
    history.scrollRestoration = 'manual';
    history.replaceState({...history.state, modal: 'below'}, '');
    history.pushState({modal: 'open'}, '');
    history.scrollRestoration = 'auto';
    inside = true;
    address = null;
  }
  function sync() {
    if (isOpen()) {
      address = null;
      if (!marked()) push();
    } else if (marked()) setTimeout(() => (address = isOpen() ? null : location.href));
  }
  view.addEventListener('popstate', () => {
    const left = inside;
    inside = marked();
    // Los enlaces «#» también avisan aquí: solo cuenta volver a la página de debajo.
    if (!left || history.state?.modal !== 'below') return;
    if (!isOpen()) {
      if (address) history.replaceState(history.state, '', address);
      history.back();
      return;
    }
    // Una ventana pequeña abierta encima se cierra primero.
    const top = [...document.querySelectorAll('dialog[open]')].at(-1);
    if (top) {
      top.close();
      push();
      return;
    }
    history.scrollRestoration = 'auto';
    close();
  });
  // Con el teclado, el foco no sale a la página tapada: al pasar del final vuelve
  // al principio. Se mira solo tras pulsar Tab, para no estorbar a quien lo mueve.
  let tabbing = null;
  document.addEventListener('keydown', event => {
    if (event.key !== 'Tab' || !isOpen()) return;
    tabbing = {back: event.shiftKey, x: view.scrollX, y: view.scrollY};
    setTimeout(() => (tabbing = null));
  });
  document.addEventListener('focusin', ({target}) => {
    if (!tabbing || box.contains(target) || target.closest('dialog,.consent-banner')) return;
    const {back, x, y} = tabbing,
      reachable = [...box.querySelectorAll('a[href],button,input,select,textarea,summary,[tabindex="0"]')].filter(
        element => element.tabIndex >= 0 && !element.matches(':disabled') && element.checkVisibility({visibilityProperty: true})
      );
    tabbing = null;
    reachable.at(back ? -1 : 0)?.focus();
    view.scrollTo({left: x, top: y, behavior: 'instant'});
  });
  sync();
  return sync;
}
