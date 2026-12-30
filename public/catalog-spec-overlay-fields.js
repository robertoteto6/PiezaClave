// Los complementos solo rellenan campos ausentes, nunca corrigen por
// encima de un dato explícito de la ficha ni alteran sus listas de precios.
export function applyCatalogSpecFields(part,fields){
  let changed=false;
  for(const [key,value] of Object.entries(fields??{})){
    const metadata=key.startsWith('__');
    const target=metadata?part:(part.spec??={});
    const field=metadata?key.slice(2):key;
    if(target[field]===undefined){
      target[field]=value;
      changed=true;
    }
  }
  return changed;
}
