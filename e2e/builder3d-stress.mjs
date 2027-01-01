// Ejecutar con BASE_URL y CHROME_PATH como e2e/builder3d.mjs.
import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';

const base = process.env.BASE_URL ?? 'http://127.0.0.1:8080';
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 1360, height: 920 } });
  page.on('pageerror', err => errors.push(err.message));
  await page.goto(base + '/builder3d/');
  await page.waitForFunction(() => window.__builder3d);
  const state = () => page.evaluate(() => window.__builder3d.getState());
  await page.locator('#mount canvas').scrollIntoViewIfNeeded();
  await page.getByRole('button', { name: 'Interior', exact: true }).click();
  assert.equal((await state()).prefs.glass, false);
  await page.evaluate(() => {
    for (let i = 0; i < 12; i++) {
      for (const [id, values] of Object.entries({ gpu: ['none','triple','dual'], ram: ['4','1','2'], cooler: ['aio360','aio240','air'] })) {
        const s = document.getElementById(id);
        s.value = values[i % 3];
        s.dispatchEvent(new Event('change'));
      }
    }
  });
  await page.waitForFunction(() => {
    const s = window.__builder3d.getState();
    return !s.entering && !s.leaving && s.wiring.visible;
  });
  const result = await state();
  assert.equal(result.present.length, 8);
  assert.ok(result.calls > 0 && result.calls < 1100);
  assert.ok(result.memory.geometries < 650);
  await page.evaluate(() => window.__builder3d.setExploded(1));
  await page.waitForFunction(() => window.__builder3d.getState().exploded > .75);
  assert.equal((await state()).wiring.visible, false);
  await page.evaluate(() => window.__builder3d.setLabels(true));
  for (const width of [1360, 390, 320]) {
    await page.setViewportSize({ width, height: 810 });
    await page.locator('#mount canvas').scrollIntoViewIfNeeded();
    await page.waitForTimeout(500);
    const rects = await page.locator('.b3d-label-chip:visible').evaluateAll(nodes =>
      nodes.map(n => n.getBoundingClientRect().toJSON()));
    assert.equal(rects.length, 8);
    for (const [i, a] of rects.entries()) {
      assert.ok(a.left >= 0 && a.right <= width, 'etiqueta fuera de pantalla');
      for (const b of rects.slice(i + 1)) assert.ok(a.right <= b.left || a.left >= b.right ||
        a.bottom <= b.top || a.top >= b.bottom, 'etiquetas superpuestas');
    }
  }
  const loss = await page.evaluate(() => {
    const v = window.__builder3d;
    const ext = v._internals.renderer.getContext().getExtension('WEBGL_lose_context');
    if (!ext) return false;
    ext.loseContext();
    setTimeout(() => ext.restoreContext(), 700);
    return true;
  });
  if (loss) {
    await page.waitForFunction(() => window.__builder3d.getState().lost);
    await page.waitForFunction(() => !window.__builder3d.getState().lost && !document.querySelector('.b3d-loading'));
    await page.evaluate(() => window.__builder3d.resetView());
    await page.waitForFunction(() => window.__builder3d.getState().wiring.visible);
    assert.ok((await state()).triangles > 0);
  }
  await page.evaluate(() => window.__builder3d.destroy());
  assert.equal(await page.locator('#mount canvas').count(), 0);
  assert.deepEqual(errors, []);
  console.log({ calls: result.calls, memory: result.memory, software: result.softwareGL, contextRestored: loss });
} finally {
  await browser.close();
}
