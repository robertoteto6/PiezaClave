import {test} from 'node:test';
import assert from 'node:assert/strict';
import {addVerifiedRows, entryFromApi, imageUrls, parseArgs, rowsByTypeForCatalog} from '../scripts/update-icecat-images.mjs';

const part = {id: 'test-board', brand: 'ASUS', ean: '4711387466414', reference: '90MB1H60-M0EAY0'};
const hi = 'https://images.icecat.biz/img/gallery/' + 'a'.repeat(40) + '.jpg';
const lo = 'https://images.icecat.biz/img/gallery_lows/' + 'b'.repeat(40) + '.jpg';
const payload = (info) => ({msg: 'OK', data: {
  GeneralInfo: {Brand: 'asus', ...info}, Image: {HighPic: hi, LowPic: lo}
}});

test('accepts a confirmed exact GTIN and MPN with case-only variation', () => {
  const values = {GTIN: ['0' + part.ean], BrandPartCode: '90mb1h60-m0eay0'};
  assert.deepEqual(imageUrls(entryFromApi(part, payload(values))), {src: hi, thumb: lo});
  assert.ok(entryFromApi(part, payload({GTINs: [{GTIN: part.ean, IsApproved: true}]})));
  assert.ok(entryFromApi(part, payload({GTIN: [part.ean]})));
});

test('rejects missing, numeric, unchecked, unapproved and different GTINs', () => {
  for (const info of [
    {},
    {GTIN: [Number(part.ean)]},
    {GTIN: ['4711387466415']},
    {GTIN: ['4711377193887']},
    {GTINs: [{GTIN: part.ean, IsApproved: false}]},
    {GTIN: [part.ean], GTINs: [{GTIN: part.ean, IsApproved: false}]}
  ]) assert.equal(entryFromApi(part, payload(info)), null);
});

test('rejects other brand or non-equivalent manufacturer code despite exact GTIN', () => {
  for (const info of [
    {GTIN: [part.ean], Brand: 'Other'},
    {GTIN: [part.ean], BrandPartCode: 123},
    {GTIN: [part.ean], BrandPartCode: '90MB1H60M0EAY0'},
    {GTIN: [part.ean], BrandPartCode: '90MB1H60-M0EAY0 V2'}
  ]) assert.equal(entryFromApi(part, payload(info)), null);
});

test('add-only merge preserves prior images when lookups fail or could overwrite', () => {
  const row = entryFromApi(part, payload({GTIN: [part.ean]}));
  const images = {old: {ean: '4711377193887', src: hi, thumb: lo}};
  assert.equal(addVerifiedRows(images, {}).old[0], images.old.ean);
  const merged = addVerifiedRows(images, {old: row, new: row});
  assert.equal(merged.old[0], images.old.ean);
  assert.deepEqual(merged.new, row);
  assert.throws(() => addVerifiedRows({old: {...images.old, thumb: 'https://example.com/image.jpg'}}, {new: row}));
});

test('targeting an exact ID cannot write or be combined with other scan modes', () => {
  assert.deepEqual(parseArgs(['--id', 'test-board']), {dryRun: true, check: false, limit: null, cache: null, id: 'test-board'});
  for (const args of [['--id'], ['--id', '--check'], ['--id', 'test-board', '--check'],
    ['--limit', '5', '--id', 'test-board'], ['--limit', '0'], ['--limit', '1.5']]) {
    assert.throws(() => parseArgs(args));
  }
});

test('merged image rows are grouped by catalog type and unknown images fail closed', () => {
  const rows = {
    [part.id]: entryFromApi(part, payload({GTIN: [part.ean]})),
    other: ['4711377193887', 'a', 'b']
  };
  const parts = [{id: part.id, type: 'board'}, {id: 'other', type: 'gpu'}];
  const grouped = rowsByTypeForCatalog(rows, parts);
  assert.deepEqual(Object.keys(grouped), ['board', 'gpu']);
  assert.equal(grouped.board[part.id][0], part.ean);
  assert.throws(() => rowsByTypeForCatalog({unknown: rows.other}, parts), /sin tipo de catálogo/);
  assert.throws(() => rowsByTypeForCatalog({[part.id]: rows[part.id]}, [{id: part.id, type: 'hdd'}]), /sin tipo/);
});

