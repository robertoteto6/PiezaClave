import {$, node} from './dom-utils.js?v=3.49';
import {realMarkdownList, realShoppingList} from './build-text.js?v=3.49';
import {catalogBuildUrl} from './real-catalog-core.js?v=3.49';
import {serializeRealBuildFile} from './build-file-view.js?v=3.49';

export function downloadLocalFile(content, mime, name) {
  const url = URL.createObjectURL(new Blob([content], {type: mime}));
  const link = node('a');
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Copiar, imprimir y descargar el montaje. Se carga al abrir su panel.
export function createOutputActions({getChosen, trackExport, status, field}) {
  async function copy(content, done, format) {
    const selection = getChosen();
    status.textContent = '';
    field.hidden = true;
    try {
      if (!navigator.clipboard?.writeText) throw Error('Sin portapapeles');
      await navigator.clipboard.writeText(content);
      if (selection === getChosen()) status.textContent = done;
    } catch {
      if (selection !== getChosen()) return;
      field.value = content;
      field.hidden = false;
      field.focus();
      field.select();
      status.textContent = 'Copia el texto seleccionado.';
    }
    trackExport(format, selection);
  }
  function download(content, mime, name, format) {
    downloadLocalFile(content, mime, name);
    trackExport(format);
  }
  async function copyLink(selection, note, input) {
    const url = catalogBuildUrl(selection, location.href);
    if (!url) return;
    const isCurrent = selection === getChosen(),
      stale = () => isCurrent && selection !== getChosen();
    input.hidden = true;
    note.textContent = '';
    try {
      if (!navigator.clipboard?.writeText) throw Error('Sin portapapeles');
      await navigator.clipboard.writeText(url);
      if (!stale()) note.textContent = 'Enlace del montaje real copiado.';
    } catch {
      if (stale()) return;
      input.value = url;
      input.hidden = false;
      input.focus();
      input.select();
      note.textContent = 'Copia el enlace seleccionado.';
    }
    trackExport('link', selection);
  }
  return {
    copyLink,
    copyList: () => copy(realShoppingList(getChosen()), 'Lista de piezas copiada.', 'copy_list'),
    copyMarkdown: () => copy(realMarkdownList(getChosen()), 'Tabla Markdown copiada.', 'copy_markdown'),
    print() {
      const panels = [$('#real-summary-panel'), $('#real-clearances')],
        open = panels.map(panel => panel.open),
        view = document.defaultView;
      const restore = () => panels.forEach((panel, i) => (panel.open = open[i]));
      for (const panel of panels) panel.open = true;
      if (view?.print) {
        view.addEventListener?.('afterprint', restore, {once: true});
        view.print();
      } else restore();
    },
    downloadText: () => download(realShoppingList(getChosen()), 'text/plain;charset=utf-8', 'PiezaClave-componentes-reales.txt', 'txt'),
    downloadFile() {
      const data = serializeRealBuildFile(getChosen());
      if (data) download(data, 'application/json', 'PiezaClave-montaje-real.json', 'json');
    }
  };
}
