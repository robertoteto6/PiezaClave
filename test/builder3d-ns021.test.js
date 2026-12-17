// NS021 laboratorio privado PCM-023/Noctua: registro solo-metadatos,
// derechos experimentales sin distribución web/comercial, sin binarios
// en public/, Noctua solo NF-A12x25 G2 (ticket 362719).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { LAB_ASSETS, labAsset } from '../public/builder3d/lab-assets.js';
import { labRights } from '../public/builder3d/models.js';
import { assertAssetUsable } from '../public/builder3d/rights.js';

test('registro lab: 84 entradas (82 PCM-023 + 2 Noctua), LOD pares', () => {
  assert.equal(LAB_ASSETS.length, 84);
  const keys = new Map();
  for (const a of LAB_ASSETS) {
    assert.match(a.sha256, /^[0-9a-f]{64}$/);
    assert.ok(a.bytes > 0 && a.triangles > 0 && a.file.endsWith('.glb'));
    keys.set(a.key, [...(keys.get(a.key) ?? []), a.lod]);
  }
  for (const [k, lods] of keys) assert.deepEqual(lods.sort(), [0, 1], k);
  assert.ok(labAsset('gpu16', 0) && labAsset('gpu16', 1));
  assert.ok(labAsset('atx24', 0) && labAsset('eps', 0));
});

test('derechos lab: experimental sí, comercial/web no', () => {
  for (const a of LAB_ASSETS) {
    const r = labRights(a);
    assert.equal(r.permissions.commercialDisplay, false, a.id);
    assert.throws(() => assertAssetUsable(r,
      { mode: 'commercial', territory: 'ES', asset: a }), undefined, a.id);
    if (!a.product) assert.equal(r.permissions.webDistribution, false, a.id);
  }
});

test('Noctua lab: solo NF-A12x25 G2, dimensiones/triángulos del brief', () => {
  const n = LAB_ASSETS.filter(a => a.product);
  assert.equal(n.length, 2);
  assert.ok(n.every(a => a.product === 'NF-A12x25 G2'));
  assert.equal(labAsset('noctua-fan', 0).triangles, 77046);
  assert.equal(labAsset('noctua-fan', 1).triangles, 37958);
  assert.ok(!LAB_ASSETS.some(a => /nh-u12a|nh-l12s/i.test(a.id)),
    'NH-U12A/L12S pendientes de CAD: ningún genérico como oficial');
});

test('sin binarios lab en public/ y dev-server solo con env', () => {
  const models = readdirSync(new URL('../public/builder3d/models/', import.meta.url));
  assert.ok(!models.some(f => f.startsWith('precision_') || f.startsWith('noctua_')));
  assert.equal(existsSync(new URL('../public/builder3d/lab/', import.meta.url)), false);
  const dev = readFileSync(new URL('../public/builder3d/dev-server.mjs', import.meta.url), 'utf8');
  assert.match(dev, /BUILDER3D_LAB_DIR/);
  const viewer = readFileSync(new URL('../public/builder3d/viewer.js', import.meta.url), 'utf8');
  assert.match(viewer, /prefs\.labAssets = prefs\.labAssets === true/);
});
