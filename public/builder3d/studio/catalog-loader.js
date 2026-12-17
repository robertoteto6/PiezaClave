// NS029 · Loader real del catálogo central de PiezaClave.
//
// El catálogo de Roberto vive en el mismo origen que el visor:
// `public/real-{cpu,gpu,board,ram,ssd,psu,case,cooler}-data.js`
// (export default: array de fichas) y `public/price-data.js`
// (export const publishedPrices). Desde `builder3d/studio/` la
// ruta relativa es `../../real-<categoría>-data.js`.
//
// Reglas:
// - Carga diferida por categoría: abrir GPU no descarga las
//   5.469 fichas, solo su chunk (+ precios una sola vez).
// - Sin API HTTP ni copias: se importan los chunks tal cual los
//   mantiene Roberto; no se modifica su esquema.
// - Un fallo de carga se propaga como error honesto para que el
//   selector caiga al catálogo de ejemplo avisándolo, nunca a
//   una lista vacía disfrazada de catálogo real.
// - `fans` no tiene chunk central: devuelve vacío explícito y el
//   selector mantiene las piezas de ejemplo de ventiladores.
// - importModule inyectable para tests y para servir el visor
//   desde otra base (laboratorio, paquete local).

export const CENTRAL_CHUNKS = Object.freeze({
  cpu: 'real-cpu-data.js',
  gpu: 'real-gpu-data.js',
  board: 'real-board-data.js',
  ram: 'real-ram-data.js',
  ssd: 'real-ssd-data.js',
  psu: 'real-psu-data.js',
  case: 'real-case-data.js',
  cooler: 'real-cooler-data.js',
});
export const CENTRAL_PRICE_CHUNK = 'price-data.js';
export const CENTRAL_CATEGORIES = Object.freeze(Object.keys(CENTRAL_CHUNKS));

// Extrae el array de fichas de un módulo chunk: export default
// (formato actual) o primer export array si el formato cambia.
// Si no hay array, error: mejor fallar que inventar catálogo.
export function chunkProducts(mod, category) {
  if (Array.isArray(mod?.default)) return mod.default;
  for (const value of Object.values(mod ?? {}))
    if (Array.isArray(value) && value.length &&
        value.every(p => p && typeof p === 'object' && p.id && p.type))
      return value;
  throw new Error(`chunk central de ${category} sin array de fichas reconocible`);
}

export function chunkOffers(mod) {
  if (Array.isArray(mod?.publishedPrices)) return mod.publishedPrices;
  if (Array.isArray(mod?.default)) return mod.default;
  return [];
}

// Loader compatible con createCatalogSelector({ loadCategory }):
// async (category) => { products, offers } con fichas crudas
// centrales; la normalización vive en catalog-sync/selector.
export function createCentralCatalogLoader({
  baseUrl = '../../',
  importModule = url => import(/* @vite-ignore */ url),
  withPrices = true,
} = {}) {
  let pricesPromise = null;
  const loadPrices = () => {
    if (!withPrices) return Promise.resolve([]);
    pricesPromise ??= importModule(baseUrl + CENTRAL_PRICE_CHUNK)
      .then(chunkOffers)
      .catch(() => []); // sin precios el catálogo sigue siendo real
    return pricesPromise;
  };
  async function loadCategory(category) {
    const chunk = CENTRAL_CHUNKS[category];
    if (!chunk) return { products: [], offers: [], source: 'sin-chunk-central' };
    const [mod, offers] = await Promise.all([
      importModule(baseUrl + chunk),
      loadPrices(),
    ]);
    const products = chunkProducts(mod, category)
      .filter(p => p && p.type === category);
    if (!products.length)
      throw new Error(`chunk central de ${category} vacío o de otra categoría`);
    const ids = new Set(products.map(p => p.id));
    return {
      products,
      offers: offers.filter(o => ids.has(o?.productId)),
      source: 'central',
      chunk,
    };
  }
  return Object.freeze({ loadCategory, categories: CENTRAL_CATEGORIES });
}
