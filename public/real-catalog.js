// Catálogo completo de modelos documentados. No es un feed de tiendas.
import cpuData from './real-cpu-data.js?v=3.49';
import gpuData from './real-gpu-data.js?v=3.49';
import boardData,{boardCpuEvidence,connectionSpecs as boardConnectionSpecs,sharedSlots as boardSharedSlots} from './real-board-data.js?v=3.49';
import ramData from './real-ram-data.js?v=3.49';
import ssdData from './real-ssd-data.js?v=3.49';
import psuData from './real-psu-data.js?v=3.49';
import caseData,{connectionSpecs as caseConnectionSpecs} from './real-case-data.js?v=3.49';
import coolerData from './real-cooler-data.js?v=3.49';
import {realImages} from './real-image-data.js?v=3.49';
import {withCovers} from './photo-covers.js?v=3.49';
import {specOverlay20261229} from './real-spec-overlay-2026-12-29.js?v=3.49';
import {specOverlay20261229Tarde} from './real-spec-overlay-2026-12-29-tarde.js?v=3.49';
import {
  realProducts as coreProducts,
  registerCatalogChunk,
  registerCatalogImages
} from './real-catalog-core.js?v=3.49';

export {realMarkdownList,realShoppingList} from './build-text.js?v=3.49';
export {parseRealBuildFile,realBuildFileLimit,serializeRealBuildFile} from './build-file-view.js?v=3.49';

registerCatalogChunk('cpu',cpuData);
registerCatalogChunk('gpu',gpuData);
registerCatalogChunk('board',boardData,boardCpuEvidence,{connectionSpecs:boardConnectionSpecs,sharedSlots:boardSharedSlots});
registerCatalogChunk('ram',ramData);
registerCatalogChunk('ssd',ssdData);
registerCatalogChunk('psu',psuData);
registerCatalogChunk('case',caseData,undefined,{connectionSpecs:caseConnectionSpecs});
registerCatalogChunk('cooler',coolerData);
registerCatalogImages(withCovers(realImages));

for(const p of coreProducts){const o={...specOverlay20261229[p.id],...specOverlay20261229Tarde[p.id]};if(o){p.spec=p.spec||{};for(const [k,v] of Object.entries(o)){if(k.startsWith('__')){if(p[k.slice(2)]===undefined)p[k.slice(2)]=v;}else if(p.spec[k]===undefined)p.spec[k]=v;}}}
export const realProducts=coreProducts;
export {
  realCheckedOn,
  realStarter,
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
  realCardRows,
  realDetailRows,
  realComparison,
  realPageSize,
  realEras,
  nominalStorageGb,
  filterRealParts,
  realBuildParam,
  parseRealBuildCode,
  serializeRealBuildCode,
  realBuildDiff,
  normalizeRealSavedBuilds,
  catalogBuildUrl,
  realCompareParam,
  parseRealCompareCode,
  catalogComparisonUrl,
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
} from './real-catalog-core.js?v=3.49';
