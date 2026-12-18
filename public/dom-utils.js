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
