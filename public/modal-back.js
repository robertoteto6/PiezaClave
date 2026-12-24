// El botón Atrás cierra la ventana abierta en lugar de salir de la página. Al
// abrirla se añade una entrada al historial con la misma dirección; al cerrarla
// de otra forma, esa entrada se retira para no tener que pulsar Atrás dos veces.
export function createModalBack({isOpen, close}) {
  const view = window,
    {history, location} = view,
    marked = () => Boolean(history.state?.modal);
  // Al volver de otra página, la entrada de la ventana puede seguir ahí.
  let entry = marked(),
    // Dirección con la que se queda la página al retirar la entrada, o null.
    leaving = null;

  const push = () => {
    history.scrollRestoration = 'manual';
    history.pushState({modal: true}, '');
    entry = true;
  };
  function sync() {
    if (leaving !== null) return;
    if (isOpen()) {
      if (!entry) push();
      return;
    }
    // Al cambiar de una ventana a otra hay un instante sin ninguna abierta.
    if (entry)
      setTimeout(() => {
        if (!entry || leaving !== null || isOpen()) return;
        entry = false;
        // Un enlace interno pudo añadir otra entrada: la de la ventana ya no es la última.
        if (!marked()) return;
        leaving = location.href;
        history.back();
      });
  }
  view.addEventListener('popstate', () => {
    if (leaving !== null) {
      // Lo que se cambió en la dirección con la ventana abierta se conserva.
      if (location.href !== leaving) history.replaceState(history.state, '', leaving);
      leaving = null;
      history.scrollRestoration = 'auto';
      sync();
      return;
    }
    if (!entry || marked()) return;
    entry = false;
    // Una ventana pequeña abierta encima se cierra primero.
    const top = [...document.querySelectorAll('dialog[open]')].at(-1);
    if (top) {
      top.close();
      push();
      return;
    }
    history.scrollRestoration = 'auto';
    if (isOpen()) close();
  });
  sync();
  return sync;
}
