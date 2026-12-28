import {node, mkBtn} from './dom-utils.js?v=3.49';

// Visor de fotos a pantalla completa: lo abren la portada (real-photo-view.js) y
// las fichas estáticas (static-page.js). No sabe de catálogo ni de tiendas.
//
// items: [{photo: {src, thumb, source}, preview?, previewSrc?}]. `describe` da el
// nombre y el pie de cada foto, `links` sus enlaces, y `onFail` avisa de una foto
// que no carga. Con `strip` (todas de la misma pieza) enseña la tira de miniaturas.
// Devuelve {keep(alive)}, que retira las fotos cuya oferta ha caducado.
export function openPhotoViewer({items, index = 0, strip = false, describe, links = () => [], onFail, onClose}) {
  let full = null;
  const name = item => describe(item).name;
  const dialog = node('dialog', '', 'real-photo-dialog'),
    title = node('h2', name(items[index]));
  title.id = 'real-photo-title';
  dialog.setAttribute('aria-labelledby', title.id);
  const controls = node('div', '', 'real-photo-controls');
  const zoomBtn = mkBtn('Ampliar 2×', 'button muted real-photo-zoom-toggle');
  zoomBtn.setAttribute('aria-pressed', 'false');
  controls.append(
    zoomBtn,
    mkBtn('Cerrar', 'button muted', '', () => dialog.close())
  );
  // Conserva la vista previa mientras llega el original o si falla.
  const stage = node('div', '', 'real-photo-stage'),
    frame = node('div', '', 'real-photo-frame');
  const status = node('span', '', 'real-photo-status');
  status.setAttribute('role', 'status');
  status.hidden = true;
  const live = node('span', '', 'visually-hidden');
  live.setAttribute('role', 'status');
  live.setAttribute('aria-live', 'polite');
  stage.append(frame, status);

  // Ampliación: `scale` y el punto de la foto que queda fijo, en tanto por ciento.
  let scale = 1,
    origin = {x: 50, y: 50};
  const percent = value => Math.min(100, Math.max(0, value));
  const moveTo = (x, y) => {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    origin = {x: percent(x), y: percent(y)};
    frame.style.setProperty('--zoom-x', origin.x.toFixed(1) + '%');
    frame.style.setProperty('--zoom-y', origin.y.toFixed(1) + '%');
  };
  const pointIn = ({clientX, clientY}) => {
    const r = frame.getBoundingClientRect();
    return r.width ? [((clientX - r.left) / r.width) * 100, ((clientY - r.top) / r.height) * 100] : [NaN, NaN];
  };
  const setZoom = value => {
    scale = value;
    const on = scale > 1;
    frame.dataset.zoomed = on ? 'true' : 'false';
    zoomBtn.setAttribute('aria-pressed', String(on));
    zoomBtn.textContent = on ? 'Ajustar' : 'Ampliar 2×';
    if (on) frame.style.setProperty('--zoom', scale.toFixed(2));
    else {
      origin = {x: 50, y: 50};
      for (const property of ['--zoom', '--zoom-x', '--zoom-y']) frame.style.removeProperty(property);
    }
  };
  zoomBtn.addEventListener('click', () => setZoom(scale > 1 ? 1 : 2));
  let suppressClick;
  // Un toque amplía justo donde se toca.
  frame.addEventListener('click', event => {
    if (suppressClick) {
      suppressClick = false;
      return;
    }
    if (scale > 1) setZoom(1);
    else {
      setZoom(2);
      moveTo(...pointIn(event));
    }
  });

  const drag = x => (x ? frame.style.setProperty('--drag', Math.round(x) + 'px') : frame.style.removeProperty('--drag'));
  const pointers = new Map();
  let gesture = null,
    pinch = null;
  const spread = () => {
    const [a, b] = [...pointers.values()];
    return {
      distance: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY),
      clientX: (a.clientX + b.clientX) / 2,
      clientY: (a.clientY + b.clientY) / 2
    };
  };
  // Con el dedo la foto sigue al arrastre; con el ratón se explora moviéndolo.
  const pan = (from, to) => {
    const r = frame.getBoundingClientRect();
    if (!r.width || scale <= 1) return;
    moveTo(
      origin.x - ((to.clientX - from.clientX) / r.width / (scale - 1)) * 100,
      origin.y - ((to.clientY - from.clientY) / r.height / (scale - 1)) * 100
    );
  };
  frame.addEventListener('pointerdown', e => {
    // Un clic que no llegó tras el gesto anterior no puede anular el siguiente.
    if (!pointers.size) suppressClick = false;
    pointers.set(e.pointerId, e);
    if (pointers.size === 2) {
      gesture = null;
      drag(0);
      const start = spread();
      pinch = {start, scale, last: start};
      if (scale === 1) moveTo(...pointIn(start));
      frame.dataset.moving = '';
      return;
    }
    if (pointers.size > 2) return;
    gesture = {id: e.pointerId, x: e.clientX, y: e.clientY, last: e, zoomed: scale > 1, moved: false};
    // Si no, al salir del marco se pierde el final del arrastre.
    if (e.pointerType) frame.setPointerCapture?.(e.pointerId);
  });
  frame.addEventListener('pointermove', e => {
    if (pointers.has(e.pointerId)) pointers.set(e.pointerId, e);
    if (pinch) {
      if (pointers.size < 2 || !pinch.start.distance) return;
      const now = spread();
      setZoom(Math.min(4, Math.max(1, (pinch.scale * now.distance) / pinch.start.distance)));
      if (scale > 1) {
        moveTo(origin.x, origin.y);
        pan(pinch.last, now);
      }
      pinch.last = now;
      return;
    }
    if (!gesture || gesture.id !== e.pointerId) {
      if (scale > 1 && e.pointerType !== 'touch') moveTo(...pointIn(e));
      return;
    }
    const dx = e.clientX - gesture.x,
      dy = e.clientY - gesture.y;
    if (Math.hypot(dx, dy) > 8) gesture.moved = true;
    if (gesture.zoomed) {
      if (e.pointerType === 'touch') pan(gesture.last, e);
      else moveTo(...pointIn(e));
    } else if (items.length > 1 && gesture.moved && Math.abs(dx) > Math.abs(dy)) {
      frame.dataset.moving = '';
      drag(dx);
    }
    gesture.last = e;
  });
  const endGesture = e => {
    pointers.delete(e.pointerId);
    if (pinch) {
      if (pointers.size) return;
      pinch = null;
      delete frame.dataset.moving;
      suppressClick = true;
      if (scale < 1.15) setZoom(1);
      return;
    }
    if (!gesture || gesture.id !== e.pointerId) return;
    const dx = e.clientX - gesture.x,
      dy = e.clientY - gesture.y,
      {zoomed: wasZoomed, moved} = gesture;
    gesture = null;
    delete frame.dataset.moving;
    drag(0);
    if (e.type === 'pointercancel') return;
    if (moved) suppressClick = true;
    if (!wasZoomed && items.length > 1 && Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      suppressClick = true;
      showSlide(index + (dx < 0 ? 1 : -1));
    }
  };
  frame.addEventListener('pointerup', endGesture);
  frame.addEventListener('pointercancel', endGesture);

  const nav = items.length > 1 ? node('div', '', 'real-photo-nav') : null;
  const counter = nav ? node('span', '', 'real-photo-counter') : null;
  // La región viva ya anuncia la posición: el contador es solo visual.
  if (counter) counter.setAttribute('aria-hidden', 'true');
  if (nav) {
    nav.append(
      mkBtn('‹', 'real-photo-arrow', 'Foto anterior', () => showSlide(index - 1)),
      counter,
      mkBtn('›', 'real-photo-arrow', 'Foto siguiente', () => showSlide(index + 1))
    );
    stage.append(nav);
  }
  // Miniaturas diferidas: solo se cargan al abrir el visor.
  const thumbs = strip && items.length > 1 ? node('div', '', 'real-photo-thumbs') : null;
  const thumbBtns = [];
  const thumbLabel = (item, i) => 'Foto ' + (i + 1) + ' de ' + items.length + ': ' + name(item) + ' (' + item.photo.source + ')';
  if (thumbs) {
    thumbs.setAttribute('role', 'group');
    thumbs.setAttribute('aria-label', 'Fotos de ' + name(items[index]));
    items.forEach((item, i) => {
      const btn = mkBtn('', 'real-photo-thumb', thumbLabel(item, i), () => showSlide(items.indexOf(item)));
      const img = node('img');
      img.src = item.photo.thumb;
      img.alt = '';
      img.loading = 'lazy';
      img.decoding = 'async';
      img.referrerPolicy = 'no-referrer';
      // Miniatura reducida (VTEX) que falla: cae a la foto original.
      img.addEventListener('error', () => {
        if (item.photo.src && img.src !== item.photo.src) img.src = item.photo.src;
        else dropItem(item);
      });
      btn.append(img);
      thumbBtns.push(btn);
      thumbs.append(btn);
    });
  }
  const foot = node('div', '', 'real-photo-foot'),
    meta = node('small'),
    linkBox = node('div', '', 'real-photo-links');
  foot.append(meta, linkBox);

  function markThumb() {
    thumbBtns.forEach((btn, i) => {
      btn.setAttribute('aria-label', thumbLabel(items[i], i));
      if (i === index) {
        btn.setAttribute('aria-current', 'true');
        // Solo desplaza la tira de miniaturas, no la página ni el diálogo.
        btn.scrollIntoView?.({block: 'nearest', inline: 'nearest'});
      } else btn.removeAttribute('aria-current');
    });
  }
  function dropItem(item, failed = true) {
    const at = items.indexOf(item);
    if (at < 0) return;
    if (failed) onFail?.(item);
    items = items.filter(x => x !== item);
    thumbBtns[at]?.remove();
    thumbBtns.splice(at, 1);
    if (nav) nav.hidden = items.length < 2;
    if (thumbs) thumbs.hidden = nav?.hidden;
    if (!items.length) {
      dialog.close();
      return;
    }
    if (at === index) showSlide(Math.min(index, items.length - 1));
    else {
      if (at < index) index--;
      if (counter) counter.textContent = index + 1 + ' / ' + items.length;
      markThumb();
    }
  }
  function showSlide(target, loadNow = true) {
    if (full && !full.complete) full.src = '';
    full = null;
    index = (target + items.length) % items.length;
    const item = items[index],
      {photo, preview, previewSrc} = item,
      info = describe(item),
      alt = 'Foto de ' + info.name + ' (' + photo.source + ')';
    title.textContent = info.name;
    setZoom(1);
    // Copia de la foto ya cargada, sin su tamaño ni su encuadre de tarjeta.
    const small = preview ? preview.cloneNode(false) : node('img');
    for (const name of ['class', 'style', 'srcset', 'sizes', 'width', 'height', 'loading', 'data-frame', 'onerror'])
      small.removeAttribute(name);
    small.src = previewSrc || preview?.currentSrc || preview?.src || photo.thumb;
    small.alt = alt;
    small.draggable = false;
    small.referrerPolicy = 'no-referrer';
    small.addEventListener(
      'error',
      () => {
        small.dataset.broken = '1';
        // Una vista previa rota no descarta la foto si aún puede cargar la completa.
        if (photo.src && photo.src !== small.src) return;
        if (!(full?.complete && full.naturalWidth > 0) && items[index] === item) dropItem(item);
      },
      {once: true}
    );
    frame.replaceChildren(small);
    status.hidden = true;
    status.textContent = '';
    if (photo.src && photo.src !== small.src) {
      full = node('img');
      full.alt = alt;
      full.draggable = false;
      full.referrerPolicy = 'no-referrer';
      full.decoding = 'async';
      status.textContent = 'Cargando alta resolución…';
      status.hidden = false;
      const req = full;
      req.addEventListener(
        'load',
        () => {
          if (dialog.isConnected && full === req) {
            frame.replaceChildren(req);
            status.hidden = true;
            status.textContent = '';
          }
        },
        {once: true}
      );
      req.addEventListener(
        'error',
        () => {
          if (dialog.isConnected && full === req) {
            if (small.dataset.broken && items[index] === item) dropItem(item);
            else {
              status.textContent = 'Vista previa';
              status.hidden = false;
            }
          }
        },
        {once: true}
      );
      if (loadNow) req.src = photo.src;
    }
    if (counter) counter.textContent = index + 1 + ' / ' + items.length;
    live.textContent = thumbLabel(item, index);
    markThumb();
    meta.textContent = info.meta;
    linkBox.replaceChildren(...links(item));
  }
  showSlide(index, false);
  dialog.append(title, controls, stage, ...(thumbs ? [thumbs] : []), foot, live);
  dialog.addEventListener(
    'close',
    () => {
      if (full && !full.complete) full.src = '';
      dialog.remove();
      onClose?.();
    },
    {once: true}
  );
  dialog.addEventListener('click', e => {
    if (e.target === dialog) dialog.close();
  });
  dialog.addEventListener('keydown', e => {
    if (items.length < 2 || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
    e.preventDefault();
    showSlide(index + (e.key === 'ArrowLeft' ? -1 : 1));
  });
  document.body.append(dialog);
  dialog.showModal();
  zoomBtn.focus({preventScroll: true});
  if (full) full.src = items[index].photo.src;
  return {
    keep(alive) {
      const gone = items.filter(item => !alive(item));
      for (const item of gone) dropItem(item, false);
      if (gone.length && items.length) showSlide(index);
    }
  };
}
