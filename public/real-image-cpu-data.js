// Fotos reales de producto procedentes de Open Icecat (cuenta PiezaClavePc),
// cruzadas por EAN/GTIN verificado de cada ficha. Solo marcas patrocinadoras
// de Open Icecat tienen datos; el resto de fichas no lleva foto.
//
// Procedencia y licencia: contenido abierto de Icecat (Open Content License,
// https://iceclog.com/open-content-license/). Las imágenes se enlazan desde
// el CDN de Icecat (images.icecat.biz), modelo Icecat Live; no se descargan
// ni se republican los binarios. Aviso requerido por la licencia, también en
// el pie de la web: «Database Right data-sheet 2026 Icecat. All rights
// reserved.»
//
// NO editar a mano: regenerar con scripts/update-icecat-images.mjs
// (--dry-run para previsualizar, --check para comprobar disponibilidad).
//
// Formato compacto: id de ficha -> [ean, src, thumb, medium?], donde
// src/thumb/medium son los sufijos (hash SHA-1 en base64url) de las URLs:
//   src    https://images.icecat.biz/img/gallery/<src>.jpg        (alta)
//   thumb  https://images.icecat.biz/img/gallery_lows/<thumb>.jpg (200 px)
//   medium https://images.icecat.biz/img/gallery_mediums/<medium>.jpg
//          (500 px, tarjetas; puede faltar en datos anteriores a su uso)
// El EAN es el usado para obtener la foto; un test lo contrasta con el EAN
// actual de la ficha para detectar fotos desactualizadas si un lote lo cambia.
// Generado el 2026-12-14.
// Bloque de fotos: cpu.

const rows={

};

const hex=(suffix)=>[...atob(suffix.replaceAll('-','+').replaceAll('_','/'))]
  .map((char)=>char.charCodeAt(0).toString(16).padStart(2,'0')).join('');
export const realImages=Object.freeze(Object.fromEntries(
  Object.entries(rows).map(([id,[ean,src,thumb,medium]])=>[id,Object.freeze({
    ean,source:'icecat',
    src:'https://images.icecat.biz/img/gallery/'+hex(src)+'.jpg',
    thumb:'https://images.icecat.biz/img/gallery_lows/'+hex(thumb)+'.jpg',
    ...(medium?{medium:'https://images.icecat.biz/img/gallery_mediums/'+hex(medium)+'.jpg'}:{})
  })])
));
