// Marathon NS010: regresión del controlador automático de calidad.
// Auto→auto no debe resetear la resolución dinámica ni reconstruir dos veces.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const viewer = readFileSync(new URL('../public/builder3d/viewer.js', import.meta.url), 'utf8');

test('setQuality auto→auto conserva qualityFactor adaptado', () => {
  assert.match(viewer, /if \(!\(value === 'auto' && wasAuto\)\)\s*\n\s*qualityFactor =/);
});

test('controlador automático no duplica rebuildForQuality tras setQuality', () => {
  const block = viewer.slice(viewer.indexOf('nextAutoQuality(autoLevel'));
  assert.doesNotMatch(block.slice(0, 600), /setQuality\('auto'\);\s*\n\s*rebuildForQuality/);
});

test('setQuality solo recompila materiales si cambian las sombras', () => {
  assert.match(viewer, /const shadowsWereEnabled = renderer\.shadowMap\.enabled;/);
  assert.match(viewer, /if \(renderer\.shadowMap\.enabled !== shadowsWereEnabled\)/);
  assert.doesNotMatch(viewer, /applyQualityLevel\(\);\s*\n\s*scene\.traverse/);
});

test('updateLabels cachea texto y tamaño de etiqueta por chip', () => {
  assert.match(viewer, /chip\.dataset\.labelText !== labelKey/);
  assert.doesNotMatch(viewer, /cw: Math\.min\(chip\.offsetWidth/);
});

test('volver de pestaña oculta no degrada la calidad automática', () => {
  assert.match(viewer, /if \(!visible \|\| document\.hidden \|\| lost\) \{[\s\S]{0,300}lastFrame = lastFps = performance\.now\(\); frames = 0;/);
});

test('contexto restaurado marca también materiales en array', () => {
  assert.match(viewer, /webglcontextrestored[\s\S]{0,300}\[\]\.concat\(o\.material \?\? \[\]\)/);
  assert.doesNotMatch(viewer, /o\.material\.needsUpdate/);
});

const models = readFileSync(new URL('../public/builder3d/models.js', import.meta.url), 'utf8');

test('descargas GLB simultáneas del mismo activo se deduplican', () => {
  assert.match(models, /const inFlight = new Map\(\);/);
  assert.match(models, /let flight = inFlight\.get\(entry\.sha256\);/);
  assert.match(models, /if \(--flight\.refs === 0\) flight\.controller\.abort\(\);/);
});

test('clonar ventiladores no depende de seguir en la caché LRU', () => {
  assert.match(models, /clone: item => localFromGlb\(item\.parsed,/);
  assert.doesNotMatch(models, /Activo no cacheado para clonar/);
});

test('cerrar el visor libera la caché GLB y auto adapta con ventiladores', () => {
  assert.match(viewer, /disposeShared\(\); clearGlbCache\(\);/);
  assert.match(viewer, /animating \|\| pointers\.size \|\| continuous/);
});

const components = readFileSync(new URL('../public/builder3d/components.js', import.meta.url), 'utf8');

test('cambio de LOD conserva anclajes reales y no reconstruye cables si no cambian', () => {
  assert.match(viewer, /replaceType\(type, false, \{ preservePorts: true \}\)/);
  assert.match(viewer, /if \(!preservePorts\) delete renderedPorts\[type\];/);
  assert.match(viewer, /const portsBefore = JSON\.stringify\(renderedPorts\[type\] \?\? null\);/);
  // NS019 ciclo137: solo gpu/cooler alimentan cablePlan.
  assert.match(viewer, /\(type === 'gpu' \|\| type === 'cooler'\) &&\s+JSON\.stringify\(renderedPorts\[type\] \?\? null\) !== portsBefore\)\s+scheduleRebuildCables\(\);/);
});

test('sustitución rápida no deja pendiente ni rechazo de la pieza anterior', () => {
  assert.match(viewer, /if \(!params \|\| !requestedGlbAssets\(params\.id, currentLod\(\), activeRegistry\(currentLod\(\)\)\)\.length\) \{/);
  assert.match(viewer, /glbPending\.delete\(type\); delete glbRejections\[type\];/);
  assert.match(viewer, /onReject: reason => \{ if \(glbTokens\.get\(type\) === token\) glbRejections\[type\] = reason; \}/);
});

test('disposeObject deduplica recursos compartidos y fusionar no libera material en uso', () => {
  assert.match(components, /const seen = new Set\(\);/);
  assert.match(components, /if \(o\.geometry && !o\.geometry\.userData\.shared && once\(o\.geometry\)\)/);
  assert.match(components, /function releaseMaterial\(refs, material\)/);
  assert.match(components, /releaseMaterial\(refs, mesh\.material\);/);
  assert.doesNotMatch(components, /disposed\.add\(mesh\.material\)/);
});

test('destroy sale de pantalla completa/inmersivo y no deja el panel atrapado', () => {
  // Cerrar en inmersivo (iPhone, sin Fullscreen API) dejaba
  // .b3d-immersive (fixed, inset 0, z-index 999) sobre el panel ya
  // destruido, tapando la página y heredándose al reabrir; en
  // fullscreen real el panel quedaba en pantalla completa vacío.
  const destroy = viewer.slice(viewer.indexOf('function destroy()'));
  assert.match(destroy.slice(0, 900),
    /fullscreenTarget\.classList\.remove\('b3d-immersive'\)/);
  assert.match(destroy.slice(0, 900),
    /if \(document\.fullscreenElement === fullscreenTarget\)/);
  assert.match(destroy.slice(0, 900), /document\.exitFullscreen\(\)/);
  // Un único objetivo compartido entre el botón y destroy().
  assert.match(viewer, /const fullscreenTarget = options\.fullscreenTarget \?\? container;/);
  assert.doesNotMatch(viewer, /const target = options\.fullscreenTarget/);
});

test('resaltado de selección restaura materiales compartidos y en array una sola vez', () => {
  // components.js comparte instancias de material entre las mallas de una
  // pieza (materialCache por makePart) y los GLB pueden traer material en
  // array. Guardar el emisivo original por malla hacía que la segunda
  // malla registrara como "original" el emisivo ya resaltado, y al
  // deseleccionar la última restauración dejaba la pieza teñida para
  // siempre; los materiales en array ni siquiera se resaltaban.
  assert.match(viewer, /let highlighted = \[\];/);
  assert.match(viewer, /for \(const \{ material, emissive, emissiveIntensity \} of highlighted\)/);
  assert.match(viewer, /const seen = new Set\(\);\s*\n\s*selectedObj\.traverse/);
  assert.match(viewer, /for \(const material of \[\]\.concat\(o\.material \?\? \[\]\)\)/);
  assert.match(viewer, /if \(!material\?\.emissive \|\| seen\.has\(material\)\) continue;/);
  assert.doesNotMatch(viewer, /oldEmissive/);
});

test('muestra PCM-017: obstáculo del conector GPU sigue el ancla GLB renderizada', () => {
  // Con pro_triple316 la ruta se asentaba en el puerto real del GLB
  // pero el obstáculo gpu-connector-0 seguía en la posición
  // procedural: la ruta colisionaba con una caja fantasma y el cable
  // GPU se omitía (17 rutas/1 omitida -> 17/0 tras el arreglo).
  const adapter = readFileSync(new URL('../public/builder3d/adapter.js', import.meta.url), 'utf8');
  assert.match(adapter, /gpuPowerPorts\(P\.gpu, L, renderedPorts\?\.gpu\)/);
  assert.match(adapter, /fanObstacleBoxes\(model, L, renderedPorts\)/);
  assert.match(adapter, /cableObstacles\(model, L, renderedPorts\)/);
  // NS014: la muestra vive en el catálogo Studio y el enlace legacy
  // ?preset=muestra017 sigue resolviendo a la plantilla gaming.
  const catalog = readFileSync(new URL('../public/builder3d/studio/catalog.js', import.meta.url), 'utf8');
  assert.match(catalog, /muestra017: 'gaming'/);
  assert.match(catalog, /ejemplo-gpu-316-pro-glb/);
  assert.match(catalog, /ejemplo-ram-pro017-glb/);
});
