import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import { GLB_ASSETS, GLB_REGISTRY, FAN_PROFILES, PCM016_FIDELITY,
  CHASSIS_PROFILES, lodVariant, entryAssets } from '../public/builder3d/models.js';
import { selectionToModel, layoutFor, fanPlacements } from '../public/builder3d/adapter.js';

// Night Shift 006 + PCM-016: registro completo sin binarios nuevos aún.
test('190 GLB registrados: históricos + 88 PCM-016 con LOD1', () => {
  const assets = Object.values(GLB_ASSETS);
  assert.equal(assets.length, 190); // NS030 ABS-023 verificado
  const pf = assets.filter(a => a.id.startsWith('pf_'));
  assert.equal(pf.length, 88);
  for (const a of pf.filter(x => !x.id.endsWith('__lod1')))
    assert.equal(lodVariant(a, 1).id, a.id + '__lod1', a.id);
  for (const a of assets) {
    assert.match(a.sha256, /^[0-9a-f]{64}$/);
    assert.match(a.sourceCommit, /^[0-9a-f]{40}$/);
    assert.ok(a.bytes > 0 && a.triangles > 0);
  }
});

test('PCM-016: 36 perfiles ventilador, flujo inverso y conectores por tipo', () => {
  assert.equal(Object.keys(FAN_PROFILES).length, 36); // NS030 ABS-023 verificado
  const reverse = FAN_PROFILES.pf_fan120_reverse_black;
  assert.equal(reverse.flow, '+Z');
  assert.equal(reverse.spin, -1);
  assert.ok(reverse.connectors.includes('argb5v3'));
  assert.deepEqual(FAN_PROFILES.pf_fan120_pwm_black.connectors, ['pwm4']);
  assert.equal(FAN_PROFILES.pf_fan120_lcd_black.screen.resolution[0], 240);
  assert.equal(FAN_PROFILES.pf_fan120_mirror_black.fanType, 'infinity-mirror');
  assert.equal(FAN_PROFILES.pf_fan120_slim_black.size[2], 15);
});

test('PCM-016: fidelidad separada, ningún comercial asignado', () => {
  const levels = Object.values(PCM016_FIDELITY);
  assert.equal(levels.length, 44);
  assert.ok(levels.every(l => l === 'dimensional' || l === 'generic-illustrative'));
  assert.ok(!levels.includes('product-accurate'));
  for (const id of ['ejemplo-placa-itx-glb', 'ejemplo-placa-matx-glb',
    'ejemplo-fuente-sfx-glb', 'ejemplo-bajo-glb', 'ejemplo-gpu-228-glb',
    'ejemplo-gpu-304-glb', 'ejemplo-cpu-am5-glb', 'ejemplo-ram-lpx-glb']) {
    assert.ok(GLB_REGISTRY[id], id);
    assert.equal(entryAssets(GLB_REGISTRY[id], 1)[0].id,
      GLB_REGISTRY[id].id + '__lod1', id);
  }
});

test('chasis PCM-015: layout por perfil, sin offsets PCM-013', () => {
  for (const profile of Object.values(CHASSIS_PROFILES)) {
    const [w, h, d] = profile.size;
    const front = profile.banks.find(b => b.face === 'front');
    const part = (id, type, spec) => ({ id, type, model: id, spec });
    const parts = {
      cpu: part('cpu', 'cpu', { socket: 'AM5' }),
      gpu: part('gpu', 'gpu', { length: 249, height: 126, thickness: 50.6, connector: '16-pin' }),
      board: part('board', 'board', { socket: 'AM5', memory: 'DDR5', form: profile.form, dimmSlots: 4 }),
      ram: part('ram', 'ram', { memory: 'DDR5', moduleCount: 2, heightMm: 40 }),
      ssd: part('ssd', 'ssd', { storage: 'NVMe 2280' }),
      psu: part('psu', 'psu', { watts: 750, form: profile.psuType, length: 150, modular: 'modular' }),
      cooler: part('cooler', 'cooler', { sockets: ['AM5'], height: 158 }),
      case: part('ejemplo-caja-' + profile.id + '-glb', 'case', {
        forms: [profile.form], psuForm: profile.psuType,
        maxGpu: profile.limits.gpu, maxCooler: profile.limits.cooler, maxPsu: 170,
        enclosureDims: { widthMm: w, heightMm: h, depthMm: d, layout: {
          chassisId: profile.id, trayXMm: profile.tray - 6,
          shroudTopMm: profile.shroud || 24, boardBottomMm: profile.board[0],
          boardRearZMmm: profile.board[1],
          frontFans: front ? Array.from({ length: front.n }, (_, i) => ({
            xMm: front.crossCenter, radiusMm: front.d / 2 - 6,
            yMm: front.runCenter + (i - (front.n - 1) / 2) * front.d,
            zMm: d / 2 - front.depth - 13.5 })) : [],
        } },
      }),
    };
    const byId = new Map(Object.values(parts).map(p => [p.id, p]));
    const model = selectionToModel(
      Object.fromEntries(Object.entries(parts).map(([t, p]) => [t, p.id])),
      id => byId.get(id));
    const layout = layoutFor(model);
    assert.equal(layout.shell.widthMm, w, profile.id);
    assert.equal(layout.trayXMm, profile.tray - 6, profile.id);
    assert.equal(layout.boardBottomMm, profile.board[0], profile.id);
    const fronts = fanPlacements(model, layout).filter(p => p.id.startsWith('case-front'));
    assert.equal(fronts.length, front?.n ?? 0, profile.id);
  }
});

test('servidor local Builder3D: sirve los 190 GLB registrados', async t => {
  const script = fileURLToPath(new URL('../public/builder3d/dev-server.mjs', import.meta.url));
  const server = spawn(process.execPath, [script, '0'], {
    env: { ...process.env, BUILDER3D_LAB_DIR: '' }, stdio: ['ignore', 'pipe', 'inherit'],
  });
  t.after(() => server.kill());
  const [message] = await Promise.race([
    once(server.stdout, 'data'),
    once(server, 'exit').then(([code]) => { throw new Error(`Servidor Builder3D: salida ${code}`); }),
  ]);
  const url = message.toString().match(/http:\/\/localhost:\d+\/builder3d\//)?.[0];
  assert.ok(url, message.toString());
  const assets = Object.values(GLB_ASSETS);
  assert.equal(assets.length, 190);
  for (let i = 0; i < assets.length; i += 12)
    await Promise.all(assets.slice(i, i + 12).map(async asset => {
      const response = await fetch(new URL(asset.url, url));
      assert.equal(response.status, 200, asset.id);
      assert.equal(response.headers.get('content-type'), 'model/gltf-binary', asset.id);
      const body = await response.arrayBuffer();
      assert.ok(body.byteLength >= 12, asset.id);
      assert.equal(new DataView(body).getUint32(0, true), 0x46546c67, asset.id);
    }));
  const missing = await fetch(new URL('./models/abs034-missing.glb', url));
  assert.equal(missing.status, 404);
});
