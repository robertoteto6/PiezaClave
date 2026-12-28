import {categories, partPagePath} from './builder-common.js?v=3.49';
import {realById} from './real-catalog-core.js?v=3.49';
import {feedPhotosFor, pricesFor} from './price-view.js?v=3.49';
import {$, node, extLink} from './dom-utils.js?v=3.49';
import {openPhotoViewer} from './photo-viewer.js?v=3.49';

// Galería y visor de fotos: foto Icecat primero y después una por tienda.
// Se crea una vez por vista y comparte el estado de fotos fallidas.
export function createPhotoView({online, partName, makeSlotIcon, getGrid}) {
  // Todas las fotos distintas de la ficha: Icecat primero y después una
  // por tienda (deduplicadas en feedPhotosFor), cada una con su fuente.
  const failedPhotos = new Set();
  const photoRebuilders = new WeakMap();
  let viewer = null;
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
    // La pieza llena su hueco en todas las fotos pequeñas. El módulo va aparte:
    // no entra en el grafo inicial y sin él la foto se ve entera.
    const framePhoto = photo => {
      img.removeAttribute('data-frame');
      import('./photo-framing.js?v=3.49')
        .then(async mod => {
          const frame = await mod.frameFor(photo.src, photo.thumb);
          if (queue[0] === photo) mod.applyFrame(img, frame);
        })
        .catch(() => {});
    };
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
      framePhoto(photo);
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
      el.classList.add('photo-tile');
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
    const index = Math.max(
      0,
      items.findIndex(item => item.part.id === initialPart.id)
    );
    if (initialPreview?.src && initialPreview.src === items[index].photo.src)
      items[index] = {...items[index], previewSrc: initialPreview.src};
    viewer = openPhotoViewer({
      items,
      index,
      strip: items.every(item => item.part.id === initialPart.id),
      describe: ({part, photo}) => ({
        name: partName(part),
        meta: part.reference + ' · ' + categories[part.type] + ' · ' + photo.source
      }),
      links: ({part, photo}) => photoLinks(part, photo, origin),
      onFail: ({part, photo}) => markPhotoFailed(part, photo),
      onClose: () => (viewer = null)
    });
  }
  function photoLinks(part, photo, origin) {
    const links = [];
    if (online) {
      const a = node('a', 'Ver ficha');
      a.href = partPagePath(part);
      a.dataset.analyticsEvent = 'select_item';
      a.dataset.partId = part.id;
      a.dataset.partType = part.type;
      a.dataset.origin = origin;
      a.setAttribute('aria-label', 'Ver ficha técnica de ' + partName(part));
      links.push(a);
    }
    if (photo.kind === 'feed' && photo.url)
      links.push(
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
    else if (photo.src) links.push(extLink('Imagen original', photo.src, 'Imagen original de ' + partName(part)));
    return links;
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
        area.replaceChildren(feedLink(part, photo, 'real-photo-feed-link photo-tile', origin));
        return;
      }
      const zoom = node('button', '', 'real-photo-zoom photo-tile'),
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
    // Al caducar una oferta con el visor abierto, su foto y enlace salen.
    viewer?.keep(
      ({part, photo}) =>
        photo.kind !== 'feed' || feedPhotosFor(part, undefined, now).some(f => f.merchantId === photo.merchantId && f.url === photo.url)
    );
  }
  return {partPhotos, partPhoto, photoGallery, ownPhotoGallery, thumbZoomButton, summaryThumb, enlargePhoto, cardPhotoArea, refreshDecayed};
}
