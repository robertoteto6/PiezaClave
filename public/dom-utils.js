export const $ = selector => document.querySelector(selector);

export const node = (tag, contents = '', className = '') => {
  const el = document.createElement(tag);
  el.textContent = contents;
  if (className) el.className = className;
  return el;
};

export function mkBtn(text, cls, aria, fn) {
  const b = node('button', text, cls);
  b.type = 'button';
  if (aria) b.setAttribute('aria-label', aria);
  if (fn) b.addEventListener('click', fn);
  return b;
}

export function extLink(text, href, aria, cls = '', rel = 'noopener noreferrer') {
  const a = node('a', text, cls);
  a.href = href;
  a.target = '_blank';
  a.rel = rel;
  if (aria) a.setAttribute('aria-label', aria + ' (abre otra pestaña)');
  return a;
}

export function setText(el, copy) {
  if (el.textContent !== copy) el.textContent = copy;
}

// Encuadre de una foto (photo-framing.js): cinco cifras con el rectángulo de la
// pieza y la proporción de la foto, y las variables que lee .photo-tile.
export const frameDigits = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_';
export function decodeFrame(code) {
  if (!code) return null;
  const [x0, y0, x1, y1, ratio] = [...code].map(char => frameDigits.indexOf(char));
  return {x0: x0 / 63, y0: y0 / 63, x1: x1 / 63, y1: y1 / 63, ratio: 2 ** ((ratio - 32) / 16)};
}
export const frameStyle = ({x0, y0, x1, y1, ratio}) =>
  Object.entries({w: x1 - x0, h: y1 - y0, x: (x0 + x1) / 2, y: (y0 + y1) / 2, r: ratio})
    .map(([name, value]) => '--' + name + ':' + Number(value.toFixed(3)))
    .join(';');
