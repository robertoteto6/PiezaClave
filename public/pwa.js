if (window.isSecureContext && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js').catch(error => {
    console.warn('No se pudo activar el aviso sin conexión de PiezaClave.', error);
  });
}
