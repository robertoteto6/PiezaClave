import {slotPartType} from './builder-common.js?v=3.49';
import {
  groupRealFamilies,
  realById,
  realBrands,
  realPageSize,
  filterRealParts,
  realPsuCaseLimits,
  formatRealMm,
  isTypeLoaded
} from './real-catalog-core.js?v=3.49';
import {priceOrderKeys} from './price-view.js?v=3.49';
import {trackEvent} from './analytics.js?v=3.49';
import {$, node} from './dom-utils.js?v=3.49';

// Filtros del catálogo: controles por categoría, filtros activos, ajuste a mi
// montaje, paginación y resultados. app.js guarda la selección, carga el
// catálogo y decide qué ficha llega por enlace.
export function createCatalogFilters({
  online,
  eur,
  grid,
  search,
  category,
  partName,
  getChosen,
  getCheckCandidate,
  getReplacementType,
  forgetAlternativeDraft,
  clearCatalogFilters,
  getCatalogLoadError,
  getCards,
  showSelection,
  prefetchCatalog,
  setCatalogOpen,
  markFilterTouched,
  clearSharedPartParam
}) {
  const advanced = $('#real-advanced'),
    advancedToggle = $('#real-advanced-toggle'),
    advancedCount = $('#real-advanced-count'),
    technical = $('#real-technical');
  advanced.open = document.defaultView?.matchMedia?.('(min-width: 701px)').matches ?? true;
  // The original controls remain the source of values for filtering and saved searches.
  const partFilterChoices = new Map();
  const partFilterLabels = {
    storage: {
      '': 'Todas',
      nvme: 'NVMe',
      'nvme-2230': 'NVMe 2230',
      'nvme-2242': 'NVMe 2242',
      'sata-25': 'SATA 2,5″',
      'sata-35': 'SATA 3,5″'
    },
    'storage-capacity': {'': 'Sin mínimo'},
    'psu-form': {'': 'Cualquiera'},
    'psu-watts': {'': 'Sin mínimo'},
    'psu-case': {'': 'Sin límite de caja'},
    'board-socket': {'': 'Cualquiera'},
    'board-memory': {'': 'Cualquiera'},
    'board-form': {'': 'Cualquiera', case: 'Admitido por mi caja'},
    'ram-generation': {'': 'Cualquiera'},
    'ram-capacity': {'': 'Sin mínimo'},
    'ram-modules': {'': 'Cualquiera'},
    'cooling-kind': {'': 'Cualquiera', liquid: 'Líquida AIO'},
    'radiator-size': {'': 'Cualquiera'},
    'case-board': {'': 'Cualquiera'},
    'gpu-vram': {'': 'Cualquiera'},
    'gpu-connector': {'': 'Cualquiera', none: 'Sin cable', unknown: 'No documentado'},
    compatible: {'': 'Todas', warn: 'Sin conflictos', strict: 'Sin conflictos ni avisos'}
  };
  for (const [key, shortLabels] of Object.entries(partFilterLabels)) {
    const select = $('#real-' + key),
      label = select.closest('label');
    const title = [...label.childNodes]
      .filter(n => n.nodeType === 3)
      .map(n => n.textContent)
      .join('')
      .trim();
    const group = node('div', '', 'real-filter-choices'),
      heading = node('span', title, 'real-filter-choice-title');
    group.id = label.id;
    group.hidden = label.hidden;
    group.setAttribute('role', 'radiogroup');
    heading.id = select.id + '-choice-label';
    group.setAttribute('aria-labelledby', heading.id);
    const description = select.getAttribute('aria-describedby');
    if (description) group.setAttribute('aria-describedby', description);
    const choices = node('div', '', 'real-filter-choice-list');
    const entries = [...select.options].map(option => {
      const pill = node('label', '', 'real-filter-choice');
      const radio = node('input'),
        copy = node('span');
      radio.type = 'radio';
      radio.name = select.id + '-choice';
      radio.value = option.value;
      radio.addEventListener('change', () => {
        if (!radio.checked) return;
        select.value = radio.value;
        resetPage();
      });
      pill.append(radio, copy);
      choices.append(pill);
      return {option, radio, copy};
    });
    select.hidden = true;
    group.append(heading, choices, select);
    label.replaceWith(group);
    partFilterChoices.set(select, {entries, shortLabels});
  }
  const searchPlaceholders = {
    '': 'Ej. RTX 5070',
    cpu: 'Ej. Ryzen 7 9700X',
    gpu: 'Ej. RTX 5070',
    board: 'Ej. B850',
    ram: 'Ej. DDR5 32 GB',
    ssd: 'Ej. 990 PRO',
    psu: 'Ej. RM750e',
    case: 'Ej. Pure Base',
    cooler: 'Ej. Pure Rock'
  };
  function syncPartFilterChoices() {
    for (const {entries, shortLabels} of partFilterChoices.values()) {
      for (const {option, radio, copy} of entries) {
        radio.checked = option.selected;
        radio.disabled = option.disabled;
        const full = option.textContent.trim();
        const short = Object.hasOwn(shortLabels, option.value) ? shortLabels[option.value] : full.replace(/ o más$/, '+');
        if (copy.textContent !== short) copy.textContent = short;
      }
    }
  }
  function partFilterFocus(control) {
    return partFilterChoices.get(control)?.entries.find(({radio}) => radio.checked && !radio.disabled)?.radio ?? control;
  }
  const storage = $('#real-storage'),
    storageFilter = $('#real-storage-filter');
  const storageCapacity = $('#real-storage-capacity'),
    storageCapacityFilter = $('#real-storage-capacity-filter');
  const psuForm = $('#real-psu-form'),
    psuWatts = $('#real-psu-watts');
  const psuLength = $('#real-psu-length'),
    psuCase = $('#real-psu-case');
  const psuFilterElements = [
    '#real-psu-form-filter',
    '#real-psu-watts-filter',
    '#real-psu-length-filter',
    '#real-psu-case-filter',
    '#real-psu-fit-note'
  ].map($);
  const boardSocket = $('#real-board-socket'),
    boardMemory = $('#real-board-memory'),
    boardForm = $('#real-board-form');
  const boardFit = $('#real-board-build-fit'),
    boardFitAction = $('#real-board-build-action');
  const boardFilterElements = [
    '#real-board-socket-filter',
    '#real-board-memory-filter',
    '#real-board-form-filter',
    '#real-board-filter-note'
  ].map($);
  const ramGeneration = $('#real-ram-generation'),
    ramCapacity = $('#real-ram-capacity'),
    ramModules = $('#real-ram-modules'),
    ramHeight = $('#real-ram-height');
  const ramFitAction = $('#real-ram-fit-action'),
    ramFit = $('#real-ram-fit');
  const ramFilterElements = [
    '#real-ram-generation-filter',
    '#real-ram-capacity-filter',
    '#real-ram-modules-filter',
    '#real-ram-height-filter',
    '#real-ram-filter-note'
  ].map($);
  const coolingKind = $('#real-cooling-kind'),
    coolerHeight = $('#real-cooler-height'),
    radiatorSize = $('#real-radiator-size');
  const coolingKindFilter = $('#real-cooling-kind-filter'),
    coolerHeightFilter = $('#real-cooler-height-filter');
  const radiatorFilters = ['#real-radiator-size-filter', '#real-radiator-size-note'].map($);
  const coolerCaseAction = $('#real-cooler-case-action'),
    coolerCaseLimit = $('#real-cooler-case-limit'),
    coolerHeightNote = $('#real-cooler-height-note');
  const caseBoard = $('#real-case-board'),
    caseGpu = $('#real-case-gpu');
  const caseBuildAction = $('#real-case-build-action'),
    caseBuildFit = $('#real-case-build-fit');
  const caseFilterElements = ['#real-case-board-filter', '#real-case-gpu-filter', '#real-case-filter-note'].map($);
  const gpuLength = $('#real-gpu-length'),
    gpuConnector = $('#real-gpu-connector'),
    gpuVram = $('#real-gpu-vram'),
    offer = $('#real-offer'),
    maxPrice = $('#real-max-price');
  offer.closest('label').hidden = !online;
  maxPrice.closest('label').hidden = !online;
  const gpuCaseAction = $('#real-gpu-case-action'),
    gpuCaseLimit = $('#real-gpu-case-limit');
  const gpuFilterElements = ['#real-gpu-vram-filter', '#real-gpu-length-filter', '#real-gpu-connector-filter', '#real-gpu-filter-note'].map(
    $
  );
  const brand = $('#real-brand'),
    era = $('#real-era'),
    selectable = $('#real-selectable'),
    compatible = $('#real-compatible'),
    order = $('#real-order');
  let page = 1;
  // Lee frases («gráfica barata») igual que el buscador de la cabecera.
  let help = null,
    helpLoad = null;
  function readSearch() {
    const query = search.value.trim();
    if (!query) return null;
    if (help) {
      const read = help.understood(query, category.value, getCheckCandidate());
      return read.changed ? read : null;
    }
    loadHelp();
    return null;
  }
  function loadHelp() {
    return (helpLoad ??= import('./search-help.js?v=3.49')
      .then(m => {
        help = m.createSearchHelp({partName, prefetchCatalog});
        // Un modelo ya está bien: no se repinta lo que se mira.
        if (!grid.childElementCount || readSearch()) showParts();
      })
      .catch(() => {
        helpLoad = null;
      }));
  }
  function syncBrandOptions() {
    const current = brand.value;
    const all = node('option', 'Todas las marcas');
    all.value = '';
    brand.replaceChildren(
      all,
      ...realBrands.map(name => {
        const option = node('option', name);
        option.value = name;
        return option;
      })
    );
    if (current && realBrands.includes(current)) brand.value = current;
  }
  syncBrandOptions();
  const clear = $('#real-clear'),
    results = $('#real-results'),
    emptyAction = $('#real-empty-action');
  let lastEmptyAnalytics = '',
    lastSearchAnalytics = '';
  const paging = $('#real-paging'),
    pageLabel = $('#real-page-label');
  const backToSearch = $('#real-back-to-search');
  const pagers = [paging, $('#real-paging-bottom')].map(nav => ({
    nav,
    label: nav.querySelector('[data-page-label]'),
    previous: nav.querySelector('[data-page-step="-1"]'),
    next: nav.querySelector('[data-page-step="1"]')
  }));
  const filterPanel = $('#real-active-filters'),
    filterChips = $('#real-filter-chips'),
    activeFilterCount = $('#real-active-filters-count');
  const defaultAlternativeCompatibility = 'warn';
  const fields = {
    storage,
    storageCapacity,
    psuForm,
    psuWatts,
    psuLength,
    psuCase,
    boardSocket,
    boardMemory,
    boardForm,
    ramGeneration,
    ramCapacity,
    ramModules,
    ramHeight,
    caseBoard,
    caseGpu,
    coolingKind,
    coolerHeight,
    radiatorSize,
    gpuLength,
    gpuConnector,
    gpuVram,
    maxPrice
  };
  const technicalFilterFields = Object.values(fields);
  const catalogFilterFields = [search, ...technicalFilterFields, brand, era, compatible, order, offer];
  let emptyTechnicalField = null;
  const cleanTechnical = $('#real-filter-clear-technical'),
    filterDone = $('#real-filter-done'),
    filterDoneCount = $('#real-filter-done-count');
  function readCatalogDraft() {
    return {page, values: catalogFilterFields.map(field => field.value), selectable: selectable.checked, advancedOpen: advanced.open};
  }
  function applyCatalogDraft(draft) {
    page = draft.page;
    advanced.open = draft.advancedOpen;
    catalogFilterFields.forEach((field, index) => {
      field.value = draft.values[index] ?? '';
    });
    selectable.checked = draft.selectable;
  }
  const isReplacing = () => Boolean(getReplacementType()) && category.value === slotPartType(getReplacementType());
  function startAlternativeFilters() {
    page = 1;
    compatible.value = defaultAlternativeCompatibility;
    advanced.open = false;
  }
  function boardBuildRequirements() {
    const socket = realById.get(getChosen().cpu)?.spec?.socket;
    const memory = realById.get(getChosen().ram)?.spec?.memory;
    const forms = (realById.get(getChosen().case)?.spec?.forms ?? []).filter(form => ['ATX', 'mATX', 'Mini-ITX'].includes(form));
    return {
      socket: [...boardSocket.options].some(option => option.value === socket) ? socket : '',
      memory: [...boardMemory.options].some(option => option.value === memory) ? memory : '',
      forms
    };
  }
  function caseBuildRequirements() {
    const form = realById.get(getChosen().board)?.spec?.form;
    const length = realById.get(getChosen().gpu)?.spec?.length;
    return {
      board: [...caseBoard.options].some(option => option.value === form) ? form : '',
      gpu: Number.isFinite(length) && length >= 1 ? length : null
    };
  }
  function coolerRamLimit() {
    const limit = realById.get(getChosen().cooler)?.spec?.ramMax;
    return Number.isFinite(limit) && limit >= 1 ? limit : null;
  }
  function caseCoolerLimit() {
    const limit = realById.get(getChosen().case)?.spec?.maxCooler;
    return Number.isFinite(limit) && limit > 0 ? limit : null;
  }
  function caseGpuLimit() {
    const limit = realById.get(getChosen().case)?.spec?.maxGpu;
    return Number.isFinite(limit) && limit > 0 ? limit : null;
  }
  function showFitActions() {
    const caseLimit = category.value === 'gpu' ? caseGpuLimit() : null;
    gpuCaseAction.hidden = caseLimit === null;
    const coolerLimit = category.value === 'cooler' && coolingKind.value !== 'liquid' ? caseCoolerLimit() : null;
    coolerCaseAction.hidden = coolerLimit === null;
    coolerHeightNote.hidden = coolerHeightFilter.hidden && coolerCaseAction.hidden;
    if (coolerLimit !== null) coolerCaseLimit.textContent = 'Usar el límite de altura de mi caja: ' + formatRealMm(coolerLimit);
    const ramLimit = category.value === 'ram' ? coolerRamLimit() : null;
    ramFitAction.hidden = ramLimit === null;
    if (ramLimit !== null) ramFit.textContent = 'Usar el límite de serie de la refrigeración: ' + formatRealMm(ramLimit);
    const {board, gpu} = caseBuildRequirements();
    caseBuildAction.hidden = category.value !== 'case' || (!board && gpu === null);
    if (caseLimit !== null) gpuCaseLimit.textContent = 'Usar el límite nominal de mi caja: ' + formatRealMm(caseLimit);
  }
  function showActiveFilters() {
    const replacing = isReplacing();
    const opt = c => c.value && (c.selectedOptions[0]?.textContent ?? '');
    const mm = c => (c.valueAsNumber >= 1 ? formatRealMm(c.valueAsNumber) : '');
    const descriptors = [
      [search, 'Búsqueda', search.value.trim()],
      [category, 'Tipo', !replacing && opt(category)],
      [storage, 'Interfaz', opt(storage)],
      [storageCapacity, 'Capacidad', opt(storageCapacity)],
      [psuForm, 'Formato de fuente', opt(psuForm)],
      [psuWatts, 'Potencia nominal', opt(psuWatts)],
      [psuLength, 'Longitud de fuente', mm(psuLength)],
      [psuCase, 'Caja de mi PC', opt(psuCase)],
      [gpuLength, 'Longitud máxima', mm(gpuLength)],
      [boardSocket, 'Socket de placa', opt(boardSocket)],
      [boardMemory, 'Memoria de placa', opt(boardMemory)],
      [boardForm, 'Formato de placa', opt(boardForm)],
      [ramGeneration, 'Generación de RAM', opt(ramGeneration)],
      [ramCapacity, 'Capacidad de RAM', opt(ramCapacity)],
      [ramModules, 'Módulos de RAM', opt(ramModules)],
      [ramHeight, 'Altura de RAM', mm(ramHeight)],
      [coolingKind, 'Refrigeración', opt(coolingKind)],
      [coolerHeight, 'Altura de serie', mm(coolerHeight)],
      [radiatorSize, 'Radiador', opt(radiatorSize)],
      [caseBoard, 'Placa admitida', opt(caseBoard)],
      [caseGpu, 'Hueco mínimo para gráfica', mm(caseGpu)],
      [gpuConnector, 'Conector', opt(gpuConnector)],
      [gpuVram, 'Memoria', opt(gpuVram)],
      [offer, 'Ofertas', opt(offer)],
      [maxPrice, 'Precio', maxPrice.value && 'Hasta ' + maxPrice.value + ' €'],
      [brand, 'Marca', opt(brand)],
      [era, 'Año', opt(era)],
      [compatible, 'Compatibilidad', opt(compatible)],
      [selectable, 'Selección', selectable.checked ? 'Solo piezas seleccionables' : ''],
      [order, 'Orden', opt(order)]
    ].filter(([, , value]) => value);
    cleanTechnical.hidden = !descriptors.some(([control]) => technicalFilterFields.includes(control));
    const extraCount = descriptors.filter(([control]) => advanced.contains(control)).length;
    // Un filtro activo nunca queda escondido.
    if (descriptors.some(([control]) => technical.contains(control))) technical.open = true;
    advancedCount.hidden = extraCount === 0;
    advancedCount.textContent = extraCount === 0 ? '' : extraCount === 1 ? '1 activo' : extraCount + ' activos';
    filterPanel.hidden = descriptors.length === 0;
    filterPanel.toggleAttribute(
      'data-single-compatibility',
      Boolean(replacing && descriptors.length === 1 && descriptors[0][0] === compatible)
    );
    // En el móvil, el tipo ya se lee en su desplegable.
    filterPanel.toggleAttribute('data-only-type', descriptors.length === 1 && descriptors[0][0] === category);
    activeFilterCount.textContent = descriptors.length;
    clear.textContent = replacing ? 'Restablecer filtros de esta pieza' : 'Limpiar filtros';
    clear.hidden = replacing
      ? compatible.value === defaultAlternativeCompatibility && descriptors.every(([control]) => control === compatible)
      : filterPanel.hidden;
    filterChips.replaceChildren(
      ...descriptors.map(([control, label, value], index) => {
        const item = node('li');
        const button = node('button', '', 'button muted real-filter-chip');
        button.type = 'button';
        button.setAttribute('aria-label', 'Quitar filtro ' + label + ': ' + value);
        const text = node('span', '', 'real-filter-chip-copy');
        text.append(node('span', label + ': ', 'real-filter-chip-label'), node('span', value, 'real-filter-chip-value'));
        const cross = node('span', '×', 'real-filter-chip-remove');
        cross.setAttribute('aria-hidden', 'true');
        button.append(text, cross);
        button.addEventListener('click', () => {
          if (control === selectable) control.checked = false;
          else control.value = '';
          if ([search, category, brand].includes(control)) clearSharedPartParam();
          resetPage();
          const remaining = filterChips.querySelectorAll('button');
          const fallback = !advanced.open && advanced.contains(control) ? advancedToggle : partFilterFocus(control);
          const next = remaining[Math.min(index, remaining.length - 1)] ?? fallback;
          next.focus();
          if (document.activeElement !== next) category.focus();
        });
        item.append(button);
        return item;
      })
    );
  }
  const grouping = $('#real-group');
  const viewKey = 'piezaclave-catalog-view';
  try {
    grouping.checked = localStorage.getItem(viewKey) === 'families';
  } catch {
    /* almacenamiento bloqueado */
  }
  grouping.addEventListener('change', () => {
    try {
      localStorage.setItem(viewKey, grouping.checked ? 'families' : 'models');
    } catch {
      /* solo esta sesión */
    }
    resetPage();
  });
  function showParts() {
    storageFilter.hidden = category.value !== 'ssd';
    storageCapacityFilter.hidden = storageFilter.hidden;
    if (storageFilter.hidden) {
      storage.value = '';
      storageCapacity.value = '';
    }
    const isPsu = category.value === 'psu';
    for (const element of psuFilterElements) element.hidden = !isPsu;
    const psuLimits = isPsu ? realPsuCaseLimits(getChosen()) : null;
    const nominal = psuCase.querySelector('option[value="case"]'),
      bottom = psuCase.querySelector('option[value="bottom"]');
    nominal.disabled = !psuLimits || (!psuLimits.forms.length && psuLimits.length === null);
    bottom.disabled = !psuLimits || psuLimits.withBottomFan === null;
    nominal.textContent = psuLimits?.length
      ? 'Formatos de mi caja · hasta ' + formatRealMm(psuLimits.length)
      : 'Solo formatos de mi caja (sin longitud documentada)';
    bottom.textContent = psuLimits?.withBottomFan
      ? 'Con ventilador inferior · hasta ' + formatRealMm(psuLimits.withBottomFan)
      : 'Con ventilador inferior (sin longitud documentada)';
    if (!isPsu) {
      psuForm.value = '';
      psuWatts.value = '';
      psuLength.value = '';
      psuCase.value = '';
    } else if (psuCase.selectedOptions[0]?.disabled) psuCase.value = '';
    const isBoard = category.value === 'board';
    for (const element of boardFilterElements) element.hidden = !isBoard;
    const req = isBoard ? boardBuildRequirements() : {forms: []};
    boardFitAction.hidden = !isBoard || (!req.socket && !req.memory && !req.forms.length);
    boardForm.querySelector('option[value="case"]').disabled = !req.forms.length;
    if (!isBoard) {
      boardSocket.value = '';
      boardMemory.value = '';
      boardForm.value = '';
    } else if (boardForm.value === 'case' && !req.forms.length) boardForm.value = '';
    const isRam = category.value === 'ram';
    for (const element of ramFilterElements) element.hidden = !isRam;
    const slots = isRam ? realById.get(getChosen().board)?.spec?.dimmSlots : undefined;
    const knownSlots = Number.isInteger(slots) && slots > 0;
    const ramBoardOption = ramModules.querySelector('option[value="board"]');
    ramBoardOption.disabled = !knownSlots;
    ramBoardOption.textContent = knownSlots ? 'Hasta las ranuras de mi placa (' + slots + ')' : 'Hasta las ranuras de mi placa';
    if (!isRam) {
      ramGeneration.value = '';
      ramCapacity.value = '';
      ramModules.value = '';
      ramHeight.value = '';
    } else if (ramModules.value === 'board' && !knownSlots) ramModules.value = '';
    const isCooler = category.value === 'cooler';
    coolingKindFilter.hidden = !isCooler;
    if (!isCooler) coolingKind.value = '';
    coolerHeightFilter.hidden = coolingKind.value !== 'air';
    if (coolerHeightFilter.hidden) coolerHeight.value = '';
    const liquid = coolingKind.value === 'liquid';
    for (const element of radiatorFilters) element.hidden = !liquid;
    if (!liquid) radiatorSize.value = '';
    const isCase = category.value === 'case';
    for (const element of caseFilterElements) element.hidden = !isCase;
    if (!isCase) {
      caseBoard.value = '';
      caseGpu.value = '';
    }
    const isGpu = category.value === 'gpu';
    for (const element of gpuFilterElements) element.hidden = !isGpu;
    if (!isGpu) {
      gpuLength.value = '';
      gpuConnector.value = '';
      gpuVram.value = '';
    }
    search.placeholder = searchPlaceholders[category.value] ?? searchPlaceholders[''];
    syncPartFilterChoices();
    const filters = {
      brand: brand.value,
      era: era.value,
      selectableOnly: selectable.checked,
      order: order.value,
      pricesOf: priceOrderKeys,
      storage: storage.value,
      minStorageGb: storageCapacity.value ? Number(storageCapacity.value) : undefined,
      psuForm: psuForm.value,
      minPsuWatts: psuWatts.value ? Number(psuWatts.value) : undefined,
      maxPsuLength: psuLength.valueAsNumber,
      casePsuMode: psuCase.value,
      casePsuLimit: psuLimits,
      gpuMaxLength: gpuLength.valueAsNumber,
      gpuConnector: gpuConnector.value,
      minVram: Number(gpuVram.value),
      offer: offer.value,
      maxPrice: maxPrice.valueAsNumber,
      caseBoardForm: caseBoard.value,
      caseMinGpuRoom: caseGpu.valueAsNumber,
      boardSocket: boardSocket.value,
      boardMemory: boardMemory.value,
      boardForms: boardForm.value === 'case' ? req.forms : [boardForm.value],
      ramGeneration: ramGeneration.value,
      minRamGb: Number(ramCapacity.value),
      maxRamHeight: ramHeight.valueAsNumber,
      ramModuleCount: Number(ramModules.value),
      maxRamModules: ramModules.value === 'board' ? slots : undefined,
      coolingKind: coolingKind.value,
      maxAirHeight: coolerHeight.valueAsNumber,
      radiatorSize: Number(radiatorSize.value)
    };
    const reading = readSearch();
    const findParts = patch => {
      const parts = filterRealParts(reading ? '' : search.value, category.value, {...filters, ...patch});
      if (!reading) return parts;
      const [list, other] = order.value ? [parts, reading.parts] : [reading.parts, parts];
      const kept = new Set(other);
      return list.filter(part => kept.has(part));
    };
    const found = findParts();
    const mode = compatible.value;
    const passes = part => {
      if (!mode) return true;
      const evidence = getCheckCandidate()(part.id);
      if (!evidence) return false;
      return mode === 'strict' ? evidence.passes : evidence.issues.length === 0;
    };
    const matches = mode ? found.filter(passes) : found;
    filterDoneCount.textContent = '(' + matches.length + (matches.length === 1 ? ' modelo)' : ' modelos)');
    const info = $('#real-compat-filter-status');
    const hiddenCount = found.length - matches.length;
    const pending = mode === 'warn' ? matches.filter(part => getCheckCandidate()(part.id).warnings.length).length : 0;
    const summary = [];
    if (hiddenCount) summary.push(hiddenCount + (hiddenCount === 1 ? ' ficha oculta' : ' fichas ocultas'));
    if (pending) summary.push(pending + (pending === 1 ? ' ficha con avisos' : ' fichas con avisos'));
    info.hidden = !summary.length;
    info.textContent = summary.join(' · ');
    showActiveFilters();
    const entries = grouping.checked ? groupRealFamilies(matches) : matches;
    const pages = Math.max(1, Math.ceil(entries.length / realPageSize));
    page = Math.min(page, pages);
    const offset = (page - 1) * realPageSize;
    const visible = entries.slice(offset, offset + realPageSize);
    const range = pages > 1 ? offset + 1 + '–' + (offset + visible.length) + ' de ' : '';
    let result = range + matches.length + (matches.length === 1 ? ' modelo' : ' modelos');
    if (grouping.checked && matches.length) {
      result =
        range +
        entries.length +
        (entries.length === 1 ? ' familia' : ' familias') +
        ' · ' +
        matches.length +
        (matches.length === 1 ? ' modelo' : ' modelos');
    }
    let action = '',
      actionLabel = '',
      emptyDetail = '';
    emptyTechnicalField = null;
    const waitingForCatalog = !matches.length && !isTypeLoaded(category.value);
    if (waitingForCatalog) {
      if (getCatalogLoadError()) {
        result = 'No se pudo cargar el catálogo completo.';
        emptyDetail = 'Comprueba tu conexión y vuelve a intentarlo.';
        action = 'retry';
        actionLabel = 'Reintentar carga';
      } else {
        result = 'Cargando catálogo...';
      }
    } else if (!matches.length && help) {
      ({result, emptyDetail, action, actionLabel, emptyTechnicalField} = help.catalogRecovery({
        fields,
        found,
        mode,
        check: getCheckCandidate(),
        findParts,
        passes,
        filters,
        query: search.value.trim(),
        replacing: isReplacing(),
        eur
      }));
    } else if (!matches.length) {
      // Si la ayuda tarda o falla, los filtros activos se pueden quitar igualmente.
      result = 'No hay modelos con estos filtros.';
      loadHelp();
    }
    emptyAction.hidden = !action;
    emptyAction.dataset.action = action;
    emptyAction.textContent = actionLabel;
    if (!waitingForCatalog && !matches.length && help) {
      const signature = [category.value, Boolean(search.value.trim()), mode, action || '', Boolean(emptyDetail)].join('|');
      if (signature !== lastEmptyAnalytics) {
        lastEmptyAnalytics = signature;
        trackEvent('catalog_no_results', {
          part_type: category.value || 'all',
          has_filters: Boolean(action) || Boolean(emptyDetail),
          source: action || 'filters'
        });
      }
    } else if (matches.length) {
      lastEmptyAnalytics = '';
      const queryLength = search.value.trim().length;
      if (!queryLength) lastSearchAnalytics = '';
      if (queryLength) {
        const signature = [category.value, Math.ceil(queryLength / 4), mode].join('|');
        if (signature !== lastSearchAnalytics) {
          lastSearchAnalytics = signature;
          trackEvent('catalog_search', {
            part_type: category.value || 'all',
            query_length: queryLength,
            results_count: matches.length,
            source: mode || 'all'
          });
        }
      }
    }
    results.parentElement.toggleAttribute('data-empty', !matches.length && (!waitingForCatalog || getCatalogLoadError()));
    if (emptyDetail) {
      results.replaceChildren(node('strong', result, 'real-empty-title'), ' ', node('span', emptyDetail, 'real-empty-detail'));
    } else if (matches.length) {
      results.replaceChildren(result, node('span', matches.length === 1 ? ' documentado.' : ' documentados.', 'visually-hidden'));
      if (reading?.label && !order.value) results.append(node('span', reading.label, 'real-results-reading'));
    } else {
      results.textContent = result;
    }
    for (const {nav, label, previous, next} of pagers) {
      nav.hidden = pages === 1;
      label.textContent = 'Página ' + page + ' de ' + pages;
      previous.disabled = page === 1;
      next.disabled = page === pages;
    }
    backToSearch.hidden = !visible.length;
    grid.toggleAttribute('data-alternatives', isReplacing());
    grid.toggleAttribute('data-grouped', grouping.checked);
    grid.replaceChildren(...visible.map(grouping.checked ? getCards().makeFamily : getCards().makeCard));
    showSelection();
  }
  const resetPage = () => {
    page = 1;
    prefetchCatalog(category.value);
    showParts();
  };
  function clearFilterValues() {
    for (const field of catalogFilterFields) field.value = '';
    selectable.checked = false;
    clearSharedPartParam();
  }
  function resultsDockOffset(view) {
    const dock = $('.real-entry-links');
    return (parseFloat(view.getComputedStyle(dock).top) || 0) + dock.getBoundingClientRect().height + 8;
  }
  // Si aún corre el desplazamiento suave de la cabecera, sus últimos fotogramas
  // pisan este salto: durante un instante se devuelve la página a su sitio,
  // salvo que la persona ya esté yendo a otra parte.
  function jumpBy(view, top) {
    const target = view.scrollY + top;
    const settle = () => {
      const drift = target - view.scrollY;
      if (Math.abs(drift) > 1) view.scrollBy({top: drift, behavior: 'instant'});
    };
    view.scrollBy({top, behavior: 'instant'});
    const moves = ['pointerdown', 'wheel', 'keydown', 'hashchange'];
    const stop = () => {
      view.removeEventListener('scroll', settle);
      for (const type of moves) view.removeEventListener(type, stop, true);
    };
    view.addEventListener('scroll', settle);
    for (const type of moves) view.addEventListener(type, stop, {capture: true, passive: true});
    view.setTimeout(stop, 150);
  }
  const replacementPanel = $('#real-replace');
  function focusCatalogSearch({openKeyboard = true} = {}) {
    setCatalogOpen(true);
    const view = document.defaultView;
    const target = openKeyboard ? search : $('#real-search-visible-label');
    if (!view) {
      target.focus();
      return;
    }
    const gap = 8;
    const top = resultsDockOffset(view);
    const panel = replacementPanel.getBoundingClientRect();
    const field = search.getBoundingClientRect();
    const label = search.labels[0]?.getBoundingClientRect() ?? field;
    // Touch starts at search so the first cards are closer; keyboard entry keeps the current part in view.
    const start =
      openKeyboard && !replacementPanel.hidden && field.bottom - panel.top <= view.innerHeight - top - gap ? panel.top : label.top;
    jumpBy(view, start - top);
    target.focus({preventScroll: true});
  }
  backToSearch.addEventListener('click', () => focusCatalogSearch());
  cleanTechnical.addEventListener('click', () => {
    for (const filter of technicalFilterFields) filter.value = '';
    resetPage();
    filterDone.focus();
  });
  function goToResults() {
    advanced.open = false;
    const view = document.defaultView;
    if (view) jumpBy(view, results.getBoundingClientRect().top - resultsDockOffset(view));
    results.focus({preventScroll: true});
  }
  filterDone.addEventListener('click', goToResults);
  search.addEventListener('keydown', event => {
    if (event.key !== 'Enter' || event.isComposing) return;
    event.preventDefault();
    goToResults();
  });
  gpuCaseLimit.addEventListener('click', () => {
    const limit = category.value === 'gpu' ? caseGpuLimit() : null;
    if (limit === null) return;
    gpuLength.value = String(limit);
    resetPage();
    gpuLength.focus();
  });
  clear.addEventListener('click', () => {
    markFilterTouched();
    if (isReplacing()) {
      clearFilterValues();
      forgetAlternativeDraft();
      compatible.value = defaultAlternativeCompatibility;
      resetPage();
      focusCatalogSearch();
      return;
    }
    clearCatalogFilters();
    resetPage();
    search.focus();
  });
  emptyAction.addEventListener('click', () => {
    const action = emptyAction.dataset.action;
    if (action === 'retry') {
      prefetchCatalog(category.value);
      showParts();
      return;
    }
    if (action === 'technical' && emptyTechnicalField) {
      emptyTechnicalField.value = '';
      resetPage();
      results.focus({preventScroll: true});
    } else if (action === 'offer' || action === 'prices') {
      if (action === 'prices') maxPrice.value = '';
      offer.value = '';
      resetPage();
      results.focus();
    } else if (action === 'query') {
      markFilterTouched();
      search.value = '';
      resetPage();
      search.focus();
    } else if (action === 'warn' || action === 'all') {
      compatible.value = action === 'warn' ? 'warn' : '';
      resetPage();
      results.focus();
    } else if (action === 'brand' || action === 'era') {
      if (action === 'brand') {
        markFilterTouched();
      }
      (action === 'brand' ? brand : era).value = '';
      if (action === 'brand') clearSharedPartParam();
      resetPage();
      results.focus();
    }
  });
  caseBuildFit.addEventListener('click', () => {
    if (category.value !== 'case') return;
    const {board, gpu} = caseBuildRequirements();
    if (!board && gpu === null) return;
    caseBoard.value = board;
    caseGpu.value = gpu === null ? '' : String(gpu);
    resetPage();
    partFilterFocus(gpu === null ? caseBoard : caseGpu).focus();
  });
  boardFit.addEventListener('click', () => {
    if (category.value !== 'board') return;
    const {socket, memory, forms} = boardBuildRequirements();
    boardSocket.value = socket;
    boardMemory.value = memory;
    boardForm.value = forms.length ? 'case' : '';
    resetPage();
    partFilterFocus(socket ? boardSocket : memory ? boardMemory : boardForm).focus();
  });
  coolerCaseLimit.addEventListener('click', () => {
    const limit = category.value === 'cooler' && coolingKind.value !== 'liquid' ? caseCoolerLimit() : null;
    if (limit === null) return;
    coolingKind.value = 'air';
    coolerHeight.value = String(limit);
    resetPage();
    coolerHeight.focus();
  });
  ramFit.addEventListener('click', () => {
    const limit = category.value === 'ram' ? coolerRamLimit() : null;
    if (limit === null) return;
    ramHeight.value = String(limit);
    resetPage();
    ramHeight.focus();
  });
  for (const input of [search, maxPrice, gpuLength, caseGpu, coolerHeight, ramHeight, psuLength])
    input.addEventListener('input', () => {
      if (input !== search) {
        resetPage();
        return;
      }
      setCatalogOpen(true);
      markFilterTouched();
      page = 1;
      if (category.value || search.value.trim().length >= 1) prefetchCatalog(category.value);
      showParts();
    });
  for (const control of [
    category,
    storage,
    storageCapacity,
    psuForm,
    psuWatts,
    psuCase,
    gpuConnector,
    caseBoard,
    coolingKind,
    radiatorSize,
    boardSocket,
    boardMemory,
    boardForm,
    ramGeneration,
    ramCapacity,
    ramModules,
    brand,
    era,
    selectable,
    offer,
    compatible,
    order
  ])
    control.addEventListener('change', () => {
      if (control === category || control === brand) {
        markFilterTouched();
      }
      if (control === category) setCatalogOpen(true);
      resetPage();
    });
  const prefetchChosenCategory = () => {
    if (category.value) prefetchCatalog(category.value);
  };
  search.addEventListener('focus', prefetchChosenCategory);
  brand.addEventListener('focus', prefetchChosenCategory);
  // La apertura inicial en escritorio dispara toggle en una tarea
  // posterior: no debe contar como interacción ni precargar todo el catálogo.
  let advancedToggleReady = false;
  advanced.addEventListener('toggle', () => {
    if (advancedToggleReady && advanced.open) prefetchCatalog(category.value);
  });
  setTimeout(() => {
    advancedToggleReady = true;
  }, 0);
  function focusCatalogPage() {
    const view = document.defaultView;
    if (view && paging.getClientRects().length) {
      jumpBy(view, paging.getBoundingClientRect().top - resultsDockOffset(view));
    }
    pageLabel.focus({preventScroll: true});
  }
  function turnPage(delta) {
    page += delta;
    prefetchCatalog(category.value);
    showParts();
    focusCatalogPage();
  }
  for (const {previous, next} of pagers) {
    previous.addEventListener('click', () => turnPage(-1));
    next.addEventListener('click', () => turnPage(1));
  }
  return {
    advanced,
    getPage: () => page,
    loadHelp,
    show: showParts,
    refreshPriceError: () => {
      if (emptyTechnicalField === maxPrice || offer.value) showParts();
    },
    reset: resetPage,
    showFitActions,
    syncBrands: syncBrandOptions,
    setBrand: value => {
      brand.value = value;
    },
    hasCompatibilityFilter: () => Boolean(compatible.value),
    readDraft: readCatalogDraft,
    applyDraft: applyCatalogDraft,
    startAlternative: startAlternativeFilters,
    clearValues: clearFilterValues,
    focusPage: focusCatalogPage,
    focusSearch: focusCatalogSearch,
    resultsDockOffset
  };
}

// Al volver con Atrás desde una ficha, el catálogo sigue como estaba: abierto, con
// sus filtros, en su página y a la misma altura. Solo dura lo que la pestaña.
const returnKey = 'piezaclave-catalogo-vuelta';
const returnMoves = ['wheel', 'touchstart', 'pointerdown', 'keydown'];

export function createCatalogReturn({grid, category, filters, replacement, isOpen, setOpen, load, markFilterTouched}) {
  const view = document.defaultView,
    cards = () => [...grid.querySelectorAll('.real-card[data-part-id]')];

  function save() {
    try {
      if (!isOpen()) {
        view.sessionStorage.removeItem(returnKey);
        return;
      }
      // La primera tarjeta a la vista sirve de referencia: lo de arriba puede medir otra cosa al volver.
      const card = cards().find(element => element.getBoundingClientRect().bottom > 0);
      view.sessionStorage.setItem(
        returnKey,
        JSON.stringify({
          href: view.location.href,
          category: category.value,
          slot: replacement.getType(),
          draft: filters.readDraft(),
          card: card && {id: card.dataset.partId, top: card.getBoundingClientRect().top}
        })
      );
    } catch {
      /* sin almacenamiento se vuelve al principio */
    }
  }
  function read() {
    if (view.performance?.getEntriesByType?.('navigation')[0]?.type !== 'back_forward') return null;
    try {
      const saved = JSON.parse(view.sessionStorage.getItem(returnKey));
      return saved?.href === view.location.href ? saved : null;
    } catch {
      return null;
    }
  }
  // Precios, fotos y el desplazamiento suave aún mueven la página un momento: se
  // mantiene la tarjeta en su sitio hasta que asiente o hasta que alguien la mueva.
  function hold({id, top}, stopped) {
    const until = view.performance.now() + 1500;
    return new Promise(resolve => {
      const step = () => {
        if (stopped() || view.performance.now() > until) return resolve();
        const card = cards().find(element => element.dataset.partId === id),
          drift = card ? card.getBoundingClientRect().top - top : $('#real-paging').getBoundingClientRect().top - 90;
        if (Math.abs(drift) > 1) view.scrollBy({top: drift, behavior: 'instant'});
        view.requestAnimationFrame(step);
      };
      step();
    });
  }
  async function restore() {
    const saved = read();
    if (!saved) return;
    let moved = false;
    const onMove = () => (moved = true),
      apply = () => {
        category.value = saved.category;
        filters.applyDraft(saved.draft);
        filters.show();
      },
      // La página se recorta mientras faltan modelos: no cuenta como cambio.
      shown = () => JSON.stringify([category.value, {...filters.readDraft(), page: 0, advancedOpen: null}]);
    for (const type of returnMoves) view.addEventListener(type, onMove, {capture: true, passive: true});
    view.history.scrollRestoration = 'manual';
    markFilterTouched();
    replacement.resume(saved.slot);
    setOpen(true);
    apply();
    const before = shown();
    try {
      // Antes de acabar la carga el navegador aún puede recolocar la página.
      await Promise.all([
        load(saved.category, Boolean(saved.draft.values[0])),
        document.readyState !== 'complete' && new Promise(resolve => view.addEventListener('load', () => setTimeout(resolve), {once: true}))
      ]);
    } catch {
      /* el catálogo ya ofrece reintentar */
    }
    if (shown() === before) {
      apply();
      if (saved.card) await hold(saved.card, () => moved);
    }
    for (const type of returnMoves) view.removeEventListener(type, onMove, {capture: true});
    view.history.scrollRestoration = 'auto';
  }
  view?.addEventListener('pagehide', save);
  return restore;
}
