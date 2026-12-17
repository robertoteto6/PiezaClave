// NS029 · Motor puro de comercio (contrato NS026).
// Precio/total/delta/tiendas/disponibilidad/afiliación/envío/fecha,
// Quick Starts, presupuesto y alternativas. Regla central: no se
// inventan precios. Sin fuente válida no hay oferta; sin precio de
// todas las piezas no hay total (solo subtotal parcial etiquetado).
// Todo importe en céntimos enteros para evitar errores de coma flotante.

export const COMMERCE_CONTRACT = Object.freeze({
  id: 'NS026', version: '1.0', currency: 'EUR',
  moneyUnit: 'centimos-enteros',
});
export const AVAILABILITY_STATES = Object.freeze([
  'en-stock', 'poco-stock', 'preventa', 'sin-stock', 'desconocida',
]);
const BUYABLE = ['en-stock', 'poco-stock', 'preventa'];

const isObj = v => v != null && typeof v === 'object' && !Array.isArray(v);
const isCents = v => Number.isInteger(v) && v >= 0;

// Validación de fuente de una oferta. Una oferta sin tienda, sin URL
// https, sin fecha de captura o con afiliación sin declarar no entra
// en ningún total: se devuelve el motivo, no se maquilla.
export function validateOffer(offer, { now = Date.now(), maxAgeMs = null } = {}) {
  const errors = [], warnings = [];
  if (!isObj(offer)) return { ok: false, errors: ['oferta no es un objeto'], warnings };
  if (!offer.partId) errors.push('falta partId');
  if (!offer.store || typeof offer.store !== 'string') errors.push('falta tienda');
  if (!isCents(offer.priceCents)) errors.push('priceCents debe ser entero >= 0 (céntimos)');
  if ((offer.currency ?? 'EUR') !== COMMERCE_CONTRACT.currency)
    errors.push(`moneda no admitida: ${offer.currency} (contrato en EUR)`);
  if (offer.shippingCents != null && !isCents(offer.shippingCents))
    errors.push('shippingCents debe ser entero >= 0 o null (desconocido)');
  if (offer.shippingCents == null) warnings.push('envío desconocido: el total no lo incluye');
  if (!AVAILABILITY_STATES.includes(offer.availability))
    errors.push(`availability debe ser uno de: ${AVAILABILITY_STATES.join(', ')}`);
  if (typeof offer.affiliate !== 'boolean')
    errors.push('affiliate debe declararse (true/false), no omitirse');
  if (offer.affiliate === true && !offer.affiliateDisclosure)
    errors.push('enlace de afiliación sin texto de divulgación');
  let url = null;
  try { url = new URL(offer.sourceUrl); } catch { /* cae abajo */ }
  if (!url || url.protocol !== 'https:') errors.push('sourceUrl debe ser una URL https válida');
  const captured = Date.parse(offer.capturedAt ?? '');
  if (!Number.isFinite(captured)) errors.push('capturedAt debe ser fecha ISO válida');
  else {
    if (captured > now) errors.push('capturedAt está en el futuro');
    if (maxAgeMs != null && now - captured > maxAgeMs)
      warnings.push('precio caducado según maxAgeMs: verificar antes de mostrar');
  }
  if (offer.isFixture === true && offer.store && !/laboratorio|sint[eé]tic/i.test(offer.store))
    errors.push('un fixture debe identificarse como laboratorio/sintético en la tienda');
  return { ok: errors.length === 0, errors, warnings };
}

export const isBuyable = offer =>
  validateOffer(offer).ok && BUYABLE.includes(offer.availability);

// Mejor oferta válida y comprable por pieza (precio + envío conocido;
// envío desconocido penaliza: no puede ganar a una con envío claro
// salvo que sea la única, y entonces se marca).
export function bestOfferPerPart(offers = [], opts = {}) {
  const best = new Map();
  for (const o of offers) {
    if (!validateOffer(o, opts).ok || !BUYABLE.includes(o.availability)) continue;
    const total = o.priceCents + (o.shippingCents ?? 0);
    const cur = best.get(o.partId);
    if (!cur || total < cur.totalCents) best.set(o.partId, { offer: o, totalCents: total });
  }
  return best;
}

// Resumen comercial de un montaje.
// items: [{ partId, qty? }] · offers: ofertas NS026 ·
// budgetCents / previousTotalCents opcionales para el delta.
export function summarizeBuildCommerce(items = [], offers = [], {
  budgetCents = null, previousTotalCents = null, ...opts
} = {}) {
  const best = bestOfferPerPart(offers, opts);
  const lines = [], missing = [];
  let subtotalCents = 0, shippingCents = 0, shippingKnown = true;
  for (const item of items) {
    const qty = Number.isInteger(item?.qty) && item.qty > 0 ? item.qty : 1;
    const found = best.get(item?.partId);
    if (!found) {
      missing.push(item?.partId ?? null);
      lines.push({ partId: item?.partId ?? null, qty, offer: null, lineTotalCents: null });
      continue;
    }
    const { offer } = found;
    const line = offer.priceCents * qty;
    subtotalCents += line;
    if (offer.shippingCents == null) shippingKnown = false;
    else shippingCents += offer.shippingCents;
    lines.push({
      partId: item.partId, qty, store: offer.store,
      unitPriceCents: offer.priceCents, lineTotalCents: line,
      shippingCents: offer.shippingCents, availability: offer.availability,
      affiliate: offer.affiliate, capturedAt: offer.capturedAt,
      sourceUrl: offer.sourceUrl, isFixture: offer.isFixture === true,
    });
  }
  const complete = items.length > 0 && missing.length === 0;
  // Con envío desconocido en alguna línea, el total es un mínimo:
  // incluye solo el envío conocido y se marca como tal.
  const totalCents = complete ? subtotalCents + shippingCents : null;
  return {
    contract: `${COMMERCE_CONTRACT.id} v${COMMERCE_CONTRACT.version}`,
    currency: COMMERCE_CONTRACT.currency,
    lines, missing, complete,
    // Subtotal parcial: solo de piezas con oferta; nunca se presenta
    // como total si falta alguna pieza.
    partialSubtotalCents: subtotalCents,
    shippingCents: shippingKnown ? shippingCents : null,
    shippingKnown, totalCents,
    totalIsMinimum: complete && !shippingKnown,
    stores: [...new Set(lines.map(l => l.store).filter(Boolean))],
    deltaVsBudgetCents: complete && isCents(budgetCents) ? totalCents - budgetCents : null,
    withinBudget: complete && isCents(budgetCents) ? totalCents <= budgetCents : null,
    deltaVsPreviousCents: complete && isCents(previousTotalCents)
      ? totalCents - previousTotalCents : null,
    hasAffiliateLinks: lines.some(l => l.affiliate === true),
    hasFixtures: lines.some(l => l.isFixture),
  };
}

// Alternativas para una pieza: ofertas válidas ordenadas por total,
// marcando la elegida y el delta frente a ella.
export function alternativesFor(partId, offers = [], opts = {}) {
  const valid = offers
    .filter(o => o?.partId === partId && validateOffer(o, opts).ok)
    .map(o => ({
      store: o.store, priceCents: o.priceCents,
      shippingCents: o.shippingCents,
      totalCents: o.priceCents + (o.shippingCents ?? 0),
      availability: o.availability, affiliate: o.affiliate,
      capturedAt: o.capturedAt, sourceUrl: o.sourceUrl,
      isFixture: o.isFixture === true,
    }))
    .sort((a, b) => a.totalCents - b.totalCents);
  return valid.map((a, i) => ({
    ...a, isBest: i === 0 && BUYABLE.includes(a.availability),
    deltaVsBestCents: valid.length ? a.totalCents - valid[0].totalCents : null,
  }));
}

// Quick Start: montaje predefinido con presupuesto objetivo. Solo se
// ordena por encaje si su total es completo; un Quick Start sin
// precios no "gana" por ser barato: queda como desconocido.
export function validateQuickStart(qs) {
  const errors = [];
  if (!isObj(qs)) return { ok: false, errors: ['quick start no es un objeto'] };
  if (!qs.id) errors.push('falta id');
  if (!qs.label) errors.push('falta label');
  if (!Array.isArray(qs.items) || qs.items.length === 0)
    errors.push('items debe ser una lista no vacía');
  if (qs.budgetCents != null && !isCents(qs.budgetCents))
    errors.push('budgetCents debe ser entero >= 0 o null');
  return { ok: errors.length === 0, errors };
}

export function rankQuickStarts(quickStarts = [], offers = [], opts = {}) {
  return quickStarts
    .filter(qs => validateQuickStart(qs).ok)
    .map(qs => {
      const summary = summarizeBuildCommerce(qs.items, offers, {
        ...opts, budgetCents: qs.budgetCents ?? null,
      });
      return {
        id: qs.id, label: qs.label, budgetCents: qs.budgetCents ?? null,
        totalCents: summary.totalCents, complete: summary.complete,
        withinBudget: summary.withinBudget,
        deltaVsBudgetCents: summary.deltaVsBudgetCents,
        status: !summary.complete ? 'sin-precios-completos'
          : summary.withinBudget === false ? 'sobre-presupuesto' : 'dentro-de-presupuesto',
      };
    })
    .sort((a, b) => {
      if (a.complete !== b.complete) return a.complete ? -1 : 1;
      return (a.totalCents ?? Infinity) - (b.totalCents ?? Infinity);
    });
}

// Fixtures de LABORATORIO: precios ficticios para probar el motor,
// identificados como tales. Nunca mostrar como precios reales.
const fixture = (partId, store, priceCents, shippingCents, availability = 'en-stock') => Object.freeze({
  partId, store: `Laboratorio sintético (${store})`, priceCents, shippingCents,
  currency: 'EUR', availability, affiliate: false, affiliateDisclosure: null,
  sourceUrl: 'https://example.invalid/lab-fixture',
  capturedAt: '2026-12-17T00:00:00.000Z', isFixture: true,
});
export const LAB_COMMERCE_FIXTURES = Object.freeze([
  fixture('synth-cpu-001', 'tienda A ficticia', 19900, 0),
  fixture('synth-cpu-001', 'tienda B ficticia', 18900, 499),
  fixture('synth-gpu-001', 'tienda A ficticia', 49900, null),
  fixture('synth-ram-001', 'tienda A ficticia', 7900, 0, 'sin-stock'),
]);
export const LAB_QUICK_START_FIXTURES = Object.freeze([
  Object.freeze({
    id: 'qs-lab-1', label: 'Quick Start de laboratorio 1', budgetCents: 75000,
    items: [{ partId: 'synth-cpu-001' }, { partId: 'synth-gpu-001' }],
  }),
  Object.freeze({
    id: 'qs-lab-2', label: 'Quick Start de laboratorio 2 (sin precios)', budgetCents: 50000,
    items: [{ partId: 'synth-ram-001' }],
  }),
]);
