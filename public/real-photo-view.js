import {categories, partPagePath} from './builder-common.js?v=3.49';
import {realById} from './real-catalog-core.js?v=3.49';
import {feedPhotosFor, pricesFor} from './price-view.js?v=3.49';
import {$, node, mkBtn, extLink} from './dom-utils.js?v=3.49';

// Galería y visor de fotos: foto Icecat primero y después una por tienda.
// Se crea una vez por vista y comparte el estado de fotos fallidas.
export function createPhotoView({online, partName, makeSlotIcon, getGrid}) {
  // Todas las fotos distintas de la ficha: Icecat primero y después una
  // por tienda (deduplicadas en feedPhotosFor), cada una con su fuente.
  const failedPhotos = new Set();
  const photoRebuilders = new WeakMap();
  let photoDialogRefresh = null;
  const photoKey = (part, photo) => part.id + photo.src;
  const markPhotoFailed = (part, photo) => failedPhotos.add(photoKey(part, photo));
  function partPhotos(part, includeFailed = false) {
    if (!online || !part) return [];
    const photos = [];
    if (part.image?.src) {
      photos.push({
        kind: 'icecat',
        src: part.image.src,
        thumb: part.image.thumb || part.image.src,
        medium: part.image.medium,
        source: 'Icecat'
      });
      for (const extra of part.image.gallery ?? [])
        photos.push({kind: 'icecat', src: extra.src, thumb: extra.thumb || extra.src, medium: extra.medium, source: 'Icecat'});
    }
    for (const feed of feedPhotosFor(part))
      photos.push({
        kind: 'feed',
        src: feed.src,
        thumb: feed.thumb || feed.src,
        medium: feed.medium,
        source: feed.merchant,
        merchant: feed.merchant,
        merchantId: feed.merchantId,
        url: feed.url
      });
    return includeFailed ? photos : photos.filter(photo => !failedPhotos.has(photoKey(part, photo)));
  }
  function partPhoto(part, className, onError, onChange) {
    let queue = [...partPhotos(part), ...partPhotos(part, true).filter(photo => failedPhotos.has(photoKey(part, photo)))];
    if (!queue.length) return null;
    const img = node('img', '', className);
    img.alt = 'Foto de ' + partName(part);
    img.setAttribute('width', '400');
    img.setAttribute('height', '300');
    img.setAttribute('loading', 'lazy');
    img.setAttribute('decoding', 'async');
    img.setAttribute('referrerpolicy', 'no-referrer');
    let retried;
    const apply = photo => {
      const feed = photo.kind === 'feed' ? photo : null;
      if (feed) {
        img.dataset.feedMerchant = feed.merchant;
        img.dataset.feedMerchantId = feed.merchantId;
        img.dataset.feedUrl = feed.url;
      } else {
        delete img.dataset.feedMerchant;
        delete img.dataset.feedMerchantId;
        delete img.dataset.feedUrl;
      }
      img.removeAttribute('srcset');
      img.removeAttribute('sizes');
      img.style.removeProperty('--photo-scale');
      img.style.removeProperty('--photo-shift');
      delete img.dataset.framed;
      if (photo.medium && className === 'real-card-photo') {
        img.sizes = '(max-width: 540px) 44vw, (max-width: 900px) 30vw, 280px';
        img.srcset = (photo.thumb || photo.src) + ' 200w, ' + photo.medium + ' 500w';
      }
      img.src = className === 'real-card-photo' ? photo.medium || photo.thumb || photo.src : photo.thumb || photo.src;
    };
    img.addEventListener('error', () => {
      const current = queue[0];
      if (!current) return;
      // Si falla la variante redimensionada, se reintenta una vez con la
      // miniatura (tarjeta) o con la original (resto) antes de descartarla.
      const fallback = className === 'real-card-photo' ? current.thumb || current.src : current.src;
      if (!retried && img.src !== fallback && (img.srcset || className !== 'real-card-photo')) {
        retried = true;
        img.removeAttribute('srcset');
        img.removeAttribute('sizes');
        img.src = fallback;
        return;
      }
      markPhotoFailed(part, current);
      retried = false;
      queue = partPhotos(part);
      if (!queue.length) {
        img.remove();
        onError?.();
        return;
      }
      apply(queue[0]);
      onChange?.();
    });
    // Auto-encuadre en tarjeta y resumen, en diferido: el módulo no entra
    // en el grafo inicial y sin CORS la foto queda como estaba.
    if (className === 'real-card-photo' || className === 'real-summary-thumb')
      img.addEventListener('load', () => {
        import('./photo-framing.js?v=3.49').then(mod => mod.frameCardPhoto(img)).catch(() => {});
      });
    apply(queue[0]);
    return img;
  }
  // Galería entre piezas (foto principal de cada una) y galería propia
  // (todas las fotos de una ficha). Ítem: {part, photo, previewSrc}.
  const photoGallery = (root, itemSel, idKey, imgSel) =>
    [...root.querySelectorAll(itemSel)].flatMap(el => {
      if (el.closest('details:not([open])')) return [];
      const img = el.querySelector(imgSel),
        item = realById.get(el.dataset[idKey]);
      const photo = item ? partPhotos(item)[0] : null;
      return img && photo ? [{part: item, photo, preview: img, previewSrc: img.currentSrc || img.src}] : [];
    });
  const ownPhotoGallery = (part, preview) =>
    partPhotos(part).map((photo, i) => ({
      part,
      photo,
      ...(i === 0 && preview ? {preview} : {}),
      previewSrc: i === 0 ? preview?.currentSrc || preview?.src || photo.medium || photo.thumb : photo.thumb
    }));
  const markStoreClick = (link, part, {url, merchant, merchantId}, origin) => {
    link.dataset.analyticsEvent = 'store_click';
    link.dataset.store =
      merchantId ||
      String(merchant ?? '')
        .toLowerCase()
        .replace(/\s+/g, '-');
    link.dataset.partId = part.id;
    link.dataset.partType = part.type;
    link.dataset.origin = origin;
    const {ranked, unranked} = pricesFor(part);
    const offer = [...ranked, ...unranked].find(o => o.url === url);
    if (offer && offer.total !== null) link.dataset.priceTotalCents = String(offer.total);
    return link;
  };
  const feedLink = (part, photo, cls, origin = 'comparison') => {
    const link = extLink(
      '',
      photo.dataset.feedUrl,
      'Ver oferta de ' + partName(part) + ' en ' + photo.dataset.feedMerchant + ', enlace de afiliado',
      cls,
      'sponsored noopener noreferrer'
    );
    markStoreClick(
      link,
      part,
      {
        url: photo.dataset.feedUrl,
        merchant: photo.dataset.feedMerchant,
        merchantId: photo.dataset.feedMerchantId
      },
      origin
    );
    // Señal visual: esta foto no amplía, sale a la tienda.
    const badge = node('span', photo.dataset.feedMerchant + ' ↗', 'real-feed-badge');
    badge.setAttribute('aria-hidden', 'true');
    link.append(photo, badge);
    return link;
  };
  function thumbZoomButton(part, className, btnClass, onError, getGallery, origin = 'comparison') {
    let btn;
    const thumb = partPhoto(
      part,
      className,
      () => {
        btn?.remove();
        onError?.();
      },
      () => {
        const n = partPhotos(part).length;
        if (btn?.tagName === 'BUTTON')
          btn.setAttribute('aria-label', (n > 1 ? 'Ver ' + n + ' fotos de ' : 'Ampliar foto de ') + partName(part));
      }
    );
    if (!thumb) return null;
    const photos = partPhotos(part);
    const register = el => {
      el.dataset.photoPart = part.id;
      el.dataset.feedPhoto = photos
        .filter(f => f.kind === 'feed')
        .map(f => f.merchantId)
        .join(',');
      photoRebuilders.set(el, () => thumbZoomButton(part, className, btnClass, onError, getGallery, origin));
      return el;
    };
    if (thumb.dataset.feedUrl && photos.length < 2) {
      thumb.alt = '';
      return (btn = register(feedLink(part, thumb, btnClass, origin)));
    }
    btn = register(node('button', '', btnClass));
    btn.type = 'button';
    btn.setAttribute('aria-haspopup', 'dialog');
    btn.setAttribute('aria-label', (photos.length > 1 ? 'Ver ' + photos.length + ' fotos de ' : 'Ampliar foto de ') + partName(part));
    thumb.alt = '';
    btn.append(thumb);
    btn.addEventListener('click', () =>
      enlargePhoto(part, thumb, partPhotos(part).length > 1 ? ownPhotoGallery(part, thumb) : getGallery(), origin)
    );
    return btn;
  }
  const summaryThumb = (part, row) =>
    thumbZoomButton(
      part,
      'real-summary-thumb',
      'real-thumb-btn',
      () => {
        if (!row.querySelector('.real-thumb-btn')) row.classList.remove('real-summary-row-photo');
      },
      () => photoGallery($('#real-summary'), '.real-summary-row[data-part-id]', 'partId', '.real-summary-thumb'),
      'builder'
    );
  function enlargePhoto(initialPart, initialPreview, gallery, origin = 'comparison') {
    const fallbackPhoto = partPhotos(initialPart)[0];
    let items = gallery?.length
      ? gallery
      : fallbackPhoto
        ? [{part: initialPart, photo: fallbackPhoto, previewSrc: initialPreview?.currentSrc || initialPreview?.src || fallbackPhoto.thumb}]
        : [];
    if (!items.length) return;
    let index = Math.max(
        0,
        items.findIndex(item => item.part.id === initialPart.id)
      ),
      full = null;
    if (initialPreview?.src && initialPreview.src === items[index].photo.src)
      items[index] = {...items[index], previewSrc: initialPreview.src};
    const dialog = node('dialog', '', 'real-photo-dialog'),
      title = node('h2', partName(initialPart));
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
    const setZoomed = on => {
      frame.dataset.zoomed = on ? 'true' : 'false';
      zoomBtn.setAttribute('aria-pressed', String(on));
      zoomBtn.textContent = on ? 'Ajustar' : 'Ampliar 2×';
      if (!on) {
        frame.style.removeProperty('--zoom-x');
        frame.style.removeProperty('--zoom-y');
      }
    };
    const toggleZoom = () => setZoomed(frame.dataset.zoomed !== 'true');
    zoomBtn.addEventListener('click', toggleZoom);
    let suppressClick;
    frame.addEventListener('click', () => {
      if (suppressClick) suppressClick = false;
      else toggleZoom();
    });
    const panTo = e => {
      const r = frame.getBoundingClientRect();
      if (!r.width) return;
      frame.style.setProperty('--zoom-x', Math.min(100, Math.max(0, ((e.clientX - r.left) / r.width) * 100)).toFixed(1) + '%');
      frame.style.setProperty('--zoom-y', Math.min(100, Math.max(0, ((e.clientY - r.top) / r.height) * 100)).toFixed(1) + '%');
    };
    let gesture;
    frame.addEventListener('pointerdown', e => {
      gesture = {id: e.pointerId, x: e.clientX, y: e.clientY, zoomed: frame.dataset.zoomed === 'true', moved: false};
    });
    frame.addEventListener('pointermove', e => {
      if (!gesture || gesture.id !== e.pointerId) {
        if (frame.dataset.zoomed === 'true') panTo(e);
        return;
      }
      if (Math.hypot(e.clientX - gesture.x, e.clientY - gesture.y) > 8) gesture.moved = true;
      if (frame.dataset.zoomed === 'true') panTo(e);
    });
    const endGesture = e => {
      if (!gesture || gesture.id !== e.pointerId) return;
      const dx = e.clientX - gesture.x,
        dy = e.clientY - gesture.y,
        {zoomed: wasZoomed, moved} = gesture;
      gesture = null;
      if (e.type === 'pointercancel') return;
      if (wasZoomed) {
        if (moved) suppressClick = true;
        return;
      }
      if (items.length > 1 && Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.5) {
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
    if (nav)
      nav.append(
        mkBtn('‹ Anterior', 'button muted', 'Foto anterior', () => showSlide(index - 1)),
        counter,
        mkBtn('Siguiente ›', 'button muted', 'Foto siguiente', () => showSlide(index + 1))
      );
    // Miniaturas diferidas: solo se cargan al abrir el visor.
    const thumbs = items.length > 1 && items.every(item => item.part.id === initialPart.id) ? node('div', '', 'real-photo-thumbs') : null;
    const thumbBtns = [];
    if (thumbs) {
      thumbs.setAttribute('role', 'group');
      thumbs.setAttribute('aria-label', 'Fotos de ' + partName(initialPart));
      items.forEach((item, i) => {
        const btn = node('button', '', 'real-photo-thumb');
        btn.type = 'button';
        btn.setAttribute(
          'aria-label',
          'Foto ' + (i + 1) + ' de ' + items.length + ': ' + partName(item.part) + ' (' + item.photo.source + ')'
        );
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
        btn.addEventListener('click', () => showSlide(i));
        thumbBtns.push(btn);
        thumbs.append(btn);
      });
    }
    const foot = node('div', '', 'real-photo-foot'),
      meta = node('small'),
      links = node('div', '', 'real-photo-links');
    foot.append(meta, links);
    function dropItem(item, failed = true) {
      const at = items.indexOf(item);
      if (at < 0) return;
      if (failed) markPhotoFailed(item.part, item.photo);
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
        thumbBtns.forEach((btn, i) => {
          if (i === index) btn.setAttribute('aria-current', 'true');
          else btn.removeAttribute('aria-current');
          btn.setAttribute('aria-label', 'Foto ' + (i + 1) + ' de ' + items.length + ': ' + items[i].photo.source);
        });
      }
    }
    function showSlide(target, loadNow = true) {
      if (full && !full.complete) full.src = '';
      full = null;
      index = (target + items.length) % items.length;
      const {part, photo, preview, previewSrc} = items[index];
      title.textContent = partName(part);
      setZoomed(false);
      const small = preview ? preview.cloneNode(false) : node('img');
      small.className = '';
      small.removeAttribute('srcset');
      small.removeAttribute('sizes');
      small.src = previewSrc || photo.thumb;
      small.alt = 'Foto de ' + partName(part) + ' (' + photo.source + ')';
      small.loading = 'eager';
      small.referrerPolicy = 'no-referrer';
      small.addEventListener(
        'error',
        () => {
          small.dataset.broken = '1';
          // Una vista previa rota no descarta la foto si aún puede cargar la completa.
          if (photo.src && photo.src !== small.src) return;
          if (!(full?.complete && full.naturalWidth > 0) && items[index]?.photo === photo) dropItem(items[index]);
        },
        {once: true}
      );
      frame.replaceChildren(small);
      status.hidden = true;
      status.textContent = '';
      if (photo.src && photo.src !== small.src) {
        full = node('img');
        full.alt = 'Foto de ' + partName(part) + ' (' + photo.source + ')';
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
              if (small.dataset.broken && items[index]?.photo === photo) dropItem(items[index]);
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
      live.textContent = 'Foto ' + (index + 1) + ' de ' + items.length + ': ' + partName(part) + ' (' + photo.source + ')';
      thumbBtns.forEach((btn, i) => {
        if (i === index) {
          btn.setAttribute('aria-current', 'true');
          // Solo desplaza la tira de miniaturas, no la página ni el diálogo.
          btn.scrollIntoView?.({block: 'nearest', inline: 'nearest'});
        } else btn.removeAttribute('aria-current');
      });
      meta.textContent = part.reference + ' · ' + categories[part.type] + ' · ' + photo.source;
      links.replaceChildren();
      if (online) {
        const a = node('a', 'Ver ficha');
        a.href = partPagePath(part);
        a.dataset.analyticsEvent = 'select_item';
        a.dataset.partId = part.id;
        a.dataset.partType = part.type;
        a.dataset.origin = origin;
        a.setAttribute('aria-label', 'Ver ficha técnica de ' + partName(part));
        links.append(a);
      }
      if (photo.kind === 'feed' && photo.url)
        links.append(
          markStoreClick(
            extLink(
              'Ver oferta en ' + photo.merchant,
              photo.url,
              'Ver oferta de ' + partName(part) + ' en ' + photo.merchant + ', enlace de afiliado',
              '',
              'sponsored noopener noreferrer'
            ),
            part,
            photo,
            origin
          )
        );
      else if (photo.src) links.append(extLink('Imagen original', photo.src, 'Imagen original de ' + partName(part)));
    }
    showSlide(index, false);
    dialog.append(title, controls, stage, ...(thumbs ? [thumbs] : []), ...(nav ? [nav] : []), foot, live);
    // Al caducar una oferta con el visor abierto, su foto y enlace salen.
    photoDialogRefresh = now => {
      let dropped = false;
      for (const item of [...items]) {
        if (item.photo.kind !== 'feed') continue;
        const alive = feedPhotosFor(item.part, undefined, now).some(
          f => f.merchantId === item.photo.merchantId && f.url === item.photo.url
        );
        if (!alive) {
          dropped = true;
          dropItem(item, false);
        }
      }
      if (dropped && items.length) showSlide(index);
    };
    dialog.addEventListener(
      'close',
      () => {
        photoDialogRefresh = null;
        if (full && !full.complete) full.src = '';
        dialog.remove();
      },
      {once: true}
    );
    dialog.addEventListener('click', e => {
      if (e.target === dialog) dialog.close();
    });
    if (items.length > 1)
      dialog.addEventListener('keydown', e => {
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          showSlide(index - 1);
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          showSlide(index + 1);
        }
      });
    document.body.append(dialog);
    dialog.showModal();
    zoomBtn.focus({preventScroll: true});
    if (full) full.src = items[index].photo.src;
  }
  function cardPhotoArea(part, origin = 'comparison') {
    const area = node('div', '', 'real-card-photo-area');
    area.dataset.photoState = 'empty';
    const placeholder = () => {
      const mark = node('div', '', 'real-card-photo-placeholder');
      mark.setAttribute('aria-hidden', 'true');
      mark.append(makeSlotIcon(part.type), node('span', categories[part.type]));
      return mark;
    };
    const mountZoom = photo => {
      area.dataset.photoState = 'ready';
      const photos = partPhotos(part);
      area.dataset.feedPhoto = photos
        .filter(f => f.kind === 'feed')
        .map(f => f.merchantId)
        .join(',');
      if (photo.dataset.feedUrl && photos.length < 2) {
        photo.alt = 'Foto de ' + partName(part) + ' en ' + photo.dataset.feedMerchant;
        area.replaceChildren(feedLink(part, photo, 'real-photo-feed-link', origin));
        return;
      }
      const zoom = node('button', '', 'real-photo-zoom'),
        icon = node('span', photos.length > 1 ? photos.length + ' fotos' : '⤢');
      zoom.type = 'button';
      zoom.setAttribute('aria-label', (photos.length > 1 ? 'Ver ' + photos.length + ' fotos de ' : 'Ampliar foto de ') + partName(part));
      photo.alt = '';
      icon.setAttribute('aria-hidden', 'true');
      if (photos.length > 1) icon.className = 'real-photo-count';
      zoom.append(photo, icon);
      zoom.addEventListener('click', () =>
        enlargePhoto(
          part,
          photo,
          photos.length > 1
            ? ownPhotoGallery(part, photo)
            : photoGallery(getGrid(), '.real-card[data-part-id]', 'partId', 'button.real-photo-zoom img'),
          origin
        )
      );
      area.replaceChildren(zoom);
    };
    const photo = partPhoto(part, 'real-card-photo', () => {
      area.dataset.photoState = 'empty';
      area.replaceChildren(placeholder());
    });
    area.append(placeholder());
    if (photo) {
      if (photo.complete && photo.naturalWidth > 0) mountZoom(photo);
      else {
        area.dataset.photoState = 'loading';
        photo.addEventListener('load', () => mountZoom(photo), {once: true});
        area.append(photo);
      }
    }
    return area;
  }
  function refreshDecayed(now) {
    for (const card of document.querySelectorAll('.real-card[data-part-id]')) {
      const part = realById.get(card.dataset.partId),
        area = card.querySelector('.real-card-photo-area');
      if (
        part &&
        area &&
        feedPhotosFor(part, undefined, now)
          .map(f => f.merchantId)
          .join(',') !== (area.dataset.feedPhoto ?? '')
      ) {
        const hadFocus = area.contains(document.activeElement),
          fresh = cardPhotoArea(part);
        area.replaceWith(fresh);
        if (hadFocus) fresh.querySelector('button,a')?.focus({preventScroll: true});
      }
    }
    // Resumen y comparador: la miniatura caduca con su oferta, igual que la tarjeta.
    for (const el of document.querySelectorAll('[data-photo-part]')) {
      const part = realById.get(el.dataset.photoPart);
      if (
        !part ||
        feedPhotosFor(part, undefined, now)
          .map(f => f.merchantId)
          .join(',') === (el.dataset.feedPhoto ?? '')
      )
        continue;
      const hadFocus = el.contains(document.activeElement) || document.activeElement === el;
      const fresh = photoRebuilders.get(el)?.();
      if (fresh) el.replaceWith(fresh);
      else el.remove();
      if (hadFocus) (fresh ?? el.parentElement)?.querySelector?.('button,a')?.focus({preventScroll: true});
    }
    photoDialogRefresh?.(now);
  }
  return {partPhotos, partPhoto, photoGallery, ownPhotoGallery, thumbZoomButton, summaryThumb, enlargePhoto, cardPhotoArea, refreshDecayed};
}
