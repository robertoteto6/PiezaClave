// Fuente común de los complementos técnicos, tanto para el catálogo completo
// como para el configurador diferido. La sesión posterior prevalece si ambas
// documentan el mismo campo, pero nunca sustituye un valor de la ficha base.
import {specOverlay20261229} from './real-spec-overlay-2026-12-29.js?v=3.49';
import {specOverlay20261229Tarde} from './real-spec-overlay-2026-12-29-tarde.js?v=3.49';
import {applyCatalogSpecFields} from './catalog-spec-overlay-fields.js?v=3.49';

export const catalogSpecFields=id=>({...specOverlay20261229[id],...specOverlay20261229Tarde[id]});

export function applyCatalogSpecOverlays(part){
  return applyCatalogSpecFields(part,catalogSpecFields(part.id));
}
