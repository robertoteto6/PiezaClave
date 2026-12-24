// El botón Atrás cierra la ventana abierta en lugar de salir de la página. Al
// abrirla se añade una entrada al historial con la misma dirección. Si se cierra
// de otra forma, la entrada se queda, vale para la siguiente ventana y Atrás la
// salta: retirarla al cerrar movería el foco y volvería a lanzar los enlaces «#».
export function createModalBack({isOpen, close}) {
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
  sync();
  return sync;
}
