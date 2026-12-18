// Filtro compartido de precio extremo frente a las demás tiendas de la
// misma ficha (MediaMarkt y Propelbon): probable error de identidad o de
// feed, fuera hasta revisión. Sin otra tienda con la que comparar, se
// publica. Límites inclusivos: exactamente 0,4× o 2,5× se publica.

// Mediana de precios en céntimos; con nº par, media de los dos centrales
// (no el superior: con 100 € y 120 € la mediana es 110 €).
export function medianPriceCents(prices){
  const sorted=[...prices].sort((a,b)=>a-b);
  if(!sorted.length)return null;
  const mid=Math.floor(sorted.length/2);
  return sorted.length%2?sorted[mid]:(sorted[mid-1]+sorted[mid])/2;
}

export function isExtremePrice(priceCents,otherPrices){
  const median=medianPriceCents(otherPrices??[]);
  if(median===null||!(median>0))return false;
  const ratio=priceCents/median;
  return ratio<0.4||ratio>2.5;
}
