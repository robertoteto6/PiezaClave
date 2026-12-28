// Índice ligero para el buscador de las páginas estáticas (public/buscador.json):
// lo mínimo para encontrar una pieza sin descargar el catálogo completo.
import {categorySlugs} from '../public/builder-common.js';
import {partFacts, partTags} from '../public/part-facts.js';
import {frameCode} from '../public/photo-framing.js';

export const indexTypes = Object.keys(categorySlugs);
export const icecatThumbs = 'https://images.icecat.biz/img/gallery_lows/';

// [id, tipo, nombre, referencia, datos, foto, céntimos, con envío (1/0), tienda, caducidad
// en minutos, foto de tienda (1/0), céntimos de envío]. Los primeros céntimos son
// el total si se conoce el envío. Sin oferta la fila acaba en la foto. Las fotos
// de Icecat van sin su prefijo; las de tienda se ocultan al caducar la oferta.
// `tags` son las características buscables que no se ven, sin repetir, y `tagOf`
// dice cuál lleva cada pieza, en el mismo orden que `parts`.
export function searchIndex(products, {nameOf, offerOf, photoOf}) {
  const tags = [...new Set(products.map(partTags))];
  return {
    types: indexTypes,
    slugs: Object.values(categorySlugs),
    thumbs: icecatThumbs,
    tags,
    tagOf: products.map((part) => tags.indexOf(partTags(part))),
    parts: products.map((part) => {
      const offer = offerOf(part);
      const photo = photoOf(part);
      // Tras la almohadilla, el encuadre de la foto (photo-framing.js).
      const code = frameCode(photo?.src);
      const thumb = photo ? photo.thumb + (code ? '#' + code : '') : '';
      const row = [part.id, indexTypes.indexOf(part.type), nameOf(part), part.reference, partFacts(part),
        thumb.startsWith(icecatThumbs) ? thumb.slice(icecatThumbs.length) : thumb];
      if (offer) row.push(offer.total ?? offer.priceCents, offer.total === null ? 0 : 1, offer.merchant,
        Math.floor(Date.parse(offer.expiresAt) / 60000), photo?.kind === 'feed' ? 1 : 0, offer.total === null ? 0 : offer.total - offer.priceCents);
      return row;
    }),
  };
}
