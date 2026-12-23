import {catalogBuildUrl, realById} from './real-catalog-core.js?v=3.49';
import {trackEvent} from './analytics.js?v=3.49';
import {$} from './dom-utils.js?v=3.49';

// «Compartir»: el menú del móvil si existe y, en cualquier sitio, WhatsApp.
export function shareMessage(chosen, partName) {
  const main = [chosen.cpu, chosen.gpu].map(id => realById.get(id)).filter(Boolean);
  return main.length ? 'Mira mi PC: ' + main.map(partName).join(' + ') : 'Mira mi PC en PiezaClave';
}

export function createShare({getChosen, partName}) {
  const native = $('#real-share'),
    whatsapp = $('#real-share-whatsapp');
  const pieces = () => Object.values(getChosen()).filter(id => realById.has(id)).length;
  const track = format => trackEvent('build_exported', {format, pieces_count: pieces()});
  const available = typeof navigator.share === 'function';

  // Devuelve false si aquí no se puede compartir y hay que ofrecer otra vía.
  async function share() {
    const url = catalogBuildUrl(getChosen(), location.href);
    if (!available || !url || !pieces()) return false;
    try {
      await navigator.share({title: 'Mi PC en PiezaClave', text: shareMessage(getChosen(), partName), url});
      track('share');
    } catch (error) {
      // Cerrar el menú sin elegir nada no es un fallo.
      if (error?.name !== 'AbortError') return false;
    }
    return true;
  }
  function refresh() {
    const url = catalogBuildUrl(getChosen(), location.href);
    if (url) whatsapp.href = 'https://wa.me/?text=' + encodeURIComponent(shareMessage(getChosen(), partName) + ' ' + url);
  }
  native.hidden = !available;
  whatsapp.classList.toggle('muted', available);
  native.addEventListener('click', async () => {
    if (!(await share())) $('#real-build-copy').click();
  });
  for (const event of ['pointerdown', 'focus', 'click']) whatsapp.addEventListener(event, refresh);
  whatsapp.addEventListener('click', () => track('whatsapp'));
  refresh();
  return {
    share,
    // En pantallas táctiles el botón de la portada abre directamente el menú.
    direct: () => available && pieces() > 0 && window.matchMedia('(pointer:coarse)').matches
  };
}
