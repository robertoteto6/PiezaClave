// Interfaz pública versionada del visor 3D (NS012).
//
// Único punto de entrada para la futura integración con la web principal
// (desplegable/apartado de Roberto): importar desde aquí, nunca de los
// módulos internos. Cambios incompatibles suben la versión mayor.
//
// - createViewer(container, {model, ...}): motor autónomo del laboratorio.
// - selectionToModel(selection, getPart, clearances): adaptador catálogo→modelo.
// - setupBuilder3d({getSelection, getPart, getClearances, getChecks,
//   onLocateSlot}): enganche de referencia con el configurador (ver
//   docs/builder3d/INTEGRATION-PATCH.md; no se carga en la web principal
//   hasta la integración acordada).
// - publicationGate/deploymentGate: controles de licencia NS011; la
//   separación no los elude, el cargador los aplica antes de red/caché.
export const BUILDER3D_API_VERSION = '1.0.0';
export { createViewer } from './viewer.js';
export { selectionToModel, clearanceHud, BUILDER3D_LABELS } from './adapter.js';
export { setupBuilder3d } from './integration.js';
export { publicationGate, deploymentGate, assertAssetUsable } from './rights.js';
