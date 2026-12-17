// NS023 · ABS-006 PoC: identidad de activo escalable. Separa SKU
// comercial, geometría, familia/variante, dimensiones, anclas, LOD,
// derechos y fidelidad. Niveles: A oficial del fabricante,
// B paramétrico propio verificado, C simplificado ilustrativo.
// Regla: si cambian conectores/anclas entre variantes, no se
// escala la geometría: variante nueva con anclas propias.
export const FIDELITY_LEVELS = Object.freeze({
  A: 'oficial-fabricante', B: 'parametrico-verificado', C: 'simplificado-ilustrativo',
});
export function validateAssetIdentity(a) {
  const errors = [];
  if (!a || typeof a !== 'object') return ['sin identidad'];
  if (!a.sku) errors.push('sku ausente');
  if (!a.geometryId) errors.push('geometryId ausente');
  if (!a.family) errors.push('family ausente');
  if (!FIDELITY_LEVELS[a.fidelity]) errors.push('fidelity debe ser A|B|C');
  if (a.fidelity === 'A' && !a.rights?.manufacturer) errors.push('A exige fabricante');
  if (a.fidelity === 'A' && a.rights?.commercialDisplay !== true &&
      a.rights?.labOnly !== true) errors.push('A exige commercialDisplay o labOnly');
  const d = a.dimensionsMm;
  if (!d || ![d.x, d.y, d.z].every(v => Number.isFinite(v) && v > 0))
    errors.push('dimensionsMm x/y/z positivas');
  if (!Array.isArray(a.anchors)) errors.push('anchors debe ser lista');
  for (const an of a.anchors ?? [])
    if (!an.id || !Array.isArray(an.posMm) || an.posMm.length !== 3)
      errors.push('ancla sin id/posMm[3]: ' + (an.id ?? '?'));
  if (!a.lod || !a.lod.lod0) errors.push('lod.lod0 ausente');
  if (a.variantOf && a.connectorSignature &&
      a.connectorSignature !== a.variantConnectorSignature)
    errors.push('variante con conectores distintos: no escalar, geometría nueva');
  return errors;
}
export const POC_ASSETS = Object.freeze([
  { sku: 'NF-A12x25-G2', geometryId: 'noctua-nf-a12x25-g2', family: 'fan-120',
    fidelity: 'A', dimensionsMm: { x: 120, y: 120, z: 27 },
    anchors: [{ id: 'screw-tl', posMm: [-52.5, 52.5, 0] }],
    lod: { lod0: 'lab', lod1: 'lab' },
    rights: { manufacturer: 'Noctua', labOnly: true, commercialDisplay: false } },
  { sku: 'generico-gpu-316', geometryId: 'gpu-316', family: 'gpu',
    fidelity: 'C', dimensionsMm: { x: 316, y: 130, z: 55 },
    anchors: [{ id: 'pcie', posMm: [0, 0, 0] }], lod: { lod0: 'glb', lod1: 'glb' },
    rights: { labOnly: false, commercialDisplay: false } },
]);
