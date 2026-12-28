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
// Formato compacto: id de ficha -> [ean, src, thumb, medium?, gallery?],
// gallery = [[src, thumb, medium?], ...] fotos extra (tope 8 por ficha),
// donde src/thumb/medium son los sufijos (hash SHA-1 en base64url):
//   src    https://images.icecat.biz/img/gallery/<src>.jpg        (alta)
//   thumb  https://images.icecat.biz/img/gallery_lows/<thumb>.jpg (200 px)
//   medium https://images.icecat.biz/img/gallery_mediums/<medium>.jpg
//          (500 px, tarjetas; puede faltar en datos anteriores a su uso)
// El EAN es el usado para obtener la foto; un test lo contrasta con el EAN
// actual de la ficha para detectar fotos desactualizadas si un lote lo cambia.
// Generado el 2026-12-28.
// Bloque combinado para Node: el navegador carga las fotos por tipo.

import {realImages as cpuImages} from './real-image-cpu-data.js?v=3.49';
import {realImages as gpuImages} from './real-image-gpu-data.js?v=3.49';
import {realImages as boardImages} from './real-image-board-data.js?v=3.49';
import {realImages as ramImages} from './real-image-ram-data.js?v=3.49';
import {realImages as ssdImages} from './real-image-ssd-data.js?v=3.49';
import {realImages as psuImages} from './real-image-psu-data.js?v=3.49';
import {realImages as caseImages} from './real-image-case-data.js?v=3.49';
import {realImages as coolerImages} from './real-image-cooler-data.js?v=3.49';

export const realImages=Object.freeze({...cpuImages,...gpuImages,...boardImages,...ramImages,...ssdImages,...psuImages,...caseImages,...coolerImages});
