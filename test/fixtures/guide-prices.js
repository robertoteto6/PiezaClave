import {publishedPrices} from '../../public/price-data.js';
import {realProducts} from '../../public/real-catalog.js';

// Las guías usan piezas que aún no estaban en la copia de precios del 18-dic que guarda
// el repositorio. Aquí llevan el precio que tenían el 24-dic, con la fecha de la copia.
const later = [
  ['asus-prime-a520m-k', 'neobyte', 'Neobyte', 5389, 590],
  ['silicon-power-xpower-zenith-16-3200', 'pcbox', 'PCBox', 13492, 0],
  ['lexar-nm610-pro-1tb', 'neobyte', 'Neobyte', 12890, 590]
];
// Precio inventado, solo para probar la guía completa: esta placa nunca ha tenido
// oferta en las copias guardadas. En la web sale «Sin oferta ahora».
const synthetic = [['asrock-b550-pg-velocita', 'neobyte', 'Neobyte', 12000, 590]];
export const guidePrices = [
  ...publishedPrices,
  ...[...later, ...synthetic].map(([productId, merchantId, merchant, priceCents, shippingCents]) => {
    const {brand, reference} = realProducts.find(({id}) => id === productId);
    return {
      productId, brand, reference, zone: 'ES-PENINSULA', merchantId, merchant, seller: merchant, currency: 'EUR',
      priceCents, shippingCents, vatIncluded: true, stock: 'in-stock', condition: 'new',
      observedAt: '2026-12-18T13:00:28.000Z', expiresAt: '2026-12-20T01:00:28.000Z',
      affiliate: true, priceSource: 'feed', url: 'https://example.test/' + productId
    };
  })
];
