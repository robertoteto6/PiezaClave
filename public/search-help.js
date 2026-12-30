import {filterRealParts, isFullCatalogLoaded, realById} from './real-catalog-core.js?v=3.49';
import {priceOrderKeys, pricesFailed, pricesPending} from './price-view.js?v=3.49';
import {mkBtn, node} from './dom-utils.js?v=3.49';
import {partFacts, partTags} from './part-facts.js?v=3.49';
import {fitsFor} from './fit-for.js?v=3.49';
import {answer, spaced} from './search-intent.js?v=3.49';

export {partFacts};

// Une el catálogo de la portada con la lectura de frases del buscador.
export function createSearchHelp({partName, onShortcut, close, prefetchCatalog}) {
  const items = new Map();
  let asked = '';
  return {
    catalogRecovery,
    understood(query, type, checker) {
      // Al cambiar una pieza solo está cargado su tipo, y la nombrada es de otro.
      if (type && !isFullCatalogLoaded() && /\b(?:para|con)\s.*\d{3}/i.test(query)) {
        // Una vez por búsqueda: si falla, se ofrece reintentar en lugar de insistir.
        if (asked !== query) {
          asked = query;
          prefetchCatalog();
        }
        return {parts: [], label: '', hints: [], loading: true};
      }
      // «para i5 12400f»: la pieza nombrada puede ser de otro tipo.
      const parts = [...realById.values()].filter(part => !type || part.type === type || /para|con/i.test(query)),
        prices = priceOrderKeys(parts);
      const list = parts.map(part => {
        if (!items.has(part.id))
          items.set(part.id, {
            part,
            id: part.id,
            type: part.type,
            name: partName(part),
            reference: part.reference,
            facts: partFacts(part),
            tags: partTags(part)
          });
        const item = items.get(part.id);
        item.offer = prices.has(part.id) ? {cents: prices.get(part.id)[1]} : null;
        return item;
      });
      const result = answer(list, query, {
        type,
        fits: fitsFor,
        // Lo que choca con el montaje, al final.
        rank: ({part}) => (part.browseOnly ? 2 : checker(part.id)?.issues.length ? 1 : 0),
        plain: text => filterRealParts(text, type, {pricesOf: priceOrderKeys}).map(part => items.get(part.id))
      });
      // `changed`: la lista responde a la búsqueda, pero no es el texto tal cual.
      return {...result, changed: !result.loose && (result.label || spaced(query) !== query), parts: result.items.map(({part}) => part)};
    },
    shortcutList(hints) {
      const group = node('div', '', 'search-shortcuts');
      group.append(
        ...hints.map(hint => {
          const button = hint.href
            ? node('a', hint.title, 'search-shortcut')
            : mkBtn(hint.title, 'search-shortcut', '', () => {
                close();
                onShortcut(hint);
              });
          if (hint.href) button.href = hint.href;
          button.append(node('small', hint.note));
          return button;
        })
      );
      return group;
    }
  };
}

function explainPriceLimit(parts, eur) {
  if (pricesPending) return ['Cargando precios…', 'Al terminar se aplicará tu límite de precio.'];
  if (pricesFailed) return ['No se pudieron cargar los precios.', 'Volveremos a intentarlo sin cambiar tus filtros.'];
  const costs = priceOrderKeys(parts);
  if (!costs.size) return ['Sin ofertas vigentes para estos modelos.', 'Quita el precio máximo para ver las fichas sin precio.'];
  const minimum = [Infinity, Infinity];
  for (const [kind, cents] of costs.values()) minimum[kind] = Math.min(minimum[kind], cents);
  const [total, partial] = minimum;
  const amounts = [];
  if (Number.isFinite(total)) amounts.push('Desde ' + eur.format(total / 100) + ' con envío incluido.');
  if (Number.isFinite(partial)) amounts.push('Desde ' + eur.format(partial / 100) + ' más envío por confirmar.');
  return ['Ninguna oferta dentro de tu límite.', amounts.join(' ')];
}

// Sugiere un solo cambio que recupere resultados sin alterar el montaje.
function catalogRecovery({fields, found, mode, check, findParts, passes, filters, query, replacing, eur}) {
  let result,
    emptyDetail,
    action = '',
    actionLabel = '';
  const recoveryChoices = [
    [fields.storage, 'interfaz', {storage: ''}],
    [fields.storageCapacity, 'capacidad', {minStorageGb: undefined}],
    [fields.psuForm, 'formato de fuente', {psuForm: ''}],
    [fields.psuWatts, 'potencia nominal', {minPsuWatts: undefined}],
    [fields.psuLength, 'longitud de fuente', {maxPsuLength: undefined}],
    [fields.psuCase, 'ajuste a mi caja', {casePsuMode: ''}],
    [fields.gpuLength, 'longitud máxima', {gpuMaxLength: undefined}],
    [fields.gpuConnector, 'conector', {gpuConnector: ''}],
    [fields.gpuVram, 'memoria', {minVram: 0}],
    [fields.maxPrice, 'precio máximo', {maxPrice: 0}],
    [fields.caseBoard, 'placa admitida', {caseBoardForm: ''}],
    [fields.caseGpu, 'hueco para gráfica', {caseMinGpuRoom: undefined}],
    [fields.boardSocket, 'socket de placa', {boardSocket: ''}],
    [fields.boardMemory, 'memoria de placa', {boardMemory: ''}],
    [fields.boardForm, 'formato de placa', {boardForms: []}],
    [fields.ramGeneration, 'generación de RAM', {ramGeneration: ''}],
    [fields.ramCapacity, 'capacidad de RAM', {minRamGb: undefined}],
    [fields.ramModules, 'módulos de RAM', {ramModuleCount: undefined, maxRamModules: undefined}],
    [fields.ramHeight, 'altura de RAM', {maxRamHeight: undefined}],
    [fields.coolerHeight, 'altura de la refrigeración', {maxAirHeight: undefined}],
    [fields.radiatorSize, 'tamaño del radiador', {radiatorSize: undefined}]
  ];
  // Quitar el tipo de refrigeración también borraría el límite de altura o el tamaño.
  if (!fields.coolerHeight.value && !fields.radiatorSize.value)
    recoveryChoices.push([fields.coolingKind, 'tipo de refrigeración', {coolingKind: ''}]);
  for (const [field, label, patch] of recoveryChoices) {
    if (!field.value) continue;
    const recovered = findParts(patch).filter(passes);
    const count = recovered.length;
    if (!count) continue;

    result = 'No hay modelos con estos filtros.';
    emptyDetail = 'Conserva la búsqueda, los demás filtros y tu montaje.';
    if (field === fields.maxPrice) [result, emptyDetail] = explainPriceLimit(recovered, eur);
    action = 'technical';
    actionLabel = 'Quitar ' + label + ' · ' + count + (count === 1 ? ' modelo' : ' modelos');
    return {result, emptyDetail, action, actionLabel, emptyTechnicalField: field};
  }
  if (filters.offer && !found.length) {
    let count = findParts({offer: ''}).filter(passes).length;
    // Si hay un límite, quitar solo «Ofertas» sigue exigiendo precio.
    const both = !count && filters.maxPrice > 0;
    if (both) count = findParts({offer: '', maxPrice: 0}).filter(passes).length;
    if (count) {
      result = pricesPending
        ? 'Cargando precios…'
        : pricesFailed
          ? 'No se pudieron cargar los precios.'
          : filters.offer === 'shipped'
            ? 'Sin ofertas con envío confirmado.'
            : 'Sin ofertas vigentes para estos modelos.';
      emptyDetail = 'Puedes consultar las fichas sin cambiar los demás filtros.';
      return {
        result,
        emptyDetail,
        action: both ? 'prices' : 'offer',
        actionLabel:
          (both ? 'Quitar ofertas y precio máximo' : 'Quitar filtro de ofertas') + ' · ' + count + (count === 1 ? ' modelo' : ' modelos'),
        emptyTechnicalField: null
      };
    }
  }
  if (mode && found.length) {
    const recoverable = mode === 'strict' ? found.filter(part => check(part.id)?.issues.length === 0).length : 0;
    result = 'No hay modelos que pasen el filtro de compatibilidad.';
    if (recoverable) {
      emptyDetail =
        recoverable === 1
          ? 'Una ficha no tiene conflictos detectados, pero quedan datos por comprobar.'
          : recoverable + ' fichas no tienen conflictos detectados, pero quedan datos por comprobar.';
      action = 'warn';
      actionLabel = 'Mostrar fichas con avisos';
    } else {
      emptyDetail =
        found.length === 1
          ? 'Puedes consultar la ficha excluida y sus avisos.'
          : 'Puedes consultar las ' + found.length + ' fichas excluidas y sus avisos.';
      action = 'all';
      actionLabel = 'Ver también fichas excluidas';
    }
  } else if (query) {
    const narrower = ['brand', 'era'].find(key => filters[key] && findParts({[key]: ''}).some(passes));
    if (narrower) {
      const label = narrower === 'brand' ? 'marca' : 'año';
      result = 'No hay modelos con estos filtros.';
      emptyDetail = 'Quitar el filtro de ' + label + ' recupera resultados sin borrar tu búsqueda.';
      action = narrower;
      actionLabel = 'Quitar solo el filtro de ' + label;
    } else {
      result = 'No hay modelos que coincidan.';
      emptyDetail = 'Edita el nombre o la referencia, o borra la búsqueda sin quitar los filtros.';
      action = 'query';
      actionLabel = 'Borrar solo la búsqueda';
    }
  } else {
    result = 'No hay modelos con estos filtros.';
    emptyDetail = replacing
      ? 'Quita un filtro activo o restablece los filtros de esta pieza.'
      : 'Quita un filtro activo o limpia todos para ampliar los resultados.';
  }
  return {result, emptyDetail, action, actionLabel, emptyTechnicalField: null};
}
