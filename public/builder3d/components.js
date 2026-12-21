// Generadores procedurales parametrizados del visor 3D (Fases 1-3).
// Cada pieza se construye desde los parámetros del adaptador (adapter.js):
// dimensiones documentadas en mm (escala 1 unidad = 1 m), formato estándar
// o geometría genérica etiquetada. Sin modelos de fabricantes.
// Ejes: x ancho (cristal en -x), y alto, z fondo (frontal +z, trasera -z).
import * as THREE from './vendor-three.module.min.js';
import { fanPlacements, cablePlan, cableGrommets, shroudPanels, shroudSlots, boardHeaders, gpuPowerPorts, hosePortsFor, rearIoSlotLayout, labTerminalSeats } from './adapter.js';

const mm = value => value / 1000;

/* Texturas procedurales compartidas (caché cerrada; disposeShared al cerrar). */
const sharedTextures = new Map();
function canvasTexture(key, w, h, draw) {
  if (sharedTextures.has(key)) return sharedTextures.get(key);
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 16; // NS028 rasante nitido (el renderer capa al maximo del equipo)
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.userData.shared = true;
  const repeats = { pcb: [2, 2], brushed: [3, 3], carbon: [9, 9], braid: [10, 2],
    hoseBraid: [30, 3] }; // ciclo148: tesela a escala de manguera, no de cable
  if (key.startsWith('label:') || key === 'wordmark') { tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping; }
  if (repeats[key]) tex.repeat.set(...repeats[key]);
  if (sharedTextures.size < 48) sharedTextures.set(key, tex);
  else tex.userData.shared = false;
  return tex;
}
const pcbTexture = () => canvasTexture('pcb', 256, 256, (x, w, h) => {
  // PCB negro mate neutro: pistas y vías discretas, sin tinte teal.
  x.fillStyle = '#0a0d10'; x.fillRect(0, 0, w, h);
  x.strokeStyle = 'rgba(122,136,150,.28)'; x.lineWidth = 1.3;
  for (let i = 0; i < 52; i++) {
    const y = (i * 37) % h; x.beginPath(); x.moveTo(0, y);
    x.lineTo(w * .35 + (i % 5) * 18, y); x.lineTo(w * .55 + (i % 5) * 18, y + 22); x.lineTo(w, y + 22); x.stroke();
  }
  x.fillStyle = 'rgba(176,188,198,.34)';
  for (let i = 0; i < 90; i++) x.fillRect((i * 53) % w, (i * 91) % h, 3, 3);
  x.strokeStyle = 'rgba(205,216,224,.2)'; x.lineWidth = 2;
  for (let i = 0; i < 7; i++) x.strokeRect(14 + (i % 3) * 78, 16 + Math.floor(i / 3) * 82, 58, 62);
  x.fillStyle = 'rgba(205,216,224,.24)';
  for (let i = 0; i < 26; i++) x.fillRect(18 + (i % 6) * 40, 226 + Math.floor(i / 6) * 7, 24, 3);
});
// Funda trenzada de cable: diagonales cruzadas repetidas a lo largo del tubo.
const drawBraid = (x, w, h) => {
  x.fillStyle = '#39424b'; x.fillRect(0, 0, w, h); // NS019 ciclo7: la textura multiplica el color; fondo claro = funda legible
  x.lineWidth = 5;
  for (let i = -4; i < 9; i++) {
    x.strokeStyle = i % 2 ? 'rgba(255,255,255,.22)' : 'rgba(0,0,0,.38)';
    x.beginPath(); x.moveTo(i * 12, h); x.lineTo(i * 12 + 32, 0); x.stroke();
    x.beginPath(); x.moveTo(i * 12, 0); x.lineTo(i * 12 + 32, h); x.stroke();
  }
};
const braidTexture = () => canvasTexture('braid', 64, 64, drawBraid);
// ciclo148: la manguera reutilizaba la tesela de cable (10x2): en
// ~400 mm de tubo cada repeticion medía 40 mm y el bump .00012 no
// fragmentaba la banda especular; leia como tubo liso gris en Air.
// Tesela propia 30x3 (~13 mm por repeticion) solo para el bump.
const hoseBraidTexture = () => canvasTexture('hoseBraid', 64, 64, drawBraid);
// Malla perforada real: el alphaMap descarta (alphaTest) los agujeros y se
// ven ventiladores y luz interior. Patrón 4x4 por tesela de 16 mm:
// agujero de ~3,3 mm, alma de ~0,7 mm; sin transparencia ordenada.
const meshAlpha = () => canvasTexture('meshAlpha', 128, 128, (x, w, h) => {
  x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.fillStyle = '#000';
  for (let r = -1; r < 5; r++) for (let col = -1; col < 5; col++) {
    x.beginPath(); x.arc(16 + col * 32 + (r % 2 ? 16 : 0), 16 + r * 32, 14.7, 0, 7); x.fill();
  }
});
const brushedTexture = () => canvasTexture('brushed', 128, 128, (x, w, h) => {
  // Ciclo74: base #d9d9d9, no #8a8a8a: como roughnessMap multiplica
  // la rugosidad declarada y a .54 todo el metal procedural
  // (silver/brushedDark/aletas) salía abrillantado con hotspots.
  x.fillStyle = '#d9d9d9'; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 420; i++) {
    x.strokeStyle = `rgba(${i % 2 ? 255 : 0},${i % 2 ? 255 : 0},${i % 2 ? 255 : 0},.07)`;
    const y = (i * 37) % h; x.beginPath(); x.moveTo(0, y); x.lineTo(w, y + ((i * 13) % 5) - 2); x.stroke();
  }
});
const carbonTexture = () => canvasTexture('carbon', 96, 96, (x, w, h) => {
  x.fillStyle = '#14181d'; x.fillRect(0, 0, w, h);
  for (let r = 0; r < 6; r++) for (let col = 0; col < 6; col++) {
    x.fillStyle = (r + col) % 2 ? '#181e25' : '#10141a';
    x.fillRect(col * 16, r * 16, 16, 16);
    x.fillStyle = 'rgba(215,227,238,.045)'; x.fillRect(col * 16, r * 16, 16, 2);
  }
});
// Etiqueta genérica segura (sin marcas): texto técnico corto sobre placa.
function labelTexture(text, sub = '') {
  return canvasTexture('label:' + text + '|' + sub, 512, sub ? 160 : 96, (x, w, h) => {
    x.clearRect(0, 0, w, h);
    x.fillStyle = 'rgba(10,14,18,.72)'; x.fillRect(0, 0, w, h);
    x.fillStyle = 'rgba(215,227,238,.28)'; x.fillRect(0, 0, w, 5);
    x.textBaseline = 'middle';
    x.font = '700 54px Inter, system-ui, sans-serif'; x.fillStyle = '#d7e0e8';
    x.fillText(text, 22, sub ? h * .36 : h / 2);
    if (sub) { x.font = '500 34px Inter, system-ui, sans-serif'; x.fillStyle = '#93a3b1'; x.fillText(sub, 22, h * .74); }
  });
}
const wordmarkTexture = () => {
  if (sharedTextures.has('wordmark')) return sharedTextures.get('wordmark');
  // Logo real PIEZACLAVE (arte original), sin reinterpretar.
  const c = document.createElement('canvas'); c.width = 990; c.height = 230;
  const x = c.getContext('2d'); x.fillStyle = '#06111d'; x.fillRect(0, 0, 990, 230);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping; tex.userData.shared = true;
  const img = new Image();
  img.onload = () => { x.drawImage(img, 0, 0, 990, 230); tex.needsUpdate = true; };
  img.src = '/logo-wordmark.svg?v=real2';
  sharedTextures.set('wordmark', tex);
  return tex;
};

/* Geometrías compartidas solo para formas repetidas (ventiladores). Las
 * cajas parametrizadas crean su geometría y se liberan al sustituir. */
const geoCache = new Map();
function sharedGeo(key, make) {
  if (!geoCache.has(key) && geoCache.size >= 96) return make();
  if (!geoCache.has(key)) { const g = make(); g.userData.shared = true; geoCache.set(key, g); }
  return geoCache.get(key);
}
export function disposeShared() {
  for (const tex of sharedTextures.values()) tex.dispose();
  sharedTextures.clear();
  for (const geo of geoCache.values()) geo.dispose();
  geoCache.clear();
}

// Caché de materiales por construcción de pieza: se reinicia en
// makePart/makeCables para que el resaltado siga siendo por pieza.
let materialCache = new Map();
const mat = (color, roughness = .55, metalness = .3, extra = {}) => {
  const key = [color, roughness, metalness, extra.emissive ?? '', extra.emissiveIntensity ?? '',
    extra.map?.uuid ?? '', extra.roughnessMap?.uuid ?? '', extra.bumpMap?.uuid ?? '',
    extra.bumpScale ?? '', extra.envMapIntensity ?? ''].join('|');
  if (!materialCache.has(key))
    materialCache.set(key, new THREE.MeshStandardMaterial(
      { color, roughness, metalness, envMapIntensity: .45, ...extra }));
  return materialCache.get(key);
};
const shellColor = params => params?.colorName === 'white' ? 0xc7d0d8 /* ciclo29: blanco procedural sin quemar */ : params?.colorName === 'black' ? 0x1d232a : params?.colorName === 'grey' ? 0x6f7983 : 0x343e47; // NS019: negro legible, no losa
const M = {
  // PBR coherente: acero pintado/plástico mate, metal cepillado, PCB mate.
  black: () => mat(0x171b20, .52, .05), // NS023 plastico satinado, no metalico
  dark: () => mat(0x232a31, .58, .05), // NS023
  shell: params => mat(shellColor(params), .62, .1, { envMapIntensity: .34 }),
  silver: () => mat(0x9fb0bc, .3, .92, { roughnessMap: brushedTexture(), envMapIntensity: 1.15 }), // NS030 diag10 metal legible
  brushedDark: () => mat(0x2e363f, .52, .6, { roughnessMap: brushedTexture(), envMapIntensity: .52 }),
  cyan: () => mat(0x33424c, .62, .1, { envMapIntensity: .22 }), // ciclo34: acento pizarra, no cian con RGB off
  orange: () => mat(0xa85218, .56, .14, { envMapIntensity: .34 }),
  // Difusores LED apagados/suaves por defecto; el modo RGB los recolorea.
  glowCyan: () => {
    if (!materialCache.has('glowCyan')) {
      const m = new THREE.MeshBasicMaterial({ color: 0x2a5a6b }); // NS032 night difusor LED suave premium por defecto
      m.userData.rgb = true; materialCache.set('glowCyan', m);
    }
    return materialCache.get('glowCyan');
  },
  glowOrange: () => {
    if (!materialCache.has('glowOrange')) {
      const m = new THREE.MeshBasicMaterial({ color: 0x7a4a26 }); // LED tenue, no halo
      m.userData.led = true; m.userData.ledOnColor = 0x7a4a26;
      materialCache.set('glowOrange', m);
    }
    return materialCache.get('glowOrange');
  },
  pcb: () => mat(0xd8dde1, .78, .04, { map: pcbTexture(), envMapIntensity: .26 }),
  carbon: () => mat(0xa7b0ba, .62, .12, { map: carbonTexture(), bumpMap: carbonTexture(), bumpScale: .00008, envMapIntensity: .34 }),
  copper: () => mat(0xa96a3a, .32, .92, { envMapIntensity: 1 }), // NS030 diag10
  nickel: () => mat(0x59636d, .58, .62, { envMapIntensity: .3 }), // ciclo66: níquel mate, heatpipes Nano sin pajitas claras
  gold: () => mat(0xb89448, .35, .9, { envMapIntensity: .8 }), // NS023
  plastic: () => mat(0x1c2127, .72, .05),
  whitePlastic: () => mat(0x8d979f, .58, .05, { envMapIntensity: .35 }), // NS023 blanco pintado // ciclo86: blanco procedural sin losa lavada (fuente SFX Nano)
  // Acento de marca (azul del logo) en detalles de piezas.
  accent: params => params?.colorName === 'white' ? mat(0x546672, .6, .2, { envMapIntensity: .26 }) // ciclo34
    : params?.colorName === 'grey' ? mat(0x36454f, .62, .22, { envMapIntensity: .26 }) : mat(0x2e3f49, .62, .22, { envMapIntensity: .26 }), // ciclo34: acento desaturado
  mesh: (params, wMm = 200, hMm = 200) => {
    const alpha = meshAlpha().clone();
    alpha.userData = { shared: false };
    // NS019c15 moiré: tesela de ~40 mm (paso 10 mm) y
    // alphaToCoverage con MSAA: borde alpha-test sin vibración
    // a distancia y aspas/halo visibles tras la rejilla.
    alpha.repeat.set(Math.max(1, wMm / 68), Math.max(1, hMm / 68)); // NS032 night2 moire: tesela 68mm baja frecuencia espacial a rasante
    alpha.anisotropy = 16; alpha.generateMipmaps = true; alpha.minFilter = THREE.LinearMipmapLinearFilter; alpha.needsUpdate = true;
    return new THREE.MeshStandardMaterial({
      color: new THREE.Color(shellColor(params)).offsetHSL(0, -.02, -.09), alphaMap: alpha, alphaTest: .38, // NS032 night2 malla oscurecida: sin franjas blancas vibrantes
      alphaToCoverage: true, side: THREE.DoubleSide,
      roughness: .88, metalness: .08, envMapIntensity: .12, // NS032 night2 malla mate profunda
    });
  },
  // Cristal templado: reflejo sutil de estudio, sin tinte azul neón.
  glass: () => new THREE.MeshStandardMaterial({ // NS023 cristal unificado sin clearcoat
    // NS018 P6: cristal menos oscuro (opacidad .032 y tinte claro);
    // sin transmisión, que oscurece y cuesta un pase extra.
    color: 0xc8d8e2, transparent: true, opacity: .055, roughness: .03, metalness: 0, // NS031 interior legible
    envMapIntensity: 2.2, // NS031 filo de estudio
    side: THREE.FrontSide, depthWrite: false,
  }),
  cable: () => mat(0x222a33, .74, 0, { map: braidTexture(), bumpMap: braidTexture(), bumpScale: .00035, envMapIntensity: .24 }), // NS028 saten suave: el mazo se separa del interior negro sin brillar
  cableAccent: () => mat(0x35414c, .74, 0, { map: braidTexture(), bumpMap: braidTexture(), bumpScale: .0003, envMapIntensity: .24 }), // NS028
  // NS019c15: manguera de goma lisa mate, no funda mallada brillante.
  // ciclo132: el gris de la manguera Air venia de la luz interior
  // cercana sobre un tubo liso (banda especular continua), no del
  // color. Bump mallado sin map de color fragmenta esa banda como
  // una manguera trenzada real; env a 0.
  rubber: () => mat(0x242e37, .78, .02, { map: hoseBraidTexture(), bumpMap: hoseBraidTexture(), bumpScale: .0007, envMapIntensity: .26 }), // NS032 tubos legibles sin brillo plástico
  ghost: () => new THREE.MeshBasicMaterial({ color: 0x9fb4c2, transparent: true, opacity: .07, depthWrite: false }),
};

function edgeMaterial() {
  if (!materialCache.has('edge'))
    materialCache.set('edge', new THREE.LineBasicMaterial(
      { color: 0xc4ced6, transparent: true, opacity: .045 }));
  return materialCache.get('edge');
}
function box(group, sizeMm, posMm, material, name = '', edge = false) {
  const size = sizeMm.map(mm);
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
  mesh.position.set(...posMm.map(mm));
  mesh.castShadow = true; mesh.receiveShadow = true; mesh.name = name;
  group.add(mesh);
  if (edge) {
    const lines = new THREE.LineSegments(
      new THREE.EdgesGeometry(mesh.geometry),
      edgeMaterial());
    lines.raycast = () => {}; lines.name = 'edge'; mesh.add(lines);
  }
  return mesh;
}
function cyl(group, rMm, hMm, posMm, material, rot = [0, 0, 0], seg = 24) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(mm(rMm), mm(rMm), mm(hMm), seg), material);
  mesh.position.set(...posMm.map(mm)); mesh.rotation.set(...rot);
  mesh.castShadow = true; mesh.receiveShadow = true; group.add(mesh); return mesh;
}
function tube(group, pointsMm, rMm, material) {
  const curve = new THREE.CatmullRomCurve3(
    pointsMm.map(p => new THREE.Vector3(...p.map(mm))), false, 'catmullrom', .08);
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 30, mm(rMm), 8), material);
  mesh.castShadow = true; group.add(mesh); return mesh;
}
export function wordmark(group, widthMm, posMm, rotY = -Math.PI / 2) {
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(mm(widthMm), mm(widthMm * 230 / 990)),
    new THREE.MeshBasicMaterial({ map: wordmarkTexture(), transparent: true, opacity: .97, depthWrite: false }));
  mesh.position.set(...posMm.map(mm)); mesh.rotation.y = rotY; mesh.raycast = () => {}; group.add(mesh); return mesh;
}
function labelPlane(group, text, sub, widthMm, posMm, rotY = -Math.PI / 2, rotZ = 0) {
  const h = widthMm * (sub ? 160 : 96) / 512;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(mm(widthMm), mm(h)),
    new THREE.MeshBasicMaterial({ map: labelTexture(text, sub), transparent: true, opacity: .92, depthWrite: false }));
  mesh.position.set(...posMm.map(mm)); mesh.rotation.set(0, rotY, rotZ); mesh.raycast = () => {};
  group.add(mesh); return mesh;
}
// Panel de malla perforada (plano único, alphaTest: sin orden de
// transparencia, deja pasar luz/sombra al no proyectar sombra sólida).
export function meshPanel(group, params, wMm, hMm, posMm, rot = [0, 0, 0], name = '') {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(mm(wMm), mm(hMm)), M.mesh(params, wMm, hMm));
  mesh.position.set(...posMm.map(mm)); mesh.rotation.set(...rot);
  mesh.castShadow = false; mesh.receiveShadow = true; mesh.name = name;
  group.add(mesh); return mesh;
}
/* Accesorios procedurales NS018 (propios, separables, sin duplicar
 * activos PCM-022/190): botones, puertos, tornillos, anclajes,
 * soportes, filtros, panel trasero, fijaciones y racores llevan
 * nombre + userData.accessory para mostrar/ocultar e inspeccionar
 * (hover) sin fusionarse con la pieza madre. panelRole conserva el
 * rol histórico de panel para coordinar con setPanels del viewer. */
export const ACCESSORY_LABELS = Object.freeze({
  'rear-panel': 'Panel trasero', filter: 'Filtro de polvo',
  screw: 'Tornillo', bracket: 'Soporte', anchor: 'Anclaje pasacables',
  control: 'Botón de encendido', port: 'Puerto frontal',
  fixing: 'Fijación de cable', 'hose-fitting': 'Racor AIO',
  connector: 'Conector',
});
export function markAccessory(obj, kind, { name = kind, label = null, panelRole = null } = {}) {
  obj.userData.accessory = kind;
  obj.userData.accessoryLabel = label ?? ACCESSORY_LABELS[kind] ?? kind;
  if (panelRole) obj.userData.panelRole = panelRole;
  if (name) obj.name = name;
  return obj;
}
// Tornillo con ranura: cabeza cilíndrica + cruz oscura simplificada.
function screw(group, posMm, rot = [0, 0, Math.PI / 2], rMm = 3.6) {
  return markAccessory(cyl(group, rMm, 3.4, posMm, M.nickel(), rot, 14), 'screw');
}
// Pila de aletas finas orientada según eje ('z' apila en z, 'y' en y, 'x' en x).
function finStack(group, sizeMm, posMm, count, axis = 'z', material = M.silver()) {
  // InstancedMesh: una pila de aletas = 1 draw call (antes 1 por aleta).
  const size = [...sizeMm];
  const ai = {x: 0, y: 1, z: 2}[axis];
  size[ai] = Math.max(1.1, sizeMm[ai] / count * .42);
  const mesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(...size.map(mm)), material, count);
  const matrix = new THREE.Matrix4();
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0 : i / (count - 1) - .5;
    const pos = [...posMm]; pos[ai] += t * sizeMm[ai];
    matrix.makeTranslation(...pos.map(mm));
    mesh.setMatrixAt(i, matrix);
  }
  mesh.instanceMatrix.needsUpdate = true;
  mesh.castShadow = true; mesh.receiveShadow = true;
  group.add(mesh); return mesh;
}
// Heatpipe: tubo con codo (puntos de paso) en cobre o níquel.
function heatpipe(group, pointsMm, rMm = 3) { return tube(group, pointsMm, rMm, M.nickel()); }
function tag(group, params, anchorMm) {
  group.userData = {
    id: params.type, label: params.label, fidelity: params.fidelity,
    anchor: anchorMm.map(mm), params,
  };
  group.traverse(o => { o.userData.componentId = params.type; });
  return group;
}

/* Ventilador genérico: marco, anillo luminoso y aspas curvadas extruidas.
 * El rotor (name='rotor') lo anima viewer.js. */
function bladeGeo(radiusMm) {
  const r = mm(radiusMm);
  return sharedGeo(`blade${radiusMm}`, () => {
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.quadraticCurveTo(r * .55, r * .34, r * .87, r * .16);
    s.quadraticCurveTo(r * .6, -r * .22, r * .08, -r * .3);
    s.quadraticCurveTo(0, -r * .12, 0, 0);
    return new THREE.ExtrudeGeometry(s, { depth: r * .045, bevelEnabled: true,
      bevelThickness: r * .012, bevelSize: r * .01, bevelSegments: 1, curveSegments: 8 });
  });
}
export function fan(radiusMm = 55, accent = M.cyan(), glow = M.glowCyan(), detail = 'alta', opts = {}) {
  const g = new THREE.Group(); const r = mm(radiusMm);
  const framed = opts.framed !== false;
  const depth = opts.depthMm ?? 22;
  const bladeMat = mat(opts.bladeColor ?? 0x46525e, .42, .1, { envMapIntensity: .6 }); // NS032 night2 aspas legibles // NS030 sprint: aspas legibles tras rejilla, no masa negra
  // NS030 diag11: paleta propia marrón/crema ilustrativa (sin GLB
  // oficial Noctua, que sigue en laboratorio privado). Marco crema,
  // aspas/buje marrón, sin halo luminoso.
  const brownCream = opts.palette === 'brown-cream';
  const frameMat = brownCream ? mat(0xd9c9a3, .62, .04) : M.dark();
  const padMat = brownCream ? mat(0x6b4a2f, .7, .03) : M.plastic();
  const hubMat = brownCream ? mat(0x7a5636, .58, .05) : M.dark();
  if (framed) {
    // Marco cuadrado con esquinas reforzadas y almohadillas antivibración.
    const frame = opts.frameMm ?? radiusMm * 2.16, bar = Math.max(9, radiusMm * .2);
    for (const s of [-1, 1]) {
      box(g, [frame, bar, depth], [0, s * (frame / 2 - bar / 2), 0], frameMat);
      box(g, [bar, frame - bar * 2, depth], [s * (frame / 2 - bar / 2), 0, 0], frameMat);
    }
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
      cyl(g, radiusMm * .085, depth + 3, [sx * (frame / 2 - bar / 2), sy * (frame / 2 - bar / 2), 0],
        padMat, [Math.PI / 2, 0, 0], 12);
      cyl(g, radiusMm * .04, depth + 5, [sx * (frame / 2 - bar / 2), sy * (frame / 2 - bar / 2), 0],
        M.brushedDark(), [Math.PI / 2, 0, 0], 10);
    }
    // Brazos del estator traseros.
    for (let i = 0; i < 4; i++) {
      const arm = box(g, [radiusMm * .92, radiusMm * .13, 4], [radiusMm * .5, 0, -depth / 2 + 3], frameMat);
      const pivot = new THREE.Group(); pivot.rotation.z = i * Math.PI / 2 + .4;
      g.remove(arm); pivot.add(arm); g.add(pivot);
    }
  }
  // Anillo de carcasa (shroud circular) + difusor luminoso discreto.
  const ring = new THREE.Mesh(sharedGeo(`ring${radiusMm}`, () => new THREE.TorusGeometry(r, r * .085, 10, 40)), brownCream ? mat(0x8a6a4a, .6, .04) : M.black());
  ring.castShadow = true; g.add(ring);
  const inner = new THREE.Mesh(sharedGeo(`inner${radiusMm}x${depth}`,
    () => new THREE.CylinderGeometry(r * 1.02, r * 1.02, mm(depth) * .82, 40, 1, true)),
    mat(brownCream ? 0x8a6a4a : 0x141920, .7, .1, {side: THREE.DoubleSide}));
  inner.rotation.x = Math.PI / 2; g.add(inner);
  const halo = new THREE.Mesh(sharedGeo(`halo${radiusMm}`, () => new THREE.TorusGeometry(r * .99, r * .048, 6, 40)), brownCream ? mat(0x6b4a2f, .65, .03) : glow);
  halo.position.z = mm(depth) / 2 - .001; halo.raycast = () => {}; g.add(halo);
  const rotor = new THREE.Group(); rotor.name = 'rotor';
  cyl(rotor, radiusMm * .31, depth * .86, [0, 0, 0], hubMat, [Math.PI / 2, 0, 0], 28).castShadow = false;
  cyl(rotor, radiusMm * .2, depth * .92, [0, 0, 1], brownCream ? mat(0xe6d7b8, .6, .04) : accent, [Math.PI / 2, 0, 0], 24).castShadow = false;
  const cap = cyl(rotor, radiusMm * .13, depth * .96, [0, 0, 2], brownCream ? mat(0x6b4a2f, .6, .04) : glow, [Math.PI / 2, 0, 0], 20);
  cap.raycast = () => {};
  // Aro del buje y borde interior del marco: se lee como ventilador real
  // (buje, difusor y marco) también en ángulo cerrado tras el cristal.
  // Media/Baja comparten detail=baja: mismo rotor legible (9 palas)
  // que Alta; el ahorro va en resolución/LOD, no en un rotor plano.
  const blades = 9;
  const impeller = new THREE.InstancedMesh(bladeGeo(radiusMm), bladeMat, blades);
  // El extremo de cada pala queda dentro del aro y del fondo del marco.
  for (let i = 0; i < blades; i++) {
    const m = new THREE.Matrix4().makeRotationZ(i * Math.PI * 2 / blades);
    m.multiply(new THREE.Matrix4().makeRotationX(Math.min(.42, depth / radiusMm * .9)));
    impeller.setMatrixAt(i, m);
  }
  rotor.add(impeller); g.add(rotor);
  return g;
}
function placeFan(group, radiusMm, posMm, rot = [0, 0, 0], accent, glow, detail, opts) {
  const f = fan(radiusMm, accent, glow, detail, opts);
  f.position.set(...posMm.map(mm)); f.rotation.set(...rot); group.add(f); return f;
}
// Dibuja un ventilador en la posición calculada por fanPlacements
// (adapter.js): la misma que comprueba el test de no-intersección, para
// que lo dibujado y lo comprobado no puedan divergir.
export function placePlacement(group, placement, accent, glow, detail, opts = {}) {
  const rot = opts.rot ?? (placement.axis === 'y' ? [Math.PI / 2, 0, 0]
    : placement.axis === 'x' ? [0, Math.PI / 2, 0] : [0, 0, 0]);
  const f = placeFan(group, placement.radiusMm, placement.centerMm, rot, accent, glow, detail,
    { framed: placement.framed, depthMm: placement.depthMm,
      frameMm: placement.axis === 'x' ? placement.sizeMm[2] : placement.sizeMm[0], ...opts, rot: undefined });
  f.name = 'fan:' + placement.id;
  f.userData.fanBoundsMm = { minMm: placement.minMm, maxMm: placement.maxMm };
  f.userData.fanDiagnostic = { placementId: placement.id,
    owner: placement.owner, rendered: 'procedural', state: 'procedural',
    assetId: null, version: null, sha256: null, lod: null,
    requestedAssetId: null, requestedLod: detail === 'baja' ? 1 : 0,
    detail, axis: placement.axis, placementSizeMm: placement.sizeMm, depthMm: placement.depthMm };
  return f;
}
const placementsFor = (model, L, prefix) =>
  fanPlacements(model, L).filter(p => p.id.startsWith(prefix));

function makeCase(params, L, model, detail) {
  const g = new THREE.Group();
  const { widthMm: W, heightMm: H, depthMm: D } = L.shell;
  const shell = () => M.shell(params);
  const rgb = params.traits?.includes('rgb');
  // Bandeja con recortes de gestión (visibles en explosionada) y pasacables.
  // Bandeja = parte del grupo trasero: al retirar panel trasero se
  // revela la gestión de cables tras la bandeja (canal + bridas).
  markAccessory(box(g, [12, H, D], [L.trayXMm + 6, H / 2, 0], mat(0x232b33, .66, .18), '', true),
    'rear-panel', { label: 'Bandeja de la placa', panelRole: 'rear-panel' });
  markAccessory(box(g, [4, 150, 150], [L.trayXMm - 2, H - 130, L.boardRearZMmm + 96], M.dark()),
    'rear-panel', { label: 'Recorte de la bandeja', panelRole: 'rear-panel' });
  markAccessory(box(g, [4, 90, 200], [L.trayXMm - 2, 190, 30], M.dark()),
    'rear-panel', { label: 'Recorte de la bandeja', panelRole: 'rear-panel' });
  // NS032 night2: canal vertical de gestion con tapa y bridas junto al
  // borde frontal de la bandeja; interior legible, no pared plana.
  if (detail !== 'baja') {
    box(g, [3, H * .62, 34], [L.trayXMm - 3, H * .52, D * .3], M.brushedDark(), '', true);
    for (let i = 0; i < 5; i++) box(g, [2, 5, 26], [L.trayXMm - 5, H * .28 + i * H * .12, D * .3], M.black());
  }
  // Conjuntos que se desplazan juntos en la vista explosionada: cada
  // subconjunto (tapa, frontal, cristal con su marco) comparte dirección
  // para no partirse en paneles flotantes desalineados.
  const explodeWith = (dir, ...objs) => objs.forEach(o => { if (o) o.userData.explodeDir = dir; });
  // El filtro perforado queda suspendido entre raíles, sin chapa ciega detrás.
  const top = new THREE.Group();
  top.name = 'top-panel'; g.add(top);
  for (const sign of [-1, 1]) {
    box(top, [W * .14, 14, D], [sign * W * .43, H - 7, 0], shell());
    box(top, [3, 2, D * .68], [sign * (W * .36 + 2), H + 1, -D * .06], M.brushedDark());
  }
  box(top, [W * .72, 14, D * .11], [0, H - 7, -D * .445], shell());
  box(top, [W * .72, 14, D * .23], [0, H - 7, D * .385], shell());
  const topMesh = meshPanel(g, params, W * .72, D * .66, [0, H + 1, -D * .06], [-Math.PI / 2, 0, 0], 'top-mesh');
  const topStrip = box(g, [W * .78, 3, 10], [0, H + 1, D * .28], M.brushedDark(), 'top-mesh');
  markAccessory(topMesh, 'filter', { name: 'top-mesh', label: 'Filtro superior', panelRole: 'top-mesh' });
  markAccessory(topStrip, 'filter', { name: 'top-mesh', label: 'Filtro superior', panelRole: 'top-mesh' });
  explodeWith([0, .14, 0], top, topMesh, topStrip);
  box(g, [W, 18, D], [0, 9, 0], shell());
  // Frontal: marco + malla (mesh si el nombre lo declara; si no, malla
  // genérica de ventilación) con franja vertical discreta.
  const front = meshPanel(g, params, W - 26, H - 36, [0, H / 2, D / 2 - 8], [0, 0, 0], 'front-panel');
  const frontBars = [];
  for (const sx of [-1, 1]) frontBars.push(box(g, [14, H, 18], [sx * (W / 2 - 7), H / 2, D / 2 - 8], shell()));
  frontBars.push(box(g, [W, 16, 18], [0, H - 8, D / 2 - 8], shell()));
  frontBars.push(box(g, [W, 22, 18], [0, 11, D / 2 - 8], shell()));
  for (const sx of [-1, 1]) frontBars.push(box(g, [5, H - 44, 4], [sx * (W / 2 - 17), H / 2, D / 2 + 1], M.brushedDark()));
  frontBars.push(box(g, [W - 40, 5, 4], [0, H - 20, D / 2 + 1], M.brushedDark()));
  const frontAccent = box(g, [4, H * .8, 3], [-W / 2 + 22, H / 2, D / 2 + 1], rgb ? M.glowCyan() : M.brushedDark());
  frontAccent.raycast = () => {};
  explodeWith([0, 0, .16], front, frontAccent, ...frontBars);
  // Pila frontal real: panel/malla → filtro → soporte con raíles y
  // tornillos → ventilador. Cada capa se separa en la explosionada.
  const frontFans = placementsFor(model, L, 'case-front');
  const filter = box(g, [W - 34, H - 48, 1.5], [0, H / 2, D / 2 - 21],
    new THREE.MeshStandardMaterial({ color: 0x141a20, transparent: true, opacity: .42, // NS032 night2 filtro oscuro tras malla: sin velo blanco moire
      roughness: .92, metalness: 0, depthWrite: false, side: THREE.DoubleSide }), 'filter');
  filter.castShadow = false; filter.raycast = () => {};
  markAccessory(filter, 'filter', { panelRole: 'front-filter' });
  const filterFrame = [
    box(g, [W - 30, 5, 3], [0, H - 24, D / 2 - 21], M.brushedDark(), 'filter'),
    box(g, [W - 30, 5, 3], [0, 24, D / 2 - 21], M.brushedDark(), 'filter'),
  ];
  filterFrame.forEach(o => markAccessory(o, 'filter', { panelRole: 'front-filter' }));
  explodeWith([0, 0, .11], filter, ...filterFrame);
  const bracket = [];
  for (const sx of [-1, 1])
    bracket.push(markAccessory(box(g, [7, H - 64, 2.5], [sx * 52, H / 2, D / 2 - 26], M.brushedDark()),
      'bracket', { label: 'Soporte frontal', panelRole: 'front-bracket' }));
  for (const fan of frontFans) for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
    const hp = (fan.sizeMm?.[0] ?? 120) >= 140 ? 62.5 : 52.5; // NS023 pitch 125/105
    const sc = cyl(g, 3.2, 4, [fan.centerMm[0] + sx * hp, fan.centerMm[1] + sy * hp, D / 2 - 24.5],
      M.nickel(), [Math.PI / 2, 0, 0], 12);
    markAccessory(sc, 'screw', { panelRole: 'front-bracket' }); bracket.push(sc);
  }
  explodeWith([0, 0, .06], ...bracket);
  const rearFan = placementsFor(model, L, 'case-rear')[0];
  if (rearFan) {
    const rearBracket = [];
    for (const sx of [-1, 1])
      rearBracket.push(markAccessory(box(g, [6, rearFan.sizeMm[1] + 8, 2.5],
        [rearFan.centerMm[0] + sx * 52, rearFan.centerMm[1], -D / 2 + 19], M.brushedDark()),
        'bracket', { label: 'Soporte trasero', panelRole: 'rear-bracket' }));
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
      const hp = (rearFan.sizeMm?.[0] ?? 120) >= 140 ? 62.5 : 52.5; // NS023 pitch 125/105
      const sc = cyl(g, 3.2, 4, [rearFan.centerMm[0] + sx * hp,
        rearFan.centerMm[1] + sy * hp, -D / 2 + 21], M.nickel(), [Math.PI / 2, 0, 0], 12);
      markAccessory(sc, 'screw', { panelRole: 'rear-bracket' }); rearBracket.push(sc);
    }
    explodeWith([0, 0, -.06], ...rearBracket);
  }
  // Trasera por segmentos con hueco real para el ventilador trasero:
  // malla perforada sobre él, ranuras PCIe ventiladas y hueco PSU.
  const fanHole = rearFan ? { x0: rearFan.centerMm[0] - 62, x1: rearFan.centerMm[0] + 62,
      y0: rearFan.centerMm[1] - 62, y1: rearFan.centerMm[1] + 62 }
    : { x0: -58, x1: 78, y0: H - 178, y1: H - 42 };
  const boardH = model?.parts?.board?.dims.heightMm ?? 305;
  const rearLayout = rearIoSlotLayout(L, boardH); // NS019c15 E/S-PCIe
  const rearOpenings = [fanHole,
    { x0: rearLayout.slots.x - 59, x1: rearLayout.slots.x + 59,
      y0: rearLayout.slots.bottom - 8, y1: rearLayout.slots.top + 8 },
    { x0: rearLayout.io.x - 23, x1: rearLayout.io.x + 23,
      y0: rearLayout.io.bottom, y1: rearLayout.io.top }];
  const psuRear = L.psuMount === 'front-top' ? null : {
    x0: L.psuBoxMm.centerMm[0] - L.psuBoxMm.sizeMm[0] / 2 - 8,
    x1: L.psuBoxMm.centerMm[0] + L.psuBoxMm.sizeMm[0] / 2 + 8,
    y0: L.psuBoxMm.centerMm[1] - L.psuBoxMm.sizeMm[1] / 2 - 8,
    y1: L.psuBoxMm.centerMm[1] + L.psuBoxMm.sizeMm[1] / 2 + 8 };
  if (psuRear) rearOpenings.push(psuRear);
  const clampRear = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const rearYs = [...new Set([0, H, ...rearOpenings.flatMap(o =>
    [clampRear(o.y0, 0, H), clampRear(o.y1, 0, H)])])].sort((a, b) => a - b);
  for (let i = 0; i + 1 < rearYs.length; i++) {
    const y0 = rearYs[i], y1 = rearYs[i + 1], ym = (y0 + y1) / 2;
    if (y1 - y0 < 1) continue;
    let spans = [[-W / 2, W / 2]];
    for (const o of rearOpenings) {
      if (ym < o.y0 || ym > o.y1) continue;
      const ox0 = clampRear(o.x0, -W / 2, W / 2), ox1 = clampRear(o.x1, -W / 2, W / 2);
      spans = spans.flatMap(([a, b]) => [[a, Math.min(b, ox0)], [Math.max(a, ox1), b]]
        .filter(([u, v]) => v - u > 1));
    }
    for (const [a, b] of spans)
      markAccessory(box(g, [b - a, y1 - y0, 12], [(a + b) / 2, ym, -D / 2 + 6], shell(), '', true),
        'rear-panel', { panelRole: 'rear-panel' });
  }
  markAccessory(meshPanel(g, params, fanHole.x1 - fanHole.x0, fanHole.y1 - fanHole.y0,
    [(fanHole.x0 + fanHole.x1) / 2, (fanHole.y0 + fanHole.y1) / 2, -D / 2 + 6], [0, Math.PI, 0]),
    'rear-panel', { label: 'Rejilla trasera', panelRole: 'rear-mesh' });
  for (let i = 0; i < rearLayout.slots.count; i++) {
    const y = rearLayout.slots.ys[i] + 6;
    markAccessory(box(g, [104, 15, 4], [rearLayout.slots.x, y, -D / 2 + 6], M.brushedDark()), 'rear-panel', { panelRole: 'rear-mesh' });
    markAccessory(box(g, [88, 5, 5], [rearLayout.slots.x, y, -D / 2 + 6], M.black()), 'rear-panel', { panelRole: 'rear-mesh' });
  }
  if (psuRear) {
    const pw = psuRear.x1 - psuRear.x0, ph = psuRear.y1 - psuRear.y0;
    const px = (psuRear.x0 + psuRear.x1) / 2, py = (psuRear.y0 + psuRear.y1) / 2;
    markAccessory(box(g, [pw, 6, 6], [px, psuRear.y1 - 3, -D / 2 + 3], M.brushedDark()), 'rear-panel', { panelRole: 'rear-mesh' });
    markAccessory(box(g, [pw, 6, 6], [px, psuRear.y0 + 3, -D / 2 + 3], M.brushedDark()), 'rear-panel', { panelRole: 'rear-mesh' });
    markAccessory(box(g, [6, ph, 6], [psuRear.x0 + 3, py, -D / 2 + 3], M.brushedDark()), 'rear-panel', { panelRole: 'rear-mesh' });
    markAccessory(box(g, [6, ph, 6], [psuRear.x1 - 3, py, -D / 2 + 3], M.brushedDark()), 'rear-panel', { panelRole: 'rear-mesh' });
  }
  // Detalle trasero procedural legible: escudo E/S, rejilla y toma
  // de la fuente con interruptor (genéricos, sin marcas).
  {
    markAccessory(box(g, [42, rearLayout.io.h, 3],
      [rearLayout.io.x, rearLayout.io.y, -D / 2 + 2], M.silver(), '', true),
      'rear-panel', { label: 'Escudo de conexiones trasero', panelRole: 'rear-mesh' });
    for (let i = 0; i < 4; i++)
      markAccessory(box(g, [26, 12, 4], [rearLayout.io.x, rearLayout.io.rows[i], -D / 2 + 1], M.black()),
        'rear-panel', { label: 'Puerto trasero', panelRole: 'rear-mesh' });
    if (psuRear) {
      const px2 = (psuRear.x0 + psuRear.x1) / 2, py2 = (psuRear.y0 + psuRear.y1) / 2;
      markAccessory(meshPanel(g, params, (psuRear.x1 - psuRear.x0) * .62, (psuRear.y1 - psuRear.y0) * .8,
        [px2 - 22, py2, -D / 2 + 4], [0, Math.PI, 0]),
        'rear-panel', { label: 'Rejilla de la fuente', panelRole: 'rear-mesh' });
      markAccessory(box(g, [30, 24, 5], [psuRear.x1 - 26, py2 + 14, -D / 2 + 2], M.black(), '', true),
        'rear-panel', { label: 'Toma de corriente de la fuente', panelRole: 'rear-mesh' });
      markAccessory(box(g, [22, 12, 5], [psuRear.x1 - 26, py2 - 16, -D / 2 + 2], M.dark()),
        'rear-panel', { label: 'Interruptor de la fuente', panelRole: 'rear-mesh' });
    }
  }
  // Marco + cristal templado con borde serigrafiado y tornillos.
  const glassParts = [
    box(g, [7, H * .92, 11], [-W / 2 + 4, H / 2, D / 2 - 14], M.brushedDark()),
    box(g, [7, H * .92, 11], [-W / 2 + 4, H / 2, -D / 2 + 14], M.brushedDark()),
    box(g, [7, 11, D * .92], [-W / 2 + 4, H * .955, 0], M.brushedDark()),
    box(g, [7, 11, D * .92], [-W / 2 + 4, H * .045, 0], M.brushedDark()),
  ];
  // Panel de acero = malla perforada (Nano): se ve el interior y el
  // interruptor de cristal/panel lo retira igual que el cristal.
  const glass = params.enclosure?.panel === 'steel'
    ? meshPanel(g, params, D * .92, H * .9, [-W / 2 + 4, H / 2, 0], [0, Math.PI / 2, 0], 'glass')
    : box(g, [4, H * .9, D * .92], [-W / 2 + 4, H / 2, 0], M.glass(), 'glass');
  glass.castShadow = false; glass.receiveShadow = params.enclosure?.panel !== 'steel';
  glassParts.push(glass);
  for (const s of [-1, 1]) {
    glassParts.push(box(g, [5, 10, D * .92], [-W / 2 + 4, H / 2 + s * H * .445, 0], M.black(), 'glass'));
    glassParts.push(box(g, [5, H * .9, 10], [-W / 2 + 4, H / 2, s * D * .455], M.black(), 'glass'));
    for (const t of [-1, 1]) {
      const sc = cyl(g, 6, 8, [-W / 2 + 1, H / 2 + s * H * .42, t * D * .42],
        M.silver(), [0, 0, Math.PI / 2], 16);
      markAccessory(sc, 'screw', { label: 'Tornillo del cristal', panelRole: 'glass' });
      glassParts.push(sc);
    }
  }
  explodeWith([-.2, 0, 0], ...glassParts);
  // Cubrefuente ventilado con logotipo, ranura de cables y bahías si constan.
  // Marcado 'psu-shroud': al seleccionar la fuente se oculta para revelarla.
  for (const { minMm, maxMm } of shroudPanels(model, L)) {
    box(g, maxMm.map((v, k) => v - minMm[k]), maxMm.map((v, k) => (v + minMm[k]) / 2),
      M.carbon(), 'psu-shroud');
  }
  // NS019m: marco de goma en cada ranura del cubrefuente: el hueco
  // sin borde se leía como trozo ausente y los mazos parecían
  // atravesar la tapa; con pasacables se lee dónde emergen.
  if (L.hasShroud) for (const slot of shroudSlots(model, L)) {
    const { centerXMm: cx, centerZMmm: cz, sizeXMm: w, sizeZMmm: d } = slot;
    const y = L.shroudTopMm + 1;
    // ciclo145: labio de goma legible + cavidad oscura; a ras 1,2
    // los mazos parecian atravesar la tapa maciza del cubrefuente.
    box(g, [w - 3, 1.2, d - 3], [cx, y - 2.4, cz], M.black(), 'psu-shroud');
    for (const sx of [-1, 1])
      box(g, [5, 2.8, d + 5], [cx + sx * (w / 2 + 1), y + .2, cz], M.black(), 'psu-shroud');
    for (const sz of [-1, 1])
      box(g, [w + 5, 2.8, 5], [cx, y + .2, cz + sz * (d / 2 + 1)], M.black(), 'psu-shroud');
    // NS019 ciclo13: solapas de goma inclinadas hacia dentro y
    // paredes del hueco: antes una placa oscura plana a -5 mm
    // leía como pegatina, no como pasacables con profundidad.
    box(g, [w - 4, 1.5, d - 4], [cx, L.shroudTopMm - 11, cz], M.black(), 'psu-shroud');
    for (const sx of [-1, 1]) {
      const flap = box(g, [9, 1.6, d - 6], [cx + sx * (w / 2 - 4), y - 3, cz], M.black(), 'psu-shroud');
      flap.rotation.z = sx * .5;
      box(g, [2, 11, d - 2], [cx + sx * (w / 2 - 1), y - 6, cz], M.dark(), 'psu-shroud');
    }
    for (const sz of [-1, 1]) {
      const flap = box(g, [w - 6, 1.6, 9], [cx, y - 3, cz + sz * (d / 2 - 4)], M.black(), 'psu-shroud');
      flap.rotation.x = -sz * .5;
      box(g, [w - 2, 11, 2], [cx, y - 6, cz + sz * (d / 2 - 1)], M.dark(), 'psu-shroud');
    }
  }
  // NS019 ciclo13: divisor de cámara inferior en doble cámara
  // (Vista): la fuente tras la bandeja se veía como caja negra
  // suelta bajo la GPU. Cubierta de cámara con ventilación,
  // retirable al seleccionar la fuente (psu-shroud).
  if (L.psuMount === 'rear-chamber') {
    const [pcx, pcy, pcz] = L.psuBoxMm.centerMm;
    const [, psy, psz] = L.psuBoxMm.sizeMm;
    const coverX = L.trayXMm - 3;
    box(g, [4, psy + 36, psz + 44], [coverX, pcy + 6, pcz + 8], M.carbon(), 'psu-shroud');
    for (let i = 0; i < 6; i++)
      box(g, [2, 4, psz * .62], [coverX - 3, pcy - psy / 2 + 18 + i * 13, pcz + 8], M.black(), 'psu-shroud');
    box(g, [2, psy + 36, 5], [coverX - 3, pcy + 6, pcz + 8 + (psz + 44) / 2 - 3], M.brushedDark(), 'psu-shroud');
  }
  // Ventana del cubrefuente: se lee la etiqueta de la fuente documentada.
  const psuParams = model?.parts?.psu;
  if (L.hasShroud) {
    box(g, [4, 52, 120], [-W * .46 - 1, 56, -D * .22], M.black(), 'psu-shroud', true);
    if (psuParams) labelPlane(g, (psuParams.watts ?? '—') + ' W',
      psuParams.efficiency || '', 92, [-W * .46 - 4, 56, -D * .22]).name = 'psu-shroud';
    if (detail !== 'baja') for (let i = 0; i < 4; i++)
      box(g, [4, 4, D * .12], [-W * .46 - 1, 36 + i * 11, D * .02], M.black(), 'psu-shroud');
    // Wordmark exacto reducido y contenido en el lateral del cubrefuente.
    box(g, [3, 44, Math.min(150, D * .36)], [-W * .46 - 1, 56, D * .18], M.brushedDark(), 'psu-shroud');
    wordmark(g, Math.min(118, D * .3), [-W * .46 - 4, 56, D * .18]).name = 'psu-shroud';
    // NS019 ciclo21: tapa del cubrefuente con ventilación y
    // bandeja SSD trasera; antes losa vacía enorme en Max.
    if (detail !== 'baja') {
      for (let i = 0; i < 7; i++)
        box(g, [W * .34, 1.6, 5], [-W * .14, L.shroudTopMm + .8, -D * .30 + i * 15], M.black(), 'psu-shroud');
      box(g, [W * .30, 2, 104], [W * .22, L.shroudTopMm + .8, -D * .22], M.brushedDark(), 'psu-shroud');
      for (const sx of [-1, 1]) for (const sz of [-1, 1])
        cyl(g, 3, 3, [W * .22 + sx * W * .12, L.shroudTopMm + 2, -D * .22 + sz * 44], M.nickel(), [0, 0, 0], 10).name = 'psu-shroud';
      // NS032 night2: campo ventilado perforado en la tapa frontal del
      // cubrefuente (antes losa vacia dominante) + dos canales longitudinales.
      const vent = meshPanel(g, params, W * .52, D * .3, [-W * .08, L.shroudTopMm + 1.1, D * .24], [-Math.PI / 2, 0, 0], 'psu-shroud');
      vent.raycast = () => {};
      for (const sz of [-1, 1]) box(g, [W * .54, 2, 4], [-W * .08, L.shroudTopMm + 1.2, D * .24 + sz * D * .155], M.brushedDark(), 'psu-shroud');
      for (const sx of [-1, 1]) box(g, [3, 1.6, D * .72], [sx * W * .3, L.shroudTopMm + .9, D * .02], M.black(), 'psu-shroud');
      box(g, [W * .56, 1.6, 3], [-W * .08, L.shroudTopMm + .9, D * .4], M.black(), 'psu-shroud');
    }
  }
  if ((params.driveBays35 ?? 0) > 0) {
    box(g, [108, 74, 146], [-W * .1, 56, D / 2 - 110], M.brushedDark(), '', true);
  }
  for (const x of [-W * .38, W * .38]) for (const z of [-D * .38, D * .38]) {
    cyl(g, 16, 16, [x, -6, z], M.plastic(), [0, 0, 0], 18);
    cyl(g, 11, 8, [x, -15, z], M.black(), [0, 0, 0], 18);
  }
  // E/S frontal superior genérica: encendido, USB-A, USB-C, audio.
  const controls = new THREE.Group(); controls.name = 'controls';
  g.add(controls); explodeWith([0, .14, 0], controls);
  const btn = new THREE.Mesh(sharedGeo('btn', () => new THREE.TorusGeometry(.011, .0022, 6, 24)), M.glowOrange());
  btn.rotation.x = Math.PI / 2; btn.position.set(mm(-W * .32), mm(H + 2), mm(D * .4));
  btn.userData.led = true; markAccessory(btn, 'control', { label: 'LED de encendido' });
  controls.add(btn);
  markAccessory(cyl(controls, 7, 5, [-W * .32, H + 1, D * .4], M.black(), [0, 0, 0], 18), 'control');
  for (let i = 0; i < 2; i++)
    markAccessory(box(controls, [17, 6, 9], [-W * .12 + i * 34, H + 1, D * .4], M.black(), '', true),
      'port', { label: 'Puerto USB-A frontal' });
  markAccessory(box(controls, [12, 5, 7], [W * .14, H + 1, D * .4], M.black(), '', true),
    'port', { label: 'Puerto USB-C frontal' });
  markAccessory(cyl(controls, 4.5, 5, [W * .3, H + 1, D * .4], M.black(), [0, 0, 0], 14),
    'port', { label: 'Jack de audio frontal' });
  // Pasacables con goma en el canal junto al borde frontal de la
  // placa: mismas posiciones que usan las rutas de cableado.
  for (const gr of cableGrommets(model, L)) {
    const anchorParts = [];
    // Marco con hendidura real: dos labios de goma dejan pasar el mazo.
    anchorParts.push(box(g, [8, 64, 5], [gr.xMm, gr.yMm, gr.zMm - 14.5], M.black()));
    anchorParts.push(box(g, [8, 64, 5], [gr.xMm, gr.yMm, gr.zMm + 14.5], M.black()));
    anchorParts.push(box(g, [8, 6, 34], [gr.xMm, gr.yMm + 29, gr.zMm], M.black()));
    anchorParts.push(box(g, [8, 6, 34], [gr.xMm, gr.yMm - 29, gr.zMm], M.black()));
    anchorParts.push(box(g, [6, 52, 3], [gr.xMm - 2, gr.yMm, gr.zMm - 5], M.plastic()));
    anchorParts.push(box(g, [6, 52, 3], [gr.xMm - 2, gr.yMm, gr.zMm + 5], M.plastic()));
    anchorParts.forEach(o => markAccessory(o, 'anchor', { panelRole: 'grommet' }));
  }
  // Ventiladores genéricos (no documentados): frontales + trasero, en las
  // posiciones con holgura de fanPlacements (sin tocar tapa, cubrefuente,
  // gráfica ni bloque E/S; el AIO frontal sustituye a los frontales).
  const bladeTone = model.fanStyle === 'ventiladores-noctua' ? 0x8a6a4a : params.colorName === 'white' ? 0xc7cfd6 : 0x9fb0bd; // NS030 marrón propio ilustrativo
  for (const placement of placementsFor(model, L, 'case-'))
    placePlacement(g, placement, M.accent(params), M.glowCyan(), detail,
      { bladeColor: bladeTone,
        palette: model.fanStyle === 'ventiladores-noctua' ? 'brown-cream' : undefined,
        rot: placement.id === 'case-rear' ? [0, 0, Math.PI] : undefined });
  return tag(g, params, [-W / 2, H + 10, D * .32]);
}

function makeBoard(params, L, model, detail) {
  const g = new THREE.Group();
  const h = params.dims.heightMm ?? 305, w = params.dims.widthMm ?? 244;
  const x = L.boardFaceXMm, y0 = L.boardBottomMm, z0 = L.boardRearZMmm;
  const itx = params.form === 'Mini-ITX';
  box(g, [7, h, w], [x + 3.5, y0 + h / 2, z0 + w / 2], M.pcb(), '', true);
  // Isla de audio, puntos de soldadura y pistas de la zona PCIe.
  if (!itx && detail !== 'baja') {
    for (let j = 0; j < 5; j++) {
      const z = z0 + 26 + j * 12;
      cyl(g, 4.5, 12, [x - 6, y0 + 17, z], M.brushedDark(), [0, 0, Math.PI / 2], 12);
      cyl(g, 3.8, 1.2, [x - 12, y0 + 17, z], M.nickel(), [0, 0, Math.PI / 2], 12);
    }
    for (let j = 0; j < 9; j++) {
      const y = y0 + 34 + j * 2.4;
      box(g, [.4, .65, 66], [x - .3, y, z0 + 55], M.brushedDark());
      box(g, [.6, 1.6, 1.6], [x - .4, y, z0 + 89], M.gold());
    }
  }
  // Socket con marco de retención y palanca (la CPU va encima).
  const cpuY = L.cpu.yMm, cpuZ = L.cpu.zMm;
  box(g, [8, 76, 76], [x - 4, cpuY, cpuZ], M.plastic(), '', true);
  box(g, [4, 60, 60], [x - 9, cpuY, cpuZ], M.brushedDark());
  for (const s of [-1, 1]) box(g, [5, 84, 7], [x - 8, cpuY, cpuZ + s * 40], M.nickel());
  box(g, [4, 7, 84], [x - 8, cpuY + 40, cpuZ], M.nickel());
  cyl(g, 2.6, 74, [x - 11, cpuY - 8, cpuZ + 46], M.nickel(), [0, 0, 0], 10);
  // VRM: disipadores aleteados en L alrededor del socket + condensadores.
  finStack(g, [22, 96, 20], [x - 12, cpuY + 6, z0 + 26], detail === 'baja' ? 5 : 11, 'y', M.brushedDark());
  finStack(g, [20, 18, 76], [x - 11, y0 + h - 20, cpuZ + 23], detail === 'baja' ? 5 : 11, 'z', M.brushedDark());
  box(g, [24, 100, 6], [x - 13, cpuY + 6, z0 + 26], M.accent(params));
  if (detail !== 'baja') {
    for (let i = 0; i < 7; i++)
      cyl(g, 5.5, 15, [x - 8, cpuY - 44 + i * 15, z0 + 46], i % 2 ? M.brushedDark() : M.black(), [0, 0, Math.PI / 2], 14);
    for (let i = 0; i < 5; i++)
      box(g, [10, 9, 9], [x - 5, cpuY + 34, cpuZ - 52 + i * 13], M.black());
  }
  // Chipset con disipador aleteado.
  box(g, [16, 56, 56], [x - 8, y0 + 54, z0 + 48], M.brushedDark(), '', true);
  finStack(g, [6, 48, 48], [x - 18, y0 + 54, z0 + 48], detail === 'baja' ? 3 : 7, 'y', M.silver());
  box(g, [4, 10, 48], [x - 20, y0 + 54, z0 + 48], M.accent(params)).raycast = () => {};
  // Ranuras PCIe: x16 reforzada + cortas según formato.
  const pcieRows = itx ? 1 : params.form === 'mATX' ? 3 : 4;
  for (let i = 0; i < pcieRows; i++) {
    const y = L.gpuSlotYMm - i * 36;
    const len = i === 0 ? Math.min(196, w - 44) : i % 2 ? 66 : Math.min(150, w - 80);
    box(g, [13, 13, len], [x - 7, y, z0 + 18 + len / 2], i === 0 ? M.brushedDark() : M.plastic(), '', i === 0);
    if (detail !== 'baja') for (let j = 0; j < 8; j++)
      box(g, [3, 8, 3], [x - 14, y, z0 + 30 + j * (len - 24) / 7], M.gold());
    box(g, [10, 16, 14], [x - 6, y, z0 + 22 + len], M.plastic()); // clip
  }
  // DIMM con pestillos.
  const slots = params.dimmSlots ?? 4;
  for (let i = 0; i < slots; i++) {
    const z = L.ramSlotsZMmm + i * 17;
    box(g, [11, 142, 9], [x - 6, cpuY - 6, z], M.plastic());
    box(g, [4, 128, 4], [x - 12, cpuY - 6, z], M.black());
    for (const s of [-1, 1]) box(g, [14, 16, 11], [x - 7, cpuY - 6 + s * 76, z], M.dark());
  }
  // Disipadores M.2 según ranuras NVMe documentadas (máx. 3 visibles).
  const m2 = Math.min(3, params.nvmeSlots ?? 1);
  for (let i = 0; i < m2; i++) {
    const y = L.gpuSlotYMm - 52 - i * 30;
    if (y < y0 + 24) break;
    box(g, [13, 20, 96], [x - 8, y, z0 + w - 72], M.brushedDark(), '', true);
    finStack(g, [5, 16, 88], [x - 16, y, z0 + w - 72], detail === 'baja' ? 3 : 6, 'y', M.silver());
    screw(g, [x - 15, y, z0 + w - 28]);
  }
  // E/S trasera: bloque con USB, Ethernet, audio y antenas Wi-Fi si consta.
  // NS029 ciclo 04:40 (P0 Core): el bloque iba centrado en z0+10 con
  // fondo 42, así que su cara trasera quedaba en z0-11, 5 mm FUERA
  // del panel trasero (Core: z0=-208, panel -214) y tapaba el
  // escudo E/S del overlay leyéndose como pila de aletas saliendo
  // por la trasera. Ahora la cara trasera queda en z0-4 (a ras por
  // dentro del panel) y puertos/antenas asientan en esa cara con
  // eje z (salida trasera), no eje x.
  box(g, [30, Math.min(164, h - 56), 42], [x - 10, y0 + h - 84, z0 + 17], M.silver(), '', true);
  for (let i = 0; i < 3; i++) {
    box(g, [8, 30, 24], [x - 27, y0 + h - 140 + i * 46, z0 + 13], M.black(), '', true);
    box(g, [4, 22, 16], [x - 31, y0 + h - 140 + i * 46, z0 + 13], M.cyan());
  }
  box(g, [8, 34, 30], [x - 27, y0 + h - 34, z0 + 13], M.black(), '', true); // Ethernet
  for (let i = 0; i < 3; i++)
    cyl(g, 5, 7, [x - 28, y0 + 34 + i * 17, z0 + 2], [M.black(), M.orange(), M.cyan()][i], [Math.PI / 2, 0, 0], 14);
  if (params.hasWifi) for (const dy of [-16, 16]) {
    cyl(g, 6, 10, [x - 30, y0 + h - 84 + dy, z0 + 1], M.gold(), [Math.PI / 2, 0, 0], 14);
    cyl(g, 3.4, 6, [x - 30, y0 + h - 84 + dy, z0 - 3], M.black(), [Math.PI / 2, 0, 0], 10);
  }
  // Alimentación y cabeceras: ATX 24, EPS, SATA según puertos, fan, frontal.
  box(g, [17, 54, 15], [x - 9, Math.max(y0 + h * .52, L.gpuSlotYMm + 38), z0 + w - 14], M.plastic(), '', true);
  box(g, [17, 19, 23], [x - 9, y0 + h - 22, z0 + 50], M.plastic(), '', true);
  const sata = Math.min(6, params.sataPorts ?? 4);
  for (let i = 0; i < sata; i++)
    box(g, [16, 11, 13], [x - 8, y0 + 26 + Math.floor(i / 2) * 15, z0 + w - 20 - (i % 2) * 17], M.plastic(), '', true);
  // Cabeceras CPU_FAN / SYS_FAN / frontal en las posiciones exactas
  // donde terminan los cables (boardHeaders en adapter.js).
  const headers = boardHeaders(model, L);
  for (const key of ['cpuFan', 'sysFanTop', 'sysFanBottom']) {
    const [hx, hy, hz] = headers[key];
    box(g, [12, 11, 17], [hx, hy, hz], M.plastic(), '', true);
    if (detail !== 'baja') {
      for (let i = 0; i < 4; i++) box(g, [7, 2.4, 2.4], [hx - 8, hy, hz - 6 + i * 4], M.gold());
    }
  }
  box(g, [12, 13, 46], [headers.frontPanel[0], headers.frontPanel[1], headers.frontPanel[2]], M.plastic(), '', true); // frontal
  if (detail !== 'baja') {
    cyl(g, 11, 4, [x - 4, y0 + 46, z0 + w - 104], M.nickel(), [0, 0, Math.PI / 2], 22); // pila
    for (const [sy, sz] of [[18, 18], [18, w - 18], [h - 18, 18], [h - 18, w - 18], [h / 2, 18], [h / 2, w - 18]])
      screw(g, [x - 3, y0 + sy, z0 + sz]);
    for (let i = 0; i < 10; i++)
      box(g, [6, 8 + (i % 3) * 3, 12], [x - 4, y0 + 96 + (i % 5) * 26, z0 + 84 + Math.floor(i / 5) * 34], M.black());
  }
  return tag(g, params, [x - 10, y0 + h + 8, z0 + 10]);
}

function makeCpu(params, L, model, detail) {
  const g = new THREE.Group(); const { xMm: x, yMm: y, zMm: z } = L.cpu;
  const intel = /^LGA/i.test(params.socket ?? '');
  // Sustrato + IHS sin marcas ni serigrafía inventada.
  box(g, [7, 54, 54], [x - 7, y, z], mat(intel ? 0x24333a : 0x22332a, .64, .08), '', true);
  box(g, [9, 44, 44], [x - 14, y, z], M.nickel(), '', true);
  box(g, [3, 36, 36], [x - 19, y, z], M.silver());
  for (const s of [-1, 1]) {
    box(g, [5, 66, 7], [x - 6, y, z + s * 33], M.brushedDark());
    box(g, [5, 7, 66], [x - 6, y + s * 33, z], M.brushedDark());
  }
  cyl(g, 3, 10, [x - 21, y + 22, z + 22], M.gold(), [0, 0, Math.PI / 2], 12);
  return tag(g, params, [x - 26, y + 36, z]);
}

function makeGpu(params, L, model, detail) {
  const g = new THREE.Group();
  const len = params.dims.lengthMm ?? 260;
  const height = params.dims.heightMm ?? 125;      // hacia el cristal (x)
  const thick = params.dims.thicknessMm ?? 50;     // grosor en ranuras (y)
  const rearZ = L.rearZMmm + 18;
  const cz = rearZ + len / 2;
  const topY = L.gpuSlotYMm;                        // backplate arriba
  const cx = L.boardFaceXMm - height / 2;
  const white = params.colorName === 'white';
  const pal = params.visualIdentity?.palette;
  const shroud = () => pal ? mat(pal.shroud, pal.shroudRough, pal.shroudMetal, { envMapIntensity: .55 })
    : white ? M.whitePlastic() : params.colorName === 'grey' ? mat(0x626c76, .56, .28, { envMapIntensity: .38 }) : M.carbon();
  // Cuerpo principal + morro delantero en ángulo y faldón inferior.
  box(g, [height - 14, thick, len * .94], [cx - 7, topY - thick / 2, rearZ + len * .47], shroud(), '', true);
  const nose = box(g, [height - 18, thick * .9, len * .12], [cx - 8, topY - thick / 2, rearZ + len * .925], shroud(), '', true);
  nose.rotation.x = -.1;
  box(g, [height * .84, 7, len * .9], [cx - 8, topY - thick + 2, cz], M.black());
  // Backplate metálico con ventana de aletas y tornillería.
  // Backplate oscuro mate: la ventana de escape se lee como aletas
  // hundidas tras un marco, no como una placa plateada en blanco.
  box(g, [height - 18, 6, len * .98], [cx - 9, topY + 3, cz],
    pal ? mat(pal.backplate, pal.backplateRough, pal.backplateMetal, { envMapIntensity: .5 }) : white ? M.whitePlastic() : mat(0x22282f, .92, .12, { envMapIntensity: .12 }), '', true); // ciclo73: backplate negro sin hotspot, sin roughnessMap (multiplicaba .62x~.54 y el backplate procedural brillaba con hotspot en Core)
  box(g, [height * .56, 3, len * .36], [cx - height * .12, topY + 6.5, rearZ + len * .78], M.black());
  if (detail !== 'baja') {
    finStack(g, [height * .48, 4, len * .3], [cx - height * .12, topY + 7, rearZ + len * .78],
      11, 'z', mat(0x4a5864, .72, .38, { envMapIntensity: .3 })); // NS030 diag10 aletas GPU
    for (const dz of [-len * .34, -len * .12, len * .1])
      box(g, [height * .68, 1.4, 3], [cx - 10, topY + 6.6, cz + dz], M.black());
    for (const dz of [-len * .44, -len * .16, len * .16, len * .44])
      for (const dx of [-height * .38, height * .3])
        screw(g, [cx + dx, topY + 7, cz + dz], [0, 0, 0], 3.2);
  }
  const chamfer = box(g, [height - 16, 9, len * .9], [cx - 8, topY - 2, cz], shroud(), '', true);
  chamfer.rotation.z = .1;
  const sculpt = box(g, [4, thick * .62, len * .34], [cx - height / 2 - 3, topY - thick * .5, rearZ + len * .72],
    white ? M.whitePlastic() : M.carbon(), '', true);
  sculpt.rotation.x = -.16;
  // Lateral visible tras el cristal: panel, franja, rejillas, etiqueta.
  box(g, [5, thick * .78, len * .92], [cx - height / 2 - 1, topY - thick / 2, cz], white ? M.whitePlastic() : M.brushedDark(), '', true);
  box(g, [4, 5, len * .62], [cx - height / 2 - 4, topY - thick * .22, cz - len * .04],
    params.traits?.includes('rgb') ? M.glowCyan() : M.brushedDark()).raycast = () => {};
  box(g, [4, 5, len * .5], [cx - height / 2 - 4, topY - thick * .82, cz + len * .08],
    M.brushedDark()).raycast = () => {};
  if (detail !== 'baja') {
    box(g, [3, thick * .43, len * .46], [cx - height / 2 - 4, topY - thick * .52, rearZ + len * .31], M.black());
    for (let i = 0; i < 25; i++) {
      const rib = box(g, [2, thick * .39, 1.6], [cx - height / 2 - 6, topY - thick * .52, rearZ + len * (.1 + i * .017)], M.brushedDark());
      rib.rotation.x = -.3;
    }
    for (const dz of [.07, .56, .9]) {
      const brace = box(g, [5, thick * .76, 8], [cx - height / 2 - 5, topY - thick * .5, rearZ + len * dz], M.brushedDark());
      brace.rotation.x = -.29;
    }
    for (const dz of [-len * .42, len * .42]) screw(g, [cx - height / 2 - 4, topY - thick * .3, cz + dz]);
    // NS030 sprint: aletas del disipador visibles en el lateral tras
    // la ventana de la carcasa (no lateral plano macizo) y canto
    // mecanizado superior; sin cambiar envolvente declarada.
    finStack(g, [3, thick * .34, len * .4], [cx - height / 2 - 5, topY - thick * .52, rearZ + len * .72],
      15, 'z', mat(0x454f59, .55, .55, { envMapIntensity: .35 }));
    // NS032 night2 AERO: franjas diagonales plata en lateral blanco y
    // borde inferior mecanizado; identidad sin tocar envolvente.
    if (pal) for (let i = 0; i < 4; i++) {
      const stripe = box(g, [2, thick * .5, 7], [cx - height / 2 - 6, topY - thick * .5, rearZ + len * (.58 + i * .09)],
        mat(pal.backplate, .34, .8, { envMapIntensity: .8 }));
      stripe.rotation.x = -.5; stripe.raycast = () => {};
    }
    box(g, [3, 3, len * .94], [cx - height / 2 - 3, topY - thick * .08, cz],
      white ? M.whitePlastic() : M.nickel()).raycast = () => {};
  }
  // Aletas y heatpipes visibles por abajo y en el extremo de escape.
  if (detail !== 'baja') {
    finStack(g, [height * .8, 13, len * .88], [cx - 5, topY - thick - 5, cz], 17, 'z', mat(0x3a434c, .52, .58, { envMapIntensity: .4 }));
    for (const dx of [-height * .26, 0, height * .26])
      heatpipe(g, [[cx + dx, topY - thick - 12, rearZ + 18],
        [cx + dx, topY - thick - 14, cz], [cx + dx, topY - thick - 10, rearZ + len - 20]], 3.2);
  }
  // Ventiladores sin marco, encastrados en la carcasa (número según
  // nombre comercial o estimación etiquetada en el adaptador).
  for (const placement of placementsFor(model, L, 'gpu-')) {
    const fanR = placement.radiusMm, z = placement.centerMm[2];
    cyl(g, fanR * 1.12, 6, [cx, topY - thick - 3, z], M.black(), [0, 0, 0], 36);
    const shroudRing = new THREE.Mesh(sharedGeo('gpuRing' + Math.round(fanR),
      () => new THREE.TorusGeometry(mm(fanR * 1.08), mm(2.6), 6, 40)),
      white ? M.whitePlastic() : M.brushedDark());
    shroudRing.rotation.x = Math.PI / 2;
    shroudRing.position.set(mm(cx), mm(topY - thick - 6), mm(z));
    shroudRing.castShadow = true; g.add(shroudRing);
    placePlacement(g, placement, M.accent(params), M.glowCyan(), detail,
      { bladeColor: pal?.blade ?? (white ? 0xc7cfd6 : 0x5d6f7d) });
  }
  // Bracket I/O trasero ventilado con puertos genéricos DP/HDMI.
  box(g, [height * .78, 104, 8], [cx - 5, topY - 44, rearZ - 5], M.brushedDark(), '', true);
  if (detail !== 'baja') for (let i = 0; i < 6; i++)
    box(g, [height * .6, 6, 4], [cx, topY - 84 + i * 13, rearZ - 10], M.black());
  for (let i = 0; i < 4; i++) {
    box(g, [30, 11, 7], [cx - height * .18, topY - 70 + i * 19, rearZ - 10], M.black(), '', true);
    box(g, [20, 4, 4], [cx - height * .18, topY - 70 + i * 19, rearZ - 13], M.brushedDark());
  }
  screw(g, [cx + height * .3, topY - 8, rearZ - 10], [Math.PI / 2, 0, 0], 4);
  // Conectores de alimentación documentados, en el borde superior.
  const conns = gpuPowerPorts(params, L);
  conns.forEach((conn) => {
    const wMm = conn.widthMm;
    const z = conn.centerMm[2];
    box(g, [26, 15, wMm], conn.centerMm, M.plastic(), '', true);
    box(g, [18, 6, 12], [conn.centerMm[0], topY + 23, z], M.dark());
    if (detail !== 'baja') for (let j = 0; j < (conn.kind === '16-pin' ? 6 : 4); j++)
      box(g, [4, 4, 4], [conn.centerMm[0] - 7 + (j % 2) * 14, topY + 21, z - wMm / 2 + 6 + Math.floor(j / 2) * 9], M.gold());
  });
  if (detail !== 'baja') {
    for (let i = 0; i < 5; i++)
      box(g, [height * .5, 4, 7], [cx, topY - thick * .3 - i * thick * .13, rearZ + len * .99], M.black());
  }
  // Soporte antisag en gráficas largas.
  if (len >= 290) {
    // ciclo143: sin cubrefuente, pie sobre el marco del banco
    // inferior si existe (Vista), no hundido en el ventilador.
    const bottomFan = placementsFor(model, L, 'fan-bottom')[0];
    const supportBaseY = L.hasShroud ? L.shroudTopMm
      : bottomFan ? bottomFan.maxMm[1] : 18;
    const supportZ = L.psuMount === 'rear-chamber'
      ? Math.min(rearZ + len - 30, L.rearZMmm + 280) : rearZ + len - 26;
    // ciclo68: poste fino grafito, alineado con el GLB (antes
    // columna negra r6 + base 34 que dominaba la escena).
    cyl(g, 3.2, Math.max(24, topY - thick - supportBaseY),
      [cx - height / 3, (topY - thick + supportBaseY) / 2, supportZ], M.brushedDark(), [0, 0, 0], 14);
    box(g, [44, 6, 10], [cx - height / 3, supportBaseY + 3, supportZ], M.brushedDark()); // zapata estrecha sobre costura
  }
  return tag(g, params, [cx - height / 2, topY + 28, cz]);
}

function makeRam(params, L, model, detail) {
  const g = new THREE.Group();
  const count = params.moduleCount ?? 2;
  const height = params.dims.heightMm ?? 40;        // hacia el cristal (x)
  const slots = 4;
  const start = count === 1 ? 1 : 0;
  const step = count === 2 ? 2 : 1;
  const rgb = params.traits?.includes('rgb');
  for (let i = 0; i < count; i++) {
    const slot = Math.min(slots - 1, start + i * step);
    const z = L.ramSlotsZMmm + slot * 17;
    const x = L.boardFaceXMm - height / 2;
    const spreader = () => params.colorName === 'white' ? mat(0xb9c1c8, .64, .22, { envMapIntensity: .34 })
      : params.colorName === 'grey' ? mat(0x4d565f, .58, .42, { envMapIntensity: .38 }) : mat(0x22282f, .58, .48, { roughnessMap: brushedTexture(), envMapIntensity: .38 });
    // PCB + disipador con ranuras y franja diagonal.
    box(g, [height * .92, 133, 3], [x + 2, L.cpu.yMm - 6, z], M.pcb());
    box(g, [height - 5, 125, 7], [x - 1, L.cpu.yMm - 6, z], spreader(), '', true);
    for (let j = 0; j < 6; j++) {
      const groove = box(g, [2, 14, 7.6], [x - height / 2 + 2, L.cpu.yMm - 54 + j * 21, z], M.dark());
      groove.rotation.z = .18;
    }
    box(g, [3, 118, 4], [x - height / 2 - 1, L.cpu.yMm - 6, z], rgb ? M.glowCyan() : M.brushedDark());
    if (detail !== 'baja') for (let j = 0; j < 17; j++)
      box(g, [4, 4, 3.2], [x + height / 2 - 2, L.cpu.yMm - 61 + j * 7, z], M.gold());
    if (detail !== 'baja') for (let j = 0; j < 5; j++)
      box(g, [height * .72, 1.6, 7.6], [x, L.cpu.yMm - 48 + j * 24, z], M.dark());
    // Difusor superior: luminoso solo si el nombre declara RGB.
    box(g, [height * .92, 9, 8], [x, L.cpu.yMm + 63, z], rgb ? M.glowCyan() : M.brushedDark()).raycast = () => {};
    if (rgb && detail !== 'baja') for (let j = 0; j < 4; j++)
      box(g, [height * .94, 10, 2], [x, L.cpu.yMm + 63, z - 3 + j * 2], M.plastic()).raycast = () => {};
    // Sin etiqueta en el canto: desde el cristal el módulo se lee por
    // su disipador opaco y el difusor superior, no como cristal fantasma.
    // Contactos dorados y clips DIMM.
    box(g, [10, 120, 4], [L.boardFaceXMm - 4, L.cpu.yMm - 6, z], M.gold());
    for (const s of [-1, 1]) box(g, [13, 15, 11], [x - 3, L.cpu.yMm + s * 72, z], M.plastic());
  }
  return tag(g, params, [L.boardFaceXMm - height, L.cpu.yMm + 86, L.ramSlotsZMmm + 26]);
}

/* Racor procedural separable centrado en el puerto real: collar +
 * tuerca orientados según la tangente de salida del puerto. */
function hoseFitting(group, posMm, dirMm, label) {
  const holder = new THREE.Group();
  holder.position.set(...posMm.map(mm));
  holder.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0),
    new THREE.Vector3(...dirMm).normalize());
  group.add(holder);
  // NS030 sprint: racor articulado esbelto en tres tramos (base
  // roscada, anillo moleteado, abrazadera de la funda) en vez de
  // collar+tuerca sobredimensionados; misma longitud total y puerto.
  const base = cyl(holder, 6.9, 7, [0, -8.5, 0], M.brushedDark(), [0, 0, 0], 18);
  const knurl = cyl(holder, 7.6, 5.5, [0, -2.5, 0], M.silver(), [0, 0, 0], 6); // NS032 night4 tuerca hexagonal de niquel legible (antes cilindro oscuro invisible)
  const neck = cyl(holder, 6.2, 6, [0, 3, 0], M.brushedDark(), [0, 0, 0], 18);
  const clamp = new THREE.Mesh(sharedGeo('hoseClamp',
    () => new THREE.TorusGeometry(mm(6.35), mm(1.35), 8, 24)), M.silver()); // NS032 night4 abrazadera legible
  clamp.rotation.x = Math.PI / 2; clamp.position.y = mm(6.2);
  // NS032 night2: moleteado legible con dos anillos finos en la tuerca.
  for (const gy of [-4.2, -.8]) {
    const groove = new THREE.Mesh(sharedGeo('hoseGroove', () => new THREE.TorusGeometry(mm(7.62), mm(.55), 6, 24)), M.black());
    groove.rotation.x = Math.PI / 2; groove.position.y = mm(gy); holder.add(groove);
  }
  clamp.castShadow = true; holder.add(clamp);
  markAccessory(holder, 'hose-fitting', { label });
  for (const part of [base, knurl, neck, clamp]) {
    part.userData.accessory = 'hose-fitting'; part.userData.accessoryLabel = label;
  }
  return holder;
}
function makeCooler(params, L, model, detail) {
  const g = new THREE.Group(); const { xMm: bx, yMm: cy, zMm: cz } = L.cpu;
  const rgb = params.traits?.includes('rgb');
  const white = params.colorName === 'white';
  if (params.kind === 'aio') {
    const len = params.dims.lengthMm ?? params.radiatorClass + 32;
    const width = params.dims.widthMm ?? 120;
    const thick = params.dims.thicknessMm ?? 27;
    const size = params.radiatorClass;

    // Bloque bomba: base, tapa circular/pantalla si el nombre la declara.
    box(g, [34, 76, 76], [bx - 30, cy, cz], M.plastic(), '', true);
    cyl(g, 30, 20, [bx - 54, cy, cz], white ? M.whitePlastic() : M.brushedDark(), [0, 0, Math.PI / 2], 32);
    if (params.traits?.includes('display')) {
      cyl(g, 24, 4, [bx - 65, cy, cz], mat(0x0d1b22, .32, .18, { emissive: 0x0a2a38, emissiveIntensity: .28 }), [0, 0, Math.PI / 2], 32);
    } else {
      const ring = new THREE.Mesh(sharedGeo('pumpRing', () => new THREE.TorusGeometry(.021, .0028, 8, 36)),
        rgb ? M.glowCyan() : M.brushedDark());
      ring.rotation.y = Math.PI / 2; ring.position.set(mm(bx - 65), mm(cy), mm(cz));
      ring.raycast = () => {}; g.add(ring);
      cyl(g, 13, 4, [bx - 65, cy, cz], M.black(), [0, 0, Math.PI / 2], 24);
    }
    if (detail !== 'baja') {
      // NS030 sprint: tapa bomba con ventilador VRM de 60 mm (rasgo
      // oficial Liquid Freezer III, arctic.de) insinuado tras rejilla
      // radial, nervios laterales y conector electrico superior
      // (PWM+A-RGB salen de la bomba; cables de ventilador integrados
      // en la funda de las mangueras segun fabricante).
      for (let i = 0; i < 9; i++) {
        const blade = box(g, [2, 9, 20], [bx - 66, cy, cz], M.dark());
        blade.rotation.x = i * Math.PI * 2 / 9;
        blade.position.y = mm(cy + Math.sin(i * Math.PI * 2 / 9) * 15);
        blade.position.z = mm(cz + Math.cos(i * Math.PI * 2 / 9) * 15);
        blade.raycast = () => {};
      }
      for (const s of [-1, 1]) for (let i = 0; i < 4; i++)
        box(g, [26, 3, 3], [bx - 32, cy + s * 39, cz - 24 + i * 16], M.brushedDark());
      box(g, [16, 8, 22], [bx - 34, cy + 42, cz - 18], M.plastic(), '', true);
      box(g, [10, 5, 14], [bx - 34, cy + 47, cz - 18], M.dark());
    }
    const placements0 = placementsFor(model, L, 'aio-');
    // Racores solo si hay radiador: sin banco no cuelgan racores de
    // una bomba fantasma (Core/Line AIO240, captura NS019m).
    // NS030 diag7: en frontal la manguera sale en diagonal hacia el
    // cristal (adapter hoseCurvePoints); el racor articulado apunta
    // con esa tangente, no recto en +Z desalineado de la funda.
    const pumpPorts = hosePortsFor(model, L);
    if (placements0.length) for (const port of pumpPorts?.pump ?? [])
      hoseFitting(g, port, [0, 0, 1], 'Racor de la bomba'); // NS033: eje real del racor +Z, misma tangente que la salida del tubo
    let radCenter;
    const radiator = (center, horizontal) => {
      // Núcleo aleteado + tanques laterales + tornillos de ventilador.
      const finMat = mat(0x2c353f, .68, .42, { roughnessMap: brushedTexture(), envMapIntensity: .24 }); // ciclo143 aletas radiador oscuras mate
      if (horizontal) {
        // NS019 ciclo97: núcleo fino arriba y aletas visibles bajo
        // él; antes la caja maciza tapaba el finStack y el radiador
        // superior leía como viga ciega sobre la RAM.
        box(g, [width * .94, thick * .42, len], [center[0], center[1] + thick * .29, center[2]], M.dark(), '', true);
        finStack(g, [width * .9, thick * .9, len * .92], [center[0], center[1] - thick * .2, center[2]], // ciclo143 cara inferior aleteada, no viga ciega
          detail === 'baja' ? 12 : 26, 'z', finMat);
        for (const s of [-1, 1]) {
          box(g, [width * .96, thick + 6, 20], [center[0], center[1], center[2] + s * (len / 2 - 10)], M.black(), '', true);
          box(g, [width * .92, 5, 10], [center[0], center[1] + thick / 2 + 3, center[2] + s * (len / 2 - 26)], M.silver()); // NS032 night2 rail radiador legible
          for (const sx of [-1, 1]) markAccessory(cyl(g, 3, 6,
            [center[0] + sx * width * .38, center[1] + thick / 2 + 3, center[2] + s * (len / 2 - 26)],
            M.nickel(), [0, 0, 0], 10), 'screw', { label: 'Tornillo de ventilador del radiador' });
        }
        // Racores del tanque trasero: mismas posiciones que hosePortsFor.
        for (const port of hosePortsFor(model, L)?.radiator ?? [])
          hoseFitting(g, port, [0, -1, 0], 'Racor del radiador');
      } else {
        box(g, [width, len, thick * .5], [center[0], center[1], center[2] + thick * .25], M.dark(), '', true); // ciclo97: aletas frontales visibles, no viga maciza
        finStack(g, [width * .9, len * .92, thick * .72], [center[0], center[1], center[2] - thick * .16],
          detail === 'baja' ? 12 : 26, 'y', finMat);
        for (const s of [-1, 1]) {
          box(g, [width, 20, thick + 6], [center[0], center[1] + s * (len / 2 - 10), center[2]], M.black(), '', true);
          box(g, [10, len * .92, 5], [center[0] + s * (width / 2 - 8), center[1], center[2] + thick / 2 + 3], M.brushedDark());
          for (const sy of [-1, 1]) markAccessory(cyl(g, 3, 6,
            [center[0] + s * (width / 2 - 8), center[1] + sy * len * .38, center[2] + thick / 2 + 3],
            M.nickel(), [Math.PI / 2, 0, 0], 10), 'screw', { label: 'Tornillo de ventilador del radiador' });
        }
        // Racores del tanque superior: mismas posiciones que hosePortsFor.
        for (const port of hosePortsFor(model, L)?.radiator ?? [])
          hoseFitting(g, port, [0, 0, -1], 'Racor del radiador');
      }
    };
    // Radiador y ventiladores en la posición con holgura calculada:
    // superior desplazado hacia el cristal (libra RAM y trasero),
    // frontal con fondo libre tras la gráfica y sobre el cubrefuente.
    const placements = placements0;
    if (!placements.length) {
      // NS019 ciclo124: sin banco no se dibuja bomba fantasma; el
      // wireframe al .05 leia como glitch y el banner ya explica
      // el conflicto con causa. Queda el IHS de la CPU a la vista,
      // sin radiador ni mangueras inventados.
      g.clear();
      return tag(g, params, [bx - 70, cy + 48, cz]);
    }
    const rad = placements[0].radiator;
    radiator(rad.centerMm, rad.horizontal);
    for (const placement of placements)
      placePlacement(g, placement, M.accent(params), M.glowCyan(), detail,
        model.fanStyle === 'ventiladores-noctua'
          ? { bladeColor: 0x8a6a4a, palette: 'brown-cream' }
          : { bladeColor: white ? 0xc7cfd6 : 0x5d6f7d });
    radCenter = rad.centerMm;
    return tag(g, params, [radCenter[0] - width / 2, radCenter[1] + 32, radCenter[2]]);
  }
  // Aire: perfil bajo down-draft si la altura documentada es <= 75 mm.
  const height = params.dims.heightMm ?? 155;
  if (params.profile === 'bajo' || height <= 75) {
    const cx = bx - height / 2 - 6;
    finStack(g, [height * .62, 96, 96], [cx + height * .14, cy, cz], detail === 'baja' ? 7 : 13, 'y', mat(0x46515b, .54, .58, { envMapIntensity: .4 }));
    box(g, [10, 104, 104], [bx - 14, cy, cz], M.copper(), '', true);
    for (const placement of placementsFor(model, L, 'cooler-low'))
      placePlacement(g, placement, M.accent(params), M.glowCyan(), detail,
        { bladeColor: white ? 0xc7cfd6 : 0x5d6f7d });
    for (const dz of [-30, 30]) heatpipe(g, [[bx - 18, cy - 34, cz + dz], [cx, cy - 42, cz + dz], [cx - 8, cy, cz + dz]], 3);
    return tag(g, params, [cx - height / 2, cy + 66, cz]);
  }
  // Torre: aletas densas, placas laterales, heatpipes con tapas, ventilador
  // con clips y tapa superior. Altura documentada hacia el cristal. Fondo
  // de aletas, posición y lado del ventilador vienen de fanPlacements:
  // libran RAM y gráfica en cualquier formato de placa (antes el marco
  // atravesaba la gráfica en mATX/Mini-ITX).
  const placement = placementsFor(model, L, 'cooler-tower')[0];
  const finDepth = placement.finDepthMm, finHeight = placement.finHeightMm;
  const towerZ = placement.towerZMmm;
  const cx = bx - height / 2 - 8;
  if (detail !== 'baja') {
    // Bordes de las láminas visibles desde el lateral de la torre.
    for (let j = 0; j < 26; j++) {
      const y = cy - finHeight * .46 + j * finHeight * .036;
      box(g, [3, 1.4, finDepth - 5], [cx - height * .405, y, towerZ], M.brushedDark());
    }
    for (const s of [-1, 1])
      box(g, [5, finHeight, 4], [cx - height * .42, cy, towerZ + s * (finDepth / 2 - 4)], M.dark());
  }
  const fins = detail === 'baja' ? 9 : 19;
  finStack(g, [height * .8, finHeight, finDepth], [cx, cy, towerZ], fins, 'z',
    white ? mat(0xaeb7bf, .56, .44, { envMapIntensity: .4 }) : mat(0x59636d, .54, .58, { roughnessMap: brushedTexture(), envMapIntensity: .42 }));
  for (const s of [-1, 1]) box(g, [height * .84, finHeight, 4], [cx, cy, towerZ + s * (finDepth / 2 + 2)],
    white ? M.whitePlastic() : M.dark(), '', true);
  box(g, [height * .86, 13, finDepth + 8], [cx, cy + finHeight / 2 + 7, towerZ],
    white ? M.whitePlastic() : M.brushedDark(), '', true);
  box(g, [height * .6, 4, 20], [cx, cy + finHeight / 2 + 15, towerZ],
    rgb ? M.glowCyan() : M.brushedDark()).raycast = () => {};
  placePlacement(g, placement, M.accent(params), M.glowCyan(), detail,
    { bladeColor: white ? 0xc7cfd6 : 0x5d6f7d });
  for (const dy of [-finHeight * .32, finHeight * .32])
    cyl(g, 2.2, finDepth + 30, [cx - height * .3, cy + dy, towerZ + 8], M.nickel(), [Math.PI / 2, 0, 0], 8);
  for (const dz of [-32, -11, 11, 32]) {
    const pipeZ = towerZ + dz * finDepth / 94;
    heatpipe(g, [[bx - 20, cy - finHeight / 2 - 2, cz + dz], [bx - 34, cy - 10, cz + dz],
      [cx + height * .18, cy + finHeight / 2 - 6, pipeZ]], 3.4);
    cyl(g, 3.4, 6, [cx + height * .18, cy + finHeight / 2 + 10, pipeZ], M.nickel(), [0, 0, 0], 12);
  }
  box(g, [34, 13, 56], [bx - 18, cy - finHeight / 2 - 5, cz], M.copper(), '', true);
  box(g, [16, 70, 70], [bx - 10, cy, cz], M.plastic());
  return tag(g, params, [cx - height / 2, cy + finHeight / 2 + 28, cz]);
}

function makePsu(params, L, model, detail) {
  const g = new THREE.Group();
  const [cx, cy, cz] = L.psuBoxMm.centerMm;
  const [width, height, len] = L.psuBoxMm.sizeMm;
  const white = params.colorName === 'white';
  box(g, [width, height, len], [cx, cy, cz], white ? M.whitePlastic() : M.dark(), '', true);
  for (const placement of placementsFor(model, L, 'psu'))
    placePlacement(g, placement, M.brushedDark(), M.glowCyan(), detail);
  if (detail !== 'baja' && L.psuMount === 'shroud') {
    for (const rMm of [18, 30, 42, 54]) {
      if (rMm > Math.min(width, len) / 2 - 8) continue;
      const ringMesh = new THREE.Mesh(sharedGeo('grille' + rMm,
        () => new THREE.TorusGeometry(mm(rMm), .0016, 6, 40)), M.brushedDark());
      ringMesh.rotation.x = Math.PI / 2;
      ringMesh.position.set(mm(cx), mm(cy + height / 2 + 2), mm(cz));
      ringMesh.raycast = () => {}; g.add(ringMesh);
    }
    for (let i = 0; i < 4; i++) {
      const spoke = box(g, [Math.min(width, len) * .78, 2.5, 4],
        [cx, cy + height / 2 + 2, cz], M.brushedDark());
      spoke.rotation.y = i * Math.PI / 4; spoke.raycast = () => {};
    }
  }
  // Solo dato documentado plausible: potencia (+eficiencia si consta), pequeño.
  labelPlane(g, (params.watts ?? '—') + ' W', params.efficiency || '',
    Math.min(92, len * .62), [cx - width / 2 - 2, cy, cz]);
  for (const dz of [-len * .42, len * .42])
    screw(g, [cx - width / 2 - 2, cy + height * .34, cz + dz]);
  // Trasera real de la caja PSU: rejilla, IEC e interruptor apagado.
  if (detail !== 'baja') for (let i = 0; i < 6; i++)
    box(g, [width * .58, 4.5, 4], [cx - width * .1, cy - height * .28 + i * height * .11, cz - len / 2 - 2], M.black());
  box(g, [Math.min(36, width * .3), 28, 9], [cx + width * .3, cy, cz - len / 2 - 3], M.plastic(), '', true);
  box(g, [Math.min(22, width * .2), 17, 5], [cx + width * .3, cy, cz - len / 2 - 8], M.black());
  box(g, [20, 14, 9], [cx - width * .36, cy, cz - len / 2 - 3], M.dark(), '', true);
  box(g, [12, 7, 4], [cx - width * .36, cy, cz - len / 2 - 8], M.orange());
  if (params.modular && params.modular !== 'no modular') {
    // Misma rejilla que socket() en adapter.js según montaje.
    const socketPos = (row, i) => L.psuMount === 'front-top'
      ? [cx - 36 + i * 24, cy - height / 2 - 2, cz + (row === 0 ? 14 : -14)]
      : L.psuMount === 'rear-chamber'
        ? [cx - 24 + i * 16, cy + (row === 0 ? 32 : -32), cz + len / 2 + 2]
        : [cx - width / 2 + 28 + i * 33, cy + height * (row === 0 ? .18 : -.14), cz + len / 2 + 2];
    const rows = L.psuMount === 'rear-chamber' ? [[0, 4], [1, 4]] : [[0, 3], [1, 4]];
    for (const [row, n] of rows) for (let i = 0; i < n; i++) {
      const pos = socketPos(row, i);
      const size = L.psuMount === 'front-top' ? [21, 7, 13] : [21, 13, 7];
      box(g, size, pos, M.plastic(), '', true);
      const inner = [...pos];
      if (L.psuMount === 'front-top') inner[1] -= 3; else inner[2] += 3;
      box(g, L.psuMount === 'front-top' ? [15, 3, 8] : [15, 7, 3], inner, M.black());
    }
  } else if (L.psuMount === 'front-top') {
    cyl(g, 12, 14, [cx - width * .18, cy - height / 2 - 5, cz], M.plastic(), [0, 0, 0], 18);
  } else {
    cyl(g, 12, 14, [cx - width * .18, cy, cz + len / 2 + 5], M.plastic(), [Math.PI / 2, 0, 0], 18);
  }
  return tag(g, params, [cx - width / 2, cy + height / 2 + 18, cz - len / 2]);
}
function makeStorage(params, L, model, detail) {
  const g = new THREE.Group();
  if (params.kind === 'm2') {
    const len = params.dims.lengthMm ?? 80;
    const boardW = model.parts.board?.dims.widthMm ?? 244;
    const z = L.boardRearZMmm + boardW - 58 - len / 2;
    const y = L.gpuSlotYMm - 58;
    const heatsink = params.traits?.includes('heatsink');
    box(g, [6, 22, len], [L.boardFaceXMm - 7, y, z], M.pcb(), '', true);
    // Contactos dorados del conector M.2 y muesca.
    box(g, [7, 18, 8], [L.boardFaceXMm - 7, y, z - len / 2 + 3], M.gold());
    if (heatsink) {
      box(g, [11, 24, len * .86], [L.boardFaceXMm - 13, y, z + 3], M.brushedDark(), '', true);
      finStack(g, [5, 20, len * .8], [L.boardFaceXMm - 20, y, z + 3], 7, 'y', M.brushedDark());
      box(g, [3, 4, len * .7], [L.boardFaceXMm - 23, y, z + 3], M.brushedDark()).raycast = () => {};
    } else {
      for (let i = 0; i < 4; i++)
        box(g, [8, 15, 13], [L.boardFaceXMm - 11, y, z - len / 2 + 20 + i * (len - 34) / 3], M.plastic(), '', true);
      box(g, [8, 13, 13], [L.boardFaceXMm - 11, y, z + len / 2 - 12], M.black(), '', true); // controladora
      box(g, [3, 17, len * .58], [L.boardFaceXMm - 16, y, z + len * .08], M.brushedDark());
    }
    screw(g, [L.boardFaceXMm - 12, y, z + len / 2 + 5]);
    return tag(g, params, [L.boardFaceXMm - 24, y + 26, z]);
  }
  const is35 = params.kind === 'sata35';
  const w = params.dims.widthMm ?? 70, len = params.dims.lengthMm ?? 100, t = params.dims.thicknessMm ?? 7;
  const cz = L.frontZMmm - 96, cy = (L.hasShroud ? L.shroudTopMm + 16 : 24) + t / 2;
  box(g, [w, t + 9, len], [0, cy, cz], M.brushedDark(), '', true);
  box(g, [w * .84, 4, len * .84], [0, cy + t / 2 + 6, cz], M.brushedDark(), '', true);
  for (const dx of [-w * .38, w * .38]) for (const dz of [-len * .4, len * .4])
    screw(g, [dx, cy + t / 2 + 9, cz + dz], [0, 0, 0], 3);
  if (is35) {
    cyl(g, 27, 5, [0, cy + t / 2 + 10, cz], M.dark(), [0, 0, 0], 32);
    cyl(g, 9, 7, [0, cy + t / 2 + 11, cz], M.nickel(), [0, 0, 0], 20);
  }
  // Conectores SATA de datos y alimentación en el borde trasero.
  box(g, [30, 9, 10], [14, cy, cz - len / 2 - 4], M.plastic(), '', true);
  box(g, [16, 8, 10], [-16, cy, cz - len / 2 - 4], M.plastic(), '', true);
  return tag(g, params, [-w / 2 - 12, cy + 30, cz]);
}

/* Fusión de mallas estáticas por material: el detalle procedural crea
 * cientos de cajas/cilindros; fusionados por material bajan los draw
 * calls de ~1700 a decenas sin cambiar la geometría visible. Se excluyen
 * rotores (animados), cristal/fantasmas (transparencia), objetos con
 * explodeDir (se mueven en la explosionada) e InstancedMesh. */
const MERGE_EXCLUDE = new Set(['glass', 'ghost', 'psu-shroud', 'front-panel', 'filter',
  'bracket', 'screw', 'rear-panel', 'top-panel', 'top-mesh', 'anchor', 'control',
  'port', 'fixing', 'hose-fitting', 'connector',
  'gpu-terminal-16pin-procedural', 'gpu-terminal-procedural', 'connection-point',
  'route:hose-0', 'route:hose-1']); // NS030: tubos identificables en diagnóstico
function materialSignature(m) {
  // NS019 ciclo13 (draw calls): rugosidad/metal/env cuantizados a
  // 0,1 para fusionar mallas GLB casi idénticas; color/emisión/
  // mapas exactos, sin cambio visual perceptible.
  const q = v => Number.isFinite(v) ? Math.round(v * 10) / 10 : '';
  return [m.type, m.color?.getHexString?.() ?? '', q(m.roughness), q(m.metalness),
    m.emissive?.getHexString?.() ?? '', q(m.emissiveIntensity), m.map?.uuid ?? '',
    m.roughnessMap?.uuid ?? '', m.bumpMap?.uuid ?? '', m.bumpScale ?? '',
    m.alphaMap?.uuid ?? '', m.alphaTest, m.transparent, m.opacity, m.side,
    q(m.envMapIntensity), m.depthWrite, m.flatShading, m.vertexColors, m.blending,
    m.clearcoat ?? '', m.userData.rgb ? 'rgb' : ''].join('|');
}
// Referencias a cada material dentro del grupo: fusionar/instanciar no
// debe liberar un material que otra malla (rotor, panel, nombre) sigue
// usando, porque three lo reinicializa recompilando el programa.
function materialRefs(root) {
  const refs = new Map();
  root.traverse(o => {
    for (const material of [].concat(o.material ?? []))
      if (material) refs.set(material, (refs.get(material) ?? 0) + 1);
  });
  return refs;
}
function releaseMaterial(refs, material) {
  const left = (refs.get(material) ?? 1) - 1;
  refs.set(material, left);
  if (left <= 0) material.dispose();
}
export function mergeStatic(group) {
  group.updateMatrixWorld(true);
  const refs = materialRefs(group);
  const buckets = new Map(), lines = [], eligible = [];
  group.traverse(o => {
    let node = o, blocked = false, anchor = group, mergeName = '';
    let accessory = null, accessoryLabel = null, panelRole = null;
    let explodeDir = null;
    while (node && node !== group) {
      if (node.name === 'rotor') { blocked = true; break; }
      if (!mergeName && MERGE_EXCLUDE.has(node.name)) mergeName = node.name;
      if (!accessory && node.userData.accessory) {
        accessory = node.userData.accessory;
        accessoryLabel = node.userData.accessoryLabel ?? null;
      }
      if (!panelRole && node.userData.panelRole) panelRole = node.userData.panelRole;
      // NS019 ciclo14 (draw calls): el ancla era cada malla con
      // explodeDir propio (addBox trasero: ~100 cubetas de 1) y la
      // fusión no fusionaba nada. Ancla = padre del nodo que se
      // mueve + vector: todas las piezas con mismo desplazamiento
      // comparten cubeta y la fusionada hereda el explodeDir.
      if (node.userData.explodeDir && !explodeDir) {
        explodeDir = node.userData.explodeDir;
        anchor = node.parent ?? group;
      }
      node = node.parent;
    }
    if (blocked) return;
    o.userData.mergeAnchor = anchor;
    o.userData.mergeName = mergeName;
    o.userData.mergeAccessory = accessory;
    o.userData.mergeAccessoryLabel = accessoryLabel;
    o.userData.mergePanelRole = panelRole;
    o.userData.mergeExplodeDir = explodeDir;
    if (o.isLineSegments && o.name === 'edge') { lines.push(o); return; }
    if (!o.isMesh || o.isInstancedMesh || !o.geometry?.attributes?.position) return;
    const material = o.material;
    if (!material || Array.isArray(material) || material.transparent) return;
    eligible.push(o);
  });
  for (const mesh of eligible) {
    // Etiqueta específica solo donde aporta (controles/puertos);
    // en paneles/tornillos/fijaciones fragmentaba buckets sin
    // ganancia: hover usa la etiqueta genérica del tipo.
    const mergeLabel = ['control', 'port'].includes(mesh.userData.mergeAccessory)
      ? mesh.userData.mergeAccessoryLabel : null;
    mesh.userData.mergeAccessoryLabel = mergeLabel;
    const key = mesh.userData.mergeAnchor.uuid + '|' +
      (mesh.userData.mergeExplodeDir?.join(',') ?? '') + '|' +
      mesh.userData.mergeName + '|' +
      (mesh.userData.mergeAccessory ?? '') + '|' + (mergeLabel ?? '') + '|' +
      (mesh.userData.mergePanelRole ?? '') + '|' +
      materialSignature(mesh.material) + '|' + mesh.castShadow + '|' +
      mesh.receiveShadow + '|' + mesh.renderOrder;
    if (!buckets.has(key)) buckets.set(key, { material: mesh.material, meshes: [], anchor: mesh.userData.mergeAnchor, mergeName: mesh.userData.mergeName,
      accessory: mesh.userData.mergeAccessory, accessoryLabel: mesh.userData.mergeAccessoryLabel,
      panelRole: mesh.userData.mergePanelRole,
      explodeDir: mesh.userData.mergeExplodeDir });
    buckets.get(key).meshes.push(mesh);
  }
  const mergeGeometries = (meshes, anchor = group) => {
    const inverse = new THREE.Matrix4().copy(anchor.matrixWorld).invert();
    let vertexCount = 0, indexCount = 0;
    const prepared = meshes.map(m => {
      let geometry = m.geometry;
      if (!geometry.attributes.normal) {
        geometry = geometry.clone(); geometry.computeVertexNormals();
      }
      vertexCount += geometry.attributes.position.count;
      indexCount += geometry.index ? geometry.index.count : geometry.attributes.position.count;
      return { mesh: m, geometry };
    });
    const position = new Float32Array(vertexCount * 3);
    const normal = new Float32Array(vertexCount * 3);
    const uv = new Float32Array(vertexCount * 2);
    const index = new Uint32Array(indexCount);
    let vOff = 0, iOff = 0;
    const matrix = new THREE.Matrix4(), normalMatrix = new THREE.Matrix3(), vector = new THREE.Vector3();
    for (const { mesh: m, geometry } of prepared) {
      matrix.multiplyMatrices(inverse, m.matrixWorld);
      normalMatrix.getNormalMatrix(matrix);
      const pos = geometry.attributes.position, nor = geometry.attributes.normal, uvAttr = geometry.attributes.uv;
      for (let i = 0; i < pos.count; i++) {
        vector.fromBufferAttribute(pos, i).applyMatrix4(matrix);
        position.set([vector.x, vector.y, vector.z], (vOff + i) * 3);
        vector.fromBufferAttribute(nor, i).applyMatrix3(normalMatrix).normalize();
        normal.set([vector.x, vector.y, vector.z], (vOff + i) * 3);
        if (uvAttr) uv.set([uvAttr.getX(i), uvAttr.getY(i)], (vOff + i) * 2);
      }
      if (geometry.index) {
        const idx = geometry.index.array;
        for (let i = 0; i < idx.length; i++) index[iOff + i] = idx[i] + vOff;
        iOff += idx.length;
      } else {
        for (let i = 0; i < pos.count; i++) index[iOff + i] = vOff + i;
        iOff += pos.count;
      }
      vOff += pos.count;
      if (geometry !== m.geometry) geometry.dispose();
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
    geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geometry.setIndex(new THREE.BufferAttribute(index, 1));
    geometry.computeBoundingSphere();
    return geometry;
  };
  for (const { material, meshes, anchor, mergeName, accessory, accessoryLabel, panelRole, explodeDir } of buckets.values()) {
    if (meshes.length < 2) continue;
    // Material clonado por cubeta/pieza: el resaltado sigue siendo por
    // componente aunque dos piezas compartan firma PBR.
    const mergedMaterial = material.clone();
    mergedMaterial.userData = { ...material.userData };
    const merged = new THREE.Mesh(mergeGeometries(meshes, anchor), mergedMaterial);
    merged.castShadow = meshes[0].castShadow;
    merged.receiveShadow = meshes[0].receiveShadow;
    merged.renderOrder = meshes[0].renderOrder;
    merged.userData.componentId = group.userData.id;
    if (mergeName) merged.name = mergeName;
    if (accessory) {
      merged.userData.accessory = accessory;
      merged.userData.accessoryLabel = accessoryLabel ?? ACCESSORY_LABELS[accessory] ?? accessory;
      if (!merged.name) merged.name = accessory;
    }
    if (panelRole) merged.userData.panelRole = panelRole;
    if (explodeDir) merged.userData.explodeDir = explodeDir;
    anchor.add(merged);
    for (const mesh of meshes) {
      mesh.removeFromParent();
      if (!mesh.geometry.userData.shared) mesh.geometry.dispose();
      releaseMaterial(refs, mesh.material);
    }
  }
  if (lines.length > 1) {
    let count = 0;
    for (const line of lines) count += line.geometry.attributes.position.count;
    const position = new Float32Array(count * 3);
    const inverse = new THREE.Matrix4().copy(group.matrixWorld).invert();
    const matrix = new THREE.Matrix4(), vector = new THREE.Vector3();
    let off = 0;
    for (const line of lines) {
      matrix.multiplyMatrices(inverse, line.matrixWorld);
      const pos = line.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        vector.fromBufferAttribute(pos, i).applyMatrix4(matrix);
        position.set([vector.x, vector.y, vector.z], (off + i) * 3);
      }
      off += pos.count;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
    const mergedLines = new THREE.LineSegments(geometry, edgeMaterial());
    mergedLines.raycast = () => {}; mergedLines.name = 'edge';
    group.add(mergedLines);
    for (const line of lines) { line.removeFromParent(); line.geometry.dispose(); }
  }
  return group;
}

const FACTORIES = {
  case: makeCase, board: makeBoard, cpu: makeCpu, gpu: makeGpu,
  ram: makeRam, cooler: makeCooler, psu: makePsu, ssd: makeStorage,
};

// Instancias locales a una pieza. Los objetos que cambian de visibilidad,
// los rotores y los paneles de la explosionada conservan su propio espacio.
function batchHardware(root) {
  const groups = new Map();
  const refs = materialRefs(root);
  root.updateMatrixWorld(true);
  root.traverse(o => {
    if (!o.isMesh || o.isInstancedMesh || o.name || o.children.length || o.userData.explodeDir ||
        o.userData.accessory ||
        o.material.transparent || o.material.userData.rgb || o.geometry.userData.shared) return;
    for (let p = o.parent; p && p !== root; p = p.parent)
      if (p.name || p.userData.explodeDir || p.userData.accessory) return;
    const g = o.geometry, m = o.material, p = g.parameters;
    const cube = g.type === 'BoxGeometry';
    if (!cube && (g.type !== 'CylinderGeometry' || p.radiusTop !== p.radiusBottom || p.openEnded)) return;
    const key = [g.type, p.radialSegments, m.type, m.color.getHex(), m.metalness, m.roughness,
      m.envMapIntensity, m.map?.uuid, m.roughnessMap?.uuid, m.emissive?.getHex(), m.emissiveIntensity,
      o.castShadow, o.receiveShadow, Object.hasOwn(o, 'raycast')].join('/');
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push({ o, scale: cube ? [p.width, p.height, p.depth] : [p.radiusTop, p.height, p.radiusTop] });
  });
  for (const list of groups.values()) {
    if (list.length < 2) continue;
    const first = list[0].o, seg = first.geometry.parameters.radialSegments;
    const geo = seg ? sharedGeo('cyl' + seg, () => new THREE.CylinderGeometry(1, 1, 1, seg))
      : sharedGeo('cube', () => new THREE.BoxGeometry());
    const batch = new THREE.InstancedMesh(geo, first.material, list.length);
    batch.castShadow = first.castShadow; batch.receiveShadow = first.receiveShadow;
    if (Object.hasOwn(first, 'raycast')) batch.raycast = first.raycast;
    batch.userData.componentId = root.userData.id;
    list.forEach(({ o, scale }, i) => {
      batch.setMatrixAt(i, o.matrixWorld.clone().scale(new THREE.Vector3(...scale)));
      o.removeFromParent();
      o.geometry.dispose();
      // El material del lote sigue vivo en el InstancedMesh; los demás
      // solo se liberan si ninguna otra malla los referencia.
      if (o.material !== first.material) releaseMaterial(refs, o.material);
      else refs.set(o.material, (refs.get(o.material) ?? 1) - 1);
    });
    root.add(batch);
  }
  return root;
}

export function makePart(params, layout, model, detail = 'alta') {
  materialCache = new Map();
  return batchHardware(mergeStatic(FACTORIES[params.type](params, layout, model, detail)));
}

// Marcador fantasma para una categoría sin elegir (seleccionable, sin datos).
export function makeGhost(type, layout) {
  const g = new THREE.Group();
  const spots = {
    cpu: [[52, 52, 52], [layout.cpu.xMm - 10, layout.cpu.yMm, layout.cpu.zMm]],
    gpu: [[120, 50, 260], [layout.boardFaceXMm - 46, layout.gpuSlotYMm - 25, layout.rearZMmm + 148]],
    board: [[8, 280, 244], [layout.boardFaceXMm + 4, layout.boardBottomMm + 140, layout.boardRearZMmm + 122]],
    ram: [[40, 133, 40], [layout.boardFaceXMm - 20, layout.cpu.yMm - 6, layout.ramSlotsZMmm + 26]],
    ssd: [[8, 22, 80], [layout.boardFaceXMm - 8, layout.gpuSlotYMm - 58, layout.boardRearZMmm + 140]],
    psu: [layout.psuBoxMm.sizeMm, layout.psuBoxMm.centerMm],
    case: [[layout.shell.widthMm, layout.shell.heightMm, layout.shell.depthMm], [0, layout.shell.heightMm / 2, 0]],
    cooler: [[150, 140, 100], [layout.cpu.xMm - 82, layout.cpu.yMm, layout.cpu.zMm]],
  };
  const [size, pos] = spots[type];
  const mesh = box(g, size, pos, M.ghost(), 'ghost', true);
  mesh.castShadow = false; mesh.receiveShadow = false;
  g.userData = { id: type, label: 'Sin elegir', fidelity: 'ilustrativa', anchor: [pos[0] / 1000, (pos[1] + size[1] / 2 + 16) / 1000, pos[2] / 1000], ghost: true };
  g.traverse(o => { o.userData.componentId = type; });
  return g;
}

/* Libera geometrías/materiales propios; respeta recursos compartidos. */
export function disposeObject(root) {
  // Deduplicar: muchas mallas comparten material/geometría/textura y
  // repetir dispose() por malla disparaba eventos y trabajo inútil en
  // cada sustitución/reconstrucción (estrés de calidad/LOD).
  const seen = new Set();
  const once = resource => {
    if (!resource || seen.has(resource)) return false;
    seen.add(resource); return true;
  };
  root.traverse(o => {
    if (o.isInstancedMesh && once(o)) o.dispose();
    if (o.geometry && !o.geometry.userData.shared && once(o.geometry)) o.geometry.dispose();
    const materials = Array.isArray(o.material) ? o.material : [o.material];
    for (const material of materials) {
      if (!material || material.userData?.shared || !once(material)) continue; // ciclo140 cotas: material compartido no se dispone por rebuild
      for (const value of Object.values(material)) {
        if (value?.isTexture && !value.userData.shared && once(value)) value.dispose();
      }
      material.dispose?.();
    }
  });
}

/* Cableado apoyado/guiado (petición expresa de Gabi: que no flote).
 * Dibuja exactamente cableRoutes() de adapter.js — la misma geometría
 * que comprueba el test de no-intersección — con conector insertado y
 * alivio de tensión en ambos extremos, clips a la bandeja, bridas de
 * velcro en pasacables y peines en ATX/PCIe. Genérico (el catálogo no
 * documenta cables), pero bien colocado y sin atravesar componentes. */
export function guidedTube(pointsMm, rMm, detail, sectionMm = null, shape = null, widthAxis = null, radialSegments = null) {
  // Tensión baja: la ruta sigue los puntos de paso (pasacables/bordes) sin
  // combarse flotando entre ellos.
  // NS019 ciclo6 rendimiento: decimado de render de puntos casi
  // colineales (la ruta validada en adapter.js no cambia; solo se
  // quitan anillos de tubo en tramos rectos, donde no aportan forma).
  // Se conserva todo punto con giro >2° o a >48 mm del último guardado.
  const keptMm = [pointsMm[0]];
  for (let i = 1; i < pointsMm.length - 1; i++) {
    const p = pointsMm[i], a = keptMm.at(-1), b = pointsMm[i + 1];
    const u = p.map((v, k) => v - a[k]), v = b.map((w, k) => w - p[k]);
    const lu = Math.hypot(...u) || 1, lv = Math.hypot(...v) || 1;
    const cos = (u[0] * v[0] + u[1] * v[1] + u[2] * v[2]) / (lu * lv);
    // Giro acumulado desde el último guardado: una curva suave de
    // muchos puntos pequeños no se aplana a una recta.
    if (cos < .9986 || lu > 48) keptMm.push(p);
  }
  if (pointsMm.length > 1) keptMm.push(pointsMm.at(-1));
  const points = keptMm.map(p => new THREE.Vector3(...p.map(mm)));
  const segments = points.length - 1;
  // TubeGeometry consulta getPointAt(i / segments). La parametrización
  // por índice conserva los anillos certificados, incluso en los codos.
  class GuidedPath extends THREE.Curve {
    getPointAt(t, out = new THREE.Vector3()) {
      return out.copy(points[Math.round(t * segments)]);
    }
    getTangentAt(t, out = new THREE.Vector3()) {
      const i = Math.round(t * segments);
      return out.subVectors(points[Math.min(i + 1, segments)], points[Math.max(i - 1, 0)]).normalize();
    }
  }
  const radial = detail === 'baja' ? 5 : radialSegments ?? 8; // ciclo152: manguera 12, silueta no octogonal
  const geometry = new THREE.TubeGeometry(new GuidedPath(), segments, mm(rMm), radial);
  if (sectionMm && shape === 'plano') {
    // Sección plana real: escala radial por anillo según ancho/alto de
    // CABLE_SPECS, conservando centro y tangente de la ruta validada.
    const pos = geometry.attributes.position;
    // NS019 ciclo27: sección exacta (18x9), no recortada a 16,8x8,4.
    const wide = Math.max(.55, Math.min(1.85, sectionMm[0] / (2 * rMm)));
    const flat = Math.max(.28, Math.min(.95, sectionMm[1] / (2 * rMm)));
    const up = new THREE.Vector3(0, 1, 0);
    const preferred = widthAxis ? new THREE.Vector3(...widthAxis) : null;
    for (let ring = 0; ring <= segments; ring++) {
      const center = points[Math.min(ring, segments)];
      const tangent = new THREE.Vector3().subVectors(
        points[Math.min(ring + 1, segments)], points[Math.max(ring - 1, 0)]).normalize();
      // NS019 ciclo27: el ancho del mazo plano sigue el eje del
      // conector (z en GPU/EPS). Antes, con tangente vertical, el
      // fallback ponía el ancho en x y el 12V-2x6 leía como pilar
      // profundo en Core/Line en vez de mazo plano de frente.
      let side = preferred
        ? preferred.clone().addScaledVector(tangent, -preferred.dot(tangent))
        : new THREE.Vector3().crossVectors(up, tangent);
      if (side.lengthSq() < .01) side = new THREE.Vector3().crossVectors(up, tangent);
      if (side.lengthSq() < .01) side.set(0, 0, 1); else side.normalize();
      const normal = new THREE.Vector3().crossVectors(tangent, side).normalize();
      for (let j = 0; j <= radial; j++) {
        const idx = ring * (radial + 1) + j;
        if (idx >= pos.count) break;
        const v = new THREE.Vector3().fromBufferAttribute(pos, idx).sub(center);
        const a = v.dot(side) * wide, b = v.dot(normal) * flat;
        const out = center.clone().addScaledVector(side, a).addScaledVector(normal, b);
        pos.setXYZ(idx, out.x, out.y, out.z);
      }
    }
    pos.needsUpdate = true; geometry.computeVertexNormals();
  }
  return geometry;
}
function tubePoints(group, pointsMm, rMm, material, detail, route = null) {
  // NS019 ciclo13: 12V-2x6/EPS son mazos mallados de sección plana
  // (18x9 / 16x9), no un tubo redondo r5,4: en Line/Core el 12V se
  // leía como manguera. Se aplana solo el mazo único; las hebras
  // PCIe/ATX ya forman la sección entre ellas y quedan redondas.
  const shape = ['gpu16', 'eps'].includes(route?.spec) ? 'plano' : route?.shape;
  // NS019 ciclo29: conductores individuales en 12V-2x6 (3 hebras
  // planas) y EPS (2): antes una sola cinta de 18 mm leía como
  // pilar en Core/Line. Misma ruta validada, offsets en el eje de
  // ancho del conector; sección total conservada.
  if (['gpu16', 'eps'].includes(route?.spec) && detail !== 'baja') {
    const strands = route.spec === 'gpu16' ? [-5.4, 0, 5.4] : [-3.8, 3.8];
    let first = null;
    for (const dz of strands) {
      // NS019 ciclo93: hebra 12V/EPS fina en profundidad (8->5,6 mm,
      // r3,1->2,7): en Core el mazo leía como pilar ribeteado hacia
      // el cristal; sección plana ancha de frente, fina de perfil.
      // NS030: hebra 12V más fina (captura Gabriel: mazo GPU leía
      // como manguera gruesa); sección total sigue en CABLE_SPECS.
      const mesh = new THREE.Mesh(guidedTube(pointsMm,
        route.spec === 'gpu16' ? 2.2 : 2.7, detail,
        [route.spec === 'gpu16' ? 4.6 : 7, 5.0], 'plano', [0, 0, 1]), material);
      mesh.position.z = mm(dz);
      mesh.castShadow = false; mesh.receiveShadow = true; group.add(mesh);
      first ??= mesh;
    }
    return first;
  }
  const mesh = new THREE.Mesh(guidedTube(pointsMm, rMm, detail,
    route?.renderSectionMm ?? route?.sectionMm ?? null, shape ?? null,
    ['gpu16', 'eps'].includes(route?.spec) ? [0, 0, 1] : null,
    route?.spec === 'hose' ? 12 : null), material); // ciclo152
  mesh.castShadow = false; mesh.receiveShadow = true; group.add(mesh); return mesh;
}
// Conector insertado: carcasa, pestillo y alivio de tensión escalonado
// en la dirección de salida del cable.
function connectorMesh(group, conn, routeRadiusMm, route = null) {
  const [x, y, z] = conn.posMm, size = conn.sizeMm;
  const holder = new THREE.Group();
  holder.name = conn.name ?? '';
  group.add(holder);
  box(holder, size, conn.posMm, M.plastic(), '', true);
  const dir = new THREE.Vector3(...conn.dirMm).normalize();
  // NS032 night4: carcasa de conector legible (antes bloque negro):
  // collar en la cara de salida + nervios laterales a lo largo del
  // eje de salida, dentro de la envolvente +1,6 mm por lado.
  {
    const face0 = Math.abs(dir.x) * size[0] / 2 + Math.abs(dir.y) * size[1] / 2 + Math.abs(dir.z) * size[2] / 2;
    const collarSize = size.map((s, i) => s + (Math.abs([dir.x, dir.y, dir.z][i]) > .5 ? 3 : 3.2));
    box(holder, collarSize,
      [x + dir.x * (face0 - 1.5), y + dir.y * (face0 - 1.5), z + dir.z * (face0 - 1.5)],
      M.brushedDark(), '', true);
    const side = Math.abs(dir.x) > .5 ? 2 : 0; // eje lateral visible desde el cristal
    for (const s of [-1, 1]) {
      const ribSize = size.map((v, i) => i === side ? 2.2 : Math.max(3, v * .72));
      const ribPos = [x, y, z]; ribPos[side] += s * (size[side] / 2 + .6);
      box(holder, ribSize, ribPos, M.brushedDark());
    }
  }
  if (conn.latch) {
    const latch = conn.kind === '16-pin'
      ? box(holder, [Math.min(14, size[0] * .6), 3.5, Math.min(16, size[2] * .5)],
          [x, y + size[1] / 2 + 1.5, z], M.brushedDark())
      : box(holder, [4, Math.min(16, size[1] * .5), Math.min(14, size[2] * .55)],
          [x - size[0] / 2 - 1, y + size[1] * .18, z], M.brushedDark());
    if (conn.kind !== '16-pin') latch.rotation.z = .18;
  }
  // Alivio: tres anillos decrecientes desde la cara de salida.
  const face = Math.abs(dir.x) * size[0] / 2 + Math.abs(dir.y) * size[1] / 2 + Math.abs(dir.z) * size[2] / 2;
  for (let i = 0; i < 2; i++) {
    const r = Math.max(routeRadiusMm * (1.5 - i * .25), routeRadiusMm + .8);
    const pos = [x + dir.x * (face + 2.75 + i * 5.5), y + dir.y * (face + 2.75 + i * 5.5), z + dir.z * (face + 2.75 + i * 5.5)];
    const ring = cyl(holder, r, 5.5, pos, i % 2 ? M.dark() : M.plastic(), [0, 0, 0], 14);
    ring.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  }
  // Terminal separable e inspeccionable; perfil detallado si existe
  // (route.terminalProfile), genérico honesto si no.
  // NS019 ciclo13: etiqueta genérica de fusión (draw calls): el
  // destino ya se lee en Inspección; por destino cada carcasa
  // era su propio bucket y no fusionaba con las demás.
  const label = 'Conector';
  markAccessory(holder, 'connector', { name: conn.name ?? 'connector', label });
  holder.traverse(o => {
    if (o !== holder && o.isMesh) {
      o.userData.accessory = 'connector'; o.userData.accessoryLabel = label;
    }
  });
  return holder;
}
// Apoyo: clip atornillado a la bandeja, brida de velcro o peine.
function supportMesh(group, support, route, trayXMm = 104) {
  const pos = support.posMm;
  let nearest = 0, best = Infinity;
  route.pointsMm.forEach((p, i) => {
    const d = Math.hypot(p[0] - pos[0], p[1] - pos[1], p[2] - pos[2]);
    if (d < best) { best = d; nearest = i; }
  });
  const a = route.pointsMm[Math.max(0, nearest - 1)], b = route.pointsMm[Math.min(route.pointsMm.length - 1, nearest + 1)];
  const dir = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
  // Solo los mazos por hilos (ATX/frontal/GPU) llevan apoyo de conjunto;
  // en un cable único la manga abraza el tubo dibujado. Con el ancho de
  // sección (EPS 16 mm) la manga era un anillo enorme flotando alrededor
  // de un tubo de 7,2 mm: eso leía como clip suelto en la captura.
  // NS033 P0: clip sin estructura alcanzable (bandeja a >72 mm o
  // tras el cable) leia como sujecion flotante en la captura; sin
  // anclaje real no se dibuja la manga (el cable no se oculta).
  if (support.kind === 'clip') {
    const postLen = trayXMm - pos[0];
    if (!(postLen > 4 && postLen < 72)) return;
  }
  const isBundle = /^(atx24|front-panel|gpu-power)/.test(route.id);
  const bundleR = isBundle
    ? Math.max(4, Math.min(13, (route.sectionMm?.[0] ?? route.radiusMm * 2) / 2 + 1.5))
    : route.radiusMm + 1.6;
  // NS019 ciclo12: el apoyo del mazo GPU vive en la ruta de la
  // hebra 0 (dz=-3,6); el centro del mazo está media separación
  // en +z. Sin esto peine/brida iban descentrados sobre una hebra.
  // Los bundleCenter ya vienen sobre el eje y no se desplazan.
  const holderPos = route.id.startsWith('gpu-power') && route.radiusMm < 4 &&
      !support.bundleCenter
    ? [pos[0], pos[1], pos[2] + 1.8] : pos; // ciclo147: centro del mazo actual (dz +-1,8)
  const holder = new THREE.Group();
  holder.position.set(...holderPos.map(mm));
  // Orientación con eje de ancho declarado (support.axis): local X
  // = ancho del mazo (separación entre hebras), local Z = tangente.
  // Antes setFromUnitVectors dejaba el giro alrededor de la tangente
  // arbitrario y el peine GPU salía atravesado, como plataforma.
  const axisVec = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] }[support.axis];
  if (axisVec) {
    const xAxis = new THREE.Vector3(...axisVec)
      .addScaledVector(dir, -dir.dot(new THREE.Vector3(...axisVec)));
    if (xAxis.lengthSq() > .01) {
      xAxis.normalize();
      const yAxis = new THREE.Vector3().crossVectors(dir, xAxis);
      holder.quaternion.setFromRotationMatrix(
        new THREE.Matrix4().makeBasis(xAxis, yAxis, dir));
    } else holder.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);
  } else holder.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);
  group.add(holder);
  markAccessory(holder, 'fixing', {
    label: support.kind === 'comb' ? 'Peine de cable'
      : support.kind === 'velcro' ? 'Brida de velcro' : 'Clip de cable' });
  if (support.kind === 'comb') {
    // NS019 ciclo13: peine con dientes legibles, no banda bloque.
    // Antes una caja cerrada 20x12x9 tapaba las hebras y los
    // «dientes» internos quedaban invisibles dentro del mazo.
    // Ahora: dientes-separador entre hebras (placas en el plano
    // ancho/profundidad), raíles finos delantero/trasero solo en
    // los bordes a lo largo del cable y puentes cortos en los
    // extremos: se ven las hebras pasar entre dientes.
    // NS019 ciclo27/33: peine GPU ceñido al mazo real (11,3x5,5), no
    // marco de 20 mm que engordaba la silueta en Max/Air.
    const gpuComb = route.id.startsWith('gpu-power') && route.radiusMm < 4;
    // NS019 ciclo123: peine ATX segun seccion real 24x12; antes
    // dientes a +-19,5 con railes de 20 y placas de 25 de fondo:
    // vertebras flotando fuera del mazo en el canal derecho.
    const atxComb = route.id.startsWith('atx24');
    const w = gpuComb ? 7.6 : atxComb ? 23 // ciclo147 peine cenido a la envolvente 7,0x3,4
       : Math.min(support.widthMm ?? 20, bundleR * 2 + 4); // ciclo38
    const depth = gpuComb ? 6.4
      : support.depthMm ?? (route.sectionMm ? route.sectionMm[1] + 2
        : bundleR * 2 - 1);
    const len = 7;
    // Dientes a paso de hebra: GPU 2 hebras -> separador central +
    // laterales; ATX 6 en 3 filas -> 4 dientes; genérico por ancho.
    const teeth = route.id.startsWith('gpu-power') && route.radiusMm < 4
      ? [-3, 0, 3] // ciclo147: dientes dentro de la envolvente del mazo
      : route.id.startsWith('atx24') ? [-8.6, -2.9, 2.9, 8.6] // ciclo123 dentro del mazo 24
      : (() => { const n = Math.max(3, Math.round(w / 7) + 1);
          return Array.from({ length: n }, (_, i) => (i / (n - 1) - .5) * (w - 2)); })();
    for (const off of teeth)
      box(holder, [1.7, depth + 1.6, len], [off, 0, 0], M.plastic());
    for (const fy of [-1, 1]) for (const fz of [-1, 1])
      box(holder, [w, 1.7, 2], [0, fy * (depth / 2 + .8), fz * (len / 2 - 1)], M.plastic());
    return;
  }
  // Manga corta pegada al mazo (velcro/clip), orientada con la ruta.
  // NS019 ciclo12: en el mazo GPU la manga es elíptica y ceñida
  // (ancho entre hebras × grosor real); el cilindro bundleR+1,2
  // era un collar de ~21 mm alrededor de un mazo de 14×7.
  const gpuBundle = route.id.startsWith('gpu-power');
  const sleeveR = gpuBundle ? (route.radiusMm < 4 ? 3.35 : 6.2) : bundleR + 1.2; // ciclo147: manga eliptica 7,2x4,0 cenida al mazo, no collar
  const sleeve = new THREE.Mesh(
    new THREE.CylinderGeometry(mm(sleeveR), mm(sleeveR),
      mm(support.kind === 'velcro' ? 9 : 8), 18, 1, true), // ciclo104: velcro corto, no rollo de cinta
    support.kind === 'velcro' ? M.dark() : M.dark()); // ciclo104: clip mate oscuro, no manguito claro
  sleeve.rotation.x = Math.PI / 2;
  // Escala local pre-rotación: X = ancho del holder, Z local = alto.
  if (gpuBundle) sleeve.scale.set(1.08, 1, .6);
  // ciclo104/146: ATX/frontal elipticos segun seccion real en
  // ambos ejes (24x12 / 10x3) con eje de ancho declarado; antes
  // ancho x1 sobre sleeveR y manga girada en el canal ATX.
  else if (isBundle && route.sectionMm)
    sleeve.scale.set((route.sectionMm[0] / 2 + 1.2) / sleeveR, 1,
      Math.max(.3, (route.sectionMm[1] / 2 + 1.2) / sleeveR));
  sleeve.castShadow = true; holder.add(sleeve);
  // ciclo146: costura/cola sobre la superficie real de la manga
  // eliptica. Con bundleR (semiancho) la costura ATX flotaba 8 mm
  // fuera de la manga en profundidad y la cola en una esquina sin
  // contacto; en frontal igual a menor escala.
  const halfW = gpuBundle ? sleeveR * 1.08
    : isBundle && route.sectionMm ? route.sectionMm[0] / 2 + 1.2 : sleeveR;
  const halfD = gpuBundle ? sleeveR * .6
    : isBundle && route.sectionMm ? route.sectionMm[1] / 2 + 1.2 : sleeveR;
  if (support.kind === 'velcro') {
    // Costura solo en la brida; en el clip era una lengüeta suelta
    // sobre el cable, sin nada que la sujetara.
    const seam = box(holder, [3, 2.5, 9], // ciclo104
      [0, halfD + .4, 0], M.black());
    seam.raycast = () => {};
  }
  if (support.kind === 'clip') {
    // Pata solo si la bandeja está realmente cerca; si no, clip cerrado
    // sobre el mazo sin poste flotante.
    const postLen = trayXMm - pos[0];
    if (postLen > 4 && postLen < 72) {
      // ciclo146: en el canal vertical ATX la pata va a la altura
      // de la manga; restar bundleR la dejaba descolgada bajo ella.
      const postY = route.id.startsWith('atx24') ? pos[1] : pos[1] - bundleR + 1;
      const post = box(group, [postLen, 4.5, 8],
        [pos[0] + postLen / 2, postY, pos[2]], M.brushedDark());
      post.raycast = () => {};
      screw(group, [pos[0] + postLen - 3, postY, pos[2]], [0, 0, Math.PI / 2], 3);
    }
  } else {
    // Cola corta tangente a la manga, no aspa vertical.
    const tail = box(holder, [7, 2.5, 9], // ciclo104: cola corta
      [halfW + 1.4, halfD - 1.2, 0], M.dark());
    tail.rotation.z = -.28; tail.raycast = () => {};
  }
}
export const CABLE_COLORS = Object.freeze({ negro: 0x22272e, blanco: 0xe8e4da,
  rojo: 0x8e2323, azul: 0x1d4e89, naranja: 0xb85c1e, morado: 0x4b2a6b });
// NS019 ciclo129: marcadores de conexion instanciados. Antes cada
// punto era una esfera con geometria y material propios (excluida de
// mergeStatic por nombre): en inspeccion, ~2 marcadores por ruta
// sumaban decenas de draw calls. Ahora se acumulan las posiciones y
// se dibuja un solo InstancedMesh con la misma esfera/material.
function addConnectionMarkers(group, positionsMm) {
  if (!positionsMm.length) return null;
  // ciclo142: inspeccion visible de verdad; con depthTest casi
  // todos los puntos quedaban tras GPU/RAM/cables (2-3 de 31).
  const markers = new THREE.InstancedMesh(
    new THREE.SphereGeometry(.0068, 12, 12), // ciclo142 captura bm: 10,5 leia como bolas; depthTest false basta
    new THREE.MeshBasicMaterial({ color: 0xff8a2a, depthTest: false, transparent: true, opacity: .88 }),
    positionsMm.length);
  const matrix = new THREE.Matrix4();
  positionsMm.forEach((posMm, i) => {
    matrix.makeTranslation(...posMm.map(mm));
    markers.setMatrixAt(i, matrix);
  });
  markers.instanceMatrix.needsUpdate = true;
  markers.name = 'connection-point'; markers.renderOrder = 11; // ciclo142 sobre piezas, bajo helper seleccion
  markers.raycast = () => {};
  // La esfera base vive en el origen: sin esto el frustum culling
  // apagaria todos los marcadores al salir el origen de pantalla.
  markers.frustumCulled = false;
  markers.userData.markerCount = positionsMm.length;
  group.add(markers);
  return markers;
}
export function makeCables(layout, model, detail = 'alta', { mode = 'standard', connectionPoints = false, renderedPorts = null, cableStyle = {}, isolateRouteId = null } = {}) {
  materialCache = new Map();
  const g = new THREE.Group();
  const { routes, omitted } = cablePlan(model, layout, { mode, renderedPorts });
  // NS019 ciclo110: deduplicar apoyos entre rutas. Varias rutas
  // comparten canal/pasacables y cada una dibujaba su velcro/clip
  // casi en el mismo punto: mangas solapadas que parpadean y
  // leen como rollo grueso. Un apoyo por sitio (9 mm) y tipo;
  // peines excluidos (van ceñidos a su mazo concreto).
  const seenSupports = [];
  let supportsDeduped = 0;
  const labSeats = labTerminalSeats(routes);
  const labSeatsByRoute = new Map(labSeats.map(s =>
    [s.id.replace('lab-seat-', ''), s.id]));
  const markerPositions = [];
  for (const route of routes) {
    if (isolateRouteId && route.id !== isolateRouteId &&
        !route.id.startsWith(isolateRouteId + '-')) continue;
    const styleMat = route.style === 'rubber-hose' ? M.rubber()
      : route.style === 'flat-ribbon' ? M.plastic()
      : route.style === 'thin-signal' ? M.cableAccent()
      : route.material === 'accent' ? M.cableAccent() : M.cable();
    // NS017 Cable Studio: color de mazo (solo mazos trenzados, no
    // cintas planas ni mangueras) sin inventar pinouts.
    if (cableStyle.color && CABLE_COLORS[cableStyle.color] &&
        ['braided-sleeved', 'sleeved'].includes(route.style))
      styleMat.color.setHex(CABLE_COLORS[cableStyle.color]);
    const tubeMesh = tubePoints(g, route.pointsMm, route.radiusMm, styleMat, detail, route);
    if (tubeMesh) tubeMesh.name = 'route:' + route.id;
    // Racores de manguera centrados en el puerto real y orientados
    // con la tangente de la ruta (antes desplazados +6 en X).
    (route.fittings ?? []).forEach((fit, fi) => {
      const pts = route.pointsMm;
      const near = fi === 0 ? pts[Math.min(3, pts.length - 1)] : pts[Math.max(0, pts.length - 4)];
      // NS033 P0: cuello/abrazadera (+Y local) hacia el tubo en ambos
      // extremos; en bomba era fit-near (collar invertido, cuello
      // dentro de la bomba y base hacia el tubo desconectado).
      const dir = [near[0] - fit[0], near[1] - fit[1], near[2] - fit[2]];
      // Con cooler procedural el racor ya lo dibuja makeCooler en el
      // mismo puerto (duplicarlo exacto parpadea); con GLB el collar
      // marca el anclaje renderizado real.
      if (route.hosePortsSource === 'glb')
        hoseFitting(g, fit, dir, fi === 0 ? 'Racor de la bomba' : 'Racor del radiador');
      if (connectionPoints) markerPositions.push(fit);
    });
    route.connectors.forEach((conn, connIdx) => {
      // NS023: holder nombrable por asiento lab para ocultarlo solo
      // cuando el terminal precision carga y asienta (viewer).
      const seatId = labSeatsByRoute.get(route.id + '-' + connIdx);
      if (detail === 'baja') {
        const holder = new THREE.Group();
        holder.name = seatId ?? conn.name ?? ''; g.add(holder);
        box(holder, conn.sizeMm, conn.posMm, M.plastic());
      } else {
        const holder = connectorMesh(g, conn, route.radiusMm, route);
        if (seatId && !conn.name) holder.name = seatId;
        else if (seatId) holder.userData.labSeatId = seatId;
      }
      if (connectionPoints) markerPositions.push(conn.posMm);
    });
    if (detail !== 'baja') for (const support of route.supports) {
      if (support.kind === 'comb' && cableStyle.combs === false) continue;
      if ((support.kind === 'velcro' || support.kind === 'clip') &&
          cableStyle.ties === 'ninguna') continue;
      const distance = p => Math.hypot(...p.map((v, k) => v - support.posMm[k]));
      const posMm = route.pointsMm.reduce((a, b) => distance(a) < distance(b) ? a : b);
      // bundleCenter: posición ya sobre el eje del mazo; no re-pegar
      // a la hebra 0 (descentraría el peine media separación).
      if (distance(posMm) >= 18) continue;
      const at = support.bundleCenter ? support.posMm : posMm;
      if (support.kind !== 'comb' && seenSupports.some(seen =>
        seen.kind === support.kind &&
        Math.hypot(seen.posMm[0] - at[0], seen.posMm[1] - at[1],
          seen.posMm[2] - at[2]) < 9)) { supportsDeduped++; continue; }
      seenSupports.push({ kind: support.kind, posMm: at });
      supportMesh(g, { ...support, posMm: at }, route, layout.trayXMm);
    }
  }
  addConnectionMarkers(g, markerPositions);
  g.userData = {id: 'psu', label: 'Cableado', fidelity: 'ilustrativa', anchor: [0, .2, 0], cables: true, omitted, routeCount: routes.length, supportsDeduped, connectionMarkers: markerPositions.length, mode, labSeats, routes: routes.map(r => ({ id: r.id, label: r.label, from: r.from, to: r.to,
      style: r.style, spec: r.spec, sectionMm: r.sectionMm, renderSectionMm: r.renderSectionMm ?? null, lane: r.lane ?? null, visibility: r.visibility ?? null, shape: r.shape,
      minBendMm: r.minBendMm, supports: r.supports?.length ?? 0,
      terminalProfile: r.terminalProfile ?? null,
      hosePortsSource: r.hosePortsSource ?? null }))};
  batchHardware(g);
  mergeStatic(g);
  // No interactivo: un clic sobre un cable no debe seleccionar la
  // fuente. Los accesorios separables (conectores, racores,
  // fijaciones) sí conservan raycast para inspección por hover.
  g.traverse(o => { if (!o.userData.accessory) o.raycast = () => {}; });
  return g;
}
