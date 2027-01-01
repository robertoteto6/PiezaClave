// Resaltado de la pieza seleccionada.
//
// Cada pieza reutiliza el mismo material en muchas mallas (marco del
// ventilador, tornillos, aletas, cubiertas...). Guardar el emisivo original
// por malla hace que la segunda malla guarde el valor ya resaltado y, al
// deseleccionar, el material compartido quede teñido para siempre. Aquí se
// deduplica por material y se devuelven sus valores originales para
// restaurarlos exactamente, incluso si la pieza se sustituye.
export function applyMaterialHighlight(root, { color = 0x1d303d, intensity = .38 } = {}) {
  const originals = [];
  const seen = new Set();
  root?.traverse?.(object => {
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    for (const material of materials) {
      if (!material?.emissive || seen.has(material)) continue;
      seen.add(material);
      originals.push([material, material.emissive.getHex(), material.emissiveIntensity]);
      material.emissive.setHex(color);
      material.emissiveIntensity = intensity;
    }
  });
  return originals;
}

export function clearMaterialHighlight(originals) {
  for (const [material, color, intensity] of originals ?? []) {
    material.emissive.setHex(color);
    material.emissiveIntensity = intensity;
  }
}
