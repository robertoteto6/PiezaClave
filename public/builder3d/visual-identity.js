// NS031 · Identidad visual paramétrica por SKU (representación
// ilustrativa/paramétrica, nunca réplica exacta ni modelo del
// fabricante). Un perfil = paleta + acabados + rasgos; la geometría
// procedural existente se reutiliza sin duplicarla por variante.
const PROFILES = [
  {
    id: 'gigabyte-aero-white',
    // GV-N5070AERO OC-12GD: blanco/plata, 324×130×56 mm, 3 ventiladores
    // Hawk WINDFORCE, backplate metálico reforzado, logo AERO RGB,
    // conector 16 pines (ficha pública del fabricante, 20/12/2026).
    match: p => /GV-N5070AERO/i.test(p.reference ?? '') ||
      (/gigabyte/i.test(p.brand ?? '') && /\baero\b/i.test(p.model ?? '') &&
       /5070/.test(p.model ?? '')),
    documentedDims: { lengthMm: 324, heightMm: 130, thicknessMm: 56 },
    documentedSource: 'https://www.gigabyte.com/Graphics-Card/GV-N5070AERO-OC-12GD/sp',
    dimensionCorrection: 'propuesta trazable a Roberto: catálogo 295x120x50 -> oficial 324x130x56; no aplicada sin su ok (cambia compatibilidad en cajas compactas)',
    fans: 3, colorName: 'white', rgbAccent: true,
    palette: { shroud: 0xdfe5ea, shroudRough: .34, shroudMetal: .38,
      backplate: 0xc9d2da, backplateRough: .3, backplateMetal: .62,
      blade: 0xb9c4cd, accent: 0x9fb4c4 },
    note: 'identidad AERO blanca/plata paramétrica (ilustrativa, no réplica)',
  },
  {
    id: 'gpu-white-generic',
    match: p => p.colorName === 'white',
    palette: { shroud: 0xd8dee4, shroudRough: .42, shroudMetal: .22,
      backplate: 0xbcc6cf, backplateRough: .4, backplateMetal: .45,
      blade: 0xaeb9c2, accent: 0x8fa3b3 },
    note: 'identidad blanca genérica paramétrica (ilustrativa)',
  },
  {
    id: 'gpu-black-generic',
    match: () => true,
    palette: { shroud: 0x232a31, shroudRough: .5, shroudMetal: .35,
      backplate: 0x22282f, backplateRough: .6, backplateMetal: .3,
      blade: 0x5d6f7d, accent: 0x39434d },
    note: 'identidad oscura genérica paramétrica (ilustrativa)',
  },
];
export function visualIdentityFor(part) {
  const profile = PROFILES.find(p => p.match(part)) ?? PROFILES.at(-1);
  const { match, ...identity } = profile;
  return identity;
}
export const VISUAL_IDENTITY_IDS = PROFILES.map(p => p.id);
