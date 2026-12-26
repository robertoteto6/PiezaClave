import {filterRealParts, isFullCatalogLoaded, realById} from './real-catalog-core.js?v=3.49';
import {priceOrderKeys} from './price-view.js?v=3.49';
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
