import {test} from 'node:test';
import assert from 'node:assert/strict';
import {
  brandMatches, entryFromApi, imageUrls, formatImageModule, formatImageBundle, IMAGE_TYPES, diffRows, parseArgs, MAX_GALLERY_PHOTOS, galleryFromApi, addVerifiedRows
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
  assert.deepEqual(parseArgs([]), {dryRun: false, check: false, limit: null, cache: null});
  assert.deepEqual(parseArgs(['--dry-run']), {dryRun: true, check: false, limit: null, cache: null});
  assert.deepEqual(parseArgs(['--check', '--limit', '5']), {dryRun: false, check: true, limit: 5, cache: null});
  assert.throws(() => parseArgs(['--inventado']));
});

test('entryFromApi cosecha la galería Icecat con tope, sin principal ni privadas', async () => {
  const pic = (n, folder = 'gallery') => 'https://images.icecat.biz/img/' + folder + '/'
    + n.toString(16).padStart(40, '0') + '.jpg';
  const item = (n, extra = {}) => ({
    No: String(n), Type: 'ProductImage', IsPrivate: '0',
    Pic: pic(n), LowPic: pic(n, 'gallery_lows'), Pic500x500: pic(n, 'gallery_mediums'), ...extra
  });
  const api = structuredClone(apiOk);
  api.data.Gallery = [
    item(2), item(1, {Pic: apiOk.data.Image.HighPic}),
    item(3, {IsPrivate: '1'}), item(4, {Type: 'Logo'}),
    ...Array.from({length: 12}, (_, i) => item(10 + i))
  ];
  const row = entryFromApi(part, api);
  assert.equal(row.length, 5);
  assert.equal(1 + row[4].length, MAX_GALLERY_PHOTOS, 'principal + extras con tope');
  const urls = imageUrls(row);
  assert.equal(urls.gallery.length, MAX_GALLERY_PHOTOS - 1);
  assert.equal(urls.gallery[0].src, pic(2), 'orden por No, principal excluida');
  assert.ok(!urls.gallery.some((photo) => photo.src === apiOk.data.Image.HighPic));
  const source = formatImageModule({[part.id]: row}, '2026-12-17');
  const module = await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));
  assert.equal(module.realImages[part.id].gallery.length, MAX_GALLERY_PHOTOS - 1);
  assert.equal(module.realImages[part.id].gallery[0].medium, pic(2, 'gallery_mediums'));
  // Refresco: misma principal entra la galería; principal cambiada se retiene.
  const before = {[part.id]: {ean: part.ean, source: 'icecat', ...imageUrls(entryFromApi(part, apiOk))}};
  assert.equal(addVerifiedRows(before, {[part.id]: row})[part.id][4].length, MAX_GALLERY_PHOTOS - 1);
  const changedMain = [part.ean, row[4][0][0], row[4][0][1], row[4][0][2]];
  assert.equal(addVerifiedRows(before, {[part.id]: changedMain})[part.id][4], undefined,
    'principal cambiada: se conserva la fila publicada');
  assert.deepEqual(galleryFromApi({Gallery: 'no'}, 'x'), []);
});

test('refresco con principal idéntica tolera MPN en otro formato; alta no', () => {
  const api = structuredClone(apiOk);
  api.data.GeneralInfo.BrandPartCode = '90YV0N12-M0NA00';
  const partMpn = {...part, reference: 'DUAL-RTX5060-O8G'};
  assert.equal(entryFromApi(partMpn, api), null, 'alta estricta por MPN');
  const current = {ean: part.ean, src: apiOk.data.Image.HighPic};
  assert.ok(entryFromApi(partMpn, api, current), 'refresco probado por principal');
  assert.equal(entryFromApi(partMpn, api, {...current, src: 'https://images.icecat.biz/img/gallery/' + '0'.repeat(40) + '.jpg'}), null,
    'principal distinta no refresca');
});
