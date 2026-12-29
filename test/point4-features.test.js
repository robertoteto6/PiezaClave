import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {JSDOM} from 'jsdom';
import {
  realProducts, realStarter, emptySlot, secondaryStorageSlot,
  normalizeRealSelection, realChecks, realCandidateChecker, previewPartChange,
  serializeRealBuildCode, parseRealBuildCode, serializeRealBuildFile, parseRealBuildFile,
  realBuildDiff, realShoppingList, realMarkdownList, realSlotsFor, hasSecondaryStorage
} from '../public/real-catalog.js';
import {buildPower} from '../public/personal-budget.js';
import {fixedBuilds} from './fixtures/fixed-builds.js';

const byId = new Map(realProducts.map(p => [p.id, p]));

test('segunda unidad opcional: normalización, códigos v1/v2, archivo JSON y diferencias', () => {
  const base = normalizeRealSelection(realStarter);
  assert.equal(hasSecondaryStorage(base), false);
  assert.equal(realSlotsFor(base).length, 8);
  assert.ok(serializeRealBuildCode(base).startsWith('1.'));

  const withSsd2 = normalizeRealSelection({...realStarter, [secondaryStorageSlot]: 'samsung-990-pro-2tb'});
  assert.equal(hasSecondaryStorage(withSsd2), true);
  assert.equal(withSsd2[secondaryStorageSlot], 'samsung-990-pro-2tb');
  assert.equal(realSlotsFor(withSsd2).length, 9);

  const code = serializeRealBuildCode(withSsd2);
  assert.ok(code.startsWith('2.'));
  assert.deepEqual(parseRealBuildCode(code), withSsd2);
  assert.equal(parseRealBuildCode(code.replace('samsung-990-pro-2tb', emptySlot)), null);
  assert.equal(parseRealBuildCode(code.replace('samsung-990-pro-2tb', 'ryzen-7600')), null);

  const file = serializeRealBuildFile(withSsd2);
  assert.deepEqual(parseRealBuildFile(file), withSsd2);

  // Un valor no válido en ssd2 se descarta al normalizar
  assert.equal(hasSecondaryStorage(normalizeRealSelection({...realStarter, [secondaryStorageSlot]: 'ryzen-7600'})), false);
  assert.equal(hasSecondaryStorage(normalizeRealSelection({...realStarter, [secondaryStorageSlot]: emptySlot})), false);

  const diff = realBuildDiff(base, withSsd2);
  assert.equal(diff.total, 9);
  assert.equal(diff.differences.length, 1);
  assert.equal(diff.differences[0].type, secondaryStorageSlot);
  assert.equal(diff.differences[0].from, undefined);
  assert.equal(diff.differences[0].to.id, 'samsung-990-pro-2tb');
});

test('segunda unidad opcional: comprueba ranuras M.2 NVMe, bahías 3,5" y consumo', () => {
  // Placa con 1 ranura NVMe + 2 SSD NVMe -> conflicto
  const twoNvmeOneSlot = {
    ...realStarter,
    board: 'gigabyte-b650i-ax-r10',
    ssd: 'samsung-990-pro-1tb',
    [secondaryStorageSlot]: 'samsung-990-pro-2tb'
  };
  const nvmeCheck = realChecks(twoNvmeOneSlot);
  assert.ok(nvmeCheck.issues.some(m => /una sola ranura M\.2 NVMe/.test(m)));

  // Placa con 2 ranuras NVMe -> sin conflicto de ranuras NVMe
  const twoNvmeTwoSlots = {...realStarter, [secondaryStorageSlot]: 'samsung-990-pro-2tb'};
  assert.equal(realChecks(twoNvmeTwoSlots).issues.length, 0);

  // Evaluador de candidato para el hueco ssd2 detecta conflicto en placa de 1 ranura
  const checker = realCandidateChecker({...realStarter, board: 'gigabyte-b650i-ax-r10'}, {slot: secondaryStorageSlot});
  assert.ok(checker('samsung-990-pro-2tb').issues.some(m => /una sola ranura M\.2 NVMe/.test(m)));

  // Previsualización de cambio en ssd2 no altera ssd principal
  const preview = previewPartChange(realStarter, 'samsung-990-pro-2tb', undefined, {slot: secondaryStorageSlot});
  assert.equal(preview.next.ssd, realStarter.ssd);
  assert.equal(preview.next[secondaryStorageSlot], 'samsung-990-pro-2tb');

  // Caja con 1 bahía de 3,5" + 2 HDD de 3,5" -> conflicto
  const twoHdd = {
    ...fixedBuilds.am4,
    case: 'coolermaster-q300l',
    ssd: 'toshiba-hdwr62auzsva',
    [secondaryStorageSlot]: 'seagate-st4000dm004'
  };
  assert.ok(realChecks(twoHdd).issues.some(m => /1 bahía de 3,5 pulgadas/.test(m)));

  // Consumo suma potencia de la segunda unidad
  const p1 = buildPower(realStarter, byId);
  const p2 = buildPower(twoNvmeTwoSlots, byId);
  assert.equal(p2.gameParts.ssd, p1.gameParts.ssd + 5);
  assert.ok(p2.game > p1.game);

  // Solo segunda unidad: una sola unidad física, sin SSD fantasma
  const onlySecond = {...realStarter, ssd: emptySlot, [secondaryStorageSlot]: 'samsung-990-pro-2tb'};
  assert.equal(buildPower(onlySecond, byId).gameParts.ssd, 5);

  // El mismo modelo en los dos huecos se señala como conflicto
  const duplicated = {...realStarter, [secondaryStorageSlot]: realStarter.ssd};
  assert.ok(realChecks(duplicated).issues.some(m => /mismo modelo de unidad/.test(m)));
});

test('exportación Markdown para comunidades y texto con 2.ª unidad', () => {
  const withSsd2 = {...realStarter, [secondaryStorageSlot]: 'samsung-990-pro-2tb'};
  const md = realMarkdownList(withSsd2);
  assert.match(md, /\| Categoría \| Componente \| Referencia \|/);
  assert.match(md, /\| 2\.ª unidad de almacenamiento \| \[Samsung 990 PRO 2 TB\]\(https:\/\//);
  assert.match(md, /Todo encaja en lo que comprobamos\./);
  assert.match(md, /Sin precios ni disponibilidad de tiendas/);
  assert.doesNotMatch(md, /€/);

  const txt = realShoppingList(withSsd2);
  assert.match(txt, /2\.ª unidad: Samsung 990 PRO 2 TB/);

  const incomplete = {...realStarter, gpu: emptySlot};
  assert.match(realMarkdownList(incomplete), /Montaje incompleto: 7 de 8 piezas principales/);
});

test('avisos físicos: radiador solo frontal frente a longitud de GPU y radiador superior frente a altura de RAM', () => {
  // Cooler Master Q300L (maxGpu 360 mm, radiador 240 solo frontal) + GPU 338 mm (margen 22 mm < grosor radiador+ventilador)
  const frontRadBuild = {
    ...realStarter,
    case: 'coolermaster-q300l',
    gpu: 'msi-5080-gaming-trio-oc',
    cooler: 'coolermaster-masterliquid-240-atmos-black'
  };
  const frontChecks = realChecks(frontRadBuild);
  assert.ok(frontChecks.warnings.some(w => /posición frontal documentada/.test(w)), 'avisa del margen de GPU con radiador frontal');

  // NZXT H5 (2026) con AIO 280 superior que cabe por grosor (límite RAM 34,8 mm) + RAM de 56 mm -> avisa
  const topRadTallRam = {
    ...realStarter,
    case: 'nzxt-h5-2026-black',
    cooler: 'nzxt-kraken-280-2023-black',
    ram: 'corsair-dominator-platinum-rgb-32-6000-cl30'
  };
  const topChecks = realChecks(topRadTallRam);
  assert.ok(topChecks.warnings.some(w => /supera el límite documentado/.test(w) && /34,8 mm/.test(w)), 'avisa de RAM alta con radiador superior');

  // Con RAM de 34 mm (<= 34,8 mm) no dispara ese aviso específico
  const lowProfileRam = realProducts.find(p => p.type === 'ram' && !p.browseOnly && p.spec.memory === 'DDR5' && p.spec.heightMm <= 34);
  if (lowProfileRam) {
    const lowChecks = realChecks({...topRadTallRam, ram: lowProfileRam.id});
    assert.ok(!lowChecks.warnings.some(w => /supera el límite documentado/.test(w)));
  }
});

test('interfaz: búsqueda global rápida, 2.ª unidad opcional, copia Markdown y estilos de impresión', async t => {
  const [markup, css] = await Promise.all([
    readFile(new URL('../public/index.html', import.meta.url), 'utf8'),
    readFile(new URL('../public/style.css', import.meta.url), 'utf8')
  ]);
  assert.match(css, /@media print\s*\{/, 'hoja de estilos incluye reglas @media print');

  const dom = new JSDOM(markup, {url: 'https://configurador.test/'});
  const names = ['document', 'location', 'history', 'navigator', 'localStorage', 'confirm'];
  const old = Object.fromEntries(names.map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  for (const key of names) {
    Object.defineProperty(globalThis, key, {
      configurable: true,
      value: key === 'confirm' ? () => true : dom.window[key]
    });
  }
  t.after(() => {
    for (const key of names) {
      if (old[key]) Object.defineProperty(globalThis, key, old[key]);
      else delete globalThis[key];
    }
    dom.window.close();
  });

  await import('../public/app.js?point4-dom-test');
  const q = s => document.querySelector(s);

  // 1. Búsqueda global rápida
  const quickInput = q('#real-quick-search-input');
  const quickResults = q('#real-quick-search-results');
  // La portada ya lleva el 9700X: se elige el 7600.
  quickInput.value = 'Ryzen 5 7600';
  quickInput.dispatchEvent(new dom.window.Event('input', {bubbles: true}));
  assert.equal(quickResults.hidden, false, 'muestra desplegable de resultados rápidos');
  assert.match(quickResults.textContent, /Ryzen 5 7600(?!X)/);
  const detailsLink = [...quickResults.querySelectorAll('a')].find(a => a.textContent === 'Ver ficha' && /7600(?!X)/.test(a.getAttribute('aria-label')));
  assert.ok(detailsLink, 'enlace directo a la ficha del componente en la búsqueda rápida');
  assert.equal(detailsLink.getAttribute('href'), '/procesadores/ryzen-7600/');
  const pickBtn = [...quickResults.querySelectorAll('button')].find(b => b.textContent === 'Elegir' && /7600(?!X)/.test(b.getAttribute('aria-label')));
  assert.ok(pickBtn, 'botón Elegir directo en búsqueda rápida');
  pickBtn.click();
  assert.equal(quickResults.hidden, true, 'cierra desplegable tras elegir');
  assert.match(q('#real-slot-cpu').textContent, /Ryzen 5 7600(?!X)/);

  // 1b. Pulsar una tarjeta del grid lleva al buscador con chip visible y eliminable
  const quickChip = q('#real-quick-filter-chip');
  const quickChipLabel = q('#real-quick-filter-label');
  const quickChipClear = q('#real-quick-filter-clear');
  assert.equal(quickChip.hidden, true, 'sin filtro de componente al inicio');
  q('#real-slot-gpu').click();
  assert.equal(quickChip.hidden, false, 'muestra el chip de filtro al pulsar Tarjeta gráfica');
  assert.equal(quickChipLabel.textContent, 'Tarjeta gráfica');
  assert.equal(document.activeElement, quickInput, 'enfoca el buscador de cabecera');
  assert.equal(quickResults.hidden, false, 'abre resultados filtrados por Tarjeta gráfica');
  const rows = [...quickResults.querySelectorAll('[data-facts]')].map(el => byId.get(el.dataset.facts)?.type);
  assert.ok(rows.length > 0 && rows.every(type => type === 'gpu'), 'solo muestra tarjetas gráficas');
  assert.equal(quickResults.querySelector('.real-quick-cat'), null, 'no repite el tipo en cada fila');
  quickChipClear.click();
  assert.equal(quickChip.hidden, true, 'eliminar el chip quita el filtro visual');
  assert.equal(quickResults.hidden, true, 'cierra resultados si el buscador queda vacío');
  assert.equal(document.activeElement, quickInput, 'mantiene el foco en el buscador');

  // 2. Segunda unidad opcional desde la UI
  assert.equal(document.querySelectorAll('#real-build-slots .real-slot').length, 8);
  assert.equal(q('#real-ssd2-active').hidden, true);
  q('#real-ssd2-add').click();
  assert.equal(q('#real-category').value, 'ssd');
  assert.match(q('#real-replace-title').textContent, /2\.ª unidad de almacenamiento/);
  const ssdBtn = [...document.querySelectorAll('#real-parts button[data-real-id]')].find(b => b.dataset.realId === 'samsung-990-pro-2tb')
    ?? document.querySelector('#real-parts button[data-real-id]');
  assert.ok(ssdBtn, 'hay tarjetas de SSD para elegir como 2.ª unidad');
  ssdBtn.click();
  assert.equal(q('#real-ssd2-active').hidden, false, 'muestra la 2.ª unidad activa');
  assert.equal(document.querySelectorAll('#real-summary .real-summary-row').length, 9, 'el resumen muestra 9 filas con la 2.ª unidad');

  // 3. Exportación Markdown (fallback sin portapapeles en JSDOM)
  q('#real-markdown-copy').click();
  for (let i = 0; i < 100 && q('#real-list-copy-text').hidden; i++) await new Promise(r => setTimeout(r, 10));
  assert.equal(q('#real-list-copy-text').hidden, false);
  assert.match(q('#real-list-copy-text').value, /\| 2\.ª unidad de almacenamiento \|/);

  // Quitar la 2.ª unidad restaura el estado de 8 filas
  q('#real-ssd2-remove').click();
  assert.equal(q('#real-ssd2-active').hidden, true);
  assert.equal(document.querySelectorAll('#real-summary .real-summary-row').length, 8);

  // 4. Montar desde cero: cada elección propone el siguiente hueco libre
  const emptySlots = () => [...document.querySelectorAll('#real-build-slots .real-slot.is-empty')].map(el => el.dataset.type);
  const button = pattern => [...quickResults.querySelectorAll('button')].find(b => pattern.test(b.textContent));
  // jsdom no implementa showModal ni el cierre con method="dialog".
  const confirmEmpty = q('#start-confirm');
  confirmEmpty.showModal = () => { confirmEmpty.open = true; };
  q('#real-summary-clear').click();
  confirmEmpty.returnValue = 'empty';
  confirmEmpty.open = false;
  confirmEmpty.dispatchEvent(new dom.window.Event('close'));
  assert.equal(emptySlots().length, 8, 'montaje vacío');
  q('#real-slot-cooler').click();
  assert.equal(button(/^Con precio primero$/).getAttribute('aria-pressed'), 'true');
  button(/^Más baratas$/).click();
  assert.equal(quickResults.hidden, false, 'ordenar no cierra los resultados');
  assert.equal(document.activeElement, button(/^Más baratas$/), 'el foco sigue en el orden elegido');
  assert.equal(document.activeElement.getAttribute('aria-pressed'), 'true');
  assert.match(quickResults.querySelector('.real-quick-sort-note')?.textContent ?? '', /ofertas vigentes|Cargando precios/i, 'explica si no hay ofertas para ordenar por precio');
  button(/^Elegir$/).click();
  assert.match(quickResults.textContent, /Piezas por elegir: 7/);
  assert.equal(document.activeElement, button(/^Siguiente: Procesador$/), 'tras la última casilla vuelve al primer hueco');
  document.activeElement.click();
  assert.equal(quickChipLabel.textContent, 'Procesador');
  quickInput.value = 'Core i5';
  quickInput.dispatchEvent(new dom.window.Event('input', {bubbles: true}));
  const cpuItems = [...quickResults.querySelectorAll('[data-facts]')].map(el => byId.get(el.dataset.facts));
  assert.ok(cpuItems.length > 0 && cpuItems.every(part => !part.browseOnly), 'las CPU seleccionables aparecen antes que las solo informativas');
  quickInput.value = '';
  quickInput.dispatchEvent(new dom.window.Event('input', {bubbles: true}));
  button(/^Elegir$/).click();
  assert.ok(button(/^Siguiente: Tarjeta gráfica$/));
  button(/^Ver mi montaje$/).click();
  assert.equal(quickResults.hidden, true);
  assert.equal(document.activeElement, q('#real-slot-cpu'), 'vuelve a la tarjeta de la pieza elegida');
});
