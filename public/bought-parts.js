import {categories} from './builder-common.js?v=3.49';
import {emptySlot} from './real-catalog-core.js?v=3.49';

// Lo que ya se ha comprado, para no perderse entre tiendas. Se guarda en este
// navegador por hueco y pieza: si se cambia la pieza, la marca deja de contar.
const key = 'piezaclave-comprado';
let bought = new Set(),
  stored = true;
// Se relee antes de cada cambio, por si se ha marcado algo en otra pestaña.
function read() {
  try {
    if (stored) bought = new Set(JSON.parse(localStorage.getItem(key)));
  } catch {
    /* sin nada guardado */
  }
}
read();
export const isBought = (slot, id) => bought.has(slot + ':' + id);
export function setBought(slot, id, value) {
  read();
  bought[value ? 'add' : 'delete'](slot + ':' + id);
  try {
    localStorage.setItem(key, JSON.stringify([...bought]));
  } catch {
    stored = false;
    /* solo esta visita */
  }
}

// El PC que se describe en «Mejorar mi PC»: solo se compran las piezas nuevas. Lo
// demás ya se tiene, aunque no sepamos qué es. Deja de contar al quitar las piezas
// nuevas o al completar el montaje: entonces es un PC entero, no una mejora.
const ownKey = 'piezaclave-mi-pc';
let ownPc = null;
try {
  ownPc = JSON.parse(localStorage.getItem(ownKey));
} catch {
  /* sin nada guardado */
}
export const readOwnPc = () => ownPc;
// {own: piezas que se tienen, added: piezas nuevas}, por hueco. Null lo olvida.
export function rememberOwnPc(value) {
  ownPc = value;
  try {
    if (value) localStorage.setItem(ownKey, JSON.stringify(value));
    else localStorage.removeItem(ownKey);
  } catch {
    /* solo esta visita */
  }
}
// Huecos de este montaje que no hay que comprar.
export function ownSlots(chosen) {
  const has = part => part && Object.entries(part).some(([slot, id]) => chosen[slot] === id),
    empty = Object.keys(categories).filter(slot => chosen[slot] === emptySlot);
  if (!empty.length || !has(ownPc?.added)) return new Set();
  return new Set([...empty, ...Object.keys(ownPc.own ?? {}).filter(slot => chosen[slot] === ownPc.own[slot])]);
}
