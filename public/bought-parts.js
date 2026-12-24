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
