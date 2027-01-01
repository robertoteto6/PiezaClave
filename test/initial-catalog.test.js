import {test} from 'node:test';
import assert from 'node:assert/strict';
import {normalizeRealSelection,realChecks} from '../public/real-catalog-core.js?v=3.49';
import {coverExample} from '../public/example-builds.js?v=3.49';

// En fichero aparte a propósito: node --test da un proceso a cada fichero, así que aquí
// no se ha descargado ningún bloque. No añadas loadFullCatalog(). Cargar una segunda
// copia del módulo con otra «?consulta» estropea la medida de cobertura.
test('la portada está entera en el catálogo inicial y sin avisos antes de descargar nada más', () => {
  assert.deepEqual(normalizeRealSelection(coverExample), {...coverExample});
  assert.deepEqual(realChecks(coverExample), {issues: [], warnings: [], count: 8});
});
