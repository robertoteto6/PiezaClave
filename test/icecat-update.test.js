import {test} from 'node:test';
import assert from 'node:assert/strict';
import {
  brandMatches, entryFromApi, imageUrls, formatImageModule, formatImageBundle, IMAGE_TYPES, diffRows, parseArgs
} from '../scripts/update-icecat-images.mjs';

const part = {id: 'asus-5060-dual-oc', brand: 'ASUS', ean: '4711636057899'};
const apiOk = {
  msg: 'OK',
  data: {
    GeneralInfo: {Brand: 'ASUS', GTIN: [part.ean], Title: 'ASUS Dual RTX 5060'},
    Image: {
      HighPic: 'https://images.icecat.biz/img/gallery/f0aaa94c64240f81463e925b86eaa3cd9a7742b3.jpg',
      LowPic: 'https://images.icecat.biz/img/gallery_lows/dc18524ba8ac35135b8c2504c9c2c9a86e1e10ce.jpg',
      Pic500x500: 'https://images.icecat.biz/img/gallery_mediums/b652819009743745f9d3c13ce78bb9114b28454a.jpg'
    }
  }
};

test('entryFromApi construye la fila compacta con EAN y sufijos base64url', () => {
  const row = entryFromApi(part, apiOk);
  assert.equal(row[0], part.ean);
  assert.equal(row.length, 4, 'con medium');
  assert.deepEqual(imageUrls(row), {
    src: apiOk.data.Image.HighPic,
    thumb: apiOk.data.Image.LowPic,
    medium: apiOk.data.Image.Pic500x500
  });
});

test('entryFromApi rechaza marca no coincidente, errores y respuestas sin foto', () => {
  const otherBrand = structuredClone(apiOk);
  otherBrand.data.GeneralInfo.Brand = 'Origin Storage';
  assert.equal(entryFromApi(part, otherBrand), null, 'marca distinta');
  assert.equal(entryFromApi(part, {msg: 'Error'}), null, 'error de API');
  assert.equal(entryFromApi(part, null), null, 'sin respuesta');
  const noLow = structuredClone(apiOk);
  delete noLow.data.Image.LowPic;
  assert.equal(entryFromApi(part, noLow), null, 'sin miniatura');
  const noMedium = structuredClone(apiOk);
  delete noMedium.data.Image.Pic500x500;
  assert.equal(entryFromApi(part, noMedium).length, 3, 'medium opcional');
});

test('brandMatches acepta alias ADATA/XPG y rechaza terceros', () => {
  assert.ok(brandMatches('ADATA', 'XPG'));
  assert.ok(brandMatches('XPG', 'ADATA'));
  assert.ok(brandMatches('ASUS', 'asus'));
  assert.ok(brandMatches('Kingston', 'Kingston Technology'));
  assert.equal(brandMatches('Samsung', 'Origin Storage'), false);
  assert.equal(brandMatches('ASUS', null), false);
});

test('formatImageModule genera un módulo importable que reconstruye las URLs', async () => {
  const rows = {[part.id]: entryFromApi(part, apiOk)};
  const source = formatImageModule(rows, '2026-12-13');
  const module = await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));
  assert.deepEqual(module.realImages[part.id], {
    ean: part.ean,
    source: 'icecat',
    src: apiOk.data.Image.HighPic,
    thumb: apiOk.data.Image.LowPic,
    medium: apiOk.data.Image.Pic500x500
  });
});

test('formatImageBundle enlaza los ocho bloques de fotos por tipo', () => {
  const source = formatImageBundle('2026-12-14', '3.25');
  assert.equal(IMAGE_TYPES.length, 8);
  for (const type of IMAGE_TYPES) {
    assert.ok(source.includes("'./real-image-" + type + "-data.js?v=3.25'"), type);
  }
});

test('diffRows detecta altas, bajas y cambios para el dry-run', () => {
  const row = entryFromApi(part, apiOk);
  const current = {
    [part.id]: {ean: part.ean, source: 'icecat', ...imageUrls(row)},
    'vieja-1': {ean: '1', source: 'icecat', src: 'a', thumb: 'b'}
  };
  assert.deepEqual(diffRows(current, {[part.id]: row}),
    {added: [], removed: ['vieja-1'], changed: []});
  const changedRow = ['9999999999999', row[1], row[2], row[3]];
  assert.deepEqual(diffRows(current, {[part.id]: changedRow, 'nueva-1': row}),
    {added: ['nueva-1'], removed: ['vieja-1'], changed: [part.id]});
});

test('parseArgs entiende --dry-run, --check y --limit', () => {
  assert.deepEqual(parseArgs([]), {dryRun: false, check: false, limit: null});
  assert.deepEqual(parseArgs(['--dry-run']), {dryRun: true, check: false, limit: null});
  assert.deepEqual(parseArgs(['--check', '--limit', '5']), {dryRun: false, check: true, limit: 5});
  assert.throws(() => parseArgs(['--inventado']));
});

