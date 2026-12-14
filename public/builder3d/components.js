// Generadores procedurales parametrizados del visor 3D (Fases 1-3).
// Cada pieza se construye desde los parámetros del adaptador (adapter.js):
// dimensiones documentadas en mm (escala 1 unidad = 1 m), formato estándar
// o geometría genérica etiquetada. Sin modelos de fabricantes.
// Ejes: x ancho (cristal en -x), y alto, z fondo (frontal +z, trasera -z).
import * as THREE from './vendor-three.module.min.js';
import { fanPlacements } from './adapter.js';

const mm = value => value / 1000;

/* Texturas procedurales compartidas (caché cerrada; disposeShared al cerrar). */
const sharedTextures = new Map();
function canvasTexture(key, w, h, draw) {
  if (sharedTextures.has(key)) return sharedTextures.get(key);
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.userData.shared = true;
  const repeats = { pcb: [2, 2], brushed: [3, 3], carbon: [9, 9], braid: [10, 2] };
  if (key.startsWith('label:') || key === 'wordmark') { tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping; }
  if (repeats[key]) tex.repeat.set(...repeats[key]);
  sharedTextures.set(key, tex);
  return tex;
}
const pcbTexture = () => canvasTexture('pcb', 256, 256, (x, w, h) => {
  // PCB negro azulado mate: pistas, vías y serigrafía genérica discreta.
  x.fillStyle = '#151b21'; x.fillRect(0, 0, w, h);
  x.strokeStyle = 'rgba(126,150,168,.30)'; x.lineWidth = 1.3;
  for (let i = 0; i < 52; i++) {
    const y = (i * 37) % h; x.beginPath(); x.moveTo(0, y);
    x.lineTo(w * .35 + (i % 5) * 18, y); x.lineTo(w * .55 + (i % 5) * 18, y + 22); x.lineTo(w, y + 22); x.stroke();
  }
  x.fillStyle = 'rgba(198,212,224,.5)';
  for (let i = 0; i < 90; i++) x.fillRect((i * 53) % w, (i * 91) % h, 3, 3);
  x.strokeStyle = 'rgba(220,232,242,.34)'; x.lineWidth = 2;
  for (let i = 0; i < 7; i++) x.strokeRect(14 + (i % 3) * 78, 16 + Math.floor(i / 3) * 82, 58, 62);
  x.fillStyle = 'rgba(220,232,242,.4)';
  for (let i = 0; i < 26; i++) x.fillRect(18 + (i % 6) * 40, 226 + Math.floor(i / 6) * 7, 24, 3);
});
// Funda trenzada de cable: diagonales cruzadas repetidas a lo largo del tubo.
const braidTexture = () => canvasTexture('braid', 64, 64, (x, w, h) => {
  x.fillStyle = '#171a1e'; x.fillRect(0, 0, w, h);
  x.lineWidth = 5;
  for (let i = -4; i < 9; i++) {
    x.strokeStyle = i % 2 ? 'rgba(255,255,255,.13)' : 'rgba(0,0,0,.42)';
    x.beginPath(); x.moveTo(i * 12, h); x.lineTo(i * 12 + 32, 0); x.stroke();
    x.beginPath(); x.moveTo(i * 12, 0); x.lineTo(i * 12 + 32, h); x.stroke();
  }
});
// Malla perforada real: el alphaMap descarta (alphaTest) los agujeros y se
// ven ventiladores y luz interior. Patrón 4x4 por tesela de 16 mm:
// agujero de ~3,3 mm, alma de ~0,7 mm; sin transparencia ordenada.
const meshAlpha = () => canvasTexture('meshAlpha', 128, 128, (x, w, h) => {
  x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.fillStyle = '#000';
  for (let r = -1; r < 5; r++) for (let col = -1; col < 5; col++) {
    x.beginPath(); x.arc(16 + col * 32 + (r % 2 ? 16 : 0), 16 + r * 32, 13.4, 0, 7); x.fill();
  }
});
const brushedTexture = () => canvasTexture('brushed', 128, 128, (x, w, h) => {
  x.fillStyle = '#8a8a8a'; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 420; i++) {
    x.strokeStyle = `rgba(${i % 2 ? 255 : 0},${i % 2 ? 255 : 0},${i % 2 ? 255 : 0},.07)`;
    const y = (i * 37) % h; x.beginPath(); x.moveTo(0, y); x.lineTo(w, y + ((i * 13) % 5) - 2); x.stroke();
  }
});
const carbonTexture = () => canvasTexture('carbon', 96, 96, (x, w, h) => {
  x.fillStyle = '#10161f'; x.fillRect(0, 0, w, h);
  for (let r = 0; r < 6; r++) for (let col = 0; col < 6; col++) {
    x.fillStyle = (r + col) % 2 ? '#1a2431' : '#0b1119';
    x.fillRect(col * 16, r * 16, 16, 16);
    x.fillStyle = 'rgba(215,227,238,.10)'; x.fillRect(col * 16, r * 16, 16, 2);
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
  img.src = '/logo-wordmark.svg?v=real1';
  sharedTextures.set('wordmark', tex);
  return tex;
};

/* Geometrías compartidas solo para formas repetidas (ventiladores). Las
 * cajas parametrizadas crean su geometría y se liberan al sustituir. */
const geoCache = new Map();
function sharedGeo(key, make) {
  if (!geoCache.has(key)) { const g = make(); g.userData.shared = true; geoCache.set(key, g); }
  return geoCache.get(key);
}
export function disposeShared() {
  for (const tex of sharedTextures.values()) tex.dispose();
  sharedTextures.clear();
  for (const geo of geoCache.values()) geo.dispose();
  geoCache.clear();
}

const mat = (color, roughness = .55, metalness = .3, extra = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness, envMapIntensity: .45, ...extra });
const shellColor = params => params?.colorName === 'white' ? 0xe2e6ea : params?.colorName === 'black' ? 0x191d22 : params?.colorName === 'grey' ? 0x7d8791 : 0x2a3138;
const M = {
  // PBR coherente: acero pintado/plástico mate, metal cepillado, PCB mate.
  black: () => mat(0x171b20, .58, .28),
  dark: () => mat(0x232a31, .62, .22),
  shell: params => mat(shellColor(params), .52, .18),
  silver: () => mat(0x9aa6b1, .38, .85, { roughnessMap: brushedTexture(), envMapIntensity: .9 }),
  brushedDark: () => mat(0x2e363f, .46, .8, { roughnessMap: brushedTexture(), envMapIntensity: .8 }),
  cyan: () => mat(0x0e7ea8, .42, .3, { emissive: 0x06394d, emissiveIntensity: .5 }),
  orange: () => mat(0xd96a1e, .5, .25, { emissive: 0x3d1c04, emissiveIntensity: .5 }),
  // Difusores LED apagados/suaves por defecto; el modo RGB los recolorea.
  glowCyan: () => { const m = new THREE.MeshBasicMaterial({ color: 0x7fdcff }); m.userData.rgb = true; return m; },
  glowOrange: () => new THREE.MeshBasicMaterial({ color: 0xffb37a }),
  pcb: () => mat(0xc9d2da, .72, .08, { map: pcbTexture(), envMapIntensity: .35 }),
  carbon: () => mat(0x6b7682, .58, .18, { map: carbonTexture(), bumpMap: carbonTexture(), bumpScale: .08 }),
  copper: () => mat(0xa06a3c, .36, .92, { envMapIntensity: .85 }),
  nickel: () => mat(0xc3ccd4, .3, .95, { envMapIntensity: 1 }),
  gold: () => mat(0xc8a44e, .34, .95, { envMapIntensity: .9 }),
  plastic: () => mat(0x1c2127, .72, .05),
  whitePlastic: () => mat(0xd3d9df, .6, .05),
  // Acento de marca (azul del logo) en detalles de piezas.
  accent: params => params?.colorName === 'white' ? mat(0x7fcbe8, .42, .5)
    : params?.colorName === 'grey' ? mat(0x2e6b87, .46, .55) : mat(0x0e7ea8, .44, .5, { emissive: 0x06394d, emissiveIntensity: .35 }),
  mesh: (params, wMm = 200, hMm = 200) => {
    const alpha = meshAlpha().clone();
    // Tesela de ~28 mm: agujero de ~6 mm, legible sin moiré y deja ver
    // aspas y halo tras la rejilla frontal/trasera/superior.
    alpha.repeat.set(Math.max(1, wMm / 28), Math.max(1, hMm / 28));
    alpha.anisotropy = 8; alpha.needsUpdate = true;
    return new THREE.MeshStandardMaterial({
      color: shellColor(params), alphaMap: alpha, alphaTest: .28, side: THREE.DoubleSide,
      roughness: .58, metalness: .45, envMapIntensity: .35,
    });
  },
  // Cristal templado: reflejo sutil de estudio, sin tinte azul neón.
  glass: () => new THREE.MeshPhysicalMaterial({
    color: 0xe6edf1, transparent: true, opacity: .04, roughness: .04, metalness: 0,
    clearcoat: 1, clearcoatRoughness: .08, envMapIntensity: 1.15,
    side: THREE.DoubleSide, depthWrite: false,
  }),
  cable: () => mat(0x4d545c, .88, .02, { map: braidTexture(), bumpMap: braidTexture(), bumpScale: .04, envMapIntensity: .22 }),
  cableAccent: () => mat(0x394047, .86, .02, { map: braidTexture(), envMapIntensity: .22 }),
  ghost: () => new THREE.MeshBasicMaterial({ color: 0x9fb4c2, transparent: true, opacity: .1, depthWrite: false }),
};

function box(group, sizeMm, posMm, material, name = '', edge = false) {
  const size = sizeMm.map(mm);
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
  mesh.position.set(...posMm.map(mm));
  mesh.castShadow = true; mesh.receiveShadow = true; mesh.name = name;
  group.add(mesh);
  if (edge) {
    const lines = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(...size)),
      new THREE.LineBasicMaterial({ color: 0xc4ced6, transparent: true, opacity: .1 }));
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
  // Tensión baja: la ruta sigue los puntos de paso (pasacables/bordes) sin
  // combarse flotando entre ellos.
  const curve = new THREE.CatmullRomCurve3(
    pointsMm.map(p => new THREE.Vector3(...p.map(mm))), false, 'catmullrom', .08);
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 30, mm(rMm), 8), material);
  mesh.castShadow = true; group.add(mesh); return mesh;
}
function wordmark(group, widthMm, posMm, rotY = -Math.PI / 2) {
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
function meshPanel(group, params, wMm, hMm, posMm, rot = [0, 0, 0], name = '') {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(mm(wMm), mm(hMm)), M.mesh(params, wMm, hMm));
  mesh.position.set(...posMm.map(mm)); mesh.rotation.set(...rot);
  mesh.castShadow = false; mesh.receiveShadow = true; mesh.name = name;
  group.add(mesh); return mesh;
}
// Tornillo con ranura: cabeza cilíndrica + cruz oscura simplificada.
function screw(group, posMm, rot = [0, 0, Math.PI / 2], rMm = 3.6) {
  cyl(group, rMm, 3.4, posMm, M.nickel(), rot, 14);
  return group;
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
    s.quadraticCurveTo(r * .55, r * .34, r * .92, r * .16);
    s.quadraticCurveTo(r * .6, -r * .22, r * .08, -r * .3);
    s.quadraticCurveTo(0, -r * .12, 0, 0);
    return new THREE.ExtrudeGeometry(s, { depth: r * .07, bevelEnabled: false, curveSegments: 7 });
  });
}
export function fan(radiusMm = 55, accent = M.cyan(), glow = M.glowCyan(), detail = 'alta', opts = {}) {
  const g = new THREE.Group(); const r = mm(radiusMm);
  const framed = opts.framed !== false;
  const depth = opts.depthMm ?? 22;
  const bladeMat = mat(opts.bladeColor ?? 0x2a323b, .5, .14, { emissive: 0x11161c, emissiveIntensity: .55 });
  if (framed) {
    // Marco cuadrado con esquinas reforzadas y almohadillas antivibración.
    const frame = radiusMm * 2.16, bar = radiusMm * .2;
    for (const s of [-1, 1]) {
      box(g, [frame, bar, depth], [0, s * (frame / 2 - bar / 2), 0], M.dark());
      box(g, [bar, frame - bar * 2, depth], [s * (frame / 2 - bar / 2), 0, 0], M.dark());
    }
    if (detail !== 'baja') for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
      cyl(g, radiusMm * .085, depth + 3, [sx * (frame / 2 - bar / 2), sy * (frame / 2 - bar / 2), 0],
        M.plastic(), [Math.PI / 2, 0, 0], 12);
      cyl(g, radiusMm * .04, depth + 5, [sx * (frame / 2 - bar / 2), sy * (frame / 2 - bar / 2), 0],
        M.brushedDark(), [Math.PI / 2, 0, 0], 10);
    }
    // Brazos del estator traseros.
    if (detail !== 'baja') for (let i = 0; i < 4; i++) {
      const arm = box(g, [radiusMm * .92, radiusMm * .13, 4], [radiusMm * .5, 0, -depth / 2 + 3], M.dark());
      const pivot = new THREE.Group(); pivot.rotation.z = i * Math.PI / 2 + .4;
      g.remove(arm); pivot.add(arm); g.add(pivot);
    }
  }
  // Anillo de carcasa (shroud circular) + difusor luminoso discreto.
  const ring = new THREE.Mesh(sharedGeo(`ring${radiusMm}`, () => new THREE.TorusGeometry(r, r * .085, 10, 40)), M.black());
  ring.castShadow = true; g.add(ring);
  const inner = new THREE.Mesh(sharedGeo(`inner${radiusMm}`,
    () => new THREE.CylinderGeometry(r * 1.02, r * 1.02, mm(depth) * .82, 40, 1, true)),
    mat(0x141920, .7, .1, {side: THREE.DoubleSide}));
  inner.rotation.x = Math.PI / 2; g.add(inner);
  const halo = new THREE.Mesh(sharedGeo(`halo${radiusMm}`, () => new THREE.TorusGeometry(r * .99, r * .03, 6, 40)), glow);
  halo.position.z = mm(depth) / 2 - .001; halo.raycast = () => {}; g.add(halo);
  const rotor = new THREE.Group(); rotor.name = 'rotor';
  cyl(rotor, radiusMm * .31, depth * .86, [0, 0, 0], M.dark(), [Math.PI / 2, 0, 0], 28);
  cyl(rotor, radiusMm * .2, depth * .92, [0, 0, 1], accent, [Math.PI / 2, 0, 0], 24);
  const cap = cyl(rotor, radiusMm * .11, depth * .96, [0, 0, 2], glow, [Math.PI / 2, 0, 0], 20);
  cap.raycast = () => {};
  // Aro del buje y borde interior del marco: se lee como ventilador real
  // (buje, difusor y marco) también en ángulo cerrado tras el cristal.
  const hubRing = new THREE.Mesh(sharedGeo(`hub${radiusMm}`,
    () => new THREE.TorusGeometry(r * .3, r * .028, 6, 32)), accent);
  hubRing.position.z = mm(depth) / 2 - .001; hubRing.raycast = () => {}; rotor.add(hubRing);
  const blades = detail === 'baja' ? 7 : 9;
  for (let i = 0; i < blades; i++) {
    const pivot = new THREE.Group(); pivot.rotation.z = i / blades * Math.PI * 2;
    const blade = new THREE.Mesh(bladeGeo(radiusMm), bladeMat);
    blade.position.x = r * .2; blade.rotation.x = .58; blade.castShadow = true;
    pivot.add(blade); rotor.add(pivot);
  }
  g.add(rotor);
  return g;
}
function placeFan(group, radiusMm, posMm, rot = [0, 0, 0], accent, glow, detail, opts) {
  const f = fan(radiusMm, accent, glow, detail, opts);
  f.position.set(...posMm.map(mm)); f.rotation.set(...rot); group.add(f); return f;
}
// Dibuja un ventilador en la posición calculada por fanPlacements
// (adapter.js): la misma que comprueba el test de no-intersección, para
// que lo dibujado y lo comprobado no puedan divergir.
function placePlacement(group, placement, accent, glow, detail, opts = {}) {
  const rot = opts.rot ?? (placement.axis === 'y' ? [Math.PI / 2, 0, 0]
    : placement.axis === 'x' ? [0, Math.PI / 2, 0] : [0, 0, 0]);
  const f = placeFan(group, placement.radiusMm, placement.centerMm, rot, accent, glow, detail,
    { framed: placement.framed, depthMm: placement.depthMm, ...opts, rot: undefined });
  f.name = 'fan:' + placement.id;
  f.userData.fanBoundsMm = { minMm: placement.minMm, maxMm: placement.maxMm };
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
  box(g, [12, H, D], [W / 2 - 6, H / 2, 0], M.dark(), '', true);
  box(g, [4, 150, 150], [W / 2 - 13, H - 130, L.boardRearZMmm + 96], M.black());
  box(g, [4, 90, 200], [W / 2 - 13, 190, 30], M.black());
  // Conjuntos que se desplazan juntos en la vista explosionada: cada
  // subconjunto (tapa, frontal, cristal con su marco) comparte dirección
  // para no partirse en paneles flotantes desalineados.
  const explodeWith = (dir, ...objs) => objs.forEach(o => { if (o) o.userData.explodeDir = dir; });
  const top = box(g, [W, 14, D], [0, H - 7, 0], shell(), 'top-panel');
  const topMesh = meshPanel(g, params, W * .72, D * .66, [0, H + 1, -D * .06], [-Math.PI / 2, 0, 0], 'top-mesh');
  const topStrip = box(g, [W * .78, 3, 10], [0, H + 1, D * .28], M.brushedDark(), 'top-mesh');
  explodeWith([0, .14, 0], top, topMesh, topStrip);
  box(g, [W, 18, D], [0, 9, 0], shell());
  // Frontal: marco + malla (mesh si el nombre lo declara; si no, malla
  // genérica de ventilación) con franja vertical discreta.
  const front = meshPanel(g, params, W - 26, H - 36, [0, H / 2, D / 2 - 8], [0, 0, 0], 'front-panel');
  const frontBars = [];
  for (const sx of [-1, 1]) frontBars.push(box(g, [14, H, 18], [sx * (W / 2 - 7), H / 2, D / 2 - 8], shell()));
  frontBars.push(box(g, [W, 16, 18], [0, H - 8, D / 2 - 8], shell()));
  frontBars.push(box(g, [W, 22, 18], [0, 11, D / 2 - 8], shell()));
  const frontAccent = box(g, [4, H * .8, 3], [-W / 2 + 22, H / 2, D / 2 + 1], rgb ? M.glowCyan() : M.brushedDark());
  frontAccent.raycast = () => {};
  explodeWith([0, 0, .16], front, frontAccent, ...frontBars);
  // Trasera por segmentos con hueco real para el ventilador trasero:
  // malla perforada sobre él, ranuras PCIe ventiladas y hueco PSU.
  const fanHole = {x0: -58, x1: 78, y0: H - 178, y1: H - 42};
  box(g, [fanHole.x0 + W / 2, H, 12], [(-W / 2 + fanHole.x0) / 2, H / 2, -D / 2 + 6], shell(), '', true);
  box(g, [W / 2 - fanHole.x1, H, 12], [(fanHole.x1 + W / 2) / 2, H / 2, -D / 2 + 6], shell(), '', true);
  box(g, [fanHole.x1 - fanHole.x0, H - fanHole.y1, 12],
    [(fanHole.x0 + fanHole.x1) / 2, (fanHole.y1 + H) / 2, -D / 2 + 6], shell());
  box(g, [fanHole.x1 - fanHole.x0, fanHole.y0, 12],
    [(fanHole.x0 + fanHole.x1) / 2, fanHole.y0 / 2, -D / 2 + 6], shell());
  meshPanel(g, params, fanHole.x1 - fanHole.x0, fanHole.y1 - fanHole.y0,
    [(fanHole.x0 + fanHole.x1) / 2, (fanHole.y0 + fanHole.y1) / 2, -D / 2 + 6], [0, Math.PI, 0], 'rear-mesh');
  for (let i = 0; i < 7; i++) {
    box(g, [112, 17, 4], [-8, L.gpuSlotYMm + 34 - i * 21, -D / 2 - 2], M.brushedDark());
    box(g, [96, 6, 5], [-8, L.gpuSlotYMm + 34 - i * 21, -D / 2 - 2], M.black());
  }
  box(g, [W * .78, 96, 5], [0, 62, -D / 2 - 2], M.black());
  // Marco + cristal templado con borde serigrafiado y tornillos.
  const glassParts = [
    box(g, [7, H * .92, 11], [-W / 2 + 4, H / 2, D / 2 - 14], M.brushedDark()),
    box(g, [7, H * .92, 11], [-W / 2 + 4, H / 2, -D / 2 + 14], M.brushedDark()),
    box(g, [7, 11, D * .92], [-W / 2 + 4, H * .955, 0], M.brushedDark()),
    box(g, [7, 11, D * .92], [-W / 2 + 4, H * .045, 0], M.brushedDark()),
  ];
  const glass = box(g, [4, H * .9, D * .92], [-W / 2 + 4, H / 2, 0], M.glass(), 'glass');
  glass.castShadow = false; glass.receiveShadow = false;
  glassParts.push(glass);
  for (const s of [-1, 1]) {
    glassParts.push(box(g, [5, 10, D * .92], [-W / 2 + 4, H / 2 + s * H * .445, 0], M.black(), 'glass'));
    glassParts.push(box(g, [5, H * .9, 10], [-W / 2 + 4, H / 2, s * D * .455], M.black(), 'glass'));
    for (const t of [-1, 1]) {
      const sc = cyl(g, 6, 8, [-W / 2 + 1, H / 2 + s * H * .42, t * D * .42],
        M.silver(), [0, 0, Math.PI / 2], 16);
      sc.name = 'glass';
      glassParts.push(sc);
    }
  }
  explodeWith([-.2, 0, 0], ...glassParts);
  // Cubrefuente ventilado con logotipo, ranura de cables y bahías si constan.
  // Marcado 'psu-shroud': al seleccionar la fuente se oculta para revelarla.
  box(g, [W * .92, L.shroudTopMm - 14, D * .9], [0, (L.shroudTopMm + 14) / 2, 0], M.carbon(), 'psu-shroud', true);
  // Ventana del cubrefuente: se lee la etiqueta de la fuente documentada.
  const psuParams = model?.parts?.psu;
  box(g, [4, 62, 168], [-W * .46 - 1, 56, -D * .22], M.black(), 'psu-shroud', true);
  if (psuParams) labelPlane(g, (psuParams.watts ?? '—') + ' W',
    [psuParams.efficiency, psuParams.modular].filter(Boolean).join(' · ') || 'Fuente',
    138, [-W * .46 - 4, 56, -D * .22]).name = 'psu-shroud';
  if (detail !== 'baja') for (let i = 0; i < 4; i++)
    box(g, [4, 5, D * .3], [-W * .46 - 1, 30 + i * 13, D * .3], M.black(), 'psu-shroud');
  // Logo real grande sobre placa cepillada, protagonista del cubrefuente.
  box(g, [3, 58, Math.min(226, D * .5)], [-W * .46 - 1, 62, D * .2], M.brushedDark(), 'psu-shroud');
  wordmark(g, Math.min(214, D * .47), [-W * .46 - 4, 62, D * .2]).name = 'psu-shroud';
  box(g, [150, 8, 22], [0, L.shroudTopMm + 2, D * .26], M.black());
  if ((params.driveBays35 ?? 0) > 0) {
    box(g, [W * .6, 74, 120], [10, 56, D / 2 - 110], M.brushedDark(), '', true);
    labelPlane(g, 'HDD', (params.driveBays35) + ' × 3,5″', 64, [10 - W * .3 - 2, 62, D / 2 - 110]);
  }
  for (const x of [-W * .38, W * .38]) for (const z of [-D * .38, D * .38]) {
    cyl(g, 16, 16, [x, -6, z], M.plastic(), [0, 0, 0], 18);
    cyl(g, 11, 8, [x, -15, z], M.black(), [0, 0, 0], 18);
  }
  // E/S frontal superior genérica: encendido, USB-A, USB-C, audio.
  const btn = new THREE.Mesh(sharedGeo('btn', () => new THREE.TorusGeometry(.011, .0022, 6, 24)), M.glowOrange());
  btn.rotation.x = Math.PI / 2; btn.position.set(mm(-W * .32), mm(H + 2), mm(D * .4)); btn.raycast = () => {}; g.add(btn);
  cyl(g, 7, 5, [-W * .32, H + 1, D * .4], M.black(), [0, 0, 0], 18);
  for (let i = 0; i < 2; i++) box(g, [17, 6, 9], [-W * .12 + i * 34, H + 1, D * .4], M.black(), '', true);
  box(g, [12, 5, 7], [W * .14, H + 1, D * .4], M.black(), '', true);
  cyl(g, 4.5, 5, [W * .3, H + 1, D * .4], M.black(), [0, 0, 0], 14);
  // Pasacables con goma junto al borde frontal de la placa (z≈58).
  for (let i = 0; i < 3; i++) {
    box(g, [8, 60, 28], [L.trayXMm - 4, 170 + i * 110, 58], M.black());
    box(g, [10, 48, 14], [L.trayXMm - 4, 170 + i * 110, 58], M.plastic());
    box(g, [11, 6, 16], [L.trayXMm - 4, 170 + i * 110, 58], M.cable());
  }
  // Ventiladores genéricos (no documentados): frontales + trasero, en las
  // posiciones con holgura de fanPlacements (sin tocar tapa, cubrefuente,
  // gráfica ni bloque E/S; el AIO frontal sustituye a los frontales).
  const bladeTone = params.colorName === 'white' ? 0xe2e8ee : 0xb9c9d6;
  for (const placement of placementsFor(model, L, 'case-'))
    placePlacement(g, placement, M.accent(params), M.glowCyan(), detail,
      { bladeColor: bladeTone, rot: placement.id === 'case-rear' ? [0, 0, Math.PI] : undefined });
  return tag(g, params, [-W / 2, H + 10, D * .32]);
}

function makeBoard(params, L, model, detail) {
  const g = new THREE.Group();
  const h = params.dims.heightMm ?? 305, w = params.dims.widthMm ?? 244;
  const x = L.boardFaceXMm, y0 = L.boardBottomMm, z0 = L.boardRearZMmm;
  const itx = params.form === 'Mini-ITX';
  box(g, [7, h, w], [x + 3.5, y0 + h / 2, z0 + w / 2], M.pcb(), '', true);
  // Serigrafía genérica discreta.
  if (detail !== 'baja') {
    labelPlane(g, params.memory ?? 'DDR', params.socket ?? '', 74, [x - 1, y0 + 30, z0 + w - 52]);
    labelPlane(g, 'M.2', 'PCIe NVMe', 56, [x - 1, L.gpuSlotYMm - 86, z0 + w - 66]);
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
  finStack(g, [20, 18, 104], [x - 11, y0 + h - 20, cpuZ + 8], detail === 'baja' ? 5 : 11, 'z', M.brushedDark());
  box(g, [24, 100, 6], [x - 13, cpuY + 6, z0 + 26], M.accent(params));
  if (detail !== 'baja') {
    for (let i = 0; i < 7; i++)
      cyl(g, 5.5, 15, [x - 8, cpuY - 44 + i * 15, z0 + 46], i % 2 ? M.brushedDark() : M.black(), [0, 0, Math.PI / 2], 14);
    for (let i = 0; i < 5; i++)
      box(g, [10, 9, 9], [x - 5, cpuY + 34, cpuZ - 52 + i * 13], M.black());
  }
  // Chipset con disipador y etiqueta genérica.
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
  box(g, [30, Math.min(164, h - 56), 42], [x - 10, y0 + h - 84, z0 + 10], M.silver(), '', true);
  for (let i = 0; i < 3; i++) {
    box(g, [8, 30, 24], [x - 27, y0 + h - 140 + i * 46, z0 + 10], M.black(), '', true);
    box(g, [4, 22, 16], [x - 31, y0 + h - 140 + i * 46, z0 + 10], M.cyan());
  }
  box(g, [8, 34, 30], [x - 27, y0 + h - 34, z0 + 10], M.black(), '', true); // Ethernet
  for (let i = 0; i < 3; i++)
    cyl(g, 5, 7, [x - 28, y0 + 34 + i * 17, z0 + 10], [M.black(), M.orange(), M.cyan()][i], [0, 0, Math.PI / 2], 14);
  if (params.hasWifi) for (const dy of [-16, 16]) {
    cyl(g, 6, 16, [x - 30, y0 + h - 84 + dy, z0 - 2], M.gold(), [0, 0, Math.PI / 2], 14);
    cyl(g, 3.4, 10, [x - 40, y0 + h - 84 + dy, z0 - 2], M.black(), [0, 0, Math.PI / 2], 10);
  }
  // Alimentación y cabeceras: ATX 24, EPS, SATA según puertos, fan, frontal.
  box(g, [17, 54, 15], [x - 9, y0 + h * .52, z0 + w - 14], M.plastic(), '', true);
  if (detail !== 'baja') labelPlane(g, 'ATX 24', '', 44, [x - 18, y0 + h * .52, z0 + w - 14]);
  box(g, [17, 19, 23], [x - 9, y0 + h - 22, z0 + 36], M.plastic(), '', true);
  const sata = Math.min(6, params.sataPorts ?? 4);
  for (let i = 0; i < sata; i++)
    box(g, [16, 11, 13], [x - 8, y0 + 26 + Math.floor(i / 2) * 15, z0 + w - 20 - (i % 2) * 17], M.plastic(), '', true);
  for (let i = 0; i < 3; i++) box(g, [12, 11, 17], [x - 6, y0 + h - 44 - i * 20, z0 + w - 16], M.plastic());
  box(g, [12, 13, 46], [x - 6, y0 + 16, z0 + w - 58], M.plastic(), '', true); // frontal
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
  // Sustrato + IHS con etiqueta genérica del zócalo (sin marcas).
  box(g, [7, 54, 54], [x - 7, y, z], mat(intel ? 0x1d4e5e : 0x14532d, .62, .1), '', true);
  box(g, [9, 44, 44], [x - 14, y, z], M.nickel(), '', true);
  box(g, [3, 36, 36], [x - 19, y, z], M.silver());
  if (params.socket) labelPlane(g, params.socket, params.cores ? params.cores + ' núcleos' : '', 40, [x - 21, y, z]);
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
  const cx = L.boardFaceXMm - height / 2 + 14;
  const white = params.colorName === 'white';
  const shroud = () => white ? M.whitePlastic() : params.colorName === 'grey' ? mat(0x69737d, .5, .35) : M.carbon();
  // Cuerpo principal + morro delantero en ángulo y faldón inferior.
  box(g, [height, thick, len * .94], [cx, topY - thick / 2, rearZ + len * .47], shroud(), '', true);
  const nose = box(g, [height * .94, thick * .9, len * .14], [cx, topY - thick / 2, rearZ + len * .96], shroud(), '', true);
  nose.rotation.x = -.1;
  box(g, [height * .9, 7, len * .9], [cx, topY - thick + 2, cz], M.black());
  // Backplate metálico con ventana de aletas y tornillería.
  box(g, [height * .97, 6, len * .98], [cx, topY + 3, cz], white ? M.silver() : M.brushedDark(), '', true);
  box(g, [height * .52, 4, len * .34], [cx - height * .12, topY + 7, rearZ + len * .78], M.black());
  if (detail !== 'baja') {
    finStack(g, [height * .48, 5, len * .3], [cx - height * .12, topY + 8, rearZ + len * .78],
      9, 'z', M.silver());
    for (const dz of [-len * .44, -len * .16, len * .16, len * .44])
      for (const dx of [-height * .38, height * .38])
        screw(g, [cx + dx, topY + 7, cz + dz], [0, 0, 0], 3.2);
  }
  // Lateral visible tras el cristal: panel, franja, rejillas, etiqueta.
  box(g, [5, thick * .78, len * .92], [cx - height / 2 - 1, topY - thick / 2, cz], white ? M.silver() : M.brushedDark(), '', true);
  box(g, [4, 11, len * .72], [cx - height / 2 - 4, topY - thick * .22, cz - len * .04],
    params.traits?.includes('rgb') ? M.glowCyan() : M.accent(params)).raycast = () => {};
  box(g, [4, 5, len * .5], [cx - height / 2 - 4, topY - thick * .82, cz + len * .08],
    white ? M.brushedDark() : M.silver()).raycast = () => {};
  if (detail !== 'baja') {
    for (let i = 0; i < 8; i++)
      box(g, [3, 5, len * .085], [cx - height / 2 - 4, topY - thick * .72, rearZ + len * (.13 + i * .105)], M.black());
    labelPlane(g, 'GPU', params.powerConnectors?.[0]?.label ?? '', Math.min(118, len * .42),
      [cx - height / 2 - 5, topY - thick / 2, cz + len * .18]);
    for (const dz of [-len * .42, len * .42]) screw(g, [cx - height / 2 - 4, topY - thick * .3, cz + dz]);
  }
  // Aletas y heatpipes visibles por abajo y en el extremo de escape.
  if (detail !== 'baja') {
    finStack(g, [height * .82, 13, len * .88], [cx, topY - thick - 5, cz], 17, 'z', M.silver());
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
      white ? M.silver() : M.brushedDark());
    shroudRing.rotation.x = Math.PI / 2;
    shroudRing.position.set(mm(cx), mm(topY - thick - 6), mm(z));
    shroudRing.castShadow = true; g.add(shroudRing);
    placePlacement(g, placement, M.accent(params), M.glowCyan(), detail,
      { bladeColor: white ? 0xd6dce2 : 0x232a31 });
  }
  // Bracket I/O trasero ventilado con puertos genéricos DP/HDMI.
  box(g, [height * .82, 104, 8], [cx, topY - 44, rearZ - 5], M.silver(), '', true);
  if (detail !== 'baja') for (let i = 0; i < 6; i++)
    box(g, [height * .6, 6, 4], [cx, topY - 84 + i * 13, rearZ - 10], M.black());
  for (let i = 0; i < 4; i++) {
    box(g, [30, 11, 7], [cx - height * .18, topY - 70 + i * 19, rearZ - 10], M.black(), '', true);
    box(g, [20, 4, 4], [cx - height * .18, topY - 70 + i * 19, rearZ - 13], M.brushedDark());
  }
  screw(g, [cx + height * .3, topY - 8, rearZ - 10], [Math.PI / 2, 0, 0], 4);
  // Conectores de alimentación documentados, en el borde superior.
  const conns = params.powerConnectors ?? [];
  conns.forEach((conn, i) => {
    const wMm = conn.kind === '12V-2x6' ? 34 : 24;
    const z = rearZ + 66 + i * (wMm + 8);
    box(g, [26, 15, wMm], [cx - height / 2 + 24, topY + 13, z], M.plastic(), '', true);
    box(g, [18, 6, 12], [cx - height / 2 + 24, topY + 23, z], M.dark());
    if (detail !== 'baja') for (let j = 0; j < (conn.kind === '12V-2x6' ? 6 : 4); j++)
      box(g, [4, 4, 4], [cx - height / 2 + 16 + (j % 2) * 14, topY + 21, z - wMm / 2 + 6 + Math.floor(j / 2) * 9], M.gold());
  });
  if (detail !== 'baja') {
    labelPlane(g, 'GPU', params.powerConnectors?.[0]?.label ?? 'PCIe',
      Math.min(110, len * .36), [cx, topY + 9, rearZ + len * .3], -Math.PI / 2, Math.PI / 2)
      .rotation.set(-Math.PI / 2, 0, Math.PI / 2);
    for (let i = 0; i < 5; i++)
      box(g, [height * .5, 4, 7], [cx, topY - thick * .3 - i * thick * .13, rearZ + len * .99], M.black());
  }
  // Soporte antisag en gráficas largas.
  if (len >= 290) {
    cyl(g, 6, Math.max(24, topY - thick - L.shroudTopMm), [cx - height / 3, (topY - thick + L.shroudTopMm) / 2, rearZ + len - 26], M.brushedDark(), [0, 0, 0], 14);
    box(g, [34, 7, 34], [cx - height / 3, L.shroudTopMm + 4, rearZ + len - 26], M.black());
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
    const spreader = () => params.colorName === 'white' ? M.silver()
      : params.colorName === 'grey' ? mat(0x69737d, .46, .6) : M.brushedDark();
    // PCB + disipador con ranuras y franja diagonal.
    box(g, [height * .92, 133, 3], [x + 2, L.cpu.yMm - 6, z], M.pcb());
    box(g, [height, 130, 7], [x, L.cpu.yMm - 6, z], spreader(), '', true);
    for (let j = 0; j < 6; j++) {
      const groove = box(g, [4, 16, 8], [x - height / 2 - 1, L.cpu.yMm - 54 + j * 21, z], M.dark());
      groove.rotation.z = .22;
    }
    const stripe = box(g, [3, 118, 3], [x - height / 2 - 2, L.cpu.yMm - 6, z], M.accent(params));
    stripe.rotation.z = .16;
    if (detail !== 'baja') for (let j = 0; j < 5; j++)
      box(g, [height * .8, 3, 9], [x, L.cpu.yMm - 48 + j * 24, z], M.black());
    // Difusor superior: luminoso solo si el nombre declara RGB.
    box(g, [height * .92, 9, 8], [x, L.cpu.yMm + 63, z], rgb ? M.glowCyan() : M.plastic()).raycast = () => {};
    if (rgb && detail !== 'baja') for (let j = 0; j < 4; j++)
      box(g, [height * .94, 10, 2], [x, L.cpu.yMm + 63, z - 3 + j * 2], M.plastic()).raycast = () => {};
    if (params.memory) labelPlane(g, params.memory,
      params.capacityGb ? Math.round(params.capacityGb / count) + ' GB' : '', 62,
      [x - height / 2 - 3, L.cpu.yMm - 18, z], -Math.PI / 2, Math.PI / 2);
    // Contactos dorados y clips DIMM.
    box(g, [10, 120, 4], [L.boardFaceXMm - 4, L.cpu.yMm - 6, z], M.gold());
    for (const s of [-1, 1]) box(g, [13, 15, 11], [x - 3, L.cpu.yMm + s * 72, z], M.plastic());
  }
  return tag(g, params, [L.boardFaceXMm - height, L.cpu.yMm + 86, L.ramSlotsZMmm + 26]);
}

function makeCooler(params, L, model, detail) {
  const g = new THREE.Group(); const { xMm: bx, yMm: cy, zMm: cz } = L.cpu;
  const rgb = params.traits?.includes('rgb');
  const white = params.colorName === 'white';
  if (params.kind === 'aio') {
    const len = params.dims.lengthMm ?? params.radiatorClass + 32;
    const width = params.dims.widthMm ?? 120;
    const thick = params.dims.thicknessMm ?? 27;
    const fanThick = params.dims.fanThicknessMm ?? 25;
    const size = params.radiatorClass;
    const top = L.aioMount !== 'front';
    // Bloque bomba: base, tapa circular/pantalla si el nombre la declara.
    box(g, [34, 76, 76], [bx - 30, cy, cz], M.plastic(), '', true);
    cyl(g, 30, 20, [bx - 54, cy, cz], white ? M.whitePlastic() : M.brushedDark(), [0, 0, Math.PI / 2], 32);
    if (params.traits?.includes('display')) {
      cyl(g, 24, 4, [bx - 65, cy, cz], mat(0x0d2733, .25, .2, {emissive: 0x12455c, emissiveIntensity: .8}), [0, 0, Math.PI / 2], 32);
      labelPlane(g, 'AIO', size + ' mm', 42, [bx - 68, cy, cz]);
    } else {
      const ring = new THREE.Mesh(sharedGeo('pumpRing', () => new THREE.TorusGeometry(.021, .0028, 8, 36)),
        rgb ? M.glowCyan() : M.accent(params));
      ring.rotation.y = Math.PI / 2; ring.position.set(mm(bx - 65), mm(cy), mm(cz));
      ring.raycast = () => {}; g.add(ring);
      cyl(g, 13, 4, [bx - 65, cy, cz], M.black(), [0, 0, Math.PI / 2], 24);
    }
    // Racores de tubo en la bomba.
    for (const dz of [16, 32]) cyl(g, 7, 18, [bx - 42, cy + 30, cz + dz], M.brushedDark(), [0, 0, .5], 14);
    let radCenter;
    const radiator = (center, horizontal) => {
      // Núcleo aleteado + tanques laterales + tornillos de ventilador.
      if (horizontal) {
        box(g, [width, thick, len], center, M.dark(), '', true);
        finStack(g, [width * .9, thick * .7, len * .92], [center[0], center[1] - thick * .18, center[2]],
          detail === 'baja' ? 10 : 22, 'z', M.silver());
        for (const s of [-1, 1]) box(g, [width, thick + 6, 20], [center[0], center[1], center[2] + s * (len / 2 - 10)], M.black(), '', true);
      } else {
        box(g, [width, len, thick], center, M.dark(), '', true);
        finStack(g, [width * .9, len * .92, thick * .7], [center[0], center[1], center[2] - thick * .18],
          detail === 'baja' ? 10 : 22, 'y', M.silver());
        for (const s of [-1, 1]) box(g, [width, 20, thick + 6], [center[0], center[1] + s * (len / 2 - 10), center[2]], M.black(), '', true);
      }
    };
    // Radiador y ventiladores en la posición con holgura calculada:
    // superior desplazado hacia el cristal (libra RAM y trasero),
    // frontal con fondo libre tras la gráfica y sobre el cubrefuente.
    const placements = placementsFor(model, L, 'aio-');
    const rad = placements[0].radiator;
    radiator(rad.centerMm, rad.horizontal);
    for (const placement of placements)
      placePlacement(g, placement, M.accent(params), M.glowCyan(), detail,
        { bladeColor: white ? 0xd6dce2 : 0x232a31 });
    radCenter = rad.centerMm;
    if (top) {
      const [x, y, z] = radCenter;
      tube(g, [[bx - 44, cy + 34, cz + 18], [bx - 92, cy + 88, cz + 84], [x - 20, y - 34, z - len / 4]], 9, M.cable());
      tube(g, [[bx - 40, cy + 30, cz + 34], [bx - 78, cy + 74, cz + 116], [x + 18, y - 34, z - len / 4 + 40]], 9, M.cableAccent());
      for (const dx of [-20, 18]) { cyl(g, 8, 22, [x + dx, y - 22, z - len / 4 + (dx > 0 ? 40 : 0)], M.brushedDark(), [0, 0, 0], 14); cyl(g, 9.5, 5, [x + dx, y - 30, z - len / 4 + (dx > 0 ? 40 : 0)], M.nickel(), [0, 0, 0], 14); }
    } else {
      const [, y, z] = radCenter;
      tube(g, [[bx - 44, cy + 34, cz + 18], [bx - 84, cy + 74, cz + 124], [-26, y + len / 4, z - 30]], 8.5, M.cable());
      tube(g, [[bx - 40, cy + 30, cz + 34], [bx - 68, cy + 62, cz + 154], [10, y + len / 4 - 38, z - 30]], 8.5, M.cableAccent());
    }
    return tag(g, params, [radCenter[0] - width / 2, radCenter[1] + 32, radCenter[2]]);
  }
  // Aire: perfil bajo down-draft si la altura documentada es <= 75 mm.
  const height = params.dims.heightMm ?? 155;
  if (params.profile === 'bajo' || height <= 75) {
    const cx = bx - height / 2 - 6;
    finStack(g, [height * .62, 96, 96], [cx + height * .14, cy, cz], detail === 'baja' ? 7 : 13, 'y', M.silver());
    box(g, [10, 104, 104], [bx - 14, cy, cz], M.copper(), '', true);
    for (const placement of placementsFor(model, L, 'cooler-low'))
      placePlacement(g, placement, M.accent(params), M.glowCyan(), detail,
        { bladeColor: white ? 0xd6dce2 : 0x232a31 });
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
  const fins = detail === 'baja' ? 9 : 19;
  finStack(g, [height * .8, finHeight, finDepth], [cx, cy, towerZ], fins, 'z',
    white ? M.silver() : M.brushedDark());
  for (const s of [-1, 1]) box(g, [height * .84, finHeight, 4], [cx, cy, towerZ + s * (finDepth / 2 + 2)],
    white ? M.whitePlastic() : M.dark(), '', true);
  box(g, [height * .86, 13, finDepth + 8], [cx, cy + finHeight / 2 + 7, towerZ],
    white ? M.whitePlastic() : M.brushedDark(), '', true);
  box(g, [height * .6, 4, 20], [cx, cy + finHeight / 2 + 15, towerZ],
    rgb ? M.glowCyan() : M.accent(params)).raycast = () => {};
  labelPlane(g, 'AIR', height + ' mm', 58, [cx - height * .44, cy + finHeight * .28, towerZ + finDepth / 2 + 5], 0);
  placePlacement(g, placement, M.accent(params), M.glowCyan(), detail,
    { bladeColor: white ? 0xd6dce2 : 0x232a31 });
  for (const dy of [-finHeight * .32, finHeight * .32])
    cyl(g, 2.2, finDepth + 30, [cx - height * .3, cy + dy, towerZ + 8], M.nickel(), [Math.PI / 2, 0, 0], 8);
  for (const dz of [-32, -11, 11, 32]) {
    const pipeZ = towerZ + dz * finDepth / 94;
    heatpipe(g, [[bx - 20, cy - finHeight / 2 - 2, cz + dz], [bx - 34, cy - 10, cz + dz],
      [cx + height * .18, cy + finHeight / 2 - 6, pipeZ]], 3.4);
    cyl(g, 5, 11, [cx + height * .18, cy + finHeight / 2 + 12, pipeZ], M.copper(), [0, 0, 0], 12);
  }
  box(g, [34, 13, 56], [bx - 18, cy - finHeight / 2 - 5, cz], M.copper(), '', true);
  box(g, [16, 70, 70], [bx - 10, cy, cz], M.plastic());
  return tag(g, params, [cx - height / 2, cy + finHeight / 2 + 28, cz]);
}

function makePsu(params, L, model, detail) {
  const g = new THREE.Group();
  const len = params.dims.lengthMm ?? 150;
  const width = params.dims.widthMm ?? 150;
  const height = params.dims.heightMm ?? 86;
  const cz = L.rearZMmm + 14 + len / 2;
  const cx = L.shell.widthMm / 2 - width / 2 - 12;
  const white = params.colorName === 'white';
  box(g, [width, height, len], [cx, 16 + height / 2, cz],
    white ? M.whitePlastic() : M.dark(), '', true);
  // Ventilador superior tras rejilla concéntrica + radios, dentro de la
  // carcasa (antes sobresalía sobre la tapa de la fuente).
  for (const placement of placementsFor(model, L, 'psu'))
    placePlacement(g, placement, M.accent(params), M.glowCyan(), detail);
  if (detail !== 'baja') {
    for (const rMm of [18, 30, 42, 54]) {
      if (rMm > width / 2 - 8) continue;
      const ringMesh = new THREE.Mesh(sharedGeo('grille' + rMm,
        () => new THREE.TorusGeometry(mm(rMm), .0016, 6, 40)), M.brushedDark());
      ringMesh.rotation.x = Math.PI / 2;
      ringMesh.position.set(mm(cx), mm(16 + height + 3), mm(cz));
      ringMesh.raycast = () => {}; g.add(ringMesh);
    }
    for (let i = 0; i < 4; i++) {
      const spoke = box(g, [width * .78, 3, 5], [cx, 16 + height + 3, cz], M.brushedDark());
      spoke.rotation.y = i * Math.PI / 4; spoke.raycast = () => {};
    }
  }
  // Lateral visible: etiqueta con potencia/eficiencia documentadas.
  labelPlane(g, (params.watts ?? '—') + ' W',
    [params.efficiency, params.modular].filter(Boolean).join(' · ') || params.form || '',
    Math.min(118, len * .78), [cx - width / 2 - 2, 16 + height * .52, cz]);
  for (const dz of [-len * .42, len * .42]) screw(g, [cx - width / 2 - 2, 16 + height * .85, cz + dz]);
  // Trasera: rejilla, toma IEC, interruptor y etiqueta.
  if (detail !== 'baja') for (let i = 0; i < 6; i++)
    box(g, [width * .62, 5, 4], [cx - width * .08, 28 + i * 11, cz - len / 2 - 2], M.black());
  box(g, [36, 30, 9], [cx + width * .3, 16 + height * .44, cz - len / 2 - 3], M.plastic(), '', true);
  box(g, [22, 18, 5], [cx + width * .3, 16 + height * .44, cz - len / 2 - 8], M.black());
  box(g, [22, 15, 9], [cx - width * .34, 16 + height * .44, cz - len / 2 - 3], M.dark(), '', true);
  box(g, [14, 8, 4], [cx - width * .34, 16 + height * .44, cz - len / 2 - 8], M.orange());
  // Frontal: sockets modulares solo si consta modular/semi; si no, mazo fijo.
  if (params.modular && params.modular !== 'no modular') {
    const rows = [[.68, 3], [.36, 4]];
    for (const [fy, n] of rows) for (let i = 0; i < n; i++) {
      box(g, [23, 14, 9], [cx - width / 2 + 28 + i * 33, 16 + height * fy, cz + len / 2 + 2], M.plastic(), '', true);
      box(g, [15, 7, 4], [cx - width / 2 + 28 + i * 33, 16 + height * fy, cz + len / 2 + 7], M.black());
    }
    if (detail !== 'baja') labelPlane(g, 'MODULAR', params.connectors?.join(' · ') ?? '',
      92, [cx, 16 + height * .88, cz + len / 2 + 3], 0);
  } else {
    cyl(g, 13, 16, [cx - width * .18, 16 + height * .5, cz + len / 2 + 6], M.plastic(), [Math.PI / 2, 0, 0], 18);
    if (detail !== 'baja') labelPlane(g, 'PSU', params.form ?? '', 64, [cx + width * .18, 16 + height * .5, cz + len / 2 + 3], 0);
  }
  return tag(g, params, [cx - width / 2, 34, cz - len / 2]);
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
      finStack(g, [5, 20, len * .8], [L.boardFaceXMm - 20, y, z + 3], 7, 'y', M.silver());
      box(g, [3, 4, len * .7], [L.boardFaceXMm - 23, y, z + 3], M.accent(params)).raycast = () => {};
    } else {
      for (let i = 0; i < 4; i++)
        box(g, [8, 15, 13], [L.boardFaceXMm - 11, y, z - len / 2 + 20 + i * (len - 34) / 3], M.plastic(), '', true);
      box(g, [8, 13, 13], [L.boardFaceXMm - 11, y, z + len / 2 - 12], M.black(), '', true); // controladora
      box(g, [3, 17, len * .58], [L.boardFaceXMm - 16, y, z + len * .08], M.silver());
    }
    labelPlane(g, params.capacity ?? 'M.2', params.storage ?? '', Math.min(64, len * .8),
      [L.boardFaceXMm - (heatsink ? 24 : 18), y, z + 2]);
    screw(g, [L.boardFaceXMm - 12, y, z + len / 2 + 5]);
    return tag(g, params, [L.boardFaceXMm - 24, y + 26, z]);
  }
  const is35 = params.kind === 'sata35';
  const w = params.dims.widthMm ?? 70, len = params.dims.lengthMm ?? 100, t = params.dims.thicknessMm ?? 7;
  const cz = L.frontZMmm - 96, cy = L.shroudTopMm + 16 + t / 2;
  box(g, [w, t + 9, len], [0, cy, cz], M.brushedDark(), '', true);
  box(g, [w * .84, 4, len * .84], [0, cy + t / 2 + 6, cz], M.silver(), '', true);
  labelPlane(g, params.capacity ?? 'SATA', params.storage ?? '', Math.min(82, len * .72),
    [-w / 2 - 2, cy, cz]);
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

const FACTORIES = {
  case: makeCase, board: makeBoard, cpu: makeCpu, gpu: makeGpu,
  ram: makeRam, cooler: makeCooler, psu: makePsu, ssd: makeStorage,
};

export function makePart(params, layout, model, detail = 'alta') {
  return FACTORIES[params.type](params, layout, model, detail);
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
    psu: [[150, 86, 150], [layout.shell.widthMm / 2 - 87, 59, layout.rearZMmm + 89]],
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

/* Libera geometrías/materiales propios; respeta texturas/geometrías compartidas. */
export function disposeObject(root) {
  root.traverse(o => {
    if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose();
    const materials = Array.isArray(o.material) ? o.material : [o.material];
    for (const material of materials) {
      if (!material) continue;
      for (const value of Object.values(material)) {
        if (value?.isTexture && !value.userData.shared) value.dispose();
      }
      material.dispose?.();
    }
  });
}

/* Cableado ordenado (petición expresa de Gabi): fundas oscuras pegadas a
 * pasacables y bordes de la bandeja, conectores alineados en ambos
 * extremos y bridas, sin cruces flotantes. Se reconstruye cuando cambia
 * fuente/placa/gráfica/SSD/caja.
 * Es genérico (el catálogo no documenta cables), pero está bien colocado:
 * ATX 24 pines, EPS CPU, PCIe de la gráfica, SATA, frontal y ventiladores. */
export function makeCables(layout, model, detail = 'alta') {
  const g = new THREE.Group();
  const L = layout;
  const psu = model.parts.psu, gpu = model.parts.gpu, board = model.parts.board;
  const ssd = model.parts.ssd, cooler = model.parts.cooler;
  const psuLen = psu?.dims.lengthMm ?? 150;
  const psuH = psu?.dims.heightMm ?? 86;
  const psuFrontZ = L.rearZMmm + 14 + psuLen;
  const psuTopY = 16 + psuH;
  const trayX = L.trayXMm - 6;
  const boardX = L.boardFaceXMm;
  const boardW = board?.dims.widthMm ?? 244;
  const boardH = board?.dims.heightMm ?? 305;
  const cable = (points, r, material) => tube(g, points, r, material);
  const connector = (size, pos, material = M.black()) => box(g, size, pos, material, '', true);
  // Brida/peine: agrupa la funda en un punto de la ruta ordenada.
  const tie = pos => box(g, [16, 16, 10], pos, M.dark());
  // Pasacables de la bandeja (coinciden con los de makeCase).
  const grommetZ = 58;
  const grommetY = i => 170 + i * 110;

  if (psu && board) {
    // ATX 24 pines: sockets de la fuente -> bajo el cubrefuente -> pasacables
    // central pegado a la bandeja -> borde frontal de la placa, sin flotar.
    const targetY = L.boardBottomMm + boardH * .52;
    const targetZ = L.boardRearZMmm + boardW - 14;
    for (let i = 0; i < (detail === 'baja' ? 2 : 4); i++) {
      const off = (i - 1.5) * 7;
      cable([
        [trayX - 40 + off, psuTopY - 22, psuFrontZ + 4],
        [trayX - 22 + off, L.shroudTopMm + 14, psuFrontZ + 38],
        [trayX - 10 + off, grommetY(1) - 40, grommetZ - 6],
        [trayX - 12 + off, grommetY(1) + 30, grommetZ],
        [boardX - 26, targetY + 34 + off * .6, targetZ + 26],
        [boardX - 16, targetY + off * .7, targetZ],
      ], 3.7, i % 2 ? M.cableAccent() : M.cable());
    }
    connector([18, 52, 14], [boardX - 12, targetY, targetZ]);
    connector([20, 16, 12], [trayX - 40, psuTopY - 22, psuFrontZ + 2]);
    if (detail !== 'baja') {
      tie([trayX - 14, grommetY(1) - 6, grommetZ - 2]);
      for (let i = 0; i < 3; i++) box(g, [30, 6, 16], [boardX - 32, targetY + 40 + i * 24, targetZ + 28 - i * 4], M.plastic());
      box(g, [30, 6, 16], [trayX - 16, grommetY(1) - 34, grommetZ - 4], M.plastic());
    }
    // EPS CPU 8 pines: pegado a la esquina trasera de la bandeja hasta arriba.
    cable([
      [trayX - 56, psuTopY - 30, psuFrontZ + 2],
      [trayX - 6, L.shroudTopMm + 34, L.rearZMmm + 52],
      [trayX - 2, L.boardBottomMm + boardH * .55, L.rearZMmm + 44],
      [trayX - 4, L.boardBottomMm + boardH - 26, L.rearZMmm + 42],
      [boardX - 14, L.boardBottomMm + boardH - 22, L.boardRearZMmm + 34],
    ], 3.8, M.cable());
    connector([16, 18, 22], [boardX - 12, L.boardBottomMm + boardH - 22, L.boardRearZMmm + 34]);
    connector([20, 14, 12], [trayX - 56, psuTopY - 30, psuFrontZ]);
  }
  if (psu && gpu && gpu.connector && gpu.connector !== 'none') {
    // PCIe / 12V-2x6: un mazo por conector documentado; sale del
    // cubrefuente, sube casi vertical y entra recto sin cruzar la gráfica.
    const gpuH = gpu.dims.heightMm ?? 125;
    const connX = boardX - gpuH + 38;
    const connY = L.gpuSlotYMm + 18;
    const conns = gpu.powerConnectors?.length ? gpu.powerConnectors : [{kind: gpu.connector}];
    conns.forEach((conn, i) => {
      const connZ = L.rearZMmm + 84 + i * 42;
      const wide = conn.kind === '12V-2x6';
      cable([
        [trayX - 72 + i * 18, psuTopY - 22, psuFrontZ + 4],
        [connX - 8 + i * 6, L.shroudTopMm + 12, psuFrontZ + 34],
        [connX - 5 + i * 5, L.shroudTopMm + 15, connZ + 30],
        [connX - 2 + i * 4, L.shroudTopMm + 80, connZ + 14],
        [connX + i * 3, connY + 46, connZ + 5],
        [connX + i * 3, connY + 12, connZ],
      ], wide ? 4.4 : 3.8, M.cable());
      cable([
        [trayX - 64 + i * 18, psuTopY - 32, psuFrontZ + 2],
        [connX + 5 + i * 5, L.shroudTopMm + 9, psuFrontZ + 28],
        [connX + 7 + i * 4, L.shroudTopMm + 11, connZ + 26],
        [connX + 8 + i * 3, L.shroudTopMm + 74, connZ + 11],
        [connX + 8 + i * 3, connY + 42, connZ + 5],
        [connX + 8 + i * 3, connY + 12, connZ + 4],
      ], 2.8, M.cableAccent());
      connector([22, 17, wide ? 34 : 24], [connX + 4 + i * 3, connY + 8, connZ]);
      connector([20, 16, 12], [trayX - 72 + i * 18, psuTopY - 22, psuFrontZ + 2]);
      if (detail !== 'baja') {
        tie([connX + 3 + i * 4, L.shroudTopMm + 58, connZ + 15]);
        box(g, [26, 6, wide ? 32 : 22], [connX + 3 + i * 3, connY + 36, connZ + 4], M.plastic()); // peine
        box(g, [26, 6, wide ? 32 : 22], [connX + 3 + i * 3, L.shroudTopMm + 86, connZ + 12], M.plastic());
      }
    });
  }
  if (psu && ssd && (ssd.kind === 'sata25' || ssd.kind === 'sata35')) {
    const cz = L.frontZMmm - 96, cy = L.shroudTopMm + 24;
    cable([[trayX - 52, psuTopY - 30, psuFrontZ + 2],
      [trayX - 26, L.shroudTopMm + 12, cz - 76],
      [trayX - 18, cy - 4, cz - 52], [34, cy, cz - 44]], 3.8, M.cable()); // alimentación SATA
    if (board) cable([[boardX - 10, L.boardBottomMm + 34, L.boardRearZMmm + boardW - 30],
      [trayX - 22, L.boardBottomMm + 30, cz - 104],
      [trayX - 16, cy + 4, cz - 58], [18, cy + 8, cz - 44]], 2.8, M.cableAccent()); // datos SATA
    connector([34, 10, 12], [26, cy, cz - 46]);
  }
  if (board) {
    // Frontal de la caja: mazo fino pegado al borde frontal de la bandeja.
    for (let i = 0; i < (detail === 'baja' ? 2 : 4); i++) {
      cable([
        [-L.shell.widthMm * .18 + i * 16, L.shell.heightMm - 14, L.frontZMmm - 54],
        [trayX - 24, L.shell.heightMm - 64 - i * 8, L.frontZMmm - 58],
        [trayX - 16, grommetY(2) + 20 - i * 8, grommetZ + 16],
        [trayX - 14, grommetY(0) + 30 - i * 8, grommetZ + 6],
        [boardX - 12, L.boardBottomMm + 26 + i * 12, L.boardRearZMmm + boardW - 44],
      ], 2, M.cable());
    }
    // Ventilador trasero y frontales a cabeceras, por los bordes.
    cable([[16, L.shell.heightMm - 104, L.rearZMmm + 46],
      [trayX - 14, L.shell.heightMm - 84, L.rearZMmm + 60],
      [boardX - 10, L.boardBottomMm + boardH - 48, L.boardRearZMmm + 58]], 2.2, M.cable());
    cable([[8, 196, L.frontZMmm - 48],
      [trayX - 18, 176, L.frontZMmm - 78],
      [trayX - 12, grommetY(0) - 18, grommetZ],
      [boardX - 10, L.boardBottomMm + 58, L.boardRearZMmm + boardW - 62]], 2.2, M.cable());
  }
  if (board && cooler?.kind === 'aio') {
    // Cable de bomba/ventiladores del AIO a la cabecera CPU_FAN, corto y pegado.
    cable([[boardX - 62, L.cpu.yMm + 30, L.cpu.zMm + 26],
      [boardX - 36, L.cpu.yMm + 58, L.cpu.zMm + 46],
      [boardX - 12, L.boardBottomMm + boardH - 34, L.cpu.zMm + 60]], 2.4, M.cable());
  }
  g.userData = {id: 'psu', label: 'Cableado', fidelity: 'ilustrativa', anchor: [0, .2, 0], cables: true};
  // No interactivo: antes cada cable etiquetaba como «fuente» y un clic
  // sobre un cable ATX seleccionaba la fuente en vez de la pieza detrás.
  g.traverse(o => { o.raycast = () => {}; });
  return g;
}
