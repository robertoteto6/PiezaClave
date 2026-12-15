// Catálogo completo de modelos documentados. No es un feed de tiendas.
import cpuData from './real-cpu-data.js?v=3.25';
import gpuData from './real-gpu-data.js?v=3.25';
import platformData,{boardCpuEvidence,connectionSpecs as platformConnectionSpecs,sharedSlots as platformSharedSlots} from './real-platform-data.js?v=3.25';
import enclosureData,{connectionSpecs as enclosureConnectionSpecs} from './real-enclosure-data.js?v=3.25';
import {realImages} from './real-image-data.js?v=3.25';
import {
  realProducts as coreProducts,
  registerCatalogChunk,
  registerCatalogImages
} from './real-catalog-core.js?v=3.25';

registerCatalogChunk('cpu',cpuData);
registerCatalogChunk('gpu',gpuData);
registerCatalogChunk('platform',platformData,boardCpuEvidence,{connectionSpecs:platformConnectionSpecs,sharedSlots:platformSharedSlots});
registerCatalogChunk('enclosure',enclosureData,undefined,{connectionSpecs:enclosureConnectionSpecs});
registerCatalogImages(realImages);

export const realProducts=coreProducts;
export {
  realCheckedOn,
  realStarter,
  realPresets,
  realById,
  realBrands,
  emptySlot,
  secondaryStorageSlot,
  realBuildSlots,
  hasSecondaryStorage,
  realSlotsFor,
  normalizeRealSelection,
  gpuPowerEvidence,
  realBiosEvidence,
  realPsuCaseLimits,
  formatRealMm,
  realClearances,
  realClearanceLabel,
  realChecks,
  realCandidateChecker,
  realCompareLimit,
  formatLaunchPrice,
  powerLineForPart,
  realSpecRows,
  realCardRows,
  realDetailRows,
  realComparison,
  realShoppingList,
  realMarkdownList,
  realPageSize,
  realEras,
  nominalStorageGb,
  filterRealParts,
  realBuildParam,
  parseRealBuildCode,
  serializeRealBuildCode,
  realBuildFileLimit,
  serializeRealBuildFile,
  parseRealBuildFile,
  realBuildDiff,
  normalizeRealSavedBuilds,
  catalogBuildUrl,
  realCompareParam,
  parseRealCompareCode,
  catalogComparisonUrl,
  catalogPartUrl,
  previewPartChange,
  groupRealFamilies,
  typeToCatalogChunk,
  catalogChunks,
  registerCatalogParts,
  registerCatalogChunk,
  registerCatalogImages,
  isChunkLoaded,
  isFullCatalogLoaded,
  isImagesLoaded,
  isTypeLoaded,
  loadCatalogChunk,
  loadCatalogForType,
  loadFullCatalog
} from './real-catalog-core.js?v=3.25';
