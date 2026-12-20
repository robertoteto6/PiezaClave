// NS026 fase 3 · Contrato comercial puro (datos de Roberto).
//
// El catálogo de ejemplo sigue con price:null y offer:null: este
// módulo NO inventa precios, enlaces ni tiendas. Solo acepta ofertas
// completas y trazables; una oferta sin fuente o sin fecha válida se
// rechaza entera y la pieza queda «sin precio» (vacío honesto).
// Sin DOM, sin red: la interfaz pinta lo que aquí se valida.
// Contrato documentado en docs/builder3d/NS026-contrato-comercial.md.

export const COMMERCE_CONTRACT_VERSION = '1.0.0';
export const OFFER_AVAILABILITY = Object.freeze(
  ['in-stock', 'low-stock', 'preorder', 'out-of-stock', 'unknown']);
// Una fecha futura más allá de este margen es un error de datos, no
// una oferta «recién actualizada».
const FUTURE_TOLERANCE_MS = 5 * 60 * 1000;

const isText = v => typeof v === 'string' && v.trim().length > 0;
const round2 = n => Math.round(n * 100) / 100;
const cents = n => Math.round(n * 100);
const euros = n => n / 100;

// Valida UNA oferta del contrato:
// { id, priceEUR, offerUrl, store, availability, updatedAt,
//   shippingEUR, source }
// - id: id de la pieza del catálogo al que aplica la oferta.
// - priceEUR: número finito > 0 (null = sin precio, no es oferta).
// - offerUrl: URL https absoluta (nunca se genera aquí).
// - store / source: tienda visible y origen del dato (feed/API/manual
//   documentado); sin source no hay trazabilidad y se rechaza.
// - updatedAt: ISO 8601 parseable, no futura.
// - shippingEUR: >= 0, o null si el envío se desconoce (el total
//   entonces queda incompleto, nunca se asume 0).
// - availability: uno de OFFER_AVAILABILITY; out-of-stock valida como
//   dato pero no cuenta como comprable (ver isPurchasable).
export function validateOffer(offer, { now = new Date() } = {}) {
  const errors = [];
  if (!offer || typeof offer !== 'object' || Array.isArray(offer))
    return { ok: false, errors: ['oferta ausente o no es un objeto'] };
  if (!isText(offer.id)) errors.push('id ausente');
  if (!Number.isFinite(offer.priceEUR) || offer.priceEUR <= 0)
    errors.push('priceEUR debe ser un número > 0');
  let urlOk = false;
  try { urlOk = new URL(offer.offerUrl).protocol === 'https:'; } catch { /* no */ }
  if (!urlOk) errors.push('offerUrl debe ser una URL https absoluta');
  if (!isText(offer.store)) errors.push('store ausente');
  if (!isText(offer.source)) errors.push('source ausente: sin fuente no se publica precio');
  if (!OFFER_AVAILABILITY.includes(offer.availability))
    errors.push('availability debe ser ' + OFFER_AVAILABILITY.join('|'));
  const updated = Date.parse(offer.updatedAt ?? '');
  if (!Number.isFinite(updated)) errors.push('updatedAt ausente o no es fecha ISO válida');
  else if (updated - now.getTime() > FUTURE_TOLERANCE_MS)
    errors.push('updatedAt en el futuro');
  if (offer.shippingEUR !== null && offer.shippingEUR !== undefined &&
      (!Number.isFinite(offer.shippingEUR) || offer.shippingEUR < 0))
    errors.push('shippingEUR debe ser >= 0 o null (desconocido)');
  return { ok: errors.length === 0, errors };
}

export const isPurchasable = offer =>
  !!offer && offer.availability !== 'out-of-stock';

// Normaliza una lista de ofertas: devuelve la mejor oferta válida y
// comprable por id (menor priceEUR+shippingEUR conocido; envío
// desconocido pierde contra envío conocido a igual precio) y la lista
// de rechazadas con sus motivos. Nada se corrige en silencio.
export function normalizeOffers(offers, options = {}) {
  const byId = {};
  const rejected = [];
  const cost = o => o.shippingEUR == null ? Infinity : cents(o.priceEUR) + cents(o.shippingEUR);
  for (const offer of Array.isArray(offers) ? offers : []) {
    const { ok, errors } = validateOffer(offer, options);
    if (!ok) { rejected.push({ id: offer?.id ?? null, errors }); continue; }
    if (!isPurchasable(offer)) {
      rejected.push({ id: offer.id, errors: ['sin stock: no comprable'] });
      continue;
    }
    const clean = Object.freeze({
      id: offer.id, priceEUR: round2(offer.priceEUR),
      offerUrl: offer.offerUrl, store: offer.store.trim(),
      availability: offer.availability,
      updatedAt: new Date(offer.updatedAt).toISOString(),
      shippingEUR: offer.shippingEUR == null ? null : round2(offer.shippingEUR),
      source: offer.source.trim(),
    });
    if (!byId[clean.id] || cost(clean) < cost(byId[clean.id]))
      byId[clean.id] = clean;
  }
  return { byId, rejected };
}

// Adjunta precios SOLO donde hay oferta válida; el resto conserva
// price:null / offer:null del catálogo de ejemplo.
export function attachOffers(parts, offers, options = {}) {
  const { byId } = normalizeOffers(offers, options);
  return (parts ?? []).map(part => {
    const offer = byId[part?.id] ?? null;
    return { ...part, price: offer ? offer.priceEUR : null, offer };
  });
}

const partOf = (catalog, id) =>
  !id || id === '-' ? null : catalog?.getPart?.(id) ?? null;

// Total de un montaje con las ofertas dadas. Completo solo si TODAS
// las piezas elegidas tienen oferta válida y envío conocido; si no,
// totalEUR es null y missing/unknownShipping dicen qué falta. Nunca
// se presenta un parcial como total.
export function buildTotal(selection, catalog, offers, options = {}) {
  const { byId } = normalizeOffers(offers, options);
  const rows = [];
  for (const [type, id] of Object.entries(selection ?? {})) {
    const part = partOf(catalog, id);
    if (!part) continue;
    const offer = byId[part.id] ?? null;
    rows.push({ type, id: part.id, model: part.model ?? part.id, offer,
      priceEUR: offer?.priceEUR ?? null,
      shippingEUR: offer?.shippingEUR ?? null });
  }
  const missing = rows.filter(r => !r.offer).map(r => r.type);
  const unknownShipping = rows
    .filter(r => r.offer && r.shippingEUR === null).map(r => r.type);
  const subtotalCents = rows.reduce((n, r) => n + cents(r.priceEUR ?? 0), 0);
  const subtotalEUR = euros(subtotalCents);
  const shippingEUR = unknownShipping.length ? null
    : euros(rows.reduce((n, r) => n + cents(r.shippingEUR ?? 0), 0));
  const complete = rows.length > 0 && !missing.length && !unknownShipping.length;
  return { rows, pieces: rows.length, priced: rows.length - missing.length,
    missing, unknownShipping, subtotalEUR, shippingEUR,
    totalEUR: complete ? euros(subtotalCents + cents(shippingEUR)) : null, complete };
}

// Qué pasa con el total al sustituir una pieza: delta solo si ambos
// montajes están completos; si falta algún precio, delta null y se
// dice qué falta en cada lado. Así la UI nunca enseña un «+X €» falso.
export function replacementDelta(selection, type, newId, catalog, offers, options = {}) {
  const before = buildTotal(selection, catalog, offers, options);
  const after = buildTotal({ ...selection, [type]: newId }, catalog, offers, options);
  return { before, after,
    deltaEUR: before.complete && after.complete
      ? euros(cents(after.totalEUR) - cents(before.totalEUR)) : null };
}

// Quick Starts por presupuesto: SOLO piezas con oferta válida,
// comprable y con envío conocido (total real). Si alguna categoría
// requerida no tiene ninguna, el resultado es [] (vacío honesto: sin
// datos no hay Quick Start, no se rellena con ejemplos sin precio).
// Para cada presupuesto devuelve la combinación completa de mayor
// total que no lo supera (búsqueda con poda; assess opcional filtra
// incompatibilidades conocidas, p. ej. assessCandidate del catálogo).
export function quickStartsByBudget({ catalog, offers, budgets = [],
  requiredTypes = [], assess = null, now } = {}) {
  const { byId } = normalizeOffers(offers, { now });
  const types = requiredTypes.filter(Boolean);
  if (!catalog || !types.length || !budgets.length) return [];
  const optionsByType = types.map(type =>
    (catalog.listCategory?.(type) ?? [])
      .map(part => ({ part, offer: byId[part.id] ?? null }))
      .filter(x => x.offer && x.offer.shippingEUR !== null)
      .map(x => ({ id: x.part.id,
        costCents: cents(x.offer.priceEUR) + cents(x.offer.shippingEUR) }))
      .sort((a, b) => a.costCents - b.costCents || a.id.localeCompare(b.id)));
  if (optionsByType.some(list => !list.length)) return [];
  const cheapest = optionsByType.reduce((n, list) => n + list[0].costCents, 0);
  const results = [];
  for (const budgetEUR of [...new Set(budgets)]
    .filter(b => Number.isFinite(b) && b > 0).sort((a, b) => a - b)) {
    const budgetCents = cents(budgetEUR);
    if (cheapest > budgetCents) continue;
    let best = null;
    const chosen = {};
    // Poda: coste mínimo restante por categoría desde el índice i.
    const minRest = optionsByType.map((list, i) =>
      optionsByType.slice(i).reduce((n, l) => n + l[0].costCents, 0));
    const walk = (i, spent) => {
      if (spent + (minRest[i] ?? 0) > budgetCents) return;
      if (i === types.length) {
        const totalEUR = euros(spent);
        if (!best || totalEUR > best.totalEUR)
          best = { budgetEUR, selection: { ...chosen }, totalEUR, complete: true };
        return;
      }
      for (const option of optionsByType[i]) {
        if (spent + option.costCents + (minRest[i + 1] ?? 0) > budgetCents) break;
        if (assess && assess({ ...chosen }, types[i], option.id) === 'conflict')
          continue;
        chosen[types[i]] = option.id;
        walk(i + 1, spent + option.costCents);
        delete chosen[types[i]];
      }
    };
    walk(0, 0);
    if (best) results.push(best);
  }
  return results;
}

export const formatEUR = n => Number.isFinite(n)
  ? n.toLocaleString('es-ES', { style: 'currency', currency: 'EUR' })
  : 'Sin precio';
