// Lo que ya se ha comprado, para no perderse entre tiendas. Se guarda en este
// navegador por hueco y pieza: si se cambia la pieza, la marca deja de contar.
const key = 'piezaclave-comprado';
let bought = new Set();
try {
  bought = new Set(JSON.parse(localStorage.getItem(key)));
} catch {
  /* sin nada guardado */
}
export const isBought = (slot, id) => bought.has(slot + ':' + id);
export function setBought(slot, id, value) {
  bought[value ? 'add' : 'delete'](slot + ':' + id);
  try {
    localStorage.setItem(key, JSON.stringify([...bought]));
  } catch {
    /* solo esta visita */
  }
}
