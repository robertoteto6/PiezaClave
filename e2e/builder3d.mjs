// Validación en navegador del visor 3D integrado (Fases 2-6).
// Uso: npm start (en otra terminal) y BASE_URL=http://127.0.0.1:8080 node e2e/builder3d.mjs
// Comprueba carga diferida, sincronización, selección bidireccional,
// apertura/cierre repetido y pestaña móvil. No forma parte de npm run check.
import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';

const base = process.env.BASE_URL ?? 'http://127.0.0.1:8080';
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || undefined,
  args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'],
});
const errors = [];
try {
  const page = await browser.newPage({viewport: {width: 1440, height: 1000}});
  const requests = [];
  page.on('request', request => requests.push(request.url()));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  page.on('pageerror', error => errors.push(String(error)));
  await page.goto(base + '/', {waitUntil: 'networkidle'});
  assert.equal(await page.locator('#real-build-slots .real-slot').count(), 8);
  assert.deepEqual(
    requests.filter(url => /builder3d\/(viewer|vendor|components|models|glb-parse)|\.glb(?:$|\?)/.test(url)), [],
    'Three.js no debe cargarse antes de abrir la vista 3D');
  await page.click('#builder3d-open');
  await page.waitForSelector('#builder3d-mount canvas', {timeout: 30000});
  await page.waitForTimeout(2500);
  assert.equal(await page.locator('#builder3d-mount canvas').count(), 1);
  await page.click('.b3d-chip[data-select="gpu"]');
  await page.waitForTimeout(300);
  assert.equal(
    await page.evaluate(() => document.querySelector('.builder3d-located [id^="real-slot-"]')?.id),
    'real-slot-gpu', 'selección visor -> listado');
  await page.waitForTimeout(900);
  assert.match(await page.locator('.b3d-info').textContent(), /Tarjeta gráfica/,
    'el chip enfoca la pieza y muestra su ficha');
  await page.click('.b3d-chip[data-select="psu"]');
  await page.waitForTimeout(900);
  assert.match(await page.locator('.b3d-info').textContent(), /Fuente:/,
    'seleccionar la fuente muestra su ficha (cubrefuente oculta)');
  await page.getByRole('button', {name: 'Medidas'}).click();
  await page.waitForTimeout(600);
  const overlaps = await page.evaluate(() => {
    const chips = [...document.querySelectorAll('.b3d-label-chip')].filter(c => !c.hidden);
    const boxes = chips.map(c => ({label: c.textContent, ...c.getBoundingClientRect().toJSON()}));
    const bad = [];
    for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i], b = boxes[j];
      const ox = Math.min(a.right, b.right) - Math.max(a.left, b.left);
      const oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
      if (ox > 4 && oy > 4) bad.push(a.label + ' × ' + b.label);
    }
    return bad;
  });
  assert.deepEqual(overlaps, [], 'etiquetas sin solapes: ' + overlaps.join(' | '));
  await page.getByRole('button', {name: 'Explosionada'}).click();
  await page.waitForTimeout(1200);
  await page.getByRole('button', {name: 'Explosionada'}).click();
  await page.click('[data-real-preset="am4"]');
  await page.waitForTimeout(1200);
  assert.match(await page.locator('#builder3d-summary').textContent(), /5060/,
    'el visor se sincroniza al cambiar el montaje');
  for (let i = 0; i < 3; i++) {
    await page.click('#builder3d-close');
    await page.waitForTimeout(200);
    assert.equal(await page.locator('#builder3d-mount canvas').count(), 0, 'cierre libera el canvas');
    await page.click('#builder3d-open');
    await page.waitForSelector('#builder3d-mount canvas', {timeout: 30000});
    await page.waitForTimeout(600);
    assert.equal(await page.locator('#builder3d-mount canvas').count(), 1);
  }
  console.log('escritorio OK ·', await page.locator('.b3d-metrics').textContent());
  // Montaje vacío: el fantasma de la caja no debe quedarse con los clics
  // del interior; el centro del lienzo selecciona la pieza fantasma de ahí.
  await page.click('#builder3d-close');
  await page.click('#start-empty');
  await page.waitForTimeout(300);
  await page.evaluate(() => document.querySelector('dialog button[value="empty"]')?.click());
  await page.waitForTimeout(500);
  await page.click('#builder3d-open');
  await page.waitForSelector('#builder3d-mount canvas', {timeout: 30000});
  await page.waitForTimeout(1500);
  const stageBox = await page.locator('.b3d-stage').boundingBox();
  await page.mouse.click(stageBox.x + stageBox.width * .45, stageBox.y + stageBox.height * .45);
  await page.waitForTimeout(700);
  const emptyInfo = await page.locator('.b3d-info').textContent();
  assert.match(emptyInfo, /sin elegir/, 'clic interior en vacío selecciona pieza fantasma: ' + emptyInfo);
  assert.doesNotMatch(emptyInfo, /^Caja:/, 'el fantasma de caja no intercepta el interior');
  await page.close();

  const mobile = await browser.newPage({viewport: {width: 375, height: 780}, hasTouch: true, isMobile: true});
  mobile.on('pageerror', error => errors.push('móvil: ' + String(error)));
  await mobile.goto(base + '/', {waitUntil: 'networkidle'});
  await mobile.locator('#builder3d-tab-3d').scrollIntoViewIfNeeded();
  await mobile.tap('#builder3d-tab-3d');
  await mobile.waitForSelector('#builder3d-mount canvas', {timeout: 30000});
  await mobile.waitForTimeout(2000);
  const layout = await mobile.evaluate(() => ({
    overflow: document.documentElement.scrollWidth > innerWidth,
    tab: document.querySelector('#builder3d-layout').dataset.mobileTab,
  }));
  assert.equal(layout.overflow, false, 'sin desbordamiento horizontal en móvil');
  assert.equal(layout.tab, '3d');
  console.log('móvil OK ·', await mobile.locator('.b3d-metrics').textContent());
  await mobile.locator('#builder3d-tab-3d').press('ArrowLeft');
  assert.equal(await mobile.locator('#builder3d-tab-parts').getAttribute('aria-selected'), 'true');
  await mobile.locator('#builder3d-tab-parts').press('ArrowRight');
  assert.equal(await mobile.locator('#builder3d-tab-3d').getAttribute('aria-selected'), 'true');
  assert.equal(await mobile.locator('#builder3d-mount canvas').count(), 1);
  await mobile.close();

  const fallback = await browser.newPage({ reducedMotion: 'reduce' });
  await fallback.addInitScript(() => Object.defineProperty(window, 'WebGL2RenderingContext', { value: undefined }));
  await fallback.goto(base + '/', { waitUntil: 'networkidle' });
  await fallback.click('#builder3d-open');
  await fallback.getByText(/Vista 3D no disponible/).waitFor();
  assert.equal(await fallback.locator('#builder3d-mount canvas').count(), 0);
  assert.equal(await fallback.locator('#real-build-slots .real-slot').count(), 8);
  assert.match(await fallback.locator('#builder3d-summary').textContent(), /5070/);
  await fallback.close();

  // Enlace compartido: el estado llega al abrir y la pieza enfocada. Al
  // deseleccionar, ningún material compartido queda teñido.
  const linked = await browser.newPage({viewport: {width: 1280, height: 900}});
  linked.on('pageerror', error => errors.push('enlace: ' + String(error)));
  await linked.goto(base + '/builder3d/?calidad=baja&vista=front&pieza=gpu&etiquetas=1',
    {waitUntil: 'networkidle'});
  await linked.waitForSelector('#mount canvas', {timeout: 30000});
  await linked.waitForTimeout(1500);
  const tintCount = () => linked.evaluate(() => {
    const seen = new Set(); let tinted = 0;
    window.__builder3d._internals.scene.traverse(object => {
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      for (const material of materials) {
        if (!material?.emissive || seen.has(material)) continue;
        seen.add(material);
        if (material.emissive.getHex() === 0x1d303d) tinted++;
      }
    });
    return tinted;
  });
  const linkedState = await linked.evaluate(() => {
    const state = window.__builder3d.getState();
    return {
      selected: state.selected, view: state.prefs.view, quality: state.effectiveQuality,
      labels: !document.querySelector('.b3d-labels').hidden,
      frontActive: document.querySelector('[data-view="front"]')?.classList.contains('active'),
    };
  });
  assert.equal(linkedState.selected, 'gpu', 'el enlace enfoca su pieza');
  assert.equal(linkedState.view, 'front', 'el enlace aplica su vista');
  assert.equal(linkedState.quality, 'baja', 'el enlace aplica su calidad');
  assert.equal(linkedState.labels, true, 'el enlace muestra etiquetas');
  assert.equal(linkedState.frontActive, true);
  const tintedLinked = await tintCount();
  assert.ok(tintedLinked > 0, 'la pieza enfocada está resaltada');
  await linked.evaluate(() => window.__builder3d.select(null));
  await linked.waitForTimeout(400);
  assert.equal(await tintCount(), 0, 'deseleccionar restaura los materiales compartidos');
  await linked.close();
} finally {
  await browser.close();
}
assert.deepEqual(errors, [], 'sin errores de consola: ' + errors.join(' | '));
console.log('builder3d e2e OK');
