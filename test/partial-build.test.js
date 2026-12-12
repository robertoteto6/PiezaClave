import test from 'node:test';
import assert from 'node:assert/strict';
import {emptySlot,realStarter,normalizeRealSelection,realChecks,realShoppingList,realBuildDiff,
  parseRealBuildFile,serializeRealBuildFile,serializeRealBuildCode,parseRealBuildCode} from '../public/real-catalog.js';

test('un borrador conserva los huecos en archivo, enlace, comparación y lista',()=>{
  const draft=Object.fromEntries(Object.keys(realStarter).map(type=>[type,emptySlot]));
  draft.cpu=realStarter.cpu;
  assert.deepEqual(normalizeRealSelection(draft),draft);
  assert.deepEqual(parseRealBuildFile(serializeRealBuildFile(draft)),draft);
  const code=serializeRealBuildCode(draft);
  assert.deepEqual(parseRealBuildCode(code),draft);
  assert.equal(parseRealBuildCode(code.replace('.-.','.desconocido.')),null);
  assert.equal(realChecks(draft).count,1);
  assert.equal(realBuildDiff(draft,realStarter).differences.length,7);
  assert.match(realShoppingList(draft),/Montaje incompleto/);
  assert.doesNotMatch(realShoppingList(draft),/RTX 5070/);
});
