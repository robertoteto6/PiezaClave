// Páginas estáticas (guías, fichas, categorías y comparativas): buscador de la
// cabecera y filtro por precio de las categorías. Sin nada del configurador: el
// índice del buscador se descarga al usarlo.
import {$, node} from './dom-utils.js?v=3.49';

const normalize = value =>
  value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();
const compact = value => normalize(value).replace(/[^\p{L}\p{N}]+/gu, '');
const eur = new Intl.NumberFormat('es-ES', {style: 'currency', currency: 'EUR'});

let loading = null,
  intents = null;
// Una fila del índice (scripts/search-index.mjs) como pieza. La oferta caducada no
// se enseña, ni su foto.
export function loadParts(now = Date.now()) {
  loading ??= Promise.all([
    fetch('/buscador.json').then(response => {
      if (!response.ok) throw Error('Índice no disponible');
      return response.json();
    }),
    import('./search-intent.js?v=3.49').then(m => (intents = m))
  ])
    .then(([{types, slugs, thumbs, parts, tags, tagOf}]) =>
      parts.map(([id, type, name, reference, facts, thumb, cents, shipped, merchant, expires, storePhoto, shipping], index) => {
        const offer = cents && expires * 60000 > now ? {cents, shipped: Boolean(shipped), shipping: shipping ?? 0, merchant} : null;
        const photo = !thumb || (storePhoto && !offer) ? '' : /^https:/.test(thumb) ? thumb : thumbs + thumb;
        return {
          id,
          type: types[type],
          href: '/' + slugs[type] + '/' + id + '/',
          name,
          reference,
          facts,
          tags: tags?.[tagOf[index]],
          photo,
          offer
        };
      })
    )
    .catch(error => {
      loading = null;
      throw error;
    });
  return loading;
}

// Lo muy corto no vale en mitad de una palabra: «i7» no es «WIFI7».
const has = (text, term) => (/^[a-z0-9]{1,2}$/.test(term) ? RegExp('(?:^|[^a-z])' + term).test(text) : text.includes(term));

// Mismo criterio que el buscador de la portada (catalogScore): parecido, con
// oferta y, a igualdad, la más barata.
export function searchParts(parts, query) {
  const phrase = normalize(query).trim(),
    needle = compact(query),
    terms = phrase.split(/\s+/).filter(Boolean);
  if (needle.length < 2) return [];
  // «RTX 5070» no puede encajar con las cifras de una referencia.
  const gpuQuery = /^(?:rtx|gtx|rx)\s*\d{3,4}$/.test(phrase);
  const score = part => {
    part.index ??= {
      ref: compact(part.reference),
      label: compact(part.name),
      // «wifi» no busca las que dicen «sin wifi».
      text: normalize(part.name + ' ' + part.reference + ' ' + part.facts.replace('sin wifi', ''))
    };
    const {ref, label, text} = part.index;
    if (gpuQuery && part.type === 'gpu' && !label.includes(needle)) return -1;
    if (needle === ref) return 100;
    if (needle === label) return 90;
    if (needle.length >= 5 && ref.startsWith(needle)) return 70;
    if (has(text, phrase)) return 50;
    if (needle.length >= 5 && (ref.includes(needle) || label.includes(needle))) return 40;
    return terms.every(term => has(text, term) || (term.length >= 5 && (ref.includes(term) || label.includes(term)))) ? 20 : -1;
  };
  return parts
    .map(part => ({part, score: score(part)}))
    .filter(item => item.score >= 0)
    .sort((a, b) => b.score - a.score || !a.part.offer - !b.part.offer || (a.part.offer?.cents ?? 0) - (b.part.offer?.cents ?? 0))
    .map(item => item.part);
}

function setUpSearch() {
  const box = $('#site-search'),
    input = $('#site-search-input'),
    results = $('#site-search-results'),
    status = $('#site-search-status'),
    pageSize = 8;
  let shown = pageSize,
    turn = 0;
  // En el móvil el campo comparte fila con «Monta tu PC» y el ejemplo no cabe.
  if (window.matchMedia?.('(max-width:660px)').matches) input.placeholder = 'Busca piezas';
  const setOpen = open => {
    results.hidden = !open;
    input.setAttribute('aria-expanded', String(open));
  };
  const message = text => {
    results.replaceChildren(node('p', text, 'subtle real-quick-empty'));
    status.textContent = text;
    setOpen(true);
  };
  // Sin envío y con el envío al lado, como en la portada; `cents` es el total y ordena.
  function offerText({cents, shipped, shipping, merchant}) {
    const price = eur.format((cents - shipping) / 100);
    if (!shipped) return price + ' + envío en ' + merchant;
    return shipping ? price + ' + ' + eur.format(shipping / 100) + ' envío en ' + merchant : price + ' en ' + merchant + ' (envío gratis)';
  }
  function row(part) {
    const item = node('li'),
      link = node('a', '', 'real-quick-item'),
      info = node('span', '', 'real-quick-info');
    link.href = part.href;
    link.dataset.analyticsEvent = 'select_item';
    link.dataset.partId = part.id;
    link.dataset.partType = part.type;
    link.dataset.origin = 'quick_search';
    if (part.photo) {
      const photo = node('img', '', 'real-quick-thumb');
      photo.alt = '';
      photo.dataset.loaded = '1';
      photo.width = photo.height = 64;
      photo.referrerPolicy = 'no-referrer';
      photo.addEventListener('error', () => photo.remove());
      photo.src = part.photo;
      link.append(photo);
    }
    info.append(node('strong', part.name, 'real-quick-name'), node('small', part.facts, 'real-quick-facts'));
    if (part.offer) info.append(node('span', offerText(part.offer), 'search-price'));
    link.append(info);
    item.append(link);
    return item;
  }
  // PC completo: la portada abre la ventana con el dato puesto.
  function shortcuts(hints) {
    const group = node('div', '', 'search-shortcuts');
    group.append(
      ...hints.map(hint => {
        const link = node('a', hint.title, 'search-shortcut');
        link.href = intents.shortcutHref(hint);
        link.append(node('small', hint.note));
        return link;
      })
    );
    return group;
  }
  async function render() {
    const query = input.value,
      own = ++turn;
    if (compact(query).length < 2) {
      status.textContent = '';
      setOpen(false);
      return;
    }
    if (!loading) message('Buscando…');
    let parts;
    try {
      parts = await loadParts();
    } catch {
      if (own === turn) message('No se pudo buscar. Comprueba tu conexión y vuelve a escribir.');
      return;
    }
    if (own !== turn) return;
    // «placa para i5 12400f»: la compatibilidad se comprueba con el catálogo, que solo se pide aquí.
    const target = intents.targetOf(parts, query);
    let fits;
    if (target)
      try {
        const module = await import('./fit-for.js?v=3.49');
        await module.loadFit([target.type, target.items[0].type]);
        fits = module.fitsFor;
      } catch {
        // Sin catálogo queda la búsqueda por texto.
      }
    if (own !== turn) return;
    const {items: found, label, hints} = intents.answer(parts, query, {fits, plain: text => searchParts(parts, text)});
    const list = node('ul', '', 'real-quick-list');
    list.append(...found.slice(0, shown).map(row));
    results.replaceChildren(...(label ? [node('p', label, 'subtle search-label')] : []), ...(hints.length ? [shortcuts(hints)] : []), list);
    if (found.length > shown) {
      const more = node('button', 'Ver más (' + (found.length - shown) + ')', 'button muted real-quick-all');
      more.type = 'button';
      more.addEventListener('click', async () => {
        const first = shown;
        shown += 24;
        await render();
        results.querySelectorAll('a')[first]?.focus();
      });
      results.append(more);
    }
    status.textContent = !found.length
      ? label || hints.map(({title}) => title).join('. ')
      : found.length === 1
        ? '1 coincidencia.'
        : found.length + ' coincidencias.';
    setOpen(true);
  }
  input.addEventListener('focus', () => {
    loadParts().catch(() => {});
    if (results.hidden) render();
  });
  input.addEventListener('input', () => {
    shown = pageSize;
    results.scrollTop = 0;
    render();
  });
  box.addEventListener('keydown', event => {
    if (results.hidden) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      input.focus();
      setOpen(false);
      return;
    }
    const stops = [input, ...results.querySelectorAll('a,button')],
      at = stops.indexOf(document.activeElement);
    if (event.key === 'Enter' && at === 0) {
      event.preventDefault();
      stops[1]?.click();
    } else if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && at >= 0) {
      event.preventDefault();
      stops[Math.min(stops.length - 1, Math.max(0, at + (event.key === 'ArrowDown' ? 1 : -1)))].focus();
    }
  });
  document.addEventListener('click', event => {
    if (!event.composedPath().includes(box)) setOpen(false);
  });
  box.addEventListener('focusout', event => {
    if (event.relatedTarget && !box.contains(event.relatedTarget)) setOpen(false);
  });
}

// Botones de precio de una categoría: «Recomendadas», un tramo o todas.
function setUpShop(shop) {
  const cards = [...shop.querySelectorAll('.guide-parts>li')],
    buttons = [...shop.querySelectorAll('[data-show]')],
    more = $('#shop-more'),
    pageSize = Number(shop.dataset.page);
  let show = 'pick',
    limit = pageSize;
  const matches = card => show === 'all' || (show === 'pick' ? 'pick' in card.dataset : card.dataset.band === show);
  function render() {
    const found = cards.filter(matches);
    for (const card of cards) card.hidden = true;
    for (const card of found.slice(0, limit)) card.hidden = false;
    for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.show === show));
    more.hidden = found.length <= limit;
    more.textContent = 'Ver más (' + (found.length - limit) + ')';
    return found;
  }
  for (const button of buttons)
    button.addEventListener('click', () => {
      show = button.dataset.show;
      limit = pageSize;
      const count = render().length;
      $('#shop-status').textContent = count === 1 ? '1 modelo.' : count + ' modelos.';
    });
  more.addEventListener('click', () => {
    const first = limit;
    limit += pageSize;
    render()[first]?.querySelector('.guide-name').focus();
  });
}

if (typeof document !== 'undefined' && $('#site-search')) {
  setUpSearch();
  const shop = $('#ofertas');
  if (shop) setUpShop(shop);
  if ($('#assembly')) import('./assembly-guide.js?v=3.49').catch(() => {});
}
