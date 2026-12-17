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
// - mountStudio(root, {catalog}): aplicación 3D Studio (NS014) con
//   espacios Montaje/Estética/Inspección/Presupuesto; el proveedor de
//   catálogo es sustituible (experimentalCatalog hoy, catálogo real
//   mañana) sin tocar la interfaz.
// - compileOfficialRegistry/compileCommercialRegistry/registryForLod/
//   inspectCandidate/packOfficialLevel (NS013/PCM-021): registro de
//   modelos oficiales separado del experimental; hoy vacío. Para uso
//   comercial: createViewer(el, {mode:'commercial', territory,
//   officialRegistry, viewerCommit}).
export const BUILDER3D_API_VERSION = '1.3.0';
export { createViewer } from './viewer.js';
export { selectionToModel, clearanceHud, BUILDER3D_LABELS } from './adapter.js';
export { setupBuilder3d } from './integration.js';
export { publicationGate, deploymentGate, assertAssetUsable } from './rights.js';
export { compileOfficialRegistry, compileCommercialRegistry, registryForLod,
  inspectCandidate, packOfficialLevel, OFFICIAL_RELEASES, OFFICIAL_CATALOG,
  OFFICIAL_RIGHTS } from './official.js';
export { mountStudio } from './studio/studio.js';
export { experimentalCatalog, createCatalogProvider, STUDIO_TEMPLATES } from './studio/catalog.js';

// NS024 (ABS-013): shell móvil de una escena/un almacén tras bandera
// reversible, helpers puros de Studio reexportados por la fachada
// (antes importados directos en el prototipo) y FramePolicy.
export { mountMobileShell, mobileShellEnabled, budgetSummary,
  MOBILE_SHELL_FLAG_KEY } from './studio/mobile-shell.js';
export { createStudioState, clearancesFor, decodeBuild, encodeBuild,
  saveLocal, loadLocal } from './studio/state.js';
export { assessCandidate, searchParts } from './studio/catalog.js';
export { createFramePolicy, createAssetCache, dprForBudget,
  frameWindowStats } from './studio/frame-policy.js';
