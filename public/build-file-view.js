import {categories} from './builder-common.js?v=3.49';
import {parseRealBuildCode, realById, realChecks, realSlotsFor, serializeRealBuildCode} from './real-catalog-core.js?v=3.49';
import {reviewCountLabel} from './build-summary-view.js?v=3.49';
import {$, node} from './dom-utils.js?v=3.49';

const format = 'PiezaClave-montaje-real';
export const realBuildFileLimit = 4096;
export function serializeRealBuildFile(selection) {
  const code = serializeRealBuildCode(selection);
  return code ? JSON.stringify({format, version: 1, code}, null, 2) : null;
}
export function parseRealBuildFile(text) {
  if (typeof text !== 'string' || text.length > realBuildFileLimit) return null;
  try {
    const data = JSON.parse(text);
    return data?.format === format && data.version === 1 ? parseRealBuildCode(data.code) : null;
  } catch {
    return null;
  }
}

// Abrir un montaje guardado en un archivo: se revisa antes de sustituir el actual
// y se puede deshacer. Se carga al
// elegir el primer archivo o al descargar el montaje.
export function createBuildFile({getChosen, setSelection, partName, incomingBuildEntries, ensureFullCatalog}) {
  const choose = $('#real-file-choose'),
    undo = $('#real-file-undo'),
    status = $('#real-file-status'),
    preview = $('#real-file-preview'),
    filter = $('#real-file-difference-filter'),
    list = $('#real-file-parts');
  let incoming = null,
    previous = null,
    reads = 0;
  function closePreview() {
    incoming = null;
    preview.hidden = true;
    filter.checked = false;
  }
  function changeLabel() {
    const types = realSlotsFor(getChosen(), incoming),
      changed = types.filter(type => getChosen()[type] !== incoming[type]).length;
    return changed === 0
      ? 'Las ' + types.length + ' piezas ya coinciden con tu montaje.'
      : changed === 1
        ? 'Cambiaría 1 de ' + types.length + ' piezas.'
        : 'Cambiarían ' + changed + ' de ' + types.length + ' piezas.';
  }
  function partNote(type) {
    const current = realById.get(getChosen()[type]);
    return incoming[type] === getChosen()[type]
      ? 'Sin cambios'
      : 'Ahora: ' + partName(current) + (current ? ' · ' + current.reference : '');
  }
  function refresh() {
    if (!incoming) return;
    const entries = incomingBuildEntries(incoming, filter.checked);
    list.hidden = !entries.length;
    $('#real-file-differences').textContent = changeLabel();
    list.replaceChildren(
      ...entries.map(([type, label]) => {
        const part = realById.get(incoming[type]),
          item = node('li', label + ': ' + partName(part) + (part ? ' · ' + part.reference : ''));
        item.append(node('small', partNote(type), 'subtle real-file-part-note'));
        return item;
      })
    );
    const {issues, warnings, count} = realChecks(incoming),
      incomplete = count < Object.keys(categories).length,
      clean = !issues.length && !warnings.length;
    $('#real-file-checks').textContent =
      (incomplete ? 'Montaje incompleto. ' : '') + (incomplete && clean ? '' : reviewCountLabel(issues, warnings) + '.');
  }
  async function open(file) {
    const read = ++reads;
    closePreview();
    status.textContent = '';
    let next = null;
    if (file.size <= realBuildFileLimit) {
      const text = await file.text().catch(() => '');
      if (text) {
        try {
          await ensureFullCatalog();
        } catch {
          if (read === reads) status.textContent = 'No se pudo cargar el catálogo completo para validar el archivo.';
          return;
        }
        next = parseRealBuildFile(text);
      }
    }
    if (read !== reads) return;
    if (!next) {
      status.textContent = 'Archivo de montaje no válido. Tu selección no ha cambiado.';
      return;
    }
    incoming = next;
    preview.hidden = false;
    refresh();
    const heading = $('#real-file-preview-title');
    heading.scrollIntoView({behavior: 'instant', block: 'center'});
    heading.focus({preventScroll: true});
  }
  filter.addEventListener('change', refresh);
  $('#real-file-cancel').addEventListener('click', () => {
    closePreview();
    status.textContent = 'No se ha cambiado el montaje.';
    choose.focus();
  });
  $('#real-file-load').addEventListener('click', () => {
    if (!incoming) return;
    if (serializeRealBuildCode(getChosen()) === serializeRealBuildCode(incoming)) {
      closePreview();
      status.textContent = 'Ya estás usando el montaje de este archivo.';
      choose.focus();
      return;
    }
    const before = {...getChosen()};
    if (!setSelection({...incoming})) return;
    closePreview();
    previous = before;
    undo.hidden = false;
    status.textContent = 'Montaje del archivo cargado.';
    undo.focus();
  });
  undo.addEventListener('click', () => {
    if (!previous || !setSelection(previous)) return;
    status.textContent = 'Montaje anterior recuperado.';
    choose.focus();
  });
  return {
    open,
    refresh,
    clearUndo() {
      if (!previous) return;
      previous = null;
      undo.hidden = true;
      status.textContent = '';
    }
  };
}
