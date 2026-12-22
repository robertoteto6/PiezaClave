// Auto-encuadre de la foto de tarjeta, cargado en diferido solo cuando
// una tarjeta con foto carga: fuera del grafo inicial. Los lienzos de
// origen suelen ser cuadrados con el componente alargado o estrecho
// sobre blanco, y con object-fit:contain en 4/3 se ven pequeños.
// Sonda canvas de 96 px sobre la misma URL (Icecat y VTEX sirven
// Access-Control-Allow-Origin: *; sin CORS falla en silencio y la foto
// queda como estaba). Solo escala de presentación en la tarjeta, con
// tope 2,4: no se recorta ni republica ningún binario y el visor y la
// ficha muestran la foto intacta. Ver docs/PERMISOS.md.
const framingCache = new Map();

// Encuadre a partir de los píxeles de la sonda: null si el fondo no es
// blanco en las esquinas (foto de ambiente), si apenas hay componente
// o si no compensa ampliar ni centrar. ar = ancho/alto natural de la foto;
// box = ancho/alto del hueco donde se pinta. shift centra el componente:
// sin él, uno descentrado se saldría del hueco al ampliar.
export function computeFraming(data, width, height, ar, box = 4 / 3) {
  const corner = (x, y) => {
    const i = (y * width + x) * 4;
    return Math.min(data[i], data[i + 1], data[i + 2]) > 242;
  };
  if (!corner(0, 0) || !corner(width - 1, 0) || !corner(0, height - 1) || !corner(width - 1, height - 1)) return null;
  let minX = width,
    minY = height,
    maxX = -1,
    maxY = -1,
    nonWhite = 0;
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4,
        r = data[i],
        g = data[i + 1],
        b = data[i + 2];
      if (Math.min(r, g, b) < 248 || Math.max(r, g, b) - Math.min(r, g, b) > 18) {
        nonWhite++;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  if (maxX < 0 || nonWhite <= width * height * 0.03) return null;
  const bw = (maxX - minX + 1) / width,
    bh = (maxY - minY + 1) / height;
  if (bw <= 0.15 || bh <= 0.08) return null;
  // Fracción del hueco que ocupa la foto con contain.
  const dw = ar > box ? 1 : ar / box,
    dh = ar > box ? box / ar : 1;
  // Margen del 4 % alrededor del componente.
  let scale = Math.min(2.4, 0.96 / (bw * dw), 0.96 / (bh * dh));
  if (scale <= 1.08) scale = 1;
  const shift = [(0.5 - (minX + maxX + 1) / 2 / width) * dw * scale * 100, (0.5 - (minY + maxY + 1) / 2 / height) * dh * scale * 100];
  if (scale === 1 && Math.max(...shift.map(Math.abs)) < 3) return null;
  return {scale, shift: shift.map(value => (Math.abs(value) < 0.05 ? 0 : value).toFixed(1) + '%').join(' ')};
}

export function frameCardPhoto(img) {
  const src = img.currentSrc || img.src;
  if (!src || img.dataset.framed === src) return;
  img.dataset.framed = src;
  const apply = framing => {
    if (framing && (img.currentSrc || img.src) === src) {
      img.style.setProperty('--photo-scale', framing.scale.toFixed(3));
      img.style.setProperty('--photo-shift', framing.shift);
    }
  };
  // Oculta aún no mide: la tarjeta es 4/3 y la miniatura del resumen, cuadrada.
  const box =
      img.clientWidth && img.clientHeight ? img.clientWidth / img.clientHeight : img.classList.contains('real-card-photo') ? 4 / 3 : 1,
    cacheKey = box.toFixed(2) + ' ' + src;
  if (framingCache.has(cacheKey)) {
    apply(framingCache.get(cacheKey));
    return;
  }
  const probe = new Image();
  probe.crossOrigin = 'anonymous';
  probe.referrerPolicy = 'no-referrer';
  probe.onload = () => {
    let framing = null;
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 96;
      canvas.height = Math.max(1, Math.round((96 * probe.naturalHeight) / probe.naturalWidth));
      const ctx = canvas.getContext('2d', {willReadFrequently: true});
      ctx.drawImage(probe, 0, 0, canvas.width, canvas.height);
      const {data} = ctx.getImageData(0, 0, canvas.width, canvas.height);
      framing = computeFraming(data, canvas.width, canvas.height, probe.naturalWidth / probe.naturalHeight, box);
    } catch {
      // Sin CORS o sin canvas: se queda el encuadre por defecto.
    }
    framingCache.set(cacheKey, framing);
    apply(framing);
  };
  probe.onerror = () => framingCache.set(cacheKey, null);
  probe.src = src;
}
