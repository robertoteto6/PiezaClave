// Páginas estáticas (guías, fichas, categorías y comparativas): buscador de la
// cabecera y filtro por precio de las categorías. Sin nada del configurador: el
// índice del buscador se descarga al usarlo.
import {$, node, mkBtn, extLink, decodeFrame, frameStyle} from './dom-utils.js?v=3.49';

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
    if (!open) {
      turn++;
      status.textContent = '';
    }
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
      const tile = node('span', '', 'real-quick-frame photo-tile'),
        photo = node('img', '', 'real-quick-thumb'),
        [src, frame] = part.photo.split('#');
      photo.alt = '';
      tile.dataset.loaded = '1';
      photo.referrerPolicy = 'no-referrer';
      photo.addEventListener('error', () => tile.remove());
      if (frame) {
        photo.dataset.frame = '';
        photo.style.cssText = frameStyle(decodeFrame(frame));
      }
      photo.src = src;
      tile.append(photo);
      link.append(tile);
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
    if (results.hidden) message('Buscando…');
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
    if (target) {
      if (results.querySelector('a,button')) message('Buscando…');
      try {
        const module = await import('./fit-for.js?v=3.49');
        await module.loadFit([target.type, target.items[0].type]);
        fits = module.fitsFor;
      } catch {
        // Sin catálogo queda la búsqueda por texto.
      }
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
    if (results.hidden || event.isComposing) return;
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

// Se filtra el HTML de esta categoría sin descargar el índice de toda la web.
// Sin JS todos los enlaces siguen disponibles.
function setUpDirectory(panel) {
  const input = $('#model-query'),
    brand = $('#model-brand'),
    clear = $('#model-clear'),
    status = $('#model-count'),
    more = $('#model-more');
  const step = 24;
  let limit = step;
  const groups = [...document.querySelectorAll('.static-brand')].map(section => {
    const name = section.querySelector('h3').textContent;
    const rows = [...section.querySelectorAll('.static-list a')].map(link => {
      const text = normalize(link.textContent),
        ref = compact(link.dataset.ref);
      return {link, text, label: compact(text), ref};
    });
    const option = node('option', name + ' (' + rows.length + ')');
    option.value = name;
    brand.append(option);
    return {section, name, rows};
  });
  const total = groups.reduce((sum, group) => sum + group.rows.length, 0);
  function render() {
    const phrase = normalize(input.value).trim(),
      needle = compact(phrase);
    const terms = phrase.split(/\s+/).filter(Boolean);
    const matches = [];
    function matchesQuery({text, label, ref}) {
      if (!phrase) return true;
      if (!needle) return false;
      if (ref === needle || (needle.length >= 4 && (label.includes(needle) || ref.includes(needle)))) return true;
      return terms.every(term => has(text, term) || (term.length >= 4 && ref.includes(term)));
    }
    for (const {section, name, rows} of groups) {
      const allowed = !brand.value || brand.value === name;
      const before = matches.length;
      for (const row of rows) {
        const match = allowed && matchesQuery(row);
        const hidden = !match || matches.length >= limit;
        if (match) matches.push(row.link);
        const item = row.link.parentElement;
        if (item.hidden !== hidden) item.hidden = hidden;
      }
      section.hidden = before === matches.length || before >= limit;
    }
    const count = matches.length,
      remaining = count - limit;
    status.textContent = !count
      ? 'Sin coincidencias. Cambia la marca o el texto.'
      : count === 1
        ? '1 modelo'
        : remaining > 0
          ? limit + ' de ' + count + ' modelos'
          : count + ' modelos';
    clear.hidden = !input.value && !brand.value;
    more.hidden = remaining <= 0;
    more.textContent = 'Ver ' + Math.min(step, Math.max(0, remaining)) + ' más';
    return matches;
  }
  function filter() {
    limit = step;
    render();
  }
  input.addEventListener('input', filter);
  brand.addEventListener('change', filter);
  clear.addEventListener('click', () => {
    input.value = brand.value = '';
    filter();
    input.focus();
  });
  more.addEventListener('click', () => {
    const first = limit;
    limit += step;
    render()[first]?.focus();
  });
  input.addEventListener('keydown', event => {
    if (!event.isComposing && ['ArrowDown', 'Enter'].includes(event.key)) {
      event.preventDefault();
      $('.static-brand:not([hidden]) li:not([hidden]) a')?.focus();
    }
  });
  // Al volver de la ficha se reconstruye el tramo visible antes de que el
  // navegador restablezca el desplazamiento. No se guarda la consulta en la URL.
  window.addEventListener('pagehide', () => {
    try {
      history.replaceState({...history.state, directory: {query: input.value, brand: brand.value, limit}}, '');
    } catch {
      /* sin acceso al historial */
    }
  });
  const saved = history.state?.directory;
  if (saved && typeof saved.query === 'string') {
    input.value = saved.query;
    brand.value = saved.brand;
    if (Number.isInteger(saved.limit)) limit = Math.max(step, Math.min(total, saved.limit));
  }
  panel.hidden = false;
  render();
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

// Fotos de la ficha: el visor a pantalla completa y, con el dedo, pasar de una a
// otra. Sin JS siguen funcionando las miniaturas.
export function setUpPhotos(media) {
  const radios = [...media.querySelectorAll('.part-gallery-radio')],
    title = $('h1').textContent;
  // La foto que no carga quita su figura de la página, pero no su botón de radio.
  const slides = () =>
    radios.length
      ? radios.map(radio => ({radio, figure: radio.nextElementSibling})).filter(({figure}) => figure?.matches('.part-figure'))
      : [...media.querySelectorAll('.part-figure')].map(figure => ({figure}));
  const thumbOf = ({radio}) => radio && media.querySelector(`.part-thumb[for="${radio.id}"]`);
  const photoOf = slide => {
    const img = slide.figure.querySelector('img');
    return {
      store: slide.figure.querySelector('a'),
      photo: {
        src: img.dataset.full,
        thumb: thumbOf(slide)?.querySelector('img').src || img.currentSrc || img.src,
        source: slide.figure.dataset.source
      },
      previewSrc: img.complete && img.naturalWidth ? img.currentSrc : ''
    };
  };
  const open = async () => {
    const {openPhotoViewer} = await import('./photo-viewer.js?v=3.49');
    const shown = slides();
    if (!shown.length) return;
    openPhotoViewer({
      items: shown.map(photoOf),
      index: Math.max(
        0,
        shown.findIndex(({radio}) => radio?.checked)
      ),
      strip: true,
      describe: ({photo}) => ({name: title, meta: 'Foto: ' + photo.source}),
      links: ({store, photo}) => {
        if (!store) return [extLink('Imagen original', photo.src, 'Imagen original de ' + title)];
        // El mismo enlace de la ficha, con su medición y su aviso de afiliado.
        const link = store.cloneNode(false);
        link.textContent = 'Ver oferta en ' + photo.source;
        link.removeAttribute('class');
        return [link];
      }
    });
  };
  const count = slides().length;
  if (!count) return;
  const zoom = mkBtn('⤢', 'part-zoom', count > 1 ? 'Ver las ' + count + ' fotos en grande' : 'Ver la foto en grande', open);
  zoom.setAttribute('aria-haspopup', 'dialog');
  media.append(zoom);
  // Sin ninguna foto que enseñar, el botón sobra. La figura se quita al terminar el evento.
  media.addEventListener('error', () => setTimeout(() => slides().length || zoom.remove()), true);
  let start = null,
    swiped = false;
  media.addEventListener('click', event => {
    if (swiped) {
      swiped = false;
      event.preventDefault();
    } else if (event.target.matches('.static-photo') && !event.target.closest('a')) open();
  });
  if (radios.length < 2) return;
  media.addEventListener('pointerdown', event => {
    swiped = false;
    // Con un segundo dedo es un pellizco para ampliar la página, no un deslizamiento.
    if (event.isPrimary === false) {
      start = null;
      return;
    }
    start = event.pointerType === 'touch' && event.target.closest('.part-figure') ? {x: event.clientX, y: event.clientY} : null;
  });
  media.addEventListener('pointerup', event => {
    if (!start) return;
    const dx = event.clientX - start.x,
      dy = event.clientY - start.y;
    start = null;
    if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    swiped = true;
    const shown = slides(),
      at = shown.findIndex(({radio}) => radio.checked),
      next = shown[(at + (dx < 0 ? 1 : -1) + shown.length) % shown.length];
    if (!next) return;
    next.radio.checked = true;
    const strip = media.querySelector('.part-thumbs'),
      thumb = thumbOf(next);
    strip.scrollLeft = thumb.offsetLeft - strip.offsetLeft - (strip.clientWidth - thumb.offsetWidth) / 2;
    // En móvil las miniaturas van en columna.
    strip.scrollTop = thumb.offsetTop - strip.offsetTop - (strip.clientHeight - thumb.offsetHeight) / 2;
  });
  media.addEventListener('pointercancel', () => (start = null));
}

if (typeof document !== 'undefined' && $('#site-search')) {
  setUpSearch();
  const directory = $('#model-filters');
  if (directory) setUpDirectory(directory);
  const shop = $('#ofertas');
  if (shop) setUpShop(shop);
  const media = $('.part-media');
  if (media) setUpPhotos(media);
  if ($('#assembly')) import('./assembly-guide.js?v=3.49').catch(() => {});
}
